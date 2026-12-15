import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as espree from "espree";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const SUPPRESS_RE = /\/\*\s*design-lint-disable-next-line\s+([a-z0-9-]+)(?:\s+--\s*(.*?))?\s*\*\//gi;

export const NAUTILUS_SPIRAL_DESIGN_CONFIG = {
  cssDir: "src/styles",
  cssFiles: ["src/styles.css"],
  jsDir: "src",
  ignoreFiles: new Set(),
  tokenFiles: new Set(["styles/base/tokens.css", "styles.css"]),
  fontFamilyAllowFiles: new Set(),
  backdropAllowFiles: new Set(),
  gradientTextAllowFiles: new Set(),
  importantAllowFiles: new Set(),
  importantCaps: {},
  edgeHighlightCaps: {},
  uppercaseCaps: {
    "styles/base/primitives.css": 1, // .naut-sec
    "styles.css": 1, // .naut-sec
  },
  gradientCaps: {
    "styles/views/status-modal.css": 1, // .naut-st-day-fill
    "styles/views/editor.css": 1, // .naut-main-slider track (--naut-ai-antigravity-grad is a token in tokenFiles)
    "styles.css": 2,
  },
  chromaticColorCaps: {
    "styles/base/primitives.css": 2, // .naut-bad-input border & focus ring
    "styles.css": 2,
  },
};

function walkFiles(dir, ext, baseDir = dir, out = {}) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkFiles(abs, ext, baseDir, out);
    } else if (ent.name.endsWith(ext)) {
      const rel = path.relative(baseDir, abs).replace(/\\/g, "/");
      out[rel] = fs.readFileSync(abs, "utf8");
    }
  }
  return out;
}

export function parseSuppressions(source) {
  const suppressions = new Map();
  const missingReasons = [];
  const lines = String(source || "").split("\n");
  for (let idx = 0; idx < lines.length; idx++) {
    const lineNum = idx + 1;
    SUPPRESS_RE.lastIndex = 0;
    let m;
    while ((m = SUPPRESS_RE.exec(lines[idx])) !== null) {
      const ruleId = m[1].toLowerCase();
      const reason = (m[2] || "").trim();
      if (!reason) {
        missingReasons.push({ line: lineNum, ruleId });
        continue;
      }
      const targetLine = lineNum + 1;
      if (!suppressions.has(targetLine)) suppressions.set(targetLine, new Set());
      suppressions.get(targetLine).add(ruleId);
    }
  }
  return { suppressions, missingReasons };
}

export function stripCssCommentsPreserveLines(source) {
  let out = "";
  let inString = null;
  const s = String(source || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const next = s[i + 1];
    if (inString) {
      out += ch;
      if (ch === "\\" && next !== undefined) {
        out += next;
        i++;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = ch;
      out += ch;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = s.indexOf("*/", i + 2);
      const stop = end === -1 ? s.length : end + 2;
      const chunk = s.slice(i, stop);
      out += chunk.replace(/[^\n]/g, " ");
      i = stop - 1;
      continue;
    }
    out += ch;
  }
  return out;
}

/**
 * Extract CSS property declarations across multiline values, CSS nesting, and @media blocks.
 * Tracks `inPrintMedia` and `inReducedMotion` context per declaration.
 */
export function extractCssDeclarations(source) {
  const clean = stripCssCommentsPreserveLines(source);
  const decls = [];
  const blockStack = [];
  let line = 1;
  let inString = null;
  let parenDepth = 0;
  let stmtStartLine = 1;
  let buf = "";

  const flushDecl = () => {
    const trimmed = buf.trim();
    buf = "";
    if (!trimmed || trimmed.startsWith("@")) return;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) return;
    const prop = trimmed.slice(0, colon).trim();
    const value = trimmed.slice(colon + 1).trim();
    if (!/^(?:--[a-zA-Z0-9_-]+|-?[a-zA-Z][a-zA-Z0-9-]*)$/.test(prop)) return;
    const selectorParts = blockStack.filter((b) => b.header && !b.header.startsWith("@")).map((b) => b.header);
    const mediaParts = blockStack.filter((b) => b.mediaHeader).map((b) => b.mediaHeader);
    decls.push({
      prop: prop.toLowerCase(),
      value,
      line: stmtStartLine,
      selector: selectorParts.join(" "),
      media: mediaParts.join(" && "),
      inPrintMedia: blockStack.some((b) => b.isPrint),
      inReducedMotion: blockStack.some((b) => b.isReducedMotion),
    });
  };

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === "\n") line++;

    if (inString) {
      buf += ch;
      if (ch === "\\" && i + 1 < clean.length) {
        const next = clean[++i];
        if (next === "\n") line++;
        buf += next;
      } else if (ch === inString) {
        inString = null;
      }
      continue;
    }

    if (ch === '"' || ch === "'") {
      if (!buf.trim()) stmtStartLine = line;
      inString = ch;
      buf += ch;
      continue;
    }

    if (ch === "(") {
      if (!buf.trim()) stmtStartLine = line;
      parenDepth++;
      buf += ch;
      continue;
    }
    if (ch === ")") {
      if (parenDepth > 0) parenDepth--;
      buf += ch;
      continue;
    }

    if (parenDepth === 0 && (ch === ";" || ch === "{" || ch === "}")) {
      if (ch === ";") {
        flushDecl();
      } else if (ch === "{") {
        const header = buf.trim();
        buf = "";
        blockStack.push({
          header,
          mediaHeader: /^@media\b/i.test(header) ? header : "",
          isPrint: /^@media\b/i.test(header) && /\bprint\b/i.test(header),
          isReducedMotion: /^@media\b/i.test(header) && /prefers-reduced-motion\s*:\s*reduce/i.test(header),
        });
      } else {
        flushDecl();
        blockStack.pop();
      }
      stmtStartLine = line;
      continue;
    }

    if (!buf.trim() && !/\s/.test(ch)) {
      stmtStartLine = line;
    }
    buf += ch;
  }
  flushDecl();
  return decls;
}

