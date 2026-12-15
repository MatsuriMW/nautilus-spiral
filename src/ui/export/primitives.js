import { findPersonNameSpans, redactPersonNames } from "../../core/name-redact.js";
import { setHostTimeout } from "../../host/capabilities.js";
import { parseViewBox } from "../canvas-25d-primitives.js";

const TRANSIENT_LIVE_CLASSES = ["is-hot", "is-occluding", "is-25d-moving"];

const SVG_INLINE_PROPS = [
  "fill", "fill-opacity", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap",
  "stroke-linejoin", "stroke-dasharray", "stroke-dashoffset", "opacity", "filter",
  "font-size", "font-weight", "font-family", "font-variant-numeric",
  "text-anchor", "dominant-baseline", "text-decoration", "paint-order", "visibility", "display",
];

const EXPORT_REMOVE_CLASSES = new Set([
  "naut-hit", "naut-label-box", "naut-now-halo",
  "naut-ai-live-halo", "naut-pomo-now-halo", "naut-ai-flow",
]);

const EXPORT_LATIN_BRAND_FONT = '"Avenir Next", "SF Pro Display", "Segoe UI Variable Display", "Segoe UI", "Helvetica Neue", "Inter", sans-serif';
const EXPORT_CJK_BRAND_FONT = '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Noto Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
const EXPORT_SANS_FALLBACK = '"SF Pro Display", "Segoe UI Variable Display", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Noto Sans SC", "MiSans", "Microsoft YaHei UI", "Microsoft YaHei", sans-serif';
const CJK_FONT_RE = /(?:PingFang|Hiragino|Microsoft YaHei|YaHei|Noto Sans CJK|Source Han|Songti|Heiti|SimHei|SimSun|WenKai|Meiryo|Yu Gothic)/i;
const GENERIC_FAMILIES = new Set(["sans-serif", "serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif"]);
const BAD_COMPUTED_FONTS = new Set(["??", "ui-sans-serif", "system-ui", "none", "inherit", "initial", "unset"]);
const MOSAIC_ALPHAS = [0.16, 0.30, 0.22, 0.36, 0.19, 0.28];
const SVG_NS = "http://www.w3.org/2000/svg";

function collectElements(rootEl, out = []) {
  if (!rootEl) return out;
  out.push(rootEl);
  for (const child of rootEl.children || []) collectElements(child, out);
  return out;
}

function hasAnyClass(el, classSet) {
  const clsAttr = typeof el?.getAttribute === "function" ? el.getAttribute("class") : "";
  if (el?.classList && typeof el.classList.contains === "function") {
    for (const c of classSet) {
      if (el.classList.contains(c)) return true;
    }
  }
  return Boolean(clsAttr) && String(clsAttr).split(/\s+/).some((c) => classSet.has(c));
}

function hasClass(el, cls) {
  if (el?.classList && typeof el.classList.contains === "function" && el.classList.contains(cls)) return true;
  const clsAttr = typeof el?.getAttribute === "function" ? el.getAttribute("class") : "";
  return Boolean(clsAttr) && String(clsAttr).split(/\s+/).includes(cls);
}

/**
 * Parse an SVG element's `viewBox` attribute into numeric `{ x, y, w, h }` dimensions.
 */
