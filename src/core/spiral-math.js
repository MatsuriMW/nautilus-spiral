import { getHooks } from "./hooks.js";
import { isCountedDoneTask, isMainItem } from "./journal.js";
import {
  PROJ_FAST,
  clampTurntable25dCam,
  computeConvexHull2d,
  isPointInConvexHull,
  partitionStackedRuns,
  scaleHull2d,
} from "./projection-25d.js";
import { buildSpiral25dSliceSkeleton, projectSpiral25dSlices, trim25dSpan } from "./spiral-25d.js";
import { clockRange, dur } from "./time.js";

export {
  buildSpiral25dSliceSkeleton,
  computeConvexHull2d,
  isPointInConvexHull,
  projectSpiral25dSlices,
  scaleHull2d,
};

export function truncText(s, maxLen = 20) {
  const str = String(s || "");
  const chars = [...str];
  return chars.length > maxLen ? chars.slice(0, Math.max(1, maxLen - 1)).join("") + "…" : str;
}

export function displayWidth(s) {
  const str = String(s || "");
  let w = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        w += 2;
        i++;
        continue;
      }
    }
    w += code > 255 ? 2 : 1;
  }
  return w;
}

export function truncDisplay(s, maxCols = 20) {
  if (maxCols === Infinity) return String(s || "");
  let out = "", w = 0;
  for (const ch of String(s || "")) {
    const cw = (ch.codePointAt(0) || 0) > 255 ? 2 : 1;
    if (w + cw > maxCols) return out + "…";
    out += ch;
    w += cw;
  }
  return out;
}

const spiralGraphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const SIMPLE_TEXT_RE = /^[\x20-\x7e\u2000-\u206f\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]*$/;
export const fallbackSpiralMeasure = (text, kind) => displayWidth(text) * (kind === "title" ? 5.88 : 4.68);

export function truncateSpiralText(text, width, measure) {
  if (measure(text) <= width) return text;
  if (measure("…") > width) return "";
  if (SIMPLE_TEXT_RE.test(text)) {
    let lo = 0, hi = text.length - 1;
    while (lo < hi) {
      const n = (lo + hi + 1) >> 1;
      if (measure(text.slice(0, n) + "…") <= width) lo = n;
      else hi = n - 1;
    }
    return text.slice(0, lo) + "…";
  }
  const parts = [...spiralGraphemes.segment(text)];
  let lo = 0, hi = parts.length - 1;
  while (lo < hi) {
    const n = Math.ceil((lo + hi) / 2);
    if (measure(text.slice(0, parts[n].index) + "…") <= width) lo = n;
    else hi = n - 1;
  }
  return text.slice(0, parts[lo].index) + "…";
}

export function resolveSpiralLabelPolicy(mode = "auto", containerW = 0, { dayRel = 0, debug = false } = {}) {
  const m = ["auto", "active", "on", "off"].includes(mode) ? mode : "auto";
  const w = Number(containerW) || 0;
  const narrow = w > 0 && w < 540;
  if (debug) return { mode: m, show: true, includeDone: true, narrow };
  if (m === "off") return { mode: m, show: false, includeDone: false, narrow: false };
  if (m === "on") return { mode: m, show: true, includeDone: true, narrow };
  if (m === "active") return { mode: m, show: true, includeDone: false, narrow };
  if (w < 360) return { mode: m, show: false, includeDone: false, narrow: true };
  if (w >= 540) return { mode: m, show: true, includeDone: true, narrow: false };
  return { mode: m, show: true, includeDone: dayRel < 0, narrow: true };
}

export function computeSpiralLabelScale(containerW, vbWidth, { targetTitlePx = 10.8, baseTitlePx = 10.5, maxScale = 1.34 } = {}) {
  if (!(containerW > 0) || !(vbWidth > 0) || containerW >= vbWidth) return 1;
  const renderScale = containerW / vbWidth;
  const needed = targetTitlePx / (baseTitlePx * renderScale);
  return Math.round(Math.min(maxScale, Math.max(1, needed)) * 100) / 100;
}

export function msToNextMinute(nowMs = Date.now()) {
  return Math.max(250, 60000 - (nowMs % 60000) + 50);
}

export function formatSpiralLabel(entry, maxCols = 18, compact = false) {
  const rawLabel = String(entry?.label || "").trim();
  const hadBot = /^🤖\s*/.test(rawLabel);
  let body = rawLabel.replace(/^🤖\s*/, "").trim();
  const pm = /^([^\s].{0,48}?)\s*->\s*(.+)$/.exec(body);
  if (pm && pm[2].trim()) body = pm[2].trim();
  const isDone = !!entry?.done;
  const isMirror = !!entry?.isMirror;
  const isAi = !!entry?.isAi || hadBot;
  const pfx = isDone ? "✓ " : isMirror ? "↗ " : "";
  const title = truncDisplay(body, Math.max(8, (Number(maxCols) || 18) - (pfx ? 2 : 0)));
  const text = `${pfx}${title}`;
  const hasSpan = entry?.start != null && entry?.end != null && Number.isFinite(entry.start) && Number.isFinite(entry.end);
  const spanMin = hasSpan ? Math.max(1, Math.round(entry.end - entry.start)) : 0;
  const showMin = entry?.totalDur > 0 ? Math.round(entry.totalDur) : spanMin;
  const durText = showMin > 0 ? dur(showMin) : "";
  const pctText = !isDone && entry?.progress > 0 && entry.progress < 1 ? `${Math.round(entry.progress * 100)}%` : "";
  let meta = "";
  if (!compact) {
    if (hasSpan) {
      meta = `${isAi ? "🤖 " : ""}${clockRange(entry.start, entry.end)}${durText ? ` · ${durText}` : ""}${pctText ? ` · ${pctText}` : ""}`;
    } else if (isAi || durText || pctText) {
      meta = [isAi ? "🤖" : "", durText, pctText].filter(Boolean).join(" · ");
    }
  }
  const inlineDur = compact ? [pctText, durText].filter(Boolean).join(" ") : "";
  return { text, meta, durText: inlineDur, isAi, isMirror };
}

