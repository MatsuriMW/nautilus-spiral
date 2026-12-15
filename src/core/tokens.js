import { KW_ALT } from "./constants.js";
import { normVaultPath } from "./path-utils.js";

export const LIST_RE = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
export const STAMP_RE = /^\*\*(\d{1,2})[:：](\d{2})\*\*\s*/;
export const CHECKBOX_RE = /^\[([ xX/-])\]\s*/;
export const BLOCK_ID_RE = /^\^[\w-]+\s*$/;
export const WIDGET_BLOCK_ID_RE = /^nw-[a-z0-9]{4,}$/i;
export const isWidgetBlockId = (id) => WIDGET_BLOCK_ID_RE.test(String(id || "").trim());

/**
 * Locate trailing widget block ID ranges (` ^nw-xxxxxx`) outside fenced code blocks.
 * Preserves exact UTF-16 document offsets across `\n` and `\r\n` line endings.
 */
export function widgetBlockIdRanges(text) {
  if (!text || !/\^nw-/i.test(text)) return [];
  const out = [];
  let offset = 0;
  let fence = "";
  let fenceLen = 0;
  for (const rawLine of String(text).split("\n")) {
    const line = stripCr(rawLine);
    const fm = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fm) {
      if (!fence) {
        if (!(fm[1][0] === "`" && fm[2].includes("`"))) {
          fence = fm[1][0];
          fenceLen = fm[1].length;
        }
      } else if (fm[1][0] === fence && fm[1].length >= fenceLen && !fm[2].trim()) {
        fence = "";
      }
    } else if (!fence) {
      const m = /(?:[ \t]+|^)\^(nw-[a-z0-9]{4,})[ \t]*$/i.exec(line);
      if (m) out.push({ from: offset + m.index, to: offset + line.length, id: m[1] });
    }
    offset += rawLine.length + 1;
  }
  return out;
}

/**
 * Keep typing and cursor movement before a hidden trailing ` ^nw-*` block ID,
 * while letting Enter at `r.from` split after `r.to` so the ID stays on the task line.
 */
export function redirectHiddenWidgetIdTransaction(
  text,
  { change = null, prevHead = -1, nextHead = -1, selectionEmpty = true } = {},
) {
  const ranges = widgetBlockIdRanges(text);
  if (!ranges.length) return null;
  if (change && change.from === change.to && change.insert) {
    for (const r of ranges) {
      if (change.insert.startsWith("\n") && change.from === r.from) {
        return { change: { from: r.to, to: r.to, insert: change.insert }, head: r.to + change.insert.length };
      }
      if (!change.insert.includes("\n") && change.from > r.from && change.from <= r.to) {
        return { change: { from: r.from, to: r.from, insert: change.insert }, head: r.from + change.insert.length };
      }
    }
    return null;
  }
  if (!change && selectionEmpty && nextHead >= 0) {
    for (const r of ranges) {
      if (nextHead > r.from && nextHead <= r.to) {
        if (prevHead === r.from && nextHead === r.to) {
          return { head: r.to < text.length ? r.to + 1 : r.from };
        }
        return { head: r.from };
      }
    }
  }
  return null;
}

export const KEYWORD_RE = new RegExp(`^(${KW_ALT})\\s+`);
export const SHORT_KW_RE = new RegExp(`^(${KW_ALT})`, "i");
export const MAIN_KW_RE_SRC = `TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT}`;
export const MAIN_KW_RE = new RegExp(`^(TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT})`, "i");
export const MAIN_KW_FULL_RE = new RegExp(`^(TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT})\\s+`);
export const MAIN_KW_SPACE_I_RE = new RegExp(`^(${MAIN_KW_RE_SRC})[ \\t]+`, "i");
export const TODOS_HEAD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\*\*)?todos(?:\*\*)?\s*(?:[:：]|$)/i;
export const TODOS_KID_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/;
export const TODOS_KW_RE = new RegExp(`^(?:${KW_ALT}|TODOFORAI|TODO4AI|TODO2AI|TODOTOAI)(?=\\s|$)`, "i");

