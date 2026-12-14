import { t } from "../i18n/index.js";
import { DEFAULTS } from "./constants.js";
import { halfHourBinsForSeg, inWin, median } from "./overview.js";
import { dur, normalize, pad } from "./time.js";

export const OVERVIEW_META_VERSION = 1;

export const DEFAULT_OVERVIEW_META = {
  v: OVERVIEW_META_VERSION,
  notes: {},
  ratings: {},
  phases: {},
  ctx: [],
  exps: [],
  goals: {},
};

const hm = (m) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

const mad = (xs, med) => median(xs.map((x) => Math.abs(x - med)));

/**
 * Normalize raw `overview-meta.json` payload into a clean typed structure.
 */
export function normalizeOverviewMeta(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? { ...v } : {});
  const ctx = Array.isArray(s.ctx)
    ? s.ctx.filter((c) => c && typeof c.from === "string" && typeof c.to === "string" && typeof c.label === "string")
      .map((c) => ({ from: c.from, to: c.to, label: c.label }))
    : [];
  const exps = Array.isArray(s.exps)
    ? s.exps.filter((e) => e && typeof e.date === "string" && typeof e.text === "string")
      .map((e) => ({ date: e.date, text: e.text }))
      .sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const ratings = {};
  for (const [k, v] of Object.entries(obj(s.ratings))) {
    const n = Math.round(Number(v));
    if (n >= 1 && n <= 5) ratings[k] = n;
  }
  const notes = {};
  for (const [k, v] of Object.entries(obj(s.notes))) {
    if (typeof v === "string" && v.trim()) notes[k] = v.trim();
  }
  const phases = {};
  for (const [k, v] of Object.entries(obj(s.phases))) {
    if (typeof v === "string" && v.trim()) phases[k] = v.trim();
  }
  const goals = {};
  for (const k of ["start", "end", "mainFrom", "mainTo"]) {
    const v = s.goals?.[k];
    if (typeof v === "string" && /^\d{1,2}:\d{2}$/.test(v.trim())) goals[k] = v.trim();
  }
  return { v: OVERVIEW_META_VERSION, notes, ratings, phases, ctx, exps, goals };
}

/**
 * Parse `"HH:MM"` goal string into normalized journal-day minutes respecting `dayCutoff`.
 */
export function parseGoalMin(val, cfg = DEFAULTS) {
  if (!val) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(val).trim());
  if (!m) return null;
  const h = +m[1], min = +m[2];
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return normalize(h * 60 + min, cfg);
}

/**
 * Identify outlier days within `days` using median ± 2.5 MAD (skipping `todayStr`).
 * @returns {Map<number, string[]>}
 */
export function anomaliesOf(days = [], todayStr = "") {
  const out = new Map();
  const base = days.filter((d) => d.first != null);
  if (base.length < 6) return out;
  const stat = (key) => {
    const xs = base.map((d) => d[key]);
    const m = median(xs);
    return { m, s: Math.max(1, (mad(xs, m) ?? 0) * 1.4826) };
  };
  const volBase = days.filter((d) => d.cover === "seg");
  const F = stat("first");
  const L = stat("last");
  const V = volBase.length >= 6 ? { m: median(volBase.map((d) => d.vol)) } : null;
  for (const d of days) {
    if (d.date === todayStr) continue;
    const why = [];
    if (d.first != null && Math.abs(d.first - F.m) > Math.max(150, 2.5 * F.s)) {
      why.push(t(d.first > F.m ? "overview.anom_start_late_tpl" : "overview.anom_start_early_tpl", {
        v0: hm(d.first),
        v1: dur(Math.abs(d.first - F.m)),
      }));
    }
    if (d.last != null && Math.abs(d.last - L.m) > Math.max(150, 2.5 * L.s)) {
      why.push(t(d.last > L.m ? "overview.anom_end_late_tpl" : "overview.anom_end_early_tpl", {
        v0: hm(d.last),
        v1: dur(Math.abs(d.last - L.m)),
      }));
    }
    if (d.cover === "seg" && V && V.m >= 60 && (d.vol < V.m * 0.25 || d.vol > V.m * 2.8)) {
      why.push(t("overview.anom_vol_tpl", { v0: dur(d.vol), v1: dur(V.m) }));
    }
    if (why.length) out.set(d.i, why);
  }
  return out;
}

