import { aiAgent, projectAiDay } from "./ai-core.js";
import { mergePreservedPomoCount } from "./cycle-dual-track.js";
import { projectDeckWork } from "./deck-work.js";
import { splitLines } from "./tokens.js";
import { resolveEffectiveAiProject } from "./deck-projects.js";
import { t } from "../i18n/index.js";
import { DEFAULTS } from "./constants.js";
import { mainOf, markMain, parseJournal } from "./journal.js";
import { applyWork, isAutoTask, resolveTaskActualMinutes, resolveTaskWorkSegments } from "./schedule.js";
import { spiralGeometry } from "./spiral-math.js";
import { isCountedDoneTask, isMainItem, isScheduledTask } from "./task-semantics.js";
import { addDaysYmd, cleanLabel, clock, dur, pad, projectDaySegs, unionMin, unionSegs, workKey } from "./time.js";

export const OVERVIEW_CACHE_VERSION = 9;
export const AI_PROJ_OTHER_KEY = "__other__";
export const AI_PROJ_MAX_TOP = 6;

export const OVERVIEW_KINDS = [
  { id: "main", labelKey: "overview.kind_main", color: "color-mix(in srgb, var(--naut-main) 45%, var(--naut-kw-done))", glyph: "main" },
  { id: "plan", labelKey: "overview.kind_plan", color: "var(--naut-kw-done)", glyph: "line" },
  { id: "unplan", labelKey: "overview.kind_unplan", color: "var(--naut-done)", glyph: "line" },
  { id: "event", labelKey: "overview.kind_event", color: "var(--naut-event)", glyph: "line" },
  { id: "game", labelKey: "overview.kind_game", color: "var(--naut-game)", glyph: "line" },
  { id: "done", labelKey: "overview.kind_done", color: "var(--naut-kw-done)", glyph: "done" },
  { id: "ai", labelKey: "overview.kind_ai", color: "var(--naut-ai)", glyph: "ai" },
];

export const OVERVIEW_KIND_MAP = Object.fromEntries(OVERVIEW_KINDS.map((k) => [k.id, k]));
const HUMAN_KINDS = new Set(["main", "plan", "unplan", "event", "game"]);
const SLEEP_LABEL_RE = /^(?:[😴🛏🛌]\uFE0F?\s*)?(?:睡觉|睡眠|sleep)(?:$|\s*[（(：:])/iu;

/**
 * Compute median of finite numbers (or `null` if empty).
 * @param {Array<number | null | undefined>} xs
 * @returns {number | null}
 */
export function median(xs) {
  const s = (xs || []).filter((x) => x != null && Number.isFinite(x)).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : null;
}

/**
 * Return unique 30-minute bin indices (`0..47`) touched by `[a, b)`.
 * @param {number} a
 * @param {number} b
 * @returns {number[]}
 */
export function halfHourBinsForSeg(a, b) {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return [];
  const out = [];
  const seen = new Set();
  const first = Math.floor(a / 30);
  const last = Math.floor((Math.min(b, a + 1440) - 0.001) / 30);
  for (let k = first; k <= last; k++) {
    const bin = ((k % 48) + 48) % 48;
    if (!seen.has(bin)) {
      seen.add(bin);
      out.push(bin);
    }
  }
  return out;
}

export const winLen = ([s, e]) => {
  const diff = e - s;
  if (diff >= 1440) return 1440;
  return ((diff % 1440) + 1440) % 1440;
};
export const inWin = (tm, w) => ((tm - w[0]) % 1440 + 1440) % 1440 <= winLen(w);

/**
 * Compute overlap minutes between interval `[a, b)` and modular 24h window `w`.
 */
export function overlapWin(a, b, w) {
  if (!w || !Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 0;
  let total = 0;
  const len = winLen(w);
  for (let k = -1; k <= 2; k++) {
    const ws = w[0] + k * 1440;
    total += Math.max(0, Math.min(b, ws + len) - Math.max(a, ws));
  }
  return total;
}

const rolloverKey = (label) => workKey(cleanLabel(String(label || "")))
  .replace(/\s+/g, "")
  .replace(/[，。,.!?！？]/g, "")
  .slice(0, 60);

const ymdToUtc = (ymd) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ""));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};

const isSleepEvent = (it) => Boolean(it?.morningSleep || SLEEP_LABEL_RE.test(cleanLabel(it?.label || "")));

/**
 * Normalize raw AI project name (strip trailing slashes, drop unknown `?` / `~`).
 * @param {string} [raw]
 * @returns {string}
 */
export function normalizeAiProjectName(raw = "") {
  const s = String(raw || "").trim().replace(/[\\/]+$/, "");
  if (!s || s === "?" || s === "~") return "";
  return s;
}

/**
 * Extract project name from an Agent Deck task label such as `「proj」->「task」`.
 * @param {string} [label]
 * @returns {string}
 */
