import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { aiFor, aiPick, projectAiDay } from "../core/ai-core.js";
import { buildAiPlannerSkillMarkdown, formatAiPlanningPrompt, summarizePlanningHistory } from "../core/ai-planner.js";
import {
  buildReviewDayFingerprint,
  buildWorkLogFingerprints,
  fastHash,
  fingerprintAiDay,
  fingerprintWorkDay,
  lruGet,
  lruSet,
} from "../core/cache-sig.js";
import { REVIEW_VIEW_TYPE } from "../core/constants.js";
import { PRO_SCOPES } from "../core/license.js";
import { parseJournal } from "../core/journal.js";
import { looseProjKey, resolveEffectiveAiProject } from "../core/deck-projects.js";
import { normalizeAiProjectName } from "../core/overview.js";
import { extractEstimateRows, extractReviewDayFact, reducePeriodReviewFacts, summarizeEstimateRows } from "../core/review.js";
import { applyWork, capacity, dayReview, hasRecordedTaskWork, isAutoTask, schedule } from "../core/schedule.js";
import { isActiveDoingTask, isCountedDoneTask, isScheduledTask } from "../core/task-semantics.js";
import { dur, journalDayCutoff, normalize, normalizePersistedMinute, pad, resolveDayBounds, unionMin, workKey } from "../core/time.js";
import { splitLines } from "../core/tokens.js";
import { clearHostTimeout, setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { AiSessionsModal } from "../ui/modals/ai-sessions-modal.js";
import {
  loadCalendarForDate,
  mergeCalendarItems,
  useGoogleCalendar,
  useIcalCalendar,
  useMacCalendar,
} from "./calendar-service.js";
import { evaluateJournalDay } from "./journal-service.js";
import { requireProFeature } from "./license-service.js";
import { clearOverviewMemory, loadOverviewHistory, loadOverviewMeta } from "./overview-service.js";

/**
 * Assemble live snapshot data for `StatusModal` ("Status now: doing, capacity, up next").
 */
export async function buildDayReviewStatusData(plugin) {
  const cfg = plugin.settings;
  const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: true });
  const { date, dayKey, now, S, E, file, items, plan, C } = day;
  const d = {
    date,
    dayKey,
    now,
    S,
    E,
    file,
    doing: [],
    suspended: [],
    next: [],
    over: [],
    events: [],
    C,
    done: 0,
    open: 0,
    review: null,
    ai: null,
    gaps: null,
  };
  if (!d.file) return d;

  const auto = plugin.autoKeys(dayKey);
  const base = OB.moment(dayKey, cfg.format).valueOf();
  const work = (cfg.workLog || {})[dayKey] || {};
  const open = items.filter((tk) => isScheduledTask(tk) && tk.state === "open");
  d.doing = open.filter((tk) => tk.doing).map((tk) => {
    const seg = (work[workKey(tk.label)] || []).find((s) => s[1] == null);
    return { item: tk, auto: isAutoTask(tk, auto), since: seg ? base + normalizePersistedMinute(seg[0], cfg) * 60e3 : null, spent: tk.spentToday };
  });
  d.suspended = plan.suspended;
  d.next = plan.queue
    .filter((tk) => !tk.doing && tk.segments.length > tk.workedN)
    .sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0])
    .slice(0, 5);
  d.over = plan.queue.filter((tk) => tk.overflow);
  d.events = items.filter((i) => i.kind === "event" && i.end > now).sort((a, b) => a.start - b.start).slice(0, 3);

  d.done = items.filter(isCountedDoneTask).length;
  d.open = open.length;
  d.review = cfg.showDayReview !== false ? dayReview(items, cfg, { live: true, auto }).summary : null;
  d.ai = cfg.showAi !== false ? aiPick((await plugin.aiUsage()).days[dayKey], cfg) : null;
  const games = cfg.trackGames ? ((await plugin.gameLog()).days[dayKey] || []) : [];
  d.games = games.length ? unionMin(games) : 0;
  return d;
}