export const PRIO_TAG_RE = /\[#([ABC])\](?!\s*[[(])/i;
export const PRIO_TAG_G_RE = /\[#([ABC])\](?!\s*[[(])/gi;
// eslint-disable-next-line no-control-regex -- ASCII range [\x00-\x7f] distinguishes ASCII from non-ASCII/CJK boundaries
export const ATTACHED_PRIO_RE = /^([abcABC])(?=$|[\s:：]|[^\x00-\x7f])/;
// eslint-disable-next-line no-control-regex -- ASCII range [\x00-\x7f] distinguishes ASCII from non-ASCII/CJK boundaries
export const FUZZY_PRIO_RE = /^(?:([aA])(?=$|[:：]|[^\x00-\x7f]|[ \t]+(?![ \tA-Za-z]))|([bBcC])(?=$|[\s:：]|[^\x00-\x7f]))/;
export const PRIO_LEAD_PART_RE = /^(?:\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?|🤖)[ \t]+/;

export const GOAL_RE = /^🎯\s*(?:目标|Goal)\s*[:：]\s*(.*)$/iu;
export const isGoal = (s) => GOAL_RE.test(s);
export const isSubMark = (s) => /^🤖\s*(?:子代理|side chat)/.test(s);
export const isMarkText = (s) => /^(?:⏱|🔗|💬)/.test(s) || isSubMark(s) || isGoal(s);
export const indW = (l) => /^\s*/.exec(l)[0].replace(/\t/g, "    ").length;

function inlineCodeRanges(line) {
  const ranges = [];
  const re = /(`+)([\s\S]*?)\1/g;
  let m;
  while ((m = re.exec(line))) ranges.push([m.index, m.index + m[0].length]);
  return ranges;
}

export function inRanges(pos, end, ranges) {
  for (const [a, b] of ranges) if (pos < b && end > a) return true;
  return false;
}

export const stripInlineCode = (s) => String(s || "").replace(/(`+)[\s\S]*?\1/g, (m) => " ".repeat(m.length));

export function ignoredPriorityRanges(line) {
  const s = String(line || "");
  const ranges = inlineCodeRanges(s);
  const noCode = ranges.length ? stripInlineCode(s) : s;
  for (const re of [
    /!?\[[^\]\n]*\]\([^)\n]*\)/g,
    /!?\[\[(?:(?!\]\]).)+\]\]/g,
    /https?:\/\/\S+/gi,
  ]) {
    let m;
    while ((m = re.exec(noCode))) ranges.push([m.index, m.index + m[0].length]);
  }
  return ranges;
}

export function stripPriorityIgnored(s) {
  const str = String(s || "");
  const ranges = ignoredPriorityRanges(str);
  if (!ranges.length) return str;
  ranges.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let out = "", cur = 0;
  for (const [a, b] of ranges) {
    if (b <= cur) continue;
    if (a > cur) out += str.slice(cur, a);
    const start = Math.max(a, cur);
    out += " ".repeat(b - start);
    cur = b;
  }
  if (cur < str.length) out += str.slice(cur);
  return out;
}

export const trimSlash = normVaultPath;
export const inJournalDir = (path, folder, format = "") => {
  const p = trimSlash(path);
  const f = trimSlash(folder);
  if (f) return p.startsWith(f + "/");
  const fmt = trimSlash(format);
  const depth = (fmt.match(/\//g) || []).length;
  return (p.match(/\//g) || []).length === depth;
};
export const joinFolder = (folder, name) => {
  const f = trimSlash(folder);
  const n = trimSlash(name);
  return f && n ? `${f}/${n}` : (f || n);
};

export const splitLines = (text) => String(text ?? "").split(/\r?\n/);
export const stripCr = (line) => String(line ?? "").replace(/\r$/, "");
export function withLineCr(raw, fn) {
  const s = String(raw ?? "");
  const hasCr = s.endsWith("\r");
  const out = fn(hasCr ? s.slice(0, -1) : s);
  return hasCr && typeof out === "string" && !out.endsWith("\r") ? out + "\r" : out;
}

/**
 * Find the line index of a trailing `^blockId` outside fenced code blocks, or `-1`.
 */
export function findBlockIdLine(lines, blockId) {
  const id = String(blockId || "").trim();
  if (!Array.isArray(lines) || !id) return -1;
  const idRe = new RegExp(`\\^${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) { inCode = !inCode; continue; }
    if (!inCode && idRe.test(stripCr(lines[i]).trimEnd())) return i;
  }
  return -1;
}
