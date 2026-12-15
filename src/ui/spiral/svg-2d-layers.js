import { svgEl } from "../dom-helpers.js";
import { resolveToneAttr, toneAttrFromClass } from "../theme-tokens.js";

/**
 * Render the main spiral track, off-hours guide arcs, and hourly notch ticks.
 * @returns {{ mainTrackEl: SVGPathElement | null }}
 */
export function renderSpiralBaseTracks({ parent, tracks, ticks, pathLength = false, late = null }) {
  if (Number.isFinite(tracks?.trackWidth) && parent?.style?.setProperty) {
    parent.style.setProperty("--naut-track-w", `${tracks.trackWidth}px`);
    parent.style.setProperty("--naut-track-hw", `${(tracks.trackWidth + 3.5).toFixed(2)}px`);
  }
  const mainAttrs = { d: tracks.mainPath, class: "naut-track" };
  if (pathLength) mainAttrs.pathLength = 1;
  const mainTrackEl = tracks?.mainPath ? svgEl("path", mainAttrs, parent) : null;
  if (tracks?.offBeforePath) svgEl("path", { d: tracks.offBeforePath, class: "naut-off" }, parent);
  if (tracks?.offAfterPath) svgEl("path", { d: tracks.offAfterPath, class: "naut-off" }, parent);
  for (const tk of ticks || []) {
    if (!tk.notch) continue;
    const tick = svgEl("line", {
      x1: tk.notch.x1,
      y1: tk.notch.y1,
      x2: tk.notch.x2,
      y2: tk.notch.y2,
      class: "naut-hour-tick",
    }, parent);
    if (late) late(tick, tk.minute);
  }
  return { mainTrackEl };
}

/**
 * Render the dial's numeric hour labels around the spiral track.
 */
export function renderSpiralHourLabels({ parent, ticks, late = null }) {
  for (const tk of ticks || []) {
    const tx = svgEl("text", { x: tk.x, y: tk.y, class: "naut-hour" }, parent);
    if (late) late(tx, tk.minute);
    tx.textContent = String(tk.displayHour);
  }
}

/**
 * Render unrecorded gap hatches (`naut-gap`) and available free slots (`naut-slot`).
 */
export function renderSpiralGapsAndSlots({ parent, gaps = [], slots = [], hatchId = null, onGap = null, onSlot = null }) {
  if (hatchId) {
    for (const g of gaps || []) {
      const el = svgEl("path", { d: g.d, class: "naut-gap", stroke: `url(#${hatchId})` }, parent);
      onGap?.(el, g);
    }
  }
  for (const sl of slots || []) {
    const el = svgEl("path", { d: sl.d, class: "naut-slot" + (sl.isNow ? " is-now" : "") }, parent);
    onSlot?.(el, sl);
  }
}

/**
 * Render inner companion tracks (AI agent arcs with live pulses, game sessions, and card reviews).
 */
export function renderSpiralInnerTracks({
  parent,
  agentTrack = null,
  gameTrack = null,
  reviewTrack = null,
  agGradId = null,
  pathLength = false,
  late = null,
  onAgentArc = null,
  onGame = null,
  onReview = null,
}) {
  if (Number.isFinite(agentTrack?.strokeWidth) && parent?.style?.setProperty) {
    parent.style.setProperty("--naut-ai-w", `${agentTrack.strokeWidth}px`);
  }

  for (const arcData of agentTrack?.arcs || []) {
    const agentCls = arcData.knownAgent ? ` naut-by-${arcData.agentKey}` : "";
    const visAttrs = { d: arcData.d, class: `naut-ai${agentCls}${arcData.isLive ? " is-live" : ""}` };
    if (pathLength) visAttrs.pathLength = 1;
    const vis = svgEl("path", visAttrs, parent);
    if (late) late(vis, arcData.start);
    if (arcData.useAntigravityGradient && agGradId) vis.style.stroke = `url(#${agGradId})`;
    else if (!arcData.knownAgent && arcData.agentColor) vis.style.stroke = arcData.agentColor;
    if (arcData.isLive) {
      const flowAttrs = { d: arcData.d, class: `naut-ai-flow${agentCls}` };
      if (pathLength) flowAttrs.pathLength = 1;
      const flow = svgEl("path", flowAttrs, parent);
      if (arcData.useAntigravityGradient && agGradId) flow.style.stroke = `url(#${agGradId})`;
      else if (!arcData.knownAgent && arcData.agentColor) flow.style.stroke = arcData.agentColor;
      if (arcData.headPt) {
        const halo = svgEl("circle", {
          cx: arcData.headPt.x,
          cy: arcData.headPt.y,
          r: 2.2,
          class: `naut-ai-live-halo${agentCls}`,
        }, parent);
        const dot = svgEl("circle", {
          cx: arcData.headPt.x,
          cy: arcData.headPt.y,
          r: 2.1,
          class: `naut-ai-live-dot${agentCls}`,
        }, parent);
        if (!arcData.knownAgent && arcData.agentColor) {
          halo.style.fill = arcData.agentColor;
          dot.style.fill = arcData.agentColor;
        }
      }
    }
    onAgentArc?.({ vis, arcData });
  }

  for (const gm of gameTrack || []) {
    const attrs = { d: gm.d, class: "naut-game" };
    if (pathLength) attrs.pathLength = 1;
    const vis = svgEl("path", attrs, parent);
    if (late) late(vis, gm.start);
    onGame?.(vis, gm);
  }

  for (const rv of reviewTrack?.arcs || []) {
    const attrs = { d: rv.d, class: "naut-rev" };
    if (pathLength) attrs.pathLength = 1;
    const vis = svgEl("path", attrs, parent);
    if (late) late(vis, rv.start);
    onReview?.(vis, rv);
  }
}

