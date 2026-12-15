import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { splitList } from "../../core/path-utils.js";
import { readNautTheme } from "../theme-tokens.js";
import { saveExportFile, shareOrCopyExportImage } from "../dom-helpers.js";
import {
  drawCenteredText,
  drawExportBrandMark,
  isProExportActive,
  parseSvgViewBox,
  prepareExportSvgClone,
  resolveExportFontFamily,
  resolveExportRedactSetting,
  resolveOpaqueBaseBg,
} from "./primitives.js";

/**
 * Render the currently displayed SpiralView or Focus-Now SVG into high-DPI PNG bytes.
 */
export async function renderLiveSpiralPng({
  svg,
  root = null,
  dateLabel = "",
  redactNames = true,
  customNames = [],
  maxEdge = 1600,
  showPro = true,
} = {}) {
  if (!svg) return null;
  const doc = svg.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!doc) return null;

  const pal = readNautTheme(root || svg, win);
  const { bg, text: textCol, muted: mutedCol, faint: faintCol, accent: accentCol, proSage: proCol } = pal;
  const fontFam = resolveExportFontFamily(pal.computedFont);

  const vb = parseSvgViewBox(svg);
  const scale = Math.min(4, Math.max(2.5, maxEdge / Math.max(vb.w, vb.h)));
  const drawW = Math.round(vb.w * scale);
  const drawH = Math.round(vb.h * scale);

  const clone = prepareExportSvgClone(svg, { win, redactNames, customNames, bgColor: bg });
  clone.setAttribute("width", String(drawW));
  clone.setAttribute("height", String(drawH));

  const Serializer = win?.XMLSerializer || XMLSerializer;
  const ImgCtor = win?.Image || Image;
  const xml = new Serializer().serializeToString(clone);
  const img = new ImgCtor();
  await new Promise((ok, bad) => {
    img.onload = ok;
    img.onerror = () => bad(new Error(t("plugin.could_not_draw_the_spiral")));
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
  });

  const baseEdge = Math.max(drawW, drawH);
  const padX = Math.round(baseEdge * 0.055);
  const headH = Math.round(baseEdge * 0.062);
  const padBottom = Math.round(baseEdge * 0.045);

  const canvas = doc.createElement("canvas");
  canvas.width = drawW + padX * 2;
  canvas.height = headH + drawH + padBottom;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = resolveOpaqueBaseBg(doc);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const headMidY = Math.round(headH * 0.56);
  const titleSize = Math.max(18, Math.round(headH * 0.34));
  const brandSize = Math.max(15, Math.round(headH * 0.25));
  if (dateLabel) {
    ctx.fillStyle = textCol;
    ctx.font = `600 ${titleSize}px ${fontFam}`;
    ctx.textAlign = "left";
    drawCenteredText(ctx, dateLabel, padX, headMidY);
  }
  drawExportBrandMark(ctx, {
    rightX: canvas.width - padX,
    midY: headMidY,
    brandSize,
    maxWidth: Math.round((canvas.width - padX * 2) * 0.54),
    textCol,
    mutedCol,
    faintCol,
    accentCol,
    proCol,
    showPro,
  });

  ctx.drawImage(img, padX, headH, drawW, drawH);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error(t("spiral.export_failed"));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return {
    blob,
    bytes,
    width: canvas.width,
    height: canvas.height,
    dataUrlFallback: () => canvas.toDataURL("image/png"),
  };
}

/**
 * Export or copy the active SpiralView's live spiral or Focus-Now image.
 */
export async function exportSpiralViewImage({ view, plugin, mode = "copy", redactNames } = {}) {
  const cfg = plugin?.settings || {};
  const shouldRedact = redactNames !== undefined ? Boolean(redactNames) : resolveExportRedactSetting(cfg);
  const root = view?.containerEl?.children?.[1] || view?.containerEl || null;
  const svg = root?.querySelector?.("svg.naut-svg, svg.naut-focus-svg") || null;
  if (!view || !svg || cfg.spiralCollapsed) {
    new OB.Notice(t("spiral.export_expand_first"));
    return false;
  }
  if (view._play != null) {
    new OB.Notice(t("spiral.export_stop_playback"));
    return false;
  }

  try {
    const date = view.date();
    const dayKey = date.format(cfg.format);
    const safeDay = dayKey.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
    const dateLabel = date.format(t("spiral.ddd_mmm_d"));
    const customNames = splitList(cfg.exportRedactNames);
    const showPro = isProExportActive(plugin, { forcePro: Boolean(svg.classList?.contains?.("is-25d") || svg.classList?.contains?.("naut-focus-svg")) });
    const res = await renderLiveSpiralPng({
      svg,
      root,
      dateLabel,
      redactNames: shouldRedact,
      customNames,
      showPro,
    });
    if (!res) {
      new OB.Notice(t("spiral.export_failed"));
      return false;
    }

    const doc = svg.ownerDocument || document;
    const filename = `nautilus-spiral-${safeDay || "today"}.png`;
    if (mode === "copy") {
      const resCopy = await shareOrCopyExportImage({ plugin, doc, blob: res.blob, bytes: res.bytes, filename });
      if (resCopy.ok) {
        if (resCopy.via === "clipboard") new OB.Notice(shouldRedact ? t("spiral.export_copied_redacted") : t("spiral.export_copied"));
        return true;
      }
      if (resCopy.cancelled) return false;
      new OB.Notice(t("spiral.export_copy_failed"));
      return false;
    }

    const saved = await saveExportFile({ plugin, doc, blob: res.blob, bytes: res.bytes, dataUrlFallback: res.dataUrlFallback, filename });
    new OB.Notice(t("spiral.export_saved_tpl", { v0: saved.savedPath || filename }));
    return true;
  } catch (err) {
    console.error("[nautilus-spiral] spiral image export failed", err);
    new OB.Notice(t("spiral.export_failed"));
    return false;
  }
}

/**
 * Export or copy the active Nautilus Spiral sidebar view from a command palette action.
 */
export async function exportActiveSpiralImage(plugin, { mode = "copy", redactNames } = {}) {
  const view = plugin?.views?.()?.[0];
  if (!view) {
    new OB.Notice(t("spiral.export_open_view_first"));
    return false;
  }
  return exportSpiralViewImage({ view, plugin, mode, redactNames });
}