/**
 * Open `AiSessionsModal` grouped by currently DOING manual tasks plus recently active standalone sessions.
 */
export async function showDoingAiModal(plugin) {
  const cfg = plugin.settings;
  const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: false });
  if (!day.file) { new OB.Notice(t("plugin.no_daily_note_for_today")); return; }
  if (plugin.host?.capabilities?.desktop && !plugin._aiBusy) await plugin.scanAi();
  const { dayKey: key, now, items } = day;
  const ai = projectAiDay((await plugin.aiUsage()).days[key], cfg);
  const doing = items.filter(isActiveDoingTask);
  const groups = [], matched = new Set();
  for (const tk of doing) {
    const list = aiFor(tk.worked, ai?.list, tk.label);
    for (const x of list) if (x.related) matched.add(x.sid);
    groups.push({ name: `▶ ${tk.label}`, sub: tk.spentToday >= 1 ? t("plugin.today_tpl", { v0: dur(tk.spentToday) }) : "", list });
  }
  const live = (ai?.list || [])
    .filter((x) => !matched.has(x.sid) && (x.segs || []).some(([, b]) => b >= now - 15))
    .map((x) => ({ ...x, related: true, lastAt: Math.max(...x.segs.map(([, b]) => b)) }));
  if (live.length) {
    const ids = new Set(live.map((x) => x.sid));
    for (const g of groups) g.list = g.list.filter((x) => x.related || !ids.has(x.sid));
    groups.push({ name: t("plugin.sessions_running_now_that_match"), list: live });
  }
  if (!doing.length && !live.length) {
    new OB.Notice(t("plugin.nothing_in_progress_and_no"));
    return;
  }
  new AiSessionsModal(plugin, t("plugin.what_you_re_doing_agent"), groups).open();
}

const MAX_REV_FILE_CACHE = 120;
const MAX_REV_DAY_FACT_CACHE = 120;
const yieldMacro = () => new Promise((resolve) => setHostTimeout(resolve, 0));

function reviewFactCfgSig(cfg = {}, projectRegistry = null) {
  return [
    cfg.format || "YYYY-MM-DD", cfg.dayStart ?? 8, cfg.dayEnd ?? 32, journalDayCutoff(cfg),
    cfg.defaultDur ?? 15, cfg.showMain !== false ? 1 : 0, cfg.topLevelBudgetOnly ? 1 : 0,
    cfg.priorityMarkers || "", projectRegistry ? `reg:${projectRegistry.sig || ""}` : "",
  ].join("|");
}

function getReviewDayFactCache(plugin, factCfgSig) {
  const cache = (plugin._revDayFactCache ||= new Map());
  if (plugin._revDayFactSig !== factCfgSig) {
    cache.clear(); plugin._revTodayFact = null; plugin._revDayFactSig = factCfgSig;
  }
  return cache;
}

/** Cancel any pending idle review/overview memory release timer. */
export function cancelReviewMemoryRelease(plugin) {
  if (!plugin?._reviewIdleTimer) return;
  clearHostTimeout(plugin._reviewIdleTimer);
  plugin._reviewIdleTimer = null;
}

/** Release in-memory review & overview caches (when idle after closing views or unloading plugin). */
export function releaseReviewMemory(plugin, { immediate = false } = {}) {
  if (!plugin) return;
  cancelReviewMemoryRelease(plugin);
  plugin._revDayFactCache?.clear?.(); plugin._revDayFactSig = null; plugin._revTodayFact = null;
  plugin._rev56Summary = null; plugin._revFileCache?.clear?.(); plugin._revFileSig = null;
  clearOverviewMemory(plugin);
  if (immediate) {
    plugin._review = null; plugin.pastDayCache?.clear?.(); plugin.agentDeckBridge?.invalidateSnapshotCache?.();
  }
}

