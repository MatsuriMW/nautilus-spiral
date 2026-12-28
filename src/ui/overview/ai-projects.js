import { t } from "../../i18n/index.js";
import {
  AI_PROJ_OTHER_KEY,
  OVERVIEW_KINDS,
  arcPath24,
  buildAiProjectPalette,
  dayAiProjectList,
  dayVisibleAiPts,
  dayVisibleAiTasks,
  f1,
  halfHourBinsForSeg,
  polarPoint,
  angle24,
} from "../../core/overview.js";
import { getDaySearchMatch } from "../../core/overview-search-distribution.js";
import { dur } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";

/**
 * Render the clickable Top-6 AI project legend bar (strictly grouped by project, not agent).
 */
export function renderAiProjectBar(container, days, state, onChange) {
  container.empty();
  const showAi = Boolean((state.view === "dial" || (state.view === "cyc" && state.cycle === "week")) && (state.aiLine || state.filter === "ai"));
  if (!showAi) {
    state.aiProjFilter = null;
    container.style.display = "none";
    return null;
  }

  const pal = buildAiProjectPalette(days);
  if (!pal.top.length && !(pal.otherMin > 0)) {
    state.aiProjFilter = null;
    container.style.display = "none";
    return pal;
  }

  if (state.aiProjFilter && state.aiProjFilter !== AI_PROJ_OTHER_KEY && !pal.byName.has(state.aiProjFilter)) {
    state.aiProjFilter = null;
  }
  if (state.aiProjFilter === AI_PROJ_OTHER_KEY && !(pal.otherMin > 0)) {
    state.aiProjFilter = null;
  }

  container.style.display = "";
  container.createSpan({ cls: "naut-ov-proj-lbl", text: t("overview.ai_proj_label") });

  const makeChip = (key, labelText, colorVar, durMin, tipText) => {
    const btn = container.createEl("button", {
      cls: `naut-ov-proj-chip${state.aiProjFilter === key ? " is-on" : ""}`,
      attr: { type: "button", title: tipText },
    });
    const dot = btn.createSpan({ cls: "naut-ov-proj-dot" });
    dot.style.setProperty("--naut-proj-chip-col", colorVar);
    btn.createSpan({ text: labelText });
    if (durMin > 0) btn.createSpan({ cls: "naut-ov-proj-dur", text: dur(durMin) });
    btn.onclick = () => {
      state.aiProjFilter = state.aiProjFilter === key ? null : key;
      onChange?.();
    };
  };

  for (const item of pal.top) {
    makeChip(
      item.key,
      item.label,
      item.color,
      item.min,
      t("overview.tip_ai_proj_chip_tpl", { v0: item.label, v1: item.days, v2: dur(item.min) }),
    );
  }
  if (pal.otherMin > 0) {
    const otherLabel = pal.otherCount > 0
      ? t("overview.ai_proj_other_tpl", { v0: pal.otherCount })
      : t("overview.ai_proj_other");
    makeChip(
      AI_PROJ_OTHER_KEY,
      otherLabel,
      "var(--naut-proj-other)",
      pal.otherMin,
      t("overview.tip_ai_proj_other"),
    );
  }
  return pal;
}

/**
 * Render per-project colored AI arcs and completion triangles on a 2D daily dial ring.
 */
