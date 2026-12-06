import { fallbackSpiralMeasure, truncText } from "../../core/spiral-math.js";
import { clockRange, dur } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import { bindInteractiveItemEvents } from "./menus.js";

/**
 * Create a DOM-backed SVG text width measurer for outer spiral labels.
 */
export function measureSpiralLabels(labelsG, fontScale = 1) {
  const fs = Math.max(1, Number(fontScale) || 1);
  const probes = svgEl("g", { visibility: "hidden", "aria-hidden": "true" }, labelsG);
  const nodes = {
    title: svgEl("text", { class: "naut-label-text" }, probes),
    meta: svgEl("text", { class: "naut-label-meta" }, probes),
    duration: svgEl("text", { class: "naut-label-dur" }, probes),
  };
  if (fs !== 1) {
    nodes.title.style.fontSize = `${(10.5 * fs).toFixed(2)}px`;
    nodes.meta.style.fontSize = `${(8.6 * fs).toFixed(2)}px`;
    nodes.duration.style.fontSize = `${(9.2 * fs).toFixed(2)}px`;
  }
  const widths = new Map();
  // Bold on hover; reserve slightly wider box width ahead of time.
  nodes.title.style.fontWeight = "600";
  return (text, kind) => {
    if (!text) return 0;
    const key = kind + "\0" + text;
    if (widths.has(key)) return widths.get(key);
    const node = nodes[kind];
    node.textContent = text;
    const width = node.getComputedTextLength?.() || fallbackSpiralMeasure(text, kind) * fs;
    widths.set(key, width);
    return width;
  };
}

/**
 * Render placed outer spiral labels, leader paths, and interactive event handlers.
 */
export function renderSpiralLabels({
  svg,
  labelsG,
  labelsLayout,
  labelCandidates,
  debugSpiralLabels = false,
  lockViewBox = false,
  view,
  plugin,
  file,
  dayKey,
  autoKeys,
  pStep,
  journalLines,
  link,
  hov,
}) {
  if (!labelsG || !labelsLayout) return;
  labelsG.replaceChildren();
  const { fontScale, placed, viewBox } = labelsLayout;
  if (!lockViewBox) {
    svg.setAttribute("viewBox", viewBox.viewBox);
    svg.style.maxWidth = `${viewBox.maxWidth}px`;
  }
  labelsG.style.setProperty("--naut-lbl-fs", `${(10.5 * fontScale).toFixed(2)}px`);
  labelsG.style.setProperty("--naut-lbl-dur-fs", `${(9.2 * fontScale).toFixed(2)}px`);
  labelsG.style.setProperty("--naut-lbl-meta-fs", `${(8.8 * fontScale).toFixed(2)}px`);

  const candByItem = new Map();
  for (const cand of labelCandidates || []) candByItem.set(cand.item, cand);

  for (const lb of placed) {
    if (debugSpiralLabels) {
      svgEl("rect", { x: lb.x, y: lb.y, width: lb.w, height: lb.h, class: "naut-label-box" }, labelsG);
    }
    const dirCls = lb.atVertex ? "is-vertex" : lb.onLeft ? "is-left" : "is-right";
    const g = svgEl("g", {
      class: `naut-label-group ${lb.toneCls}${lb.done ? " is-done" : ""}${lb.compact ? " is-compact" : ""} ${dirCls}`,
    }, labelsG);
    if (lb.color) g.style.setProperty("--naut-lbl-c", lb.color);
    svgEl("path", { d: lb.pathD, class: "naut-link-line" }, g);
    svgEl("circle", { cx: lb.anchorX.toFixed(1), cy: lb.anchorY.toFixed(1), r: 2.0, class: "naut-link-dot" }, g);
    const body = svgEl("g", { class: "naut-label-body" }, g);
    if (lb.atVertex) {
      svgEl("rect", {
        x: (lb.x + lb.w / 2 - 8).toFixed(1),
        y: (lb.sinA < 0 ? lb.y + lb.h - 2 : lb.y).toFixed(1),
        width: "16",
        height: "2",
        rx: "1",
        class: "naut-label-bar",
      }, body);
    } else {
      svgEl("rect", {
        x: (lb.onLeft ? lb.x + lb.w - 2.2 : lb.x).toFixed(1),
        y: (lb.y + Math.round((lb.compact ? 2.5 : 3) * fontScale)).toFixed(1),
        width: "2.2",
        height: String(Math.round((lb.compact ? 11 : 21) * fontScale)),
        rx: "1.1",
        class: "naut-label-bar",
      }, body);
    }
    const tx = lb.atVertex ? lb.x + lb.w / 2 : (lb.onLeft ? lb.x + lb.w - 6 : lb.x + 6);
    const ta = lb.atVertex ? "middle" : (lb.onLeft ? "end" : "start");
    const titleY = lb.atVertex
      ? (lb.compact ? lb.y + lb.h / 2 : (lb.sinA < 0 ? lb.y + 6.5 * fontScale : lb.y + 9.5 * fontScale))
      : (lb.compact ? lb.y + lb.h / 2 : lb.y + 7.5 * fontScale);
    const txt = svgEl("text", {
      x: tx.toFixed(1),
      y: titleY.toFixed(1),
      "text-anchor": ta,
      "dominant-baseline": "central",
      class: "naut-label-text",
    }, body);
    txt.textContent = lb.text;
    if (lb.compact && lb.durText) {
      svgEl("tspan", { class: "naut-label-dur" }, txt).textContent = `\u00a0\u00a0${lb.durText}`;
    }
    if (!lb.compact && lb.meta) {
      const metaEl = svgEl("text", {
        x: tx.toFixed(1),
        y: (titleY + 12.5 * fontScale).toFixed(1),
        "text-anchor": ta,
        "dominant-baseline": "central",
        class: "naut-label-meta",
      }, body);
      metaEl.textContent = lb.meta;
    }

    link(lb.item, g);
    const itemSpan = candByItem.get(lb.item);
    const spanTip = clockRange(
      lb.item.start ?? itemSpan?.start ?? 0,
      lb.item.end ?? itemSpan?.end ?? 0,
    );
    hov(
      g,
      itemSpan ? `${clockRange(itemSpan.start, itemSpan.end)} · ${dur(itemSpan.totalDur)}` : spanTip,
      itemSpan?.hoverText || lb.text,
      itemSpan?.hoverSub || "",
    );
    const lblHeader = `${truncText(itemSpan?.hoverText || lb.text, 24)}${itemSpan ? ` · ${clockRange(itemSpan.start, itemSpan.end)}` : ""}${itemSpan?.parentHint || ""}`;
    bindInteractiveItemEvents({
      target: g,
      item: lb.item,
      header: lblHeader,
      view,
      plugin,
      file,
      dayKey,
      autoKeys,
      pStep,
      journalLines,
    });
  }
}