/**
 * Segment all days into contiguous rhythm phases (splitting on >= 90m median start shifts, >= 6d each side).
 */
export function computePhases(days = [], phaseNames = {}) {
  const n = days.length;
  if (!n) return [];
  const gaps = [];
  let run = 0;
  for (let i = 0; i <= n; i++) {
    const has = i < n && days[i].first != null;
    if (i < n && !has) {
      run++;
    } else {
      if (run >= 10) gaps.push([i - run, i - 1]);
      run = 0;
    }
  }
  const phases = [];
  const split = (a, b, pts, depth) => {
    let best = null;
    if (depth < 3 && pts.length >= 12) {
      for (let k = 6; k <= pts.length - 6; k++) {
        const d = Math.abs(median(pts.slice(0, k).map((x) => x.first)) - median(pts.slice(k).map((x) => x.first)));
        if (!best || d > best.d) best = { k, d };
      }
    }
    if (best && best.d >= 90) {
      const cut = pts[best.k].i;
      split(a, cut - 1, pts.slice(0, best.k), depth + 1);
      split(cut, b, pts.slice(best.k), depth + 1);
    } else {
      phases.push({ a, b, type: "data", med: median(pts.map((x) => x.first)), n: pts.length });
    }
  };
  const pushData = (a, b) => {
    if (b < a) return;
    const pts = days.slice(a, b + 1).filter((d) => d.first != null);
    if (pts.length < 6 || pts.length / (b - a + 1) < 0.25) phases.push({ a, b, type: "gap", med: null, n: pts.length });
    else split(a, b, pts, 0);
  };
  let pos = 0;
  for (const [ga, gb] of gaps) {
    pushData(pos, ga - 1);
    phases.push({ a: ga, b: gb, type: "gap", med: null, n: 0 });
    pos = gb + 1;
  }
  pushData(pos, n - 1);
  phases.sort((x, y) => x.a - y.a);
  for (let j = phases.length - 1; j > 0; j--) {
    if (phases[j].type === "gap" && phases[j - 1].type === "gap") {
      phases[j - 1].b = phases[j].b;
      phases.splice(j, 1);
    }
  }
  return phases.map((p) => {
    const key = days[p.a].date;
    const autoName = p.type === "gap"
      ? t("overview.phase_gap_name")
      : t("overview.phase_start_tpl", { v0: hm(p.med) });
    return { ...p, key, name: phaseNames[key] || autoName };
  });
}

/**
 * Compute full-history median correlations (with explicit sample sizes).
 */