export function parseSvgViewBox(svg) {
  return parseViewBox(svg);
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

/**
 * Normalize a computed CSS `font-family` string for Canvas 2D / standalone SVG export:
 * strips Obsidian's `"??"` and `ui-sans-serif`/`system-ui` (macOS kerning issues) and guarantees
 * crisp CJK fallbacks (`PingFang SC` on macOS, `Microsoft YaHei UI` on Windows).
 */
export function resolveExportFontFamily(rawFont) {
  const parts = String(rawFont || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((token) => {
      const bare = token.replace(/^["']|["']$/g, "").trim().toLowerCase();
      return Boolean(bare) && !BAD_COMPUTED_FONTS.has(bare);
    });

  const nonGeneric = parts.filter((token) => !GENERIC_FAMILIES.has(token.replace(/^["']|["']$/g, "").trim().toLowerCase()));
  if (!nonGeneric.length) return EXPORT_SANS_FALLBACK;

  const hasCjk = parts.some((t) => CJK_FONT_RE.test(t));
  const out = [];
  let insertedCjk = false;
  for (const token of parts) {
    const bare = token.replace(/^["']|["']$/g, "").trim().toLowerCase();
    if (!hasCjk && !insertedCjk && GENERIC_FAMILIES.has(bare)) {
      out.push('"PingFang SC"', '"Microsoft YaHei UI"', '"Microsoft YaHei"');
      insertedCjk = true;
    }
    out.push(token);
  }
  if (!hasCjk && !insertedCjk) {
    out.push('"PingFang SC"', '"Microsoft YaHei UI"', '"Microsoft YaHei"', "sans-serif");
  }
  return out.join(", ");
}

function inlineSvgFontFamily(val) {
  const cleaned = String(val || "")
    .split(",")
    .map((s) => s.trim().replace(/"/g, "'"))
    .filter((token) => {
      const bare = token.replace(/^'|'$/g, "").trim().toLowerCase();
      return Boolean(bare) && bare !== "??";
    });
  if (!cleaned.length) return "'SF Pro Display', 'Segoe UI', 'PingFang SC', 'Noto Sans CJK SC', 'Noto Sans SC', 'MiSans', 'Microsoft YaHei UI', sans-serif";
  if (!cleaned.some((t) => CJK_FONT_RE.test(t))) {
    const genIdx = cleaned.findIndex((t) => GENERIC_FAMILIES.has(t.replace(/^'|'$/g, "").trim().toLowerCase()));
    const cjk = ["'PingFang SC'", "'Noto Sans CJK SC'", "'Noto Sans SC'", "'MiSans'", "'Microsoft YaHei UI'", "'Microsoft YaHei'"];
    if (genIdx >= 0) cleaned.splice(genIdx, 0, ...cjk);
    else cleaned.push(...cjk, "sans-serif");
  }
  return cleaned.join(", ");
}

/**
 * Resolve an opaque paper/ink base background color so translucent themes (e.g. Win11 Mica)
 * never render as transparent-to-black in PNG or video exports.
 */
export function resolveOpaqueBaseBg(doc) {
  return doc?.body?.classList?.contains?.("theme-dark") ? "#1e1e1e" : "#ffffff";
}

/**
 * Truncate text with a trailing ellipsis to fit within `maxWidth` px on a Canvas 2D context.
 */
export function fitCanvasText(ctx, text, maxWidth) {
  const s = String(text || "");
  if (!s || !(maxWidth > 0) || ctx.measureText(s).width <= maxWidth) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${s.slice(0, mid)}…`).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${s.slice(0, lo)}…` : "…";
}

/**
 * Sanitize an export filename for Windows/macOS filesystems (stripping illegal chars and reserved device names).
 */
export function sanitizeExportFilename(filename, fallback = "nautilus-export.png") {
  const raw = String(filename || "").trim();
  // eslint-disable-next-line no-control-regex -- Strip ASCII control chars from OS filenames
  let clean = raw.replace(/[\x00-\x1f<>:"/\\|?*]+/g, "-").replace(/-{2,}/g, "-").replace(/^[.\s]+|[.\s]+$/g, "");
  if (!clean) return fallback;
  if (/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(clean)) clean = `nautilus-${clean}`;
  return clean;
}

/**
 * Resolve whether exported images/videos should redact person names (default true).
 */
export function resolveExportRedactSetting(cfg) {
  return cfg?.exportRedactPersonNames !== false;
}

/**
 * Determine whether exported headers should display the `Pro` badge (licensed, trial, or Pro view).
 */
export function isProExportActive(plugin, { forcePro = false } = {}) {
  if (forcePro || !plugin) return true;
  return plugin.checkProScope?.("spiral-25d")?.allowed !== false;
}

/**
 * Trigger a browser download for a generated Blob (falling back to data URL).
 */
export function triggerBlobDownload({ doc, blob, dataUrlFallback = null, filename }) {
  const hostDoc = doc || (typeof document !== "undefined" ? document : null);
  if (!hostDoc) return false;
  const urlApi = hostDoc.defaultView?.URL || (typeof URL !== "undefined" ? URL : null);
  const a = hostDoc.createElement("a");
  let objUrl = "";
  if (blob && typeof urlApi?.createObjectURL === "function") {
    objUrl = urlApi.createObjectURL(blob);
    a.href = objUrl;
  } else if (typeof dataUrlFallback === "function") {
    a.href = dataUrlFallback();
  } else {
    return false;
  }
  a.download = sanitizeExportFilename(filename);
  if (a.style) a.style.display = "none";
  hostDoc.body?.appendChild?.(a);
  a.click();
  a.remove?.();
  if (objUrl && typeof urlApi?.revokeObjectURL === "function") {
    const revokeTimer = setHostTimeout(() => urlApi.revokeObjectURL(objUrl), 5 * 60 * 1000);
    revokeTimer?.unref?.();
  }
  return true;
}

function shouldDropCloneNode(el, removeSet = EXPORT_REMOVE_CLASSES) {
  const tag = String(el?.tagName || "").toLowerCase();
  if (tag === "title") return true;
  if (typeof el?.getAttribute === "function" && el.getAttribute("visibility") === "hidden") return true;
  return hasAnyClass(el, removeSet);
}

function createSvgNode(doc, tag, attrs = {}) {
  const el = typeof doc?.createElementNS === "function" ? doc.createElementNS(SVG_NS, tag) : doc?.createElement?.(tag);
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
  const w = maxX - minX, h = maxY - minY;
  return w > 0 && h > 0 ? { x: minX, y: minY, w, h } : null;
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
  const ix = x + inset, iy = y + inset;
  const iw = Math.max(2, w - inset * 2), ih = Math.max(2, h - inset * 2);
  const rows = 2, tileH = ih / rows;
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
    doc && typeof cloneEl.insertBefore === "function"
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
        const sp = spans[i], box = boxes[i];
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
    const bx = box.x - 0.6, by = box.y + padY;
    const bw = Math.max(4, box.w + 1.2), bh = Math.max(4, box.h - padY * 2);
    const bgRect = createSvgNode(doc, "rect", {
      x: bx.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1),
      rx: "2.2", style: `fill:${bgColor};fill-opacity:0.94;stroke:none`,
    });
    if (bgRect) mosaicG.appendChild(bgRect);

    const ix = bx + 0.6, iy = by + 0.6;
    const iw = Math.max(2, bw - 1.2), ih = Math.max(2, bh - 1.2);
    const rows = 2, tileH = ih / rows;
    const cols = Math.max(3, Math.round(iw / Math.max(2.6, tileH * 1.15)));
    const tileW = iw / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const alpha = MOSAIC_ALPHAS[(r * 3 + c * 5) % MOSAIC_ALPHAS.length];
        const tile = createSvgNode(doc, "rect", {
          x: (ix + c * tileW).toFixed(2), y: (iy + r * tileH).toFixed(2),
          width: (tileW + 0.08).toFixed(2), height: (tileH + 0.08).toFixed(2),
          style: `fill:${inkColor};fill-opacity:${alpha};stroke:none`,
        });
        if (tile) mosaicG.appendChild(tile);
      }
    }
    const borderRect = createSvgNode(doc, "rect", {
      x: bx.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1),
      rx: "2.2", style: `fill:none;stroke:${inkColor};stroke-opacity:0.14;stroke-width:0.5`,
    });
    if (borderRect) mosaicG.appendChild(borderRect);
  }
  cloneEl.parentNode.appendChild(mosaicG);
}

/**
 * Clone the live spiral SVG with inlined computed styles, stripped interactive/transient
 * overlays, normalized `<defs>` URLs, and optional in-place mosaic redaction on labels.
 */
export function prepareExportSvgClone(svg, { win = null, redactNames = true, customNames = [], bgColor = "", redactMatch = null, extraRemoveClasses = null } = {}) {
  const doc = svg?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const viewWin = win || doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const getCS = viewWin?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const matchRedact = typeof redactMatch === "function" ? redactMatch : (el) => hasClass(el, "naut-label-text");
  const removeSet = extraRemoveClasses?.length
    ? new Set([...EXPORT_REMOVE_CLASSES, ...extraRemoveClasses])
    : EXPORT_REMOVE_CLASSES;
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
    const resolvedBg = bgColor || rootCs?.getPropertyValue("--naut-bg")?.trim() || rootCs?.getPropertyValue("--background-primary")?.trim() || "#ffffff";
    const defaultInk = rootCs?.getPropertyValue("--naut-text-muted")?.trim() || rootCs?.getPropertyValue("--text-muted")?.trim() || "#5c6370";

    clone = svg.cloneNode(true);
    const cloneEls = collectElements(clone);
    const count = Math.min(liveEls.length, cloneEls.length);
    const pendingRedactions = [];

    for (let i = 0; i < count; i++) {
      const liveEl = liveEls[i], cloneEl = cloneEls[i];
      if (!getCS || !cloneEl || typeof cloneEl.setAttribute !== "function") continue;
      const cs = getCS(liveEl);
      if (!cs || typeof cs.getPropertyValue !== "function") continue;

      const styleParts = [];
      let labelInk = defaultInk;
      for (const prop of SVG_INLINE_PROPS) {
        if (i === 0 && prop === "filter") continue;
        let val = cs.getPropertyValue(prop);
        if (!val || (prop === "filter" && val === "none")) continue;
        if (prop === "fill" || prop === "stroke") val = normalizeSvgPaintUrl(val);
        else if (prop === "font-family") val = inlineSvgFontFamily(val);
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
      applySvgMosaicRedaction({ liveEl, cloneEl, doc, customNames, bgColor: resolvedBg, inkColor });
    }
    for (let i = cloneEls.length - 1; i >= 1; i--) {
      if (shouldDropCloneNode(cloneEls[i], removeSet)) cloneEls[i].remove?.();
    }
  } finally {
    for (const { el, hit } of savedTransient) {
      for (const c of hit) el.classList.add(c);
    }
  }

  clone.setAttribute?.("xmlns", SVG_NS);
  return clone;
}

function drawDotSafe(ctx, x, y, r) {
  if (typeof ctx.arc === "function") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

/**
 * Optically center single-line Canvas text vertically on `centerY` across mixed CJK and Latin fonts.
 */
export function drawCenteredText(ctx, text, x, centerY, sampleText = text) {
  const s = String(text ?? "");
  if (!ctx || !s) return;
  const probe = typeof ctx.measureText === "function" ? ctx.measureText(String(sampleText ?? s)) : null;
  const asc = probe?.actualBoundingBoxAscent;
  const desc = probe?.actualBoundingBoxDescent;
  if (Number.isFinite(asc) && Number.isFinite(desc)) {
    ctx.textBaseline = "alphabetic";
    ctx.fillText(s, x, centerY + (asc - desc) / 2);
    return;
  }
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, centerY);
}

/**
 * Draw the bilingual top-right brand lockup (`螺旋日程 · Nautilus Spiral [Pro]`) on export canvases.
 * Uses optical glyph-box centering so CJK, Latin, separator dot, and `Pro` badge sit on one level midline.
 */
export function drawExportBrandMark(ctx, {
  rightX,
  midY,
  brandSize = 16,
  maxWidth = Infinity,
  textCol = "#222222",
  mutedCol = "#5c6370",
  faintCol = "#8b919d",
  proCol = "#60786c",
  showPro = true,
} = {}) {
  if (!ctx || !Number.isFinite(rightX) || !Number.isFinite(midY)) return { width: 0 };
  ctx.save();
  try {
    if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    const measureAt = (sz) => {
      const enSize = Math.max(10, Math.round(sz * 0.94));
      const proFontSize = Math.max(9, Math.round(enSize * 0.76));
      const sepGap = Math.max(6, Math.round(sz * 0.42));
      const dotR = Math.max(1.15, sz * 0.085);
      ctx.font = `600 ${sz}px ${EXPORT_CJK_BRAND_FONT}`;
      const cnW = ctx.measureText("螺旋日程").width;
      ctx.font = `500 ${enSize}px ${EXPORT_LATIN_BRAND_FONT}`;
      const enW = ctx.measureText("Nautilus Spiral").width;
      ctx.font = `600 ${proFontSize}px ${EXPORT_LATIN_BRAND_FONT}`;
      const proTextW = showPro ? ctx.measureText("Pro").width : 0;
      const proPadX = Math.max(5, Math.round(sz * 0.30));
      const proGap = Math.max(6, Math.round(sz * 0.34));
      const proPillW = showPro ? proTextW + proPadX * 2 : 0;
      const proPillH = Math.max(14, Math.round(enSize * 1.04));
      const proRad = Math.max(3.5, Math.round(sz * 0.22));
      const totalW = cnW + sepGap * 2 + enW + (showPro ? proGap + proPillW : 0);
      return {
        sz, enSize, proFontSize, sepGap, dotR,
        cnW, enW, proGap, proPillW, proPillH, proRad, totalW,
      };
    };

    let m = measureAt(brandSize);
    if (Number.isFinite(maxWidth) && maxWidth > 0 && m.totalW > maxWidth && m.totalW > 0) {
      m = measureAt(Math.max(10, Math.floor(brandSize * (maxWidth / m.totalW))));
    }

    const cnX = rightX - m.totalW;
    ctx.textAlign = "left";
    ctx.font = `600 ${m.sz}px ${EXPORT_CJK_BRAND_FONT}`;
    ctx.fillStyle = mutedCol || textCol;
    ctx.globalAlpha = 0.95;
    drawCenteredText(ctx, "螺旋日程", cnX, midY);

    const sepX = cnX + m.cnW + m.sepGap;
    ctx.fillStyle = faintCol || mutedCol;
    ctx.globalAlpha = 0.72;
    drawDotSafe(ctx, sepX, midY, m.dotR);

    const enX = sepX + m.sepGap;
    ctx.font = `500 ${m.enSize}px ${EXPORT_LATIN_BRAND_FONT}`;
    ctx.fillStyle = mutedCol || faintCol;
    ctx.globalAlpha = 0.84;
    drawCenteredText(ctx, "Nautilus Spiral", enX, midY, "Nautilus");

    if (showPro && m.proPillW > 0) {
      const pillX = enX + m.enW + m.proGap;
      const pillY = midY - m.proPillH / 2;
      drawRoundedRectPath(ctx, pillX, pillY, m.proPillW, m.proPillH, m.proRad);
      ctx.fillStyle = proCol;
      ctx.globalAlpha = 0.14;
      ctx.fill();
      drawRoundedRectPath(ctx, pillX, pillY, m.proPillW, m.proPillH, m.proRad);
      ctx.strokeStyle = proCol;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = Math.max(1, m.sz * 0.06);
      ctx.stroke();

      ctx.font = `600 ${m.proFontSize}px ${EXPORT_LATIN_BRAND_FONT}`;
      ctx.fillStyle = proCol;
      ctx.globalAlpha = 0.96;
      ctx.textAlign = "center";
      drawCenteredText(ctx, "Pro", pillX + m.proPillW / 2, midY);
    }

    return { width: m.totalW };
  } finally {
    ctx.restore();
  }
}

/**
 * Save an exported image/video Blob or byte buffer to the Obsidian vault attachment folder
 * on mobile/tablet hosts (where `<a download>` is unreliable in WebViews), or trigger a browser download on desktop.
 */
export async function saveExportFile({ plugin = null, doc = null, blob = null, bytes = null, dataUrlFallback = null, filename = "nautilus-export.png" } = {}) {
  const cleanName = sanitizeExportFilename(filename);
  const vault = plugin?.app?.vault;
  if (plugin?.host?.isDesktop?.() === false && typeof vault?.createBinary === "function") {
    let buf = null;
    if (ArrayBuffer.isView(bytes)) buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
    else if (bytes instanceof ArrayBuffer) buf = bytes;
    else if (blob && typeof blob.arrayBuffer === "function") buf = await blob.arrayBuffer();
    if (buf) {
      let savePath = cleanName;
      if (typeof plugin.app?.fileManager?.getAvailablePathForAttachment === "function") {
        savePath = String((await plugin.app.fileManager.getAvailablePathForAttachment(cleanName)) || cleanName).replace(/^\/+/, "");
      }
      const slash = savePath.lastIndexOf("/");
      if (slash > 0) {
        const dir = savePath.slice(0, slash);
        if (!vault.getAbstractFileByPath?.(dir) && typeof vault.createFolder === "function") {
          await vault.createFolder(dir).catch(() => {});
        }
      }
      await vault.createBinary(savePath, buf);
      return { ok: true, savedPath: savePath, via: "vault" };
    }
  }
  const ok = triggerBlobDownload({ doc, blob, dataUrlFallback, filename: cleanName });
  return { ok, savedPath: cleanName, via: "download" };
}

/**
 * Copy an exported PNG to the system clipboard, falling back to native Web Share on mobile/tablet hosts.
 */
export async function shareOrCopyExportImage({ plugin = null, doc = null, blob = null, bytes = null, filename = "nautilus-spiral.png" } = {}) {
  if (await plugin?.host?.writeClipboardImage?.(bytes)) {
    return { ok: true, via: "clipboard" };
  }
  if (plugin?.host?.isDesktop?.() === false && blob) {
    const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
    const nav = win?.navigator || (typeof navigator !== "undefined" ? navigator : null);
    const FileCtor = win?.File || null;
    if (nav && typeof nav.share === "function" && FileCtor) {
      const fileObj = new FileCtor([blob], sanitizeExportFilename(filename), { type: blob.type || "image/png" });
      if (typeof nav.canShare !== "function" || nav.canShare({ files: [fileObj] })) {
        try {
          await nav.share({ files: [fileObj], title: fileObj.name });
          return { ok: true, via: "share" };
        } catch (err) {
          if (err?.name === "AbortError") return { ok: false, cancelled: true, via: "share" };
        }
      }
    }
  }
  return { ok: false, via: "clipboard" };
}
