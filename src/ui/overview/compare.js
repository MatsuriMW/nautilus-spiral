import { t } from "../../i18n/index.js";
import { angle24, polarPoint } from "../../core/overview.js";
import { buildCompareSets, computeCompareSummary } from "../../core/overview-analysis.js";
import { pad } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import { createChartExportButton, exportCompareChart, openChartExportMenu } from "../chart-export.js";
import { renderDial } from "./dial.js";

const CMP_MODES = [
  { id: "prev", labelKey: "overview.cmp_mode_prev" },
  { id: "wk", labelKey: "overview.cmp_mode_wk" },
  { id: "phase", labelKey: "overview.cmp_mode_phase" },
  { id: "exp", labelKey: "overview.cmp_mode_exp" },
  { id: "ctx", labelKey: "overview.cmp_mode_ctx" },
];

const f1 = (n) => n.toFixed(1);
const hm = (m) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

function drawDeltaPolar(svg, cmpSum, an, bn) {
  const doc = svg.ownerDocument;
  svg.replaceChildren();
  const C = 320;
  const R = 150;

  svgEl("circle", { cx: C, cy: C, r: R, class: "naut-ov-cmp-ring" }, svg, doc);
  svgEl("circle", { cx: C, cy: C, r: R + 90, class: "naut-ov-cmp-ring is-dashed" }, svg, doc);
  svgEl("circle", { cx: C, cy: C, r: R - 90, class: "naut-ov-cmp-ring is-dashed" }, svg, doc);

  for (let h = 0; h < 24; h += 2) {
    const [tx, ty] = polarPoint(C, C, R + 118, angle24(h * 60));
    const lbl = svgEl("text", { x: f1(tx), y: f1(ty + 5), class: "naut-ov-cmp-hour" }, svg, doc);
    lbl.textContent = String(h);
  }

  cmpSum.shareDiff.forEach((d, b) => {
    if (Math.abs(d) < 0.02) return;
    const mid = b * 30 + 15;
    const len = d * 90;
    const [x1, y1] = polarPoint(C, C, R, angle24(mid));
    const [x2, y2] = polarPoint(C, C, R + len, angle24(mid));
    svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: (d > 0 ? "naut-ov-cmp-bar is-more" : "naut-ov-cmp-bar is-less") + " hit",
      "data-tip": t("overview.cmp_polar_tip_tpl", {
        v0: hm(b * 30),
        v1: hm(b * 30 + 30),
        v2: an,
        v3: Math.round(cmpSum.shareA[b] * 100),
        v4: bn,
        v5: Math.round(cmpSum.shareB[b] * 100),
      }),
    }, svg, doc);
  });

  const t1 = svgEl("text", { x: C, y: C - 8, class: "naut-ov-cmp-center-title" }, svg, doc);
  t1.textContent = t("overview.cmp_polar_title");
  const t2 = svgEl("text", { x: C, y: C + 14, class: "naut-ov-cmp-center-sub" }, svg, doc);
  t2.textContent = t("overview.cmp_polar_out_tpl", { v0: bn.slice(0, 10) });
  const t3 = svgEl("text", { x: C, y: C + 32, class: "naut-ov-cmp-center-sub" }, svg, doc);
  t3.textContent = t("overview.cmp_polar_in");
}

/**
 * Render the Compare view (two mini dials, polar delta chart, and Δ summary table).
 */
