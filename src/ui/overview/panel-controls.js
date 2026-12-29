import { t } from "../../i18n/index.js";
import { OVERVIEW_KINDS, computeCyclePeriod, computeWindowStats } from "../../core/overview.js";
import { addDaysYmd } from "../../core/time.js";
import { appendLegendGlyph, renderAiProjectBar, renderOverviewLegendPopover } from "./ai-projects.js";

export const CYCLE_MODES = [
  { id: "week", labelKey: "overview.cycle_week" },
  { id: "month", labelKey: "overview.cycle_month" },
  { id: "quarter", labelKey: "overview.cycle_quarter" },
  { id: "year", labelKey: "overview.cycle_year" },
];

export const RANGE_OPTIONS = [
  { n: 7, labelKey: "overview.range_7" },
  { n: 30, labelKey: "overview.range_30" },
  { n: 60, labelKey: "overview.range_60" },
];

/**
 * Render the highlight banner shown when Overview is filtered to correlated/flagged days.
 */
export function renderOverviewHighlightBar({ hlBar, state, onRenderAll }) {
  hlBar.empty();
  if (!state.hl) return;
  hlBar.createSpan({ text: t("overview.hl_bar_tpl", { v0: state.hlLabel, v1: state.hl.size }) });
  const clrBtn = hlBar.createEl("button", { cls: "naut-mini-btn", text: t("overview.hl_clear"), attr: { type: "button" } });
  clrBtn.onclick = () => {
    state.hl = null;
    state.hlLabel = "";
    state.hlRestore = null;
    onRenderAll();
  };
  if (state.hlRestore) {
    const rstBtn = hlBar.createEl("button", { cls: "naut-mini-btn", text: t("overview.hl_restore"), attr: { type: "button" } });
    rstBtn.onclick = () => {
      const r = state.hlRestore;
      state.hl = null;
      state.hlLabel = "";
      state.hlRestore = null;
      state.end = r.end;
      state.N = r.N;
      state.unit = r.unit;
      state.view = r.view;
      onRenderAll();
    };
  }
}

/**
 * Render the Overview stage sub-toolbar (2D/2.5D toggle, unit/cycle switches, period nav, AI line).
 */
export function renderOverviewSubbar({ subbar, state, dial3d, streamCtrl, onPickDay, onRenderAll }) {
  subbar.empty();
  const days = state.model?.days || [];
  if (state.view === "cmp") {
    subbar.style.display = "none";
    return;
  }
  subbar.style.display = "";
  if (state.view === "stream") {
    streamCtrl.mountSubbar(subbar);
    return;
  }
  if (state.view === "dial") {
    dial3d.mountToggle(subbar);
    const unitSeg = subbar.createSpan({ cls: "naut-seg-ctrl" });
    unitSeg.createSpan({ cls: "naut-seg-ctrl-lab", text: t("overview.ring_equals") });
    for (const [id, key] of [["day", "overview.unit_day"], ["week", "overview.unit_week"]]) {
      const b = unitSeg.createEl("button", {
        cls: state.unit === id ? "is-on" : "",
        text: t(key),
        attr: { type: "button" },
      });
      b.onclick = () => { state.unit = id; onRenderAll(); };
    }
    const winBtn = subbar.createEl("button", {
      cls: "naut-ov-toggle" + (state.win ? " is-on" : ""),
      text: `${state.win ? "◉" : "○"} ${t("overview.time_window")}`,
      attr: { type: "button" },
    });
    winBtn.onclick = () => { state.win = state.win ? null : state.lastWin; onRenderAll(); };
  } else if (days.length) {
    dial3d.mountToggle(subbar);
    const cycSeg = subbar.createSpan({ cls: "naut-seg-ctrl" });
    cycSeg.createSpan({ cls: "naut-seg-ctrl-lab", text: t("overview.two_turns_equals") });
    for (const cm of CYCLE_MODES) {
      const b = cycSeg.createEl("button", {
        cls: state.cycle === cm.id ? "is-on" : "",
        text: t(cm.labelKey),
        attr: { type: "button" },
      });
      b.onclick = () => { state.cycle = cm.id; onRenderAll(); };
    }
    const P0 = computeCyclePeriod(days, state.model.dayIdxMap, state.focus, state.cycle);
    if (P0) {
      const navSeg = subbar.createSpan({ cls: "naut-seg-ctrl" });
      const prevDate = addDaysYmd(P0.startStr, -1);
      const nextDate = addDaysYmd(P0.endStr, 1);
      const prevP = navSeg.createEl("button", { text: "‹", attr: { type: "button" } });
      prevP.disabled = !state.model.dayIdxMap.has(prevDate);
      navSeg.createSpan({
        cls: "naut-ov-period-lbl",
        text: `${P0.title}${P0.sub && state.cycle !== "week" ? ` ${P0.sub}` : ""}`,
      });
      const nextP = navSeg.createEl("button", { text: "›", attr: { type: "button" } });
      nextP.disabled = !state.model.dayIdxMap.has(nextDate);
      prevP.onclick = () => { const idx = state.model.dayIdxMap.get(prevDate); if (idx != null) onPickDay(idx); };
      nextP.onclick = () => { const idx = state.model.dayIdxMap.get(nextDate); if (idx != null) onPickDay(idx); };
    }
  }

  const aiBtn = subbar.createEl("button", {
    cls: "naut-ov-toggle" + (state.aiLine ? " is-on" : ""),
    text: `${state.aiLine ? "◉" : "○"} ${t("overview.show_ai_line")}`,
    attr: { type: "button" },
  });
  aiBtn.onclick = () => { state.aiLine = !state.aiLine; onRenderAll(); };
}

