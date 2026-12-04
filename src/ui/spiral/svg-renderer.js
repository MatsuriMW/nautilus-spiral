import { nearestSpiralMinute } from "../../core/spiral-math.js";
import { clockDay } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import { bindAgentArcHover, createHoverController, showTaskSessionsHoverCard } from "./agent-hover-card.js";
import { measureSpiralLabels, renderSpiralLabels } from "./labels-renderer.js";
import { bindInteractiveItemEvents } from "./menus.js";

let hatchSeq = 0;

/**
 * Create the hover status bar and SVG root (mounted early so DOM label metrics match final styles).
 */
export function prepareSvgHost({ root, showLabels }) {
  const hover = root.createDiv({ cls: "naut-hover" });
  const svg = svgEl("svg", {
    viewBox: showLabels ? "-135 -40 590 400" : "0 0 320 320",
    class: "naut-svg" + (showLabels ? " has-labels" : ""),
  }, root);
  const labelsG = showLabels ? svgEl("g", { class: "naut-labels-g" }, svg) : null;
  return {
    hover,
    svg,
    labelsG,
    measureLabels: labelsG ? (fontScale) => measureSpiralLabels(labelsG, fontScale) : null,
  };
}

/**
 * Render the interactive SVG spiral dial from a declarative `buildSpiralScene(...)` model.
 */
