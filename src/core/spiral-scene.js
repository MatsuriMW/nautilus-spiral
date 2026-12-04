import { t } from "../i18n/index.js";
import { AI_AGENTS, COLORS } from "./constants.js";
import { aiAgentColor, aiAgentName, aiSegmentSessions, dayAgentKeys } from "./ai-core.js";
import { getHooks } from "./hooks.js";
import { isCountedDoneTask, isReviewItem, statusCls, taskStatus } from "./journal.js";
import { pomoSplit, pomoTimeRange } from "./pomodoro.js";
import { capacity, pastGaps } from "./schedule.js";
import {
  SPIRAL_LANES,
  computeSpiralLabelScale,
  computeSpiralViewBox,
  fallbackSpiralMeasure,
  forEachSpiralSegment,
  layoutSpiralLabels,
  resolveSpiralLabelPolicy,
  spiralGeometry,
  spiralSegmentPath,
  spiralTaskSpans,
} from "./spiral-math.js";
import { clock, clockDay, clockRange, computeSpiralBounds, dur, workKey } from "./time.js";

const truncText = (s, n) => {
  const str = String(s || "");
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
};

export const POMO_RING_OFFSET = 11.5;

/**
 * Resolve semantic CSS tone class for a spiral item segment or outer label.
 */