/**
 * Render filter pills, AI project bar, KPI headline, caption, and legend popover below the Overview stage.
 */
export function renderOverviewFiltersAndLegend({ filtersEl, projBar, legendEl, bigCount, caption, doc, state, cyclePeriod, onRenderAll }) {
  filtersEl.empty();
  legendEl.empty();
  if (state.view === "cmp" || state.view === "stream") {
    filtersEl.style.display = "none";
    projBar.style.display = "none";
    legendEl.style.display = "none";
    bigCount.style.display = "none";
    caption.style.display = "";
    caption.setText(t(state.view === "stream" ? "overview.caption_stream" : "overview.caption_cmp"));
    return;
  }
  const showFilters = state.view === "dial" || (state.view === "cyc" && state.cycle === "week");
  filtersEl.style.display = showFilters ? "" : "none";
  legendEl.style.display = "";
  bigCount.style.display = "";
  caption.style.display = state.dial3d ? "none" : "";

  const days = (state.model?.days || []).slice(Math.max(0, state.end - state.N + 1), state.end + 1);
  if (showFilters) {
    const cnt = {};
    for (const k of OVERVIEW_KINDS) cnt[k.id] = 0;
    for (const d of days) {
      for (const s of d.segs) cnt[s.k] = (cnt[s.k] || 0) + 1;
      cnt.ai += d.ai.length + d.aiTasks.length + d.aiPts.length;
      cnt.done += d.pts.length;
      cnt.main += d.pts.filter((p) => p.k === "mainDone").length;
    }
    const humanTotal = days.reduce((n, d) => n + d.segs.length + d.pts.length, 0);

    const allBtn = filtersEl.createEl("button", {
      cls: state.filter === "all" ? "is-on" : "",
      attr: { type: "button" },
    });
    allBtn.appendText(t("overview.filter_all"));
    allBtn.createEl("sup", { text: String(humanTotal + cnt.ai) });
    allBtn.onclick = () => { state.filter = "all"; state.aiLine = true; onRenderAll(); };

    for (const k of OVERVIEW_KINDS) {
      const b = filtersEl.createEl("button", {
        cls: state.filter === k.id ? "is-on" : "",
        attr: { type: "button" },
      });
      appendLegendGlyph(b, doc, k.glyph === "line" ? k : k.glyph);
      b.appendText(` ${t(k.labelKey)}`);
      b.createEl("sup", { text: String(cnt[k.id] || 0) });
      b.onclick = () => { state.filter = k.id; onRenderAll(); };
    }
  }
  renderAiProjectBar(projBar, days, state, onRenderAll);

  const recCount = days.filter((d) => d.humanMin || d.doneN).length;
  let legendKeys;
  if (state.view === "dial") {
    caption.setText(state.dial3d ? "" : t(state.unit === "day" ? "overview.caption_dial_day" : "overview.caption_dial_week"));
    if (state.win) {
      const w = computeWindowStats(state.win, days);
      bigCount.setText(t("overview.bigcount_win_tpl", { v0: w.act, v1: w.days }));
    } else {
      bigCount.setText(t("overview.bigcount_rec_tpl", { v0: recCount, v1: days.length }));
    }
    legendKeys = state.dial3d
      ? [["overview.legend_start_3d", "start"], ["overview.legend_ai_stack", "aiStack"], ["overview.legend_petal", "petal"], ["overview.legend_anom", "anom"], ["overview.legend_ds", "ds"], [state.win ? "overview.legend_win_3d" : "overview.legend_win_off", "win"]]
      : [["overview.legend_start", "start"], ["overview.legend_end", "end"], ["overview.legend_petal", "petal"], ["overview.legend_gravity", "gravity"], ["overview.legend_anom", "anom"], ["overview.legend_frag", "frag"], ["overview.legend_inferred", "inferred"], ["overview.legend_note", "note"], ["overview.legend_nudge", "nudge"], ["overview.legend_ds", "ds"], [state.win ? "overview.legend_win_drag" : "overview.legend_win_off", "win"]];
  } else {
    const slots = cyclePeriod?.slots || [];
    const cycRec = slots.filter((x) => x.d && (x.d.humanMin || x.d.doneN)).length;
    bigCount.setText(t("overview.bigcount_rec_tpl", { v0: cycRec, v1: slots.length }));
    const cycName = t(CYCLE_MODES.find((c) => c.id === state.cycle)?.labelKey || "overview.cycle_week");
    caption.setText(state.dial3d ? "" : t(state.cycle === "week" ? "overview.caption_cyc_week_tpl" : "overview.caption_cyc_coarse_tpl", { v0: cycName }));
    legendKeys = state.cycle === "week"
      ? [["overview.kind_main", "main"], ["overview.legend_missing", "hatch"], ["overview.selected_day", "focus"]]
      : [["overview.kind_main", "main"], ["overview.legend_event_ticks", "eventTicks"], ["overview.legend_missing", "hatch"], ["overview.selected_day", "focus"]];
  }
  renderOverviewLegendPopover(legendEl, doc, {
    items: legendKeys.map(([key, kind]) => [t(key), kind]),
    open: state.legendOpen,
    onToggle: () => { state.legendOpen = !state.legendOpen; onRenderAll(); },
  });
}
