import { angle24, dayAiProjectList, dayVisibleAiPts, dayVisibleAiTasks, halfHourBinsForSeg, median } from "./overview.js";
import { getDaySearchMatch } from "./overview-search-distribution.js";
import {
  clamp,
  clampTurntable25dCam,
  computeConvexHull2d,
  easeOutCubic,
  isPointInConvexHull,
  mixCssColors,
  parseCssColorToRgb,
  projectOrigin25d,
  sampleCircleXY,
  unprojectOrigin25d,
} from "./projection-25d.js";
import { unionSegs } from "./time.js";

export const DIAL_3D_SIZE = 640;
export const DIAL_3D_CENTER = 320;
export const DIAL_3D_R_IN_2D = 96;
export const DIAL_3D_R_OUT_2D = 262;

function smooth5Tap(values, weights = [0.1, 0.2, 0.4, 0.2, 0.1]) {
  if (values.length < 3) return [...values];
  const half = Math.floor(weights.length / 2);
  return values.map((_, i) => {
    let acc = 0;
    let wSum = 0;
    for (let j = -half; j <= half; j++) {
      const idx = clamp(i + j, 0, values.length - 1);
      const w = weights[j + half];
      acc += values[idx] * w;
      wSum += w;
    }
    return acc / wSum;
  });
}

function catmullRom1d(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1)
    + (-p0 + p2) * t
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export {
  computeConvexHull2d,
  easeOutCubic,
  isPointInConvexHull,
  mixCssColors,
  parseCssColorToRgb,
};

/**
 * Subdivide a minute interval `[m1, m2]` (clamped to <= 1440m) for Painter's-algorithm depth sorting.
 * @param {number} m1
 * @param {number} m2
 * @param {number} [stepMin]
 * @returns {number[]}
 */
export function subdivideArcMinutes(m1, m2, stepMin = 15) {
  if (!Number.isFinite(m1) || !Number.isFinite(m2)) return [];
  const span = Math.min(1440, m2 - m1);
  if (span <= 0) return [];
  const step = Math.max(1, Number(stepMin) || 15);
  const count = Math.max(1, Math.ceil(span / step));
  const out = [];
  for (let i = 0; i <= count; i++) {
    out.push(m1 + (span * i) / count);
  }
  return out;
}

/**
 * Subdivide `[m1, m2]` at interior multiples of `stepMin` so overlapping Human/AI prisms share slice boundaries.
 * @param {number} m1
 * @param {number} m2
 * @param {number} [stepMin]
 * @returns {number[]}
 */
export function gridSubdivideMins(m1, m2, stepMin = 15) {
  if (!Number.isFinite(m1) || !Number.isFinite(m2)) return [];
  const endM = Math.min(m1 + 1440, m2);
  if (!(endM > m1)) return [];
  const step = Math.max(1, Number(stepMin) || 15);
  const out = [m1];
  for (let g = Math.ceil((m1 + 1e-4) / step) * step; g < endM - 1e-4; g += step) out.push(g);
  out.push(endM);
  return out;
}

// Color helpers moved to ./projection-25d.js and re-exported above.

/**
 * Build Gaussian-smoothed + Catmull-Rom fitted start/end curves and aligned per-unit values.
 * @param {Array<{ days: Array<{ first?: number | null, last?: number | null }>, d?: { first?: number | null, last?: number | null } }>} units
 * @param {boolean} [weekly]
 * @returns {{
 *   first: Array<Array<{ k: number, m: number }>>,
 *   last: Array<Array<{ k: number, m: number }>>,
 *   firstByUnit: Array<number | null>,
 *   lastByUnit: Array<number | null>,
 * }}
 */
export function buildDial3dCurves(units = [], weekly = false) {
  const unitFirst = (u) => median((u.days || []).map((d) => d.first));
  const unitLast = (u) => median((u.days || []).map((d) => d.last));
  const buildOne = (getter) => {
    const raw = units.map(getter);
    const byUnit = new Array(raw.length).fill(null);
    const runs = [];
    let curRun = [];
    let prev = null;
    for (let k = 0; k < raw.length; k++) {
      const m = raw[k];
      if (m == null || !Number.isFinite(m)) {
        if (curRun.length) {
          runs.push(curRun);
          curRun = [];
        }
        prev = null;
        continue;
      }
      if (prev != null && Math.abs(m - prev) > 240) {
        if (curRun.length) runs.push(curRun);
        curRun = [{ k, m }];
      } else {
        curRun.push({ k, m });
      }
      prev = m;
    }
    if (curRun.length) runs.push(curRun);

    const chains = [];
    const steps = 6;
    for (const run of runs) {
      const sm = smooth5Tap(run.map((r) => r.m));
      for (let i = 0; i < run.length; i++) byUnit[run[i].k] = sm[i];
      if (run.length === 1) {
        chains.push([{ k: run[0].k, m: sm[0] }]);
        continue;
      }
      const pts = [{ k: run[0].k, m: sm[0] }];
      for (let i = 0; i < run.length - 1; i++) {
        const m0 = sm[Math.max(0, i - 1)];
        const m1 = sm[i];
        const m2 = sm[i + 1];
        const m3 = sm[Math.min(run.length - 1, i + 2)];
        const k1 = run[i].k;
        const k2 = run[i + 1].k;
        for (let j = 1; j <= steps; j++) {
          const t = j / steps;
          pts.push({
            k: k1 + (k2 - k1) * t,
            m: catmullRom1d(m0, m1, m2, m3, t),
          });
        }
      }
      chains.push(pts);
    }
    return { chains, byUnit };
  };

  const fRes = buildOne(weekly ? unitFirst : (u) => u.d?.first);
  const lRes = buildOne(weekly ? unitLast : (u) => u.d?.last);
  return {
    first: fRes.chains,
    last: lRes.chains,
    firstByUnit: fRes.byUnit,
    lastByUnit: lRes.byUnit,
  };
}