export function renderSpiralSvg({
  root,
  hover,
  svg,
  labelsG,
  scene,
  view,
  plugin,
  file,
  date,
  dayKey,
  cfg,
  bounds,
  items,
  autoKeys,
  pStep,
  journalLines,
  playing,
  enter,
  now,
  dayRel,
  link,
  agentDeck,
  deckBindings,
  aiName,
}) {
  const { S, E, S1, E1 } = scene.bounds;
  const { pt } = scene.geometry;
  svg.setAttribute("viewBox", scene.labelsLayout?.viewBox?.viewBox || scene.defaultViewBox);
  svg.className.baseVal = "naut-svg" + (scene.showLabels ? " has-labels" : "");

  const hoverController = createHoverController({ root, hover, getSvg: () => svg, view });
  const { hov } = hoverController;

  const pointerMinute = (ev, min = S, max = E, fallback = min) => {
    if (typeof svg.getScreenCTM !== "function" || typeof DOMPoint !== "function") return fallback;
    const ctm = svg.getScreenCTM();
    if (!ctm) return fallback;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    return nearestSpiralMinute(p.x, p.y, { pt, min, max, step: 5, fallback });
  };

  const late = (el, at) => {
    if (enter && el) el.style.setProperty("--naut-d", `${scene.delayMs(at)}ms`);
    return el;
  };

  const fat = (d, vis) => {
    const hit = svgEl("path", { d, class: "naut-hit" }, svg);
    hit.addEventListener("mouseenter", () => vis.classList.add("is-hot"));
    hit.addEventListener("mouseleave", () => vis.classList.remove("is-hot"));
    return hit;
  };

  const mainTrackEl = scene.tracks.mainPath
    ? svgEl("path", { d: scene.tracks.mainPath, class: "naut-track", pathLength: 1 }, svg)
    : null;
  if (scene.tracks.offBeforePath) svgEl("path", { d: scene.tracks.offBeforePath, class: "naut-off" }, svg);
  if (scene.tracks.offAfterPath) svgEl("path", { d: scene.tracks.offAfterPath, class: "naut-off" }, svg);
  for (const tk of scene.ticks) {
    if (!tk.notch) continue;
    late(svgEl("line", {
      x1: tk.notch.x1,
      y1: tk.notch.y1,
      x2: tk.notch.x2,
      y2: tk.notch.y2,
      class: "naut-hour-tick",
    }, svg), tk.minute);
  }

  let defsEl = null;
  const ensureDefs = () => defsEl || (defsEl = svgEl("defs", {}, svg));
  let hatchId = null;
  if (cfg.showUnrecorded !== false) {
    hatchId = `naut-hatch-${++hatchSeq}`;
    const pat = svgEl("pattern", { id: hatchId, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, ensureDefs());
    svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 7, class: "naut-hatch-stripe" }, pat);
  }
  const dotPatId = `naut-dot-${++hatchSeq}`;
  {
    const dotPat = svgEl("pattern", { id: dotPatId, width: 6, height: 6, patternUnits: "userSpaceOnUse" }, ensureDefs());
    svgEl("circle", { cx: 3, cy: 3, r: 1.35, class: "naut-prog-dot" }, dotPat);
  }

  let latestSlots = scene.slots;
  const gapsG = svgEl("g", { class: "naut-gaps-g" }, svg);
  const paintGapsAndSlots = (curPlan, simNow, precomputed = null) => {
    gapsG.replaceChildren();
    const { gaps, slots } = precomputed || scene.computeGapsAndSlots(curPlan, simNow);
    latestSlots = slots;
    if (hatchId) {
      for (const g of gaps) {
        const el = svgEl("path", { d: g.d, class: "naut-gap", stroke: `url(#${hatchId})` }, gapsG);
        if (!playing) {
          hov(el, g.hoverTime, g.hoverText);
          el.addEventListener("contextmenu", (e) => {
            view.openEmptyBlockMenu(e, file, dayKey, {
              kind: "gap",
              start: g.start,
              end: g.end,
              isNow: false,
              clickedMin: pointerMinute(e, g.start, g.end, g.start),
              date,
              dayRel,
              bounds: scene.bounds,
              now,
            });
          });
        }
      }
    }
    for (const sl of slots) {
      const el = svgEl("path", { d: sl.d, class: "naut-slot" + (sl.isNow ? " is-now" : "") }, gapsG);
      if (!playing) {
        hov(el, sl.hoverTime, sl.hoverText);
        el.addEventListener("contextmenu", (e) => {
          view.openEmptyBlockMenu(e, file, dayKey, {
            kind: "slot",
            start: sl.start,
            end: sl.end,
            isNow: sl.isNow,
            clickedMin: pointerMinute(e, sl.start, sl.end, sl.start),
            date,
            dayRel,
            bounds: scene.bounds,
            now,
          });
        });
      }
    }
  };
  paintGapsAndSlots(null, null, { gaps: scene.gaps, slots: scene.slots });

  if (mainTrackEl && !playing) {
    mainTrackEl.addEventListener("contextmenu", (e) => {
      const fallback = dayRel === 0 ? Math.max(S1, Math.min(E1, Math.round(now / 5) * 5)) : S1;
      const clickedMin = pointerMinute(e, S1, E1, fallback);
      const hitSlot = (latestSlots || []).find((sl) => sl.start <= clickedMin && clickedMin <= sl.end);
      if (hitSlot) {
        view.openEmptyBlockMenu(e, file, dayKey, {
          kind: "slot",
          start: hitSlot.start,
          end: hitSlot.end,
          isNow: hitSlot.isNow,
          clickedMin,
          date,
          dayRel,
          bounds: scene.bounds,
          now,
        });
        return;
      }
      const isPast = dayRel < 0 || (dayRel === 0 && clickedMin < now);
      const start = clickedMin >= E1 - 5 ? Math.max(S1, E1 - 30) : clickedMin;
      const end = clickedMin >= E1 - 5 ? E1 : Math.min(E1, Math.max(start + 30, start + 5));
      view.openEmptyBlockMenu(e, file, dayKey, {
        kind: isPast ? "gap" : "slot",
        start,
        end,
        isNow: false,
        clickedMin,
        date,
        dayRel,
        bounds: scene.bounds,
        now,
      });
    });
  }

  for (const tk of scene.ticks) {
    const tx = late(svgEl("text", { x: tk.x, y: tk.y, class: "naut-hour" }, svg), tk.minute);
    tx.textContent = String(tk.displayHour);
  }

  let agGradId = null;
  if (scene.agentTrack.hasAntigravity) {
    agGradId = `naut-ag-${++hatchSeq}`;
    const g = svgEl("linearGradient", { id: agGradId, gradientUnits: "userSpaceOnUse", x1: 55, y1: 255, x2: 265, y2: 65 }, ensureDefs());
    for (const [offset, color] of [["0%", "#558ce6"], ["54%", "#4bb5a2"], ["76%", "#6cc48c"], ["100%", "#e3ba64"]]) {
      svgEl("stop", { offset, "stop-color": color }, g);
    }
  }

  const timedPaths = [];
  const timedDots = [];
  for (const arcData of scene.agentTrack.arcs) {
    const agentCls = arcData.knownAgent ? ` naut-by-${arcData.agentKey}` : "";
    const vis = late(svgEl("path", {
      d: arcData.d,
      class: `naut-ai${agentCls}${arcData.isLive ? " is-live" : ""}`,
      pathLength: 1,
    }, svg), arcData.start);
    if (arcData.useAntigravityGradient && agGradId) vis.style.stroke = `url(#${agGradId})`;
    else if (!arcData.knownAgent) vis.style.stroke = arcData.agentColor;
    timedPaths.push([vis, arcData.start, arcData.end]);
    if (arcData.isLive) {
      const flow = svgEl("path", {
        d: arcData.d,
        class: `naut-ai-flow${agentCls}`,
        pathLength: 1,
      }, svg);
      if (arcData.useAntigravityGradient && agGradId) flow.style.stroke = `url(#${agGradId})`;
      else if (!arcData.knownAgent) flow.style.stroke = arcData.agentColor;
      if (arcData.headPt) {
        const halo = svgEl("circle", {
          cx: arcData.headPt.x,
          cy: arcData.headPt.y,
          r: 2.2,
          class: `naut-ai-live-halo${agentCls}`,
        }, svg);
        const dot = svgEl("circle", {
          cx: arcData.headPt.x,
          cy: arcData.headPt.y,
          r: 2.1,
          class: `naut-ai-live-dot${agentCls}`,
        }, svg);
        if (!arcData.knownAgent) {
          halo.style.fill = arcData.agentColor;
          dot.style.fill = arcData.agentColor;
        }
      }
    }
    const hit = fat(arcData.d, vis);
    hit.classList.add("is-clickable");
    bindAgentArcHover({
      hit,
      vis,
      arcData,
      view,
      plugin,
      hover,
      hoverController,
      file,
      items,
      journalLines,
      dayKey,
      dayRel,
      playing,
      agentDeck,
      deckBindings,
      aiName,
    });
  }

  // 再往里一圈：游戏时间
  for (const gm of scene.gameTrack) {
    const vis = late(svgEl("path", { d: gm.d, class: "naut-game", pathLength: 1 }, svg), gm.start);
    timedPaths.push([vis, gm.start, gm.end]);
    hov(fat(gm.d, vis), gm.hoverTime, gm.hoverText);
  }

  for (const rv of scene.reviewTrack.arcs || []) {
    const vis = late(svgEl("path", { d: rv.d, class: "naut-rev", pathLength: 1 }, svg), rv.start);
    timedPaths.push([vis, rv.start, rv.end]);
    hov(fat(rv.d, vis), rv.hoverTime, rv.hoverText);
  }

  const segsG = svgEl("g", { class: "naut-segs-g" }, svg);
  if (labelsG) svg.appendChild(labelsG);

  const renderSegmentsFromResult = ({ segments, labelCandidates, labelsLayout }) => {
    segsG.replaceChildren();
    for (const seg of segments) {
      const p = late(svgEl("path", { d: seg.d, class: seg.fullClass, pathLength: 1 }, segsG), seg.start);
      if (seg.calColor) p.style.stroke = seg.calColor;
      if (seg.hasProgressDots) svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, segsG);
      if (playing) continue;
      link(seg.item, p);
      hov(p, seg.hoverTime, seg.hoverText, seg.hoverSub);
      bindInteractiveItemEvents({
        target: p,
        item: seg.item,
        header: seg.menuHeader,
        view,
        plugin,
        file,
        dayKey,
        autoKeys,
        pStep,
        journalLines,
      });
      const segSessions = view.resolveTaskSessions?.(seg.item) || [];
      if (segSessions.length) {
        p.addEventListener("dblclick", (e) => {
          e.preventDefault();
          e.stopPropagation();
          showTaskSessionsHoverCard({
            hover,
            hoverController,
            view,
            plugin,
            file,
            item: seg.item,
            sessions: segSessions,
            dayRel,
            playing,
            agentDeck,
          });
        });
      }
    }
    if (labelsG) {
      renderSpiralLabels({
        svg,
        labelsG,
        labelsLayout,
        labelCandidates,
        debugSpiralLabels: plugin.debugSpiralLabels,
        view,
        plugin,
        file,
        dayKey,
        autoKeys,
        pStep,
        journalLines,
        link,
        hov,
      });
    }
  };

  renderSegmentsFromResult({
    segments: scene.segments,
    labelCandidates: scene.labelCandidates,
    labelsLayout: scene.labelsLayout,
  });

  const paintSegs = (curPlan, simNow) => {
    renderSegmentsFromResult(scene.computeSegments(curPlan, simNow));
  };

  for (const l of scene.logs) {
    const cir = late(svgEl("circle", { cx: l.x, cy: l.y, r: 2.6, class: "naut-log" }, svg), l.start);
    timedDots.push([cir, l.start]);
    hov(cir, l.hoverTime, l.hoverText);
  }

  for (const ph of scene.pomodoro.history) {
    const vis = late(svgEl("path", { d: ph.d, class: "naut-pomo-hist", pathLength: 1 }, svg), ph.start);
    timedPaths.push([vis, ph.start, ph.end]);
    hov(fat(ph.d, vis), ph.hoverTime, ph.hoverText);
  }

  const pa = scene.pomodoro.active;
  if (pa) {
    const bindActivePomo = (el, clickableHit = false) => {
      if (clickableHit) el.classList.add("is-clickable");
      el.addEventListener("contextmenu", (e) => view.openActivePomoMenu(e));
      el.addEventListener("click", (e) => {
        const cur = plugin.settings.pomodoro?.active;
        if (!cur) return;
        if (cur.task) plugin.openPomodoroTask(cur.task);
        else view.openActivePomoMenu(e);
      });
    };
    if (pa.elapsedD) {
      const vis = svgEl("path", { d: pa.elapsedD, class: "naut-pomo-elapsed" }, svg);
      bindActivePomo(hov(fat(pa.elapsedD, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.reservedD) {
      const vis = svgEl("path", { d: pa.reservedD, class: "naut-pomo-plan" }, svg);
      bindActivePomo(hov(fat(pa.reservedD, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.nowDot) {
      svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.5, class: "naut-pomo-now-halo" }, svg);
      svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.2, class: "naut-pomo-now-dot" }, svg);
    }
    if (pa.endDot) {
      const dot = svgEl("circle", { cx: pa.endDot.cx, cy: pa.endDot.cy, r: 2.8, class: "naut-pomo-end-dot" }, svg);
      hov(dot, pa.hoverTime, pa.title, pa.sub);
      bindActivePomo(dot, false);
    }
  }

  let nowG = null, trailPath = null, nowLine = null, nowHalo = null, nowDot = null;
  const paintNow = (simNow) => {
    const hand = scene.computeNowHand(simNow);
    if (!hand) return;
    if (!nowG) {
      nowG = svgEl("g", { class: "naut-now-g" }, svg);
      if (playing) trailPath = svgEl("path", { d: "", class: "naut-play-trail" }, nowG);
      nowLine = svgEl("line", { class: "naut-now" }, nowG);
      nowHalo = svgEl("circle", { r: 3.5, class: "naut-now-halo" }, nowG);
      nowDot = svgEl("circle", { r: 3.5, class: "naut-now-dot" }, nowG);
    }
    nowLine.setAttribute("x1", hand.x1);
    nowLine.setAttribute("y1", hand.y1);
    nowLine.setAttribute("x2", hand.x2);
    nowLine.setAttribute("y2", hand.y2);
    nowHalo.setAttribute("cx", hand.px);
    nowHalo.setAttribute("cy", hand.py);
    nowDot.setAttribute("cx", hand.px);
    nowDot.setAttribute("cy", hand.py);
    if (trailPath) trailPath.setAttribute("d", hand.trailD || "");
  };

  const paintTimed = (simNow) => {
    if (!playing) return;
    for (const [el, a, b] of timedPaths) {
      const prog = simNow <= a ? 0 : simNow >= b ? 1 : (simNow - a) / Math.max(0.5, b - a);
      el.style.opacity = prog <= 0 ? "0" : "";
      el.style.strokeDasharray = prog < 1 ? "1" : "";
      el.style.strokeDashoffset = prog < 1 ? (1 - prog).toFixed(4) : "";
    }
    for (const [el, at] of timedDots) el.style.opacity = simNow < at ? "0" : "";
  };

  for (const hd of scene.handles) {
    const h = svgEl("circle", { cx: hd.x, cy: hd.y, r: 4.5, class: `naut-handle naut-handle-${hd.kind}` }, svg);
    svgEl("title", {}, h).textContent = hd.title;
    const label = svgEl("text", { x: hd.x, y: hd.y, class: "naut-handle-label" }, svg);
    let cur = hd.t0;
    h.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      plugin.dragging = true;
      h.setPointerCapture(ev.pointerId);
    });
    h.addEventListener("pointermove", (ev) => {
      if (!plugin.dragging || !h.hasPointerCapture(ev.pointerId)) return;
      const picked = pointerMinute(ev, S, E, hd.t0);
      cur = hd.kind === "start" ? Math.min(picked, E1 - 30) : Math.max(picked, S1 + 30);
      const [nx, ny] = pt(cur);
      h.setAttribute("cx", nx);
      h.setAttribute("cy", ny);
      label.setAttribute("x", nx);
      label.setAttribute("y", ny - 11);
      label.textContent = clockDay(cur);
    });
    const endDrag = () => {
      if (!plugin.dragging) return;
      plugin.dragging = false;
      if (cur !== hd.t0) plugin.setBounds(dayKey, hd.kind, cur);
    };
    h.addEventListener("pointerup", endDrag);
    h.addEventListener("pointercancel", endDrag);
    h.addEventListener("lostpointercapture", endDrag);
    h.addEventListener("dblclick", () => plugin.setBounds(dayKey, hd.kind, null));
  }

  const ct = scene.center;
  const centerEl = svgEl("text", { x: ct.x, y: ct.y, class: "naut-center" }, svg);
  centerEl.textContent = ct.text;
  let centerSubEl = null;
  if (ct.isReview) {
    centerSubEl = hov(
      svgEl("text", { x: ct.x, y: ct.subY, class: "naut-center-rev" }, svg),
      ct.reviewHoverTime,
      ct.reviewHoverText,
    );
    centerSubEl.textContent = ct.subText;
  } else if (ct.subText) {
    centerSubEl = svgEl("text", {
      x: ct.x,
      y: ct.subY,
      class: "naut-center-sub" + (ct.subOver ? " is-over" : ""),
    }, svg);
    centerSubEl.textContent = ct.subText;
  }

  return { paintGapsAndSlots, paintSegs, paintTimed, paintNow, setHoverStatus: hoverController.setStatus, centerEl, centerSubEl, bounds };
}
