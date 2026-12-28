import { clamp } from "./projection-25d.js";

/**
 * Hysteresis-linked multi-scale range math for Overview's top timeline and active view span.
 * Explicitly named `range-hysteresis` to avoid ambiguity with 24h `Time Window` (`state.win`).
 */

/**
 * Compute interior hysteresis cushion margin (in days) for window span `N`.
 * Guarantees `2 * margin < N` so the deadband `[r0 + m, r1 - m]` is always non-empty.
 * @param {number} N
 * @returns {number}
 */
export function computeHysteresisMargin(N) {
  const n = Math.max(1, Math.floor(Number(N) || 1));
  if (n <= 3) return 0;
  return Math.min(Math.floor((n - 1) / 4), Math.max(1, Math.round(n * 0.15)));
}

/**
 * Resolve next focus and active range `[r0, end]` with deadband + direction-aware gentle push.
 * Always upholds `0 <= r0 <= focus <= end < totalDays` and `end - r0 + 1 === Math.min(N, totalDays)`.
 * @param {{ nextFocus: number, prevFocus?: number, end: number, N: number, totalDays: number }} params
 * @returns {{ focus: number, r0: number, end: number, N: number, rangeMoved: boolean }}
 */
export function resolveHysteresisFocus({ nextFocus, prevFocus, end, N, totalDays }) {
  const total = Math.max(0, Math.floor(Number(totalDays) || 0));
  if (total <= 0) {
    return { focus: 0, r0: 0, end: 0, N: 1, rangeMoved: false };
  }
  const effN = clamp(Math.floor(Number(N) || 1), 1, total);
  const r1 = clamp(Math.floor(Number.isFinite(end) ? end : total - 1), effN - 1, total - 1);
  const r0 = r1 - effN + 1;
  const focus = clamp(Math.floor(Number.isFinite(nextFocus) ? nextFocus : r1), 0, total - 1);
  const prev = Number.isFinite(prevFocus) ? clamp(Math.floor(prevFocus), 0, total - 1) : focus;
  const m = computeHysteresisMargin(effN);

  // 1. Inside hysteresis deadband: anchor the active window, update focus only.
  if (focus >= r0 + m && focus <= r1 - m) {
    return { focus, r0, end: r1, N: effN, rangeMoved: false };
  }

  let nextEnd = r1;

  // 2. Direct far jump outside [r0 - m - 1, r1 + m + 1]: smoothly recenter around focus.
  if (focus > r1 + m + 1 || focus < r0 - m - 1) {
    nextEnd = clamp(focus + Math.floor(effN / 2), effN - 1, total - 1);
  } else if (focus >= prev) {
    // 3a. Moving right: push right edge only when entering right cushion or stepping beyond r1.
    if (focus > r1 - m) {
      nextEnd = clamp(Math.max(r1, focus + m), effN - 1, total - 1);
    }
  } else if (focus < r0 + m) {
    // 3b. Moving left: push left edge only when entering left cushion or stepping before r0.
    const nextR0 = clamp(Math.min(r0, focus - m), 0, total - effN);
    nextEnd = nextR0 + effN - 1;
  }

  // Enforce strict containment invariant: r0 <= focus <= end
  let nextR0 = nextEnd - effN + 1;
  if (focus < nextR0) {
    nextR0 = clamp(focus, 0, total - effN);
    nextEnd = nextR0 + effN - 1;
  } else if (focus > nextEnd) {
    nextEnd = clamp(focus, effN - 1, total - 1);
    nextR0 = nextEnd - effN + 1;
  }

  return {
    focus,
    r0: nextR0,
    end: nextEnd,
    N: effN,
    rangeMoved: nextEnd !== r1,
  };
}

/**
 * Translate the active window `[startR0, startR0 + N - 1]` rigidly by `deltaDays`
 * while preserving window span `N` and relative `focusOffset`.
 * @param {{ startR0: number, N: number, deltaDays: number, focusOffset?: number, totalDays: number }} params
 * @returns {{ a: number, b: number, focus: number, N: number }}
 */
export function slideWindowByDelta({ startR0, N, deltaDays, focusOffset, totalDays }) {
  const total = Math.max(0, Math.floor(Number(totalDays) || 0));
  if (total <= 0) {
    return { a: 0, b: 0, focus: 0, N: 1 };
  }
  const effN = clamp(Math.floor(Number(N) || 1), 1, total);
  const maxR0 = Math.max(0, total - effN);
  const baseR0 = Number.isFinite(startR0) ? Math.floor(startR0) : 0;
  const delta = Number.isFinite(deltaDays) ? Math.round(deltaDays) : 0;
  const a = clamp(baseR0 + delta, 0, maxR0);
  const b = Math.min(total - 1, a + effN - 1);
  const off = clamp(Number.isFinite(focusOffset) ? Math.floor(focusOffset) : effN - 1, 0, b - a);
  const focus = a + off;
  return { a, b, focus, N: b - a + 1 };
}