export function extractAiProjectName(label = "") {
  const s = String(label || "").trim();
  if (!s) return "";
  const arrowM = /「([^」]{1,60})」\s*(?:->|→|=>)\s*「/u.exec(s);
  if (arrowM) return normalizeAiProjectName(arrowM[1]);
  const leadM = /^(?:🤖\s*)?(?:\*\*|__)?「([^」]{1,60})」/u.exec(s);
  if (leadM) return normalizeAiProjectName(leadM[1]);
  return "";
}

/** Return a day's AI project segments without resurrecting all-hidden days (`aiProj: []`). */
export function dayAiProjectList(d) {
  return Array.isArray(d?.aiProj) ? d.aiProj : (d?.ai || []).map(([a, b]) => ({ a, b, p: "" }));
}

/** Return journal AI task segments excluding entries resolved as hidden projects. */
export function dayVisibleAiTasks(d) {
  return (d?.aiTasks || []).filter((sg) => sg && !sg.pHidden);
}

/** Return journal AI completion points excluding entries resolved as hidden projects. */
export function dayVisibleAiPts(d) {
  return (d?.aiPts || []).filter((pt) => pt && !pt.pHidden);
}

/**
 * Extract a compact, JSON-serializable single-day overview summary from a journal note and sidecars.
 */
