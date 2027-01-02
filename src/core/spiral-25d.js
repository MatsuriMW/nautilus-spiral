import { PROJ_FAST, computeSliceLightK, fmtPt } from "./projection-25d.js";

const DEFAULT_PITCH = 0.68;
const DEFAULT_MAX_Z = 44;

let _skCap = 128;
let _skTs = new Float64Array(_skCap);
let _skHs = new Float64Array(_skCap);
let _skSmooth = new Float64Array(_skCap);
let _skBotFrac = new Float64Array(_skCap);
let _skTopFrac = new Float64Array(_skCap);
let _skZBotRaw = new Float64Array(_skCap);
let _skZTopRaw = new Float64Array(_skCap);
let _skIdx = new Int32Array(_skCap);

function ensureSkScratch(n) {
  if (n <= _skCap) return;
  while (_skCap < n) _skCap *= 2;
  _skTs = new Float64Array(_skCap);
  _skHs = new Float64Array(_skCap);
  _skSmooth = new Float64Array(_skCap);
  _skBotFrac = new Float64Array(_skCap);
  _skTopFrac = new Float64Array(_skCap);
  _skZBotRaw = new Float64Array(_skCap);
  _skZTopRaw = new Float64Array(_skCap);
  _skIdx = new Int32Array(_skCap);
}

let _pCap = 128;
let _pOgx = new Float64Array(_pCap);
let _pOgy = new Float64Array(_pCap);
let _pIgx = new Float64Array(_pCap);
let _pIgy = new Float64Array(_pCap);
/** @type {string[]} */
let _pOtPt = new Array(_pCap);
/** @type {string[]} */
let _pItPt = new Array(_pCap);
/** @type {string[]} */
let _pObPt = new Array(_pCap);
/** @type {string[]} */
let _pIbPt = new Array(_pCap);

function ensureProjScratch(n) {
  if (n <= _pCap) return;
  while (_pCap < n) _pCap *= 2;
  _pOgx = new Float64Array(_pCap);
  _pOgy = new Float64Array(_pCap);
  _pIgx = new Float64Array(_pCap);
  _pIgy = new Float64Array(_pCap);
  _pOtPt = new Array(_pCap);
  _pItPt = new Array(_pCap);
  _pObPt = new Array(_pCap);
  _pIbPt = new Array(_pCap);
}

function smoothProfileInto(src, dst, n) {
  for (let i = 0; i < n; i++) {
    const z = src[i];
    if (!(z > 0)) {
      dst[i] = 0;
      continue;
    }
    const prev = i > 0 && src[i - 1] > 0 ? src[i - 1] : z;
    const next = i < n - 1 && src[i + 1] > 0 ? src[i + 1] : z;
    dst[i] = 0.2 * prev + 0.6 * z + 0.2 * next;
  }
}

function simplifyProfileInto(ts, zBot, zTop, n, outIdx, maxStepMin = 6, zEps = 0.45) {
  if (n <= 3) {
    for (let i = 0; i < n; i++) outIdx[i] = i;
    return n;
  }
  let count = 0;
  outIdx[count++] = 0;
  let lastIdx = 0;
  for (let i = 1; i < n - 1; i++) {
    const dt = ts[i] - ts[lastIdx];
    const zb = zBot[i], zt = zTop[i];
    const lzb = zBot[lastIdx], lzt = zTop[lastIdx];
    const flatPrev = !(zTop[i - 1] > 0);
    const flatCur = !(zt > 0);
    const flatNext = !(zTop[i + 1] > 0);
    const edge = flatCur !== flatPrev || flatCur !== flatNext;
    const dPrev = zt - zTop[i - 1];
    const dNext = zTop[i + 1] - zt;
    const isExtremum = dPrev * dNext < -0.04;
    const slopeTurn = Math.abs(dNext - dPrev) > 0.35;
    const zDiff = Math.max(Math.abs(zt - lzt), Math.abs(zb - lzb));
    if (edge || isExtremum || slopeTurn || zDiff >= zEps || dt >= maxStepMin) {
      outIdx[count++] = i;
      lastIdx = i;
    }
  }
  outIdx[count++] = n - 1;
  return count;
}

/**
 * Trim a 2.5D segment span slightly at both ends to preserve visual separation between adjacent blocks.
 */
export function trim25dSpan(start, end, geom, minS = -Infinity, maxE = Infinity) {
  const k = (2 * Math.PI * geom.rad((start + end) / 2)) / 720;
  const gap = (end - start) * k > 6 ? 0.8 / k : 0;
  const sa = Math.max(minS, start + gap);
  const sb = Math.min(maxE, end - gap);
  return [sa, sb];
}

/**
 * Sample a spiral interval `[a, b]` into yaw-invariant raw 2D `[x0, y0, x1, y1, ...]` coordinates.
 * @param {{ pt: (t: number, dr?: number) => number[] }} rawGeom
 * @param {number} S
 * @param {number} E
 * @param {number} a
 * @param {number} b
 * @param {number} [dr=0]
 * @returns {Float64Array | null}
 */
export function sampleRawSpiralPolyline(rawGeom, S, E, a, b, dr = 0) {
  const sa = a > S ? a : S;
  const sb = b < E ? b : E;
  if (sb <= sa) return null;
  const n = Math.max(1, Math.ceil((sb - sa) / 2));
  const pts = new Float64Array((n + 1) * 2);
  const gm = PROJ_FAST.geomMeta.get(rawGeom);
  if (gm) {
    const dt = (sb - sa) / n;
    const a0 = (sa % 720) * gm.angK - gm.halfPi;
    let cosA = Math.cos(a0);
    let sinA = Math.sin(a0);
    const dAng = dt * gm.angK;
    const cosD = Math.cos(dAng);
    const sinD = Math.sin(dAng);
    const c = gm.c;
    const rClampStart = sa < gm.S ? gm.S : sa > gm.E ? gm.E : sa;
    let r = gm.R0 - gm.invSpan * (rClampStart - gm.S) + dr;
    const rStep = -gm.invSpan * dt;
    pts[0] = c + r * cosA;
    pts[1] = c + r * sinA;
    for (let i = 1; i <= n; i++) {
      const nCos = cosA * cosD - sinA * sinD;
      sinA = sinA * cosD + cosA * sinD;
      cosA = nCos;
      r += rStep;
      pts[i * 2] = c + r * cosA;
      pts[i * 2 + 1] = c + r * sinA;
    }
    return pts;
  }
  for (let i = 0; i <= n; i++) {
    const [x, y] = rawGeom.pt(sa + ((sb - sa) * i) / n, dr);
    pts[i * 2] = x;
    pts[i * 2 + 1] = y;
  }
  return pts;
}