/** Schedule idle memory eviction after all review leaves have closed. */
export function scheduleReviewMemoryRelease(plugin, delayMs = 120_000) {
  if (!plugin) return;
  cancelReviewMemoryRelease(plugin);
  plugin._reviewIdleTimer = setHostTimeout(() => {
    plugin._reviewIdleTimer = null;
    if (plugin._unloaded || (plugin.app?.workspace?.getLeavesOfType?.(REVIEW_VIEW_TYPE) || []).length > 0) return;
    releaseReviewMemory(plugin, { immediate: false });
  }, delayMs);
}

function getReviewFileCache(plugin) {
  const cfg = plugin.settings;
  const maxCache = (plugin._revFileCache ||= new Map());
  const cacheSig = `${cfg.format}|${cfg.dayStart}|${cfg.dayEnd}|${journalDayCutoff(cfg)}|${cfg.defaultDur}`;
  if (plugin._revFileSig !== cacheSig) {
    maxCache.clear();
    plugin._revFileSig = cacheSig;
  }
  return maxCache;
}

async function loadCachedDayActivity(plugin, file, dayKey, auto, precomputedWorkSig = null) {
  const cfg = plugin.settings;
  const maxCache = getReviewFileCache(plugin);
  const workSnap = precomputedWorkSig ?? fingerprintWorkDay((cfg.workLog || {})[dayKey]);
  const prev = lruGet(maxCache, file.path);
  if (prev && prev.mtime === file.stat.mtime && prev.workSnap === workSnap && prev.hasHumanActivity != null) {
    return prev;
  }
  const text = await plugin.app.vault.cachedRead(file);
  const lines = splitLines(text);
  const items = parseJournal(text, cfg);
  applyWork(items, cfg, dayKey, 0, -1, {});
  const fileRows = extractEstimateRows(items, lines, { dayKey, path: file.path, auto });
  const hasHumanActivity = items.some((tk) => (
    !isAutoTask(tk, auto)
    && (tk.kind === "event" || tk.state === "done" || tk.doing || hasRecordedTaskWork(tk))
  ));
  const entry = { mtime: file.stat.mtime, workSnap, rows: fileRows, hasHumanActivity };
  return lruSet(maxCache, file.path, entry, MAX_REV_FILE_CACHE);
}

async function loadCachedDayEstimateRows(plugin, file, dayKey, auto) {
  return (await loadCachedDayActivity(plugin, file, dayKey, auto)).rows;
}

/**
 * Aggregate estimate-vs-actual statistics over the past `days` daily notes (cached by file mtime).
 */
export async function computeEstimatedVsActualReview(plugin, days) {
  const cfg = plugin.settings;
  const rows = [];
  getReviewFileCache(plugin);
  for (let i = 0; i < days; i++) {
    const d = plugin.today().subtract(i, "days");
    const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(d));
    if (!isVaultFile(f)) continue;
    const key = d.format(cfg.format);
    const auto = typeof plugin.autoKeys === "function" ? plugin.autoKeys(key) : new Set();
    rows.push(...(await loadCachedDayEstimateRows(plugin, f, key, auto)));
    if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0));
  }
  return summarizeEstimateRows(rows, days);
}

/**
 * Build day/week/month/custom-window multi-dimensional review payload for `SpiralReviewView`.
 */