export function extractOverviewDay({
  dateStr,
  dayKey,
  path = "",
  has = false,
  content = "",
  cfg = DEFAULTS,
  now = 0,
  isToday = false,
  bounds = null,
  aiDay = null,
  gameSegs = [],
  autoKeys = null,
  projectRegistry = null,
  pomoDone = [],
  pomoInterrupted = [],
  prevPomoN = 0,
  hasPomoEntry = undefined,
} = {}) {
  const segs = [];
  const pts = [];
  const ai = [];
  const open = [];
  const est = [];
  let main = [];
  let mainTotal = 0;
  let mainDone = 0;
  let logN = 0;

  for (const [a, b] of projectDaySegs(aiDay?.segs, cfg)) {
    const end = Math.min(b, a + 1440);
    if (end > a) ai.push([Math.round(a), Math.round(end)]);
  }
  const byProjMap = new Map();
  const byProjAgMap = new Map();
  let hiddenAiCount = 0;
  for (const item of aiDay?.list || []) {
    const res = resolveEffectiveAiProject(
      projectRegistry,
      { cwd: item?.cwd, dir: item?.dir, proj: item?.proj, project: item?.project, sid: item?.sid, assignedProject: item?.assignedProject, remoteHost: item?.remoteHost },
      item?.dir || item?.proj || item?.project,
    );
    if (res.hidden) {
      hiddenAiCount++;
      continue;
    }
    const p = normalizeAiProjectName(res.name);
    const ag = aiAgent(item);
    const title = String(item?.title || item?.label || "").trim().slice(0, 48);
    const agKey = `${p}\0${ag}\0${title}`;
    for (const [a, b] of projectDaySegs(item?.segs, cfg)) {
      const end = Math.min(b, a + 1440);
      if (end > a) {
        if (!byProjMap.has(p)) byProjMap.set(p, []);
        byProjMap.get(p).push([Math.round(a), Math.round(end)]);
        if (!byProjAgMap.has(agKey)) byProjAgMap.set(agKey, { p, ag, t: title, segs: [] });
        byProjAgMap.get(agKey).segs.push([Math.round(a), Math.round(end)]);
      }
    }
  }
  const aiProj = [];
  for (const [p, segList] of byProjMap.entries()) {
    for (const [a, b] of unionSegs(segList)) {
      if (b > a) aiProj.push({ a: Math.round(a), b: Math.round(b), p });
    }
  }
  if (!aiProj.length && ai.length && !hiddenAiCount) {
    for (const [a, b] of ai) aiProj.push({ a, b, p: "" });
  }
  aiProj.sort((x, y) => x.a - y.a || x.b - y.b);
  const aiSegs = [];
  for (const bucket of byProjAgMap.values()) {
    for (const [a, b] of unionSegs(bucket.segs)) {
      if (b > a) {
        aiSegs.push({
          a: Math.round(a),
          b: Math.round(b),
          p: bucket.p,
          ag: bucket.ag,
          ...(bucket.t ? { t: bucket.t } : {}),
        });
      }
    }
  }
  aiSegs.sort((x, y) => x.a - y.a || x.b - y.b);
  const aiSessions = Number(aiDay?.sessions) || 0;
  const aiModels = {};
  for (const [m, v] of Object.entries(aiDay?.models || {})) {
    const key = String(m || "").trim();
    const tok = typeof v === "number" ? v : (Number(v?.out || 0) + Number(v?.fresh || 0));
    if (key && Number.isFinite(tok) && tok > 0) aiModels[key] = Math.round(tok);
  }
  const aiAgents = {};
  for (const [ag, row] of Object.entries(aiDay?.by || {})) {
    const key = String(ag || "").trim();
    const wall = Math.round(Number(row?.wall) || 0);
    if (key && wall > 0) aiAgents[key] = wall;
  }
  if (!Object.keys(aiAgents).length && (Number(aiDay?.wall) || 0) > 0) {
    aiAgents.claude = Math.round(Number(aiDay.wall));
  }

  const gameIntervals = [];
  for (const g of gameSegs || []) {
    const ga = Number(g?.[0]), gb = Number(g?.[1]);
    if (!Number.isFinite(ga) || !Number.isFinite(gb) || gb <= ga) continue;
    const name = String(g?.[2] || "").trim();
    gameIntervals.push([ga, gb]);
    segs.push({ a: Math.round(ga), b: Math.round(gb), k: "game", l: name ? `🎮 ${name}` : "🎮" });
  }
  const coveredByGameLog = (a, b) => gameIntervals.some(([ga, gb]) => Math.min(b, gb) > Math.max(a, ga));

  if (has && content) {
    const items = parseJournal(content, cfg);
    const M = mainOf(content);
    markMain(items, M);
    if (aiDay?._fromDeck) projectDeckWork(items, splitLines(content), projectAiDay(aiDay, cfg));
    applyWork(items, cfg, dayKey, isToday ? now : 0, isToday ? 0 : -1, bounds || {});
    const mTasks = M?.tasks || [];
    mainTotal = mTasks.length;
    mainDone = mTasks.filter((tk) => tk.state === "done").length;
    main = mTasks.map((tk) => ({ l: tk.label, s: tk.state, line: tk.line }));

    const resolveJournalAiProj = (label) => {
      const raw = extractAiProjectName(label);
      const res = resolveEffectiveAiProject(projectRegistry, { proj: raw }, raw);
      return { p: res.hidden ? "" : normalizeAiProjectName(res.name), pHidden: Boolean(res.hidden) };
    };

    for (const it of items) {
      if (it.kind === "log") {
        logN++;
        continue;
      }
      const isMain = isMainItem(it);
      if (it.kind === "event" && it.start != null && it.end > it.start) {
        if (!isSleepEvent(it)) {
          segs.push({ a: Math.round(it.start), b: Math.round(it.end), k: "event", l: it.label, line: it.line });
        }
        continue;
      }
      if (isScheduledTask(it) && it.state === "open" && !isAutoTask(it, autoKeys)) {
        const workedSegs = resolveTaskWorkSegments(it).filter(([a, b]) => b > a);
        const openKind = isMain ? "main" : (it.explicitDur || it.est > 0 || it.prio) ? "plan" : "unplan";
        const openProj = /🤖/u.test(it.label || "") ? resolveJournalAiProj(it.label) : null;
        for (const [a, b] of workedSegs) {
          segs.push({
            a: Math.round(a),
            b: Math.round(b),
            k: openKind,
            l: it.label,
            line: it.line,
            ...(openProj ? { p: openProj.p, ...(openProj.pHidden ? { pHidden: true } : {}) } : {}),
          });
        }
        open.push({
          l: it.label,
          line: it.line,
          ...(it.prio || isMain ? { p: 1 } : {}),
          ...(it.explicitDur ? { est: Math.round(it.dur) } : {}),
        });
        continue;
      }
      if (!isCountedDoneTask(it)) continue;

      const auto = isAutoTask(it, autoKeys) || /🤖/u.test(it.label || "");
      if (it.est > 0 && !auto) {
        const act = resolveTaskActualMinutes(it);
        if (act >= 1) est.push({ l: it.label, est: Math.round(it.est), act: Math.round(act), line: it.line });
      }
      const k = it.game
        ? "game"
        : auto
          ? "ai"
          : isMain
            ? "main"
            : (it.explicitDur || it.est > 0 || it.prio)
              ? "plan"
              : "unplan";
      const aiProjMeta = (k === "ai" || auto) ? resolveJournalAiProj(it.label) : null;
      const aiWho = (k === "ai" || auto) ? String(it.clock?.who || "").trim() : "";
      const taskSegs = resolveTaskWorkSegments(it).filter(([a, b]) => b > a);
      for (const [a, b] of taskSegs) {
        if (k === "game" && coveredByGameLog(a, b)) continue;
        segs.push({
          a: Math.round(a),
          b: Math.round(b),
          k,
          l: it.label,
          line: it.line,
          ...(aiProjMeta ? { p: aiProjMeta.p, ...(aiProjMeta.pHidden ? { pHidden: true } : {}) } : {}),
          ...(aiWho ? { ag: aiWho } : {}),
        });
      }
      const at = it.doneAt ?? (taskSegs.length ? taskSegs[taskSegs.length - 1][1] : null);
      if (at != null && Number.isFinite(at)) {
        pts.push({
          t: Math.round(at),
          k: isMain ? "mainDone" : "done",
          l: it.label,
          line: it.line,
          hasSeg: taskSegs.length > 0,
          ...(auto ? { isAi: true, p: aiProjMeta?.p || "", ...(aiProjMeta?.pHidden ? { pHidden: true } : {}), ...(aiWho ? { ag: aiWho } : {}) } : {}),
        });
      }
    }
  }

  const freshPomoN = (Array.isArray(pomoDone) ? pomoDone.length : 0)
    + (Array.isArray(pomoInterrupted) ? pomoInterrupted.length : 0);
  const pomoN = mergePreservedPomoCount(
    freshPomoN,
    prevPomoN,
    hasPomoEntry ?? (freshPomoN > 0),
    isToday,
  );

  return {
    date: dateStr,
    dayKey,
    path,
    has: Boolean(has),
    segs,
    pts,
    ai,
    aiProj,
    aiSegs,
    aiSessions,
    aiModels,
    aiAgents,
    mainTotal,
    mainDone,
    main,
    open,
    est,
    logN,
    pomoN,
  };
}

