import { OVERVIEW_KIND_MAP, dayAiProjectList, dayVisibleAiPts, dayVisibleAiTasks } from "./overview.js";
import { CYCLE_OUTER_ARC_RANGE, buildCycleDualTrackTicks } from "./cycle-dual-track.js";
import { getDaySearchMatch } from "./overview-search-distribution.js";
import { clamp, sampleCircleXY } from "./projection-25d.js";
import {
  DIAL_3D_CENTER,
  OVERVIEW_25D_MAX_Z_ISO,
  OVERVIEW_25D_PITCH_HIGH,
  OVERVIEW_25D_PITCH_ISO,
  OVERVIEW_25D_REF_PEAK,
  gridSubdivideMins,
  sampleBins96,
  smooth96Bins,
} from "./overview-3d.js";
import { unionMin, unionSegs } from "./time.js";

export const CYCLE_25D_R0 = 248;
export const CYCLE_25D_R1 = 112;
export const CYCLE_25D_TRACK = 30;

/**
 * Convert normalized 2-turn cycle progress `f` in `[0, 1]` and radial offset `off` into origin-centered `(x, y)`.
 * Matches `cycleSpiralPoint(320, 320, 248, 112, f, off)` translated to the turntable center.
 * @param {number} f
 * @param {number} [off]
 * @param {number} [r0]
 * @param {number} [r1]
 * @returns {[number, number]}
 */
export function cycleSpiralXY(f, off = 0, r0 = CYCLE_25D_R0, r1 = CYCLE_25D_R1) {
  const r = r0 - f * (r0 - r1) + off;
  const a = f * 4 * Math.PI - Math.PI / 2;
  return [r * Math.cos(a), r * Math.sin(a)];
}

function sampleSpiralRibbon(f1, f2, offIn, offOut, steps) {
  const n = Math.max(1, steps);
  const outX = new Float64Array(n + 1);
  const outY = new Float64Array(n + 1);
  const inX = new Float64Array(n + 1);
  const inY = new Float64Array(n + 1);
  const rSpan = CYCLE_25D_R0 - CYCLE_25D_R1;
  const fSpan = f2 - f1;
  for (let i = 0; i <= n; i++) {
    const f = f1 + (fSpan * i) / n;
    const r = CYCLE_25D_R0 - f * rSpan;
    const a = f * 4 * Math.PI - Math.PI / 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const rOut = r + offOut;
    const rIn = r + offIn;
    outX[i] = rOut * cosA;
    outY[i] = rOut * sinA;
    inX[i] = rIn * cosA;
    inY[i] = rIn * sinA;
  }
  return { outX, outY, inX, inY };
}

function sampleSpiralCurvePts(f1, f2, off, steps) {
  const n = Math.max(1, steps);
  const pts = new Float64Array((n + 1) * 2);
  for (let i = 0; i <= n; i++) {
    const [x, y] = cycleSpiralXY(f1 + ((f2 - f1) * i) / n, off);
    pts[i * 2] = x;
    pts[i * 2 + 1] = y;
  }
  return pts;
}

function addSpan96(arr, m1, m2, val) {
  if (!(m2 > m1) || !(val > 0)) return;
  const b0 = Math.floor(m1 / 15);
  const b1 = Math.max(b0, Math.floor((m2 - 1e-4) / 15));
  const lim = Math.min(b1, b0 + 95);
  for (let b = b0; b <= lim; b++) arr[((b % 96) + 96) % 96] += val;
}

/**
 * Pick the cycle day slot under ground-plane coordinates `(gx, gy)` with zero angular dead zone.
 * @param {number} gx
 * @param {number} gy
 * @param {{ period?: { len?: number }, slotRails?: Array<{ k: number, dayIdx: number, tip: string }> } | null} mesh
 * @returns {{ dayIdx: number, tip: string, unitIdx: number } | null}
 */
