import { t } from "../i18n/index.js";
import { AI_AGENTS, COLORS } from "./constants.js";
import { aiAgentColor, aiAgentName, aiSegmentSessions, dayAgentKeys } from "./ai-core.js";
import { getHooks } from "./hooks.js";
import { isCountedDoneTask, isMainItem, isReviewItem, statusCls, taskStatus } from "./journal.js";
import { pomoSplit, pomoTimeRange } from "./pomodoro.js";
import { capacity, pastGaps } from "./schedule.js";
import {
  SPIRAL_25D_MAX_Z,
  SPIRAL_25D_MAX_Z_HIGH,
  SPIRAL_25D_PITCH,
  SPIRAL_25D_PITCH_HIGH,
  SPIRAL_LANES,
  buildSpiral25dStack,
  buildSpiralTicks,
  buildSpiralWorkloadProfile,
  clampSpiral25dCam,
  computeConvexHull2d,
  computeSpiralLabelScale,
  computeSpiralViewBox,
  fallbackSpiralMeasure,
  forEachSpiralSegment,
  layoutSpiralLabels,
  mergeSpiralLabelSegments,
  projectSpiral25d,
  resolveSpiralLabelPolicy,
  scaleHull2d,
  spiralGeometry,
  spiralSegmentPath,
  spiralTaskSpans,
  truncText,
} from "./spiral-math.js";
import {
  buildSpiral2dLayout,
  buildSpiral2dOverflowBadge,
  computeSpiral2dMetrics,
  computeSpiral2dRadii,
  packSpiral2dAiLanes,
  resolveSpiral2dDialWindow,
} from "./spiral-2d.js";
import { PROJ_FAST } from "./projection-25d.js";
import {
  buildMesh25d,
  buildSpiral25dSliceSkeleton,
  projectHull25dPoints,
  projectMesh25d,
  projectRawPolylineToPath,
  projectSpiral25dSlices,
  sampleRawHull25d,
  sampleRawSpiralPolyline,
} from "./spiral-25d.js";
import { clock, clockDay, clockRange, computeSpiralBounds, dur, workKey } from "./time.js";

export const POMO_RING_OFFSET = 11.5;

/**
 * True when a planned spiral segment has no recorded work yet (future open task or future/pending event).
 */
export function isUnworkedFutureSeg(item, { isWorked = false, start = 0, dayRel = 0, now = 0 } = {}) {
  if (!item) return false;
  return (item.kind === "task" && item.state === "open" && !isWorked)
    || (item.kind === "event" && item.state !== "done" && (dayRel > 0 || (dayRel === 0 && start >= now)));
}

/**
 * Resolve semantic CSS tone class for a spiral item, matching `statusCls` precedence so
 * non-`todo` Agent Deck / keyword statuses take priority over mainline/priority/event accents.
 */
export function resolveToneClass(item, deckState = null) {
  if (!item) return "is-task";
  if (isReviewItem(item) && item.state === "done") return "is-review";
  if (item.game && item.state === "done") return "is-game";
  const st = taskStatus(item, deckState);
  if (isMainItem(item) && (item.state === "done" || st === "done")) return "is-main-done";
  if (st && st !== "todo") return `is-kw-${st}`;
  if (item.kind === "event") return item.prio ? "is-prio" : "is-event";
  if (isMainItem(item)) return "is-main";
  if (item.prio) return "is-prio";
  return st ? `is-kw-${st}` : "is-task";
}

/**
 * Resolve the primary event, task, or free slot active at `simNow` for live playback captions.
 */
export function describePlaybackMoment(simNow, { items = [], plan = null, orphans = [], hideDone = false } = {}) {
  if (!Number.isFinite(simNow)) return null;
  const byShallow = (a, b) => (a.indent || 0) - (b.indent || 0);
  const hitSeg = (segs) => (segs || []).find(([a, b]) => a <= simNow && simNow < b) || null;

  const evs = items.filter((i) => i.kind === "event" && (!hideDone || i.state !== "done")).sort(byShallow);
  for (const e of evs) {
    if (e.start <= simNow && simNow < e.end) {
      return {
        time: clockRange(e.start, e.end),
        text: workKey(e.label),
        sub: e.cal ? `📅 ${e.cal.calendar}` : dur(e.end - e.start),
      };
    }
  }

  if (!hideDone) {
    const dones = items.filter((i) => isCountedDoneTask(i)).sort(byShallow);
    for (const tk of dones) {
      const seg = hitSeg(tk._fullSegments || tk.segments || (tk.actual ? [tk.actual] : tk.worked));
      if (seg) {
        return {
          time: clockRange(seg[0], seg[1]),
          text: `✓ ${workKey(tk.label)}`,
          sub: dur(seg[1] - seg[0]),
        };
      }
    }
  }

  const q = [...(plan?.queue || [])].sort(
    (a, b) => (a.doing ? 0 : 1) - (b.doing ? 0 : 1) || (a.main ? 0 : 1) - (b.main ? 0 : 1) || byShallow(a, b),
  );
  for (const tk of q) {
    const seg = hitSeg(tk.segments);
    if (seg) {
      return {
        time: clockRange(seg[0], seg[1]),
        text: workKey(tk.label),
        sub: dur(seg[1] - seg[0]),
      };
    }
  }

  for (const o of orphans) {
    const seg = hitSeg(o.segs);
    if (seg) return { time: clockRange(seg[0], seg[1]), text: workKey(o.label), sub: dur(seg[1] - seg[0]) };
  }
  for (const tk of [...(plan?.suspended || [])].sort(byShallow)) {
    const seg = hitSeg(tk.worked);
    if (seg) return { time: clockRange(seg[0], seg[1]), text: workKey(tk.label), sub: dur(seg[1] - seg[0]) };
  }

  const freeSeg = hitSeg(plan?.free);
  if (freeSeg) {
    return {
      time: clockRange(freeSeg[0], freeSeg[1]),
      text: t("spiral.free_slot"),
      sub: dur(freeSeg[1] - freeSeg[0]),
    };
  }
  return null;
}

/**
 * @typedef {Object} SpiralSceneOptions
 * @property {string} [dayKey]
 * @property {string} [dateShortLabel]
 * @property {string} [weekdayLabel]
 * @property {import("./journal.js").JournalItem[]} [items]
 * @property {Array<Record<string, any>>} [orphans]
 * @property {Record<string, any>} [plan]
 * @property {Record<string, any>} [cfg]
 * @property {{ start?: number, end?: number }} [bounds]
 * @property {number} [now]
 * @property {number} [nowMs]
 * @property {number} [dayRel]
 * @property {boolean} [playing]
 * @property {Record<string, any> | null} [aiDay]
 * @property {Array<[number, number, number]> | null} [aiPulses]
 * @property {number[]} [notePulses]
 * @property {{ yaw?: number, zoom?: number } | null} [cam25d]
 * @property {Record<string, any> | null} [agentCatalog]
 * @property {Array<[number, number, string]>} [gameDay]
 * @property {(sid: string) => (string | null)} [deckStateOf]
 * @property {(sid: string) => (string | null)} [sessionStateOf]
 * @property {(label: string) => Array<Record<string, any>>} [aiOf]
 * @property {number} [containerW]
 * @property {boolean} [debugSpiralLabels]
 * @property {boolean} [focusOnly]
 * @property {((fontScale: number) => ((txt: string, kind: string) => number)) | null} [measureLabels]
 */