/**
 * Render 2D spiral task/event segments as ordered closed annular ribbons (`streams -> contours -> main`)
 * with graceful fallback for legacy stroke segments.
 */
export function renderSpiral2dSegments({ parent, segments, dotPatId = null, pathLength = false, late = null, onSegment = null }) {
  const hasRibbons = (segments || []).some((seg) => Array.isArray(seg.slices2d) && seg.slices2d.length > 0);
  if (!hasRibbons) {
    for (const seg of segments || []) {
      const segAttrs = { d: seg.d, class: seg.fullClass };
      const tone = resolveToneAttr(seg.fullClass, { allowDoneTone: true });
      if (tone) segAttrs["data-naut-tone"] = tone;
      if (pathLength) segAttrs.pathLength = 1;
      const el = svgEl("path", segAttrs, parent);
      if (late) late(el, seg.start);
      if (seg.calColor) el.style.stroke = seg.calColor;
      if (seg.strokeWidth != null) {
        el.style.setProperty("--naut-seg-w", `${seg.strokeWidth}px`);
        if (seg.hoverStrokeWidth != null) el.style.setProperty("--naut-seg-hw", `${seg.hoverStrokeWidth}px`);
      }
      if (seg.hasProgressDots && dotPatId) {
        const dots = svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, parent);
        if (seg.dotStrokeWidth != null) dots.style.setProperty("--naut-seg-dw", `${seg.dotStrokeWidth}px`);
      }
      onSegment?.(el, seg);
    }
    return;
  }

  const streamsG = svgEl("g", { class: "naut-2d-streams" }, parent);
  const contoursG = svgEl("g", { class: "naut-2d-contours" }, parent);
  const mainG = svgEl("g", { class: "naut-2d-main" }, parent);
  const contourQueue = [];

  for (const seg of segments || []) {
    if (!Array.isArray(seg.slices2d) || !seg.slices2d.length) {
      if (!seg.d) continue;
      const fallbackAttrs = { d: seg.d, class: seg.fullClass };
      const tone = resolveToneAttr(seg.fullClass, { allowDoneTone: true });
      if (tone) fallbackAttrs["data-naut-tone"] = tone;
      if (pathLength) fallbackAttrs.pathLength = 1;
      const el = svgEl("path", fallbackAttrs, mainG);
      if (late) late(el, seg.start);
      if (seg.calColor) el.style.stroke = seg.calColor;
      onSegment?.(el, seg, null);
      continue;
    }

    let hasMainSlice = false;
    for (const sl of seg.slices2d) {
      if (sl.kind === "contour") {
        contourQueue.push({ seg, sl });
        continue;
      }
      const isStream = sl.kind === "stream";
      if (!isStream) hasMainSlice = true;
      const targetG = isStream ? streamsG : mainG;
      const cls = `${seg.fullClass} is-ribbon ${isStream ? "is-stream" : "is-main-band"}`;
      const slTone = resolveToneAttr(cls, { allowDoneTone: true });
      const el = svgEl("path", { d: sl.d, class: cls, ...(slTone ? { "data-naut-tone": slTone } : {}) }, targetG);
      if (late) late(el, sl.start);
      if (seg.calColor) el.style?.setProperty?.("--naut-tone", seg.calColor);
      onSegment?.(el, seg, sl);
    }

    if (seg.streamDots?.length) {
      const dotTone = resolveToneAttr(`${seg.cls}${seg.kwCls}`, { allowDoneTone: true });
      for (const pt of seg.streamDots) {
        const dot = svgEl("circle", {
          cx: pt.x,
          cy: pt.y,
          r: 1.5,
          class: `naut-stream-dot ${seg.cls}${seg.kwCls}`,
          ...(dotTone ? { "data-naut-tone": dotTone } : {}),
        }, streamsG);
        if (seg.calColor) dot.style?.setProperty?.("--naut-tone", seg.calColor);
      }
    }

    if (hasMainSlice && seg.hasProgressDots && dotPatId && seg.d) {
      const dots = svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, mainG);
      const dw = Math.max(4, (seg.trackWidth || 14.5) - 3).toFixed(2);
      dots.style?.setProperty?.("--naut-seg-dw", `${dw}px`);
    }
  }

  contourQueue.sort((a, b) => (b.sl.level - a.sl.level) || (a.sl.start - b.sl.start));
  for (const { seg, sl } of contourQueue) {
    const cTone = resolveToneAttr(seg.fullClass, { allowDoneTone: true });
    const el = svgEl("path", {
      d: sl.d,
      class: `${seg.fullClass} is-ribbon is-contour is-contour-${sl.level}`,
      ...(cTone ? { "data-naut-tone": cTone } : {}),
    }, contoursG);
    if (late) late(el, sl.start);
    if (seg.calColor) el.style?.setProperty?.("--naut-tone", seg.calColor);
    onSegment?.(el, seg, sl);
  }
}