export function pickCycleGround(gx, gy, mesh) {
  const len = mesh?.period?.len;
  const rails = mesh?.slotRails;
  if (!len || !Array.isArray(rails) || !rails.length || !Number.isFinite(gx) || !Number.isFinite(gy)) return null;
  const r = Math.hypot(gx, gy);
  const twoPi = Math.PI * 2;
  const ang = ((Math.atan2(gy, gx) + Math.PI / 2) % twoPi + twoPi) % twoPi;
  const turnFrac = ang / twoPi;
  const tol = CYCLE_25D_TRACK / 2 + 5;
  let bestF = null;
  let bestDist = Infinity;
  for (const f of [turnFrac * 0.5, 0.5 + turnFrac * 0.5]) {
    const rExp = CYCLE_25D_R0 - f * (CYCLE_25D_R0 - CYCLE_25D_R1);
    const dist = Math.abs(r - rExp);
    if (dist <= tol && dist < bestDist) {
      bestDist = dist;
      bestF = f;
    }
  }
  if (bestF == null) return null;
  const slotK = clamp(Math.floor(bestF * len), 0, len - 1);
  const sr = rails.find((item) => item.k === slotK);
  return sr ? { dayIdx: sr.dayIdx, tip: sr.tip, unitIdx: sr.k } : null;
}

/**
 * Build a yaw-invariant 2.5D cycle relief mesh (`week` / `month` / `quarter` / `year`)
 * sharing `runs`, `flatRibbons`, `dots`, and `ruler` formats with the Overview 2.5D relief dial renderer.
 * @param {Record<string, any>} period
 * @param {Record<string, any>} [opts]
 */
