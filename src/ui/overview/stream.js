import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import {
  STREAM_BASELINES,
  STREAM_FACETS,
  STREAM_SKINS,
  buildStreamGeometry,
  chooseDefaultStreamFacet,
  dayIndexFromStreamX,
  seriesKeyAtStreamPoint,
} from "../../core/overview-stream.js";
import { dur } from "../../core/time.js";
import { clearHostTimeout, setHostTimeout } from "../../host/capabilities.js";
import { CANVAS_25D_MAX_DPR, observeDprChange } from "../canvas-25d-primitives.js";
import {
  exportStreamPng,
  readStreamInkPalette,
  renderStreamOverlay,
  renderStreamStaticBuffer,
} from "./stream-render.js";

const FACET_LABEL_KEYS = {
  projects: "overview.stream_facet_projects",
  models: "overview.stream_facet_models",
  agents: "overview.stream_facet_agents",
  energy: "overview.stream_facet_energy",
};

const BASELINE_LABEL_KEYS = {
  wiggle: "overview.stream_base_wiggle",
  percent: "overview.stream_base_percent",
  stacked: "overview.stream_base_stacked",
};

const SKIN_LABEL_KEYS = {
  galaxy: "overview.stream_skin_galaxy",
  ink: "overview.stream_skin_ink",
};

const fmtStreamVal = (val, unit) => (unit === "tok" ? fmtTok(val) : dur(Math.round(val)));

/**
 * Controller for the Overview Streamgraph view (`星流 Galaxy` default + `壳纹 Ink` toggle).
 */
