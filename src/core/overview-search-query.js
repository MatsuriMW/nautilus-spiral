/**
 * Zero-host, lookbehind-free query parser and item matcher for Long-Range Overview live search.
 * Supports `#tag`, `proj:` / `p:`, `agent:` / `@`, `title:`, quoted phrases, and CJK tokens.
 */

const TAG_BOUNDARY_RE = /[\s([{（【,，;；/]/;
const TAG_STOP_RE = /[\s#,，。.;；!！?？()[\]{}（）【】"']/;

function normalizeText(s) {
  return String(s || "").trim().toLowerCase();
}

/**
 * Extract `#tag` tokens from a task/event label without regex lookbehind (iOS < 16.4 safe).
 * @param {string} [label]
 * @returns {string[]}
 */
export function extractLabelTags(label = "") {
  const s = String(label || "");
  if (!s || !s.includes("#")) return [];
  const tags = [];
  const seen = new Set();
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "#") continue;
    if (i > 0 && !TAG_BOUNDARY_RE.test(s[i - 1])) continue;
    let j = i + 1;
    while (j < s.length && !TAG_STOP_RE.test(s[j])) j++;
    if (j > i + 1) {
      const tag = s.slice(i + 1, j).toLowerCase();
      if (tag && !seen.has(tag)) {
        seen.add(tag);
        tags.push(tag);
      }
      i = j - 1;
    }
  }
  return tags;
}

function classifyPrefix(rawToken) {
  if (!rawToken) return null;
  if (rawToken.startsWith("#")) {
    return { field: "tag", rest: rawToken.slice(1) };
  }
  if (rawToken.startsWith("@")) {
    return { field: "agent", rest: rawToken.slice(1) };
  }
  const colon = rawToken.indexOf(":");
  if (colon > 0) {
    const head = rawToken.slice(0, colon).toLowerCase();
    const rest = rawToken.slice(colon + 1);
    if (head === "proj" || head === "p" || head === "project") return { field: "project", rest };
    if (head === "agent" || head === "ag") return { field: "agent", rest };
    if (head === "title" || head === "t") return { field: "title", rest };
    if (head === "tag") return { field: "tag", rest: rest.startsWith("#") ? rest.slice(1) : rest };
  }
  return { field: "any", rest: rawToken };
}

/**
 * Parse a raw search query into normalized AND terms (zero regex lookbehind).
 * @param {string} [rawQuery]
 * @returns {{ raw: string, active: boolean, terms: Array<{ field: "any" | "project" | "tag" | "agent" | "title", value: string, raw: string }> }}
 */
export function parseOverviewSearchQuery(rawQuery = "") {
  const raw = String(rawQuery || "");
  const trimmed = raw.trim();
  if (!trimmed) return { raw: "", active: false, terms: [] };

  const rawTokens = [];
  let i = 0;
  const n = trimmed.length;
  while (i < n) {
    while (i < n && /\s/.test(trimmed[i])) i++;
    if (i >= n) break;

    let buf = "";
    let inQuote = null;
    while (i < n) {
      const ch = trimmed[i];
      if (inQuote) {
        if (ch === "\\" && i + 1 < n && trimmed[i + 1] === inQuote) {
          buf += inQuote;
          i += 2;
          continue;
        }
        if (ch === inQuote) {
          inQuote = null;
          i++;
          continue;
        }
        buf += ch;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inQuote = ch;
        i++;
        continue;
      }
      if (/\s/.test(ch)) break;
      buf += ch;
      i++;
    }
    if (buf) rawTokens.push(buf);
  }

  const terms = [];
  for (const tok of rawTokens) {
    const parsed = classifyPrefix(tok);
    if (!parsed) continue;
    const value = normalizeText(parsed.rest);
    if (!value) continue;
    terms.push({ field: parsed.field, value, raw: tok });
  }

  return { raw: trimmed, active: terms.length > 0, terms };
}

/**
 * Evaluate one parsed search term against normalized item context.
 * @param {{ field: string, value: string }} term
 * @param {{ titleLower?: string, tags?: string[], projectLower?: string, agentsLower?: string[], modelsLower?: string[] }} ctx
 * @returns {boolean}
 */
export function matchesSearchTerm(term, ctx) {
  if (!term || !term.value) return true;
  const v = term.value;
  const titleLower = ctx?.titleLower || "";
  const projectLower = ctx?.projectLower || "";
  const tags = ctx?.tags || [];
  const agentsLower = ctx?.agentsLower || [];
  const modelsLower = ctx?.modelsLower || [];

  if (term.field === "tag") return tags.some((tg) => tg.includes(v));
  if (term.field === "project") return Boolean(projectLower) && projectLower.includes(v);
  if (term.field === "agent") return agentsLower.some((ag) => ag.includes(v));
  if (term.field === "title") return Boolean(titleLower) && titleLower.includes(v);

  return (
    (Boolean(titleLower) && titleLower.includes(v))
    || (Boolean(projectLower) && projectLower.includes(v))
    || tags.some((tg) => tg.includes(v))
    || agentsLower.some((ag) => ag.includes(v))
    || modelsLower.some((md) => md.includes(v))
  );
}

/**
 * Evaluate multi-term AND matching against normalized item context.
 * @param {Array<{ field: string, value: string }>} terms
 * @param {{ titleLower?: string, tags?: string[], projectLower?: string, agentsLower?: string[], modelsLower?: string[] }} ctx
 * @returns {boolean}
 */
export function matchesAllSearchTerms(terms, ctx) {
  if (!Array.isArray(terms) || !terms.length) return true;
  for (let i = 0; i < terms.length; i++) {
    if (!matchesSearchTerm(terms[i], ctx)) return false;
  }
  return true;
}