/**
 * Build derived multi-day overview model from chronological day summaries (oldest -> newest).
 */
export function buildOverviewModel(rawDays = [], cfg = DEFAULTS) {
  const days = [];
  const dayIdxMap = new Map();

  for (let i = 0; i < rawDays.length; i++) {
    const src = rawDays[i];
    const utc = ymdToUtc(src.date);
    const dt = utc != null ? new Date(utc) : new Date();
    const wd = utc != null ? (dt.getUTCDay() + 6) % 7 : 0;

    const allSegs = (src.segs || []).filter((s) => s && s.b > s.a);
    const isAiSeg = (s) => s.k === "ai" || /🤖/u.test(s.l || "");
    const segs = allSegs.filter((s) => HUMAN_KINDS.has(s.k) && !isAiSeg(s));
    const resolveTaskP = (s) => (s.p !== undefined ? normalizeAiProjectName(s.p) : extractAiProjectName(s.l));
    const aiTasks = allSegs.filter(isAiSeg).map((s) => ({ ...s, p: resolveTaskP(s) }));
    const ai = (src.ai || []).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a);
    const aiProj = Array.isArray(src.aiProj)
      ? src.aiProj.filter((s) => s && Number.isFinite(s.a) && Number.isFinite(s.b) && s.b > s.a)
        .map((s) => ({ a: s.a, b: s.b, p: normalizeAiProjectName(s.p) }))
      : ai.map(([a, b]) => ({ a, b, p: "" }));
    const aiSegs = Array.isArray(src.aiSegs)
      ? src.aiSegs.filter((s) => s && Number.isFinite(s.a) && Number.isFinite(s.b) && s.b > s.a)
        .map((s) => ({ a: s.a, b: s.b, p: normalizeAiProjectName(s.p), ag: String(s.ag || ""), ...(s.t ? { t: String(s.t) } : {}) }))
      : [];
    const pts = (src.pts || []).filter((p) => !p.isAi && !/🤖/u.test(p.l || ""));
    const aiPts = (src.pts || []).filter((p) => p.isAi || /🤖/u.test(p.l || ""))
      .map((pt) => ({ ...pt, p: resolveTaskP(pt) }));

    const starts = [...segs.map((s) => s.a), ...pts.map((p) => p.t)];
    const ends = [...segs.map((s) => s.b), ...pts.map((p) => p.t)];
    const first = starts.length ? Math.min(...starts) : null;
    const last = ends.length ? Math.max(...ends) : null;
    const segStart = segs.length ? Math.min(...segs.map((s) => s.a)) : null;
    const segEnd = segs.length ? Math.max(...segs.map((s) => s.b)) : null;
    const firstSrc = first == null ? null : (segStart != null && segStart <= first ? "seg" : "pt");
    const lastSrc = last == null ? null : (segEnd != null && segEnd >= last ? "seg" : "pt");

    const humanMin = Math.round(unionMin(segs.map((s) => [s.a, s.b])));
    const aiMin = Math.round(unionMin([...ai, ...aiTasks.map((s) => [s.a, s.b])]));
    const doneN = pts.length;
    const pointOnlyDoneN = pts.filter((p) => !p.hasSeg).length;
    const vol = Math.round(humanMin + pointOnlyDoneN * 15);
    const lens = segs.map((s) => s.b - s.a);
    const segN = lens.length;
    const shortN = lens.filter((x) => x < 15).length;
    const avgLen = segN ? lens.reduce((a, b) => a + b, 0) / segN : 0;
    const open = src.open || [];

    const day = {
      i,
      date: src.date,
      dayKey: src.dayKey || src.date,
      path: src.path || "",
      wd,
      has: Boolean(src.has),
      segs,
      aiTasks,
      ai,
      aiProj,
      aiSegs,
      aiProjCount: new Set(aiProj.map((s) => s.p).filter(Boolean)).size,
      pts,
      aiPts,
      aiSessions: src.aiSessions || 0,
      aiModels: src.aiModels && typeof src.aiModels === "object" ? src.aiModels : {},
      aiAgents: src.aiAgents && typeof src.aiAgents === "object" ? src.aiAgents : {},
      logN: Math.max(0, Number(src.logN) || 0),
      pomoN: Math.max(0, Number(src.pomoN) || 0),
      vaultNotesN: Math.max(0, Number(src.vaultNotesN) || 0),
      mainTotal: src.mainTotal || 0,
      mainDone: src.mainDone || 0,
      mainList: src.main || [],
      open,
      est: src.est || [],
      first,
      last,
      firstSrc,
      lastSrc,
      cover: segs.length ? "seg" : pts.length ? "pt" : "none",
      humanMin,
      aiMin,
      doneN,
      vol,
      listed: doneN + open.length,
      segN,
      shortN,
      avgLen,
      fragmented: segN >= 5 && shortN / segN >= 0.5,
      game: segs.some((s) => s.k === "game"),
      rolled: [],
    };
    days.push(day);
    dayIdxMap.set(day.date, i);
  }

  // Compute rollover streak per open item, skipping missing-journal days (`!has`).
  const openKeySets = days.map((d) => new Set(d.open.map((o) => rolloverKey(o.l))));
  for (let i = 0; i < days.length; i++) {
    const d = days[i];
    d.rolled = d.open.map((o) => {
      const k = rolloverKey(o.l);
      let age = 0;
      for (let j = i - 1; j >= 0; j--) {
        if (!days[j].has) continue;
        if (openKeySets[j].has(k)) age++;
        else break;
      }
      return { ...o, age };
    });
  }

  const nudges = String(cfg?.mainNudge || "")
    .split(/[,，]\s*/)
    .filter(Boolean)
    .map((s) => {
      const [h, m] = s.split(":").map(Number);
      return Number.isFinite(h) ? (h * 60 + (m || 0)) % 1440 : null;
    })
    .filter((v) => v != null);

  return {
    days,
    dayIdxMap,
    dayStartMin: (Number(cfg?.dayStart) || 7) * 60,
    nudges,
  };
}

