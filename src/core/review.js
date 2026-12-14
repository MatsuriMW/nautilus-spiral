import {
  buildProjectDeepInsights,
  computeProjectDeltas,
  computeProjectSwitchingMetrics,
  formatProjectReviewPromptLines,
} from "./deck-projects.js";
import { t } from "../i18n/index.js";
import { DEFAULTS, REVIEW_REASON_MAP, getReviewReasons } from "./constants.js";
import { fmtTok } from "./ai-core.js";
import { isCountedDoneTask } from "./journal.js";
import { AI_PROJ_OTHER_KEY } from "./overview.js";
import { splitList } from "./path-utils.js";
import { hasRecordedTaskWork, isAutoTask, resolveTaskActualMinutes } from "./schedule.js";
import { cleanLabel, dur, workKey } from "./time.js";
import {
  computeHourlyConcurrency,
  correlateDayAgentSessions,
  extractCats,
  extractReviewDayFact,
} from "./review-day-fact.js";

export {
  computeHourlyConcurrency,
  correlateDayAgentSessions,
  extractCats,
  extractReviewDayFact,
};

const EMPTY_ALIGN = () => ({ sessions: 0, agentMin: 0, tokens: 0, turns: 0 });

/**
 * Resolve the list of deviation reasons by combining localized built-in reasons
 * with any unique custom tags configured in `cfg.reviewCustomReasons`.
 */
export function resolveReviewReasons(cfg = DEFAULTS) {
  const list = getReviewReasons().map((r) => ({ ...r, custom: false }));
  const seen = new Set();
  for (const r of list) {
    seen.add(String(r.id).toLowerCase());
    seen.add(String(r.label).toLowerCase());
  }
  for (const raw of splitList(cfg?.reviewCustomReasons)) {
    const tok = String(raw || "").trim();
    const low = tok.toLowerCase();
    if (!tok || seen.has(low)) continue;
    seen.add(low);
    list.push({ id: tok, label: tok, custom: true });
  }
  return list;
}

/**
 * Resolve a stored reason ID to its localized display label, keeping legacy built-in IDs
 * and removed custom tags readable across reloads and locale switches.
 */
export function resolveReviewReasonLabel(reasonId, cfg = DEFAULTS) {
  const id = String(reasonId || "").trim();
  if (!id) return "";
  if (REVIEW_REASON_MAP[id]) return REVIEW_REASON_MAP[id];
  const hit = resolveReviewReasons(cfg).find((r) => r.id === id);
  return hit ? hit.label : id;
}

/**
 * Default AI review instruction header used when `cfg.reviewAiPrompt` is blank.
 */
export function defaultReviewAiPrompt() {
  return [
    t("review.please_review_these_real_time"),
    t("review.1_identify_which_task_categories"),
    t("review.2_diagnose_mainline_plan_alignment"),
    t("review.3_suggest_3_concrete_scheduling"),
  ].join("\n");
}

export function calibratedEstimate(rawLine, estMin, catMap) {
  if (!rawLine || !(estMin > 0) || !catMap) return null;
  let best = null;
  for (const cat of extractCats(rawLine)) {
    const stat = catMap[cat];
    if (!stat || !(stat.n >= 2) || !(stat.ratio > 0) || Math.abs(stat.ratio - 1) < 0.15) continue;
    if (!best || stat.n > best.n || (stat.n === best.n && Math.abs(Math.log(stat.ratio)) > Math.abs(Math.log(best.ratio)))) {
      best = { cat, ratio: stat.ratio, n: stat.n, calibratedMin: Math.max(1, Math.round(estMin * stat.ratio)) };
    }
  }
  return best;
}

function mergeDayProjectContrib(projectsMap, src) {
  const prev = projectsMap.get(src.key);
  if (!prev) {
    projectsMap.set(src.key, { ...src });
    return;
  }
  if (!prev.priority && src.priority) prev.priority = src.priority;
  if (src.pinned) prev.pinned = true;
  if (!prev.cwd && src.cwd) prev.cwd = src.cwd;
  if (!prev.notePath && src.notePath) prev.notePath = src.notePath;
  if (!prev.goals && src.goals) prev.goals = src.goals;
  if (!prev.nonGoals && src.nonGoals) prev.nonGoals = src.nonGoals;
  if (!prev.ruleSummary && src.ruleSummary) prev.ruleSummary = src.ruleSummary;
  if (!prev.ruleFile && src.ruleFile) prev.ruleFile = src.ruleFile;
  if (src.hasLiveBlocker) prev.hasLiveBlocker = true;
  prev.sessions += src.sessions || 0;
  prev.agentMin += src.agentMin || 0;
  prev.tokens += src.tokens || 0;
  prev.turns += src.turns || 0;
  prev.mainlineMin += src.mainlineMin || 0;
  prev.plannedMin += src.plannedMin || 0;
  prev.journaledAiMin += src.journaledAiMin || 0;
  prev.unlinkedMin += src.unlinkedMin || 0;
}

/**
 * Pure O(N) additive reducer aggregating cached per-day `DayReviewFact` records into a full review payload.
 */
