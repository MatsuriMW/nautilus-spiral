import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { findPersonNameSpans } from "../core/name-redact.js";
import { splitList } from "../core/path-utils.js";
import {
  drawCanvasMosaicPill,
  parseSvgViewBox,
  prepareExportSvgClone,
  resolveExportRedactSetting,
  triggerBlobDownload,
} from "./spiral/export-image.js";

function fitText(ctx, text, maxWidth) {
  const s = String(text || "");
  if (!s || !(maxWidth > 0) || ctx.measureText(s).width <= maxWidth) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${s.slice(0, mid)}…`).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${s.slice(0, lo)}…` : "…";
}

/**
 * Read theme-aware paper/ink palette tokens for exported charts.
 */
export function readChartThemePalette(win, hostEl) {
  const getCS = win?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const cs = getCS && hostEl ? getCS(hostEl) : null;
  const g = (name, fb) => cs?.getPropertyValue(name)?.trim() || fb;
  const bg = g("--naut-bg", g("--background-primary", "#ffffff"));
  const bg2 = g("--naut-bg-2", g("--background-secondary", "#f5f6f8"));
  const border = g("--naut-border", g("--background-modifier-border", "#e0e2e6"));
  const text = g("--naut-text", g("--text-normal", "#222222"));
  const muted = g("--naut-text-muted", g("--text-muted", "#5c6370"));
  const faint = g("--naut-text-faint", g("--text-faint", "#8b919d"));
  const main = g("--naut-main", "#cf4d4a");
  const task = g("--naut-task", "#5c86b4");
  const done = g("--naut-kw-done", "#629c7f");
  const orange = g("--naut-orange", "#bf7a45");
  const ai = g("--naut-ai-claude", "#d97757");
  const docEl = hostEl?.ownerDocument?.body;
  const isDark = Boolean(docEl?.classList?.contains?.("theme-dark"));
  return {
    bg,
    bg2,
    border,
    text,
    muted,
    faint,
    main,
    task,
    done,
    orange,
    ai,
    isDark,
    fontFam: cs?.fontFamily || "sans-serif",
  };
}

/**
 * Draw Canvas text with optional in-place paper-ink mosaic pills over detected person names.
 */
export function drawCanvasRedactedText(ctx, text, {
  x = 0,
  y = 0,
  maxWidth = 0,
  fontSize = 14,
  color = "#222222",
  bg = "#ffffff",
  ink = "#5c6370",
  redactNames = true,
  customNames = [],
} = {}) {
  const raw = String(text || "");
  if (!raw) return 0;
  const vis = maxWidth > 0 ? fitText(ctx, raw, maxWidth) : raw;
  const spans = redactNames ? findPersonNameSpans(vis, { customNames }) : [];
  if (!spans.length) {
    ctx.fillStyle = color;
    ctx.fillText(vis, x, y);
    return ctx.measureText(vis).width;
  }
  const visLimit = vis !== raw && vis.endsWith("…") ? vis.length - 1 : vis.length;
  let curX = x;
  let pos = 0;
  const pillH = Math.max(8, fontSize * 1.15);
  const radius = Math.max(2, Math.round(fontSize * 0.22));
  for (const sp of spans) {
    if (sp.start >= visLimit) continue;
    const end = Math.min(sp.end, visLimit);
    if (sp.start > pos) {
      const chunk = vis.slice(pos, sp.start);
      ctx.fillStyle = color;
      ctx.fillText(chunk, curX, y);
      curX += ctx.measureText(chunk).width;
    }
    const seg = vis.slice(sp.start, end);
    const w = Math.max(6, ctx.measureText(seg).width);
    drawCanvasMosaicPill(ctx, {
      x: curX - 1,
      y: y - pillH / 2,
      w: w + 2,
      h: pillH,
      bg,
      ink: ink || color,
      radius,
    });
    curX += w;
    pos = end;
  }
  if (pos < vis.length) {
    const tail = vis.slice(pos);
    ctx.fillStyle = color;
    ctx.fillText(tail, curX, y);
    curX += ctx.measureText(tail).width;
  }
  return curX - x;
}

function resolveRedactionOpts(plugin, redactNames, customNames) {
  const cfg = plugin?.settings || {};
  return {
    shouldRedact: redactNames !== undefined ? Boolean(redactNames) : resolveExportRedactSetting(cfg),
    names: customNames !== undefined ? customNames : splitList(cfg.exportRedactNames),
  };
}

