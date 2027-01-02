import { t } from "../i18n/index.js";
import { isMainItem } from "./journal.js";
import { PROJ_FAST } from "./projection-25d.js";
import { clockRange, dur, unionMin } from "./time.js";

const _rInX = new Float64Array(128);
const _rInY = new Float64Array(128);

const SPIRAL_2D_R0 = 138;
const SPIRAL_2D_R1_GOLDEN = 46;
const SPIRAL_2D_R1_TIGHT = 42;

const CONTOUR_WEIGHTS = [1.0, 0.86, 0.72, 0.60];
const CONTOUR_GAP = 0.55;

/**
 * Compute base outer/inner spiral radii, turn count, and radial turn pitch for `[dialS, dialE]`.
 * @param {number} dialS
 * @param {number} dialE
 */
export function computeSpiral2dRadii(dialS, dialE) {
  const spanMin = Math.max(60, (Number(dialE) || 0) - (Number(dialS) || 0));
  const turns = Math.max(0.5, spanMin / 720);
  const R0 = SPIRAL_2D_R0;
  const R1 = turns <= 2.05 ? SPIRAL_2D_R1_GOLDEN : SPIRAL_2D_R1_TIGHT;
  const pitch = turns > 1 ? (R0 - R1) / turns : 72;
  return { R0, R1, turns, pitch };
}

/**
 * Fold sparse pre-start / post-end boundary spill (e.g. brief post-midnight tasks)
 * into a golden 2-turn dial `[S1, E1]` when folding preserves `<= 120m` and `<= 35%` density.
 * @param {{ bounds: { S: number, E: number, S1: number, E1: number }, spans?: Array<[number, number]>, segRanges?: Array<[number, number]> }} opts
 */
export function resolveSpiral2dDialWindow({ bounds, spans = [], segRanges = [] }) {
  const S = Number(bounds?.S) || 0;
  const E = Number(bounds?.E) || 0;
  const S1 = Number.isFinite(bounds?.S1) ? bounds.S1 : S;
  const E1 = Number.isFinite(bounds?.E1) ? bounds.E1 : E;
  let dialS = S;
  let dialE = E;
  let foldBefore = false;
  let foldAfter = false;

  if (E - S > 1440 && E1 - S1 <= 1440) {
    const allSpans = [...(spans || []), ...(segRanges || [])].filter(
      (sp) => Array.isArray(sp) && Number.isFinite(sp[0]) && Number.isFinite(sp[1]) && sp[1] > sp[0],
    );

    if (S < S1) {
      const crossesStart = allSpans.some(([a, b]) => a < S1 && b > S1);
      if (!crossesStart) {
        const beforeSpans = allSpans
          .filter(([a, b]) => b <= S1 && a < S1)
          .map(([a, b]) => [Math.max(S, a), Math.min(S1, b)]);
        const beforeMin = unionMin(beforeSpans);
        const beforeWindow = S1 - S;
        if (beforeWindow > 0 && beforeMin <= 120 && beforeMin / beforeWindow <= 0.35) {
          dialS = S1;
          foldBefore = true;
        }
      }
    }

    if (E > E1 && dialE - dialS > 1440) {
      const crossesEnd = allSpans.some(([a, b]) => a < E1 && b > E1);
      if (!crossesEnd) {
        const afterSpans = allSpans
          .filter(([a, b]) => a >= E1 && b > E1)
          .map(([a, b]) => [Math.max(E1, a), Math.min(E, b)]);
        const afterMin = unionMin(afterSpans);
        const afterWindow = E - E1;
        if (afterWindow > 0 && afterMin <= 120 && afterMin / afterWindow <= 0.35) {
          dialE = E1;
          foldAfter = true;
        }
      }
    }
  }

  return { dialS, dialE, foldBefore, foldAfter };
}

/**
 * Greedily pack non-overlapping inner AI agent arcs into shared radial lanes (`<= maxLanes`).
 * @param {Array<[string, Record<string, any>]>} agents
 * @param {{ dialS?: number, dialE?: number, maxLanes?: number }} [opts]
 */
