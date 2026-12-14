import { AGENT_KW_RE, AUTO_MARK, DECK_STATE_STATUS, KW_STATUS } from "./constants.js";
import { getHooks } from "./hooks.js";
import { clockDay, clockRange, isCarriedOverLabel, unionMin, workKey } from "./time.js";
import { BLOCK_ID_RE, indW } from "./tokens.js";

export { isCarriedOverLabel };

export const CANON_KW = {
  LATER: "TODO",
  NOW: "DOING",
  "IN-PROGRESS": "DOING",
  WAIT: "WAITING",
  MAYBE: "WAITING",
  YES: "DONE",
  CANCELED: "CANCELLED",
  NO: "CANCELLED",
};

/**
 * Normalize a task keyword alias to its canonical keyword.
 * @param {string | null | undefined} kw
 * @returns {string}
 */
export const canonKw = (kw) => {
  const u = String(kw || "").toUpperCase();
  return CANON_KW[u] || u;
};

/**
 * Map a markdown checkbox marker (` `, `/`, `-`, `x`, `X`) to its task keyword.
 * @param {string | null | undefined} ch
 * @returns {string | null}
 */
export function checkboxToKw(ch) {
  if (ch === "/") return "DOING";
  if (ch === " ") return "TODO";
  if (ch === "-") return "CANCELLED";
  if (ch === "x" || ch === "X") return "DONE";
  return null;
}

/**
 * Classify a task keyword into canonical state flags for journal parsing, mainline tracking, and line edits.
 * @param {string | null | undefined} kwName
 */
export function classifyTaskKw(kwName) {
  if (!kwName) {
    return {
      kw: null,
      canon: "",
      state: "none",
      mainState: "none",
      doing: false,
      suspended: false,
      paused: false,
      agentKw: null,
      isDrop: false,
      isTerminal: false,
    };
  }
  const kw = String(kwName).toUpperCase();
  const canon = canonKw(kw);
  const isDone = /DONE|^YES$/.test(kw);
  const isFailed = /FAILED/.test(kw);
  const isCancel = /CANCEL|^NO$/.test(kw);
  const isDrop = isCancel || isFailed;
  const state = isDone ? "done" : isDrop ? "drop" : "open";
  const doing = /DOING|NOW|IN-PROGRESS/.test(kw);
  const suspended = /^(WAIT|SUSPENDED|MAYBE)/.test(kw);
  const agentKw = AGENT_KW_RE.test(kw) ? kw : null;
  const paused = kw === "PAUSED" || Boolean(agentKw);
  const mainState = isDone ? "done" : isCancel ? "drop" : isFailed ? "failed" : doing ? "doing" : "open";
  const isTerminal = isDone || isDrop;
  return { kw, canon, state, mainState, doing, suspended, paused, agentKw, isDrop, isTerminal };
}

/**
 * True when a parsed item participates in spiral scheduling (non-container, non-substep task).
 */
export const isScheduledTask = (item) => Boolean(item && item.kind === "task" && !item.container && !item.substep);

/**
 * True when a parsed item counts as a standalone completed task.
 * @param {import("./journal.js").JournalItem | null | undefined} item
 * @returns {item is import("./journal.js").JournalTaskItem}
 */
export const isCountedDoneTask = (item) => Boolean(item && item.kind === "task" && item.state === "done" && !item.substep);

/**
 * True when a scheduled task is currently open and active (`DOING`).
 */
export const isActiveDoingTask = (item) => Boolean(isScheduledTask(item) && item.state === "open" && item.doing);

/**
 * True when a task is an explicit non-substep, non-inherited `DOING` task owning its own status.
 */
export const isOwnDoingTask = (item) => Boolean(
  item && item.kind === "task" && item.state === "open" && item.doing && !item.substep && item.inheritedFrom == null,
);

/**
 * Resolve the controlling line, display label, and normalized `workKey` for a task (or its controlling ancestor).
 */