/**
 * Summarize the typical day across up to `lookback` recorded days prior to `focusIdx`.
 */
export function typicalDayOf(days, focusIdx, lookback = 28) {
  const base = [];
  for (let j = Math.max(0, focusIdx - 1); j >= 0 && base.length < lookback; j--) {
    if (days[j]?.cover !== "none") base.push(days[j]);
  }
  const share = new Array(48).fill(0);
  for (const d of base) {
    const hit = new Set();
    for (const s of d.segs) {
      for (const bin of halfHourBinsForSeg(s.a, s.b)) hit.add(bin);
    }
    for (const p of d.pts) {
      hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
    }
    for (const b of hit) share[b]++;
  }
  return {
    n: base.length,
    share: share.map((v) => (base.length ? v / base.length : 0)),
    first: median(base.map((d) => d.first)),
    last: median(base.map((d) => d.last)),
    vol: median(base.map((d) => d.vol)),
  };
}

/**
 * Group `days` into single-day or Monday-anchored week rings for the multi-day dial.
 */
export function groupDialUnits(days, unit = "day") {
  if (unit !== "week") return (days || []).map((d) => ({ days: [d], d }));
  const out = [];
  for (const d of days || []) {
    if (!out.length || d.wd === 0) out.push({ days: [] });
    out[out.length - 1].days.push(d);
  }
  return out;
}

/**
 * Compute time-window statistics across `days` using unioned segments (no overlap double-counting).
 */
export function computeWindowStats(win, days = []) {
  let act = 0, hum = 0, ai = 0, done = 0, main = 0, frag = 0, allDone = 0;
  for (const d of days) {
    let touched = false;
    const humanMerged = unionSegs(d.segs.map((s) => [s.a, s.b]));
    for (const [a, b] of humanMerged) {
      const o = overlapWin(a, b, win);
      if (o > 0) {
        touched = true;
        hum += o;
      }
    }
    for (const s of d.segs) {
      if (s.b - s.a < 15 && overlapWin(s.a, s.b, win) > 0) frag++;
    }
    const aiMerged = unionSegs([...d.ai, ...d.aiTasks.map((x) => [x.a, x.b])]);
    for (const [a, b] of aiMerged) {
      ai += overlapWin(a, b, win);
    }
    for (const p of d.pts) {
      allDone++;
      if (inWin(p.t, win)) {
        touched = true;
        done++;
        if (p.k === "mainDone") main++;
      }
    }
    if (touched) act++;
  }
  return {
    days: days.length,
    act,
    hum: Math.round(hum),
    ai: Math.round(ai),
    done,
    main,
    frag,
    share: allDone ? done / allDone : 0,
    avg: act ? hum / act : 0,
    aiDay: ai / Math.max(1, days.length),
  };
}

/**
 * Compute calendar period slots and merged missing-day spans for 2-turn cycle spirals.
 */
