import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { aiPick } from "../core/ai-core.js";
import { fastHash } from "../core/cache-sig.js";
import { crossDayRefCount } from "../core/deck-work.js";
import { OVERVIEW_CACHE_VERSION, buildOverviewModel, extractOverviewDay } from "../core/overview.js";
import { resolvePomoSnapshotKey } from "../core/cycle-dual-track.js";
import { normalizeOverviewMeta } from "../core/overview-analysis.js";
import { addDaysYmd, fmtDate, journalDayCutoff, normalize, resolveDayBounds } from "../core/time.js";
import { splitLines } from "../core/tokens.js";
import { setHostTimeout } from "../host/capabilities.js";
import { applyIosSidecarToOverviewMeta } from "../core/ios-state.js";
import { loadMergedIosState } from "./ios-state-service.js";
import { isVaultFile } from "../host/obsidian-guards.js";

const CACHE_RETENTION_DAYS = 450;
const yieldMacro = () => new Promise((resolve) => setHostTimeout(resolve, 0));

export function overviewCfgSig(cfg = {}, projectRegistry = null) {
  return [
    OVERVIEW_CACHE_VERSION,
    cfg.format || "YYYY-MM-DD",
    cfg.folder || "",
    cfg.dayStart ?? 7,
    cfg.dayEnd ?? 24,
    journalDayCutoff(cfg),
    cfg.defaultDur ?? 15,
    cfg.topLevelBudgetOnly ? 1 : 0,
    cfg.priorityMarkers || "",
    projectRegistry ? `reg:${projectRegistry.sig || ""}` : "",
  ].join("|");
}

async function ensureOverviewCache(plugin, cfgSig) {
  const existing = plugin._overviewCache;
  if (existing && existing.sig === cfgSig && existing.entries) return existing;
  const loaded = await plugin.host?.readVaultJson?.(
    plugin.app?.vault?.adapter,
    plugin.overviewCachePath,
    null,
  );
  if (loaded && loaded.v === OVERVIEW_CACHE_VERSION && loaded.sig === cfgSig && loaded.entries && typeof loaded.entries === "object") {
    plugin._overviewCache = { v: OVERVIEW_CACHE_VERSION, sig: cfgSig, entries: loaded.entries };
    return plugin._overviewCache;
  }
  plugin._overviewCache = { v: OVERVIEW_CACHE_VERSION, sig: cfgSig, entries: {} };
  return plugin._overviewCache;
}

async function saveOverviewCache(plugin, cache, todayStr) {
  if (!plugin.overviewCachePath || !plugin.host?.writeVaultJson || !plugin.app?.vault?.adapter) return;
  const cutoffStr = addDaysYmd(todayStr, -CACHE_RETENTION_DAYS);
  const pruned = {};
  for (const [k, v] of Object.entries(cache.entries || {})) {
    if (k >= cutoffStr && v && v.summary) pruned[k] = v;
  }
  cache.entries = pruned;
  try {
    await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.overviewCachePath, cache);
  } catch (e) {
    console.error("[nautilus-spiral] overview cache write failed", e);
  }
}

function readPomoDayState(cfg, dayKey) {
  const histMap = cfg?.pomodoroHistory && typeof cfg.pomodoroHistory === "object" ? cfg.pomodoroHistory : {};
  const intMap = cfg?.pomodoroInterrupted && typeof cfg.pomodoroInterrupted === "object" ? cfg.pomodoroInterrupted : {};
  const hasPomoEntry = Object.prototype.hasOwnProperty.call(histMap, dayKey)
    || Object.prototype.hasOwnProperty.call(intMap, dayKey);
  const pomoDone = Array.isArray(histMap[dayKey]) ? histMap[dayKey] : [];
  const pomoInterrupted = Array.isArray(intMap[dayKey]) ? intMap[dayKey] : [];
  return { pomoDone, pomoInterrupted, hasPomoEntry, freshPomoN: pomoDone.length + pomoInterrupted.length };
}

