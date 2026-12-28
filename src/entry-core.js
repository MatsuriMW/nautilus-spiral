import { createDefaults as rawCreateDefaults } from "./core/constants.js";
import { setLocale as rawSetLocale } from "./i18n/index.js";
import { mainOf as rawMainOf, markMain as rawMarkMain, parseJournal as rawParseJournal } from "./core/journal.js";
import {
  appendJournalEntryLine as rawAppendJournalEntryLine,
  appendSubstepLine as rawAppendSubstepLine,
  cycleUpNextStatus as rawCycleUpNextStatus,
  formatSpiralEntryLine as rawFormatSpiralEntryLine,
  kwLine as rawKwLine,
  reorderTaskSubtree as rawReorderTaskSubtree,
  toDone as rawToDone,
  toKeyword as rawToKeyword,
  updateTaskFields as rawUpdateTaskFields,
  withProgress as rawWithProgress,
} from "./core/journal-edits.js";
import { toPriority as rawToPriority } from "./core/priority.js";
import {
  applyWork as rawApplyWork,
  capacity as rawCapacity,
  pastGaps as rawPastGaps,
  schedule as rawSchedule,
} from "./core/schedule.js";
import { computeSpiralBounds as rawComputeSpiralBounds, normalize as rawNormalize, workKey as rawWorkKey } from "./core/time.js";
import {
  settleDoneTasks as rawSettleDoneTasks,
  upsertAutoClockLine as rawUpsertAutoClockLine,
  upsertManualActualTimeLine as rawUpsertManualActualTimeLine,
} from "./core/timing-rules.js";
import { suggestSlotRange as rawSuggestSlotRange } from "./core/spiral-math.js";
import { buildMesh25d as rawBuildMesh25d } from "./core/spiral-25d.js";
import {
  buildSpiralScene as rawBuildSpiralScene,
  describePlaybackMoment as rawDescribePlaybackMoment,
} from "./core/spiral-scene.js";
import {
  buildAiProjectPalette as rawBuildAiProjectPalette,
  buildDialPlaybackFrames as rawBuildDialPlaybackFrames,
  buildOverviewModel as rawBuildOverviewModel,
  extractOverviewDay as rawExtractOverviewDay,
} from "./core/overview.js";
import { buildOverviewReliefMesh as rawBuildOverviewReliefMesh } from "./core/overview-3d.js";
import { buildCycleReliefMesh as rawBuildCycleReliefMesh } from "./core/cycle-25d.js";
import {
  CYCLE_AI_SHOULDER_OFF,
  CYCLE_INNER_TICK_CORRIDOR,
  CYCLE_OUTER_ARC_RANGE,
  buildCycleDualTrackTicks as rawBuildCycleDualTrackTicks,
  computeCycleDayEventFreq as rawComputeCycleDayEventFreq,
  mergePreservedPomoCount as rawMergePreservedPomoCount,
  resolvePomoSnapshotKey as rawResolvePomoSnapshotKey,
} from "./core/cycle-dual-track.js";
import {
  computeHysteresisMargin as rawComputeHysteresisMargin,
  resolveHysteresisFocus as rawResolveHysteresisFocus,
  slideWindowByDelta as rawSlideWindowByDelta,
} from "./core/overview-range-hysteresis.js";
import {
  extractLabelTags as rawExtractLabelTags,
  matchesAllSearchTerms as rawMatchesAllSearchTerms,
  matchesSearchTerm as rawMatchesSearchTerm,
  parseOverviewSearchQuery as rawParseOverviewSearchQuery,
} from "./core/overview-search-query.js";
import {
  evaluateOverviewSearch as rawEvaluateOverviewSearch,
  getDaySearchMatch as rawGetDaySearchMatch,
  resolveStreamMatchedKeys as rawResolveStreamMatchedKeys,
} from "./core/overview-search-distribution.js";
import {
  buildCompareSets as rawBuildCompareSets,
  buildFindings as rawBuildFindings,
  buildSuggestions as rawBuildSuggestions,
} from "./core/overview-analysis.js";
import {
  buildPeriodReview as rawBuildPeriodReview,
  formatReviewAiPrompt as rawFormatReviewAiPrompt,
  formatReviewMarkdown as rawFormatReviewMarkdown,
  reducePeriodReviewFacts as rawReducePeriodReviewFacts,
} from "./core/review.js";
import {
  formatAiPlanningPrompt as rawFormatAiPlanningPrompt,
  summarizePlanningHistory as rawSummarizePlanningHistory,
} from "./core/ai-planner.js";
import {
  buildFocusNowModel as rawBuildFocusNowModel,
  canFocusItem as rawCanFocusItem,
  makeFocusTarget as rawMakeFocusTarget,
  matchFocusTargetItem as rawMatchFocusTargetItem,
} from "./core/focus-now.js";
import {
  buildStreamGeometry as rawBuildStreamGeometry,
  chooseDefaultStreamFacet as rawChooseDefaultStreamFacet,
  resolveEffectiveStreamSmooth as rawResolveEffectiveStreamSmooth,
} from "./core/overview-stream.js";
import { extractReviewDayFact as rawExtractReviewDayFact } from "./core/review-day-fact.js";
import {
  assessOverviewDefaultView as rawAssessOverviewDefaultView,
  assessReviewMaturity as rawAssessReviewMaturity,
} from "./core/review-maturity.js";
import {
  findPersonNameSpans as rawFindPersonNameSpans,
  redactPersonNames as rawRedactPersonNames,
} from "./core/name-redact.js";
import { projectDeckWork as rawProjectDeckWork } from "./core/deck-work.js";
import {
  extractDeckProjectRegistry as rawExtractDeckProjectRegistry,
  normalizeProjectSnapshot as rawNormalizeProjectSnapshot,
} from "./core/deck-projects.js";
import { parseIcal as rawParseIcal } from "./core/ical.js";

