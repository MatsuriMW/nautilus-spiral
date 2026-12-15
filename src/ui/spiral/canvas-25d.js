import { computeSliceLightK } from "../../core/projection-25d.js";
import { computeConvexHull2d } from "../../core/spiral-math.js";
import { projectHull25dPoints, projectRawPoint25d } from "../../core/spiral-25d.js";
import {
  buildSpiral25dSegColors,
  clampCanvasDpr,
  compare25dSlices,
  createOffscreenLayer,
  createProjectionBuffers,
  fillQuad,
  parseViewBox,
  resolveCanvasFontFamily,
  strokeLine,
} from "../canvas-25d-primitives.js";
import { readNautTheme } from "../theme-tokens.js";
import {
  drawSpiral25dBaseLayers,
  drawSpiral25dOverlayLayers,
  drawSpiral25dRuler,
} from "./canvas-25d-layers.js";

/**
 * Create a Canvas 2D motion proxy for the 2.5D daily spiral stage so turntable rotation
 * runs at 60+ FPS without rebuilding thousands of SVG DOM nodes on every animation frame.
 */
export function createSpiral25dCanvasProxy({ stage, svg, scene }) {
  const mesh = scene?.mesh25d;
  if (!mesh || !stage || !svg) return null;
  const doc = stage.ownerDocument;
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (typeof doc?.createElement !== "function" || !win) return null;

  const canvas = doc.createElement("canvas");
  const ctx = typeof canvas?.getContext === "function" ? canvas.getContext("2d") : null;
  if (!ctx) return null;
  canvas.className = "naut-25d-canvas";
  canvas.setAttribute?.("aria-hidden", "true");
  stage.appendChild(canvas);

  let active = false;
  let styles = null;
  let stylesThemeKey = "";
  let layoutDirty = true;
  let hullDirty = true;
  let cachedHull = [];
  let lastHullParams = { pitch: mesh.pitch ?? 0.68, cosY: 1, sinY: 0, peakZ: mesh.peakZ || 0 };
  let cachedQueueYaw = NaN;
  let cachedQueueMorph = NaN;
  let offLayer = null;
  let offKey = "";
  const layout = { left: "", top: "", cssW: "", cssH: "", w: 0, h: 0, dpr: 0, pw: 0, ph: 0, dprX: 1, dprY: 1, scale: 1, ox: 0, oy: 0, vy: 0, vh: 320 };
  const buffers = createProjectionBuffers();
  const flatRibbonSeeds = [];
  for (let sIdx = 0; sIdx < (mesh.segments || []).length; sIdx++) {
    const seed = mesh.segments[sIdx];
    const ribbons = seed.skeleton?.flatRibbons;
    if (ribbons?.length) {
      flatRibbonSeeds.push({ sIdx, isGame: Boolean(seed.staticSeg?.item?.game), ribbons });
    }
  }

  const buildHatchPattern = (strokeColor) => {
    const tile = doc.createElement("canvas");
    if (!tile?.getContext) return null;
    tile.width = 10;
    tile.height = 10;
    const tctx = tile.getContext("2d");
    if (!tctx) return null;
    tctx.strokeStyle = strokeColor;
    tctx.lineWidth = 1.4;
    tctx.beginPath();
    tctx.moveTo(-2, 2);
    tctx.lineTo(2, -2);
    tctx.moveTo(-2, 12);
    tctx.lineTo(12, -2);
    tctx.moveTo(8, 12);
    tctx.lineTo(12, 8);
    tctx.stroke();
    return ctx.createPattern(tile, "repeat");
  };

  const captureStyles = () => {
    const theme = readNautTheme(svg, win);
    if (!theme) return null;
    const font = resolveCanvasFontFamily(theme.cs);
    const agentStrokes = {};
    for (const a of mesh.agentArcs || []) {
      const k = a.meta.agentKey;
      if (!k || agentStrokes[k]) continue;
      agentStrokes[k] = a.meta.knownAgent
        ? (theme.agents?.[k] || theme.ai)
        : (a.meta.agentColor || theme.ai);
    }
    let agGrad = null;
    if (mesh.agentTrackMeta?.hasAntigravity && typeof ctx.createLinearGradient === "function") {
      const stops = svg.querySelectorAll?.("defs linearGradient stop");
      if (stops?.length) {
        agGrad = ctx.createLinearGradient(55, 255, 265, 65);
        for (const sp of stops) {
          const off = Math.max(0, Math.min(1, (Number.parseFloat(sp.getAttribute("offset")) || 0) / 100));
          const col = sp.getAttribute("stop-color") || "";
          if (col) agGrad.addColorStop(off, col);
        }
      }
    }
    const segStyles = (mesh.segments || []).map((seed) => buildSpiral25dSegColors(seed.staticSeg || seed, theme));
    const isRev = Boolean(mesh.center?.isReview);
    const isOver = Boolean(mesh.center?.subOver);
    return {
      isDark: theme.isDark,
      bg: theme.bg,
      border: theme.border,
      text: theme.text,
      muted: theme.muted,
      faint: theme.faint,
      font,
      shadowStroke: theme.contactShadow || theme.border,
      shadowOpacity: 0.85,
      ridgeAlpha: theme.material?.ridgeAlpha ?? 0.85,
      ridgeBackAlpha: theme.material?.ridgeBackAlpha ?? 0.44,
      trackStroke: theme.track || theme.border,
      offStroke: theme.border,
      tickStroke: theme.bg,
      tickOpacity: 0.65,
      hourFill: theme.muted,
      hourOpacity: 0.75,
      hourFont: `8px ${font}`,
      hatchPattern: theme.faint ? buildHatchPattern(theme.faint) : null,
      gapOpacity: 0.42,
      agentStrokes,
      agGrad,
      agentOpacity: 0.82,
      gameStroke: theme.game,
      revStroke: theme.review,
      logFill: theme.text,
      logOpacity: 0.7,
      pomoHistStroke: theme.pomo,
      pomoHistOpacity: 0.42,
      pomoElapsedStroke: theme.pomo,
      pomoPlanStroke: theme.pomo,
      pomoNowDotFill: theme.pomo,
      pomoEndDotStroke: theme.pomo,
      handleFill: theme.bg,
      handleStroke: theme.faint,
      handleOpacity: 0.85,
      nowStroke: theme.now,
      nowOpacity: 0.42,
      nowStemStroke: theme.now,
      nowStemOpacity: 0.7,
      nowDotFill: theme.now,
      centerFill: theme.text,
      centerFont: `600 16px ${font}`,
      centerSubFill: isRev ? theme.review : (isOver ? theme.prio : theme.muted),
      centerSubFont: `${isRev || isOver ? "600" : "500"} 9.5px ${font}`,
      rulerStroke: theme.faint,
      rulerFill: theme.faint,
      rulerFont: `7.5px ${font}`,
      segStyles,
    };
  };

  const syncSize = (moving = false) => {
    if (layoutDirty || !(layout.w > 0) || !(layout.h > 0)) {
      const svgRect = svg.getBoundingClientRect?.();
      const stageRect = stage.getBoundingClientRect?.();
      if (!svgRect || !stageRect || !(svgRect.width > 0) || !(svgRect.height > 0)) return false;
      const w = svgRect.width;
      const h = svgRect.height;
      const left = `${(svgRect.left - stageRect.left).toFixed(2)}px`;
      const top = `${(svgRect.top - stageRect.top).toFixed(2)}px`;
      const cssW = `${w.toFixed(2)}px`;
      const cssH = `${h.toFixed(2)}px`;
      if (layout.left !== left) { canvas.style.left = left; layout.left = left; }
      if (layout.top !== top) { canvas.style.top = top; layout.top = top; }
      if (layout.cssW !== cssW) { canvas.style.width = cssW; layout.cssW = cssW; }
      if (layout.cssH !== cssH) { canvas.style.height = cssH; layout.cssH = cssH; }
      const { x: vx, y: vy, w: vw, h: vh } = parseViewBox(svg);
      const scale = Math.min(w / vw, h / vh);
      layout.w = w;
      layout.h = h;
      layout.scale = scale;
      layout.ox = (w - vw * scale) / 2 - vx * scale;
      layout.oy = (h - vh * scale) / 2 - vy * scale;
      layout.vy = vy;
      layout.vh = vh;
      layout.dpr = 0;
      layoutDirty = false;
    }

    const dpr = clampCanvasDpr(win, { moving, cssSize: Math.max(layout.w, layout.h) });
    if (layout.dpr !== dpr) {
      const pw = Math.max(1, Math.round(layout.w * dpr));
      const ph = Math.max(1, Math.round(layout.h * dpr));
      if (layout.pw !== pw || layout.ph !== ph) {
        canvas.width = pw;
        canvas.height = ph;
        layout.pw = pw;
        layout.ph = ph;
      }
      layout.dprX = layout.pw / layout.w;
      layout.dprY = layout.ph / layout.h;
      layout.dpr = dpr;
    }
    return true;
  };

  const renderDialContent = (c2d, { yaw, zoom, panX, panY, morph, fitScale, shiftY, isMoving }) => {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const { c } = mesh;
    const pitch = 1 + (mesh.pitch - 1) * morph;
    const proj = { c, pitch, cosY, sinY, zoom: 1 };

    c2d.save();
    if (zoom > 1.0001 || Math.abs(panX) > 0.01 || Math.abs(panY) > 0.01 || fitScale < 0.999 || Math.abs(shiftY) > 0.01) {
      c2d.translate(c + panX, c + panY + shiftY);
      c2d.scale(zoom * fitScale, zoom * fitScale);
      c2d.translate(-c, -c);
    }

    drawSpiral25dBaseLayers(c2d, { mesh, styles, proj, cosY, sinY, c, pitch, morph });

    // 3. 2.5D extruded & flat segments (painter's order; projection + sort cached when yaw & morph unchanged)
    const { drawQueue } = buffers;
    const isId = sinY === 0 && cosY === 1;
    if (Math.abs(yaw - cachedQueueYaw) > 1e-7 || Math.abs(morph - cachedQueueMorph) > 1e-7) {
      drawQueue.length = 0;
      let poolIdx = 0;
      for (let sIdx = 0; sIdx < mesh.segments.length; sIdx++) {
        const seed = mesh.segments[sIdx];
        const sk = seed.skeleton;
        if (!sk) continue;
        for (const run of sk.runs) {
          const { m, ox, oy, ix, iy, zBot, zTop, hasStackMeta } = run;
          const nPts = m + 1;
          buffers.ensureBuf(nPts);
          const { ogxBuf, ogyBuf, igxBuf, igyBuf } = buffers;
          for (let i = 0; i < nPts; i++) {
            const oxv = ox[i], oyv = oy[i];
            const ixv = ix[i], iyv = iy[i];
            if (isId) {
              ogxBuf[i] = oxv;
              ogyBuf[i] = c + (oyv - c) * pitch;
              igxBuf[i] = ixv;
              igyBuf[i] = c + (iyv - c) * pitch;
            } else {
              const odx = oxv - c, ody = oyv - c;
              ogxBuf[i] = c + odx * cosY - ody * sinY;
              ogyBuf[i] = c + (odx * sinY + ody * cosY) * pitch;
              const idx = ixv - c, idy = iyv - c;
              igxBuf[i] = c + idx * cosY - idy * sinY;
              igyBuf[i] = c + (idx * sinY + idy * cosY) * pitch;
            }
          }
          for (let i = 0; i < m; i++) {
            const zt0 = zTop[i], zt1 = zTop[i + 1];
            const ogx0 = ogxBuf[i], ogy0 = ogyBuf[i], ogx1 = ogxBuf[i + 1], ogy1 = ogyBuf[i + 1];
            const igx0 = igxBuf[i], igy0 = igyBuf[i], igx1 = igxBuf[i + 1], igy1 = igyBuf[i + 1];
            const ent = buffers.borrowSlice(poolIdx++);
            ent.sIdx = sIdx;
            ent.ogx0 = ogx0; ent.ogy0 = ogy0; ent.ogx1 = ogx1; ent.ogy1 = ogy1;
            ent.igx0 = igx0; ent.igy0 = igy0; ent.igx1 = igx1; ent.igy1 = igy1;
            if (!(zt0 > 0 || zt1 > 0)) {
              ent.flat = true;
              ent.sortY = -1e6;
              ent.zBotAvg = 0;
              ent.zAvg = 0;
            } else {
              const zb0 = zBot[i] * morph, zb1 = zBot[i + 1] * morph;
              const zt0m = zt0 * morph, zt1m = zt1 * morph;
              const frontOuter = ogy0 + ogy1 >= igy0 + igy1;
              const lightK = computeSliceLightK(ogx0, ogy0, ogx1, ogy1, igx0, igy0, igx1, igy1, frontOuter);
              ent.flat = false;
              ent.sortY = (ogy0 + ogy1 + igy0 + igy1) / 4;
              ent.frontOuter = frontOuter;
              ent.sunIdx = Math.min(4, Math.max(0, Math.round((lightK + 1) * 2)));
              ent.zb0 = zb0; ent.zb1 = zb1;
              ent.zt0 = zt0m; ent.zt1 = zt1m;
              ent.capStart = i === 0 && (hasStackMeta ? (zt0m - zb0) > 0.1 : zt0m > 0.2);
              ent.capEnd = i === m - 1 && (hasStackMeta ? (zt1m - zb1) > 0.1 : zt1m > 0.2);
              ent.hasSeam = hasStackMeta && (zb0 > 0.5 || zb1 > 0.5);
              ent.zBotAvg = (zb0 + zb1) / 2;
              ent.zAvg = (zt0m + zt1m) / 2;
            }
            drawQueue.push(ent);
          }
        }
      }
      drawQueue.sort(compare25dSlices);
      cachedQueueYaw = yaw;
      cachedQueueMorph = morph;
    }

    for (const fs of flatRibbonSeeds) {
      const st = styles.segStyles[fs.sIdx];
      const alpha = st ? st.opacity : 1;
      for (const rb of fs.ribbons) {
        const nPts = rb.outX.length;
        c2d.save();
        c2d.beginPath();
        for (let i = 0; i < nPts; i++) {
          const [px, py] = projectRawPoint25d(rb.outX[i], rb.outY[i], 0, proj);
          if (i === 0) c2d.moveTo(px, py);
          else c2d.lineTo(px, py);
        }
        for (let i = nPts - 1; i >= 0; i--) {
          const [px, py] = projectRawPoint25d(rb.inX[i], rb.inY[i], 0, proj);
          c2d.lineTo(px, py);
        }
        c2d.closePath();
        c2d.globalAlpha = alpha * (st?.flatFillAlpha ?? 0.24);
        c2d.fillStyle = st?.flatFill || styles.text;
        c2d.fill();
        c2d.globalAlpha = alpha;
        if (!fs.isGame && st?.flatDashed) c2d.setLineDash([2.8, 2.2]);
        c2d.lineWidth = fs.isGame ? 0.6 : (st?.flatStrokeWidth ?? 0.9);
        c2d.strokeStyle = st?.flatStroke || styles.text;
        c2d.stroke();
        c2d.restore();
      }
    }

    const liftMax = mesh.angle25d === "high" ? 34 : 44;
    c2d.lineCap = "round";
    c2d.lineJoin = "round";
    let curAlpha = -1;
    const setAlpha = (a) => {
      if (Math.abs(a - curAlpha) > 1e-4) {
        curAlpha = a;
        c2d.globalAlpha = a;
      }
    };
    const wallStrokeW = isMoving ? 0 : 0.35;
    for (let i = 0; i < drawQueue.length; i++) {
      const sl = drawQueue[i];
      const st = styles.segStyles[sl.sIdx];
      if (!st) continue;
      if (sl.flat) {
        c2d.save();
        c2d.globalAlpha = st.opacity * st.flatFillAlpha;
        fillQuad(c2d, sl.ogx0, sl.ogy0, sl.ogx1, sl.ogy1, sl.igx1, sl.igy1, sl.igx0, sl.igy0, st.flatFill);
        c2d.globalAlpha = st.opacity;
        if (st.flatDashed) c2d.setLineDash([2.8, 2.2]);
        c2d.strokeStyle = st.flatStroke;
        c2d.lineWidth = st.flatStrokeWidth;
        c2d.stroke();
        c2d.restore();
        curAlpha = -1;
        continue;
      }
      setAlpha(st.opacity);
      const oby0 = sl.ogy0 - sl.zb0, oby1 = sl.ogy1 - sl.zb1;
      const iby0 = sl.igy0 - sl.zb0, iby1 = sl.igy1 - sl.zb1;
      const oty0 = sl.ogy0 - sl.zt0, oty1 = sl.ogy1 - sl.zt1;
      const ity0 = sl.igy0 - sl.zt0, ity1 = sl.igy1 - sl.zt1;
      const hasWall = (sl.zt0 - sl.zb0) > 0.25 || (sl.zt1 - sl.zb1) > 0.25;
      if (hasWall) {
        const wallOut = st.wallOutShades?.[sl.sunIdx] || st.wallOut;
        const wallIn = st.wallInShades?.[sl.sunIdx] || st.wallIn;
        if (sl.capStart) fillQuad(c2d, sl.ogx0, oby0, sl.igx0, iby0, sl.igx0, ity0, sl.ogx0, oty0, st.wallCap);
        if (sl.capEnd) fillQuad(c2d, sl.ogx1, oby1, sl.igx1, iby1, sl.igx1, ity1, sl.ogx1, oty1, st.wallCap);
        if (sl.frontOuter) fillQuad(c2d, sl.ogx0, oby0, sl.ogx1, oby1, sl.ogx1, oty1, sl.ogx0, oty0, wallOut, wallStrokeW ? wallOut : "", wallStrokeW);
        else fillQuad(c2d, sl.igx0, iby0, sl.igx1, iby1, sl.igx1, ity1, sl.igx0, ity0, wallIn, wallStrokeW ? wallIn : "", wallStrokeW);
        if (sl.hasSeam && !isMoving) {
          setAlpha(st.opacity * (styles.ridgeBackAlpha ?? 0.44));
          if (sl.frontOuter) strokeLine(c2d, sl.ogx0, oby0, sl.ogx1, oby1, st.ridgeBack, 0.45);
          else strokeLine(c2d, sl.igx0, iby0, sl.igx1, iby1, st.ridgeBack, 0.45);
          setAlpha(st.opacity);
        }
      }
      const shadeIdx = Math.min(4, Math.max(0, Math.round(Math.min(1, sl.zAvg / liftMax) * 4)));
      const topCol = st.topShades[shadeIdx];
      fillQuad(c2d, sl.ogx0, oty0, sl.ogx1, oty1, sl.igx1, ity1, sl.igx0, ity0, topCol, topCol, 0.45);
      if (hasWall) {
        if (!isMoving) {
          setAlpha(st.opacity * (styles.ridgeBackAlpha ?? 0.44));
          if (sl.frontOuter) strokeLine(c2d, sl.igx0, ity0, sl.igx1, ity1, st.ridgeBack, 0.45);
          else strokeLine(c2d, sl.ogx0, oty0, sl.ogx1, oty1, st.ridgeBack, 0.45);
        }
        setAlpha(st.opacity * (styles.ridgeAlpha ?? 0.85));
        if (sl.frontOuter) strokeLine(c2d, sl.ogx0, oty0, sl.ogx1, oty1, st.ridge, 0.72);
        else strokeLine(c2d, sl.igx0, ity0, sl.igx1, ity1, st.ridge, 0.72);
      }
    }
    setAlpha(1);

    // 4. Logs, Pomodoro track, handles & Now hand
    drawSpiral25dOverlayLayers(c2d, { mesh, styles, proj, cosY, sinY, c, pitch, zoom, morph });

    c2d.restore();
  };

  const render = (cam, opts = {}) => {
    const themeKeyNow = `${doc?.body?.dataset?.nautTheme || "paper"}|${doc?.body?.classList?.contains?.("theme-dark") ? 1 : 0}`;
    if (!styles || stylesThemeKey !== themeKeyNow) {
      styles = captureStyles();
      stylesThemeKey = themeKeyNow;
      offKey = "";
    }
    const isMoving = Boolean(opts?.moving);
    if (!styles || !syncSize(isMoving)) return;

    const morph = Number.isFinite(opts?.morph) ? Math.min(1, Math.max(0, opts.morph)) : 1;
    const yaw = cam?.yaw || 0;
    const zoom = cam?.zoom || 1;
    const panX = cam?.panX || 0;
    const panY = cam?.panY || 0;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const { c } = mesh;
    const pitch = 1 + (mesh.pitch - 1) * morph;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, layout.pw, layout.ph);
    ctx.setTransform(
      layout.dprX * layout.scale,
      0,
      0,
      layout.dprY * layout.scale,
      layout.dprX * layout.ox,
      layout.dprY * layout.oy,
    );

    let fitScale = 1, shiftY = 0;
    if (morph < 0.999 && !mesh.showLabels && layout.vh > 0 && layout.vh < 320) {
      const baseFit = Math.min(1, (layout.vh - 6) / 300);
      fitScale = baseFit + (1 - baseFit) * morph;
      shiftY = (layout.vy + layout.vh / 2 - c) * (1 - morph);
    }

    let drewFromCache = false;
    if (isMoving && morph >= 0.999 && layout.scale > 0) {
      if (!offLayer || offLayer.canvas.width !== layout.pw || offLayer.canvas.height !== layout.ph) {
        offLayer = createOffscreenLayer(doc, canvas, ctx, layout.pw, layout.ph);
        offKey = "";
      }
      if (offLayer) {
        const nextOffKey = `${themeKeyNow}|${yaw.toFixed(5)}|${layout.pw}x${layout.ph}`;
        if (offKey !== nextOffKey) {
          const octx = offLayer.ctx;
          octx.setTransform(1, 0, 0, 1, 0, 0);
          octx.clearRect(0, 0, layout.pw, layout.ph);
          octx.setTransform(
            layout.dprX * layout.scale,
            0,
            0,
            layout.dprY * layout.scale,
            layout.dprX * layout.ox,
            layout.dprY * layout.oy,
          );
          renderDialContent(octx, { yaw, zoom: 1, panX: 0, panY: 0, morph, fitScale: 1, shiftY: 0, isMoving: true });
          offKey = nextOffKey;
        }
        ctx.save();
        if (zoom > 1.0001 || Math.abs(panX) > 0.01 || Math.abs(panY) > 0.01) {
          ctx.translate(c + panX, c + panY);
          ctx.scale(zoom, zoom);
          ctx.translate(-c, -c);
        }
        ctx.drawImage(
          offLayer.canvas,
          0, 0, layout.pw, layout.ph,
          -layout.ox / layout.scale,
          -layout.oy / layout.scale,
          layout.w / layout.scale,
          layout.h / layout.scale,
        );
        ctx.restore();
        drewFromCache = true;
      }
    }
    if (!drewFromCache) {
      renderDialContent(ctx, { yaw, zoom, panX, panY, morph, fitScale, shiftY, isMoving });
    }

    // 5. Unzoomed HUD: elevation ruler & center badge
    drawSpiral25dRuler(ctx, { mesh, styles, c, pitch, zoom, morph });

    lastHullParams = { pitch, cosY, sinY, peakZ: mesh.peakZ * morph };
    hullDirty = true;
  };

  const getBaseHull = () => {
    if (hullDirty) {
      cachedHull = computeConvexHull2d(projectHull25dPoints(mesh.hullBaseSamples, { c: mesh.c, ...lastHullParams }));
      hullDirty = false;
    }
    return cachedHull;
  };

  return {
    isActive: () => active,
    invalidateStyles: () => { styles = null; offKey = ""; },
    invalidateLayout: () => { layoutDirty = true; offKey = ""; },
    getBaseHull,
    render,
    activate: (cam, opts) => {
      if (!active) layoutDirty = true;
      render(cam, opts);
      if (!active) { active = true; stage.classList?.add?.("is-25d-canvas-active"); }
    },
    deactivate: () => {
      if (!active) return;
      active = false;
      stage.classList?.remove?.("is-25d-canvas-active");
    },
    destroy: () => {
      active = false;
      cachedHull = [];
      offKey = "";
      offLayer = null;
      stage.classList?.remove?.("is-25d-canvas-active");
      canvas.remove?.();
    },
  };
}
