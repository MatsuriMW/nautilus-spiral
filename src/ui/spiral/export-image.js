import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { findPersonNameSpans, redactPersonNames } from "../../core/name-redact.js";
import { splitList } from "../../core/path-utils.js";
import { setHostTimeout } from "../../host/capabilities.js";

const TRANSIENT_LIVE_CLASSES = ["is-hot", "is-occluding", "is-25d-moving"];

const SVG_INLINE_PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "opacity",
  "filter",
  "font-size",
  "font-weight",
  "font-family",
  "font-variant-numeric",
  "text-anchor",
  "dominant-baseline",
  "text-decoration",
  "visibility",
  "display",
];

const EXPORT_REMOVE_CLASSES = new Set([
  "naut-hit",
  "naut-label-box",
  "naut-now-halo",
  "naut-ai-live-halo",
  "naut-pomo-now-halo",
  "naut-ai-flow",
]);

function collectElements(rootEl, out = []) {
  if (!rootEl) return out;
  out.push(rootEl);
  for (const child of rootEl.children || []) {
    collectElements(child, out);
  }
  return out;
}

function hasAnyClass(el, classSet) {
  const clsAttr = typeof el?.getAttribute === "function" ? el.getAttribute("class") : "";
  if (el?.classList && typeof el.classList.contains === "function") {
    for (const c of classSet) {
      if (el.classList.contains(c)) return true;
    }
  }
  if (!clsAttr) return false;
  return String(clsAttr).split(/\s+/).some((c) => classSet.has(c));
}

function hasClass(el, cls) {
  if (el?.classList && typeof el.classList.contains === "function") {
    if (el.classList.contains(cls)) return true;
  }
  const clsAttr = typeof el?.getAttribute === "function" ? el.getAttribute("class") : "";
  return Boolean(clsAttr) && String(clsAttr).split(/\s+/).includes(cls);
}

/**
 * Parse an SVG element's `viewBox` attribute into numeric `{ x, y, w, h }` dimensions.
 */
export function parseSvgViewBox(svg) {
  const raw = typeof svg?.getAttribute === "function" ? svg.getAttribute("viewBox") : "";
  const parts = String(raw || "").trim().split(/[\s,]+/).map(Number);
  if (parts.length === 4 && parts.every((n) => Number.isFinite(n)) && parts[2] > 0 && parts[3] > 0) {
    return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
  }
  return { x: 0, y: 0, w: 320, h: 320 };
}

/**
 * Rewrite `url("app://...#id")` or `url('#id')` references to canonical `url(#id)`
 * so local `<defs>` patterns and gradients resolve inside standalone SVG data URLs.
 */