function toPureJson(value, seen = new WeakSet()) {
  if (value === null || value === undefined) return null;
  const kind = typeof value;
  if (kind === "number") return Number.isFinite(value) ? value : null;
  if (kind === "string" || kind === "boolean") return value;
  if (kind === "function" || kind === "symbol" || kind === "undefined") return undefined;
  if (kind === "bigint") return Number(value);

  if (ArrayBuffer.isView(value)) {
    return Array.from(value, (v) => (typeof v === "number" ? (Number.isFinite(v) ? v : null) : toPureJson(v, seen)));
  }
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  }

  if (seen.has(value)) return null;
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item) => {
        const cleaned = toPureJson(item, seen);
        return cleaned === undefined ? null : cleaned;
      });
    }
    if (value instanceof Set) {
      const out = [];
      for (const item of value) {
        const cleaned = toPureJson(item, seen);
        if (cleaned !== undefined) out.push(cleaned);
      }
      return out;
    }
    if (value instanceof Map) {
      const obj = {};
      for (const [k, v] of value.entries()) {
        const cleaned = toPureJson(v, seen);
        if (cleaned !== undefined) obj[String(k)] = cleaned;
      }
      return obj;
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      const cleaned = toPureJson(v, seen);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

function omitKeys(obj, keysToOmit) {
  if (!obj || typeof obj !== "object") return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (!keysToOmit.has(k)) out[k] = v;
  }
  return out;
}

