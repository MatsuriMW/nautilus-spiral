import { splitLines } from "./tokens.js";

const DAY_MS = 864e5;
const MAX_PERIODS = 8000;
const WEEKDAY_INDEX = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
const SUPPORTED_FREQ = new Set(["DAILY", "WEEKLY", "MONTHLY", "YEARLY"]);
const UNSUPPORTED_RULE_KEYS = new Set(["BYSETPOS", "BYWEEKNO", "BYYEARDAY", "BYHOUR", "BYMINUTE", "BYSECOND", "RSCALE", "SKIP"]);
const UNSUPPORTED_PROPS = new Set(["RDATE", "EXRULE"]);

function daysInMonth(y, mo) { return new Date(y, mo, 0).getDate(); }

/** Offset of time zone `tz` at instant `ms`, in milliseconds (east of UTC positive). */
function zoneOffsetMs(ms, tz) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hour12: false, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(ms));
    const pick = (type) => Number(parts.find((p) => p.type === type)?.value || 0);
    const asUtc = Date.UTC(pick("year"), pick("month") - 1, pick("day"), pick("hour") % 24, pick("minute"), pick("second"));
    return asUtc - ms;
  } catch {
    return 0;
  }
}

/** Turn a wall-clock stamp in `tz` (local zone when empty) into epoch milliseconds. */
function wallToMs(wall, tz) {
  if (!tz) return new Date(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s).getTime();
  const asUtc = Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s);
  if (tz === "UTC") return asUtc;
  const first = zoneOffsetMs(asUtc, tz);
  const second = zoneOffsetMs(asUtc - first, tz);
  return second === first ? asUtc - first : asUtc - second;
}

function parseStamp(raw, tz = "") {
  const v = String(raw || "").replace(/\s+/g, "");
  let m = /^(\d{4})(\d{2})(\d{2})$/.exec(v);
  if (m) {
    const wall = { y: +m[1], mo: +m[2], d: +m[3], h: 0, mi: 0, s: 0 };
    return { wall, tz: "", allDay: true, ms: new Date(wall.y, wall.mo - 1, wall.d).getTime() };
  }
  m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(v);
  if (!m) return null;
  const wall = { y: +m[1], mo: +m[2], d: +m[3], h: +m[4], mi: +m[5], s: +m[6] };
  const zone = m[7] ? "UTC" : tz;
  return { wall, tz: zone, allDay: false, ms: wallToMs(wall, zone) };
}

function parseDurationMs(raw) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(raw || "").trim().toUpperCase());
  if (!m) return 0;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * ((+m[2] || 0) * 7 * DAY_MS + (+m[3] || 0) * DAY_MS + (+m[4] || 0) * 36e5 + (+m[5] || 0) * 6e4 + (+m[6] || 0) * 1e3);
}

function splitProperty(line) {
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') quoted = !quoted;
    else if (line[i] === ":" && !quoted) return { head: line.slice(0, i), value: line.slice(i + 1) };
  }
  return null;
}

function parseProperty(line) {
  const split = splitProperty(line);
  if (!split) return null;
  const chunks = split.head.split(";");
  const params = {};
  for (const chunk of chunks.slice(1)) {
    const eq = chunk.indexOf("=");
    if (eq > 0) params[chunk.slice(0, eq).toUpperCase()] = chunk.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: String(chunks[0] || "").toUpperCase(), params, value: split.value };
}

/** Unescape RFC 5545 TEXT values (`\n`, `\,`, `\;`, `\\`). */
export function unescapeIcsText(raw) {
  return String(raw || "").replace(/\\([\\;,nN])/g, (_m, c) => (c === "n" || c === "N" ? "\n" : c));
}

/** Undo RFC 5545 line folding (continuation lines begin with a space or tab). */
export function unfoldIcs(text) {
  const out = [];
  for (const line of splitLines(String(text || ""))) {
    if (/^[ \t]/.test(line) && out.length) out[out.length - 1] += line.slice(1);
    else out.push(line);
  }
  return out;
}