/**
 * Pure declarative scene builder (ViewModel) for the spiral dial, inner agent/game tracks,
 * outer label layout, Pomodoro outer rail, capacity summary, handles, and center badge.
 * Zero DOM / Obsidian / Node dependencies — reusable across desktop, mobile, and standalone clients.
 * @param {SpiralSceneOptions} [opts]
 */
export function buildSpiralScene({
  dayKey,
  dateShortLabel = "",
  weekdayLabel = "",
  items = [],
  orphans = [],
  plan,
  cfg,
  bounds = {},
  now = 0,
  nowMs = Date.now(),
  dayRel = 0,
  playing = false,
  aiDay = null,
  aiPulses = null,
  notePulses = [],
  cam25d = null,
  agentCatalog = null,
  gameDay = [],
  deckStateOf = () => null,
  sessionStateOf = () => null,
  aiOf = () => [],
  containerW = 0,
  debugSpiralLabels = false,
  focusOnly = false,
  measureLabels = null,
} = {}) {
  const S0 = cfg.dayStart * 60, E0 = cfg.dayEnd * 60;
  const S1 = bounds.start ?? S0, E1 = bounds.end ?? E0;

  const pomoHistItems = ((cfg.pomodoroHistory && cfg.pomodoroHistory[dayKey]) || [])
    .map((h) => ({ h, r: pomoTimeRange(h, cfg) }))
    .filter((x) => !!x.r);

  const activePomo = dayRel === 0 && !playing && cfg.pomodoro?.active && cfg.pomodoro.active.dayKey === dayKey
    ? cfg.pomodoro.active
    : null;
  const activePomoRange = activePomo ? pomoTimeRange(activePomo, cfg) : null;

  const games = Array.isArray(gameDay) ? gameDay : [];
  /** @type {Array<[string, Record<string, any>]>} */
  const agents = !aiDay
    ? []
    : aiDay.by
      ? dayAgentKeys(aiDay).filter((k) => aiDay.by[k] && aiDay.by[k].segs?.length).map((k) => [k, aiDay.by[k]])
      : [["claude", { segs: aiDay.segs || [], wall: aiDay.wall || 0, out: aiDay.out || 0 }]];

  const daySpans = [
    ...spiralTaskSpans(items, plan, orphans, playing),
    ...pomoHistItems.map((x) => x.r),
    ...(activePomoRange ? [activePomoRange] : []),
    ...(aiDay ? aiDay.segs || [] : []),
    ...games.map(([a, b]) => [a, b]),
  ];

  const spiralBounds = computeSpiralBounds(cfg, bounds, daySpans);
  const { S, E } = spiralBounds;
  const depth25d = !!cfg?.spiralDepth25d;
  const is2dDial = !depth25d && !focusOnly;
  const { dialS, dialE, foldBefore, foldAfter } = is2dDial
    ? resolveSpiral2dDialWindow({ bounds: spiralBounds, spans: daySpans })
    : { dialS: S, dialE: E, foldBefore: false, foldAfter: false };
  const radii2d = is2dDial ? computeSpiral2dRadii(dialS, dialE) : null;
  const rawGeom = is2dDial
    ? spiralGeometry(dialS, dialE, { R0: radii2d.R0, R1: radii2d.R1 })
    : spiralGeometry(S, E);
  const packedAi = is2dDial
    ? packSpiral2dAiLanes(agents, { dialS, dialE, maxLanes: radii2d.pitch >= 40 ? 3 : 2 })
    : null;
  let metrics2d = is2dDial
    ? computeSpiral2dMetrics(dialS, dialE, { aiLaneCount: packedAi.laneCount })
    : null;
  if (is2dDial) {
    rawGeom.dialBounds = { S: dialS, E: dialE };
    rawGeom.metrics2d = metrics2d;
  }
  const angle25d = cfg?.spiral25dAngle === "high" ? "high" : "iso";
  const pitch25d = angle25d === "high" ? SPIRAL_25D_PITCH_HIGH : SPIRAL_25D_PITCH;
  const maxZ25d = angle25d === "high" ? SPIRAL_25D_MAX_Z_HIGH : SPIRAL_25D_MAX_Z;
  const activeCam25d = depth25d ? clampSpiral25dCam(cam25d || { yaw: 0, zoom: 1 }) : { yaw: 0, zoom: 1 };
  const makeCamGeom = (cam) => {
    const yaw = cam.yaw || 0, zoom = cam.zoom || 1, cosY = Math.cos(yaw), sinY = Math.sin(yaw), isId = !yaw, c0 = rawGeom.c;
    const projPt = (t, dr = 0, z = 0) => {
      const [rx, ry] = rawGeom.pt(t, dr);
      if (isId) return [rx, c0 + (ry - c0) * pitch25d - z];
      const dx = rx - c0, dy = ry - c0;
      return [c0 + dx * cosY - dy * sinY, c0 + (dx * sinY + dy * cosY) * pitch25d - z];
    };
    const projArc = (a, b, dr = 0, z = 0) => {
      if (z === 0) return projectRawPolylineToPath(sampleRawSpiralPolyline(rawGeom, S, E, a, b, dr), { c: c0, pitch: pitch25d, cosY, sinY, zoom: 1 });
      const sa = Math.max(a, S), sb = Math.min(b, E);
      if (sb <= sa) return null;
      const n = Math.max(1, Math.ceil((sb - sa) / 2)), fmt2 = PROJ_FAST.fmt2;
      let p = projPt(sa, dr, z), d = "M " + fmt2(p[0]) + " " + fmt2(p[1]);
      for (let i = 1; i <= n; i++) { p = projPt(sa + (sb - sa) * i / n, dr, z); d += " L " + fmt2(p[0]) + " " + fmt2(p[1]); }
      return d;
    };
    return { ...rawGeom, pt: projPt, arc: projArc, rawPt: rawGeom.pt, depth25d: true, pitch: pitch25d, cam25d: { yaw, zoom } };
  };
  const geom = depth25d ? makeCamGeom(activeCam25d) : rawGeom;
  const { size, c, ang, rad, pt, arc } = geom;
  const round2 = (v) => Math.round(v * 100) / 100;
  const camProj = depth25d
    ? { c, pitch: pitch25d, cosY: Math.cos(activeCam25d.yaw || 0), sinY: Math.sin(activeCam25d.yaw || 0), zoom: 1 }
    : null;

  const delayMs = (at) => {
    const spanStart = is2dDial ? dialS : S;
    const spanEnd = is2dDial ? dialE : E;
    return Math.round(20 + (260 * (Math.min(Math.max(at, spanStart), spanEnd) - spanStart)) / Math.max(1, spanEnd - spanStart));
  };

  const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, {
    dayRel,
    debug: debugSpiralLabels,
  });
  const showLabels = !playing && !focusOnly && labelPolicy.show;
  const arcOrInBounds = (a, b) => (Math.min(b, E) > Math.max(a, S) ? "1" : null);

  const rawTracks = depth25d && !focusOnly ? { main: sampleRawSpiralPolyline(rawGeom, S, E, S1, E1), offBefore: S1 > S ? sampleRawSpiralPolyline(rawGeom, S, E, S, S1) : null, offAfter: E1 < E ? sampleRawSpiralPolyline(rawGeom, S, E, E1, E) : null } : null;
  const tracks = focusOnly ? { mainPath: null, offBeforePath: null, offAfterPath: null }
    : is2dDial ? { mainPath: arc(Math.max(S1, dialS), Math.min(E1, dialE)), offBeforePath: S1 > dialS ? arc(dialS, S1) : null, offAfterPath: E1 < dialE ? arc(E1, dialE) : null, trackWidth: metrics2d.trackW, overflowBefore: null, overflowAfter: null }
      : { mainPath: rawTracks ? projectRawPolylineToPath(rawTracks.main, camProj) : arc(S1, E1), offBeforePath: rawTracks ? projectRawPolylineToPath(rawTracks.offBefore, camProj) : (S1 > S ? arc(S, S1) : null), offAfterPath: rawTracks ? projectRawPolylineToPath(rawTracks.offAfter, camProj) : (E1 < E ? arc(E1, E) : null) };
  const sampleArc = (a, b, dr, arcFn, outRaw) => {
    if (outRaw) { const pts = sampleRawSpiralPolyline(rawGeom, S, E, a, b, dr); const d = projectRawPolylineToPath(pts, camProj); if (d) outRaw.push(pts); return d; }
    return dr !== undefined ? arcFn(a, b, dr) : arcFn(a, b);
  };
  const computeGapsAndSlots = (curPlan, simNow, precomputedGaps = null, arcFn = arc, captureRaw = false) => {
    const upto = dayRel === 0 ? Math.min(Math.max(simNow, S1), E1) : dayRel < 0 ? E1 : S1;
    const gList = precomputedGaps ?? (cfg.showUnrecorded !== false ? pastGaps(S1, E1, upto, [
      ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
      ...items.filter((i) => isCountedDoneTask(i)).flatMap((tk) => (playing ? (tk._fullSegments || tk.segments || []).map(([a, b]) => [a, Math.min(b, simNow)]).filter(([a, b]) => b > a) : (tk.segments || []))),
      ...curPlan.queue.flatMap((tk) => tk.segments.slice(0, tk.workedN)),
      ...curPlan.suspended.flatMap((tk) => tk.worked || []),
      ...orphans.flatMap((o) => o.segs || []),
      ...(aiDay ? aiDay.segs || [] : []),
      ...games.map(([a, b]) => [a, b]),
    ]) : []);
    const skipArcs = focusOnly && arcFn === arc;
    const gapEls = [], slotEls = [], rawGapPts = captureRaw ? [] : null, rawSlotPts = captureRaw ? [] : null;
    if (!skipArcs) for (const [a, b] of gList) { const d = sampleArc(a, b, 0, arcFn, rawGapPts); if (d) gapEls.push({ start: a, end: b, d, hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`, hoverText: t("spiral.not_recorded") }); }
    if (!skipArcs && dayRel >= 0) for (const [a, b] of curPlan.free || []) {
      if (b - a < 1) continue;
      const d = sampleArc(a, b, 0, arcFn, rawSlotPts); if (!d) continue;
      const isNow = dayRel === 0 && a <= simNow && simNow < b;
      slotEls.push({ start: a, end: b, d, isNow, hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`, hoverText: isNow ? t("spiral.free_now") : t("spiral.free_slot") });
    }
    return { gaps: gapEls, slots: slotEls, rawGaps: gList, rawGapPts, rawSlotPts };
  };
  const initialGapsSlots = computeGapsAndSlots(plan, now, null, arc, depth25d && !focusOnly);

  const buildInnerTracks = (m2d) => {
    const laneStep = m2d
      ? m2d.aiStep
      : (agents.length > 5 ? Math.max(2.6, 20 / agents.length) : 4.2);
    const laneOffset = m2d
      ? m2d.gameReviewOffset
      : (-11.5 - laneStep * Math.max(1, agents.length));
    const aiEntries = m2d && packedAi
      ? packedAi.arcs.map((pArc) => ({
        k: pArc.agentKey,
        lane: pArc.lane,
        a: pArc.start,
        rawB: pArc.rawEnd,
        b: pArc.endMin,
        dr: m2d.aiStartDr - m2d.aiStep * pArc.lane,
      }))
      : agents.flatMap(([k, g], lane) => (g.segs || []).map(([a, b]) => ({
        k,
        lane,
        a,
        rawB: b,
        b: Math.max(b, a + 3),
        dr: -11.5 - laneStep * lane,
      })));
    const builtAgentArcs = [], rawAgentArcs = depth25d && !focusOnly ? [] : null;
    for (const { k, lane, a, rawB, b, dr } of aiEntries) {
      const d = focusOnly ? arcOrInBounds(a, b) : sampleArc(a, b, dr, arc, rawAgentArcs);
      if (!d) continue;
      const sessions = aiSegmentSessions(aiDay?.list || [], k, a, rawB);
      const isLive = dayRel === 0 && !playing && sessions.some((s) => sessionStateOf(s.sid) === "run") && (rawB >= now - 15 || (a <= now && now <= b + 2));
      const headRaw = !focusOnly && isLive ? pt(Math.min(b, Math.max(a, now)), dr) : null;
      builtAgentArcs.push({
        agentKey: k, agentName: aiAgentName(k, agentCatalog), agentColor: aiAgentColor(k, agentCatalog),
        knownAgent: Boolean(AI_AGENTS[k]), useAntigravityGradient: k === "antigravity",
        lane, start: a, end: b, rawEnd: rawB, d: focusOnly ? null : d, delayMs: delayMs(a), sessions, isLive,
        headPt: headRaw ? { x: round2(headRaw[0]), y: round2(headRaw[1]) } : null,
      });
    }
    const builtAgentTrack = { agents, laneStep, laneOffset, ...(m2d ? { strokeWidth: m2d.aiW } : {}), hasAntigravity: agents.some(([k]) => k === "antigravity"), arcs: builtAgentArcs };
    const builtGameTrack = [], rawGameTrack = depth25d && !focusOnly ? [] : null;
    if (!focusOnly) {
      const gmOff = m2d ? m2d.gameReviewOffset : laneOffset - 1.5;
      for (const [a, b, name] of games) {
        const endMin = Math.max(b, a + 3), d = sampleArc(a, endMin, gmOff, arc, rawGameTrack);
        if (d) builtGameTrack.push({ start: a, end: endMin, rawEnd: b, name, d, delayMs: delayMs(a), hoverTime: `${clock(a)}–${clock(b)} · ${dur(b - a)}`, hoverText: `🎮 ${name}` });
      }
    }
    const builtReviewTrack = getHooks().buildSpiralReviewTrack?.({ items, arc: focusOnly ? arcOrInBounds : arc, laneOffset, delayMs }) || { items: [], arcs: [], totalCards: 0, rounds: 0 };
    return { laneStep, laneOffset, agentTrack: builtAgentTrack, agentArcs: builtAgentArcs, rawAgentArcs, gameTrack: builtGameTrack, rawGameTrack, reviewTrackData: builtReviewTrack };
  };

  let innerTracks = is2dDial ? null : buildInnerTracks(null);

  const aiName = (x) => x.title || (x.text || "").split(" / ")[0].slice(0, 40) || x.dir;

  let workloadCache = null;
  const makeWorkload = (curPlan, simNow) => {
    if (!depth25d) return null;
    if (workloadCache && workloadCache.plan === curPlan && workloadCache.now === simNow) return workloadCache.wl;
    const pomoRanges = pomoHistItems
      .map(({ r }) => [Math.max(S, r[0]), Math.min(E, playing ? Math.min(r[1], simNow) : r[1])])
      .filter(([pa, pb]) => pb > pa);
    if (activePomoRange) {
      const sp = pomoSplit(Math.max(S, activePomoRange[0]), Math.min(E, activePomoRange[1]), simNow);
      if (sp.elapsed && sp.elapsed[1] > sp.elapsed[0]) pomoRanges.push(sp.elapsed);
    }
    const reviewArcs = ((innerTracks?.reviewTrackData || {}).arcs || []).map((rv) => [rv.start, rv.end]);
    const wl = buildSpiralWorkloadProfile({
      S,
      E,
      items,
      plan: curPlan,
      orphans,
      aiDay,
      aiPulses,
      notePulses,
      pomoRanges,
      reviewArcs,
      now: simNow,
      dayRel,
      playing,
    });
    workloadCache = { plan: curPlan, now: simNow, wl };
    return wl;
  };

  const layoutLabels = (labelCandidates, segments) => {
    if (!showLabels) return null;
    const overflowBoxes = is2dDial ? [tracks.overflowBefore, tracks.overflowAfter].filter(Boolean) : [];
    const estVbW = labelPolicy.narrow ? 470 : 540;
    const svgAvailW = containerW > 24 ? containerW - 24 : containerW;
    let fontScale = computeSpiralLabelScale(svgAvailW, estVbW);
    let measure = measureLabels ? measureLabels(fontScale) : ((txt, kind) => fallbackSpiralMeasure(txt, kind) * fontScale);
    let placed = layoutSpiralLabels(labelCandidates, {
      cx: c,
      cy: c,
      measure,
      containerW,
      fontScale,
      includeDone: labelPolicy.includeDone,
      avoidRects: overflowBoxes,
    });
    const peakZ = depth25d ? segments.reduce((m, s) => Math.max(m, s.maxZ25d || 0), 0) : 0;
    const vbOpts = depth25d
      ? { minY: Math.min(-10, Math.floor(64 - peakZ - 26)), maxY: Math.ceil(c + 162 * pitch25d + 14) }
      : (overflowBoxes.length ? { extraBoxes: overflowBoxes } : undefined);
    let viewBox = computeSpiralViewBox(placed, vbOpts);
    const refinedScale = computeSpiralLabelScale(svgAvailW, viewBox.w);
    if (Math.abs(refinedScale - fontScale) >= 0.05) {
      fontScale = refinedScale;
      measure = measureLabels ? measureLabels(fontScale) : ((txt, kind) => fallbackSpiralMeasure(txt, kind) * fontScale);
      placed = layoutSpiralLabels(labelCandidates, {
        cx: c,
        cy: c,
        measure,
        containerW,
        fontScale,
        includeDone: labelPolicy.includeDone,
        avoidRects: overflowBoxes,
      });
      viewBox = computeSpiralViewBox(placed, vbOpts);
    }
    return { fontScale, placed, viewBox };
  };

  let initialWorkload = null;
  let cachedSegSeeds = null;
  let labelAnchorSeeds = null;
  let initial2dBadgesBuilt = false;
  const computeSegments = (curPlan, simNow, cam = activeCam25d, camGeom = geom, captureSeeds = false) => {
    const workload = depth25d ? makeWorkload(curPlan, simNow) : null;
    if (depth25d && !initialWorkload && simNow === now && curPlan === plan) initialWorkload = workload;
    const fPt = camGeom.pt;
    const fArc = focusOnly ? arcOrInBounds : camGeom.arc;
    const segments = [];
    const segSeeds = captureSeeds && !focusOnly ? [] : null;
    const labelSegsByItem = new Map();
    const labelMetaByItem = showLabels ? new Map() : null;
    const rawSegs = [];
    const foldedBeforeSegs = [];
    const foldedAfterSegs = [];
    const skipEagerD0 = depth25d && !focusOnly;
    forEachSpiralSegment(items, curPlan, orphans, {
      hideDone: cfg.hideDoneOnSpiral,
      playing,
      now: simNow,
      dayRel,
    }, (a, b, cls, item) => {
      if (is2dDial) {
        if (b <= dialS) {
          foldedBeforeSegs.push({ a, b, cls, item, toneCls: resolveToneClass(item, deckStateOf(item)) });
          return;
        }
        if (a >= dialE) {
          foldedAfterSegs.push({ a, b, cls, item, toneCls: resolveToneClass(item, deckStateOf(item)) });
          return;
        }
      }
      const d0 = skipEagerD0 ? (Math.min(b, E) > Math.max(a, S) ? "1" : null) : spiralSegmentPath(a, b, 0, rad, fArc);
      if (!d0) return;
      const isUnworkedFuture = isUnworkedFutureSeg(item, { isWorked: cls.includes("naut-worked"), start: a, dayRel, now: simNow });
      const extruded = depth25d && !item.game && !isUnworkedFuture;
      const activeEnd = item.kind === "event" && item.state !== "done" && dayRel === 0 ? Math.min(b, simNow) : b;
      rawSegs.push({ a, b, cls, item, d0, extruded, activeEnd });
    });

    const layout2d = is2dDial
      ? buildSpiral2dLayout({ rawSegs, geom: rawGeom, dialS, dialE, aiLaneCount: packedAi?.laneCount || 0 })
      : null;
    if (layout2d && !initial2dBadgesBuilt) {
      initial2dBadgesBuilt = true;
      metrics2d = layout2d.metrics;
      rawGeom.metrics2d = metrics2d;
      tracks.trackWidth = metrics2d.trackW;
      tracks.overflowBefore = foldBefore && foldedBeforeSegs.length
        ? buildSpiral2dOverflowBadge({ side: "before", foldedSegs: foldedBeforeSegs, geom: rawGeom, metrics: metrics2d, dialS, dialE })
        : null;
      tracks.overflowAfter = foldAfter && foldedAfterSegs.length
        ? buildSpiral2dOverflowBadge({ side: "after", foldedSegs: foldedAfterSegs, geom: rawGeom, metrics: metrics2d, dialS, dialE })
        : null;
    }
    const stack25d = depth25d && !focusOnly ? buildSpiral25dStack(rawSegs, { geom: rawGeom, workload, maxZ: maxZ25d }) : null;
    rawSegs.forEach(({ a, b, cls, item, d0, extruded, activeEnd }, segIdx) => {
      const l2d = layout2d ? layout2d.bySegIdx[segIdx] : null;
      const laneOff = depth25d ? (extruded ? 0 : (SPIRAL_LANES[item.lane] ?? 0)) : 0;
      let d, rawPts = null;
      if (focusOnly) {
        d = null;
      } else if (segSeeds) {
        const kSeg = (2 * Math.PI * rad((a + b) / 2)) / 720;
        const gap = (b - a) * kSeg > 6 ? 0.8 / kSeg : 0;
        rawPts = sampleRawSpiralPolyline(rawGeom, S, E, a + gap, b - gap, laneOff);
        d = projectRawPolylineToPath(rawPts, camProj);
        if (!d) return;
      } else if (skipEagerD0) {
        d = spiralSegmentPath(a, b, laneOff, rad, fArc);
        if (!d) return;
      } else {
        d = laneOff ? spiralSegmentPath(a, b, laneOff, rad, fArc) : d0;
        if (!d) return;
      }
      const deckSt = deckStateOf(item);
      const kwCls = statusCls(item, "naut-kw-", deckSt);
      const toneCls = resolveToneClass(item, deckSt);
      const rel = !playing ? aiOf(item).filter((x) => x.related) : [];
      const hoverSub = [
        item.cal ? `📅 ${item.cal.calendar}` : "",
        rel.length ? `🤖 ${rel.map(aiName).slice(0, 2).join(t("spiral.msg_1"))}` : (item.clock && item.clock.who ? `🤖 ${item.clock.who}` : ""),
      ].filter(Boolean).join(" · ");
      const parentHint = item.inheritedFrom != null && item.inheritedLabel
        ? t("spiral.parent_tpl", { v0: truncText(item.inheritedLabel, 14) })
        : "";
      const segLabel = workKey(item.label);
      const skeleton = depth25d && !focusOnly
        ? buildSpiral25dSliceSkeleton({
          start: a,
          end: b,
          laneOffset: laneOff,
          extruded,
          activeEnd,
          geom: rawGeom,
          workload,
          stackRuns: stack25d?.runsFor(segIdx) || null,
          maxZ: maxZ25d,
        })
        : null;
      const slices25d = skeleton
        ? projectSpiral25dSlices(skeleton, { c, pitch: pitch25d, yaw: cam.yaw, zoom: 1 })
        : null;
      const segMaxZ25d = skeleton ? skeleton.maxZ25d : 0;
      const segObj = {
        start: a,
        end: b,
        cls,
        kwCls,
        fullClass: `naut-seg ${cls}${kwCls}`,
        toneCls,
        calColor: item.cal?.color || "",
        hasProgressDots: item.kind === "task" && item.state === "open" && item.progress > 0 && item.progress < 1 && !cls.includes("naut-worked"),
        delayMs: delayMs(a),
        laneOffset: laneOff,
        ...(l2d ? {
          role2d: l2d.role2d,
          slices2d: l2d.slices2d,
          streamDots: l2d.streamDots,
          concurrencyMax: l2d.concurrencyMax,
          trackWidth: (layout2d?.metrics || metrics2d)?.trackW,
        } : {}),
        d,
        ...(slices25d ? { slices25d, maxZ25d: segMaxZ25d } : {}),
        item,
        hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
        hoverText: segLabel,
        hoverSub,
        menuHeader: `${truncText(segLabel, 24)} · ${clockRange(a, b)}${parentHint}`,
      };
      segments.push(segObj);
      if (segSeeds) {
        segSeeds.push({ segIdx: segSeeds.length, staticSeg: segObj, pts: rawPts, skeleton, maxZ25d: segMaxZ25d });
      }
      if (showLabels && (item.kind === "task" || item.kind === "event" || item.continuationSid) && item.label) {
        let recs = labelSegsByItem.get(item);
        if (!recs) {
          labelSegsByItem.set(item, recs = []);
          labelMetaByItem.set(item, { segLabel, toneCls, hoverSub, parentHint });
        }
        recs.push({
          a,
          b,
          laneOff,
          labelDr: l2d ? l2d.labelDr : (laneOff + 8.5),
          extruded,
          activeEnd,
          segIdx,
        });
      }
    });

    const labelCandidates = [];
    const nextLabelSeeds = captureSeeds && showLabels ? [] : null;
    if (showLabels) {
      for (const [item, rawRecs] of labelSegsByItem) {
        const { best, spanSum } = mergeSpiralLabelSegments(rawRecs);
        const spanMin = is2dDial ? dialS : S;
        const spanMax = is2dDial ? dialE : E;
        const visA = Math.max(best.a, spanMin), visB = Math.min(best.b, spanMax);
        const mid = visB > visA ? (visA + visB) / 2 : (best.a + best.b) / 2;
        const anchorZ = depth25d && best.extruded && workload && mid <= (best.activeEnd ?? best.b) + 1e-6
          ? (stack25d ? stack25d.topAt(best.segIdx, mid) : workload.heightAt(mid, { maxZ: maxZ25d }))
          : 0;
        const [ax, ay] = depth25d
          ? fPt(mid, best.laneOff + 8.5, anchorZ)
          : fPt(mid, best.labelDr ?? (best.laneOff + 8.5));
        const lm = labelMetaByItem.get(item);
        const totalDur = item.clock?.total > 0 ? item.clock.total : Math.max(1, Math.round(spanSum));
        const prioWeight = item.doing
          ? 4
          : isMainItem(item)
            ? 3
            : item.kind === "event"
              ? 2
              : (is2dDial && totalDur < 10 && !item.prio)
                ? -1
                : item.state === "open"
                  ? 1
                  : 0;
        const candObj = {
          item,
          start: best.a,
          end: best.b,
          totalDur,
          label: lm.segLabel,
          isAi: !!item.auto || /^🤖\s*/.test(item.label || ""),
          isMirror: !!item.mirror,
          progress: item.progress,
          doing: !!item.doing && dayRel === 0,
          midAngle: depth25d ? ang(mid) + (cam.yaw || 0) : ang(mid),
          segR: rad(mid) + best.laneOff,
          anchorX: ax,
          anchorY: ay,
          toneCls: lm.toneCls,
          done: item.state === "done" || (item.kind === "event" && dayRel === 0 && item.end <= now),
          color: item.cal?.color || "",
          prioWeight,
          hoverTime: `${clockRange(best.a, best.b)} · ${dur(totalDur)}`,
          hoverText: lm.segLabel,
          hoverSub: lm.hoverSub,
          parentHint: lm.parentHint,
        };
        labelCandidates.push(candObj);
        if (nextLabelSeeds) {
          const [rawAx, rawAy] = rawGeom.pt(mid, best.laneOff + 8.5);
          nextLabelSeeds.push({ candObj, midAngle0: ang(mid), rawAx, rawAy, anchorZ });
        }
      }
    }

    if (segSeeds) cachedSegSeeds = segSeeds;
    if (nextLabelSeeds) labelAnchorSeeds = nextLabelSeeds;
    return { segments, labelCandidates, labelsLayout: layoutLabels(labelCandidates, segments) };
  };

  const initialSegments = computeSegments(plan, now, activeCam25d, geom, depth25d);
  if (!innerTracks) innerTracks = buildInnerTracks(metrics2d);
  const { laneStep, laneOffset, agentTrack, agentArcs, rawAgentArcs, gameTrack, rawGameTrack, reviewTrackData } = innerTracks;
  const ticks = focusOnly ? [] : buildSpiralTicks({
    tStart: is2dDial ? dialS : S,
    tEnd: is2dDial ? dialE : E,
    S1,
    E1,
    pt,
    depth25d,
    metrics2d: is2dDial ? metrics2d : null,
    delayMs,
  });
  const overflowBoxes = is2dDial ? [tracks.overflowBefore, tracks.overflowAfter].filter(Boolean) : [];
  const defaultViewBox = showLabels
    ? (depth25d ? (angle25d === "high" ? "-135 -40 590 385" : "-135 -40 590 360") : "-135 -40 590 400")
    : (depth25d
      ? (angle25d === "high" ? "0 -4 320 308" : "0 4 320 278")
      : (overflowBoxes.length
        ? computeSpiralViewBox([], { minX: 0, maxX: size, minY: 0, maxY: size, extraBoxes: overflowBoxes }).viewBox
        : `0 0 ${size} ${size}`));

  const logs = [];
  if (!focusOnly) {
    const logS = is2dDial ? dialS : S;
    const logE = is2dDial ? dialE : E;
    for (const l of items.filter((i) => i.kind === "log")) {
      if (l.start < logS || l.start > logE) continue;
      const logZ = depth25d && initialWorkload ? initialWorkload.heightAt(l.start, { maxZ: maxZ25d }) + 2 : 0;
      const [x, y] = depth25d ? pt(l.start, 0, logZ) : pt(l.start);
      logs.push({
        start: l.start,
        x,
        y,
        delayMs: delayMs(l.start),
        hoverTime: clockDay(l.start),
        hoverText: l.label,
        item: l,
      });
    }
  }

  const pomoDr = is2dDial ? metrics2d.pomoOffset : POMO_RING_OFFSET;
  const pomoS = is2dDial ? dialS : S;
  const pomoE = is2dDial ? dialE : E;
  const pomoHistory = [], rawPomoHistory = depth25d && !focusOnly ? [] : null;
  for (const { h, r } of pomoHistItems) {
    const a = Math.max(pomoS, r[0]), b = Math.min(pomoE, r[1]);
    if (b - a < 0.5) continue;
    const d = focusOnly ? null : sampleArc(a, b, pomoDr, arc, rawPomoHistory);
    if (!focusOnly && !d) continue;
    pomoHistory.push({
      start: a,
      end: b,
      rawStart: r[0],
      rawEnd: r[1],
      minutes: h.minutes || Math.round(r[1] - r[0]),
      label: h.label || "",
      d,
      delayMs: delayMs(a),
      hoverTime: `${clock(r[0])}–${clock(r[1])} · ${dur(h.minutes || Math.round(r[1] - r[0]))}`,
      hoverText: h.label ? `🍅 ${h.label}` : t("spiral.completed_pomodoro"),
    });
  }

  let pomoActiveScene = null;
  if (activePomo && activePomoRange) {
    const r = activePomoRange;
    const a0 = Math.max(pomoS, r[0]), b0 = Math.min(pomoE, r[1]);
    const sp = focusOnly ? null : pomoSplit(a0, b0, now);
    const evOverlap = items.filter((i) => i.kind === "event" && i.start < r[1] && i.end > Math.max(now, r[0])).map((i) => i.label);
    const leftMin = Math.max(0, Math.ceil((activePomo.end - nowMs) / 60e3));
    const sub = [
      t("spiral.left_reserved_tpl", { v0: dur(leftMin) }),
      evOverlap.length ? t("spiral.overlaps_tpl", { v0: evOverlap[0] }) : "",
    ].filter(Boolean).join(" · ");
    const pomoTitle = activePomo.task?.label || activePomo.label || "";
    const title = pomoTitle ? `🍅 ${pomoTitle}` : t("spiral.pomodoro_reservation");
    const elapsedD = !focusOnly && sp.elapsed && sp.elapsed[1] - sp.elapsed[0] >= 0.3 ? arc(sp.elapsed[0], sp.elapsed[1], pomoDr) : null;
    const reservedD = !focusOnly && sp.reserved && sp.reserved[1] - sp.reserved[0] >= 0.3 ? arc(sp.reserved[0], sp.reserved[1], pomoDr) : null;
    const endDotPt = !focusOnly && b0 >= pomoS && b0 <= pomoE ? pt(b0, pomoDr) : null;
    const nowDotPt = !focusOnly && now >= a0 && now <= b0 ? pt(now, pomoDr) : null;
    pomoActiveScene = {
      range: r,
      minutes: activePomo.minutes,
      hoverTime: `${clock(r[0])}–${clock(r[1])} · ${dur(activePomo.minutes)}`,
      title,
      sub,
      elapsedD,
      reservedD,
      nowDot: nowDotPt ? { cx: +nowDotPt[0].toFixed(2), cy: +nowDotPt[1].toFixed(2) } : null,
      endDot: endDotPt ? { cx: endDotPt[0], cy: endDotPt[1] } : null,
      task: activePomo.task || null,
    };
  }

  const computeNowHand = (simNow, cam = activeCam25d, camGeom = geom) => {
    const handS = is2dDial ? dialS : S;
    const handE = is2dDial ? dialE : E;
    if (!(dayRel === 0 && simNow >= handS && simNow <= handE)) return null;
    const nr = rad(simNow), ca = Math.cos(ang(simNow)), sa = Math.sin(ang(simNow));
    const fPt = camGeom.pt;
    const fArc = camGeom.arc;
    const [px, py] = fPt(simNow);
    const trailD = playing && simNow > S1 + 0.5 ? fArc(Math.max(S1, simNow - 48), simNow) : "";
    if (!depth25d) {
      const tipR = nr + (metrics2d ? metrics2d.mainHalfW + 3.5 : 11.5);
      return {
        x1: +(c + 27 * ca).toFixed(2),
        y1: +(c + 27 * sa).toFixed(2),
        x2: +(c + tipR * ca).toFixed(2),
        y2: +(c + tipR * sa).toFixed(2),
        px: +px.toFixed(2),
        py: +py.toFixed(2),
        trailD: trailD || "",
      };
    }
    const [x1, y1] = projectSpiral25d(c + 27 * ca, c + 27 * sa, 0, { c, pitch: pitch25d, yaw: cam.yaw, zoom: 1 });
    const [x2, y2] = projectSpiral25d(c + (nr + 11.5) * ca, c + (nr + 9) * sa, 0, { c, pitch: pitch25d, yaw: cam.yaw, zoom: 1 });
    const wl = playing ? makeWorkload(plan, simNow) : initialWorkload;
    const nowZ = Math.max(12, (wl ? wl.heightAt(simNow, { maxZ: maxZ25d }) : 0) + 6);
    const [topX, topY] = fPt(simNow, 0, nowZ);
    return {
      x1: +x1.toFixed(2),
      y1: +y1.toFixed(2),
      x2: +x2.toFixed(2),
      y2: +y2.toFixed(2),
      baseX: +px.toFixed(2),
      baseY: +py.toFixed(2),
      px: +topX.toFixed(2),
      py: +topY.toFixed(2),
      trailD: trailD || "",
    };
  };

  const handles = focusOnly
    ? []
    : ["start", "end"].map((kind) => {
      const t0 = kind === "start" ? S1 : E1;
      const [x, y] = pt(t0);
      const kindName = kind === "start" ? t("spiral.start") : t("spiral.end");
      return {
        kind,
        t0,
        x,
        y,
        isDefault: bounds[kind] == null,
        title: t("spiral.actual_of_this_day_drag_tpl", {
          v0: kindName,
          v1: clockDay(t0),
          v2: bounds[kind] == null ? t("spiral.default_paren") : "",
        }),
      };
    });

  const cap = capacity(items, plan, cfg, now, dayRel, bounds);
  const total = Math.max(plan.available, plan.demand) || 1;
  const fit = Math.min(plan.demand, plan.available);
  const capModel = {
    ...cap,
    fit,
    total,
    taskPct: (fit / total) * 100,
    freePct: ((plan.available - fit) / total) * 100,
    overPct: plan.overflow ? (plan.overflow / total) * 100 : 0,
  };

  const fmtCenterCap = (capObj) => {
    const k = capObj.status.key;
    const pfx = k === "overload" ? t("spiral.over") : k === "fragmented" ? t("spiral.gap") : t("spiral.free");
    return pfx + dur(capObj.status.value);
  };

  const revTotal = reviewTrackData.totalCards || 0;
  const revRounds = reviewTrackData.rounds || 0;
  const subLabel = revTotal ? `🃏 ${revTotal}` : dayRel === 0 ? fmtCenterCap(capModel) : weekdayLabel;
  const centerOver = !revTotal && dayRel === 0 && (capModel.status.key === "overload" || capModel.status.key === "fragmented");

  const center = {
    x: c,
    y: subLabel ? c - 3 : c + 4,
    text: dayRel === 0 ? clock(now) : dateShortLabel,
    subText: subLabel,
    subY: c + 14,
    subOver: centerOver,
    isReview: revTotal > 0,
    reviewRounds: revRounds,
    reviewTotal: revTotal,
    reviewHoverTime: revRounds ? t("spiral.rounds_tpl", { v0: revRounds }) : "",
    reviewHoverText: revTotal ? t("spiral.cards_reviewed_this_day_tpl", { v0: revTotal }) : "",
  };

  const palette = Object.fromEntries(Object.entries(COLORS).map(([k, [label, hex]]) => [k, { label, color: (cfg.colors && cfg.colors[k]) || hex }]));

  const buildRuler25d = (cam = activeCam25d) => {
    if (!depth25d || !initialWorkload) return null;
    const y0 = +(c + 125 * pitch25d).toFixed(2);
    return {
      x: 10,
      y0,
      ticks: [1, 2, 3].map((mult) => {
        const baseZ = initialWorkload.heightForLoad(mult, { maxZ: maxZ25d });
        const pz = baseZ * (cam.zoom || 1);
        return { mult, label: `${mult}×`, baseZ: +baseZ.toFixed(2), z: +pz.toFixed(2), y: +(y0 - pz).toFixed(2) };
      }),
    };
  };

  const initialPeakZ = depth25d && !focusOnly ? initialSegments.segments.reduce((m, s) => Math.max(m, s.maxZ25d || 0), 0) : 0;
  const hullBaseSamples = depth25d && !focusOnly ? sampleRawHull25d(rawGeom, S, E) : null;
  const buildHull2d = (cam, _camGeom, peakZ) => {
    if (!depth25d || !hullBaseSamples) return [];
    const yaw = cam?.yaw || 0;
    return computeConvexHull2d(projectHull25dPoints(hullBaseSamples, {
      c,
      pitch: pitch25d,
      cosY: Math.cos(yaw),
      sinY: Math.sin(yaw),
      peakZ,
    }));
  };

  const ruler25d = !focusOnly ? buildRuler25d(activeCam25d) : null;
  const mesh25d = depth25d && !focusOnly
    ? buildMesh25d({
      c, pitch: pitch25d, maxZ: maxZ25d, angle25d, showLabels, S, E, S1, E1, dayRel, now, playing,
      rawGeom, rad, ang, initialWorkload, tracks, rawTracks, ticks,
      gaps: initialGapsSlots.gaps, rawGaps: initialGapsSlots.rawGapPts,
      slots: initialGapsSlots.slots, rawSlots: initialGapsSlots.rawSlotPts,
      agentTrack, agentArcs, rawAgentArcs, laneStep, laneOffset, gameTrack, rawGameTrack, reviewTrackData,
      cachedSegSeeds, labelAnchorSeeds, logs, pomoHistory, rawPomoHistory, pomoActiveScene, activePomoRange,
      activePomoSplit: activePomoRange ? pomoSplit(Math.max(S, activePomoRange[0]), Math.min(E, activePomoRange[1]), now) : null,
      handles, center, ruler25d, peakZ: initialPeakZ, hullBaseSamples,
    })
    : null;

  const project25dFrame = (nextCam, curPlan = plan, simNow = now) => {
    const cam = clampSpiral25dCam(nextCam);
    const fGeom = makeCamGeom(cam);
    if (mesh25d && curPlan === plan && simNow === now) {
      const fast = projectMesh25d(mesh25d, cam, { computeHull: computeConvexHull2d });
      const fastLabels = showLabels ? layoutLabels(fast.labelCandidates, fast.segments) : null;
      const lockedLabels = fastLabels && initialSegments.labelsLayout?.viewBox
        ? { ...fastLabels, viewBox: initialSegments.labelsLayout.viewBox }
        : fastLabels;
      return {
        cam25d: cam,
        geometry: fGeom,
        defaultViewBox,
        ...fast,
        labelsLayout: lockedLabels,
        center,
        ruler25d: buildRuler25d(cam),
        hull2d: scaleHull2d(fast.baseHull2d, cam.zoom, c),
      };
    }
    const fPt = fGeom.pt;
    const fArc = fGeom.arc;
    const fTracks = { mainPath: fArc(S1, E1), offBeforePath: S1 > S ? fArc(S, S1) : null, offAfterPath: E1 < E ? fArc(E1, E) : null };
    const fTicks = buildSpiralTicks({ tStart: S, tEnd: E, S1, E1, pt: fPt, depth25d: true, delayMs });
    const { gaps: fGaps, slots: fSlots } = computeGapsAndSlots(curPlan, simNow, initialGapsSlots.rawGaps, fArc);
    const fAgentArcs = agentArcs.map((arcData) => {
      const dr = -11.5 - laneStep * arcData.lane;
      const d = fArc(arcData.start, arcData.end, dr) || arcData.d;
      const headRaw = arcData.isLive ? fPt(Math.min(arcData.end, Math.max(arcData.start, simNow)), dr) : null;
      return { ...arcData, d, headPt: headRaw ? { x: +headRaw[0].toFixed(2), y: +headRaw[1].toFixed(2) } : null };
    });
    const fGameTrack = gameTrack.map((gm) => ({ ...gm, d: fArc(gm.start, gm.end, laneOffset - 1.5) || gm.d }));
    const fReviewTrack = getHooks().buildSpiralReviewTrack?.({ items, arc: fArc, laneOffset, delayMs }) || reviewTrackData;
    const fSegsRes = computeSegments(curPlan, simNow, cam, fGeom);
    const fLogs = logs.map((lg) => {
      const logZ = initialWorkload ? initialWorkload.heightAt(lg.start, { maxZ: maxZ25d }) + 2 : 0;
      const [x, y] = fPt(lg.start, 0, logZ);
      return { ...lg, x, y };
    });
    const fPomoHist = pomoHistory.map((ph) => ({ ...ph, d: fArc(ph.start, ph.end, POMO_RING_OFFSET) || ph.d }));
    let fPomoActive = pomoActiveScene;
    if (activePomo && activePomoRange && pomoActiveScene) {
      const a0 = Math.max(S, activePomoRange[0]), b0 = Math.min(E, activePomoRange[1]);
      const sp = pomoSplit(a0, b0, simNow);
      const endDotPt = b0 >= S && b0 <= E ? fPt(b0, POMO_RING_OFFSET) : null;
      const nowDotPt = simNow >= a0 && simNow <= b0 ? fPt(simNow, POMO_RING_OFFSET) : null;
      fPomoActive = {
        ...pomoActiveScene,
        elapsedD: sp.elapsed && sp.elapsed[1] - sp.elapsed[0] >= 0.3 ? fArc(sp.elapsed[0], sp.elapsed[1], POMO_RING_OFFSET) : null,
        reservedD: sp.reserved && sp.reserved[1] - sp.reserved[0] >= 0.3 ? fArc(sp.reserved[0], sp.reserved[1], POMO_RING_OFFSET) : null,
        nowDot: nowDotPt ? { cx: +nowDotPt[0].toFixed(2), cy: +nowDotPt[1].toFixed(2) } : null,
        endDot: endDotPt ? { cx: endDotPt[0], cy: endDotPt[1] } : null,
      };
    }
    const fHandles = handles.map((hd) => {
      const [x, y] = fPt(hd.t0);
      return { ...hd, x, y };
    });
    const peakZ = fSegsRes.segments.reduce((m, s) => Math.max(m, s.maxZ25d || 0), 0);
    const baseHull = buildHull2d(cam, fGeom, peakZ);
    const lockedLabels = fSegsRes.labelsLayout && initialSegments.labelsLayout?.viewBox
      ? { ...fSegsRes.labelsLayout, viewBox: initialSegments.labelsLayout.viewBox }
      : fSegsRes.labelsLayout;
    return {
      cam25d: cam, geometry: fGeom, defaultViewBox, tracks: fTracks, ticks: fTicks, gaps: fGaps, slots: fSlots,
      agentTrack: { ...agentTrack, arcs: fAgentArcs }, gameTrack: fGameTrack, reviewTrack: fReviewTrack,
      segments: fSegsRes.segments, labelCandidates: fSegsRes.labelCandidates, labelsLayout: lockedLabels,
      logs: fLogs, pomodoro: { history: fPomoHist, active: fPomoActive },
      nowHand: computeNowHand(simNow, cam, fGeom), handles: fHandles, center,
      ruler25d: buildRuler25d(cam), baseHull2d: baseHull, hull2d: scaleHull2d(baseHull, cam.zoom, c),
    };
  };

  const baseHull2d = depth25d && !focusOnly ? buildHull2d(activeCam25d, geom, initialPeakZ) : null;
  const hull2d = baseHull2d ? scaleHull2d(baseHull2d, activeCam25d.zoom, c) : null;

  return {
    dayKey,
    ...(depth25d
      ? {
        depth25d: true,
        angle25d,
        cam25d: activeCam25d,
        ruler25d,
        workload25d: initialWorkload,
        baseHull2d,
        hull2d,
        mesh25d,
        reproject25d: mesh25d ? ((nextCam, simNow = now, curPlan = plan) => project25dFrame(nextCam, curPlan, simNow)) : undefined,
      }
      : {}),
    bounds: spiralBounds,
    geometry: geom,
    labelPolicy,
    showLabels,
    defaultViewBox,
    tracks,
    ticks,
    gaps: initialGapsSlots.gaps,
    slots: initialGapsSlots.slots,
    rawGaps: initialGapsSlots.rawGaps,
    agentTrack,
    gameTrack,
    reviewTrack: reviewTrackData,
    segments: initialSegments.segments,
    labelCandidates: initialSegments.labelCandidates,
    labelsLayout: initialSegments.labelsLayout,
    logs,
    pomodoro: {
      history: pomoHistory,
      active: pomoActiveScene,
    },
    nowHand: focusOnly ? null : computeNowHand(now),
    handles,
    center,
    capacity: capModel,
    palette,
    delayMs,
    computeGapsAndSlots,
    computeSegments,
    computeNowHand,
    describeMoment: (simNow, curPlan = plan) => describePlaybackMoment(simNow, {
      items,
      plan: curPlan,
      orphans,
      hideDone: cfg.hideDoneOnSpiral,
    }),
    fmtCenterCap,
  };
}
