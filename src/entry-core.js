import { createDefaults as rawCreateDefaults } from "./core/constants.js";
import { setLocale as rawSetLocale } from "./i18n/index.js";
import { mainOf as rawMainOf, markMain as rawMarkMain, parseJournal as rawParseJournal } from "./core/journal.js";
import {
  appendJournalEntryLine as rawAppendJournalEntryLine,
  cycleUpNextStatus as rawCycleUpNextStatus,
  formatSpiralEntryLine as rawFormatSpiralEntryLine,
  kwLine as rawKwLine,
  toDone as rawToDone,
  toKeyword as rawToKeyword,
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
  buildCompareSets as rawBuildCompareSets,
  buildFindings as rawBuildFindings,
  buildSuggestions as rawBuildSuggestions,
} from "./core/overview-analysis.js";
import {
  buildPeriodReview as rawBuildPeriodReview,
  formatReviewAiPrompt as rawFormatReviewAiPrompt,
  formatReviewMarkdown as rawFormatReviewMarkdown,
} from "./core/review.js";
import {
  formatAiPlanningPrompt as rawFormatAiPlanningPrompt,
  summarizePlanningHistory as rawSummarizePlanningHistory,
} from "./core/ai-planner.js";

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
export const formatSpiralEntryLine = wrapPure(rawFormatSpiralEntryLine);
export const appendJournalEntryLine = (lines, line) => rawAppendJournalEntryLine(lines, line);
export const kwLine = wrapPure(rawKwLine);
export const upsertAutoClockLine = wrapPure(rawUpsertAutoClockLine);
export const upsertManualActualTimeLine = wrapPure(rawUpsertManualActualTimeLine);

export function buildSpiralScene(opts = {}) {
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
  const raw = rawBuildSpiralScene(safeOpts);
  return stripSpiralScene(raw, safeOpts.now);
}

export const describePlaybackMoment = wrapPure(rawDescribePlaybackMoment);
export const suggestSlotRange = wrapPure(rawSuggestSlotRange);
export const buildMesh25d = wrapPure(rawBuildMesh25d);
export const buildOverviewReliefMesh = (units = [], opts = {}) => {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (safeOpts.anomalies && !(safeOpts.anomalies instanceof Map)) {
    safeOpts.anomalies = toAnomalyMap(safeOpts.anomalies);
  }
  return toPureJson(rawBuildOverviewReliefMesh(units, safeOpts));
};
export const buildCycleReliefMesh = (period, opts = {}) => {
  const safeOpts = opts && typeof opts === "object" ? { ...opts } : {};
  if (safeOpts.anomalies && !(safeOpts.anomalies instanceof Map)) {
    safeOpts.anomalies = toAnomalyMap(safeOpts.anomalies);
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
