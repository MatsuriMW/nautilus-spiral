import { t } from "../../i18n/index.js";
import {
  AI_PROJ_OTHER_KEY,
  arcPath24,
  buildAiProjectPalette,
  halfHourBinsForSeg,
  polarPoint,
  angle24,
} from "../../core/overview.js";
import { dur } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";

const f1 = (n) => n.toFixed(1);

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
export function renderDial2dAiDay(ringG, doc, { d, r, w, sw, ptZ, state, aiProjPal, hm, dialC }) {
  const aiList = Array.isArray(d.aiProj) && d.aiProj.length
    ? d.aiProj
    : (d.ai || []).map(([a, b]) => ({ a, b, p: "" }));

  const distinctProjects = [...new Set(aiList.map((sg) => aiProjPal.resolve(sg.p).key))];
  const laneStep = distinctProjects.length > 1 ? Math.min(2.4, (w * 0.28) / distinctProjects.length) : 0;
  const laneOf = (key) => {
    const idx = distinctProjects.indexOf(key);
    return idx >= 0 ? idx * laneStep : 0;
  };

  const baseW = state.filter === "ai" ? Math.max(1.2, w * 0.45) : Math.max(0.7, w * 0.18);
  for (const sg of aiList) {
    const info = aiProjPal.resolve(sg.p);
    const matched = aiProjPal.matches(sg.p, state.aiProjFilter);
    const ap = arcPath24(dialC, dialC, r - w * 0.3 - laneOf(info.key), sg.a, Math.max(sg.b, sg.a + 4));
    if (!ap) continue;
    const projLabel = info.label || t("overview.ai_proj_untagged");
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(matched && state.aiProjFilter ? Math.max(baseW, w * 0.36) : baseW),
      fill: "none",
      opacity: matched ? "0.94" : "0.12",
      class: "hit",
      "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  AI · ${projLabel}`,
    }, ringG, doc);
  }

  for (const sg of d.aiTasks || []) {
    const info = aiProjPal.resolve(sg.p);
    const matched = aiProjPal.matches(sg.p, state.aiProjFilter);
    const ap = arcPath24(dialC, dialC, r, sg.a, Math.max(sg.b, sg.a + 4));
    if (!ap) continue;
    const suffix = info.label ? ` · ${info.label}` : "";
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(state.filter === "ai" ? sw * 0.8 : Math.max(0.7, sw * 0.25)),
      fill: "none",
      opacity: matched ? "0.95" : "0.12",
      class: "hit",
      "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  AI${suffix}\n${sg.l}`,
    }, ringG, doc);
  }

  for (const p of d.aiPts || []) {
    const info = aiProjPal.resolve(p.p);
    const matched = aiProjPal.matches(p.p, state.aiProjFilter);
    const [x, y] = polarPoint(dialC, dialC, r - w * 0.3, angle24(p.t));
    const suffix = info.label ? ` · ${info.label}` : "";
    svgEl("path", {
      d: `M${f1(x - ptZ * 0.6)},${f1(y - ptZ * 0.8)}L${f1(x + ptZ * 0.8)},${f1(y)}L${f1(x - ptZ * 0.6)},${f1(y + ptZ * 0.8)}Z`,
      fill: info.color,
      opacity: matched ? "0.95" : "0.12",
      class: "hit",
      "data-tip": `${d.date}  ${hm(p.t)} AI${suffix}\n${p.l}`,
    }, ringG, doc);
  }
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
  const bins = Array.from({ length: 48 }, () => ({ total: 0, byKey: new Map() }));
  for (const d of u.days) {
    const dayHitAll = new Set();
    const dayHitByKey = new Map();
    const aiList = Array.isArray(d.aiProj) && d.aiProj.length
      ? d.aiProj
      : (d.ai || []).map(([a, b]) => ({ a, b, p: "" }));
    for (const sg of [...aiList, ...(d.aiTasks || [])]) {
      if (!aiProjPal.matches(sg.p, state.aiProjFilter)) continue;
      const info = aiProjPal.resolve(sg.p);
      let keySet = dayHitByKey.get(info.key);
      if (!keySet) {
        keySet = new Set();
        dayHitByKey.set(info.key, keySet);
      }
      for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
        dayHitAll.add(bin);
        keySet.add(bin);
      }
    }
    for (const bin of dayHitAll) bins[bin].total++;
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
    svgEl("path", {
      d: ap,
      stroke: info.color,
      "stroke-width": f1(strokeW),
      fill: "none",
      opacity: (0.15 + (0.85 * entry.total) / u.days.length).toFixed(2),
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