export function computeCorrelations(days = [], ratings = {}) {
  const rec = days.filter((d) => d.first != null);
  const recAll = days.filter((d) => d.cover !== "none");
  const out = [];
  const add = (id, titleKey, aNameKey, bNameKey, A, B, metric, kind) => {
    const va = median(A.map(metric));
    const vb = median(B.map(metric));
    out.push({
      id,
      title: t(titleKey),
      aName: t(aNameKey),
      bName: t(bNameKey),
      na: A.length,
      nb: B.length,
      va,
      vb,
      enough: A.length >= 5 && B.length >= 5,
      kind, // "time" | "dur" | "count"
      days: A.map((d) => d.i),
      diff: va != null && vb != null ? va - vb : null,
    });
  };
  const prev = (d) => days[d.i - 1];
  add(
    "late-prev",
    "overview.corr_late_prev",
    "overview.corr_late_prev_a",
    "overview.corr_late_prev_b",
    rec.filter((d) => prev(d)?.last != null && prev(d).last >= 1440 + 120),
    rec.filter((d) => prev(d)?.last != null && prev(d).last < 1440 + 120),
    (d) => d.first,
    "time",
  );
  add(
    "game-end",
    "overview.corr_game_end",
    "overview.corr_game_a",
    "overview.corr_game_b",
    rec.filter((d) => d.game),
    rec.filter((d) => !d.game),
    (d) => d.last,
    "time",
  );
  add(
    "ai-vol",
    "overview.corr_ai_vol",
    "overview.corr_ai_a",
    "overview.corr_ai_b",
    recAll.filter((d) => d.aiMin >= 360),
    recAll.filter((d) => d.aiMin > 0 && d.aiMin < 360),
    (d) => d.vol,
    "dur",
  );
  add(
    "wknd-start",
    "overview.corr_wknd_start",
    "overview.corr_wknd_a",
    "overview.corr_wknd_b",
    rec.filter((d) => d.wd >= 5),
    rec.filter((d) => d.wd < 5),
    (d) => d.first,
    "time",
  );
  add(
    "frag-done",
    "overview.corr_frag_done",
    "overview.corr_frag_a",
    "overview.corr_frag_b",
    recAll.filter((d) => d.fragmented),
    recAll.filter((d) => !d.fragmented && d.segN >= 2),
    (d) => d.doneN,
    "count",
  );
  const rated = days.filter((d) => ratings[d.date]);
  add(
    "rate-start",
    "overview.corr_rate_start",
    "overview.corr_rate_a",
    "overview.corr_rate_b",
    rated.filter((d) => ratings[d.date] >= 4 && d.first != null),
    rated.filter((d) => ratings[d.date] <= 2 && d.first != null),
    (d) => d.first,
    "time",
  );
  if (days.some((d) => (d.aiProjCount || 0) >= 1)) {
    add(
      "multi-proj-focus",
      "overview.corr_multip_focus",
      "overview.corr_multip_a",
      "overview.corr_multip_b",
      recAll.filter((d) => d.segN >= 1 && (d.aiProjCount || 0) >= 4),
      recAll.filter((d) => d.segN >= 1 && (d.aiProjCount || 0) >= 1 && d.aiProjCount <= 2),
      (d) => d.avgLen,
      "dur",
    );
  }
  return out;
}

export function formatCorrValue(v, kind) {
  if (v == null) return "—";
  if (kind === "time") return hm(v);
  if (kind === "dur") return dur(v);
  return t("overview.items_count_tpl", { v0: Math.round(v) });
}

export function formatCorrSummary(c) {
  if (c.va == null || c.vb == null) {
    return t("overview.corr_insufficient_tpl", { v0: c.aName, v1: c.na, v2: c.bName, v3: c.nb });
  }
  const d = c.diff;
  let how = t("overview.cmp_about_same");
  if (c.kind === "time") {
    if (Math.abs(d) >= 30) {
      how = t(d > 0 ? "overview.delta_later_tpl" : "overview.delta_earlier_tpl", { v0: dur(Math.abs(d)) });
    }
  } else if (Math.abs(d) >= 1) {
    const unitTxt = c.kind === "dur" ? dur(Math.abs(d)) : t("overview.items_count_tpl", { v0: Math.round(Math.abs(d)) });
    how = t(d > 0 ? "overview.delta_more_tpl" : "overview.delta_less_tpl", { v0: unitTxt });
  }
  return t("overview.corr_line_tpl", {
    v0: c.aName,
    v1: formatCorrValue(c.va, c.kind),
    v2: c.na,
    v3: c.bName,
    v4: formatCorrValue(c.vb, c.kind),
    v5: how,
  });
}

/**
 * Resolve comparison day sets `{ A, B, an, bn, phaseAIdx, phaseBIdx }` for the Compare view.
 */