export function packSpiral2dAiLanes(agents = [], { dialS = 0, dialE = 1440, maxLanes = 3 } = {}) {
  const cap = Math.max(1, Math.round(maxLanes) || 3);
  const candidates = [];
  let foldedCount = 0;

  for (const [k, g] of agents || []) {
    for (const [a, b] of g?.segs || []) {
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) continue;
      if (b <= dialS || a >= dialE) {
        foldedCount++;
        continue;
      }
      const ca = Math.max(dialS, a);
      const cb = Math.min(dialE, b);
      if (cb <= ca) continue;
      candidates.push({
        agentKey: k,
        agentGroup: g,
        start: ca,
        rawEnd: cb,
        endMin: Math.min(dialE, Math.max(cb, ca + 3)),
        lane: 0,
      });
    }
  }

  candidates.sort((x, y) => (x.start - y.start) || ((y.endMin - y.start) - (x.endMin - x.start)));
  const laneEnds = [];
  for (const arc of candidates) {
    let picked = -1;
    for (let l = 0; l < cap; l++) {
      if ((laneEnds[l] ?? -Infinity) <= arc.start + 0.5) {
        picked = l;
        break;
      }
    }
    if (picked < 0) {
      picked = 0;
      for (let l = 1; l < laneEnds.length; l++) {
        if (laneEnds[l] < laneEnds[picked]) picked = l;
      }
    }
    laneEnds[picked] = Math.max(laneEnds[picked] ?? -Infinity, arc.endMin);
    arc.lane = picked;
  }

  return { arcs: candidates, laneCount: laneEnds.length, foldedCount };
}

/**
 * Compute turn-pitch-aware radial lane budgets so main band, outer stream/contours,
 * inner AI lanes, and hour numerals stay cleanly separated without inter-turn collisions.
 * @param {number} dialS
 * @param {number} dialE
 * @param {{ hasStream?: boolean, maxContourLevel?: number, aiLaneCount?: number }} [opts]
 */
export function computeSpiral2dMetrics(dialS, dialE, { hasStream = false, maxContourLevel = 0, aiLaneCount = 0 } = {}) {
  const { R0, R1, turns, pitch } = computeSpiral2dRadii(dialS, dialE);
  const trackW = +Math.max(10.5, Math.min(14.5, pitch * 0.315)).toFixed(2);
  const mainHalfW = +(trackW / 2).toFixed(2);

  const streamGap = 1.2;
  const streamW = +(pitch >= 42 ? 2.5 : 2.1).toFixed(2);
  const streamDrIn = +(mainHalfW + streamGap).toFixed(2);
  const streamDrOut = +(streamDrIn + streamW).toFixed(2);

  const contourStart = hasStream ? +(streamDrOut + 0.7).toFixed(2) : +(mainHalfW + 0.85).toFixed(2);
  const maxOuter = Math.max(mainHalfW + 6.5, pitch * 0.41);
  const availContour = Math.max(4.8, maxOuter - contourStart);
  const totalCap = Math.min(availContour, pitch >= 42 ? 8.8 : 6.6);
  const gapsTotal = CONTOUR_GAP * (CONTOUR_WEIGHTS.length - 1);
  const weightSum = CONTOUR_WEIGHTS.reduce((s, w) => s + w, 0);
  const unitScale = Math.max(0.65, (totalCap - gapsTotal) / weightSum);

  const contourBands = [];
  let cursor = contourStart;
  for (let i = 0; i < CONTOUR_WEIGHTS.length; i++) {
    const bw = +(CONTOUR_WEIGHTS[i] * unitScale).toFixed(2);
    const drIn = +cursor.toFixed(2);
    const drOut = +(cursor + bw).toFixed(2);
    contourBands.push({ level: i + 1, drIn, drOut });
    cursor = drOut + CONTOUR_GAP;
  }

  const aiW = pitch >= 42 ? 2.2 : 1.9;
  const aiStartDr = +(-(mainHalfW + 3.0)).toFixed(2);
  const aiStep = pitch >= 42 ? 2.6 : 2.2;
  const aiMaxLanes = pitch >= 40 ? 3 : 2;
  const usedAi = Math.min(aiMaxLanes, Math.max(0, aiLaneCount));
  const aiInnerEdge = usedAi > 0 ? aiStartDr - aiStep * (usedAi - 1) - aiW / 2 : -mainHalfW;
  const gameReviewOffset = +(aiInnerEdge - 2.4).toFixed(2);

  const usedContours = Math.min(contourBands.length, Math.max(0, maxContourLevel));
  const outerReach = usedContours > 0
    ? contourBands[usedContours - 1].drOut
    : (hasStream ? streamDrOut : mainHalfW);
  const innerReach = Math.abs(usedAi > 0 ? aiInnerEdge : -mainHalfW);

  const outerTickDr = +Math.min(15.5, Math.max(mainHalfW + 7.5, outerReach + 3.5)).toFixed(2);
  const innerTickDr = +Math.min(
    Math.max(mainHalfW + 6.5, pitch - innerReach - 6.0),
    Math.max(mainHalfW + 7.5, outerReach + 4.2),
  ).toFixed(2);
  const pomoOffset = +(mainHalfW + 3.2).toFixed(2);

  return {
    R0,
    R1,
    turns,
    pitch,
    trackW,
    mainHalfW,
    streamDrIn,
    streamDrOut,
    streamW,
    contourBands,
    outerReach,
    innerReach,
    aiW,
    aiStartDr,
    aiStep,
    aiMaxLanes,
    gameReviewOffset,
    outerTickDr,
    innerTickDr,
    pomoOffset,
  };
}

