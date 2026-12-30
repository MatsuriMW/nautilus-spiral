import { crossDayRefCount } from "./deck-work.js";

export function fastHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function isPastDate(date, today) {
  if (!date || !today) return false;
  return date.format("YYYY-MM-DD") < today.format("YYYY-MM-DD");
}

export function calendarSig(cal) {
  if (!cal) return "";
  return JSON.stringify([
    (cal.items || []).map((i) => [i.label, i.start, i.end, i.cal?.color || ""]),
    (cal.allDay || []).map((e) => e.title),
    cal.error || "",
  ]);
}

export function pastDayComputeSig({ dayKey, content, cfg, cal, mirrorSig = "" }) {
  return JSON.stringify([
    dayKey,
    content.length,
    fastHash(content),
    cfg.dayStart,
    cfg.dayEnd,
    cfg.dayCutoff,
    cfg.defaultDur,
    cfg.priorityMarkers,
    cfg.showMain !== false,
    !!cfg.respectEventOrder,
    cfg.splitTasks !== false,
    !!cfg.topLevelBudgetOnly,
    mirrorSig || "",
    (cfg.dayBounds || {})[dayKey] || null,
    (cfg.doneTimes || {})[dayKey] || null,
    (cfg.workLog || {})[dayKey] || null,
    calendarSig(cal),
  ]);
}

export function pastDayRenderSig({ computeSig, cfg, aiDay, gameDay, deckCount, wideLabels = false, labelWidthBucket = 0, pinnedKeys = null }) {
  return JSON.stringify([
    computeSig,
    cfg.showAi !== false,
    Boolean(cfg.trackGames),
    cfg.showUnrecorded !== false,
    !!cfg.dayReviewFolded,
    !!cfg.reviewFolded,
    cfg.foldedSections && Object.keys(cfg.foldedSections).length ? cfg.foldedSections : null,
    !!cfg.hideDoneOnSpiral,
    !!cfg.spiralCollapsed,
    !!cfg.spiralDepth25d,
    cfg.spiral25dAngle || "iso",
    cfg.visualTheme || "paper",
    cfg.showSpiralLabels || "auto",
    cfg.progressStep || 25,
    !!wideLabels,
    cfg.customSchedulePresets || null,
    cfg.aiPrimary || "",
    cfg.aiAgents || null,
    aiDay ? [aiDay.wall, aiDay.out, aiDay.fresh, aiDay.cached, aiDay.calls, aiDay.sessions] : null,
    gameDay ? gameDay.map((g) => `${g[0]}-${g[1]}:${g[2] || ""}`) : null,
    deckCount || 0,
    ...(labelWidthBucket ? [labelWidthBucket] : []),
    ...(pinnedKeys && pinnedKeys.length ? [pinnedKeys] : []),
  ]);
}

/**
 * Full view-level render fingerprint covering live today ticks, Agent Deck state,
 * Pomodoro, Focus target, review cards, and viewport width buckets so idle refreshes skip DOM teardown.
 */
export function spiralViewRenderSig({
  dayKey,
  realRel = 0,
  filePath = "",
  hasFile = false,
  computeSig = null,
  cfg = {},
  aiDay = null,
  aiLiveSig = "",
  gameDay = null,
  deckCount = 0,
  hasDeck = false,
  wideLabels = false,
  widthBucket = 0,
  pinnedKeys = null,
  nowMin = null,
  pomoSig = null,
  focusSig = null,
  rvSig = null,
  holdCount = 0,
  debugLabels = false,
  scheduleCheckinVisible = false,
  staleAlertSig = "",
  locale = "",
} = {}) {
  if (!hasFile) {
    return JSON.stringify(["missing", dayKey, realRel, filePath, locale, Boolean(cfg.spiralDepth25d), Boolean(cfg.spiralFocusNow), Boolean(scheduleCheckinVisible)]);
  }
  const baseSig = pastDayRenderSig({
    computeSig,
    cfg,
    aiDay,
    gameDay,
    deckCount,
    wideLabels,
    labelWidthBucket: widthBucket,
    pinnedKeys,
  });
  return JSON.stringify([
    baseSig,
    realRel,
    filePath,
    nowMin,
    aiLiveSig,
    Boolean(hasDeck),
    Boolean(cfg.parallelDoing),
    Number(cfg.minChunk) || 0,
    cfg.showPomodoro !== false,
    cfg.showDayReview !== false,
    cfg.showReview !== false,
    Boolean(cfg.requireMainGoal),
    Boolean(cfg.spiralFocusNow),
    pomoSig,
    focusSig,
    rvSig,
    holdCount,
    Boolean(debugLabels),
    Boolean(scheduleCheckinVisible),
    staleAlertSig,
    locale,
  ]);
}

/**
 * Retrieve a cached entry from a Map while promoting it to most-recently-used.
 */
export function lruGet(map, key) {
  if (!map || !map.has(key)) return undefined;
  const val = map.get(key);
  map.delete(key);
  map.set(key, val);
  return val;
}

/**
 * Insert or refresh an entry in a bounded LRU Map, evicting the oldest entries past `maxEntries`.
 */
export function lruSet(map, key, value, maxEntries = 120) {
  if (!map) return value;
  if (map.has(key)) map.delete(key);
  map.set(key, value);
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
  return value;
}

/**
 * Deterministic compact fingerprint of one day's `workLog[dayKey]` without `JSON.stringify` churn.
 */
export function fingerprintWorkDay(dayWork) {
  if (!dayWork || typeof dayWork !== "object") return "0";
  const keys = Object.keys(dayWork).sort();
  if (!keys.length) return "0";
  const parts = [];
  for (const k of keys) {
    const segs = Array.isArray(dayWork[k]) ? dayWork[k] : [];
    const segStr = segs.map((s) => `${s?.[0] ?? ""}-${s?.[1] ?? ""}`).join(",");
    parts.push(`${k}:${segStr}`);
  }
  return parts.join(";");
}

