import { t } from "../../i18n/index.js";
import { dur, pad } from "../../core/time.js";
import { clearHostTimeout, setHostTimeout } from "../../host/capabilities.js";
import { svgEl } from "../dom-helpers.js";

const TL_HEIGHT = 114;
const TL_BASE_Y = 66;
const TL_COMPACT_HEIGHT = 74;
const TL_COMPACT_BASE_Y = 40;

function fmtShortDayTip(d) {
  const wdNames = t("overview.weekdays_short").split("|");
  const wd = wdNames[d.wd] || "";
  const lines = [
    `${d.date} ${wd}`.trim(),
    t("overview.tip_day_summary_tpl", { v0: dur(d.humanMin), v1: d.doneN, v2: dur(d.aiMin) }),
  ];
  if (d.mainTotal) {
    lines.push(t("overview.tip_day_main_tpl", { v0: d.mainDone, v1: d.mainTotal }));
  }
  if (d.first != null && d.last != null) {
    lines.push(t("overview.tip_day_span_tpl", { v0: hm(d.first), v1: hm(d.last) }));
  }
  if (!d.has) lines.push(t("overview.no_journal_paren"));
  else if (!d.humanMin && !d.doneN) lines.push(t("overview.journal_without_time_paren"));
  return lines.join("\n");
}

function hm(m) {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

export function monthOfRange(days, end, n) {
  if (!days.length) return null;
  const r0 = Math.max(0, end - n + 1);
  const r = days.slice(r0, end + 1);
  if (!r.length) return null;
  const a = r[0], b = r[r.length - 1];
  const key = a.date.slice(0, 7);
  if (!a.date.endsWith("-01") || b.date.slice(0, 7) !== key) return null;
  const nxt = days[b.i + 1];
  return !nxt || nxt.date.slice(0, 7) !== key ? key : null;
}

/**
 * Clamp user-entered custom range day count into `[1, maxDays]`, or `null` if invalid.
 * @param {string | number} raw
 * @param {number} [maxDays]
 * @returns {number | null}
 */
export function clampCustomRangeDays(raw, maxDays = 400) {
  const v = Number.parseInt(String(raw ?? "").trim(), 10);
  if (!Number.isFinite(v) || v < 1) return null;
  const hi = Math.max(1, Math.floor(Number(maxDays) || 400));
  return Math.max(1, Math.min(hi, v));
}

/**
 * Mount preset range buttons plus an inline custom day-count editor inside `rangeSeg`.
 * @param {HTMLElement} rangeSeg
 * @param {{ presets: Array<{ n: number, labelKey: string }>, onSelect: (n: number) => void }} opts
 */
export function mountRangeSelector(rangeSeg, { presets, onSelect }) {
  rangeSeg.createSpan({ cls: "naut-ov-seg-lab", text: t("overview.range_label") });
  let curN = presets[0]?.n ?? 7;
  let curMax = 400;
  let editing = false;
  const presetSet = new Set(presets.map((p) => p.n));

  const presetBtns = presets.map((opt) => {
    const b = rangeSeg.createEl("button", { text: t(opt.labelKey), attr: { type: "button" } });
    b.onclick = () => {
      closeEdit(false);
      onSelect(opt.n);
    };
    return { n: opt.n, el: b };
  });

  const customBtn = rangeSeg.createEl("button", {
    text: t("overview.range_custom"),
    attr: { type: "button", title: t("overview.range_custom_tip", { v0: curMax }) },
  });
  const input = rangeSeg.createEl("input", {
    cls: "naut-ov-range-input is-hidden",
    attr: {
      type: "number",
      min: "1",
      max: String(curMax),
      inputmode: "numeric",
      placeholder: t("overview.range_custom_placeholder"),
    },
  });

  function closeEdit(commit) {
    if (!editing) return;
    editing = false;
    input.classList.add("is-hidden");
    customBtn.classList.remove("is-hidden");
    if (commit) {
      const next = clampCustomRangeDays(input.value, curMax);
      if (next != null) onSelect(next);
    }
  }

  customBtn.onclick = () => {
    editing = true;
    input.value = String(curN);
    input.setAttribute("max", String(curMax));
    customBtn.classList.add("is-hidden");
    input.classList.remove("is-hidden");
    input.focus?.();
    input.select?.();
  };

  input.addEventListener?.("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      closeEdit(true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeEdit(false);
    }
  });
  input.addEventListener?.("blur", () => closeEdit(true));

  return {
    sync({ n, isMonth = false, maxDays = 400 }) {
      curN = n;
      curMax = Math.max(1, Math.floor(Number(maxDays) || 400));
      for (const p of presetBtns) p.el.classList.toggle("is-on", !isMonth && n === p.n);
      const isCustom = !isMonth && !presetSet.has(n);
      customBtn.classList.toggle("is-on", isCustom);
      customBtn.setText(isCustom ? t("overview.range_custom_days_tpl", { v0: n }) : t("overview.range_custom"));
      customBtn.setAttribute("title", t("overview.range_custom_tip", { v0: curMax }));
    },
  };
}