export async function computePeriodReviewDashboard(plugin, mode = "week", offset = 0, rangeOpts = null) {
  const cfg = plugin.settings;
  const today = plugin.today();
  let start, end, label;
  if (mode === "day") {
    start = today.clone().add(offset, "days").startOf("day");
    end = start.clone();
    label = start.format(t("plugin.ddd_mmm_d_yyyy"));
  } else if (mode === "month") {
    const m = today.clone().add(offset, "months");
    start = m.clone().startOf("month");
    end = m.clone().endOf("month");
    label = m.format(t("plugin.mmmm_yyyy"));
  } else if (mode === "custom") {
    end = rangeOpts?.endDate ? OB.moment(rangeOpts.endDate, "YYYY-MM-DD").startOf("day") : today.clone().startOf("day");
    if (!end.isValid?.() || end.isAfter(today, "day")) end = today.clone().startOf("day");
    if (rangeOpts?.startDate) {
      start = OB.moment(rangeOpts.startDate, "YYYY-MM-DD").startOf("day");
      if (!start.isValid?.()) start = end.clone();
    } else {
      const nDays = Math.max(1, Math.min(400, Math.floor(Number(rangeOpts?.days) || 7)));
      start = end.clone().subtract(nDays - 1, "days");
    }
    if (start.isAfter(end, "day")) start = end.clone();
    if (end.diff(start, "days") + 1 > 400) start = end.clone().subtract(399, "days");
    const spanDays = end.diff(start, "days") + 1;
    label = spanDays === 1
      ? start.format(t("plugin.ddd_mmm_d_yyyy"))
      : t("overview.range_span_tpl", { v0: start.format("YYYY-MM-DD"), v1: end.format("YYYY-MM-DD"), v2: spanDays });
  } else {
    const w = today.clone().add(offset, "weeks");
    start = w.clone().startOf("isoWeek");
    end = w.clone().endOf("isoWeek");
    label = `${start.format("M/D")}–${end.format("M/D")} (${w.isoWeekYear()}-W${pad(w.isoWeek())})`;
  }
  const fullEnd = end.clone();
  if (end.isAfter(today, "day")) end = today.clone();
  const isPartialPeriod = mode !== "day" && mode !== "custom" && fullEnd.isAfter(today, "day");
  const elapsedDays = Math.max(1, end.diff(start, "days") + 1);

  const aiStore = cfg.showAi !== false ? await plugin.aiUsage({ skipScan: true }) : null;
  const projectRegistry = plugin.agentDeckBridge?.getProjectRegistry?.({ days: Math.max(45, elapsedDays + 30) }) || null;
  const gLog = cfg.trackGames ? await plugin.gameLog() : null;
  const nowM = OB.moment();
  const realNow = normalize(nowM.hours() * 60 + nowM.minutes(), cfg);
  const factCfgSig = reviewFactCfgSig(cfg, projectRegistry);
  const factCache = getReviewDayFactCache(plugin, factCfgSig);
  const workFps = buildWorkLogFingerprints(cfg.workLog || {});
  const dayFacts = [];
  const autoKeysByDay = {};
  let parsedInPass = 0;

  for (let d = start.clone(); !d.isAfter(end, "day"); d.add(1, "days")) {
    const dayKey = d.format(cfg.format);
    const dateStr = d.format("YYYY-MM-DD");
    const path = plugin.journalPath(d);
    const f = plugin.app.vault.getAbstractFileByPath(path);
    const has = isVaultFile(f);
    const isToday = d.isSame(today, "day");
    const resolvedPath = has ? f.path : path;
    const bounds = resolveDayBounds(cfg, dayKey).bounds;
    const mainLog = (cfg.mainLog || {})[dayKey] || null;
    const aiDay = aiPick(aiStore?.days?.[dayKey], cfg);
    const deckBindings = plugin.deckJournalBindings(dayKey, resolvedPath);
    const autoKeys = typeof plugin.autoKeys === "function" ? plugin.autoKeys(dayKey) : new Set();
    autoKeysByDay[dayKey] = autoKeys;
    const gameSegs = gLog?.days?.[dayKey] || [];
    const pomoDone = (cfg.pomodoroHistory || {})[dayKey] || [];
    const pomoInterrupted = (cfg.pomodoroInterrupted || {})[dayKey] || [];
    const calSnap = has ? (plugin.cal?.cache?.get?.(dateStr) || null) : null;
    const calItems = calSnap?.items || [];
    const dayFp = buildReviewDayFingerprint({
      has, mtime: has ? f.stat.mtime : 0, bounds, workSig: workFps.daySig(dayKey), priorWorkSig: workFps.priorSig(dayKey),
      mainLog, aiDay, deckBindings, autoKeys, gameSegs, pomoDone, pomoInterrupted, calItems, projectRegistry,
    });

    if (!isToday) {
      const hit = lruGet(factCache, dateStr);
      if (hit && hit.fp === dayFp) { dayFacts.push(hit.fact); continue; }
    }

    let content = "";
    if (has) {
      content = isToday
        ? (typeof plugin.readEffectiveJournal === "function" ? (await plugin.readEffectiveJournal(f, { live: true })).content : await plugin.readLiveContent(f))
        : await plugin.app.vault.cachedRead(f);
    }

    let todayFp = "";
    if (isToday) {
      todayFp = `${dateStr}|${factCfgSig}|${dayFp}|${realNow}|${has ? `${content.length}:${fastHash(content)}` : "missing"}`;
      if (plugin._revTodayFact?.fp === todayFp) { dayFacts.push(plugin._revTodayFact.fact); continue; }
    }

    const fact = extractReviewDayFact({
      dayKey, dateStr, path: resolvedPath, content, isToday, now: isToday ? realNow : null, bounds,
      workLog: (cfg.workLog || {})[dayKey] || {}, mainLog, aiDay, deckBindings, gameSegs, pomoDone, pomoInterrupted, calItems,
    }, cfg, { autoKeys, projectRegistry, fullWorkLog: cfg.workLog || {} });

    if (isToday) plugin._revTodayFact = { fp: todayFp, fact };
    else lruSet(factCache, dateStr, { fp: dayFp, fact }, MAX_REV_DAY_FACT_CACHE);
    dayFacts.push(fact);
    parsedInPass++;
    if (parsedInPass % 15 === 0) await yieldMacro();
  }

  const todayStr = today.format("YYYY-MM-DD");
  const sig56Parts = [todayStr, factCfgSig];
  const daySpecs56 = [];
  for (let i = 0; i < 56; i++) {
    const d = today.clone().subtract(i, "days");
    const key = d.format(cfg.format);
    const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(d));
    const has = isVaultFile(f);
    const aiPicked = aiPick(aiStore?.days?.[key], cfg);
    const pomoLen = ((cfg.pomodoroHistory || {})[key] || []).length;
    const gameList = gLog?.days?.[key] || [];
    const lastGameEnd = gameList.length ? Number(gameList[gameList.length - 1]?.[1]) || 0 : 0;
    const wSig = workFps.daySig(key);
    sig56Parts.push(`${key}:${has ? f.stat.mtime : 0}:${wSig}:${fingerprintAiDay(aiPicked)}:${pomoLen}:${gameList.length}:${lastGameEnd}`);
    daySpecs56.push({ d, key, f, has, aiPicked, pomoLen, gameList, wSig });
  }
  const full56Sig = fastHash(sig56Parts.join("\n"));
  let weeklyRows;
  let historyStats;
  if (plugin._rev56Summary?.sig === full56Sig) {
    weeklyRows = plugin._rev56Summary.weeklyRows;
    historyStats = plugin._rev56Summary.historyStats;
  } else {
    weeklyRows = [];
    let histActiveDays = 0;
    let histAiActiveDays = 0;
    let histHumanActiveDays = 0;
    for (const sp of daySpecs56) {
      const hasAi = Boolean((sp.aiPicked?.wall || 0) > 0 || (sp.aiPicked?.list?.length || 0) > 0 || (sp.aiPicked?.segs?.length || 0) > 0);
      let hasHuman = sp.wSig !== "0" || sp.pomoLen > 0 || sp.gameList.length > 0;
      if (sp.has) {
        const wkLabel = `${sp.d.isoWeekYear()}-W${pad(sp.d.isoWeek())}`;
        const auto = autoKeysByDay[sp.key] || (typeof plugin.autoKeys === "function" ? plugin.autoKeys(sp.key) : new Set());
        const act = await loadCachedDayActivity(plugin, sp.f, sp.key, auto, sp.wSig);
        if (act.hasHumanActivity) hasHuman = true;
        for (const r of act.rows) weeklyRows.push({ ...r, weekLabel: wkLabel });
      }
      if (hasAi) histAiActiveDays++;
      if (hasHuman) histHumanActiveDays++;
      if (hasAi || hasHuman) histActiveDays++;
    }
    historyStats = {
      activeDays: histActiveDays,
      aiActiveDays: histAiActiveDays,
      humanActiveDays: histHumanActiveDays,
      spanDays: 56,
    };
    plugin._rev56Summary = { sig: full56Sig, weeklyRows, historyStats };
  }
  const prevProjectMins = {};
  if (aiStore?.days) {
    let pStart, pEnd, pFullEnd;
    if (mode === "day") {
      pStart = start.clone().subtract(1, "days");
      pEnd = pStart.clone();
    } else if (mode === "month") {
      const pm = start.clone().subtract(1, "months");
      pStart = pm.clone().startOf("month");
      pFullEnd = pm.clone().endOf("month");
      pEnd = isPartialPeriod ? pStart.clone().add(elapsedDays - 1, "days") : pFullEnd;
      if (pEnd.isAfter(pFullEnd, "day")) pEnd = pFullEnd;
    } else if (mode === "custom") {
      pEnd = start.clone().subtract(1, "days");
      pStart = pEnd.clone().subtract(elapsedDays - 1, "days");
    } else {
      pStart = start.clone().subtract(7, "days");
      pFullEnd = pStart.clone().add(6, "days");
      pEnd = isPartialPeriod ? pStart.clone().add(elapsedDays - 1, "days") : pFullEnd;
      if (pEnd.isAfter(pFullEnd, "day")) pEnd = pFullEnd;
    }
    for (let pd = pStart.clone(); !pd.isAfter(pEnd, "day"); pd.add(1, "days")) {
      const pk = pd.format(cfg.format);
      const pAi = aiPick(aiStore.days[pk], cfg);
      for (const s of pAi?.list || []) {
        if (!s) continue;
        const pDir = s.dir || (s.cwd ? s.cwd.replace(/\\/g, "/").split("/").filter(Boolean).pop() : "") || "";
        const res = resolveEffectiveAiProject(projectRegistry, { cwd: s.cwd, dir: pDir, proj: s.proj, project: s.project, sid: s.sid, assignedProject: s.assignedProject, remoteHost: s.remoteHost }, s.proj || s.project || pDir);
        if (res.hidden) continue;
        const pName = normalizeAiProjectName(res.name);
        const lk = looseProjKey(pName);
        if (!lk) continue;
        const mins = Number(s.min) > 0 ? Number(s.min) : Math.round(unionMin(s.segs || []));
        if (!(mins > 0)) continue;
        const prev = prevProjectMins[lk] || { name: pName, agentMin: 0, sessions: 0 };
        prev.agentMin += mins;
        prev.sessions += 1;
        prevProjectMins[lk] = prev;
      }
    }
  }
  return reducePeriodReviewFacts(dayFacts, cfg, {
    mode,
    label,
    startDate: start.format("YYYY-MM-DD"),
    endDate: end.format("YYYY-MM-DD"),
    reasons: cfg.reviewReasons || {},
    weeklyRows,
    historyStats,
    projectRegistry,
    prevProjectMins,
    isPartialPeriod,
    periodElapsedDays: elapsedDays,
    hasDeck: Boolean(plugin.agentDeck()),
  });
}

