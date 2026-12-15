import { nearestSpiralMinute, scaleHull2d, unprojectSpiral25d } from "../../core/spiral-math.js";
import { clockDay } from "../../core/time.js";
import { compare25dSlices, markerScale25d } from "../canvas-25d-primitives.js";
import { bindContextMenu, ensureSpiralDefs, svgEl } from "../dom-helpers.js";
import { bindAgentArcHover, createHoverController, showTaskSessionsHoverCard } from "./agent-hover-card.js";
import { createSpiral25dCanvasProxy } from "./canvas-25d.js";
import { measureSpiralLabels, renderSpiralLabels } from "./labels-renderer.js";
import { bindInteractiveItemEvents, handleItemActivateClick, handleItemContextMenu } from "./menus.js";
import { bindSpiral25dSliceDelegation, bindSpiralOrbit25d, format25dMomentSub, mount25dRuler } from "./orbit-3d.js";

/**
 * Create the hover status bar and SVG root (mounted early so DOM label metrics match final styles).
 */
export function prepareSvgHost({ root, showLabels, depth25d = false }) {
  const hover = root.createDiv({ cls: "naut-hover" });
  const stage = root.createDiv({ cls: "naut-svg-stage" + (depth25d ? " is-25d" : "") });
  const svg = svgEl("svg", {
    viewBox: showLabels ? "-135 -40 590 400" : (depth25d ? "0 4 320 278" : "0 0 320 320"),
    class: "naut-svg" + (showLabels ? " has-labels" : "") + (depth25d ? " is-25d" : ""),
  }, stage);
  const labelsG = showLabels ? svgEl("g", { class: "naut-labels-g" }, svg) : null;
  return {
    hover,
    stage,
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
  stage = null,
  svg,
  labelsG,
  depth25d = !!cfg?.spiralDepth25d,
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
  const dialCenter = scene.geometry.c || 160;
  const is25d = !!(depth25d || scene.depth25d);
  let liveCam = { ...(scene.cam25d || { yaw: 0, zoom: 1, panX: 0, panY: 0 }) };
  let renderedYaw = liveCam.yaw || 0;
  let baseHull = scene.baseHull2d || scene.hull2d || [];
  let liveHull = null;
  let hullDirty = true;
  let liveFrame = scene;
  let activeNow = now;
  svg.setAttribute("viewBox", scene.labelsLayout?.viewBox?.viewBox || scene.defaultViewBox);
  const svgCls = "naut-svg" + (scene.showLabels ? " has-labels" : "") + (is25d ? " is-25d" : "");
  svg.setAttribute("class", svgCls);
  if (svg.className && typeof svg.className === "object" && "baseVal" in svg.className) svg.className.baseVal = svgCls;
  svg.classList?.toggle?.("has-labels", !!scene.showLabels);
  svg.classList?.toggle?.("is-25d", is25d);
  stage?.classList?.toggle?.("is-25d", is25d);

  const hoverController = createHoverController({ root, hover, getSvg: () => svg, view });
  const { hov } = hoverController;

  let zoomG = null;
  const pointerMinute = (ev, min = S, max = E, fallback = min) => {
    const ctmEl = (is25d && zoomG) ? zoomG : svg;
    if (typeof ctmEl.getScreenCTM !== "function" || typeof DOMPoint !== "function") return fallback;
    const ctm = ctmEl.getScreenCTM();
    if (!ctm) return fallback;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    const fg = liveFrame.geometry || scene.geometry;
    const [ux, uy] = is25d
      ? unprojectSpiral25d(p.x, p.y, { c: fg.c, pitch: fg.pitch, yaw: liveCam.yaw, zoom: (is25d && zoomG) ? 1 : liveCam.zoom })
      : [p.x, p.y];
    return nearestSpiralMinute(ux, uy, { pt: fg.rawPt || fg.pt, min, max, step: 5, fallback });
  };

  const { defsEl, hatchId, dotPatId, agGradId } = ensureSpiralDefs(svg, {
    prefix: "naut",
    hatch: cfg.showUnrecorded !== false,
    dots: true,
    antigravity: scene.agentTrack.hasAntigravity ? { x1: 55, y1: 255, x2: 265, y2: 65 } : null,
  });

  const itemLinkProxies = new Map();
  const labelLinkProxies = new Map();
  const getLinkProxy = (proxyMap, item) => {
    let st = proxyMap.get(item);
    if (!st) {
      const els = [], enter = [], leave = [];
      st = {
        els,
        enter,
        leave,
        proxy: {
          classList: {
            add: (c) => { for (const g of els) g.classList.add(c); },
            remove: (c) => { for (const g of els) g.classList.remove(c); },
          },
          addEventListener: (evName, fn) => {
            if (evName === "mouseenter") enter.push(fn);
            else if (evName === "mouseleave") leave.push(fn);
          },
        },
      };
      proxyMap.set(item, st);
      if (!playing) link(item, st.proxy);
    }
    return st;
  };
  const labelLink = (item, el) => {
    if (playing) return;
    const st = getLinkProxy(labelLinkProxies, item);
    st.els.push(el);
    el.addEventListener("mouseenter", (e) => { for (const fn of st.enter) fn(e); });
    el.addEventListener("mouseleave", (e) => { for (const fn of st.leave) fn(e); });
  };
  let timedPaths = [];
  let timedDots = [];
  let gapsG = null;
  let segsG = null;
  let topG = null;
  let syncRulerZoom = () => {};
  let handleEls = [];
  let clearOccluding = () => {};
  let lockedViewBox = null;
  let lockedMaxWidth = null;
  let latestSlots = scene.slots;
  let nowG = null, trailPath = null, nowStem = null, nowLine = null, nowHalo = null, nowDot = null;
  let activeAnimateEnter = true;

  const late = (el, at) => {
    if (enter && activeAnimateEnter && el) el.style.setProperty("--naut-d", `${scene.delayMs(at)}ms`);
    return el;
  };

  const fat = (d, vis, parent = svg) => {
    const hit = svgEl("path", { d, class: "naut-hit" }, parent);
    hit.addEventListener("mouseenter", () => vis.classList.add("is-hot"));
    hit.addEventListener("mouseleave", () => vis.classList.remove("is-hot"));
    return hit;
  };

  const paintGapsAndSlots = (curPlan, simNow, precomputed = null) => {
    if (!gapsG) return;
    gapsG.replaceChildren();
    const { gaps, slots } = precomputed || scene.computeGapsAndSlots(curPlan, simNow);
    latestSlots = slots;
    if (hatchId) {
      for (const g of gaps) {
        const el = svgEl("path", { d: g.d, class: "naut-gap", stroke: `url(#${hatchId})` }, gapsG);
        if (!playing) {
          hov(el, g.hoverTime, g.hoverText);
          bindContextMenu(el, (e) => {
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
        bindContextMenu(el, (e) => {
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

  const segSessionsCache = new Map();
  const getSegSessions = (item) => {
    if (!item) return [];
    if (!segSessionsCache.has(item)) segSessionsCache.set(item, view.resolveTaskSessions?.(item) || []);
    return segSessionsCache.get(item);
  };

  const renderSegmentsFromResult = ({ segments, labelCandidates, labelsLayout }) => {
    if (!segsG) return;
    segsG.replaceChildren();
    const bindSegDblClick = (target, seg) => {
      const segSessions = getSegSessions(seg.item);
      if (!segSessions.length) return;
      target.addEventListener("dblclick", (e) => {
        e.preventDefault();
        e.stopPropagation();
        showTaskSessionsHoverCard({
          hover, hoverController, view, plugin, file, item: seg.item,
          sessions: segSessions, dayRel, playing, agentDeck,
        });
      });
    };
    const bindSegTarget = (target, seg) => {
      bindInteractiveItemEvents({
        target, item: seg.item, header: seg.menuHeader, view, plugin, file, dayKey, autoKeys, pStep, journalLines,
      });
      bindSegDblClick(target, seg);
    };

    if (is25d) {
      for (const st of itemLinkProxies.values()) st.els.length = 0;
      const liftMax = cfg?.spiral25dAngle === "high" ? 34 : 44;
      const allSlices = [];
      const segGroups = segments.map(() => []);
      const extrudedEntries = [];
      const segMinSortY = segments.map(() => Infinity);
      const setOccluding = (hoverIdx) => {
        if (hoverIdx == null || !(segMinSortY[hoverIdx] < Infinity)) {
          for (const ent of extrudedEntries) ent.g.classList.remove("is-occluding");
          return;
        }
        const threshold = segMinSortY[hoverIdx] + 12;
        for (const ent of extrudedEntries) {
          ent.g.classList.toggle("is-occluding", ent.segIdx !== hoverIdx && ent.sortY > threshold);
        }
      };
      clearOccluding = () => setOccluding(null);
      const segProxies = segments.map((seg, segIdx) => {
        const enterHandlers = [];
        const leaveHandlers = [];
        const sliceEls = segGroups[segIdx];
        const linkSt = getLinkProxy(itemLinkProxies, seg.item);
        const proxy = {
          classList: {
            add: (c) => { for (const g of sliceEls) g.classList.add(c); },
            remove: (c) => { for (const g of sliceEls) g.classList.remove(c); },
          },
          addEventListener: (evName, fn) => {
            if (evName === "mouseenter") enterHandlers.push(fn);
            else if (evName === "mouseleave") leaveHandlers.push(fn);
          },
          _enter: (e) => {
            for (const fn of linkSt.enter) fn(e);
            for (const fn of enterHandlers) fn(e);
          },
          _leave: (e) => {
            for (const fn of linkSt.leave) fn(e);
            for (const fn of leaveHandlers) fn(e);
          },
        };
        if (!playing) hov(proxy, seg.hoverTime, seg.hoverText, seg.hoverSub);
        return { proxy, linkSt };
      });
      segments.forEach((seg, segIdx) => {
        for (const slice of seg.slices25d || []) allSlices.push({ seg, segIdx, slice });
      });
      allSlices.sort((a, b) => compare25dSlices(a.slice, b.slice));
      const sliceStates = allSlices.map(({ seg, segIdx, slice }, sliceIdx) => {
        const g = svgEl("g", {
          class: `naut-seg-3d ${seg.cls}${seg.kwCls}${slice.flat ? " is-flat" : " is-extruded"}`,
          "data-seg-idx": String(segIdx),
          "data-slice-idx": String(sliceIdx),
        }, segsG);
        if (seg.calColor) g.style.setProperty("--naut-tone", seg.calColor);
        if (!slice.flat) {
          g.style.setProperty("--naut-3d-lift", Math.min(1, slice.zAvg / liftMax).toFixed(2));
          extrudedEntries.push({ g, segIdx, sortY: slice.sortY });
          if (slice.sortY < segMinSortY[segIdx]) segMinSortY[segIdx] = slice.sortY;
        }
        if (slice.flat) {
          svgEl("path", { d: slice.topD, class: "naut-3d-flat" }, g);
        } else {
          const frontWall = slice.frontOuter ? slice.wallOutD : slice.wallInD;
          const frontCls = slice.frontOuter ? "naut-3d-wall-out" : "naut-3d-wall-in";
          if (slice.capStartD) svgEl("path", { d: slice.capStartD, class: "naut-3d-wall-cap" }, g);
          if (slice.capEndD) svgEl("path", { d: slice.capEndD, class: "naut-3d-wall-cap" }, g);
          if (frontWall) svgEl("path", { d: frontWall, class: frontCls }, g);
          if (slice.seamD) svgEl("path", { d: slice.seamD, class: "naut-3d-ridge-back" }, g);
          svgEl("path", { d: slice.topD, class: "naut-3d-top" }, g);
          if (slice.ridgeBackD) svgEl("path", { d: slice.ridgeBackD, class: "naut-3d-ridge-back" }, g);
          if (slice.ridgeD) svgEl("path", { d: slice.ridgeD, class: "naut-3d-ridge" }, g);
        }
        segGroups[segIdx].push(g);
        segProxies[segIdx].linkSt.els.push(g);
        return { seg, segIdx, slice };
      });
      if (!playing) {
        bindSpiral25dSliceDelegation(segsG, {
          segs: segments,
          segProxies,
          sliceStates,
          setOccluding,
          onClearHover: clearOccluding,
          onHoverSlice: (slEntry, segChanged) => {
            if (!slEntry.slice.flat && slEntry.slice.moment) {
              hoverController.setStatus(slEntry.seg.hoverTime, slEntry.seg.hoverText, format25dMomentSub(slEntry.slice.moment, slEntry.seg.hoverSub));
            } else if (!segChanged) {
              hoverController.setStatus(slEntry.seg.hoverTime, slEntry.seg.hoverText, slEntry.seg.hoverSub);
            }
          },
          onClickSeg: (e, seg) => handleItemActivateClick(e, { item: seg.item, view, plugin, file, dayKey, autoKeys, pStep }),
          onContextMenuSeg: (e, seg) => handleItemContextMenu(e, { item: seg.item, header: seg.menuHeader, view, file, dayKey, autoKeys, journalLines }),
          onDblClickSeg: (e, seg) => {
            const segSessions = getSegSessions(seg.item);
            if (!segSessions.length) return;
            e.preventDefault();
            e.stopPropagation();
            showTaskSessionsHoverCard({
              hover, hoverController, view, plugin, file, item: seg.item,
              sessions: segSessions, dayRel, playing, agentDeck,
            });
          },
        });
      }
    } else {
      for (const seg of segments) {
        const p = late(svgEl("path", { d: seg.d, class: seg.fullClass, pathLength: 1 }, segsG), seg.start);
        if (seg.calColor) p.style.stroke = seg.calColor;
        if (seg.strokeWidth != null) {
          p.style.setProperty("--naut-seg-w", `${seg.strokeWidth}px`);
          if (seg.hoverStrokeWidth != null) p.style.setProperty("--naut-seg-hw", `${seg.hoverStrokeWidth}px`);
        }
        if (seg.hasProgressDots) {
          const dots = svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, segsG);
          if (seg.dotStrokeWidth != null) dots.style.setProperty("--naut-seg-dw", `${seg.dotStrokeWidth}px`);
        }
        if (playing) continue;
        link(seg.item, p);
        hov(p, seg.hoverTime, seg.hoverText, seg.hoverSub);
        bindSegTarget(p, seg);
      }
    }
    if (labelsG) {
      if (is25d) for (const st of labelLinkProxies.values()) st.els.length = 0;
      renderSpiralLabels({
        svg, labelsG, labelsLayout, labelCandidates, debugSpiralLabels: plugin.debugSpiralLabels,
        lockViewBox: is25d && !activeAnimateEnter, view, plugin, file, dayKey, autoKeys, pStep, journalLines,
        link: is25d ? labelLink : link, hov,
      });
    }
  };

  const paintNow = (simNow) => {
    activeNow = simNow;
    if (!topG) return;
    const hand = liveFrame === scene ? scene.computeNowHand(simNow) : liveFrame.nowHand;
    if (!hand) return;
    if (!nowG) {
      nowG = svgEl("g", { class: "naut-now-g" }, topG);
      if (playing) trailPath = svgEl("path", { d: "", class: "naut-play-trail" }, nowG);
      nowLine = svgEl("line", { class: "naut-now" }, nowG);
      if (is25d) nowStem = svgEl("line", { class: "naut-now-stem" }, nowG);
      const dotR = is25d ? (3.5 * markerScale25d(liveCam.zoom || 1)).toFixed(2) : 3.5;
      nowHalo = svgEl("circle", { r: dotR, class: "naut-now-halo" }, nowG);
      nowDot = svgEl("circle", { r: dotR, class: "naut-now-dot" }, nowG);
    }
    nowLine.setAttribute("x1", hand.x1);
    nowLine.setAttribute("y1", hand.y1);
    nowLine.setAttribute("x2", hand.x2);
    nowLine.setAttribute("y2", hand.y2);
    if (nowStem && hand.baseX != null) {
      nowStem.setAttribute("x1", hand.baseX);
      nowStem.setAttribute("y1", hand.baseY);
      nowStem.setAttribute("x2", hand.px);
      nowStem.setAttribute("y2", hand.py);
    }
    nowHalo.setAttribute("cx", hand.px);
    nowHalo.setAttribute("cy", hand.py);
    nowDot.setAttribute("cx", hand.px);
    nowDot.setAttribute("cy", hand.py);
    if (trailPath) trailPath.setAttribute("d", hand.trailD || "");
  };

  const paintScene = (frame, isInitial = false) => {
    liveFrame = frame;
    activeAnimateEnter = isInitial;
    if (!isInitial) {
      svg.replaceChildren?.();
      if (defsEl) svg.appendChild(defsEl);
    }
    timedPaths = [];
    timedDots = [];
    nowG = null;
    trailPath = null;
    nowStem = null;
    nowLine = null;
    nowHalo = null;
    nowDot = null;
    syncRulerZoom = () => {};
    handleEls = [];

    zoomG = is25d ? svgEl("g", { class: "naut-25d-zoom-g" }, svg) : null;
    const layerRoot = zoomG || svg;

    if (is25d && frame.tracks.mainPath) {
      svgEl("path", { d: frame.tracks.mainPath, class: "naut-25d-shadow", "aria-hidden": "true" }, layerRoot);
    }
    const baseG = svgEl("g", { class: "naut-layer-base" }, layerRoot);

    const mainTrackEl = frame.tracks.mainPath
      ? svgEl("path", { d: frame.tracks.mainPath, class: "naut-track", pathLength: 1 }, baseG)
      : null;
    if (frame.tracks.offBeforePath) svgEl("path", { d: frame.tracks.offBeforePath, class: "naut-off" }, baseG);
    if (frame.tracks.offAfterPath) svgEl("path", { d: frame.tracks.offAfterPath, class: "naut-off" }, baseG);
    for (const tk of frame.ticks) {
      if (!tk.notch) continue;
      late(svgEl("line", {
        x1: tk.notch.x1,
        y1: tk.notch.y1,
        x2: tk.notch.x2,
        y2: tk.notch.y2,
        class: "naut-hour-tick",
      }, baseG), tk.minute);
    }

    gapsG = svgEl("g", { class: "naut-gaps-g" }, baseG);
    paintGapsAndSlots(null, null, { gaps: frame.gaps, slots: frame.slots });

    if (mainTrackEl && !playing) {
      bindContextMenu(mainTrackEl, (e) => {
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

    for (const tk of frame.ticks) {
      const tx = late(svgEl("text", { x: tk.x, y: tk.y, class: "naut-hour" }, baseG), tk.minute);
      tx.textContent = String(tk.displayHour);
    }

    const innerG = svgEl("g", { class: "naut-layer-inner" }, layerRoot);
    for (const arcData of frame.agentTrack.arcs) {
      const agentCls = arcData.knownAgent ? ` naut-by-${arcData.agentKey}` : "";
      const vis = late(svgEl("path", {
        d: arcData.d,
        class: `naut-ai${agentCls}${arcData.isLive ? " is-live" : ""}`,
        pathLength: 1,
      }, innerG), arcData.start);
      if (arcData.useAntigravityGradient && agGradId) vis.style.stroke = `url(#${agGradId})`;
      else if (!arcData.knownAgent) vis.style.stroke = arcData.agentColor;
      timedPaths.push([vis, arcData.start, arcData.end]);
      if (arcData.isLive) {
        const flow = svgEl("path", {
          d: arcData.d,
          class: `naut-ai-flow${agentCls}`,
          pathLength: 1,
        }, innerG);
        if (arcData.useAntigravityGradient && agGradId) flow.style.stroke = `url(#${agGradId})`;
        else if (!arcData.knownAgent) flow.style.stroke = arcData.agentColor;
        if (arcData.headPt) {
          const halo = svgEl("circle", {
            cx: arcData.headPt.x,
            cy: arcData.headPt.y,
            r: 2.2,
            class: `naut-ai-live-halo${agentCls}`,
          }, innerG);
          const dot = svgEl("circle", {
            cx: arcData.headPt.x,
            cy: arcData.headPt.y,
            r: 2.1,
            class: `naut-ai-live-dot${agentCls}`,
          }, innerG);
          if (!arcData.knownAgent) {
            halo.style.fill = arcData.agentColor;
            dot.style.fill = arcData.agentColor;
          }
        }
      }
      const hit = fat(arcData.d, vis, innerG);
      hit.classList.add("is-clickable");
      bindAgentArcHover({
        hit, vis, arcData, view, plugin, hover, hoverController, file, items, journalLines,
        dayKey, dayRel, playing, agentDeck, deckBindings, aiName,
      });
    }

    for (const gm of frame.gameTrack) {
      const vis = late(svgEl("path", { d: gm.d, class: "naut-game", pathLength: 1 }, innerG), gm.start);
      timedPaths.push([vis, gm.start, gm.end]);
      hov(fat(gm.d, vis, innerG), gm.hoverTime, gm.hoverText);
    }

    for (const rv of frame.reviewTrack.arcs || []) {
      const vis = late(svgEl("path", { d: rv.d, class: "naut-rev", pathLength: 1 }, innerG), rv.start);
      timedPaths.push([vis, rv.start, rv.end]);
      hov(fat(rv.d, vis, innerG), rv.hoverTime, rv.hoverText);
    }

    segsG = svgEl("g", { class: "naut-segs-g" }, layerRoot);
    if (labelsG) layerRoot.appendChild(labelsG);
    renderSegmentsFromResult({
      segments: frame.segments,
      labelCandidates: frame.labelCandidates,
      labelsLayout: frame.labelsLayout,
    });
    if (isInitial) {
      lockedViewBox = svg.getAttribute?.("viewBox") || null;
      lockedMaxWidth = svg.style?.maxWidth || "";
    } else if (lockedViewBox) {
      svg.setAttribute?.("viewBox", lockedViewBox);
      if (svg.style) svg.style.maxWidth = lockedMaxWidth;
    }

    const pomoG = svgEl("g", { class: "naut-layer-pomo" }, layerRoot);
    for (const l of frame.logs) {
      const cir = late(svgEl("circle", { cx: l.x, cy: l.y, r: 2.6, class: "naut-log" }, pomoG), l.start);
      timedDots.push([cir, l.start]);
      hov(cir, l.hoverTime, l.hoverText);
    }

    for (const ph of frame.pomodoro.history) {
      const vis = late(svgEl("path", { d: ph.d, class: "naut-pomo-hist", pathLength: 1 }, pomoG), ph.start);
      timedPaths.push([vis, ph.start, ph.end]);
      hov(fat(ph.d, vis, pomoG), ph.hoverTime, ph.hoverText);
    }

    const pa = frame.pomodoro.active;
    if (pa) {
      const bindActivePomo = (el, clickableHit = false) => {
        if (clickableHit) el.classList.add("is-clickable");
        bindContextMenu(el, (e) => view.openActivePomoMenu(e));
        el.addEventListener("click", (e) => {
          const cur = plugin.settings.pomodoro?.active;
          if (!cur) return;
          if (cur.task) plugin.openPomodoroTask(cur.task);
          else view.openActivePomoMenu(e);
        });
      };
      if (pa.elapsedD) {
        const vis = svgEl("path", { d: pa.elapsedD, class: "naut-pomo-elapsed" }, pomoG);
        bindActivePomo(hov(fat(pa.elapsedD, vis, pomoG), pa.hoverTime, pa.title, pa.sub), true);
      }
      if (pa.reservedD) {
        const vis = svgEl("path", { d: pa.reservedD, class: "naut-pomo-plan" }, pomoG);
        bindActivePomo(hov(fat(pa.reservedD, vis, pomoG), pa.hoverTime, pa.title, pa.sub), true);
      }
      if (pa.nowDot) {
        svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.5, class: "naut-pomo-now-halo" }, pomoG);
        svgEl("circle", { cx: pa.nowDot.cx, cy: pa.nowDot.cy, r: 2.2, class: "naut-pomo-now-dot" }, pomoG);
      }
      if (pa.endDot) {
        const dot = svgEl("circle", { cx: pa.endDot.cx, cy: pa.endDot.cy, r: 2.8, class: "naut-pomo-end-dot" }, pomoG);
        hov(dot, pa.hoverTime, pa.title, pa.sub);
        bindActivePomo(dot, false);
      }
    }

    topG = svgEl("g", { class: "naut-layer-top" }, layerRoot);
    const framePt = (frame.geometry || scene.geometry).pt;
    for (const hd of frame.handles) {
      const hg = svgEl("g", { class: "naut-handle-g" }, topG);
      const h = svgEl("circle", { cx: hd.x, cy: hd.y, r: 4.5, class: `naut-handle naut-handle-${hd.kind}` }, hg);
      const hit = svgEl("circle", { cx: hd.x, cy: hd.y, r: 14, class: "naut-handle-hit" }, hg);
      svgEl("title", {}, hit).textContent = hd.title;
      const label = svgEl("text", { x: hd.x, y: hd.y, class: "naut-handle-label" }, hg);
      handleEls.push({ h, hit, label });
      let cur = hd.t0;
      hit.addEventListener("pointerdown", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        plugin.dragging = true;
        hit.setPointerCapture?.(ev.pointerId);
      });
      hit.addEventListener("pointermove", (ev) => {
        if (!plugin.dragging || (typeof hit.hasPointerCapture === "function" && !hit.hasPointerCapture(ev.pointerId))) return;
        const picked = pointerMinute(ev, S, E, hd.t0);
        cur = hd.kind === "start" ? Math.min(picked, E1 - 30) : Math.max(picked, S1 + 30);
        const [nx, ny] = framePt(cur);
        h.setAttribute("cx", nx); h.setAttribute("cy", ny);
        hit.setAttribute("cx", nx); hit.setAttribute("cy", ny);
        label.setAttribute("x", nx); label.setAttribute("y", ny - 11);
        label.textContent = clockDay(cur);
      });
      const endDrag = () => {
        if (!plugin.dragging) return;
        plugin.dragging = false;
        if (cur !== hd.t0) plugin.setBounds(dayKey, hd.kind, cur);
      };
      hit.addEventListener("pointerup", endDrag);
      hit.addEventListener("pointercancel", endDrag);
      hit.addEventListener("lostpointercapture", endDrag);
      hit.addEventListener("dblclick", () => plugin.setBounds(dayKey, hd.kind, null));
    }

    const renderCenter = (parentG, ct) => {
      const el = svgEl("text", { x: ct.x, y: ct.y, class: "naut-center" }, parentG);
      el.textContent = ct.text;
      let subEl = null;
      if (ct.isReview) {
        subEl = hov(
          svgEl("text", { x: ct.x, y: ct.subY, class: "naut-center-rev" }, parentG),
          ct.reviewHoverTime,
          ct.reviewHoverText,
        );
        subEl.textContent = ct.subText;
      } else if (ct.subText) {
        subEl = svgEl("text", {
          x: ct.x,
          y: ct.subY,
          class: "naut-center-sub" + (ct.subOver ? " is-over" : ""),
        }, parentG);
        subEl.textContent = ct.subText;
      }
      return { centerEl: el, centerSubEl: subEl };
    };

    const ct = frame.center || scene.center;
    if (is25d) {
      const hudG = svgEl("g", { class: "naut-25d-hud-g" }, svg);
      if (frame.ruler25d && !scene.showLabels) syncRulerZoom = mount25dRuler(hudG, frame.ruler25d);
      const fg = frame.geometry || scene.geometry;
      const fc = fg.c || dialCenter;
      const fpitch = fg.pitch ?? 0.68;
      const centerG = svgEl("g", {
        class: "naut-25d-center-g",
        transform: `translate(${fc} ${fc}) scale(1 ${fpitch.toFixed(4)}) translate(${-fc} ${-fc})`,
      }, baseG);
      return renderCenter(centerG, ct);
    }
    return renderCenter(topG, ct);
  };

  const applyZoomTransform = (camOrZoom) => {
    if (!is25d || !zoomG) return;
    const isObj = camOrZoom && typeof camOrZoom === "object";
    const z = isObj ? (Number.isFinite(camOrZoom.zoom) ? camOrZoom.zoom : 1) : (Number.isFinite(camOrZoom) ? camOrZoom : 1);
    const px = isObj && Number.isFinite(camOrZoom.panX) ? camOrZoom.panX : 0;
    const py = isObj && Number.isFinite(camOrZoom.panY) ? camOrZoom.panY : 0;
    if (z <= 1.0001 && Math.abs(px) <= 0.01 && Math.abs(py) <= 0.01) {
      zoomG.removeAttribute?.("transform");
      if (zoomG.attrs) delete zoomG.attrs.transform;
    } else {
      zoomG.setAttribute("transform", `translate(${(dialCenter + px).toFixed(2)} ${(dialCenter + py).toFixed(2)}) scale(${z.toFixed(4)}) translate(${-dialCenter} ${-dialCenter})`);
    }
    const invMarker = markerScale25d(z);
    const dotR = (3.5 * invMarker).toFixed(2);
    nowHalo?.setAttribute("r", dotR);
    nowDot?.setAttribute("r", dotR);
    const handleR = (4.5 * invMarker).toFixed(2);
    const hitR = (14 * invMarker).toFixed(2);
    const handleFs = z <= 1.01 ? "" : `${(9.5 * invMarker).toFixed(2)}px`;
    for (const { h, hit, label } of handleEls) {
      h.setAttribute("r", handleR);
      hit?.setAttribute("r", hitR);
      if (label.style) label.style.fontSize = handleFs;
    }
    syncRulerZoom(z);
    hullDirty = true;
  };

  const { centerEl, centerSubEl } = paintScene(scene, true);
  applyZoomTransform(liveCam);

  const paintSegs = (curPlan, simNow) => {
    renderSegmentsFromResult(scene.computeSegments(curPlan, simNow));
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

  if (is25d && !playing && typeof scene.reproject25d === "function") {
    view._spiral25dCleanup?.();
    const canvasProxy = createSpiral25dCanvasProxy({ stage, svg, scene });
    const getLiveHull = () => {
      if (hullDirty) {
        if (canvasProxy?.isActive()) baseHull = canvasProxy.getBaseHull();
        liveHull = scaleHull2d(baseHull, liveCam.zoom || 1, dialCenter, liveCam.panX || 0, liveCam.panY || 0);
        hullDirty = false;
      }
      return liveHull || [];
    };
    const syncSvgFrame = (targetCam) => {
      renderedYaw = targetCam.yaw || 0;
      const nextFrame = scene.reproject25d(targetCam, activeNow);
      baseHull = nextFrame.baseHull2d || nextFrame.hull2d || [];
      paintScene(nextFrame, false);
      paintNow(activeNow);
      applyZoomTransform(targetCam);
    };
    const orbitCleanup = bindSpiralOrbit25d({
      stage, svg, cfg, plugin, view, dialCenter, initialCam: liveCam, getHull: getLiveHull,
      onInteractStart: () => { clearOccluding(); hoverController.clearHover(); },
      onViewportChange: () => canvasProxy?.invalidateLayout(),
      onSettle: (finalCam) => {
        liveCam = finalCam;
        if (Math.abs((finalCam.yaw || 0) - renderedYaw) > 1e-5) {
          syncSvgFrame(finalCam);
        } else if (canvasProxy?.isActive()) {
          applyZoomTransform(finalCam);
        }
        canvasProxy?.deactivate();
      },
      onApplyCam: (nextCam, opts = {}) => {
        liveCam = nextCam;
        const yawChanged = Math.abs((nextCam.yaw || 0) - renderedYaw) > 1e-5;
        if (canvasProxy && opts.moving) {
          if (canvasProxy.isActive()) canvasProxy.render(nextCam, { moving: true });
          else canvasProxy.activate(nextCam, { moving: true });
          hullDirty = true;
          return;
        }
        if (yawChanged) syncSvgFrame(nextCam);
        else applyZoomTransform(nextCam);
      },
    });
    const runMorph = (opts) => (canvasProxy && typeof orbitCleanup.playMorph === "function"
      ? orbitCleanup.playMorph({
        ...opts,
        onFrame: (c, m) => (canvasProxy.isActive() ? canvasProxy.render(c, { morph: m, moving: true }) : canvasProxy.activate(c, { morph: m, moving: true })),
      })
      : opts.onDone?.(liveCam));
    const animateEnter25d = Boolean(view?._pending25dEnter);
    if (view) {
      view._pending25dEnter = false;
      view._exit25dTransition = (onDone) => {
        clearOccluding();
        hoverController.clearHover();
        runMorph({ fromMorph: 1, toMorph: 0, durMs: 300, resetToOrigin: true, onDone });
      };
    }
    if (animateEnter25d) {
      runMorph({ fromMorph: 0, toMorph: 1, durMs: 360, onDone: () => canvasProxy?.isActive() && canvasProxy.deactivate() });
    }
    view._spiral25dCleanup = () => {
      if (view) view._exit25dTransition = null;
      orbitCleanup();
      canvasProxy?.destroy();
    };
  }

  return { paintGapsAndSlots, paintSegs, paintTimed, paintNow, setHoverStatus: hoverController.setStatus, centerEl, centerSubEl, bounds };
}