function parseRule(raw) {
  const rule = {};
  for (const chunk of String(raw || "").split(";")) {
    const eq = chunk.indexOf("=");
    if (eq > 0) rule[chunk.slice(0, eq).toUpperCase()] = chunk.slice(eq + 1).trim();
  }
  return rule;
}

function parseNumList(raw) {
  return String(raw || "").split(",")
    .map((x) => Number.parseInt(x.trim(), 10))
    .filter((n) => Number.isFinite(n) && n !== 0);
}

function parseByDay(raw) {
  return String(raw || "").split(",").map((x) => {
    const m = /^([+-]?\d)?(SU|MO|TU|WE|TH|FR|SA)$/i.exec(x.trim());
    if (!m) return null;
    return { ord: m[1] ? Number.parseInt(m[1], 10) : 0, wd: WEEKDAY_INDEX[m[2].toUpperCase()] };
  }).filter(Boolean);
}

function nthWeekdayOfMonth(y, mo, wd, ord) {
  const total = daysInMonth(y, mo);
  if (ord > 0) {
    const first = new Date(y, mo - 1, 1).getDay();
    const day = 1 + ((wd - first + 7) % 7) + (ord - 1) * 7;
    return day <= total ? day : 0;
  }
  const last = new Date(y, mo - 1, total).getDay();
  const day = total - ((last - wd + 7) % 7) + (ord + 1) * 7;
  return day >= 1 ? day : 0;
}

function candidateDays(y, mo, baseDay, byday, bymonthday) {
  const total = daysInMonth(y, mo);
  if (bymonthday.length) {
    return [...new Set(bymonthday.map((d) => (d > 0 ? d : total + d + 1)).filter((d) => d >= 1 && d <= total))].sort((a, b) => a - b);
  }
  if (byday.length) {
    const ordinal = byday.filter((b) => b.ord !== 0).map((b) => nthWeekdayOfMonth(y, mo, b.wd, b.ord));
    if (ordinal.length) return [...new Set(ordinal)].filter((d) => d > 0).sort((a, b) => a - b);
    const out = [];
    for (let d = 1; d <= total; d++) if (byday.some((b) => new Date(y, mo - 1, d).getDay() === b.wd)) out.push(d);
    return out;
  }
  return baseDay >= 1 && baseDay <= total ? [baseDay] : [];
}

/**
 * Enumerate the start instants an RRULE produces inside `[from, to)`.
 * Unsupported rules return `unsupported: true` with no starts, so callers can report them instead of silently dropping events.
 */