/**
 * Project a raw `(x, y, z)` point using precomputed `cosY` and `sinY` turntable terms.
 * @returns {[number, number]}
 */
export function projectRawPoint25d(x, y, z = 0, { c = 160, pitch = DEFAULT_PITCH, cosY = 1, sinY = 0, zoom = 1 } = {}) {
  if (sinY === 0 && cosY === 1 && zoom === 1) return [x, c + (y - c) * pitch - z];
  const dx = x - c;
  const dy = y - c;
  const rx = dx * cosY - dy * sinY;
  const ry = dx * sinY + dy * cosY;
  return [c + rx * zoom, c + (ry * pitch - z) * zoom];
}

/**
 * Format a yaw-invariant raw polyline `Float64Array` into a 2.5D SVG path string without trig calls.
 * @param {Float64Array | null} pts
 * @returns {string | null}
 */
export function projectRawPolylineToPath(pts, { c = 160, pitch = DEFAULT_PITCH, cosY = 1, sinY = 0, zoom = 1 } = {}) {
  const len = pts ? pts.length : 0;
  if (len < 2) return null;
  const fmt2 = PROJ_FAST.fmt2;
  let d = "";
  if (sinY === 0 && cosY === 1 && zoom === 1) {
    d = "M " + fmt2(pts[0]) + " " + fmt2(c + (pts[1] - c) * pitch);
    for (let i = 2; i < len; i += 2) {
      d += " L " + fmt2(pts[i]) + " " + fmt2(c + (pts[i + 1] - c) * pitch);
    }
    return d;
  }
  const cosZ = cosY * zoom;
  const sinZ = sinY * zoom;
  const pSinZ = sinY * pitch * zoom;
  const pCosZ = cosY * pitch * zoom;
  let dx = pts[0] - c;
  let dy = pts[1] - c;
  d = "M " + fmt2(c + dx * cosZ - dy * sinZ) + " " + fmt2(c + dx * pSinZ + dy * pCosZ);
  for (let i = 2; i < len; i += 2) {
    dx = pts[i] - c;
    dy = pts[i + 1] - c;
    d += " L " + fmt2(c + dx * cosZ - dy * sinZ) + " " + fmt2(c + dx * pSinZ + dy * pCosZ);
  }
  return d;
}

function sampleFlatRibbonRaw(geom, fa, fb, laneOffset, halfWidth) {
  const mf = Math.max(2, Math.min(120, Math.ceil((fb - fa) / 3)));
  const nPts = mf + 1;
  const outX = new Float64Array(nPts);
  const outY = new Float64Array(nPts);
  const inX = new Float64Array(nPts);
  const inY = new Float64Array(nPts);
  const gm = PROJ_FAST.geomMeta.get(geom);
  if (gm) {
    const dt = (fb - fa) / mf;
    const a0 = (fa % 720) * gm.angK - gm.halfPi;
    let cosA = Math.cos(a0);
    let sinA = Math.sin(a0);
    const dAng = dt * gm.angK;
    const cosD = Math.cos(dAng);
    const sinD = Math.sin(dAng);
    const c = gm.c;
    const baseOffOut = laneOffset + halfWidth;
    const baseOffIn = laneOffset - halfWidth;
    let r = gm.R0 - gm.invSpan * (Math.max(gm.S, Math.min(gm.E, fa)) - gm.S);
    const rStep = -gm.invSpan * dt;
    let ro = r + baseOffOut;
    let ri = r + baseOffIn;
    outX[0] = c + ro * cosA;
    outY[0] = c + ro * sinA;
    inX[0] = c + ri * cosA;
    inY[0] = c + ri * sinA;
    for (let i = 1; i <= mf; i++) {
      const nCos = cosA * cosD - sinA * sinD;
      sinA = sinA * cosD + cosA * sinD;
      cosA = nCos;
      r += rStep;
      ro = r + baseOffOut;
      ri = r + baseOffIn;
      outX[i] = c + ro * cosA;
      outY[i] = c + ro * sinA;
      inX[i] = c + ri * cosA;
      inY[i] = c + ri * sinA;
    }
    return { start: fa, end: fb, outX, outY, inX, inY };
  }
  for (let i = 0; i <= mf; i++) {
    const t = fa + ((fb - fa) * i) / mf;
    const [ox, oy] = geom.pt(t, laneOffset + halfWidth);
    const [ix, iy] = geom.pt(t, laneOffset - halfWidth);
    outX[i] = ox;
    outY[i] = oy;
    inX[i] = ix;
    inY[i] = iy;
  }
  return { start: fa, end: fb, outX, outY, inX, inY };
}

/**
 * Adaptively simplify flat plateaus in a sampled elevation profile while preserving endpoints,
 * extruded↔flat transitions, peaks, valleys, sharp inflections, and maximum angular spacing.
 * @param {Float64Array} ts
 * @param {Float64Array} zBot
 * @param {Float64Array} zTop
 * @param {{ maxStepMin?: number, zEps?: number }} [opts]
 * @returns {number[]}
 */
export function simplifyProfileIndices(ts, zBot, zTop, { maxStepMin = 6, zEps = 0.45 } = {}) {
  const n = ts?.length || 0;
  if (n <= 3) return Array.from({ length: n }, (_, i) => i);
  const kept = [0];
  let lastIdx = 0;
  for (let i = 1; i < n - 1; i++) {
    const dt = ts[i] - ts[lastIdx];
    const zb = zBot[i], zt = zTop[i];
    const lzb = zBot[lastIdx], lzt = zTop[lastIdx];
    const flatPrev = !(zTop[i - 1] > 0);
    const flatCur = !(zt > 0);
    const flatNext = !(zTop[i + 1] > 0);
    const edge = flatCur !== flatPrev || flatCur !== flatNext;
    const dPrev = zt - zTop[i - 1];
    const dNext = zTop[i + 1] - zt;
    const isExtremum = dPrev * dNext < -0.04;
    const slopeTurn = Math.abs(dNext - dPrev) > 0.35;
    const zDiff = Math.max(Math.abs(zt - lzt), Math.abs(zb - lzb));
    if (edge || isExtremum || slopeTurn || zDiff >= zEps || dt >= maxStepMin) {
      kept.push(i);
      lastIdx = i;
    }
  }
  kept.push(n - 1);
  return kept;
}

