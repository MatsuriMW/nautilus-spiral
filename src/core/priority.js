import { splitList } from "./path-utils.js";
import {
  ATTACHED_PRIO_RE,
  BLOCK_ID_RE,
  CHECKBOX_RE,
  FUZZY_PRIO_RE,
  MAIN_KW_FULL_RE,
  MAIN_KW_RE,
  MAIN_KW_SPACE_I_RE,
  PRIO_LEAD_PART_RE,
  PRIO_TAG_G_RE,
  PRIO_TAG_RE,
  STAMP_RE,
  TODOS_HEAD_RE,
  TODOS_KID_RE,
  TODOS_KW_RE,
  ignoredPriorityRanges,
  inRanges,
  indW,
  isMarkText,
  stripCr,
  stripPriorityIgnored,
  withLineCr,
} from "./tokens.js";

const isShortKwAllowed = (rawKw) => rawKw.length > 2 || rawKw === rawKw.toUpperCase();

export function prioShort(s, re) {
  if (PRIO_TAG_RE.test(stripPriorityIgnored(s))) return null;
  const k = re.exec(s);
  if (!k || !isShortKwAllowed(k[1])) return null;
  const r = s.slice(k[0].length);
  if (k[1].length > 2) {
    const am = ATTACHED_PRIO_RE.exec(r);
    if (am) return { kw: k[1].toUpperCase(), prio: am[1].toUpperCase(), rest: r.slice(am[0].length).replace(/^[\s:：]+/, ""), prioOffset: k[0].length, attached: true };
  }
  const sp = /^[ \t]+/.exec(r);
  if (!sp) return null;
  const fm = FUZZY_PRIO_RE.exec(r.slice(sp[0].length));
  if (!fm) return null;
  return { kw: k[1].toUpperCase(), prio: (fm[1] || fm[2]).toUpperCase(), rest: r.slice(sp[0].length + fm[0].length).replace(/^[\s:：]+/, ""), prioOffset: k[0].length + sp[0].length, attached: false };
}

export function stripFuzzyPrioLead(s) {
  if (PRIO_TAG_RE.test(stripPriorityIgnored(s))) return null;
  let lead = "", leadLen = 0;
  for (let i = 0; i < 3; i++) {
    const lm = PRIO_LEAD_PART_RE.exec(s.slice(leadLen));
    if (!lm) break;
    lead += lm[0];
    leadLen += lm[0].length;
  }
  const m = FUZZY_PRIO_RE.exec(s.slice(leadLen));
  if (!m) return null;
  const prio = (m[1] || m[2]).toUpperCase();
  const body = s.slice(leadLen + m[0].length).replace(/^[\s:：]+/, "");
  return { prio, lead, body, rest: `${lead}[#${prio}]${body ? " " + body : ""}`, prioOffset: leadLen };
}

export function placePrioAfterLead(prio, rest) {
  let lead = "", off = 0;
  for (let i = 0; i < 3; i++) {
    const lm = PRIO_LEAD_PART_RE.exec(rest.slice(off));
    if (!lm) break;
    lead += lm[0];
    off += lm[0].length;
  }
  const body = rest.slice(off).replace(/^\s+/, "");
  return `${lead}[#${prio}]${body ? " " + body : ""}`;
}

export function todosKidRest(rest) {
  const s = rest.replace(STAMP_RE, "");
  return !!s.trim() && !CHECKBOX_RE.test(s) && !TODOS_KW_RE.test(s)
    && !prioShort(s, MAIN_KW_RE) && !/^-{3,}\s*$/.test(s) && !isMarkText(s);
}

const withTodo = (l) => l.replace(/^(\s*(?:[-*+]|\d+[.)])\s+(?:\*\*\d{1,2}[:：]\d{2}\*\*\s*)?)/, "$1TODO ");

export function withTodos(lines) {
  if (!lines.some((l) => TODOS_HEAD_RE.test(l))) return lines;
  const out = lines.slice(), stack = [];
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) { inCode = !inCode; continue; }
    if (inCode || !l.trim()) continue;
    const m = TODOS_KID_RE.exec(l);
    if (!m) continue;
    const w = indW(l);
    while (stack.length && stack[stack.length - 1].w >= w) stack.pop();
    if (stack.length && stack[stack.length - 1].head && todosKidRest(m[2])) out[i] = withTodo(l);
    stack.push({ w, head: TODOS_HEAD_RE.test(l) });
  }
  return out;
}