/**
 * Build a closed annular SVG ribbon path (`M ... L ... Z`) along `[a, b]` between radial offsets `[drIn, drOut]`.
 * @param {{ pt: (t: number, dr?: number) => number[], rad: (t: number) => number }} geom
 * @param {number} a
 * @param {number} b
 * @param {number} drIn
 * @param {number} drOut
 * @param {{ gapPx?: number, minArcPx?: number, minS?: number, maxE?: number }} [opts]
 */
function buildSpiral2dRibbonPath(geom, a, b, drIn, drOut, { gapPx = 0.55, minArcPx = 2.0, minS = -Infinity, maxE = Infinity } = {}) {
  if (!geom || !Number.isFinite(a) || !Number.isFinite(b)) return null;
  let sa = Math.max(minS, a);
  let sb = Math.min(maxE, b);
  if (!(sb > sa)) return null;

  const k = (2 * Math.PI * geom.rad((sa + sb) / 2)) / 720;
  const arcLen = (sb - sa) * k;
  if (arcLen > gapPx * 4 && k > 1e-4) {
    const dt = gapPx / k;
    sa += dt;
    sb -= dt;
  } else if (arcLen < minArcPx && k > 1e-4) {
    const mid = (sa + sb) / 2;
    const halfDt = minArcPx / (2 * k);
    sa = Math.max(minS, mid - halfDt);
    sb = Math.min(maxE, mid + halfDt);
  }
  if (!(sb > sa)) return null;

  const n = Math.max(2, Math.min(96, Math.ceil((sb - sa) / 4)));
  const fmt2 = PROJ_FAST.fmt2;
  const gm = PROJ_FAST.geomMeta.get(geom);
  if (gm) {
    const dt = (sb - sa) / n;
    const a0 = (sa % 720) * gm.angK - gm.halfPi;
    let cosA = Math.cos(a0);
    let sinA = Math.sin(a0);
    const dAng = dt * gm.angK;
    const cosD = Math.cos(dAng);
    const sinD = Math.sin(dAng);
    const c = gm.c;
    const rClampStart = sa < gm.S ? gm.S : sa > gm.E ? gm.E : sa;
    let r = gm.R0 - gm.invSpan * (rClampStart - gm.S);
    const rStep = -gm.invSpan * dt;
    let ro = r + drOut;
    let ri = r + drIn;
    let d = "M " + fmt2(c + ro * cosA) + " " + fmt2(c + ro * sinA);
    _rInX[0] = c + ri * cosA;
    _rInY[0] = c + ri * sinA;
    for (let i = 1; i <= n; i++) {
      const nCos = cosA * cosD - sinA * sinD;
      sinA = sinA * cosD + cosA * sinD;
      cosA = nCos;
      r += rStep;
      ro = r + drOut;
      ri = r + drIn;
      d += " L " + fmt2(c + ro * cosA) + " " + fmt2(c + ro * sinA);
      _rInX[i] = c + ri * cosA;
      _rInY[i] = c + ri * sinA;
    }
    for (let i = n; i >= 0; i--) {
      d += " L " + fmt2(_rInX[i]) + " " + fmt2(_rInY[i]);
    }
    return d + " Z";
  }
  const [ox0, oy0] = geom.pt(sa, drOut);
  const [ix0, iy0] = geom.pt(sa, drIn);
  let d = "M " + fmt2(ox0) + " " + fmt2(oy0);
  _rInX[0] = ix0;
  _rInY[0] = iy0;
  for (let i = 1; i <= n; i++) {
    const tMin = sa + ((sb - sa) * i) / n;
    const [ox, oy] = geom.pt(tMin, drOut);
    const [ix, iy] = geom.pt(tMin, drIn);
    d += " L " + fmt2(ox) + " " + fmt2(oy);
    _rInX[i] = ix;
    _rInY[i] = iy;
  }
  for (let i = n; i >= 0; i--) {
    d += " L " + fmt2(_rInX[i]) + " " + fmt2(_rInY[i]);
  }
  return d + " Z";
}

