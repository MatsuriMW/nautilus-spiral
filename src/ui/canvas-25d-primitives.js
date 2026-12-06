import { mixCssColors } from "../core/projection-25d.js";

/** Cap 2.5D Canvas backing DPR at 2 so Windows fractional HiDPI & iGPU/RDP stay sharp and fast. */
export const CANVAS_25D_MAX_DPR = 2;

/**
 * Resolve a valid Canvas font-family list from `getComputedStyle(...)`, falling back cleanly on DirectWrite.
 * @param {CSSStyleDeclaration | null | undefined} cs
 * @returns {string}
 */
export function resolveCanvasFontFamily(cs) {
  const raw = String(cs?.fontFamily || "").trim();
  if (!raw || raw === "none" || raw === "inherit" || raw === "initial") return "system-ui, sans-serif";
  return raw;
}

/**
 * Allocate reusable typed projection arrays and slice object pool to minimize per-frame GC during 2.5D motion.
 */
export function createProjectionBuffers() {
  const bufs = {
    bufCap: 0,
    ogxBuf: new Float64Array(0),
    ogyBuf: new Float64Array(0),
    igxBuf: new Float64Array(0),
    igyBuf: new Float64Array(0),
    drawPool: [],
    drawQueue: [],
    ensureBuf(n) {
      if (n <= bufs.bufCap) return;
      bufs.bufCap = Math.max(n, bufs.bufCap * 2, 64);
      bufs.ogxBuf = new Float64Array(bufs.bufCap);
      bufs.ogyBuf = new Float64Array(bufs.bufCap);
      bufs.igxBuf = new Float64Array(bufs.bufCap);
      bufs.igyBuf = new Float64Array(bufs.bufCap);
    },
    borrowSlice(idx) {
      let ent = bufs.drawPool[idx];
      if (!ent) ent = bufs.drawPool[idx] = {};
      return ent;
    },
  };
  return bufs;
}

/**
 * Fill (and optionally hairline-stroke) a 4-vertex quad on a Canvas 2D context.
 */
export function fillQuad(ctx, x0, y0, x1, y1, x2, y2, x3, y3, fill, stroke = "", lineWidth = 0) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lineWidth > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

/**
 * Stroke a single line segment on a Canvas 2D context.
 */
export function strokeLine(ctx, x0, y0, x1, y1, stroke, lineWidth) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/**
 * Draw legible Canvas text with a background halo outline over dense 2.5D relief geometry.
 */
export function drawHaloText(ctx, text, x, y, fill, bg, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = bg;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Precompute opaque 5-step matte-paper top shades + outer/inner/end-cap wall colors for 2.5D prisms.
 */
export function makePrismShades(baseColor, bg, shade) {
  const topShades = [0, 1, 2, 3, 4].map((step) => mixCssColors(baseColor, bg, 0.96 - (step / 4) * 0.10));
  return {
    topShades,
    wallOut: mixCssColors(baseColor, shade, 0.82),
    wallIn: mixCssColors(baseColor, shade, 0.70),
    wallCap: mixCssColors(baseColor, shade, 0.76),
    ridge: mixCssColors(baseColor, bg, 0.62),
    ridgeBack: mixCssColors(baseColor, shade, 0.74),
    flatFill: baseColor,
    flatStroke: baseColor,
  };
}

/**
 * Watch for `devicePixelRatio` changes (e.g., dragging Obsidian between Windows monitors with different DPI scaling).
 */
export function observeDprChange(win, signal, onChange) {
  if (typeof win?.matchMedia !== "function" || typeof onChange !== "function" || signal?.aborted) return () => {};
  let active = true;
  let curMql = null;
  const detach = () => {
    curMql?.removeEventListener?.("change", handle);
    curMql = null;
  };
  const handle = () => {
    if (!active || signal?.aborted) return;
    detach();
    arm();
    onChange();
  };
  const arm = () => {
    if (!active || signal?.aborted) return;
    const dpr = Number(win.devicePixelRatio) || 1;
    const mql = win.matchMedia(`(resolution: ${dpr}dppx)`);
    if (typeof mql?.addEventListener !== "function") return;
    curMql = mql;
    mql.addEventListener("change", handle, { once: true });
  };
  arm();
  signal?.addEventListener?.("abort", () => {
    active = false;
    detach();
  }, { once: true });
  return () => {
    active = false;
    detach();
  };
}
