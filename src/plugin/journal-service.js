import { parseContinuationRef, projectDeckWork } from "../core/deck-work.js";
import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { projectAiDay } from "../core/ai-core.js";
import {
  SPIRAL_DEFAULT_JOURNAL_POLICY,
  isSameJournalPolicy,
  normalizeSpiralJournalPolicy,
} from "../core/constants.js";
import { fastHash } from "../core/cache-sig.js";
import { getHooks } from "../core/hooks.js";
import {
  applyMirrorLines,
  detectJournal,
  diffLines,
  mainOf,
  markMain,
  parseJournal,
  parseMirrorEmbed,
  parseStatusPrefix,
} from "../core/journal.js";
import { taskPriority } from "../core/priority.js";
import { settleDoneTasks } from "../core/timing-rules.js";
import { applyWork, capacity, clipWorkedToMinute, schedule } from "../core/schedule.js";
import { classifyTaskKw } from "../core/task-semantics.js";
import { fmtDate, journalDayCutoff, normalize, resolveDayBounds, workKey } from "../core/time.js";
import { LIST_RE, findBlockIdLine, joinFolder, splitLines, trimSlash } from "../core/tokens.js";
import {
  detectObsidianDailyTemplatePath,
  expandSpiralTemplateVars,
  resolveSpiralTemplateFile,
} from "../core/welcome-guide.js";
import { loadMergedIosState, withIosSidecarConfig } from "./ios-state-service.js";
import { isMarkdownView, isVaultFile } from "../host/obsidian-guards.js";
import { openStandaloneJournalSetupModal } from "../ui/modals/journal-setup-modal.js";

/**
 * Memoized parseJournal + mainline marker cache (up to 8 entries by path/content/config signature).
 */
export function getParsedSpiralJournal(plugin, path, content, cfg = plugin.settings) {
  const cache = (plugin.spiralJournalCache ||= new Map());
  const sig = JSON.stringify([cfg.dayStart, cfg.dayEnd, cfg.dayCutoff, cfg.defaultDur, cfg.priorityMarkers, cfg.showMain !== false, !!cfg.topLevelBudgetOnly]);
  const entry = cache.get(path);
  if (entry?.content === content && entry.sig === sig) return entry;
  const items = parseJournal(content, cfg);
  const M = mainOf(cfg.showMain !== false ? content : "");
  markMain(items, M);
  const parsed = { content, sig, items, M };
  cache.delete(path);
  cache.set(path, parsed);
  if (cache.size > 8) cache.delete(cache.keys().next().value);
  return parsed;
}

/**
 * Build items, calendar overlays, settled work segments, and scheduled plan for one day.
 */
export function prepareSpiralDayData(plugin, file, date, { aiDay = null, content, mirrorMap, continuationOrigins = null, dayKey, realNow, realRel, now, dayRel, bounds, playing = false, cfgOverride = null }) {
  const cfg = cfgOverride || plugin.settings;
  const parsed = getParsedSpiralJournal(plugin, file.path, content, cfg);
  const items = parsed.items.map((item) => {
    const mirror = mirrorMap.get(item.line);
    return mirror ? { ...item, mirror } : { ...item };
  });
  const continued = aiDay?._fromDeck ? projectDeckWork(items, splitLines(content), aiDay) : [];
  if (continued.length && continuationOrigins?.size) {
    for (const c of continued) {
      const orig = continuationOrigins.get(c.line);
      if (!orig) continue;
      c.mirror = { path: orig.path, line: orig.line, blockId: orig.blockId, rawLine: orig.rawLine };
      if (orig.kw) c.kw = orig.kw;
      c.state = orig.state || "open";
      if (orig.priority) c.priority = orig.priority;
      if (orig.paused) c.paused = true;
    }
  }
  const cal = plugin.withCalendar(items, date);
  const done = cfg.doneTimes[dayKey] || {};
  const orphans = applyWork(items, cfg, dayKey, realNow, realRel, bounds);
  orphans.push(...continued);
  settleDoneTasks(items, done, { playing, cfg });
  if (playing) {
    for (const o of orphans) o._fullSegs = o.segs.map(([a, b]) => [a, b]);
    clipWorkedToMinute(items, orphans, now);
  }
  const plan = schedule(items, cfg, now, dayRel, bounds);
  return { items, M: parsed.M, cal, orphans, plan };
}