function packSimplifiedRun({ ts, hs, nRaw, botFrac, topFrac, constBotFrac, constTopFrac, geom, laneOffset, halfWidth, workload, wlFast, maxZ }) {
  if (constBotFrac !== undefined) {
    for (let i = 0; i < nRaw; i++) {
      _skZBotRaw[i] = hs[i] * constBotFrac;
      _skZTopRaw[i] = hs[i] * constTopFrac;
    }
  } else if (botFrac) {
    for (let i = 0; i < nRaw; i++) {
      _skZBotRaw[i] = hs[i] * botFrac[i];
      _skZTopRaw[i] = hs[i] * topFrac[i];
    }
  } else {
    for (let i = 0; i < nRaw; i++) {
      _skZBotRaw[i] = 0;
      _skZTopRaw[i] = hs[i];
    }
  }
  const nPts = simplifyProfileInto(ts, _skZBotRaw, _skZTopRaw, nRaw, _skIdx);
  const m = nPts - 1;
  const sTs = new Float64Array(nPts);
  const ox = new Float64Array(nPts);
  const oy = new Float64Array(nPts);
  const ix = new Float64Array(nPts);
  const iy = new Float64Array(nPts);
  const zBot = new Float64Array(nPts);
  const zTop = new Float64Array(nPts);
  let maxZ25d = 0;
  const gm = PROJ_FAST.geomMeta.get(geom);
  const offOut = laneOffset + halfWidth;
  const offIn = laneOffset - halfWidth;
  for (let k = 0; k < nPts; k++) {
    const src = _skIdx[k];
    const t = ts[src];
    sTs[k] = t;
    zBot[k] = _skZBotRaw[src];
    const zt = _skZTopRaw[src];
    zTop[k] = zt;
    if (zt > maxZ25d) maxZ25d = zt;
    if (gm) {
      const a = (t % 720) * gm.angK - gm.halfPi;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const ct = t < gm.S ? gm.S : t > gm.E ? gm.E : t;
      const r = gm.R0 - gm.invSpan * (ct - gm.S);
      const ro = r + offOut;
      const ri = r + offIn;
      ox[k] = gm.c + ro * cosA;
      oy[k] = gm.c + ro * sinA;
      ix[k] = gm.c + ri * cosA;
      iy[k] = gm.c + ri * sinA;
    } else {
      const [oxv, oyv] = geom.pt(t, offOut);
      const [ixv, iyv] = geom.pt(t, offIn);
      ox[k] = oxv;
      oy[k] = oyv;
      ix[k] = ixv;
      iy[k] = iyv;
    }
  }
  const moments = new Array(m);
  const hasDesc = Boolean(wlFast || workload?.describeAt);
  for (let i = 0; i < m; i++) {
    if (hasDesc && (zTop[i] > 0 || zTop[i + 1] > 0)) {
      const mid = (sTs[i] + sTs[i + 1]) * 0.5;
      moments[i] = wlFast ? wlFast.describeAtFast(mid) : workload.describeAt(mid, { maxZ });
    } else {
      moments[i] = null;
    }
  }
  return { m, ts: sTs, ox, oy, ix, iy, zBot, zTop, moments, maxZ25d };
}

/**
 * Build yaw-invariant raw 2.5D slice skeleton (`ox, oy, ix, iy, zBot, zTop, moments, flatRibbons`)
 * so turntable rotation can reproject slices without touching `workload`, `stackRuns`, or `geom.pt`.
 * @param {Record<string, any>} [opts]
 */
