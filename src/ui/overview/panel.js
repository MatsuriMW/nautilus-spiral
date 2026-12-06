import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { OVERVIEW_KINDS, computeCyclePeriod, computeWindowStats } from "../../core/overview.js";
import { anomaliesOf, computeCorrelations, computePhases, normalizeOverviewMeta } from "../../core/overview-analysis.js";
import { addDaysYmd } from "../../core/time.js";
import { clearHostTimeout, setHostTimeout } from "../../host/capabilities.js";
import { svgEl } from "../dom-helpers.js";
import { renderCompareView } from "./compare.js";
import { bindCycleInteractions, renderCycle } from "./cycle.js";
import { applyDialZoom, bindDialInteractions, renderDial } from "./dial.js";
import { renderAiProjectBar } from "./ai-projects.js";
import { createDial3dController } from "./dial-3d.js";
import { createDialPlayback } from "./playback.js";
import {
  openPhaseRenameModal,
  renderCorrCard,
  renderCtxCard,
  renderExpCard,
  renderFindingsSection,
  renderGoalCard,
  renderSuggestionsCard,
} from "./insights.js";
import { renderFocusedDay, renderWindowCard } from "./inspector.js";
import { bindTimelineInteractions, monthOfRange, mountRangeSelector, renderTimeline } from "./timeline.js";

const CYCLE_MODES = [
  { id: "week", labelKey: "overview.cycle_week" },
  { id: "month", labelKey: "overview.cycle_month" },
  { id: "quarter", labelKey: "overview.cycle_quarter" },
  { id: "year", labelKey: "overview.cycle_year" },
];

const RANGE_OPTIONS = [
  { n: 7, labelKey: "overview.range_7" },
  { n: 30, labelKey: "overview.range_30" },
  { n: 60, labelKey: "overview.range_60" },
];

function appendLegendGlyph(parent, doc, kind) {
  const svg = svgEl("svg", { width: "12", height: "12", viewBox: "0 0 12 12", class: "naut-ov-glyph" }, parent, doc);
  if (kind === "main") {
    svgEl("circle", { cx: 6, cy: 6, r: 4, fill: OVERVIEW_KINDS[0].color }, svg, doc);
  } else if (kind === "done") {
    svgEl("circle", { cx: 6, cy: 6, r: 3.5, fill: "var(--naut-kw-done)" }, svg, doc);
  } else if (kind === "ai") {
    svgEl("path", { d: "M3,2L10,6L3,10Z", fill: "var(--naut-ai)" }, svg, doc);
  } else {
    svgEl("line", { x1: 0, y1: 6, x2: 12, y2: 6, stroke: kind.color, "stroke-width": "3" }, svg, doc);
  }
}