/**
 * Resolve a journal file's dayKey with basename fallback when the path lies outside `cfg.folder`.
 */
export function resolveJournalDayKey(plugin, file) {
  if (!file) return "";
  return (typeof plugin?.journalKey === "function" ? plugin.journalKey(file) : "") || file.basename || "";
}

/**
 * Evaluate one day's journal end-to-end: read content (+ optional mirror embeds),
 * merge calendar overlays, apply workLog, settle done tasks, schedule queue, and compute capacity.
 */
export async function evaluateJournalDay(plugin, {
  file = undefined,
  date = null,
  live = true,
  includeMirrors = true,
  includeCapacity = true,
  now = null,
  dayRel = 0,
  aiDay = undefined,
} = {}) {
  const iosState = await loadMergedIosState(plugin);
  const cfg = iosState ? withIosSidecarConfig(plugin.settings, iosState) : plugin.settings;
  const targetDate = date || plugin.today();
  const targetFile = file !== undefined
    ? file
    : (typeof plugin.todayFile === "function"
      ? plugin.todayFile()
      : plugin.app?.vault?.getAbstractFileByPath?.(plugin.journalPath(targetDate)));
  const dayKey = isVaultFile(targetFile) ? resolveJournalDayKey(plugin, targetFile) : targetDate.format(cfg.format);
  const nowMin = now != null ? now : (() => {
    const m = OB.moment();
    return normalize(m.hours() * 60 + m.minutes(), cfg);
  })();
  const { bounds, start: S, end: E } = resolveDayBounds(cfg, dayKey);
  if (!isVaultFile(targetFile)) {
    return {
      file: null,
      date: targetDate,
      dayKey,
      now: nowMin,
      bounds,
      S,
      E,
      raw: "",
      content: "",
      mirrorMap: new Map(),
      items: [],
      M: null,
      cal: null,
      orphans: [],
      plan: null,
      C: null,
    };
  }
  let raw = "", content = "", mirrorMap = new Map(), continuationOrigins = new Map();
  if (includeMirrors) {
    const eff = typeof plugin.readEffectiveJournal === "function"
      ? await plugin.readEffectiveJournal(targetFile, { live })
      : await readEffectiveJournalContent(plugin, targetFile, { live });
    raw = eff.raw;
    content = eff.content;
    mirrorMap = eff.mirrorMap;
    continuationOrigins = eff.continuationOrigins || new Map();
  } else {
    raw = live
      ? (typeof plugin.readLiveContent === "function" ? await plugin.readLiveContent(targetFile) : await readLiveJournalContent(plugin, targetFile))
      : await plugin.app.vault.read(targetFile);
    content = raw;
  }
  const resolvedAiDay = aiDay !== undefined
    ? aiDay
    : (() => {
      const rawAi = cfg.showAi !== false ? plugin.deckAiStore?.()?.days?.[dayKey] || null : null;
      return rawAi?._fromDeck ? projectAiDay(rawAi, cfg) : null;
    })();
  const dayOpts = { aiDay: resolvedAiDay, content, mirrorMap, continuationOrigins, dayKey, realNow: nowMin, realRel: dayRel, now: nowMin, dayRel, bounds, playing: false };
  const prep = typeof plugin.prepareSpiralDay === "function"
    ? plugin.prepareSpiralDay(targetFile, targetDate, dayOpts)
    : prepareSpiralDayData(plugin, targetFile, targetDate, dayOpts);
  const C = includeCapacity ? capacity(prep.items, prep.plan, cfg, nowMin, dayRel, bounds) : null;
  return { file: targetFile, date: targetDate, dayKey, now: nowMin, bounds, S, E, raw, content, mirrorMap, continuationOrigins, ...prep, C };
}