export function computeCyclePeriod(days, dayIdxMap, focusIdx, cycle = "week") {
  const focusDay = days[focusIdx] || days[days.length - 1];
  if (!focusDay) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(focusDay.date);
  if (!m) return null;
  const y = +m[1], mo = +m[2];

  let startStr = focusDay.date;
  let len = 7;
  let title = focusDay.date;
  let sub = String(y);

  if (cycle === "week") {
    startStr = addDaysYmd(focusDay.date, -focusDay.wd);
    len = 7;
    const endStr = addDaysYmd(startStr, 6);
    title = `${startStr.slice(5).replace("-", "/")}–${endStr.slice(5).replace("-", "/")}`;
    sub = startStr.slice(0, 4);
  } else if (cycle === "month") {
    startStr = `${y}-${pad(mo)}-01`;
    len = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    title = t("overview.month_title_tpl", { v0: mo });
    sub = String(y);
  } else if (cycle === "quarter") {
    const q = Math.floor((mo - 1) / 3) + 1;
    const qStartMo = (q - 1) * 3 + 1;
    startStr = `${y}-${pad(qStartMo)}-01`;
    const endUtc = Date.UTC(y, qStartMo + 2, 1);
    len = Math.round((endUtc - Date.UTC(y, qStartMo - 1, 1)) / 86400000);
    title = `Q${q}`;
    sub = String(y);
  } else {
    startStr = `${y}-01-01`;
    len = Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000);
    title = String(y);
    sub = "";
  }

  const slots = [];
  const missingSpans = [];
  let missStart = null;
  for (let k = 0; k < len; k++) {
    const dateStr = addDaysYmd(startStr, k);
    const utc = ymdToUtc(dateStr);
    const dt = new Date(utc);
    const idx = dayIdxMap.get(dateStr);
    const d = idx != null ? days[idx] : null;
    slots.push({
      k,
      date: dateStr,
      dom: dt.getUTCDate(),
      month: dt.getUTCMonth() + 1,
      wd: (dt.getUTCDay() + 6) % 7,
      d,
    });
    if (!d || !d.has) {
      if (missStart == null) missStart = k;
    } else if (missStart != null) {
      missingSpans.push([missStart, k]);
      missStart = null;
    }
  }
  if (missStart != null) missingSpans.push([missStart, len]);

  return {
    cycle,
    startStr,
    endStr: addDaysYmd(startStr, len - 1),
    len,
    slots,
    missingSpans,
    title,
    sub,
  };
}

// ---------- shared SVG geometry helpers ----------

export const f1 = (n) => n.toFixed(1);

export const unitFirst = (u) => median(u.days.map((d) => d.first));

export const unitLast = (u) => median(u.days.map((d) => d.last));

/**
 * Format the multiline hover tooltip text for a single day across Overview views.
 */
export function formatOverviewDayTip(d, { withListed = false, showEmptyTimeHint = true } = {}) {
  const wdNames = t("overview.weekdays_short").split("|");
  const lines = [
    `${d.date} ${wdNames[d.wd] || ""}`.trim(),
    t("overview.tip_day_summary_tpl", { v0: dur(d.humanMin), v1: d.doneN, v2: dur(d.aiMin) }),
  ];
  if (d.mainTotal) lines.push(t("overview.tip_day_main_tpl", { v0: d.mainDone, v1: d.mainTotal }));
  if (d.first != null && d.last != null) lines.push(t("overview.tip_day_span_tpl", { v0: clock(d.first), v1: clock(d.last) }));
  if (withListed && d.listed) lines.push(t("overview.tip_plan_fulfill_tpl", { v0: d.doneN, v1: d.listed }));
  if (!d.has) lines.push(t("overview.no_journal_paren"));
  else if (showEmptyTimeHint && !d.humanMin && !d.doneN) lines.push(t("overview.journal_without_time_paren"));
  return lines.join("\n");
}

export const angle24 = (m) => ((((m % 1440) + 1440) % 1440) / 1440) * 2 * Math.PI - Math.PI / 2;

export const polarPoint = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

export function arcPath24(cx, cy, r, m1, m2) {
  if (!Number.isFinite(m1) || !Number.isFinite(m2) || !(r > 0)) return "";
  const span = Math.min(1440, m2 - m1);
  if (span <= 0) return "";
  const [x1, y1] = polarPoint(cx, cy, r, angle24(m1));
  if (span >= 720) {
    const [xm, ym] = polarPoint(cx, cy, r, angle24(m1 + span / 2));
    const [x2, y2] = span >= 1440 ? [x1, y1] : polarPoint(cx, cy, r, angle24(m1 + span));
    return `M${f1(x1)},${f1(y1)}A${f1(r)},${f1(r)} 0 0 1 ${f1(xm)},${f1(ym)}A${f1(r)},${f1(r)} 0 0 1 ${f1(x2)},${f1(y2)}`;
  }
  const [x2, y2] = polarPoint(cx, cy, r, angle24(m1 + span));
  return `M${f1(x1)},${f1(y1)}A${f1(r)},${f1(r)} 0 0 1 ${f1(x2)},${f1(y2)}`;
}