function stripSpiralScene(raw, now) {
  if (!raw || typeof raw !== "object") return raw;

  const scene = omitKeys(raw, new Set([
    "geometry",
    "defaultViewBox",
    "tracks",
    "delayMs",
    "reproject25d",
    "computeGapsAndSlots",
    "computeSegments",
    "computeNowHand",
    "describeMoment",
    "fmtCenterCap",
    "workload25d",
    "rawGaps",
  ]));

  if (Array.isArray(scene.ticks)) {
    scene.ticks = scene.ticks.map((tk) => ({
      hour: tk.hour,
      displayHour: tk.displayHour,
      minute: tk.minute,
      hasNotch: Boolean(tk.notch),
      delayMs: tk.delayMs,
    }));
  }

  if (Array.isArray(scene.gaps)) {
    scene.gaps = scene.gaps.map((g) => omitKeys(g, new Set(["d"])));
  }

  if (Array.isArray(scene.slots)) {
    scene.slots = scene.slots.map((s) => omitKeys(s, new Set(["d"])));
  }

  if (scene.agentTrack && Array.isArray(scene.agentTrack.arcs)) {
    scene.agentTrack = {
      ...scene.agentTrack,
      arcs: scene.agentTrack.arcs.map((a) => omitKeys(a, new Set(["d", "headPt"]))),
    };
  }

  if (Array.isArray(scene.gameTrack)) {
    scene.gameTrack = scene.gameTrack.map((g) => omitKeys(g, new Set(["d"])));
  }

  if (scene.reviewTrack && Array.isArray(scene.reviewTrack.arcs)) {
    scene.reviewTrack = {
      ...scene.reviewTrack,
      arcs: scene.reviewTrack.arcs.map((r) => omitKeys(r, new Set(["d"]))),
    };
  }

  if (Array.isArray(scene.segments)) {
    scene.segments = scene.segments.map((seg) => omitKeys(seg, new Set(["d"])));
  }

  if (Array.isArray(scene.logs)) {
    scene.logs = scene.logs.map((lg) => omitKeys(lg, new Set(["x", "y"])));
  }

  if (scene.pomodoro && typeof scene.pomodoro === "object") {
    const history = Array.isArray(scene.pomodoro.history)
      ? scene.pomodoro.history.map((ph) => omitKeys(ph, new Set(["d"])))
      : [];
    const active = scene.pomodoro.active
      ? omitKeys(scene.pomodoro.active, new Set(["elapsedD", "reservedD", "nowDot", "endDot"]))
      : null;
    scene.pomodoro = { history, active };
  }

  scene.nowHand = raw.nowHand != null
    ? { minute: Number.isFinite(now) ? now : null }
    : null;

  if (Array.isArray(scene.handles)) {
    scene.handles = scene.handles.map((h) => omitKeys(h, new Set(["x", "y"])));
  }

  if (scene.center && typeof scene.center === "object") {
    scene.center = omitKeys(scene.center, new Set(["x", "y", "subY"]));
  }

  if (Array.isArray(scene.labelCandidates)) {
    scene.labelCandidates = scene.labelCandidates.map((c) => omitKeys(c, new Set(["anchorX", "anchorY"])));
  }

  if (scene.labelsLayout && typeof scene.labelsLayout === "object") {
    const placed = Array.isArray(scene.labelsLayout.placed)
      ? scene.labelsLayout.placed.map((p) => omitKeys(p, new Set(["pathD", "x", "y", "w", "h", "anchorX", "anchorY", "endX", "endY"])))
      : [];
    scene.labelsLayout = {
      fontScale: scene.labelsLayout.fontScale,
      placed,
    };
  }

  return toPureJson(scene);
}

function toAnomalyMap(raw) {
  if (raw instanceof Map) return raw;
  const out = new Map();
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) {
      const idx = Number(k);
      out.set(Number.isFinite(idx) ? idx : k, v);
    }
  }
  return out;
}

function toDayIdxMap(raw) {
  if (raw instanceof Map) return raw;
  const out = new Map();
  if (raw && typeof raw === "object") {
    for (const [k, v] of Object.entries(raw)) out.set(k, v);
  }
  return out;
}

function hydrateSearchResult(raw) {
  if (!raw || typeof raw !== "object" || !raw.active) return raw;
  if (raw.byDayIdx instanceof Map) return raw;
  const byDayIdx = new Map();
  if (raw.byDayIdx && typeof raw.byDayIdx === "object") {
    for (const [k, dm] of Object.entries(raw.byDayIdx)) {
      const idx = Number(k);
      const key = Number.isFinite(idx) ? idx : k;
      if (!dm || typeof dm !== "object") continue;
      byDayIdx.set(key, {
        ...dm,
        matchedProjects: dm.matchedProjects instanceof Set ? dm.matchedProjects : new Set(dm.matchedProjects || []),
        matchedAgents: dm.matchedAgents instanceof Set ? dm.matchedAgents : new Set(dm.matchedAgents || []),
        matchedModels: dm.matchedModels instanceof Set ? dm.matchedModels : new Set(dm.matchedModels || []),
        matchedKinds: dm.matchedKinds instanceof Set ? dm.matchedKinds : new Set(dm.matchedKinds || []),
      });
    }
  }
  return { ...raw, byDayIdx };
}

const wrapPure = (fn) => (...args) => toPureJson(fn(...args));