export function normalizeSvgPaintUrl(val) {
  const s = String(val || "").trim();
  if (!s) return s;
  return s.replace(/url\(\s*(['"]?)[^)#]*#([A-Za-z0-9_:-]+)\1\s*\)/g, "url(#$2)");
}

function shouldDropCloneNode(el) {
  const tag = String(el?.tagName || "").toLowerCase();
  if (tag === "title") return true;
  if (typeof el?.getAttribute === "function" && el.getAttribute("visibility") === "hidden") return true;
  return hasAnyClass(el, EXPORT_REMOVE_CLASSES);
}

const MOSAIC_ALPHAS = [0.16, 0.30, 0.22, 0.36, 0.19, 0.28];
const SVG_NS = "http://www.w3.org/2000/svg";

function createSvgNode(doc, tag, attrs = {}) {
  const el = typeof doc?.createElementNS === "function"
    ? doc.createElementNS(SVG_NS, tag)
    : doc?.createElement?.(tag);
  if (!el) return null;
  for (const [k, v] of Object.entries(attrs)) {
    if (v != null) el.setAttribute?.(k, String(v));
  }
  return el;
}

function createTextNode(doc, text) {
  return typeof doc?.createTextNode === "function" ? doc.createTextNode(text) : null;
}

function measureSvgSpanBox(liveTextEl, start, end) {
  if (typeof liveTextEl?.getExtentOfChar !== "function") return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = start; i < end; i++) {
    try {
      const box = liveTextEl.getExtentOfChar(i);
      if (!box || !Number.isFinite(box.x) || !Number.isFinite(box.y)
        || !Number.isFinite(box.width) || !Number.isFinite(box.height)) {
        return null;
      }
      if (box.width <= 0 && box.height <= 0) continue;
      if (box.x < minX) minX = box.x;
      if (box.y < minY) minY = box.y;
      if (box.x + box.width > maxX) maxX = box.x + box.width;
      if (box.y + box.height > maxY) maxY = box.y + box.height;
    } catch {
      return null;
    }
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (!(w > 0 && h > 0)) return null;
  return { x: minX, y: minY, w, h };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draw an in-place soft paper mosaic mask pill onto a 2D Canvas context.
 */
export function drawCanvasMosaicPill(ctx, { x, y, w, h, bg = "#ffffff", ink = "#5c6370", radius = 3 } = {}) {
  if (!ctx || !(w > 0) || !(h > 0)) return;
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = bg;
  ctx.globalAlpha = 0.94;
  ctx.fill();

  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  const inset = Math.max(1, Math.min(2, h * 0.08));
  const ix = x + inset;
  const iy = y + inset;
  const iw = Math.max(2, w - inset * 2);
  const ih = Math.max(2, h - inset * 2);
  const rows = 2;
  const tileH = ih / rows;
  const cols = Math.max(3, Math.round(iw / Math.max(3, tileH * 1.15)));
  const tileW = iw / cols;
  ctx.fillStyle = ink;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.globalAlpha = MOSAIC_ALPHAS[(r * 3 + c * 5) % MOSAIC_ALPHAS.length];
      ctx.fillRect(ix + c * tileW, iy + r * tileH, tileW + 0.5, tileH + 0.5);
    }
  }
  ctx.restore();

  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function applySvgMosaicRedaction({ liveEl, cloneEl, doc, customNames, bgColor, inkColor }) {
  const textNodes = [...(cloneEl.childNodes || [])].filter(
    (node) => node?.nodeType === 3 && typeof node.nodeValue === "string" && node.nodeValue.trim(),
  );
  if (!textNodes.length) return;

  const canBuildNodes = Boolean(
    doc
    && typeof cloneEl.insertBefore === "function"
    && (typeof doc.createElementNS === "function" || typeof doc.createElement === "function")
    && typeof doc.createTextNode === "function",
  );

  let charOffset = 0;
  const mosaicBoxes = [];
  for (const node of textNodes) {
    const rawText = node.nodeValue;
    const spans = findPersonNameSpans(rawText, { customNames });
    if (!spans.length) {
      charOffset += rawText.length;
      continue;
    }

    const boxes = canBuildNodes
      ? spans.map((sp) => measureSvgSpanBox(liveEl, charOffset + sp.start, charOffset + sp.end))
      : null;

    if (canBuildNodes && boxes && boxes.every(Boolean)) {
      let pos = 0;
      for (let i = 0; i < spans.length; i++) {
        const sp = spans[i];
        const box = boxes[i];
        if (sp.start > pos) {
          const tn = createTextNode(doc, rawText.slice(pos, sp.start));
          if (tn) cloneEl.insertBefore(tn, node);
        }
        const spacer = createSvgNode(doc, "tspan", {
          textLength: box.w.toFixed(1),
          lengthAdjust: "spacingAndGlyphs",
          style: "fill:none;stroke:none;opacity:0",
        });
        const filler = createTextNode(doc, "\u00b7\u00b7");
        if (spacer && filler) {
          spacer.appendChild(filler);
          cloneEl.insertBefore(spacer, node);
        }
        mosaicBoxes.push(box);
        pos = sp.end;
      }
      if (pos < rawText.length) {
        const tail = createTextNode(doc, rawText.slice(pos));
        if (tail) cloneEl.insertBefore(tail, node);
      }
      if (typeof cloneEl.removeChild === "function") cloneEl.removeChild(node);
      else node.remove?.();
    } else {
      node.nodeValue = redactPersonNames(rawText, { customNames });
    }
    charOffset += rawText.length;
  }

  if (!mosaicBoxes.length || !cloneEl.parentNode) return;
  const mosaicG = createSvgNode(doc, "g", { class: "naut-redact-mosaic" });
  if (!mosaicG) return;

  for (const box of mosaicBoxes) {
    const padY = Math.min(1.1, box.h * 0.12);
    const bx = box.x - 0.6;
    const by = box.y + padY;
    const bw = Math.max(4, box.w + 1.2);
    const bh = Math.max(4, box.h - padY * 2);

    const bgRect = createSvgNode(doc, "rect", {
      x: bx.toFixed(1),
      y: by.toFixed(1),
      width: bw.toFixed(1),
      height: bh.toFixed(1),
      rx: "2.2",
      style: `fill:${bgColor};fill-opacity:0.94;stroke:none`,
    });
    if (bgRect) mosaicG.appendChild(bgRect);

    const ix = bx + 0.6;
    const iy = by + 0.6;
    const iw = Math.max(2, bw - 1.2);
    const ih = Math.max(2, bh - 1.2);
    const rows = 2;
    const tileH = ih / rows;
    const cols = Math.max(3, Math.round(iw / Math.max(2.6, tileH * 1.15)));
    const tileW = iw / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const alpha = MOSAIC_ALPHAS[(r * 3 + c * 5) % MOSAIC_ALPHAS.length];
        const tile = createSvgNode(doc, "rect", {
          x: (ix + c * tileW).toFixed(2),
          y: (iy + r * tileH).toFixed(2),
          width: (tileW + 0.08).toFixed(2),
          height: (tileH + 0.08).toFixed(2),
          style: `fill:${inkColor};fill-opacity:${alpha};stroke:none`,
        });
        if (tile) mosaicG.appendChild(tile);
      }
    }

    const borderRect = createSvgNode(doc, "rect", {
      x: bx.toFixed(1),
      y: by.toFixed(1),
      width: bw.toFixed(1),
      height: bh.toFixed(1),
      rx: "2.2",
      style: `fill:none;stroke:${inkColor};stroke-opacity:0.14;stroke-width:0.5`,
    });
    if (borderRect) mosaicG.appendChild(borderRect);
  }
  cloneEl.parentNode.appendChild(mosaicG);
}

/**
 * Clone the live spiral SVG with inlined computed styles, stripped interactive/transient
 * overlays, normalized `<defs>` URLs, and optional in-place mosaic redaction on labels.
 */
export function prepareExportSvgClone(svg, { win = null, redactNames = true, customNames = [], bgColor = "", redactMatch = null } = {}) {
  const doc = svg?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const viewWin = win || doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const getCS = viewWin?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const matchRedact = typeof redactMatch === "function" ? redactMatch : (el) => hasClass(el, "naut-label-text");
  const liveEls = collectElements(svg);
  const savedTransient = [];

  for (const el of liveEls) {
    if (!el.classList) continue;
    const hit = TRANSIENT_LIVE_CLASSES.filter((c) => el.classList.contains(c));
    if (hit.length) {
      savedTransient.push({ el, hit });
      for (const c of hit) el.classList.remove(c);
    }
  }

  let clone;
  try {
    const rootCs = getCS ? getCS(svg) : null;
    const resolvedBg = bgColor
      || rootCs?.getPropertyValue("--naut-bg")?.trim()
      || rootCs?.getPropertyValue("--background-primary")?.trim()
      || "#ffffff";
    const defaultInk = rootCs?.getPropertyValue("--naut-text-muted")?.trim()
      || rootCs?.getPropertyValue("--text-muted")?.trim()
      || "#5c6370";

    clone = svg.cloneNode(true);
    const cloneEls = collectElements(clone);
    const count = Math.min(liveEls.length, cloneEls.length);
    const pendingRedactions = [];

    for (let i = 0; i < count; i++) {
      const liveEl = liveEls[i];
      const cloneEl = cloneEls[i];
      if (!getCS || !cloneEl || typeof cloneEl.setAttribute !== "function") continue;
      const cs = getCS(liveEl);
      if (!cs || typeof cs.getPropertyValue !== "function") continue;

      const styleParts = [];
      let labelInk = defaultInk;
      for (const prop of SVG_INLINE_PROPS) {
        if (i === 0 && prop === "filter") continue;
        let val = cs.getPropertyValue(prop);
        if (!val) continue;
        if (prop === "filter" && val === "none") continue;
        if (prop === "fill" || prop === "stroke") val = normalizeSvgPaintUrl(val);
        else if (prop === "font-family") val = val.replace(/"/g, "'");
        if (prop === "fill" && val && val !== "none") labelInk = val;
        styleParts.push(`${prop}:${val}`);
      }
      const hasTransformAttr = typeof liveEl.hasAttribute === "function" && liveEl.hasAttribute("transform");
      if (!hasTransformAttr) {
        const tf = cs.getPropertyValue("transform");
        if (tf && tf !== "none") styleParts.push(`transform:${tf}`);
      }
      if (styleParts.length) cloneEl.setAttribute("style", styleParts.join(";"));
      if (redactNames && matchRedact(cloneEl, liveEl)) {
        pendingRedactions.push({ liveEl, cloneEl, inkColor: labelInk });
      }
    }

    for (const { liveEl, cloneEl, inkColor } of pendingRedactions) {
      applySvgMosaicRedaction({
        liveEl,
        cloneEl,
        doc,
        customNames,
        bgColor: resolvedBg,
        inkColor,
      });
    }

    for (let i = cloneEls.length - 1; i >= 1; i--) {
      const cloneEl = cloneEls[i];
      if (shouldDropCloneNode(cloneEl)) {
        cloneEl.remove?.();
      }
    }
  } finally {
    for (const { el, hit } of savedTransient) {
      for (const c of hit) el.classList.add(c);
    }
  }

  clone.setAttribute?.("xmlns", SVG_NS);
  return clone;
}

/**
 * Render the currently displayed SpiralView SVG (2D or 2.5D) into high-DPI PNG bytes.
 */
export async function renderLiveSpiralPng({
  svg,
  root = null,
  dateLabel = "",
  redactNames = true,
  customNames = [],
  maxEdge = 1600,
} = {}) {
  if (!svg) return null;
  const doc = svg.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!doc) return null;

  const getCS = win?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const rootCs = getCS ? getCS(root || svg) : null;
  const bg = rootCs?.getPropertyValue("--naut-bg")?.trim()
    || rootCs?.getPropertyValue("--background-primary")?.trim()
    || "#ffffff";
  const textCol = rootCs?.getPropertyValue("--naut-text")?.trim()
    || rootCs?.getPropertyValue("--text-normal")?.trim()
    || "#222222";
  const faintCol = rootCs?.getPropertyValue("--naut-text-faint")?.trim()
    || rootCs?.getPropertyValue("--text-faint")?.trim()
    || "#8b919d";
  const fontFam = rootCs?.fontFamily || "sans-serif";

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

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const headMidY = Math.round(headH * 0.56);
  const titleSize = Math.max(18, Math.round(headH * 0.34));
  const brandSize = Math.max(13, Math.round(headH * 0.23));
  ctx.textBaseline = "middle";
  if (dateLabel) {
    ctx.fillStyle = textCol;
    ctx.font = `600 ${titleSize}px ${fontFam}`;
    ctx.textAlign = "left";
    ctx.fillText(dateLabel, padX, headMidY);
  }
  ctx.fillStyle = faintCol;
  ctx.font = `500 ${brandSize}px ${fontFam}`;
  ctx.textAlign = "right";
  ctx.fillText("Nautilus Spiral", canvas.width - padX, headMidY);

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
 * Resolve whether exported images/videos should redact person names (default true).
 */
export function resolveExportRedactSetting(cfg) {
  return cfg?.exportRedactPersonNames !== false;
}

/**
 * Trigger a browser download for a generated Blob (falling back to data URL).
 */
export function triggerBlobDownload({ doc, blob, dataUrlFallback = null, filename }) {
  const hostDoc = doc || (typeof document !== "undefined" ? document : null);
  if (!hostDoc) return false;
  const a = hostDoc.createElement("a");
  let objUrl = "";
  if (blob && typeof URL?.createObjectURL === "function") {
    objUrl = URL.createObjectURL(blob);
    a.href = objUrl;
  } else if (typeof dataUrlFallback === "function") {
    a.href = dataUrlFallback();
  } else {
    return false;
  }
  a.download = filename;
  hostDoc.body?.appendChild?.(a);
  a.click();
  a.remove?.();
  if (objUrl && typeof URL?.revokeObjectURL === "function") {
    setHostTimeout(() => URL.revokeObjectURL(objUrl), 10000);
  }
  return true;
}

/**
 * Export or copy the active SpiralView's live spiral image.
 */
export async function exportSpiralViewImage({ view, plugin, mode = "copy", redactNames } = {}) {
  const cfg = plugin?.settings || {};
  const shouldRedact = redactNames !== undefined ? Boolean(redactNames) : resolveExportRedactSetting(cfg);
  const root = view?.containerEl?.children?.[1] || view?.containerEl || null;
  const svg = root?.querySelector?.("svg.naut-svg") || null;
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
    const safeDay = dayKey.replace(/[^A-Za-z0-9_-]+/g, "-");
    const dateLabel = date.format(t("spiral.ddd_mmm_d"));
    const customNames = splitList(cfg.exportRedactNames);
    const res = await renderLiveSpiralPng({
      svg,
      root,
      dateLabel,
      redactNames: shouldRedact,
      customNames,
    });
    if (!res) {
      new OB.Notice(t("spiral.export_failed"));
      return false;
    }

    if (mode === "copy") {
      const ok = await plugin.host?.writeClipboardImage?.(res.bytes);
      if (ok) {
        new OB.Notice(shouldRedact ? t("spiral.export_copied_redacted") : t("spiral.export_copied"));
        return true;
      }
      new OB.Notice(t("spiral.export_copy_failed"));
      return false;
    }

    const doc = svg.ownerDocument || document;
    const filename = `nautilus-spiral-${safeDay || "today"}.png`;
    triggerBlobDownload({ doc, blob: res.blob, dataUrlFallback: res.dataUrlFallback, filename });
    new OB.Notice(t("spiral.export_saved_tpl", { v0: filename }));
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
