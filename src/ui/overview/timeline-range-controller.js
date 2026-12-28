import { t } from "../../i18n/index.js";
import { formatOverviewDayTip } from "../../core/overview.js";
import { slideWindowByDelta } from "../../core/overview-range-hysteresis.js";

/**
 * Bind pointer state machine (`slide-win` / `resize-start` / `resize-end` / `scrub-focus` / `brush` / `slide`)
 * and hover tooltips to the Overview/Review timeline SVG.
 * Backward-compatible with compact `ReviewView` callers that omit `onSlideWindow` / `onScrubFocus`.
 */
export function bindTimelinePointerController(svg, state, callbacks, signal) {
  if (typeof svg?.addEventListener !== "function") return;
  let drag = null;

  const idxFromEvent = (ev) => {
    const days = state.model?.days || [];
    if (!days.length) return 0;
    const r = svg.getBoundingClientRect();
    if (!(r.width > 0)) return state.focus;
    return Math.max(0, Math.min(days.length - 1, Math.floor(((ev.clientX - r.left) / r.width) * days.length)));
  };

  const phaseKeyAt = (ev) => {
    const direct = ev.target?.closest?.("[data-phase-key]")?.dataset?.phaseKey;
    if (direct) return direct;
    const r = svg.getBoundingClientRect();
    if (r.height > 0 && ev.clientY - r.top <= 16) {
      const idx = idxFromEvent(ev);
      return (state.phases || []).find((p) => idx >= p.a && idx <= p.b)?.key || null;
    }
    return null;
  };

  const showRangeSpanTip = (ev, a, b) => {
    const days = state.model?.days || [];
    if (days[a] && days[b]) {
      callbacks.onShowTip?.(ev, t("overview.range_span_tpl", { v0: days[a].date, v1: days[b].date, v2: b - a + 1 }));
    }
  };

  svg.addEventListener("pointerdown", (e) => {
    const mon = e.target?.closest?.("[data-mon]");
    if (mon) {
      callbacks.onSelectMonth?.(mon.dataset.mon);
      return;
    }

    const resizeEdge = e.target?.closest?.("[data-resize]")?.dataset?.resize;
    if (resizeEdge) {
      const r0 = Math.max(0, state.end - state.N + 1);
      drag = {
        mode: resizeEdge === "start" ? "resize-start" : "resize-end",
        anchor: resizeEdge === "start" ? state.end : r0,
        lastA: r0,
        lastB: state.end,
      };
      svg.classList?.add?.("is-resizing");
      svg.setPointerCapture?.(e.pointerId);
      return;
    }

    const focusThumb = e.target?.closest?.("[data-focus-drag]");
    if (focusThumb) {
      const i = idxFromEvent(e);
      drag = { mode: "scrub-focus", anchor: i, lastIdx: i };
      svg.setPointerCapture?.(e.pointerId);
      if (typeof callbacks.onScrubFocus === "function") callbacks.onScrubFocus(i, { live: true });
      else callbacks.onPickDay?.(i, { live: true });
      return;
    }

    const phaseKey = phaseKeyAt(e);
    if (phaseKey) {
      if (e.button === 0) callbacks.onSelectPhase?.(phaseKey);
      return;
    }

    const ex = e.target?.closest?.("[data-exp-idx]");
    if (ex) {
      callbacks.onOpenExp?.(Number(ex.dataset.expIdx));
      return;
    }

    const i = idxFromEvent(e);
    if (e.shiftKey) {
      drag = { mode: "brush", anchor: i, lastA: i, lastB: i };
      svg.classList?.add?.("is-resizing");
      svg.setPointerCapture?.(e.pointerId);
      callbacks.onResizeRange?.(i, i, { live: true });
      return;
    }

    const winBody = e.target?.closest?.('[data-win-drag="body"]');
    if (winBody && typeof callbacks.onSlideWindow === "function") {
      const startR0 = Math.max(0, state.end - state.N + 1);
      drag = {
        mode: "slide-win",
        startIdx: i,
        startR0,
        startN: state.N,
        focusOffset: Math.max(0, state.focus - startR0),
        lastA: startR0,
        lastB: state.end,
        lastFocus: state.focus,
        moved: false,
      };
      svg.classList?.add?.("is-sliding");
      svg.setPointerCapture?.(e.pointerId);
      return;
    }

    drag = { mode: "slide", anchor: i, lastIdx: i };
    svg.setPointerCapture?.(e.pointerId);
    callbacks.onPickDay?.(i, { live: true });
  }, { signal });

  svg.addEventListener("dblclick", (e) => {
    const phaseKey = phaseKeyAt(e);
    if (phaseKey) callbacks.onRenamePhase?.(phaseKey);
  }, { signal });

  svg.addEventListener("contextmenu", (e) => {
    const phaseKey = phaseKeyAt(e);
    if (phaseKey) {
      e.preventDefault();
      callbacks.onRenamePhase?.(phaseKey);
    }
  }, { signal });

  svg.addEventListener("pointermove", (e) => {
    if (drag) {
      const i = idxFromEvent(e);
      if (drag.mode === "slide-win") {
        const days = state.model?.days || [];
        const deltaDays = i - drag.startIdx;
        if (deltaDays !== 0) drag.moved = true;
        if (drag.moved) {
          const next = slideWindowByDelta({
            startR0: drag.startR0,
            N: drag.startN,
            deltaDays,
            focusOffset: drag.focusOffset,
            totalDays: days.length,
          });
          if (next.a !== drag.lastA || next.b !== drag.lastB || next.focus !== drag.lastFocus) {
            drag.lastA = next.a;
            drag.lastB = next.b;
            drag.lastFocus = next.focus;
            callbacks.onSlideWindow?.(next, { live: true });
          }
          showRangeSpanTip(e, next.a, next.b);
        }
      } else if (drag.mode === "scrub-focus") {
        if (i !== drag.lastIdx) {
          drag.lastIdx = i;
          if (typeof callbacks.onScrubFocus === "function") callbacks.onScrubFocus(i, { live: true });
          else callbacks.onPickDay?.(i, { live: true });
        }
      } else if (drag.mode === "slide") {
        drag.lastIdx = i;
        callbacks.onPickDay?.(i, { live: true });
      } else {
        const a = Math.min(drag.anchor, i);
        const b = Math.max(drag.anchor, i);
        drag.lastA = a;
        drag.lastB = b;
        callbacks.onResizeRange?.(a, b, { live: true });
        showRangeSpanTip(e, a, b);
      }
      return;
    }

    const mon = e.target?.closest?.("[data-mon]");
    if (mon) {
      callbacks.onShowTip?.(e, t("overview.tip_click_month_tpl", { v0: mon.dataset.mon }));
      return;
    }
    const tipNode = e.target?.closest?.("[data-tip]");
    if (tipNode) {
      callbacks.onShowTip?.(e, tipNode.dataset.tip);
      return;
    }
    const days = state.model?.days || [];
    const d = days[idxFromEvent(e)];
    if (d) callbacks.onShowTip?.(e, formatOverviewDayTip(d));
  }, { signal });

  const stopDrag = () => {
    if (!drag) return;
    const cur = drag;
    drag = null;
    svg.classList?.remove?.("is-resizing", "is-sliding");
    if (cur.mode === "slide-win") {
      if (!cur.moved) {
        callbacks.onPickDay?.(cur.startIdx, { live: false, fromWindowClick: true });
        callbacks.onCommitPick?.(cur.startIdx);
      } else if (typeof callbacks.onCommitWindow === "function") {
        callbacks.onCommitWindow({ a: cur.lastA, b: cur.lastB, focus: cur.lastFocus });
        callbacks.onHideTip?.();
      } else {
        callbacks.onCommitRange?.(cur.lastA, cur.lastB);
        callbacks.onHideTip?.();
      }
    } else if (cur.mode === "slide" || cur.mode === "scrub-focus") {
      callbacks.onCommitPick?.(cur.lastIdx);
    } else {
      callbacks.onCommitRange?.(cur.lastA, cur.lastB);
      callbacks.onHideTip?.();
    }
  };

  svg.addEventListener("pointerup", stopDrag, { signal });
  svg.addEventListener("pointercancel", stopDrag, { signal });
  svg.addEventListener("lostpointercapture", stopDrag, { signal });
  svg.addEventListener("pointerleave", () => { if (!drag) callbacks.onHideTip?.(); }, { signal });
}