export function analyzePriorityLine(raw, inTodos = false) {
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(\*\*\d{1,2}[:：]\d{2}\*\*\s*)?(.*)$/.exec(stripCr(raw));
  if (!m) return null;
  const [, listPrefix, stamp = "", rest] = m;
  if (/^-{3,}\s*$/.test(rest) || isMarkText(rest)) return null;
  if (PRIO_TAG_RE.test(stripPriorityIgnored(rest))) return null;
  const head = `${listPrefix}${stamp}`, headLen = head.length;
  const cb = CHECKBOX_RE.exec(rest);
  if (cb) {
    const afterCb = rest.slice(cb[0].length), cbBase = headLen + cb[0].length;
    const ps = prioShort(afterCb, MAIN_KW_RE);
    if (ps) return { prio: ps.prio, start: cbBase + ps.prioOffset, end: cbBase + ps.prioOffset + 1, attached: ps.attached, expanded: `${head}${cb[0]}${ps.kw} ${placePrioAfterLead(ps.prio, ps.rest)}` };
    const kw = MAIN_KW_SPACE_I_RE.exec(afterCb);
    if (kw && isShortKwAllowed(kw[1])) {
      const fp = stripFuzzyPrioLead(afterCb.slice(kw[0].length));
      if (fp) {
        const start = cbBase + kw[0].length + fp.prioOffset;
        return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${cb[0]}${kw[1].toUpperCase()} ${fp.rest}` };
      }
    }
    const fp = stripFuzzyPrioLead(afterCb);
    if (fp) {
      const start = cbBase + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${cb[0]}${fp.rest}` };
    }
    return null;
  }
  const ps = prioShort(rest, MAIN_KW_RE);
  if (ps) return { prio: ps.prio, start: headLen + ps.prioOffset, end: headLen + ps.prioOffset + 1, attached: ps.attached, expanded: `${head}${ps.kw} ${placePrioAfterLead(ps.prio, ps.rest)}` };
  const kw = MAIN_KW_SPACE_I_RE.exec(rest);
  if (kw && isShortKwAllowed(kw[1])) {
    const fp = stripFuzzyPrioLead(rest.slice(kw[0].length));
    if (fp && fp.lead) {
      const start = headLen + kw[0].length + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${kw[1].toUpperCase()} ${fp.rest}` };
    }
  }
  if (inTodos && todosKidRest(rest)) {
    const fp = stripFuzzyPrioLead(rest);
    if (fp) {
      const start = headLen + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${fp.rest}` };
    }
  }
  return null;
}

export function findFuzzyPrioInLine(lineText, inTodos = false) {
  const a = analyzePriorityLine(lineText, inTodos);
  return a ? { start: a.start, end: a.end, prio: a.prio, attached: a.attached } : null;
}

export function expandPriorityLine(raw, inTodos = false) {
  return withLineCr(raw, (s) => {
    const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(\*\*\d{1,2}[:：]\d{2}\*\*\s*)?(.*)$/.exec(s);
    if (!m) return null;
    const rest = m[3];
    if (/^-{3,}\s*$/.test(rest) || isMarkText(rest)) return null;
    if (PRIO_TAG_RE.test(stripPriorityIgnored(rest))) {
      const codeRanges = ignoredPriorityRanges(s);
      const next = s.replace(PRIO_TAG_G_RE, (tag, p, off) => (inRanges(off, off + tag.length, codeRanges) ? tag : `[#${p.toUpperCase()}]`));
      return next !== s ? next : null;
    }
    const a = analyzePriorityLine(s, inTodos);
    return a && a.expanded !== s ? a.expanded : null;
  });
}

export function findPriorityTokens(text) {
  const tokens = [];
  const str = String(text || "");
  const len = str.length;
  let pos = 0, lineNo = 0;
  let inFrontmatter = false, fenceChar = "", fenceLen = 0;
  const todoStack = [];
  while (pos <= len) {
    let nl = str.indexOf("\n", pos);
    if (nl === -1) nl = len;
    const rawEnd = nl > pos && str.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
    const line = str.slice(pos, rawEnd);
    if (lineNo === 0 && /^---\s*$/.test(line) && nl < len && /^(?:---|\.\.\.)\s*$/m.test(str.slice(nl + 1))) {
      inFrontmatter = true;
    } else if (inFrontmatter) {
      if (/^(?:---|\.\.\.)\s*$/.test(line)) inFrontmatter = false;
    } else {
      const fm = /^\s*(`{3,}|~{3,})/.exec(line);
      if (!fenceChar && fm && !(fm[1][0] === "`" && line.slice(fm[0].length).includes("`"))) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
      } else if (fenceChar) {
        if (new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`).test(line)) { fenceChar = ""; fenceLen = 0; }
      } else {
        let inTodos = false;
        const lm = TODOS_KID_RE.exec(line);
        if (lm) {
          const w = indW(line);
          while (todoStack.length && todoStack[todoStack.length - 1].w >= w) todoStack.pop();
          inTodos = !!(todoStack.length && todoStack[todoStack.length - 1].head);
          todoStack.push({ w, head: TODOS_HEAD_RE.test(line) });
        } else if (line.trim() && !BLOCK_ID_RE.test(line)) {
          todoStack.length = 0;
        }
        const codeRanges = ignoredPriorityRanges(line);
        let lineHasExplicit = false;
        PRIO_TAG_G_RE.lastIndex = 0;
        let tm;
        while ((tm = PRIO_TAG_G_RE.exec(line))) {
          const s = tm.index, e = s + tm[0].length;
          if (inRanges(s, e, codeRanges)) continue;
          lineHasExplicit = true;
          tokens.push({ line: lineNo, from: pos + s, to: pos + e, prio: tm[1].toUpperCase(), raw: tm[0], fuzzy: false, attached: false });
        }
        if (!lineHasExplicit) {
          const fz = findFuzzyPrioInLine(line, inTodos);
          if (fz && !inRanges(fz.start, fz.end, codeRanges)) {
            tokens.push({ line: lineNo, from: pos + fz.start, to: pos + fz.end, prio: fz.prio, raw: line.slice(fz.start, fz.end), fuzzy: true, attached: !!fz.attached });
          }
        }
      }
    }
    if (nl === len) break;
    pos = nl + 1;
    lineNo++;
  }
  return tokens;
}

