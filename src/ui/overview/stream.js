import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import { AI_PROJ_OTHER_KEY } from "../../core/overview.js";
import { resolveStreamMatchedKeys } from "../../core/overview-search-distribution.js";
import {
  STREAM_FACETS,
  buildStreamGeometry,
  chooseDefaultStreamFacet,
  dayIndexFromStreamX,
  resolveEffectiveStreamSmooth,
  seriesKeyAtStreamPoint,
} from "../../core/overview-stream.js";
import { dur } from "../../core/time.js";
import { clearHostTimeout, setHostTimeout } from "../../host/capabilities.js";
import { clampCanvasDpr, observeDprChange } from "../canvas-25d-primitives.js";
import { observeStableWidth } from "../dom-helpers.js";
import { createChartExportButton, exportCanvasChart, openChartExportMenu } from "../export/chart-export.js";
import { mountStreamSettingsPopover } from "./stream-popover.js";
import {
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

const fmtStreamVal = (val, unit) => (unit === "tok" ? fmtTok(val) : dur(Math.round(val)));
const sortSeriesForLegend = (list) => [...list].sort(
  (a, b) => Number(a.key === AI_PROJ_OTHER_KEY) - Number(b.key === AI_PROJ_OTHER_KEY) || b.total - a.total,
);

function sameDaySlice(a, b) {
  if (a === b) return true;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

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
  let palRev = 0;
  let lastGeomMeta = null;
  let lastStaticSig = "";
  let hoverIdx = -1;
  let hoverSeriesKey = null;
  let hoverLegendKey = null;
  let rafId = 0;
  let hoverRafId = 0;
  let smoothRafId = 0;
  let pendingPointer = null;
  let curDriftPhase = 0;
  let themeTimer = null;
  let expBtnEl = null;
  let popoverCtrl = null;
  let lastDriftMs = 0;

  const isReducedMotion = () => Boolean(win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const isPageVisible = () => !doc.hidden && boxEl.isConnected !== false && boxEl.clientWidth > 0;

  const refreshPalette = () => {
    curPal = readStreamInkPalette(win, boxEl);
    palRev++;
    return curPal;
  };

  const stopDrift = () => {
    if (rafId && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(rafId);
    rafId = 0;
    lastDriftMs = 0;
  };

  const cancelPendingRafs = () => {
    if (hoverRafId && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(hoverRafId);
    if (smoothRafId && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(smoothRafId);
    hoverRafId = 0;
    smoothRafId = 0;
    pendingPointer = null;
  };

  const focusKey = () => hoverLegendKey || hoverSeriesKey || state.streamSolo || null;
  let curSearchMatch = { matchedKeys: null, matchedDayMask: null };
  const refreshSearchMatch = () => {
    const deckCatalog = plugin?.agentDeck?.()?.agentCatalog?.() || null;
    curSearchMatch = curGeom
      ? resolveStreamMatchedKeys(state.searchResult, state.streamFacet, curGeom.series, curDays, deckCatalog)
      : { matchedKeys: null, matchedDayMask: null };
    return curSearchMatch;
  };
  const effectiveFocusKeys = () => {
    const single = focusKey();
    if (single != null) return null;
    return curSearchMatch.matchedKeys;
  };
  const currentDpr = () => clampCanvasDpr(win);
  const computeStaticSig = (dpr) => {
    const single = focusKey();
    const fkSig = single != null
      ? `1:${single}`
      : (curSearchMatch.matchedKeys != null ? `S:${[...curSearchMatch.matchedKeys].sort().join(",")}` : "");
    return `${state.streamSkin}|${fkSig}|${dpr}|${palRev}`;
  };

  const drawOverlay = () => {
    if (!curGeom || !curPal || !canvas.width || !canvas.height) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = currentDpr();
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
      matchedDayMask: curSearchMatch.matchedDayMask,
    });
  };

  const paintStatic = (driftPhase = curDriftPhase) => {
    if (!curGeom) return;
    if (!curPal) refreshPalette();
    curDriftPhase = driftPhase;
    const dpr = currentDpr();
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
      focusKeys: effectiveFocusKeys(),
      driftPhase,
    });
    lastStaticSig = computeStaticSig(dpr);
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
    const activeKey = hoverLegendKey || hoverSeriesKey || state.streamSolo || null;
    const shown = rows.slice(0, 4);
    if (activeKey && !shown.some((r) => r.key === activeKey)) {
      const activeRow = rows.find((r) => r.key === activeKey);
      if (activeRow) {
        if (shown.length >= 4) shown[3] = activeRow;
        else shown.push(activeRow);
      }
    }
    const itemsWrap = readoutEl.createSpan({ cls: "naut-ov-stream-readout-items" });
    for (const r of shown) {
      const isHit = activeKey != null && r.key === activeKey;
      const item = itemsWrap.createSpan({ cls: `naut-ov-stream-readout-item${isHit ? " is-hit" : ""}` });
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

    for (const s of sortSeriesForLegend(series)) {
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
        renderReadout();
      };
      chip.onpointerenter = () => {
        hoverLegendKey = s.key;
        paintStatic();
        renderReadout();
      };
      chip.onpointerleave = () => {
        hoverLegendKey = null;
        paintStatic();
        renderReadout();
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
        cls: "naut-mini-btn",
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
      && isPageVisible()
      && Boolean(curGeom?.layers?.length);
    if (!active) {
      stopDrift();
      return;
    }
    if (rafId || typeof win.requestAnimationFrame !== "function") return;
    const step = (nowMs) => {
      if (signal?.aborted || state.view !== "stream" || state.streamSkin === "ink" || !state.streamDrift || !isPageVisible()) {
        rafId = 0;
        lastDriftMs = 0;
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
    const H = state.full ? 430 : 370;
    boxEl.style.height = `${H}px`;
    boxEl.classList.toggle("is-galaxy", state.streamSkin !== "ink");
    if (!curPal) refreshPalette();

    const deckCatalog = plugin?.agentDeck?.()?.agentCatalog?.() || null;
    const effSmooth = resolveEffectiveStreamSmooth(curDays.length, state.streamSmooth);
    const geomUnchanged = Boolean(
      curGeom
      && lastGeomMeta
      && lastGeomMeta.facet === state.streamFacet
      && lastGeomMeta.baseline === state.streamBaseline
      && lastGeomMeta.smooth === effSmooth
      && lastGeomMeta.W === W
      && lastGeomMeta.H === H
      && lastGeomMeta.catalog === deckCatalog
      && sameDaySlice(lastGeomMeta.days, curDays),
    );
    if (!geomUnchanged) {
      curGeom = buildStreamGeometry({
        days: curDays,
        facet: state.streamFacet,
        baseline: state.streamBaseline,
        smooth: effSmooth,
        width: W,
        height: H,
        catalog: deckCatalog,
      });
      lastGeomMeta = {
        days: curDays,
        facet: state.streamFacet,
        baseline: state.streamBaseline,
        smooth: effSmooth,
        W,
        H,
        catalog: deckCatalog,
      };
      lastStaticSig = "";
    }

    if (hoverIdx >= curDays.length) hoverIdx = -1;
    const seriesKeys = new Set(curGeom.series.map((s) => s.key));
    if (hoverSeriesKey && !seriesKeys.has(hoverSeriesKey)) hoverSeriesKey = null;
    if (hoverLegendKey && !seriesKeys.has(hoverLegendKey)) hoverLegendKey = null;
    if (state.streamSolo && !seriesKeys.has(state.streamSolo)) {
      state.streamSolo = null;
    }

    if (expBtnEl) expBtnEl.disabled = !curGeom.layers.length;
    refreshSearchMatch();
    renderEmptyState();
    const nextSig = computeStaticSig(currentDpr());
    if (!geomUnchanged || nextSig !== lastStaticSig) {
      paintStatic(state.streamDrift ? curDriftPhase : 0);
      renderLegend();
    } else {
      drawOverlay();
    }
    renderReadout();
    popoverCtrl?.sync?.();
    syncDriftLoop();
  };

  const runStreamExport = (mode) => {
    if (!curGeom?.layers?.length || !curDays.length) return false;
    const pal = curPal || refreshPalette();
    const isGalaxy = state.streamSkin !== "ink";
    const dark = isGalaxy || pal.isDark;
    const grand = curGeom.totalSum || 1;
    const legendItems = sortSeriesForLegend(curGeom.series || [])
      .slice(0, 7)
      .map((s) => ({
        label: `${s.label} ${Math.round((s.total / grand) * 100)}%`,
        color: isGalaxy ? s.galaxyColor : pal.resolveToken(s.tokenVar, s.fallbackColor),
      }));
    const facetTitle = t(FACET_LABEL_KEYS[state.streamFacet]);
    const w = curGeom.W;
    const h = curGeom.H;
    const fk = focusKey();
    return exportCanvasChart({
      hostEl: boxEl,
      doc,
      win,
      plugin,
      title: facetTitle,
      subtitle: `${curDays[0].date} — ${curDays[curDays.length - 1].date} (${curDays.length}d)`,
      legendItems,
      bgColor: isGalaxy ? pal.streamSpace : pal.bg,
      textColor: dark ? "#f1f5f9" : pal.text,
      mutedColor: dark ? "#cbd5e1" : pal.muted,
      faintColor: dark ? "#94a3b8" : pal.faint,
      isDark: dark,
      filename: `nautilus-stream-${state.streamSkin}-${state.streamFacet}-${curDays.length}d.png`,
      logicalWidth: w,
      logicalHeight: h,
      mode,
      drawFn: (exCtx, { shouldRedact, customNames }) => {
        exCtx.save();
        exCtx.scale(2, 2);
        exCtx.beginPath();
        exCtx.rect(0, 0, w, h);
        exCtx.clip();
        renderStreamStaticBuffer({
          ctx: exCtx,
          geom: curGeom,
          skin: state.streamSkin,
          pal,
          focusKey: fk,
          focusKeys: effectiveFocusKeys(),
          driftPhase: 0,
          redact: shouldRedact ? { customNames } : null,
        });
        exCtx.restore();
      },
    });
  };

  const mountSubbar = (subbar) => {
    const facetSeg = subbar.createSpan({ cls: "naut-seg-ctrl" });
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

    popoverCtrl = mountStreamSettingsPopover({
      parent: subbar,
      doc,
      win,
      state,
      signal,
      getDaysLength: () => curDays.length,
      onSkinChange: (sk) => {
        state.streamSkin = sk;
        render(curDays, curRangeStart);
      },
      onBaselineChange: (bs) => {
        state.streamBaseline = bs;
        render(curDays, curRangeStart);
      },
      onSmoothInput: (val) => {
        state.streamSmooth = val;
        if (typeof win.requestAnimationFrame !== "function") {
          render(curDays, curRangeStart);
          return;
        }
        if (smoothRafId) return;
        smoothRafId = win.requestAnimationFrame(() => {
          smoothRafId = 0;
          if (!signal?.aborted && state.view === "stream") render(curDays, curRangeStart);
        });
      },
      onDriftToggle: () => {
        state.streamDrift = !state.streamDrift;
        if (!state.streamDrift) curDriftPhase = 0;
        syncDriftLoop();
        if (!state.streamDrift) paintStatic(0);
      },
    });

    const actGroup = subbar.createSpan({ cls: "naut-ov-stream-actions" });
    expBtnEl = createChartExportButton(actGroup, {
      doc,
      cls: "naut-mini-btn naut-export-btn",
      title: t("chart.export_tip"),
      onClick: (ev, btn) => {
        if (!curGeom?.layers?.length || !curDays.length) return;
        openChartExportMenu({
          event: ev,
          targetEl: btn,
          onCopy: () => runStreamExport("copy"),
          onSave: () => runStreamExport("save"),
        });
      },
    });
    expBtnEl.disabled = Boolean(curGeom && !curGeom.layers.length);

    const fullBtn = actGroup.createEl("button", {
      cls: `naut-mini-btn${state.full ? " is-on" : ""}`,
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

  const toCanvasPoint = (ev) => {
    if (!curGeom) return null;
    const rect = canvas.getBoundingClientRect();
    if (!(rect.width > 0 && rect.height > 0)) return null;
    return {
      x: (ev.clientX - rect.left) * (curGeom.W / rect.width),
      y: (ev.clientY - rect.top) * (curGeom.H / rect.height),
    };
  };

  const applyHoverAt = (pt) => {
    if (!pt || !curGeom || !curDays.length) return;
    const idx = dayIndexFromStreamX(curGeom, pt.x);
    const sKey = seriesKeyAtStreamPoint(curGeom, pt.x, pt.y);
    const bandChanged = sKey !== hoverSeriesKey;
    const dayChanged = idx !== hoverIdx;
    hoverIdx = idx;
    hoverSeriesKey = sKey;
    if (bandChanged) paintStatic();
    else if (dayChanged) drawOverlay();
    if (dayChanged || bandChanged) renderReadout();
  };

  canvas.addEventListener("pointermove", (ev) => {
    if (!curGeom || !curDays.length) return;
    pendingPointer = toCanvasPoint(ev);
    if (!pendingPointer) return;
    if (typeof win.requestAnimationFrame !== "function") {
      applyHoverAt(pendingPointer);
      return;
    }
    if (hoverRafId) return;
    hoverRafId = win.requestAnimationFrame(() => {
      hoverRafId = 0;
      const pt = pendingPointer;
      pendingPointer = null;
      if (pt && !signal?.aborted && state.view === "stream") applyHoverAt(pt);
    });
  }, { signal });

  canvas.addEventListener("pointerleave", () => {
    pendingPointer = null;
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
    const pt = toCanvasPoint(ev);
    if (!pt) return;
    const idx = dayIndexFromStreamX(curGeom, pt.x);
    if (idx >= 0 && idx < curDays.length) onPickDay?.(curRangeStart + idx);
  }, { signal });

  canvas.addEventListener("dblclick", (ev) => {
    if (!curGeom || !curDays.length) return;
    const pt = toCanvasPoint(ev);
    if (!pt) return;
    const sKey = seriesKeyAtStreamPoint(curGeom, pt.x, pt.y);
    if (!sKey) return;
    state.streamSolo = state.streamSolo === sKey ? null : sKey;
    renderLegend();
    paintStatic();
    renderReadout();
  }, { signal });

  if (typeof doc.addEventListener === "function") {
    doc.addEventListener("visibilitychange", () => {
      if (!signal?.aborted && state.view === "stream") syncDriftLoop();
    }, { signal });
  }

  observeStableWidth(boxEl, () => {
    if (curDays.length) render(curDays, curRangeStart);
  }, {
    win,
    signal,
    debounceMs: 60,
    threshold: 2,
    isActive: () => state.view === "stream",
    shouldFire: (w) => Math.max(280, w) !== curGeom?.W,
  });

  if (typeof win.MutationObserver === "function" && doc.body) {
    const mo = new win.MutationObserver(() => {
      if (signal?.aborted || state.view !== "stream") return;
      curPal = null;
      palRev++;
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
    drawOverlayOnly() {
      drawOverlay();
      renderReadout();
    },
    pause() {
      popoverCtrl?.close?.();
      stopDrift();
      cancelPendingRafs();
      hoverIdx = -1;
      hoverSeriesKey = null;
      hoverLegendKey = null;
    },
    destroy() {
      popoverCtrl?.close?.();
      popoverCtrl = null;
      stopDrift();
      cancelPendingRafs();
      if (themeTimer) { clearHostTimeout(themeTimer); themeTimer = null; }
      subbarHost = null;
      expBtnEl = null;
      curGeom = null;
      lastGeomMeta = null;
      curPal = null;
    },
  };
}
