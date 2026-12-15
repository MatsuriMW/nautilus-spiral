import { classifyWheel25d, easeOutCubic, isPointInConvexHull } from "../core/projection-25d.js";

const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

/**
 * Shared 2.5D turntable camera controller for Daily Spiral and Overview Dial/Cycle views.
 * Unifies yaw/zoom/pan physics, inertia, anchor zoom, discrete Windows wheel softening,
 * Shift+wheel rotation, middle-click autoscroll suppression, and blur/lostcapture recovery.
 */
export function createTurntable25dController({
  targetEl,
  win = globalThis,
  signal,
  initialCam = { yaw: 0, zoom: 1, panX: 0, panY: 0 },
  clampCam,
  center = 160,
  toSceneCoords,
  getViewportScale = () => 1,
  getHull = () => [],
  isEnabled = () => true,
  canStartDrag = () => true,
  canDblClick = () => true,
  onChange,
  onInteractStart,
  onWheelAction,
  onDragStart,
  onDragEnd,
  onClick,
  onHover,
  onLeave,
  onDblClick,
}) {
  let cam = clampCam(initialCam);
  let targetZoom = cam.zoom;
  let targetPanX = cam.panX;
  let targetPanY = cam.panY;
  let pendingYaw = 0;
  let animRaf = 0;
  let inertiaRaf = 0;
  let zoomRaf = 0;
  let yawRaf = 0;
  let velYaw = 0;
  let drag = null;
  const touchPoints = new Map();
  let pinch = null;
  let suppressClickUntil = 0;
  let destroyed = false;

  const isAborted = () => Boolean(destroyed || signal?.aborted);
  const prefersReducedMotion = () => Boolean(win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const cancelFrame = (id) => {
    if (id && typeof win?.cancelAnimationFrame === "function") win.cancelAnimationFrame(id);
  };
  const isMotionActive = () => Boolean(drag?.moved || pinch || animRaf || inertiaRaf || zoomRaf || yawRaf);

  const cancelMotions = () => {
    cancelFrame(animRaf);
    cancelFrame(inertiaRaf);
    cancelFrame(zoomRaf);
    cancelFrame(yawRaf);
    animRaf = 0;
    inertiaRaf = 0;
    zoomRaf = 0;
    yawRaf = 0;
    velYaw = 0;
    pendingYaw = 0;
    targetZoom = cam.zoom;
    targetPanX = cam.panX;
    targetPanY = cam.panY;
  };

  const setCam = (nextCam, { notify = true, moving = false, final = !moving, syncTargets = true } = {}) => {
    cam = clampCam(nextCam);
    if (syncTargets) {
      targetZoom = cam.zoom;
      targetPanX = cam.panX;
      targetPanY = cam.panY;
    }
    if (notify) onChange?.(cam, { moving, final });
    return cam;
  };

  const steerZoom = (factor, anchor = null) => {
    if (!isEnabled() || isAborted()) return;
    cancelFrame(animRaf);
    cancelFrame(inertiaRaf);
    animRaf = 0;
    inertiaRaf = 0;
    velYaw = 0;
    const prevZoom = targetZoom;
    const zoomed = clampCam({ ...cam, zoom: prevZoom * factor, panX: targetPanX, panY: targetPanY });
    let nextPanX = zoomed.panX;
    let nextPanY = zoomed.panY;
    if (anchor && prevZoom > 1e-4) {
      const ratio = zoomed.zoom / prevZoom;
      nextPanX = anchor[0] - center - (anchor[0] - center - targetPanX) * ratio;
      nextPanY = anchor[1] - center - (anchor[1] - center - targetPanY) * ratio;
    }
    const clampedTarget = clampCam({ ...cam, zoom: zoomed.zoom, panX: nextPanX, panY: nextPanY });
    targetZoom = clampedTarget.zoom;
    targetPanX = clampedTarget.panX;
    targetPanY = clampedTarget.panY;
    if (prefersReducedMotion() || typeof win?.requestAnimationFrame !== "function") {
      setCam(clampedTarget, { notify: true, moving: false, final: true });
      return;
    }
    onChange?.(cam, { moving: true, final: false });
    if (zoomRaf) return;
    const step = () => {
      if (isAborted() || !isEnabled()) {
        zoomRaf = 0;
        return;
      }
      const diff = targetZoom - cam.zoom;
      const dx = targetPanX - cam.panX;
      const dy = targetPanY - cam.panY;
      if (Math.abs(diff) <= 0.001 && Math.abs(dx) <= 0.15 && Math.abs(dy) <= 0.15) {
        zoomRaf = 0;
        setCam({ ...cam, zoom: targetZoom, panX: targetPanX, panY: targetPanY }, { notify: true, moving: false, final: true });
        return;
      }
      setCam({
        ...cam,
        zoom: cam.zoom + diff * 0.34,
        panX: cam.panX + dx * 0.34,
        panY: cam.panY + dy * 0.34,
      }, { notify: true, moving: true, final: false, syncTargets: false });
      zoomRaf = win.requestAnimationFrame(step);
    };
    zoomRaf = win.requestAnimationFrame(step);
  };

  const steerYaw = (deltaYaw) => {
    if (!isEnabled() || isAborted()) return;
    cancelFrame(animRaf);
    cancelFrame(inertiaRaf);
    animRaf = 0;
    inertiaRaf = 0;
    velYaw = 0;
    pendingYaw += deltaYaw;
    if (prefersReducedMotion() || typeof win?.requestAnimationFrame !== "function") {
      const d = pendingYaw;
      pendingYaw = 0;
      setCam({ ...cam, yaw: cam.yaw + d }, { notify: true, moving: false, final: true });
      return;
    }
    onChange?.(cam, { moving: true, final: false });
    if (yawRaf) return;
    const step = () => {
      if (isAborted() || !isEnabled()) {
        yawRaf = 0;
        return;
      }
      if (Math.abs(pendingYaw) <= 0.0008) {
        const rest = pendingYaw;
        pendingYaw = 0;
        yawRaf = 0;
        setCam({ ...cam, yaw: cam.yaw + rest }, { notify: true, moving: false, final: true });
        return;
      }
      const stepDelta = pendingYaw * 0.36;
      pendingYaw -= stepDelta;
      setCam({ ...cam, yaw: cam.yaw + stepDelta }, { notify: true, moving: true, final: false, syncTargets: false });
      yawRaf = win.requestAnimationFrame(step);
    };
    yawRaf = win.requestAnimationFrame(step);
  };

  const startInertia = () => {
    if (prefersReducedMotion() || typeof win?.requestAnimationFrame !== "function" || Math.abs(velYaw) < 0.002) {
      onChange?.(cam, { moving: false, final: true });
      return;
    }
    const step = () => {
      if (isAborted() || !isEnabled()) {
        inertiaRaf = 0;
        return;
      }
      velYaw *= 0.91;
      const done = Math.abs(velYaw) < 0.0015;
      if (done) inertiaRaf = 0;
      setCam({ ...cam, yaw: cam.yaw + velYaw }, { notify: true, moving: !done, final: done, syncTargets: false });
      if (!done) inertiaRaf = win.requestAnimationFrame(step);
    };
    inertiaRaf = win.requestAnimationFrame(step);
  };

  const animateTo = ({
    fromCam = cam,
    toYaw = cam.yaw,
    toZoom = cam.zoom,
    toPanX = cam.panX,
    toPanY = cam.panY,
    fromExtra = null,
    toExtra = null,
    durMs = 340,
    updateCam = true,
    frameOnImmediate = true,
    onFrame = null,
    onDone = null,
  } = {}) => {
    cancelMotions();
    const startCam = clampCam(fromCam);
    const endCam = clampCam({ ...cam, yaw: toYaw, zoom: toZoom, panX: toPanX, panY: toPanY });
    if (prefersReducedMotion() || typeof win?.requestAnimationFrame !== "function" || !(durMs > 0)) {
      if (updateCam) setCam(endCam, { notify: false, syncTargets: true });
      if (frameOnImmediate) {
        if (onFrame) onFrame(endCam, toExtra, 1);
        else onChange?.(endCam, { moving: false, final: true });
      }
      onDone?.(endCam, toExtra);
      return;
    }
    const twoPi = Math.PI * 2;
    let dyaw = endCam.yaw - startCam.yaw;
    if (dyaw > Math.PI) dyaw -= twoPi;
    else if (dyaw < -Math.PI) dyaw += twoPi;
    const extraKeys = toExtra ? Object.keys(toExtra) : [];
    const interpExtra = (ep) => {
      if (!extraKeys.length) return null;
      const out = {};
      for (const k of extraKeys) {
        const a = fromExtra?.[k] ?? toExtra[k];
        const b = toExtra[k];
        out[k] = typeof a === "number" && typeof b === "number" ? a + (b - a) * ep : b;
      }
      return out;
    };
    const t0 = nowMs();
    const step = (ts) => {
      if (isAborted()) return;
      const p = Math.min(1, Math.max(0, (ts - t0) / durMs));
      const ep = easeOutCubic(p);
      const curCam = clampCam({
        ...cam,
        yaw: startCam.yaw + dyaw * ep,
        zoom: startCam.zoom + (endCam.zoom - startCam.zoom) * ep,
        panX: startCam.panX + (endCam.panX - startCam.panX) * ep,
        panY: startCam.panY + (endCam.panY - startCam.panY) * ep,
      });
      const curExtra = interpExtra(ep);
      if (updateCam) setCam(curCam, { notify: false, syncTargets: true });
      const done = p >= 1;
      if (done) animRaf = 0;
      if (onFrame) onFrame(curCam, curExtra, p);
      else onChange?.(curCam, { moving: !done, final: done });
      if (!done) {
        animRaf = win.requestAnimationFrame(step);
      } else {
        onDone?.(curCam, curExtra);
      }
    };
    if (onFrame) onFrame(startCam, fromExtra || interpExtra(0), 0);
    animRaf = win.requestAnimationFrame(step);
  };

  const endDrag = (ev, isPointerUp = false) => {
    if (!drag) return;
    if (ev?.pointerId != null && ev.pointerId !== drag.id) return;
    const wasMoved = drag.moved;
    const wasAxis = drag.axis;
    drag = null;
    targetEl?.classList?.remove?.("is-dragging");
    if (!wasMoved) {
      if (isPointerUp) onClick?.(ev);
      return;
    }
    suppressClickUntil = nowMs() + 120;
    onDragEnd?.({ wasMoved, wasAxis, ev });
    if (wasAxis === "yaw") startInertia();
    else onChange?.(cam, { moving: false, final: true });
  };

  const listenOpts = signal ? { signal } : undefined;
  const captureOpts = signal ? { capture: true, signal } : true;
  if (typeof targetEl?.addEventListener === "function") {
    targetEl.addEventListener("mousedown", (ev) => {
      if (ev.button === 1 && isEnabled()) ev.preventDefault();
    }, listenOpts);
    targetEl.addEventListener("auxclick", (ev) => {
      if (ev.button === 1 && isEnabled()) ev.preventDefault();
    }, listenOpts);
    targetEl.addEventListener("click", (ev) => {
      if (nowMs() < suppressClickUntil) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, captureOpts);
    targetEl.addEventListener("contextmenu", () => {
      if (drag && !drag.moved) drag = null;
    }, listenOpts);
    targetEl.addEventListener("pointerdown", (ev) => {
      if (!isEnabled() || (ev.button !== 0 && ev.button !== 1) || !canStartDrag(ev)) return;
      if (ev.pointerType === "touch") {
        touchPoints.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (touchPoints.size === 2) {
          drag = null;
          cancelMotions();
          const pts = [...touchPoints.values()];
          const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          const rawSc = Number(getViewportScale());
          pinch = {
            dist,
            zoom: cam.zoom,
            panX: cam.panX,
            panY: cam.panY,
            midX,
            midY,
            anchorScene: toSceneCoords({ clientX: midX, clientY: midY }),
            scale: Number.isFinite(rawSc) && rawSc > 0 ? rawSc : 1,
          };
          targetEl.classList?.add?.("is-dragging");
          onInteractStart?.();
          onDragStart?.();
          return;
        }
        if (touchPoints.size > 2) return;
      }
      if (ev.button === 1) ev.preventDefault();
      cancelMotions();
      drag = { id: ev.pointerId, btn: ev.button, sx: ev.clientX, sy: ev.clientY, lx: ev.clientX, ly: ev.clientY, moved: false, axis: null };
      onInteractStart?.();
    }, listenOpts);
    targetEl.addEventListener("pointermove", (ev) => {
      if (!isEnabled()) return;
      if (ev.pointerType === "touch" && touchPoints.has(ev.pointerId)) {
        touchPoints.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
        if (pinch && touchPoints.size >= 2) {
          const pts = [...touchPoints.values()];
          const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
          const midX = (pts[0].x + pts[1].x) / 2;
          const midY = (pts[0].y + pts[1].y) / 2;
          const zoomed = clampCam({ ...cam, zoom: pinch.zoom * (dist / pinch.dist), panX: pinch.panX, panY: pinch.panY });
          const ratio = pinch.zoom > 1e-4 ? zoomed.zoom / pinch.zoom : 1;
          const ax = pinch.anchorScene[0];
          const ay = pinch.anchorScene[1];
          const nextPanX = ax - center - (ax - center - pinch.panX) * ratio + (midX - pinch.midX) * pinch.scale;
          const nextPanY = ay - center - (ay - center - pinch.panY) * ratio + (midY - pinch.midY) * pinch.scale;
          velYaw = 0;
          setCam({ ...cam, zoom: zoomed.zoom, panX: nextPanX, panY: nextPanY }, { notify: true, moving: true, final: false });
          return;
        }
      }
      if (drag && ev.pointerId === drag.id) {
        const dx = ev.clientX - drag.lx;
        const dy = ev.clientY - drag.ly;
        drag.lx = ev.clientX;
        drag.ly = ev.clientY;
        if (!drag.moved) {
          const totalDx = ev.clientX - drag.sx;
          const totalDy = ev.clientY - drag.sy;
          if (Math.hypot(totalDx, totalDy) <= 4) return;
          drag.axis = (drag.btn === 1 || (cam.zoom > 1.02 && !ev.shiftKey))
            ? "pan"
            : (Math.abs(totalDx) >= Math.abs(totalDy) ? "yaw" : "zoom");
          if (drag.axis === "pan") {
            const rawSc = Number(getViewportScale());
            drag.scale = Number.isFinite(rawSc) && rawSc > 0 ? rawSc : 1;
          } else {
            drag.scale = 1;
          }
          drag.moved = true;
          targetEl.classList?.add?.("is-dragging");
          try { targetEl.setPointerCapture?.(ev.pointerId); } catch { /* synthetic pointers may not be capturable */ }
          onDragStart?.();
        }
        if (drag.axis === "pan") {
          velYaw = 0;
          const sc = drag.scale || 1;
          setCam({ ...cam, panX: cam.panX + dx * sc, panY: cam.panY + dy * sc }, { notify: true, moving: true, final: false });
        } else if (drag.axis === "zoom") {
          velYaw = 0;
          setCam({ ...cam, zoom: cam.zoom * Math.exp(-dy * 0.008) }, { notify: true, moving: true, final: false });
        } else {
          velYaw = -dx * 0.0085;
          setCam({ ...cam, yaw: cam.yaw + velYaw }, { notify: true, moving: true, final: false });
        }
        return;
      }
      onHover?.(ev);
    }, listenOpts);
    const onTouchUp = (ev, isPointerUp) => {
      if (ev?.pointerId != null) touchPoints.delete(ev.pointerId);
      if (pinch && touchPoints.size < 2) {
        pinch = null;
        drag = null;
        targetEl?.classList?.remove?.("is-dragging");
        suppressClickUntil = nowMs() + 200;
        onDragEnd?.({ wasMoved: true, wasAxis: "zoom", ev });
        onChange?.(cam, { moving: false, final: true });
        return;
      }
      endDrag(ev, isPointerUp);
    };
    targetEl.addEventListener("pointerup", (ev) => onTouchUp(ev, true), listenOpts);
    targetEl.addEventListener("pointercancel", (ev) => onTouchUp(ev, false), listenOpts);
    targetEl.addEventListener("lostpointercapture", (ev) => onTouchUp(ev, false), listenOpts);
    targetEl.addEventListener("pointerleave", () => {
      if (!drag) onLeave?.();
    }, listenOpts);
    targetEl.addEventListener("wheel", (ev) => {
      if (!isEnabled()) return;
      const [mx, my] = toSceneCoords(ev);
      if (!isPointInConvexHull(mx, my, getHull(), 6)) return;
      const action = classifyWheel25d(ev);
      if (action.kind === "none") return;
      ev.preventDefault();
      onWheelAction?.();
      if (action.kind === "yaw") steerYaw(action.deltaYaw);
      else steerZoom(action.factor, [mx, my]);
    }, signal ? { passive: false, signal } : { passive: false });
    targetEl.addEventListener("dblclick", (ev) => {
      if (isEnabled() && canDblClick(ev)) onDblClick?.(ev);
    }, listenOpts);
  }

  win?.addEventListener?.("blur", () => { touchPoints.clear(); pinch = null; endDrag(null); }, listenOpts);

  return {
    getCam: () => cam,
    setCam,
    isMotionActive,
    isDragging: () => Boolean(drag?.moved || pinch),
    cancelMotions,
    steerZoom,
    steerYaw,
    animateTo,
    destroy: () => {
      destroyed = true;
      drag = null;
      pinch = null;
      touchPoints.clear();
      cancelMotions();
      targetEl?.classList?.remove?.("is-dragging");
    },
  };
}