function fitPhaseLabel(text, maxPx) {
  if (!text || maxPx < 18) return "";
  const charW = (ch) => (ch.charCodeAt(0) > 255 ? 9.5 : 5.5);
  let total = 0;
  for (let i = 0; i < text.length; i++) total += charW(text[i]);
  if (total <= maxPx) return text;
  let out = "";
  let acc = 0;
  const budget = maxPx - 8;
  for (const ch of text) {
    const cw = charW(ch);
    if (acc + cw > budget) break;
    out += ch;
    acc += cw;
  }
  return out ? `${out}…` : "";
}

/**
 * Mount the shared dual-axis timeline container, footer, and ResizeObserver inside `parent`.
 */
export function mountTimelineBox(parent, {
  doc = parent.ownerDocument,
  compact = false,
  hintText = t("overview.tl_hint_short"),
  helpTip = t("overview.tl_hint_full"),
  showTip = null,
  hideTip = null,
  signal = null,
  onResize = null,
} = {}) {
  const wrap = parent.createDiv({ cls: compact ? "naut-ov-tl-wrap is-compact" : "naut-ov-tl-wrap" });
  const ghost = compact ? null : wrap.createDiv({ cls: "naut-ov-tl-ghost" });
  const svg = svgEl("svg", { class: "naut-ov-tl-svg" }, wrap, doc);
  const foot = parent.createDiv({ cls: "naut-ov-tl-foot" });
  const start = foot.createSpan();
  foot.createSpan({ cls: "naut-ov-tl-hint", text: hintText });
  if (helpTip && typeof showTip === "function") {
    const help = foot.createSpan({
      cls: "naut-ov-tl-help hit",
      text: "?",
      attr: { "data-tip": helpTip },
    });
    if (typeof help.addEventListener === "function") {
      help.addEventListener("pointermove", (e) => showTip(e, help.dataset.tip), signal ? { signal } : undefined);
      help.addEventListener("pointerleave", () => hideTip?.(), signal ? { signal } : undefined);
    }
  }
  const end = foot.createSpan();

  let resizeTimer = null;
  if (typeof ResizeObserver === "function" && typeof onResize === "function") {
    const ro = new ResizeObserver(() => {
      if (signal?.aborted) return;
      if (resizeTimer) clearHostTimeout(resizeTimer);
      resizeTimer = setHostTimeout(() => {
        if (!signal?.aborted) onResize();
      }, 60);
    });
    ro.observe(wrap);
    signal?.addEventListener("abort", () => {
      ro.disconnect();
      if (resizeTimer) clearHostTimeout(resizeTimer);
    }, { once: true });
  }

  return { wrap, ghost, svg, start, end };
}

/**
 * Render the full-history timeline bar strip + active range highlight + resize handles + cursor line.
 */