function drawLegendIcon(svg, doc, kind) {
  if (kind === "start") {
    svgEl("line", { x1: 0, y1: 6, x2: 12, y2: 6, stroke: "var(--naut-text-muted)", "stroke-width": 1.2 }, svg, doc);
    svgEl("line", { x1: 6, y1: 1, x2: 6, y2: 11, stroke: "var(--naut-text)", "stroke-width": 2, "stroke-linecap": "round" }, svg, doc);
  } else if (kind === "end") {
    svgEl("line", { x1: 0, y1: 6, x2: 12, y2: 6, stroke: "var(--naut-text-muted)", "stroke-width": 1.2, "stroke-dasharray": "4 2" }, svg, doc);
    svgEl("line", { x1: 6, y1: 1, x2: 6, y2: 11, stroke: "var(--naut-text)", "stroke-opacity": 0.45, "stroke-width": 2, "stroke-linecap": "round" }, svg, doc);
  } else if (kind === "petal") {
    svgEl("line", { x1: 1, y1: 11, x2: 1, y2: 2, stroke: "var(--naut-task)", "stroke-opacity": 0.45, "stroke-width": 3 }, svg, doc);
    svgEl("line", { x1: 6, y1: 11, x2: 6, y2: 5, stroke: "var(--naut-task)", "stroke-opacity": 0.45, "stroke-width": 3 }, svg, doc);
    svgEl("line", { x1: 11, y1: 11, x2: 11, y2: 7, stroke: "var(--naut-task)", "stroke-width": 3 }, svg, doc);
  } else if (kind === "gravity") {
    svgEl("circle", { cx: 6.8, cy: 5.2, r: 3.8, fill: "var(--naut-task)", "fill-opacity": 0.08, stroke: "var(--naut-task)", "stroke-opacity": 0.45, "stroke-width": 1 }, svg, doc);
    svgEl("circle", { cx: 9.5, cy: 2.5, r: 1.3, fill: "var(--naut-task)", opacity: 0.75 }, svg, doc);
  } else if (kind === "anom") {
    svgEl("circle", { cx: 6, cy: 6, r: 3, fill: "var(--naut-orange)", opacity: 0.78 }, svg, doc);
  } else if (kind === "frag") {
    svgEl("line", { x1: 0, y1: 6, x2: 12, y2: 6, stroke: "var(--naut-text-faint)", "stroke-dasharray": "1.5 1.8" }, svg, doc);
  } else if (kind === "inferred") {
    svgEl("line", { x1: 6, y1: 1, x2: 6, y2: 11, stroke: "var(--naut-text)", "stroke-width": 2, "stroke-dasharray": "1 2", opacity: 0.5 }, svg, doc);
  } else if (kind === "note") {
    const txt = svgEl("text", { x: 6, y: 10, "font-size": 10, "text-anchor": "middle", fill: "var(--naut-text-muted)" }, svg, doc);
    txt.textContent = "✎";
  } else if (kind === "nudge") {
    svgEl("path", { d: "M6,9 L3,4 L9,4Z", fill: "var(--naut-text-faint)" }, svg, doc);
  } else if (kind === "ds") {
    svgEl("line", { x1: 0, y1: 6, x2: 12, y2: 6, stroke: "var(--naut-text-faint)", "stroke-dasharray": "2 2" }, svg, doc);
  } else if (kind === "win") {
    svgEl("rect", { x: 0, y: 2, width: 12, height: 8, fill: "var(--naut-task)", "fill-opacity": 0.25, stroke: "var(--naut-task)" }, svg, doc);
  } else if (kind === "main") {
    svgEl("circle", { cx: 6, cy: 6, r: 4, fill: OVERVIEW_KINDS[0].color }, svg, doc);
  } else if (kind === "hatch") {
    svgEl("rect", { x: 1, y: 1, width: 10, height: 10, fill: "none", stroke: "var(--naut-text-faint)", "stroke-dasharray": "2 2" }, svg, doc);
  } else if (kind === "aiStack") {
    svgEl("rect", { x: 2, y: 6, width: 8, height: 4, rx: 1, fill: "var(--naut-kw-done)" }, svg, doc);
    svgEl("rect", { x: 2, y: 2, width: 8, height: 4, rx: 1, fill: "var(--naut-ai)" }, svg, doc);
  } else if (kind === "focus") {
    svgEl("rect", { x: 0, y: 2, width: 12, height: 8, fill: "var(--naut-text)", "fill-opacity": 0.08 }, svg, doc);
    svgEl("line", { x1: 0, y1: 2, x2: 12, y2: 2, stroke: "var(--naut-text-muted)", "stroke-opacity": 0.65, "stroke-width": 1 }, svg, doc);
    svgEl("line", { x1: 0, y1: 10, x2: 12, y2: 10, stroke: "var(--naut-text-muted)", "stroke-opacity": 0.65, "stroke-width": 1 }, svg, doc);
  }
}

/**
 * Mount the Multi-Day Overview workspace inside `container`.
 */