function collectVaultNoteCountsByDate(plugin) {
  const counts = new Map();
  const files = plugin?.app?.vault?.getMarkdownFiles?.();
  if (!Array.isArray(files) || !files.length) return counts;
  const folderRaw = String(plugin?.settings?.folder || "").trim().replace(/^\/+|\/+$/g, "");
  const folderPrefix = folderRaw ? `${folderRaw}/` : "";
  for (const f of files) {
    const mtime = Number(f?.stat?.mtime);
    if (!Number.isFinite(mtime) || mtime <= 0) continue;
    const p = String(f?.path || "");
    if (folderPrefix && p.startsWith(folderPrefix)) continue;
    const ymd = fmtDate(new Date(mtime), "YYYY-MM-DD");
    counts.set(ymd, (counts.get(ymd) || 0) + 1);
  }
  return counts;
}

function dayInputSnapshot(file, has, cfg, dayKey, aiDay, gameSegs, projectRegistry = null, prevSnap = null) {
  const mtime = has ? (Number(file?.stat?.mtime) || 0) : 0;
  const rawWork = (cfg.workLog || {})[dayKey];
  const workSnap = rawWork ? JSON.stringify(rawWork) : "null";
  let aiSnap = "";
  if (aiDay) {
    let modelTok = 0;
    for (const v of Object.values(aiDay.models || {})) {
      modelTok += typeof v === "number" ? (Number(v) || 0) : (Number(v?.out || 0) + Number(v?.fresh || 0));
    }
    let agentWall = 0;
    for (const row of Object.values(aiDay.by || {})) agentWall += Number(row?.wall) || 0;
    const deckKeyCount = crossDayRefCount(aiDay);
    const list = Array.isArray(aiDay.list) ? aiDay.list : [];
    const sessProjSig = list.length
      ? fastHash(list.map((s) => {
        const asg = s?.assignedProject || (s?.sid ? projectRegistry?.assignedBySid?.[s.sid] : null);
        return `${s?.sid || ""}|${s?.agent || ""}|${s?.title || s?.label || ""}|${s?.cwd || ""}|${s?.dir || ""}|${s?.proj || ""}|${s?.project || ""}|${s?.remoteHost || ""}|${asg?.name || ""}|${asg?.root || ""}`;
      }).join("\n"))
      : "";
    aiSnap = `${aiDay.sessions || 0}:${(aiDay.segs || []).length}:${list.length}:${Math.round(aiDay.wall || aiDay.min || 0)}:${Object.keys(aiDay.models || {}).length}:${Math.round(modelTok)}:${Object.keys(aiDay.by || {}).length}:${Math.round(agentWall)}${deckKeyCount ? `:${deckKeyCount}` : ""}${sessProjSig ? `:${sessProjSig}` : ""}`;
  }
  const lastGameEnd = gameSegs.length ? Number(gameSegs[gameSegs.length - 1]?.[1]) || 0 : 0;
  const gameSnap = gameSegs.length ? `${gameSegs.length}:${lastGameEnd}` : "";
  const pomo = readPomoDayState(cfg, dayKey);
  const pomoSnap = resolvePomoSnapshotKey(pomo.freshPomoN, prevSnap?.pomoSnap || "", pomo.hasPomoEntry);
  return { has, mtime, workSnap, aiSnap, gameSnap, pomoSnap };
}

function snapMatches(prev, next) {
  return Boolean(
    prev
    && prev.has === next.has
    && prev.mtime === next.mtime
    && prev.workSnap === next.workSnap
    && prev.aiSnap === next.aiSnap
    && prev.gameSnap === next.gameSnap
    && (prev.pomoSnap || "") === (next.pomoSnap || "")
    && prev.summary,
  );
}