export function buildCompareSets(days, dayIdxMap, phases, meta, {
  cmp = "prev",
  rangeEnd = days.length - 1,
  rangeN = 30,
  focus = days.length - 1,
  cmpExp = 0,
  cmpPhaseA = null,
  cmpPhaseB = null,
  cmpCtx = 0,
} = {}) {
  const start = Math.max(0, rangeEnd - rangeN + 1);
  const cur = days.slice(start, rangeEnd + 1);

  if (cmp === "wk") {
    return {
      A: cur.filter((d) => d.wd < 5),
      B: cur.filter((d) => d.wd >= 5),
      an: t("overview.corr_wknd_b"),
      bn: t("overview.corr_wknd_a"),
      phaseAIdx: null,
      phaseBIdx: null,
    };
  }
  if (cmp === "exp" && meta?.exps?.[cmpExp]) {
    const exp = meta.exps[cmpExp];
    const i = dayIdxMap.get(exp.date) ?? (days.length - 1);
    return {
      A: days.slice(Math.max(0, i - 14), i),
      B: days.slice(i, Math.min(days.length, i + 14)),
      an: t("overview.cmp_exp_before"),
      bn: t("overview.cmp_exp_after_tpl", { v0: exp.text.slice(0, 12) }),
      phaseAIdx: null,
      phaseBIdx: null,
    };
  }
  if (cmp === "ctx" && meta?.ctx?.[cmpCtx]) {
    const c = meta.ctx[cmpCtx];
    return {
      A: days.filter((d) => (d.date < c.from || d.date > c.to) && d.cover !== "none"),
      B: days.filter((d) => d.date >= c.from && d.date <= c.to),
      an: t("overview.cmp_normal_days"),
      bn: c.label,
      phaseAIdx: null,
      phaseBIdx: null,
    };
  }
  if (cmp === "phase" && phases.length >= 2) {
    let pi = phases.findIndex((p) => focus >= p.a && focus <= p.b);
    if (pi <= 0) pi = 1;
    const idxA = cmpPhaseA != null && phases[cmpPhaseA] ? cmpPhaseA : pi - 1;
    const idxB = cmpPhaseB != null && phases[cmpPhaseB] ? cmpPhaseB : pi;
    const pa = phases[idxA];
    const pb = phases[idxB];
    return {
      A: days.slice(pa.a, pa.b + 1),
      B: days.slice(pb.a, pb.b + 1),
      an: pa.name,
      bn: pb.name,
      phaseAIdx: idxA,
      phaseBIdx: idxB,
    };
  }

  return {
    A: days.slice(Math.max(0, start - rangeN), start),
    B: cur,
    an: t("overview.cmp_prev_period"),
    bn: t("overview.cmp_cur_period"),
    phaseAIdx: null,
    phaseBIdx: null,
  };
}

function setMetrics(days, meta, cfg) {
  const n = Math.max(1, days.length);
  const rec = days.filter((d) => d.cover !== "none");
  const listed = days.reduce((a, d) => a + d.listed, 0);
  const done = days.reduce((a, d) => a + d.doneN, 0);
  const rated = days.filter((d) => meta?.ratings?.[d.date]);
  const ge = parseGoalMin(meta?.goals?.end, cfg);
  const gs = parseGoalMin(meta?.goals?.start, cfg);
  const withLast = days.filter((d) => d.last != null);
  const withFirst = days.filter((d) => d.first != null);
  return {
    recNum: rec.length,
    recDen: days.length,
    recRate: days.length ? rec.length / days.length : 0,
    first: median(days.map((d) => d.first)),
    last: median(days.map((d) => d.last)),
    vol: days.reduce((a, d) => a + d.vol, 0) / n,
    done: done / n,
    main: days.reduce((a, d) => a + d.mainDone, 0),
    keep: listed ? done / listed : null,
    frag: rec.length ? rec.filter((d) => d.fragmented).length / rec.length : null,
    rate: rated.length ? rated.reduce((a, d) => a + meta.ratings[d.date], 0) / rated.length : null,
    goalEndHit: ge != null ? withLast.filter((d) => d.last <= ge).length : null,
    goalEndTot: ge != null ? withLast.length : null,
    goalStartHit: gs != null ? withFirst.filter((d) => d.first <= gs).length : null,
    goalStartTot: gs != null ? withFirst.length : null,
  };
}

