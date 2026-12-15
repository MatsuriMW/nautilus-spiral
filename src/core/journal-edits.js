import { KW_ALT, KW_RANK, KW_SOUND } from "./constants.js";
import { getHooks } from "./hooks.js";
import { prioShort, stripFuzzyPrioLead, toPriority } from "./priority.js";
import { canonKw, checkboxToKw, classifyTaskKw } from "./task-semantics.js";
import { clock, currentClockHHMM, durTag, pad, parseDuration, parseProgress, progMatch, stripDuration, stripProgress } from "./time.js";
import {
  CHECKBOX_RE,
  KEYWORD_RE,
  PRIO_TAG_RE,
  SHORT_KW_RE,
  STAMP_RE,
  indW,
  isMarkText,
  splitLines,
  stripCr,
  stripPriorityIgnored,
  withLineCr,
} from "./tokens.js";

/**
 * Set or replace the inline progress percentage (`N%`) on a task line while
 * preserving trailing block IDs, comments, carry-over arrows, and CRLF endings.
 */
export function withProgress(raw, pct) {
  return withLineCr(raw, (s) => {
    const p = `${Math.max(0, Math.min(100, Math.round(pct)))}%`, swap = (re) => s.replace(re, (x) => x.replace(/\S[\s\S]*$/, p));
    const h = progMatch(s);
    if (h) return h.cn ? s.replace(h.re, p) : swap(h.re);
    const tail = /(?:\s+(?:\^[\w-]+|%%[^%]*%%|←\s*\S+))+\s*$/.exec(s);
    return tail ? `${s.slice(0, tail.index)} ${p}${s.slice(tail.index)}` : `${s.replace(/\s+$/, "")} ${p}`;
  });
}

/**
 * Strip any progress marker from a task line while preserving indentation and CRLF.
 */
export function stripProgressClean(raw) {
  return withLineCr(raw, (s) => {
    const lead = (/^\s*/.exec(s) || [""])[0];
    const tail = s.slice(lead.length);
    return lead + stripProgress(tail).replace(/ {2,}/g, " ").trimEnd();
  });
}

/**
 * Decompose a Markdown task line into list/checkbox/keyword/timestamp prefix parts and remaining body.
 */