export function resolveTaskOwner(item) {
  const inherited = item?.inheritedFrom != null;
  const line = inherited ? item.inheritedFrom : (item?.line ?? null);
  const rawLabel = inherited ? (item.inheritedLabel || item.label || "") : (item?.label || "");
  const key = workKey(rawLabel);
  return { line, label: key, key };
}

/**
 * Format the display time column for a completed task row (`clockRange` for headline/single-segment, else `clockDay`).
 */
export function formatDoneTaskTime(tk) {
  if (!tk) return "—";
  if (tk.actual) return clockRange(tk.actual[0], tk.actual[1]);
  const worked = tk.worked ?? resolveEffectiveClock(tk)?.segs;
  if (worked?.length === 1) return clockRange(worked[0][0], worked[0][1]);
  return tk.doneAt != null ? clockDay(tk.doneAt) : "—";
}

export const isReviewItem = (item) => getHooks().extraReviewParser?.(item) || false;

/** True when a task or event belongs to a `[#A]` mainline block. */
export const isMainItem = (item) => Boolean(item && (item.main || item.mainA));

/**
 * Resolve effective CSS/visual status key for a task or event item (with optional live Agent Deck state).
 */
export function taskStatus(item, deckState = null) {
  if (!item) return null;
  if (item.cal && item.cal.color) return null;
  if (item.kind === "task" && item.state === "done" && (isReviewItem(item) || item.game)) return null;
  const kw = item.kw ? KW_STATUS[String(item.kw).toUpperCase()] || null : null;
  const live = deckState ? DECK_STATE_STATUS[deckState] || null : null;
  if (live && (item.state === "open" || item.continuationSid) && (!kw || kw === "doing" || kw === "delegated" || kw === "todo")) return live;
  return kw;
}

/**
 * Compute status CSS class suffix for a task/event row or spiral segment.
 */
export function statusCls(item, prefix, deckState = null) {
  const st = taskStatus(item, deckState);
  if (!st) return "";
  if (st === "todo" && (isMainItem(item) || item.prio || item.kind === "event")) return "";
  return ` ${prefix}${st}`;
}

/**
 * True when a normalized task key belongs to an auto-tracked AI item.
 */
export function isAutoKey(key, autoKeys = null) {
  const k = workKey(key);
  return Boolean((k && k.startsWith(AUTO_MARK.trim())) || (autoKeys && autoKeys.has(k)));
}

/**
 * True when a parsed task belongs to an auto-tracked AI item.
 */
export function isAutoTask(tk, autoKeys = null) {
  if (!tk || (tk.kind && tk.kind !== "task")) return false;
  return Boolean(tk.auto || isAutoKey(tk.label, autoKeys));
}

/**
 * Maintain the ancestor status override stack across list indentation levels.
 */
export function stepAnc(anc, indent, selfOverride) {
  while (anc.length && anc[anc.length - 1].indent >= indent) anc.pop();
  const inherited = anc.length ? anc[anc.length - 1].override : null;
  const isTerminalDrop = selfOverride === "drop" || selfOverride === "failed" || selfOverride?.state === "drop";
  anc.push({ indent, override: isTerminalDrop ? selfOverride : (inherited || selfOverride) });
  return inherited;
}

/**
 * Decide whether an ancestor override applies to a child task without resurrecting terminal drops or active AI children.
 */
export function shouldInheritAncestorState({ inherited, state, auto = false, isMain = false }) {
  if (!inherited || !state || state === "none" || state === "drop" || (isMain && state === "failed")) {
    return false;
  }
  const inheritedDone = isMain ? inherited === "done" : inherited.state === "done";
  return !auto || (inheritedDone && state !== "done");
}

/**
 * Return a task's `- ⏱` clock entry only when eligible to override/supply actual timing.
 */
export function resolveEffectiveClock(tk, wlSegs = tk?._workLogSegs || []) {
  if (!tk?.clock || isCarriedOverLabel(tk.label)) return null;
  if (tk.clock.partial && wlSegs.length) return null;
  if (tk.doing && tk.state === "open" && (tk.aiSpan || wlSegs.length)) return null;
  return tk.clock;
}

