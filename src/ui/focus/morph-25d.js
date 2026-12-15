import { projectRawPoint25d } from "../../core/spiral-25d.js";
import { buildSpiral25dSegColors, clampCanvasDpr, createOffscreenLayer, fillQuad, parseViewBox, strokeLine } from "../canvas-25d-primitives.js";
import { readNautTheme } from "../theme-tokens.js";

const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Capture CSS color tokens once from `.naut-root` so 60 FPS Canvas morphing runs with zero DOM reads.
 */
export function captureFocusMorphPalette(rootEl) {
  const { bg, shade, border, now, done, task, event, prio, main, review, game, toneColors } = readNautTheme(rootEl);
  return { bg, shade, border, now, done, task, event, prio, main, review, game, toneColors };
}

function resolveSegmentColors(seg, palette) {
  const built = buildSpiral25dSegColors(seg, palette);
  return {
    top: built.top,
    wall: built.wallOut,
    cap: built.wallCap,
    ridge: built.ridge,
    flatFill: built.flatFill,
    flatStroke: built.flatStroke,
    opacity: built.opacity,
  };
}

function projectWithCam(x, y, z, { c, pitch, cosY, sinY, zoom, panX, panY }) {
  const [px, py] = projectRawPoint25d(x, y, z, { c, pitch, cosY, sinY, zoom });
  return [px + panX, py + panY];
}

function fitViewBoxToBox(vb, bx, by, bw, bh) {
  const s = Math.min(bw / Math.max(1, vb.w), bh / Math.max(1, vb.h));
  const ox = bx + (bw - vb.w * s) / 2 - vb.x * s;
  const oy = by + (bh - vb.h * s) / 2 - vb.y * s;
  return (x, y) => [x * s + ox, y * s + oy];
}

function mapQuad(pts, mapFn) {
  const [x0, y0] = mapFn(pts[0], pts[1]);
  const [x1, y1] = mapFn(pts[2], pts[3]);
  const [x2, y2] = mapFn(pts[4], pts[5]);
  const [x3, y3] = mapFn(pts[6], pts[7]);
  return [x0, y0, x1, y1, x2, y2, x3, y3];
}

function buildContextSlices(mesh, camParams, winStart, winEnd, palette, mapPt) {
  const out = [];
  for (const seed of mesh.segments || []) {
    const meta = seed.staticSeg || seed;
    const cls = String(meta.cls || "");
    const colors = resolveSegmentColors({
      toneCls: meta.toneCls,
      calColor: meta.calColor,
      worked: cls.includes("naut-worked"),
      done: cls.includes("naut-done-event") || cls.includes("naut-expired-event"),
      kind: meta.item?.kind,
    }, palette);
    for (const run of seed.skeleton?.runs || []) {
      const m = run.ts.length - 1;
      for (let i = 0; i < m; i++) {
        const midT = (run.ts[i] + run.ts[i + 1]) / 2;
        if (midT >= winStart && midT <= winEnd) continue;
        const zb0 = run.zBot[i], zb1 = run.zBot[i + 1];
        const zt0 = run.zTop[i], zt1 = run.zTop[i + 1];
        const [oxB0, oyB0] = mapPt(...projectWithCam(run.ox[i], run.oy[i], zb0, camParams));
        const [oxB1, oyB1] = mapPt(...projectWithCam(run.ox[i + 1], run.oy[i + 1], zb1, camParams));
        const [oxT0, oyT0] = mapPt(...projectWithCam(run.ox[i], run.oy[i], zt0, camParams));
        const [oxT1, oyT1] = mapPt(...projectWithCam(run.ox[i + 1], run.oy[i + 1], zt1, camParams));
        const [ixT0, iyT0] = mapPt(...projectWithCam(run.ix[i], run.iy[i], zt0, camParams));
        const [ixT1, iyT1] = mapPt(...projectWithCam(run.ix[i + 1], run.iy[i + 1], zt1, camParams));
        out.push({
          opacity: colors.opacity,
          wallColor: colors.wall,
          topColor: colors.top,
          wall: [oxB0, oyB0, oxT0, oyT0, oxT1, oyT1, oxB1, oyB1],
          top: [ixT0, iyT0, oxT0, oyT0, oxT1, oyT1, ixT1, iyT1],
        });
      }
    }
  }
  return out;
}