/**
 * Build a structured read-only planning context + self-contained prompt for today (`offset = 0`)
 * or a target offset day, hydrating external calendar events even when no daily note exists yet.
 */
export async function buildAiPlanningContextForDay(plugin, { offset = 0 } = {}) {
  plugin.checkProScope?.("ai-planner");
  const targetDate = plugin.today().clone().add(offset, "days").startOf("day");
  const dateStr = targetDate.format("YYYY-MM-DD");
  const hasCal = (typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin))
    || (typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin))
    || (typeof plugin.useIcalCal === "function" ? plugin.useIcalCal() : useIcalCalendar(plugin));
  if (hasCal && plugin.cal?.cache && !plugin.cal.cache.get(dateStr)) {
    try { await loadCalendarForDate(plugin, targetDate.clone(), dateStr); } catch { /* calendar optional */ }
  }

  const targetPath = plugin.journalPath(targetDate);
  const targetFile = plugin.app?.vault?.getAbstractFileByPath?.(targetPath) || null;
  const day = await evaluateJournalDay(plugin, {
    date: targetDate,
    file: isVaultFile(targetFile) ? targetFile : null,
    dayRel: offset,
    live: true,
    includeMirrors: true,
    includeCapacity: true,
  });

  let dayItems = day.items || [];
  let C = day.C;
  if (!day.file && hasCal) {
    dayItems = [...dayItems];
    mergeCalendarItems(plugin, dayItems, targetDate);
    if (dayItems.length) {
      const plan = schedule(dayItems, plugin.settings, day.now, offset, day.bounds);
      C = capacity(dayItems, plan, plugin.settings, day.now, offset, day.bounds);
    }
  }

  const reviewDays = Math.max(14, Math.min(45, Number(plugin.settings?.reviewDays) || 30));
  const reviewSummary = await computeEstimatedVsActualReview(plugin, reviewDays).catch(() => null);

  let history = null;
  try {
    const [ov, meta] = await Promise.all([
      loadOverviewHistory(plugin, { totalDays: 30, initialDays: 30 }),
      loadOverviewMeta(plugin),
    ]);
    if (ov?.model?.days) {
      history = summarizePlanningHistory(ov.model.days, plugin.settings, meta, { targetDateStr: dateStr });
    }
  } catch {
    history = null;
  }

  const deckProjects = (plugin.agentDeckBridge?.getProjectRegistry?.()?.projects || []).filter((p) => !p.hidden);
  const targetLabel = day.date.format(t("plugin.ddd_mmm_d_yyyy"));
  const prompt = formatAiPlanningPrompt({
    targetDateStr: dateStr,
    targetLabel,
    isToday: offset === 0,
    nowMin: offset === 0 ? day.now : null,
    S: day.S,
    E: day.E,
    cfg: plugin.settings,
    dayItems,
    C,
    autoKeys: typeof plugin.autoKeys === "function" ? plugin.autoKeys(day.dayKey) : null,
    history,
    reviewSummary,
    deckProjects,
  });

  let timezone = "";
  try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { timezone = ""; }

  return {
    generatedAt: new Date().toISOString(),
    timezone,
    targetDate: dateStr,
    targetLabel,
    isToday: offset === 0,
    now: offset === 0 ? day.now : null,
    window: { start: day.S, end: day.E },
    capacity: C,
    hasNote: Boolean(day.file),
    coverage: {
      windowDays: history?.windowDays || 0,
      recordedDays: history?.recordedDays || 0,
      humanTimedDays: history?.humanTimedDays || 0,
    },
    history,
    reviewSummary,
    prompt,
  };
}