/**
 * Single-pass fingerprinter over `workLog` providing both own-day signatures and cumulative prior-day hashes (`spentBefore`).
 */
export function buildWorkLogFingerprints(workLog = {}) {
  const days = Object.keys(workLog || {}).sort();
  const ownByDay = new Map();
  const priorByDay = new Map();
  let runningPrior = "0";
  for (const dayKey of days) {
    const own = fingerprintWorkDay(workLog[dayKey]);
    ownByDay.set(dayKey, own);
    priorByDay.set(dayKey, runningPrior);
    if (own !== "0") runningPrior = fastHash(`${runningPrior}|${dayKey}:${own}`);
  }
  return {
    daySig: (dayKey) => ownByDay.get(dayKey) || "0",
    priorSig: (dayKey) => {
      if (priorByDay.has(dayKey)) return priorByDay.get(dayKey);
      let cur = "0";
      for (const dk of days) {
        if (dk >= dayKey) break;
        const own = ownByDay.get(dk);
        if (own && own !== "0") cur = fastHash(`${cur}|${dk}:${own}`);
      }
      return cur;
    },
  };
}

/**
 * Deterministic compact fingerprint of one day's AI usage object.
 */
export function fingerprintAiDay(aiDay) {
  if (!aiDay) return "";
  let modelSum = 0;
  const models = aiDay.models || {};
  for (const m of Object.keys(models)) {
    const v = models[m];
    modelSum += typeof v === "number" ? (Number(v) || 0) : (Number(v?.out || 0) + Number(v?.fresh || 0));
  }
  let agentSum = 0;
  const by = aiDay.by || {};
  for (const a of Object.keys(by)) agentSum += Number(by[a]?.wall) || 0;
  const deckKeys = crossDayRefCount(aiDay);
  const list = Array.isArray(aiDay.list) ? aiDay.list : [];
  const sessStr = list.map((s) => `${s?.sid || ""}:${Math.round(Number(s?.min) || 0)}:${Number(s?.turns) || 0}:${s?.assignedProject?.name || ""}:${s?.assignedProject?.root || ""}`).join(",");
  return [
    Math.round(Number(aiDay.wall || aiDay.min) || 0),
    Math.round(Number(aiDay.agent) || 0),
    Number(aiDay.sessions) || 0,
    (aiDay.segs || []).length,
    list.length,
    Math.round(Number(aiDay.out) || 0),
    Math.round(Number(aiDay.fresh) || 0),
    Math.round(Number(aiDay.cached) || 0),
    Number(aiDay.prompts) || 0,
    Number(aiDay.calls) || 0,
    deckKeys,
    Math.round(modelSum),
    Math.round(agentSum),
    sessStr,
  ].join("|");
}

/**
 * Per-day input fingerprint for Review fact caching; only hashes `projectRegistry` entries touched by that day's sessions.
 */
export function buildReviewDayFingerprint({
  has = false,
  mtime = 0,
  bounds = null,
  workSig = "0",
  priorWorkSig = "0",
  mainLog = null,
  aiDay = null,
  deckBindings = null,
  autoKeys = null,
  gameSegs = null,
  pomoDone = null,
  pomoInterrupted = null,
  calItems = null,
  projectRegistry = null,
} = {}) {
  const bindEntries = typeof deckBindings?.entries === "function"
    ? [...deckBindings.entries()]
    : (deckBindings && typeof deckBindings === "object" ? Object.entries(deckBindings) : []);
  const bindStr = bindEntries
    .filter(([, r]) => r && !r.skip && !r.gone)
    .map(([sid, r]) => `${sid}:${r.blockId || ""}:${r.key || r.label || ""}:${Number(r.lastRounds) || 0}:${Number(r.min) || 0}`)
    .sort()
    .join(",");
  const autoStr = autoKeys ? [...autoKeys].sort().join(",") : "";
  const gs = Array.isArray(gameSegs) ? gameSegs : [];
  let gameSum = 0;
  for (const g of gs) gameSum += Math.max(0, (Number(g?.[1]) || 0) - (Number(g?.[0]) || 0));
  const gameStr = gs.length ? `${gs.length}:${Number(gs[gs.length - 1]?.[1]) || 0}:${Math.round(gameSum)}` : "";
  const calStr = Array.isArray(calItems) && calItems.length
    ? calItems.map((c) => `${c?.start ?? ""}:${c?.end ?? ""}:${c?.label || ""}`).join(",")
    : "";
  const sessSids = Array.isArray(aiDay?.list) ? aiDay.list.map((s) => s?.sid).filter(Boolean) : [];
  const regPart = sessSids.map((sid) => {
    const asg = projectRegistry?.assignedBySid?.[sid];
    const hi = projectRegistry?.sessionHighlights?.[sid];
    return `${sid}:${asg?.name || ""}:${asg?.root || ""}:${hi?.excerpt || ""}:${hi?.model || ""}:${hi?.err ? 1 : 0}:${hi?.limit ? 1 : 0}:${hi?.liveBlocker ? 1 : 0}`;
  }).join(",");
  return fastHash([
    has ? 1 : 0,
    Number(mtime) || 0,
    `${bounds?.start ?? ""}:${bounds?.end ?? ""}`,
    workSig || "0",
    priorWorkSig || "0",
    mainLog ? `${mainLog.done || 0}:${mainLog.total || 0}` : "",
    fingerprintAiDay(aiDay),
    bindStr,
    autoStr,
    gameStr,
    `${(pomoDone || []).length}:${(pomoInterrupted || []).length}`,
    calStr,
    regPart,
  ].join("\n"));
}