export function reducePeriodReviewFacts(dayFacts = [], cfg = DEFAULTS, opts = {}) {
  const mode = opts.mode || "week";
  const projectRegistry = opts.projectRegistry || null;
  const reasons = opts.reasons || {};
  const rows = [];
  const taskWorkRows = [];
  const dailyBudget = [];
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, workMin: 0, mainMin: 0, aiMin: 0, aiConcurrentMin: 0, maxConcurrent: 0, unrecordedMin: 0 }));
  const rolloverMap = new Map();
  let plannedTotal = 0;
  let plannedDone = 0;
  let unplannedDone = 0;
  let totalDoneTasks = 0;
  let mainDays = 0;
  let mainDone = 0;
  let mainTotal = 0;
  let activeDays = 0;
  let totalSegs = 0;
  let totalSegMin = 0;
  let taskWithSegCount = 0;
  let pomoDoneCount = 0;
  let pomoInterruptedCount = 0;
  let eventCount = 0;
  let freeBlockSum = 0;
  let freeBlockCount = 0;
  let totalAiTokensFromDays = 0;
  let totalPrompts = 0;
  let totalCalls = 0;
  let totalCached = 0;
  let aiSessionsTotal = 0;
  let aiSessMinTotal = 0;
  let aiSessTokTotal = 0;
  let aiSessTurnsTotal = 0;
  const alignBuckets = {
    mainline: EMPTY_ALIGN(),
    planned: EMPTY_ALIGN(),
    journaledAi: EMPTY_ALIGN(),
    unlinked: EMPTY_ALIGN(),
  };
  const driftDirs = new Map();
  const projectsMap = new Map();
  const periodSessionRecords = [];
  const dailyProjectRows = [];
  const recentDone = [];
  const unlinkedHighTurns = [];
  let aiConcurrentMin = 0;
  let aiMaxConcurrent = 0;
  let coActiveMin = 0;
  let bgAiMin = 0;
  const highParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };
  const lowParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };

  for (const fact of dayFacts) {
    if (!fact) continue;
    const { dayKey, dateStr } = fact;
    if (fact.activeDay) activeDays++;
    if (fact.budget) dailyBudget.push({ ...fact.budget });

    for (const bh of fact.hourly || []) {
      const dst = hourly[bh.hour];
      if (!dst) continue;
      dst.workMin += bh.workMin || 0;
      dst.mainMin += bh.mainMin || 0;
      dst.aiMin += bh.aiMin || 0;
      dst.aiConcurrentMin += bh.aiConcurrentMin || 0;
      dst.unrecordedMin += bh.unrecordedMin || 0;
      if ((bh.maxConcurrent || 0) > dst.maxConcurrent) dst.maxConcurrent = bh.maxConcurrent;
    }

    const ai = fact.aiTotals || {};
    totalAiTokensFromDays += ai.tokens || 0;
    totalPrompts += ai.prompts || 0;
    totalCalls += ai.calls || 0;
    totalCached += ai.cached || 0;
    aiSessionsTotal += ai.sessions || 0;
    aiSessMinTotal += ai.agentMin || 0;
    aiSessTokTotal += ai.sessTokens || 0;
    aiSessTurnsTotal += ai.sessTurns || 0;

    for (const k of ["mainline", "planned", "journaledAi", "unlinked"]) {
      const src = fact.alignBuckets?.[k];
      if (!src) continue;
      alignBuckets[k].sessions += src.sessions || 0;
      alignBuckets[k].agentMin += src.agentMin || 0;
      alignBuckets[k].tokens += src.tokens || 0;
      alignBuckets[k].turns += src.turns || 0;
    }

    for (const rec of fact.sessionRecords || []) periodSessionRecords.push(rec);
    for (const p of fact.projectContribs || []) mergeDayProjectContrib(projectsMap, p);
    for (const d of fact.driftDirs || []) {
      const prev = driftDirs.get(d.dir) || { dir: d.dir, sessions: 0, agentMin: 0, tokens: 0 };
      prev.sessions += d.sessions || 0;
      prev.agentMin += d.agentMin || 0;
      prev.tokens += d.tokens || 0;
      driftDirs.set(d.dir, prev);
    }
    for (const ht of fact.unlinkedHighTurns || []) unlinkedHighTurns.push(ht);

    const rh = fact.rhythm || {};
    dailyProjectRows.push({
      dayKey,
      dateStr,
      projects: fact.dayProjects || [],
      humanSegs: rh.totalSegs || 0,
      humanSegMin: rh.totalSegMin || 0,
    });
    totalSegs += rh.totalSegs || 0;
    totalSegMin += rh.totalSegMin || 0;
    taskWithSegCount += rh.taskWithSegCount || 0;
    pomoDoneCount += rh.pomoDoneCount || 0;
    pomoInterruptedCount += rh.pomoInterruptedCount || 0;
    eventCount += rh.eventCount || 0;
    freeBlockSum += rh.freeBlockSum || 0;
    freeBlockCount += rh.freeBlockCount || 0;
    coActiveMin += rh.coActiveMin || 0;
    bgAiMin += rh.bgAiMin || 0;
    aiConcurrentMin += rh.concurrentMin || 0;
    if ((rh.maxConcurrent || 0) > aiMaxConcurrent) aiMaxConcurrent = rh.maxConcurrent;
    if (rh.parClass === "high" || rh.parClass === "low") {
      const par = rh.parClass === "high" ? highParStats : lowParStats;
      par.days++;
      par.segs += rh.totalSegs || 0;
      par.segMin += rh.totalSegMin || 0;
      par.pomoDone += rh.pomoDoneCount || 0;
      par.pomoInt += rh.pomoInterruptedCount || 0;
    }

    const ful = fact.fulfillment || {};
    plannedTotal += ful.plannedTotal || 0;
    plannedDone += ful.plannedDone || 0;
    unplannedDone += ful.unplannedDone || 0;
    totalDoneTasks += ful.totalDoneTasks || 0;
    if (ful.mainHas) {
      mainDays++;
      mainTotal += ful.mainTotal || 0;
      mainDone += ful.mainDone || 0;
    }
    for (const hit of ful.rolloverHits || []) {
      let entry = rolloverMap.get(hit.key);
      if (!entry) {
        entry = { key: hit.key, label: hit.key, days: new Set(), explicitCarries: 0, done: false, isMain: false, latestDay: dayKey, latestDateStr: dateStr, path: hit.path || "", line: hit.line ?? 0 };
        rolloverMap.set(hit.key, entry);
      }
      if (hit.isMain) entry.isMain = true;
      entry.days.add(dayKey);
      entry.explicitCarries += hit.explicitCarries || 0;
      if (dayKey >= entry.latestDay) {
        entry.latestDay = dayKey;
        entry.latestDateStr = dateStr;
        entry.done = Boolean(hit.done);
        entry.path = hit.path || entry.path;
        entry.line = hit.line ?? entry.line;
      }
    }
    for (const rd of ful.recentDone || []) recentDone.push(rd);

    for (const rawRow of fact.taskWorkRows || []) {
      const { _isEst, ...rest } = rawRow;
      const row = { ...rest, reason: reasons[rest.reasonKey] || "" };
      taskWorkRows.push(row);
      if (_isEst) rows.push(row);
    }
  }

  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.ratio).sort((a, b) => a - b);
  const byCatMap = new Map();
  for (const r of rows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c) || { n: 0, e: 0, a: 0, humanMin: 0, aiMin: 0, aiTok: 0 };
      v.n++; v.e += r.est; v.a += r.actual;
      byCatMap.set(c, v);
    }
  }
  for (const r of taskWorkRows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c);
      if (!v) continue;
      v.humanMin += r.humanMin || 0;
      v.aiMin += r.aiMin || 0;
      v.aiTok += r.aiTok || 0;
    }
  }
  const catMap = {};
  const byCat = [...byCatMap].map(([cat, v]) => {
    const ratio = v.e > 0 ? v.a / v.e : 1;
    const rec = { cat, n: v.n, e: v.e, a: v.a, ratio, humanMin: v.humanMin, aiMin: v.aiMin, aiTok: v.aiTok };
    catMap[cat] = rec;
    return rec;
  }).sort((x, y) => y.n - x.n || Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio)));

  const overRows = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => (y.actual - y.est) - (x.actual - x.est));
  const underRows = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => (x.actual - x.est) - (y.actual - y.est));

  const timeBudget = {
    mainline: dailyBudget.reduce((n, d) => n + d.mainline, 0),
    tasks: dailyBudget.reduce((n, d) => n + d.tasks, 0),
    events: dailyBudget.reduce((n, d) => n + d.events, 0),
    aiWall: dailyBudget.reduce((n, d) => n + d.aiWall, 0),
    aiAgent: dailyBudget.reduce((n, d) => n + d.aiAgent, 0),
    reviewCards: dailyBudget.reduce((n, d) => n + d.reviewCards, 0),
    games: dailyBudget.reduce((n, d) => n + d.games, 0),
    unrecorded: dailyBudget.reduce((n, d) => n + d.unrecorded, 0),
    daily: dailyBudget,
  };
  timeBudget.recordedTotal = timeBudget.mainline + timeBudget.tasks + timeBudget.events + timeBudget.aiWall + timeBudget.reviewCards + timeBudget.games;
  timeBudget.spanTotal = timeBudget.recordedTotal + timeBudget.unrecorded;

  const rollovers = [...rolloverMap.values()]
    .map((x) => ({
      key: x.key,
      label: x.label,
      daysSeen: x.days.size,
      carryCount: Math.max(x.days.size - 1, x.explicitCarries),
      done: x.done,
      isMain: Boolean(x.isMain),
      latestDay: x.latestDay,
      latestDateStr: x.latestDateStr,
      path: x.path,
      line: x.line,
    }))
    .filter((x) => x.carryCount >= 1)
    .sort((a, b) => Number(a.done) - Number(b.done) || b.carryCount - a.carryCount || b.daysSeen - a.daysSeen);

  const taskHumanMin = taskWorkRows.reduce((n, r) => n + (r.humanMin || 0), 0);
  const taskAiMin = taskWorkRows.reduce((n, r) => n + (r.aiMin || 0), 0);
  const taskAiTok = taskWorkRows.reduce((n, r) => n + (r.aiTok || 0), 0);

  const reasonCounts = new Map();
  for (const r of rows) {
    const label = resolveReviewReasonLabel(r.reason, cfg);
    if (!r.reason || !label) continue;
    const prev = reasonCounts.get(r.reason) || { id: r.reason, label, count: 0, totalVariance: 0 };
    prev.count++;
    prev.totalVariance += r.variance;
    reasonCounts.set(r.reason, prev);
  }

  const weekMap = new Map();
  const trendSource = Array.isArray(opts.weeklyRows) ? opts.weeklyRows : rows;
  for (const r of trendSource) {
    const wk = r.weekLabel || "—";
    const cur = weekMap.get(wk) || { weekLabel: wk, n: 0, sumE: 0, sumA: 0 };
    cur.n++; cur.sumE += r.est; cur.sumA += r.actual;
    weekMap.set(wk, cur);
  }
  const weeklyTrend = [...weekMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([, v]) => ({ ...v, ratio: v.sumE > 0 ? v.sumA / v.sumE : 1 }));

  const peakHours = [...hourly].filter((h) => h.workMin > 0).sort((a, b) => b.workMin - a.workMin).slice(0, 3);
  const gapHours = [...hourly].filter((h) => h.unrecordedMin > 0).sort((a, b) => b.unrecordedMin - a.unrecordedMin).slice(0, 3);
  const pomoTotal = pomoDoneCount + pomoInterruptedCount;

  const alignedMin = alignBuckets.mainline.agentMin + alignBuckets.planned.agentMin;
  const journaledMin = alignedMin + alignBuckets.journaledAi.agentMin;
  const adHocBucket = {
    sessions: alignBuckets.journaledAi.sessions + alignBuckets.unlinked.sessions,
    agentMin: alignBuckets.journaledAi.agentMin + alignBuckets.unlinked.agentMin,
    tokens: alignBuckets.journaledAi.tokens + alignBuckets.unlinked.tokens,
    turns: alignBuckets.journaledAi.turns + alignBuckets.unlinked.turns,
  };
  const alignmentDenom = aiSessMinTotal || 1;
  const summarizeCohort = (list) => {
    const eSum = list.reduce((n, r) => n + r.est, 0);
    const aSum = list.reduce((n, r) => n + r.actual, 0);
    const cRatios = list.map((r) => r.ratio).sort((a, b) => a - b);
    const overC = list.filter((r) => r.actual > r.est * 1.2).length;
    const underC = list.filter((r) => r.actual < r.est * 0.8).length;
    return {
      n: list.length,
      sumE: eSum,
      sumA: aSum,
      ratio: eSum > 0 ? aSum / eSum : 1,
      median: cRatios.length ? cRatios[Math.floor(cRatios.length / 2)] : 1,
      over: overC,
      under: underC,
      close: list.length - overC - underC,
      avgActual: list.length ? Math.round(aSum / list.length) : 0,
      avgTurns: list.length ? list.reduce((n, r) => n + (r.aiTurns || 0), 0) / list.length : 0,
      totalTokens: list.reduce((n, r) => n + (r.aiTok || 0), 0),
    };
  };
  const rolloverByKey = new Map(rollovers.map((r) => [r.key, r]));
  const frictionByKey = new Map();
  for (const r of taskWorkRows) {
    if (!r.aiAssisted) continue;
    const normK = workKey(cleanLabel(r.label));
    const ro = rolloverByKey.get(normK);
    const carryCount = ro ? ro.carryCount : 0;
    const turns = r.aiTurns || 0;
    const sessionsN = r.aiSessions || 0;
    const overEst = Boolean(r.est && r.est > 0 && r.ratio >= 1.5 && turns >= 5);
    const stalledAi = Boolean(ro && !ro.done && carryCount >= 2 && sessionsN >= 1);
    if (!(turns >= 8 || sessionsN >= 2 || overEst || stalledAi)) continue;
    const fk = `${r.day}|${r.label}`;
    const score = turns + Math.max(0, sessionsN - 1) * 6 + (r.ratio && r.ratio > 1.2 ? Math.round((r.ratio - 1) * 10) : 0) + carryCount * 4;
    const prev = frictionByKey.get(fk);
    if (!prev || score > prev.score) {
      const actualMin = !r.est ? Math.max(r.actual || 0, r.aiMin || 0) : (r.actual || 0);
      frictionByKey.set(fk, {
        day: r.day, path: r.path, line: r.line, label: r.label,
        est: r.est, actual: actualMin, ratio: r.ratio,
        aiSessions: sessionsN, aiTurns: turns, aiTok: r.aiTok || 0,
        carryCount, stalled: Boolean(ro && !ro.done), score,
      });
    }
  }
  const parBucket = (b) => {
    const pt = b.pomoDone + b.pomoInt;
    return { days: b.days, avgSegMin: b.segs > 0 ? Math.round(b.segMin / b.segs) : 0, pomoDone: b.pomoDone, pomoInterrupted: b.pomoInt, pomoInterruptRate: pt > 0 ? b.pomoInt / pt : 0 };
  };
  const trackedAiRows = taskWorkRows.filter((r) => r.aiAssisted && (r.actual || 0) >= 1);
  const trackedHumRows = taskWorkRows.filter((r) => !r.aiAssisted && (r.actual || 0) >= 1);
  const deckProjectsList = (projectRegistry?.projects || []).filter((p) => !p.hidden);
  const { crossDayThreads, totalErrors, totalLimits } = buildProjectDeepInsights(periodSessionRecords, projectsMap);
  const sortedProjects = [...projectsMap.values()].sort((a, b) => {
    if (a.key === AI_PROJ_OTHER_KEY) return 1;
    if (b.key === AI_PROJ_OTHER_KEY) return -1;
    return (b.agentMin - a.agentMin) || (b.tokens - a.tokens) || a.name.localeCompare(b.name);
  });
  const periodDays = Number(opts.periodElapsedDays) || dayFacts.length;
  const minCooledDays = (mode === "month" || (mode === "custom" && periodDays >= 14)) ? 5 : 3;
  const suppressCooled = mode === "day" || (mode === "custom" && periodDays <= 1) || Boolean(opts.isPartialPeriod && periodDays < minCooledDays);
  const { projects: projectsWithDeltas, cooledProjects } = computeProjectDeltas(sortedProjects, opts.prevProjectMins || null, deckProjectsList, { suppressCooled });
  const switching = computeProjectSwitchingMetrics(dailyProjectRows);
  const agentInsights = {
    hasData: Boolean(aiSessionsTotal > 0 || timeBudget.aiWall > 0 || taskWorkRows.some((r) => r.aiAssisted)),
    hasDeck: Boolean(opts.hasDeck),
    alignment: {
      totalSessions: aiSessionsTotal,
      totalAgentMin: aiSessMinTotal,
      totalTokens: aiSessTokTotal,
      totalTurns: aiSessTurnsTotal,
      totalPrompts,
      totalCalls,
      totalCached,
      mainline: alignBuckets.mainline,
      planned: alignBuckets.planned,
      journaledAi: alignBuckets.journaledAi,
      unlinked: alignBuckets.unlinked,
      adHoc: adHocBucket,
      alignedMin,
      journaledMin,
      alignedRate: aiSessMinTotal > 0 ? alignedMin / alignmentDenom : 0,
      mainlineRate: aiSessMinTotal > 0 ? alignBuckets.mainline.agentMin / alignmentDenom : 0,
      journaledRate: aiSessMinTotal > 0 ? journaledMin / alignmentDenom : 0,
      unlinkedRate: aiSessMinTotal > 0 ? alignBuckets.unlinked.agentMin / alignmentDenom : 0,
      driftRate: aiSessMinTotal > 0 ? adHocBucket.agentMin / alignmentDenom : 0,
      topDriftDirs: [...driftDirs.values()].sort((a, b) => b.agentMin - a.agentMin || b.tokens - a.tokens).slice(0, 3),
    },
    assistCompare: {
      aiAssisted: summarizeCohort(rows.filter((r) => r.aiAssisted)),
      humanOnly: summarizeCohort(rows.filter((r) => !r.aiAssisted)),
      aiTrackedCount: trackedAiRows.length,
      aiTrackedAvgMin: trackedAiRows.length ? Math.round(trackedAiRows.reduce((n, r) => n + r.actual, 0) / trackedAiRows.length) : 0,
      humanTrackedCount: trackedHumRows.length,
      humanTrackedAvgMin: trackedHumRows.length ? Math.round(trackedHumRows.reduce((n, r) => n + r.actual, 0) / trackedHumRows.length) : 0,
    },
    friction: {
      tasks: [...frictionByKey.values()].sort((a, b) => b.score - a.score || b.aiTurns - a.aiTurns).slice(0, 5),
      highTurnUnlinked: unlinkedHighTurns.sort((a, b) => b.turns - a.turns || b.agentMin - a.agentMin).slice(0, 3),
    },
    concurrency: {
      concurrentMin: aiConcurrentMin,
      maxConcurrent: aiMaxConcurrent,
      concurrentShare: timeBudget.aiWall > 0 ? Math.min(1, aiConcurrentMin / timeBudget.aiWall) : 0,
      coActiveMin,
      bgAiMin,
      highParallelDays: parBucket(highParStats),
      lowParallelDays: parBucket(lowParStats),
    },
    projects: projectsWithDeltas,
    cooledProjects,
    switching,
    crossDayThreads,
    totalErrors,
    totalLimits,
    deckProjects: deckProjectsList,
  };

  return {
    mode,
    label: opts.label || "",
    startDate: opts.startDate || dayFacts[0]?.dateStr || "",
    endDate: opts.endDate || dayFacts[dayFacts.length - 1]?.dateStr || "",
    daysCount: dayFacts.length,
    activeDays,
    historyStats: opts.historyStats || null,
    estimate: {
      n: rows.length,
      sumE,
      sumA,
      ratio: sumE > 0 ? sumA / sumE : 1,
      median: ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1,
      over: overRows.length,
      under: underRows.length,
      close: rows.length - overRows.length - underRows.length,
      rows,
      byCat,
      catMap,
      worstOver: overRows.slice(0, 5),
      worstUnder: underRows.slice(0, 5),
    },
    timeBudget,
    fulfillment: {
      plannedTotal,
      plannedDone,
      plannedRate: plannedTotal > 0 ? plannedDone / plannedTotal : 0,
      unplannedDone,
      unplannedShare: totalDoneTasks > 0 ? unplannedDone / totalDoneTasks : 0,
      mainDays,
      mainDone,
      mainTotal,
      mainRate: mainTotal > 0 ? mainDone / mainTotal : 0,
      rollovers,
      avgRollover: rollovers.length ? rollovers.reduce((n, r) => n + r.carryCount, 0) / rollovers.length : 0,
      stalledCount: rollovers.filter((r) => !r.done && r.daysSeen >= 3).length,
      recentDone: recentDone.slice(-8).reverse(),
    },
    humanAi: {
      humanMin: taskHumanMin,
      aiTaskMin: taskAiMin,
      wallTaskMin: taskWorkRows.reduce((n, r) => n + (r.actual || 0), 0),
      aiWallTotal: timeBudget.aiWall,
      aiAgentTotal: timeBudget.aiAgent,
      leverageRatio: timeBudget.aiWall > 0 ? timeBudget.aiAgent / timeBudget.aiWall : 0,
      aiTokensTotal: Math.max(totalAiTokensFromDays, taskAiTok),
      byCat: byCat.filter((c) => c.humanMin > 0 || c.aiMin > 0 || c.aiTok > 0),
    },
    agentInsights,
    rhythm: {
      hourly,
      peakHours,
      gapHours,
      fragmentation: {
        totalSegs,
        avgSegMin: totalSegs > 0 ? Math.round(totalSegMin / totalSegs) : 0,
        avgSegsPerTask: taskWithSegCount > 0 ? totalSegs / taskWithSegCount : 0,
        pomoDoneCount,
        pomoInterruptedCount,
        pomoInterruptRate: pomoTotal > 0 ? pomoInterruptedCount / pomoTotal : 0,
        eventCount,
        avgEventsPerDay: dayFacts.length > 0 ? eventCount / dayFacts.length : 0,
        avgFreeBlockMin: freeBlockCount > 0 ? Math.round(freeBlockSum / freeBlockCount) : 0,
      },
    },
    reasons: {
      totalTagged: [...reasonCounts.values()].reduce((n, x) => n + x.count, 0),
      items: [...reasonCounts.values()].sort((a, b) => b.count - a.count),
    },
    weeklyTrend,
  };
}