/**
 * Build a self-contained AI daily planning prompt combining recent time-consumption history,
 * estimate calibration, and the target day's schedule/capacity.
 */
export async function buildAiPlanningPromptForDay(plugin, { offset = 0 } = {}) {
  const ctx = await buildAiPlanningContextForDay(plugin, { offset });
  return { prompt: ctx.prompt, dateStr: ctx.targetDate, hasNote: ctx.hasNote };
}

async function enforceAiPlannerProAccess(plugin) {
  const { allowed } = await requireProFeature(plugin, PRO_SCOPES.AI_PLANNER, {
    notify: (key, ms) => new OB.Notice(t(key), ms),
  });
  return allowed;
}

/**
 * Generate and copy the AI daily planning prompt for today (`offset = 0`) or another day.
 */
export async function copyAiPlanningPrompt(plugin, { offset = 0 } = {}) {
  if (!(await enforceAiPlannerProAccess(plugin))) return null;
  try {
    const { prompt } = await buildAiPlanningContextForDay(plugin, { offset });
    if (!(await plugin.host.writeClipboard(prompt))) throw new Error("clipboard unavailable");
    new OB.Notice(t(offset === 1 ? "reviewView.copied_ai_plan_tomorrow" : "reviewView.copied_ai_plan_today"), 5000);
    return prompt;
  } catch (e) {
    console.error("[nautilus-spiral] copy AI planning prompt failed", e);
    return null;
  }
}