function daySegmentsForFilter(d, filter, aiProjFilter = null, aiProjPal = null, dm = null) {
  const segOn = (k) => filter === "all" || filter === k;
  if (filter === "ai") {
    const aiProj = dayAiProjectList(d).filter((_, idx) => !dm || Boolean(dm.aiProjMask?.[idx]));
    const aiTasks = dayVisibleAiTasks(d).filter((_, idx) => !dm || Boolean(dm.aiTaskMask?.[idx]));
    const all = [...aiProj, ...aiTasks];
    return aiProjFilter && aiProjPal ? all.filter((sg) => aiProjPal.matches(sg.p, aiProjFilter)) : all;
  }
  if (filter === "done") return [];
  return (d?.segs || []).filter((x, idx) => segOn(x.k) && (!dm || Boolean(dm.segMask?.[idx])));
}

/**
 * Compute 48-bin half-hour day-count footprint histogram across `days` for the 3D floor plate.
 * @param {Array<Record<string, any>>} days
 * @param {{ filter?: string, aiProjFilter?: string | null, aiProjPal?: any, searchResult?: Record<string, any> | null }} [opts]
 * @returns {{ hist: number[], hmax: number }}
 */
export function computeFloorDensityHist(days = [], { filter = "all", aiProjFilter = null, aiProjPal = null, searchResult = null } = {}) {
  const hist = new Array(48).fill(0);
  const ptOn = (p) => filter === "all" || filter === "done" || (p.k === "mainDone" && filter === "main");
  const srActive = Boolean(searchResult?.active);
  for (const d of days) {
    const dm = srActive ? getDaySearchMatch(searchResult, d?.i) : null;
    if (srActive && !dm?.matched) continue;
    const hit = new Set();
    for (const sg of daySegmentsForFilter(d, filter, aiProjFilter, aiProjPal, dm)) {
      for (const bin of halfHourBinsForSeg(sg.a, sg.b)) hit.add(bin);
    }
    if (filter !== "ai") {
      (d.pts || []).forEach((p, idx) => {
        if (ptOn(p) && (!dm || Boolean(dm.ptMask?.[idx]))) hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
      });
    }
    for (const bin of hit) hist[bin]++;
  }
  return { hist, hmax: Math.max(1, ...hist) };
}

/**
 * Pick the nearest projected 3D hit point within `maxDist`, preferring closer depth on near-ties.
 * @param {number} mx
 * @param {number} my
 * @param {Array<{ x: number, y: number, depth?: number }>} hits
 * @param {number} [maxDist]
 * @returns {any}
 */
export function pickNearest3dHit(mx, my, hits = [], maxDist = 11) {
  let best = null;
  let bestDist = maxDist;
  for (const h of hits) {
    if (!h) continue;
    const d = Math.hypot(h.x - mx, h.y - my);
    if (d > maxDist) continue;
    if (!best || d < bestDist - 1.5 || (Math.abs(d - bestDist) <= 1.5 && (h.depth ?? 0) > (best.depth ?? 0))) {
      best = h;
      bestDist = d;
    }
  }
  return best;
}

/**
 * Convert polar radius and clock minute into XY plane coordinates centered at origin.
 * @param {number} r
 * @param {number} m
 * @returns {[number, number]}
 */
export function dial3dPolarXY(r, m) {
  const a = angle24(m);
  return [r * Math.cos(a), r * Math.sin(a)];
}

export const OVERVIEW_25D_PITCH_ISO = 0.68;
export const OVERVIEW_25D_MAX_Z_ISO = 46;
export const OVERVIEW_25D_PITCH_HIGH = 0.84;
export const OVERVIEW_25D_MAX_Z_HIGH = 34;
export const OVERVIEW_25D_REF_PEAK = 3.2;
export const OVERVIEW_25D_ZOOM_MIN = 0.75;
export const OVERVIEW_25D_ZOOM_MAX = 4.5;

/**
 * Clamp 2.5D multi-day relief camera (`yaw` wrapped to `[-pi, pi]`, `zoom` & pan clamped, `angle` normalized).
 * @param {{ yaw?: number, zoom?: number, panX?: number, panY?: number, angle?: string }} [cam]
 * @returns {{ yaw: number, zoom: number, panX: number, panY: number, angle: "iso" | "high" }}
 */
export function clampOverview25dCam(cam = {}) {
  return {
    ...clampTurntable25dCam(cam, { zoomMin: OVERVIEW_25D_ZOOM_MIN, zoomMax: OVERVIEW_25D_ZOOM_MAX, panScale: 280 }),
    angle: cam?.angle === "high" ? "high" : "iso",
  };
}

/**
 * Project origin-centered `(x, y, z)` into 640x640 2.5D isometric relief coordinates.
 * @param {number} x
 * @param {number} y
 * @param {number} [z=0]
 * @param {{ cx?: number, cy?: number, pitch?: number, cosY?: number, sinY?: number, zoom?: number, panX?: number, panY?: number }} [opts]
 * @returns {[number, number]}
 */