/**
 * Render docked pill badges for sparse pre-start or post-end folded intervals.
 */
export function renderSpiralOverflowBadges({ parent, tracks, late = null, onBadge = null }) {
  const badges = [tracks?.overflowBefore, tracks?.overflowAfter].filter(Boolean);
  for (const badge of badges) {
    const bTone = toneAttrFromClass(badge.toneCls);
    const g = svgEl("g", {
      class: `naut-overflow-badge ${badge.toneCls || ""}`,
      ...(bTone ? { "data-naut-tone": bTone } : {}),
    }, parent);
    if (badge.color) g.style?.setProperty?.("--naut-tone", badge.color);
    if (late) late(g, badge.range?.[0] ?? 0);
    svgEl("line", {
      x1: badge.anchorX,
      y1: badge.anchorY,
      x2: badge.endX,
      y2: badge.endY,
      class: "naut-overflow-line",
    }, g);
    svgEl("rect", {
      x: badge.x,
      y: badge.y,
      width: badge.w,
      height: badge.h,
      rx: "9",
      class: "naut-overflow-pill",
    }, g);
    svgEl("circle", {
      cx: (badge.x + 8).toFixed(1),
      cy: (badge.y + badge.h / 2).toFixed(1),
      r: "2.4",
      class: "naut-overflow-dot",
    }, g);
    const tx = svgEl("text", {
      x: (badge.x + 14).toFixed(1),
      y: (badge.y + badge.h / 2).toFixed(1),
      class: "naut-overflow-text",
    }, g);
    tx.textContent = badge.label;
    onBadge?.(g, badge);
  }
}

/**
 * Render manual log dots, historical Pomodoro arcs, and the active Pomodoro ring indicator.
 */
export function renderSpiralLogsAndPomo({
  parent,
  logs,
  pomodoro,
  pathLength = false,
  late = null,
  onLog = null,
  onPomoHist = null,
  onPomoActive = null,
}) {
  for (const l of logs || []) {
    const cir = svgEl("circle", { cx: l.x, cy: l.y, r: 2.6, class: "naut-log" }, parent);
    if (late) late(cir, l.start);
    onLog?.(cir, l);
  }

  for (const ph of pomodoro?.history || []) {
    const attrs = { d: ph.d, class: "naut-pomo-hist" };
    if (pathLength) attrs.pathLength = 1;
    const vis = svgEl("path", attrs, parent);
    if (late) late(vis, ph.start);
    onPomoHist?.(vis, ph);
  }

  const pa = pomodoro?.active;
  if (!pa) return;
  if (pa.elapsedD) {
    const vis = svgEl("path", { d: pa.elapsedD, class: "naut-pomo-elapsed" }, parent);
    onPomoActive?.({ kind: "elapsed", vis, el: vis, pa });
  }
  if (pa.reservedD) {
    const vis = svgEl("path", { d: pa.reservedD, class: "naut-pomo-plan" }, parent);
    onPomoActive?.({ kind: "reserved", vis, el: vis, pa });
  }
  if (pa.nowDot) {
    svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.5, class: "naut-pomo-now-halo" }, parent);
    svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.2, class: "naut-pomo-now-dot" }, parent);
  }
  if (pa.endDot) {
    const dot = svgEl("circle", { cx: pa.endDot.cx, cy: pa.endDot.cy, r: 2.8, class: "naut-pomo-end-dot" }, parent);
    onPomoActive?.({ kind: "endDot", vis: null, el: dot, pa });
  }
}

/**
 * Render the center clock/date badge and optional capacity or review sub-label.
 * @returns {{ centerEl: SVGTextElement, centerSubEl: SVGTextElement | null }}
 */
export function renderSpiralCenterBadge({ parent, center, onReviewSub = null }) {
  const centerEl = svgEl("text", { x: center.x, y: center.y, class: "naut-center" }, parent);
  centerEl.textContent = center.text;
  let centerSubEl = null;
  if (center.isReview) {
    centerSubEl = svgEl("text", { x: center.x, y: center.subY, class: "naut-center-rev" }, parent);
    centerSubEl.textContent = center.subText;
    onReviewSub?.(centerSubEl, center);
  } else if (center.subText) {
    centerSubEl = svgEl("text", {
      x: center.x,
      y: center.subY,
      class: "naut-center-sub" + (center.subOver ? " is-over" : ""),
    }, parent);
    centerSubEl.textContent = center.subText;
  }
  return { centerEl, centerSubEl };
}
