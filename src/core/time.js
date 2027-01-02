import { SCHEDULE_PRESETS } from "./constants.js";
import { t } from "../i18n/index.js";

const PAD2 = Array.from({ length: 60 }, (_, i) => (i < 10 ? "0" : "") + i);
export const pad = (n) => (n >= 0 && n < 60 && (n | 0) === n ? PAD2[n] : String(n).padStart(2, "0"));

export function currentClockHHMM(nowDate = new Date()) {
  return `${pad(nowDate.getHours())}:${pad(nowDate.getMinutes())}`;
}

export const clock = (tMin) => {
  const m = ((Math.round(tMin) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};

export const clockDay = (tMin) => (tMin >= 1440 ? t("review.1_tpl", { v0: clock(tMin) }) : clock(tMin));

export const clockRange = (a, b) => (a >= 1440
  ? t("review.1_1_tpl", { v0: clock(a), v1: clock(b) })
  : b > 1440
    ? t("review.1_2_tpl", { v0: clock(a), v1: clock(b) })
    : `${clock(a)}–${clock(b)}`);

export function dur(m) {
  m = Math.round(m);
  if (m < 0) return `-${dur(-m)}`;
  const h = Math.floor(m / 60), r = m % 60;
  return h ? (r ? `${h}h${r}m` : `${h}h`) : `${r}m`;
}

export const durTag = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? (m % 60) + "m" : ""}` : `${Math.max(1, Math.round(m))}m`);
export const signed = (m) => (m > 0 ? `+${dur(m)}` : m < 0 ? `−${dur(-m)}` : "±0");
export const elapsedText = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};

export const FMT_TOKEN_RE = /\[[^\]]*\]|YYYY|YY|MM|M|DD|D/g;

export function fmtDate(d, fmt) {
  if (d && !(d instanceof Date) && typeof d.format === "function") return d.format(fmt);
  const dt = d instanceof Date ? d : new Date(d);
  const map = {
    YYYY: dt.getFullYear(),
    YY: pad(dt.getFullYear() % 100),
    MM: pad(dt.getMonth() + 1),
    M: dt.getMonth() + 1,
    DD: pad(dt.getDate()),
    D: dt.getDate(),
  };
  return String(fmt || "YYYY-MM-DD").replace(FMT_TOKEN_RE, (tk) => (tk[0] === "[" ? tk.slice(1, -1) : map[tk]));
}

export function addDaysYmd(ymd, deltaDays) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ""));
  if (!m) return String(ymd || "");
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + deltaDays));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function isoWeekFromDayStr(raw, cfgFormat = "YYYY_MM_DD") {
  const s = String(raw || "").trim();
  /** @type {string[] | null} */
  let m = /^(\d{4})[-_/.](\d{1,2})[-_/.](\d{1,2})$/.exec(s);
  if (!m) {
    const clean = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (clean) m = clean;
  }
  if (!m && cfgFormat) {
    const dig = s.match(/\d+/g);
    if (dig && dig.length >= 3 && dig[0].length === 4) {
      m = [s, dig[0], dig[1], dig[2]];
    }
  }
  if (!m) return "—";
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "—";
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${pad(weekNo)}`;
}

export function parseHourClock(v) {
  const s = String(v ?? "").trim().replace(/：/g, ":");
  let m, h = null;
  if ((m = /^(\d{1,2}):(\d{1,2})$/.exec(s))) { if (+m[2] < 60) h = +m[1] + +m[2] / 60; }
  else if (/^\d{1,2}(\.\d+)?$/.test(s)) h = +s;
  return h != null && h >= 0 && h < 24 ? Math.round(h * 60) / 60 : null;
}

export const fmtHourClock = (h) => clock(Math.round((+h || 0) * 60));

export function parseScheduleHour(v, { min = 0, max = 36 } = {}) {
  let s = String(v ?? "").trim().replace(/：/g, ":");
  if (!s) return null;
  let explicitNext = false;
  const nm = /^(?:次日|第二天|明日|\+1)\s*(.+)$/.exec(s);
  if (nm) { explicitNext = true; s = nm[1].trim(); }
  let m, h = null;
  if ((m = /^(\d{1,2}):(\d{1,2})$/.exec(s))) {
    if (+m[2] < 60) h = +m[1] + +m[2] / 60;
  } else if (/^\d{1,2}(?:\.\d+)?$/.test(s)) {
    h = +s;
  }
  if (h == null || !Number.isFinite(h)) return null;
  if (explicitNext && h < 24 && max > 24) h += 24;
  h = Math.round(h * 60) / 60;
  return h >= min && h <= max ? h : null;
}

