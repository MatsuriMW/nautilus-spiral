import { t } from "../i18n/index.js";
import { fmtTok } from "../core/ai-core.js";
import { clamp, mixCssColors } from "../core/projection-25d.js";
import { clockDay } from "../core/time.js";

/** Cap 2.5D Canvas backing DPR at 2 so Windows fractional HiDPI & iGPU/RDP stay sharp and fast. */
export const CANVAS_25D_MAX_DPR = 2;
const CANVAS_25D_MOTION_DPR = 1.5;

/** Clamp backing Canvas DPR to `[1, maxDpr]`, tapering large canvases during active motion for 60 FPS smoothness. */
export function clampCanvasDpr(win, { moving = false, cssSize = 0 } = {}) {
  const cap = moving && cssSize >= 360 ? Math.min(CANVAS_25D_MAX_DPR, CANVAS_25D_MOTION_DPR) : CANVAS_25D_MAX_DPR;
  return Math.min(cap, Math.max(1, Number(win?.devicePixelRatio) || 1));
}

/** Inverse-power scale factor for markers under 2.5D camera zoom. */
export function markerScale25d(zoom) {
  return 1 / Math.pow(Math.max(1, Number(zoom) || 1), 0.72);
}

/**
 * Parse an SVG element, `viewBox` string, or `{ x, y, w, h }` box into `{ x, y, w, h }`.
 * @param {string | SVGElement | { x: number, y: number, w: number, h: number } | null | undefined} rawOrSvg
 * @param {{ x: number, y: number, w: number, h: number }} [fallback]
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
export function parseViewBox(rawOrSvg, fallback = { x: 0, y: 0, w: 320, h: 320 }) {
  if (rawOrSvg && typeof rawOrSvg === "object" && typeof rawOrSvg.getAttribute !== "function" && Number.isFinite(rawOrSvg.w)) {
    return rawOrSvg;
  }
  const raw = typeof rawOrSvg?.getAttribute === "function" ? rawOrSvg.getAttribute("viewBox") : rawOrSvg;
  const nums = String(raw || "").trim().split(/[\s,]+/).map(Number);
  if (nums.length === 4 && nums.every(Number.isFinite) && nums[2] > 0 && nums[3] > 0) {
    return { x: nums[0], y: nums[1], w: nums[2], h: nums[3] };
  }
  return fallback;
}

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
  ctx.save?.();
  ctx.globalAlpha = alpha;
  if (typeof ctx.strokeText === "function") {
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = bg;
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = fill;
  ctx.fillText?.(text, x, y);
  ctx.restore?.();
}

/**
 * Shared back-to-front painter's order comparator for flat and extruded 2.5D slices.
 */
export function compare25dSlices(a, b) {
  return ((a.flat ? 0 : 1) - (b.flat ? 0 : 1))
    || (Math.abs(a.sortY - b.sortY) > 1e-4 ? a.sortY - b.sortY : 0)
    || ((a.zBotAvg || 0) - (b.zBotAvg || 0))
    || ((a.zAvg || 0) - (b.zAvg || 0));
}

/**
 * Derive 2.5D segment face, wall, ridge, flat-slab, and opacity tokens from `readNautTheme` with zero DOM queries,
 * matching `src/styles/base/tones.css` and `src/styles/views/spiral.css` cascade precedence.
 */