export function renderCompareView(wrapEl, state, plugin, callbacks) {
  const doc = wrapEl.ownerDocument;
  wrapEl.empty();

  const days = state.model?.days || [];
  if (!days.length) return;

  const exps = state.meta?.exps || [];
  const ctxs = state.meta?.ctx || [];
  const phases = state.phases || [];

  const modesBar = wrapEl.createDiv({ cls: "naut-ov-subbar naut-ov-cmp-modes" });
  const modeSeg = modesBar.createSpan({ cls: "naut-ov-seg" });
  for (const m of CMP_MODES) {
    const disabled = (m.id === "exp" && !exps.length)
      || (m.id === "ctx" && !ctxs.length)
      || (m.id === "phase" && phases.length < 2);
    const btn = modeSeg.createEl("button", {
      cls: state.cmp === m.id ? "is-on" : "",
      text: t(m.labelKey),
      attr: { type: "button" },
    });
    btn.disabled = disabled;
    if (disabled && m.id === "exp") btn.title = t("overview.cmp_need_exp");
    if (disabled && m.id === "ctx") btn.title = t("overview.cmp_need_ctx");
    if (disabled && m.id === "phase") btn.title = t("overview.cmp_need_phase");
    btn.onclick = () => callbacks.onSetCmpMode?.(m.id);
  }

  const sets = buildCompareSets(days, state.model.dayIdxMap, phases, state.meta, {
    cmp: state.cmp,
    rangeEnd: state.end,
    rangeN: state.N,
    focus: state.focus,
    cmpExp: state.cmpExp,
    cmpPhaseA: state.cmpPhaseA,
    cmpPhaseB: state.cmpPhaseB,
    cmpCtx: state.cmpCtx,
  });

  if (state.cmp === "phase" && phases.length >= 2) {
    const selWrap = modesBar.createSpan({ cls: "naut-ov-cmp-sels" });
    const selA = selWrap.createEl("select", { cls: "naut-ov-select" });
    const selB = selWrap.createEl("select", { cls: "naut-ov-select" });
    phases.forEach((p, idx) => {
      const lbl = `${p.name} (${days[p.a].date.slice(5)}→${days[p.b].date.slice(5)})`;
      const oa = selA.createEl("option", { text: lbl, attr: { value: String(idx) } });
      if (idx === sets.phaseAIdx) oa.selected = true;
      const ob = selB.createEl("option", { text: lbl, attr: { value: String(idx) } });
      if (idx === sets.phaseBIdx) ob.selected = true;
    });
    selA.onchange = () => callbacks.onSetCmpPhases?.(Number(selA.value), Number(selB.value));
    selB.onchange = () => callbacks.onSetCmpPhases?.(Number(selA.value), Number(selB.value));
  } else if (state.cmp === "exp" && exps.length) {
    const sel = modesBar.createEl("select", { cls: "naut-ov-select" });
    exps.forEach((e, j) => {
      const o = sel.createEl("option", { text: `${e.date} ${e.text}`, attr: { value: String(j) } });
      if (j === state.cmpExp) o.selected = true;
    });
    sel.onchange = () => callbacks.onSetCmpExp?.(Number(sel.value));
  } else if (state.cmp === "ctx" && ctxs.length) {
    const sel = modesBar.createEl("select", { cls: "naut-ov-select" });
    ctxs.forEach((c, j) => {
      const o = sel.createEl("option", { text: `${c.from.slice(5)}→${c.to.slice(5)} ${c.label}`, attr: { value: String(j) } });
      if (j === state.cmpCtx) o.selected = true;
    });
    sel.onchange = () => callbacks.onSetCmpCtx?.(Number(sel.value));
  }

  // Two mini dials
  const dialsGrid = wrapEl.createDiv({ cls: "naut-ov-cmp-grid" });
  const boxA = dialsGrid.createDiv();
  boxA.createDiv({ cls: "naut-ov-cmp-name", text: `${sets.an}（${sets.A.length}${t("overview.days_suffix")}）` });
  const svgA = svgEl("svg", { viewBox: "0 0 640 640", class: "naut-ov-cmp-svg" }, boxA, doc);

  const boxB = dialsGrid.createDiv();
  boxB.createDiv({ cls: "naut-ov-cmp-name", text: `${sets.bn}（${sets.B.length}${t("overview.days_suffix")}）` });
  const svgB = svgEl("svg", { viewBox: "0 0 640 640", class: "naut-ov-cmp-svg" }, boxB, doc);

  renderDial(svgA, state, null, { mini: true, overrideDays: sets.A });
  renderDial(svgB, state, null, { mini: true, overrideDays: sets.B });

  // Polar delta chart + Δ comparison table
  const bottomGrid = wrapEl.createDiv({ cls: "naut-ov-cmp-grid" });
  const svgD = svgEl("svg", { viewBox: "0 0 640 640", class: "naut-ov-cmp-svg" }, bottomGrid, doc);
  const cmpSum = computeCompareSummary(sets.A, sets.B, state.meta, plugin.settings);
  drawDeltaPolar(svgD, cmpSum, sets.an, sets.bn);

  const tblWrap = bottomGrid.createDiv({ cls: "naut-ov-cmp-tbl-wrap" });
  const tbl = tblWrap.createEl("table", { cls: "naut-ov-cmp-table" });
  const theadRow = tbl.createEl("tr");
  theadRow.createEl("th", { text: "" });
  theadRow.createEl("th", { text: sets.an });
  theadRow.createEl("th", { text: sets.bn });
  theadRow.createEl("th", { text: "Δ" });

  for (const r of cmpSum.rows) {
    const tr = tbl.createEl("tr");
    tr.createEl("td", { text: r.label });
    tr.createEl("td", { text: r.a });
    tr.createEl("td", { text: r.b });
    tr.createEl("td", { cls: "naut-ov-cmp-delta", text: r.delta });
  }

  const focusDate = days[state.focus]?.date || state.todayStr || "today";
  const cmpTitle = CMP_MODES.find((m) => m.id === state.cmp)?.labelKey;
  createChartExportButton(modesBar, {
    doc,
    title: t("chart.export_tip"),
    onClick: (ev, btn) => openChartExportMenu({
      event: ev,
      targetEl: btn,
      onCopy: () => exportCompareChart({
        svgA,
        svgB,
        svgD,
        labelA: `${sets.an} (${sets.A.length}${t("overview.days_suffix")})`,
        labelB: `${sets.bn} (${sets.B.length}${t("overview.days_suffix")})`,
        hostEl: wrapEl,
        plugin,
        title: `${t("overview.view_cmp")} · ${cmpTitle ? t(cmpTitle) : state.cmp}`,
        subtitle: `${sets.an} vs ${sets.bn}`,
        filename: `nautilus-compare-${state.cmp}-${focusDate}.png`,
        mode: "copy",
      }),
      onSave: () => exportCompareChart({
        svgA,
        svgB,
        svgD,
        labelA: `${sets.an} (${sets.A.length}${t("overview.days_suffix")})`,
        labelB: `${sets.bn} (${sets.B.length}${t("overview.days_suffix")})`,
        hostEl: wrapEl,
        plugin,
        title: `${t("overview.view_cmp")} · ${cmpTitle ? t(cmpTitle) : state.cmp}`,
        subtitle: `${sets.an} vs ${sets.bn}`,
        filename: `nautilus-compare-${state.cmp}-${focusDate}.png`,
        mode: "save",
      }),
    }),
  });

  for (const svg of [svgA, svgB, svgD]) {
    svg.addEventListener("pointermove", (e) => {
      const tt = e.target?.closest?.("[data-tip]");
      if (tt) callbacks.onShowTip?.(e, tt.dataset.tip);
      else callbacks.onHideTip?.();
    });
    svg.addEventListener("pointerleave", () => callbacks.onHideTip?.());
  }
}