export function buildSpiral25dSliceSkeleton({
  start = 0,
  end = 0,
  laneOffset = 0,
  extruded = true,
  activeEnd = end,
  geom = null,
  workload = null,
  stackRuns = null,
  halfWidth = 7.5,
  maxZ = DEFAULT_MAX_Z,
} = {}) {
  if (!geom || !(end > start)) return { runs: [], flatRibbons: [], maxZ25d: 0 };
  const minS = workload?.S ?? -Infinity;
  const maxE = workload?.E ?? Infinity;
  const [sa, sb] = trim25dSpan(start, end, geom, minS, maxE);
  if (!(sb > sa)) return { runs: [], flatRibbons: [], maxZ25d: 0 };

  const wlFast = workload ? PROJ_FAST.workloadMeta.get(workload) : null;
  const runs = [];
  const flatRibbons = [];
  let maxZ25d = 0;

  if (extruded && stackRuns?.subRuns?.length && workload) {
    for (const run of stackRuns.subRuns) {
      const { u0, u1, fracAt, fracBot, fracTop, stackRank = 0, stackCount = 1 } = run;
      const m = Math.max(2, Math.min(120, Math.ceil((u1 - u0) / 3)));
      const nPts = m + 1;
      ensureSkScratch(nPts);
      const span = u1 - u0;
      for (let i = 0; i <= m; i++) {
        const t = u0 + (span * i) / m;
        _skTs[i] = t;
        _skHs[i] = wlFast ? wlFast.heightAtFast(t, maxZ) : workload.heightAt(t, { maxZ });
      }
      smoothProfileInto(_skHs, _skSmooth, nPts);
      let packed;
      if (fracBot !== undefined && fracTop !== undefined) {
        packed = packSimplifiedRun({
          ts: _skTs, hs: _skSmooth, nRaw: nPts, botFrac: null, topFrac: null,
          constBotFrac: fracBot, constTopFrac: fracTop,
          geom, laneOffset, halfWidth, workload, wlFast, maxZ,
        });
      } else {
        for (let i = 0; i < nPts; i++) {
          const f = fracAt(_skTs[i]);
          _skBotFrac[i] = f.fracBot;
          _skTopFrac[i] = f.fracTop;
        }
        packed = packSimplifiedRun({
          ts: _skTs, hs: _skSmooth, nRaw: nPts, botFrac: _skBotFrac, topFrac: _skTopFrac,
          constBotFrac: undefined, constTopFrac: undefined,
          geom, laneOffset, halfWidth, workload, wlFast, maxZ,
        });
      }
      if (packed.maxZ25d > maxZ25d) maxZ25d = packed.maxZ25d;
      runs.push({
        start: u0,
        end: u1,
        m: packed.m,
        ts: packed.ts,
        ox: packed.ox,
        oy: packed.oy,
        ix: packed.ix,
        iy: packed.iy,
        zBot: packed.zBot,
        zTop: packed.zTop,
        moments: packed.moments,
        stackRank,
        stackCount,
        hasStackMeta: true,
      });
    }
    if (stackRuns.trailingFlat && stackRuns.trailingFlat[1] > stackRuns.trailingFlat[0]) {
      flatRibbons.push(sampleFlatRibbonRaw(geom, stackRuns.trailingFlat[0], stackRuns.trailingFlat[1], laneOffset, halfWidth));
    }
    return { runs, flatRibbons, maxZ25d };
  }

  const m = Math.max(2, Math.min(120, Math.ceil((sb - sa) / 3)));
  const nPts = m + 1;
  ensureSkScratch(nPts);
  const span = sb - sa;
  const actLim = activeEnd + 1e-6;
  for (let i = 0; i <= m; i++) {
    const t = sa + (span * i) / m;
    _skTs[i] = t;
    _skHs[i] = !extruded || t > actLim || !workload
      ? 0
      : (wlFast ? wlFast.heightAtFast(t, maxZ) : workload.heightAt(t, { maxZ }));
  }
  smoothProfileInto(_skHs, _skSmooth, nPts);
  let hasExtrusion = false;
  for (let i = 0; i <= m; i++) {
    if (_skSmooth[i] > 0) {
      hasExtrusion = true;
      break;
    }
  }
  if (!hasExtrusion) {
    flatRibbons.push(sampleFlatRibbonRaw(geom, sa, sb, laneOffset, halfWidth));
    return { runs, flatRibbons, maxZ25d: 0 };
  }

  const packed = packSimplifiedRun({
    ts: _skTs, hs: _skSmooth, nRaw: nPts, botFrac: null, topFrac: null,
    constBotFrac: undefined, constTopFrac: undefined,
    geom, laneOffset, halfWidth, workload, wlFast, maxZ,
  });
  runs.push({
    start: sa,
    end: sb,
    m: packed.m,
    ts: packed.ts,
    ox: packed.ox,
    oy: packed.oy,
    ix: packed.ix,
    iy: packed.iy,
    zBot: packed.zBot,
    zTop: packed.zTop,
    moments: packed.moments,
    stackRank: undefined,
    stackCount: undefined,
    hasStackMeta: false,
  });
  return { runs, flatRibbons, maxZ25d: packed.maxZ25d };
}

function formatVertexPts(i, ogxi, ogyi, igxi, igyi, zt, zb, safeZoom, fmt2) {
  const ogxS = fmt2(ogxi), igxS = fmt2(igxi);
  if (zt > 0) {
    const otS = ogxS + " " + fmt2(ogyi - zt * safeZoom);
    const itS = igxS + " " + fmt2(igyi - zt * safeZoom);
    _pOtPt[i] = otS; _pItPt[i] = itS;
    if (zb === 0) { _pObPt[i] = ogxS + " " + fmt2(ogyi); _pIbPt[i] = igxS + " " + fmt2(igyi); }
    else if (zb === zt) { _pObPt[i] = otS; _pIbPt[i] = itS; }
    else { _pObPt[i] = ogxS + " " + fmt2(ogyi - zb * safeZoom); _pIbPt[i] = igxS + " " + fmt2(igyi - zb * safeZoom); }
  } else {
    const ogS = ogxS + " " + fmt2(ogyi), igS = igxS + " " + fmt2(igyi);
    _pOtPt[i] = ogS; _pItPt[i] = igS; _pObPt[i] = ogS; _pIbPt[i] = igS;
  }
}