function decodeBase64ToBytes(b64) {
  if (!b64 || typeof globalThis.atob !== "function") return new Uint8Array(0);
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function canvasToBytes(canvas) {
  if (typeof canvas?.toBlob === "function") {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      return { blob, bytes, dataUrlFallback: () => canvas.toDataURL("image/png") };
    }
  }
  const dataUrl = typeof canvas?.toDataURL === "function" ? canvas.toDataURL("image/png") : "";
  const b64 = dataUrl.split(",")[1] || "";
  const bytes = decodeBase64ToBytes(b64);
  return { blob: null, bytes, dataUrlFallback: () => dataUrl };
}

async function deliverChartExport({ plugin, doc, bytes, blob, dataUrlFallback, filename, mode, shouldRedact }) {
  if (mode === "copy") {
    const ok = await plugin?.host?.writeClipboardImage?.(bytes);
    if (ok) {
      new OB.Notice(shouldRedact ? t("chart.export_copied_redacted") : t("chart.export_copied"));
      return true;
    }
    new OB.Notice(t("spiral.export_copy_failed"));
    return false;
  }
  triggerBlobDownload({ doc, blob, dataUrlFallback, filename });
  new OB.Notice(t("spiral.export_saved_tpl", { v0: filename }));
  return true;
}

function drawExportHeader(ctx, {
  width,
  padX,
  headH,
  title,
  subtitle,
  pal,
  shouldRedact,
  customNames,
}) {
  const titleSize = Math.max(18, Math.round(headH * 0.30));
  const subSize = Math.max(13, Math.round(headH * 0.21));
  const brandSize = Math.max(13, Math.round(headH * 0.20));
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  ctx.fillStyle = pal.faint;
  ctx.font = `500 ${brandSize}px ${pal.fontFam}`;
  const brandText = "Nautilus Spiral";
  const brandW = ctx.measureText(brandText).width;
  ctx.fillText(brandText, width - padX, Math.round(headH * (subtitle ? 0.36 : 0.52)));

  const leftAvail = Math.max(120, width - padX * 2 - brandW - 18);
  ctx.textAlign = "left";
  if (title) {
    ctx.font = `600 ${titleSize}px ${pal.fontFam}`;
    drawCanvasRedactedText(ctx, title, {
      x: padX,
      y: Math.round(headH * (subtitle ? 0.34 : 0.52)),
      maxWidth: leftAvail,
      fontSize: titleSize,
      color: pal.text,
      bg: pal.bg,
      ink: pal.muted,
      redactNames: shouldRedact,
      customNames,
    });
  }
  if (subtitle) {
    ctx.font = `400 ${subSize}px ${pal.fontFam}`;
    drawCanvasRedactedText(ctx, subtitle, {
      x: padX,
      y: Math.round(headH * 0.72),
      maxWidth: width - padX * 2,
      fontSize: subSize,
      color: pal.muted,
      bg: pal.bg,
      ink: pal.muted,
      redactNames: shouldRedact,
      customNames,
    });
  }
}