function halfHourShare(days) {
  const bins = new Array(48).fill(0);
  if (!days.length) return bins;
  for (const d of days) {
    const hit = new Set();
    for (const sg of d.segs) {
      for (const b of halfHourBinsForSeg(sg.a, sg.b)) hit.add(b);
    }
    for (const p of d.pts) {
      hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
    }
    for (const b of hit) bins[b]++;
  }
  return bins.map((v) => v / days.length);
}

/**
 * Compute comparison table rows (with Delta column) and 48-bin half-hour polar shift vectors.
 */
export function computeCompareSummary(A, B, meta = DEFAULT_OVERVIEW_META, cfg = DEFAULTS) {
  const a = setMetrics(A, meta, cfg);
  const b = setMetrics(B, meta, cfg);
  const pct = (x) => (x == null ? "—" : `${Math.round(x * 100)}%`);
  const tm = (x) => (x == null ? "—" : hm(x));
  const fmtSignedMin = (d) => (d == null ? "—" : Math.abs(d) < 1 ? "±0" : `${d > 0 ? "+" : "−"}${dur(Math.abs(d))}`);
  const fmtSignedNum = (d, dec = 1) => (d == null ? "—" : Math.abs(d) < 0.05 ? "±0" : `${d > 0 ? "+" : "−"}${Math.abs(d).toFixed(dec)}`);
  const fmtSignedPp = (d) => (d == null ? "—" : Math.round(d * 100) === 0 ? "±0" : `${d > 0 ? "+" : "−"}${Math.abs(Math.round(d * 100))}pp`);

  const rows = [
    { label: t("overview.cmp_row_rec"), a: `${a.recNum} / ${a.recDen}`, b: `${b.recNum} / ${b.recDen}`, delta: fmtSignedPp(b.recRate - a.recRate) },
    { label: t("overview.cmp_row_first"), a: tm(a.first), b: tm(b.first), delta: a.first != null && b.first != null ? fmtSignedMin(b.first - a.first) : "—" },
    { label: t("overview.cmp_row_last"), a: tm(a.last), b: tm(b.last), delta: a.last != null && b.last != null ? fmtSignedMin(b.last - a.last) : "—" },
    { label: t("overview.cmp_row_vol"), a: dur(a.vol), b: dur(b.vol), delta: fmtSignedMin(b.vol - a.vol) },
    { label: t("overview.cmp_row_done"), a: a.done.toFixed(1), b: b.done.toFixed(1), delta: fmtSignedNum(b.done - a.done, 1) },
    { label: t("overview.cmp_row_main"), a: String(a.main), b: String(b.main), delta: fmtSignedNum(b.main - a.main, 0) },
    { label: t("overview.cmp_row_keep"), a: pct(a.keep), b: pct(b.keep), delta: a.keep != null && b.keep != null ? fmtSignedPp(b.keep - a.keep) : "—" },
    { label: t("overview.cmp_row_frag"), a: pct(a.frag), b: pct(b.frag), delta: a.frag != null && b.frag != null ? fmtSignedPp(b.frag - a.frag) : "—" },
  ];

  if (a.rate != null || b.rate != null) {
    rows.push({
      label: t("overview.cmp_row_rate"),
      a: a.rate != null ? a.rate.toFixed(1) : "—",
      b: b.rate != null ? b.rate.toFixed(1) : "—",
      delta: a.rate != null && b.rate != null ? fmtSignedNum(b.rate - a.rate, 1) : "—",
    });
  }
  if (a.goalEndHit != null) {
    const ar = a.goalEndTot ? a.goalEndHit / a.goalEndTot : null;
    const br = b.goalEndTot ? b.goalEndHit / b.goalEndTot : null;
    rows.push({
      label: t("overview.cmp_row_goal_end_tpl", { v0: meta.goals.end }),
      a: `${a.goalEndHit} / ${a.goalEndTot}`,
      b: `${b.goalEndHit} / ${b.goalEndTot}`,
      delta: ar != null && br != null ? fmtSignedPp(br - ar) : "—",
    });
  }
  if (a.goalStartHit != null) {
    const ar = a.goalStartTot ? a.goalStartHit / a.goalStartTot : null;
    const br = b.goalStartTot ? b.goalStartHit / b.goalStartTot : null;
    rows.push({
      label: t("overview.cmp_row_goal_start_tpl", { v0: meta.goals.start }),
      a: `${a.goalStartHit} / ${a.goalStartTot}`,
      b: `${b.goalStartHit} / ${b.goalStartTot}`,
      delta: ar != null && br != null ? fmtSignedPp(br - ar) : "—",
    });
  }

  const shareA = halfHourShare(A);
  const shareB = halfHourShare(B);
  const shareDiff = shareB.map((v, idx) => v - shareA[idx]);
  return { rows, shareA, shareB, shareDiff };
}

