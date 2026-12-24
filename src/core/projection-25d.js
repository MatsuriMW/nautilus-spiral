const TWO_PI = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const fmtPt = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
export const fmtPoly = (x0, y0, x1, y1, x2, y2, x3, y3) =>
  `M ${fmtPt(x0, y0)} L ${fmtPt(x1, y1)} L ${fmtPt(x2, y2)} L ${fmtPt(x3, y3)} Z`;
export const fmtLine = (x0, y0, x1, y1) => `M ${fmtPt(x0, y0)} L ${fmtPt(x1, y1)}`;

/**
 * Sample a circle of radius `r` centered at `(0, 0)` starting at 12 o'clock (`-pi/2`) clockwise.
 * @param {number} r
 * @param {number} steps
 * @returns {Float64Array}
 */
export function sampleCircleXY(r, steps) {
  const out = new Float64Array((steps + 1) * 2);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * TWO_PI - Math.PI / 2;
    out[i * 2] = r * Math.cos(a);
    out[i * 2 + 1] = r * Math.sin(a);
  }
  return out;
}

/**
 * Wrap an angle in radians to `[-pi, pi]`, preserving `+pi` when `rad > 0`.
 * @param {number} rad
 * @returns {number}
 */
function wrapAngle25d(rad) {
  const num = Number(rad);
  const raw = Number.isFinite(num) ? num : 0;
  let a = ((raw + Math.PI) % TWO_PI + TWO_PI) % TWO_PI - Math.PI;
  if (a === -Math.PI && raw > 0) a = Math.PI;
  return a === 0 ? 0 : a;
}

/**
 * Cubic ease-out curve on `[0, 1]`.
 * @param {number} t
 * @returns {number}
 */
export function easeOutCubic(t) {
  const u = clamp(Number(t) || 0, 0, 1);
  return 1 - (1 - u) ** 3;
}

/**
 * Clamp turntable camera (`yaw` wrapped to `[-pi, pi]`, `zoom` & pan clamped with `-0` normalized).
 * @param {{ yaw?: number, zoom?: number, panX?: number, panY?: number }} [cam]
 * @param {{ zoomMin?: number, zoomMax?: number, panScale?: number }} [limits]
 * @returns {{ yaw: number, zoom: number, panX: number, panY: number }}
 */
export function clampTurntable25dCam(cam = {}, { zoomMin = 1, zoomMax = 6, panScale = 145 } = {}) {
  const rawZoom = Number.isFinite(cam?.zoom) ? cam.zoom : 1;
  const zoom = clamp(rawZoom, zoomMin, zoomMax);
  const maxPan = Math.max(0, (zoom - 1) * panScale);
  const clampPan = (v) => (maxPan === 0 ? 0 : clamp(Number.isFinite(v) ? v : 0, -maxPan, maxPan) || 0);
  return {
    yaw: wrapAngle25d(cam?.yaw ?? 0),
    zoom,
    panX: clampPan(cam?.panX),
    panY: clampPan(cam?.panY),
  };
}

/**
 * Compute 2D convex hull (CCW in screen coords) using Andrew's monotone chain.
 * @param {Array<{ x: number, y: number }>} points
 * @returns {Array<{ x: number, y: number }>}
 */
export function computeConvexHull2d(points = []) {
  const raw = [];
  for (const p of points) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) raw.push({ x: p.x, y: p.y });
  }
  if (raw.length <= 1) return raw;
  raw.sort((a, b) => (a.x - b.x) || (a.y - b.y));
  const pts = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const prev = pts[pts.length - 1];
    if (raw[i].x !== prev.x || raw[i].y !== prev.y) pts.push(raw[i]);
  }
  if (pts.length <= 2) return pts;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

/**
 * Check if `(x, y)` lies inside a 2D convex hull (with outward `pad` tolerance in px).
 * @param {number} x
 * @param {number} y
 * @param {Array<{ x: number, y: number }>} hull
 * @param {number} [pad]
 * @returns {boolean}
 */
export function isPointInConvexHull(x, y, hull = [], pad = 6) {
  if (!Array.isArray(hull) || hull.length < 3 || !Number.isFinite(x) || !Number.isFinite(y)) return false;
  const p = Number(pad) || 0;
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i];
    const b = hull[(i + 1) % hull.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    const len = Math.hypot(ex, ey);
    if (len < 1e-6) continue;
    const dist = (ex * (y - a.y) - ey * (x - a.x)) / len;
    if (dist < -p) return false;
  }
  return true;
}

