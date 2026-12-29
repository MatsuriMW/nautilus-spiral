import * as OB from "obsidian";
import { PRO_SCOPES } from "../../core/license.js";
import { t } from "../../i18n/index.js";
import { computeCyclePeriod, computeWindowStats } from "../../core/overview.js";
import { anomaliesOf, computeCorrelations, computePhases, normalizeOverviewMeta } from "../../core/overview-analysis.js";
import { resolveHysteresisFocus } from "../../core/overview-range-hysteresis.js";
import { evaluateOverviewSearch } from "../../core/overview-search-distribution.js";
import { assessOverviewDefaultView } from "../../core/review-maturity.js";
import { mountOverviewDialExport } from "../export/chart-export.js";
import { createFloatingTip, mountVisualThemeButton, svgEl } from "../dom-helpers.js";
import { renderCompareView } from "./compare.js";
import { bindCycleInteractions, renderCycle } from "./cycle.js";
import { applyDialZoom, bindDialInteractions, renderDial, syncDial2dFocusOnly } from "./dial.js";
import { createDial3dController } from "./dial-3d.js";
import { mountOverviewSearchToolbar } from "./overview-search-toolbar.js";
import { createDialPlayback } from "./playback.js";
import { createOverviewStreamController } from "./stream.js";
import {
  RANGE_OPTIONS,
  renderOverviewFiltersAndLegend,
  renderOverviewHighlightBar,
  renderOverviewSubbar,
} from "./panel-controls.js";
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
import { bindTimelineInteractions, monthOfRange, mountRangeSelector, mountTimelineBox, renderTimeline, syncTimelineCursorOnly } from "./timeline.js";
import { createOverviewRenderScheduler } from "./timeline-range-controller.js";

/**
 * Mount the Multi-Day Overview workspace inside `container`.
 */