export function fmtScheduleHour(h) {
  const m = Math.round((+h || 0) * 60);
  if (m === 1440) return "24:00";
  return m > 1440 ? t("config.1_tpl", { v0: clock(m) }) : clock(m);
}

export function formatScheduleDesc(p) {
  return `${fmtScheduleHour(p.dayStart)}–${fmtScheduleHour(p.dayEnd)} · ${t("config.cutoff_tpl", { v0: fmtHourClock(p.dayCutoff ?? 0) })}`;
}

export function sanitizeCustomPresets(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(SCHEDULE_PRESETS.map((p) => p.id));
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "").trim();
    const dayStart = Number(raw.dayStart), dayEnd = Number(raw.dayEnd), dayCutoff = Number(raw.dayCutoff ?? 0);
    if (!name || !Number.isFinite(dayStart) || !Number.isFinite(dayEnd) || !Number.isFinite(dayCutoff)) continue;
    if (dayStart < 0 || dayStart >= 24 || dayEnd <= dayStart || dayEnd > 36 || dayCutoff < 0 || dayCutoff >= 24) continue;
    let id = String(raw.id || `custom-${i + 1}`).trim() || `custom-${i + 1}`;
    while (seen.has(id)) id = `${id}-${out.length + 1}`;
    seen.add(id);
    out.push({ id, name, dayStart, dayEnd, dayCutoff, custom: true, desc: formatScheduleDesc({ dayStart, dayEnd, dayCutoff }) });
  }
  return out;
}

export const allSchedulePresets = (cfg) => [...SCHEDULE_PRESETS, ...sanitizeCustomPresets(cfg?.customSchedulePresets)];

export function matchSchedulePreset(cfg) {
  const ds = Number(cfg?.dayStart), de = Number(cfg?.dayEnd), cut = Number(cfg?.dayCutoff ?? 4);
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  return allSchedulePresets(cfg).find((p) => eq(p.dayStart, ds) && eq(p.dayEnd, de) && eq(p.dayCutoff, cut)) || null;
}

export function resolveDayBounds(cfg = {}, dayKey = "") {
  const bounds = (cfg?.dayBounds && dayKey && cfg.dayBounds[dayKey]) || {};
  const start = bounds.start ?? (cfg?.dayStart ?? 7) * 60;
  const end = bounds.end ?? (cfg?.dayEnd ?? 24) * 60;
  return { bounds, start, end };
}

export function computeSpiralBounds(cfg, bounds = {}, spans = []) {
  const S0 = Math.max(0, Math.round((Number(cfg?.dayStart) || 0) * 60));
  const E0 = Math.min(36 * 60, Math.max(S0 + 60, Math.round((Number(cfg?.dayEnd) || 28) * 60)));
  const S1 = bounds && Number.isFinite(bounds.start) ? bounds.start : S0;
  const E1 = bounds && Number.isFinite(bounds.end) ? bounds.end : E0;
  let S = S0, E = E0;
  const expand = (a, b) => {
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || a < 0 || b > 36 * 60) return;
    if (a < S) S = Math.floor(a / 60) * 60;
    if (b > E) E = Math.ceil(b / 60) * 60;
  };
  expand(S1, E1);
  for (const sp of spans || []) if (Array.isArray(sp) && sp.length >= 2) expand(sp[0], sp[1]);
  S = Math.max(0, Math.min(S, S1));
  E = Math.min(36 * 60, Math.max(S + 60, E, E1));
  return { S, E, S1, E1, S0, E0, expanded: S < S0 || E > E0 };
}

