import { projectRawPoint25d } from "../../core/spiral-25d.js";
import { drawHaloText, markerScale25d, strokeLine } from "../canvas-25d-primitives.js";

/**
 * Trace a flat `[x0, y0, x1, y1, ...]` raw polyline projected onto the tilted 2.5D dial plane.
 */
export function drawRawPolyline(c2d, pts, cosY, sinY, c, pitch) {
  if (!pts || pts.length < 2) return false;
  const isId = sinY === 0 && cosY === 1;
  c2d.beginPath();
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i];
    const y = pts[i + 1];
    const px = isId ? x : c + (x - c) * cosY - (y - c) * sinY;
    const py = isId ? c + (y - c) * pitch : c + ((x - c) * sinY + (y - c) * cosY) * pitch;
    if (i === 0) c2d.moveTo(px, py);
    else c2d.lineTo(px, py);
  }
  return true;
}

/**
 * Draw Step 1 & 2 floor/inner layers for the 2.5D spiral dial (base shadow, main track,
 * off-hours dashed rails, hour ticks & labels, center badge, AI agent/game/review inner arcs).
 */
export function drawSpiral25dBaseLayers(c2d, { mesh, styles, proj, cosY, sinY, c, pitch, morph }) {
  if (mesh.tracks.main) {
    if (morph > 0.03) {
      c2d.save();
      c2d.translate(0, 3.5 * morph);
      c2d.lineCap = "round";
      c2d.lineJoin = "round";
      c2d.lineWidth = 21;
      c2d.strokeStyle = styles.shadowStroke;
      c2d.globalAlpha = styles.shadowOpacity * morph;
      if (drawRawPolyline(c2d, mesh.tracks.main, cosY, sinY, c, pitch)) c2d.stroke();
      c2d.restore();
    }

    c2d.lineCap = "round";
    c2d.lineJoin = "round";
    c2d.lineWidth = 17;
    c2d.strokeStyle = styles.trackStroke;
    if (drawRawPolyline(c2d, mesh.tracks.main, cosY, sinY, c, pitch)) c2d.stroke();
  }

  if (mesh.tracks.offBefore || mesh.tracks.offAfter) {
    c2d.save();
    c2d.lineCap = "round";
    c2d.lineWidth = 3;
    c2d.strokeStyle = styles.offStroke;
    c2d.setLineDash([2, 5]);
    if (mesh.tracks.offBefore && drawRawPolyline(c2d, mesh.tracks.offBefore, cosY, sinY, c, pitch)) c2d.stroke();
    if (mesh.tracks.offAfter && drawRawPolyline(c2d, mesh.tracks.offAfter, cosY, sinY, c, pitch)) c2d.stroke();
    c2d.restore();
  }

  c2d.save();
  c2d.lineCap = "butt";
  c2d.lineWidth = 1.1;
  c2d.strokeStyle = styles.tickStroke;
  c2d.globalAlpha = styles.tickOpacity;
  c2d.beginPath();
  for (const tk of mesh.ticks) {
    if (!tk.rawNotch) continue;
    const [x1, y1] = projectRawPoint25d(tk.rawNotch[0], tk.rawNotch[1], 0, proj);
    const [x2, y2] = projectRawPoint25d(tk.rawNotch[2], tk.rawNotch[3], 0, proj);
    c2d.moveTo(x1, y1);
    c2d.lineTo(x2, y2);
  }
  c2d.stroke();
  c2d.restore();

  if (mesh.gaps.length && styles.hatchPattern) {
    c2d.save();
    c2d.lineCap = "butt";
    c2d.lineWidth = 17;
    c2d.strokeStyle = styles.hatchPattern;
    c2d.globalAlpha = styles.gapOpacity;
    for (const g of mesh.gaps) {
      if (drawRawPolyline(c2d, g.pts, cosY, sinY, c, pitch)) c2d.stroke();
    }
    c2d.restore();
  }

  c2d.save();
  c2d.font = styles.hourFont;
  c2d.textAlign = "center";
  c2d.textBaseline = "middle";
  for (const tk of mesh.ticks) {
    const [x, y] = projectRawPoint25d(tk.rawPt[0], tk.rawPt[1], 0, proj);
    drawHaloText(c2d, String(tk.displayHour), x, y, styles.hourFill, styles.bg, 0.84);
  }
  c2d.restore();

  if (mesh.center) {
    const ct = mesh.center;
    c2d.save();
    c2d.translate(c, c);
    c2d.scale(1, pitch);
    c2d.translate(-c, -c);
    c2d.textAlign = "center";
    c2d.textBaseline = "middle";
    c2d.font = styles.centerFont;
    c2d.fillStyle = styles.centerFill;
    c2d.fillText(ct.text, ct.x, ct.y);
    if (ct.subText) {
      c2d.font = styles.centerSubFont;
      c2d.fillStyle = styles.centerSubFill;
      c2d.fillText(ct.subText, ct.x, ct.subY);
    }
    c2d.restore();
  }

  // 2. Inner tracks (AI agents, games, review)
  const agGrad = styles.agGrad || null;
  c2d.save();
  c2d.lineCap = "round";
  c2d.lineWidth = 3;
  c2d.globalAlpha = styles.agentOpacity;
  for (const a of mesh.agentArcs) {
    const stroke = a.meta.useAntigravityGradient && agGrad
      ? agGrad
      : (styles.agentStrokes[a.meta.agentKey] || a.meta.agentColor);
    c2d.strokeStyle = stroke;
    if (drawRawPolyline(c2d, a.pts, cosY, sinY, c, pitch)) c2d.stroke();
    if (a.meta.isLive && a.headRawPt) {
      const [hx, hy] = projectRawPoint25d(a.headRawPt[0], a.headRawPt[1], 0, proj);
      c2d.beginPath();
      c2d.arc(hx, hy, 2.1, 0, Math.PI * 2);
      c2d.fillStyle = stroke;
      c2d.fill();
      c2d.lineWidth = 1.3;
      c2d.strokeStyle = styles.bg;
      c2d.stroke();
      c2d.lineWidth = 3;
    }
  }
  if (mesh.gameTrack.length) {
    c2d.strokeStyle = styles.gameStroke;
    for (const gm of mesh.gameTrack) {
      if (drawRawPolyline(c2d, gm.pts, cosY, sinY, c, pitch)) c2d.stroke();
    }
  }
  if (mesh.reviewTrack?.arcs?.length) {
    c2d.strokeStyle = styles.revStroke;
    for (const rv of mesh.reviewTrack.arcs) {
      if (drawRawPolyline(c2d, rv.pts, cosY, sinY, c, pitch)) c2d.stroke();
    }
  }
  c2d.restore();
}