function buildTodayOverviewSig({ realNow, bounds, has, content, autoKeys }) {
  const autoSig = autoKeys ? [...autoKeys].sort().join(",") : "";
  return `${realNow}|${bounds?.start ?? ""}:${bounds?.end ?? ""}|${has ? `${content.length}:${fastHash(content)}` : "missing"}|${autoSig}`;
}

/**
 * Release in-memory overview caches while keeping `overview-cache.json` on disk.
 */
export function clearOverviewMemory(plugin) {
  if (!plugin) return;
  plugin._overviewCache = null;
  plugin._overviewModelCache = null;
  plugin._overviewMeta = null;
}

/**
 * Incrementally load `totalDays` (default 400) of journal/AI/game overview summaries.
 * Immediately returns the most recent `initialDays` (plus any already-cached history)
 * and streams older uncached chunks via `onUpdate` without blocking the UI thread.
 */
export async function loadOverviewHistory(plugin, {
  totalDays = 400,
  initialDays = 90,
  forceRefresh = false,
  onUpdate = null,
  signal = null,
} = {}) {
  const cfg = plugin.settings;
  const projectRegistry = plugin.agentDeckBridge?.getProjectRegistry?.({ days: Math.max(45, totalDays) }) || null;
  const cfgSig = overviewCfgSig(cfg, projectRegistry);
  if (forceRefresh) plugin._overviewModelCache = null;
  const cache = await ensureOverviewCache(plugin, cfgSig);
  const today = plugin.today();
  const todayStr = today.format("YYYY-MM-DD");
  const aiStore = cfg.showAi !== false ? await plugin.aiUsage({ skipScan: true }) : null;
  const gLog = cfg.trackGames ? await plugin.gameLog() : null;

  const nowDt = new Date();
  const realNow = normalize(nowDt.getHours() * 60 + nowDt.getMinutes(), cfg);
  const vaultNotesByDate = collectVaultNoteCountsByDate(plugin);

  const buildChronologicalModelFrom = (arr, maxOffsetBack) => {
    const list = [];
    for (let i = maxOffsetBack; i >= 0; i--) {
      if (!arr[i]) continue;
      const vn = vaultNotesByDate.get(arr[i].date) || 0;
      list.push(vn > 0 ? { ...arr[i], vaultNotesN: vn } : arr[i]);
    }
    return buildOverviewModel(list, cfg);
  };

  const prevModel = !forceRefresh ? plugin._overviewModelCache : null;
  if (
    prevModel
    && prevModel.cfgSig === cfgSig
    && prevModel.todayStr === todayStr
    && prevModel.totalDays === totalDays
    && prevModel.loadedDays >= totalDays
    && prevModel.model
    && Array.isArray(prevModel.rawByOffset)
    && Array.isArray(prevModel.metaByOffset)
    && Array.isArray(prevModel.snapByOffset)
  ) {
    let changed = 0;
    let dirtyFast = false;
    for (let i = 0; i < totalDays; i++) {
      if (signal?.aborted || plugin._unloaded) break;
      const meta = prevModel.metaByOffset[i];
      if (!meta) { changed = -1; break; }
      const { dateStr, dayKey, filePath } = meta;
      const file = plugin.app?.vault?.getAbstractFileByPath?.(filePath);
      const has = isVaultFile(file);
      const isToday = i === 0;
      const aiDay = aiPick(aiStore?.days?.[dayKey], cfg);
      const gameSegs = gLog?.days?.[dayKey] || [];
      const prevSnap = prevModel.snapByOffset[i];
      const snap = dayInputSnapshot(file, has, cfg, dayKey, aiDay, gameSegs, projectRegistry, prevSnap);

      if (!isToday && snapMatches(prevSnap, snap)) continue;

      let content = "";
      if (has) {
        if (isToday) {
          content = typeof plugin.readEffectiveJournal === "function"
            ? (await plugin.readEffectiveJournal(file, { live: true })).content
            : await plugin.readLiveContent(file);
        } else {
          content = await plugin.app.vault.cachedRead(file);
        }
      }
      const autoKeys = typeof plugin.autoKeys === "function" ? plugin.autoKeys(dayKey) : new Set();
      const bounds = resolveDayBounds(cfg, dayKey).bounds;
      if (isToday) {
        const nextTodaySig = buildTodayOverviewSig({ realNow, bounds, has, content, autoKeys });
        if (snapMatches(prevModel.snapByOffset[0], snap) && prevModel.todaySig === nextTodaySig) continue;
        prevModel.todaySig = nextTodaySig;
      }
      const pomo = readPomoDayState(cfg, dayKey);
      const summary = extractOverviewDay({
        dateStr,
        dayKey,
        path: has ? file.path : filePath,
        has,
        content,
        cfg,
        now: isToday ? realNow : 0,
        isToday,
        bounds,
        aiDay,
        gameSegs,
        autoKeys,
        projectRegistry,
        pomoDone: pomo.pomoDone,
        pomoInterrupted: pomo.pomoInterrupted,
        prevPomoN: prevSnap?.summary?.pomoN || cache.entries[dateStr]?.summary?.pomoN || 0,
        hasPomoEntry: pomo.hasPomoEntry,
      });
      prevModel.rawByOffset[i] = summary;
      prevModel.snapByOffset[i] = { ...snap, summary };
      if (!isToday) {
        cache.entries[dateStr] = { ...snap, summary };
        dirtyFast = true;
      }
      changed++;
    }
    if (changed === 0 && !(signal?.aborted || plugin._unloaded)) {
      return { model: prevModel.model, loadedDays: totalDays, totalDays, loadingMore: false };
    }
    if (changed > 0 && !(signal?.aborted || plugin._unloaded)) {
      prevModel.model = buildChronologicalModelFrom(prevModel.rawByOffset, totalDays - 1);
      if (dirtyFast) saveOverviewCache(plugin, cache, todayStr).catch(() => {});
      return { model: prevModel.model, loadedDays: totalDays, totalDays, loadingMore: false };
    }
  }

  const rawByOffset = new Array(totalDays);
  const metaByOffset = new Array(totalDays);
  const snapByOffset = new Array(totalDays);
  let todaySig = "";
  let dirty = false;
  let parsedInBatch = 0;

  const resolveDay = async (offsetBack) => {
    const mDate = today.clone().subtract(offsetBack, "days");
    const dateStr = mDate.format("YYYY-MM-DD");
    const dayKey = mDate.format(cfg.format);
    const filePath = plugin.journalPath(mDate);
    metaByOffset[offsetBack] = { dateStr, dayKey, filePath };
    const file = plugin.app?.vault?.getAbstractFileByPath?.(filePath);
    const has = isVaultFile(file);
    const isToday = offsetBack === 0;
    const aiDay = aiPick(aiStore?.days?.[dayKey], cfg);
    const gameSegs = gLog?.days?.[dayKey] || [];
    const cached = !isToday && !forceRefresh ? cache.entries[dateStr] : null;
    const prevEntry = !isToday ? cache.entries[dateStr] : null;
    const snap = dayInputSnapshot(file, has, cfg, dayKey, aiDay, gameSegs, projectRegistry, prevEntry);

    if (snapMatches(cached, snap)) {
      rawByOffset[offsetBack] = cached.summary;
      snapByOffset[offsetBack] = cached;
      return false;
    }

    let content = "";
    if (has) {
      if (isToday) {
        content = typeof plugin.readEffectiveJournal === "function"
          ? (await plugin.readEffectiveJournal(file, { live: true })).content
          : await plugin.readLiveContent(file);
      } else {
        content = await plugin.app.vault.cachedRead(file);
      }
    }

    const autoKeys = typeof plugin.autoKeys === "function" ? plugin.autoKeys(dayKey) : new Set();
    const bounds = resolveDayBounds(cfg, dayKey).bounds;
    const pomo = readPomoDayState(cfg, dayKey);
    const summary = extractOverviewDay({
      dateStr,
      dayKey,
      path: has ? file.path : filePath,
      has,
      content,
      cfg,
      now: isToday ? realNow : 0,
      isToday,
      bounds,
      aiDay,
      gameSegs,
      autoKeys,
      projectRegistry,
      pomoDone: pomo.pomoDone,
      pomoInterrupted: pomo.pomoInterrupted,
      prevPomoN: prevEntry?.summary?.pomoN || 0,
      hasPomoEntry: pomo.hasPomoEntry,
    });
    const stored = { ...snap, summary };
    rawByOffset[offsetBack] = summary;
    snapByOffset[offsetBack] = stored;
    if (isToday) {
      todaySig = buildTodayOverviewSig({ realNow, bounds, has, content, autoKeys });
    } else {
      cache.entries[dateStr] = stored;
      dirty = true;
    }
    parsedInBatch++;
    return true;
  };

  const buildChronologicalModel = (maxOffsetBack) => buildChronologicalModelFrom(rawByOffset, maxOffsetBack);
  const saveModelCache = (model, loadedDays) => {
    if (signal?.aborted || plugin._unloaded || loadedDays < totalDays) return;
    plugin._overviewModelCache = {
      cfgSig,
      todayStr,
      totalDays,
      metaByOffset,
      rawByOffset,
      snapByOffset,
      todaySig,
      model,
      loadedDays,
    };
  };

  const firstSpan = Math.min(totalDays, Math.max(1, initialDays));
  for (let i = 0; i < firstSpan; i++) {
    if (signal?.aborted || plugin._unloaded) break;
    await resolveDay(i);
    if (parsedInBatch >= 10) {
      parsedInBatch = 0;
      await yieldMacro();
    }
  }

  // Also grab older days immediately when already cached (zero file I/O) or when total <= initial.
  let contiguousLoaded = firstSpan;
  let allOlderCached = true;
  if (totalDays > firstSpan && !forceRefresh) {
    for (let i = firstSpan; i < totalDays; i++) {
      const dateStr = today.clone().subtract(i, "days").format("YYYY-MM-DD");
      if (!cache.entries[dateStr]?.summary) { allOlderCached = false; break; }
    }
    if (allOlderCached) {
      for (let i = firstSpan; i < totalDays; i++) {
        if (signal?.aborted || plugin._unloaded) break;
        await resolveDay(i);
      }
      contiguousLoaded = totalDays;
    }
  }

  const loadingMore = contiguousLoaded < totalDays && !(signal?.aborted || plugin._unloaded);
  const initialModel = buildChronologicalModel(contiguousLoaded - 1);

  if (loadingMore) {
    (async () => {
      let lastYield = 0;
      let sinceNotify = 0;
      for (let i = contiguousLoaded; i < totalDays; i++) {
        if (signal?.aborted || plugin._unloaded) return;
        const parsed = await resolveDay(i);
        contiguousLoaded = i + 1;
        if (parsed) {
          lastYield++;
          sinceNotify++;
        }
        if (lastYield >= 12) {
          lastYield = 0;
          await yieldMacro();
        }
        if (sinceNotify >= 80 && typeof onUpdate === "function" && !(signal?.aborted || plugin._unloaded)) {
          sinceNotify = 0;
          onUpdate({
            model: buildChronologicalModel(contiguousLoaded - 1),
            loadedDays: contiguousLoaded,
            totalDays,
            done: false,
          });
        }
      }
      if (signal?.aborted || plugin._unloaded) return;
      if (dirty) await saveOverviewCache(plugin, cache, todayStr);
      const doneModel = buildChronologicalModel(contiguousLoaded - 1);
      saveModelCache(doneModel, contiguousLoaded);
      if (typeof onUpdate === "function") {
        onUpdate({
          model: doneModel,
          loadedDays: contiguousLoaded,
          totalDays,
          done: true,
        });
      }
    })().catch((e) => console.error("[nautilus-spiral] overview background load failed", e));
  } else {
    saveModelCache(initialModel, contiguousLoaded);
    if (dirty) saveOverviewCache(plugin, cache, todayStr).catch(() => {});
  }

  return {
    model: initialModel,
    loadedDays: contiguousLoaded,
    totalDays,
    loadingMore,
  };
}