export function buildCycleReliefMesh(period, opts = {}) {
  const {
    filter = "all",
    aiProjFilter = null,
    aiProjPal = null,
    showAi = false,
    ds = 420,
    focusDayIdx = -1,
    anomalies = new Map(),
    meta = null,
    searchResult = null,
    angle = "iso",
    refPeak = OVERVIEW_25D_REF_PEAK,
    formatDayTip = () => "",
    formatSegTip = () => "",
    formatAiTip = () => "",
    formatPtTip = () => "",
    formatTickLabel = () => null,
    formatRulerVal = (v) => String(Math.round(v)),
  } = opts;

  const isHigh = angle === "high";
  const pitch = isHigh ? OVERVIEW_25D_PITCH_HIGH : OVERVIEW_25D_PITCH_ISO;
  const maxZ = Number.isFinite(opts.maxZ) ? opts.maxZ : OVERVIEW_25D_MAX_Z_ISO;
  const { len = 7, slots = [], missingSpans = [], title = "", sub = "", cycle = "week" } = period || {};
  const fine = cycle === "week";
  const halfT = CYCLE_25D_TRACK / 2;
  const frac = (k, m = ds) => clamp((k + (m - ds) / 1440) / Math.max(1, len), 0, 1);

  const segOn = (k) => filter === "all" || filter === k;
  const ptOn = (p) => filter === "all" || filter === "done" || (p.k === "mainDone" && filter === "main");

  // 1. Track ribbon, missing-day hatch spans, ticks, outer labels, slot highlight rails
  const trackRibbon = sampleSpiralRibbon(0, 1, -halfT, halfT, 144);
  const missingRibbons = [];
  for (const [a, b] of missingSpans) {
    const fa = frac(a);
    const fb = frac(b);
    if (!(fb > fa)) continue;
    const rib = sampleSpiralRibbon(fa, fb, -halfT, halfT, Math.max(2, Math.ceil((fb - fa) * 144)));
    const hatchLines = [];
    for (let h = fa; h < fb; h += 0.008) {
      const h0 = Math.max(fa, h);
      const h1 = Math.min(fb, h + 0.005);
      const [x1, y1] = cycleSpiralXY(h0, -halfT + 1.5);
      const [x2, y2] = cycleSpiralXY(h1, halfT - 1.5);
      hatchLines.push([x1, y1, x2, y2]);
    }
    missingRibbons.push({ ...rib, hatchLines });
  }

  const ticks = [];
  const labels = [];
  const pushTick = (f, strong) => {
    const [x1, y1] = cycleSpiralXY(f, -halfT);
    const [x2, y2] = cycleSpiralXY(f, halfT + (strong ? 6 : 0));
    ticks.push({ x1, y1, x2, y2, strong: Boolean(strong) });
  };
  for (const sl of slots) {
    if (cycle === "week") pushTick(frac(sl.k), true);
    else if (cycle === "month") pushTick(frac(sl.k), sl.wd === 0);
    else if (cycle === "quarter") {
      if (sl.dom === 1) pushTick(frac(sl.k), true);
      else if (sl.wd === 0) pushTick(frac(sl.k), false);
    } else if (sl.dom === 1) pushTick(frac(sl.k), true);

    const lbl = formatTickLabel(sl, cycle);
    if (lbl && lbl.text) {
      const [lx, ly] = cycleSpiralXY(clamp(lbl.f, 0, 1), halfT + 16);
      labels.push({
        x: lx,
        y: ly,
        text: lbl.text,
        size: lbl.size || "md",
        weekend: Boolean(lbl.weekend),
      });
    }
  }

  const slotRails = [];
  const hitCount = cycle === "week" ? 4 : cycle === "month" ? 2 : 1;
  for (const sl of slots) {
    if (!sl.d) continue;
    const f0 = frac(sl.k);
    const f1 = frac(sl.k + 1);
    const steps = Math.max(2, Math.ceil((f1 - f0) * 160));
    const hitPts = [];
    for (let h = 0; h < hitCount; h++) {
      hitPts.push(cycleSpiralXY(f0 + ((f1 - f0) * (h + 0.5)) / hitCount, 0));
    }
    slotRails.push({
      k: sl.k,
      dayIdx: sl.d.i,
      isAnomaly: anomalies.has(sl.d.i),
      isFocus: sl.d.i === focusDayIdx,
      outerPts: sampleSpiralCurvePts(f0, f1, halfT + 1.5, steps),
      innerPts: sampleSpiralCurvePts(f0, f1, -halfT - 1.5, steps),
      hitPts,
      tip: formatDayTip(sl.d, sl),
    });
  }

  // 2. Extruded 2.5D prism runs, flat ribbons, completion dots & elevation ruler
  const runs = [];
  const flatRibbons = [];
  const dots = [];
  let innerTicks = [];
  let peakZ = 0;
  let ruler;
  const rulerY0 = +(DIAL_3D_CENTER + (CYCLE_25D_R0 - 10) * pitch).toFixed(2);
  const srActive = Boolean(searchResult?.active);

  if (fine) {
    const rawSlots = slots.map((sl) => {
      const hBins = new Float64Array(96);
      const aBins = new Float64Array(96);
      const d = sl.d;
      if (!d) return { hBins, aBins };
      for (const sg of d.segs || []) {
        if (sg.k !== "game" && segOn(sg.k)) addSpan96(hBins, sg.a, sg.b, sg.k === "main" ? 1.25 : 1.0);
      }
      if (filter !== "ai") {
        for (const p of d.pts || []) {
          if (!ptOn(p)) continue;
          const bc = ((Math.floor(p.t / 15) % 96) + 96) % 96;
          hBins[bc] += 0.55;
          hBins[(bc + 95) % 96] += 0.3;
          hBins[(bc + 1) % 96] += 0.3;
        }
      }
      if (showAi) {
        const aiList = Array.isArray(d.aiProj) && d.aiProj.length ? d.aiProj : (d.ai || []).map(([a, b]) => ({ a, b, p: "" }));
        const aiWeight = filter === "ai" ? 1.0 : 0.85;
        for (const sg of [...aiList, ...(d.aiTasks || [])]) {
          if (aiProjPal && !aiProjPal.matches(sg.p, aiProjFilter)) continue;
          addSpan96(aBins, sg.a, Math.max(sg.b, sg.a + 10), aiWeight);
        }
      }
      return { hBins: smooth96Bins(hBins), aBins: smooth96Bins(aBins) };
    });

    let maxRaw = 0;
    for (const { hBins, aBins } of rawSlots) {
      for (let i = 0; i < 96; i++) {
        const tot = hBins[i] + aBins[i];
        if (tot > maxRaw) maxRaw = tot;
      }
    }
    const scalePeak = maxRaw <= refPeak ? refPeak : refPeak + (maxRaw - refPeak) * 0.75;
    const heightForLoad = (load) => (load > 0.001 ? Math.max(5, Math.min(maxZ, maxZ * ((load / scalePeak) ** 0.82))) : 0);
    const heightPartsAt = (slotIdx, m) => {
      const pair = rawSlots[slotIdx];
      if (!pair) return { zH: 0, zT: 0 };
      const h = sampleBins96(pair.hBins, m), a = sampleBins96(pair.aBins, m), tot = h + a;
      const zT = heightForLoad(tot);
      return { zH: tot > 0.001 ? zT * (h / tot) : 0, zT };
    };
    const heightAt = (slotIdx, m) => heightPartsAt(slotIdx, m).zT;

    const sampleFineRun = (slotIdx, k, dayIdx, offIn, offOut, m1, m2, colorKey, extra = {}) => {
      const mins = gridSubdivideMins(m1, Math.max(m2, m1 + 6), 15);
      if (mins.length < 2) return;
      const nPts = mins.length;
      const ox = new Float64Array(nPts);
      const oy = new Float64Array(nPts);
      const ix = new Float64Array(nPts);
      const iy = new Float64Array(nPts);
      const zBot = new Float64Array(nPts);
      const zTop = new Float64Array(nPts);
      const offMid = (offIn + offOut) * 0.5;
      for (let i = 0; i < nPts; i++) {
        const m = mins[i];
        const f = frac(k, m);
        const [oxv, oyv] = cycleSpiralXY(f, offOut);
        const [ixv, iyv] = cycleSpiralXY(f, offIn);
        ox[i] = oxv; oy[i] = oyv;
        ix[i] = ixv; iy[i] = iyv;
        const { zH, zT } = heightPartsAt(slotIdx, m);
        zBot[i] = extra.layer === "aiStack" ? zH : 0;
        zTop[i] = extra.layer === "human" ? zH : zT;
        if (zTop[i] > peakZ) peakZ = zTop[i];
      }
      const hitPts = [];
      const hitStep = Math.max(1, Math.floor(nPts / 8));
      for (let i = 0; i < nPts; i += hitStep) {
        const [hx, hy] = cycleSpiralXY(frac(k, mins[i]), offMid);
        hitPts.push([hx, hy, zTop[i]]);
      }
      const midIdx = Math.floor(nPts / 2);
      if (midIdx % hitStep !== 0) {
        const [mx, my] = cycleSpiralXY(frac(k, mins[midIdx]), offMid);
        hitPts.push([mx, my, zTop[midIdx]]);
      }
      if ((nPts - 1) % hitStep !== 0) {
        const [ex, ey] = cycleSpiralXY(frac(k, mins[nPts - 1]), offMid);
        hitPts.push([ex, ey, zTop[nPts - 1]]);
      }
      runs.push({
        unitIdx: slotIdx, dayIdx, colorKey,
        projRank: extra.projRank ?? -1, projIsOther: Boolean(extra.projIsOther),
        alphaScale: extra.alphaScale ?? 1, dimmed: Boolean(extra.dimmed),
        m: nPts - 1, ox, oy, ix, iy, zBot, zTop, tip: extra.tip || "",
        hitPts,
      });
    };

    const sampleFineFlat = (slotIdx, k, dayIdx, offIn, offOut, m1, m2, colorKey, extra = {}) => {
      const endM = Math.max(m2, m1 + 6);
      const steps = Math.max(2, Math.min(20, Math.ceil((endM - m1) / 14)));
      const rib = sampleSpiralRibbon(frac(k, m1), frac(k, endM), offIn, offOut, steps);
      const [mx, my] = cycleSpiralXY(frac(k, (m1 + endM) * 0.5), (offIn + offOut) * 0.5);
      flatRibbons.push({
        unitIdx: slotIdx,
        dayIdx,
        colorKey,
        dimmed: Boolean(extra.dimmed),
        isGame: Boolean(extra.isGame),
        alphaScale: extra.alphaScale ?? 1,
        ...rib,
        tip: extra.tip || "",
        hitPt: [mx, my, 0],
      });
    };

    slots.forEach((sl, slotIdx) => {
      const d = sl.d;
      if (!d) return;
      const dm = srActive ? getDaySearchMatch(searchResult, d.i) : null;
      const stackHuman = showAi && filter !== "ai";
      (d.segs || []).forEach((sg, sIdx) => {
        const isOn = segOn(sg.k);
        const searchDim = Boolean(srActive && !dm?.segMask?.[sIdx]);
        const tip = formatSegTip(d, sg);
        if (sg.k === "game" || !isOn) {
          sampleFineFlat(slotIdx, sl.k, d.i, -12, 12, sg.a, sg.b, sg.k, { isGame: sg.k === "game", dimmed: !isOn || searchDim, tip });
        } else {
          sampleFineRun(slotIdx, sl.k, d.i, -12, 12, sg.a, sg.b, sg.k, { layer: stackHuman ? "human" : "total", dimmed: searchDim, tip });
        }
      });
      if (showAi) {
        const aiList = dayAiProjectList(d);
        const aiTaskList = dayVisibleAiTasks(d);
        if (filter === "ai") {
          for (const [arr, isTask, rw, mask] of [[aiList, false, 9, dm?.aiProjMask], [aiTaskList, true, 10.5, dm?.aiTaskMask]]) {
            arr.forEach((sg, aIdx) => {
              const info = aiProjPal ? aiProjPal.resolve(sg.p) : { rank: -1, isOther: false, label: "" };
              const matched = aiProjPal ? aiProjPal.matches(sg.p, aiProjFilter) : true;
              const searchDim = Boolean(srActive && !mask?.[aIdx]);
              const tip = formatAiTip(d, sg, info, isTask);
              if (matched) sampleFineRun(slotIdx, sl.k, d.i, -rw, rw, sg.a, sg.b, "ai", { projRank: info.rank, projIsOther: info.isOther, dimmed: searchDim, tip });
              else sampleFineFlat(slotIdx, sl.k, d.i, -rw, rw, sg.a, sg.b, "ai", { dimmed: true, tip });
            });
          }
        } else {
          const aiSrc = Array.isArray(d.aiSegs) && d.aiSegs.length
            ? d.aiSegs.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiSegMask?.[idx]) }))
            : aiList.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiProjMask?.[idx]) }));
          const aiTagged = [
            ...aiSrc,
            ...aiTaskList.map((sg, idx) => ({ sg, hit: !srActive || Boolean(dm?.aiTaskMask?.[idx]) })),
          ].filter(({ sg }) => !aiProjPal || aiProjPal.matches(sg.p, aiProjFilter));
          const fInfo = aiProjPal && aiProjFilter ? aiProjPal.resolve(aiProjFilter === "__other__" ? "" : aiProjFilter) : null;
          const emitAiFine = (group, isDim) => {
            if (!group.length) return;
            const mergedAi = unionSegs(group.map((sg) => [sg.a, Math.max(sg.b, sg.a + 8)]));
            for (const [a, b] of mergedAi) {
              const labels = fInfo
                ? [fInfo.label]
                : (aiProjPal ? [...new Set(group.filter((s) => s.b > a && s.a < b).map((s) => aiProjPal.resolve(s.p).label).filter(Boolean))] : []);
              sampleFineRun(slotIdx, sl.k, d.i, -11.5, 11.5, a, b, "ai", {
                layer: "aiStack",
                dimmed: isDim,
                projRank: fInfo ? fInfo.rank : -1,
                projIsOther: fInfo ? fInfo.isOther : false,
                tip: formatAiTip(d, { a, b, l: "" }, { label: labels.slice(0, 2).join(" / ") }, false),
              });
            }
          };
          if (srActive) {
            emitAiFine(aiTagged.filter((x) => !x.hit).map((x) => x.sg), true);
            emitAiFine(aiTagged.filter((x) => x.hit).map((x) => x.sg), false);
          } else {
            emitAiFine(aiTagged.map((x) => x.sg), false);
          }
        }
        const aiDotOff = filter === "ai" ? 0 : -19.25;
        dayVisibleAiPts(d).forEach((p, pIdx) => {
          const info = aiProjPal ? aiProjPal.resolve(p.p) : { rank: -1, isOther: false };
          const matched = aiProjPal ? aiProjPal.matches(p.p, aiProjFilter) : true;
          const searchDim = Boolean(srActive && !dm?.aiPtMask?.[pIdx]);
          const [px, py] = cycleSpiralXY(frac(sl.k, p.t), aiDotOff);
          dots.push({
            unitIdx: slotIdx, dayIdx: d.i, colorKey: "ai", projRank: info.rank, projIsOther: info.isOther,
            x: px, y: py, z: heightAt(slotIdx, p.t) + 1.5, radius: 2.0, dimmed: !matched || searchDim, tip: "",
          });
        });
      }
      (d.pts || []).forEach((p, pIdx) => {
        const isMain = p.k === "mainDone";
        const searchDim = Boolean(srActive && !dm?.ptMask?.[pIdx]);
        const [px, py] = cycleSpiralXY(frac(sl.k, p.t), 0);
        dots.push({
          unitIdx: slotIdx,
          dayIdx: d.i,
          colorKey: isMain ? "main" : "plan",
          projRank: -1,
          projIsOther: false,
          x: px,
          y: py,
          z: heightAt(slotIdx, p.t) + 3,
          radius: isMain ? 4.4 : 2.5,
          dimmed: !ptOn(p) || searchDim,
          tip: formatPtTip(d, p, isMain),
        });
      });
    });

    ruler = {
      x: 20,
      y0: rulerY0,
      mode: "load",
      ticks: [1, 2, 3].map((mult) => ({ mult, label: `${mult}×`, baseZ: +heightForLoad(mult).toFixed(2) })),
    };
  } else {
    const metricVal = (d) => {
      if (filter === "all") return d.vol;
      if (filter === "ai") return d.aiMin;
      if (filter === "done") return d.doneN * 15;
      if (filter === "main") {
        return d.mainDone * 60 + unionMin((d.segs || []).filter((x) => x.k === "main").map((x) => [x.a, x.b]));
      }
      return unionMin((d.segs || []).filter((x) => x.k === filter).map((x) => [x.a, x.b]));
    };
    const slotTotals = slots.map((sl) => {
      const d = sl.d;
      if (!d) return { vH: 0, vA: 0, vTot: 0 };
      if (filter === "ai") return { vH: 0, vA: d.aiMin || 0, vTot: d.aiMin || 0 };
      const vH = metricVal(d);
      const vA = showAi ? (d.aiMin || 0) : 0;
      return { vH, vA, vTot: vH + vA };
    });
    const vmax = Math.max(30, ...slotTotals.map((s) => s.vTot));
    const heatKey = filter === "ai" ? "ai" : (OVERVIEW_KIND_MAP[filter] ? filter : "plan");
    const padF = Math.min(0.0008, 0.08 / Math.max(1, len));
    const stepsPerDay = cycle === "month" ? 4 : cycle === "quarter" ? 2 : 1;

    const pushCoarseRun = (slotIdx, dayIdx, fa, fb, z0, z1, colorKey, tip, dimmed = false) => {
      const rib = sampleSpiralRibbon(fa, fb, CYCLE_OUTER_ARC_RANGE.offIn, CYCLE_OUTER_ARC_RANGE.offOut, stepsPerDay);
      const zBot = new Float64Array(stepsPerDay + 1).fill(z0);
      const zTop = new Float64Array(stepsPerDay + 1).fill(z1);
      const [mx, my] = cycleSpiralXY((fa + fb) * 0.5, CYCLE_OUTER_ARC_RANGE.centerOff);
      runs.push({
        unitIdx: slotIdx, dayIdx, colorKey, projRank: -1, projIsOther: false,
        alphaScale: 1, dimmed: Boolean(dimmed), m: stepsPerDay,
        ox: rib.outX, oy: rib.outY, ix: rib.inX, iy: rib.inY, zBot, zTop, tip,
        hitPts: [[mx, my, z1]],
      });
    };

    slots.forEach((sl, slotIdx) => {
      const d = sl.d;
      if (!d) return;
      const dm = srActive ? getDaySearchMatch(searchResult, d.i) : null;
      const slotDimmed = Boolean(srActive && !dm?.matched);
      const { vH, vA, vTot } = slotTotals[slotIdx];
      const f0 = frac(sl.k);
      const f1 = frac(sl.k + 1);
      let zTotal = 0;

      if (vTot > 0) {
        const fa = clamp(f0 + padF, 0, 1);
        const fb = clamp(f1 - padF, 0, 1);
        if (fb > fa) {
          zTotal = Math.max(4, maxZ * Math.sqrt(vTot / vmax));
          if (zTotal > peakZ) peakZ = zTotal;
          const tip = formatDayTip(d, sl);
          if (filter === "ai") {
            pushCoarseRun(slotIdx, d.i, fa, fb, 0, zTotal, "ai", tip, slotDimmed);
          } else if (vH > 0 && vA > 0) {
            const zHuman = clamp(zTotal * (vH / vTot), 2.5, Math.max(2.5, zTotal - 2.5));
            pushCoarseRun(slotIdx, d.i, fa, fb, 0, zHuman, heatKey, tip, slotDimmed);
            pushCoarseRun(slotIdx, d.i, fa, fb, zHuman, zTotal, "ai", tip, slotDimmed);
          } else if (vH > 0) {
            pushCoarseRun(slotIdx, d.i, fa, fb, 0, zTotal, heatKey, tip, slotDimmed);
          } else {
            pushCoarseRun(slotIdx, d.i, fa, fb, 0, zTotal, "ai", tip, slotDimmed);
          }
        }
      }

      if (d.mainDone && (filter === "all" || filter === "main")) {
        const [px, py] = cycleSpiralXY(frac(sl.k + 0.5), CYCLE_OUTER_ARC_RANGE.centerOff);
        dots.push({
          unitIdx: slotIdx, dayIdx: d.i, colorKey: "main", projRank: -1, projIsOther: false,
          x: px, y: py, z: zTotal + 3.5, radius: 3.4, dimmed: slotDimmed, tip: formatDayTip(d, sl),
        });
      }
    });

    innerTicks = buildCycleDualTrackTicks(period, {
      meta,
      searchResult,
      r0: CYCLE_25D_R0,
      r1: CYCLE_25D_R1,
      center: 0,
    }).ticks;

    ruler = {
      x: 20,
      y0: rulerY0,
      mode: "volume",
      ticks: [0.25, 0.5, 1.0].map((ratio) => ({
        mult: ratio,
        label: formatRulerVal(vmax * ratio, filter),
        baseZ: +Math.max(4, maxZ * Math.sqrt(ratio)).toFixed(2),
      })),
    };
  }

  return {
    kind: "cycle",
    cycle,
    period,
    angle: isHigh ? "high" : "iso",
    pitch,
    maxZ,
    peakZ,
    rOuter: CYCLE_25D_R0 + halfT,
    trackRibbon,
    missingRibbons,
    ticks,
    innerTicks,
    labels,
    slotRails,
    knobs: [cycleSpiralXY(0, 0), cycleSpiralXY(1, 0)],
    hullBaseSamples: sampleCircleXY(CYCLE_25D_R0 + halfT + 18, 36),
    runs,
    flatRibbons,
    dots,
    ruler,
    centerMeta: { title, sub },
  };
}
