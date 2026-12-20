import { getHooks } from "./hooks.js";
import { resolveTaskOwner } from "./task-semantics.js";
import { LIST_RE, indW, splitLines, stripCr } from "./tokens.js";

const BULLET_RE = /^\s*(?:[-*+]|\d+[.)])\s+/;
const FENCE_RE = /^\s*(?:`{3,}|~{3,})/;
const AD_LAYOUT_START_RE = /<!--\s*agent-deck:layout:start\s*-->/;
const AD_LAYOUT_END_RE = /<!--\s*agent-deck:layout:end\s*-->/;
const AD_MARKER_LINE_RE = /<!--\s*(?:agent-deck:|ad-journal-project)/;
const AD_RECORD_RE = /<!--\s*ad-(?:turn|summary(?:-pending)?|cont|btw|child(?:-group|-detail)?):|\^ad-[qa]-/i;
const AI_BARRIER_RE = /🤖|<!--\s*ad-(?:cont|turn|summary(?:-pending)?|btw|child(?:-group|-detail)?):/i;
const TODOS_SECTION_RE = /^\s*(?:[-*+]\s+)?todos\s*[:：]\s*$/i;

function isBulletLine(raw) {
  return BULLET_RE.test(stripCr(raw));
}

function isTodosHead(raw) {
  return TODOS_SECTION_RE.test(stripCr(raw));
}

function isAiBarrier(raw, item) {
  return Boolean(item?.auto) || AI_BARRIER_RE.test(stripCr(raw));
}

function hasAgentDeckRecordMarker(blockLines) {
  return blockLines.some((l) => AD_RECORD_RE.test(stripCr(l)));
}

function subtreeEnd(lines, startIdx) {
  const baseW = indW(stripCr(lines[startIdx] || ""));
  let end = startIdx + 1;
  while (end < lines.length) {
    const clean = stripCr(lines[end] || "");
    if (!clean.trim()) {
      let peek = end + 1;
      while (peek < lines.length && !stripCr(lines[peek] || "").trim()) peek++;
      if (peek < lines.length && indW(stripCr(lines[peek] || "")) > baseW) {
        end = peek;
        continue;
      }
      break;
    }
    if (indW(clean) <= baseW) break;
    end++;
  }
  return end;
}

function buildProtectedLines(lines) {
  const protectedSet = new Set();
  let i = 0;

  if (lines.length && stripCr(lines[0]).trim() === "---") {
    protectedSet.add(0);
    let closed = false;
    for (let j = 1; j < lines.length; j++) {
      protectedSet.add(j);
      const t = stripCr(lines[j]).trim();
      if (t === "---" || t === "...") {
        i = j + 1;
        closed = true;
        break;
      }
    }
    if (!closed) return protectedSet;
  }

  let inFence = false;
  let inAdLayout = false;
  const lineFilters = (getHooks().journalLineSkip || []).map((fn) => fn());
  while (i < lines.length) {
    const clean = stripCr(lines[i]);
    if (FENCE_RE.test(clean)) {
      protectedSet.add(i);
      inFence = !inFence;
      i++;
      continue;
    }
    if (inFence) {
      protectedSet.add(i);
      i++;
      continue;
    }
    if (inAdLayout) {
      protectedSet.add(i);
      if (AD_LAYOUT_END_RE.test(clean)) inAdLayout = false;
      i++;
      continue;
    }
    if (AD_LAYOUT_START_RE.test(clean)) {
      protectedSet.add(i);
      inAdLayout = true;
      i++;
      continue;
    }
    if (AD_MARKER_LINE_RE.test(clean)) {
      protectedSet.add(i);
      i++;
      continue;
    }
    if (lineFilters.length) {
      const lm = LIST_RE.exec(clean);
      if (lm && lineFilters.some((fn) => fn(lm[2], indW(lm[1])))) {
        protectedSet.add(i);
        i++;
        continue;
      }
    }
    i++;
  }
  return protectedSet;
}

function isSettledBlock(startLine, endLine, item, itemsByLine, opts) {
  if (!item) return false;
  const { now = null, dayRel = 0, activeDoingKeys = null, activePomoKey = "" } = opts || {};
  for (let ln = startLine + 1; ln < endLine; ln++) {
    const desc = itemsByLine.get(ln);
    if (!desc) continue;
    if (desc.kind === "task" && desc.state === "open" && desc.doing) return false;
    if (activePomoKey && desc.kind === "task" && resolveTaskOwner(desc).key === activePomoKey) return false;
  }
  const ownerKey = resolveTaskOwner(item).key;
  if (activePomoKey && ownerKey && ownerKey === activePomoKey) return false;
  if (ownerKey && activeDoingKeys && typeof activeDoingKeys.has === "function" && activeDoingKeys.has(ownerKey)) return false;

  if (item.kind === "task") {
    return item.state === "done" && !item.auto;
  }
  if (item.kind === "event") {
    if (item.state === "done") return true;
    if (dayRel < 0) return true;
    return dayRel === 0 && Number.isFinite(now) && Number.isFinite(item.end) && item.end <= now;
  }
  return false;
}

function processRun(run, outLines, settledFoldLines) {
  if (!run.length) return { movedCount: 0, settledCount: 0 };
  const settledBlocks = [];
  const activeBlocks = [];
  let seenActive = false;
  let movedCount = 0;

  for (const blk of run) {
    if (blk.settled) {
      settledBlocks.push(blk);
      if (seenActive) movedCount++;
    } else {
      activeBlocks.push(blk);
      seenActive = true;
    }
  }

  const runStart = run[0].start;
  const runEnd = run[run.length - 1].end;
  const ordered = [...settledBlocks, ...activeBlocks];

  if (movedCount > 0) {
    const replacement = [];
    for (const blk of ordered) {
      for (const l of blk.lines) replacement.push(l);
    }
    outLines.splice(runStart, runEnd - runStart, ...replacement);
  }

  let cursor = runStart;
  for (const blk of ordered) {
    const hasDescendant = blk.lines.length > 1 && blk.lines.slice(1).some((l) => stripCr(l).trim().length > 0);
    if (blk.settled && hasDescendant && !hasAgentDeckRecordMarker(blk.lines)) {
      settledFoldLines.push(cursor);
    }
    cursor += blk.lines.length;
  }

  return { movedCount, settledCount: settledBlocks.length };
}

/**
 * Plan a steady-state Tidy pass over handwritten contiguous task/event runs.
 * Strictly skips YAML frontmatter, fenced code, `journalLineSkip` hook subtrees,
 * Agent Deck managed layout regions (`<!-- agent-deck:layout:start/end -->`), and AI blocks (`🤖` / `ad-*`).
 * Preserves exact line endings (`\r\n` / `\n`), text content, and relative order.
 */
export function planJournalTidy(content, items = [], opts = {}) {
  const src = String(content ?? "");
  const eol = src.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(src);
  const protectedSet = buildProtectedLines(lines);

  const itemsByLine = new Map();
  for (const it of items || []) {
    if (it && Number.isInteger(it.line) && !itemsByLine.has(it.line)) {
      itemsByLine.set(it.line, it);
    }
  }

  const outLines = lines.slice();
  const settledFoldLines = [];
  let movedCount = 0;
  let settledCount = 0;

  const commitRun = (run) => {
    const res = processRun(run, outLines, settledFoldLines);
    movedCount += res.movedCount;
    settledCount += res.settledCount;
    run.length = 0;
  };

  // Pass 1: top-level contiguous runs (indent width 0); `todos:` headings act as barriers.
  const topRun = [];
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    if (protectedSet.has(i) || !stripCr(raw).trim() || indW(stripCr(raw)) !== 0 || !isBulletLine(raw) || isTodosHead(raw)) {
      commitRun(topRun);
      i++;
      continue;
    }
    const end = subtreeEnd(lines, i);
    const item = itemsByLine.get(i) || null;
    if (isAiBarrier(raw, item)) {
      commitRun(topRun);
      i = end;
      continue;
    }
    const blkLines = lines.slice(i, end);
    const settled = isSettledBlock(i, end, item, itemsByLine, opts);
    topRun.push({ start: i, end, lines: blkLines, settled });
    i = end;
  }
  commitRun(topRun);

  // Pass 2: direct-child bullet runs inside unprotected `todos:` sections.
  let t = 0;
  while (t < lines.length) {
    const raw = lines[t];
    if (protectedSet.has(t) || !isTodosHead(raw)) {
      t++;
      continue;
    }
    const headW = indW(stripCr(raw));
    const secEnd = subtreeEnd(lines, t);
    let k = t + 1;
    let childW = null;
    const childRun = [];
    while (k < secEnd) {
      const cRaw = lines[k];
      const cClean = stripCr(cRaw);
      if (protectedSet.has(k) || !cClean.trim() || !isBulletLine(cRaw)) {
        commitRun(childRun);
        k++;
        continue;
      }
      const w = indW(cClean);
      if (w <= headW) {
        commitRun(childRun);
        break;
      }
      if (childW == null) childW = w;
      if (w !== childW) {
        commitRun(childRun);
        k++;
        continue;
      }
      const end = subtreeEnd(lines, k);
      const item = itemsByLine.get(k) || null;
      if (isAiBarrier(cRaw, item)) {
        commitRun(childRun);
        k = end;
        continue;
      }
      const blkLines = lines.slice(k, end);
      const settled = isSettledBlock(k, end, item, itemsByLine, opts);
      childRun.push({ start: k, end, lines: blkLines, settled });
      k = end;
    }
    commitRun(childRun);
    t = secEnd;
  }

  settledFoldLines.sort((a, b) => a - b);
  return {
    nextContent: outLines.join(eol),
    orderChanged: movedCount > 0,
    movedCount,
    settledCount,
    settledFoldLines,
  };
}