export function renderDial2dAiDay(ringG, doc, { d, r, w, sw, ptZ, state, aiProjPal, hm, dialC, dm = null, srActive = false }) {
  const aiList = dayAiProjectList(d);

  const distinctProjects = [...new Set(aiList.map((sg) => aiProjPal.resolve(sg.p).key))];
  const laneStep = distinctProjects.length > 1 ? Math.min(2.4, (w * 0.28) / distinctProjects.length) : 0;
  const laneOf = (key) => {
    const idx = distinctProjects.indexOf(key);
    return idx >= 0 ? idx * laneStep : 0;
  };

  const baseW = state.filter === "ai" ? Math.max(1.2, w * 0.45) : Math.max(0.7, w * 0.18);
  aiList.forEach((sg, idx) => {
    const info = aiProjPal.resolve(sg.p);
    const matched = aiProjPal.matches(sg.p, state.aiProjFilter) && (!srActive || Boolean(dm?.aiProjMask?.[idx]));
    const ap = arcPath24(dialC, dialC, r - w * 0.3 - laneOf(info.key), sg.a, Math.max(sg.b, sg.a + 4));
    if (!ap) return;
    const projLabel = info.label || t("overview.ai_proj_untagged");
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(matched && state.aiProjFilter ? Math.max(baseW, w * 0.36) : baseW),
      fill: "none",
      opacity: matched ? "0.94" : "0.10",
      class: "hit",
      "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  AI · ${projLabel}`,
    }, ringG, doc);
  });

  dayVisibleAiTasks(d).forEach((sg, idx) => {
    const info = aiProjPal.resolve(sg.p);
    const matched = aiProjPal.matches(sg.p, state.aiProjFilter) && (!srActive || Boolean(dm?.aiTaskMask?.[idx]));
    const ap = arcPath24(dialC, dialC, r, sg.a, Math.max(sg.b, sg.a + 4));
    if (!ap) return;
    const suffix = info.label ? ` · ${info.label}` : "";
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(state.filter === "ai" ? sw * 0.8 : Math.max(0.7, sw * 0.25)),
      fill: "none",
      opacity: matched ? "0.95" : "0.10",
      class: "hit",
      "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  AI${suffix}\n${sg.l}`,
    }, ringG, doc);
  });

  dayVisibleAiPts(d).forEach((p, idx) => {
    const info = aiProjPal.resolve(p.p);
    const matched = aiProjPal.matches(p.p, state.aiProjFilter) && (!srActive || Boolean(dm?.aiPtMask?.[idx]));
    const [x, y] = polarPoint(dialC, dialC, r - w * 0.3, angle24(p.t));
    const suffix = info.label ? ` · ${info.label}` : "";
    svgEl("path", {
      d: `M${f1(x - ptZ * 0.6)},${f1(y - ptZ * 0.8)}L${f1(x + ptZ * 0.8)},${f1(y)}L${f1(x - ptZ * 0.6)},${f1(y + ptZ * 0.8)}Z`,
      fill: info.color,
      opacity: matched ? "0.95" : "0.10",
      class: "hit",
      "data-tip": `${d.date}  ${hm(p.t)} AI${suffix}\n${p.l}`,
    }, ringG, doc);
  });
}

/**
 * Aggregate per-project 30-minute AI day counts for a weekly dial ring and render matching arcs.
 */
export function renderDial2dAiWeek(ringG, doc, {
  u,
  d0,
  r,
  w,
  state,
  aiProjPal,
  hm,
  dialC,
  hasFocusDim,
  isFocusRing,
  isPrimaryAiFilter,
}) {
  const sr = state.searchResult;
  const srActive = Boolean(sr?.active);
  const bins = Array.from({ length: 48 }, () => ({ total: 0, matched: 0, byKey: new Map() }));
  for (const d of u.days) {
    const dm = srActive ? getDaySearchMatch(sr, d.i) : null;
    const dayHitAll = new Set();
    const dayHitMatch = new Set();
    const dayHitByKey = new Map();
    const scanAi = (arr, mask) => {
      arr.forEach((sg, idx) => {
        if (!aiProjPal.matches(sg.p, state.aiProjFilter)) return;
        const info = aiProjPal.resolve(sg.p);
        const isHit = !srActive || Boolean(mask?.[idx]);
        let keySet = dayHitByKey.get(info.key);
        if (!keySet) {
          keySet = new Set();
          dayHitByKey.set(info.key, keySet);
        }
        for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
          dayHitAll.add(bin);
          if (isHit) dayHitMatch.add(bin);
          keySet.add(bin);
        }
      });
    };
    scanAi(dayAiProjectList(d), dm?.aiProjMask);
    scanAi(dayVisibleAiTasks(d), dm?.aiTaskMask);
    for (const bin of dayHitAll) bins[bin].total++;
    for (const bin of dayHitMatch) bins[bin].matched++;
    for (const [key, set] of dayHitByKey.entries()) {
      for (const bin of set) bins[bin].byKey.set(key, (bins[bin].byKey.get(key) || 0) + 1);
    }
  }

  const strokeW = isPrimaryAiFilter
    ? w * (hasFocusDim && isFocusRing ? 0.92 : 0.8)
    : Math.max(0.7, w * 0.18);
  const rad = isPrimaryAiFilter ? r : r - w * 0.3;

  bins.forEach((entry, bin) => {
    if (!entry.total) return;
    let domKey = AI_PROJ_OTHER_KEY;
    let domCount = -1;
    for (const [k, cnt] of entry.byKey.entries()) {
      if (cnt > domCount) {
        domCount = cnt;
        domKey = k;
      }
    }
    const info = state.aiProjFilter
      ? aiProjPal.resolve(state.aiProjFilter === AI_PROJ_OTHER_KEY ? "" : state.aiProjFilter)
      : aiProjPal.resolve(domKey === AI_PROJ_OTHER_KEY ? "" : domKey);
    const ap = arcPath24(dialC, dialC, rad, bin * 30, bin * 30 + 30);
    if (!ap) return;
    const projSuffix = info.label ? ` · ${info.label}` : "";
    const op = srActive && !entry.matched ? 0.10 : (0.15 + (0.85 * entry.total) / u.days.length);
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(strokeW),
      fill: "none",
      opacity: op.toFixed(2),
      class: "hit",
      "data-tip": t("overview.tip_week_ai_bin_tpl", {
        v0: d0.date.slice(5),
        v1: hm(bin * 30),
        v2: hm(bin * 30 + 30),
        v3: entry.total,
        v4: u.days.length,
      }) + projSuffix,
    }, ringG, doc);
  });
}

