import { t } from "../i18n/index.js";
import { aiAgentColor, aiAgentName } from "./ai-core.js";
import { AI_AGENTS } from "./constants.js";
import {
  AI_PROJ_MAX_TOP,
  AI_PROJ_OTHER_KEY,
  buildAiProjectPalette,
  extractAiProjectName,
  normalizeAiProjectName,
} from "./overview.js";
import { unionMin } from "./time.js";

export const STREAM_SKINS = Object.freeze(["galaxy", "ink"]);
export const STREAM_FACETS = Object.freeze(["projects", "models", "agents", "energy"]);
export const STREAM_BASELINES = Object.freeze(["wiggle", "percent", "stacked"]);
export const STREAM_GALAXY_PALETTE = Object.freeze([
  "#f39b6d",
  "#4fd8cb",
  "#6aa9ff",
  "#b88cff",
  "#f2c15a",
  "#ec7aa8",
]);
export const STREAM_GALAXY_OTHER = "#92a2b8";

const ENERGY_SPECS = Object.freeze([
  Object.freeze({ key: "main", labelKey: "overview.kind_main", tokenVar: "--naut-main", galaxyColor: "#ff8c69" }),
  Object.freeze({ key: "plan", labelKey: "overview.kind_plan", tokenVar: "--naut-kw-done", galaxyColor: "#52e3a8" }),
  Object.freeze({ key: "unplan", labelKey: "overview.kind_unplan", tokenVar: "--naut-done", galaxyColor: "#4dd4cc" }),
  Object.freeze({ key: "event", labelKey: "overview.kind_event", tokenVar: "--naut-event", galaxyColor: "#f5c256" }),
  Object.freeze({ key: "game", labelKey: "overview.kind_game", tokenVar: "--naut-game", galaxyColor: "#d978c4" }),
  Object.freeze({ key: "ai", labelKey: "overview.kind_ai", tokenVar: "--naut-ai", galaxyColor: "#f59e6c" }),
]);

const BUILTIN_AGENT_GALAXY = Object.freeze({
  claude: "#f6976a",
  antigravity: "#46e2bd",
  codex: "#80a6ff",
  dsh: "#6d88ff",
  workbuddy: "#5be39d",
});

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const capWord = (w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : "");

/**
 * Normalize raw AI model identifiers into compact, readable display names.
 * @param {string} [raw]
 * @returns {string}
 */