export function taskPriority(raw, inTodos = false) {
  const clean = stripCr(raw);
  const a = analyzePriorityLine(clean, inTodos);
  if (a) return a.prio;
  const m = PRIO_TAG_RE.exec(stripPriorityIgnored(clean));
  return m ? m[1].toUpperCase() : "";
}

export function toPriority(raw, prio, bareTask = false) {
  return withLineCr(raw, (clean) => {
    const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(clean);
    if (!m) return clean;
    let [, head, rest] = m;
    const st = STAMP_RE.exec(rest);
    if (st) { head += st[0]; rest = rest.slice(st[0].length); }
    const cb = CHECKBOX_RE.exec(rest);
    if (cb) { head += cb[0]; rest = rest.slice(cb[0].length); }
    const ps = prioShort(rest, MAIN_KW_RE);
    if (ps) rest = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
    const kw = MAIN_KW_FULL_RE.exec(rest);
    if (kw) {
      head += kw[0];
      rest = rest.slice(kw[0].length);
    }
    if (kw || cb || bareTask) {
      for (let i = 0; i < 3; i++) {
        const lm = PRIO_LEAD_PART_RE.exec(rest);
        if (!lm) break;
        head += lm[0];
        rest = rest.slice(lm[0].length);
      }
      if (!PRIO_TAG_RE.test(stripPriorityIgnored(rest))) {
        const fp = stripFuzzyPrioLead(rest);
        if (fp) rest = fp.rest;
      }
    }
    const codeRanges = ignoredPriorityRanges(rest);
    rest = rest.replace(PRIO_TAG_G_RE, (tag, _p, off) => (inRanges(off, off + tag.length, codeRanges) ? tag : "")).replace(/\s{2,}/g, " ").trimStart();
    const target = ["A", "B", "C"].includes(String(prio || "").toUpperCase()) ? String(prio).toUpperCase() : "";
    return target ? `${head}[#${target}]${rest ? " " + rest : ""}` : `${head}${rest}`;
  });
}

const PRIO_MARKER_CACHE = new Map();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function compilePriorityMarkers(markersInput) {
  const tokens = Array.isArray(markersInput)
    ? markersInput.map((x) => String(x || "").trim()).filter(Boolean)
    : splitList(markersInput);
  const key = tokens.join("\0");
  if (PRIO_MARKER_CACHE.has(key)) return PRIO_MARKER_CACHE.get(key);
  const compiled = tokens.map((token) => {
    const esc = escapeRegex(token);
    // ASCII tokens (e.g. P1, urgent, !) and #tags require whitespace/line boundaries so URLs, ![[embeds]], and substrings don't false-match.
    const needsBoundary = /^[\x21-\x7e]+$/.test(token) || token.startsWith("#");
    return needsBoundary
      ? {
        token,
        needsBoundary: true,
        testRe: new RegExp(`(?:^|\\s)${esc}(?=$|\\s)`),
        stripRe: new RegExp(`(^|\\s)${esc}(?=$|\\s)`, "g"),
      }
      : {
        token,
        needsBoundary: false,
        testRe: null,
        stripRe: new RegExp(esc, "g"),
      };
  });
  if (PRIO_MARKER_CACHE.size >= 32) {
    const oldest = PRIO_MARKER_CACHE.keys().next().value;
    if (oldest !== undefined) PRIO_MARKER_CACHE.delete(oldest);
  }
  PRIO_MARKER_CACHE.set(key, compiled);
  return compiled;
}

export function hasPriorityMarker(text, compiledMarkers) {
  const s = String(text || "");
  if (!s || !compiledMarkers?.length) return false;
  return compiledMarkers.some((m) => (m.testRe ? m.testRe.test(s) : s.includes(m.token)));
}

export function stripPriorityMarkers(text, compiledMarkers) {
  let out = String(text || "");
  if (!out || !compiledMarkers?.length) return out;
  for (const m of compiledMarkers) {
    out = m.needsBoundary ? out.replace(m.stripRe, "$1") : out.replace(m.stripRe, "");
  }
  return out.replace(/\s+/g, " ").trim();
}