export function renderTimeline(svg, state, els, opts = {}) {
  const days = state.model?.days || [];
  const doc = svg.ownerDocument;
  svg.replaceChildren();
  if (!days.length) return;

  const compact = Boolean(opts.compact);
  const W = Math.max(320, svg.clientWidth || 960);
  const H = compact ? TL_COMPACT_HEIGHT : TL_HEIGHT;
  const base = compact ? TL_COMPACT_BASE_Y : TL_BASE_Y;
  const winTop = compact ? 4 : 13;
  const winH = compact ? (H - 18) : (H - 28);
  const barScale = compact ? 22 : 34;
  const aiScale = compact ? 11 : 18;
  const covY = compact ? (H - 17) : (H - 24);
  const n = days.length;
  const step = W / n;
  const maxH = Math.max(60, ...days.map((d) => d.vol));
  const maxA = Math.max(60, ...days.map((d) => d.aiMin));
  const r0 = Math.max(0, state.end - state.N + 1);
  const activeMon = monthOfRange(days, state.end, state.N);

  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);

  const meta = state.meta || {};
  const dayIdxMap = state.model?.dayIdxMap;
  const phases = compact ? [] : (state.phases || []);
  const anomalies = compact ? new Map() : (state.anomalies || new Map());
  const winX = r0 * step;
  const winW = Math.max(2, (state.end - r0 + 1) * step);

  // Active window shading
  svgEl("rect", {
    x: winX.toFixed(1),
    y: winTop,
    width: winW.toFixed(1),
    height: winH,
    rx: 6,
    class: "naut-ov-tl-win",
  }, svg, doc);

  // Context bands
  if (!compact && dayIdxMap) {
    for (const c of meta.ctx || []) {
      const a = dayIdxMap.get(c.from);
      const b = dayIdxMap.get(c.to);
      if (a == null || b == null) continue;
      svgEl("rect", {
        x: (a * step).toFixed(1),
        y: winTop,
        width: Math.max(2, (b - a + 1) * step).toFixed(1),
        height: winH,
        class: "naut-ov-tl-ctx hit",
        "data-tip": t("overview.tip_ctx_tpl", { v0: c.label, v1: c.from, v2: c.to }),
      }, svg, doc);
      const ct = svgEl("text", {
        x: (a * step + 3).toFixed(1),
        y: H - 17,
        class: "naut-ov-tl-ctx-lbl",
      }, svg, doc);
      ct.textContent = c.label;
    }
  }

  // Phase strip at top
  phases.forEach((p, j) => {
    const x = p.a * step;
    const w = (p.b - p.a + 1) * step;
    const pg = svgEl("g", {
      class: "naut-ov-tl-phase hit",
      "data-phase-key": p.key,
      "data-tip": t("overview.tip_phase_tpl", {
        v0: p.name,
        v1: days[p.a].date,
        v2: days[p.b].date,
        v3: p.b - p.a + 1,
      }),
    }, svg, doc);
    svgEl("rect", {
      x: (x + 0.5).toFixed(1),
      y: 1,
      width: Math.max(1, w - 1).toFixed(1),
      height: 10,
      rx: 3,
      class: p.type === "gap" ? "naut-ov-tl-ph-rect is-gap" : (j % 2 ? "naut-ov-tl-ph-rect is-alt" : "naut-ov-tl-ph-rect"),
    }, pg, doc);
    if (w >= 36) {
      const lbl = fitPhaseLabel(p.name, w - 10);
      if (lbl) {
        const pt = svgEl("text", { x: (x + 5).toFixed(1), y: 8.5, class: "naut-ov-tl-ph-txt" }, pg, doc);
        pt.textContent = lbl;
      }
    }
  });

  // Baseline
  svgEl("line", { x1: 0, x2: W, y1: base, y2: base, class: "naut-ov-tl-base" }, svg, doc);

  let lastLabelX = -99;
  const barW = Math.max(1, Math.min(4, step * 0.5));
  const dotR = Math.max(1.4, Math.min(2.2, step * 0.4));

  for (let i = 0; i < n; i++) {
    const d = days[i];
    const x = i * step + step / 2;
    const isFocus = i === state.focus;
    const h = d.vol ? 4 + Math.sqrt(d.vol / maxH) * barScale : (d.has ? 2 : 0);

    if (state.hl?.has(i)) {
      svgEl("rect", {
        x: (i * step).toFixed(1),
        y: winTop,
        width: Math.max(step, 1.5).toFixed(1),
        height: winH,
        class: "naut-ov-tl-hl",
      }, svg, doc);
    }

    if (h > 0) {
      svgEl("rect", {
        x: (x - barW / 2).toFixed(1),
        y: (base - h).toFixed(1),
        width: barW.toFixed(1),
        height: h.toFixed(1),
        class: "naut-ov-tl-bar" + (isFocus ? " is-focus" : "") + (d.has ? "" : " is-ghost"),
      }, svg, doc);
    }

    if (d.aiMin > 0) {
      const ah = 2 + Math.sqrt(d.aiMin / maxA) * aiScale;
      svgEl("rect", {
        x: (x - barW / 2).toFixed(1),
        y: base + 2,
        width: barW.toFixed(1),
        height: ah.toFixed(1),
        class: "naut-ov-tl-ai" + (isFocus ? " is-focus" : ""),
      }, svg, doc);
    }

    for (let k = 0; k < d.mainDone; k++) {
      const cy = base - h - 3.5 - k * 4;
      if (compact && cy < 2.5) break;
      svgEl("circle", {
        cx: x.toFixed(1),
        cy: Math.max(3, cy).toFixed(1),
        r: dotR.toFixed(1),
        class: "naut-ov-tl-maindot",
      }, svg, doc);
    }

    if (anomalies.has(i)) {
      svgEl("circle", { cx: x.toFixed(1), cy: 17, r: 2, class: "naut-ov-tl-anom" }, svg, doc);
    }
    if (!compact && meta.notes?.[d.date]) {
      svgEl("rect", { x: (x - 1.8).toFixed(1), y: 21, width: 3.6, height: 3.6, rx: 1, class: "naut-ov-tl-note" }, svg, doc);
    }

    if (d.cover !== "none") {
      svgEl("rect", {
        x: (i * step).toFixed(1),
        y: covY,
        width: Math.max(step - 0.3, 0.8).toFixed(1),
        height: 2.5,
        class: "naut-ov-tl-cov" + (d.cover === "seg" ? " is-seg" : " is-pt"),
      }, svg, doc);
    }

    const rt = !compact ? meta.ratings?.[d.date] : 0;
    if (rt) {
      svgEl("circle", {
        cx: x.toFixed(1),
        cy: H - 18,
        r: 1.8,
        opacity: (0.2 + 0.16 * rt).toFixed(2),
        class: "naut-ov-tl-rate",
      }, svg, doc);
    }

    if (d.date.endsWith("-01") && x - lastLabelX > 46 && Math.min(x, W - 34) - lastLabelX > 36) {
      const lx = Math.min(x, W - 34);
      lastLabelX = lx;
      const monKey = d.date.slice(0, 7);
      const isOn = activeMon === monKey;
      const g = svgEl("g", {
        class: "naut-ov-tl-mon hit" + (isOn ? " is-on" : ""),
        "data-mon": monKey,
      }, svg, doc);
      svgEl("rect", { x: (lx - 4).toFixed(1), y: H - 15, width: 42, height: 15, fill: "transparent" }, g, doc);
      const txt = svgEl("text", { x: lx.toFixed(1), y: H - 3 }, g, doc);
      txt.textContent = d.date.slice(2, 7).replace("-", "/");
      svgEl("line", {
        x1: (x - step / 2).toFixed(1),
        x2: (x - step / 2).toFixed(1),
        y1: base - 3,
        y2: base + 3,
        class: "naut-ov-tl-tick",
      }, svg, doc);
    }
  }

  // Experiment markers
  if (!compact && dayIdxMap) {
    (meta.exps || []).forEach((e, j) => {
      const i = dayIdxMap.get(e.date);
      if (i == null) return;
      const x = i * step + step / 2;
      svgEl("line", {
        x1: x.toFixed(1),
        x2: x.toFixed(1),
        y1: 13,
        y2: H - 15,
        class: "naut-ov-tl-exp-line",
      }, svg, doc);
      svgEl("path", {
        d: `M${x.toFixed(1)},20 L${(x - 4).toFixed(1)},13 L${(x + 4).toFixed(1)},13Z`,
        class: "naut-ov-tl-exp hit",
        "data-exp-idx": String(j),
        "data-tip": t("overview.tip_exp_tpl", { v0: e.text, v1: e.date }),
      }, svg, doc);
    });
  }

  // Left & right resize handles on active window
  const narrowWin = winW < 10;
  for (const [edge, ex] of [["start", winX], ["end", winX + winW]]) {
    const hitW = narrowWin ? 6 : 8;
    const hitX = narrowWin
      ? (edge === "start" ? Math.max(0, ex - hitW) : Math.min(W - hitW, ex))
      : Math.max(0, Math.min(W - hitW, ex - 4));
    const lineX = Math.max(1, Math.min(W - 1, ex));
    svgEl("rect", {
      x: hitX.toFixed(1),
      y: winTop,
      width: hitW,
      height: winH,
      class: "naut-ov-tl-edge-hit",
      "data-resize": edge,
    }, svg, doc);
    svgEl("line", {
      x1: lineX.toFixed(1),
      x2: lineX.toFixed(1),
      y1: winTop + 3,
      y2: winTop + winH - 3,
      class: "naut-ov-tl-edge",
    }, svg, doc);
  }

  // Focus vertical dashed line
  const fx = state.focus * step + step / 2;
  svgEl("line", {
    x1: fx.toFixed(1),
    x2: fx.toFixed(1),
    y1: winTop,
    y2: H - 14,
    class: "naut-ov-tl-cursor",
    "data-role": "cursor",
  }, svg, doc);

  // Update ghost watermark and range footers
  const focusDay = days[state.focus];
  if (els?.ghost && focusDay) {
    const dt = new Date(`${focusDay.date}T00:00:00`);
    const lang = t("overview.intl_locale");
    els.ghost.setText(new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" }).format(dt));
  }
  if (els?.start) els.start.setText(days[0].date);
  if (els?.end) els.end.setText(days[days.length - 1].date);
}