/**
 * Append a filter glyph SVG icon for Overview kind buttons.
 */
export function appendLegendGlyph(parent, doc, kind) {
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

/**
 * Draw a compact legend icon inside an Overview SVG legend item.
 */
export function drawLegendIcon(svg, doc, kind) {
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
  } else if (kind === "eventTicks") {
    svgEl("line", { x1: 2, y1: 11, x2: 2, y2: 5, stroke: "var(--naut-purple)", "stroke-width": 1.6, "stroke-linecap": "round" }, svg, doc);
    svgEl("line", { x1: 6, y1: 11, x2: 6, y2: 2, stroke: "var(--naut-ai)", "stroke-width": 1.6, "stroke-linecap": "round" }, svg, doc);
    svgEl("line", { x1: 10, y1: 11, x2: 10, y2: 6, stroke: "var(--naut-pomo)", "stroke-width": 1.6, "stroke-linecap": "round" }, svg, doc);
  } else if (kind === "focus") {
    svgEl("rect", { x: 0, y: 2, width: 12, height: 8, fill: "var(--naut-text)", "fill-opacity": 0.08 }, svg, doc);
    svgEl("line", { x1: 0, y1: 2, x2: 12, y2: 2, stroke: "var(--naut-text-muted)", "stroke-opacity": 0.65, "stroke-width": 1 }, svg, doc);
    svgEl("line", { x1: 0, y1: 10, x2: 12, y2: 10, stroke: "var(--naut-text-muted)", "stroke-opacity": 0.65, "stroke-width": 1 }, svg, doc);
  }
}

/**
 * Render a compact collapsible Legend toggle button + popover inside `legendEl`.
 */
export function renderOverviewLegendPopover(legendEl, doc, { items = [], open = false, onToggle } = {}) {
  if (!legendEl || !items.length) return;
  const btn = legendEl.createEl("button", {
    cls: `naut-mini-btn naut-ov-legend-btn${open ? " is-on" : ""}`,
    text: `? ${t("overview.legend_btn")}`,
    attr: { type: "button", "aria-expanded": open ? "true" : "false" },
  });
  btn.onclick = () => onToggle?.();
  if (!open) return;
  const pop = legendEl.createDiv({ cls: "naut-ov-legend-pop" });
  for (const [label, kind] of items) {
    const sp = pop.createSpan({ cls: "naut-ov-leg-item" });
    const g = svgEl("svg", { width: "12", height: "12", viewBox: "0 0 12 12" }, sp, doc);
    drawLegendIcon(g, doc, kind);
    sp.appendText(label);
  }
}