function resolveVaultTargetFile(plugin, targetPath, sourcePath = "") {
  const clean = String(targetPath || "").trim();
  if (!clean) return null;
  const fromCache = plugin.app?.metadataCache?.getFirstLinkpathDest?.(clean, sourcePath || "");
  if (isVaultFile(fromCache) || fromCache?.path) return fromCache;
  const direct = clean.endsWith(".md") ? clean : `${clean}.md`;
  const byDirect = plugin.app?.vault?.getAbstractFileByPath?.(direct);
  if (isVaultFile(byDirect) || byDirect?.path) return byDirect;
  const folder = trimSlash(plugin.settings?.folder || "");
  if (folder && !direct.includes("/")) {
    const byFolder = plugin.app?.vault?.getAbstractFileByPath?.(joinFolder(folder, direct));
    if (isVaultFile(byFolder) || byFolder?.path) return byFolder;
  }
  return null;
}

/**
 * Resolve embedded mirror lines (`![[note#^block]]`) and cross-day continuation origin lines into virtual metadata + dependency signature.
 */
export async function resolveJournalMirrorLines(plugin, content, sourcePath = "") {
  const lines = splitLines(content);
  const resolvedByLine = new Map();
  const continuationOrigins = new Map();
  let fence = null;
  const embeds = [];
  const contRefs = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!fence) {
      const open = /^\s*(`{3,}|~{3,})/.exec(raw)?.[1];
      if (open) { fence = open; continue; }
    } else {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(raw)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length) fence = null;
      continue;
    }
    const m = parseMirrorEmbed(raw);
    if (m) { embeds.push([i, raw, m]); continue; }
    const cr = parseContinuationRef(raw);
    if (cr) contRefs.push([i, cr]);
  }
  if (!embeds.length && !contRefs.length) {
    return { content: String(content || ""), mirrorMap: new Map(), continuationOrigins, sig: "" };
  }
  const deck = plugin.agentDeck?.();
  const textCache = new Map();
  const readCachedLines = async (dest) => {
    let txt = textCache.get(dest.path);
    if (txt === undefined) {
      txt = typeof plugin.readLiveContent === "function" ? await plugin.readLiveContent(dest) : await plugin.app.vault.cachedRead(dest);
      textCache.set(dest.path, txt);
    }
    return splitLines(txt);
  };
  for (const [idx, raw, m] of embeds) {
    let rec = null;
    if (deck && typeof deck.resolveMirrorLine === "function") {
      try { rec = await deck.resolveMirrorLine(raw, sourcePath); } catch { rec = null; }
    }
    if (!rec) {
      const dest = plugin.app?.metadataCache?.getFirstLinkpathDest?.(m.target, sourcePath || "");
      if (isVaultFile(dest) || dest?.path) {
        try {
          const srcLines = await readCachedLines(dest);
          const found = findBlockIdLine(srcLines, m.blockId);
          if (found >= 0) rec = { path: dest.path, line: found, blockId: m.blockId, rawLine: srcLines[found] };
        } catch { /* unreadable mirror target */ }
      }
    }
    if (rec) resolvedByLine.set(idx, rec);
  }
  for (const [idx, cr] of contRefs) {
    const dest = resolveVaultTargetFile(plugin, cr.targetPath, sourcePath);
    if (!isVaultFile(dest) && !dest?.path) continue;
    try {
      const srcLines = await readCachedLines(dest);
      const found = findBlockIdLine(srcLines, cr.blockId);
      if (found < 0) continue;
      const rawLine = srcLines[found] || "";
      const lm = LIST_RE.exec(rawLine);
      const parsedStatus = lm ? parseStatusPrefix(lm[2]) : null;
      const cls = parsedStatus?.kwName ? classifyTaskKw(parsedStatus.kwName) : null;
      const priority = parsedStatus?.prio || taskPriority(rawLine, false) || "";
      continuationOrigins.set(idx, {
        path: dest.path,
        line: found,
        blockId: cr.blockId,
        rawLine,
        kw: cls?.kw || "",
        state: cls?.state && cls.state !== "none" ? cls.state : "open",
        priority,
        paused: Boolean(cls?.paused),
      });
      if (!plugin._continuationSources) plugin._continuationSources = new Set();
      plugin._continuationSources.add(dest.path);
    } catch { /* unreadable continuation origin */ }
  }
  const applied = resolvedByLine.size ? applyMirrorLines(content, resolvedByLine) : { content: String(content || ""), mirrorMap: new Map() };
  if (!plugin._mirrorSources) plugin._mirrorSources = new Set();
  for (const mr of applied.mirrorMap.values()) {
    if (mr?.path) plugin._mirrorSources.add(mr.path);
  }
  const mirrorSig = [...applied.mirrorMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ln, mr]) => `${ln}:${mr.path}:${mr.line}:${fastHash(mr.rawLine || "")}`);
  const contSig = [...continuationOrigins.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([ln, orig]) => `c:${ln}:${orig.path}:${orig.line}:${fastHash(orig.rawLine || "")}`);
  return { content: applied.content, mirrorMap: applied.mirrorMap, continuationOrigins, sig: [...mirrorSig, ...contSig].join("|") };
}

export function openSpiralItem(plugin, file, item, leaf, opts) {
  if (item.cal && item.cal.url) plugin.host.openExternalUrl(item.cal.url);
  else if (item.cal && plugin.host.isMacDesktop()) plugin.host.openAppleCalendarApp();
  else if (item?.mirror?.path) {
    const mf = plugin.app.vault.getAbstractFileByPath(item.mirror.path);
    if (isVaultFile(mf)) return plugin.openLine(mf, item.mirror.line, leaf, opts);
    return plugin.openLine(file, item.line, leaf, opts);
  } else return plugin.openLine(file, item.line, leaf, opts);
}

export async function readLiveJournalContent(plugin, file) {
  const view = findJournalSourceView(plugin, file);
  if (view) return view.editor.getValue();
  return typeof plugin.app.vault.cachedRead === "function"
    ? plugin.app.vault.cachedRead(file)
    : plugin.app.vault.read(file);
}

/**
 * Read a daily note (live editor or disk) and resolve any `![[note#^block]]` mirror embeds.
 */
export async function readEffectiveJournalContent(plugin, file, { live = true } = {}) {
  const raw = live ? await readLiveJournalContent(plugin, file) : await plugin.app.vault.read(file);
  const resolved = await resolveJournalMirrorLines(plugin, raw, file.path);
  return { raw, ...resolved };
}

export async function editJournalFile(plugin, file, fn) {
  return plugin.journalQueue.enqueue(file, async () => {
    const view = findJournalSourceView(plugin, file);
    if (view) {
      const ed = view.editor;
      const beforeText = ed.getValue();
      const before = splitLines(beforeText);
      const lines = [...before];
      const n = fn(lines);
      if (!n) return 0;
      if (lines.length === before.length) {
        const changes = [];
        lines.forEach((l, i) => {
          if (l !== before[i]) changes.push({ from: { line: i, ch: 0 }, to: { line: i, ch: before[i].length }, text: l });
        });
        if (changes.length) ed.transaction({ changes });
      } else {
        const ch = diffLines(beforeText, lines.join("\n"));
        if (ch) ed.transaction({ changes: [ch] });
      }
      return n;
    }
    let n = 0;
    await plugin.app.vault.process(file, (text) => {
      const eol = text.includes("\r\n") ? "\r\n" : "\n";
      const lines = splitLines(text);
      n = fn(lines);
      return n ? lines.join(eol) : text;
    });
    return n;
  }, { tag: "edit-file" });
}

export async function editJournalTasks(plugin, path, keys, fn, hintOrOpts = null) {
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!isVaultFile(file)) return 0;
  const opts = typeof hintOrOpts === "number" ? { hint: hintOrOpts } : (hintOrOpts || {});
  const { hint = null, lineByKey = null, filter = null } = opts;
  return editJournalFile(plugin, file, (lines) => {
    const open = parseJournal(lines.join("\n"), plugin.settings)
      .filter((i) => i.kind === "task" && i.state === "open" && (!filter || filter(i)));
    const used = new Set();
    let n = 0;
    for (const k of keys) {
      const hits = open.filter((i) => workKey(i.label) === k).map((i) => i.line);
      const pref = lineByKey?.get?.(k) ?? hint;
      const at = (pref != null && hits.includes(pref) && !used.has(pref)) ? pref : hits.find((ln) => !used.has(ln));
      if (at == null) continue;
      used.add(at);
      const next = fn(lines[at]);
      if (next !== lines[at]) { lines[at] = next; n++; }
    }
    return n;
  });
}

export async function setDayBounds(plugin, dayKey, kind, tm) {
  const all = (plugin.settings.dayBounds ||= {});
  const b = (all[dayKey] ||= {});
  if (tm == null) delete b[kind];
  else b[kind] = tm;
  if (!Object.keys(b).length) delete all[dayKey];
  await plugin.saveData(plugin.settings);
  plugin.refresh();
}

export async function applyDaySchedule(plugin, next, label = "") {
  const s = plugin.settings;
  const cutoffChanged = Number(s.dayCutoff ?? 4) !== Number(next.dayCutoff ?? 4);
  s.dayStart = next.dayStart;
  s.dayEnd = next.dayEnd;
  s.dayCutoff = next.dayCutoff;
  s.scheduleUserSet = true;
  plugin.dismissScheduleCheckin?.({ save: false, refresh: false });
  plugin.pastDayCache?.clear();
  if (cutoffChanged) {
    plugin.cal?.cache?.clear?.();
    plugin._revFileCache?.clear?.();
  }
  await plugin.saveData(s);
  if (cutoffChanged) plugin.app.workspace.trigger("nautilus-spiral:day-cutoff-changed");
  plugin.refresh();
  plugin.refreshCapacity();
  if (label) new OB.Notice(t("plugin.schedule_switched_tpl", { v0: label }));
}

export function findJournalSourceView(plugin, file) {
  if (!plugin.app?.workspace?.iterateAllLeaves) return null;
  let view = null;
  plugin.app.workspace.iterateAllLeaves((l) => {
    if (!view && isMarkdownView(l.view) && l.view.file?.path === file.path && l.view.getMode() === "source") view = l.view;
  });
  return view;
}

export async function readJournalContent(plugin, file) {
  const v = findJournalSourceView(plugin, file);
  return v ? v.editor.getValue() : plugin.app.vault.read(file);
}

export async function writeJournalUnlocked(plugin, file, base, next) {
  if (base === next) return true;
  const v = findJournalSourceView(plugin, file);
  if (v) {
    if (v.editor.getValue() !== base) return false;
    const ch = diffLines(base, next);
    if (ch) v.editor.transaction({ changes: [ch] });
    return true;
  }
  let ok = false;
  await plugin.app.vault.process(file, (cur) => {
    ok = cur === base;
    return ok ? next : cur;
  });
  return ok;
}

export async function writeJournalContent(plugin, file, base, next) {
  if (base === next) return true;
  return plugin.journalQueue.enqueue(file, () => writeJournalUnlocked(plugin, file, base, next), { tag: "write-journal" });
}

export function getTodayMoment(plugin) {
  const m = OB.moment();
  const cutoff = journalDayCutoff(plugin.settings);
  if (m.hours() * 60 + m.minutes() < cutoff * 60) m.subtract(1, "day");
  return m.startOf("day");
}

export function getJournalPath(plugin, m) {
  return joinFolder(plugin.settings.folder, `${m.format(plugin.settings.format)}.md`);
}

export function getJournalKey(plugin, file) {
  const folder = trimSlash(plugin.settings.folder);
  const p = trimSlash(file?.path);
  if (!/\.md$/i.test(p)) return "";
  const prefix = folder ? folder + "/" : "";
  if (prefix && !p.startsWith(prefix)) return "";
  return p.slice(prefix.length, -3);
}

export function detectAndSyncJournalConfig(plugin) {
  const cfg = plugin.settings;
  if (cfg.journalAuto === false) return { folder: cfg.folder, format: cfg.format, from: t("journal.set_manually") };
  const det = detectJournal(plugin.app, cfg);
  if (det.folder !== cfg.folder || det.format !== cfg.format) {
    cfg.folder = det.folder;
    cfg.format = det.format;
    plugin.saveSoon();
  }
  return det;
}

export function getJournalSeed(plugin, d) {
  return getHooks().journalSeedProvider?.(d) ?? `---\ndate: ${d.format("YYYY-MM-DD")}\n---\n`;
}

export function getOwnSpiralJournalPolicy(plugin) {
  return normalizeSpiralJournalPolicy(plugin.settings.journalPolicy, {
    legacyAutoCreate: plugin.settings.autoCreateJournal !== false,
  });
}

export function getEffectiveJournalPolicy(plugin) {
  const own = getOwnSpiralJournalPolicy(plugin);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  const peerRaw = typeof deck?.getOwnJournalPolicy === "function" ? deck.getOwnJournalPolicy() : null;
  if (!peerRaw) return own;
  const peer = normalizeSpiralJournalPolicy(peerRaw);
  const peerWins = (peer.configured && !own.configured)
    || (peer.updatedAt > own.updatedAt && (peer.configured || !own.configured));
  if (peerWins && !isSameJournalPolicy(own, peer)) {
    plugin.settings.journalPolicy = { ...peer };
    delete plugin.settings.autoCreateJournal;
    if (plugin.saveSoon) plugin.saveSoon();
    else plugin.saveData?.(plugin.settings)?.catch?.(() => {});
    return peer;
  }
  return peerWins ? peer : own;
}

export async function applySharedSpiralJournalPolicy(plugin, policy, { from = "" } = {}) {
  if (from === "nautilus-spiral" || !policy) return;
  const incoming = normalizeSpiralJournalPolicy(policy);
  const own = getOwnSpiralJournalPolicy(plugin);
  if (own.configured && incoming.updatedAt > 0 && own.updatedAt > incoming.updatedAt) return;
  if (isSameJournalPolicy(own, incoming)) return;
  plugin.settings.journalPolicy = { ...incoming };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  if (plugin.app.setting?.activeTab === plugin.settingTab && plugin.settingTab?.containerEl?.isConnected) {
    plugin.settingTab.display();
  }
}

export async function updateSpiralJournalPolicy(plugin, patch = {}) {
  const cur = getEffectiveJournalPolicy(plugin);
  const next = normalizeSpiralJournalPolicy({
    ...SPIRAL_DEFAULT_JOURNAL_POLICY,
    ...cur,
    ...patch,
    configured: patch.configured ?? true,
    updatedAt: Number(patch.updatedAt) || Date.now(),
  });
  plugin.settings.journalPolicy = { ...next };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  try { await deck?.applySharedJournalPolicy?.(next, { from: "nautilus-spiral" }); } catch { /* ignore */ }
  try { plugin.app?.workspace?.trigger?.("shared:journal-policy-changed", { from: "nautilus-spiral", policy: next }); } catch { /* ignore */ }
  return next;
}

export async function promptSpiralJournalPolicyIfNeeded(plugin, { day = "", targetPath = "", manualTrigger = false } = {}) {
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.configured && !manualTrigger) return { saved: true, policy };
  const todayM = plugin.today();
  const dayStr = day || fmtDate(todayM, "YYYY-MM-DD");
  const pathStr = targetPath || plugin.journalPath(todayM);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  if (typeof deck?.promptJournalPolicyIfNeeded === "function") {
    return deck.promptJournalPolicyIfNeeded({
      day: dayStr,
      targetPath: pathStr,
      caller: "nautilus-spiral",
      manualTrigger,
    });
  }
  return openStandaloneJournalSetupModal(plugin, {
    day: dayStr,
    targetPath: pathStr,
    manualTrigger,
  });
}

export async function buildJournalInitialContent(plugin, d, path = "") {
  const app = plugin.app;
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.templateSource === "none") return getJournalSeed(plugin, d);
  const cleanPath = String(path || plugin.journalPath(d) || "");
  const keepAiAnchor = !!(typeof plugin.agentDeck === "function" && plugin.agentDeck());
  if (policy.templateSource === "custom") {
    return expandSpiralTemplateVars(policy.templateText || "", app, d, cleanPath, keepAiAnchor);
  }
  const tplPath = policy.templateSource === "file"
    ? policy.templatePath
    : detectObsidianDailyTemplatePath(app);
  if (tplPath) {
    const tplFile = resolveSpiralTemplateFile(app, tplPath);
    if (tplFile) {
      try {
        const raw = await app.vault.read(tplFile);
        return expandSpiralTemplateVars(raw, app, d, cleanPath, keepAiAnchor);
      } catch { /* fallback to default seed */ }
    }
  }
  return getJournalSeed(plugin, d);
}

/**
 * Shared today-note lookup, policy prompt, folder creation, and idempotent creation flow
 * used by startup (`ensureToday`), manual command/button (`openToday`), and Review View exports.
 */
export async function ensureOrCreateTodayJournal(plugin, {
  manualTrigger = false,
  missingNoticeKey = "",
  requireView = false,
  guardReentry = false,
} = {}) {
  if (requireView && !plugin.views().length) return null;
  if (guardReentry && plugin._ensuringToday) return null;
  const d = plugin.today();
  const path = plugin.journalPath(d);
  let file = plugin.app.vault.getAbstractFileByPath(path);
  if (isVaultFile(file)) return file;
  if (guardReentry) plugin._ensuringToday = true;
  try {
    let policy = getEffectiveJournalPolicy(plugin);
    if (!policy.configured) {
      const res = await promptSpiralJournalPolicyIfNeeded(plugin, {
        day: fmtDate(d, "YYYY-MM-DD"),
        targetPath: path,
        manualTrigger,
      });
      file = plugin.app.vault.getAbstractFileByPath(path);
      policy = res?.policy || getEffectiveJournalPolicy(plugin);
    }
    if (!isVaultFile(file)) {
      if (!policy.configured || policy.mode !== "auto") {
        if (missingNoticeKey) new OB.Notice(t(missingNoticeKey));
        return null;
      }
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) await plugin.app.vault.createFolder(dir);
      file = plugin.app.vault.getAbstractFileByPath(path);
      if (!isVaultFile(file)) file = await plugin.app.vault.create(path, await buildJournalInitialContent(plugin, d, path));
    }
    return isVaultFile(file) ? file : null;
  } finally {
    if (guardReentry) plugin._ensuringToday = false;
  }
}

export async function ensureTodayJournal(plugin) {
  try {
    await ensureOrCreateTodayJournal(plugin, {
      manualTrigger: false,
      requireView: true,
      guardReentry: true,
    });
  } catch (e) { console.error("[螺旋日程] 新建今天的日记失败", e); }
}

export async function openTodayJournal(plugin, reuse = false) {
  const file = await ensureOrCreateTodayJournal(plugin, {
    manualTrigger: !reuse,
    missingNoticeKey: reuse ? "" : "plugin.today_s_daily_note_does",
  });
  if (!isVaultFile(file)) return;
  const path = file.path;
  let open = null;
  if (reuse) plugin.app.workspace.iterateRootLeaves((l) => { if (!open && l.view?.file?.path === path) open = l; });
  const cur = plugin.app.workspace.getMostRecentLeaf(plugin.app.workspace.rootSplit);
  const target = open || (cur && !cur.getViewState().pinned ? cur : plugin.app.workspace.getLeaf("tab"));
  if (target.view?.file?.path !== path) await target.openFile(file);
  plugin.app.workspace.setActiveLeaf(target, { focus: true });
}