export function splitTask(raw) {
  const s = String(raw ?? "");
  const cr = s.endsWith("\r") ? "\r" : "";
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(cr ? s.slice(0, -1) : s);
  if (!m) return null;
  let [, prefix, rest] = m;
  const st = STAMP_RE.exec(rest);
  if (st) { prefix += st[0]; rest = rest.slice(st[0].length); }
  const cb = CHECKBOX_RE.exec(rest);
  if (cb) rest = rest.slice(cb[0].length);
  const ps = prioShort(rest, SHORT_KW_RE);
  if (ps) rest = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
  const kw = KEYWORD_RE.exec(rest);
  if (kw) rest = rest.slice(kw[0].length);
  const kwUpper = kw ? kw[1].toUpperCase() : null;
  const kwCanon = kwUpper ? canonKw(kwUpper) : null;
  if ((kw || cb) && !PRIO_TAG_RE.test(stripPriorityIgnored(rest))) {
    const fp = stripFuzzyPrioLead(rest);
    if (fp) rest = fp.rest;
  }
  const leads = [];
  if (kw || cb) {
    let lm;
    while ((lm = /^(🤖|\[#[ABC]\])\s*/i.exec(rest))) {
      leads.push(lm[1].startsWith("[#") ? lm[1].toUpperCase() : lm[1]);
      rest = rest.slice(lm[0].length);
    }
  }
  let since = null, range = null, doneAt = null;
  if (kw && kwCanon !== "TODO") {
    const rg = /^(\d{1,2}[:：]\d{2}\s*[-–~～到至]\s*(?:(?:次日|第二天|明日)\s*)?\d{1,2}[:：]\d{2})\s*/.exec(rest);
    if (rg) {
      range = rg[1];
      rest = rest.slice(rg[0].length);
    } else {
      const tm = /^(\d{1,2})[:：](\d{2})(?![\d:：]|\s*[-–~～到至])\s*/.exec(rest);
      if (tm) {
        const stamp = `${pad(+tm[1])}:${tm[2]}`;
        if (kwCanon !== "DONE") since = stamp;
        else doneAt = stamp;
        rest = rest.slice(tm[0].length);
      }
    }
  }
  if (leads.length) rest = `${leads.join(" ")} ${rest}`;
  return { prefix, rest, since, range, doneAt, kw: kwUpper, cb: cb ? cb[1] : null, cr };
}

export function toDoing(raw, nowStr = currentClockHHMM()) {
  const p = splitTask(raw);
  return p ? `${p.prefix}DOING ${nowStr} ${p.rest}${p.cr}` : raw;
}

export function toDone(raw, since, end) {
  const p = splitTask(stripProgressClean(raw));
  return p ? `${p.prefix}DONE ${p.since ?? since}-${end} ${p.rest}${p.cr}` : raw;
}

export function toTodo(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}TODO ${p.rest}${p.cr}` : raw;
}

export function toPaused(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}PAUSED ${p.rest}${p.cr}` : raw;
}

export function toKeyword(raw, kw, nowStr = currentClockHHMM(), { hasClock = false, since = "", isToday = true } = {}) {
  const p0 = splitTask(raw);
  if (!p0) return raw;
  const target = String(kw || "TODO").toUpperCase();
  if (p0.kw && canonKw(p0.kw) === canonKw(target)) return raw;
  if (target === "DOING") return isToday ? `${p0.prefix}DOING ${nowStr} ${p0.rest}${p0.cr}` : `${p0.prefix}DOING ${p0.rest}${p0.cr}`;
  if (target === "DONE") {
    const p = splitTask(stripProgressClean(raw)) || p0;
    if (!hasClock && p.range) return `${p.prefix}DONE ${p.range} ${p.rest}${p.cr}`;
    if (!isToday) return `${p.prefix}DONE ${p.rest}${p.cr}`;
    const wasDoing = canonKw(p.kw || checkboxToKw(p.cb) || "") === "DOING";
    const startStamp = p.since || (wasDoing ? since : "");
    const stamp = !hasClock && startStamp && startStamp !== nowStr ? `${startStamp}-${nowStr}` : nowStr;
    return `${p.prefix}DONE ${stamp} ${p.rest}${p.cr}`;
  }
  return `${p0.prefix}${target} ${p0.rest}${p0.cr}`;
}

export function cycleUpNextStatus(raw, origRaw = null, nowStr = currentClockHHMM(), opts = {}) {
  const p = splitTask(raw);
  if (!p) return { nextRaw: raw, nextKw: null, origRaw };
  const cur = canonKw(p.kw || checkboxToKw(p.cb) || "TODO");
  if (cur === "DONE") {
    return { nextRaw: toKeyword(raw, "SUSPENDED", nowStr), nextKw: "SUSPENDED", origRaw: origRaw ?? raw };
  }
  if (cur === "SUSPENDED") {
    if (origRaw != null) {
      const op = splitTask(origRaw);
      const okw = canonKw(op?.kw || checkboxToKw(op?.cb) || "TODO");
      return { nextRaw: origRaw, nextKw: okw, origRaw: null };
    }
    return { nextRaw: toKeyword(raw, "TODO", nowStr), nextKw: "TODO", origRaw: null };
  }
  return { nextRaw: toKeyword(raw, "DONE", nowStr, opts), nextKw: "DONE", origRaw: raw };
}

export const KW_LINE_RE = new RegExp(`^(${KW_ALT})(?=\\s|$)\\s*`);

export function kwLine(raw) {
  let s = stripCr(raw).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/^\s+/, "").replace(STAMP_RE, "");
  if (getHooks().shouldSkipKwLine?.(s)) return null;
  let kw = "";
  const cb = CHECKBOX_RE.exec(s);
  if (cb) { kw = checkboxToKw(cb[1]) || ""; s = s.slice(cb[0].length); }
  const ps = prioShort(s, SHORT_KW_RE);
  if (ps) s = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
  const m = KW_LINE_RE.exec(s);
  if (m) { kw = m[1].toUpperCase(); s = s.slice(m[0].length); }
  if ((cb || m) && !PRIO_TAG_RE.test(stripPriorityIgnored(s))) {
    const fp = stripFuzzyPrioLead(s);
    if (fp) s = fp.rest;
  }
  s = s.replace(/^\[#[ABC]\]\s*/i, "").replace(/^\d{1,2}[:：]\d{2}(?:\s*[-–~～]\s*\d{1,2}[:：]\d{2})?\s*/, "").replace(/^\[#[ABC]\]\s*/i, "").trim();
  if (!s || isMarkText(s)) return null;
  return { kw, body: s };
}

export function kwSnapshot(content) {
  const out = new Map();
  let inCode = false, count = 0;
  for (const raw of splitLines(content)) {
    if (/^\s*(```|~~~)/.test(raw)) { inCode = !inCode; continue; }
    if (inCode || !raw.trim() || ++count > 6000) continue;
    const r = kwLine(raw);
    if (r) out.set(r.body, out.has(r.body) ? null : r.kw);
  }
  return out;
}

export function kwLineChange(oldRaw, newRaw) {
  const a = kwLine(oldRaw), b = kwLine(newRaw);
  if (!a || !b || a.kw === b.kw) return null;
  if (a.body === b.body) return { body: b.body, from: a.kw, to: b.kw };
  if (!a.kw && b.kw && a.body.endsWith(b.body)) {
    const typed = a.body.slice(0, a.body.length - b.body.length).trim();
    if (typed && b.kw.startsWith(b.kw === "TODO" ? typed.toUpperCase() : typed)) return { body: b.body, from: "", to: b.kw };
  }
  return null;
}

export function kwChanges(prev, cur) {
  const out = [];
  for (const [body, kw] of cur) {
    const was = prev.get(body);
    if (kw !== null && was !== undefined && was !== null && was !== kw) out.push({ body, from: was, to: kw });
  }
  return out;
}

export const kwCue = (changes) => changes.map((c) => (c.to ? KW_SOUND[c.to] || "CLEAR" : "CLEAR")).sort((a, b) => KW_RANK.indexOf(a) - KW_RANK.indexOf(b))[0] || "";

export function stepProgressLine(raw, delta = 25, nowStr = undefined, opts = {}) {
  const k = kwLine(raw);
  const p0 = splitTask(raw);
  const kwUp = String(k?.kw || p0?.kw || "").toUpperCase();
  const isDone = classifyTaskKw(kwUp || checkboxToKw(p0?.cb)).isTerminal;
  const cur = parseProgress(raw);
  const curPct = cur != null ? Math.round(cur * 100) : 0;
  if (isDone) return { nextRaw: raw, nextPct: 100, done: true, changed: false };
  const d = Math.round(Number(delta) || 0);
  if (d === 0) return { nextRaw: raw, nextPct: curPct, done: false, changed: false };
  const s = Math.max(1, Math.min(100, Math.abs(d)));
  if (d < 0) {
    if (cur == null || curPct <= 0) return { nextRaw: raw, nextPct: 0, done: false, changed: false };
    const prevPct = Math.max(0, (Math.ceil(curPct / s) - 1) * s);
    const nextRaw = prevPct <= 0 ? stripProgressClean(raw) : withProgress(raw, prevPct);
    return { nextRaw, nextPct: prevPct, done: false, changed: nextRaw !== raw };
  }
  const nextPct = Math.min(100, (Math.floor(curPct / s) + 1) * s);
  if (nextPct >= 100) {
    const now = nowStr || currentClockHHMM();
    const nextRaw = toKeyword(raw, "DONE", now, opts);
    return { nextRaw, nextPct: 100, done: true, changed: nextRaw !== raw };
  }
  const nextRaw = withProgress(raw, nextPct);
  return { nextRaw, nextPct, done: false, changed: nextRaw !== raw };
}

export function advanceProgressLine(raw, step = 25, nowStr = undefined) {
  return stepProgressLine(raw, Math.abs(Number(step) || 25), nowStr);
}

export function markDone(raw, now) {
  const p = splitTask(stripProgressClean(raw));
  return !p ? raw : p.since ? `${p.prefix}DONE ${p.since}-${now} ${p.rest}${p.cr}` : `${p.prefix}DONE ${now} ${p.rest}${p.cr}`;
}

export function markUndone(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}TODO ${p.rest.replace(/^\d{1,2}[:：]\d{2}(?:\s*[-–~～]\s*\d{1,2}[:：]\d{2})?\s*/, "")}${p.cr}` : raw;
}

export function planDone(raw, done, day) {
  return withLineCr(raw, (clean) => {
    let s = clean.replace(/\s*✅\uFE0F?\s*\d{4}-\d{2}-\d{2}/u, "");
    s = s.replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[[ xX]\]/, (x, a) => `${a}[${done ? "x" : " "}]`)
      .replace(/^(\s*(?:[-*+]|\d+[.)])\s+)(?:[Tt][Oo][Dd][Oo]|DOING|DONE)\s+/, (x, a) => `${a}${done ? "DONE" : "TODO"} `);
    return done ? `${s.replace(/\s+$/, "")} ✅ ${day}` : s;
  });
}

export const OPEN_TASK_RE = /^(\s*(?:[-*+]|\d+[.)])\s+(?:\*\*\d{1,2}[:：]\d{2}\*\*\s*)?)([Tt][Oo][Dd][Oo]|LATER|\[ \])\s+(.*)$/;

export const todoDone = (raw) => withLineCr(raw, (s) => s.replace(OPEN_TASK_RE, (x, a, k, rest) => `${a}${k === "[ ]" ? "[x]" : "DONE"} ${rest}`));

function formatEntryRange(start, end) {
  const s = Math.round(start);
  const e = Math.round(end);
  const startStr = clock(s);
  const endStr = s < 1440 && e === 1440 ? "24:00" : clock(e);
  return `${startStr}-${endStr}`;
}

/**
 * Format a new Markdown bullet line created from an empty spiral slot or unrecorded gap.
 * Supports `"scheduled"`, `"event"`, `"todo"`, and `"done"` modes.
 */
export function formatSpiralEntryLine({ mode = "scheduled", title = "", start = null, end = null, duration = null, priority = "" } = {}) {
  const clean = String(title || "").replace(/[\r\n]+/g, " ").trim();
  if (!clean) return "";
  const pUp = String(priority || "").trim().toUpperCase();
  const prio = pUp === "A" || pUp === "B" || pUp === "C" ? `[#${pUp}] ` : "";
  if (mode === "todo") {
    const d = Number(duration);
    const suffix = Number.isFinite(d) && d > 0 && parseDuration(clean) == null ? ` ${durTag(d)}` : "";
    return `- TODO ${prio}${clean}${suffix}`;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || !(end > start)) return "";
  const rangeStr = formatEntryRange(start, end);
  if (mode === "event") return `- ${rangeStr} ${clean}`;
  if (mode === "done") return `- DONE ${prio}${rangeStr} ${clean}`;
  return `- TODO ${prio}${rangeStr} ${clean}`;
}

/**
 * Append a Markdown bullet line to `lines` before trailing blank lines, avoiding unclosed
 * code fences and separating from YAML frontmatter `---` with a blank line.
 */
export function appendJournalEntryLine(lines, line) {
  if (!Array.isArray(lines) || !String(line || "").trim()) return 0;
  if (lines.length === 1 && !String(lines[0] || "").trim()) {
    lines[0] = line;
    return 1;
  }
  let insertAt = lines.length;
  while (insertAt > 0 && !String(lines[insertAt - 1] || "").trim()) insertAt--;
  let inCode = false;
  for (let i = 0; i < insertAt; i++) {
    if (/^\s*(?:```|~~~)/.test(lines[i])) inCode = !inCode;
  }
  if (inCode) insertAt = lines.length;
  if (insertAt > 0 && String(lines[insertAt - 1] || "").trim() === "---") {
    lines.splice(insertAt, 0, "");
    insertAt++;
  }
  lines.splice(insertAt, 0, line);
  return 1;
}

function subtreeSpanEnd(lines, startIdx) {
  const baseW = indW(stripCr(lines[startIdx] || ""));
  let end = startIdx + 1;
  while (end < lines.length) {
    const raw = stripCr(lines[end] || "");
    if (!raw.trim()) {
      let peek = end + 1;
      while (peek < lines.length && !stripCr(lines[peek] || "").trim()) peek++;
      if (peek < lines.length && indW(stripCr(lines[peek] || "")) > baseW) {
        end = peek;
        continue;
      }
      break;
    }
    if (indW(raw) <= baseW) break;
    end++;
  }
  return end;
}

/**
 * Losslessly update editable fields (`title`, `duration`, `start`/`end`, `clearRange`, `priority`)
 * on a Markdown task line while preserving indentation, timestamps, `N%` progress, and trailing metadata.
 */
export function updateTaskFields(raw, fields = {}) {
  const p = splitTask(raw);
  if (!p) return String(raw ?? "");
  let rest = p.rest;
  let hasBot = false;
  let prioTag = "";
  let leadMatch;
  while ((leadMatch = /^(🤖|\[#[ABC]\])\s*/i.exec(rest))) {
    if (leadMatch[1] === "🤖") hasBot = true;
    else prioTag = leadMatch[1].toUpperCase();
    rest = rest.slice(leadMatch[0].length);
  }
  let timeTok = "";
  if (p.range) timeTok = p.range;
  else if (p.since) timeTok = p.since;
  else if (p.doneAt) timeTok = p.doneAt;
  else {
    const rm = /^(\d{1,2}[:：]\d{2}\s*[-–~～到至]\s*(?:(?:次日|第二天|明日)\s*)?\d{1,2}[:：]\d{2})\s*/.exec(rest);
    if (rm) {
      timeTok = rm[1];
      rest = rest.slice(rm[0].length);
    } else {
      const sm = /^(\d{1,2}[:：]\d{2})(?![\d:：]|\s*[-–~～到至])\s*/.exec(rest);
      if (sm) {
        timeTok = sm[1];
        rest = rest.slice(sm[0].length);
      }
    }
  }
  const tailMatch = /(?:\s+(?:\^[\w-]+|%%[^%]*%%|←\s*\S+))+\s*$/.exec(rest);
  const tailMeta = tailMatch ? tailMatch[0].trim() : "";
  let bodyCore = tailMatch ? rest.slice(0, tailMatch.index) : rest;
  const progHit = progMatch(bodyCore);
  let progText = "";
  if (progHit && typeof fields.title === "string") {
    const pm = progHit.re.exec(bodyCore);
    if (pm) progText = pm[0].trim();
  }
  if (typeof fields.title === "string") {
    const cleanTitle = fields.title.replace(/[\r\n]+/g, " ").trim();
    if (cleanTitle) {
      const keptDur = fields.duration === undefined && fields.start === undefined ? parseDuration(bodyCore) : null;
      const parts = [cleanTitle];
      if (keptDur && parseDuration(cleanTitle) == null) parts.push(durTag(keptDur));
      if (progText && progMatch(cleanTitle) == null) parts.push(progText);
      bodyCore = parts.join(" ");
    }
  }
  if (fields.duration !== undefined && fields.duration !== null && Number.isFinite(Number(fields.duration))) {
    const d = Number(fields.duration);
    bodyCore = stripDuration(bodyCore).replace(/ {2,}/g, " ").trim();
    if (d > 0) bodyCore = bodyCore ? `${bodyCore} ${durTag(d)}` : durTag(d);
  }
  const hasStart = fields.start !== undefined && fields.start !== null && Number.isFinite(Number(fields.start));
  const hasEnd = fields.end !== undefined && fields.end !== null && Number.isFinite(Number(fields.end));
  if (fields.clearRange === true) {
    timeTok = "";
  } else if (hasStart && hasEnd && Number(fields.end) > Number(fields.start)) {
    timeTok = formatEntryRange(Number(fields.start), Number(fields.end));
    if (fields.duration === undefined) bodyCore = stripDuration(bodyCore).replace(/ {2,}/g, " ").trim();
  }
  const hasPrioField = Object.prototype.hasOwnProperty.call(fields, "priority");
  if (hasPrioField) {
    const pUp = String(fields.priority || "").trim().toUpperCase();
    prioTag = pUp === "A" || pUp === "B" || pUp === "C" ? `[#${pUp}]` : "";
  }
  const statusPrefix = p.kw
    ? (p.cb != null ? `[${p.cb}] ${p.kw}` : p.kw)
    : (p.cb != null ? `[${p.cb}]` : "");
  const chunks = [];
  if (hasBot) chunks.push("🤖");
  if (prioTag) chunks.push(prioTag);
  if (timeTok) chunks.push(timeTok);
  if (bodyCore) chunks.push(bodyCore);
  if (tailMeta) chunks.push(tailMeta);
  const body = chunks.join(" ").trim();
  const rebuilt = statusPrefix
    ? `${p.prefix}${statusPrefix}${body ? " " + body : ""}${p.cr}`
    : `${p.prefix}${body}${p.cr}`;
  if (hasPrioField && !prioTag) {
    return toPriority(rebuilt, null, !p.kw);
  }
  return rebuilt;
}

/**
 * Append an indented child `- TODO ...` substep at the end of `parentLine`'s subtree.
 */
export function appendSubstepLine(lines, parentLine, title, priority = "") {
  if (!Array.isArray(lines)) return [];
  const out = lines.slice();
  const clean = String(title || "").replace(/[\r\n]+/g, " ").trim();
  if (!clean || !Number.isInteger(parentLine) || parentLine < 0 || parentLine >= out.length) return out;
  const parentRaw = String(out[parentLine] ?? "");
  const cr = parentRaw.endsWith("\r") ? "\r" : "";
  const parentClean = stripCr(parentRaw);
  const indent = (/^\s*/.exec(parentClean) || [""])[0];
  const childIndent = `${indent}${indent.includes("\t") ? "\t" : "  "}`;
  const pUp = String(priority || "").trim().toUpperCase();
  const prio = pUp === "A" || pUp === "B" || pUp === "C" ? `[#${pUp}] ` : "";
  const insertAt = subtreeSpanEnd(out, parentLine);
  out.splice(insertAt, 0, `${childIndent}- TODO ${prio}${clean}${cr}`);
  return out;
}

/**
 * Move the Markdown task subtree rooted at `fromLine` to sit before `beforeLine`
 * (when moving up) or immediately after `beforeLine`'s subtree (when moving down).
 */
export function reorderTaskSubtree(lines, fromLine, beforeLine) {
  if (!Array.isArray(lines)) return [];
  const out = lines.slice();
  if (!Number.isInteger(fromLine) || !Number.isInteger(beforeLine)
      || fromLine < 0 || beforeLine < 0 || fromLine >= out.length || beforeLine >= out.length
      || fromLine === beforeLine) {
    return out;
  }
  if (indW(stripCr(out[fromLine])) !== indW(stripCr(out[beforeLine]))) return out;
  const fromEnd = subtreeSpanEnd(out, fromLine);
  if (beforeLine >= fromLine && beforeLine < fromEnd) return out;
  const destEnd = subtreeSpanEnd(out, beforeLine);
  const movingDown = fromLine < beforeLine;
  const block = out.splice(fromLine, fromEnd - fromLine);
  const rawInsertAt = movingDown ? destEnd : beforeLine;
  const adjustedInsertAt = movingDown ? Math.max(0, rawInsertAt - block.length) : rawInsertAt;
  out.splice(adjustedInsertAt, 0, ...block);
  return out;
}