function drawExportLegend(ctx, { width, yStart, footH, padX, items, pal, shouldRedact, customNames }) {
  if (!items?.length) return;
  const fontSize = Math.max(13, Math.round(footH * 0.28));
  const dotSize = Math.max(8, Math.round(fontSize * 0.72));
  ctx.font = `500 ${fontSize}px ${pal.fontFam}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  let cx = padX;
  const cy = yStart + Math.round(footH * 0.5);
  const maxX = width - padX;
  for (const item of items) {
    const label = String(item?.label || "");
    if (!label) continue;
    const itemW = dotSize + 7 + ctx.measureText(label).width + 18;
    if (cx > padX && cx + itemW > maxX) break;
    ctx.fillStyle = item.color || pal.faint;
    ctx.fillRect(cx, cy - dotSize / 2, dotSize, dotSize);
    cx += dotSize + 7;
    drawCanvasRedactedText(ctx, label, {
      x: cx,
      y: cy,
      maxWidth: maxX - cx,
      fontSize,
      color: pal.muted,
      bg: pal.bg,
      ink: pal.muted,
      redactNames: shouldRedact,
      customNames,
    });
    cx += ctx.measureText(label).width + 18;
  }
}

async function rasterizeSvgElement(svg, { win, pal, shouldRedact, customNames, redactSelector, maxEdge = 1600 }) {
  const vb = parseSvgViewBox(svg);
  const scale = Math.min(4, Math.max(2, maxEdge / Math.max(vb.w, vb.h)));
  const drawW = Math.round(vb.w * scale);
  const drawH = Math.round(vb.h * scale);
  const redactMatch = redactSelector
    ? (el) => typeof el?.matches === "function" && el.matches(redactSelector)
    : (el) => String(el?.tagName || "").toLowerCase() === "text";

  const clone = prepareExportSvgClone(svg, {
    win,
    redactNames: shouldRedact,
    customNames,
    bgColor: pal.bg,
    redactMatch,
  });
  clone.setAttribute("width", String(drawW));
  clone.setAttribute("height", String(drawH));

  const Serializer = win?.XMLSerializer || XMLSerializer;
  const ImgCtor = win?.Image || Image;
  const xml = new Serializer().serializeToString(clone);
  const img = new ImgCtor();
  await new Promise((ok, bad) => {
    img.onload = ok;
    img.onerror = () => bad(new Error(t("chart.export_failed")));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  });
  return { img, drawW, drawH, vb, clone, xml };
}

/**
 * Render and export (copy to clipboard or download PNG) a Canvas-based chart at 2x resolution.
 */
export async function exportCanvasChart({
  canvas = null,
  sourceCanvas = null,
  drawFn = null,
  hostEl = null,
  doc = null,
  win = null,
  plugin = null,
  title = "",
  subtitle = "",
  legendItems = null,
  filename = "nautilus-chart.png",
  bgColor = "",
  textColor = "",
  mutedColor = "",
  faintColor = "",
  isDark = false,
  mode = "copy",
  redactNames,
  customNames,
  logicalWidth = 0,
  logicalHeight = 0,
} = {}) {
  const targetCanvas = sourceCanvas || canvas;
  const hostDoc = doc || targetCanvas?.ownerDocument || hostEl?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const hostWin = win || hostDoc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!hostDoc) return false;
  if (!targetCanvas && typeof drawFn !== "function") return false;

  try {
    const pal = readChartThemePalette(hostWin, hostEl || targetCanvas);
    if (bgColor) pal.bg = bgColor;
    if (textColor) pal.text = textColor;
    if (mutedColor) pal.muted = mutedColor;
    if (faintColor) pal.faint = faintColor;
    if (isDark) pal.isDark = true;

    const { shouldRedact, names } = resolveRedactionOpts(plugin, redactNames, customNames);
    let drawW = logicalWidth > 0 ? Math.round(logicalWidth * 2) : (targetCanvas?.width || 1200);
    let drawH = logicalHeight > 0 ? Math.round(logicalHeight * 2) : (targetCanvas?.height || 680);
    if (targetCanvas && !(logicalWidth > 0) && targetCanvas.width > 0 && targetCanvas.width < 900) {
      const k = 2;
      drawW = Math.round(targetCanvas.width * k);
      drawH = Math.round(targetCanvas.height * k);
    }
    const baseEdge = Math.max(drawW, drawH, 720);
    const padX = Math.round(baseEdge * 0.036);
    const headH = Math.round(baseEdge * (subtitle ? 0.088 : 0.064));
    const footH = legendItems?.length ? Math.round(baseEdge * 0.056) : Math.round(baseEdge * 0.028);

    const out = hostDoc.createElement("canvas");
    out.width = drawW + padX * 2;
    out.height = headH + drawH + footH;
    const ctx = out.getContext("2d");
    if (!ctx) return false;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, out.width, out.height);
    drawExportHeader(ctx, { width: out.width, padX, headH, title, subtitle, pal, shouldRedact, customNames: names });

    if (typeof drawFn === "function") {
      ctx.save();
      ctx.translate(padX, headH);
      await drawFn(ctx, { width: drawW, height: drawH, pal, shouldRedact, customNames: names });
      ctx.restore();
    } else if (targetCanvas) {
      ctx.drawImage(targetCanvas, padX, headH, drawW, drawH);
    }

    if (legendItems?.length) {
      drawExportLegend(ctx, { width: out.width, yStart: headH + drawH, footH, padX, items: legendItems, pal, shouldRedact, customNames: names });
    }

    const encoded = await canvasToBytes(out);
    const delivered = await deliverChartExport({
      plugin,
      doc: hostDoc,
      ...encoded,
      filename,
      mode,
      shouldRedact,
    });
    return delivered ? { ok: true, width: out.width, height: out.height, bytes: encoded.bytes, filename } : false;
  } catch (err) {
    console.error("[nautilus-spiral] canvas chart export failed", err);
    new OB.Notice(t("chart.export_failed"));
    return false;
  }
}

/**
 * Render and export (copy to clipboard or download PNG) an SVG chart with in-place mosaic redaction.
 */
export async function exportSvgChart({
  svg,
  hostEl = null,
  doc = null,
  win = null,
  plugin = null,
  title = "",
  subtitle = "",
  filename = "nautilus-chart.png",
  mode = "copy",
  redactNames,
  customNames,
  redactSelector = "",
  maxEdge = 1600,
} = {}) {
  if (!svg) return false;
  const hostDoc = doc || svg.ownerDocument || hostEl?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const hostWin = win || hostDoc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!hostDoc) return false;

  try {
    const pal = readChartThemePalette(hostWin, hostEl || svg);
    const { shouldRedact, names } = resolveRedactionOpts(plugin, redactNames, customNames);
    const { img, drawW, drawH } = await rasterizeSvgElement(svg, {
      win: hostWin,
      pal,
      shouldRedact,
      customNames: names,
      redactSelector,
      maxEdge,
    });

    const baseEdge = Math.max(drawW, drawH);
    const padX = Math.round(baseEdge * 0.045);
    const headH = Math.round(baseEdge * (subtitle ? 0.09 : 0.065));
    const padBottom = Math.round(baseEdge * 0.036);

    const out = hostDoc.createElement("canvas");
    out.width = drawW + padX * 2;
    out.height = headH + drawH + padBottom;
    const ctx = out.getContext("2d");
    if (!ctx) return false;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, out.width, out.height);
    drawExportHeader(ctx, { width: out.width, padX, headH, title, subtitle, pal, shouldRedact, customNames: names });
    ctx.drawImage(img, padX, headH, drawW, drawH);

    const encoded = await canvasToBytes(out);
    const delivered = await deliverChartExport({
      plugin,
      doc: hostDoc,
      ...encoded,
      filename,
      mode,
      shouldRedact,
    });
    return delivered ? { ok: true, width: out.width, height: out.height, bytes: encoded.bytes, filename } : false;
  } catch (err) {
    console.error("[nautilus-spiral] svg chart export failed", err);
    new OB.Notice(t("chart.export_failed"));
    return false;
  }
}

/**
 * Compose Overview Compare SVGs (two mini dials + polar delta) into one PNG export.
 */
export async function exportCompareChart({
  svgA,
  svgB,
  svgD,
  labelA = "",
  labelB = "",
  hostEl = null,
  plugin = null,
  title = "",
  subtitle = "",
  filename = "nautilus-compare.png",
  mode = "copy",
} = {}) {
  if (!svgA || !svgB || !svgD) return false;
  const hostDoc = svgA.ownerDocument || hostEl?.ownerDocument || document;
  const hostWin = hostDoc?.defaultView || (typeof window !== "undefined" ? window : null);
  try {
    const pal = readChartThemePalette(hostWin, hostEl || svgA);
    const { shouldRedact, names } = resolveRedactionOpts(plugin);
    const [rA, rB, rD] = await Promise.all([
      rasterizeSvgElement(svgA, { win: hostWin, pal, shouldRedact, customNames: names, maxEdge: 640 }),
      rasterizeSvgElement(svgB, { win: hostWin, pal, shouldRedact, customNames: names, maxEdge: 640 }),
      rasterizeSvgElement(svgD, { win: hostWin, pal, shouldRedact, customNames: names, maxEdge: 640 }),
    ]);

    const cellW = 540;
    const gap = 24;
    const padX = 40;
    const headH = 92;
    const subLblH = 30;
    const outW = padX * 2 + cellW * 3 + gap * 2;
    const outH = headH + subLblH + cellW + 32;
    const out = hostDoc.createElement("canvas");
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext("2d");
    if (!ctx) return false;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, outW, outH);
    drawExportHeader(ctx, { width: outW, padX, headH, title, subtitle, pal, shouldRedact, customNames: names });

    const panels = [
      { res: rA, lbl: labelA },
      { res: rB, lbl: labelB },
      { res: rD, lbl: t("overview.cmp_polar_title") },
    ];
    ctx.font = `600 16px ${pal.fontFam}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    panels.forEach((p, idx) => {
      const x = padX + idx * (cellW + gap);
      drawCanvasRedactedText(ctx, p.lbl, {
        x: x + 8,
        y: headH + 14,
        maxWidth: cellW - 16,
        fontSize: 16,
        color: pal.text,
        bg: pal.bg,
        ink: pal.muted,
        redactNames: shouldRedact,
        customNames: names,
      });
      ctx.drawImage(p.res.img, x, headH + subLblH, cellW, cellW);
    });

    const encoded = await canvasToBytes(out);
    const delivered = await deliverChartExport({ plugin, doc: hostDoc, ...encoded, filename, mode, shouldRedact });
    return delivered ? { ok: true, width: outW, height: outH, bytes: encoded.bytes, filename } : false;
  } catch (err) {
    console.error("[nautilus-spiral] compare export failed", err);
    new OB.Notice(t("chart.export_failed"));
    return false;
  }
}