function rank2dSegment(seg, segIdx) {
  const item = seg.item || {};
  let tier = 120;
  if (!item.auto && item.doing) tier = 600;
  else if (isMainItem(/** @type {any} */ (item))) tier = 500;
  else if (item.kind === "event") {
    tier = (item.state === "done" || String(seg.cls || "").includes("naut-expired-event")) ? 360 : 420;
  } else if (!item.auto && !item.continuationSid && !item.game) {
    tier = 350 + (item.prio ? 40 : 0) + (item.state === "open" ? 20 : 0);
  } else if (item.auto || item.continuationSid) {
    tier = 200 + (item.doing ? 30 : 0);
  }
  return {
    tier,
    negIndent: -(item.indent || 0),
    span: Math.max(0, (seg.b ?? 0) - (seg.a ?? 0)),
    negStart: -(seg.a ?? 0),
    negIdx: -segIdx,
  };
}

function compareRankDesc(ra, rb) {
  return (rb.tier - ra.tier)
    || (rb.negIndent - ra.negIndent)
    || (rb.span - ra.span)
    || (rb.negStart - ra.negStart)
    || (rb.negIdx - ra.negIdx);
}

/**
 * Partition 2D dial segments into long-background outer streams and dominant-first
 * main-band + outer-concurrency-contour closed ribbon slices.
 * @param {{ rawSegs?: Array<{ a: number, b: number, cls: string, item: any }>, geom: any, dialS: number, dialE: number, aiLaneCount?: number }} opts
 */
