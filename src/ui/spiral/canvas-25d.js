import { mixCssColors } from "../../core/projection-25d.js";
import { computeConvexHull2d } from "../../core/spiral-math.js";
import { projectHull25dPoints, projectRawPoint25d } from "../../core/spiral-25d.js";
import {
  CANVAS_25D_MAX_DPR,
  createProjectionBuffers,
  fillQuad,
  resolveCanvasFontFamily,
  strokeLine,
} from "../canvas-25d-primitives.js";

function parseViewBox(raw) {
  const parts = String(raw || "0 0 320 320").trim().split(/\s+/).map(Number);
  if (parts.length === 4 && parts.every(Number.isFinite) && parts[2] > 0 && parts[3] > 0) return parts;
  return [0, 0, 320, 320];
}

function markerScale(zoom) {
  return 1 / Math.pow(Math.max(1, Number(zoom) || 1), 0.72);
}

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
  const layout = { left: "", top: "", cssW: "", cssH: "", pw: 0, ph: 0, dprX: 1, dprY: 1, scale: 1, ox: 0, oy: 0, vy: 0, vh: 320 };
  const buffers = createProjectionBuffers();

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
    if (typeof win.getComputedStyle !== "function") return null;
    const cs = win.getComputedStyle(svg);
    const stageCs = win.getComputedStyle(stage);
    const tok = (name, fb = "") => cs.getPropertyValue(name).trim() || stageCs.getPropertyValue(name).trim() || fb;
    const elCs = (sel) => {
      const el = svg.querySelector?.(sel);
      return el ? win.getComputedStyle(el) : null;
    };
    const prop = (sel, key, fb = "") => {
      const st = elCs(sel);
      const val = st?.[key];
      return val && val !== "none" ? val : fb;
    };
    const num = (sel, key, fb) => {
      const v = Number.parseFloat(elCs(sel)?.[key] ?? "");
      return Number.isFinite(v) ? v : fb;
    };

    const bg = tok("--naut-bg", "transparent");
    const border = tok("--naut-border");
    const text = tok("--naut-text");
    const muted = tok("--naut-text-muted", text);
    const faint = tok("--naut-text-faint", muted);
    const now = tok("--naut-now", muted);
    const pomo = tok("--naut-pomo", now);
    const game = tok("--naut-game", muted);
    const review = tok("--naut-review", muted);
    const font = resolveCanvasFontFamily(cs);

    const agentStrokes = {};
    for (const a of mesh.agentArcs || []) {
      const k = a.meta.agentKey;
      if (!k || agentStrokes[k]) continue;
      agentStrokes[k] = a.meta.knownAgent
        ? prop(`.naut-ai.naut-by-${k}`, "stroke", tok(`--naut-ai-${k}`, tok("--naut-ai")))
        : (a.meta.agentColor || prop(".naut-ai", "stroke", tok("--naut-ai")));
    }
    let agStops = null;
    if (mesh.agentTrackMeta?.hasAntigravity) {
      const stops = svg.querySelectorAll?.("defs linearGradient stop");
      if (stops?.length) {
        agStops = [];
        for (const sp of stops) {
          const off = Math.max(0, Math.min(1, (Number.parseFloat(sp.getAttribute("offset")) || 0) / 100));
          const col = sp.getAttribute("stop-color") || "";
          if (col) agStops.push([off, col]);
        }
      }
    }

    const segStyles = (mesh.segments || []).map((seed) => {
      const segG = svg.querySelector?.(`.naut-seg-3d[data-seg-idx="${seed.segIdx}"]`);
      const gCs = segG ? win.getComputedStyle(segG) : null;
      const topEl = segG?.querySelector?.(".naut-3d-top");
      const wOutEl = segG?.querySelector?.(".naut-3d-wall-out");
      const wInEl = segG?.querySelector?.(".naut-3d-wall-in");
      const capEl = segG?.querySelector?.(".naut-3d-wall-cap");
      const ridgeEl = segG?.querySelector?.(".naut-3d-ridge");
      const ridgeBackEl = segG?.querySelector?.(".naut-3d-ridge-back");
      const flatEl = segG?.querySelector?.(".naut-3d-flat");

      const topBase = topEl ? win.getComputedStyle(topEl).fill : (flatEl ? win.getComputedStyle(flatEl).stroke : text);
      const wallOut = wOutEl ? win.getComputedStyle(wOutEl).fill : topBase;
      const wallIn = wInEl ? win.getComputedStyle(wInEl).fill : wallOut;
      const wallCap = capEl ? win.getComputedStyle(capEl).fill : mixCssColors(wallOut, wallIn, 0.5);
      const ridge = ridgeEl ? win.getComputedStyle(ridgeEl).stroke : bg;
      const ridgeBack = ridgeBackEl ? win.getComputedStyle(ridgeBackEl).stroke : wallOut;
      const flatCs = flatEl ? win.getComputedStyle(flatEl) : null;
      const flatFill = flatCs?.fill || topBase;
      const flatStroke = flatCs?.stroke || topBase;
      const flatFillAlpha = Number.parseFloat(flatCs?.fillOpacity ?? "0.24");
      const flatStrokeWidth = Number.parseFloat(flatCs?.strokeWidth ?? "0.9");
      const flatDashed = Boolean(flatCs?.strokeDasharray && flatCs.strokeDasharray !== "none");
      const opacity = Number.parseFloat(gCs?.opacity ?? "1");
      const topShades = [0, 1, 2, 3, 4].map((step) => (
        step === 0 || !bg || bg === "transparent"
          ? topBase
          : mixCssColors(topBase, bg, 1 - (step / 4) * 0.08)
      ));
      return {
        topShades,
        wallOut,
        wallIn,
        wallCap,
        ridge,
        ridgeBack,
        flatFill,
        flatStroke,
        flatFillAlpha: Number.isFinite(flatFillAlpha) ? flatFillAlpha : 0.24,
        flatStrokeWidth: Number.isFinite(flatStrokeWidth) ? flatStrokeWidth : 0.9,
        flatDashed,
        opacity: Number.isFinite(opacity) ? opacity : 1,
      };
    });

    const centerSubCs = elCs(".naut-center-rev") || elCs(".naut-center-sub");
    const hatchStroke = prop(".naut-hatch-stripe", "stroke", faint);

    return {
      bg,
      border,
      text,
      muted,
      faint,
      font,
      shadowStroke: prop(".naut-25d-shadow", "stroke", border),
      shadowOpacity: num(".naut-25d-shadow", "opacity", 0.48),
      trackStroke: prop(".naut-track", "stroke", border),
      offStroke: prop(".naut-off", "stroke", border),
      tickStroke: prop(".naut-hour-tick", "stroke", bg),
      tickOpacity: num(".naut-hour-tick", "opacity", 0.65),
      hourFill: prop(".naut-hour", "fill", muted),
      hourOpacity: num(".naut-hour", "opacity", 0.75),
      hourFont: `${elCs(".naut-hour")?.fontSize || "8px"} ${font}`,
      hatchPattern: hatchStroke ? buildHatchPattern(hatchStroke) : null,
      gapOpacity: num(".naut-gap", "opacity", 0.42),
      agentStrokes,
      agStops,
      agentOpacity: num(".naut-ai", "opacity", 0.82),
      gameStroke: prop(".naut-game", "stroke", game),
      revStroke: prop(".naut-rev", "stroke", review),
      logFill: prop(".naut-log", "fill", text),
      logOpacity: num(".naut-log", "opacity", 0.7),
      pomoHistStroke: prop(".naut-pomo-hist", "stroke", pomo),
      pomoHistOpacity: num(".naut-pomo-hist", "opacity", 0.42),
      pomoElapsedStroke: prop(".naut-pomo-elapsed", "stroke", pomo),
      pomoPlanStroke: prop(".naut-pomo-plan", "stroke", pomo),
      pomoNowDotFill: prop(".naut-pomo-now-dot", "fill", pomo),
      pomoEndDotStroke: prop(".naut-pomo-end-dot", "stroke", pomo),
      handleFill: prop(".naut-handle", "fill", bg),
      handleStroke: prop(".naut-handle", "stroke", faint),
      handleOpacity: num(".naut-handle", "opacity", 0.85),
      nowStroke: prop(".naut-now", "stroke", now),
      nowOpacity: num(".naut-now", "opacity", 0.42),
      nowStemStroke: prop(".naut-now-stem", "stroke", now),
      nowStemOpacity: num(".naut-now-stem", "opacity", 0.7),
      nowDotFill: prop(".naut-now-dot", "fill", now),
      centerFill: prop(".naut-center", "fill", text),
      centerFont: `600 ${elCs(".naut-center")?.fontSize || "16px"} ${font}`,
      centerSubFill: centerSubCs?.fill || muted,
      centerSubFont: `${centerSubCs?.fontWeight || "500"} ${centerSubCs?.fontSize || "9.5px"} ${font}`,
      rulerStroke: prop(".naut-25d-ruler-axis", "stroke", faint),
      rulerFill: prop(".naut-25d-ruler-lbl", "fill", faint),
      rulerFont: `${elCs(".naut-25d-ruler-lbl")?.fontSize || "7.5px"} ${font}`,
      segStyles,
    };
  };

  const syncSize = () => {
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

    const dpr = Math.min(CANVAS_25D_MAX_DPR, win.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(w * dpr));
    const ph = Math.max(1, Math.round(h * dpr));
    if (layout.pw !== pw || layout.ph !== ph) {
      canvas.width = pw;
      canvas.height = ph;
      layout.pw = pw;
      layout.ph = ph;
    }
    const [vx, vy, vw, vh] = parseViewBox(svg.getAttribute?.("viewBox"));
    const scale = Math.min(w / vw, h / vh);
    layout.dprX = pw / w;
    layout.dprY = ph / h;
    layout.scale = scale;
    layout.ox = (w - vw * scale) / 2 - vx * scale;
    layout.oy = (h - vh * scale) / 2 - vy * scale;
    layout.vy = vy;
    layout.vh = vh;
    return true;
  };

  const drawRawPolyline = (pts, cosY, sinY, c, pitch) => {
    if (!pts || pts.length < 2) return false;
    const isId = sinY === 0 && cosY === 1;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const x = pts[i];
      const y = pts[i + 1];
      const px = isId ? x : c + (x - c) * cosY - (y - c) * sinY;
      const py = isId ? c + (y - c) * pitch : c + ((x - c) * sinY + (y - c) * cosY) * pitch;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    return true;
  };

  const render = (cam, opts = {}) => {
    if (!styles) styles = captureStyles();
    if (!styles || !syncSize()) return [];

    const morph = Number.isFinite(opts?.morph) ? Math.min(1, Math.max(0, opts.morph)) : 1;
    const yaw = cam?.yaw || 0;
    const zoom = cam?.zoom || 1;
    const panX = cam?.panX || 0;
    const panY = cam?.panY || 0;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const { c } = mesh;
    const pitch = 1 + (mesh.pitch - 1) * morph;
    const proj = { c, pitch, cosY, sinY, zoom: 1 };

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
    ctx.save();
    if (zoom > 1.0001 || Math.abs(panX) > 0.01 || Math.abs(panY) > 0.01 || fitScale < 0.999 || Math.abs(shiftY) > 0.01) {
      ctx.translate(c + panX, c + panY + shiftY);
      ctx.scale(zoom * fitScale, zoom * fitScale);
      ctx.translate(-c, -c);
    }

    // 1. Base shadow + main track + off-hours + hour ticks + gaps + hour numbers
    if (mesh.tracks.main) {
      if (morph > 0.03) {
        ctx.save();
        ctx.translate(0, 6 * morph);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = 20;
        ctx.strokeStyle = styles.shadowStroke;
        ctx.globalAlpha = styles.shadowOpacity * morph;
        if (drawRawPolyline(mesh.tracks.main, cosY, sinY, c, pitch)) ctx.stroke();
        ctx.restore();
      }

      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 17;
      ctx.strokeStyle = styles.trackStroke;
      if (drawRawPolyline(mesh.tracks.main, cosY, sinY, c, pitch)) ctx.stroke();
    }

    if (mesh.tracks.offBefore || mesh.tracks.offAfter) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = 3;
      ctx.strokeStyle = styles.offStroke;
      ctx.setLineDash([2, 5]);
      if (mesh.tracks.offBefore && drawRawPolyline(mesh.tracks.offBefore, cosY, sinY, c, pitch)) ctx.stroke();
      if (mesh.tracks.offAfter && drawRawPolyline(mesh.tracks.offAfter, cosY, sinY, c, pitch)) ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.lineCap = "butt";
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = styles.tickStroke;
    ctx.globalAlpha = styles.tickOpacity;
    ctx.beginPath();
    for (const tk of mesh.ticks) {
      if (!tk.rawNotch) continue;
      const [x1, y1] = projectRawPoint25d(tk.rawNotch[0], tk.rawNotch[1], 0, proj);
      const [x2, y2] = projectRawPoint25d(tk.rawNotch[2], tk.rawNotch[3], 0, proj);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.stroke();
    ctx.restore();

    if (mesh.gaps.length && styles.hatchPattern) {
      ctx.save();
      ctx.lineCap = "butt";
      ctx.lineWidth = 17;
      ctx.strokeStyle = styles.hatchPattern;
      ctx.globalAlpha = styles.gapOpacity;
      for (const g of mesh.gaps) {
        if (drawRawPolyline(g.pts, cosY, sinY, c, pitch)) ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = styles.hourFont;
    ctx.fillStyle = styles.hourFill;
    ctx.globalAlpha = styles.hourOpacity;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const tk of mesh.ticks) {
      const [x, y] = projectRawPoint25d(tk.rawPt[0], tk.rawPt[1], 0, proj);
      ctx.fillText(String(tk.displayHour), x, y);
    }
    ctx.restore();

    if (mesh.center) {
      const ct = mesh.center;
      ctx.save();
      ctx.translate(c, c);
      ctx.scale(1, pitch);
      ctx.translate(-c, -c);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = styles.centerFont;
      ctx.fillStyle = styles.centerFill;
      ctx.fillText(ct.text, ct.x, ct.y);
      if (ct.subText) {
        ctx.font = styles.centerSubFont;
        ctx.fillStyle = styles.centerSubFill;
        ctx.fillText(ct.subText, ct.x, ct.subY);
      }
      ctx.restore();
    }

    // 2. Inner tracks (AI agents, games, review)
    let agGrad = null;
    if (styles.agStops?.length) {
      agGrad = ctx.createLinearGradient(55, 255, 265, 65);
      for (const [off, col] of styles.agStops) agGrad.addColorStop(off, col);
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 3;
    ctx.globalAlpha = styles.agentOpacity;
    for (const a of mesh.agentArcs) {
      const stroke = a.meta.useAntigravityGradient && agGrad
        ? agGrad
        : (styles.agentStrokes[a.meta.agentKey] || a.meta.agentColor);
      ctx.strokeStyle = stroke;
      if (drawRawPolyline(a.pts, cosY, sinY, c, pitch)) ctx.stroke();
      if (a.meta.isLive && a.headRawPt) {
        const [hx, hy] = projectRawPoint25d(a.headRawPt[0], a.headRawPt[1], 0, proj);
        ctx.beginPath();
        ctx.arc(hx, hy, 2.1, 0, Math.PI * 2);
        ctx.fillStyle = stroke;
        ctx.fill();
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = styles.bg;
        ctx.stroke();
        ctx.lineWidth = 3;
      }
    }
    if (mesh.gameTrack.length) {
      ctx.strokeStyle = styles.gameStroke;
      for (const gm of mesh.gameTrack) {
        if (drawRawPolyline(gm.pts, cosY, sinY, c, pitch)) ctx.stroke();
      }
    }
    if (mesh.reviewTrack?.arcs?.length) {
      ctx.strokeStyle = styles.revStroke;
      for (const rv of mesh.reviewTrack.arcs) {
        if (drawRawPolyline(rv.pts, cosY, sinY, c, pitch)) ctx.stroke();
      }
    }
    ctx.restore();

    // 3. 2.5D extruded & flat segments (painter's order)
    const { drawQueue } = buffers;
    drawQueue.length = 0;
    let poolIdx = 0;
    const isId = sinY === 0 && cosY === 1;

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
            ent.flat = false;
            ent.sortY = (ogy0 + ogy1 + igy0 + igy1) / 4;
            ent.frontOuter = ogy0 + ogy1 >= igy0 + igy1;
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
      if (sk.flatRibbons?.length) {
        const st = styles.segStyles[sIdx];
        const isGame = Boolean(seed.staticSeg?.item?.game);
        const alpha = st ? st.opacity : 1;
        for (const rb of sk.flatRibbons) {
          const nPts = rb.outX.length;
          ctx.save();
          ctx.beginPath();
          for (let i = 0; i < nPts; i++) {
            const [px, py] = projectRawPoint25d(rb.outX[i], rb.outY[i], 0, proj);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          for (let i = nPts - 1; i >= 0; i--) {
            const [px, py] = projectRawPoint25d(rb.inX[i], rb.inY[i], 0, proj);
            ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.globalAlpha = alpha * (st?.flatFillAlpha ?? 0.24);
          ctx.fillStyle = st?.flatFill || styles.text;
          ctx.fill();
          ctx.globalAlpha = alpha;
          if (!isGame && st?.flatDashed) ctx.setLineDash([2.8, 2.2]);
          ctx.lineWidth = isGame ? 0.6 : (st?.flatStrokeWidth ?? 0.9);
          ctx.strokeStyle = st?.flatStroke || styles.text;
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    drawQueue.sort((a, b) => (a.flat ? 0 : 1) - (b.flat ? 0 : 1)
      || (Math.abs(a.sortY - b.sortY) > 1e-4 ? a.sortY - b.sortY : 0)
      || a.zBotAvg - b.zBotAvg
      || a.zAvg - b.zAvg);

    const liftMax = mesh.angle25d === "high" ? 34 : 44;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 0; i < drawQueue.length; i++) {
      const sl = drawQueue[i];
      const st = styles.segStyles[sl.sIdx];
      if (!st) continue;
      if (sl.flat) {
        ctx.save();
        ctx.globalAlpha = st.opacity * st.flatFillAlpha;
        fillQuad(ctx, sl.ogx0, sl.ogy0, sl.ogx1, sl.ogy1, sl.igx1, sl.igy1, sl.igx0, sl.igy0, st.flatFill);
        ctx.globalAlpha = st.opacity;
        if (st.flatDashed) ctx.setLineDash([2.8, 2.2]);
        ctx.strokeStyle = st.flatStroke;
        ctx.lineWidth = st.flatStrokeWidth;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = st.opacity;
      const oby0 = sl.ogy0 - sl.zb0, oby1 = sl.ogy1 - sl.zb1;
      const iby0 = sl.igy0 - sl.zb0, iby1 = sl.igy1 - sl.zb1;
      const oty0 = sl.ogy0 - sl.zt0, oty1 = sl.ogy1 - sl.zt1;
      const ity0 = sl.igy0 - sl.zt0, ity1 = sl.igy1 - sl.zt1;
      const hasWall = (sl.zt0 - sl.zb0) > 0.25 || (sl.zt1 - sl.zb1) > 0.25;
      if (hasWall) {
        if (sl.capStart) fillQuad(ctx, sl.ogx0, oby0, sl.igx0, iby0, sl.igx0, ity0, sl.ogx0, oty0, st.wallCap);
        if (sl.capEnd) fillQuad(ctx, sl.ogx1, oby1, sl.igx1, iby1, sl.igx1, ity1, sl.ogx1, oty1, st.wallCap);
        if (sl.frontOuter) fillQuad(ctx, sl.ogx0, oby0, sl.ogx1, oby1, sl.ogx1, oty1, sl.ogx0, oty0, st.wallOut, st.wallOut, 0.35);
        else fillQuad(ctx, sl.igx0, iby0, sl.igx1, iby1, sl.igx1, ity1, sl.igx0, ity0, st.wallIn, st.wallIn, 0.35);
        if (sl.hasSeam) {
          ctx.globalAlpha = st.opacity * 0.48;
          if (sl.frontOuter) strokeLine(ctx, sl.ogx0, oby0, sl.ogx1, oby1, st.ridgeBack, 0.45);
          else strokeLine(ctx, sl.igx0, iby0, sl.igx1, iby1, st.ridgeBack, 0.45);
          ctx.globalAlpha = st.opacity;
        }
      }
      const shadeIdx = Math.min(4, Math.max(0, Math.round(Math.min(1, sl.zAvg / liftMax) * 4)));
      const topCol = st.topShades[shadeIdx];
      fillQuad(ctx, sl.ogx0, oty0, sl.ogx1, oty1, sl.igx1, ity1, sl.igx0, ity0, topCol, topCol, 0.45);
      if (hasWall) {
        ctx.globalAlpha = st.opacity * 0.48;
        if (sl.frontOuter) strokeLine(ctx, sl.igx0, ity0, sl.igx1, ity1, st.ridgeBack, 0.45);
        else strokeLine(ctx, sl.ogx0, oty0, sl.ogx1, oty1, st.ridgeBack, 0.45);
        ctx.globalAlpha = st.opacity * 0.85;
        if (sl.frontOuter) strokeLine(ctx, sl.ogx0, oty0, sl.ogx1, oty1, st.ridge, 0.72);
        else strokeLine(ctx, sl.igx0, ity0, sl.igx1, ity1, st.ridge, 0.72);
      }
    }
    ctx.globalAlpha = 1;

    // 4. Logs, Pomodoro track, handles & Now hand
    if (mesh.logs.length) {
      ctx.save();
      ctx.fillStyle = styles.logFill;
      ctx.globalAlpha = styles.logOpacity;
      for (const lg of mesh.logs) {
        const [lx, ly] = projectRawPoint25d(lg.rawPt[0], lg.rawPt[1], lg.z * morph, proj);
        ctx.beginPath();
        ctx.arc(lx, ly, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (mesh.pomoHistory.length) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = styles.pomoHistStroke;
      ctx.globalAlpha = styles.pomoHistOpacity;
      for (const ph of mesh.pomoHistory) {
        if (drawRawPolyline(ph.pts, cosY, sinY, c, pitch)) ctx.stroke();
      }
      ctx.restore();
    }

    if (mesh.pomoActive) {
      const pa = mesh.pomoActive;
      ctx.save();
      ctx.lineCap = "round";
      if (pa.elapsedPts && drawRawPolyline(pa.elapsedPts, cosY, sinY, c, pitch)) {
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = styles.pomoElapsedStroke;
        ctx.globalAlpha = 0.92;
        ctx.stroke();
      }
      if (pa.reservedPts && drawRawPolyline(pa.reservedPts, cosY, sinY, c, pitch)) {
        ctx.lineWidth = 2.8;
        ctx.strokeStyle = styles.pomoPlanStroke;
        ctx.setLineDash([4, 3.5]);
        ctx.globalAlpha = 0.62;
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (pa.nowRawPt) {
        const [nx, ny] = projectRawPoint25d(pa.nowRawPt[0], pa.nowRawPt[1], 0, proj);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = styles.pomoNowDotFill;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = styles.bg;
        ctx.stroke();
      }
      if (pa.endRawPt) {
        const [ex, ey] = projectRawPoint25d(pa.endRawPt[0], pa.endRawPt[1], 0, proj);
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(ex, ey, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = styles.bg;
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = styles.pomoEndDotStroke;
        ctx.stroke();
      }
      ctx.restore();
    }

    const invMarker = markerScale(zoom);
    if (mesh.handles.length) {
      ctx.save();
      ctx.globalAlpha = styles.handleOpacity;
      ctx.fillStyle = styles.handleFill;
      ctx.strokeStyle = styles.handleStroke;
      ctx.lineWidth = 1.6;
      const hr = 4.5 * invMarker;
      for (const hd of mesh.handles) {
        const [hx, hy] = projectRawPoint25d(hd.rawPt[0], hd.rawPt[1], 0, proj);
        ctx.beginPath();
        ctx.arc(hx, hy, hr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    if (mesh.nowHand) {
      const nh = mesh.nowHand;
      const [x1, y1] = projectRawPoint25d(nh.rawX1, nh.rawY1, 0, proj);
      const [x2, y2] = projectRawPoint25d(nh.rawX2, nh.rawY2, 0, proj);
      const [bx, by] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, 0, proj);
      const [tx, ty] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, nh.topZ * morph, proj);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = styles.nowOpacity;
      strokeLine(ctx, x1, y1, x2, y2, styles.nowStroke, 1.1);
      if (morph > 0.03) {
        ctx.globalAlpha = styles.nowStemOpacity * morph;
        strokeLine(ctx, bx, by, tx, ty, styles.nowStemStroke, 1.3);
      }
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(tx, ty, 3.5 * invMarker, 0, Math.PI * 2);
      ctx.fillStyle = styles.nowDotFill;
      ctx.fill();
      ctx.lineWidth = 1.75;
      ctx.strokeStyle = styles.bg;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

    // 5. Unzoomed HUD: elevation ruler & center badge
    if (morph > 0.08 && mesh.ruler25d && !mesh.showLabels) {
      const rl = mesh.ruler25d;
      const rlY0 = +(c + 125 * pitch).toFixed(2);
      let minTopY = rlY0;
      const visibleTicks = [];
      for (const tk of rl.ticks) {
        const rawY = rlY0 - (tk.baseZ ?? tk.z) * zoom * morph;
        if (rawY < 8) continue;
        if (rawY < minTopY) minTopY = rawY;
        visibleTicks.push({ y: rawY, label: tk.label });
      }
      if (visibleTicks.length) {
        ctx.save();
        ctx.globalAlpha = 0.7 * morph;
        ctx.strokeStyle = styles.rulerStroke;
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(rl.x, rlY0);
        ctx.lineTo(rl.x, minTopY);
        for (const tk of visibleTicks) {
          ctx.moveTo(rl.x - 2, tk.y);
          ctx.lineTo(rl.x + 2.5, tk.y);
        }
        ctx.stroke();
        ctx.font = styles.rulerFont;
        ctx.fillStyle = styles.rulerFill;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        for (const tk of visibleTicks) ctx.fillText(tk.label, rl.x + 4.5, tk.y);
        ctx.restore();
      }
    }

    return computeConvexHull2d(projectHull25dPoints(mesh.hullBaseSamples, { c, pitch, cosY, sinY, peakZ: mesh.peakZ * morph }));
  };

  return {
    isActive: () => active,
    invalidateStyles: () => { styles = null; },
    render,
    activate: (cam, opts) => {
      const hull = render(cam, opts);
      if (!active) { active = true; stage.classList?.add?.("is-25d-canvas-active"); }
      return hull;
    },
    deactivate: () => {
      if (!active) return;
      active = false;
      stage.classList?.remove?.("is-25d-canvas-active");
    },
    destroy: () => {
      active = false;
      stage.classList?.remove?.("is-25d-canvas-active");
      canvas.remove?.();
    },
  };
}
