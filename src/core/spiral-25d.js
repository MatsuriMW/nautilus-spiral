import { computeSliceLightK, fmtLine, fmtPoly, fmtPt, smoothProfile25d } from "./projection-25d.js";

const DEFAULT_PITCH = 0.68;
const DEFAULT_MAX_Z = 44;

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
  const sa = Math.max(a, S);
  const sb = Math.min(b, E);
  if (sb <= sa) return null;
  const n = Math.max(1, Math.ceil((sb - sa) / 2));
  const pts = new Float64Array((n + 1) * 2);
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
  if (!pts || pts.length < 2) return null;
  let d = "";
  const isIdentity = sinY === 0 && cosY === 1 && zoom === 1;
  for (let i = 0; i < pts.length; i += 2) {
    const x = pts[i];
    const y = pts[i + 1];
    let px;
    let py;
    if (isIdentity) {
      px = x;
      py = c + (y - c) * pitch;
    } else {
      const dx = x - c;
      const dy = y - c;
      px = c + (dx * cosY - dy * sinY) * zoom;
      py = c + (dx * sinY + dy * cosY) * pitch * zoom;
    }
    d += (i ? " L " : "M ") + px.toFixed(2) + " " + py.toFixed(2);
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

function packSimplifiedRun({ ts, hs, botFrac, topFrac, geom, laneOffset, halfWidth, workload, maxZ }) {
  const nRaw = ts.length;
  const zBotRaw = new Float64Array(nRaw);
  const zTopRaw = new Float64Array(nRaw);
  for (let i = 0; i < nRaw; i++) {
    zBotRaw[i] = botFrac ? hs[i] * botFrac[i] : 0;
    zTopRaw[i] = topFrac ? hs[i] * topFrac[i] : hs[i];
  }
  const idx = simplifyProfileIndices(ts, zBotRaw, zTopRaw);
  const nPts = idx.length;
  const m = nPts - 1;
  const sTs = new Float64Array(nPts);
  const ox = new Float64Array(nPts);
  const oy = new Float64Array(nPts);
  const ix = new Float64Array(nPts);
  const iy = new Float64Array(nPts);
  const zBot = new Float64Array(nPts);
  const zTop = new Float64Array(nPts);
  let maxZ25d = 0;
  for (let k = 0; k < nPts; k++) {
    const src = idx[k];
    sTs[k] = ts[src];
    zBot[k] = zBotRaw[src];
    zTop[k] = zTopRaw[src];
    if (zTop[k] > maxZ25d) maxZ25d = zTop[k];
    const [oxv, oyv] = geom.pt(sTs[k], laneOffset + halfWidth);
    const [ixv, iyv] = geom.pt(sTs[k], laneOffset - halfWidth);
    ox[k] = oxv;
    oy[k] = oyv;
    ix[k] = ixv;
    iy[k] = iyv;
  }
  const moments = new Array(m);
  for (let i = 0; i < m; i++) {
    moments[i] = (zTop[i] > 0 || zTop[i + 1] > 0) && workload?.describeAt
      ? workload.describeAt((sTs[i] + sTs[i + 1]) / 2, { maxZ })
      : null;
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

  const runs = [];
  const flatRibbons = [];
  let maxZ25d = 0;

  if (extruded && stackRuns?.subRuns?.length && workload) {
    for (const run of stackRuns.subRuns) {
      const { u0, u1, fracAt, stackRank = 0, stackCount = 1 } = run;
      const m = Math.max(2, Math.min(120, Math.ceil((u1 - u0) / 3)));
      const nPts = m + 1;
      const ts = new Float64Array(nPts);
      const hs = new Float64Array(nPts);
      for (let i = 0; i <= m; i++) {
        ts[i] = u0 + ((u1 - u0) * i) / m;
        hs[i] = workload.heightAt(ts[i], { maxZ });
      }
      const smoothH = smoothProfile25d(hs);
      const botFrac = new Float64Array(nPts);
      const topFrac = new Float64Array(nPts);
      for (let i = 0; i < nPts; i++) {
        const f = fracAt(ts[i]);
        botFrac[i] = f.fracBot;
        topFrac[i] = f.fracTop;
      }
      const packed = packSimplifiedRun({
        ts, hs: smoothH, botFrac, topFrac, geom, laneOffset, halfWidth, workload, maxZ,
      });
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
  const ts = new Float64Array(nPts);
  const zs = new Float64Array(nPts);
  for (let i = 0; i <= m; i++) {
    const t = sa + ((sb - sa) * i) / m;
    ts[i] = t;
    zs[i] = !extruded || t > activeEnd + 1e-6 || !workload ? 0 : workload.heightAt(t, { maxZ });
  }
  const smoothZ = smoothProfile25d(zs);
  let hasExtrusion = false;
  for (let i = 0; i <= m; i++) {
    if (smoothZ[i] > 0) {
      hasExtrusion = true;
      break;
    }
  }
  if (!hasExtrusion) {
    flatRibbons.push(sampleFlatRibbonRaw(geom, sa, sb, laneOffset, halfWidth));
    return { runs, flatRibbons, maxZ25d: 0 };
  }

  const packed = packSimplifiedRun({
    ts, hs: smoothZ, botFrac: null, topFrac: null, geom, laneOffset, halfWidth, workload, maxZ,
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

/**
 * Project a cached yaw-invariant `skeleton` into back-to-front sortable 2.5D SVG slice descriptors.
 * Computes `cos(yaw)` and `sin(yaw)` once per frame.
 */
export function projectSpiral25dSlices(skeleton, { c = 160, pitch = DEFAULT_PITCH, yaw = 0, zoom = 1 } = {}) {
  if (!skeleton) return [];
  const safeYaw = Number.isFinite(yaw) ? yaw : 0;
  const safeZoom = Number.isFinite(zoom) ? zoom : 1;
  const cosY = Math.cos(safeYaw);
  const sinY = Math.sin(safeYaw);
  const isIdentity = !safeYaw && safeZoom === 1;
  const slices = [];

  for (const run of skeleton.runs || []) {
    const { m, ts, ox, oy, ix, iy, zBot, zTop, moments, stackRank, stackCount, hasStackMeta } = run;
    const nPts = m + 1;
    const ogx = new Float64Array(nPts);
    const ogy = new Float64Array(nPts);
    const igx = new Float64Array(nPts);
    const igy = new Float64Array(nPts);
    for (let i = 0; i < nPts; i++) {
      if (isIdentity) {
        ogx[i] = ox[i];
        ogy[i] = c + (oy[i] - c) * pitch;
        igx[i] = ix[i];
        igy[i] = c + (iy[i] - c) * pitch;
      } else {
        const odx = ox[i] - c;
        const ody = oy[i] - c;
        ogx[i] = c + (odx * cosY - ody * sinY) * safeZoom;
        ogy[i] = c + (odx * sinY + ody * cosY) * pitch * safeZoom;
        const idx = ix[i] - c;
        const idy = iy[i] - c;
        igx[i] = c + (idx * cosY - idy * sinY) * safeZoom;
        igy[i] = c + (idx * sinY + idy * cosY) * pitch * safeZoom;
      }
    }

    for (let i = 0; i < m; i++) {
      const zt0 = zTop[i];
      const zt1 = zTop[i + 1];
      const ogx0 = ogx[i], ogy0 = ogy[i], ogx1 = ogx[i + 1], ogy1 = ogy[i + 1];
      const igx0 = igx[i], igy0 = igy[i], igx1 = igx[i + 1], igy1 = igy[i + 1];
      if (!(zt0 > 0 || zt1 > 0)) {
        slices.push({
          flat: true,
          sortY: -1e6,
          start: ts[i],
          end: ts[i + 1],
          topD: fmtPoly(ogx0, ogy0, ogx1, ogy1, igx1, igy1, igx0, igy0),
          zBotAvg: 0,
          zAvg: 0,
          zMax: 0,
        });
        continue;
      }
      const zb0 = zBot[i];
      const zb1 = zBot[i + 1];
      const oby0 = ogy0 - zb0 * safeZoom;
      const oby1 = ogy1 - zb1 * safeZoom;
      const iby0 = igy0 - zb0 * safeZoom;
      const iby1 = igy1 - zb1 * safeZoom;
      const oty0 = ogy0 - zt0 * safeZoom;
      const oty1 = ogy1 - zt1 * safeZoom;
      const ity0 = igy0 - zt0 * safeZoom;
      const ity1 = igy1 - zt1 * safeZoom;
      const frontOuter = ogy0 + ogy1 >= igy0 + igy1;
      const lightK = +computeSliceLightK(ogx0, ogy0, ogx1, ogy1, igx0, igy0, igx1, igy1, frontOuter).toFixed(3);
      const slice = {
        flat: false,
        sortY: (ogy0 + ogy1 + igy0 + igy1) / 4,
        minX: Math.min(ogx0, ogx1, igx0, igx1),
        maxX: Math.max(ogx0, ogx1, igx0, igx1),
        minY: Math.min(oty0, oty1, ity0, ity1, oby0, oby1, iby0, iby1),
        maxY: Math.max(oty0, oty1, ity0, ity1, oby0, oby1, iby0, iby1),
        start: ts[i],
        end: ts[i + 1],
        frontOuter,
        lightK,
        topD: fmtPoly(ogx0, oty0, ogx1, oty1, igx1, ity1, igx0, ity0),
        wallOutD: frontOuter ? fmtPoly(ogx0, oby0, ogx1, oby1, ogx1, oty1, ogx0, oty0) : "",
        wallInD: frontOuter ? "" : fmtPoly(igx0, iby0, igx1, iby1, igx1, ity1, igx0, ity0),
        capStartD: i === 0 && (hasStackMeta ? (zt0 - zb0) > 0.1 : zt0 > 0)
          ? fmtPoly(ogx0, oby0, igx0, iby0, igx0, ity0, ogx0, oty0)
          : "",
        capEndD: i === m - 1 && (hasStackMeta ? (zt1 - zb1) > 0.1 : zt1 > 0)
          ? fmtPoly(ogx1, oby1, igx1, iby1, igx1, ity1, ogx1, oty1)
          : "",
        seamD: hasStackMeta && (zb0 > 0.5 || zb1 > 0.5)
          ? (frontOuter ? fmtLine(ogx0, oby0, ogx1, oby1) : fmtLine(igx0, iby0, igx1, iby1))
          : "",
        ridgeD: frontOuter ? fmtLine(ogx0, oty0, ogx1, oty1) : fmtLine(igx0, ity0, igx1, ity1),
        ridgeBackD: frontOuter ? fmtLine(igx0, ity0, igx1, ity1) : fmtLine(ogx0, oty0, ogx1, oty1),
        moment: moments[i] || null,
        zBotAvg: (zb0 + zb1) / 2,
        zAvg: (zt0 + zt1) / 2,
        zMax: Math.max(zt0, zt1),
      };
      if (hasStackMeta) {
        slice.stackRank = stackRank;
        slice.stackCount = stackCount;
      }
      slices.push(slice);
    }
  }

  for (const rb of skeleton.flatRibbons || []) {
    const nPts = rb.outX.length;
    let d = "M ";
    for (let i = 0; i < nPts; i++) {
      const x = rb.outX[i], y = rb.outY[i];
      const px = isIdentity ? x : c + ((x - c) * cosY - (y - c) * sinY) * safeZoom;
      const py = isIdentity ? c + (y - c) * pitch : c + ((x - c) * sinY + (y - c) * cosY) * pitch * safeZoom;
      d += (i ? " L " : "") + fmtPt(px, py);
    }
    for (let i = nPts - 1; i >= 0; i--) {
      const x = rb.inX[i], y = rb.inY[i];
      const px = isIdentity ? x : c + ((x - c) * cosY - (y - c) * sinY) * safeZoom;
      const py = isIdentity ? c + (y - c) * pitch : c + ((x - c) * sinY + (y - c) * cosY) * pitch * safeZoom;
      d += " L " + fmtPt(px, py);
    }
    d += " Z";
    slices.push({
      flat: true,
      sortY: -1e6,
      start: rb.start,
      end: rb.end,
      topD: d,
      zBotAvg: 0,
      zAvg: 0,
      zMax: 0,
    });
  }

  return slices;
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
  const proj = { c: mesh.c, pitch: mesh.pitch, cosY, sinY, zoom: 1 };

  const tracks = {
    mainPath: projectRawPolylineToPath(mesh.tracks.main, proj),
    offBeforePath: projectRawPolylineToPath(mesh.tracks.offBefore, proj),
    offAfterPath: projectRawPolylineToPath(mesh.tracks.offAfter, proj),
  };

  const ticks = mesh.ticks.map((tk) => {
    const [x, y] = projectRawPoint25d(tk.rawPt[0], tk.rawPt[1], 0, proj);
    let notch = null;
    if (tk.rawNotch) {
      const [x1, y1] = projectRawPoint25d(tk.rawNotch[0], tk.rawNotch[1], 0, proj);
      const [x2, y2] = projectRawPoint25d(tk.rawNotch[2], tk.rawNotch[3], 0, proj);
      notch = { x1: +x1.toFixed(2), y1: +y1.toFixed(2), x2: +x2.toFixed(2), y2: +y2.toFixed(2) };
    }
    return { hour: tk.hour, displayHour: tk.displayHour, minute: tk.minute, x, y, notch, delayMs: tk.delayMs };
  });

  const gaps = mesh.gaps.map((g) => {
    const d = projectRawPolylineToPath(g.pts, proj);
    return d ? { start: g.start, end: g.end, d, hoverTime: g.hoverTime, hoverText: g.hoverText } : null;
  }).filter(Boolean);

  const slots = mesh.slots.map((sl) => {
    const d = projectRawPolylineToPath(sl.pts, proj);
    return d ? { start: sl.start, end: sl.end, d, isNow: sl.isNow, hoverTime: sl.hoverTime, hoverText: sl.hoverText } : null;
  }).filter(Boolean);

  const agentArcs = mesh.agentArcs.map((a) => {
    const d = projectRawPolylineToPath(a.pts, proj) || a.meta.d;
    const hr = a.headRawPt ? projectRawPoint25d(a.headRawPt[0], a.headRawPt[1], 0, proj) : null;
    return { ...a.meta, d, headPt: hr ? { x: +hr[0].toFixed(2), y: +hr[1].toFixed(2) } : null };
  });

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

  const segments = mesh.segments.map((seed) => ({
    ...seed.staticSeg,
    d: projectRawPolylineToPath(seed.pts, proj) || seed.staticSeg.d,
    slices25d: projectSpiral25dSlices(seed.skeleton, { c: mesh.c, pitch: mesh.pitch, yaw, zoom: 1 }),
  }));

  const labelCandidates = mesh.labelAnchorSeeds
    ? mesh.labelAnchorSeeds.map((seed) => {
      const [ax, ay] = projectRawPoint25d(seed.rawAx, seed.rawAy, seed.anchorZ, proj);
      return { ...seed.candObj, midAngle: seed.midAngle0 + yaw, anchorX: ax, anchorY: ay };
    })
    : [];

  const logs = mesh.logs.map((lg) => {
    const [x, y] = projectRawPoint25d(lg.rawPt[0], lg.rawPt[1], lg.z, proj);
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
      nowDot: nowDotPt ? { cx: +nowDotPt[0].toFixed(2), cy: +nowDotPt[1].toFixed(2) } : null,
      endDot: endDotPt ? { cx: endDotPt[0], cy: endDotPt[1] } : null,
    };
  }

  const handles = mesh.handles.map((hd) => {
    const [x, y] = projectRawPoint25d(hd.rawPt[0], hd.rawPt[1], 0, proj);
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
      x1: +x1.toFixed(2),
      y1: +y1.toFixed(2),
      x2: +x2.toFixed(2),
      y2: +y2.toFixed(2),
      baseX: +bx.toFixed(2),
      baseY: +by.toFixed(2),
      px: +tx.toFixed(2),
      py: +ty.toFixed(2),
      trailD: "",
    };
  }

  const hullPts = projectHull25dPoints(mesh.hullBaseSamples, {
    c: mesh.c,
    pitch: mesh.pitch,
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
  ticks,
  gaps,
  slots,
  agentTrack,
  agentArcs,
  laneStep,
  laneOffset,
  gameTrack,
  reviewTrackData,
  cachedSegSeeds,
  labelAnchorSeeds,
  logs,
  pomoHistory,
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
    tracks: {
      main: tracks.mainPath ? sampleRawSpiralPolyline(rawGeom, S, E, S1, E1) : null,
      offBefore: S1 > S ? sampleRawSpiralPolyline(rawGeom, S, E, S, S1) : null,
      offAfter: E1 < E ? sampleRawSpiralPolyline(rawGeom, S, E, E1, E) : null,
    },
    ticks: ticks.map((tk) => ({
      ...tk,
      rawPt: rawGeom.pt(tk.minute, 18.5),
      rawNotch: tk.notch ? [...rawGeom.pt(tk.minute, -8.5), ...rawGeom.pt(tk.minute, 8.5)] : null,
    })),
    gaps: gaps.map((g) => ({
      start: g.start,
      end: g.end,
      pts: sampleRawSpiralPolyline(rawGeom, S, E, g.start, g.end),
      hoverTime: g.hoverTime,
      hoverText: g.hoverText,
    })),
    slots: slots.map((sl) => ({
      start: sl.start,
      end: sl.end,
      pts: sampleRawSpiralPolyline(rawGeom, S, E, sl.start, sl.end),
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
    agentArcs: agentArcs.map((arcData) => {
      const dr = -11.5 - laneStep * arcData.lane;
      return {
        meta: arcData,
        pts: sampleRawSpiralPolyline(rawGeom, S, E, arcData.start, arcData.end, dr),
        headRawPt: arcData.isLive ? rawGeom.pt(Math.min(arcData.end, Math.max(arcData.start, now)), dr) : null,
      };
    }),
    gameTrack: gameTrack.map((gm) => ({
      meta: gm,
      pts: sampleRawSpiralPolyline(rawGeom, S, E, gm.start, gm.end, laneOffset - 1.5),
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
    pomoHistory: pomoHistory.map((ph) => ({
      meta: ph,
      pts: sampleRawSpiralPolyline(rawGeom, S, E, ph.start, ph.end, 11.5),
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