/**
 * Backward-compatible wrapper extracting per-day facts from full day snapshots and reducing them.
 */
export function buildPeriodReview(daySnapshots = [], cfg = DEFAULTS, opts = {}) {
  const autoKeysByDay = opts.autoKeysByDay || {};
  const projectRegistry = opts.projectRegistry || null;
  const fullWorkLog = opts.fullWorkLog || null;
  const dayFacts = (daySnapshots || []).map((snap) => extractReviewDayFact(snap, cfg, {
    autoKeys: autoKeysByDay[snap.dayKey] || null,
    projectRegistry,
    fullWorkLog,
  }));
  return reducePeriodReviewFacts(dayFacts, cfg, opts);
}

export function formatReviewMarkdown(review, cfg = DEFAULTS) {
  if (!review) return "";
  const e = review.estimate || {}, tb = review.timeBudget || {}, f = review.fulfillment || {}, ha = review.humanAi || {}, fr = review.rhythm?.fragmentation || {}, ai = review.agentInsights || {};
  const modeTitle = review.mode === "day" ? t("review.daily_review") : review.mode === "month" ? t("review.monthly_review") : review.mode === "custom" ? t("review.custom_review") : t("review.weekly_review");
  const lines = [];
  lines.push(`## 📏 ${modeTitle} · ${review.label || ""}`.trim());
  lines.push("");
  lines.push(`- **${t("review.time_budget")}**：${t("config.mainline")} ${dur(tb.mainline || 0)} · ${t("review.tasks")} ${dur(tb.tasks || 0)} · ${t("review.events")} ${dur(tb.events || 0)} · ${t("review.agents")} ${dur(tb.aiWall || 0)}${tb.reviewCards ? ` · ${t("review.review")} ${dur(tb.reviewCards)}` : ""}${tb.games ? ` · ${t("review.gaming")} ${dur(tb.games)}` : ""} · ${t("review.unrecorded")} ${dur(tb.unrecorded || 0)}`);
  lines.push(`- **${t("review.estimate_accuracy")}**：${e.n || 0} ${t("review.compared")}（${t("review.est")} ${dur(e.sumE || 0)} → ${t("review.actual")} ${dur(e.sumA || 0)}，×${(e.ratio || 1).toFixed(2)}，±20% ${t("review.within")} ${e.close || 0} ${t("review.msg")}）`);
  lines.push(`- **${t("review.fulfillment")}**：${t("config.mainline")} ${f.mainDone || 0}/${f.mainTotal || 0}（${Math.round((f.mainRate || 0) * 100)}%） · ${t("review.planned")} ${f.plannedDone || 0}/${f.plannedTotal || 0}（${Math.round((f.plannedRate || 0) * 100)}%） · ${t("review.unplanned_done")} ${f.unplannedDone || 0} · ${t("review.stalled_3d")} ${f.stalledCount || 0} ${t("review.msg")}`);
  lines.push(`- **${t("review.human_vs_ai")}**：${t("review.human")} ${dur(ha.humanMin || 0)} · ${t("review.task_ai")} ${dur(ha.aiTaskMin || 0)} · ${t("review.global_wall_agent")} ${dur(ha.aiWallTotal || 0)} / ${dur(ha.aiAgentTotal || 0)}（×${(ha.leverageRatio || 0).toFixed(1)} ${t("review.parallel")} · ${fmtTok(ha.aiTokensTotal || 0)} tok）`);
  lines.push(`- **${t("review.rhythm_fragmentation")}**：${t("review.avg_block")} ${dur(fr.avgSegMin || 0)} · ${t("review.pomodoro_done_int")} ${fr.pomoDoneCount || 0}/${fr.pomoInterruptedCount || 0} · ${t("review.events_day")} ${(fr.avgEventsPerDay || 0).toFixed(1)} · ${t("review.avg_free_block")} ${dur(fr.avgFreeBlockMin || 0)}`);
  if (ai.hasData) {
    const al = ai.alignment || {}, ac = ai.assistCompare || {}, fx = ai.friction || {}, conc = ai.concurrency || {};
    if (al.totalSessions > 0) {
      const driftStr = al.topDriftDirs?.length ? t("review.drift_tpl", { v0: al.topDriftDirs.map((d) => `${d.dir} ${dur(d.agentMin)}`).join(" / ") }) : "";
      const jAiPct = Math.round(al.totalAgentMin > 0 ? ((al.journaledAi?.agentMin || 0) / al.totalAgentMin) * 100 : 0);
      const uPct = Math.round((al.unlinkedRate ?? al.driftRate ?? 0) * 100);
      lines.push(`- **${t("review.plan_alignment")}**：${t("review.in_journal")} ${Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100)}%（${t("review.main")} ${Math.round((al.mainlineRate || 0) * 100)}% · ${t("review.planned_1")} ${Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100)}% · ${t("review.ai_logged")} ${jAiPct}%）· ${t("review.unlinked")} ${uPct}%${driftStr}`);
    }
    if ((ac.aiAssisted?.n || 0) > 0 || (ac.humanOnly?.n || 0) > 0) {
      const parts = [];
      if (ac.aiAssisted?.n) parts.push(t("review.ai_assisted_tpl", { v0: ac.aiAssisted.n, v1: ac.aiAssisted.ratio.toFixed(2) }));
      if (ac.humanOnly?.n) parts.push(t("review.human_only_tpl", { v0: ac.humanOnly.n, v1: ac.humanOnly.ratio.toFixed(2) }));
      lines.push(`- **${t("review.ai_vs_human_estimates")}**：${parts.join(" · ")}`);
    }
    if (fx.tasks?.length) {
      lines.push(`- **${t("review.high_friction_rework")}**：` + fx.tasks.slice(0, 3).map((x) => `${x.label}（${[x.aiTurns ? t("review.t_tpl", { v0: x.aiTurns }) : "", x.aiSessions ? t("review.s_tpl", { v0: x.aiSessions }) : "", x.est ? `${dur(x.est)}→${dur(x.actual)}` : dur(x.actual)].filter(Boolean).join(" · ")}）`).join("；"));
    }
    if ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0) {
      const parCmp = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0
        ? t("review.high_parallel_block_vs_low_tpl", { v0: dur(conc.highParallelDays.avgSegMin), v1: dur(conc.lowParallelDays.avgSegMin) })
        : "";
      lines.push(`- **${t("review.concurrency_rhythm")}**：${t("review.co_active")} ${dur(conc.coActiveMin || 0)} · ${t("review.background_ai")} ${dur(conc.bgAiMin || 0)} · ${t("review.concurrent_2")} ${dur(conc.concurrentMin || 0)}（${t("review.peak")} ${conc.maxConcurrent || 0}）${parCmp}`);
    }
    const sw = ai.switching || {};
    if ((sw.activeDays || 0) >= 2 && sw.maxProjectsDay) {
      lines.push(`- **${t("reviewView.switching_summary_tpl", { v0: sw.avgProjectsPerDay, v1: Math.round((sw.top2Share || 0) * 100), v2: sw.switchCount || 0 })}**`);
    }
    if (ai.crossDayThreads?.length) {
      lines.push(`- **${t("reviewView.crossday_threads_title")}**：` + ai.crossDayThreads.slice(0, 3).map((th) => `${th.project ? `[${th.project}] ` : ""}${th.title}（${th.daysCount}d · ${th.totalTurns}t · ${dur(th.totalMin)}）`).join("；"));
    }
  }
  if (e.worstOver?.length) {
    lines.push(`- **${t("review.most_underestimated")}**：` + e.worstOver.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}${w.reason ? ` · ${resolveReviewReasonLabel(w.reason, cfg)}` : ""}）`).join("；"));
  }
  if (e.worstUnder?.length) {
    lines.push(`- **${t("review.most_overestimated")}**：` + e.worstUnder.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}）`).join("；"));
  }
  if (f.rollovers?.length) {
    lines.push(`- **${t("review.rollovers")}**：` + f.rollovers.slice(0, 4).map((r) => `${r.label}（${t("review.d_tpl", { v0: r.daysSeen })}${r.done ? " ✓" : ""}）`).join("；"));
  }
  if (review.reasons?.items?.length) {
    lines.push(`- **${t("review.deviation_reasons")}**：` + review.reasons.items.map((it) => `${it.label} ${it.count} ${t("review.x")}`).join(" · "));
  }
  lines.push("");
  lines.push(`### ${t("review.notes_reflection")}`);
  lines.push(`- ${t("review.what_worked_well")} `);
  lines.push(`- ${t("review.one_adjustment_for_next_period")} `);
  return lines.join("\n");
}

