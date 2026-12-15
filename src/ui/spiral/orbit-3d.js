import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import {
  SPIRAL_25D_ZOOM_MAX,
  SPIRAL_25D_ZOOM_MIN,
  clampSpiral25dCam,
} from "../../core/spiral-math.js";
import { clockDay } from "../../core/time.js";
import { createTurntable25dController } from "../camera-25d.js";
import { observeDprChange } from "../canvas-25d-primitives.js";
import { bindContextMenu, observeStableWidth, svgEl } from "../dom-helpers.js";
import { mount25dHelpPopover } from "../help-popover-25d.js";

/**
 * Mount the 2.5D HUD elevation ruler and return a sync function for zoom updates.
 */
export function mount25dRuler(hudG, rl) {
  if (!hudG || !rl) return () => {};
  const rg = svgEl("g", { class: "naut-25d-ruler" }, hudG);
  svgEl("title", {}, rg).textContent = t("spiral.depth_25d_ruler_title");
  const topY = rl.ticks[rl.ticks.length - 1]?.y ?? rl.y0;
  const axisEl = svgEl("line", { x1: rl.x, y1: rl.y0, x2: rl.x, y2: topY, class: "naut-25d-ruler-axis" }, rg);
  const els = rl.ticks.map((tk) => {
    const tickEl = svgEl("line", { x1: rl.x - 2, y1: tk.y, x2: rl.x + 2.5, y2: tk.y, class: "naut-25d-ruler-tick" }, rg);
    const lblEl = svgEl("text", { x: rl.x + 4.5, y: tk.y, class: "naut-25d-ruler-lbl" }, rg);
    lblEl.textContent = tk.label;
    return { tickEl, lblEl, baseZ: tk.baseZ ?? tk.z, y0: rl.y0 };
  });
  return (zoom) => {
    if (!els.length) return;
    let minTopY = els[0].y0;
    let anyVisible = false;
    for (const tk of els) {
      const rawY = tk.y0 - tk.baseZ * zoom;
      const visible = rawY >= 8;
      if (visible) anyVisible = true;
      const ty = Math.max(8, rawY).toFixed(2);
      tk.tickEl.setAttribute("y1", ty);
      tk.tickEl.setAttribute("y2", ty);
      tk.lblEl.setAttribute("y", ty);
      if (tk.tickEl.style) tk.tickEl.style.opacity = visible ? "" : "0";
      if (tk.lblEl.style) tk.lblEl.style.opacity = visible ? "" : "0";
      if (visible && rawY < minTopY) minTopY = rawY;
    }
    axisEl.setAttribute("y2", minTopY.toFixed(2));
    if (rg.style) rg.style.opacity = anyVisible ? "" : "0";
  };
}

/**
 * Format 2.5D workload attribution sub-text for a hovered relief slice.
 */
export function format25dMomentSub(moment, baseSub = "") {
  if (!moment) return baseSub || "";
  const parts = [];
  if (moment.human) parts.push(t("spiral.depth_25d_attr_human"));
  if (moment.aiSessions > 0) {
    const aiTag = t("spiral.depth_25d_attr_ai_tpl", { v0: moment.aiSessions });
    parts.push(moment.aiTok > 0 ? `${aiTag}(${fmtTok(moment.aiTok)})` : aiTag);
  }
  if (moment.pomo) parts.push(t("spiral.depth_25d_attr_pomo"));
  if (moment.review) parts.push(t("spiral.depth_25d_attr_review"));
  if (moment.log) parts.push(t("spiral.depth_25d_attr_log"));
  if (moment.notes > 0) parts.push(t("spiral.depth_25d_attr_notes_tpl", { v0: moment.notes }));
  const detail = parts.length ? `${clockDay(moment.minute)} · ${parts.join(" + ")}` : "";
  if (detail && baseSub) return `${detail} · ${baseSub}`;
  return detail || baseSub || "";
}

/**
 * Delegate hover, occluding fade, moment readout, click, dblclick, and contextmenu events
 * for all 2.5D `<g class="naut-seg-3d">` slice nodes through a single parent `.naut-segs-g` container.
 */