export function stripVarFallbacks(value) {
  const s = String(value || "");
  let out = "";
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i);
    const m = /^var\(\s*(--[a-zA-Z0-9_-]+)/i.exec(rest);
    if (!m) {
      out += s[i++];
      continue;
    }
    let depth = 0;
    let end = i;
    let inStr = null;
    for (; end < s.length; end++) {
      const c = s[end];
      if (inStr) {
        if (c === "\\" && end + 1 < s.length) end++;
        else if (c === inStr) inStr = null;
      } else if (c === '"' || c === "'") {
        inStr = c;
      } else if (c === "(") {
        depth++;
      } else if (c === ")") {
        depth--;
        if (depth === 0) {
          end++;
          break;
        }
      }
    }
    out += `var(${m[1]})`;
    i = end;
  }
  return out;
}

function splitTopLevelComma(str) {
  const parts = [];
  let depth = 0;
  let inStr = null;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inStr) {
      if (ch === "\\" && i + 1 < str.length) i++;
      else if (ch === inStr) inStr = null;
    } else if (ch === '"' || ch === "'") {
      inStr = ch;
    } else if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      if (depth > 0) depth--;
    } else if (ch === "," && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

function extractDropShadowArgs(value) {
  const s = String(value || "");
  const out = [];
  const re = /drop-shadow\(/gi;
  let m;
  while ((m = re.exec(s)) !== null) {
    let depth = 1;
    let i = m.index + m[0].length;
    let inStr = null;
    for (; i < s.length && depth > 0; i++) {
      const c = s[i];
      if (inStr) {
        if (c === "\\" && i + 1 < s.length) i++;
        else if (c === inStr) inStr = null;
      } else if (c === '"' || c === "'") {
        inStr = c;
      } else if (c === "(") {
        depth++;
      } else if (c === ")") {
        depth--;
      }
    }
    if (depth === 0) out.push(s.slice(m.index + m[0].length, i - 1).trim());
  }
  return out;
}

const CSS_INHERIT_KEYWORD_RE = /^(?:inherit|unset|revert|revert-layer|initial)$/i;
const FONT_SHORTHAND_KEYWORD_RE = /^(?:inherit|unset|revert|revert-layer|initial|caption|icon|menu|message-box|small-caption|status-bar)$/i;
const SYSTEM_EMOJI_FONT_RE = /^['"]?(?:Apple Color Emoji|Segoe UI Emoji|Segoe UI Symbol|Noto Color Emoji|Twemoji Mozilla|EmojiOne Color)['"]?$/i;

function isPureVarOrKeywordFont(value, isShorthand = false) {
  const clean = value.replace(/\s*!important\s*$/i, "").trim();
  if (!clean) return true;
  if ((isShorthand ? FONT_SHORTHAND_KEYWORD_RE : CSS_INHERIT_KEYWORD_RE).test(clean)) return true;
  if (isShorthand) {
    const withoutVars = stripVarFallbacks(clean).replace(/var\([^)]*\)/gi, "").trim();
    const strippedUnits = withoutVars.replace(/(?<=\d)(?:px|rem|em|pt|ex|ch|vw|vh|vmin|vmax|lh)\b|\b(?:normal|italic|oblique|bold|bolder|lighter|small-caps)\b/gi, "");
    return /^[0-9.\s/%a-z-]+$/i.test(withoutVars) && !/[a-z]{2,}/i.test(strippedUnits);
  }
  const parts = splitTopLevelComma(clean);
  if (!parts.length) return false;
  const isVar = (p) => /^var\(\s*--[a-zA-Z0-9_-]+(?:\s*,[\s\S]*)?\)$/i.test(p);
  return isVar(parts[0]) && parts.every((part) => isVar(part) || SYSTEM_EMOJI_FONT_RE.test(part));
}

function isNeutralWhiteOrBlackColorFn(fnText) {
  return /^rgba?\(\s*(?:0\s*,\s*0\s*,\s*0|255\s*,\s*255\s*,\s*255)(?:\s*,[^)]+)?\)$/i.test(fnText)
    || /^rgba?\(\s*(?:0\s+0\s+0|255\s+255\s+255)(?:\s*\/[^)]+)?\)$/i.test(fnText);
}

function isWhiteSpecularColor(text) {
  return /#fff(?:f|[0-9a-f]{3}|[0-9a-f]{5})?\b|\bwhite\b|rgba?\(\s*255\s*[,\s]\s*255\s*[,\s]\s*255\b|hsla?\(\s*0(?:deg)?\s*[,\s]\s*0%\s*[,\s]\s*100%\b/i.test(text);
}

function isDarkShadowColor(text) {
  return /#000(?:000)?\b|\bblack\b|rgba?\(\s*0\s*[,\s]\s*0\s*[,\s]\s*0\b|var\(--text-normal/i.test(text);
}

function checkShadowLayerForSlop(layer, propLabel = "box-shadow") {
  const trimmed = layer.trim();
  if (!trimmed || /^(?:none|inherit|initial|unset)$/i.test(trimmed)) return null;
  const stripped = stripVarFallbacks(trimmed).replace(/var\([^)]*\)/gi, "").trim();
  if (!stripped) return null;

  const isInset = /\binset\b/i.test(stripped);
  if (isInset) {
    if (isWhiteSpecularColor(trimmed)) {
      return `specular white inset highlight in ${propLabel}`;
    }
    const isTop1pxRim = /\binset\s+0(?:px)?\s+1px\b|\b0(?:px)?\s+1px\s+0?\b.*\binset\b/i.test(stripped);
    if (isTop1pxRim && !isDarkShadowColor(trimmed)) {
      return `1px top inset highlight in ${propLabel}`;
    }
  }

  const nums = stripped
    .replace(/\b(?:rgba?|hsla?|oklch|oklab|color-mix)\([^)]*\)/gi, "")
    .replace(/#[0-9a-fA-F]{3,8}\b|\b(?:inset|transparent|currentColor|white|black)\b/gi, "")
    .trim();
  const lenMatch = /^(-?\d*\.?\d+(?:px|rem|em)?)\s+(-?\d*\.?\d+(?:px|rem|em)?)\s+(\d*\.?\d+)(px|rem|em)\b/i.exec(nums);
  if (lenMatch) {
    const x = parseFloat(lenMatch[1]);
    const y = parseFloat(lenMatch[2]);
    const blur = parseFloat(lenMatch[3]);
    const unit = lenMatch[4].toLowerCase();
    if (x === 0 && y === 0 && (unit === "px" ? blur >= 6 : blur >= 0.375)) {
      return `centered ${blur}${unit} neon/ambient glow in ${propLabel}`;
    }
  }
  return null;
}