export function normalizeStreamModelName(raw = "") {
  let s = String(raw || "").trim();
  if (!s) return "";
  s = s.replace(/^(?:claude|anthropic|openai|google|deepseek|xai|moonshot|zhipu|qwen|alibaba|openrouter)\//i, "").trim();
  s = s.replace(/-\d{8}$/, "");

  const claudeM = /^claude-([a-z]+)-(\d+)(?:-(\d+))?/i.exec(s);
  if (claudeM) {
    const fam = capWord(claudeM[1]);
    return claudeM[3] ? `${fam} ${claudeM[2]}.${claudeM[3]}` : `${fam} ${claudeM[2]}`;
  }
  const claudeOldM = /^claude-(\d+)(?:[-.](\d+))?-([a-z]+)/i.exec(s);
  if (claudeOldM) {
    const fam = capWord(claudeOldM[3]);
    return claudeOldM[2] ? `${fam} ${claudeOldM[1]}.${claudeOldM[2]}` : `${fam} ${claudeOldM[1]}`;
  }

  const gptM = /^gpt-(\d+(?:\.\d+)?)(?:-([a-z0-9]+))?/i.exec(s);
  if (gptM) {
    return gptM[2] ? `GPT-${gptM[1]} ${capWord(gptM[2])}` : `GPT-${gptM[1]}`;
  }
  const oM = /^o(\d+)(?:-([a-z0-9]+))?/i.exec(s);
  if (oM) {
    return oM[2] ? `o${oM[1]} ${capWord(oM[2])}` : `o${oM[1]}`;
  }

  const gemM = /^gemini-(\d+(?:\.\d+)?)(?:-([a-z0-9]+))?/i.exec(s);
  if (gemM) {
    return gemM[2] ? `Gemini ${gemM[1]} ${capWord(gemM[2])}` : `Gemini ${gemM[1]}`;
  }

  const qwenM = /^qwen[-_ ]?(\d+(?:\.\d+)?)(?:-([a-z0-9]+))?/i.exec(s);
  if (qwenM) {
    return qwenM[2] ? `Qwen ${qwenM[1]} ${capWord(qwenM[2])}`.slice(0, 18) : `Qwen ${qwenM[1]}`;
  }

  const glmM = /^glm[-_ ]?(\d+(?:\.\d+)?)/i.exec(s);
  if (glmM) return `GLM-${glmM[1]}`;

  const kimiM = /^kimi[-_ ]?(k\d+(?:\.\d+)?)/i.exec(s);
  if (kimiM) return `Kimi ${kimiM[1].toUpperCase()}`;

  const grokM = /^grok[-_ ]?(\d+(?:\.\d+)?)/i.exec(s);
  if (grokM) return `Grok ${grokM[1]}`;

  if (/^deepseek/i.test(s)) {
    const dsM = /^deepseek[-_ ]?(v\d+(?:\.\d+)?|r\d+|flash|pro|chat|reasoner)/i.exec(s);
    if (dsM) {
      const tok = dsM[1];
      const suffix = /^[vr]\d/i.test(tok) ? tok.toUpperCase() : capWord(tok);
      return `DeepSeek ${suffix}`.slice(0, 18);
    }
    return "DeepSeek";
  }

  if (/^antigravity$/i.test(s)) return "Antigravity";
  return s.length > 20 ? `${s.slice(0, 19)}…` : s;
}

/**
 * Boundary-normalized 1D Gaussian smoothing kernel.
 * @param {ArrayLike<number>} values
 * @param {number} [radiusDays]
 * @returns {Float64Array}
 */
export function gaussianSmooth1d(values, radiusDays = 5) {
  const n = values?.length || 0;
  const out = new Float64Array(n);
  if (!n) return out;
  if (radiusDays <= 1 || n < 3) {
    for (let i = 0; i < n; i++) out[i] = Math.max(0, Number(values[i]) || 0);
    return out;
  }
  const sigma = Math.max(0.6, radiusDays * 0.42);
  const half = Math.ceil(sigma * 2.4);
  const kernel = new Float64Array(half * 2 + 1);
  for (let k = -half; k <= half; k++) {
    kernel[k + half] = Math.exp(-(k * k) / (2 * sigma * sigma));
  }
  for (let i = 0; i < n; i++) {
    let sum = 0;
    let wSum = 0;
    for (let k = -half; k <= half; k++) {
      const j = i + k;
      if (j < 0 || j >= n) continue;
      const w = kernel[k + half];
      sum += (Number(values[j]) || 0) * w;
      wSum += w;
    }
    out[i] = wSum > 0 ? Math.max(0, sum / wSum) : 0;
  }
  return out;
}

/**
 * Clamp Gaussian smoothing radius on short windows (<= 10 days) so ribbons remain expressive.
 * @param {number} daysLen
 * @param {number} [smooth]
 * @returns {number}
 */
export function resolveEffectiveStreamSmooth(daysLen, smooth = 5) {
  const s = Math.max(1, Math.round(Number(smooth) || 5));
  if (daysLen > 0 && daysLen <= 10 && s > 3) {
    return Math.min(s, Math.max(1, Math.floor(daysLen / 3)));
  }
  return s;
}

/**
 * Evaluate non-negative Catmull-Rom spline at normalized position `tNorm` in `[0, 1]`.
 * @param {ArrayLike<number>} vals
 * @param {number} tNorm
 * @returns {number}
 */
export function sampleStreamSpline(vals, tNorm) {
  const n = vals?.length || 0;
  if (n === 0) return 0;
  if (n === 1) return Math.max(0, Number(vals[0]) || 0);
  const u = clamp(tNorm, 0, 1) * (n - 1);
  const i = Math.min(n - 2, Math.floor(u));
  const f = u - i;
  const p0 = Number(vals[Math.max(0, i - 1)]) || 0;
  const p1 = Number(vals[i]) || 0;
  const p2 = Number(vals[i + 1]) || 0;
  const p3 = Number(vals[Math.min(n - 1, i + 2)]) || 0;
  const f2 = f * f;
  const f3 = f2 * f;
  const v = 0.5 * (
    2 * p1
    + (-p0 + p2) * f
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * f3
  );
  return Number.isFinite(v) ? Math.max(0, v) : 0;
}

function createOtherBucket(tailCount, n) {
  return {
    key: AI_PROJ_OTHER_KEY,
    label: tailCount > 0 ? t("overview.ai_proj_other_tpl", { v0: tailCount }) : t("overview.ai_proj_other"),
    tokenVar: "--naut-proj-other",
    galaxyColor: STREAM_GALAXY_OTHER,
    raw: new Float64Array(n),
    total: 0,
  };
}

function finalizeBuckets(bucketList, n) {
  let totalSum = 0;
  let activeDays = 0;
  for (let i = 0; i < n; i++) {
    let daySum = 0;
    for (const s of bucketList) daySum += s.raw[i];
    if (daySum > 0) activeDays++;
    totalSum += daySum;
  }
  return { series: bucketList, totalSum, activeDays };
}

/**
 * Extract daily per-series arrays from Overview `days` for the selected stream facet.
 * @param {Array<Record<string, any>>} days
 * @param {"projects" | "models" | "agents" | "energy"} facet
 * @param {{ topN?: number, catalog?: Record<string, any> | null }} [opts]
 */
export function extractStreamSeries(days = [], facet = "projects", { topN = AI_PROJ_MAX_TOP, catalog = null } = {}) {
  const n = days.length;
  if (facet === "projects") {
    const pal = buildAiProjectPalette(days, topN);
    const buckets = pal.top.map((item) => ({
      key: item.key,
      label: item.label,
      tokenVar: `--naut-proj-${item.rank}`,
      galaxyColor: STREAM_GALAXY_PALETTE[item.rank % STREAM_GALAXY_PALETTE.length],
      raw: new Float64Array(n),
      total: 0,
    }));
    const otherBucket = createOtherBucket(pal.otherCount, n);
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    byKey.set(AI_PROJ_OTHER_KEY, otherBucket);

    for (let i = 0; i < n; i++) {
      const d = days[i];
      const segsByBucket = new Map();
      const pushSeg = (a, b, rawP) => {
        if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return;
        const res = pal.resolve(rawP);
        if (!segsByBucket.has(res.key)) segsByBucket.set(res.key, []);
        segsByBucket.get(res.key).push([a, b]);
      };
      const projSrc = Array.isArray(d?.aiProj) && d.aiProj.length
        ? d.aiProj
        : (d?.ai || []).map(([a, b]) => ({ a, b, p: "" }));
      for (const sg of projSrc) pushSeg(sg.a, sg.b, sg.p);
      for (const sg of d?.aiTasks || []) pushSeg(sg.a, sg.b, sg.p ?? extractAiProjectName(sg.l));

      for (const [key, segs] of segsByBucket.entries()) {
        const m = Math.round(unionMin(segs));
        if (!(m > 0)) continue;
        const b = byKey.get(key) || otherBucket;
        b.raw[i] += m;
        b.total += m;
      }
    }
    const nonEmpty = [...buckets, ...(otherBucket.total > 0 ? [otherBucket] : [])].filter((b) => b.total > 0);
    return { facet, unit: "min", ...finalizeBuckets(nonEmpty, n) };
  }

  if (facet === "models") {
    const totals = new Map();
    const perDay = [];
    for (let i = 0; i < n; i++) {
      const mMap = new Map();
      for (const [rawName, tokRaw] of Object.entries(days[i]?.aiModels || {})) {
        const tok = Number(tokRaw) || 0;
        const name = normalizeStreamModelName(rawName);
        if (!name || !(tok > 0)) continue;
        mMap.set(name, (mMap.get(name) || 0) + tok);
        totals.set(name, (totals.get(name) || 0) + tok);
      }
      perDay.push(mMap);
    }
    const sorted = [...totals.entries()].sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]));
    const top = sorted.slice(0, Math.max(1, topN));
    const tailCount = Math.max(0, sorted.length - top.length);
    const buckets = top.map(([name], rank) => ({
      key: name,
      label: name,
      tokenVar: `--naut-proj-${rank % 6}`,
      galaxyColor: STREAM_GALAXY_PALETTE[rank % STREAM_GALAXY_PALETTE.length],
      raw: new Float64Array(n),
      total: 0,
    }));
    const otherBucket = createOtherBucket(tailCount, n);
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    for (let i = 0; i < n; i++) {
      for (const [name, tok] of perDay[i].entries()) {
        const b = byKey.get(name) || otherBucket;
        b.raw[i] += tok;
        b.total += tok;
      }
    }
    const nonEmpty = [...buckets, ...(otherBucket.total > 0 ? [otherBucket] : [])].filter((b) => b.total > 0);
    return { facet, unit: "tok", ...finalizeBuckets(nonEmpty, n) };
  }

  if (facet === "agents") {
    const totals = new Map();
    for (let i = 0; i < n; i++) {
      for (const [ag, wall] of Object.entries(days[i]?.aiAgents || {})) {
        const m = Number(wall) || 0;
        if (m > 0) totals.set(ag, (totals.get(ag) || 0) + m);
      }
    }
    const sorted = [...totals.entries()].sort((a, b) => (b[1] - a[1]) || a[0].localeCompare(b[0]));
    const buckets = sorted.map(([ag], idx) => ({
      key: ag,
      label: aiAgentName(ag, catalog),
      tokenVar: AI_AGENTS[ag] ? `--naut-ai-${ag}` : `--naut-proj-${idx % 6}`,
      fallbackColor: aiAgentColor(ag, catalog),
      galaxyColor: BUILTIN_AGENT_GALAXY[ag] || STREAM_GALAXY_PALETTE[idx % STREAM_GALAXY_PALETTE.length],
      raw: new Float64Array(n),
      total: 0,
    }));
    const byKey = new Map(buckets.map((b) => [b.key, b]));
    for (let i = 0; i < n; i++) {
      for (const [ag, wall] of Object.entries(days[i]?.aiAgents || {})) {
        const b = byKey.get(ag);
        const m = Number(wall) || 0;
        if (b && m > 0) {
          b.raw[i] += m;
          b.total += m;
        }
      }
    }
    return { facet, unit: "min", ...finalizeBuckets(buckets, n) };
  }

  // "energy"
  const buckets = ENERGY_SPECS.map((spec) => ({
    key: spec.key,
    label: t(spec.labelKey),
    tokenVar: spec.tokenVar,
    galaxyColor: spec.galaxyColor,
    raw: new Float64Array(n),
    total: 0,
  }));
  const byKey = new Map(buckets.map((b) => [b.key, b]));
  for (let i = 0; i < n; i++) {
    const d = days[i];
    const kindSegs = { main: [], plan: [], unplan: [], event: [], game: [] };
    for (const sg of d?.segs || []) {
      if (kindSegs[sg.k] && sg.b > sg.a) kindSegs[sg.k].push([sg.a, sg.b]);
    }
    for (const [k, list] of Object.entries(kindSegs)) {
      const m = Math.round(unionMin(list));
      if (m > 0) {
        const b = byKey.get(k);
        b.raw[i] = m;
        b.total += m;
      }
    }
    const aiMin = Math.round(Number(d?.aiMin) || 0);
    if (aiMin > 0) {
      const b = byKey.get("ai");
      b.raw[i] = aiMin;
      b.total += aiMin;
    }
  }
  const nonEmpty = buckets.filter((b) => b.total > 0);
  return { facet: "energy", unit: "min", ...finalizeBuckets(nonEmpty, n) };
}