export function buildSpiral2dLayout({ rawSegs = [], geom, dialS, dialE, aiLaneCount = 0 }) {
  const n = rawSegs.length;
  const clipped = rawSegs.map((s) => ({
    sa: Math.max(dialS, s.a),
    sb: Math.min(dialE, s.b),
    seg: s,
  }));

  const mainIdxs = [];
  const streamIdxs = [];

  for (let i = 0; i < n; i++) {
    const { sa, sb, seg } = clipped[i];
    if (!(sb > sa)) continue;
    const item = seg.item || {};
    const span = sb - sa;
    const threshold = (item.auto || item.continuationSid) ? 180 : 240;
    const eligible = item.kind !== "event"
      && !isMainItem(/** @type {any} */ (item))
      && !item.game
      && span >= threshold;
    let hasOtherOverlap = false;
    if (eligible) {
      for (let j = 0; j < n; j++) {
        if (i === j || clipped[j].seg.item === item) continue;
        const oa = clipped[j].sa;
        const ob = clipped[j].sb;
        if (ob > oa && Math.min(sb, ob) - Math.max(sa, oa) > 5) {
          hasOtherOverlap = true;
          break;
        }
      }
    }
    if (eligible && hasOtherOverlap) {
      streamIdxs.push(i);
    } else {
      mainIdxs.push(i);
    }
  }

  const ranks = rawSegs.map((seg, idx) => rank2dSegment(seg, idx));

  /** @type {Array<Array<{ kind: "main" | "contour", level: number, start: number, end: number }>>} */
  const rawSlicesByIdx = Array.from({ length: n }, () => []);
  const concMaxByIdx = new Uint16Array(n);
  let maxContourLevel = 0;

  if (mainIdxs.length) {
    const mainSorted = [...mainIdxs].sort((ia, ib) => compareRankDesc(ranks[ia], ranks[ib]));
    const events = [];
    for (let order = 0; order < mainSorted.length; order++) {
      const idx = mainSorted[order];
      const { sa, sb } = clipped[idx];
      if (sb > sa) {
        events.push({ t: sa, type: 1, order });
        events.push({ t: sb, type: -1, order });
      }
    }
    events.sort((a, b) => (a.t - b.t) || (a.type - b.type));
    /** @type {number[]} */
    const activeOrders = [];
    let ei = 0;
    const eLen = events.length;
    while (ei < eLen) {
      const u = events[ei].t;
      while (ei < eLen && events[ei].t === u) {
        const ev = events[ei++];
        const ord = ev.order;
        if (ev.type === 1) {
          let lo = 0, hi = activeOrders.length;
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (activeOrders[mid] < ord) lo = mid + 1;
            else hi = mid;
          }
          activeOrders.splice(lo, 0, ord);
        } else {
          let lo = 0, hi = activeOrders.length - 1;
          while (lo <= hi) {
            const mid = (lo + hi) >> 1;
            if (activeOrders[mid] === ord) { activeOrders.splice(mid, 1); break; }
            if (activeOrders[mid] < ord) lo = mid + 1;
            else hi = mid - 1;
          }
        }
      }
      if (ei >= eLen) break;
      const v = events[ei].t;
      const count = activeOrders.length;
      if (!count || !(v > u + 1e-6)) continue;
      for (let pos = 0; pos < count; pos++) {
        const idx = mainSorted[activeOrders[pos]];
        if (count > concMaxByIdx[idx]) concMaxByIdx[idx] = count;
        const kind = pos === 0 ? "main" : "contour";
        const level = pos === 0 ? 0 : (pos < 4 ? pos : 4);
        if (level > maxContourLevel) maxContourLevel = level;
        const arr = rawSlicesByIdx[idx];
        const prev = arr[arr.length - 1];
        if (prev && prev.kind === kind && prev.level === level && Math.abs(u - prev.end) <= 1e-3) {
          prev.end = v;
        } else {
          arr.push({ kind, level, start: u, end: v });
        }
      }
    }
  }

  const metrics = computeSpiral2dMetrics(dialS, dialE, {
    hasStream: streamIdxs.length > 0,
    maxContourLevel,
    aiLaneCount,
  });

  const bySegIdx = new Array(n);
  for (const idx of streamIdxs) {
    const { sa, sb } = clipped[idx];
    const d = buildSpiral2dRibbonPath(geom, sa, sb, metrics.streamDrIn, metrics.streamDrOut, {
      gapPx: 0.4,
      minS: dialS,
      maxE: dialE,
    });
    const midDr = (metrics.streamDrIn + metrics.streamDrOut) / 2;
    const [sx, sy] = geom.pt(sa, midDr);
    const [ex, ey] = geom.pt(sb, midDr);
    bySegIdx[idx] = {
      role2d: "stream",
      slices2d: d ? [{
        d,
        kind: "stream",
        level: 0,
        start: sa,
        end: sb,
        drIn: metrics.streamDrIn,
        drOut: metrics.streamDrOut,
      }] : [],
      streamDots: d ? [{ x: +sx.toFixed(2), y: +sy.toFixed(2) }, { x: +ex.toFixed(2), y: +ey.toFixed(2) }] : [],
      labelDr: metrics.streamDrOut,
      concurrencyMax: 1,
    };
  }

  for (const idx of mainIdxs) {
    const rawSlices = rawSlicesByIdx[idx];
    const slices2d = [];
    let minLevel = Infinity;
    let hasMain = false;
    for (const sl of rawSlices) {
      const band = sl.kind === "main"
        ? { drIn: -metrics.mainHalfW, drOut: metrics.mainHalfW }
        : (metrics.contourBands[sl.level - 1] || metrics.contourBands[metrics.contourBands.length - 1]);
      const d = buildSpiral2dRibbonPath(geom, sl.start, sl.end, band.drIn, band.drOut, {
        gapPx: 0.55,
        minS: dialS,
        maxE: dialE,
      });
      if (!d) continue;
      if (sl.kind === "main") hasMain = true;
      if (sl.level < minLevel) minLevel = sl.level;
      slices2d.push({
        d,
        kind: sl.kind,
        level: sl.level,
        start: sl.start,
        end: sl.end,
        drIn: band.drIn,
        drOut: band.drOut,
      });
    }
    const labelDr = hasMain
      ? metrics.mainHalfW
      : (Number.isFinite(minLevel) && minLevel > 0
        ? (metrics.contourBands[minLevel - 1]?.drOut ?? metrics.mainHalfW)
        : metrics.mainHalfW);
    bySegIdx[idx] = {
      role2d: hasMain ? "main" : "contour",
      slices2d,
      streamDots: null,
      labelDr,
      concurrencyMax: concMaxByIdx[idx] || 1,
    };
  }

  return { metrics, bySegIdx };
}