/**
 * Extract comparable estimate-vs-actual rows for timed events and completed human tasks in one day.
 */
export function extractEstimateRows(items = [], lines = [], { dayKey = "", path = "", auto = null } = {}) {
  const fileRows = [];
  for (const tk of items) {
    if (tk.kind === "event") {
      if (!tk.clock && !tk._hasChildAiWork) continue;
      const est = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
      const actual = resolveTaskActualMinutes(tk);
      if (actual < 1) continue;
      fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est, actual, cats: extractCats(lines[tk.line] || "") });
      continue;
    }
    if (!isCountedDoneTask(tk) || !(tk.est > 0) || isAutoTask(tk, auto)) continue;
    if (!hasRecordedTaskWork(tk)) continue;
    const actual = resolveTaskActualMinutes(tk);
    if (actual < 1) continue;
    fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est: tk.est, actual, cats: extractCats(lines[tk.line] || "") });
  }
  return fileRows;
}

export function summarizeEstimateRows(rows = [], days = 0) {
  if (!rows.length) return { n: 0, days, catMap: {}, worstUnder: [], worst: [], cats: [] };
  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.actual / r.est).sort((a, b) => a - b);
  const byCat = new Map();
  for (const r of rows) {
    for (const c of r.cats || []) {
      const v = byCat.get(c) || { n: 0, e: 0, a: 0 };
      v.n++;
      v.e += r.est;
      v.a += r.actual;
      byCat.set(c, v);
    }
  }
  const catMap = {};
  for (const [cat, v] of byCat) if (v.e > 0) catMap[cat] = { cat, ...v, ratio: v.a / v.e };
  const cats = [...byCat]
    .filter(([, v]) => v.n >= 2)
    .map(([cat, v]) => ({ cat, ...v, ratio: v.a / v.e }))
    .sort((x, y) => Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio)))
    .slice(0, 5);
  const worst = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => (y.actual - y.est) - (x.actual - x.est)).slice(0, 3);
  const worstUnder = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => (x.actual - x.est) - (y.actual - y.est)).slice(0, 3);
  return {
    n: rows.length,
    days,
    sumE,
    sumA,
    ratio: sumA / sumE,
    median: ratios[Math.floor(ratios.length / 2)],
    over: rows.filter((r) => r.actual > r.est * 1.2).length,
    under: rows.filter((r) => r.actual < r.est * 0.8).length,
    cats,
    catMap,
    worst,
    worstUnder,
  };
}