/**
 * Bind scrubbing, edge-resize, shift-brush, month-click, and hover tooltip handlers to the timeline SVG.
 */
export function bindTimelineInteractions(svg, state, callbacks, signal) {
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
      if (drag.mode === "slide") {
        drag.lastIdx = i;
        callbacks.onPickDay?.(i, { live: true });
      } else {
        const a = Math.min(drag.anchor, i);
        const b = Math.max(drag.anchor, i);
        drag.lastA = a;
        drag.lastB = b;
        callbacks.onResizeRange?.(a, b, { live: true });
        const days = state.model?.days || [];
        if (days[a] && days[b]) {
          callbacks.onShowTip?.(e, t("overview.range_span_tpl", { v0: days[a].date, v1: days[b].date, v2: b - a + 1 }));
        }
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
    if (d) callbacks.onShowTip?.(e, fmtShortDayTip(d));
  }, { signal });

  const stopDrag = () => {
    if (!drag) return;
    const cur = drag;
    drag = null;
    svg.classList?.remove?.("is-resizing");
    if (cur.mode === "slide") callbacks.onCommitPick?.(cur.lastIdx);
    else {
      callbacks.onCommitRange?.(cur.lastA, cur.lastB);
      callbacks.onHideTip?.();
    }
  };
  svg.addEventListener("pointerup", stopDrag, { signal });
  svg.addEventListener("pointercancel", stopDrag, { signal });
  svg.addEventListener("pointerleave", () => { if (!drag) callbacks.onHideTip?.(); }, { signal });
}