export const createDefaults = wrapPure(rawCreateDefaults);
export const parseJournal = wrapPure(rawParseJournal);
export const mainOf = wrapPure(rawMainOf);
export const markMain = (items, main) => toPureJson(rawMarkMain(items, main));
export const settleDoneTasks = (items, doneTimesForDay = {}, opts = {}) => {
  rawSettleDoneTasks(items, doneTimesForDay, opts);
  return toPureJson(items);
};
export const applyWork = (items, cfg, dayKey, now, dayRel, bounds = {}) =>
  toPureJson(rawApplyWork(items, cfg, dayKey, now, dayRel, bounds));
export const schedule = (items, cfg, now, dayRel, bounds = {}) =>
  toPureJson(rawSchedule(items, cfg, now, dayRel, bounds));
export const capacity = wrapPure(rawCapacity);
export const pastGaps = wrapPure(rawPastGaps);
export const normalize = wrapPure(rawNormalize);
export const computeSpiralBounds = wrapPure(rawComputeSpiralBounds);
export const workKey = wrapPure(rawWorkKey);
export const setLocale = (lang) => rawSetLocale(lang);

export const cycleUpNextStatus = wrapPure(rawCycleUpNextStatus);
export const toKeyword = wrapPure(rawToKeyword);
export const toDone = wrapPure(rawToDone);
export const toPriority = wrapPure(rawToPriority);
export const withProgress = wrapPure(rawWithProgress);
export const updateTaskFields = wrapPure(rawUpdateTaskFields);
export const formatSpiralEntryLine = wrapPure(rawFormatSpiralEntryLine);
export const appendJournalEntryLine = (lines, line) => rawAppendJournalEntryLine(lines, line);
export const appendSubstepLine = wrapPure(rawAppendSubstepLine);
export const reorderTaskSubtree = wrapPure(rawReorderTaskSubtree);
export const kwLine = wrapPure(rawKwLine);
export const upsertAutoClockLine = wrapPure(rawUpsertAutoClockLine);
export const upsertManualActualTimeLine = wrapPure(rawUpsertManualActualTimeLine);

function withBridgeStateAccessors(opts = {}) {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (typeof safeOpts.sessionStateOf !== "function" && safeOpts.sessionStates && typeof safeOpts.sessionStates === "object") {
    const map = safeOpts.sessionStates;
    safeOpts.sessionStateOf = (sid) => map[sid] ?? null;
  }
  if (typeof safeOpts.deckStateOf !== "function" && safeOpts.deckStates && typeof safeOpts.deckStates === "object") {
    const map = safeOpts.deckStates;
    safeOpts.deckStateOf = (item) => {
      const sid = item?.sessionLinkSid || item?.clock?.sid || "";
      return sid ? (map[sid] ?? null) : null;
    };
  }
  return safeOpts;
}

export function buildSpiralScene(opts = {}) {
  const safeOpts = withBridgeStateAccessors(opts);
  const raw = rawBuildSpiralScene(safeOpts);
  return stripSpiralScene(raw, safeOpts.now);
}