export function buildSpiral25dSegColors(segMeta, theme) {
  const clsStr = `${segMeta?.cls || ""} ${segMeta?.kwCls || ""}`;
  let tone = segMeta?.calColor || "";
  if (!tone) {
    if (/\bnaut-main-done\b/.test(clsStr)) {
      tone = theme.toneColors?.["is-main-done"];
    } else {
      const kwMatch = clsStr.match(/\bnaut-kw-([a-z]+)\b/);
      if (kwMatch) tone = theme.toneColors?.[`is-kw-${kwMatch[1]}`];
      else if (/\bnaut-done\b/.test(clsStr)) tone = theme.done;
      else if (/\bnaut-game-seg\b/.test(clsStr)) tone = theme.game;
      else if (/\bnaut-review\b/.test(clsStr)) tone = theme.review;
      else if (/\bnaut-main\b/.test(clsStr)) tone = theme.main;
      else if (/\bnaut-prio\b/.test(clsStr)) tone = theme.prio;
      else if (/\bnaut-task\b/.test(clsStr)) tone = theme.task;
      else if (/\bnaut-event\b/.test(clsStr)) tone = theme.event;
    }
    if (!tone) tone = theme.toneColors?.[segMeta?.toneCls] || theme.task || "#5c86b4";
  }

  const isDoneEvent = Boolean(segMeta?.done && segMeta?.kind === "event")
    || clsStr.includes("naut-done-event")
    || clsStr.includes("naut-expired-event");
  const isWorked = Boolean(segMeta?.worked) || clsStr.includes("naut-worked");
  const isDoneTask = /\bnaut-done\b/.test(clsStr) && !isDoneEvent;
  const mat = theme.material || {};
  const workedMix = mat.workedMix ?? 0.52;
  const doneMix = mat.doneMix ?? 0.66;
  const face = (isDoneEvent || isWorked)
    ? mixCssColors(tone, theme.bg, workedMix)
    : (isDoneTask ? mixCssColors(tone, theme.bg, doneMix) : tone);

  const prism = makePrismShades(face, theme.bg, theme.shade, {
    light: theme.light || theme.bg,
    flatStroke: tone,
    material: theme.material,
  });
  const isGame = clsStr.includes("naut-game-seg") || Boolean(segMeta?.item?.game);
  const opacity = clsStr.includes("naut-done-event")
    ? 0.42
    : ((clsStr.includes("naut-expired-event") || Boolean(segMeta?.done && segMeta?.kind === "event")) ? 0.62 : 1);

  return {
    ...prism,
    top: prism.topShades[1],
    flatFillAlpha: isDoneEvent ? 0.20 : (isGame ? 0.34 : 0.24),
    flatStrokeWidth: isGame ? 0.6 : 0.9,
    flatDashed: !isGame,
    opacity,
  };
}

/**
 * Allocate an independent offscreen 2D canvas layer, returning `null` if the host or test mock shares/lacks `2d` buffers.
 */
export function createOffscreenLayer(doc, mainCanvas, mainCtx, pw, ph) {
  if (typeof doc?.createElement !== "function" || typeof mainCtx?.drawImage !== "function" || !(pw > 0) || !(ph > 0)) {
    return null;
  }
  const canvas = doc.createElement("canvas");
  if (!canvas || canvas === mainCanvas || typeof canvas.getContext !== "function") return null;
  const ctx = canvas.getContext("2d");
  if (!ctx || ctx === mainCtx) return null;
  canvas.width = pw;
  canvas.height = ph;
  return { canvas, ctx };
}

/**
 * Precompute opaque 5-step matte-paper top shades + directional studio-lit outer/inner/end-cap wall colors
 * for 2.5D prisms, matching `src/styles/views/spiral.css` normal and dimmed ramps.
 * @param {string} face
 * @param {string} bg
 * @param {string} shade
 * @param {{ light?: string, flatStroke?: string, dimmed?: boolean, material?: Record<string, number> | null }} [opts]
 */
export function makePrismShades(face, bg, shade, { light = bg, flatStroke = face, dimmed = false, material = null } = {}) {
  const lightBase = light || bg;
  const topShades = [0, 1, 2, 3, 4].map((step) => mixCssColors(face, lightBase, 0.96 - (step / 4) * 0.10));
  const rOut = dimmed ? (material?.dimWallOut ?? 0.86) : (material?.wallOut ?? 0.72);
  const rIn = dimmed ? (material?.dimWallIn ?? 0.80) : (material?.wallIn ?? 0.56);
  const rCap = dimmed ? (material?.dimWallCap ?? 0.83) : (material?.wallCap ?? 0.64);
  const sunAmp = dimmed ? 0 : (material?.lightStrength ?? 0.09);
  const wallOutShades = [-1, -0.5, 0, 0.5, 1].map((k) => mixCssColors(face, shade, clamp(rOut + k * sunAmp, 0.22, 0.96)));
  const wallInShades = [-1, -0.5, 0, 0.5, 1].map((k) => mixCssColors(face, shade, clamp(rIn + k * sunAmp * 0.85, 0.18, 0.94)));
  return {
    topShades,
    wallOutShades,
    wallInShades,
    wallOut: wallOutShades[2],
    wallIn: wallInShades[2],
    wallCap: mixCssColors(face, shade, rCap),
    ridge: mixCssColors(face, lightBase, material?.ridgeMix ?? 0.62),
    ridgeBack: mixCssColors(face, shade, 0.74),
    flatFill: face,
    flatStroke,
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