/**
 * Draw Step 4 foreground layers (review log dots, Pomodoro rails, boundary handles, and elevated Now hand).
 */
export function drawSpiral25dOverlayLayers(c2d, { mesh, styles, proj, cosY, sinY, c, pitch, zoom, morph }) {
  if (mesh.logs.length) {
    c2d.save();
    c2d.fillStyle = styles.logFill;
    c2d.globalAlpha = styles.logOpacity;
    for (const lg of mesh.logs) {
      const [lx, ly] = projectRawPoint25d(lg.rawPt[0], lg.rawPt[1], lg.z * morph, proj);
      c2d.beginPath();
      c2d.arc(lx, ly, 2.6, 0, Math.PI * 2);
      c2d.fill();
    }
    c2d.restore();
  }

  if (mesh.pomoHistory.length) {
    c2d.save();
    c2d.lineCap = "round";
    c2d.lineWidth = 2.5;
    c2d.strokeStyle = styles.pomoHistStroke;
    c2d.globalAlpha = styles.pomoHistOpacity;
    for (const ph of mesh.pomoHistory) {
      if (drawRawPolyline(c2d, ph.pts, cosY, sinY, c, pitch)) c2d.stroke();
    }
    c2d.restore();
  }

  if (mesh.pomoActive) {
    const pa = mesh.pomoActive;
    c2d.save();
    c2d.lineCap = "round";
    if (pa.elapsedPts && drawRawPolyline(c2d, pa.elapsedPts, cosY, sinY, c, pitch)) {
      c2d.lineWidth = 3.5;
      c2d.strokeStyle = styles.pomoElapsedStroke;
      c2d.globalAlpha = 0.92;
      c2d.stroke();
    }
    if (pa.reservedPts && drawRawPolyline(c2d, pa.reservedPts, cosY, sinY, c, pitch)) {
      c2d.lineWidth = 2.8;
      c2d.strokeStyle = styles.pomoPlanStroke;
      c2d.setLineDash([4, 3.5]);
      c2d.globalAlpha = 0.62;
      c2d.stroke();
      c2d.setLineDash([]);
    }
    if (pa.nowRawPt) {
      const [nx, ny] = projectRawPoint25d(pa.nowRawPt[0], pa.nowRawPt[1], 0, proj);
      c2d.globalAlpha = 1;
      c2d.beginPath();
      c2d.arc(nx, ny, 2.2, 0, Math.PI * 2);
      c2d.fillStyle = styles.pomoNowDotFill;
      c2d.fill();
      c2d.lineWidth = 1.4;
      c2d.strokeStyle = styles.bg;
      c2d.stroke();
    }
    if (pa.endRawPt) {
      const [ex, ey] = projectRawPoint25d(pa.endRawPt[0], pa.endRawPt[1], 0, proj);
      c2d.globalAlpha = 1;
      c2d.beginPath();
      c2d.arc(ex, ey, 2.8, 0, Math.PI * 2);
      c2d.fillStyle = styles.bg;
      c2d.fill();
      c2d.lineWidth = 1.6;
      c2d.strokeStyle = styles.pomoEndDotStroke;
      c2d.stroke();
    }
    c2d.restore();
  }

  const invMarker = markerScale25d(zoom);
  if (mesh.handles.length) {
    c2d.save();
    c2d.globalAlpha = styles.handleOpacity;
    c2d.fillStyle = styles.handleFill;
    c2d.strokeStyle = styles.handleStroke;
    c2d.lineWidth = 1.6;
    const hr = 4.5 * invMarker;
    for (const hd of mesh.handles) {
      const [hx, hy] = projectRawPoint25d(hd.rawPt[0], hd.rawPt[1], 0, proj);
      c2d.beginPath();
      c2d.arc(hx, hy, hr, 0, Math.PI * 2);
      c2d.fill();
      c2d.stroke();
    }
    c2d.restore();
  }

  if (mesh.nowHand) {
    const nh = mesh.nowHand;
    const [x1, y1] = projectRawPoint25d(nh.rawX1, nh.rawY1, 0, proj);
    const [x2, y2] = projectRawPoint25d(nh.rawX2, nh.rawY2, 0, proj);
    const [bx, by] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, 0, proj);
    const [tx, ty] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, nh.topZ * morph, proj);
    c2d.save();
    c2d.lineCap = "round";
    c2d.globalAlpha = styles.nowOpacity;
    strokeLine(c2d, x1, y1, x2, y2, styles.nowStroke, 1.1);
    if (morph > 0.03) {
      c2d.globalAlpha = styles.nowStemOpacity * morph;
      strokeLine(c2d, bx, by, tx, ty, styles.nowStemStroke, 1.3);
    }
    c2d.globalAlpha = 1;
    c2d.beginPath();
    c2d.arc(tx, ty, 3.5 * invMarker, 0, Math.PI * 2);
    c2d.fillStyle = styles.nowDotFill;
    c2d.fill();
    c2d.lineWidth = 1.75;
    c2d.strokeStyle = styles.bg;
    c2d.stroke();
    c2d.restore();
  }
}

/**
 * Draw Step 5 unzoomed HUD elevation ruler alongside the 2.5D spiral dial.
 */
export function drawSpiral25dRuler(ctx, { mesh, styles, c, pitch, zoom, morph }) {
  if (!(morph > 0.08) || !mesh.ruler25d || mesh.showLabels) return;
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
  if (!visibleTicks.length) return;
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