function projectSpiral25dSlicesWithTrig(skeleton, c, pitch, cosY, sinY, safeZoom, isIdentity) {
  if (!skeleton) return [];
  const fmt2 = PROJ_FAST.fmt2;
  const cosZ = cosY * safeZoom, sinZ = sinY * safeZoom, pSinZ = sinY * pitch * safeZoom, pCosZ = cosY * pitch * safeZoom;
  const slices = [];

  const runs = skeleton.runs || [];
  for (let rIdx = 0; rIdx < runs.length; rIdx++) {
    const { m, ts, ox, oy, ix, iy, zBot, zTop, moments, stackRank, stackCount, hasStackMeta } = runs[rIdx];
    const nPts = m + 1;
    ensureProjScratch(nPts);
    const ogx = _pOgx, ogy = _pOgy, igx = _pIgx, igy = _pIgy;
    if (isIdentity) {
      for (let i = 0; i < nPts; i++) {
        const ogxi = ox[i], ogyi = c + (oy[i] - c) * pitch, igxi = ix[i], igyi = c + (iy[i] - c) * pitch;
        ogx[i] = ogxi; ogy[i] = ogyi; igx[i] = igxi; igy[i] = igyi;
        formatVertexPts(i, ogxi, ogyi, igxi, igyi, zTop[i], zBot[i], 1, fmt2);
      }
    } else {
      for (let i = 0; i < nPts; i++) {
        const odx = ox[i] - c, ody = oy[i] - c, idx = ix[i] - c, idy = iy[i] - c;
        const ogxi = c + odx * cosZ - ody * sinZ, ogyi = c + odx * pSinZ + ody * pCosZ;
        const igxi = c + idx * cosZ - idy * sinZ, igyi = c + idx * pSinZ + idy * pCosZ;
        ogx[i] = ogxi; ogy[i] = ogyi; igx[i] = igxi; igy[i] = igyi;
        formatVertexPts(i, ogxi, ogyi, igxi, igyi, zTop[i], zBot[i], safeZoom, fmt2);
      }
    }

    for (let i = 0; i < m; i++) {
      const i1 = i + 1;
      const zt0 = zTop[i], zt1 = zTop[i1];
      const ot0 = _pOtPt[i], ot1 = _pOtPt[i1], it0 = _pItPt[i], it1 = _pItPt[i1];
      if (!(zt0 > 0 || zt1 > 0)) {
        slices.push({ flat: true, sortY: -1e6, start: ts[i], end: ts[i1], topD: "M " + ot0 + " L " + ot1 + " L " + it1 + " L " + it0 + " Z", zBotAvg: 0, zAvg: 0, zMax: 0 });
        continue;
      }
      const ogx0 = ogx[i], ogy0 = ogy[i], ogx1 = ogx[i1], ogy1 = ogy[i1];
      const igx0 = igx[i], igy0 = igy[i], igx1 = igx[i1], igy1 = igy[i1];
      const zb0 = zBot[i], zb1 = zBot[i1];
      const oby0 = ogy0 - zb0 * safeZoom, oby1 = ogy1 - zb1 * safeZoom, iby0 = igy0 - zb0 * safeZoom, iby1 = igy1 - zb1 * safeZoom;
      const oty0 = ogy0 - zt0 * safeZoom, oty1 = ogy1 - zt1 * safeZoom, ity0 = igy0 - zt0 * safeZoom, ity1 = igy1 - zt1 * safeZoom;
      const ob0 = _pObPt[i], ob1 = _pObPt[i1], ib0 = _pIbPt[i], ib1 = _pIbPt[i1];
      const frontOuter = ogy0 + ogy1 >= igy0 + igy1;
      const lightK = Math.round(computeSliceLightK(ogx0, ogy0, ogx1, ogy1, igx0, igy0, igx1, igy1, frontOuter) * 1000) / 1000;
      const minX = Math.min(ogx0, ogx1, igx0, igx1), maxX = Math.max(ogx0, ogx1, igx0, igx1);
      const minY = Math.min(oty0, oty1, ity0, ity1, oby0, oby1, iby0, iby1);
      const maxY = Math.max(oty0, oty1, ity0, ity1, oby0, oby1, iby0, iby1);
      const slice = {
        flat: false, sortY: (ogy0 + ogy1 + igy0 + igy1) * 0.25, minX, maxX, minY, maxY, start: ts[i], end: ts[i1], frontOuter, lightK,
        topD: "M " + ot0 + " L " + ot1 + " L " + it1 + " L " + it0 + " Z",
        wallOutD: frontOuter ? ("M " + ob0 + " L " + ob1 + " L " + ot1 + " L " + ot0 + " Z") : "",
        wallInD: frontOuter ? "" : ("M " + ib0 + " L " + ib1 + " L " + it1 + " L " + it0 + " Z"),
        capStartD: i === 0 && (hasStackMeta ? (zt0 - zb0) > 0.1 : zt0 > 0) ? ("M " + ob0 + " L " + ib0 + " L " + it0 + " L " + ot0 + " Z") : "",
        capEndD: i === m - 1 && (hasStackMeta ? (zt1 - zb1) > 0.1 : zt1 > 0) ? ("M " + ob1 + " L " + ib1 + " L " + it1 + " L " + ot1 + " Z") : "",
        seamD: hasStackMeta && (zb0 > 0.5 || zb1 > 0.5) ? (frontOuter ? ("M " + ob0 + " L " + ob1) : ("M " + ib0 + " L " + ib1)) : "",
        ridgeD: frontOuter ? ("M " + ot0 + " L " + ot1) : ("M " + it0 + " L " + it1),
        ridgeBackD: frontOuter ? ("M " + it0 + " L " + it1) : ("M " + ot0 + " L " + ot1),
        moment: moments[i] || null, zBotAvg: (zb0 + zb1) * 0.5, zAvg: (zt0 + zt1) * 0.5, zMax: zt0 > zt1 ? zt0 : zt1,
      };
      if (hasStackMeta) { slice.stackRank = stackRank; slice.stackCount = stackCount; }
      slices.push(slice);
    }
  }

  const flatRibbons = skeleton.flatRibbons || [];
  for (let fIdx = 0; fIdx < flatRibbons.length; fIdx++) {
    const rb = flatRibbons[fIdx];
    const outX = rb.outX, outY = rb.outY, inX = rb.inX, inY = rb.inY;
    const nPts = outX.length;
    let d;
    if (isIdentity) {
      d = "M " + fmtPt(outX[0], c + (outY[0] - c) * pitch);
      for (let i = 1; i < nPts; i++) {
        d += " L " + fmtPt(outX[i], c + (outY[i] - c) * pitch);
      }
      for (let i = nPts - 1; i >= 0; i--) {
        d += " L " + fmtPt(inX[i], c + (inY[i] - c) * pitch);
      }
    } else {
      let dx = outX[0] - c, dy = outY[0] - c;
      d = "M " + fmtPt(c + dx * cosZ - dy * sinZ, c + dx * pSinZ + dy * pCosZ);
      for (let i = 1; i < nPts; i++) {
        dx = outX[i] - c; dy = outY[i] - c;
        d += " L " + fmtPt(c + dx * cosZ - dy * sinZ, c + dx * pSinZ + dy * pCosZ);
      }
      for (let i = nPts - 1; i >= 0; i--) {
        dx = inX[i] - c; dy = inY[i] - c;
        d += " L " + fmtPt(c + dx * cosZ - dy * sinZ, c + dx * pSinZ + dy * pCosZ);
      }
    }
    slices.push({
      flat: true,
      sortY: -1e6,
      start: rb.start,
      end: rb.end,
      topD: d + " Z",
      zBotAvg: 0,
      zAvg: 0,
      zMax: 0,
    });
  }

  return slices;
}

/**
 * Project a cached yaw-invariant `skeleton` into back-to-front sortable 2.5D SVG slice descriptors.
 * Computes `cos(yaw)` and `sin(yaw)` once per frame.
 */