export function bindSpiral25dSliceDelegation(segsG, state) {
  if (!segsG) return;
  const prevState = segsG._naut25dState;
  const nextState = {
    ...state,
    activeSegIdx: -1,
    activeSliceIdx: -1,
  };
  segsG._naut25dState = nextState;
  prevState?.onClearHover?.();
  if (segsG._naut25dBound) return;
  segsG._naut25dBound = true;

  const segElOf = (node) => node?.closest?.(".naut-seg-3d[data-seg-idx]") || null;
  const segFromEv = (e, st) => {
    const g = segElOf(e.target);
    return g ? st.segs[Number(g.getAttribute?.("data-seg-idx"))] || null : null;
  };
  const clearActive = (e) => {
    const st = segsG._naut25dState;
    if (!st || st.activeSegIdx < 0) return;
    st.setOccluding(null);
    st.segProxies[st.activeSegIdx]?.proxy._leave(e);
    st.activeSegIdx = -1;
    st.activeSliceIdx = -1;
  };

  segsG.addEventListener("mouseover", (e) => {
    const st = segsG._naut25dState;
    const g = segElOf(e.target);
    if (!st || !g) return;
    const segIdx = Number(g.getAttribute?.("data-seg-idx"));
    const sliceIdx = Number(g.getAttribute?.("data-slice-idx"));
    const slEntry = st.sliceStates[sliceIdx];
    if (!slEntry) return;
    const segChanged = segIdx !== st.activeSegIdx;
    if (segChanged) {
      if (st.activeSegIdx >= 0) st.segProxies[st.activeSegIdx]?.proxy._leave(e);
      st.activeSegIdx = segIdx;
      st.segProxies[segIdx]?.proxy._enter(e);
      st.setOccluding(slEntry.slice.flat ? null : segIdx);
    }
    if (sliceIdx !== st.activeSliceIdx) {
      st.activeSliceIdx = sliceIdx;
      st.onHoverSlice?.(slEntry, segChanged);
    }
  });
  segsG.addEventListener("mouseout", (e) => {
    const st = segsG._naut25dState;
    if (st && st.activeSegIdx >= 0 && !segElOf(e.relatedTarget)) clearActive(e);
  });
  segsG.addEventListener("mouseleave", clearActive);
  segsG.addEventListener("click", (e) => {
    const st = segsG._naut25dState;
    const seg = st ? segFromEv(e, st) : null;
    if (seg) st.onClickSeg?.(e, seg);
  });
  bindContextMenu(segsG, (e) => {
    const st = segsG._naut25dState;
    const seg = st ? segFromEv(e, st) : null;
    if (seg) st.onContextMenuSeg?.(e, seg);
  });
  segsG.addEventListener("dblclick", (e) => {
    const st = segsG._naut25dState;
    const seg = st ? segFromEv(e, st) : null;
    if (seg) st.onDblClickSeg?.(e, seg);
  });
}

/**
 * Mount interactive center-axis turntable rotation (`yaw`) and hull-gated `zoom`
 * controls onto the 2.5D daily spiral stage.
 */
