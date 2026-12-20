import { indW } from "../core/tokens.js";
import { defaultHost } from "../host/desktop-adapter.js";

function loadCmLanguage(plugin) {
  const host = plugin?.host || defaultHost;
  const mod = host?.safeNode?.("@codemirror/language");
  if (!mod?.foldEffect || !mod?.unfoldEffect || !mod?.foldedRanges) return null;
  return mod;
}

function getEditorCm(plugin, file) {
  const view = plugin?.journalView?.(file);
  return view?.editor?.cm || null;
}

function fallbackFoldRange(doc, lineIdx) {
  const startLine = doc.line(lineIdx + 1);
  const baseW = indW(startLine.text);
  let lastContentTo = startLine.to;
  for (let n = lineIdx + 2; n <= doc.lines; n++) {
    const ln = doc.line(n);
    if (!ln.text.trim()) continue;
    if (indW(ln.text) <= baseW) break;
    lastContentTo = ln.to;
  }
  return lastContentTo > startLine.to ? { from: startLine.to, to: lastContentTo } : null;
}

/**
 * Fold newly settled handwritten outline blocks in an open CodeMirror 6 editor.
 * Returns both folded 0-based line indices and line-text specs for safe single-step Undo.
 */
export function applyTidyFolds(plugin, file, targetLines = []) {
  const cm = getEditorCm(plugin, file);
  const cmLang = loadCmLanguage(plugin);
  if (!cm || !cmLang || !Array.isArray(targetLines) || !targetLines.length) {
    return { foldedLines: [], foldedSpecs: [] };
  }
  const { foldEffect, foldedRanges, foldable } = cmLang;
  const doc = cm.state.doc;
  const already = [];
  foldedRanges(cm.state).between(0, doc.length, (from, to) => {
    already.push([from, to]);
  });

  const effects = [];
  const foldedLines = [];
  const foldedSpecs = [];
  const seen = new Set();

  for (const lineIdx of targetLines) {
    if (!Number.isInteger(lineIdx) || lineIdx < 0 || lineIdx + 1 > doc.lines || seen.has(lineIdx)) continue;
    seen.add(lineIdx);
    const lineObj = doc.line(lineIdx + 1);
    if (already.some(([a, b]) => a <= lineObj.to && b >= lineObj.to)) continue;
    const range = (typeof foldable === "function" ? foldable(cm.state, lineObj.from, lineObj.to) : null)
      || fallbackFoldRange(doc, lineIdx);
    if (!range || !(range.to > range.from)) continue;
    effects.push(foldEffect.of({ from: range.from, to: range.to }));
    foldedLines.push(lineIdx);
    foldedSpecs.push({ line: lineIdx, text: lineObj.text });
  }

  if (effects.length) cm.dispatch({ effects });
  return { foldedLines, foldedSpecs };
}

/**
 * Unfold only blocks that Tidy itself folded (skips any block the user already reopened).
 */
export function restoreTidyFolds(plugin, file, foldedSpecs = []) {
  const cm = getEditorCm(plugin, file);
  const cmLang = loadCmLanguage(plugin);
  if (!cm || !cmLang || !Array.isArray(foldedSpecs) || !foldedSpecs.length) return 0;
  const { unfoldEffect, foldedRanges } = cmLang;
  const doc = cm.state.doc;
  const targetTexts = new Set(foldedSpecs.map((s) => s?.text).filter((x) => typeof x === "string" && x.length > 0));
  if (!targetTexts.size) return 0;

  const effects = [];
  foldedRanges(cm.state).between(0, doc.length, (from, to) => {
    const startLine = doc.lineAt(from);
    if (targetTexts.has(startLine.text)) {
      effects.push(unfoldEffect.of({ from, to }));
    }
  });
  if (effects.length) cm.dispatch({ effects });
  return effects.length;
}