export function createOverviewStreamController({ container, state, plugin, signal, onPickDay, onToggleFull }) {
  const doc = container.ownerDocument;
  const win = doc.defaultView || globalThis;

  const readoutEl = container.createDiv({ cls: "naut-ov-stream-readout" });
  const boxEl = container.createDiv({ cls: "naut-ov-stream-box is-galaxy" });
  const canvas = doc.createElement("canvas");
  canvas.className = "naut-ov-stream-canvas";
  boxEl.appendChild(canvas);
  const emptyEl = boxEl.createDiv({ cls: "naut-ov-stream-empty is-hidden" });
  const legendEl = container.createDiv({ cls: "naut-ov-stream-legend" });

  const offscreen = doc.createElement("canvas");
  let curDays = [];
  let curRangeStart = 0;
  let curGeom = null;
  let curPal = null;
  let hoverIdx = -1;
  let hoverSeriesKey = null;
  let hoverLegendKey = null;
  let rafId = 0;
  let resizeTimer = null;
  let themeTimer = null;
  let smoothLabelEl = null;
  let lastDriftMs = 0;

  const isReducedMotion = () => Boolean(win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  const refreshPalette = () => {
    curPal = readStreamInkPalette(win, boxEl);
    return curPal;
  };

  const stopDrift = () => {
    if (rafId && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(rafId);
    rafId = 0;
    lastDriftMs = 0;
  };

  const focusKey = () => hoverLegendKey || hoverSeriesKey || state.streamSolo || null;

  const drawOverlay = () => {
    if (!curGeom || !curPal || !canvas.width || !canvas.height) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(CANVAS_25D_MAX_DPR, win.devicePixelRatio || 1);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(offscreen, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const focusDayIdx = state.focus - curRangeStart;
    renderStreamOverlay({
      ctx,
      geom: curGeom,
      skin: state.streamSkin,
      pal: curPal,
      hoverIdx,
      focusDayIdx: focusDayIdx >= 0 && focusDayIdx < curDays.length ? focusDayIdx : -1,
      hoverSeriesKey: hoverSeriesKey || hoverLegendKey,
    });
  };

  const paintStatic = (driftPhase = 0) => {
    if (!curGeom) return;
    if (!curPal) refreshPalette();
    const dpr = Math.min(CANVAS_25D_MAX_DPR, win.devicePixelRatio || 1);
    const pxW = Math.max(1, Math.round(curGeom.W * dpr));
    const pxH = Math.max(1, Math.round(curGeom.H * dpr));
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    if (offscreen.width !== pxW || offscreen.height !== pxH) {
      offscreen.width = pxW;
      offscreen.height = pxH;
    }
    const octx = offscreen.getContext("2d");
    if (!octx) return;
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderStreamStaticBuffer({
      ctx: octx,
      geom: curGeom,
      skin: state.streamSkin,
      pal: curPal,
      focusKey: focusKey(),
      driftPhase,
    });
    drawOverlay();
  };

  const renderReadout = () => {
    readoutEl.empty();
    const idx = hoverIdx >= 0 && hoverIdx < curDays.length ? hoverIdx : (state.focus - curRangeStart);
    const day = idx >= 0 && idx < curDays.length ? curDays[idx] : null;
    if (!day || !curGeom) {
      readoutEl.createSpan({ cls: "naut-ov-stream-readout-hint", text: t("overview.stream_readout_hint") });
      return;
    }
    const wdNames = t("overview.weekdays_short").split("|");
    const wd = wdNames[day.wd] || "";
    readoutEl.createSpan({ cls: "naut-ov-stream-readout-date", text: `${day.date} ${wd}`.trim() });

    const rows = (curGeom.series || [])
      .map((s) => ({ ...s, v: s.raw[idx] || 0 }))
      .filter((s) => s.v > 0)
      .sort((a, b) => b.v - a.v);

    if (!rows.length) {
      readoutEl.createSpan({ cls: "naut-ov-stream-readout-hint", text: t("overview.stream_readout_empty") });
      return;
    }
    const dayTotal = rows.reduce((a, b) => a + b.v, 0) || 1;
    readoutEl.createSpan({
      cls: "naut-ov-stream-readout-total",
      text: t("overview.stream_readout_total_tpl", { v0: fmtStreamVal(dayTotal, curGeom.unit) }),
    });

    const isGalaxy = state.streamSkin !== "ink";
    const itemsWrap = readoutEl.createSpan({ cls: "naut-ov-stream-readout-items" });
    for (const r of rows.slice(0, 4)) {
      const item = itemsWrap.createSpan({ cls: "naut-ov-stream-readout-item" });
      const dot = item.createSpan({ cls: "naut-ov-proj-dot" });
      dot.style.setProperty("--naut-proj-chip-col", isGalaxy ? r.galaxyColor : `var(${r.tokenVar}, var(--naut-proj-other))`);
      item.createSpan({ text: `${r.label} ${fmtStreamVal(r.v, curGeom.unit)} (${Math.round((r.v / dayTotal) * 100)}%)` });
    }
  };

  const renderLegend = () => {
    legendEl.empty();
    const series = curGeom?.series || [];
    if (!series.length) {
      legendEl.style.display = "none";
      return;
    }
    legendEl.style.display = "";
    const grand = curGeom.totalSum || 1;
    const isGalaxy = state.streamSkin !== "ink";

    for (const s of [...series].sort((a, b) => b.total - a.total)) {
      const pct = Math.round((s.total / grand) * 100);
      const isSolo = state.streamSolo === s.key;
      const isDim = state.streamSolo != null && !isSolo;
      const chip = legendEl.createEl("button", {
        cls: `naut-ov-proj-chip${isSolo ? " is-on" : ""}${isDim ? " is-dim" : ""}`,
        attr: { type: "button", title: `${s.label} · ${fmtStreamVal(s.total, curGeom.unit)} (${pct}%)` },
      });
      const dot = chip.createSpan({ cls: "naut-ov-proj-dot" });
      dot.style.setProperty("--naut-proj-chip-col", isGalaxy ? s.galaxyColor : `var(${s.tokenVar}, var(--naut-proj-other))`);
      chip.createSpan({ text: s.label });
      chip.createSpan({ cls: "naut-ov-proj-dur", text: `${fmtStreamVal(s.total, curGeom.unit)} · ${pct}%` });
      chip.onclick = () => {
        state.streamSolo = state.streamSolo === s.key ? null : s.key;
        renderLegend();
        paintStatic();
      };
      chip.onpointerenter = () => {
        hoverLegendKey = s.key;
        paintStatic();
      };
      chip.onpointerleave = () => {
        hoverLegendKey = null;
        paintStatic();
      };
    }
  };

  const renderEmptyState = () => {
    emptyEl.empty();
    const hasData = Boolean(curGeom?.layers?.length);
    emptyEl.classList.toggle("is-hidden", hasData);
    if (hasData) return;

    const facetName = t(FACET_LABEL_KEYS[state.streamFacet] || "overview.stream_facet_projects");
    emptyEl.createDiv({
      cls: "naut-ov-stream-empty-msg",
      text: t("overview.stream_empty_title_tpl", { v0: facetName }),
    });
    const fallbackFacet = chooseDefaultStreamFacet(curDays);
    if (fallbackFacet !== state.streamFacet) {
      const btn = emptyEl.createEl("button", {
        cls: "naut-ov-mini-btn",
        text: t("overview.stream_empty_switch_tpl", { v0: t(FACET_LABEL_KEYS[fallbackFacet]) }),
        attr: { type: "button" },
      });
      btn.onclick = () => {
        state.streamFacet = fallbackFacet;
        state.streamFacetTouched = true;
        state.streamSolo = null;
        mountSubbarOnly();
        render(curDays, curRangeStart);
      };
    }
  };

  const syncDriftLoop = () => {
    const active = state.view === "stream"
      && state.streamSkin !== "ink"
      && Boolean(state.streamDrift)
      && !isReducedMotion()
      && Boolean(curGeom?.layers?.length);
    if (!active) {
      stopDrift();
      return;
    }
    if (rafId || typeof win.requestAnimationFrame !== "function") return;
    const step = (nowMs) => {
      if (signal?.aborted || state.view !== "stream" || state.streamSkin === "ink" || !state.streamDrift) {
        rafId = 0;
        return;
      }
      if (!lastDriftMs || nowMs - lastDriftMs >= 33) {
        lastDriftMs = nowMs;
        paintStatic(nowMs * 0.00065);
      }
      rafId = win.requestAnimationFrame(step);
    };
    rafId = win.requestAnimationFrame(step);
  };

  const render = (days = curDays, rangeStart = curRangeStart) => {
    curDays = Array.isArray(days) ? days : [];
    curRangeStart = Number(rangeStart) || 0;
    const prevFacet = state.streamFacet;
    if (!state.streamFacetTouched) {
      state.streamFacet = chooseDefaultStreamFacet(curDays);
    }
    if (state.streamFacet !== prevFacet) mountSubbarOnly();

    const rectW = boxEl.clientWidth || container.clientWidth || 720;
    const W = Math.max(280, Math.round(rectW));
    const H = state.full ? 430 : 340;
    boxEl.style.height = `${H}px`;
    boxEl.classList.toggle("is-galaxy", state.streamSkin !== "ink");
    refreshPalette();

    const deckCatalog = plugin?.agentDeck?.()?.agentCatalog?.() || null;
    curGeom = buildStreamGeometry({
      days: curDays,
      facet: state.streamFacet,
      baseline: state.streamBaseline,
      smooth: state.streamSmooth,
      width: W,
      height: H,
      catalog: deckCatalog,
    });

    if (hoverIdx >= curDays.length) hoverIdx = -1;
    const seriesKeys = new Set(curGeom.series.map((s) => s.key));
    if (hoverSeriesKey && !seriesKeys.has(hoverSeriesKey)) hoverSeriesKey = null;
    if (hoverLegendKey && !seriesKeys.has(hoverLegendKey)) hoverLegendKey = null;
    if (state.streamSolo && !seriesKeys.has(state.streamSolo)) {
      state.streamSolo = null;
    }

    renderEmptyState();
    paintStatic();
    renderReadout();
    renderLegend();
    syncDriftLoop();
  };

  const mountSubbar = (subbar) => {
    const skinSeg = subbar.createSpan({ cls: "naut-ov-seg" });
    for (const sk of STREAM_SKINS) {
      const b = skinSeg.createEl("button", {
        cls: state.streamSkin === sk ? "is-on" : "",
        text: t(SKIN_LABEL_KEYS[sk]),
        attr: { type: "button" },
      });
      b.onclick = () => {
        if (state.streamSkin === sk) return;
        state.streamSkin = sk;
        mountSubbarOnly();
        render(curDays, curRangeStart);
      };
    }

    const facetSeg = subbar.createSpan({ cls: "naut-ov-seg" });
    for (const fc of STREAM_FACETS) {
      const b = facetSeg.createEl("button", {
        cls: state.streamFacet === fc ? "is-on" : "",
        text: t(FACET_LABEL_KEYS[fc]),
        attr: { type: "button" },
      });
      b.onclick = () => {
        if (state.streamFacet === fc) return;
        state.streamFacet = fc;
        state.streamFacetTouched = true;
        state.streamSolo = null;
        mountSubbarOnly();
        render(curDays, curRangeStart);
      };
    }

    const baseSeg = subbar.createSpan({ cls: "naut-ov-seg" });
    for (const bs of STREAM_BASELINES) {
      const b = baseSeg.createEl("button", {
        cls: state.streamBaseline === bs ? "is-on" : "",
        text: t(BASELINE_LABEL_KEYS[bs]),
        attr: { type: "button" },
      });
      b.onclick = () => {
        if (state.streamBaseline === bs) return;
        state.streamBaseline = bs;
        mountSubbarOnly();
        render(curDays, curRangeStart);
      };
    }

    const smoothWrap = subbar.createSpan({ cls: "naut-ov-stream-smooth" });
    smoothWrap.createSpan({ cls: "naut-ov-seg-lab", text: t("overview.stream_smooth") });
    const slider = smoothWrap.createEl("input", {
      attr: { type: "range", min: "1", max: "14", value: String(state.streamSmooth) },
    });
    smoothLabelEl = smoothWrap.createSpan({ cls: "naut-ov-stream-smooth-val", text: `${state.streamSmooth}d` });
    slider.oninput = () => {
      state.streamSmooth = Number(slider.value) || 5;
      if (smoothLabelEl) smoothLabelEl.setText(`${state.streamSmooth}d`);
      render(curDays, curRangeStart);
    };

    if (state.streamSkin !== "ink") {
      const driftBtn = subbar.createEl("button", {
        cls: `naut-ov-toggle${state.streamDrift ? " is-on" : ""}`,
        text: `${state.streamDrift ? "◉" : "○"} ${t("overview.stream_drift")}`,
        attr: { type: "button" },
      });
      driftBtn.onclick = () => {
        state.streamDrift = !state.streamDrift;
        mountSubbarOnly();
        syncDriftLoop();
        if (!state.streamDrift) paintStatic(0);
      };
    }

    const expBtn = subbar.createEl("button", {
      cls: "naut-ov-mini-btn",
      text: t("overview.stream_export"),
      attr: { type: "button" },
    });
    expBtn.onclick = () => {
      if (!curGeom || !curDays.length) return;
      const facetTitle = t(FACET_LABEL_KEYS[state.streamFacet]);
      const titleText = t("overview.stream_export_title_tpl", { v0: facetTitle });
      const subText = `${curDays[0].date} — ${curDays[curDays.length - 1].date} (${curDays.length}d)`;
      exportStreamPng({
        doc,
        win,
        offscreen,
        geomW: curGeom.W,
        skin: state.streamSkin,
        pal: curPal || refreshPalette(),
        titleText,
        subText,
        filename: `nautilus-stream-${state.streamSkin}-${state.streamFacet}-${curDays.length}d.png`,
      });
    };

    const fullBtn = subbar.createEl("button", {
      cls: `naut-ov-mini-btn${state.full ? " is-on" : ""}`,
      text: "⤢",
      attr: { type: "button", title: t("overview.stream_expand_tip") },
    });
    fullBtn.onclick = () => onToggleFull?.();
  };

  let subbarHost = null;
  const mountSubbarOnly = () => {
    if (!subbarHost) return;
    subbarHost.empty();
    mountSubbar(subbarHost);
  };

  canvas.addEventListener("pointermove", (ev) => {
    if (!curGeom || !curDays.length) return;
    const rect = canvas.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const idx = dayIndexFromStreamX(curGeom, x);
    const sKey = seriesKeyAtStreamPoint(curGeom, x, y);
    const bandChanged = sKey !== hoverSeriesKey;
    const dayChanged = idx !== hoverIdx;
    hoverIdx = idx;
    hoverSeriesKey = sKey;
    if (bandChanged) paintStatic();
    else if (dayChanged) drawOverlay();
    if (dayChanged) renderReadout();
  }, { signal });

  canvas.addEventListener("pointerleave", () => {
    const hadHover = hoverIdx !== -1 || hoverSeriesKey !== null;
    hoverIdx = -1;
    hoverSeriesKey = null;
    if (hadHover) {
      paintStatic();
      renderReadout();
    }
  }, { signal });

  canvas.addEventListener("click", (ev) => {
    if (!curGeom || !curDays.length) return;
    const rect = canvas.getBoundingClientRect();
    const idx = dayIndexFromStreamX(curGeom, ev.clientX - rect.left);
    if (idx >= 0 && idx < curDays.length) onPickDay?.(curRangeStart + idx);
  }, { signal });

  if (typeof win.ResizeObserver === "function") {
    const ro = new win.ResizeObserver(() => {
      if (signal?.aborted || state.view !== "stream") return;
      const cw = boxEl.clientWidth;
      if (!(cw > 0) || Math.max(280, Math.round(cw)) === curGeom?.W) return;
      if (resizeTimer) clearHostTimeout(resizeTimer);
      resizeTimer = setHostTimeout(() => {
        if (!signal?.aborted && state.view === "stream" && curDays.length) render(curDays, curRangeStart);
      }, 60);
    });
    ro.observe(boxEl);
    signal?.addEventListener("abort", () => ro.disconnect(), { once: true });
  }

  if (typeof win.MutationObserver === "function" && doc.body) {
    const mo = new win.MutationObserver(() => {
      if (signal?.aborted || state.view !== "stream") return;
      curPal = null;
      if (state.streamSkin !== "ink") return;
      if (themeTimer) clearHostTimeout(themeTimer);
      themeTimer = setHostTimeout(() => {
        if (!signal?.aborted && state.view === "stream" && state.streamSkin === "ink") {
          refreshPalette();
          paintStatic();
          renderLegend();
        }
      }, 40);
    });
    mo.observe(doc.body, { attributes: true, attributeFilter: ["class"] });
    signal?.addEventListener("abort", () => mo.disconnect(), { once: true });
  }

  observeDprChange(win, signal, () => {
    if (!signal?.aborted && state.view === "stream" && curGeom) paintStatic();
  });

  return {
    mountSubbar(subbar) {
      subbarHost = subbar;
      mountSubbar(subbar);
    },
    render,
    pause() {
      stopDrift();
      hoverIdx = -1;
      hoverSeriesKey = null;
      hoverLegendKey = null;
    },
    destroy() {
      stopDrift();
      if (resizeTimer) { clearHostTimeout(resizeTimer); resizeTimer = null; }
      if (themeTimer) { clearHostTimeout(themeTimer); themeTimer = null; }
      subbarHost = null;
      smoothLabelEl = null;
      curGeom = null;
      curPal = null;
    },
  };
}