export function buildFocusView(opts = {}) {
  const safeOpts = withBridgeStateAccessors(opts);
  const items = Array.isArray(safeOpts.items) ? safeOpts.items : [];
  const rawScene = rawBuildSpiralScene(safeOpts);
  const focusItem = safeOpts.focusTarget ? rawMatchFocusTargetItem(safeOpts.focusTarget, items, safeOpts.orphans || []) : null;
  const deckStateOf = typeof safeOpts.deckStateOf === "function" ? safeOpts.deckStateOf : (() => null);
  const aiSessions = Array.isArray(safeOpts.aiSessions)
    ? safeOpts.aiSessions
    : (Array.isArray(safeOpts.aiDay?.list) ? safeOpts.aiDay.list : []);
  const model = rawBuildFocusNowModel({
    scene: rawScene,
    items,
    plan: safeOpts.plan || null,
    now: Number.isFinite(safeOpts.now) ? safeOpts.now : 0,
    dayRel: Number.isFinite(safeOpts.dayRel) ? safeOpts.dayRel : 0,
    depth25d: Boolean(safeOpts.depth25d),
    deckStateOf,
    focusItem,
    aiSessions,
    containerW: Number.isFinite(safeOpts.containerW) ? safeOpts.containerW : 360,
    focusGoal: String(safeOpts.focusGoal || focusItem?.goal || ""),
    autoKeys: safeOpts.autoKeys || null,
  });

  const stripBox = (strip) => ({
    start: strip.start ?? null,
    end: strip.end ?? null,
    ca: strip.ca ?? null,
    cb: strip.cb ?? null,
    isNow: Boolean(strip.isNow),
    x: strip.x,
    y: strip.y,
    w: strip.w,
    h: strip.h,
    hoverTime: strip.hoverTime || "",
    hoverText: strip.hoverText || "",
  });

  const out = {
    mode: model.mode,
    now: model.now,
    winStart: model.winStart,
    winEnd: model.winEnd,
    winSpan: model.winSpan,
    windowLabel: model.windowLabel || "",
    depth25d: Boolean(model.depth25d),
    restCount: model.restCount || 0,
    viewW: model.viewW,
    leftX: model.leftX,
    rightX: model.rightX,
    trackTopY: model.trackTopY,
    trackBotY: model.trackBotY,
    axisY: model.axisY,
    focusTarget: focusItem ? rawMakeFocusTarget(focusItem, safeOpts.dayKey || "") : null,
    spotlight: model.spotlight ? {
      x0: model.spotlight.x0,
      x1: model.spotlight.x1,
      toneCls: model.spotlight.toneCls || "is-task",
      color: model.spotlight.color || "",
    } : null,
    headline: model.headline ? {
      kind: model.headline.kind || "clear",
      toneCls: model.headline.toneCls || "is-task",
      color: model.headline.color || "",
      text: model.headline.text || "",
      badge: model.headline.badge || "",
      itemLine: model.headline.item?.line ?? null,
      itemKind: model.headline.item?.kind ?? null,
    } : null,
    nowMarker: model.nowMarker ? {
      x: model.nowMarker.x,
      clockText: model.nowMarker.clockText || "",
      zNow: model.nowMarker.zNow || 0,
    } : null,
    majorTicks: (model.majorTicks || []).map((tk) => ({
      minute: tk.minute,
      x: tk.x,
      label: tk.label || "",
      isHour: Boolean(tk.isHour),
    })),
    minorTicks: (model.minorTicks || []).map((tk) => ({
      minute: tk.minute,
      x: tk.x,
    })),
    offStrips: (model.offStrips || []).map(stripBox),
    gaps: (model.gaps || []).map(stripBox),
    slots: (model.slots || []).map(stripBox),
    pomoHistory: (model.pomoHistory || []).map((ph) => ({
      start: ph.start,
      end: ph.end,
      x0: ph.x0,
      x1: ph.x1,
      hoverTime: ph.hoverTime || "",
      hoverText: ph.hoverText || "",
    })),
    pomoActive: model.pomoActive ? {
      elapsed: model.pomoActive.elapsed ? { x0: model.pomoActive.elapsed.x0, x1: model.pomoActive.elapsed.x1 } : null,
      reserved: model.pomoActive.reserved ? { x0: model.pomoActive.reserved.x0, x1: model.pomoActive.reserved.x1 } : null,
      nowX: model.pomoActive.nowX ?? null,
      endX: model.pomoActive.endX ?? null,
      hoverTime: model.pomoActive.hoverTime || "",
      title: model.pomoActive.title || "",
      sub: model.pomoActive.sub || "",
    } : null,
    agentRails: (model.agentRails || []).map((ar) => ({
      agentKey: ar.agentKey || ar.agent || "ai",
      agentName: ar.agentName || ar.agentKey || "AI",
      lane: ar.lane || 0,
      ca: ar.ca,
      cb: ar.cb,
      x0: ar.x0,
      x1: ar.x1,
      headX: ar.headX ?? null,
      isLive: Boolean(ar.isLive),
      isPrimary: Boolean(ar.isPrimary),
      isDim: Boolean(ar.isDim),
    })),
    segments: (model.segments || []).map((seg) => ({
      idx: seg.idx,
      ca: seg.ca,
      cb: seg.cb,
      origStart: seg.origStart,
      origEnd: seg.origEnd,
      actEnd: seg.actEnd,
      extruded: Boolean(seg.extruded),
      isPrimary: Boolean(seg.isPrimary),
      isDim: Boolean(seg.isDim),
      worked: Boolean(seg.worked),
      done: Boolean(seg.done),
      toneCls: seg.toneCls || "is-task",
      calColor: seg.calColor || "",
      itemLine: seg.item?.line ?? null,
      itemKind: seg.item?.kind ?? null,
      itemLabel: seg.item?.label || "",
      hoverTime: seg.hoverTime || "",
      hoverText: seg.hoverText || "",
      hoverSub: seg.hoverSub || "",
      laneY: seg.y ?? 0,
      laneH: seg.h ?? 20,
      maxZ: seg.maxZ ?? 0,
      sampleRuns: (seg.sampleRuns || []).map((sr) => ({
        ts: sr.ts,
        zBot: sr.zBot,
        zTop: sr.zTop,
      })),
    })),
    cards: (model.cards || []).map((c) => ({
      title: c.title || "",
      timeText: c.timeText || "",
      goalText: c.goalText || "",
      badgeText: c.badgeText || "",
      toneCls: c.toneCls || "is-task",
      color: c.color || "",
      progress: c.progress || 0,
      isHero: Boolean(c.isHero),
      isSubstep: Boolean(c.isSubstep),
      isSessionCard: Boolean(c.isSessionCard),
      isAiCard: Boolean(c.isAiCard),
      isContext: Boolean(c.isContext),
      isCurrent: Boolean(c.isCurrent),
      isPast: Boolean(c.isPast),
      done: Boolean(c.done),
      clippedTopText: c.clippedTopText || "",
      clippedBotText: c.clippedBotText || "",
      itemLine: c.item?.line ?? null,
      itemKind: c.item?.kind ?? null,
      ca: c.ca ?? null,
      cb: c.cb ?? null,
      origStart: c.origStart ?? null,
      origEnd: c.origEnd ?? null,
      hoverTime: c.hoverTime || "",
      hoverText: c.hoverText || "",
      hoverSub: c.hoverSub || "",
    })),
  };
  return toPureJson(out);
}