/**
 * Reveal the sidebar Spiral view and jump to the target `YYYY-MM-DD` date.
 */
export async function openDayInSpiral(plugin, dateStr) {
  if (!plugin || !dateStr) return;
  const targetUtc = Date.parse(`${dateStr}T00:00:00Z`);
  const todayUtc = Date.parse(`${plugin.today().format("YYYY-MM-DD")}T00:00:00Z`);
  if (!Number.isFinite(targetUtc) || !Number.isFinite(todayUtc)) return;
  const offset = Math.round((targetUtc - todayUtc) / 86400000);
  await plugin.activate(true, true);
  for (const v of plugin.views?.() || []) {
    if (v.offset !== offset) v.go(offset);
  }
}

/**
 * Load user overview annotations (`overview-meta.json`) from plugin directory.
 */
export async function loadOverviewMeta(plugin) {
  if (!plugin._overviewMeta) {
    const raw = await plugin.host?.readVaultJson?.(
      plugin.app?.vault?.adapter,
      plugin.overviewMetaPath,
      null,
    );
    plugin._overviewMeta = normalizeOverviewMeta(raw);
  }
  const iosState = await loadMergedIosState(plugin);
  return iosState ? applyIosSidecarToOverviewMeta(plugin._overviewMeta, iosState) : plugin._overviewMeta;
}