/**
 * Pick the richest default stream facet when the user first opens Stream view.
 * @param {Array<Record<string, any>>} days
 * @returns {"projects" | "models" | "agents" | "energy"}
 */
export function chooseDefaultStreamFacet(days = []) {
  for (const d of days) {
    if ((d?.aiProj || []).some((s) => normalizeAiProjectName(s.p))) return "projects";
    if ((d?.aiTasks || []).some((s) => normalizeAiProjectName(s.p ?? extractAiProjectName(s.l)))) return "projects";
  }
  for (const d of days) {
    if (Object.values(d?.aiModels || {}).some((v) => Number(v) > 0)) return "models";
  }
  for (const d of days) {
    if (Object.values(d?.aiAgents || {}).some((v) => Number(v) > 0)) return "agents";
  }
  return "energy";
}

/**
 * Build screen-space Streamgraph ribbon polygons, inside-out order, and capsule labels.
 */
export function buildStreamGeometry({
  days = [],
  facet = "projects",
  baseline = "wiggle",
  smooth = 5,
  width = 760,
  height = 360,
  topN = AI_PROJ_MAX_TOP,
  catalog = null,
} = {}) {
  const W = Math.max(240, Math.round(Number(width) || 760));
  const H = Math.max(180, Math.round(Number(height) || 360));
  const padL = 16;
  const padR = 16;
  const padT = 22;
  const padB = 30;
  const plotW = Math.max(80, W - padL - padR);
  const plotH = Math.max(60, H - padT - padB);

  const extracted = extractStreamSeries(days, facet, { topN, catalog });
  const n = days.length;
  if (!n || !(extracted.totalSum > 0) || !extracted.series.length) {
    return {
      ...extracted,
      days,
      baseline,
      W,
      H,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      samples: 0,
      xs: new Float64Array(0),
      layers: [],
      labels: [],
    };
  }

  const effSmooth = n >= 120 ? Math.max(smooth, Math.round(smooth * 1.4)) : smooth;
  const smoothed = extracted.series.map((s) => ({
    ...s,
    smooth: gaussianSmooth1d(s.raw, effSmooth),
  }));

  // Inside-out ordering: largest volumes near center, smaller flanks outside
  const bySize = [...smoothed].sort((a, b) => b.total - a.total);
  const ordered = [];
  for (let i = 0; i < bySize.length; i++) {
    if (i % 2 === 0) ordered.push(bySize[i]);
    else ordered.unshift(bySize[i]);
  }

  const samples = clamp(Math.floor(plotW / 2), 96, 680);
  const xs = new Float64Array(samples);
  for (let xi = 0; xi < samples; xi++) {
    xs[xi] = padL + (plotW * xi) / (samples - 1);
  }

  const m = ordered.length;
  const vals = ordered.map((s) => {
    const arr = new Float64Array(samples);
    for (let xi = 0; xi < samples; xi++) {
      arr[xi] = n === 1 ? s.smooth[0] : sampleStreamSpline(s.smooth, xi / (samples - 1));
    }
    return arr;
  });

  const totalsAtX = new Float64Array(samples);
  for (let xi = 0; xi < samples; xi++) {
    let sum = 0;
    for (let j = 0; j < m; j++) sum += vals[j][xi];
    totalsAtX[xi] = sum;
    if (baseline === "percent" && sum > 0) {
      for (let j = 0; j < m; j++) vals[j][xi] /= sum;
    }
  }

  const g0 = new Float64Array(samples);
  if (baseline === "wiggle" && m > 0) {
    let yBase = 0;
    g0[0] = 0;
    for (let xi = 1; xi < samples; xi++) {
      const tot = totalsAtX[xi];
      if (tot > 1e-9) {
        let num = 0;
        let accDf = 0;
        for (let j = 0; j < m; j++) {
          const df = vals[j][xi] - vals[j][xi - 1];
          num += (0.5 * df + accDf) * vals[j][xi];
          accDf += df;
        }
        yBase -= num / tot;
      }
      g0[xi] = yBase;
    }
    let minMid = Infinity;
    let maxMid = -Infinity;
    for (let xi = 0; xi < samples; xi++) {
      minMid = Math.min(minMid, g0[xi]);
      maxMid = Math.max(maxMid, g0[xi] + totalsAtX[xi]);
    }
    const shift = -0.5 * (minMid + maxMid);
    for (let xi = 0; xi < samples; xi++) g0[xi] += shift;
  }

  let minV = Infinity;
  let maxV = -Infinity;
  for (let xi = 0; xi < samples; xi++) {
    const bot = g0[xi];
    let top = bot;
    for (let j = 0; j < m; j++) top += vals[j][xi];
    minV = Math.min(minV, bot);
    maxV = Math.max(maxV, top);
  }
  const spanV = Math.max(1e-6, maxV - minV);
  const yScale = (plotH * 0.9) / spanV;
  const yOffset = padT + plotH * 0.5 + (maxV + minV) * 0.5 * yScale;

  const layers = ordered.map((s, j) => ({
    ...s,
    y0: new Float64Array(samples),
    y1: new Float64Array(samples),
    valAtX: vals[j],
  }));

  for (let xi = 0; xi < samples; xi++) {
    let acc = g0[xi];
    for (let j = 0; j < m; j++) {
      const v = vals[j][xi];
      const botPx = yOffset - acc * yScale;
      acc += v;
      const topPx = yOffset - acc * yScale;
      layers[j].y0[xi] = botPx;
      layers[j].y1[xi] = topPx;
    }
  }

  // Non-overlapping in-band capsule labels (prioritize largest bands, multi-peak candidates per band)
  const labels = [];
  const placedBoxes = [];
  const margin = Math.max(8, Math.floor(samples * 0.08));
  const spanLen = Math.max(1, samples - 2 * margin);
  const labelOrder = [...layers].sort((a, b) => b.total - a.total);
  for (const L of labelOrder) {
    let textW = 0;
    for (let ci = 0; ci < L.label.length; ci++) textW += L.label.charCodeAt(ci) > 127 ? 11.2 : 7.0;
    const approxW = Math.min(180, textW + 16);

    const peaks = [];
    for (let seg = 0; seg < 3; seg++) {
      const s0 = margin + Math.floor((spanLen * seg) / 3);
      const s1 = seg === 2 ? samples - margin : margin + Math.floor((spanLen * (seg + 1)) / 3);
      let bestXi = -1;
      let bestH = 0;
      for (let xi = s0; xi < s1; xi++) {
        const h = L.y0[xi] - L.y1[xi];
        if (h > bestH) {
          bestH = h;
          bestXi = xi;
        }
      }
      if (bestXi >= 0 && bestH >= 18) peaks.push({ xi: bestXi, h: bestH });
    }
    peaks.sort((a, b) => b.h - a.h);

    for (const pk of peaks) {
      const cx = xs[pk.xi];
      const cy = 0.5 * (L.y0[pk.xi] + L.y1[pk.xi]);
      const box = { x0: cx - approxW / 2, x1: cx + approxW / 2, y0: cy - 10, y1: cy + 10 };
      const collides = placedBoxes.some(
        (b) => !(box.x1 < b.x0 - 6 || box.x0 > b.x1 + 6 || box.y1 < b.y0 - 4 || box.y0 > b.y1 + 4),
      );
      if (!collides && box.x0 > padL + 4 && box.x1 < W - padR - 4) {
        placedBoxes.push(box);
        labels.push({
          label: L.label,
          key: L.key,
          x: cx,
          y: cy,
          h: pk.h,
          tokenVar: L.tokenVar,
          fallbackColor: L.fallbackColor,
          galaxyColor: L.galaxyColor,
        });
        break;
      }
    }
  }

  return {
    ...extracted,
    days,
    baseline,
    W,
    H,
    padL,
    padR,
    padT,
    padB,
    plotW,
    plotH,
    samples,
    xs,
    layers,
    labels,
  };
}