function buildFocusMorphItems(focusModel, rawPt, camParams, palette, spiralMap, focusMap) {
  const extrudedMorphs = [];
  const flatMorphs = [];

  for (const seg of focusModel.segments || []) {
    const colors = resolveSegmentColors(seg, palette);
    const halfW = 7.5;
    const dr = seg.laneOffset || 0;

    for (const run of seg.sampleRuns || []) {
      const m = run.ts.length - 1;
      for (let i = 0; i < m; i++) {
        const t0 = run.ts[i], t1 = run.ts[i + 1];
        const zb0 = run.zBot[i], zb1 = run.zBot[i + 1];
        const zt0 = run.zTop[i], zt1 = run.zTop[i + 1];
        const [sox0, soy0] = rawPt(t0, dr + halfW);
        const [sox1, soy1] = rawPt(t1, dr + halfW);
        const [six0, siy0] = rawPt(t0, dr - halfW);
        const [six1, siy1] = rawPt(t1, dr - halfW);

        const sWall = mapQuad([
          ...projectWithCam(six0, siy0, zb0, camParams),
          ...projectWithCam(six0, siy0, zt0, camParams),
          ...projectWithCam(six1, siy1, zt1, camParams),
          ...projectWithCam(six1, siy1, zb1, camParams),
        ], spiralMap);
        const sTop = mapQuad([
          ...projectWithCam(six0, siy0, zt0, camParams),
          ...projectWithCam(sox0, soy0, zt0, camParams),
          ...projectWithCam(sox1, soy1, zt1, camParams),
          ...projectWithCam(six1, siy1, zt1, camParams),
        ], spiralMap);

        const x0 = run.xs[i], x1 = run.xs[i + 1];
        const yFront = run.yFront, yBack = run.yBack, dx = run.dx;
        const fWall = mapQuad([
          x0, yFront - zb0,
          x0, yFront - zt0,
          x1, yFront - zt1,
          x1, yFront - zb1,
        ], focusMap);
        const fTop = mapQuad([
          x0, yFront - zt0,
          x0 + dx, yBack - zt0,
          x1 + dx, yBack - zt1,
          x1, yFront - zt1,
        ], focusMap);
        extrudedMorphs.push({ colors, sWall, fWall, sTop, fTop });
      }
    }

    if (seg.flatSamples) {
      const { ts, xs, yFront, yBack, dx } = seg.flatSamples;
      for (let i = 0; i < ts.length - 1; i++) {
        const t0 = ts[i], t1 = ts[i + 1];
        const [sox0, soy0] = rawPt(t0, dr + halfW);
        const [sox1, soy1] = rawPt(t1, dr + halfW);
        const [six0, siy0] = rawPt(t0, dr - halfW);
        const [six1, siy1] = rawPt(t1, dr - halfW);
        const sQuad = mapQuad([
          ...projectWithCam(six0, siy0, 0, camParams),
          ...projectWithCam(sox0, soy0, 0, camParams),
          ...projectWithCam(sox1, soy1, 0, camParams),
          ...projectWithCam(six1, siy1, 0, camParams),
        ], spiralMap);
        const fQuad = mapQuad([
          xs[i], yFront,
          xs[i] + dx, yBack,
          xs[i + 1] + dx, yBack,
          xs[i + 1], yFront,
        ], focusMap);
        flatMorphs.push({ colors, sQuad, fQuad });
      }
    }
  }
  return { extrudedMorphs, flatMorphs };
}