/**
 * True when a task's actual duration should come directly from `tk.clock.total`.
 */
export const useClockTotal = (tk) => {
  const eff = !tk?._hasChildAiWork && !tk?.aiSpan ? resolveEffectiveClock(tk) : null;
  return Boolean(eff && eff.total != null);
};

/**
 * Collect all recorded work segments for a task (including headline `actual` when completed).
 */
export function resolveTaskWorkSegments(tk) {
  if (!tk) return [];
  const worked = tk.worked || [];
  return tk.kind === "task" && tk.state === "done" && tk.actual
    ? [...worked, tk.actual]
    : [...worked];
}

/**
 * Total recorded minutes on a task across today and previous days.
 */
export const resolveTaskSpentMinutes = (tk) => (tk?.spentToday || 0) + (tk?.spentBefore || 0);

/**
 * True when a task has either recorded work segments or an eligible `- ⏱` total.
 */
export const hasRecordedTaskWork = (tk) => Boolean(resolveTaskWorkSegments(tk).length || useClockTotal(tk));

/**
 * Resolve total actual minutes recorded on a task or fixed event.
 */
export function resolveTaskActualMinutes(tk, { includeBefore = true, floor = false } = {}) {
  if (!tk) return 0;
  const roundFn = floor ? Math.floor : Math.round;
  const before = includeBefore ? (tk.spentBefore || 0) : 0;
  if (tk.kind === "event") {
    const base = useClockTotal(tk) ? tk.clock.total : (tk.spentToday || unionMin(tk.worked || []));
    return roundFn(base + before);
  }
  const segs = resolveTaskWorkSegments(tk);
  const clockTot = useClockTotal(tk);
  if (!segs.length && !clockTot) return before > 0 ? roundFn(before) : 0;
  const base = clockTot
    ? tk.clock.total
    : (tk._hasChildAiWork ? Math.max(tk.spentToday || 0, unionMin(segs)) : unionMin(segs));
  return roundFn(base + before);
}

/**
 * Resolve actual minutes for a completed task, honoring direct-duration notes
 * (e.g. `DONE 18:02 写稿 2h`) while never mistaking AI titles for actual duration.
 */
export function resolveDoneTaskActualMinutes(tk, autoKeys = null, { includeBefore = true, floor = false } = {}) {
  if (!tk || tk.kind !== "task" || tk.state !== "done") return 0;
  let actual = resolveTaskActualMinutes(tk, { includeBefore, floor });
  if (!actual && tk.explicitDur === true && !tk.actual && !(tk.est > 0) && !isAutoTask(tk, autoKeys)) {
    actual = Math.round(tk.dur || 0);
  }
  return actual;
}

/**
 * True when a completed task has no recorded actual time and should appear as untimed.
 */
export function isUntimedDoneTask(tk, autoKeys = null) {
  if (!tk || tk.kind !== "task" || tk.state !== "done") return false;
  if (getHooks().extraReviewParser?.(tk)) return false;
  return resolveDoneTaskActualMinutes(tk, autoKeys, { includeBefore: true, floor: false }) <= 0;
}

/**
 * Detect the indentation string used by direct children of `ownerLine` (falling back to `<parentIndent>\t`).
 */
export function findDirectChildIndent(lines, ownerLine) {
  if (!Array.isArray(lines) || ownerLine == null || ownerLine < 0 || ownerLine >= lines.length) return "\t";
  const baseRaw = (/^\s*/.exec(lines[ownerLine]) || [""])[0];
  const base = indW(lines[ownerLine]);
  let minW = null;
  let bestRaw = null;
  for (let i = ownerLine + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    if (BLOCK_ID_RE.test(raw.trim())) continue;
    const rawWs = (/^\s*/.exec(raw) || [""])[0];
    const w = indW(raw);
    if (w <= base) break;
    if (minW == null || w < minW) {
      minW = w;
      bestRaw = rawWs;
    }
  }
  return bestRaw ?? `${baseRaw}\t`;
}