/**
 * Inverse hit-test: convert canvas CSS X coordinate into a day index `[0, days.length - 1]`.
 * @param {{ days?: any[], padL?: number, plotW?: number }} geom
 * @param {number} x
 * @returns {number}
 */
export function dayIndexFromStreamX(geom, x) {
  const n = geom?.days?.length || 0;
  if (!n) return -1;
  if (n === 1) return 0;
  const u = ((Number(x) || 0) - (geom.padL || 0)) / Math.max(1, geom.plotW || 1);
  return clamp(Math.round(u * (n - 1)), 0, n - 1);
}

/**
 * Inverse hit-test: find which ribbon layer contains `(x, y)` on screen, or `null`.
 * @param {{ layers?: any[], samples?: number, padL?: number, plotW?: number }} geom
 * @param {number} x
 * @param {number} y
 * @returns {string | null}
 */
export function seriesKeyAtStreamPoint(geom, x, y) {
  const samples = geom?.samples || 0;
  if (!samples || !geom?.layers?.length) return null;
  const u = clamp(((Number(x) || 0) - (geom.padL || 0)) / Math.max(1, geom.plotW || 1), 0, 1);
  const xi = Math.min(samples - 1, Math.round(u * (samples - 1)));
  for (let i = geom.layers.length - 1; i >= 0; i--) {
    const L = geom.layers[i];
    if (y >= L.y1[xi] && y <= L.y0[xi]) return L.key;
  }
  return null;
}