/**
 * Play a smooth Canvas 2D unroll/coil morph transition between the 2.5D Spiral and the 1-hour Horizontal Scroll.
 * Runs only during the brief animation window (`~320ms`) and removes its canvas cleanly on completion.
 */
export function playFocusMorph25d({
  stage,
  targetSvg = null,
  sourceRect = null,
  spiralScene,
  spiralCam = { yaw: 0, zoom: 1, panX: 0, panY: 0 },
  focusModel,
  palette,
  direction = "enter",
  durMs = 320,
  onDone,
}) {
  const doc = stage?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const mesh = spiralScene?.mesh25d;
  const rawPt = spiralScene?.geometry?.rawPt || spiralScene?.geometry?.pt;
  const reduced = Boolean(win?.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  if (!stage || !doc || !win || !mesh || typeof rawPt !== "function" || !focusModel || reduced || typeof win.requestAnimationFrame !== "function") {
    onDone?.();
    return () => {};
  }

  const canvas = doc.createElement("canvas");
  const ctx = typeof canvas?.getContext === "function" ? canvas.getContext("2d") : null;
  if (!ctx) {
    onDone?.();
    return () => {};
  }

  const rect = stage.getBoundingClientRect?.();
  const cssW = Math.max(240, rect?.width || 360);
  const cssH = Math.max(220, rect?.height || 270);
  const svgNode = targetSvg || stage.querySelector?.("svg");
  const svgRect = svgNode?.getBoundingClientRect?.();
  const hasSvgRect = Boolean(svgRect && svgRect.width > 0 && svgRect.height > 0);
  const targetBox = hasSvgRect && rect
    ? { x: svgRect.left - rect.left, y: svgRect.top - rect.top, w: svgRect.width, h: svgRect.height }
    : { x: 0, y: 0, w: cssW, h: cssH };

  const spiralVb = parseViewBox(spiralScene.labelsLayout?.viewBox || spiralScene.defaultViewBox, { x: 0, y: 4, w: 320, h: 278 });
  const focusVb = parseViewBox(focusModel.viewBox, { x: 0, y: 0, w: 320, h: 220 });
  const focusBoxW = cssW;
  const focusBoxX = (cssW - focusBoxW) / 2;

  let spiralBox;
  if (direction === "exit") {
    spiralBox = targetBox;
  } else if (sourceRect && rect && sourceRect.width > 0 && sourceRect.height > 0) {
    const dy = Math.max(-160, Math.min(160, sourceRect.top - rect.top));
    spiralBox = { x: sourceRect.left - rect.left, y: dy, w: sourceRect.width, h: sourceRect.height };
  } else {
    const natW = Math.min(cssW, spiralScene.showLabels ? cssW : 340);
    const natH = natW * (spiralVb.h / Math.max(1, spiralVb.w));
    spiralBox = { x: (cssW - natW) / 2, y: 0, w: natW, h: natH };
  }

  const minY = Math.min(0, spiralBox.y);
  const maxY = Math.max(cssH, spiralBox.y + spiralBox.h);
  const canvasH = Math.max(220, maxY - minY);

  const dpr = clampCanvasDpr(win, { moving: true, cssSize: Math.max(cssW, canvasH) });
  canvas.className = "naut-focus-morph-canvas";
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(canvasH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${canvasH}px`;
  if (minY !== 0) canvas.style.top = `${minY}px`;
  stage.appendChild(canvas);

  const yaw = spiralCam?.yaw || 0;
  const zoom = spiralCam?.zoom || 1;
  const camParams = {
    c: mesh.c || 160,
    pitch: mesh.pitch ?? 0.68,
    cosY: Math.cos(yaw),
    sinY: Math.sin(yaw),
    zoom,
    panX: spiralCam?.panX || 0,
    panY: spiralCam?.panY || 0,
  };

  const spiralMap = fitViewBoxToBox(spiralVb, spiralBox.x, spiralBox.y, spiralBox.w, spiralBox.h);
  const focusMap = direction === "enter"
    ? fitViewBoxToBox(focusVb, targetBox.x, targetBox.y, targetBox.w, targetBox.h)
    : fitViewBoxToBox(focusVb, focusBoxX, 0, focusBoxW, cssH);

  const contextSlices = buildContextSlices(mesh, camParams, focusModel.winStart, focusModel.winEnd, palette, spiralMap);
  const { extrudedMorphs, flatMorphs } = buildFocusMorphItems(focusModel, rawPt, camParams, palette, spiralMap, focusMap);

  const focusNow = Number.isFinite(focusModel.now) ? focusModel.now : (focusModel.winStart + 15);
  const fNow = focusModel.nowMarker || null;
  let sNowBase = null, sNowTop = null, fNowBase = null, fNowTop = null;
  if (fNow) {
    const [rNowX, rNowY] = rawPt(focusNow, 0);
    const sNowZ = Math.max(12, (spiralScene.workload25d ? spiralScene.workload25d.heightAt(focusNow, { maxZ: mesh.maxZ || 44 }) : 0) + 6);
    sNowBase = spiralMap(...projectWithCam(rNowX, rNowY, 0, camParams));
    sNowTop = spiralMap(...projectWithCam(rNowX, rNowY, sNowZ, camParams));
    fNowBase = focusMap(fNow.baseX, fNow.baseY);
    fNowTop = focusMap(fNow.topX, fNow.topY);
  }
  const spiralCenter = spiralMap(camParams.c, camParams.c);
  const contextLayer = contextSlices.length
    ? createOffscreenLayer(doc, canvas, ctx, canvas.width, canvas.height)
    : null;
  if (contextLayer) {
    const cctx = contextLayer.ctx;
    cctx.setTransform(dpr, 0, 0, dpr, 0, -minY * dpr);
    for (const s of contextSlices) {
      cctx.globalAlpha = s.opacity;
      fillQuad(cctx, ...s.wall, s.wallColor);
      fillQuad(cctx, ...s.top, s.topColor);
    }
    cctx.globalAlpha = 1;
  }

  let rafId = 0;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (rafId && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(rafId);
    rafId = 0;
    if (contextLayer) {
      contextLayer.canvas.width = 0;
      contextLayer.canvas.height = 0;
    }
    canvas.remove();
  };

  const t0 = win.performance?.now?.() ?? Date.now();
  const drawInterpQuad = (qA, qB, p, fill, stroke = "", lw = 0) => {
    fillQuad(
      ctx,
      lerp(qA[0], qB[0], p), lerp(qA[1], qB[1], p),
      lerp(qA[2], qB[2], p), lerp(qA[3], qB[3], p),
      lerp(qA[4], qB[4], p), lerp(qA[5], qB[5], p),
      lerp(qA[6], qB[6], p), lerp(qA[7], qB[7], p),
      fill, stroke, lw,
    );
  };

  const frame = (ts) => {
    if (cleaned) return;
    const raw = Math.min(1, Math.max(0, (ts - t0) / Math.max(1, durMs)));
    const p = direction === "exit" ? ((1 - raw) ** 3) : (raw ** 3);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, -minY * dpr);

    // 1. Fade out full-day 2.5D context outside the focused hour
    const ctxAlpha = Math.max(0, 1 - p / 0.56);
    if (ctxAlpha > 0.01 && contextSlices.length) {
      const ctxZoom = 1 + 0.09 * p;
      ctx.save();
      ctx.translate(spiralCenter[0], spiralCenter[1]);
      ctx.scale(ctxZoom, ctxZoom);
      ctx.translate(-spiralCenter[0], -spiralCenter[1]);
      if (contextLayer) {
        ctx.globalAlpha = ctxAlpha;
        ctx.drawImage(contextLayer.canvas, 0, minY, cssW, canvasH);
      } else {
        for (const s of contextSlices) {
          ctx.globalAlpha = ctxAlpha * s.opacity;
          fillQuad(ctx, ...s.wall, s.wallColor);
          fillQuad(ctx, ...s.top, s.topColor);
        }
      }
      ctx.restore();
    }

    // 2. Unroll focused 1-hour flat future slabs
    for (const fl of flatMorphs) {
      ctx.globalAlpha = 0.24 * fl.colors.opacity;
      drawInterpQuad(fl.sQuad, fl.fQuad, p, fl.colors.flatFill, fl.colors.flatStroke, 0.7);
    }

    // 3. Unroll focused 1-hour 2.5D undulating relief prisms
    for (const ex of extrudedMorphs) {
      ctx.globalAlpha = ex.colors.opacity;
      drawInterpQuad(ex.sWall, ex.fWall, p, ex.colors.wall, ex.colors.wall, 0.35);
      drawInterpQuad(ex.sTop, ex.fTop, p, ex.colors.top, ex.colors.top, 0.45);
      ctx.globalAlpha = 0.85 * ex.colors.opacity;
      strokeLine(
        ctx,
        lerp(ex.sTop[0], ex.fTop[0], p), lerp(ex.sTop[1], ex.fTop[1], p),
        lerp(ex.sTop[6], ex.fTop[6], p), lerp(ex.sTop[7], ex.fTop[7], p),
        ex.colors.ridge, 0.72,
      );
    }

    // 4. Interpolate `now` marker stem + dot when visible in the focused window
    if (sNowBase && sNowTop && fNowBase && fNowTop) {
      const nbx = lerp(sNowBase[0], fNowBase[0], p);
      const nby = lerp(sNowBase[1], fNowBase[1], p);
      const ntx = lerp(sNowTop[0], fNowTop[0], p);
      const nty = lerp(sNowTop[1], fNowTop[1], p);
      ctx.globalAlpha = 0.72;
      strokeLine(ctx, nbx, nby, ntx, nty, palette.now, 1.3);
      ctx.globalAlpha = 1;
      ctx.fillStyle = palette.now;
      ctx.beginPath();
      ctx.arc(ntx, nty, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.bg;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    if (raw >= 1) {
      cleanup();
      onDone?.();
      return;
    }
    rafId = win.requestAnimationFrame(frame);
  };

  rafId = win.requestAnimationFrame(frame);
  return cleanup;
}

/**
 * Capture and store the next 2.5D morph transition state on a `SpiralView` instance.
 */
export function queueFocusMorphTransition(view, direction, focusModel = null) {
  const cfg = view?.plugin?.settings;
  const is25d = Boolean(view?._is25dEffective?.(cfg));
  const scene = view?._lastSpiralScene;
  if (!is25d || cfg?.spiralCollapsed || view?._play != null || (direction === "enter" && !scene?.mesh25d)) {
    view._pendingFocusMorph = null;
    return false;
  }
  if (direction === "exit" && !focusModel) {
    view._pendingFocusMorph = null;
    return false;
  }
  const rootEl = view.containerEl?.children?.[1] || view.containerEl;
  let sourceRect = null;
  if (direction === "enter") {
    const svgEl = rootEl?.querySelector?.("svg.naut-svg:not(.naut-focus-svg)");
    const r = svgEl?.getBoundingClientRect?.();
    if (r && r.width > 0 && r.height > 0) {
      sourceRect = { left: r.left, top: r.top, width: r.width, height: r.height };
    }
  }
  view._pendingFocusMorph = {
    direction,
    ...(focusModel ? { focusModel } : {}),
    ...(sourceRect ? { sourceRect } : {}),
    scene,
    cam: view._spiral25dCam ? { ...view._spiral25dCam } : { yaw: 0, zoom: 1, panX: 0, panY: 0 },
    palette: captureFocusMorphPalette(rootEl),
  };
  return true;
}