export function sectorPath24(cx, cy, r1, r2, m1, m2) {
  if (!Number.isFinite(m1) || !Number.isFinite(m2) || !(r2 > 0) || r1 < 0) return "";
  const span = Math.min(1440, m2 - m1);
  if (span <= 0) return "";
  const [a, b] = polarPoint(cx, cy, r2, angle24(m1));
  const [g, h] = polarPoint(cx, cy, r1, angle24(m1));
  if (span >= 720) {
    const [am, bm] = polarPoint(cx, cy, r2, angle24(m1 + span / 2));
    const [c, d] = span >= 1440 ? [a, b] : polarPoint(cx, cy, r2, angle24(m1 + span));
    const [e, f] = span >= 1440 ? [g, h] : polarPoint(cx, cy, r1, angle24(m1 + span));
    const [em, fm] = polarPoint(cx, cy, r1, angle24(m1 + span / 2));
    return (
      `M${f1(a)},${f1(b)}A${f1(r2)},${f1(r2)} 0 0 1 ${f1(am)},${f1(bm)}A${f1(r2)},${f1(r2)} 0 0 1 ${f1(c)},${f1(d)}` +
      `L${f1(e)},${f1(f)}A${f1(r1)},${f1(r1)} 0 0 0 ${f1(em)},${f1(fm)}A${f1(r1)},${f1(r1)} 0 0 0 ${f1(g)},${f1(h)}Z`
    );
  }
  const [c, d] = polarPoint(cx, cy, r2, angle24(m1 + span));
  const [e, f] = polarPoint(cx, cy, r1, angle24(m1 + span));
  return `M${f1(a)},${f1(b)}A${f1(r2)},${f1(r2)} 0 0 1 ${f1(c)},${f1(d)}L${f1(e)},${f1(f)}A${f1(r1)},${f1(r1)} 0 0 0 ${f1(g)},${f1(h)}Z`;
}

/**
 * Compute circular mean direction and concentration (R in [0, 1]) from 48 half-hour histogram bins.
 * @param {number[]} hist
 * @returns {{ meanMin: number, angle: number, concentration: number, dx: number, dy: number } | null}
 */