export const describePlaybackMoment = wrapPure(rawDescribePlaybackMoment);
export const suggestSlotRange = wrapPure(rawSuggestSlotRange);
export const buildMesh25d = wrapPure(rawBuildMesh25d);
export const buildOverviewReliefMesh = (units = [], opts = {}) => {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (safeOpts.anomalies && !(safeOpts.anomalies instanceof Map)) {
    safeOpts.anomalies = toAnomalyMap(safeOpts.anomalies);
  }
  if (safeOpts.searchResult) {
    safeOpts.searchResult = hydrateSearchResult(safeOpts.searchResult);
  }
  return toPureJson(rawBuildOverviewReliefMesh(units, safeOpts));
};
export const buildCycleReliefMesh = (period, opts = {}) => {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (safeOpts.anomalies && !(safeOpts.anomalies instanceof Map)) {
    safeOpts.anomalies = toAnomalyMap(safeOpts.anomalies);
  }
  if (safeOpts.searchResult) {
    safeOpts.searchResult = hydrateSearchResult(safeOpts.searchResult);
  }
  return toPureJson(rawBuildCycleReliefMesh(period, safeOpts));
};
export const extractOverviewDay = wrapPure(rawExtractOverviewDay);
export const buildPeriodReview = wrapPure(rawBuildPeriodReview);
export const formatReviewMarkdown = wrapPure(rawFormatReviewMarkdown);
export const formatReviewAiPrompt = wrapPure(rawFormatReviewAiPrompt);
export const summarizePlanningHistory = wrapPure(rawSummarizePlanningHistory);
export const formatAiPlanningPrompt = wrapPure(rawFormatAiPlanningPrompt);
export const buildOverviewModel = wrapPure(rawBuildOverviewModel);
export const buildAiProjectPalette = wrapPure(rawBuildAiProjectPalette);
export const buildDialPlaybackFrames = wrapPure(rawBuildDialPlaybackFrames);
export const buildCompareSets = (days, dayIdxMap, phases, meta, opts) =>
  toPureJson(rawBuildCompareSets(days, toDayIdxMap(dayIdxMap), phases, meta, opts));