export function layoutSpiralLabels(entries, opts = {}) {
  const { cx = 160, cy = 160, maxLabels = 10, containerW = 0, fontScale = 1, includeDone = true } = opts;
  const fs = Math.max(1, Number(fontScale) || 1);
  const measure = opts.measure || ((text, kind) => fallbackSpiralMeasure(text, kind) * fs);
  const source = includeDone === false ? (entries || []).filter((e) => e && !e.done) : (entries || []);
  if (!Array.isArray(source) || !source.length) return [];
  const bestByItem = new Map();
  for (const e of source) {
    if (!e || !e.label) continue;
    const span = Math.max(0, (e.end ?? 0) - (e.start ?? 0));
    const key = e.item ?? `${e.label}|${e.start}`;
    const prev = bestByItem.get(key);
    if (!prev || span > prev._span) bestByItem.set(key, { ...e, _span: span });
  }
  const picked = [...bestByItem.values()]
    .sort((a, b) => (b.prioWeight || 0) - (a.prioWeight || 0) || b._span - a._span)
    .slice(0, maxLabels)
    .sort((a, b) => (a.midAngle ?? 0) - (b.midAngle ?? 0));
  const narrow = containerW > 0 && containerW < 540;
  const veryNarrow = containerW > 0 && containerW < 440;
  const vertexCos = opts.vertexCos ?? (narrow ? 0.52 : 0.22);
  const padY = opts.padY ?? (narrow ? Math.round(58 * fs) : 48);
  const counts = { left: 0, right: 0, vertex: 0 };
  for (const e of picked) {
    const cosA = Math.cos(e.midAngle ?? 0);
    if (Math.abs(cosA) < vertexCos) counts.vertex++;
    else if (cosA < 0) counts.left++;
    else counts.right++;
  }
  const bothSides = counts.left > 0 && counts.right > 0;
  const hideInlineDur = narrow && bothSides;
  const maxBoxW = opts.maxBoxW ?? (narrow
    ? (bothSides ? Math.round((veryNarrow ? 104 : 114) * fs) : Math.round(130 * fs))
    : (bothSides ? 116 : 148));
  const padX = opts.padX ?? (narrow ? maxBoxW + 10 : (bothSides ? 124 : 148));
  const ringClearR = narrow ? 158 : 166;
  const ringClearPad = narrow ? 6 : 9;
  const ringHitR = narrow ? 156 : 163;
  const minY = cy - 160 - padY + 4, maxY = cy + 160 + padY - 4;
  const placed = [];
  const avoidRects = Array.isArray(opts.avoidRects) ? opts.avoidRects : [];
  const hitsRing = (cand) => {
    const nx = Math.max(cand.x, Math.min(cx, cand.x + cand.w));
    const ny = Math.max(cand.y, Math.min(cy, cand.y + cand.h));
    return Math.hypot(nx - cx, ny - cy) < ringHitR;
  };
  const collides = (cand, gapY) => hitsRing(cand)
    || avoidRects.some((r) => (
      r && cand.x < r.x + r.w + 4 && cand.x + cand.w + 4 > r.x
      && cand.y < r.y + r.h + 4 && cand.y + cand.h + 4 > r.y
    ))
    || placed.some((p) => (
      cand.x < p.x + p.w + 4 && cand.x + cand.w + 4 > p.x
      && cand.y < p.y + p.h + Math.max(gapY, p.gapY || 3) && cand.y + cand.h + Math.max(gapY, p.gapY || 3) > p.y
    ));
  const ordered = [
    ...picked.filter((e) => Math.abs(Math.cos(e.midAngle ?? 0)) < vertexCos),
    ...picked.filter((e) => Math.abs(Math.cos(e.midAngle ?? 0)) >= vertexCos),
  ];
  for (const e of ordered) {
    const a = e.midAngle ?? 0;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const atVertex = Math.abs(cosA) < vertexCos;
    const onLeft = !atVertex && cosA < 0;
    const side = atVertex ? "vertex" : (onLeft ? "left" : "right");
    const hasRichMeta = (e.start != null && e.end != null) || (e.totalDur > 0) || e.isAi || (e.progress > 0 && e.progress < 1);
    const wantCompact = narrow || (counts[side] > 5) || !hasRichMeta;
    const fmt = formatSpiralLabel(e, Infinity, wantCompact);
    if (hideInlineDur) fmt.durText = "";
    const compact = wantCompact || !fmt.meta;
    const h = Math.round((compact ? 16 : 27) * fs);
    const gapY = Math.max(3, Math.round((compact ? 3 : 5) * fs));
    const padInner = Math.round(14 * Math.min(1.15, fs));
    const textWidth = maxBoxW - padInner;
    const durWidth = fmt.durText ? measure(`\u00a0\u00a0${fmt.durText}`, "duration") : 0;
    fmt.text = truncateSpiralText(fmt.text, textWidth - durWidth, (s) => measure(s, "title"));
    fmt.meta = truncateSpiralText(fmt.meta, textWidth, (s) => measure(s, "meta"));
    const w = Math.max(Math.round(52 * fs), Math.max(measure(fmt.text, "title") + durWidth, measure(fmt.meta, "meta")) + padInner);
    const rIdeal = Math.max(168, (e.segR ?? 141) + 28);
    const xForY = (yPos, extraOut = 0, clampToPad = true) => {
      const yc = yPos + h / 2;
      const dyC = yc - cy;
      const ringClearX = Math.abs(dyC) < ringClearR ? Math.sqrt(Math.max(0, ringClearR * ringClearR - dyC * dyC)) : 0;
      const offX = Math.max(58, ringClearX + ringClearPad) + extraOut;
      const limitPad = clampToPad ? padX : padX + maxBoxW + 24;
      return onLeft
        ? Math.max(cx - 160 - limitPad + 4, cx - offX - w)
        : Math.min(cx + 160 + limitPad - 4 - w, cx + offX);
    };
    let chosenY = null, chosenX = null;
    if (atVertex) {
      const baseY = sinA < 0 ? Math.max(minY, cy - 172 - h) : Math.min(maxY - h, cy + 172);
      const baseX = Math.min(cx + 160 + padX - w - 4, Math.max(cx - 160 - padX + 4, cx + rIdeal * cosA - w / 2));
      const vStep = narrow || fs > 1 ? Math.max(14, Math.round((h + gapY) * 1.05)) : 14;
      const vSteps = sinA < 0 ? [0, -vStep, -vStep * 2] : [0, vStep, vStep * 2];
      const hSteps = narrow || fs > 1 ? [0, -64, 64, -120, 120] : [0, -44, 44, -96, 96, -132, 132];
      for (const dy of vSteps) {
        const y = Math.min(maxY - h, Math.max(minY, baseY + dy));
        for (const dx of hSteps) {
          const x = Math.min(cx + 160 + padX - w - 4, Math.max(cx - 160 - padX + 4, baseX + dx));
          if (!collides({ x, y, w, h }, gapY)) { chosenY = y; chosenX = x; break; }
        }
        if (chosenY != null) break;
      }
    } else {
      const sideMinY = cy - (narrow ? 156 : 154), sideMaxY = cy + (narrow ? 156 : 154) - h;
      const idealY = Math.min(sideMaxY, Math.max(sideMinY, cy + rIdeal * sinA - h / 2));
      const sideStep = narrow || fs > 1 ? Math.max(18, Math.round((h + gapY) * 1.05)) : 18;
      const sideOffsets = [0];
      for (let k = 1; k <= 7; k++) sideOffsets.push(k * sideStep, -k * sideStep);
      for (const dy of sideOffsets) {
        const y = Math.min(sideMaxY, Math.max(sideMinY, idealY + dy));
        const x = xForY(y);
        if (!collides({ x, y, w, h }, gapY)) { chosenY = y; chosenX = x; break; }
      }
      if (chosenY == null && !narrow) {
        const extraOut = Math.round(maxBoxW * 0.8 + 14);
        for (const dy of sideOffsets) {
          const y = Math.min(sideMaxY, Math.max(sideMinY, idealY + dy));
          const x = xForY(y, extraOut, false);
          if (!collides({ x, y, w, h }, gapY)) { chosenY = y; chosenX = x; break; }
        }
      }
    }
    if (chosenY == null) continue;
    const ax = e.anchorX ?? (cx + (e.segR ?? 141) * cosA);
    const ay = e.anchorY ?? (cy + (e.segR ?? 141) * sinA);
    let endX, endY, pathD;
    if (atVertex) {
      endX = chosenX + w / 2;
      endY = sinA < 0 ? chosenY + h + 4 : chosenY - 4;
      const ctrlX = ax, ctrlY = (ay + endY) / 2;
      pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} Q ${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;
    } else {
      endX = onLeft ? chosenX + w + 5 : chosenX - 5;
      const dyRel = Math.max(-1, Math.min(1, (ay - (chosenY + h / 2)) / 90));
      endY = chosenY + h / 2 + dyRel * Math.min(4.5, h * 0.25);
      const kx = onLeft ? Math.min(ax - 6, endX + 12) : Math.max(ax + 6, endX - 12);
      const ky = endY;
      const distA = Math.hypot(kx - ax, ky - ay);
      const distB = Math.abs(endX - kx);
      if (distA >= 10 && distB >= 6) {
        const cr = Math.min(5, distA * 0.4, distB * 0.5);
        const p1x = kx - ((kx - ax) / distA) * cr;
        const p1y = ky - ((ky - ay) / distA) * cr;
        const p2x = kx + Math.sign(endX - kx) * cr;
        const p2y = ky;
        pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} L ${p1x.toFixed(1)},${p1y.toFixed(1)} Q ${kx.toFixed(1)},${ky.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} L ${endX.toFixed(1)},${endY.toFixed(1)}`;
      } else {
        pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} Q ${kx.toFixed(1)},${ky.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;
      }
    }
    placed.push({
      item: e.item, text: fmt.text, meta: fmt.meta, durText: fmt.durText, compact, gapY, fontScale: fs,
      x: chosenX, y: chosenY, w, h, onLeft, atVertex, sinA,
      anchorX: ax, anchorY: ay, endX, endY, pathD,
      toneCls: e.toneCls || "", done: !!e.done, color: e.color || "",
    });
  }
  return placed;
}

export function computeSpiralViewBox(placedLabels, opts = {}) {
  const padX = opts.padX ?? 8, padY = opts.padY ?? 6;
  let minX = opts.minX ?? -10, maxX = opts.maxX ?? 330, minY = opts.minY ?? -10, maxY = opts.maxY ?? 330;
  for (const lb of [...(placedLabels || []), ...(opts.extraBoxes || [])]) {
    if (!lb || !Number.isFinite(lb.x) || !Number.isFinite(lb.y)) continue;
    minX = Math.min(minX, Math.floor(lb.x - padX));
    maxX = Math.max(maxX, Math.ceil(lb.x + lb.w + padX));
    minY = Math.min(minY, Math.floor(lb.y - padY));
    maxY = Math.max(maxY, Math.ceil(lb.y + lb.h + padY));
  }
  const w = Math.max(320, maxX - minX);
  const h = Math.max(320, maxY - minY);
  return { x: minX, y: minY, w, h, viewBox: `${minX} ${minY} ${w} ${h}`, maxWidth: Math.min(680, Math.max(340, Math.ceil(w))) };
}

export function spiralGeometry(S, E, { size = 320, R0 = 141, R1 = 41 } = {}) {
  const c = size / 2;
  const span = E - S;
  const invSpan = (R0 - R1) / span;
  const angK = Math.PI / 360;
  const halfPi = Math.PI / 2;
  const fmt2 = PROJ_FAST.fmt2;
  const ang = (t) => (t % 720) * angK - halfPi;
  const rad = (t) => R0 - invSpan * ((t < S ? S : t > E ? E : t) - S);
  const pt = (t, dr = 0) => {
    const a = ang(t);
    const r = rad(t) + dr;
    return [c + r * Math.cos(a), c + r * Math.sin(a)];
  };
  const arc = (a, b, dr = 0) => {
    const sa = a > S ? a : S;
    const sb = b < E ? b : E;
    if (sb <= sa) return null;
    const n = Math.max(1, Math.ceil((sb - sa) / 2));
    const dt = (sb - sa) / n;
    const a0 = (sa % 720) * angK - halfPi;
    let cosA = Math.cos(a0);
    let sinA = Math.sin(a0);
    const dAng = dt * angK;
    const cosD = Math.cos(dAng);
    const sinD = Math.sin(dAng);
    let r = R0 - invSpan * (sa - S) + dr;
    const rStep = -invSpan * dt;
    let d = "M " + fmt2(c + r * cosA) + " " + fmt2(c + r * sinA);
    for (let i = 1; i <= n; i++) {
      const nCos = cosA * cosD - sinA * sinD;
      sinA = sinA * cosD + cosA * sinD;
      cosA = nCos;
      r += rStep;
      d += " L " + fmt2(c + r * cosA) + " " + fmt2(c + r * sinA);
    }
    return d;
  };
  const geomObj = { size, c, ang, rad, pt, arc };
  PROJ_FAST.geomMeta.set(geomObj, { S, E, R0, R1, c, invSpan, angK, halfPi });
  return geomObj;
}

/**
 * Find the nearest minute along the spiral `pt(minute)` curve within `[min, max]`,
 * snapping interior candidates to `step`-minute boundaries while always checking `min` and `max`.
 * @param {number} x
 * @param {number} y
 * @param {{ pt?: (t: number) => [number, number], min?: number, max?: number, step?: number, fallback?: number }} [opts]
 */
export function nearestSpiralMinute(x, y, { pt = null, min = 0, max = 0, step = 5, fallback = min } = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || typeof pt !== "function" || !(max >= min)) {
    return fallback;
  }
  const s = Math.max(1, Math.round(step) || 5);
  let best = fallback;
  let bestDist = Infinity;
  const testCandidate = (tm) => {
    const [px, py] = pt(tm);
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = tm;
    }
  };
  testCandidate(min);
  const firstStep = Math.ceil(min / s) * s;
  const lastStep = Math.floor(max / s) * s;
  for (let tm = firstStep; tm <= lastStep; tm += s) {
    testCandidate(tm);
  }
  if (max !== min) testCandidate(max);
  return best;
}

/**
 * Suggest a default `[start, end]` range inside a spiral slot or gap around `clickedMin`.
 * Short intervals (`<= preferFullMax`) default to the whole block; longer intervals center/start near `clickedMin`.
 * @param {number} slotStart
 * @param {number} slotEnd
 * @param {number | null} clickedMin
 * @param {{ defaultDur?: number, snap?: number, preferFullMax?: number }} [opts]
 */
export function suggestSlotRange(slotStart, slotEnd, clickedMin, { defaultDur = 30, snap = 5, preferFullMax = 60 } = {}) {
  const s = Math.round(slotStart);
  const e = Math.round(slotEnd);
  const wantFallback = Math.max(5, Math.round(defaultDur) || 30);
  if (!(e > s)) return { start: s, end: s + wantFallback };
  const span = e - s;
  if (span <= preferFullMax) return { start: s, end: e };
  const want = Math.min(span, wantFallback);
  const snapUnit = Math.max(1, Math.round(snap) || 5);
  const baseStart = Number.isFinite(clickedMin) ? Math.round(clickedMin / snapUnit) * snapUnit : s;
  const start = Math.max(s, Math.min(e - want, baseStart));
  const end = Math.min(e, start + want);
  return { start, end };
}

export const SPIRAL_LANES = [0, 4, -4, 7.5, -7.5, 10.5];

export function spiralSegmentPath(a, b, laneOffset, rad, arc) {
  const k = 2 * Math.PI * rad((a + b) / 2) / 720;
  const gap = (b - a) * k > 6 ? 0.8 / k : 0;
  return arc(a + gap, b - gap, laneOffset);
}

export function spiralTaskSpans(items, plan, orphans, playing = false) {
  return [
    ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
    ...items.filter((i) => isCountedDoneTask(i)).flatMap((t) => (playing ? (t._fullSegments || t.segments || []) : (t.segments || []))),
    ...plan.queue.flatMap((t) => t.segments || []),
    ...plan.suspended.flatMap((t) => t.worked || []),
    ...orphans.flatMap((o) => o.segs || []),
    ...items.filter((i) => i.kind === "log").map((l) => [l.start, l.start]),
  ];
}

export function forEachSpiralSegment(items, plan, orphans, { hideDone, playing, now, dayRel }, drawSeg) {
  const isRev = (item) => getHooks().extraReviewParser?.(item) || false;
  const shallowTop = (arr) => [...arr].sort((a, b) => (b.indent || 0) - (a.indent || 0));
  const queueSorted = shallowTop(plan.queue);
  const altTasks = new Set(plan.queue.filter((t) => t.segments.length > t.workedN).sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]).filter((_, idx) => idx % 2 === 1));
  const altEvents = new Set(items.filter((i) => i.kind === "event" && i.state !== "done" && !i.cal).sort((a, b) => a.start - b.start).filter((_, idx) => idx % 2 === 1));
  for (const o of orphans) for (const [a, b] of o.segs) drawSeg(a, b, "naut-task naut-worked", o);
  for (const t of shallowTop(plan.suspended)) for (const [a, b] of t.worked || []) drawSeg(a, b, "naut-task naut-worked", t);
  if (!hideDone) {
    for (const t of shallowTop(items.filter((i) => isCountedDoneTask(i)))) {
      const segs = playing ? (t._fullSegments || t.segments || []) : (t.segments || []);
      for (const [a, b] of segs) {
        const b1 = playing ? Math.min(b, now) : b;
        if (b1 > a) drawSeg(a, b1, isRev(t) ? "naut-done naut-review" : t.game ? "naut-done naut-game-seg" : t.mainA ? "naut-done naut-main-done" : "naut-done", t);
      }
    }
  }
  for (const t of queueSorted) t.segments.forEach(([a, b], i) => {
    if (i < t.workedN) drawSeg(a, b, (t.main ? "naut-main" : t.prio ? "naut-prio" : "naut-task") + " naut-worked", t);
  });
  const evs = shallowTop(items.filter((i) => i.kind === "event"));
  if (!hideDone) for (const e of evs) if (e.state === "done") drawSeg(e.start, e.end, "naut-event naut-done-event", e);
  for (const e of evs) if (e.state !== "done") {
    const expCls = dayRel === 0 && e.end <= now ? " naut-expired-event" : "";
    const altCls = altEvents.has(e) ? " naut-alt" : "";
    drawSeg(e.start, e.end, (e.prio ? "naut-prio" : "naut-event") + expCls + altCls, e);
  }
  for (const t of queueSorted) t.segments.forEach(([a, b], i) => {
    if (i >= t.workedN) drawSeg(a, b, (t.main ? "naut-main" : t.prio ? "naut-prio" : "naut-task") + (t.doing && dayRel === 0 ? " naut-live" : "") + (altTasks.has(t) ? " naut-alt" : ""), t);
  });
}

export const SPIRAL_25D_PITCH = 0.68;
export const SPIRAL_25D_MAX_Z = 44;
export const SPIRAL_25D_PITCH_HIGH = 0.84;
export const SPIRAL_25D_MAX_Z_HIGH = 34;
export const SPIRAL_25D_REF_PEAK = 4.0;
export const SPIRAL_25D_ZOOM_MIN = 1.0;
export const SPIRAL_25D_ZOOM_MAX = 6.0;

/**
 * Clamp 2.5D turntable camera (`yaw` wrapped to `[-pi, pi]`, `zoom` & pan clamped to safe bounds)
 * while keeping the upright center Z-axis fixed at `(c, c)` when unpanned.
 * @param {{ yaw?: number, zoom?: number, panX?: number, panY?: number }} [cam]
 * @returns {{ yaw: number, zoom: number, panX: number, panY: number }}
 */
export function clampSpiral25dCam(cam = {}) {
  return clampTurntable25dCam(cam, { zoomMin: SPIRAL_25D_ZOOM_MIN, zoomMax: SPIRAL_25D_ZOOM_MAX, panScale: 145 });
}

/**
 * Project a point `(x, y, z)` onto the upright 2.5D isometric spiral plane, rotating around
 * fixed center `(c, c)` by `yaw` and scaling cleanly by `zoom`.
 * @param {number} x
 * @param {number} y
 * @param {number} [z=0]
 * @param {{ c?: number, pitch?: number, yaw?: number, zoom?: number }} [opts]
 * @returns {[number, number]}
 */
export function projectSpiral25d(x, y, z = 0, { c = 160, pitch = SPIRAL_25D_PITCH, yaw = 0, zoom = 1 } = {}) {
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safeZoom = Number.isFinite(zoom) ? zoom : 1;
  if (!safeYaw && safeZoom === 1) return [x, c + (y - c) * pitch - z];
  const cosY = Math.cos(safeYaw);
  const sinY = Math.sin(safeYaw);
  const dx = x - c;
  const dy = y - c;
  const rx = dx * cosY - dy * sinY;
  const ry = dx * sinY + dy * cosY;
  return [c + rx * safeZoom, c + (ry * pitch - z) * safeZoom];
}

/**
 * Exact closed-form ground-plane (`z = 0`) inverse projection for pointer hit-testing under any `yaw` & `zoom`.
 * @param {number} px
 * @param {number} py
 * @param {{ c?: number, pitch?: number, yaw?: number, zoom?: number }} [opts]
 * @returns {[number, number]}
 */
export function unprojectSpiral25d(px, py, { c = 160, pitch = SPIRAL_25D_PITCH, yaw = 0, zoom = 1 } = {}) {
  const safePitch = Math.abs(pitch) > 1e-4 ? pitch : SPIRAL_25D_PITCH;
  const safeZoom = Math.abs(zoom) > 1e-4 ? zoom : 1;
  const rx = (px - c) / safeZoom;
  const ry = (py - c) / (safeZoom * safePitch);
  if (!yaw) return [c + rx, c + ry];
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  return [c + rx * cosY + ry * sinY, c - rx * sinY + ry * cosY];
}

/**
 * Sample minute-by-minute real workload across `[S, E]` so 2.5D columns show height variation
 * both between segments and within a single segment as concurrent effort/AI/pomodoro density changes.
 * @param {Record<string, any>} [opts]
 */
export function buildSpiralWorkloadProfile({
  S = 0,
  E = 0,
  items = [],
  plan = null,
  orphans = [],
  aiDay = null,
  aiPulses = null,
  notePulses = [],
  pomoRanges = [],
  reviewArcs = [],
  now = 0,
  dayRel = 0,
  playing = false,
  step = 2,
  refPeak = SPIRAL_25D_REF_PEAK,
} = {}) {
  const safeStep = Math.max(1, Number(step) || 2);
  const emptyMoment = (t = S) => ({
    minute: Math.round(t),
    load: 0,
    human: false,
    aiSessions: 0,
    aiTok: 0,
    pomo: false,
    log: false,
    review: false,
    notes: 0,
  });
  if (!(E > S)) {
    return {
      S,
      E,
      step: safeStep,
      raw: [0, 0],
      dayPeak: refPeak,
      scalePeak: refPeak,
      loadAt: () => 0,
      heightForLoad: () => 0,
      heightAt: () => 0,
      describeAt: (t) => emptyMoment(t),
    };
  }
  const nBins = Math.max(2, Math.ceil((E - S) / safeStep) + 1);
  const raw = new Float64Array(nBins);
  const humanBins = new Uint8Array(nBins);
  const aiSessBins = new Uint16Array(nBins);
  const aiTokBins = new Float64Array(nBins);
  const pomoBins = new Uint8Array(nBins);
  const logBins = new Uint8Array(nBins);
  const reviewBins = new Uint8Array(nBins);
  const noteBins = new Uint16Array(nBins);

  const binRange = (a, b) => {
    const ca = Math.max(S, a);
    const cb = Math.min(E, b);
    if (!(cb > ca)) return null;
    const i0 = Math.max(0, Math.floor((ca - S) / safeStep));
    const i1 = Math.max(i0, Math.min(nBins - 1, Math.floor((cb - 1e-6 - S) / safeStep)));
    return [i0, i1];
  };

  const addSpan = (a, b, val, flagArr = null) => {
    if (!Number.isFinite(a) || !Number.isFinite(b)) return;
    const rg = binRange(a, b);
    if (!rg) return;
    for (let i = rg[0]; i <= rg[1]; i++) {
      if (val > 0) raw[i] += val;
      if (flagArr) flagArr[i] = 1;
    }
  };

  for (const item of items || []) {
    if (!item) continue;
    if (isCountedDoneTask(item) && !item.game) {
      const segs = playing ? (item._fullSegments || item.segments || []) : (item.segments || []);
      const clipEnd = (b) => (playing ? Math.min(b, now) : b);
      const humanSegs = /** @type {any} */ (item.clock)?.humanSegs;
      const taskRec = /** @type {any} */ (item);
      const prioBoost = isMainItem(taskRec) || taskRec.prio ? 0.2 : 0;
      if (item.auto) {
        for (const [a, b] of segs) addSpan(a, clipEnd(b), 0.25);
      } else if (Array.isArray(humanSegs) && humanSegs.length) {
        for (const [a, b] of segs) addSpan(a, clipEnd(b), 0.35);
        for (const [a, b] of humanSegs) addSpan(a, clipEnd(b), 0.65 + prioBoost, humanBins);
      } else {
        for (const [a, b] of segs) addSpan(a, clipEnd(b), 1.0 + prioBoost, humanBins);
      }
      if ((item.indent || 0) > 0 && Number.isFinite(item.doneAt) && (!playing || item.doneAt <= now)) {
        const lo = Math.max(0, Math.floor((Math.max(S, item.doneAt - 15) - S) / safeStep));
        const hi = Math.min(nBins - 1, Math.ceil((Math.min(E, item.doneAt + 15) - S) / safeStep));
        for (let i = lo; i <= hi; i++) {
          const tm = S + i * safeStep;
          const d = (tm - item.doneAt) / 6;
          if (Math.abs(tm - item.doneAt) <= 15) {
            raw[i] += 0.65 * Math.exp(-(d * d));
            if (Math.abs(tm - item.doneAt) <= 6) humanBins[i] = 1;
          }
        }
      }
    } else if (item.kind === "event" && (item.state === "done" || dayRel < 0 || (dayRel === 0 && item.start < now))) {
      const endT = item.state === "done" || dayRel < 0 ? item.end : Math.min(item.end, now);
      addSpan(item.start, endT, 0.45, humanBins);
    } else if (item.kind === "log" && (!playing || item.start <= now)) {
      const lo = Math.max(0, Math.floor((Math.max(S, item.start - 18) - S) / safeStep));
      const hi = Math.min(nBins - 1, Math.ceil((Math.min(E, item.start + 18) - S) / safeStep));
      for (let i = lo; i <= hi; i++) {
        const tm = S + i * safeStep;
        const d = (tm - item.start) / 6;
        if (Math.abs(tm - item.start) <= 18) {
          raw[i] += 0.75 * Math.exp(-(d * d));
          if (Math.abs(tm - item.start) <= 8) logBins[i] = 1;
        }
      }
    }
  }

  for (const tk of plan?.queue || []) {
    if (!tk || tk.game) continue;
    const workedN = Math.max(0, Number(tk.workedN) || 0);
    const val = tk.auto ? 0.25 : (1.0 + (tk.main || tk.prio ? 0.2 : 0));
    for (let i = 0; i < workedN && i < (tk.segments || []).length; i++) {
      const [a, b] = tk.segments[i];
      addSpan(a, b, val, tk.auto ? null : humanBins);
    }
  }
  for (const tk of plan?.suspended || []) {
    if (!tk || tk.game) continue;
    for (const [a, b] of tk.worked || []) addSpan(a, b, 1.0, humanBins);
  }
  for (const o of orphans || []) {
    if (o.continuationSid) continue; // Already included in the AI activity layer.
    for (const [a, b] of o?.segs || []) addSpan(a, b, 1.0, humanBins);
  }

  if (Array.isArray(notePulses) && notePulses.length) {
    const noteRaw = new Float64Array(nBins);
    for (const nt of notePulses) {
      if (!Number.isFinite(nt) || (playing && nt > now)) continue;
      if (nt < S - 18 || nt > E + 18) continue;
      const lo = Math.max(0, Math.floor((Math.max(S, nt - 18) - S) / safeStep));
      const hi = Math.min(nBins - 1, Math.ceil((Math.min(E, nt + 18) - S) / safeStep));
      for (let i = lo; i <= hi; i++) {
        const tm = S + i * safeStep;
        const d = (tm - nt) / 7;
        if (Math.abs(tm - nt) <= 18) noteRaw[i] += 0.42 * Math.exp(-(d * d));
        if (Math.abs(tm - nt) <= 9) noteBins[i] += 1;
      }
    }
    for (let i = 0; i < nBins; i++) {
      if (noteRaw[i] > 0) raw[i] += Math.min(1.25, noteRaw[i]);
    }
  }

  const pulses = Array.isArray(aiPulses) && aiPulses.length
    ? aiPulses
    : (Array.isArray(aiDay?.pulses) && aiDay.pulses.length ? aiDay.pulses : []);
  if (Array.isArray(aiDay?.list) && aiDay.list.length) {
    for (const s of aiDay.list) {
      const sessTok = (s.out || 0) + (s.fresh || 0) * 0.25;
      const rate = sessTok / Math.max(1, s.min || 1);
      const weight = pulses.length ? 0.55 : (0.85 + Math.min(0.85, Math.log10(1 + rate / 50) * 0.45));
      for (const [sa, sb] of s.segs || []) {
        const rg = binRange(sa, playing ? Math.min(sb, now) : sb);
        if (!rg) continue;
        for (let i = rg[0]; i <= rg[1]; i++) {
          raw[i] += weight;
          aiSessBins[i] += 1;
          if (!pulses.length && sessTok > 0) aiTokBins[i] += rate * safeStep;
        }
      }
    }
  } else if (Array.isArray(aiDay?.segs)) {
    for (const [sa, sb] of aiDay.segs) {
      const rg = binRange(sa, playing ? Math.min(sb, now) : sb);
      if (!rg) continue;
      const weight = pulses.length ? 0.55 : 0.9;
      for (let i = rg[0]; i <= rg[1]; i++) {
        raw[i] += weight;
        aiSessBins[i] += 1;
      }
    }
  }
  for (const p of pulses) {
    const [bMin, tok = 0, calls = 0] = p || [];
    if (!Number.isFinite(bMin)) continue;
    const endB = playing ? Math.min(bMin + 5, now) : bMin + 5;
    const rg = binRange(bMin, endB);
    if (!rg) continue;
    const pulseW = Math.min(1.65, Math.log10(1 + Math.max(0, tok) / 150) * 0.55 + Math.min(0.6, Math.max(0, calls) * 0.14));
    for (let i = rg[0]; i <= rg[1]; i++) {
      raw[i] += pulseW;
      aiTokBins[i] += tok;
      if (!aiSessBins[i]) aiSessBins[i] = 1;
    }
  }

  for (const [pa, pb] of pomoRanges || []) addSpan(pa, pb, 0.9, pomoBins);
  for (const [ra, rb] of reviewArcs || []) addSpan(ra, rb, 0.7, reviewBins);

  let maxRaw = 0;
  for (let i = 0; i < nBins; i++) if (raw[i] > maxRaw) maxRaw = raw[i];
  const scalePeak = maxRaw <= refPeak ? refPeak : refPeak + (maxRaw - refPeak) * 0.75;
  const invStep = 1 / safeStep;
  const invScalePeak = 1 / scalePeak;
  const maxBin = nBins - 1;

  const loadAt = (t) => {
    const tn = typeof t === "number" ? (t === t ? t : S) : (Number(t) || S);
    const ct = tn < S ? S : tn > E ? E : tn;
    const u = (ct - S) * invStep;
    const i0 = u | 0;
    const ci0 = i0 < 0 ? 0 : i0 > maxBin ? maxBin : i0;
    const ci1 = ci0 < maxBin ? ci0 + 1 : maxBin;
    const frac = u - ci0;
    return raw[ci0] + (raw[ci1] - raw[ci0]) * frac;
  };

  const heightForLoad = (load, { maxZ = SPIRAL_25D_MAX_Z, minActiveZ = 3.5 } = {}) => {
    if (!(load > 0.001)) return 0;
    const h = maxZ * ((load * invScalePeak) ** 0.82);
    return h < minActiveZ ? minActiveZ : h > maxZ ? maxZ : h;
  };

  const heightAtFast = (t, maxZ = SPIRAL_25D_MAX_Z) => {
    const load = loadAt(t);
    if (!(load > 0.001)) return 0;
    const h = maxZ * ((load * invScalePeak) ** 0.82);
    return h < 3.5 ? 3.5 : h > maxZ ? maxZ : h;
  };

  const heightAt = (t, opts = {}) => heightForLoad(loadAt(t), opts);

  const describeAtFast = (t) => {
    const tn = typeof t === "number" ? (t === t ? t : S) : (Number(t) || S);
    const ct = tn < S ? S : tn > E ? E : tn;
    const rIdx = Math.round((ct - S) * invStep);
    const idx = rIdx < 0 ? 0 : rIdx > maxBin ? maxBin : rIdx;
    return {
      minute: Math.round(ct),
      load: loadAt(ct),
      human: humanBins[idx] > 0,
      aiSessions: aiSessBins[idx],
      aiTok: Math.round(aiTokBins[idx]),
      pomo: pomoBins[idx] > 0,
      log: logBins[idx] > 0,
      review: reviewBins[idx] > 0,
      notes: noteBins[idx],
    };
  };

  const describeAt = (t) => describeAtFast(t);

  const profileObj = { S, E, step: safeStep, raw: [...raw], dayPeak: scalePeak, scalePeak, loadAt, heightForLoad, heightAt, describeAt };
  PROJ_FAST.workloadMeta.set(profileObj, { heightAtFast, describeAtFast });
  return profileObj;
}

/**
 * Partition overlapping 2.5D segments into non-floating vertical Z-stack runs.
 * @param {Array<{ a: number, b: number, extruded?: boolean, activeEnd?: number, item?: any }>} rawSegs
 * @param {{ geom?: any, workload?: any, maxZ?: number }} [opts]
 */
export function buildSpiral25dStack(rawSegs = [], { geom = null, workload = null, maxZ = SPIRAL_25D_MAX_Z } = {}) {
  const empty = { runsFor: () => null, topAt: () => 0 };
  if (!geom || !workload || !Array.isArray(rawSegs) || !rawSegs.length) return empty;
  const minS = workload.S ?? -Infinity;
  const maxE = workload.E ?? Infinity;

  const entries = [];
  for (let idx = 0; idx < rawSegs.length; idx++) {
    const seg = rawSegs[idx];
    if (!seg?.extruded || !(seg.b > seg.a)) continue;
    const [sa, sb] = trim25dSpan(seg.a, seg.b, geom, minS, maxE);
    const actB = Math.min(sb, seg.activeEnd ?? seg.b);
    if (!(actB > sa)) continue;
    entries.push({ idx, item: seg.item, sa, sb, actB, trailingFlat: sb > actB + 1e-3 ? [actB, sb] : null });
  }
  if (!entries.length) return empty;
  const { byIdx } = partitionStackedRuns(entries);
  const wlFast = PROJ_FAST.workloadMeta.get(workload);

  return {
    runsFor: (idx) => {
      const ent = byIdx.get(idx);
      return ent ? { subRuns: ent.subRuns, trailingFlat: ent.trailingFlat } : null;
    },
    topAt: (idx, t) => {
      const ent = byIdx.get(idx);
      if (!ent || !ent.subRuns.length) return 0;
      const runs = ent.subRuns;
      const ct = Math.max(ent.sa, Math.min(ent.actB, Number(t) || ent.sa));
      let lo = 0, hi = runs.length - 1;
      let run = runs[hi];
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        const sr = runs[mid];
        if (ct < sr.u0 - 1e-4) hi = mid - 1;
        else if (ct > sr.u1 + 1e-4) lo = mid + 1;
        else { run = sr; break; }
      }
      const h = wlFast ? wlFast.heightAtFast(ct, maxZ) : workload.heightAt(ct, { maxZ });
      return h * (run.fracTop !== undefined ? run.fracTop : run.fracAt(ct).fracTop);
    },
  };
}

/**
 * Build back-to-front sortable 2.5D ribbon/extruded-prism slices along a spiral segment `[start, end]`.
 * @param {Record<string, any>} [opts]
 */
export function buildSpiral25dSlices(opts = {}) {
  const skeleton = buildSpiral25dSliceSkeleton(opts);
  return projectSpiral25dSlices(skeleton, {
    c: opts.c ?? 160,
    pitch: opts.pitch ?? SPIRAL_25D_PITCH,
    yaw: opts.yaw ?? 0,
    zoom: opts.zoom ?? 1,
  });
}

/**
 * Build hour tick positions, outer labels, and track notches across `[tStart, tEnd]`.
 * @param {{ tStart: number, tEnd: number, S1: number, E1: number, pt: (t: number, dr?: number) => number[], depth25d?: boolean, metrics2d?: any, delayMs?: (t: number) => number }} opts
 */
export function buildSpiralTicks({
  tStart,
  tEnd,
  S1,
  E1,
  pt,
  depth25d = false,
  metrics2d = null,
  delayMs = () => 0,
}) {
  const out = [];
  for (let h = Math.ceil(tStart / 60); h <= tEnd / 60; h++) {
    const minute = h * 60;
    const tickDr = depth25d
      ? 18.5
      : (metrics2d ? (minute - tStart < 720 ? metrics2d.outerTickDr : metrics2d.innerTickDr) : 16);
    const [x, y] = pt(minute, tickDr);
    let notch = null;
    if (minute > S1 && minute < E1 && minute > tStart && minute < tEnd) {
      const nh = metrics2d ? metrics2d.mainHalfW : 8.5;
      const [x1, y1] = pt(minute, -nh);
      const [x2, y2] = pt(minute, nh);
      notch = { x1: +x1.toFixed(2), y1: +y1.toFixed(2), x2: +x2.toFixed(2), y2: +y2.toFixed(2) };
    }
    out.push({ hour: h, displayHour: h % 24, minute, x, y, notch, delayMs: delayMs(minute) });
  }
  return out;
}

/**
 * Coalesce adjacent spiral segments (gap `<= 15m`) for one item and pick its dominant anchor span.
 * @param {Array<{ a: number, b: number, laneOff: number, labelDr?: number, extruded?: boolean, activeEnd?: number, segIdx: number }>} rawRecs
 */
export function mergeSpiralLabelSegments(rawRecs) {
  const sorted = [...rawRecs].sort((x, y) => x.a - y.a);
  const merged = [];
  for (const r of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && r.a - prev.b <= 15) {
      if ((r.b - r.a) > (prev.maxSpan || 0)) {
        prev.maxSpan = r.b - r.a;
        prev.segIdx = r.segIdx;
        prev.laneOff = r.laneOff;
        prev.labelDr = r.labelDr;
      }
      prev.b = Math.max(prev.b, r.b);
      prev.extruded = prev.extruded || r.extruded;
      prev.activeEnd = Math.max(prev.activeEnd ?? prev.b, r.activeEnd ?? r.b);
    } else {
      merged.push({
        a: r.a,
        b: r.b,
        laneOff: r.laneOff,
        labelDr: r.labelDr,
        extruded: r.extruded,
        activeEnd: r.activeEnd,
        segIdx: r.segIdx,
        maxSpan: r.b - r.a,
      });
    }
  }
  let best = merged[0];
  let spanSum = 0;
  for (const m of merged) {
    spanSum += Math.max(1, m.b - m.a);
    if ((m.b - m.a) > (best.b - best.a)) best = m;
  }
  return { best, spanSum };
}