export function resolveToneClass(item, deckState = null) {
  if (item.kind === "event") return item.prio ? "is-prio" : "is-event";
  if (isReviewItem(item) && item.state === "done") return "is-review";
  if (item.game && item.state === "done") return "is-game";
  if (item.main || item.mainA) return "is-main";
  if (item.prio) return "is-prio";
  const st = taskStatus(item, deckState);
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
 * @property {Record<string, any> | null} [agentCatalog]
 * @property {Array<[number, number, string]>} [gameDay]
 * @property {(sid: string) => (string | null)} [deckStateOf]
 * @property {(sid: string) => (string | null)} [sessionStateOf]
 * @property {(label: string) => Array<Record<string, any>>} [aiOf]
 * @property {number} [containerW]
 * @property {boolean} [debugSpiralLabels]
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
  agentCatalog = null,
  gameDay = [],
  deckStateOf = () => null,
  sessionStateOf = () => null,
  aiOf = () => [],
  containerW = 0,
  debugSpiralLabels = false,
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
  const geom = spiralGeometry(S, E);
  const { size, c, ang, rad, pt, arc } = geom;

  const delayMs = (at) => Math.round(20 + (260 * (Math.min(Math.max(at, S), E) - S)) / (E - S));

  const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, {
    dayRel,
    debug: debugSpiralLabels,
  });
  const showLabels = !playing && labelPolicy.show;
  const defaultViewBox = showLabels ? "-135 -40 590 400" : `0 0 ${size} ${size}`;

  const tracks = {
    mainPath: arc(S1, E1),
    offBeforePath: S1 > S ? arc(S, S1) : null,
    offAfterPath: E1 < E ? arc(E1, E) : null,
  };

  const ticks = [];
  for (let h = Math.ceil(S / 60); h <= E / 60; h++) {
    const minute = h * 60;
    const [x, y] = pt(minute, 16);
    let notch = null;
    if (minute > S1 && minute < E1) {
      const [x1, y1] = pt(minute, -8.5);
      const [x2, y2] = pt(minute, 8.5);
      notch = { x1: +x1.toFixed(2), y1: +y1.toFixed(2), x2: +x2.toFixed(2), y2: +y2.toFixed(2) };
    }
    ticks.push({ hour: h, displayHour: h % 24, minute, x, y, notch, delayMs: delayMs(minute) });
  }

  const computeGapsAndSlots = (curPlan, simNow, precomputedGaps = null) => {
    const upto = dayRel === 0 ? Math.min(Math.max(simNow, S1), E1) : dayRel < 0 ? E1 : S1;
    const gList = precomputedGaps ?? (cfg.showUnrecorded !== false ? pastGaps(S1, E1, upto, [
      ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
      ...items.filter((i) => isCountedDoneTask(i)).flatMap((tk) => (
        playing
          ? (tk._fullSegments || tk.segments || []).map(([a, b]) => [a, Math.min(b, simNow)]).filter(([a, b]) => b > a)
          : (tk.segments || [])
      )),
      ...curPlan.queue.flatMap((tk) => tk.segments.slice(0, tk.workedN)),
      ...curPlan.suspended.flatMap((tk) => tk.worked || []),
      ...orphans.flatMap((o) => o.segs || []),
      ...(aiDay ? aiDay.segs || [] : []),
      ...games.map(([a, b]) => [a, b]),
    ]) : []);
    const gapEls = [];
    for (const [a, b] of gList) {
      const d = arc(a, b);
      if (!d) continue;
      gapEls.push({
        start: a,
        end: b,
        d,
        hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
        hoverText: t("spiral.not_recorded"),
      });
    }
    const slotEls = [];
    if (dayRel >= 0) {
      for (const [a, b] of curPlan.free || []) {
        const d = b - a >= 1 ? arc(a, b) : null;
        if (!d) continue;
        const isNow = dayRel === 0 && a <= simNow && simNow < b;
        slotEls.push({
          start: a,
          end: b,
          d,
          isNow,
          hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
          hoverText: isNow ? t("spiral.free_now") : t("spiral.free_slot"),
        });
      }
    }
    return { gaps: gapEls, slots: slotEls, rawGaps: gList };
  };

  const initialGapsSlots = computeGapsAndSlots(plan, now);

  const laneStep = agents.length > 5 ? Math.max(2.6, 20 / agents.length) : 4.2;
  const laneOffset = -11.5 - laneStep * Math.max(1, agents.length);
  const agentArcs = [];
  agents.forEach(([k, g], lane) => {
    const aColor = aiAgentColor(k, agentCatalog);
    const aName = aiAgentName(k, agentCatalog);
    for (const [a, b] of g.segs || []) {
      const endMin = Math.max(b, a + 3);
      const d = arc(a, endMin, -11.5 - laneStep * lane);
      if (!d) continue;
      const sessions = aiSegmentSessions(aiDay?.list || [], k, a, b);
      const isLive = dayRel === 0
        && !playing
        && sessions.some((s) => sessionStateOf(s.sid) === "run")
        && (b >= now - 15 || (a <= now && now <= endMin + 2));
      const headRaw = isLive ? pt(Math.min(endMin, Math.max(a, now)), -11.5 - laneStep * lane) : null;
      agentArcs.push({
        agentKey: k,
        agentName: aName,
        agentColor: aColor,
        knownAgent: Boolean(AI_AGENTS[k]),
        useAntigravityGradient: k === "antigravity",
        lane,
        start: a,
        end: endMin,
        rawEnd: b,
        d,
        delayMs: delayMs(a),
        sessions,
        isLive,
        headPt: headRaw ? { x: +headRaw[0].toFixed(2), y: +headRaw[1].toFixed(2) } : null,
      });
    }
  });

  const agentTrack = {
    agents,
    laneStep,
    laneOffset,
    hasAntigravity: agents.some(([k]) => k === "antigravity"),
    arcs: agentArcs,
  };

  const gameTrack = [];
  for (const [a, b, name] of games) {
    const endMin = Math.max(b, a + 3);
    const d = arc(a, endMin, laneOffset - 1.5);
    if (!d) continue;
    gameTrack.push({
      start: a,
      end: endMin,
      rawEnd: b,
      name,
      d,
      delayMs: delayMs(a),
      hoverTime: `${clock(a)}–${clock(b)} · ${dur(b - a)}`,
      hoverText: `🎮 ${name}`,
    });
  }

  const reviewTrackData = getHooks().buildSpiralReviewTrack?.({
    items,
    arc,
    laneOffset,
    delayMs,
  }) || { items: [], arcs: [], totalCards: 0, rounds: 0 };

  const aiName = (x) => x.title || (x.text || "").split(" / ")[0].slice(0, 40) || x.dir;

  const computeSegments = (curPlan, simNow) => {
    const segments = [];
    const labelSegsByItem = new Map();
    forEachSpiralSegment(items, curPlan, orphans, {
      hideDone: cfg.hideDoneOnSpiral,
      playing,
      now: simNow,
      dayRel,
    }, (a, b, cls, item) => {
      const laneOff = SPIRAL_LANES[item.lane] ?? 0;
      const d = spiralSegmentPath(a, b, laneOff, rad, arc);
      if (!d) return;
      const deckSt = deckStateOf(item);
      const kwCls = statusCls(item, "naut-kw-", deckSt);
      const rel = !playing ? aiOf(item).filter((x) => x.related) : [];
      const hoverSub = [
        item.cal ? `📅 ${item.cal.calendar}` : "",
        rel.length ? `🤖 ${rel.map(aiName).slice(0, 2).join(t("spiral.msg_1"))}` : (item.clock && item.clock.who ? `🤖 ${item.clock.who}` : ""),
      ].filter(Boolean).join(" · ");
      const parentHint = item.inheritedFrom != null && item.inheritedLabel
        ? t("spiral.parent_tpl", { v0: truncText(item.inheritedLabel, 14) })
        : "";
      const segLabel = workKey(item.label);
      segments.push({
        start: a,
        end: b,
        cls,
        kwCls,
        fullClass: `naut-seg ${cls}${kwCls}`,
        toneCls: resolveToneClass(item, deckSt),
        calColor: item.cal?.color || "",
        hasProgressDots: item.kind === "task" && item.state === "open" && item.progress > 0 && item.progress < 1 && !cls.includes("naut-worked"),
        delayMs: delayMs(a),
        laneOffset: laneOff,
        d,
        item,
        hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
        hoverText: segLabel,
        hoverSub,
        menuHeader: `${truncText(segLabel, 24)} · ${clockRange(a, b)}${parentHint}`,
      });
      if (showLabels && (item.kind === "task" || item.kind === "event") && item.label) {
        let recs = labelSegsByItem.get(item);
        if (!recs) labelSegsByItem.set(item, recs = []);
        recs.push({ a, b, laneOff });
      }
    });

    const labelCandidates = [];
    if (showLabels) {
      for (const [item, rawRecs] of labelSegsByItem) {
        const sorted = [...rawRecs].sort((x, y) => x.a - y.a);
        const merged = [];
        for (const r of sorted) {
          const prev = merged[merged.length - 1];
          if (prev && r.a - prev.b <= 15) prev.b = Math.max(prev.b, r.b);
          else merged.push({ a: r.a, b: r.b, laneOff: r.laneOff });
        }
        let best = merged[0], spanSum = 0;
        for (const m of merged) {
          spanSum += Math.max(1, m.b - m.a);
          if ((m.b - m.a) > (best.b - best.a)) best = m;
        }
        const visA = Math.max(best.a, S), visB = Math.min(best.b, E);
        const mid = visB > visA ? (visA + visB) / 2 : (best.a + best.b) / 2;
        const [ax, ay] = pt(mid, best.laneOff + 8.5);
        const deckSt = deckStateOf(item);
        const relLbl = aiOf(item).filter((x) => x.related);
        labelCandidates.push({
          item,
          start: best.a,
          end: best.b,
          totalDur: item.clock?.total > 0 ? item.clock.total : Math.max(1, Math.round(spanSum)),
          label: workKey(item.label),
          isAi: !!item.auto || /^🤖\s*/.test(item.label || ""),
          isMirror: !!item.mirror,
          progress: item.progress,
          doing: !!item.doing && dayRel === 0,
          midAngle: ang(mid),
          segR: rad(mid) + best.laneOff,
          anchorX: ax,
          anchorY: ay,
          toneCls: resolveToneClass(item, deckSt),
          done: item.state === "done" || (item.kind === "event" && dayRel === 0 && item.end <= now),
          color: item.cal?.color || "",
          prioWeight: item.doing ? 4 : item.main ? 3 : item.kind === "event" ? 2 : item.state === "open" ? 1 : 0,
          hoverTime: `${clockRange(best.a, best.b)} · ${dur(item.clock?.total > 0 ? item.clock.total : Math.max(1, Math.round(spanSum)))}`,
          hoverText: workKey(item.label),
          hoverSub: [
            item.cal ? `📅 ${item.cal.calendar}` : "",
            relLbl.length ? `🤖 ${relLbl.map(aiName).slice(0, 2).join(t("spiral.msg_1"))}` : (item.clock && item.clock.who ? `🤖 ${item.clock.who}` : ""),
          ].filter(Boolean).join(" · "),
          parentHint: item.inheritedFrom != null && item.inheritedLabel
            ? t("spiral.parent_tpl", { v0: truncText(item.inheritedLabel, 14) })
            : "",
        });
      }
    }

    let labelsLayout = null;
    if (showLabels) {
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
      });
      let viewBox = computeSpiralViewBox(placed);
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
        });
        viewBox = computeSpiralViewBox(placed);
      }
      labelsLayout = { fontScale, placed, viewBox };
    }

    return { segments, labelCandidates, labelsLayout };
  };

  const initialSegments = computeSegments(plan, now);

  const logs = [];
  for (const l of items.filter((i) => i.kind === "log")) {
    if (l.start < S || l.start > E) continue;
    const [x, y] = pt(l.start);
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

  const pomoHistory = [];
  for (const { h, r } of pomoHistItems) {
    const a = Math.max(S, r[0]), b = Math.min(E, r[1]);
    if (b - a < 0.5) continue;
    const d = arc(a, b, POMO_RING_OFFSET);
    if (!d) continue;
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
    const a0 = Math.max(S, r[0]), b0 = Math.min(E, r[1]);
    const sp = pomoSplit(a0, b0, now);
    const evOverlap = items.filter((i) => i.kind === "event" && i.start < r[1] && i.end > Math.max(now, r[0])).map((i) => i.label);
    const leftMin = Math.max(0, Math.ceil((activePomo.end - nowMs) / 60e3));
    const sub = [
      t("spiral.left_reserved_tpl", { v0: dur(leftMin) }),
      evOverlap.length ? t("spiral.overlaps_tpl", { v0: evOverlap[0] }) : "",
    ].filter(Boolean).join(" · ");
    const pomoTitle = activePomo.task?.label || activePomo.label || "";
    const title = pomoTitle ? `🍅 ${pomoTitle}` : t("spiral.pomodoro_reservation");
    const elapsedD = sp.elapsed && sp.elapsed[1] - sp.elapsed[0] >= 0.3 ? arc(sp.elapsed[0], sp.elapsed[1], POMO_RING_OFFSET) : null;
    const reservedD = sp.reserved && sp.reserved[1] - sp.reserved[0] >= 0.3 ? arc(sp.reserved[0], sp.reserved[1], POMO_RING_OFFSET) : null;
    const endDotPt = b0 >= S && b0 <= E ? pt(b0, POMO_RING_OFFSET) : null;
    const nowDotPt = now >= a0 && now <= b0 ? pt(now, POMO_RING_OFFSET) : null;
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

  const computeNowHand = (simNow) => {
    if (!(dayRel === 0 && simNow >= S && simNow <= E)) return null;
    const nr = rad(simNow), ca = Math.cos(ang(simNow)), sa = Math.sin(ang(simNow));
    const [px, py] = pt(simNow);
    const trailD = playing && simNow > S1 + 0.5 ? arc(Math.max(S1, simNow - 48), simNow) : "";
    return {
      x1: +(c + 27 * ca).toFixed(2),
      y1: +(c + 27 * sa).toFixed(2),
      x2: +(c + (nr + 11.5) * ca).toFixed(2),
      y2: +(c + (nr + 9) * sa).toFixed(2),
      px: +px.toFixed(2),
      py: +py.toFixed(2),
      trailD: trailD || "",
    };
  };

  const handles = ["start", "end"].map((kind) => {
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

  return {
    dayKey,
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
    nowHand: computeNowHand(now),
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