export function projectOverview25d(
  x,
  y,
  z = 0,
  { cx = DIAL_3D_CENTER, cy = DIAL_3D_CENTER, pitch = OVERVIEW_25D_PITCH_ISO, cosY = 1, sinY = 0, zoom = 1, panX = 0, panY = 0 } = {},
) {
  return projectOrigin25d(x, y, z, { cx, cy, pitch, cosY, sinY, zoom, panX, panY });
}

/**
 * Inverse-project 640x640 ground-plane (`z = 0`) coordinates back into unrotated `(gx, gy)` scene coordinates.
 * @param {number} sx
 * @param {number} sy
 * @param {{ cx?: number, cy?: number, pitch?: number, cosY?: number, sinY?: number, zoom?: number, panX?: number, panY?: number }} [opts]
 * @returns {[number, number]}
 */
export function unprojectOverview25d(
  sx,
  sy,
  { cx = DIAL_3D_CENTER, cy = DIAL_3D_CENTER, pitch = OVERVIEW_25D_PITCH_ISO, cosY = 1, sinY = 0, zoom = 1, panX = 0, panY = 0 } = {},
) {
  return unprojectOrigin25d(sx, sy, { cx, cy, pitch, cosY, sinY, zoom, panX, panY });
}

/**
 * Pick the concentric dial ring under ground-plane coordinates `(gx, gy)` with zero angular dead zone.
 * @param {number} gx
 * @param {number} gy
 * @param {{ rings?: Array<{ k: number, ringDayIdx: number, tip: string }> } | null} mesh
 * @returns {{ dayIdx: number, tip: string, unitIdx: number } | null}
 */
export function pickOverviewDialGround(gx, gy, mesh) {
  const rings = mesh?.rings;
  if (!Array.isArray(rings) || !rings.length || !Number.isFinite(gx) || !Number.isFinite(gy)) return null;
  const r = Math.hypot(gx, gy);
  const w = (DIAL_3D_R_OUT_2D - DIAL_3D_R_IN_2D) / rings.length;
  const pad = Math.max(3, w * 0.5);
  if (r < DIAL_3D_R_IN_2D - pad || r > DIAL_3D_R_OUT_2D + pad) return null;
  const k = clamp(Math.floor((r - DIAL_3D_R_IN_2D) / w), 0, rings.length - 1);
  const ring = rings[k];
  return ring ? { dayIdx: ring.ringDayIdx, tip: ring.tip, unitIdx: ring.k } : null;
}

export function smooth96Bins(vals) {
  const out = new Float64Array(96);
  for (let i = 0; i < 96; i++) {
    const z = vals[i];
    if (!(z > 0)) continue;
    const prev = vals[(i + 95) % 96] > 0 ? vals[(i + 95) % 96] : z;
    const next = vals[(i + 1) % 96] > 0 ? vals[(i + 1) % 96] : z;
    out[i] = 0.2 * prev + 0.6 * z + 0.2 * next;
  }
  return out;
}

export function sampleBins96(bins, m) {
  if (!bins) return 0;
  const xm = ((Number(m) % 1440) + 1440) % 1440;
  const u = xm / 15 - 0.5;
  const b0 = ((Math.floor(u) % 96) + 96) % 96;
  const b1 = (b0 + 1) % 96;
  const v0 = bins[b0], v1 = bins[b1];
  if (!(v0 > 0.001) && !(v1 > 0.001)) return 0;
  const frac = u - Math.floor(u);
  return (v0 > 0.001 ? v0 : v1 * 0.5) * (1 - frac) + (v1 > 0.001 ? v1 : v0 * 0.5) * frac;
}

function mergeContiguousBins48(keys) {
  const runs = [];
  let i = 0;
  while (i < 48) {
    const key = keys[i];
    if (!key) {
      i++;
      continue;
    }
    const startBin = i;
    while (i < 48 && keys[i] === key) i++;
    runs.push({ startBin, endBin: i, key });
  }
  if (runs.length > 1 && runs[0].startBin === 0 && runs[runs.length - 1].endBin === 48 && runs[0].key === runs[runs.length - 1].key) {
    const first = runs.shift();
    runs[runs.length - 1].endBin += first.endBin;
  }
  return runs;
}

/**
 * Build a yaw-invariant 2.5D multi-day relief mesh (`rings`, extruded `runs`, `flatRibbons`, `dots`,
 * `curves`, `ruler`, `hullBaseSamples`, and `centerMeta`) for fast turntable rotation and morphing.
 * @param {Array<{ days: Array<Record<string, any>>, d?: Record<string, any> }>} units
 * @param {Record<string, any>} [opts]
 */