/**
 * Build prioritized top findings strip descriptors for the active range.
 */
export function buildFindings(rangeDays, allDays, phases, anomalies, correlations, meta = DEFAULT_OVERVIEW_META, cfg = DEFAULTS) {
  if (!rangeDays.length) return [];
  const out = [];

  if (anomalies.size) {
    const lastIdx = [...anomalies.keys()].sort((a, b) => b - a)[0];
    out.push({
      title: t("overview.find_anom_title_tpl", { v0: anomalies.size }),
      desc: t("overview.find_anom_desc_tpl", { v0: allDays[lastIdx].date.slice(5), v1: anomalies.get(lastIdx)[0] }),
      sparkVals: rangeDays.map((d) => d.first),
      sparkFlags: rangeDays.map((d) => anomalies.has(d.i)),
      btn: t("overview.find_btn_day"),
      action: { kind: "focus", idx: lastIdx },
    });
  }

  const rStartIdx = rangeDays[0].i;
  const rEndIdx = rangeDays[rangeDays.length - 1].i;
  const inRange = phases.filter((p) => p.a > rStartIdx && p.a <= rEndIdx);
  if (inRange.length) {
    const p = inRange[inRange.length - 1];
    const pIdx = phases.indexOf(p);
    const prevP = pIdx > 0 ? phases[pIdx - 1] : null;
    if (prevP) {
      out.push({
        title: t("overview.find_phase_title_tpl", { v0: allDays[p.a].date.slice(5), v1: p.name }),
        desc: p.type === "gap"
          ? t("overview.find_phase_gap_desc")
          : t("overview.find_phase_data_desc_tpl", { v0: prevP.med != null ? hm(prevP.med) : "—", v1: hm(p.med) }),
        sparkVals: allDays.slice(Math.max(0, p.a - 20), Math.min(allDays.length, p.a + 20)).map((d) => d.first),
        sparkFlags: [],
        btn: t("overview.find_btn_phase"),
        action: { kind: "comparePhase", phaseAIdx: pIdx - 1, phaseBIdx: pIdx, focusIdx: p.b },
      });
    }
  }

  const rolled = rangeDays.flatMap((d) => d.rolled.map((o) => ({ ...o, d }))).sort((a, b) => b.age - a.age)[0];
  if (rolled && rolled.age >= 2) {
    const listedTot = Math.max(1, rangeDays.reduce((a, d) => a + d.listed, 0));
    const doneTot = rangeDays.reduce((a, d) => a + d.doneN, 0);
    out.push({
      title: t("overview.find_roll_title_tpl", { v0: rolled.l.slice(0, 18), v1: rolled.age + 1 }),
      desc: t("overview.find_roll_desc_tpl", { v0: rolled.d.date.slice(5), v1: Math.round((doneTot / listedTot) * 100) }),
      sparkVals: [],
      sparkFlags: [],
      btn: t("overview.find_btn_day"),
      action: { kind: "focus", idx: rolled.d.i },
    });
  }

  const goodCorr = correlations
    .filter((c) => c.enough && c.diff != null && (c.kind === "time" ? Math.abs(c.diff) >= 60 : Math.abs(c.diff) > 0))
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))[0];
  if (goodCorr) {
    out.push({
      title: `${t("overview.find_all_hist_tag")} ${goodCorr.title}`,
      desc: formatCorrSummary(goodCorr),
      sparkVals: [],
      sparkFlags: [],
      btn: t("overview.find_btn_hl_tpl", { v0: goodCorr.aName }),
      action: { kind: "highlight", days: goodCorr.days, label: goodCorr.aName },
    });
  }

  const ge = parseGoalMin(meta?.goals?.end, cfg);
  if (ge != null) {
    const w = rangeDays.filter((d) => d.last != null);
    const miss = w.filter((d) => d.last > ge);
    out.push({
      title: t("overview.find_goal_end_tpl", { v0: meta.goals.end, v1: w.length - miss.length, v2: w.length }),
      desc: miss.length ? t("overview.find_goal_miss_tpl", { v0: miss.length }) : t("overview.find_goal_hit_all"),
      sparkVals: [],
      sparkFlags: [],
      btn: miss.length ? t("overview.find_btn_hl_miss") : null,
      action: miss.length ? { kind: "highlight", days: miss.map((d) => d.i), label: t("overview.hl_end_after_tpl", { v0: meta.goals.end }) } : null,
    });
  }

  const ptOnly = rangeDays.filter((d) => d.cover === "pt").length;
  if (ptOnly / rangeDays.length > 0.25) {
    out.push({
      title: t("overview.find_pt_title_tpl", { v0: ptOnly }),
      desc: t("overview.find_pt_desc"),
      sparkVals: [],
      sparkFlags: [],
      btn: null,
      action: null,
    });
  }

  return out;
}