export function projectSpiral25dSlices(skeleton, { c = 160, pitch = DEFAULT_PITCH, yaw = 0, zoom = 1 } = {}) {
  if (!skeleton) return [];
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safeZoom = Number.isFinite(zoom) ? zoom : 1;
  return projectSpiral25dSlicesWithTrig(skeleton, c, pitch, Math.cos(safeYaw), Math.sin(safeYaw), safeZoom, !safeYaw && safeZoom === 1);
}

/**
 * Test whether an extruded foreground slice genuinely overlaps any extruded
 * slice of the hovered segment in screen space (and paints in front of it).
 * @param {any} candidate
 * @param {any[]} targetSlices
 * @param {number} [pad=2]
 * @returns {boolean}
 */
export function isSliceOccludingTarget(candidate, targetSlices, pad = 2) {
  if (!candidate || candidate.flat || !Array.isArray(targetSlices) || !targetSlices.length) return false;
  const cMinX = candidate.minX;
  const cMaxX = candidate.maxX;
  const cMinY = candidate.minY;
  const cMaxY = candidate.maxY;
  if (!Number.isFinite(cMinX) || !Number.isFinite(cMaxX) || !Number.isFinite(cMinY) || !Number.isFinite(cMaxY)) {
    return false;
  }
  for (const t of targetSlices) {
    if (!t || t.flat) continue;
    if (!(candidate.sortY > t.sortY + 2)) continue;
    if (cMaxX < t.minX - pad || cMinX > t.maxX + pad) continue;
    if (cMaxY < t.minY - pad || cMinY > t.maxY + pad) continue;
    return true;
  }
  return false;
}

/**
 * Sample yaw-invariant outer rim ground coordinates for 2.5D convex hull computation.
 * @param {{ pt: (t: number, dr?: number) => number[] }} rawGeom
 * @param {number} S
 * @param {number} E
 * @param {number} [steps=24]
 * @returns {Float64Array}
 */
export function sampleRawHull25d(rawGeom, S, E, steps = 24) {
  const n = Math.max(3, steps);
  const out = new Float64Array(n * 2);
  for (let k = 0; k < n; k++) {
    const tm = S + ((E - S) * k) / (n - 1);
    const [gx, gy] = rawGeom.pt(tm, 10);
    out[k * 2] = gx;
    out[k * 2 + 1] = gy;
  }
  return out;
}

/**
 * Project raw hull samples at `z = 0` and `z = peakZ` into `{ x, y }` points for `computeConvexHull2d`.
 * @param {Float64Array | null} samples
 */
export function projectHull25dPoints(samples, { c = 160, pitch = DEFAULT_PITCH, cosY = 1, sinY = 0, peakZ = 0 } = {}) {
  if (!samples || !samples.length) return [];
  const pts = [];
  const isIdentity = sinY === 0 && cosY === 1;
  for (let i = 0; i < samples.length; i += 2) {
    const x = samples[i];
    const y = samples[i + 1];
    const gx = isIdentity ? x : c + (x - c) * cosY - (y - c) * sinY;
    const gy = isIdentity ? c + (y - c) * pitch : c + ((x - c) * sinY + (y - c) * cosY) * pitch;
    pts.push({ x: gx, y: gy });
    if (peakZ > 0) pts.push({ x: gx, y: gy - peakZ });
  }
  return pts;
}

/**
 * Project a cached yaw-invariant `mesh25d` into an SVG-ready 2.5D frame at `cam = { yaw, zoom }`.
 * Performs zero spiral sampling, workload evaluation, or DOM/store lookups.
 */