function isWideTracking(value) {
  const m = /^(\+?\d*\.?\d+|\.\d+)(em|rem|px)$/i.exec(value.replace(/\s*!important\s*$/i, "").trim());
  if (!m) return false;
  const num = parseFloat(m[1]);
  const unit = m[2].toLowerCase();
  return unit === "px" ? num >= 1.5 : num >= 0.08;
}

function hasChromaticLiteral(value) {
  const noVars = stripVarFallbacks(value);
  const hexes = noVars.match(/#[0-9a-fA-F]{3,8}\b/g) || [];
  for (const h of hexes) {
    if (!/^#(?:000|0000|000000|fff|ffff|ffffff)$/i.test(h)) return true;
  }
  const fns = noVars.match(/\b(?:rgba?|hsla?|oklch|oklab)\([^)]*\)/gi) || [];
  for (const fn of fns) {
    if (!isNeutralWhiteOrBlackColorFn(fn)) return true;
  }
  return false;
}

const GRADIENT_RE = /(?:repeating-)?(?:linear|radial|conic)-gradient\(/gi;
const BORDER_PROP_RE = /^border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?(?:-color)?$|^outline(?:-color)?$/;

export function checkCssDesignRules(cssFilesByRel, config = NAUTILUS_SPIRAL_DESIGN_CONFIG, { filePrefix = "src/" } = {}) {
  const errors = [];
  const counts = {
    edgeHighlight: new Map(),
    uppercase: new Map(),
    gradient: new Map(),
    chromatic: new Map(),
    important: new Map(),
  };

  const bump = (map, rel) => {
    const n = (map.get(rel) || 0) + 1;
    map.set(rel, n);
    return n;
  };

  for (const rel of Object.keys(cssFilesByRel).sort()) {
    if (config.ignoreFiles?.has(rel)) continue;
    const source = cssFilesByRel[rel];
    const { suppressions, missingReasons } = parseSuppressions(source);
    for (const mr of missingReasons) {
      errors.push(`${filePrefix}${rel}:${mr.line} [suppression-reason] design-lint-disable-next-line ${mr.ruleId} requires "-- <reason>".`);
    }

    const isSuppressed = (line, ruleId) => {
      const set = suppressions.get(line);
      return Boolean(set && (set.has(ruleId) || set.has("all")));
    };

    const decls = extractCssDeclarations(source);
    if (rel === "styles/index.css" && decls.length > 0) {
      errors.push(`${filePrefix}${rel}:${decls[0].line} [css-entry-imports-only] styles/index.css must only contain @import directives and comments; place rules in base/ or views/ modules.`);
    }

    const cleanSource = stripCssCommentsPreserveLines(source);
    if (rel.startsWith("styles/views/")) {
      const cleanLines = cleanSource.split("\n");
      for (let i = 0; i < cleanLines.length; i++) {
        const ln = i + 1;
        if (isSuppressed(ln, "no-view-dark-override")) continue;
        if (/\.theme-dark\b|@media[^{]*prefers-color-scheme\s*:\s*dark/i.test(cleanLines[i])) {
          errors.push(`${filePrefix}${rel}:${ln} [no-view-dark-override] Define dark-mode overrides as CSS variables in styles/base/tokens.css instead of .theme-dark / @media (prefers-color-scheme: dark) in view stylesheets.`);
        }
      }
    }
    if (rel === "styles/base/tokens.css" || rel === "styles.css") {
      const mediaRe = /@media\b[^{]*prefers-color-scheme\s*:\s*dark[^{]*\{/gi;
      let m;
      while ((m = mediaRe.exec(cleanSource)) !== null) {
        const line = cleanSource.slice(0, m.index).split("\n").length;
        if (isSuppressed(line, "require-light-theme-guard")) continue;
        let depth = 1;
        let end = m.index + m[0].length;
        for (; end < cleanSource.length && depth > 0; end++) {
          if (cleanSource[end] === "{") depth++;
          else if (cleanSource[end] === "}") depth--;
        }
        const body = cleanSource.slice(m.index + m[0].length, end - 1);
        if (!/body\s*:not\(\s*\.theme-light\s*\)/.test(body)) {
          errors.push(`${filePrefix}${rel}:${line} [require-light-theme-guard] @media (prefers-color-scheme: dark) in tokens.css must scope with body:not(.theme-light) so OS dark mode does not bleed into Obsidian light mode.`);
        }
      }
    }
    for (const { prop, value, line, selector = "", inPrintMedia, inReducedMotion } of decls) {
      const loc = `${filePrefix}${rel}:${line}`;

      // 0a. no-raw-surface-mix & selector-aware 3D highlight guard on view & stage stylesheets
      if ((rel.startsWith("styles/views/") || rel === "styles/base/stage-timeline.css") && /\bcolor-mix\(/i.test(value)) {
        const isSurfaceSel = /\.naut-(?:seg(?:-3d)?|3d-(?:wall-(?:out|in|cap)|ridge)|ov-seg|focus-bar)\b/.test(selector)
          && !/:hover|\.is-hot|\.is-occluding/.test(selector);
        if (isSurfaceSel && !isSuppressed(line, "no-raw-surface-mix")) {
          const noVars = stripVarFallbacks(value);
          if (/var\(\s*--naut-(?:tone|seg-face|seg-col)\b/i.test(noVars) && /\b\d+(?:\.\d+)?%/.test(noVars)) {
            errors.push(`${loc} [no-raw-surface-mix] Use --naut-3d-* / --naut-seg-* mix tokens in ${selector || rel} instead of hardcoded "%".`);
          }
        }
        const isHighlightSel = /\.naut-3d-(?:top|ridge)\b/.test(selector) && !/\.naut-3d-ridge-back\b/.test(selector);
        if (isHighlightSel && !isSuppressed(line, "no-bg-as-3d-highlight")) {
          const noVars = stripVarFallbacks(value);
          if (!/var\(\s*--naut-3d-light\b/i.test(noVars) || /,\s*var\(\s*--naut-bg\s*\)\s*\)/i.test(noVars)) {
            errors.push(`${loc} [no-bg-as-3d-highlight] ${selector || rel} must lift highlights toward var(--naut-3d-light), not var(--naut-bg) (breaks dark mode).`);
          }
        }
      }

      // 1. no-literal-font-family
      if ((prop === "font-family" || prop === "font") && !config.fontFamilyAllowFiles?.has(rel)) {
        if (!isPureVarOrKeywordFont(value, prop === "font") && !isSuppressed(line, "no-literal-font-family")) {
          errors.push(`${loc} [no-literal-font-family] Hardcoded ${prop} "${value}". Inherit host font or use var(--naut-font-*) / var(--font-monospace).`);
        }
      }

      // 2. no-edge-highlight-or-glow
      if ((prop === "box-shadow" || prop === "text-shadow") && !isSuppressed(line, "no-edge-highlight-or-glow")) {
        for (const layer of splitTopLevelComma(value)) {
          const hit = checkShadowLayerForSlop(layer, prop);
          if (hit) {
            const cap = config.edgeHighlightCaps?.[rel] ?? 0;
            const n = bump(counts.edgeHighlight, rel);
            if (n > cap) {
              errors.push(`${loc} [no-edge-highlight-or-glow] Avoid ${hit} (cap ${cap}, got ${n}); use flat var(--naut-border) borders or soft directional shadows.`);
            }
            break;
          }
        }
      } else if ((prop === "filter" || prop === "-webkit-filter") && !isSuppressed(line, "no-edge-highlight-or-glow")) {
        for (const arg of extractDropShadowArgs(value)) {
          const hit = checkShadowLayerForSlop(arg, "drop-shadow()");
          if (hit) {
            const cap = config.edgeHighlightCaps?.[rel] ?? 0;
            const n = bump(counts.edgeHighlight, rel);
            if (n > cap) {
              errors.push(`${loc} [no-edge-highlight-or-glow] Avoid ${hit} (cap ${cap}, got ${n}); use flat var(--naut-border) borders or soft directional shadows.`);
            }
            break;
          }
        }
      } else if (BORDER_PROP_RE.test(prop)) {
        const strippedBorder = stripVarFallbacks(value);
        if (isWhiteSpecularColor(strippedBorder) && /(?:rgba?|hsla?)\(|#fff(?:[0-9a-f]{1,5})?\b/i.test(strippedBorder)) {
          if (!isSuppressed(line, "no-edge-highlight-or-glow")) {
            const cap = config.edgeHighlightCaps?.[rel] ?? 0;
            const n = bump(counts.edgeHighlight, rel);
            if (n > cap) {
              errors.push(`${loc} [no-edge-highlight-or-glow] Avoid white translucent specular border "${value}" (cap ${cap}, got ${n}); use var(--naut-border) or var(--background-modifier-border).`);
            }
          }
        }
      }

      // 3. no-uppercase-slop
      if (
        ((prop === "text-transform" && /\buppercase\b/i.test(value)) || (prop === "letter-spacing" && isWideTracking(value)))
        && !isSuppressed(line, "no-uppercase-slop")
      ) {
        const cap = config.uppercaseCaps?.[rel] ?? 0;
        const n = bump(counts.uppercase, rel);
        if (n > cap) {
          errors.push(`${loc} [no-uppercase-slop] Avoid uppercase/wide-tracked label styling (${prop}: ${value}; cap ${cap}, got ${n}).`);
        }
      }

      // 4. no-backdrop-filter
      if ((prop === "backdrop-filter" || prop === "-webkit-backdrop-filter") && !/^\s*none\s*$/i.test(value)) {
        if (!config.backdropAllowFiles?.has(rel) && !isSuppressed(line, "no-backdrop-filter")) {
          errors.push(`${loc} [no-backdrop-filter] Avoid glassmorphism "${prop}: ${value}".`);
        }
      }

      // 5. no-gradient-text
      if ((prop === "background-clip" || prop === "-webkit-background-clip") && /\btext\b/i.test(value)) {
        if (!config.gradientTextAllowFiles?.has(rel) && !isSuppressed(line, "no-gradient-text")) {
          errors.push(`${loc} [no-gradient-text] Avoid gradient text clipping (${prop}: ${value}).`);
        }
      }

      // 6. no-decorative-gradient (skip token declarations inside tokenFiles)
      const isTokenProp = prop.startsWith("--") && config.tokenFiles?.has(rel);
      GRADIENT_RE.lastIndex = 0;
      const gradMatches = value.match(GRADIENT_RE);
      if (!isTokenProp && gradMatches && !isSuppressed(line, "no-decorative-gradient")) {
        const cap = config.gradientCaps?.[rel] ?? 0;
        let overflow = false;
        for (let k = 0; k < gradMatches.length; k++) {
          if (bump(counts.gradient, rel) > cap) overflow = true;
        }
        if (overflow) {
          errors.push(`${loc} [no-decorative-gradient] Decorative gradient exceeds cap (${cap}) for ${rel}; use solid var(--naut-bg) / color-mix().`);
        }
      }

      // 7. no-hardcoded-color
      if (!isTokenProp && !inPrintMedia && hasChromaticLiteral(value) && !isSuppressed(line, "no-hardcoded-color")) {
        const cap = config.chromaticColorCaps?.[rel] ?? 0;
        const n = bump(counts.chromatic, rel);
        if (n > cap) {
          errors.push(`${loc} [no-hardcoded-color] Hardcoded chromatic color in "${prop}: ${value}" (cap ${cap}, got ${n}); use --naut-* or Obsidian CSS variables.`);
        }
      }

      // 8. no-important-slop
      if (/!important\b/i.test(value) && !inPrintMedia && !inReducedMotion && !config.importantAllowFiles?.has(rel) && !isSuppressed(line, "no-important-slop")) {
        const cap = config.importantCaps?.[rel] ?? 0;
        const n = bump(counts.important, rel);
        if (n > cap) {
          errors.push(`${loc} [no-important-slop] Avoid !important in "${prop}: ${value}" (cap ${cap}, got ${n}); fix selector specificity instead.`);
        }
      }
    }
  }

  return errors;
}

function walkAst(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visit);
    return;
  }
  if (typeof node.type === "string") visit(node);
  for (const [key, val] of Object.entries(node)) {
    if (key === "type" || key === "start" || key === "end" || key === "loc" || key === "range") continue;
    if (val && typeof val === "object") walkAst(val, visit);
  }
}

function getStaticStringValue(node) {
  if (!node) return null;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral" && node.expressions.length === 0) {
    return node.quasis.map((q) => q.value.cooked ?? q.value.raw).join("");
  }
  return null;
}

function getPropertyKey(propNode, computed) {
  if (!propNode) return null;
  if (!computed && propNode.type === "Identifier") return propNode.name;
  return getStaticStringValue(propNode);
}

const JS_STYLE_PROP_TO_CSS = {
  fontFamily: "font-family",
  font: "font",
  textTransform: "text-transform",
  letterSpacing: "letter-spacing",
  backdropFilter: "backdrop-filter",
  webkitBackdropFilter: "-webkit-backdrop-filter",
  backgroundClip: "background-clip",
  webkitBackgroundClip: "-webkit-background-clip",
  background: "background",
  backgroundColor: "background-color",
  backgroundImage: "background-image",
  boxShadow: "box-shadow",
  textShadow: "text-shadow",
  filter: "filter",
  webkitFilter: "-webkit-filter",
  color: "color",
  outline: "outline",
  outlineColor: "outline-color",
  border: "border",
  borderTop: "border-top",
  borderRight: "border-right",
  borderBottom: "border-bottom",
  borderLeft: "border-left",
  borderBlock: "border-block",
  borderBlockStart: "border-block-start",
  borderBlockEnd: "border-block-end",
  borderInline: "border-inline",
  borderInlineStart: "border-inline-start",
  borderInlineEnd: "border-inline-end",
  borderColor: "border-color",
};

function unwrapChain(node) {
  return node?.type === "ChainExpression" ? node.expression : node;
}

function isStyleMember(node) {
  const inner = unwrapChain(node);
  return inner?.type === "MemberExpression" && getPropertyKey(inner.property, inner.computed) === "style";
}

function makeInlineLintConfig(config) {
  return {
    ...config,
    ignoreFiles: new Set(),
    fontFamilyAllowFiles: new Set(),
    backdropAllowFiles: new Set(),
    gradientTextAllowFiles: new Set(),
    importantAllowFiles: new Set(),
    importantCaps: {},
    edgeHighlightCaps: {},
    uppercaseCaps: {},
    gradientCaps: {},
    chromaticColorCaps: {},
    tokenFiles: new Set(),
  };
}

function runInlineCssLint(rel, line, syntheticCss, config) {
  const key = `js-inline/${rel}`;
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return checkCssDesignRules(
    { [key]: syntheticCss },
    makeInlineLintConfig(config),
    { filePrefix: "src/" },
  ).map((msg) => msg.replace(new RegExp(`src/${escaped}:\\d+`), `src/${rel}:${line}`));
}

export function checkJsInlineDesignSlop(jsFilesByRel, config = NAUTILUS_SPIRAL_DESIGN_CONFIG) {
  const errors = [];
  for (const rel of Object.keys(jsFilesByRel).sort()) {
    const code = jsFilesByRel[rel];
    if (!code || (!code.includes(".style") && !code.includes("setAttribute") && !code.includes("setCssStyles") && !code.includes("setCssProps"))) {
      continue;
    }
    const ast = espree.parse(code, { ecmaVersion: "latest", sourceType: "module", loc: true });
    walkAst(ast, (node) => {
      if (node.type === "AssignmentExpression" && node.left?.type === "MemberExpression" && isStyleMember(node.left.object)) {
        const jsProp = getPropertyKey(node.left.property, node.left.computed);
        const val = getStaticStringValue(node.right);
        if (val == null) return;
        const line = node.loc?.start?.line || 1;
        if (jsProp === "cssText") {
          errors.push(...runInlineCssLint(rel, line, `:scope { ${val} }`, config));
        } else if (jsProp && JS_STYLE_PROP_TO_CSS[jsProp]) {
          errors.push(...runInlineCssLint(rel, line, `:scope {\n${JS_STYLE_PROP_TO_CSS[jsProp]}: ${val};\n}`, config));
        }
      } else if (node.type === "CallExpression" && node.callee?.type === "MemberExpression") {
        const method = getPropertyKey(node.callee.property, node.callee.computed);
        const line = node.loc?.start?.line || 1;
        if (method === "setProperty" && isStyleMember(node.callee.object)) {
          const cssProp = getStaticStringValue(node.arguments?.[0])?.trim().toLowerCase();
          const cssVal = getStaticStringValue(node.arguments?.[1]);
          const priority = getStaticStringValue(node.arguments?.[2])?.trim().toLowerCase();
          if (cssProp && cssVal != null) {
            const fullVal = priority === "important" ? `${cssVal} !important` : cssVal;
            errors.push(...runInlineCssLint(rel, line, `:scope {\n${cssProp}: ${fullVal};\n}`, config));
          }
        } else if (method === "setAttribute") {
          const attr = getStaticStringValue(node.arguments?.[0])?.trim().toLowerCase();
          const cssText = getStaticStringValue(node.arguments?.[1]);
          if (attr === "style" && cssText != null) errors.push(...runInlineCssLint(rel, line, `:scope { ${cssText} }`, config));
        } else {
          const isAssignStyle = method === "assign"
            && node.callee.object?.type === "Identifier"
            && node.callee.object.name === "Object"
            && isStyleMember(node.arguments?.[0]);
          const isCssBag = method === "setCssStyles" || method === "setCssProps";
          const objArg = isAssignStyle ? node.arguments?.[1] : (isCssBag ? node.arguments?.[0] : null);
          if (objArg?.type === "ObjectExpression") {
            for (const propNode of objArg.properties || []) {
              if (propNode.type !== "Property") continue;
              const rawKey = getPropertyKey(propNode.key, propNode.computed);
              const val = getStaticStringValue(propNode.value);
              if (!rawKey || val == null) continue;
              const cssProp = JS_STYLE_PROP_TO_CSS[rawKey] || (rawKey.includes("-") ? rawKey.toLowerCase() : null);
              if (!cssProp) continue;
              const pLine = propNode.loc?.start?.line || line;
              errors.push(...runInlineCssLint(rel, pLine, `:scope {\n${cssProp}: ${val};\n}`, config));
            }
          }
        }
      }
    });
  }
  return errors;
}

const THEME_NUM_RE = /^\s*(-?\d+(?:\.\d+)?)(%?)\s*$/;
const MATERIAL_KEYS = [
  ["lightHex", "--naut-3d-light", "hex"],
  ["shadeHex", "--naut-3d-shade", "hex"],
  ["planMix", "--naut-seg-plan-mix", "pct"],
  ["workedMix", "--naut-3d-worked-mix", "pct"],
  ["doneMix", "--naut-3d-done-mix", "pct"],
  ["wallOut", "--naut-3d-wall-out", "pct"],
  ["wallIn", "--naut-3d-wall-in", "pct"],
  ["wallCap", "--naut-3d-wall-cap", "pct"],
];

function evalStaticNode(node, env) {
  if (!node) return undefined;
  if (node.type === "Literal") return node.value;
  if (node.type === "UnaryExpression" && node.operator === "-" && node.argument?.type === "Literal") {
    return -Number(node.argument.value);
  }
  if (node.type === "Identifier" && env.has(node.name)) return env.get(node.name);
  if (node.type === "CallExpression" && node.callee?.object?.name === "Object" && node.callee?.property?.name === "freeze") {
    return evalStaticNode(node.arguments?.[0], env);
  }
  if (node.type === "ArrayExpression") return node.elements.map((el) => evalStaticNode(el, env));
  if (node.type === "ObjectExpression") {
    const out = {};
    for (const p of node.properties || []) {
      if (p.type !== "Property") continue;
      const k = getPropertyKey(p.key, p.computed);
      if (k != null) out[k] = evalStaticNode(p.value, env);
    }
    return out;
  }
  return undefined;
}

function parseVisualThemesModule(source) {
  const ast = espree.parse(source, { ecmaVersion: "latest", sourceType: "module" });
  const env = new Map();
  for (const stmt of ast.body || []) {
    const decls = stmt.type === "ExportNamedDeclaration" ? stmt.declaration?.declarations : stmt.declarations;
    for (const d of decls || []) {
      if (d?.id?.type === "Identifier") env.set(d.id.name, evalStaticNode(d.init, env));
    }
  }
  const ids = Array.isArray(env.get("VISUAL_THEME_IDS")) ? env.get("VISUAL_THEME_IDS") : [];
  const defs = Array.isArray(env.get("VISUAL_THEMES")) ? env.get("VISUAL_THEMES") : [];
  return { ids, byId: new Map(defs.map((d) => [d?.id, d])) };
}

function parseCssTokVal(raw, kind) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (kind === "hex") return s.toLowerCase();
  const m = THEME_NUM_RE.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] === "%" ? n / 100 : n;
}

function collectTokenMap(decls, pred) {
  const map = new Map();
  for (const d of decls) {
    if (pred(d)) map.set(d.prop, d.value);
  }
  return map;
}

/**
 * Verify visual theme & 2D/2.5D continuity contracts across JS material presets, tokens.css, and view CSS/renderers.
 */
export function checkVisualThemeContracts({ cssFiles = {}, jsFiles = {} } = {}, { filePrefix = "src/" } = {}) {
  const tokensCss = cssFiles["styles/base/tokens.css"];
  const themesJs = jsFiles["core/visual-themes.js"];
  if (!tokensCss || !themesJs) return [];
  const errors = [];
  const { ids, byId } = parseVisualThemesModule(themesJs);
  const tokenDecls = extractCssDeclarations(tokensCss);

  const paper = byId.get("paper");
  const ink = byId.get("ink-dark");
  const lightRoot = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes(".naut-root") && !d.selector.includes("data-naut-theme") && !d.selector.includes(".theme-dark") && d.selector.startsWith(":where("));

  // 1. Airy light paper bounds
  if (!paper?.light || paper.light.workedMix < 0.44 || paper.light.workedMix > 0.58 || paper.light.doneMix < 0.58 || paper.light.doneMix > 0.72 || paper.light.planMix < 0.76 || paper.light.planMix > 0.92 || !(paper.light.wallOut > paper.light.wallCap && paper.light.wallCap > paper.light.wallIn)) {
    errors.push(`${filePrefix}core/visual-themes.js [airy-paper-bounds] paper.light must preserve airy matte bounds (worked 0.44-0.58, done 0.58-0.72, plan 0.76-0.92, wallOut > wallCap > wallIn).`);
  }
  const lrWorked = parseCssTokVal(lightRoot.get("--naut-3d-worked-mix"), "pct");
  const lrDone = parseCssTokVal(lightRoot.get("--naut-3d-done-mix"), "pct");
  const lrPlan = parseCssTokVal(lightRoot.get("--naut-seg-plan-mix"), "pct");
  if (lrWorked == null || lrWorked < 0.44 || lrWorked > 0.58 || lrDone == null || lrDone < 0.58 || lrDone > 0.72 || lrPlan == null || lrPlan < 0.76 || lrPlan > 0.92 || lightRoot.get("--naut-panel-bg")?.trim() !== "transparent") {
    errors.push(`${filePrefix}styles/base/tokens.css [airy-paper-bounds] light root tokens must keep airy paper mix bounds and --naut-panel-bg: transparent.`);
  }

  // 2. Auto Dark/Light parity (`paper.dark === ink-dark.dark` + dark tokens across all 3 CSS paths)
  const parityKeys = ["lightHex", "shadeHex", "planMix", "workedMix", "doneMix", "wallOut", "wallIn", "wallCap", "ridgeMix", "ridgeAlpha", "lightStrength"];
  for (const k of parityKeys) {
    if (!paper?.dark || !ink?.dark || paper.dark[k] !== ink.dark[k]) {
      errors.push(`${filePrefix}core/visual-themes.js [auto-dark-parity] paper.dark.${k} must match ink-dark.dark.${k}.`);
    }
  }
  const inkAttr = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes('[data-naut-theme="ink-dark"]'));
  const darkClass = collectTokenMap(tokenDecls, (d) => !d.media && /body\.theme-dark\s+:where\(/.test(d.selector));
  const darkMedia = collectTokenMap(tokenDecls, (d) => d.media.includes("prefers-color-scheme") && d.selector.includes("body:not(.theme-light)") && !d.selector.includes("data-naut-theme") && !d.selector.includes("naut-theme-card") && d.selector.includes("data-type="));
  for (const [label, map] of [["ink-dark", inkAttr], ["body.theme-dark", darkClass], ["@media dark", darkMedia]]) {
    for (const req of ["--naut-panel-bg", "--naut-3d-light", "--naut-3d-worked-mix", "--naut-3d-done-mix", "--naut-track"]) {
      if (!map.has(req)) errors.push(`${filePrefix}styles/base/tokens.css [auto-dark-parity] ${label} block must define ${req}.`);
    }
  }

  // 3. Full-panel scope guard (themes must style entire panels, not just spiral boxes)
  const scopeSelectors = new Set();
  for (const d of tokenDecls) {
    if ((/data-naut-theme="(?:ink-dark|parchment)"/.test(d.selector) || /body\.(?:theme-dark|:not\(\.theme-light\))\s+:where\(/.test(d.selector)) && !d.selector.includes("naut-theme-card")) {
      scopeSelectors.add(d.selector);
    }
  }
  for (const sel of scopeSelectors) {
    if (!sel.includes(".naut-root") || !sel.includes(".naut-rev-root") || !sel.includes('data-type="nautilus-spiral"') || !sel.includes('data-type="nautilus-spiral-review"')) {
      errors.push(`${filePrefix}styles/base/tokens.css [full-panel-theme-scope] theme selector "${sel.slice(0, 72)}..." must cover full panel roots (.naut-root, .naut-rev-root, and leaf data-types).`);
    }
  }
  const primitivesCss = cssFiles["styles/base/primitives.css"];
  if (primitivesCss && (!/\.naut-root[\s\S]*?var\(--naut-panel-bg\)/.test(primitivesCss) || !/\.naut-rev-root[\s\S]*?var\(--naut-panel-bg\)/.test(primitivesCss))) {
    errors.push(`${filePrefix}styles/base/primitives.css [full-panel-theme-scope] primitives.css must bind .naut-root and .naut-rev-root to var(--naut-panel-bg).`);
  }

  // 4. Visual theme IDs + token sync with visual-themes.js
  for (const id of ids) {
    if (!tokensCss.includes(`.naut-theme-card.is-theme-${id}`)) {
      errors.push(`${filePrefix}styles/base/tokens.css [theme-token-sync] missing swatch card token rule .naut-theme-card.is-theme-${id}.`);
    }
    if (id !== "paper" && !tokensCss.includes(`body[data-naut-theme="${id}"]`)) {
      errors.push(`${filePrefix}styles/base/tokens.css [theme-token-sync] missing body[data-naut-theme="${id}"] token block.`);
    }
  }
  const parchLight = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes('body[data-naut-theme="parchment"]') && !d.selector.includes("theme-dark"));
  const parchDark = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes('body.theme-dark[data-naut-theme="parchment"]'));
  const vividLight = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes('body[data-naut-theme="vivid"]') && !d.selector.includes("theme-dark"));
  const vividDark = collectTokenMap(tokenDecls, (d) => !d.media && d.selector.includes('body.theme-dark[data-naut-theme="vivid"]'));
  const syncPairs = [
    ["paper.light", paper?.light, lightRoot, MATERIAL_KEYS],
    ["ink-dark", ink?.dark, inkAttr, MATERIAL_KEYS],
    ["body.theme-dark", paper?.dark, darkClass, MATERIAL_KEYS],
    ["parchment.light", byId.get("parchment")?.light, parchLight, MATERIAL_KEYS],
    ["parchment.dark", byId.get("parchment")?.dark, parchDark, MATERIAL_KEYS],
    ["vivid.light", byId.get("vivid")?.light, vividLight, MATERIAL_KEYS.slice(2)],
    ["vivid.dark", byId.get("vivid")?.dark, vividDark, [...MATERIAL_KEYS, ["ridgeMix", "--naut-3d-ridge-mix", "pct"], ["ridgeAlpha", "--naut-3d-ridge-op", "num"]]],
  ];
  for (const [label, mat, tokMap, keys] of syncPairs) {
    if (!mat) continue;
    for (const [jsKey, cssVar, kind] of keys) {
      const cssVal = parseCssTokVal(tokMap.get(cssVar), kind);
      const jsVal = kind === "hex" ? String(mat[jsKey] || "").toLowerCase() : Number(mat[jsKey]);
      if (cssVal == null || (kind === "hex" ? cssVal !== jsVal : Math.abs(cssVal - jsVal) > 1e-4)) {
        errors.push(`${filePrefix}styles/base/tokens.css [theme-token-sync] ${label} ${cssVar} (${tokMap.get(cssVar) ?? "missing"}) out of sync with visual-themes.js (${mat[jsKey]}).`);
      }
    }
  }

  // 5. Seamless 2D <-> 2.5D CSS continuity
  const stageCss = cssFiles["styles/base/stage-timeline.css"] || "";
  const spiralCss = cssFiles["styles/views/spiral.css"] || "";
  if (stageCss || spiralCss) {
    const sDecls = extractCssDeclarations(`${stageCss}\n${spiralCss}`);
    const has2dPlan = sDecls.some((d) => /\.naut-seg\b/.test(d.selector) && !d.selector.includes("-3d") && d.value.includes("--naut-seg-plan-mix"));
    const has2dDone = sDecls.some((d) => /\.naut-seg\b/.test(d.selector) && d.selector.includes("naut-done") && d.value.includes("--naut-3d-done-mix"));
    const has2dWorked = sDecls.some((d) => /\.naut-seg\b/.test(d.selector) && d.selector.includes("naut-worked") && d.value.includes("--naut-3d-worked-mix"));
    const has3dWorked = sDecls.some((d) => d.selector.includes(".naut-seg-3d") && d.selector.includes("naut-worked") && d.value.includes("--naut-3d-worked-mix"));
    const has3dDone = sDecls.some((d) => d.selector.includes(".naut-seg-3d") && d.selector.includes("naut-done") && d.value.includes("--naut-3d-done-mix"));
    const hasMuddyWorked = sDecls.some((d) => /\.naut-seg\.naut-worked\b/.test(d.selector) && d.prop === "opacity");
    const hasTrackTok = sDecls.some((d) => d.selector.trim() === ".naut-track" && d.prop === "stroke" && d.value.includes("var(--naut-track)"));
    if (!has2dPlan || !has2dDone || !has2dWorked || !has3dWorked || !has3dDone || hasMuddyWorked || !hasTrackTok) {
      errors.push(`${filePrefix}styles/base/stage-timeline.css [2d-25d-continuity] 2D and 2.5D segments/track must share --naut-track, --naut-seg-plan-mix, --naut-3d-worked-mix, and --naut-3d-done-mix without .naut-seg.naut-worked opacity muddying.`);
    }
  }
  const ovCss = cssFiles["styles/views/overview-dial.css"];
  if (ovCss) {
    const oDecls = extractCssDeclarations(ovCss);
    const hasOvSeg = oDecls.some((d) => d.selector.includes("naut-ov-seg") && d.prop === "stroke" && d.value.includes("--naut-3d-done-mix"));
    const hasOvTrack = oDecls.some((d) => d.selector.includes(".naut-ov-cyc-track") && d.prop === "stroke" && d.value.includes("var(--naut-track)"));
    if (!hasOvSeg || !hasOvTrack) {
      errors.push(`${filePrefix}styles/views/overview-dial.css [2d-25d-continuity] overview-dial.css must style 2D segments via --naut-3d-done-mix and cycle tracks via var(--naut-track).`);
    }
  }
  const focCss = cssFiles["styles/views/focus.css"];
  if (focCss) {
    const fDecls = extractCssDeclarations(focCss);
    const hasFocTrack = fDecls.some((d) => d.selector.includes(".naut-focus-track") && d.prop === "fill" && d.value.includes("var(--naut-track)"));
    const hasFocWorked = fDecls.some((d) => d.selector.includes(".naut-focus-bar.is-worked") && d.value.includes("--naut-3d-worked-mix"));
    const hasFocDone = fDecls.some((d) => d.selector.includes(".naut-focus-bar.is-done") && d.value.includes("--naut-3d-done-mix"));
    if (!hasFocTrack || !hasFocWorked || !hasFocDone) {
      errors.push(`${filePrefix}styles/views/focus.css [2d-25d-continuity] focus.css must share --naut-track, --naut-3d-worked-mix, and --naut-3d-done-mix with 2.5D.`);
    }
  }

  // 6. Shared 2.5D material/theme import & export preservation
  for (const modRel of ["ui/overview/dial-3d-render.js", "ui/spiral/canvas-25d.js"]) {
    const src = jsFiles[modRel];
    if (src && (!src.includes("readNautTheme") || !src.includes("canvas-25d-primitives.js"))) {
      errors.push(`${filePrefix}${modRel} [shared-25d-material-source] Canvas 2.5D renderer must consume readNautTheme and canvas-25d-primitives.js.`);
    }
  }
  const expPrim = jsFiles["ui/export/primitives.js"];
  if (expPrim && !expPrim.includes('"paint-order"')) {
    errors.push(`${filePrefix}ui/export/primitives.js [shared-25d-material-source] SVG_INLINE_PROPS must preserve "paint-order" for 2.5D hour halos in PNG exports.`);
  }

  return errors;
}

export function runDesignLint(root = DEFAULT_ROOT, config = NAUTILUS_SPIRAL_DESIGN_CONFIG) {
  const cssFiles = {};
  const cssDirPath = config.cssDir ? path.join(root, config.cssDir) : "";
  if (cssDirPath && fs.existsSync(cssDirPath)) {
    const dirFiles = walkFiles(cssDirPath, ".css");
    const relBase = config.cssDir.startsWith("src/") ? config.cssDir.slice(4) : config.cssDir;
    for (const [subRel, text] of Object.entries(dirFiles)) {
      cssFiles[`${relBase}/${subRel}`] = text;
    }
  } else {
    for (const relPath of config.cssFiles || []) {
      const abs = path.join(root, relPath);
      if (fs.existsSync(abs)) {
        const key = relPath.startsWith("src/") ? relPath.slice(4) : relPath;
        cssFiles[key] = fs.readFileSync(abs, "utf8");
      }
    }
  }
  const cssErrors = checkCssDesignRules(cssFiles, config, { filePrefix: "src/" });

  const jsDir = path.join(root, config.jsDir || "src");
  const jsFiles = walkFiles(jsDir, ".js");
  const jsErrors = checkJsInlineDesignSlop(jsFiles, config);
  const contractErrors = checkVisualThemeContracts({ cssFiles, jsFiles }, { filePrefix: "src/" });

  const errors = [...cssErrors, ...jsErrors, ...contractErrors];
  return {
    ok: errors.length === 0,
    cssCount: Object.keys(cssFiles).length,
    jsCount: Object.keys(jsFiles).length,
    errors,
  };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  const rootFlagIdx = process.argv.indexOf("--root");
  const cliRoot = rootFlagIdx !== -1 && process.argv[rootFlagIdx + 1]
    ? path.resolve(process.argv[rootFlagIdx + 1])
    : DEFAULT_ROOT;
  const res = runDesignLint(cliRoot);
  if (!res.ok) {
    console.error(`✗ design lint failed (${res.errors.length} issue(s)):\n- ${res.errors.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`PASS lint-design: ${res.cssCount} CSS + ${res.jsCount} JS files · anti-AI-slop rules clean`);
}