function busiestWindow(times, len) {
  let best = [0, 0];
  for (let s = 0; s < 1440; s += 30) {
    const n = times.filter((tm) => inWin(tm, [s, (s + len) % 1440])).length;
    if (n > best[1]) best = [s, n];
  }
  return best;
}

/**
 * Build evidence-based adjustment suggestions for the active range.
 */
export function buildSuggestions(rangeDays, nudges = [], dayStartMin = 420) {
  if (!rangeDays.length) return [];
  const out = [];
  const doneT = rangeDays.flatMap((d) => d.pts.map((p) => p.t));
  const mainT = rangeDays.flatMap((d) => d.pts.filter((p) => p.k === "mainDone").map((p) => p.t));

  if (doneT.length >= 10 && nudges.length) {
    const [bs, bn] = busiestWindow(doneT, 180);
    const nudgeIn = nudges.map((m) => doneT.filter((tm) => inWin(tm, [(m - 60 + 1440) % 1440, (m + 60) % 1440])).length / doneT.length);
    const worst = nudgeIn.indexOf(Math.min(...nudgeIn));
    const shifted = hm((bs - 30 + 1440) % 1440);
    const nextNudges = [...nudges];
    nextNudges[worst] = (bs - 30 + 1440) % 1440;
    const nudgeStr = nextNudges.map(hm).join(", ");
    const mainTxt = mainT.length
      ? t("overview.sugg_main_count_tpl", { v0: mainT.length, v1: hm(median(mainT)) })
      : t("overview.sugg_main_few");
    out.push({
      mark: nudgeIn[worst] < 0.1,
      title: t("overview.sugg_peak_title_tpl", { v0: hm(bs), v1: hm(bs + 180), v2: Math.round((bn / doneT.length) * 100) }),
      why: t("overview.sugg_peak_why_tpl", {
        v0: nudges.map(hm).join("、"),
        v1: hm(nudges[worst]),
        v2: Math.round(nudgeIn[worst] * 100),
        v3: mainTxt,
      }),
      win: [bs, (bs + 180) % 1440],
      applyNudge: nudgeStr,
      expText: t("overview.sugg_exp_nudge_tpl", { v0: shifted }),
    });
  }

  const fp = rangeDays.map((d, k) => [k, d.first]).filter((x) => x[1] != null);
  if (fp.length >= 7) {
    const med = median(fp.map((x) => x[1]));
    const q = Math.max(3, Math.floor(fp.length / 4));
    const drift = median(fp.slice(-q).map((x) => x[1])) - median(fp.slice(0, q).map((x) => x[1]));
    const driftTxt = Math.abs(drift) < 20
      ? t("overview.sugg_drift_flat")
      : drift > 0
        ? t("overview.sugg_drift_later_tpl", { v0: dur(drift) })
        : t("overview.sugg_drift_earlier_tpl", { v0: dur(-drift) });
    const h0 = Math.max(0, Math.floor(med / 60) % 24 - 2);
    out.push({
      mark: Math.abs(drift) >= 60 || med - dayStartMin >= 120,
      title: t("overview.sugg_start_title_tpl", { v0: hm(med), v1: hm(dayStartMin), v2: dur(Math.max(0, med - dayStartMin)) }),
      why: t("overview.sugg_start_why_tpl", { v0: rangeDays.length, v1: driftTxt, v2: q, v3: dur(Math.max(0, med - dayStartMin)) }),
      warn: t("overview.sugg_start_warn_tpl", { v0: pad(h0) }),
      win: [(Math.floor(med / 60) * 60) % 1440, (Math.floor(med / 60) * 60 + 120) % 1440],
    });
  }

  const withLast = rangeDays.filter((d) => d.last != null);
  const lateDays = withLast.filter((d) => d.last >= 1440 + 60);
  if (withLast.length >= 5) {
    const maxLastDay = lateDays.length ? lateDays.reduce((a, d) => (d.last > a.last ? d : a)) : null;
    const lateTail = maxLastDay
      ? t("overview.sugg_late_max_tpl", { v0: maxLastDay.date.slice(5), v1: hm(maxLastDay.last) })
      : "";
    out.push({
      mark: lateDays.length / withLast.length > 0.4,
      title: t("overview.sugg_late_title_tpl", { v0: lateDays.length, v1: withLast.length }),
      why: t("overview.sugg_late_why_tpl", { v0: hm(median(withLast.map((d) => d.last))), v1: lateTail }),
      win: [0, 180],
    });
  }

  const blank = rangeDays.filter((d) => d.has && !d.humanMin && !d.doneN).length;
  const missing = rangeDays.filter((d) => !d.has).length;
  if (blank + missing > 0) {
    out.push({
      mark: (blank + missing) / rangeDays.length > 0.3,
      title: t("overview.sugg_blank_title_tpl", { v0: blank + missing }),
      why: t("overview.sugg_blank_why_tpl", { v0: blank, v1: missing }),
    });
  }

  const aiAway = rangeDays.reduce((n, d) => n + d.ai.reduce((m, [a, b]) => m + (d.last != null && a > d.last ? b - a : 0), 0), 0);
  const aiTot = rangeDays.reduce((n, d) => n + d.aiMin, 0);
  if (aiTot > 120) {
    out.push({
      mark: false,
      title: t("overview.sugg_ai_title_tpl", { v0: dur(aiTot), v1: Math.round((aiAway / aiTot) * 100) }),
      why: t("overview.sugg_ai_why_tpl", {
        v0: dur(aiTot / rangeDays.length),
        v1: dur(rangeDays.reduce((n, d) => n + d.humanMin, 0) / rangeDays.length),
      }),
      filterAi: true,
    });
  }

  return out;
}

export function formatOverviewSuggestionMarkdown(rangeDays, sugg) {
  const from = rangeDays[0]?.date || "";
  const to = rangeDays[rangeDays.length - 1]?.date || "";
  return `## ${t("overview.md_heading_tpl", { v0: from, v1: to })}\n- ${sugg.title}\n  - ${sugg.why}`;
}