/**
 * Coalesce live timeline scrubbing onto one `requestAnimationFrame` per frame and flush full analytics once on commit.
 * Tracks `rangeMoved` across coalesced frames so deadband focus moves stay on the zero-rebuild fast path.
 */
export function createOverviewRenderScheduler({ win, signal, onLiveFrame, onCommitFrame }) {
  let rafId = 0;
  let pendingRangeMoved = false;

  const cancel = () => {
    if (rafId && typeof win?.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(rafId);
    }
    rafId = 0;
    pendingRangeMoved = false;
  };

  const scheduleLive = ({ rangeMoved = false } = {}) => {
    pendingRangeMoved = pendingRangeMoved || Boolean(rangeMoved);
    if (typeof win?.requestAnimationFrame !== "function") {
      const moved = pendingRangeMoved;
      pendingRangeMoved = false;
      onLiveFrame?.({ rangeMoved: moved });
      return;
    }
    if (rafId) return;
    rafId = win.requestAnimationFrame(() => {
      rafId = 0;
      const moved = pendingRangeMoved;
      pendingRangeMoved = false;
      if (!signal?.aborted) onLiveFrame?.({ rangeMoved: moved });
    });
  };

  const commit = () => {
    cancel();
    if (!signal?.aborted) onCommitFrame?.();
  };

  signal?.addEventListener?.("abort", cancel, { once: true });

  return { scheduleLive, commit, cancel };
}