function expandRule(dtstart, rule, from, to) {
  const freq = String(rule.FREQ || "").toUpperCase();
  if (!SUPPORTED_FREQ.has(freq)) return { starts: [], unsupported: true };
  for (const key of Object.keys(rule)) {
    if (UNSUPPORTED_RULE_KEYS.has(key)) return { starts: [], unsupported: true };
    if (key === "BYMONTH" && freq !== "MONTHLY" && freq !== "YEARLY") return { starts: [], unsupported: true };
  }
  const interval = Math.max(1, Number.parseInt(rule.INTERVAL || "1", 10) || 1);
  const count = Number.parseInt(rule.COUNT || "0", 10) || 0;
  const until = rule.UNTIL ? parseStamp(rule.UNTIL, "") : null;
  const untilMs = until ? until.ms : 0;
  const byday = parseByDay(rule.BYDAY);
  const bymonthday = parseNumList(rule.BYMONTHDAY);
  const bymonth = parseNumList(rule.BYMONTH);
  const { wall, tz } = dtstart;
  const time = { h: wall.h, mi: wall.mi, s: wall.s };
  const emit = (y, mo, d) => wallToMs({ y, mo, d, ...time }, tz);
  const starts = [];
  let emitted = 0;
  let done = false;

  const take = (ms) => {
    if (done) return false;
    if (ms < dtstart.ms) return true;
    if (untilMs && ms > untilMs) { done = true; return false; }
    if (count && emitted >= count) { done = true; return false; }
    emitted += 1;
    if (ms >= from && ms < to) starts.push(ms);
    if (ms >= to) { done = true; return false; }
    return true;
  };

  if (freq === "DAILY") {
    const startK = count ? 0 : Math.max(0, Math.floor((from - dtstart.ms) / (interval * DAY_MS)) - 2);
    for (let k = startK; k < startK + MAX_PERIODS && !done; k++) {
      const cursor = new Date(wall.y, wall.mo - 1, wall.d + k * interval);
      if (byday.length && !byday.some((b) => b.wd === cursor.getDay())) continue;
      if (!take(emit(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()))) break;
    }
    return { starts, unsupported: false };
  }

  if (freq === "WEEKLY") {
    const base = new Date(wall.y, wall.mo - 1, wall.d).getDay();
    const weekStart = WEEKDAY_INDEX[String(rule.WKST || "MO").toUpperCase()] ?? WEEKDAY_INDEX.MO;
    const offset = (wd) => (wd - weekStart + 7) % 7;
    const firstWeek = new Date(wall.y, wall.mo - 1, wall.d - offset(base));
    const weekdays = byday.length ? byday.map((b) => b.wd) : [base];
    const offsets = [...new Set(weekdays.map(offset))].sort((a, b) => a - b);
    const startW = count ? 0 : Math.max(0, Math.floor((from - dtstart.ms) / (7 * interval * DAY_MS)) - 2);
    for (let w = startW; w < startW + MAX_PERIODS && !done; w++) {
      for (const dayOffset of offsets) {
        const cursor = new Date(firstWeek.getFullYear(), firstWeek.getMonth(), firstWeek.getDate() + w * interval * 7 + dayOffset);
        if (!take(emit(cursor.getFullYear(), cursor.getMonth() + 1, cursor.getDate()))) break;
      }
    }
    return { starts, unsupported: false };
  }

  const monthly = freq === "MONTHLY";
  const months = bymonth.length ? [...new Set(bymonth)].filter((mo) => mo >= 1 && mo <= 12).sort((a, b) => a - b) : [wall.mo];
  const fromDate = new Date(from);
  const monthDiff = (fromDate.getFullYear() * 12 + fromDate.getMonth()) - (wall.y * 12 + wall.mo - 1);
  const startP = count ? 0 : Math.max(0, Math.floor(monthDiff / (monthly ? interval : interval * 12)) - 2);
  for (let p = startP; p < startP + MAX_PERIODS && !done; p++) {
    const totalMonths = monthly ? (wall.y * 12 + wall.mo - 1 + p * interval) : null;
    const year = monthly ? Math.floor(totalMonths / 12) : wall.y + p * interval;
    const monthList = monthly ? [(totalMonths % 12) + 1] : months;
    for (const mo of monthList) {
      if (monthly && bymonth.length && !bymonth.includes(mo)) continue;
      for (const d of candidateDays(year, mo, wall.d, byday, bymonthday)) {
        if (!take(emit(year, mo, d))) break;
      }
      if (done) break;
    }
  }
  return { starts, unsupported: false };
}

/**
 * Parse an iCalendar feed into calendar events overlapping `[from, to)`.
 * @returns {{calendar: string, events: object[], unsupported: number}}
 */