export function formatReviewAiPrompt(review, cfg = DEFAULTS) {
  const md = formatReviewMarkdown(review, cfg);
  const header = String(cfg?.reviewAiPrompt || "").trim() || defaultReviewAiPrompt();
  const extraLines = formatProjectReviewPromptLines(review, {
    pinnedLbl: t("reviewView.pinned_lbl"),
    goalsHeading: t("review.active_project_goals"),
    outputsHeading: t("review.period_project_outputs"),
    crossDayHeading: t("reviewView.crossday_threads_title"),
    durFn: dur,
  });
  return extraLines.length ? `${header}\n\n${md}\n\n${extraLines.join("\n")}` : `${header}\n\n${md}`;
}

export const DEFAULT_REVIEW_WINDOW_DAYS = 30;
export const REVIEW_DEFAULT_MODES = Object.freeze(["30d", "day", "week", "month"]);

/** Normalize configured default review mode into one of `"30d" | "day" | "week" | "month"`. */
export function normalizeReviewDefaultMode(raw) {
  return REVIEW_DEFAULT_MODES.includes(raw) ? raw : "30d";
}

/** Resolve initial `{ mode, customRange, offset }` when opening Spiral Review (normal opens default to `"30d"`). */
export function resolveReviewInitialState(mode, defaultMode, { offset = 0, todayStr = "", customRange = null } = {}) {
  if (mode === "custom" && customRange && Number(customRange.days) >= 1) {
    return { mode: "custom", customRange: { endDate: customRange.endDate || todayStr || "", days: Math.floor(Number(customRange.days)) }, offset: 0 };
  }
  const picked = REVIEW_DEFAULT_MODES.includes(mode) ? mode : normalizeReviewDefaultMode(defaultMode);
  if (picked === "30d") {
    return { mode: "custom", customRange: { endDate: todayStr || "", days: DEFAULT_REVIEW_WINDOW_DAYS }, offset: 0 };
  }
  return { mode: picked, customRange: null, offset };
}