export function mountOverviewPanel(container, plugin) {
  plugin.checkProScope?.("overview");
  const doc = container.ownerDocument;
  const ac = new AbortController();
  const { signal } = ac;

  const state = {
    model: null,
    meta: normalizeOverviewMeta(),
    cfg: plugin.settings,
    phases: [],
    anomalies: new Map(),
    correlations: [],
    view: "dial",
    dial3d: false,
    cycle: "quarter",
    cmp: "prev",
    cmpExp: 0,
    cmpPhaseA: null,
    cmpPhaseB: null,
    cmpCtx: 0,
    N: 30,
    end: 0,
    focus: 0,
    filter: "all",
    win: null,
    lastWin: [14 * 60, 17 * 60],
    aiLine: true,
    aiProjFilter: null,
    unit: "day",
    lite: true,
    full: false,
    allFind: false,
    hl: null,
    hlLabel: "",
    hlRestore: null,
    dayCollapsed: false,
    zoom: { k: 1, cx: 320, cy: 320 },
    loadingMore: false,
    loadedDays: 0,
    totalDays: 400,
    todayStr: plugin.today().format("YYYY-MM-DD"),
  };

  container.empty();
  const root = container.createDiv({ cls: "naut-ov-root is-lite" });

  const tipEl = doc.createElement("div");
  tipEl.className = "naut-ov-tip";
  tipEl.style.display = "none";
  doc.body.appendChild(tipEl);

  const showTip = (ev, text) => {
    if (!text) return;
    tipEl.textContent = text;
    tipEl.style.display = "block";
    const winW = doc.defaultView?.innerWidth || 1000;
    const x = Math.min(ev.clientX + 14, Math.max(8, winW - 330));
    tipEl.style.left = `${x}px`;
    tipEl.style.top = `${ev.clientY + 12}px`;
  };
  const hideTip = () => { tipEl.style.display = "none"; };

  // Toolbar
  const bar = root.createDiv({ cls: "naut-ov-bar" });
  const rangeLabel = bar.createSpan({ cls: "naut-ov-range-lbl" });
  const loadBadge = bar.createSpan({ cls: "naut-ov-load-badge" });
  bar.createSpan({ cls: "naut-ov-spacer" });

  const viewSeg = bar.createSpan({ cls: "naut-ov-seg" });
  const dialTabBtn = viewSeg.createEl("button", { text: t("overview.view_dial"), attr: { type: "button" } });
  const cycTabBtn = viewSeg.createEl("button", { text: t("overview.view_cycle"), attr: { type: "button" } });
  const cmpTabBtn = viewSeg.createEl("button", { text: t("overview.view_cmp"), attr: { type: "button" } });

  const liteBtn = bar.createEl("button", { cls: "naut-ov-toggle", text: t("overview.expand_adv"), attr: { type: "button" } });

  const rangeSeg = bar.createSpan({ cls: "naut-ov-seg" });
  const rangeCtrl = mountRangeSelector(rangeSeg, {
    presets: RANGE_OPTIONS,
    onSelect: (n) => {
      state.N = n;
      state.unit = n >= 90 ? "week" : "day";
      const days = state.model?.days || [];
      if (days.length && state.focus < state.end - state.N + 1) state.focus = state.end;
      renderAll();
    },
  });

  const refreshBtn = bar.createEl("button", { cls: "naut-ov-mini-btn", text: t("reviewView.refresh"), attr: { type: "button" } });
  const planBtn = bar.createEl("button", { cls: "naut-ov-mini-btn", text: t("overview.copy_ai_plan"), attr: { type: "button", title: t("overview.copy_ai_plan_tip") } });
  planBtn.onclick = (ev) => { plugin.openAiPlanMenu?.(ev); };

  // Timeline
  const tlWrap = root.createDiv({ cls: "naut-ov-tl-wrap" });
  const tlGhost = tlWrap.createDiv({ cls: "naut-ov-tl-ghost" });
  const tlSvg = svgEl("svg", { class: "naut-ov-tl-svg" }, tlWrap, doc);
  const tlFoot = root.createDiv({ cls: "naut-ov-tl-foot" });
  const tlStart = tlFoot.createSpan();
  tlFoot.createSpan({ cls: "naut-ov-tl-hint", text: t("overview.tl_hint_short") });
  const tlHelp = tlFoot.createSpan({
    cls: "naut-ov-tl-help hit",
    text: "?",
    attr: { "data-tip": t("overview.tl_hint_full") },
  });
  tlHelp.addEventListener("pointermove", (e) => showTip(e, tlHelp.dataset.tip), { signal });
  tlHelp.addEventListener("pointerleave", hideTip, { signal });
  const tlEnd = tlFoot.createSpan();

  // Findings strip
  const findingsSec = root.createDiv({ cls: "naut-ov-card naut-ov-findings" });

  // Main 2-column grid
  const mainGrid = root.createDiv({ cls: "naut-ov-main" });
  const stage = mainGrid.createDiv({ cls: "naut-ov-card naut-ov-stage" });
  const subbar = stage.createDiv({ cls: "naut-ov-subbar" });
  const hlBar = stage.createDiv({ cls: "naut-ov-hl-bar" });

  const dialWrap = stage.createDiv({ cls: "naut-ov-dial-wrap" });
  const zoomBar = dialWrap.createDiv({ cls: "naut-ov-zoombar" });
  const zOutBtn = zoomBar.createEl("button", { text: "−", attr: { type: "button", title: t("overview.zoom_out") } });
  const zoomLab = zoomBar.createSpan({ text: "100%" });
  const zInBtn = zoomBar.createEl("button", { text: "+", attr: { type: "button", title: t("overview.zoom_in") } });
  const zResetBtn = zoomBar.createEl("button", { text: "1:1", attr: { type: "button", title: t("overview.zoom_reset") } });
  const zFullBtn = zoomBar.createEl("button", { text: "⤢", attr: { type: "button", title: t("overview.zoom_full") } });

  const dialSvg = svgEl("svg", { viewBox: "0 0 640 640", class: "naut-ov-dial-svg" }, dialWrap, doc);
  const cycSvg = svgEl("svg", { viewBox: "0 0 640 640", class: "naut-ov-cyc-svg" }, dialWrap, doc);
  const dial3d = createDial3dController({
    dialWrap, dialSvg, cycSvg, state, signal,
    onPickDay: (i) => pickDay(i, true), onShowTip: showTip, onHideTip: hideTip,
    onModeChange: () => renderAll(), render2d: () => renderDial(dialSvg, state, zoomLab), renderCycle2d: () => renderCycle(cycSvg, state),
  });
  const dialPlayback = createDialPlayback({ zoomBar, svg: dialSvg, dial3d, state, plugin, signal });
  const cmpWrap = stage.createDiv({ cls: "naut-ov-cmp-wrap" });

  const bigCount = stage.createDiv({ cls: "naut-ov-bigcount" });
  const caption = stage.createDiv({ cls: "naut-ov-caption" });
  const filtersEl = stage.createDiv({ cls: "naut-ov-filters" });
  const projBar = stage.createDiv({ cls: "naut-ov-proj-bar" });
  const legendEl = stage.createDiv({ cls: "naut-ov-legend" });

  // Right aside
  const aside = mainGrid.createDiv({ cls: "naut-ov-aside" });
  const dayCard = aside.createDiv({ cls: "naut-ov-card" });
  const winCard = aside.createDiv({ cls: "naut-ov-card is-hidden" });
  const corrCard = aside.createDiv({ cls: "naut-ov-card naut-ov-adv" });
  const expCard = aside.createDiv({ cls: "naut-ov-card naut-ov-adv" });
  const ctxCard = aside.createDiv({ cls: "naut-ov-card naut-ov-adv" });
  const goalCard = aside.createDiv({ cls: "naut-ov-card naut-ov-adv" });
  const suggsCard = aside.createDiv({ cls: "naut-ov-card" });

  const persistMeta = () => {
    plugin.saveOverviewMeta?.(state.meta).catch(() => {});
  };

  const recomputeAnalytics = () => {
    const days = state.model?.days || [];
    if (!days.length) return;
    const rDays = days.slice(Math.max(0, state.end - state.N + 1), state.end + 1);
    state.phases = computePhases(days, state.meta.phases);
    state.anomalies = anomaliesOf(rDays, state.todayStr);
    state.correlations = computeCorrelations(days, state.meta.ratings);
  };

  const renderStatusState = () => {
    loadBadge.setText(state.loadingMore ? t("overview.loading_history_tpl", { v0: state.loadedDays, v1: state.totalDays }) : "");
    loadBadge.style.display = state.loadingMore ? "" : "none";
  };

  const renderHighlightBar = () => {
    hlBar.empty();
    if (!state.hl) return;
    hlBar.createSpan({ text: t("overview.hl_bar_tpl", { v0: state.hlLabel, v1: state.hl.size }) });
    const clrBtn = hlBar.createEl("button", { cls: "naut-ov-mini-btn", text: t("overview.hl_clear"), attr: { type: "button" } });
    clrBtn.onclick = () => {
      state.hl = null;
      state.hlLabel = "";
      state.hlRestore = null;
      renderAll();
    };
    if (state.hlRestore) {
      const rstBtn = hlBar.createEl("button", { cls: "naut-ov-mini-btn", text: t("overview.hl_restore"), attr: { type: "button" } });
      rstBtn.onclick = () => {
        const r = state.hlRestore;
        state.hl = null;
        state.hlLabel = "";
        state.hlRestore = null;
        state.end = r.end;
        state.N = r.N;
        state.unit = r.unit;
        state.view = r.view;
        renderAll();
      };
    }
  };

  const renderSubbar = () => {
    subbar.empty();
    const days = state.model?.days || [];
    if (state.view === "cmp") {
      subbar.style.display = "none";
      return;
    }
    subbar.style.display = "";
    if (state.view === "dial") {
      dial3d.mountToggle(subbar);
      const unitSeg = subbar.createSpan({ cls: "naut-ov-seg" });
      unitSeg.createSpan({ cls: "naut-ov-seg-lab", text: t("overview.ring_equals") });
      for (const [id, key] of [["day", "overview.unit_day"], ["week", "overview.unit_week"]]) {
        const b = unitSeg.createEl("button", {
          cls: state.unit === id ? "is-on" : "",
          text: t(key),
          attr: { type: "button" },
        });
        b.onclick = () => { state.unit = id; renderAll(); };
      }
      const winBtn = subbar.createEl("button", {
        cls: "naut-ov-toggle" + (state.win ? " is-on" : ""),
        text: `${state.win ? "◉" : "○"} ${t("overview.time_window")}`,
        attr: { type: "button" },
      });
      winBtn.onclick = () => { state.win = state.win ? null : state.lastWin; renderAll(); };
    } else if (days.length) {
      dial3d.mountToggle(subbar);
      const cycSeg = subbar.createSpan({ cls: "naut-ov-seg" });
      cycSeg.createSpan({ cls: "naut-ov-seg-lab", text: t("overview.two_turns_equals") });
      for (const cm of CYCLE_MODES) {
        const b = cycSeg.createEl("button", {
          cls: state.cycle === cm.id ? "is-on" : "",
          text: t(cm.labelKey),
          attr: { type: "button" },
        });
        b.onclick = () => { state.cycle = cm.id; renderAll(); };
      }
      const P0 = computeCyclePeriod(days, state.model.dayIdxMap, state.focus, state.cycle);
      if (P0) {
        const navSeg = subbar.createSpan({ cls: "naut-ov-seg" });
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
        prevP.onclick = () => { const idx = state.model.dayIdxMap.get(prevDate); if (idx != null) pickDay(idx, true); };
        nextP.onclick = () => { const idx = state.model.dayIdxMap.get(nextDate); if (idx != null) pickDay(idx, true); };
      }
    }

    const aiBtn = subbar.createEl("button", {
      cls: "naut-ov-toggle" + (state.aiLine ? " is-on" : ""),
      text: `${state.aiLine ? "◉" : "○"} ${t("overview.show_ai_line")}`,
      attr: { type: "button" },
    });
    aiBtn.onclick = () => { state.aiLine = !state.aiLine; renderAll(); };
  };

  const renderFiltersAndLegend = (cyclePeriod) => {
    filtersEl.empty();
    legendEl.empty();
    if (state.view === "cmp") {
      filtersEl.style.display = "none";
      projBar.style.display = "none";
      legendEl.style.display = "none";
      bigCount.style.display = "none";
      caption.style.display = "";
      caption.setText(t("overview.caption_cmp"));
      return;
    }
    filtersEl.style.display = "";
    legendEl.style.display = "";
    bigCount.style.display = "";
    caption.style.display = state.dial3d ? "none" : "";

    const days = (state.model?.days || []).slice(Math.max(0, state.end - state.N + 1), state.end + 1);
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
    allBtn.onclick = () => { state.filter = "all"; state.aiLine = true; renderAll(); };

    for (const k of OVERVIEW_KINDS) {
      const b = filtersEl.createEl("button", {
        cls: state.filter === k.id ? "is-on" : "",
        attr: { type: "button" },
      });
      appendLegendGlyph(b, doc, k.glyph === "line" ? k : k.glyph);
      b.appendText(` ${t(k.labelKey)}`);
      b.createEl("sup", { text: String(cnt[k.id] || 0) });
      b.onclick = () => { state.filter = k.id; renderAll(); };
    }
    renderAiProjectBar(projBar, days, state, renderAll);

    const recCount = days.filter((d) => d.humanMin || d.doneN).length;
    if (state.view === "dial") {
      if (state.dial3d) caption.setText("");
      else caption.setText(t(state.unit === "day" ? "overview.caption_dial_day" : "overview.caption_dial_week"));
      if (state.win) {
        const w = computeWindowStats(state.win, days);
        bigCount.setText(t("overview.bigcount_win_tpl", { v0: w.act, v1: w.days }));
      } else {
        bigCount.setText(t("overview.bigcount_rec_tpl", { v0: recCount, v1: days.length }));
      }
      const itemKeys = state.dial3d
        ? [
          ["overview.legend_start_3d", "start"], ["overview.legend_ai_stack", "aiStack"],
          ["overview.legend_petal", "petal"], ["overview.legend_anom", "anom"],
          ["overview.legend_ds", "ds"], [state.win ? "overview.legend_win_3d" : "overview.legend_win_off", "win"],
        ]
        : [
          ["overview.legend_start", "start"], ["overview.legend_end", "end"], ["overview.legend_petal", "petal"],
          ["overview.legend_gravity", "gravity"], ["overview.legend_anom", "anom"], ["overview.legend_frag", "frag"],
          ["overview.legend_inferred", "inferred"], ["overview.legend_note", "note"], ["overview.legend_nudge", "nudge"],
          ["overview.legend_ds", "ds"], [state.win ? "overview.legend_win_drag" : "overview.legend_win_off", "win"],
        ];
      for (const [key, kind] of itemKeys) {
        const sp = legendEl.createSpan({ cls: "naut-ov-leg-item" });
        const g = svgEl("svg", { width: "12", height: "12", viewBox: "0 0 12 12" }, sp, doc);
        drawLegendIcon(g, doc, kind);
        sp.appendText(t(key));
      }
    } else {
      const slots = cyclePeriod?.slots || [];
      const cycRec = slots.filter((x) => x.d && (x.d.humanMin || x.d.doneN)).length;
      bigCount.setText(t("overview.bigcount_rec_tpl", { v0: cycRec, v1: slots.length }));
      const cycName = t(CYCLE_MODES.find((c) => c.id === state.cycle)?.labelKey || "overview.cycle_week");
      if (state.dial3d) caption.setText("");
      else caption.setText(t(state.cycle === "week" ? "overview.caption_cyc_week_tpl" : "overview.caption_cyc_coarse_tpl", { v0: cycName }));
      for (const [label, kind] of [
        [t("overview.kind_main"), "main"],
        [t("overview.legend_missing"), "hatch"],
        [t("overview.selected_day"), "focus"],
      ]) {
        const sp = legendEl.createSpan({ cls: "naut-ov-leg-item" });
        const g = svgEl("svg", { width: "12", height: "12", viewBox: "0 0 12 12" }, sp, doc);
        drawLegendIcon(g, doc, kind);
        sp.appendText(label);
      }
    }
  };

  const applyHighlight = (dayIndices, label) => {
    state.hlRestore = { end: state.end, N: state.N, unit: state.unit, view: state.view };
    state.hl = new Set(dayIndices);
    state.hlLabel = label;
    if (dayIndices.length) {
      const last = Math.max(...dayIndices);
      const first = Math.min(...dayIndices);
      state.end = last;
      const span = Math.max(1, last - first + 1);
      state.N = [7, 30, 60].find((n) => n >= span) || Math.min(state.totalDays || 400, span);
      state.unit = state.N >= 90 ? "week" : "day";
      state.view = "dial";
    }
    renderAll();
  };

  const renderAll = () => {
    dialPlayback.stop();
    const days = state.model?.days || [];
    if (!days.length) return;
    state.focus = Math.max(0, Math.min(days.length - 1, state.focus));
    state.end = Math.max(0, Math.min(days.length - 1, state.end));

    recomputeAnalytics();

    root.classList.toggle("is-lite", state.lite);
    liteBtn.classList.toggle("is-on", !state.lite);
    liteBtn.setText(state.lite ? t("overview.expand_adv") : t("overview.collapse_adv"));

    dialTabBtn.classList.toggle("is-on", state.view === "dial");
    cycTabBtn.classList.toggle("is-on", state.view === "cyc");
    cmpTabBtn.classList.toggle("is-on", state.view === "cmp");
    const mon = monthOfRange(days, state.end, state.N);
    rangeCtrl.sync({ n: state.N, isMonth: Boolean(mon), maxDays: Math.max(days.length, state.totalDays || 400) });

    mainGrid.classList.toggle("is-full", state.full);
    dialWrap.style.display = state.view === "cmp" ? "none" : "";
    dialWrap.classList.toggle("is-cyc", state.view === "cyc");
    dialSvg.style.display = state.view === "dial" ? "" : "none";
    cycSvg.style.display = state.view === "cyc" ? "" : "none";
    cmpWrap.style.display = state.view === "cmp" ? "" : "none";

    const rDays = days.slice(Math.max(0, state.end - state.N + 1), state.end + 1);
    rangeLabel.setText(mon
      ? t("overview.range_month_tpl", { v0: mon.slice(0, 4), v1: Number(mon.slice(5)), v2: rDays.length })
      : t("overview.range_span_tpl", { v0: rDays[0].date, v1: rDays[rDays.length - 1].date, v2: rDays.length }));

    renderStatusState();
    renderHighlightBar();
    renderTimeline(tlSvg, state, { ghost: tlGhost, start: tlStart, end: tlEnd });
    renderFindingsSection(findingsSec, state, plugin, {
      onToggleAllFind: () => { state.allFind = !state.allFind; renderAll(); },
      onFindingAction: (action) => {
        if (action.kind === "focus") { pickDay(action.idx, true); state.view = "dial"; renderAll(); }
        else if (action.kind === "comparePhase") {
          state.view = "cmp";
          state.cmp = "phase";
          state.cmpPhaseA = action.phaseAIdx;
          state.cmpPhaseB = action.phaseBIdx;
          state.focus = action.focusIdx;
          state.end = Math.max(state.end, action.focusIdx);
          renderAll();
        } else if (action.kind === "highlight") {
          applyHighlight(action.days, action.label);
        }
      },
    });
    renderSubbar();

    let cyclePeriod = null;
    if (state.view === "dial" || state.view === "cyc") cyclePeriod = dial3d.render(zoomLab);
    else {
      dial3d.pause();
      renderCompareView(cmpWrap, state, plugin, {
        onSetCmpMode: (m) => { state.cmp = m; renderAll(); },
        onSetCmpPhases: (a, b) => { state.cmpPhaseA = a; state.cmpPhaseB = b; renderAll(); },
        onSetCmpExp: (idx) => { state.cmpExp = idx; renderAll(); },
        onSetCmpCtx: (idx) => { state.cmpCtx = idx; renderAll(); },
        onShowTip: showTip,
        onHideTip: hideTip,
      });
    }
    renderFiltersAndLegend(cyclePeriod);

    renderFocusedDay(dayCard, state, plugin, {
      onStepDay: (delta) => pickDay(state.focus + delta, true),
      onToggleDayCollapse: () => { state.dayCollapsed = !state.dayCollapsed; renderAll(); },
      onSetRating: (dateStr, n) => {
        if (n) state.meta.ratings[dateStr] = n;
        else delete state.meta.ratings[dateStr];
        persistMeta();
        renderAll();
      },
      onSetNote: (dateStr, val) => {
        if (val) state.meta.notes[dateStr] = val;
        else delete state.meta.notes[dateStr];
        persistMeta();
        renderAll();
      },
    });
    renderWindowCard(winCard, state);
    renderCorrCard(corrCard, state, { onHighlight: applyHighlight });
    renderExpCard(expCard, state, {
      onAddExp: (date, text) => {
        state.meta.exps.push({ date, text });
        state.meta.exps.sort((a, b) => a.date.localeCompare(b.date));
        persistMeta();
        renderAll();
      },
      onDeleteExp: (j) => {
        state.meta.exps.splice(j, 1);
        if (state.cmpExp >= state.meta.exps.length) state.cmpExp = Math.max(0, state.meta.exps.length - 1);
        persistMeta();
        renderAll();
      },
      onCompareExp: (j) => { state.view = "cmp"; state.cmp = "exp"; state.cmpExp = j; renderAll(); },
    });
    renderCtxCard(ctxCard, state, {
      onAddCtx: (from, to, label) => {
        state.meta.ctx.push({ from, to, label });
        persistMeta();
        renderAll();
      },
      onDeleteCtx: (j) => {
        state.meta.ctx.splice(j, 1);
        if (state.cmpCtx >= state.meta.ctx.length) state.cmpCtx = Math.max(0, state.meta.ctx.length - 1);
        persistMeta();
        renderAll();
      },
      onCompareCtx: (j) => { state.view = "cmp"; state.cmp = "ctx"; state.cmpCtx = j; renderAll(); },
    });
    renderGoalCard(goalCard, state, {
      onSetGoal: (key, val) => {
        if (val) state.meta.goals[key] = val;
        else delete state.meta.goals[key];
        persistMeta();
        renderAll();
      },
    });
    renderSuggestionsCard(suggsCard, state, plugin, {
      onShowWindow: (win) => { state.win = state.lastWin = win; state.view = "dial"; renderAll(); },
      onApplyNudge: (nudgeStr) => {
        plugin.settings.mainNudge = nudgeStr;
        plugin.saveSoon?.();
        state.model.nudges = nudgeStr.split(/[,，]\s*/).filter(Boolean).map((s) => {
          const [h, m] = s.split(":").map(Number);
          return Number.isFinite(h) ? (h * 60 + (m || 0)) % 1440 : null;
        }).filter((v) => v != null);
        new OB.Notice(t("overview.nudge_applied_tpl", { v0: nudgeStr }));
        renderAll();
      },
      onAddExp: (date, text) => {
        state.meta.exps.push({ date, text });
        state.meta.exps.sort((a, b) => a.date.localeCompare(b.date));
        persistMeta();
        new OB.Notice(t("overview.exp_recorded"));
        renderAll();
      },
      onFilterAi: () => { state.filter = "ai"; state.view = "dial"; renderAll(); },
    });
  };

  const pickDay = (idx, keepRangeIfInside = false) => {
    const days = state.model?.days || [];
    if (!days.length) return;
    state.focus = Math.max(0, Math.min(days.length - 1, idx));
    if (keepRangeIfInside) {
      if (state.focus > state.end) state.end = state.focus;
      if (state.focus < state.end - state.N + 1) state.end = state.focus + state.N - 1;
    } else {
      state.end = state.focus;
    }
    renderAll();
  };

  const zoomBy = (factor, at = null) => {
    if (state.dial3d) { dial3d.zoomBy(factor, zoomLab); return; }
    const z = state.zoom;
    const nk = Math.min(6, Math.max(1, z.k * factor));
    if (at) {
      z.cx = at[0] + ((z.cx - at[0]) * z.k) / nk;
      z.cy = at[1] + ((z.cy - at[1]) * z.k) / nk;
    }
    z.k = nk;
    if (nk === 1) { z.cx = 320; z.cy = 320; }
    applyDialZoom(dialSvg, state, zoomLab);
  };

  dialTabBtn.onclick = () => { state.view = "dial"; renderAll(); };
  cycTabBtn.onclick = () => { state.view = "cyc"; renderAll(); };
  cmpTabBtn.onclick = () => { state.view = "cmp"; renderAll(); };
  liteBtn.onclick = () => { state.lite = !state.lite; renderAll(); };
  zInBtn.onclick = () => zoomBy(1.4);
  zOutBtn.onclick = () => zoomBy(1 / 1.4);
  zResetBtn.onclick = () => (state.dial3d ? dial3d.resetCamera(zoomLab) : zoomBy(1 / state.zoom.k));
  zFullBtn.onclick = () => { state.full = !state.full; renderAll(); };

  bindTimelineInteractions(tlSvg, state, {
    onPickDay: (i) => { if (i !== state.focus || i !== state.end) pickDay(i, false); },
    onSelectMonth: (ymKey) => {
      const days = state.model?.days || [];
      const idxs = days.filter((d) => d.date.startsWith(ymKey)).map((d) => d.i);
      if (!idxs.length) return;
      state.view = "dial";
      state.unit = "day";
      state.N = idxs.length;
      state.end = idxs[idxs.length - 1];
      state.focus = idxs[idxs.length - 1];
      hideTip();
      renderAll();
    },
    onSelectPhase: (phaseKey) => {
      const phase = state.phases.find((p) => p.key === phaseKey);
      if (!phase) return;
      state.view = "dial";
      state.end = phase.b;
      state.focus = phase.b;
      state.N = Math.max(1, phase.b - phase.a + 1);
      state.unit = state.N >= 90 ? "week" : "day";
      hideTip();
      renderAll();
    },
    onRenamePhase: (phaseKey) => {
      const phase = state.phases.find((p) => p.key === phaseKey);
      if (!phase) return;
      openPhaseRenameModal(plugin.app, phase, state.model?.days || [], (name) => {
        if (name) state.meta.phases[phaseKey] = name;
        else delete state.meta.phases[phaseKey];
        persistMeta();
        renderAll();
      });
    },
    onOpenExp: (expIdx) => {
      state.view = "cmp";
      state.cmp = "exp";
      state.cmpExp = expIdx;
      hideTip();
      renderAll();
    },
    onShowTip: showTip,
    onHideTip: hideTip,
  }, signal);

  bindDialInteractions(dialSvg, state, {
    onPickDay: (i) => pickDay(i, true),
    onZoomBy: zoomBy,
    onPan: () => applyDialZoom(dialSvg, state, zoomLab),
    onWindowLiveChange: () => {
      renderWindowCard(winCard, state);
      const days = (state.model?.days || []).slice(Math.max(0, state.end - state.N + 1), state.end + 1);
      if (state.win) {
        const w = computeWindowStats(state.win, days);
        bigCount.setText(t("overview.bigcount_win_tpl", { v0: w.act, v1: w.days }));
      }
    },
    onShowTip: showTip,
    onHideTip: hideTip,
  }, signal);

  bindCycleInteractions(cycSvg, {
    onPickDay: (i) => pickDay(i, true),
    onShowTip: showTip,
    onHideTip: hideTip,
  }, signal);

  doc.addEventListener("keydown", (e) => {
    if (!root.isConnected || e.target?.closest?.("input, textarea, select")) return;
    if (e.key === "ArrowLeft") pickDay(state.focus - 1, true);
    else if (e.key === "ArrowRight") pickDay(state.focus + 1, true);
    else if (state.view === "dial" || (state.view === "cyc" && state.dial3d)) {
      if (e.key === "+" || e.key === "=") zoomBy(1.4);
      else if (e.key === "-") zoomBy(1 / 1.4);
      else if (e.key === "0") { if (state.dial3d) dial3d.resetCamera(zoomLab); else zoomBy(1 / state.zoom.k); }
    }
  }, { signal });

  let resizeTimer = null;
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => {
      if (signal.aborted || !state.model) return;
      if (resizeTimer) clearHostTimeout(resizeTimer);
      resizeTimer = setHostTimeout(() => {
        if (!signal.aborted && state.model) renderTimeline(tlSvg, state, { ghost: tlGhost, start: tlStart, end: tlEnd });
      }, 60);
    });
    ro.observe(tlWrap);
    signal.addEventListener("abort", () => ro.disconnect(), { once: true });
  }

  const startLoad = async (forceRefresh = false) => {
    const prevFocusDate = state.model?.days?.[state.focus]?.date || null;
    const prevEndDate = state.model?.days?.[state.end]?.date || null;
    const [meta, res] = await Promise.all([
      plugin.loadOverviewMeta ? plugin.loadOverviewMeta() : Promise.resolve(normalizeOverviewMeta()),
      plugin.loadOverview({
        totalDays: 400,
        initialDays: 90,
        forceRefresh,
        signal,
        onUpdate: (upd) => {
          if (signal.aborted) return;
          const curFocusDate = state.model?.days?.[state.focus]?.date || null;
          const curEndDate = state.model?.days?.[state.end]?.date || null;
          state.model = upd.model;
          state.loadedDays = upd.loadedDays;
          state.totalDays = upd.totalDays;
          state.loadingMore = !upd.done;
          const last = Math.max(0, upd.model.days.length - 1);
          state.focus = curFocusDate && upd.model.dayIdxMap.has(curFocusDate) ? upd.model.dayIdxMap.get(curFocusDate) : last;
          state.end = curEndDate && upd.model.dayIdxMap.has(curEndDate) ? upd.model.dayIdxMap.get(curEndDate) : last;
          renderAll();
        },
      }),
    ]);
    if (signal.aborted) return;
    state.meta = meta;
    state.model = res.model;
    state.loadedDays = res.loadedDays;
    state.totalDays = res.totalDays;
    state.loadingMore = res.loadingMore;
    const last = Math.max(0, res.model.days.length - 1);
    state.focus = prevFocusDate && res.model.dayIdxMap.has(prevFocusDate) ? res.model.dayIdxMap.get(prevFocusDate) : last;
    state.end = prevEndDate && res.model.dayIdxMap.has(prevEndDate) ? res.model.dayIdxMap.get(prevEndDate) : last;
    renderAll();
  };

  refreshBtn.onclick = () => { startLoad(true).catch(() => {}); };
  startLoad(false).catch((e) => console.error("[nautilus-spiral] overview load failed", e));

  return {
    destroy() {
      dialPlayback.stop();
      dial3d.destroy();
      ac.abort();
      if (resizeTimer) clearHostTimeout(resizeTimer);
      tipEl.remove();
    },
    refresh() {
      return startLoad(false);
    },
  };
}
