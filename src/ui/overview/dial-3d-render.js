import { t } from "../../i18n/index.js";
import { winLen } from "../../core/overview.js";
import { CYCLE_25D_R0 } from "../../core/cycle-25d.js";
import {
  DIAL_3D_CENTER,
  DIAL_3D_R_IN_2D,
  DIAL_3D_R_OUT_2D,
  DIAL_3D_SIZE,
  OVERVIEW_25D_MAX_Z_HIGH,
  OVERVIEW_25D_MAX_Z_ISO,
  OVERVIEW_25D_PITCH_HIGH,
  OVERVIEW_25D_PITCH_ISO,
  computeConvexHull2d,
  dial3dPolarXY,
  mixCssColors,
  projectOverview25d,
} from "../../core/overview-3d.js";
import {
  CANVAS_25D_MAX_DPR,
  drawHaloText,
  fillQuad,
  makePrismShades,
  resolveCanvasFontFamily,
  strokeLine,
} from "../canvas-25d-primitives.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Read CSS theme tokens and precompute 2.5D prism shade ramps for the Overview dial. */
export function readOverviewDialPalette(win, dialWrap) {
  const cs = typeof win.getComputedStyle === "function" ? win.getComputedStyle(dialWrap) : null;
  const g = (name, fb) => cs?.getPropertyValue(name)?.trim() || fb;
  const bg = g("--naut-bg", "#ffffff");
  const border = g("--naut-border", "#e0e2e6");
  const text = g("--naut-text", "#222222");
  const muted = g("--naut-text-muted", "#5c6370");
  const faint = g("--naut-text-faint", "#8b919d");
  const shade = g("--naut-3d-shade", "#1c212b");
  const task = g("--naut-task", "#5c86b4");
  const main = g("--naut-main", "#cf4d4a");
  const kwDone = g("--naut-kw-done", "#629c7f");
  const done = g("--naut-done", "#9ed6b4");
  const event = g("--naut-event", "#d9a441");
  const game = g("--naut-game", "#9c6496");
  const ai = g("--naut-ai", "#d97757");
  const orange = g("--naut-orange", "#bf7a45");
  const projRaw = [
    g("--naut-proj-0", "#c76f52"), g("--naut-proj-1", "#4f8a8b"), g("--naut-proj-2", "#7b6ea8"),
    g("--naut-proj-3", "#b88a44"), g("--naut-proj-4", "#567ea8"), g("--naut-proj-5", "#a8647c"),
  ];
  const projOther = g("--naut-proj-other", faint);
  const kindBase = {
    main: mixCssColors(main, kwDone, 0.45),
    plan: kwDone,
    unplan: done,
    event,
    game,
    ai,
    orange,
  };
  const makeDim = (col) => makePrismShades(mixCssColors(col, bg, 0.22), bg, mixCssColors(col, border, 0.35));
  const kindEntries = Object.entries(kindBase);
  const kindPrisms = Object.fromEntries(kindEntries.map(([k, col]) => [k, makePrismShades(col, bg, shade)]));
  const dimKindPrisms = Object.fromEntries(kindEntries.map(([k, col]) => [k, makeDim(col)]));
  const projPrisms = projRaw.map((col) => makePrismShades(col, bg, shade));
  const dimProjPrisms = projRaw.map((col) => makeDim(col));
  const projOtherPrism = makePrismShades(projOther, bg, shade);
  const dimProjOtherPrism = makeDim(projOther);
  return {
    bg, border, text, muted, faint, task, ...kindBase, proj: projRaw, projOther,
    kindPrisms, dimKindPrisms, projPrisms, dimProjPrisms, projOtherPrism, dimProjOtherPrism,
    font: resolveCanvasFontFamily(cs),
  };
}