export function computeRhythmGravity(hist) {
  if (!Array.isArray(hist) || hist.length < 48) return null;
  let total = 0;
  let sx = 0;
  let sy = 0;
  for (let b = 0; b < 48; b++) {
    const w = Number(hist[b]) || 0;
    if (!(w > 0)) continue;
    const a = angle24(b * 30 + 15);
    total += w;
    sx += w * Math.cos(a);
    sy += w * Math.sin(a);
  }
  if (!(total > 0)) return null;
  const dx = sx / total;
  const dy = sy / total;
  const concentration = Math.min(1, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  let norm = angle + Math.PI / 2;
  if (norm < 0) norm += 2 * Math.PI;
  const meanMin = Math.round((norm / (2 * Math.PI)) * 1440) % 1440;
  return { meanMin, angle, concentration, dx, dy };
}

/**
 * Count days with AI activity in each of the 48 half-hour bins across `days`.
 * @param {Array<{ ai?: Array<[number, number]>, aiTasks?: Array<{ a: number, b: number }> }>} days
 * @returns {number[]}
 */
export function aiHalfHourHist(days = []) {
  const hist = new Array(48).fill(0);
  for (const d of days) {
    const hit = new Set();
    for (const [a, b] of d?.ai || []) {
      for (const bin of halfHourBinsForSeg(a, b)) hit.add(bin);
    }
    for (const sg of d?.aiTasks || []) {
      for (const bin of halfHourBinsForSeg(sg.a, sg.b)) hit.add(bin);
    }
    for (const bin of hit) hist[bin]++;
  }
  return hist;
}

/**
 * Rank top AI projects across `days` (strictly grouped by project, ignoring agent) and assign Top-N tokens.
 * @param {Array<Record<string, any>>} days
 * @param {number} [topN]
 */
export function buildAiProjectPalette(days = [], topN = AI_PROJ_MAX_TOP) {
  const stats = new Map();
  let untaggedMin = 0;

  for (const d of days) {
    const byProj = new Map();
    const pushSeg = (a, b, rawP) => {
      if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return;
      const p = normalizeAiProjectName(rawP);
      if (!byProj.has(p)) byProj.set(p, []);
      byProj.get(p).push([a, b]);
    };
    for (const sg of dayAiProjectList(d)) pushSeg(sg.a, sg.b, sg.p);
    for (const sg of dayVisibleAiTasks(d)) pushSeg(sg.a, sg.b, sg.p ?? extractAiProjectName(sg.l));

    for (const [p, segList] of byProj.entries()) {
      const m = unionMin(segList);
      if (!(m > 0)) continue;
      if (!p) {
        untaggedMin += m;
        continue;
      }
      const cur = stats.get(p) || { name: p, min: 0, days: 0 };
      cur.min += m;
      cur.days += 1;
      stats.set(p, cur);
    }
  }

  const sorted = [...stats.values()].sort((a, b) => (b.min - a.min) || a.name.localeCompare(b.name));
  const top = sorted.slice(0, Math.max(0, topN)).map((item, rank) => {
    const token = `--naut-proj-${rank}`;
    return {
      key: item.name,
      label: item.name,
      min: Math.round(item.min),
      days: item.days,
      rank,
      token,
      color: `var(${token})`,
      isOther: false,
    };
  });
  const byName = new Map(top.map((item) => [item.key, item]));
  const tail = sorted.slice(top.length);
  const otherMin = Math.round(untaggedMin + tail.reduce((acc, item) => acc + item.min, 0));
  const otherCount = tail.length;
  const totalMin = Math.round(untaggedMin + sorted.reduce((acc, item) => acc + item.min, 0));

  const resolve = (rawP) => {
    const clean = normalizeAiProjectName(rawP);
    if (clean && byName.has(clean)) return byName.get(clean);
    return {
      key: AI_PROJ_OTHER_KEY,
      label: clean,
      rank: top.length,
      token: "--naut-proj-other",
      color: "var(--naut-proj-other)",
      isOther: true,
    };
  };
  const matches = (rawP, filterKey) => {
    if (!filterKey) return true;
    const res = resolve(rawP);
    return filterKey === AI_PROJ_OTHER_KEY ? res.isOther : res.key === filterKey;
  };

  return { top, otherMin, otherCount, totalMin, byName, resolve, matches };
}

export function cycleSpiralPoint(cx, cy, r0, r1, f, off = 0) {
  const r = r0 - f * (r0 - r1) + off;
  const a = f * 4 * Math.PI - Math.PI / 2;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

export function cycleSpiralPath(cx, cy, r0, r1, f1Frac, f2Frac, off = 0) {
  if (!(f2Frac > f1Frac)) return "";
  const n = Math.max(2, Math.ceil((f2Frac - f1Frac) * 720));
  let path = "";
  for (let j = 0; j <= n; j++) {
    const [x, y] = cycleSpiralPoint(cx, cy, r0, r1, f1Frac + ((f2Frac - f1Frac) * j) / n, off);
    path += `${j ? "L" : "M"}${f1(x)},${f1(y)}`;
  }
  return path;
}

export function daySpiralGeometry(ds = 420) {
  return spiralGeometry(ds, ds + 1440);
}

/**
 * Duration (ms) for multi-day concentric dial growth-ring playback.
 * @param {number} ringCount
 * @returns {number}
 */
export function dialPlaybackDurationMs(ringCount) {
  const n = Math.max(1, Number(ringCount) || 1);
  return Math.min(7200, Math.max(2600, 1800 + n * 120));
}

/**
 * Smooth ease curve matching the daily spiral playback feel.
 * @param {number} p
 * @returns {number}
 */
export function dialPlaybackEase(p) {
  const t = Math.min(1, Math.max(0, Number(p) || 0));
  return 0.35 * t + 0.65 * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

/**
 * Precompute cumulative 48-bin petal & rhythm-gravity frames per concentric dial unit.
 * @param {Array<{ days: Array<Record<string, any>> }>} units
 * @param {{ filter?: string, showAi?: boolean }} [opts]
 */
export function buildDialPlaybackFrames(units, { filter = "all", showAi = false } = {}) {
  if (!Array.isArray(units) || !units.length) return [];
  const segOn = (k) => filter === "all" || filter === k;
  const ptOn = (p) => filter === "all" || filter === "done" || (p.k === "mainDone" && filter === "main");
  const wantAiHist = Boolean(showAi && filter !== "ai");
  const hist = new Array(48).fill(0);
  const aiHist = wantAiHist ? new Array(48).fill(0) : null;
  const frames = [];

  for (let k = 0; k < units.length; k++) {
    const days = units[k]?.days || [];
    for (const d of days) {
      const hit = new Set();
      const segs = filter === "ai"
        ? [...(d.ai || []).map(([a, b]) => ({ a, b })), ...(d.aiTasks || [])]
        : filter === "done"
          ? []
          : (d.segs || []).filter((x) => segOn(x.k));
      for (const sg of segs) {
        for (const bin of halfHourBinsForSeg(sg.a, sg.b)) hit.add(bin);
      }
      if (filter !== "ai") {
        for (const p of d.pts || []) {
          if (ptOn(p)) hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
        }
      }
      for (const bin of hit) hist[bin]++;

      if (aiHist) {
        const aiHit = new Set();
        for (const [a, b] of d.ai || []) {
          for (const bin of halfHourBinsForSeg(a, b)) aiHit.add(bin);
        }
        for (const sg of d.aiTasks || []) {
          for (const bin of halfHourBinsForSeg(sg.a, sg.b)) aiHit.add(bin);
        }
        for (const bin of aiHit) aiHist[bin]++;
      }
    }
    const lastDay = days[days.length - 1] || {};
    const histSnap = [...hist];
    const aiSnap = aiHist ? [...aiHist] : null;
    frames.push({
      ringCount: k + 1,
      endDate: lastDay.date || "",
      hist: histSnap,
      hmax: Math.max(1, ...histSnap),
      primary: computeRhythmGravity(histSnap),
      aiHist: aiSnap,
      ai: aiSnap ? computeRhythmGravity(aiSnap) : null,
    });
  }
  return frames;
}