export function scheduleConflictHint(cfg) {
  const ds = Number(cfg?.dayStart), de = Number(cfg?.dayEnd), cut = Number(cfg?.dayCutoff ?? 0);
  if (!Number.isFinite(ds) || !Number.isFinite(de) || de <= ds) {
    return t("config.day_end_must_be_later");
  }
  if (cut > ds + 1e-6) {
    return t("config.day_start_before_cutoff_tpl", {
      v0: fmtHourClock(ds),
      v1: fmtHourClock(cut),
    });
  }
  if (cut > 0 && de < 24 + cut) {
    const endClk = clock(de * 60), cutClk = fmtHourClock(cut);
    return t("config.cutoff_is_after_midnight_times_tpl", {
      v0: cutClk,
      v1: endClk,
      v2: endClk,
      v3: cutClk,
      v4: Math.ceil(24 + cut),
    });
  }
  if (de > 24 && cut + 1e-6 < de - 24) {
    const endClk = clock(de * 60), cutClk = fmtHourClock(cut), suggestCut = fmtHourClock(de - 24);
    return t("config.day_end_past_midnight_cutoff_tpl", {
      v0: endClk,
      v1: cutClk,
      v2: suggestCut,
    });
  }
  return "";
}

export const CN_PERIOD = String.raw`(?:(凌晨|早上|早晨|清晨|上午|中午|下午|傍晚|晚上|夜里)\s*)?`;
export const CN_NEXT = String.raw`(?:(次日|第二天|明日)\s*)?`;
export const TIME = String.raw`(\d{1,2})(?:[:：](\d{2})|点(?:(半)|(\d{1,2})分?)?)`;
const GLOBAL_RE_CACHE = new WeakMap();
function execWithPrevGuard(re, text, forbidPrevRe, { afterOptionalPrefix = false } = {}) {
  const s = String(text || "");
  let g = GLOBAL_RE_CACHE.get(re);
  if (!g) {
    g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
    GLOBAL_RE_CACHE.set(re, g);
  }
  g.lastIndex = 0;
  let m;
  while ((m = g.exec(s)) !== null) {
    const blocked = !(afterOptionalPrefix && m[1]) && m.index > 0 && forbidPrevRe.test(s[m.index - 1]);
    if (!blocked) return m;
    g.lastIndex = m.index + 1;
  }
  return null;
}

function hasPrecedingCnNum(str, idx) {
  if (idx <= 0) return false;
  let prev = idx - 1;
  if (str[prev] === "个") prev -= 1;
  return prev >= 0 && /[\d一两二三四五六七八九十]/.test(str[prev]);
}

function stripDurationTokens(s) {
  return String(s || "")
    .replace(/(?:(\bfor\s+|做了|用了|花了))?\d+(?:\.\d+)?\s*(?:h|小时)\s*\d+\s*(?:m|min|分钟)(?![A-Za-z0-9_])/g, (m, pfx, offset, str) => (
      !pfx && offset > 0 && /[A-Za-z0-9_.]/.test(str[offset - 1]) ? m : ""
    ))
    .replace(/(?:(\bfor\s+|做了|用了|花了))?\d+(?:\.\d+)?\s*(?:[~～\-–到至]\s*\d+(?:\.\d+)?\s*)?(?:hrs|hr|h|个小时|小时|mins|min|m|分钟)(?![A-Za-z0-9_])/g, (m, pfx, offset, str) => (
      !pfx && offset > 0 && /[A-Za-z0-9_.]/.test(str[offset - 1]) ? m : ""
    ))
    .replace(/([一两二三四五六]个?半?|半)个?小时(?!候)/g, (m, head, offset, str) => (
      head === "半" && hasPrecedingCnNum(str, offset) ? m : ""
    ));
}

export const RANGE_RE = new RegExp(String.raw`${CN_PERIOD}${TIME}\s*(?:-|–|—|~|～|到|至)\s*${CN_NEXT}(?:${CN_PERIOD}${TIME}|${CN_PERIOD}(\d{1,2})(?![\d:：点]))`);
export const SINGLE_RE = new RegExp(String.raw`${CN_PERIOD}${TIME}(?![\d])`);
export const execRange = (text) => execWithPrevGuard(RANGE_RE, text, /[\d:：]/, { afterOptionalPrefix: true });
export const execSingle = (text) => execWithPrevGuard(SINGLE_RE, text, /[\d:：]/, { afterOptionalPrefix: true });
export const CN_POINT_NOUN_RE = /^(?:心得|反馈|建议|意见|想法|思考|问题|总结|要求|注意|结论|理由|原因|改进|说明|优化|收获|体会|启发|感悟|经验|教训|要点|重点|难点|痛点|亮点|区别|变化|内容|思路|方法|技巧|原则|标准|目标|事项|补充)/;
export const CN_NUM = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };

export function tokenMinutes(h, mm, half, cnMin) {
  const m = mm !== undefined ? +mm : half ? 30 : cnMin !== undefined ? +cnMin : 0;
  return +h * 60 + m;
}

export function validToken(h, mm, half, cnMin) {
  const hh = +h, m = mm !== undefined ? +mm : half ? 30 : cnMin !== undefined ? +cnMin : 0;
  return hh >= 0 && hh <= 24 && m >= 0 && m < 60 && (hh < 24 || m === 0);
}

export function applyCnPeriod(h, p) {
  if (!p) return h;
  if (p === "下午" || p === "傍晚") return h >= 1 && h <= 11 ? h + 12 : h;
  if (p === "晚上" || p === "夜里") return h >= 1 && h <= 11 ? h + 12 : h === 12 ? 0 : h;
  if (p === "中午") return h >= 1 && h <= 6 ? h + 12 : h;
  if (p === "凌晨" && h === 12) return 0;
  return h;
}

export function parseSingleMatch(m) {
  if (!m || !validToken(m[2], m[3], m[4], m[5])) return null;
  if (!m[1] && m[3] === undefined && !m[4] && m[5] === undefined) {
    if (m.index > 0 && m.input[m.index - 1] === "第") return null;
    if (CN_POINT_NOUN_RE.test(m.input.slice(m.index + m[0].length))) return null;
  }
  const h = applyCnPeriod(+m[2], m[1]);
  const min = m[3] !== undefined ? +m[3] : m[4] ? 30 : m[5] !== undefined ? +m[5] : 0;
  if (h > 24 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

export function parseRangeMatch(m) {
  if (!m || !validToken(m[2], m[3], m[4], m[5])) return null;
  if (!m[1] && m.index > 0 && m.input[m.index - 1] === "第") return null;
  const hasEndTime = m[8] !== undefined;
  if (hasEndTime) {
    if (!validToken(m[8], m[9], m[10], m[11])) return null;
  } else if (!(+m[13] >= 0 && +m[13] <= 24)) {
    return null;
  }
  const explicitNext = Boolean(m[6]);
  const p1 = m[1], p2 = hasEndTime ? m[7] : m[12];
  if (!p1 && !p2 && !explicitNext && m[3] === undefined && !m[4] && m[5] === undefined
      && (!hasEndTime || (m[9] === undefined && !m[10] && m[11] === undefined))
      && CN_POINT_NOUN_RE.test(m.input.slice(m.index + m[0].length))) return null;
  const rawH1 = +m[2], rawH2 = hasEndTime ? +m[8] : +m[13];
  const min1 = m[3] !== undefined ? +m[3] : m[4] ? 30 : m[5] !== undefined ? +m[5] : 0;
  const min2 = hasEndTime ? (m[9] !== undefined ? +m[9] : m[10] ? 30 : m[11] !== undefined ? +m[11] : 0) : 0;
  const h1 = applyCnPeriod(rawH1, p1);
  let h2;
  if (p2) {
    h2 = applyCnPeriod(rawH2, p2);
  } else if (p1 && !explicitNext && rawH2 >= 1 && rawH2 <= 12) {
    const m1 = rawH1 * 60 + min1, m2 = rawH2 * 60 + min2;
    if (p1 === "下午" || p1 === "傍晚") h2 = (rawH2 < 12 && (rawH1 === 12 || m1 <= m2)) ? rawH2 + 12 : rawH2;
    else if (p1 === "晚上" || p1 === "夜里") h2 = (rawH2 < 12 && m1 <= m2) ? rawH2 + 12 : (rawH2 === 12 && (rawH1 === 12 || (rawH1 >= 6 && rawH1 < 12))) ? 0 : rawH2;
    else if (p1 === "中午") h2 = (rawH2 <= 6 && (rawH1 >= 11 || m1 <= m2)) ? rawH2 + 12 : rawH2;
    else h2 = rawH2;
  } else {
    h2 = rawH2;
  }
  if (h1 > 24 || (h1 === 24 && min1 > 0) || h2 > 24 || (h2 === 24 && min2 > 0)) return null;
  const start = h1 * 60 + min1, end = h2 * 60 + min2;
  if (start === end && !explicitNext) return null;
  return { start, end, explicitNext };
}

export const journalDayCutoff = (cfg) => {
  if (!cfg) return 0;
  const raw = cfg.dayCutoff ?? Math.max(0, (Number(cfg.dayEnd) || 24) - 24);
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.min(24, n) : 0;
};

export const dayCutoffMinutes = (cfg) => Math.round(journalDayCutoff(cfg) * 60);

export function normalize(tMin, cfg) {
  const cutoff = dayCutoffMinutes(cfg);
  return tMin < cutoff ? tMin + 1440 : tMin;
}

export function projectDaySegs(segs, cfg) {
  const cutoff = dayCutoffMinutes(cfg);
  return (segs || []).flatMap((seg) => {
    if (!Array.isArray(seg) || seg.length < 2) return [];
    const a = Number(seg[0]), b = Number(seg[1]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return [];
    const shifted = normalize(a, cfg);
    if (shifted === a) return [[a, b]];
    const split = Math.min(b, cutoff);
    return [...(split < b ? [[split, b]] : []), [shifted, split + shifted - a]];
  });
}

const hasScheduleCutoff = (cfg) => Boolean(
  cfg && ((cfg.dayCutoff != null && Number.isFinite(Number(cfg.dayCutoff)))
    || (cfg.dayEnd != null && Number.isFinite(Number(cfg.dayEnd)))),
);

export function normalizePersistedMinute(tMin, cfg) {
  if (!Number.isFinite(tMin) || !hasScheduleCutoff(cfg)) return tMin;
  const cutoff = dayCutoffMinutes(cfg);
  return tMin >= cutoff + 1440 ? tMin - 1440 : tMin;
}

export function normalizePersistedSeg(seg, cfg) {
  if (!Array.isArray(seg) || seg.length < 2) return seg;
  const [rawA, rawB] = seg;
  if (!Number.isFinite(rawA) || !hasScheduleCutoff(cfg)) return [rawA, rawB];
  const cutoff = dayCutoffMinutes(cfg);
  if (rawA >= cutoff + 1440) {
    const a = rawA - 1440;
    const b = rawB == null ? null : (Number.isFinite(rawB) ? Math.max(a, rawB - 1440) : rawB);
    return [a, b];
  }
  return [rawA, rawB];
}

function stripDurationIgnored(text) {
  return stripLinkUrls(String(text || ""))
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/(?:^|\s)\^[A-Za-z0-9-]+(?=\s*$)/, " ")
    .replace(/(`+)[\s\S]*?\1/g, " ");
}

const DUR_HM_RE = /(\d+(?:\.\d+)?)\s*(?:h|小时)\s*(\d+)\s*(?:m|min|分钟)(?![A-Za-z0-9_])/;
const DUR_UNIT_RE = /(\d+(?:\.\d+)?)\s*(?:[~～\-–到至]\s*(\d+(?:\.\d+)?)\s*)?(hrs|hr|h|个小时|小时|mins|min|m|分钟)(?![A-Za-z0-9_])/;
const DUR_PREV_GUARD_RE = /[A-Za-z0-9_.]/;
const DUR_HALF_RE = /半个?小时(?!候)/g;
const DUR_CN_RE = /([一两二三四五六])个?(半)?小时/;
const ANCHORED_TIME_RE = new RegExp(`^${TIME}$`);
const ANCHORED_RANGE_FULL_RE = new RegExp(`^${RANGE_RE.source}$`);

export function parseDuration(text) {
  const clean = stripDurationIgnored(text);
  let m;
  if ((m = execWithPrevGuard(DUR_HM_RE, clean, DUR_PREV_GUARD_RE))) {
    const d = Math.round(+m[1] * 60 + +m[2]);
    return d > 0 ? d : null;
  }
  if ((m = execWithPrevGuard(DUR_UNIT_RE, clean, DUR_PREV_GUARD_RE))) {
    const v = m[2] ? +m[2] : +m[1];
    const d = Math.round(/h|小时/.test(m[3]) ? v * 60 : v);
    return d > 0 ? d : null;
  }
  if ((m = DUR_CN_RE.exec(clean))) return CN_NUM[m[1]] * 60 + (m[2] ? 30 : 0);
  DUR_HALF_RE.lastIndex = 0;
  while ((m = DUR_HALF_RE.exec(clean)) !== null) {
    if (!hasPrecedingCnNum(clean, m.index)) return 30;
  }
  return null;
}

export const PROG_END = String.raw`(?=$|[\s，,。；;)）])`;
export const PROG_PCT_RE = new RegExp(String.raw`(?:^|\s)(\d{1,3})\s*[%％]` + PROG_END);
export const PROG_FRAC_RE = new RegExp(String.raw`(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})` + PROG_END);
export const PROG_CN_RE = /([一二两三四五六七八九十\d]+)分之([一二两三四五六七八九十\d]+)/;
export const PROG_HALF_RE = new RegExp(String.raw`(?:^|\s)(?:做了|完成了?)?一半` + PROG_END);
export const CN_DIGIT = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

export function progMatch(text) {
  let m;
  if ((m = PROG_PCT_RE.exec(text)) && +m[1] <= 100) return { re: PROG_PCT_RE, v: +m[1] / 100 };
  if ((m = PROG_FRAC_RE.exec(text)) && +m[2] > 0 && +m[2] <= 10 && +m[1] <= +m[2]) return { re: PROG_FRAC_RE, v: +m[1] / +m[2] };
  if ((m = PROG_CN_RE.exec(text))) {
    const b = CN_DIGIT[m[1]] ?? +m[1], a = CN_DIGIT[m[2]] ?? +m[2];
    if (b > 0 && a <= b) return { re: PROG_CN_RE, v: a / b, cn: true };
  }
  if (PROG_HALF_RE.test(text)) return { re: PROG_HALF_RE, v: 0.5 };
  return null;
}

export function parseProgress(text) {
  const h = progMatch(text);
  return h ? h.v : null;
}

export const stripProgress = (s) => (parseProgress(s) == null
  ? s
  : s.replace(PROG_PCT_RE, " ").replace(PROG_FRAC_RE, " ").replace(PROG_CN_RE, "").replace(PROG_HALF_RE, " "));

export const CARRY_TAIL_RE = /\s*←\s*\S+\s*$/;
export const isCarriedOverLabel = (label) => CARRY_TAIL_RE.test(String(label || ""));
export const workKey = (label) => String(label || "").replace(CARRY_TAIL_RE, "").trim();

export const stripDuration = (s) => stripDurationTokens(s).replace(/\s+/g, " ").trim();

export function stripLinkUrls(s) {
  if (!s) return "";
  const str = String(s);
  if (str.indexOf("[") < 0 && str.indexOf("http") < 0 && str.indexOf("HTTP") < 0 && str.indexOf("Http") < 0) {
    return str;
  }
  const spans = [];
  const masked = str.replace(/(`+)([\s\S]*?)\1/g, (m) => `\u0000${spans.push(m) - 1}\u0000`);
  return masked
    .replace(/!?\[\[[^\]|#]+(?:#[^\]|]+)?\|([^\]]*)\]\]/g, "$1")
    .replace(/!?\[\[([^\]#]+)(?:#[^\]]+)?\]\]/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    // eslint-disable-next-line no-control-regex -- NUL sentinel masks inline code spans while stripping URLs
    .replace(/\u0000(\d+)\u0000/g, (_, n) => spans[Number(n)] ?? "");
}

export const ENG_RANGE_RE = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|~|～|\bto\b)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?![\d:：A-Za-z])/i;
const ENG_RANGE_FAST_RE = /[ap]m|\bto\b/i;
const ENG_PREV_GUARD_RE = /[\d:：A-Za-z]/;

export function parseEnglishRange(text) {
  if (!ENG_RANGE_FAST_RE.test(text)) return null;
  const clean = stripLinkUrls(text);
  const m = execWithPrevGuard(ENG_RANGE_RE, clean, ENG_PREV_GUARD_RE);
  if (!m) return null;
  const hasTo = /\bto\b/i.test(m[0]);
  const a1 = m[3] ? m[3].toLowerCase() : "";
  const a2 = m[6] ? m[6].toLowerCase() : "";
  if (!a1 && !a2 && !(hasTo && (m[2] != null || m[5] != null))) return null;
  const h1 = +m[1], min1 = m[2] != null ? +m[2] : 0;
  const h2 = +m[4], min2 = m[5] != null ? +m[5] : 0;
  if (min1 > 59 || min2 > 59 || h1 > 23 || h2 > 23) return null;
  if ((a1 && (h1 < 1 || h1 > 12)) || (a2 && (h2 < 1 || h2 > 12))) return null;
  const flip = (ap) => (ap === "pm" ? "am" : "pm");
  const c1 = (h1 % 12) * 60 + min1, c2 = (h2 % 12) * 60 + min2;
  const effA1 = a1 || (a2 && h1 >= 1 && h1 <= 12 ? (c1 <= c2 ? a2 : flip(a2)) : "");
  const effA2 = a2 || (a1 && h2 >= 1 && h2 <= 12 ? (c1 <= c2 ? a1 : flip(a1)) : "");
  const to24 = (h, ap) => (ap === "pm" ? (h < 12 ? h + 12 : h) : ap === "am" ? (h === 12 ? 0 : h) : h);
  const start = to24(h1, effA1) * 60 + min1;
  let end = to24(h2, effA2) * 60 + min2;
  if (end === start) return null;
  if (end < start) end += 1440;
  return { start, end, raw: m[0], explicitAp: Boolean(a1 || a2) };
}

export const ENG_SINGLE_RE = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?![A-Za-z])/i;
const ENG_SINGLE_FAST_RE = /[ap]m/i;

export function parseEnglishSingle(text) {
  if (!ENG_SINGLE_FAST_RE.test(text)) return null;
  const clean = stripLinkUrls(text);
  const m = execWithPrevGuard(ENG_SINGLE_RE, clean, ENG_PREV_GUARD_RE);
  if (!m) return null;
  const h = +m[1], min = m[2] != null ? +m[2] : 0;
  if (h < 1 || h > 12 || min > 59) return null;
  const ap = m[3].toLowerCase();
  const h24 = ap === "pm" ? (h < 12 ? h + 12 : h) : (h === 12 ? 0 : h);
  return { at: h24 * 60 + min, raw: m[0] };
}

export function cleanLabel(s) {
  let base = String(s || "").replace(/%%\s*(←[^%]*?)\s*%%/g, "$1");
  if (/\d/.test(base)) {
    const er = parseEnglishRange(base);
    if (er) base = base.replace(er.raw, " ");
    else {
      const rm = execRange(base);
      if (rm && parseRangeMatch(rm)) base = base.replace(rm[0], "");
      else {
        const es = parseEnglishSingle(base);
        if (es) base = base.replace(es.raw, " ");
        else {
          const sm = execSingle(base);
          if (sm && parseSingleMatch(sm) != null) base = base.replace(sm[0], "");
        }
      }
    }
  }
  return stripDurationTokens(base
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/\s\^[A-Za-z0-9-]+\s*$/, ""))
    .replace(/\s+([，,。；;])/g, "$1")
    .replace(/[，,]\s*$|^\s*[，,]/g, "")
    .replace(/!?\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1")
    .replace(/!?\[\[([^\]]*)\]\]/g, (m, p) => p.split("#")[0])
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[[^[\]]+::[^\]]*\]/g, "")
    .replace(/\[#[ABC]\]\s*/gi, "")
    .replace(/==|\*\*|~~|`/g, "")
    .replace(/[📅🛫✅⭐⏳]\s*\d{4}-\d{2}-\d{2}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function validPositiveSegs(segs) {
  const valid = [];
  for (const seg of segs || []) {
    if (!Array.isArray(seg) || seg.length < 2) continue;
    const a = seg[0], b = seg[1];
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) valid.push([a, b]);
  }
  valid.sort((x, y) => x[0] - y[0]);
  return valid;
}

export function unionSegs(segs) {
  const out = [];
  for (const [a, b] of validPositiveSegs(segs)) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

export function unionMin(segs) {
  let min = 0, end = -Infinity;
  for (const [a, b] of validPositiveSegs(segs)) {
    if (b > end) {
      min += b - Math.max(a, end);
      end = b;
    }
  }
  return min;
}

export function subtract(intervals, busy) {
  let out = intervals;
  for (const [b0, b1] of busy) {
    const next = [];
    for (const [a0, a1] of out) {
      if (b1 <= a0 || b0 >= a1) { next.push([a0, a1]); continue; }
      if (b0 > a0) next.push([a0, b0]);
      if (b1 < a1) next.push([b1, a1]);
    }
    out = next;
  }
  return out;
}

export function parseClockInput(s) {
  let raw = String(s || "").trim().replace(/：/g, ":");
  if (!raw) return null;
  let explicitNext = false;
  const nm = /^(?:次日|第二天|明日|\+1)\s*(.+)$/.exec(raw);
  if (nm) { explicitNext = true; raw = nm[1].trim(); }
  raw = raw.replace(/\s+/g, "");
  let m;
  if (!(m = ANCHORED_TIME_RE.exec(raw)) && !(m = /^(\d{1,2})(?:[.](\d{2}))?$/.exec(raw)) && !(m = /^(\d{1,2})(\d{2})$/.exec(raw))) return null;
  const h = +m[1];
  const min = m[2] !== undefined ? +m[2] : m[4] !== undefined ? +m[4] : 0;
  if (h > 36 || min >= 60 || (h === 36 && min > 0)) return null;
  let mins = tokenMinutes(m[1], m[2], m[3], m[4]);
  if (explicitNext && mins < 1440) mins += 1440;
  return mins <= 36 * 60 ? mins : null;
}

export function resolveBoundInput(kind, rawValue, s1, cfg) {
  const s = String(rawValue ?? "").trim();
  if (!s) return { t: null };
  const p = parseClockInput(s);
  if (p == null) return { bad: t("modals.can_t_read_write_it_tpl", { v0: s }) };
  if (kind === "start") return { t: p };
  let tVal = p < 1440 ? normalize(p, cfg) : p;
  if (p < 1440 && tVal <= s1 && p < 8 * 60) tVal = p + 1440;
  if (tVal > 36 * 60) return { bad: t("modals.end_cannot_exceed_1_12_tpl", { v0: s }) };
  return { t: tVal };
}

/**
 * Parse a user-entered actual time string as either a clock range (e.g. "14:00-14:25")
 * or a duration-only value (e.g. "25m", "1h10m", "25").
 */
export function parseActualTimeInput(rawValue, cfg = {}) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) return { empty: true };

  let start = null, end = null;
  const er = parseEnglishRange(trimmed);
  if (er && er.raw.trim() === trimmed) {
    start = normalize(er.start, cfg);
    end = er.end >= 1440 ? er.end : normalize(er.end, cfg);
    if (end <= start) end += 1440;
  } else {
    const rmRaw = ANCHORED_RANGE_FULL_RE.exec(trimmed);
    const rm = rmRaw ? parseRangeMatch(rmRaw) : null;
    if (rm) {
      start = normalize(rm.start, cfg);
      end = normalize(rm.end, cfg);
      if (end <= start || (rm.explicitNext && end < 1440)) end += 1440;
    } else {
      const br = /^(\d{1,2})\s*(?:-|–|—|~|～|到|至)\s*(\d{1,2})$/.exec(trimmed);
      if (br && +br[1] <= 24 && +br[2] <= 24 && +br[1] !== +br[2]) {
        start = normalize(+br[1] * 60, cfg);
        end = normalize(+br[2] * 60, cfg);
        if (end <= start) end += 1440;
      }
    }
  }

  if (start != null && end != null) {
    const minutes = Math.round(end - start);
    if (minutes >= 1 && minutes <= 1440) {
      return { kind: "range", start, end, minutes };
    }
    return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
  }

  if (/[:：\-–—~～到至]/.test(trimmed)) {
    return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
  }

  let minutes = null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    minutes = Math.round(Number(trimmed));
  } else {
    const d = parseDuration(trimmed);
    if (d != null && stripDuration(trimmed) === "") minutes = d;
  }
  if (minutes != null && minutes >= 1 && minutes <= 1440) {
    return { kind: "duration", minutes };
  }
  return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
}