export function projectMesh25d(mesh, cam, { computeHull = null } = {}) {
  const yaw = cam?.yaw || 0;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const isIdentity = !yaw;
  const c = mesh.c;
  const pitch = mesh.pitch;
  const proj = { c, pitch, cosY, sinY, zoom: 1 };
  const round2 = (v) => Math.round(v * 100) / 100;

  const tracks = {
    mainPath: projectRawPolylineToPath(mesh.tracks.main, proj),
    offBeforePath: projectRawPolylineToPath(mesh.tracks.offBefore, proj),
    offAfterPath: projectRawPolylineToPath(mesh.tracks.offAfter, proj),
  };

  const ticks = new Array(mesh.ticks.length);
  for (let i = 0; i < mesh.ticks.length; i++) {
    const tk = mesh.ticks[i];
    const rx0 = tk.rawPt[0], ry0 = tk.rawPt[1];
    let x, y;
    if (isIdentity) { x = rx0; y = c + (ry0 - c) * pitch; }
    else { const dx = rx0 - c, dy = ry0 - c; x = c + dx * cosY - dy * sinY; y = c + (dx * sinY + dy * cosY) * pitch; }
    let notch = null;
    if (tk.rawNotch) {
      const rn = tk.rawNotch;
      let x1, y1, x2, y2;
      if (isIdentity) {
        x1 = rn[0]; y1 = c + (rn[1] - c) * pitch;
        x2 = rn[2]; y2 = c + (rn[3] - c) * pitch;
      } else {
        let dx = rn[0] - c, dy = rn[1] - c;
        x1 = c + dx * cosY - dy * sinY; y1 = c + (dx * sinY + dy * cosY) * pitch;
        dx = rn[2] - c; dy = rn[3] - c;
        x2 = c + dx * cosY - dy * sinY; y2 = c + (dx * sinY + dy * cosY) * pitch;
      }
      notch = { x1: round2(x1), y1: round2(y1), x2: round2(x2), y2: round2(y2) };
    }
    ticks[i] = { hour: tk.hour, displayHour: tk.displayHour, minute: tk.minute, x, y, notch, delayMs: tk.delayMs };
  }

  const gaps = [];
  for (let i = 0; i < mesh.gaps.length; i++) {
    const g = mesh.gaps[i];
    const d = projectRawPolylineToPath(g.pts, proj);
    if (d) gaps.push({ start: g.start, end: g.end, d, hoverTime: g.hoverTime, hoverText: g.hoverText });
  }

  const slots = [];
  for (let i = 0; i < mesh.slots.length; i++) {
    const sl = mesh.slots[i];
    const d = projectRawPolylineToPath(sl.pts, proj);
    if (d) slots.push({ start: sl.start, end: sl.end, d, isNow: sl.isNow, hoverTime: sl.hoverTime, hoverText: sl.hoverText });
  }

  const agentArcs = new Array(mesh.agentArcs.length);
  for (let i = 0; i < mesh.agentArcs.length; i++) {
    const a = mesh.agentArcs[i];
    const d = projectRawPolylineToPath(a.pts, proj) || a.meta.d;
    let headPt = null;
    if (a.headRawPt) {
      const hx0 = a.headRawPt[0], hy0 = a.headRawPt[1];
      const hx = isIdentity ? hx0 : c + (hx0 - c) * cosY - (hy0 - c) * sinY;
      const hy = isIdentity ? c + (hy0 - c) * pitch : c + ((hx0 - c) * sinY + (hy0 - c) * cosY) * pitch;
      headPt = { x: round2(hx), y: round2(hy) };
    }
    agentArcs[i] = { ...a.meta, d, headPt };
  }

  const gameTrack = mesh.gameTrack.map((gm) => ({
    ...gm.meta,
    d: projectRawPolylineToPath(gm.pts, proj) || gm.meta.d,
  }));

  const reviewTrack = {
    items: mesh.reviewTrack.items,
    totalCards: mesh.reviewTrack.totalCards,
    rounds: mesh.reviewTrack.rounds,
    arcs: mesh.reviewTrack.arcs.map((rv) => ({
      ...rv.meta,
      d: projectRawPolylineToPath(rv.pts, proj) || rv.meta.d,
    })),
  };

  const segments = new Array(mesh.segments.length);
  for (let i = 0; i < mesh.segments.length; i++) {
    const seed = mesh.segments[i];
    segments[i] = {
      ...seed.staticSeg,
      d: projectRawPolylineToPath(seed.pts, proj) || seed.staticSeg.d,
      slices25d: projectSpiral25dSlicesWithTrig(seed.skeleton, c, pitch, cosY, sinY, 1, isIdentity),
    };
  }

  const labelCandidates = mesh.labelAnchorSeeds
    ? mesh.labelAnchorSeeds.map((seed) => {
      let ax, ay;
      if (isIdentity) { ax = seed.rawAx; ay = c + (seed.rawAy - c) * pitch - seed.anchorZ; }
      else { const dx = seed.rawAx - c, dy = seed.rawAy - c; ax = c + dx * cosY - dy * sinY; ay = c + (dx * sinY + dy * cosY) * pitch - seed.anchorZ; }
      return { ...seed.candObj, midAngle: seed.midAngle0 + yaw, anchorX: ax, anchorY: ay };
    })
    : [];

  const logs = mesh.logs.map((lg) => {
    const lx0 = lg.rawPt[0], ly0 = lg.rawPt[1];
    const x = isIdentity ? lx0 : c + (lx0 - c) * cosY - (ly0 - c) * sinY;
    const y = isIdentity ? c + (ly0 - c) * pitch - lg.z : c + ((lx0 - c) * sinY + (ly0 - c) * cosY) * pitch - lg.z;
    return { ...lg.meta, x, y };
  });

  const pomoHistory = mesh.pomoHistory.map((ph) => ({
    ...ph.meta,
    d: projectRawPolylineToPath(ph.pts, proj) || ph.meta.d,
  }));

  let pomoActive = null;
  if (mesh.pomoActive) {
    const pa = mesh.pomoActive;
    const endDotPt = pa.endRawPt ? projectRawPoint25d(pa.endRawPt[0], pa.endRawPt[1], 0, proj) : null;
    const nowDotPt = pa.nowRawPt ? projectRawPoint25d(pa.nowRawPt[0], pa.nowRawPt[1], 0, proj) : null;
    pomoActive = {
      ...pa.scene,
      elapsedD: pa.elapsedPts ? projectRawPolylineToPath(pa.elapsedPts, proj) : null,
      reservedD: pa.reservedPts ? projectRawPolylineToPath(pa.reservedPts, proj) : null,
      nowDot: nowDotPt ? { cx: round2(nowDotPt[0]), cy: round2(nowDotPt[1]) } : null,
      endDot: endDotPt ? { cx: endDotPt[0], cy: endDotPt[1] } : null,
    };
  }

  const handles = mesh.handles.map((hd) => {
    const hx0 = hd.rawPt[0], hy0 = hd.rawPt[1];
    const x = isIdentity ? hx0 : c + (hx0 - c) * cosY - (hy0 - c) * sinY;
    const y = isIdentity ? c + (hy0 - c) * pitch : c + ((hx0 - c) * sinY + (hy0 - c) * cosY) * pitch;
    return { ...hd.meta, x, y };
  });

  let nowHand = null;
  if (mesh.nowHand) {
    const nh = mesh.nowHand;
    const [x1, y1] = projectRawPoint25d(nh.rawX1, nh.rawY1, 0, proj);
    const [x2, y2] = projectRawPoint25d(nh.rawX2, nh.rawY2, 0, proj);
    const [bx, by] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, 0, proj);
    const [tx, ty] = projectRawPoint25d(nh.rawBaseX, nh.rawBaseY, nh.topZ, proj);
    nowHand = {
      x1: round2(x1),
      y1: round2(y1),
      x2: round2(x2),
      y2: round2(y2),
      baseX: round2(bx),
      baseY: round2(by),
      px: round2(tx),
      py: round2(ty),
      trailD: "",
    };
  }

  const hullPts = projectHull25dPoints(mesh.hullBaseSamples, {
    c,
    pitch,
    cosY,
    sinY,
    peakZ: mesh.peakZ,
  });
  const baseHull2d = typeof computeHull === "function" ? computeHull(hullPts) : [];

  return {
    tracks,
    ticks,
    gaps,
    slots,
    agentTrack: { ...mesh.agentTrackMeta, arcs: agentArcs },
    gameTrack,
    reviewTrack,
    segments,
    labelCandidates,
    logs,
    pomodoro: { history: pomoHistory, active: pomoActive },
    handles,
    nowHand,
    baseHull2d,
  };
}

/**
 * Build the complete yaw-invariant raw 2.5D mesh for fast rotation reprojection and Canvas proxy rendering.
 * @param {Record<string, any>} opts
 */