/**
 * Open the unified 2-item chart export menu (Copy image / Save PNG).
 */
export function openChartExportMenu({ event = null, targetEl = null, onCopy, onSave } = {}) {
  event?.preventDefault?.();
  event?.stopPropagation?.();
  const menu = new OB.Menu();
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_copy_image"));
    if (typeof mi.setIcon === "function") mi.setIcon("copy");
    mi.onClick(() => onCopy?.());
  });
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_save_png"));
    if (typeof mi.setIcon === "function") mi.setIcon("download");
    mi.onClick(() => onSave?.());
  });
  const anchor = targetEl || event?.currentTarget;
  if (anchor && typeof anchor.getBoundingClientRect === "function" && typeof menu.showAtPosition === "function") {
    const r = anchor.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else if (event && typeof menu.showAtMouseEvent === "function") {
    menu.showAtMouseEvent(event);
  }
  return menu;
}

/**
 * Mount a subtle camera export icon button.
 */
export function createChartExportButton(parent, { doc = null, title = "", onClick, cls = "naut-chart-exp-btn" } = {}) {
  const hostDoc = doc || parent?.ownerDocument || document;
  const btn = hostDoc.createElement("button");
  btn.type = "button";
  btn.className = cls;
  const tip = title || t("chart.export_tip");
  btn.setAttribute("title", tip);
  btn.setAttribute("aria-label", tip);
  if (typeof OB.setIcon === "function") {
    OB.setIcon(btn, "camera");
    if (!btn.querySelector?.("svg")) OB.setIcon(btn, "download");
  } else {
    btn.textContent = "📷";
  }
  if (typeof onClick === "function") btn.onclick = (ev) => onClick(ev, btn);
  parent?.appendChild?.(btn);
  return btn;
}