/**
 * Copy the canonical `nautilus-spiral-planner` local agent `SKILL.md` to the clipboard.
 */
export async function copyAiPlannerSkill(plugin) {
  try {
    const skill = buildAiPlannerSkillMarkdown();
    if (!(await plugin.host.writeClipboard(skill))) throw new Error("clipboard unavailable");
    new OB.Notice(t("reviewView.copied_ai_skill"), 4000);
    return skill;
  } catch (e) {
    console.error("[nautilus-spiral] copy AI planner skill failed", e);
    return null;
  }
}

/**
 * Delegate today's daily planning prompt directly to the primary Agent Deck agent (or fall back to clipboard).
 */
export async function delegateAiPlanningPrompt(plugin, { offset = 0 } = {}) {
  const deck = plugin.agentDeck?.();
  if (!deck || typeof deck.delegateDrop !== "function") {
    return copyAiPlanningPrompt(plugin, { offset });
  }
  if (!(await enforceAiPlannerProAccess(plugin))) return null;
  const { prompt, dateStr } = await buildAiPlanningContextForDay(plugin, { offset });
  const file = typeof plugin.ensureTodayFile === "function"
    ? await plugin.ensureTodayFile({ manualTrigger: true, missingNoticeKey: "reviewView.today_s_daily_note_does" })
    : (() => {
      const p = plugin.journalPath(plugin.today());
      const f = plugin.app?.vault?.getAbstractFileByPath?.(p);
      return isVaultFile(f) ? f : null;
    })();
  if (!isVaultFile(file)) return null;
  const titleLine = `- TODO 📋 ${t("reviewView.ai_plan_task_tpl", { v0: dateStr })}`;
  let taskLine = 0;
  await plugin.editFile(file, (lines) => {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines.length) lines.push("");
    taskLine = lines.length;
    lines.push(titleLine);
    for (const pl of splitLines(prompt)) {
      lines.push(pl.trim() ? `\t- ${pl.trim()}` : "\t");
    }
    return 1;
  });
  await plugin.openLine(file, taskLine);
  await deck.delegateDrop(deck.defaultTarget(), { path: file.path, line: taskLine, lineText: titleLine }, null, { newSession: true });
  return prompt;
}

/**
 * Open a compact menu offering today/tomorrow planning prompts, Agent Deck handoff, and local Skill copy.
 */
export function openAiPlanMenu(plugin, event) {
  const menu = new OB.Menu();
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_today")).onClick(() => copyAiPlanningPrompt(plugin, { offset: 0 })));
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_tomorrow")).onClick(() => copyAiPlanningPrompt(plugin, { offset: 1 })));
  if (typeof plugin.agentDeck?.()?.delegateDrop === "function") {
    menu.addSeparator();
    menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_delegate")).onClick(() => delegateAiPlanningPrompt(plugin, { offset: 0 })));
  }
  menu.addSeparator();
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_skill")).onClick(() => copyAiPlannerSkill(plugin)));
  menu.showAtMouseEvent(event);
}