export function parseIcal(text, { from = 0, to = Number.MAX_SAFE_INTEGER } = {}) {
  const masters = [];
  const overrides = [];
  let calendar = "";
  let unsupported = 0;
  let current = null;
  for (const line of unfoldIcs(text)) {
    if (/^BEGIN:VEVENT$/i.test(line.trim())) { current = []; continue; }
    if (/^END:VEVENT$/i.test(line.trim())) {
      if (current) {
        if (current.some((p) => p.name === "RECURRENCE-ID")) overrides.push(current);
        else masters.push(current);
      }
      current = null;
      continue;
    }
    const prop = parseProperty(line);
    if (!prop) continue;
    if (current) current.push(prop);
    else if (prop.name === "X-WR-CALNAME") calendar = unescapeIcsText(prop.value);
  }

  const overridesByUid = new Map();
  for (const props of overrides) {
    const uid = props.find((p) => p.name === "UID")?.value || "";
    const rid = props.find((p) => p.name === "RECURRENCE-ID");
    const stamp = rid ? parseStamp(rid.value, rid.params.TZID || "") : null;
    if (!uid || !stamp) continue;
    if (!overridesByUid.has(uid)) overridesByUid.set(uid, new Map());
    overridesByUid.get(uid).set(stamp.ms, props);
  }

  const events = [];
  for (const props of masters) {
    const prop = (name) => props.find((p) => p.name === name);
    if (props.some((p) => UNSUPPORTED_PROPS.has(p.name))) { unsupported += 1; continue; }
    if (String(prop("STATUS")?.value || "").toUpperCase() === "CANCELLED") continue;
    const dtstartProp = prop("DTSTART");
    if (!dtstartProp) continue;
    const dtstart = parseStamp(dtstartProp.value, dtstartProp.params.TZID || "");
    if (!dtstart) continue;

    const uid = prop("UID")?.value || "";
    const title = unescapeIcsText(prop("SUMMARY")?.value || "");
    const location = unescapeIcsText(prop("LOCATION")?.value || "");
    const dtendProp = prop("DTEND");
    const dtend = dtendProp ? parseStamp(dtendProp.value, dtendProp.params.TZID || "") : null;
    const durationMs = dtend ? dtend.ms - dtstart.ms : (parseDurationMs(prop("DURATION")?.value) || (dtstart.allDay ? DAY_MS : 0));

    const exdates = new Set();
    for (const p of props.filter((p) => p.name === "EXDATE")) {
      for (const raw of String(p.value).split(",")) {
        const stamp = parseStamp(raw, p.params.TZID || "");
        if (stamp) exdates.add(stamp.ms);
      }
    }

    const rrule = prop("RRULE");
    let starts = [];
    if (rrule) {
      const result = expandRule(dtstart, parseRule(rrule.value), from - durationMs, to);
      if (result.unsupported) { unsupported += 1; continue; }
      starts = result.starts;
    } else {
      starts = [dtstart.ms];
    }

    // An override can move into the window even when its original occurrence is outside it.
    const seriesOverrides = overridesByUid.get(uid);
    if (seriesOverrides) starts = [...new Set([...starts, ...seriesOverrides.keys()])].sort((a, b) => a - b);
    for (const start of starts) {
      const override = seriesOverrides?.get(start);
      if (override) {
        if (String(override.find((p) => p.name === "STATUS")?.value || "").toUpperCase() === "CANCELLED") continue;
        const osProp = override.find((p) => p.name === "DTSTART");
        const os = osProp ? parseStamp(osProp.value, osProp.params.TZID || "") : null;
        const oeProp = override.find((p) => p.name === "DTEND");
        const startMs = os ? os.ms : start;
        const endMs = oeProp ? (parseStamp(oeProp.value, oeProp.params.TZID || "")?.ms ?? startMs + durationMs) : startMs + durationMs;
        if (endMs <= startMs || endMs <= from || startMs >= to) continue;
        events.push({
          id: `${uid}@${start}`,
          title: unescapeIcsText(override.find((p) => p.name === "SUMMARY")?.value || "") || title,
          start: startMs, end: endMs, allDay: os ? os.allDay : dtstart.allDay,
          calendar, color: "", location, url: "", source: "ical",
        });
        continue;
      }
      if (exdates.has(start)) continue;
      const end = start + durationMs;
      if (end <= start || end <= from || start >= to) continue;
      events.push({
        id: `${uid || title}@${start}`, title, start, end, allDay: dtstart.allDay,
        calendar, color: "", location, url: "", source: "ical",
      });
    }
  }
  return { calendar, events, unsupported };
}