export function mountOverviewPanel(container, plugin, opts = {}) {
  plugin.checkProScope?.(PRO_SCOPES.OVERVIEW);
  const isStreamAllowed = () => plugin.checkProScope?.(PRO_SCOPES.OVERVIEW_STREAM)?.allowed !== false;
  const doc = container.ownerDocument;
  const ac = new AbortController();
  const { signal } = ac;

  const initN = Number(opts.initialN) >= 1 ? Math.max(1, Math.min(400, Math.round(Number(opts.initialN)))) : 30;
  let initialSyncDate = opts.initialEndDate || null;

  const state = {
    model: null,
    meta: normalizeOverviewMeta(),
    cfg: plugin.settings,
    phases: [],
    anomalies: new Map(),
    correlations: [],
    view: opts.initialView === "stream" && !isStreamAllowed() ? "dial" : (opts.initialView || "dial"),
    viewTouched: Boolean(opts.initialView),
    dial3d: false,
    cycle: "quarter",
    cmp: "prev",
    cmpExp: 0,
    cmpPhaseA: null,
    cmpPhaseB: null,
    cmpCtx: 0,
    N: initN,
    end: 0,
    focus: 0,
    filter: "all",
    win: null,
    lastWin: [14 * 60, 17 * 60],
    aiLine: true,
    aiProjFilter: null,
    unit: initN >= 90 ? "week" : "day",
    lite: true,
    full: false,
    streamSkin: "galaxy",
    streamFacet: opts.initialFacet || "projects",
    streamFacetTouched: Boolean(opts.initialFacet),
    streamBaseline: "wiggle",
    streamSmooth: 5,
    streamDrift: false,
    streamSolo: opts.initialSolo || null,
    allFind: false,
    findingsOpen: false,
    macroAsideOpen: false,
    legendOpen: false,
    dayExtraOpen: false,
    hl: null,
    hlLabel: "",
    hlRestore: null,
    searchQuery: "",
    searchResult: null,
    dayCollapsed: false,
    zoom: { k: 1, cx: 320, cy: 320 },
    loadingMore: false,
    loadedDays: 0,
    totalDays: 400,
    todayStr: plugin.today().format("YYYY-MM-DD"),
  };

  container.empty();
  const root = container.createDiv({ cls: "naut-ov-root is-lite" });

  const tip = createFloatingTip(doc, "naut-float-tip");
  const showTip = tip.show;
  const hideTip = tip.hide;

  // Primary controls bar (decoupled from dynamic search readout width so range controls stay anchored)
  const bar = root.createDiv({ cls: "naut-ov-bar" });
  const viewSeg = bar.createSpan({ cls: "naut-seg-ctrl" });
  const dialTabBtn = viewSeg.createEl("button", { text: t("overview.view_dial"), attr: { type: "button" } });
  const cycTabBtn = viewSeg.createEl("button", { text: t("overview.view_cycle"), attr: { type: "button" } });
  const streamTabBtn = viewSeg.createEl("button", { text: t("overview.view_stream"), attr: { type: "button" } });
  const cmpTabBtn = viewSeg.createEl("button", { text: t("overview.view_cmp"), attr: { type: "button" } });

  const liteBtn = bar.createEl("button", { cls: "naut-ov-toggle", text: t("overview.expand_adv"), attr: { type: "button" } });
  const asideToggleBtn = bar.createEl("button", { cls: "naut-ov-toggle is-hidden", text: t("overview.day_aside_toggle"), attr: { type: "button" } });
  bar.createSpan({ cls: "naut-ov-spacer" });

  const rangeSeg = bar.createSpan({ cls: "naut-seg-ctrl" });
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

  const refreshBtn = bar.createEl("button", { cls: "naut-mini-btn", text: t("reviewView.refresh"), attr: { type: "button" } });
  const planBtn = bar.createEl("button", { cls: "naut-mini-btn", text: t("overview.copy_ai_plan"), attr: { type: "button", title: t("overview.copy_ai_plan_tip") } });
  planBtn.onclick = (ev) => { plugin.openAiPlanMenu?.(ev); };

  // Query & active-range strip hugging the 400d timeline (steady row height; readout expands into open slack)
  const queryBar = root.createDiv({ cls: "naut-ov-querybar" });
  const searchToolbar = mountOverviewSearchToolbar({
    parent: queryBar,
    state,
    signal,
    onFastUpdate: () => renderSearchFast(),
    onMeshUpdate: () => renderSearchMesh(),
  });
  queryBar.createSpan({ cls: "naut-ov-spacer" });
  const loadBadge = queryBar.createSpan({ cls: "naut-ov-load-badge" });
  const rangeLabel = queryBar.createSpan({ cls: "naut-ov-range-lbl" });

  // Timeline
  const tl = mountTimelineBox(root, {
    doc, compact: false, hintText: t("overview.tl_hint_short"), helpTip: t("overview.tl_hint_full"),
    showTip, hideTip, signal, onResize: () => { if (state.model) renderTimeline(tl.svg, state, tl); },
  });
  const tlSvg = tl.svg;

  // Findings strip
  const findingsSec = root.createDiv({ cls: "naut-card naut-ov-findings" });

  // Main 2-column grid
  const mainGrid = root.createDiv({ cls: "naut-ov-main" });
  const stage = mainGrid.createDiv({ cls: "naut-card naut-ov-stage" });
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
    dialWrap, dialSvg, cycSvg, state, plugin, signal,
    onPickDay: (i) => pickDay(i, true), onShowTip: showTip, onHideTip: hideTip,
    onModeChange: () => renderAll(), render2d: () => renderDial(dialSvg, state, zoomLab), renderCycle2d: () => renderCycle(cycSvg, state),
  });
  const dialPlayback = createDialPlayback({ zoomBar, svg: dialSvg, dial3d, state, plugin, signal });
  mountOverviewDialExport({ zoomBar, dialWrap, dialSvg, cycSvg, dial3d, state, plugin, signal });
  mountVisualThemeButton({ parent: zoomBar, cls: "naut-ov-theme-btn", plugin, doc, signal });
  const streamWrap = stage.createDiv({ cls: "naut-ov-stream-wrap" });
  const streamCtrl = createOverviewStreamController({
    container: streamWrap,
    state,
    plugin,
    signal,
    onPickDay: (i) => {
      const needAside = !state.macroAsideOpen;
      state.macroAsideOpen = true;
      pickDay(i, true, { forceFull: needAside });
    },
    onToggleFull: () => { state.full = !state.full; renderAll(); },
  });
  const cmpWrap = stage.createDiv({ cls: "naut-ov-cmp-wrap" });

  const bigCount = stage.createDiv({ cls: "naut-ov-bigcount" });
  const caption = stage.createDiv({ cls: "naut-ov-caption" });
  const filtersEl = stage.createDiv({ cls: "naut-ov-filters" });
  const projBar = stage.createDiv({ cls: "naut-ov-proj-bar" });
  const legendEl = stage.createDiv({ cls: "naut-ov-legend" });

  // Right aside
  const aside = mainGrid.createDiv({ cls: "naut-ov-aside" });
  const dayCard = aside.createDiv({ cls: "naut-card" });
  const winCard = aside.createDiv({ cls: "naut-card is-hidden" });
  const corrCard = aside.createDiv({ cls: "naut-card naut-ov-adv" });
  const expCard = aside.createDiv({ cls: "naut-card naut-ov-adv" });
  const ctxCard = aside.createDiv({ cls: "naut-card naut-ov-adv" });
  const goalCard = aside.createDiv({ cls: "naut-card naut-ov-adv" });
  const suggsCard = aside.createDiv({ cls: "naut-card" });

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

  const evaluateCurrentSearch = () => {
    const days = state.model?.days || [];
    if (!days.length || !String(state.searchQuery || "").trim()) {
      state.searchResult = null;
      searchToolbar.syncReadout(null);
      return null;
    }
    const r0 = Math.max(0, state.end - state.N + 1);
    const cycleSlots = state.view === "cyc"
      ? (computeCyclePeriod(days, state.model.dayIdxMap, state.focus, state.cycle)?.slots || null)
      : null;
    const catalog = plugin?.agentDeck?.()?.agentCatalog?.() || null;
    state.searchResult = evaluateOverviewSearch(days, state.searchQuery, {
      catalog,
      rangeStart: r0,
      rangeEnd: state.end,
      cycleSlots,
    });
    searchToolbar.syncReadout(state.searchResult);
    return state.searchResult;
  };

  const syncRangeHeader = (days) => {
    const mon = monthOfRange(days, state.end, state.N);
    rangeCtrl.sync({ n: state.N, isMonth: Boolean(mon), maxDays: Math.max(days.length, state.totalDays || 400) });
    const r0 = Math.max(0, state.end - state.N + 1);
    const rDays = days.slice(r0, state.end + 1);
    if (!rDays.length) return { r0, rDays };
    rangeLabel.setText(mon
      ? t("overview.range_month_tpl", { v0: mon.slice(0, 4), v1: Number(mon.slice(5)), v2: rDays.length })
      : t("overview.range_span_tpl", { v0: rDays[0].date, v1: rDays[rDays.length - 1].date, v2: rDays.length }));
    return { r0, rDays };
  };

  const focusedDayCallbacks = {
    onStepDay: (delta) => pickDay(state.focus + delta, true),
    onToggleDayCollapse: () => { state.dayCollapsed = !state.dayCollapsed; renderAll(); },
    onToggleDayExtra: (open) => { state.dayExtraOpen = Boolean(open); },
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
  };

  const renderSearchFast = () => {
    const days = state.model?.days || [];
    if (!days.length) return;
    evaluateCurrentSearch();
    renderTimeline(tlSvg, state, tl);
    renderFocusedDay(dayCard, state, plugin, focusedDayCallbacks);
    if (state.view === "stream") {
      const r0 = Math.max(0, state.end - state.N + 1);
      streamCtrl.render(days.slice(r0, state.end + 1), r0);
    } else if (state.view === "cmp") {
      renderAll();
    } else if (!state.dial3d) {
      dial3d.render(zoomLab);
    }
  };

  const renderSearchMesh = () => {
    const days = state.model?.days || [];
    if (!days.length) return;
    if ((state.view === "dial" || state.view === "cyc") && state.dial3d) {
      dial3d.render(zoomLab);
    }
  };

  const renderLiveFrame = ({ rangeMoved }) => {
    const days = state.model?.days || [];
    if (!days.length) return;
    if (!rangeMoved) {
      if (!syncTimelineCursorOnly(tlSvg, state, tl)) renderTimeline(tlSvg, state, tl);
      if (state.view === "dial") {
        if (state.dial3d) dial3d.scheduleDraw(false);
        else if (!syncDial2dFocusOnly(dialSvg, state)) renderDial(dialSvg, state, zoomLab);
      } else if (state.view === "cyc") {
        if (state.dial3d) dial3d.scheduleDraw(false);
        else renderCycle(cycSvg, state);
      } else if (state.view === "stream") {
        streamCtrl.drawOverlayOnly();
      }
      renderFocusedDay(dayCard, state, plugin, focusedDayCallbacks);
      return;
    }
    if (state.searchQuery) evaluateCurrentSearch();
    const { r0, rDays } = syncRangeHeader(days);
    renderTimeline(tlSvg, state, tl);
    if (state.view === "dial" || state.view === "cyc") {
      dial3d.renderLive(zoomLab);
    } else if (state.view === "stream") {
      streamCtrl.render(rDays, r0);
    }
    renderFocusedDay(dayCard, state, plugin, focusedDayCallbacks);
  };

  const renderScheduler = createOverviewRenderScheduler({
    win: doc.defaultView || globalThis,
    signal,
    onLiveFrame: renderLiveFrame,
    onCommitFrame: () => {
      dial3d.markDirty();
      renderAll();
    },
  });

  const renderStatusState = () => {
    loadBadge.setText(state.loadingMore ? t("overview.loading_history_tpl", { v0: state.loadedDays, v1: state.totalDays }) : "");
    loadBadge.style.display = state.loadingMore ? "" : "none";
  };

  const renderHighlightBar = () => renderOverviewHighlightBar({ hlBar, state, onRenderAll: renderAll });

  const renderSubbar = () => renderOverviewSubbar({
    subbar, state, dial3d, streamCtrl, onPickDay: (idx) => pickDay(idx, true), onRenderAll: renderAll,
  });

  const renderFiltersAndLegend = (cyclePeriod) => renderOverviewFiltersAndLegend({
    filtersEl, projBar, legendEl, bigCount, caption, doc, state, cyclePeriod, onRenderAll: renderAll,
  });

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
    if (state.view === "stream" && !isStreamAllowed()) state.view = "dial";
    state.focus = Math.max(0, Math.min(days.length - 1, state.focus));
    state.end = Math.max(0, Math.min(days.length - 1, state.end));

    recomputeAnalytics();
    evaluateCurrentSearch();

    root.classList.toggle("is-lite", state.lite);
    liteBtn.classList.toggle("is-on", !state.lite);
    liteBtn.setText(state.lite ? t("overview.expand_adv") : t("overview.collapse_adv"));

    dialTabBtn.classList.toggle("is-on", state.view === "dial");
    cycTabBtn.classList.toggle("is-on", state.view === "cyc");
    streamTabBtn.classList.toggle("is-on", state.view === "stream");
    cmpTabBtn.classList.toggle("is-on", state.view === "cmp");

    const isMacro = state.view === "stream" || state.view === "cmp";
    asideToggleBtn.classList.toggle("is-hidden", !isMacro);
    asideToggleBtn.classList.toggle("is-on", state.macroAsideOpen);
    mainGrid.classList.toggle("is-full", state.full);
    mainGrid.classList.toggle("is-macro-wide", isMacro && !state.macroAsideOpen && !state.full);
    dialWrap.style.display = (state.view === "cmp" || state.view === "stream") ? "none" : "";
    dialWrap.classList.toggle("is-cyc", state.view === "cyc");
    dialSvg.style.display = state.view === "dial" ? "" : "none";
    cycSvg.style.display = state.view === "cyc" ? "" : "none";
    streamWrap.style.display = state.view === "stream" ? "" : "none";
    cmpWrap.style.display = state.view === "cmp" ? "" : "none";

    const { r0, rDays } = syncRangeHeader(days);

    renderStatusState();
    renderHighlightBar();
    renderTimeline(tlSvg, state, tl);
    renderFindingsSection(findingsSec, state, plugin, {
      onToggleAllFind: () => { state.allFind = !state.allFind; renderAll(); },
      onToggleFindingsOpen: () => { state.findingsOpen = !state.findingsOpen; renderAll(); },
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
    if (state.view === "dial" || state.view === "cyc") {
      streamCtrl.pause();
      cyclePeriod = dial3d.render(zoomLab);
    } else if (state.view === "stream") {
      dial3d.pause();
      streamCtrl.render(rDays, r0);
    } else {
      dial3d.pause();
      streamCtrl.pause();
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

    renderFocusedDay(dayCard, state, plugin, focusedDayCallbacks);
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

  const pickDay = (idx, _keepRangeIfInside = true, { live = false, forceFull = false } = {}) => {
    const days = state.model?.days || [];
    if (!days.length) return;
    const prevFocus = state.focus;
    const prevCycleStart = state.view === "cyc"
      ? computeCyclePeriod(days, state.model?.dayIdxMap, prevFocus, state.cycle)?.startStr
      : null;
    const next = resolveHysteresisFocus({
      nextFocus: idx,
      prevFocus,
      end: state.end,
      N: state.N,
      totalDays: days.length,
    });
    state.focus = next.focus;
    state.end = next.end;
    const cycleChanged = state.view === "cyc"
      && prevCycleStart !== computeCyclePeriod(days, state.model?.dayIdxMap, state.focus, state.cycle)?.startStr;
    if (live) {
      renderScheduler.scheduleLive({ rangeMoved: next.rangeMoved || cycleChanged });
    } else if (!next.rangeMoved && !cycleChanged && !forceFull && state.view !== "cmp") {
      renderLiveFrame({ rangeMoved: false });
    } else {
      renderAll();
    }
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

  dialTabBtn.onclick = () => { state.viewTouched = true; state.view = "dial"; renderAll(); };
  cycTabBtn.onclick = () => { state.viewTouched = true; state.view = "cyc"; renderAll(); };
  let switchingStream = false;
  streamTabBtn.onclick = async () => {
    state.viewTouched = true;
    if (state.view === "stream" || switchingStream) return;
    switchingStream = true;
    try {
      const gate = plugin.requireProFeature
        ? await plugin.requireProFeature(PRO_SCOPES.OVERVIEW_STREAM, { onChanged: () => renderAll() })
        : { allowed: isStreamAllowed() };
      if (signal.aborted || !gate.allowed) return;
      state.view = "stream";
      renderAll();
    } finally {
      switchingStream = false;
    }
  };
  cmpTabBtn.onclick = () => { state.viewTouched = true; state.view = "cmp"; renderAll(); };
  liteBtn.onclick = () => { state.lite = !state.lite; renderAll(); };
  asideToggleBtn.onclick = () => { state.macroAsideOpen = !state.macroAsideOpen; renderAll(); };
  zInBtn.onclick = () => zoomBy(1.4);
  zOutBtn.onclick = () => zoomBy(1 / 1.4);
  zResetBtn.onclick = () => (state.dial3d ? dial3d.resetCamera(zoomLab) : zoomBy(1 / state.zoom.k));
  zFullBtn.onclick = () => { state.full = !state.full; renderAll(); };

  bindTimelineInteractions(tlSvg, state, {
    onPickDay: (i, opts) => pickDay(i, true, { live: Boolean(opts?.live) }),
    onScrubFocus: (i, opts) => pickDay(i, true, { live: Boolean(opts?.live) }),
    onCommitPick: () => renderScheduler.commit(),
    onSlideWindow: ({ a, b, focus }, opts) => {
      state.end = b;
      state.focus = focus;
      state.N = Math.max(1, b - a + 1);
      if (opts?.live) renderScheduler.scheduleLive({ rangeMoved: true });
      else renderAll();
    },
    onCommitWindow: ({ a, b, focus }) => {
      state.end = b;
      state.focus = focus;
      state.N = Math.max(1, b - a + 1);
      renderScheduler.commit();
    },
    onResizeRange: (a, b, opts) => {
      state.end = b;
      state.focus = b;
      state.N = Math.max(1, b - a + 1);
      state.unit = state.N >= 90 ? "week" : "day";
      if (opts?.live) renderScheduler.scheduleLive({ rangeMoved: true });
      else renderAll();
    },
    onCommitRange: (a, b) => {
      state.end = b;
      state.focus = b;
      state.N = Math.max(1, b - a + 1);
      state.unit = state.N >= 90 ? "week" : "day";
      renderScheduler.commit();
    },
    onSelectMonth: (ymKey) => {
      const days = state.model?.days || [];
      const idxs = days.filter((d) => d.date.startsWith(ymKey)).map((d) => d.i);
      if (!idxs.length) return;
      if (state.view !== "stream") state.view = "dial";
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
      if (state.view !== "stream") state.view = "dial";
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
    else if (state.view === "stream" && e.key === "Escape" && state.streamSolo) { state.streamSolo = null; renderAll(); }
    else if (state.view === "dial" || (state.view === "cyc" && state.dial3d)) {
      if (e.key === "+" || e.key === "=") zoomBy(1.4);
      else if (e.key === "-") zoomBy(1 / 1.4);
      else if (e.key === "0") { if (state.dial3d) dial3d.resetCamera(zoomLab); else zoomBy(1 / state.zoom.k); }
    }
  }, { signal });

  const applyDefaultView = (m) => {
    if (!state.viewTouched && assessOverviewDefaultView(m?.days || [], { streamAllowed: isStreamAllowed() }).defaultView === "stream") state.view = "stream";
  };
  const applyLoadedModel = (res, prevFocusDate, prevEndDate) => {
    state.model = res.model;
    state.loadedDays = res.loadedDays;
    state.totalDays = res.totalDays;
    state.loadingMore = res.done === undefined ? res.loadingMore : !res.done;
    const last = Math.max(0, res.model.days.length - 1);
    const seedDate = prevEndDate || initialSyncDate;
    const seedFocus = prevFocusDate || initialSyncDate;
    initialSyncDate = null;
    state.focus = seedFocus && res.model.dayIdxMap.has(seedFocus) ? res.model.dayIdxMap.get(seedFocus) : last;
    state.end = seedDate && res.model.dayIdxMap.has(seedDate) ? res.model.dayIdxMap.get(seedDate) : last;
    applyDefaultView(res.model);
    renderAll();
  };
  if (opts.initialModelRes?.model) {
    if (opts.initialModelRes.meta) state.meta = opts.initialModelRes.meta;
    applyLoadedModel(opts.initialModelRes, opts.initialEndDate || null, opts.initialEndDate || null);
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
          applyLoadedModel(upd, state.model?.days?.[state.focus]?.date || null, state.model?.days?.[state.end]?.date || null);
        },
      }),
    ]);
    if (signal.aborted) return;
    if (!forceRefresh && res?.model && res.model === state.model && !res.loadingMore && !state.loadingMore && state.meta === meta) {
      return;
    }
    state.meta = meta;
    applyLoadedModel(res, prevFocusDate, prevEndDate);
  };

  refreshBtn.onclick = () => {
    plugin.invalidateReviewCaches?.();
    startLoad(true).catch(() => {});
  };
  startLoad(false).catch((e) => console.error("[nautilus-spiral] overview load failed", e));

  return {
    destroy() { renderScheduler.cancel(); searchToolbar.destroy(); dialPlayback.stop(); dial3d.destroy(); streamCtrl.destroy(); ac.abort(); tip.destroy(); },
    refresh() { return startLoad(false); },
    repaint() { if (state.model) renderAll(); },
    getSelection() {
      const days = state.model?.days || [];
      return { endDate: days[state.end]?.date || null, N: state.N, monthKey: monthOfRange(days, state.end, state.N) };
    },
    getHistory() {
      return state.model
        ? { model: state.model, meta: state.meta, loadedDays: state.loadedDays, totalDays: state.totalDays, loadingMore: state.loadingMore }
        : null;
    },
  };
}