/**
 * Persist user overview annotations (`overview-meta.json`) to plugin directory.
 */
export async function saveOverviewMeta(plugin, meta) {
  const clean = normalizeOverviewMeta(meta);
  plugin._overviewMeta = clean;
  if (!plugin.overviewMetaPath || !plugin.host?.writeVaultJson || !plugin.app?.vault?.adapter) return false;
  try {
    await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.overviewMetaPath, clean);
    return true;
  } catch (e) {
    console.error("[nautilus-spiral] overview meta write failed", e);
    return false;
  }
}

/**
 * Append a one-line review note to the specified day's journal (or copy to clipboard if missing).
 */
export async function appendOverviewNoteToJournal(plugin, dateStr, path, noteText) {
  const text = String(noteText || "").trim();
  if (!text) return false;
  const line = `- 📝 ${t("overview.journal_note_prefix_tpl", { v0: dateStr })}${text}`;
  const file = path ? plugin.app?.vault?.getAbstractFileByPath?.(path) : null;
  if (isVaultFile(file)) {
    let targetLine = 0;
    await plugin.editFile(file, (lines) => {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      targetLine = lines.length;
      lines.push(line);
      return 1;
    });
    new OB.Notice(t("overview.note_written_journal"));
    await plugin.openLine(file, targetLine);
    return true;
  }
  await plugin.host?.writeClipboard?.(line);
  new OB.Notice(t("overview.note_copied_no_journal"));
  return false;
}

/**
 * Append a multi-day review suggestion block to today's daily note.
 */
export async function appendOverviewSuggestionToToday(plugin, markdown) {
  const md = String(markdown || "").trim();
  if (!md) return false;
  const file = typeof plugin.ensureTodayFile === "function"
    ? await plugin.ensureTodayFile({ manualTrigger: true, missingNoticeKey: "reviewView.today_s_daily_note_does" })
    : null;
  if (!isVaultFile(file)) return false;
  let targetLine = 0;
  await plugin.editFile(file, (lines) => {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines.length) lines.push("");
    targetLine = lines.length;
    lines.push(...splitLines(md));
    return 1;
  });
  await plugin.openLine(file, targetLine);
  new OB.Notice(t("reviewView.appended_review_card_to_today"));
  return true;
}