/**
 * Append the Overview Dial / Cycle / 2.5D export button onto `zoomBar` without altering existing button indices.
 */
export function mountOverviewDialExport({ zoomBar, dialWrap, dialSvg, cycSvg, dial3d, state, plugin, signal }) {
  if (!zoomBar) return null;
  const doc = zoomBar.ownerDocument;
  const btn = createChartExportButton(zoomBar, {
    doc,
    cls: "naut-ov-export-btn",
    title: t("chart.export_tip"),
  });
  const handler = (ev) => {
    const days = state.model?.days || [];
    const r0 = Math.max(0, state.end - state.N + 1);
    const rDays = days.slice(r0, state.end + 1);
    const span = rDays.length ? `${rDays[0].date}_${rDays[rDays.length - 1].date}` : state.todayStr;
    const focusDate = days[state.focus]?.date || state.todayStr;
    const runExport = (mode) => {
      if (state.dial3d) {
        const c3d = dial3d?.getCanvas?.() || dialWrap?.querySelector?.("canvas.naut-ov-dial-3d");
        const viewTitle = state.view === "cyc" ? t("overview.view_cycle") : t("overview.view_dial");
        return exportCanvasChart({
          sourceCanvas: c3d,
          hostEl: dialWrap,
          doc,
          plugin,
          title: `${viewTitle} (2.5D)`,
          subtitle: rDays.length ? `${rDays[0].date} — ${rDays[rDays.length - 1].date}` : focusDate,
          filename: `nautilus-3d-${state.view}-${span}.png`,
          mode,
        });
      }
      if (state.view === "cyc") {
        return exportSvgChart({
          svg: cycSvg,
          hostEl: dialWrap,
          doc,
          plugin,
          title: t("overview.view_cycle"),
          subtitle: focusDate,
          filename: `nautilus-cycle-${state.cycle}-${focusDate}.png`,
          mode,
        });
      }
      return exportSvgChart({
        svg: dialSvg,
        hostEl: dialWrap,
        doc,
        plugin,
        title: t("overview.view_dial"),
        subtitle: rDays.length ? `${rDays[0].date} — ${rDays[rDays.length - 1].date}` : focusDate,
        filename: `nautilus-dial-${span}.png`,
        mode,
      });
    };
    openChartExportMenu({
      event: ev,
      targetEl: btn,
      onCopy: () => runExport("copy"),
      onSave: () => runExport("save"),
    });
  };
  if (typeof btn.addEventListener === "function") {
    btn.addEventListener("click", handler, { signal });
  } else {
    btn.onclick = handler;
  }
  return btn;
}