/**
 * Scale and translate a 2D convex hull cleanly around `(c, c)` by `zoom` and `(panX, panY)`.
 * @param {Array<{ x: number, y: number }>} hull
 * @param {number} [zoom=1]
 * @param {number} [c=160]
 * @param {number} [panX=0]
 * @param {number} [panY=0]
 * @returns {Array<{ x: number, y: number }>}
 */
export function scaleHull2d(hull = [], zoom = 1, c = 160, panX = 0, panY = 0) {
  if (!Array.isArray(hull) || !hull.length || (zoom === 1 && !panX && !panY)) return hull || [];
  return hull.map((p) => ({ x: c + panX + (p.x - c) * zoom, y: c + panY + (p.y - c) * zoom }));
}

/**
 * Parse `#rgb`, `#rrggbb`, `rgb(...)`, `rgba(...)`, or `color(srgb ...)` into `[r, g, b]`.
 * @param {string} str
 * @returns {[number, number, number] | null}
 */
export function parseCssColorToRgb(str) {
  const s = String(str || "").trim();
  if (!s) return null;
  const hex3 = /^#([0-9a-f]{3})$/i.exec(s);
  if (hex3) {
    const h = hex3[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  const hex6 = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(s);
  if (hex6) {
    const h = hex6[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgbM = /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)/i.exec(s);
  if (rgbM) {
    return [
      clamp(Math.round(Number(rgbM[1])), 0, 255),
      clamp(Math.round(Number(rgbM[2])), 0, 255),
      clamp(Math.round(Number(rgbM[3])), 0, 255),
    ];
  }
  const srgbM = /^color\(\s*srgb\s+([0-9.]+)\s+([0-9.]+)\s+([0-9.]+)/i.exec(s);
  if (srgbM) {
    return [
      clamp(Math.round(Number(srgbM[1]) * 255), 0, 255),
      clamp(Math.round(Number(srgbM[2]) * 255), 0, 255),
      clamp(Math.round(Number(srgbM[3]) * 255), 0, 255),
    ];
  }
  return null;
}

/**
 * Mix two CSS colors in sRGB space (`w1` weight for `c1`), returning `rgb(r, g, b)`.
 * @param {string} c1
 * @param {string} c2
 * @param {number} [w1]
 * @returns {string}
 */
export function mixCssColors(c1, c2, w1 = 0.5) {
  const a = parseCssColorToRgb(c1);
  const b = parseCssColorToRgb(c2);
  if (!a || !b) return c1 || c2 || "#000000";
  const w = clamp(Number(w1) || 0, 0, 1);
  const r = Math.round(a[0] * w + b[0] * (1 - w));
  const g = Math.round(a[1] * w + b[1] * (1 - w));
  const bl = Math.round(a[2] * w + b[2] * (1 - w));
  return `rgb(${r}, ${g}, ${bl})`;
}

function hueToRgb(p, q, t) {
  let u = t;
  if (u < 0) u += 1;
  if (u > 1) u -= 1;
  if (u < 1 / 6) return p + (q - p) * 6 * u;
  if (u < 1 / 2) return q;
  if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
  return p;
}

/**
 * Lift a CSS color's saturation and lightness in HSL space while preserving hue and leaving
 * near-achromatic grays (`s < 0.12`) un-saturated.
 * @param {string} css
 * @param {number} [dS=0]
 * @param {number} [dL=0]
 * @param {{ maxS?: number, minL?: number, maxL?: number }} [opts]
 * @returns {string}
 */
export function liftCssColorHsl(css, dS = 0, dL = 0, opts = {}) {
  const rgb = parseCssColorToRgb(css);
  if (!rgb) return css || "#000000";
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const d = mx - mn;
  let l = (mx + mn) / 2;
  let s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (mx === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  const maxS = opts.maxS ?? 0.88;
  const minL = opts.minL ?? 0.20;
  const maxL = opts.maxL ?? 0.82;
  if (s >= 0.12) {
    s = clamp(s + (Number(dS) || 0), 0, maxS);
  }
  l = clamp(l + (Number(dL) || 0), minL, maxL);
  if (s === 0) {
    const v = Math.round(l * 255);
    return `rgb(${v}, ${v}, ${v})`;
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const outR = clamp(Math.round(hueToRgb(p, q, h + 1 / 3) * 255), 0, 255);
  const outG = clamp(Math.round(hueToRgb(p, q, h) * 255), 0, 255);
  const outB = clamp(Math.round(hueToRgb(p, q, h - 1 / 3) * 255), 0, 255);
  return `rgb(${outR}, ${outG}, ${outB})`;
}

/**
 * Project origin-centered `(x, y, z)` into 2.5D scene coordinates around `(cx, cy)`.
 * @param {number} x
 * @param {number} y
 * @param {number} [z=0]
 * @param {{ cx?: number, cy?: number, pitch?: number, cosY?: number, sinY?: number, zoom?: number, panX?: number, panY?: number }} [opts]
 * @returns {[number, number]}
 */
export function projectOrigin25d(
  x,
  y,
  z = 0,
  { cx = 0, cy = 0, pitch = 0.68, cosY = 1, sinY = 0, zoom = 1, panX = 0, panY = 0 } = {},
) {
  const rx = x * cosY - y * sinY;
  const ry = x * sinY + y * cosY;
  return [cx + panX + rx * zoom, cy + panY + (ry * pitch - z) * zoom];
}

/**
 * Inverse-project 2.5D ground-plane (`z = 0`) coordinates back into unrotated origin-centered `(gx, gy)`.
 * @param {number} sx
 * @param {number} sy
 * @param {{ cx?: number, cy?: number, pitch?: number, cosY?: number, sinY?: number, zoom?: number, panX?: number, panY?: number }} [opts]
 * @returns {[number, number]}
 */
export function unprojectOrigin25d(
  sx,
  sy,
  { cx = 0, cy = 0, pitch = 0.68, cosY = 1, sinY = 0, zoom = 1, panX = 0, panY = 0 } = {},
) {
  const safeZoom = Math.abs(zoom) > 1e-4 ? zoom : 1;
  const safePitch = Math.abs(pitch) > 1e-4 ? pitch : 0.68;
  const rx = (sx - cx - panX) / safeZoom;
  const ry = (sy - cy - panY) / (safeZoom * safePitch);
  return [rx * cosY + ry * sinY, -rx * sinY + ry * cosY];
}

/**
 * Classify a wheel event into turntable `yaw` rotation or `zoom` step, softening discrete
 * Windows mouse-wheel notches (`±100/±120` / line mode) and supporting `Shift+wheel` rotation.
 * @param {{ deltaX?: number, deltaY?: number, deltaMode?: number, shiftKey?: boolean, ctrlKey?: boolean }} [ev]
 * @returns {{ kind: "yaw", deltaYaw: number } | { kind: "zoom", factor: number } | { kind: "none" }}
 */
export function classifyWheel25d(ev) {
  const mode = Number(ev?.deltaMode) || 0;
  const scale = mode === 1 ? 18 : mode === 2 ? 180 : 1;
  const rawDx = Number(ev?.deltaX) || 0;
  const rawDy = Number(ev?.deltaY) || 0;
  const dx = clamp(rawDx * scale, -140, 140);
  const dy = clamp(rawDy * scale, -140, 140);
  const shift = Boolean(ev?.shiftKey);
  const ctrl = Boolean(ev?.ctrlKey);
  if (shift && !ctrl) {
    const d = Math.abs(dx) >= Math.abs(dy) ? dx : dy;
    if (Math.abs(d) > 0.2) return { kind: "yaw", deltaYaw: d * 0.004 };
    return { kind: "none" };
  }
  if (!ctrl && Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 0.2) {
    return { kind: "yaw", deltaYaw: dx * 0.005 };
  }
  if (Math.abs(dy) > 0.2) {
    const isDiscreteNotch = mode === 1 || (mode === 0 && !ctrl && Math.abs(rawDy) >= 80 && Number.isInteger(rawDy));
    const coeff = isDiscreteNotch ? 0.0015 : 0.0024;
    return { kind: "zoom", factor: Math.exp(-dy * coeff) };
  }
  return { kind: "none" };
}

/**
 * 3-tap smoothing `[0.2, 0.6, 0.2]` across positive 2.5D height samples so adjacent steps bridge softly.
 * @param {ArrayLike<number>} vals
 * @returns {Float64Array}
 */
export function smoothProfile25d(vals) {
  const n = vals.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const z = vals[i];
    if (!(z > 0)) continue;
    const prev = i > 0 && vals[i - 1] > 0 ? vals[i - 1] : z;
    const next = i < n - 1 && vals[i + 1] > 0 ? vals[i + 1] : z;
    out[i] = 0.2 * prev + 0.6 * z + 0.2 * next;
  }
  return out;
}

/**
 * Relative layer thickness weight when multiple concurrent segments stack vertically in 2.5D.
 * @param {any} item
 * @param {number} tMin
 * @returns {number}
 */
export function stackSegWeightAt(item, tMin) {
  if (item?.auto || item?.kind === "event") return 0.55;
  const prio = (item?.main || item?.mainA || item?.prio) ? 0.2 : 0;
  const humanSegs = /** @type {any} */ (item?.clock)?.humanSegs;
  if (Array.isArray(humanSegs) && humanSegs.length) {
    const inHuman = humanSegs.some(([ha, hb]) => tMin >= ha - 1e-6 && tMin <= hb + 1e-6);
    return inHuman ? 1.0 + prio : 0.45;
  }
  return 1.0 + prio;
}

/**
 * Partition overlapping extruded 2.5D segments into non-floating vertical Z-stack sub-runs.
 * Shared across the circular 2.5D spiral and the horizontal Focus-Now / Task-Focus relief views.
 * @param {Array<{ idx: number, item: any, sa: number, actB: number, sb?: number, trailingFlat?: [number, number] | null }>} rawEntries
 * @returns {{ byIdx: Map<number, any>, ordered: any[] }}
 */
export function partitionStackedRuns(rawEntries = []) {
  /** @type {Map<number, any>} */
  const byIdx = new Map();
  if (!rawEntries.length) return { byIdx, ordered: [] };
  const ENTRY_EPS = 1e-4;
  const KNOT_EPS = 1e-9;
  const ordered = rawEntries.map((e) => ({ ...e, subRuns: /** @type {any[]} */ ([]), avgRank: 0 }));
  ordered.sort((x, y) => ((y.actB - y.sa) - (x.actB - x.sa))
    || (x.sa - y.sa)
    || ((x.item?.indent || 0) - (y.item?.indent || 0))
    || (x.idx - y.idx));
  const validOrdered = ordered.filter((e) => e.actB > e.sa + ENTRY_EPS);

  const rawKnots = [];
  for (const e of validOrdered) rawKnots.push(e.sa, e.actB);
  rawKnots.sort((a, b) => a - b);
  const allKnots = [];
  for (const kn of rawKnots) {
    if (!allKnots.length || kn - allKnots[allKnots.length - 1] > KNOT_EPS) allKnots.push(kn);
  }

  for (const entry of ordered) {
    byIdx.set(entry.idx, entry);
    if (!(entry.actB > entry.sa + ENTRY_EPS)) continue;
    const breaks = [entry.sa];
    for (const kn of allKnots) {
      if (kn > entry.sa + KNOT_EPS && kn < entry.actB - KNOT_EPS) breaks.push(kn);
    }
    breaks.push(entry.actB);
    let rankSum = 0;
    for (let r = 0; r < breaks.length - 1; r++) {
      const u0 = breaks[r], u1 = breaks[r + 1];
      if (!(u1 > u0 + KNOT_EPS)) continue;
      const uMid = (u0 + u1) / 2;
      const active = validOrdered.filter((e) => e.sa <= uMid && uMid <= e.actB);
      const stackRank = Math.max(0, active.indexOf(entry));
      const stackCount = Math.max(1, active.length);
      rankSum += stackRank;
      const fracAt = (t) => {
        if (active.length <= 1) return { fracBot: 0, fracTop: 1 };
        let totalW = 0, beforeW = 0, ownW = 0;
        for (let j = 0; j < active.length; j++) {
          const w = stackSegWeightAt(active[j].item, t);
          if (j < stackRank) beforeW += w;
          else if (j === stackRank) ownW = w;
          totalW += w;
        }
        if (!(totalW > 0)) return { fracBot: 0, fracTop: 1 };
        return { fracBot: beforeW / totalW, fracTop: (beforeW + ownW) / totalW };
      };
      entry.subRuns.push({ u0, u1, fracAt, stackRank, stackCount });
    }
    entry.avgRank = entry.subRuns.length ? rankSum / entry.subRuns.length : 0;
  }
  return { byIdx, ordered };
}

/**
 * Compute normalized directional studio-light factor `[-1, 1]` from a 2.5D slice's outward wall normal
 * against a top-left key light `(-0.82, -0.57)` for subtle depth separation along curved walls.
 * @param {number} ogx0
 * @param {number} ogy0
 * @param {number} ogx1
 * @param {number} ogy1
 * @param {number} igx0
 * @param {number} igy0
 * @param {number} igx1
 * @param {number} igy1
 * @param {boolean} frontOuter
 * @returns {number}
 */
export function computeSliceLightK(ogx0, ogy0, ogx1, ogy1, igx0, igy0, igx1, igy1, frontOuter) {
  const omx = (ogx0 + ogx1) * 0.5;
  const omy = (ogy0 + ogy1) * 0.5;
  const imx = (igx0 + igx1) * 0.5;
  const imy = (igy0 + igy1) * 0.5;
  const nx = frontOuter ? (omx - imx) : (imx - omx);
  const ny = frontOuter ? (omy - imy) : (imy - omy);
  const len = Math.hypot(nx, ny);
  if (!(len > 1e-4)) return 0;
  return clamp((nx * -0.82 + ny * -0.57) / len, -1, 1);
}