export function buildOverviewReliefMesh(units = [], opts = {}) {
  const {
    days = [],
    weekly = false,
    filter = "all",
    aiProjFilter = null,
    aiProjPal = null,
    showAi = false,
    ds = 420,
    goalMins = [],
    anomalies = new Map(),
    searchResult = null,
    angle = "iso",
    refPeak = OVERVIEW_25D_REF_PEAK,
    formatRingTip = () => "",
    formatSegTip = () => "",
    formatAiTip = () => "",
    formatPtTip = () => "",
    formatWeekBinTip = () => "",
  } = opts;

  const isHigh = angle === "high";
  const pitch = isHigh ? OVERVIEW_25D_PITCH_HIGH : OVERVIEW_25D_PITCH_ISO;
  const maxZ = Number.isFinite(opts.maxZ) ? opts.maxZ : OVERVIEW_25D_MAX_Z_ISO;
  const N = Math.max(1, units.length);
  const w = (DIAL_3D_R_OUT_2D - DIAL_3D_R_IN_2D) / N;
  const halfW = Math.min(6.8, Math.max(0.85, w * 0.35));
  const rOf = (k) => DIAL_3D_R_IN_2D + (k + 0.5) * w;
  const rCore = DIAL_3D_R_IN_2D - 4;
  const rOuter = DIAL_3D_R_OUT_2D + 12;

  const segOn = (k) => filter === "all" || filter === k;
  const ptOn = (p) => filter === "all" || filter === "done" || (p.k === "mainDone" && filter === "main");
  const addSpan96 = (arr, m1, m2, val) => {
    if (!(m2 > m1) || !(val > 0)) return;
    const b0 = Math.floor(m1 / 15);
    const b1 = Math.max(b0, Math.floor((m2 - 1e-4) / 15));
    const lim = Math.min(b1, b0 + 95);
    for (let b = b0; b <= lim; b++) arr[((b % 96) + 96) % 96] += val;
  };

  // 1. Compute 96-bin Human & AI workload intensity per unit across [0, 1440)
  const rawUnits = units.map((u) => {
    const hBins = new Float64Array(96);
    const aBins = new Float64Array(96);
    if (!weekly) {
      const d0 = u.days[0];
      if (!d0) return { hBins, aBins };
      for (const sg of d0.segs || []) {
        if (sg.k !== "game" && segOn(sg.k)) addSpan96(hBins, sg.a, sg.b, sg.k === "main" ? 1.25 : 1.0);
      }
      if (filter !== "ai") {
        for (const p of d0.pts || []) {
          if (!ptOn(p)) continue;
          const bc = ((Math.floor(p.t / 15) % 96) + 96) % 96;
          hBins[bc] += 0.55;
          hBins[(bc + 95) % 96] += 0.3;
          hBins[(bc + 1) % 96] += 0.3;
        }
      }
      if (showAi && aiProjPal) {
        const aiWeight = filter === "ai" ? 1.0 : 0.85;
        for (const sg of [...dayAiProjectList(d0), ...dayVisibleAiTasks(d0)]) {
          if (aiProjPal.matches(sg.p, aiProjFilter)) addSpan96(aBins, sg.a, Math.max(sg.b, sg.a + 10), aiWeight);
        }
      }
    } else {
      const cnt = new Array(48).fill(0);
      const aiCnt = new Array(48).fill(0);
      for (const d of u.days) {
        const hit = new Set();
        if (filter !== "ai") {
          for (const sg of filter === "done" ? [] : (d.segs || []).filter((x) => x.k !== "game" && segOn(x.k))) {
            for (const bin of halfHourBinsForSeg(sg.a, sg.b)) hit.add(bin);
          }
          for (const p of d.pts || []) if (ptOn(p)) hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
          for (const bin of hit) cnt[bin]++;
        }
        if (showAi && aiProjPal) {
          const aiHit = new Set();
          for (const sg of [...dayAiProjectList(d), ...dayVisibleAiTasks(d)]) {
            if (aiProjPal.matches(sg.p, aiProjFilter)) {
              for (const bin of halfHourBinsForSeg(sg.a, sg.b)) aiHit.add(bin);
            }
          }
          for (const bin of aiHit) aiCnt[bin]++;
        }
      }
      const denom = Math.max(1, u.days.length);
      for (let bin = 0; bin < 48; bin++) {
        const hl = cnt[bin] / denom;
        const al = aiCnt[bin] / denom;
        if (hl > 0) { hBins[bin * 2] += hl; hBins[bin * 2 + 1] += hl; }
        if (al > 0) { aBins[bin * 2] += al; aBins[bin * 2 + 1] += al; }
      }
    }
    return { hBins: smooth96Bins(hBins), aBins: smooth96Bins(aBins) };
  });

  let maxRaw = 0;
  for (const { hBins, aBins } of rawUnits) {
    for (let i = 0; i < 96; i++) {
      const tot = hBins[i] + aBins[i];
      if (tot > maxRaw) maxRaw = tot;
    }
  }
  const effRefPeak = weekly ? (showAi && filter !== "ai" ? 1.5 : 1.0) : refPeak;
  const scalePeak = maxRaw <= effRefPeak ? effRefPeak : effRefPeak + (maxRaw - effRefPeak) * 0.75;
  const heightForLoad = (load) => (load > 0.001 ? Math.max(5, Math.min(maxZ, maxZ * ((load / scalePeak) ** 0.82))) : 0);
  const heightPartsAt = (k, m) => {
    const pair = rawUnits[k];
    if (!pair) return { zH: 0, zT: 0 };
    const h = sampleBins96(pair.hBins, m), a = sampleBins96(pair.aBins, m), tot = h + a;
    const zT = heightForLoad(tot);
    return { zH: tot > 0.001 ? zT * (h / tot) : 0, zT };
  };
  const heightAt = (k, m) => heightPartsAt(k, m).zT;

  // 2. Sample concentric rings, extruded 2.5D prism runs, flat ribbons, and completion dots
  const stepMin = N > 60 ? 30 : N > 25 ? 20 : 15;
  const rings = [];
  const runs = [];
  const flatRibbons = [];
  const dots = [];
  let peakZ = 0;

  const sampleRun = (unitIdx, dayIdx, rArc, wArc, m1, m2, colorKey, extra = {}) => {
    const mins = gridSubdivideMins(m1, Math.max(m2, m1 + 4), stepMin);
    if (mins.length < 2) return;
    const nPts = mins.length;
    const ox = new Float64Array(nPts);
    const oy = new Float64Array(nPts);
    const ix = new Float64Array(nPts);
    const iy = new Float64Array(nPts);
    const zBot = new Float64Array(nPts);
    const zTop = new Float64Array(nPts);
    const rOut = rArc + wArc;
    const rIn = rArc - wArc;
    for (let i = 0; i < nPts; i++) {
      const a = angle24(mins[i]);
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      ox[i] = rOut * cosA; oy[i] = rOut * sinA;
      ix[i] = rIn * cosA; iy[i] = rIn * sinA;
      const { zH, zT } = heightPartsAt(unitIdx, mins[i]);
      zBot[i] = extra.layer === "aiStack" ? zH : 0;
      zTop[i] = extra.layer === "human" ? zH : zT;
      if (zTop[i] > peakZ) peakZ = zTop[i];
    }
    const hitPts = [];
    if (typeof extra.tipForMin === "function") {
      for (let m = Math.floor(m1 / 30) * 30 + 15; m < m2; m += 30) {
        if (m < m1) continue;
        const [hx, hy] = dial3dPolarXY(rArc, m);
        const { zH, zT } = heightPartsAt(unitIdx, m);
        const hz = extra.layer === "human" ? zH : zT;
        hitPts.push([hx, hy, hz, extra.tipForMin(m)]);
      }
    } else {
      const hitStep = Math.max(1, Math.floor(nPts / 8));
      for (let i = 0; i < nPts; i += hitStep) {
        const [hx, hy] = dial3dPolarXY(rArc, mins[i]);
        hitPts.push([hx, hy, zTop[i]]);
      }
      const midIdx = Math.floor(nPts / 2);
      if (midIdx % hitStep !== 0) {
        const [mx, my] = dial3dPolarXY(rArc, mins[midIdx]);
        hitPts.push([mx, my, zTop[midIdx]]);
      }
      if ((nPts - 1) % hitStep !== 0) {
        const [ex, ey] = dial3dPolarXY(rArc, mins[nPts - 1]);
        hitPts.push([ex, ey, zTop[nPts - 1]]);
      }
    }
    runs.push({
      unitIdx, dayIdx, colorKey,
      srcKind: extra.srcKind || "", srcIdx: extra.srcIdx ?? -1,
      projRank: extra.projRank ?? -1, projIsOther: Boolean(extra.projIsOther),
      alphaScale: extra.alphaScale ?? 1, dimmed: Boolean(extra.dimmed),
      m: nPts - 1, ox, oy, ix, iy, zBot, zTop, tip: extra.tip || "",
      hitPts,
    });
  };

  const sampleFlat = (unitIdx, dayIdx, rArc, wArc, m1, m2, colorKey, extra = {}) => {
    const mins = subdivideArcMinutes(m1, Math.max(m2, m1 + 4), stepMin);
    if (mins.length < 2) return;
    const nPts = mins.length;
    const outX = new Float64Array(nPts);
    const outY = new Float64Array(nPts);
    const inX = new Float64Array(nPts);
    const inY = new Float64Array(nPts);
    const rOut = rArc + wArc;
    const rIn = rArc - wArc;
    for (let i = 0; i < nPts; i++) {
      const a = angle24(mins[i]);
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      outX[i] = rOut * cosA;
      outY[i] = rOut * sinA;
      inX[i] = rIn * cosA;
      inY[i] = rIn * sinA;
    }
    const [mx, my] = dial3dPolarXY(rArc, mins[Math.floor(nPts / 2)]);
    flatRibbons.push({
      unitIdx,
      dayIdx,
      colorKey,
      srcKind: extra.srcKind || "",
      srcIdx: extra.srcIdx ?? -1,
      dimmed: Boolean(extra.dimmed),
      isGame: Boolean(extra.isGame),
      alphaScale: extra.alphaScale ?? 1,
      outX,
      outY,
      inX,
      inY,
      tip: extra.tip || "",
      hitPt: [mx, my, 0],
    });
  };

  const srActive = Boolean(searchResult?.active);

  units.forEach((u, k) => {
    const r = rOf(k);
    const d0 = u.days[0];
    if (!d0) return;
    const ringDayIdx = u.days[u.days.length - 1].i;
    const dayIndices = u.days.map((d) => d.i);
    const recorded = u.days.some((d) => d.humanMin || d.doneN);
    const showLabel = k === 0 || k === N - 1 || (!weekly && d0.wd === 0) || (weekly && k % 2 === (N - 1) % 2);
    const [lx, ly] = dial3dPolarXY(r + halfW + 6, ds + 10);
    const ringTip = formatRingTip(u, d0, k);
    rings.push({
      k,
      r,
      halfW,
      dayIndices,
      ringDayIdx,
      recorded,
      isSunday: !weekly && d0.wd === 0,
      dateStr: d0.date,
      tip: ringTip,
      trackPts: sampleCircleXY(r, 48),
      showLabel,
      labelPt: [lx, ly],
      labelText: d0.date.slice(5).replace("-", "/"),
    });

    if (!weekly) {
      const dm = srActive ? getDaySearchMatch(searchResult, d0.i) : null;
      const stackHuman = showAi && filter !== "ai";
      (d0.segs || []).forEach((sg, sIdx) => {
        const isOn = segOn(sg.k);
        const searchDim = Boolean(srActive && !dm?.segMask?.[sIdx]);
        const tip = formatSegTip(d0, sg);
        if (sg.k === "game" || !isOn) {
          sampleFlat(k, ringDayIdx, r, halfW * 0.9, sg.a, sg.b, sg.k, { isGame: sg.k === "game", dimmed: !isOn || searchDim, srcKind: "seg", srcIdx: sIdx, tip });
        } else {
          sampleRun(k, ringDayIdx, r, halfW, sg.a, sg.b, sg.k, { layer: stackHuman ? "human" : "total", dimmed: searchDim, srcKind: "seg", srcIdx: sIdx, tip });
        }
      });
      if (showAi && aiProjPal) {
        const aiList = dayAiProjectList(d0);
        const aiTaskList = dayVisibleAiTasks(d0);
        if (filter === "ai") {
          for (const [arr, isTask, rw, mask, sKind] of [
            [aiList, false, 0.72, dm?.aiProjMask, "aiProj"],
            [aiTaskList, true, 0.85, dm?.aiTaskMask, "aiTask"],
          ]) {
            arr.forEach((sg, aIdx) => {
              const info = aiProjPal.resolve(sg.p), matched = aiProjPal.matches(sg.p, aiProjFilter);
              const searchDim = Boolean(srActive && !mask?.[aIdx]);
              const tip = formatAiTip(d0, sg, info, isTask);
              if (matched) sampleRun(k, ringDayIdx, r, halfW * rw, sg.a, sg.b, "ai", { projRank: info.rank, projIsOther: info.isOther, dimmed: searchDim, srcKind: sKind, srcIdx: aIdx, tip });
              else sampleFlat(k, ringDayIdx, r, halfW * rw, sg.a, sg.b, "ai", { dimmed: true, srcKind: sKind, srcIdx: aIdx, tip });
            });
          }
        } else {
          const aiSrc = Array.isArray(d0.aiSegs) && d0.aiSegs.length
            ? d0.aiSegs.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiSegMask?.[idx]) }))
            : aiList.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiProjMask?.[idx]) }));
          const aiTagged = [
            ...aiSrc,
            ...aiTaskList.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiTaskMask?.[idx]) })),
          ].filter(({ sg }) => aiProjPal.matches(sg.p, aiProjFilter));
          const fInfo = aiProjFilter ? aiProjPal.resolve(aiProjFilter === "__other__" ? "" : aiProjFilter) : null;
          const emitAiGroup = (group, isDim) => {
            if (!group.length) return;
            const mergedAi = unionSegs(group.map((sg) => [sg.a, Math.max(sg.b, sg.a + 8)]));
            for (const [a, b] of mergedAi) {
              const labels = fInfo ? [fInfo.label] : [...new Set(group.filter((s) => s.b > a && s.a < b).map((s) => aiProjPal.resolve(s.p).label).filter(Boolean))];
              sampleRun(k, ringDayIdx, r, halfW * 0.94, a, b, "ai", {
                layer: "aiStack",
                dimmed: isDim,
                srcKind: "aiStack",
                projRank: fInfo ? fInfo.rank : -1,
                projIsOther: fInfo ? fInfo.isOther : false,
                tip: formatAiTip(d0, { a, b, l: "" }, { label: labels.slice(0, 2).join(" / ") }, false),
              });
            }
          };
          if (srActive) {
            emitAiGroup(aiTagged.filter((x) => !x.hit).map((x) => x.sg), true);
            emitAiGroup(aiTagged.filter((x) => x.hit).map((x) => x.sg), false);
          } else {
            emitAiGroup(aiTagged.map((x) => x.sg), false);
          }
        }
        dayVisibleAiPts(d0).forEach((p, pIdx) => {
          const info = aiProjPal.resolve(p.p);
          const [px, py] = dial3dPolarXY(filter === "ai" ? r : r - halfW * 0.66, p.t);
          const searchDim = Boolean(srActive && !dm?.aiPtMask?.[pIdx]);
          dots.push({
            unitIdx: k, dayIdx: ringDayIdx, colorKey: "ai", srcKind: "aiPt", srcIdx: pIdx,
            projRank: info.rank, projIsOther: info.isOther,
            x: px, y: py, z: heightAt(k, p.t) + 1.5, radius: 2.0, dimmed: !aiProjPal.matches(p.p, aiProjFilter) || searchDim, tip: "",
          });
        });
      }
      (d0.pts || []).forEach((p, pIdx) => {
        const isMain = p.k === "mainDone";
        const [px, py] = dial3dPolarXY(r, p.t);
        const searchDim = Boolean(srActive && !dm?.ptMask?.[pIdx]);
        dots.push({
          unitIdx: k,
          dayIdx: ringDayIdx,
          colorKey: isMain ? "main" : "plan",
          srcKind: "pt",
          srcIdx: pIdx,
          projRank: -1,
          projIsOther: false,
          x: px,
          y: py,
          z: heightAt(k, p.t) + 2,
          radius: isMain ? 2.9 : 2.1,
          dimmed: !ptOn(p) || searchDim,
          tip: formatPtTip(d0, p, isMain),
        });
      });
      if (anomalies.has(d0.i)) {
        const [ax, ay] = dial3dPolarXY(r, ds - 6);
        dots.push({
          unitIdx: k,
          dayIdx: ringDayIdx,
          colorKey: "orange",
          srcKind: "anom",
          srcIdx: -1,
          projRank: -1,
          projIsOther: false,
          x: ax,
          y: ay,
          z: heightAt(k, ds - 6) + 2,
          radius: 2.3,
          dimmed: Boolean(srActive && !dm?.matched),
          tip: `${d0.date}\n⚑ ${anomalies.get(d0.i).join("；")}`,
        });
      }
    } else if (filter === "ai" && aiProjPal) {
      const bins = Array.from({ length: 48 }, () => ({ total: 0, matched: 0, byKey: new Map() }));
      for (const d of u.days) {
        const dm = srActive ? getDaySearchMatch(searchResult, d.i) : null;
        const dayAll = new Set();
        const dayHit = new Set();
        const dayByKey = new Map();
        const pushWeekAi = (arr, mask) => {
          arr.forEach((sg, idx) => {
            if (!aiProjPal.matches(sg.p, aiProjFilter)) return;
            const info = aiProjPal.resolve(sg.p);
            const isHit = !srActive || Boolean(mask?.[idx]);
            const set = dayByKey.get(info.key) || new Set();
            dayByKey.set(info.key, set);
            for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
              dayAll.add(bin);
              if (isHit) dayHit.add(bin);
              set.add(bin);
            }
          });
        };
        pushWeekAi(dayAiProjectList(d), dm?.aiProjMask);
        pushWeekAi(dayVisibleAiTasks(d), dm?.aiTaskMask);
        for (const bin of dayAll) bins[bin].total++;
        for (const bin of dayHit) bins[bin].matched++;
        for (const [key, set] of dayByKey.entries()) {
          for (const bin of set) bins[bin].byKey.set(key, (bins[bin].byKey.get(key) || 0) + 1);
        }
      }
      const binInfos = bins.map((e) => {
        if (!e.total) return null;
        let domKey = "__other__";
        let domCnt = -1;
        for (const [key, cnt] of e.byKey.entries()) {
          if (cnt > domCnt) { domCnt = cnt; domKey = key; }
        }
        const info = aiProjPal.resolve((aiProjFilter || domKey) === "__other__" ? "" : (aiProjFilter || domKey));
        const dimmed = srActive && e.matched === 0;
        const baseKey = info.isOther ? "__other__" : info.key;
        return { total: e.total, info, dimmed, key: srActive ? `${baseKey}|${dimmed ? 0 : 1}` : baseKey };
      });
      for (const span of mergeContiguousBins48(binInfos.map((b) => b?.key || null))) {
        const lead = binInfos[span.startBin];
        sampleRun(k, ringDayIdx, r, halfW, span.startBin * 30, span.endBin * 30, "ai", {
          projRank: lead.info.rank,
          projIsOther: lead.info.isOther,
          dimmed: lead.dimmed,
          alphaScale: 1,
          tipForMin: (m) => {
            const b = ((Math.floor(m / 30) % 48) + 48) % 48;
            const entry = binInfos[b];
            return entry ? formatWeekBinTip(d0, b, entry.total, u.days.length, entry.info) : "";
          },
        });
      }
    } else {
      const cnt = new Array(48).fill(0);
      const matchCnt = new Array(48).fill(0);
      const aiCnt = new Array(48).fill(0);
      const aiMatchCnt = new Array(48).fill(0);
      for (const d of u.days) {
        const dm = srActive ? getDaySearchMatch(searchResult, d.i) : null;
        const hit = new Set();
        const mHit = new Set();
        if (filter !== "done") {
          (d.segs || []).forEach((sg, idx) => {
            if (sg.k === "game" || !segOn(sg.k)) return;
            const isM = !srActive || Boolean(dm?.segMask?.[idx]);
            for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
              hit.add(bin);
              if (isM) mHit.add(bin);
            }
          });
        }
        (d.pts || []).forEach((p, idx) => {
          if (!ptOn(p)) return;
          const bin = ((Math.floor(p.t / 30) % 48) + 48) % 48;
          hit.add(bin);
          if (!srActive || Boolean(dm?.ptMask?.[idx])) mHit.add(bin);
        });
        for (const bin of hit) cnt[bin]++;
        for (const bin of mHit) matchCnt[bin]++;
        if (showAi && aiProjPal) {
          const aiHit = new Set();
          const aiMHit = new Set();
          const scanAi = (arr, mask) => {
            arr.forEach((sg, idx) => {
              if (!aiProjPal.matches(sg.p, aiProjFilter)) return;
              const isM = !srActive || Boolean(mask?.[idx]);
              for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
                aiHit.add(bin);
                if (isM) aiMHit.add(bin);
              }
            });
          };
          scanAi(dayAiProjectList(d), dm?.aiProjMask);
          scanAi(dayVisibleAiTasks(d), dm?.aiTaskMask);
          for (const bin of aiHit) aiCnt[bin]++;
          for (const bin of aiMHit) aiMatchCnt[bin]++;
        }
      }
      const cKey = filter === "all" ? "plan" : filter;
      const denom = Math.max(1, u.days.length);
      const fInfo = aiProjFilter && aiProjPal ? aiProjPal.resolve(aiProjFilter === "__other__" ? "" : aiProjFilter) : null;
      const humanSpanKeys = cnt.map((c, b) => (c > 0 ? (srActive ? `${cKey}|${matchCnt[b] > 0 ? 1 : 0}` : cKey) : null));
      for (const span of mergeContiguousBins48(humanSpanKeys)) {
        const isDim = srActive && matchCnt[span.startBin] === 0;
        sampleRun(k, ringDayIdx, r, halfW, span.startBin * 30, span.endBin * 30, cKey, {
          layer: showAi ? "human" : "total",
          dimmed: isDim,
          alphaScale: 1,
          tipForMin: (m) => {
            const b = ((Math.floor(m / 30) % 48) + 48) % 48;
            return cnt[b] > 0 ? formatWeekBinTip(d0, b, cnt[b], denom, null) : "";
          },
        });
      }
      if (showAi) {
        const aiSpanKeys = aiCnt.map((ac, b) => (ac > 0 ? (srActive ? `ai|${aiMatchCnt[b] > 0 ? 1 : 0}` : "ai") : null));
        for (const span of mergeContiguousBins48(aiSpanKeys)) {
          const isDim = srActive && aiMatchCnt[span.startBin] === 0;
          sampleRun(k, ringDayIdx, r, halfW * 0.94, span.startBin * 30, span.endBin * 30, "ai", {
            layer: "aiStack",
            dimmed: isDim,
            projRank: fInfo ? fInfo.rank : -1,
            projIsOther: fInfo ? fInfo.isOther : false,
            alphaScale: 1,
            tipForMin: (m) => {
              const b = ((Math.floor(m / 30) % 48) + 48) % 48;
              return aiCnt[b] > 0 ? formatWeekBinTip(d0, b, aiCnt[b], denom, fInfo || { label: "" }) : "";
            },
          });
        }
      }
    }
  });

  // 3. Base dial geometry, smoothed start/end wake-sleep chains, floor petals, and elevation ruler
  const hourSpokes = [];
  for (let h = 0; h < 24; h += 2) {
    const [x1, y1] = dial3dPolarXY(rCore, h * 60);
    const [x2, y2] = dial3dPolarXY(rOuter, h * 60);
    const [lx, ly] = dial3dPolarXY(rOuter + 14, h * 60);
    hourSpokes.push({ h, major: h % 6 === 0, x1, y1, x2, y2, lx, ly });
  }
  const [dx1, dy1] = dial3dPolarXY(rCore, ds);
  const [dx2, dy2] = dial3dPolarXY(rOuter + 4, ds);
  const goalSpokes = (goalMins || []).filter(Number.isFinite).map((gm) => {
    const [gx1, gy1] = dial3dPolarXY(rCore, gm);
    const [gx2, gy2] = dial3dPolarXY(rOuter + 4, gm);
    return [gx1, gy1, gx2, gy2];
  });
  const { hist: fHist, hmax: fMax } = computeFloorDensityHist(days, { filter, aiProjFilter, aiProjPal, searchResult });
  const floorPetals = [];
  fHist.forEach((v, bin) => {
    if (!v) return;
    const len = (v / fMax) * 26;
    const [x1, y1] = dial3dPolarXY(rCore - 4, bin * 30 + 15);
    const [x2, y2] = dial3dPolarXY(rCore - 4 - len, bin * 30 + 15);
    floorPetals.push([x1, y1, x2, y2]);
  });

  const rawCurves = buildDial3dCurves(units, weekly);
  const mapCurveChains = (chains) => chains.map((ch) => ch.map((pt) => {
    const [x, y] = dial3dPolarXY(rOf(clamp(pt.k, 0, N - 1)), pt.m);
    return { x, y, k: pt.k };
  }));

  const rulerY0 = +(DIAL_3D_CENTER + (DIAL_3D_R_OUT_2D - 16) * pitch).toFixed(2);
  const ruler = {
    x: 20,
    y0: rulerY0,
    mode: weekly ? "density" : "load",
    ticks: weekly
      ? [0.25, 0.5, 1.0].map((frac) => ({
          mult: frac,
          label: `${Math.round(frac * 100)}%`,
          baseZ: +heightForLoad(frac).toFixed(2),
        }))
      : [1, 2, 3].map((mult) => ({
          mult,
          label: `${mult}×`,
          baseZ: +heightForLoad(mult).toFixed(2),
        })),
  };

  return {
    angle: isHigh ? "high" : "iso",
    pitch,
    maxZ,
    peakZ,
    N,
    weekly,
    rCore,
    rOuter,
    floorRim: sampleCircleXY(rOuter, 72),
    coreRim: sampleCircleXY(rCore, 48),
    hullBaseSamples: sampleCircleXY(rOuter + 14, 32),
    hourSpokes,
    dayStartSpoke: [dx1, dy1, dx2, dy2],
    goalSpokes,
    floorPetals,
    rings,
    runs,
    flatRibbons,
    dots,
    curves: {
      first: mapCurveChains(rawCurves.first),
      last: mapCurveChains(rawCurves.last),
    },
    ruler,
    centerMeta: {
      count: N,
      weekly,
      startDate: days[0]?.date || "",
      endDate: days[days.length - 1]?.date || "",
    },
  };
}