/** Render one Canvas 2D frame of the 2.5D Multi-Day Relief Dial and optionally rebuild hit targets. */
export function renderOverview25dFrame({
  ctx,
  canvas,
  dialWrap,
  win,
  mesh,
  pal,
  cam,
  morph,
  pitchCur,
  state,
  playback,
  hoveredIdx,
  activeProjCol,
  wantHits,
  buffers,
}) {
  const rectW = canvas.clientWidth || dialWrap.clientWidth || DIAL_3D_SIZE;
  const cssSize = Math.max(240, Math.min(920, rectW));
  const dpr = Math.min(CANVAS_25D_MAX_DPR, win.devicePixelRatio || 1);
  const pxW = Math.max(1, Math.round(cssSize * dpr));
  if (canvas.width !== pxW || canvas.height !== pxW) {
    canvas.width = pxW;
    canvas.height = pxW;
  }

  const pxScale = pxW / DIAL_3D_SIZE;
  ctx.setTransform(pxScale, 0, 0, pxScale, 0, 0);
  ctx.clearRect(0, 0, DIAL_3D_SIZE, DIAL_3D_SIZE);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const panX = cam.panX || 0;
  const panY = cam.panY || 0;
  const effPitch = 1 + (pitchCur - 1) * morph;
  const angleT = clamp((pitchCur - OVERVIEW_25D_PITCH_ISO) / (OVERVIEW_25D_PITCH_HIGH - OVERVIEW_25D_PITCH_ISO), 0, 1);
  const heightMul = 1 + (OVERVIEW_25D_MAX_Z_HIGH / OVERVIEW_25D_MAX_Z_ISO - 1) * angleT;
  const zScale = morph * heightMul;
  const textScale = cam.zoom > 1 ? Math.pow(cam.zoom, 0.35) : cam.zoom;
  const dotScale = cam.zoom > 1 ? Math.pow(cam.zoom, 0.32) : cam.zoom;
  const proj = { cx: DIAL_3D_CENTER, cy: DIAL_3D_CENTER, pitch: effPitch, cosY, sinY, zoom: cam.zoom, panX, panY };
  const pt25 = (x, y, z = 0) => projectOverview25d(x, y, z * zScale, proj);

  const hullPts = [];
  for (let i = 0; i < mesh.hullBaseSamples.length; i += 2) {
    const [hx, hy] = pt25(mesh.hullBaseSamples[i], mesh.hullBaseSamples[i + 1], 0);
    hullPts.push({ x: hx, y: hy });
    if (mesh.peakZ > 0 && zScale > 0.05) hullPts.push({ x: hx, y: hy - mesh.peakZ * zScale * cam.zoom });
  }
  const silhouetteHull = computeConvexHull2d(hullPts);

  const drawLoop = (flatPts) => {
    ctx.beginPath();
    for (let i = 0; i < flatPts.length; i += 2) {
      const [px, py] = pt25(flatPts[i], flatPts[i + 1], 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };

  const traceRibbon = (rb) => {
    ctx.beginPath();
    for (let i = 0; i < rb.outX.length; i++) {
      const [px, py] = pt25(rb.outX[i], rb.outY[i], 0);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = rb.inX.length - 1; i >= 0; i--) {
      const [px, py] = pt25(rb.inX[i], rb.inY[i], 0);
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  const drawCenterLabel = (mainLbl, subLbl, mainPx = 20) => {
    if (!mainLbl) return;
    const cx = DIAL_3D_CENTER + panX;
    const cy = DIAL_3D_CENTER + panY;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(cam.zoom, cam.zoom * effPitch);
    ctx.translate(-cx, -cy);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = pal.text;
    ctx.globalAlpha = 0.88;
    ctx.font = `600 ${mainPx}px ${pal.font}`;
    ctx.fillText(mainLbl, cx, subLbl ? cy - 7 : cy);
    if (subLbl) {
      ctx.fillStyle = pal.muted;
      ctx.globalAlpha = 0.8;
      ctx.font = `500 11px ${pal.font}`;
      ctx.fillText(subLbl, cx, cy + 12);
    }
    ctx.restore();
  };

  const isCycle = mesh.kind === "cycle";
  const hasFocusDim = !isCycle && Boolean(state.dialFocusDim) && mesh.rings.some((rg) => rg.dayIndices.includes(state.focus));
  const playCur = !isCycle && playback ? playback.ep * mesh.N : null;
  const playStep = !isCycle && playback ? playback.stepIdx : null;
  const nextHits = wantHits ? [] : null;

  if (isCycle) {
    // 1. Cycle spiral ground track + missing-day hatches + ticks + tilted center label + slot rails + knobs
    if (morph > 0.03) {
      ctx.save();
      ctx.translate(0, 10 * morph * cam.zoom);
      traceRibbon(mesh.trackRibbon);
      ctx.fillStyle = pal.border;
      ctx.globalAlpha = 0.20 * morph;
      ctx.fill();
      ctx.restore();
    }

    traceRibbon(mesh.trackRibbon);
    ctx.globalAlpha = 0.30;
    ctx.fillStyle = pal.border;
    ctx.fill();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 0.9 * cam.zoom;
    ctx.stroke();

    for (const mr of mesh.missingRibbons) {
      traceRibbon(mr);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = pal.faint;
      ctx.fill();
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = pal.faint;
      ctx.lineWidth = 0.85 * cam.zoom;
      ctx.beginPath();
      for (const hl of mr.hatchLines) {
        const [x1, y1] = pt25(hl[0], hl[1], 0);
        const [x2, y2] = pt25(hl[2], hl[3], 0);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }

    for (const tk of mesh.ticks) {
      const [x1, y1] = pt25(tk.x1, tk.y1, 0);
      const [x2, y2] = pt25(tk.x2, tk.y2, 0);
      ctx.globalAlpha = tk.strong ? 0.9 : 0.6;
      strokeLine(ctx, x1, y1, x2, y2, tk.strong ? pal.faint : pal.bg, cam.zoom);
    }

    const titleTxt = mesh.centerMeta?.title || "";
    drawCenterLabel(titleTxt, mesh.centerMeta?.sub || "", titleTxt.length > 6 ? 17 : 26);

    for (const sr of mesh.slotRails) {
      const isFocus = sr.dayIdx === state.focus;
      const isHover = hoveredIdx != null && sr.dayIdx === hoveredIdx;
      if (sr.isAnomaly && !isFocus) {
        ctx.save();
        ctx.strokeStyle = pal.orange;
        ctx.lineWidth = 1.1 * cam.zoom;
        ctx.globalAlpha = 0.62;
        ctx.setLineDash([2.5 * cam.zoom, 2 * cam.zoom]);
        drawLoop(sr.outerPts);
        drawLoop(sr.innerPts);
        ctx.restore();
      }
      if (isFocus || isHover) {
        ctx.strokeStyle = isFocus ? pal.text : pal.muted;
        ctx.lineWidth = (isFocus ? 1.6 : 1.15) * cam.zoom;
        ctx.globalAlpha = isFocus ? 0.78 : 0.5;
        drawLoop(sr.outerPts);
        drawLoop(sr.innerPts);
      }
    }

    for (const kb of mesh.knobs) {
      const [kx, ky] = pt25(kb[0], kb[1], 0);
      const rk = Math.max(2.5, 5.2 * dotScale);
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = pal.bg;
      ctx.beginPath();
      ctx.arc(kx, ky, rk, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pal.faint;
      ctx.lineWidth = 1.4 * cam.zoom;
      ctx.stroke();
    }
  } else {
    // 1. Soft base shadow + outer bezel + core rim + 2h spokes + start/goal spokes + floor petals + time window
    if (morph > 0.03) {
      ctx.save();
      ctx.translate(0, 10 * morph * cam.zoom);
      ctx.strokeStyle = pal.border;
      ctx.lineWidth = 14 * cam.zoom;
      ctx.globalAlpha = 0.20 * morph;
      drawLoop(mesh.floorRim);
      ctx.restore();
    }

    ctx.strokeStyle = pal.border;
    ctx.lineWidth = 1.2 * cam.zoom;
    ctx.globalAlpha = 0.85;
    drawLoop(mesh.floorRim);

    ctx.strokeStyle = pal.faint;
    ctx.lineWidth = 0.7 * cam.zoom;
    ctx.globalAlpha = 0.45;
    drawLoop(mesh.coreRim);

    for (const sp of mesh.hourSpokes) {
      const [x1, y1] = pt25(sp.x1, sp.y1, 0);
      const [x2, y2] = pt25(sp.x2, sp.y2, 0);
      ctx.globalAlpha = sp.major ? 0.72 : 0.38;
      strokeLine(ctx, x1, y1, x2, y2, pal.border, (sp.major ? 0.9 : 0.45) * cam.zoom);
    }

    ctx.save();
    ctx.setLineDash([2 * cam.zoom, 3 * cam.zoom]);
    ctx.globalAlpha = 0.72;
    const [dx1, dy1] = pt25(mesh.dayStartSpoke[0], mesh.dayStartSpoke[1], 0);
    const [dx2, dy2] = pt25(mesh.dayStartSpoke[2], mesh.dayStartSpoke[3], 0);
    strokeLine(ctx, dx1, dy1, dx2, dy2, pal.faint, 0.85 * cam.zoom);
    if (mesh.goalSpokes.length) {
      ctx.setLineDash([4 * cam.zoom, 3 * cam.zoom]);
      ctx.globalAlpha = 0.55;
      for (const gs of mesh.goalSpokes) {
        const [gx1, gy1] = pt25(gs[0], gs[1], 0);
        const [gx2, gy2] = pt25(gs[2], gs[3], 0);
        strokeLine(ctx, gx1, gy1, gx2, gy2, pal.task, cam.zoom);
      }
    }
    ctx.restore();

    const floorCol = activeProjCol || (state.filter === "ai" ? pal.ai : pal.task);
    const pbHist = playback?.frame?.hist;
    const pbMax = playback?.frame?.hmax || 1;
    if (pbHist) {
      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = floorCol;
      ctx.lineWidth = 2.2 * cam.zoom;
      ctx.beginPath();
      for (let bin = 0; bin < pbHist.length; bin++) {
        const v = pbHist[bin];
        if (!v) continue;
        const len = (v / pbMax) * 26;
        const [x1, y1] = pt25(...dial3dPolarXY(mesh.rCore - 4, bin * 30 + 15), 0);
        const [x2, y2] = pt25(...dial3dPolarXY(mesh.rCore - 4 - len, bin * 30 + 15), 0);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    } else if (mesh.floorPetals.length) {
      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = floorCol;
      ctx.lineWidth = 2.2 * cam.zoom;
      ctx.beginPath();
      for (const fp of mesh.floorPetals) {
        const [x1, y1] = pt25(fp[0], fp[1], 0);
        const [x2, y2] = pt25(fp[2], fp[3], 0);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
      }
      ctx.stroke();
    }

    if (state.win) {
      const [ws, we] = state.win;
      const span = winLen([ws, we]);
      const steps = Math.max(6, Math.ceil(span / 20));
      ctx.save();
      ctx.fillStyle = pal.task;
      ctx.globalAlpha = 0.08;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const [x, y] = dial3dPolarXY(mesh.rOuter, ws + (span * i) / steps);
        const [px, py] = pt25(x, y, 0);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const [x, y] = dial3dPolarXY(mesh.rCore, ws + (span * i) / steps);
        const [px, py] = pt25(x, y, 0);
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. Tilted non-rotating center period label on the ground plane (occluded naturally by foreground prisms)
    if (mesh.centerMeta.count > 0) {
      const { startDate, endDate } = mesh.centerMeta;
      const playEnd = playback?.frame?.endDate || "";
      const spanDays = state.model?.days ? Math.min(state.N, state.end + 1) : mesh.centerMeta.count * 7;
      const mainLbl = playEnd
        ? `${startDate.slice(5).replace("-", "/")} → ${playEnd.slice(5).replace("-", "/")}`
        : t("overview.range_custom_days_tpl", { v0: mesh.weekly ? spanDays : mesh.centerMeta.count });
      const subLbl = !playEnd && startDate && endDate
        ? `${startDate.slice(5).replace("-", "/")}–${endDate.slice(5).replace("-", "/")}`
        : "";
      drawCenterLabel(mainLbl, subLbl, playEnd ? 13 : 20);
    }

    // 3. Concentric guide rings + smoothed wake-sleep curves on ground plane
    for (const rg of mesh.rings) {
      let ringAlpha = 1;
      if (playCur != null) {
        ringAlpha = clamp((playCur - rg.k) / 1.15, 0, 1);
        if (ringAlpha <= 0.01) continue;
      }
      const isFocus = rg.dayIndices.includes(state.focus);
      const isHover = hoveredIdx != null && rg.dayIndices.includes(hoveredIdx);
      const isHl = rg.dayIndices.some((idx) => state.hl?.has(idx));
      const isPlayHead = playStep != null && rg.k === playStep;
      const focusFade = hasFocusDim && !isFocus && !isHover ? 0.22 : 1;
      ctx.strokeStyle = isPlayHead || isHl ? pal.task : (rg.isSunday ? pal.muted : pal.border);
      ctx.lineWidth = (isFocus || isHover ? 1.5 : isPlayHead ? 1.3 : (rg.isSunday ? 0.9 : 0.55)) * cam.zoom;
      ctx.globalAlpha = ringAlpha * focusFade * (isFocus || isHover ? 0.88 : isHl ? 0.72 : rg.recorded ? 0.45 : 0.34);
      if (!rg.recorded) ctx.setLineDash([1.5 * cam.zoom, 3.5 * cam.zoom]);
      else ctx.setLineDash([]);
      drawLoop(rg.trackPts);
    }
    ctx.setLineDash([]);

    for (const [chains, isEnd] of [[mesh.curves.first, false], [mesh.curves.last, true]]) {
      ctx.save();
      ctx.strokeStyle = pal.muted;
      ctx.lineWidth = 1.25 * cam.zoom;
      ctx.globalAlpha = 0.65;
      if (isEnd) ctx.setLineDash([4 * cam.zoom, 3 * cam.zoom]);
      for (const chain of chains) {
        if (chain.length < 2) continue;
        ctx.beginPath();
        let any = false;
        for (let i = 0; i < chain.length; i++) {
          const ptK = chain[i].k ?? (i / Math.max(1, chain.length - 1)) * (mesh.N - 1);
          if (playCur != null && ptK > playCur) break;
          const [px, py] = pt25(chain[i].x, chain[i].y, 0);
          if (!any) { ctx.moveTo(px, py); any = true; }
          else ctx.lineTo(px, py);
        }
        if (any) ctx.stroke();
      }
      ctx.restore();
    }
  }

  // 4. Flat ribbons + extruded 2.5D beveled prisms sorted back-to-front
  const prismFor = (colorKey, projRank, projIsOther, isDim = false) => {
    if (projRank >= 0 || projIsOther) {
      if (isDim) return projIsOther ? pal.dimProjOtherPrism : (pal.dimProjPrisms[projRank] || pal.dimProjOtherPrism);
      return projIsOther ? pal.projOtherPrism : (pal.projPrisms[projRank] || pal.projOtherPrism);
    }
    const map = isDim ? pal.dimKindPrisms : pal.kindPrisms;
    return map[colorKey] || map.plan;
  };

  const isUnitDimmed = (unitIdx, dayIdx) => {
    if (!hasFocusDim) return false;
    const rg = mesh.rings?.[unitIdx];
    const isFocus = rg ? rg.dayIndices.includes(state.focus) : dayIdx === state.focus;
    const isHover = hoveredIdx != null && (rg ? rg.dayIndices.includes(hoveredIdx) : dayIdx === hoveredIdx);
    return !isFocus && !isHover;
  };

  for (const rb of mesh.flatRibbons) {
    let alpha = 1;
    if (playCur != null) {
      alpha = clamp((playCur - rb.unitIdx) / 1.15, 0, 1);
      if (alpha <= 0.01) continue;
    }
    const focusFade = isUnitDimmed(rb.unitIdx, rb.dayIdx) ? 0.2 : 1;
    const prism = prismFor(rb.colorKey, -1, false, false);
    ctx.save();
    traceRibbon(rb);
    ctx.globalAlpha = alpha * focusFade * (rb.dimmed ? 0.14 : rb.isGame ? 0.36 : 0.24) * rb.alphaScale;
    ctx.fillStyle = prism.flatFill;
    ctx.fill();
    ctx.globalAlpha = alpha * focusFade * (rb.dimmed ? 0.2 : 0.72) * rb.alphaScale;
    if (!rb.isGame) ctx.setLineDash([2.5 * cam.zoom, 2 * cam.zoom]);
    ctx.lineWidth = (rb.isGame ? 0.6 : 0.85) * cam.zoom;
    ctx.strokeStyle = prism.flatStroke;
    ctx.stroke();
    ctx.restore();
    if (wantHits && rb.tip) {
      const [hx, hy] = pt25(rb.hitPt[0], rb.hitPt[1], 0);
      nextHits.push({ x: hx, y: hy, depth: hy, dayIdx: rb.dayIdx, tip: rb.tip });
    }
  }

  const { drawQueue } = buffers;
  drawQueue.length = 0;
  let poolIdx = 0;
  for (let rIdx = 0; rIdx < mesh.runs.length; rIdx++) {
    const run = mesh.runs[rIdx];
    let growAlpha = 1;
    if (playCur != null) {
      growAlpha = clamp((playCur - run.unitIdx) / 1.15, 0, 1);
      if (growAlpha <= 0.01) continue;
    }
    const isDim = isUnitDimmed(run.unitIdx, run.dayIdx);
    const runAlpha = growAlpha * run.alphaScale;
    const runZScale = zScale * growAlpha;
    const prism = prismFor(run.colorKey, run.projRank, run.projIsOther, isDim);
    const nPts = run.m + 1;
    buffers.ensureBuf(nPts);
    const { ogxBuf, ogyBuf, igxBuf, igyBuf } = buffers;
    for (let i = 0; i < nPts; i++) {
      const [oxp, oyp] = pt25(run.ox[i], run.oy[i], 0);
      const [ixp, iyp] = pt25(run.ix[i], run.iy[i], 0);
      ogxBuf[i] = oxp; ogyBuf[i] = oyp;
      igxBuf[i] = ixp; igyBuf[i] = iyp;
    }
    for (let i = 0; i < run.m; i++) {
      const zb0 = run.zBot ? run.zBot[i] * runZScale * cam.zoom : 0;
      const zb1 = run.zBot ? run.zBot[i + 1] * runZScale * cam.zoom : 0;
      const zt0 = run.zTop[i] * runZScale * cam.zoom;
      const zt1 = run.zTop[i + 1] * runZScale * cam.zoom;
      const ogx0 = ogxBuf[i], ogy0 = ogyBuf[i], ogx1 = ogxBuf[i + 1], ogy1 = ogyBuf[i + 1];
      const igx0 = igxBuf[i], igy0 = igyBuf[i], igx1 = igxBuf[i + 1], igy1 = igyBuf[i + 1];
      const ent = buffers.borrowSlice(poolIdx++);
      ent.isDot = false;
      ent.isDim = isDim;
      ent.prism = prism;
      ent.alpha = runAlpha;
      ent.ogx0 = ogx0; ent.ogy0 = ogy0; ent.ogx1 = ogx1; ent.ogy1 = ogy1;
      ent.igx0 = igx0; ent.igy0 = igy0; ent.igx1 = igx1; ent.igy1 = igy1;
      ent.zb0 = zb0; ent.zb1 = zb1;
      ent.zt0 = zt0; ent.zt1 = zt1;
      ent.frontOuter = ogy0 + ogy1 >= igy0 + igy1;
      ent.sortY = (ogy0 + ogy1 + igy0 + igy1) * 0.25;
      ent.zBotAvg = run.zBot ? (run.zBot[i] + run.zBot[i + 1]) * 0.5 * growAlpha : 0;
      ent.zAvg = (run.zTop[i] + run.zTop[i + 1]) * 0.5 * growAlpha;
      ent.hasSeam = zb0 > 0.4 || zb1 > 0.4;
      ent.capStart = i === 0 && (zt0 - zb0) > 0.3;
      ent.capEnd = i === run.m - 1 && (zt1 - zb1) > 0.3;
      drawQueue.push(ent);
    }
    if (wantHits && (run.tip || run.hitPts.some((hp) => hp[3]))) {
      for (const hp of run.hitPts) {
        const [hx, hy] = pt25(hp[0], hp[1], hp[2] * growAlpha);
        const tip = hp[3] || run.tip;
        if (tip) nextHits.push({ x: hx, y: hy, depth: hy + hp[2] * 0.5, dayIdx: run.dayIdx, tip });
      }
    }
  }

  for (const dt of mesh.dots) {
    let alpha = 1;
    if (playCur != null) {
      alpha = clamp((playCur - dt.unitIdx) / 1.15, 0, 1);
      if (alpha <= 0.01) continue;
    }
    const isDim = isUnitDimmed(dt.unitIdx, dt.dayIdx);
    const [, gyGround] = pt25(dt.x, dt.y, 0);
    const [dx, dy] = pt25(dt.x, dt.y, dt.z * alpha);
    const rDot = Math.max(1.3, dt.radius * dotScale);
    const rawCol = (dt.projRank >= 0 || dt.projIsOther)
      ? (dt.projIsOther ? pal.projOther : (pal.proj[dt.projRank] || pal.projOther))
      : (pal[dt.colorKey] || pal.plan);
    const col = isDim ? mixCssColors(rawCol, pal.bg, 0.28) : rawCol;
    const ent = buffers.borrowSlice(poolIdx++);
    ent.isDot = true;
    ent.dx = dx;
    ent.dy = dy;
    ent.rDot = rDot;
    ent.col = col;
    ent.alpha = alpha * (dt.dimmed ? 0.2 : 0.96);
    ent.sortY = gyGround;
    ent.zBotAvg = dt.z * alpha;
    ent.zAvg = dt.z * alpha;
    drawQueue.push(ent);
    if (wantHits && dt.tip) nextHits.push({ x: dx, y: dy, depth: gyGround + dt.z * 0.5, dayIdx: dt.dayIdx, tip: dt.tip });
  }

  drawQueue.sort((a, b) => (Math.abs(a.sortY - b.sortY) > 1e-4 ? a.sortY - b.sortY : 0)
    || (a.zBotAvg - b.zBotAvg)
    || (a.zAvg - b.zAvg));
  const swWall = 0.35 * cam.zoom;
  const swTop = 0.45 * cam.zoom;
  const swRidge = 0.72 * cam.zoom;
  const maxZ = Math.max(1, mesh.maxZ);

  for (let i = 0; i < drawQueue.length; i++) {
    const sl = drawQueue[i];
    if (sl.isDot) {
      ctx.globalAlpha = sl.alpha;
      ctx.fillStyle = pal.bg;
      ctx.beginPath();
      ctx.arc(sl.dx, sl.dy, sl.rDot + 0.9 * dotScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = sl.col;
      ctx.beginPath();
      ctx.arc(sl.dx, sl.dy, sl.rDot, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const pr = sl.prism;
    const oby0 = sl.ogy0 - sl.zb0, oby1 = sl.ogy1 - sl.zb1;
    const iby0 = sl.igy0 - sl.zb0, iby1 = sl.igy1 - sl.zb1;
    const oty0 = sl.ogy0 - sl.zt0, oty1 = sl.ogy1 - sl.zt1;
    const ity0 = sl.igy0 - sl.zt0, ity1 = sl.igy1 - sl.zt1;
    const hasWall = (sl.zt0 - sl.zb0) > 0.3 || (sl.zt1 - sl.zb1) > 0.3;

    ctx.globalAlpha = sl.alpha;
    if (hasWall) {
      if (sl.capStart) fillQuad(ctx, sl.ogx0, oby0, sl.igx0, iby0, sl.igx0, ity0, sl.ogx0, oty0, pr.wallCap);
      if (sl.capEnd) fillQuad(ctx, sl.ogx1, oby1, sl.igx1, iby1, sl.igx1, ity1, sl.ogx1, oty1, pr.wallCap);
      if (sl.frontOuter) {
        fillQuad(ctx, sl.ogx0, oby0, sl.ogx1, oby1, sl.ogx1, oty1, sl.ogx0, oty0, pr.wallOut, pr.wallOut, swWall);
      } else {
        fillQuad(ctx, sl.igx0, iby0, sl.igx1, iby1, sl.igx1, ity1, sl.igx0, ity0, pr.wallIn, pr.wallIn, swWall);
      }
    }
    const shadeIdx = Math.min(4, Math.max(0, Math.round(Math.min(1, sl.zAvg / maxZ) * 4)));
    const topCol = pr.topShades[shadeIdx];
    fillQuad(ctx, sl.ogx0, oty0, sl.ogx1, oty1, sl.igx1, ity1, sl.igx0, ity0, topCol, topCol, swTop);
    if (hasWall) {
      if (!sl.isDim) {
        ctx.globalAlpha = sl.alpha * 0.20;
        if (sl.frontOuter) strokeLine(ctx, sl.igx0, ity0, sl.igx1, ity1, pr.ridgeBack, swTop);
        else strokeLine(ctx, sl.ogx0, oty0, sl.ogx1, oty1, pr.ridgeBack, swTop);
      }
      ctx.globalAlpha = sl.alpha * (sl.isDim ? 0.35 : 0.62);
      if (sl.frontOuter) strokeLine(ctx, sl.ogx0, oty0, sl.ogx1, oty1, pr.ridge, swRidge);
      else strokeLine(ctx, sl.igx0, ity0, sl.igx1, ity1, pr.ridge, swRidge);
      if (sl.hasSeam) {
        ctx.globalAlpha = sl.alpha * (sl.isDim ? 0.22 : 0.42);
        if (sl.frontOuter) strokeLine(ctx, sl.ogx0, oby0, sl.ogx1, oby1, pal.bg, 0.65 * cam.zoom);
        else strokeLine(ctx, sl.igx0, iby0, sl.igx1, iby1, pal.bg, 0.65 * cam.zoom);
      }
    }
  }
  ctx.globalAlpha = 1;

  if (playCur != null) {
    const rPlay = DIAL_3D_R_IN_2D + clamp(playback.ep, 0, 1) * (DIAL_3D_R_OUT_2D - DIAL_3D_R_IN_2D);
    ctx.strokeStyle = pal.task;
    ctx.lineWidth = 1.4 * cam.zoom;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    for (let m = 0; m <= 1440; m += 24) {
      const [px, py] = pt25(...dial3dPolarXY(rPlay, m), 0);
      if (m === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 6. Outer labels (dial 24h hour ticks & ring dates OR cycle period outer labels)
  ctx.textBaseline = "middle";
  if (isCycle) {
    ctx.textAlign = "center";
    for (const lb of mesh.labels) {
      const [lx, ly] = pt25(lb.x, lb.y, 0);
      const basePx = lb.size === "month" ? 10.5 : lb.size === "sm" ? 8.5 : lb.size === "xs" ? 7.5 : 9.5;
      ctx.font = `${lb.size === "month" ? "600 " : ""}${Math.max(7, basePx * textScale)}px ${pal.font}`;
      const col = lb.size === "month" ? pal.text : lb.weekend ? pal.faint : pal.muted;
      drawHaloText(ctx, lb.text, lx, ly, col, pal.bg, lb.size === "month" ? 0.92 : 0.85);
    }
  } else {
    ctx.textAlign = "center";
    ctx.font = `${Math.max(8, 10 * textScale)}px ${pal.font}`;
    for (const sp of mesh.hourSpokes) {
      const [lx, ly] = pt25(sp.lx, sp.ly, 0);
      drawHaloText(ctx, String(sp.h), lx, ly, pal.muted, pal.bg, 0.85);
    }

    const [dsx1] = pt25(mesh.dayStartSpoke[0], mesh.dayStartSpoke[1], 0);
    const [dsx2] = pt25(mesh.dayStartSpoke[2], mesh.dayStartSpoke[3], 0);
    const alignRight = dsx2 - dsx1 < -8;
    ctx.textAlign = alignRight ? "right" : "left";
    const ringLabelCands = [];
    for (const rg of mesh.rings) {
      const isFocus = rg.dayIndices.includes(state.focus);
      const isHover = hoveredIdx != null && rg.dayIndices.includes(hoveredIdx);
      if (!(rg.showLabel || isFocus || isHover)) continue;
      if (playCur != null && rg.k > playCur) continue;
      const [lx, ly] = pt25(rg.labelPt[0], rg.labelPt[1], 0);
      ringLabelCands.push({ rg, lx, ly, pri: isFocus || isHover });
    }
    ringLabelCands.sort((a, b) => (b.pri ? 1 : 0) - (a.pri ? 1 : 0) || b.rg.k - a.rg.k);
    const drawn = [];
    for (const item of ringLabelCands) {
      ctx.font = `${item.pri ? "600 " : ""}${Math.max(7.5, 8.5 * textScale)}px ${pal.font}`;
      const w = ctx.measureText?.(item.rg.labelText)?.width ?? item.rg.labelText.length * 5.2 * textScale;
      const x0 = alignRight ? item.lx - w : item.lx;
      const x1 = x0 + w;
      if (!item.pri && drawn.some((d) => Math.abs(d.y - item.ly) < 10.5 && x0 < d.x1 + 6 && d.x0 < x1 + 6)) continue;
      drawn.push({ x0, x1, y: item.ly });
      drawHaloText(ctx, item.rg.labelText, item.lx, item.ly, item.pri ? pal.text : pal.muted, pal.bg, item.pri ? 1 : 0.84);
    }
  }

  // 7. Left-bottom 2.5D elevation ruler (scales with zoom * zScale, fades in with morph)
  if (morph > 0.08 && mesh.ruler?.ticks?.length) {
    const rl = mesh.ruler;
    const rulerY0 = DIAL_3D_CENTER + (isCycle ? CYCLE_25D_R0 - 10 : DIAL_3D_R_OUT_2D - 16) * effPitch;
    let minTopY = rulerY0;
    const visible = [];
    for (const tk of rl.ticks) {
      const rawY = rulerY0 - tk.baseZ * cam.zoom * zScale;
      if (rawY < 20) continue;
      if (rawY < minTopY) minTopY = rawY;
      visible.push({ y: rawY, label: tk.label });
    }
    if (visible.length) {
      ctx.save();
      ctx.globalAlpha = 0.72 * morph;
      ctx.strokeStyle = pal.faint;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(rl.x, rulerY0);
      ctx.lineTo(rl.x, minTopY);
      for (const tk of visible) {
        ctx.moveTo(rl.x - 3, tk.y);
        ctx.lineTo(rl.x + 3.5, tk.y);
      }
      ctx.stroke();
      ctx.font = `10px ${pal.font}`;
      ctx.fillStyle = pal.faint;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const modeKey = rl.mode === "density" ? "overview.ruler_density" : rl.mode === "volume" ? "overview.ruler_volume" : "overview.ruler_load";
      ctx.fillText(t(modeKey), rl.x, Math.max(10, minTopY - 12));
      let lastLblY = -Infinity;
      for (let idx = visible.length - 1; idx >= 0; idx--) {
        const tk = visible[idx];
        if (tk.y - lastLblY < 10.5) continue;
        lastLblY = tk.y;
        ctx.fillText(tk.label, rl.x + 7, tk.y);
      }
      ctx.restore();
    }
  }

  ctx.globalAlpha = 1;
  return { silhouetteHull, hitList: nextHits };
}