export function buildMesh25d({
  c,
  pitch,
  maxZ,
  angle25d,
  showLabels,
  S,
  E,
  S1,
  E1,
  dayRel,
  now,
  playing,
  rawGeom,
  rad,
  ang,
  initialWorkload,
  tracks,
  rawTracks = null,
  ticks,
  gaps,
  rawGaps = null,
  slots,
  rawSlots = null,
  agentTrack,
  agentArcs,
  rawAgentArcs = null,
  laneStep,
  laneOffset,
  gameTrack,
  rawGameTrack = null,
  reviewTrackData,
  cachedSegSeeds,
  labelAnchorSeeds,
  logs,
  pomoHistory,
  rawPomoHistory = null,
  pomoActiveScene,
  activePomoRange,
  activePomoSplit,
  handles,
  center,
  ruler25d,
  peakZ,
  hullBaseSamples,
}) {
  let nowHand = null;
  if (dayRel === 0 && !playing && now >= S && now <= E) {
    const nr = rad(now);
    const ca = Math.cos(ang(now));
    const sa = Math.sin(ang(now));
    const [rawBaseX, rawBaseY] = rawGeom.pt(now);
    nowHand = {
      rawX1: c + 27 * ca,
      rawY1: c + 27 * sa,
      rawX2: c + (nr + 11.5) * ca,
      rawY2: c + (nr + 9) * sa,
      rawBaseX,
      rawBaseY,
      topZ: Math.max(12, (initialWorkload ? initialWorkload.heightAt(now, { maxZ }) : 0) + 6),
    };
  }
  let pomoActive = null;
  if (activePomoRange && pomoActiveScene && activePomoSplit) {
    const a0 = Math.max(S, activePomoRange[0]);
    const b0 = Math.min(E, activePomoRange[1]);
    const { elapsed, reserved } = activePomoSplit;
    pomoActive = {
      scene: pomoActiveScene,
      elapsedPts: elapsed && elapsed[1] - elapsed[0] >= 0.3 ? sampleRawSpiralPolyline(rawGeom, S, E, elapsed[0], elapsed[1], 11.5) : null,
      reservedPts: reserved && reserved[1] - reserved[0] >= 0.3 ? sampleRawSpiralPolyline(rawGeom, S, E, reserved[0], reserved[1], 11.5) : null,
      endRawPt: b0 >= S && b0 <= E ? rawGeom.pt(b0, 11.5) : null,
      nowRawPt: now >= a0 && now <= b0 ? rawGeom.pt(now, 11.5) : null,
    };
  }
  return {
    c,
    pitch,
    maxZ,
    angle25d,
    showLabels,
    S,
    E,
    S1,
    E1,
    dayRel,
    tracks: rawTracks || {
      main: tracks.mainPath ? sampleRawSpiralPolyline(rawGeom, S, E, S1, E1) : null,
      offBefore: S1 > S ? sampleRawSpiralPolyline(rawGeom, S, E, S, S1) : null,
      offAfter: E1 < E ? sampleRawSpiralPolyline(rawGeom, S, E, E1, E) : null,
    },
    ticks: ticks.map((tk) => ({
      ...tk,
      rawPt: rawGeom.pt(tk.minute, 18.5),
      rawNotch: tk.notch ? [...rawGeom.pt(tk.minute, -8.5), ...rawGeom.pt(tk.minute, 8.5)] : null,
    })),
    gaps: gaps.map((g, i) => ({
      start: g.start,
      end: g.end,
      pts: rawGaps ? rawGaps[i] : sampleRawSpiralPolyline(rawGeom, S, E, g.start, g.end),
      hoverTime: g.hoverTime,
      hoverText: g.hoverText,
    })),
    slots: slots.map((sl, i) => ({
      start: sl.start,
      end: sl.end,
      pts: rawSlots ? rawSlots[i] : sampleRawSpiralPolyline(rawGeom, S, E, sl.start, sl.end),
      isNow: sl.isNow,
      hoverTime: sl.hoverTime,
      hoverText: sl.hoverText,
    })),
    agentTrackMeta: {
      agents: agentTrack.agents,
      laneStep: agentTrack.laneStep,
      laneOffset: agentTrack.laneOffset,
      hasAntigravity: agentTrack.hasAntigravity,
    },
    agentArcs: agentArcs.map((arcData, i) => {
      const dr = -11.5 - laneStep * arcData.lane;
      return {
        meta: arcData,
        pts: rawAgentArcs ? rawAgentArcs[i] : sampleRawSpiralPolyline(rawGeom, S, E, arcData.start, arcData.end, dr),
        headRawPt: arcData.isLive ? rawGeom.pt(Math.min(arcData.end, Math.max(arcData.start, now)), dr) : null,
      };
    }),
    gameTrack: gameTrack.map((gm, i) => ({
      meta: gm,
      pts: rawGameTrack ? rawGameTrack[i] : sampleRawSpiralPolyline(rawGeom, S, E, gm.start, gm.end, laneOffset - 1.5),
    })),
    reviewTrack: {
      items: reviewTrackData.items,
      totalCards: reviewTrackData.totalCards,
      rounds: reviewTrackData.rounds,
      arcs: (reviewTrackData.arcs || []).map((rv) => ({
        meta: rv,
        pts: sampleRawSpiralPolyline(rawGeom, S, E, rv.start, rv.end, laneOffset - 6),
      })),
    },
    segments: cachedSegSeeds || [],
    labelAnchorSeeds,
    logs: logs.map((lg) => ({
      meta: lg,
      rawPt: rawGeom.pt(lg.start),
      z: initialWorkload ? initialWorkload.heightAt(lg.start, { maxZ }) + 2 : 0,
    })),
    pomoHistory: pomoHistory.map((ph, i) => ({
      meta: ph,
      pts: rawPomoHistory ? rawPomoHistory[i] : sampleRawSpiralPolyline(rawGeom, S, E, ph.start, ph.end, 11.5),
    })),
    pomoActive,
    handles: handles.map((hd) => ({ meta: hd, rawPt: rawGeom.pt(hd.t0) })),
    nowHand,
    center,
    ruler25d,
    peakZ,
    hullBaseSamples,
  };
}