export function bindSpiralOrbit25d({
  stage,
  svg,
  cfg,
  plugin,
  view,
  dialCenter = 160,
  initialCam = { yaw: 0, zoom: 1, panX: 0, panY: 0 },
  getHull = () => [],
  onInteractStart = null,
  onSettle = null,
  onViewportChange = null,
  onApplyCam,
}) {
  if (!stage || !svg || typeof onApplyCam !== "function") return () => {};
  const doc = stage.ownerDocument || svg.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const ac = typeof AbortController === "function" ? new AbortController() : null;
  const signal = ac?.signal;

  let applyRaf = 0;
  let moving = false;
  let settleTimer = 0;
  let destroyed = false;
  let zoomBtn = null;
  let zoomOutBtn = null;
  let zoomInBtn = null;
  let lastZoomText = null;
  let lastTransformed = null;
  let lastOutDisabled = null;
  let lastInDisabled = null;

  const cancelFrame = (id) => {
    if (id && typeof win?.cancelAnimationFrame === "function") win.cancelAnimationFrame(id);
  };
  const clearSettleTimer = () => {
    if (!settleTimer) return;
    win?.clearTimeout?.(settleTimer);
    settleTimer = 0;
  };

  let camCtrl = null;
  const setMoving = (next) => {
    if (moving === next) return;
    moving = next;
    if (!next && !destroyed && !signal?.aborted) onSettle?.(camCtrl.getCam());
    svg.classList?.toggle?.("is-25d-moving", next);
  };
  const markMoving = () => {
    clearSettleTimer();
    setMoving(true);
  };
  const scheduleSettle = (delayMs = 200) => {
    clearSettleTimer();
    if (typeof win?.setTimeout !== "function") {
      if (!camCtrl.isMotionActive()) setMoving(false);
      return;
    }
    settleTimer = win.setTimeout(() => {
      settleTimer = 0;
      if (!camCtrl.isMotionActive()) setMoving(false);
    }, delayMs);
  };
  const syncZoomBtn = (cam) => {
    const isTransformed = Math.abs(cam.yaw) > 0.02 || cam.zoom > 1.01 || Math.abs(cam.panX) > 1 || Math.abs(cam.panY) > 1;
    const pct = `${Math.round(cam.zoom * 100)}%`;
    const nextText = isTransformed ? `↺ ${pct}` : pct;
    if (zoomBtn) {
      if (nextText !== lastZoomText) {
        lastZoomText = nextText;
        zoomBtn.setText?.(nextText);
      }
      if (isTransformed !== lastTransformed) {
        lastTransformed = isTransformed;
        zoomBtn.classList?.toggle?.("is-transformed", isTransformed);
      }
    }
    const outDis = cam.zoom <= SPIRAL_25D_ZOOM_MIN + 0.001;
    if (zoomOutBtn && outDis !== lastOutDisabled) {
      lastOutDisabled = outDis;
      zoomOutBtn.disabled = outDis;
    }
    const inDis = cam.zoom >= SPIRAL_25D_ZOOM_MAX - 0.001;
    if (zoomInBtn && inDis !== lastInDisabled) {
      lastInDisabled = inDis;
      zoomInBtn.disabled = inDis;
    }
  };
  const scheduleApply = () => {
    if (typeof win?.requestAnimationFrame !== "function") {
      onApplyCam(camCtrl.getCam(), { moving: moving || camCtrl.isMotionActive() });
      return;
    }
    if (applyRaf) return;
    applyRaf = win.requestAnimationFrame(() => {
      applyRaf = 0;
      if (signal?.aborted) return;
      onApplyCam(camCtrl.getCam(), { moving: moving || camCtrl.isMotionActive() });
    });
  };
  const toSvgCoords = (ev) => {
    if (typeof svg.getScreenCTM === "function" && typeof DOMPoint === "function") {
      const ctm = svg.getScreenCTM();
      if (ctm) {
        const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
        return [p.x, p.y];
      }
    }
    const rect = svg.getBoundingClientRect?.();
    if (!rect || !rect.width || !rect.height) return [160, 160];
    const vb = String(svg.getAttribute?.("viewBox") || "0 0 320 310").trim().split(/\s+/).map(Number);
    const [vx, vy, vw, vh] = vb.length === 4 && vb.every(Number.isFinite) ? vb : [0, 0, 320, 310];
    return [
      vx + ((ev.clientX - rect.left) / rect.width) * vw,
      vy + ((ev.clientY - rect.top) / rect.height) * vh,
    ];
  };
  const getViewportScale = () => {
    const rect = svg.getBoundingClientRect?.();
    const vb = String(svg.getAttribute?.("viewBox") || "0 0 320 310").trim().split(/\s+/).map(Number);
    const vw = Number.isFinite(vb[2]) && vb[2] > 0 ? vb[2] : 320;
    const vh = Number.isFinite(vb[3]) && vb[3] > 0 ? vb[3] : 310;
    return rect?.width && rect?.height ? Math.min(vw / rect.width, vh / rect.height) : 1;
  };

  camCtrl = createTurntable25dController({
    targetEl: stage,
    win,
    signal,
    initialCam,
    clampCam: clampSpiral25dCam,
    center: dialCenter,
    toSceneCoords: toSvgCoords,
    getViewportScale,
    getHull,
    isEnabled: () => !plugin?.dragging,
    canStartDrag: (ev) => !ev.target?.closest?.(".naut-handle, .naut-handle-hit, button, .naut-25d-controls, .naut-25d-help-pop"),
    canDblClick: (ev) => !ev.target?.closest?.(".naut-seg-3d, .naut-handle, .naut-handle-hit, .naut-ai, .naut-hit, .naut-label-group, button, .naut-25d-controls, .naut-25d-help-pop"),
    onInteractStart: clearSettleTimer,
    onDragStart: () => {
      markMoving();
      onInteractStart?.();
    },
    onWheelAction: () => {
      markMoving();
      onInteractStart?.();
    },
    onChange: (cam, { moving: isMovingNow, final }) => {
      if (view) view._spiral25dCam = cam;
      syncZoomBtn(cam);
      if (isMovingNow) markMoving();
      if (camCtrl.isDragging()) scheduleApply();
      else onApplyCam(cam, { moving: isMovingNow || moving || camCtrl.isMotionActive() });
      if (final) scheduleSettle(200);
    },
    onDblClick: () => resetCam(),
  });

  function resetCam() {
    const cur = camCtrl.getCam();
    if (Math.abs(cur.yaw) < 0.005 && Math.abs(cur.zoom - 1) < 0.005 && Math.abs(cur.panX) < 0.5 && Math.abs(cur.panY) < 0.5) {
      camCtrl.cancelMotions();
      const zero = camCtrl.setCam({ yaw: 0, zoom: 1, panX: 0, panY: 0 }, { notify: true, moving: false, final: true });
      if (view) view._spiral25dCam = null;
      syncZoomBtn(zero);
      return;
    }
    markMoving();
    camCtrl.animateTo({
      toYaw: 0,
      toZoom: 1,
      toPanX: 0,
      toPanY: 0,
      durMs: 300,
      updateCam: true,
      onDone: () => {
        if (view) view._spiral25dCam = null;
        scheduleSettle(80);
      },
    });
  }

  if (typeof stage.createDiv === "function") {
    const bar = stage.createDiv({ cls: "naut-25d-controls" });
    const isHigh = cfg?.spiral25dAngle === "high";
    const angleTitle = isHigh ? t("spiral.depth_25d_angle_high") : t("spiral.depth_25d_angle_iso");
    const angleBtn = bar.createEl("button", {
      cls: "naut-25d-ctrl-btn" + (isHigh ? " is-active" : ""),
      text: isHigh ? t("overview.cam_side") : t("overview.cam_iso"),
      attr: {
        type: "button",
        title: angleTitle,
        "aria-label": isHigh ? t("spiral.depth_25d_angle_iso") : t("spiral.depth_25d_angle_high"),
        "aria-pressed": isHigh ? "true" : "false",
      },
    });
    angleBtn.onclick = () => {
      if (cfg) cfg.spiral25dAngle = isHigh ? "iso" : "high";
      if (view) view._spiral25dCam = camCtrl.getCam();
      plugin?.saveSoon?.();
      view?.render?.({ force: true });
    };

    zoomOutBtn = bar.createEl("button", {
      cls: "naut-25d-ctrl-btn is-step",
      text: "−",
      attr: { type: "button", "aria-label": t("spiral.depth_25d_zoom_out") },
    });
    zoomOutBtn.onclick = () => { markMoving(); camCtrl.steerZoom(1 / 1.35); };

    zoomBtn = bar.createEl("button", {
      cls: "naut-25d-ctrl-btn is-zoom-pct",
      text: `${Math.round(camCtrl.getCam().zoom * 100)}%`,
      attr: { type: "button", title: t("spiral.depth_25d_reset_cam"), "aria-label": t("spiral.depth_25d_reset_cam") },
    });
    zoomBtn.onclick = () => resetCam();

    zoomInBtn = bar.createEl("button", {
      cls: "naut-25d-ctrl-btn is-step",
      text: "+",
      attr: { type: "button", "aria-label": t("spiral.depth_25d_zoom_in") },
    });
    zoomInBtn.onclick = () => { markMoving(); camCtrl.steerZoom(1.35); };

    mount25dHelpPopover({
      btnParent: bar,
      popParent: stage,
      btnClass: "naut-25d-ctrl-btn is-help",
      activeClass: "is-active",
      popClass: "naut-25d-help-pop",
      btnTitle: t("spiral.depth_25d_help_btn"),
      getContent: () => ({
        title: t("spiral.depth_25d_help_title"),
        rows: [
          [t("overview.help_3d_k_path"), t("spiral.depth_25d_help_path")],
          [t("overview.help_3d_k_height"), t("spiral.depth_25d_help_height")],
          [t("overview.help_3d_k_layer"), t("spiral.depth_25d_help_flat")],
        ],
        foot: t("spiral.depth_25d_help_gestures"),
      }),
      signal,
    });
    syncZoomBtn(camCtrl.getCam());
  }

  observeDprChange(win, signal, () => {
    if (!destroyed && !signal?.aborted) {
      onViewportChange?.();
      onApplyCam(camCtrl.getCam(), { moving: moving || camCtrl.isMotionActive() });
    }
  });
  observeStableWidth(stage, () => {
    if (!destroyed && !signal?.aborted) onViewportChange?.();
  }, { win, signal, debounceMs: 0, threshold: 2 });

  const playMorph = ({ fromMorph = 0, toMorph = 1, durMs = 340, resetToOrigin = false, onFrame, onDone }) => {
    clearSettleTimer();
    const cur = camCtrl.getCam();
    camCtrl.animateTo({
      fromCam: cur,
      toYaw: resetToOrigin ? 0 : cur.yaw,
      toZoom: resetToOrigin ? 1 : cur.zoom,
      toPanX: resetToOrigin ? 0 : cur.panX,
      toPanY: resetToOrigin ? 0 : cur.panY,
      fromExtra: { morph: fromMorph },
      toExtra: { morph: toMorph },
      durMs,
      updateCam: false,
      frameOnImmediate: false,
      onFrame: (nextCam, extra) => onFrame?.(nextCam, extra?.morph ?? toMorph),
      onDone: (endCam) => onDone?.(endCam),
    });
  };

  const cleanup = () => {
    destroyed = true;
    ac?.abort();
    clearSettleTimer();
    camCtrl.destroy();
    cancelFrame(applyRaf);
    applyRaf = 0;
    setMoving(false);
  };
  cleanup.playMorph = playMorph;
  return cleanup;
}