/**
 * Build interactive docked pill badge metadata for folded sparse pre-start / post-end segments.
 * @param {{ side: "before" | "after", foldedSegs?: Array<{ a: number, b: number, item: any, toneCls?: string }>, geom: any, metrics: any, dialS: number, dialE: number }} opts
 */
export function buildSpiral2dOverflowBadge({ side, foldedSegs = [], geom, metrics, dialS, dialE }) {
  if (!geom || !metrics || !Array.isArray(foldedSegs) || !foldedSegs.length) return null;
  const items = [];
  const seen = new Set();
  const spans = [];
  let leadSeg = foldedSegs[0];
  let bestRank = rank2dSegment(foldedSegs[0], 0);

  for (let i = 0; i < foldedSegs.length; i++) {
    const seg = foldedSegs[i];
    if (Number.isFinite(seg.a) && Number.isFinite(seg.b) && seg.b > seg.a) {
      spans.push([seg.a, seg.b]);
    }
    if (seg.item && !seen.has(seg.item)) {
      seen.add(seg.item);
      items.push(seg.item);
    }
    const rk = rank2dSegment(seg, i);
    if (compareRankDesc(rk, bestRank) < 0) {
      bestRank = rk;
      leadSeg = seg;
    }
  }
  if (!spans.length || !items.length) return null;

  const minA = Math.min(...spans.map((s) => s[0]));
  const maxB = Math.max(...spans.map((s) => s[1]));
  const totalMin = Math.max(1, Math.round(unionMin(spans)));
  const count = items.length;
  const label = side === "before"
    ? (maxB <= 300
      ? t("spiral.overflow_midnight_tpl", { v0: count, v1: dur(totalMin) })
      : t("spiral.overflow_early_tpl", { v0: count, v1: dur(totalMin) }))
    : t("spiral.overflow_late_tpl", { v0: count, v1: dur(totalMin) });

  const tAnchor = side === "before" ? dialS : dialE;
  const [ax, ay] = geom.pt(tAnchor, 0);
  const startAng = geom.ang(dialS);
  const baseAng = side === "before" ? startAng : geom.ang(dialE);
  const sameDir = side === "after"
    && Math.cos(baseAng - startAng) > 0.8
    && Math.abs(Math.sin(baseAng - startAng)) < 0.25;
  const badgeAng = sameDir ? baseAng + 0.30 : baseAng;
  const cosA = Math.cos(badgeAng);
  const sinA = Math.sin(badgeAng);
  let textW = 0;
  for (const ch of label) textW += ch.charCodeAt(0) > 127 ? 10.2 : 5.8;
  const w = Math.max(70, Math.min(148, textW + 22));
  const h = 18;
  const rOuter = geom.rad(dialS);
  const rBadge = rOuter + (metrics.outerTickDr ?? 15) + 14;
  const cxB = geom.c + rBadge * cosA;
  const cyB = geom.c + rBadge * sinA;

  let x;
  const y = cyB - h / 2;
  let endX;
  let endY;
  if (Math.abs(cosA) >= 0.25) {
    x = cosA < 0 ? cxB - w * 0.85 : cxB - w * 0.15;
    endX = cosA < 0 ? x + w : x;
    endY = y + h / 2;
  } else {
    x = cxB - w / 2;
    endX = x + w / 2;
    endY = sinA < 0 ? y + h : y;
  }

  return {
    side,
    count,
    totalMin,
    range: [minA, maxB],
    items,
    primaryItem: leadSeg?.item || items[0] || null,
    toneCls: leadSeg?.toneCls || "is-task",
    color: leadSeg?.item?.cal?.color || "",
    anchorX: +ax.toFixed(2),
    anchorY: +ay.toFixed(2),
    endX: +endX.toFixed(2),
    endY: +endY.toFixed(2),
    x: +x.toFixed(1),
    y: +y.toFixed(1),
    w: +w.toFixed(1),
    h,
    label,
    hoverTime: `${clockRange(minA, maxB)} · ${dur(totalMin)}`,
    hoverText: items.map((it) => it.label).filter(Boolean).slice(0, 3).join(" · "),
  };
}