export const buildFindings = (rangeDays, allDays, phases, anomalies, correlations, meta, cfg) =>
  toPureJson(rawBuildFindings(rangeDays, allDays, phases, toAnomalyMap(anomalies), correlations, meta, cfg));
export const buildSuggestions = wrapPure(rawBuildSuggestions);

export const makeFocusTarget = wrapPure(rawMakeFocusTarget);
export const canFocusItem = (item) => Boolean(rawCanFocusItem(item));
export const buildStreamGeometry = (opts = {}) => {
  const res = rawBuildStreamGeometry(opts);
  return toPureJson({
    facet: res.facet,
    unit: res.unit,
    baseline: res.baseline,
    totalSum: res.totalSum,
    activeDays: res.activeDays,
    dayDates: (res.days || []).map((d) => d.date || ""),
    W: res.W,
    H: res.H,
    padL: res.padL,
    padR: res.padR,
    padT: res.padT,
    padB: res.padB,
    plotW: res.plotW,
    plotH: res.plotH,
    samples: res.samples,
    xs: res.xs,
    layers: (res.layers || []).map((layer) => ({
      key: layer.key,
      label: layer.label,
      tokenVar: layer.tokenVar,
      fallbackColor: layer.fallbackColor || null,
      galaxyColor: layer.galaxyColor,
      total: layer.total,
      raw: layer.raw,
      y0: layer.y0,
      y1: layer.y1,
    })),
    labels: res.labels || [],
  });
};
export const chooseDefaultStreamFacet = wrapPure(rawChooseDefaultStreamFacet);
export const resolveEffectiveStreamSmooth = wrapPure(rawResolveEffectiveStreamSmooth);
export const extractReviewDayFact = wrapPure(rawExtractReviewDayFact);
export const reducePeriodReviewFacts = wrapPure(rawReducePeriodReviewFacts);
export const assessReviewMaturity = wrapPure(rawAssessReviewMaturity);
export const assessOverviewDefaultView = wrapPure(rawAssessOverviewDefaultView);
export const findPersonNameSpans = wrapPure(rawFindPersonNameSpans);
export const redactPersonNames = wrapPure(rawRedactPersonNames);
export const projectDeckWork = (items, lines, day) => toPureJson(rawProjectDeckWork(items, lines, day));
export const extractDeckProjectRegistry = wrapPure(rawExtractDeckProjectRegistry);
export const normalizeProjectSnapshot = wrapPure(rawNormalizeProjectSnapshot);
export const parseIcal = wrapPure(rawParseIcal);

export { CYCLE_AI_SHOULDER_OFF, CYCLE_INNER_TICK_CORRIDOR, CYCLE_OUTER_ARC_RANGE };
export const parseOverviewSearchQuery = wrapPure(rawParseOverviewSearchQuery);
export const extractLabelTags = wrapPure(rawExtractLabelTags);
export const matchesSearchTerm = wrapPure(rawMatchesSearchTerm);
export const matchesAllSearchTerms = wrapPure(rawMatchesAllSearchTerms);
export const evaluateOverviewSearch = wrapPure(rawEvaluateOverviewSearch);
export const resolveStreamMatchedKeys = (searchResult, facet, series, scopeDays, catalog) =>
  toPureJson(rawResolveStreamMatchedKeys(hydrateSearchResult(searchResult), facet, series, scopeDays, catalog));
export const getDaySearchMatch = (searchResult, dayIdx) =>
  toPureJson(rawGetDaySearchMatch(hydrateSearchResult(searchResult), dayIdx));
export const mergePreservedPomoCount = wrapPure(rawMergePreservedPomoCount);
export const resolvePomoSnapshotKey = wrapPure(rawResolvePomoSnapshotKey);
export const computeCycleDayEventFreq = wrapPure(rawComputeCycleDayEventFreq);
export const buildCycleDualTrackTicks = (period, opts = {}) => {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (safeOpts.searchResult) {
    safeOpts.searchResult = hydrateSearchResult(safeOpts.searchResult);
  }
  return toPureJson(rawBuildCycleDualTrackTicks(period, safeOpts));
};
export const computeHysteresisMargin = wrapPure(rawComputeHysteresisMargin);
export const resolveHysteresisFocus = wrapPure(rawResolveHysteresisFocus);
export const slideWindowByDelta = wrapPure(rawSlideWindowByDelta);
