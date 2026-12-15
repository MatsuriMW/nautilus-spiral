import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { findPersonNameSpans } from "../../core/name-redact.js";
import { splitList } from "../../core/path-utils.js";
import { resolveDayBounds } from "../../core/time.js";
import { setHostTimeout } from "../../host/capabilities.js";
import { saveExportFile } from "../dom-helpers.js";
import {
  drawCanvasMosaicPill,
  drawCenteredText,
  drawExportBrandMark,
  fitCanvasText,
  isProExportActive,
  parseSvgViewBox,
  prepareExportSvgClone,
  resolveExportFontFamily,
  resolveExportRedactSetting,
  resolveOpaqueBaseBg,
} from "./primitives.js";
import { readNautTheme } from "../theme-tokens.js";
import { exportSpiralViewImage } from "./spiral-image.js";

const VIDEO_MIME_CANDIDATES = [
  { mime: "video/mp4;codecs=avc1.640028", ext: "mp4" },
  { mime: "video/mp4;codecs=avc1.42E028", ext: "mp4" },
  { mime: "video/mp4;codecs=avc1", ext: "mp4" },
  { mime: "video/mp4", ext: "mp4" },
  { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
  { mime: "video/webm;codecs=vp9", ext: "webm" },
  { mime: "video/webm;codecs=vp8", ext: "webm" },
  { mime: "video/webm", ext: "webm" },
];

let playbackExporting = false;

/**
 * Return all supported MediaRecorder MIME candidates in priority order (H.264 Level 4.0 MP4, then WebM).
 */
export function pickPlaybackVideoCandidates(mediaRecorderCtor) {
  if (!mediaRecorderCtor || typeof mediaRecorderCtor.isTypeSupported !== "function") return [];
  const supported = [];
  for (const cand of VIDEO_MIME_CANDIDATES) {
    try {
      if (mediaRecorderCtor.isTypeSupported(cand.mime)) supported.push(cand);
    } catch { /* unsupported candidate */ }
  }
  return supported;
}

/**
 * Pick the highest-priority supported MediaRecorder MIME type (preferring MP4, then WebM).
 */
export function pickPlaybackVideoMime(mediaRecorderCtor) {
  return pickPlaybackVideoCandidates(mediaRecorderCtor)[0] || null;
}

function setNoticeText(notice, text) {
  if (!notice) return;
  if (typeof notice.setMessage === "function") notice.setMessage(text);
  else if (notice.noticeEl) notice.noticeEl.textContent = text;
}

function yieldTick(ms = 0) {
  return new Promise((resolve) => setHostTimeout(resolve, ms));
}

function readCardPalette(win, el) {
  const { bg, baseBg, text, muted, faint, border, accent, proSage, computedFont } = readNautTheme(el, win);
  return {
    bg,
    baseBg: resolveOpaqueBaseBg(el?.ownerDocument) || baseBg,
    text,
    muted,
    faint,
    border,
    accent,
    proSage,
    fontFam: resolveExportFontFamily(computedFont),
  };
}

function drawMaskedCaptionText(ctx, text, spans, x, y, maxWidth, capSize, pal) {
  const visText = fitCanvasText(ctx, text, maxWidth);
  if (!visText) return;
  if (!spans?.length) {
    ctx.fillStyle = pal.text;
    ctx.fillText(visText, x, y);
    return;
  }
  const visLen = visText !== text && visText.endsWith("…") ? visText.length - 1 : visText.length;
  const visibleSpans = [];
  for (const sp of spans) {
    if (sp.start >= visLen) continue;
    const end = Math.min(sp.end, visLen);
    if (end > sp.start) visibleSpans.push({ start: sp.start, end });
  }
  let curX = x, pos = 0;
  const pillH = capSize * 1.06;
  const pillRadius = Math.max(2, Math.round(capSize * 0.22));
  for (const sp of visibleSpans) {
    if (sp.start > pos) {
      const chunk = visText.slice(pos, sp.start);
      ctx.fillStyle = pal.text;
      ctx.fillText(chunk, curX, y);
      curX += ctx.measureText(chunk).width;
    }
    const spanW = Math.max(4, ctx.measureText(visText.slice(sp.start, sp.end)).width);
    drawCanvasMosaicPill(ctx, {
      x: curX - 1,
      y: y - pillH / 2,
      w: spanW + 2,
      h: pillH,
      bg: pal.bg,
      ink: pal.text,
      radius: pillRadius,
    });
    curX += spanW;
    pos = sp.end;
  }
  if (pos < visText.length) {
    ctx.fillStyle = pal.text;
    ctx.fillText(visText.slice(pos), curX, y);
  }
}

function composePlaybackCardFrame(ctx, {
  width,
  height,
  padX,
  headH,
  footH,
  drawW,
  drawH,
  pal,
  dateLabel,
  img,
  progress,
  hoverTime,
  hoverText,
  hoverSpans = [],
  showPro = true,
}) {
  ctx.fillStyle = pal.baseBg || "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  const headMidY = Math.round(headH * 0.56);
  const titleSize = Math.max(15, Math.round(headH * 0.34));
  const brandSize = Math.max(13, Math.round(headH * 0.25));
  if (dateLabel) {
    ctx.fillStyle = pal.text;
    ctx.font = `600 ${titleSize}px ${pal.fontFam}`;
    ctx.textAlign = "left";
    drawCenteredText(ctx, dateLabel, padX, headMidY);
  }
  drawExportBrandMark(ctx, {
    rightX: width - padX,
    midY: headMidY,
    brandSize,
    maxWidth: Math.round((width - padX * 2) * 0.54),
    textCol: pal.text,
    mutedCol: pal.muted,
    faintCol: pal.faint,
    accentCol: pal.accent,
    proCol: pal.proSage,
    showPro,
  });

  ctx.drawImage(img, padX, headH, drawW, drawH);

  const railY = headH + drawH + Math.round(footH * 0.16);
  const railW = Math.max(20, width - padX * 2);
  const railH = Math.max(2, Math.round(footH * 0.08));
  ctx.fillStyle = pal.border;
  ctx.fillRect(padX, railY, railW, railH);
  const fillW = Math.max(0, Math.min(1, progress)) * railW;
  if (fillW > 0) {
    ctx.fillStyle = pal.accent;
    ctx.fillRect(padX, railY, fillW, railH);
  }

  const capY = railY + railH + Math.round(footH * 0.42);
  const capSize = Math.max(12, Math.round(footH * 0.32));
  ctx.font = `500 ${capSize}px ${pal.fontFam}`;
  ctx.textBaseline = "middle";
  let leftX = padX;
  if (hoverTime) {
    ctx.fillStyle = pal.muted;
    ctx.textAlign = "left";
    ctx.fillText(hoverTime, leftX, capY);
    leftX += ctx.measureText(`${hoverTime}  `).width;
  }
  if (hoverText) {
    ctx.font = `600 ${capSize}px ${pal.fontFam}`;
    ctx.textAlign = "left";
    const avail = width - padX - leftX;
    if (avail > 20) drawMaskedCaptionText(ctx, hoverText, hoverSpans, leftX, capY, avail, capSize, pal);
  }
}

async function capturePlaybackFrames({
  view,
  plugin,
  maxEdge,
  motionFrames,
  redactNames,
  customNames,
  onProgress = null,
}) {
  const cfg = plugin.settings || {};
  const liveRoot = view?.containerEl?.children?.[1] || view?.containerEl || null;
  const doc = liveRoot?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!doc || !doc.body) throw new Error("document unavailable");

  const hostEl = doc.body.createDiv({ cls: "naut-snap" });
  hostEl.style.position = "fixed";
  hostEl.style.left = "-10000px";
  hostEl.style.top = "0";
  hostEl.style.width = "420px";
  hostEl.style.pointerEvents = "none";
  hostEl.createDiv();
  const offRoot = hostEl.createDiv({ cls: "naut-root" });

  const date = view.date();
  const dateLabel = date.format(t("spiral.ddd_mmm_d"));
  const { start: S, end: E } = resolveDayBounds(cfg, date.format(cfg.format));

  const offView = Object.create(Object.getPrototypeOf(view));
  Object.assign(offView, {
    app: plugin.app,
    plugin,
    offset: view.offset,
    containerEl: hostEl,
    _spiral25dCam: view._spiral25dCam ? { ...view._spiral25dCam } : null,
    _play: S,
    _forceFullSpiral: true,
  });

  try {
    await offView.render({ force: true });
    const offSvg = offRoot.querySelector("svg.naut-svg");
    if (!offSvg || typeof offView._playStep !== "function") {
      throw new Error(t("plugin.could_not_draw_the_spiral"));
    }

    const vb = parseSvgViewBox(offSvg);
    const scale = Math.min(3, Math.max(1.5, maxEdge / Math.max(vb.w, vb.h)));
    const drawW = Math.round(vb.w * scale);
    const drawH = Math.round(vb.h * scale);
    const baseEdge = Math.max(drawW, drawH);
    const padX = Math.round(baseEdge * 0.055);
    const headH = Math.round(baseEdge * 0.068);
    const footH = Math.round(baseEdge * 0.078);
    const toEven = (n) => (n % 2 === 0 ? n : n + 1);
    const width = toEven(drawW + padX * 2);
    const height = toEven(headH + drawH + footH);

    const pal = readCardPalette(win, offRoot);
    const Serializer = win?.XMLSerializer || XMLSerializer;
    const ImgCtor = win?.Image || Image;
    const serializer = new Serializer();

    const frames = [];
    const ease = (p) => 0.35 * p + 0.65 * (0.5 - 0.5 * Math.cos(Math.PI * p));

    for (let i = 0; i < motionFrames; i++) {
      const p = motionFrames > 1 ? i / (motionFrames - 1) : 1;
      const simNow = S + ease(p) * (E - S);
      offView._playStep(simNow);

      const hoverTime = offRoot.querySelector(".naut-hover-time")?.textContent?.trim() || "";
      const rawHoverText = offRoot.querySelector(".naut-hover-text")?.textContent?.trim() || "";
      const hoverSpans = redactNames && rawHoverText
        ? findPersonNameSpans(rawHoverText, { customNames })
        : [];

      const clone = prepareExportSvgClone(offSvg, {
        win,
        redactNames,
        customNames,
        bgColor: pal.bg,
        extraRemoveClasses: ["naut-25d-ruler"],
      });
      clone.setAttribute("width", String(drawW));
      clone.setAttribute("height", String(drawH));
      const xml = serializer.serializeToString(clone);
      const img = new ImgCtor();
      await new Promise((ok, bad) => {
        img.onload = ok;
        img.onerror = () => bad(new Error(t("plugin.could_not_draw_the_spiral")));
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
      });

      frames.push({ img, progress: p, hoverTime, hoverText: rawHoverText, hoverSpans });

      if (i % 4 === 3 || i === motionFrames - 1) {
        onProgress?.(i + 1, motionFrames);
        await yieldTick(0);
      }
    }

    return { doc, win, width, height, padX, headH, footH, drawW, drawH, pal, dateLabel, frames };
  } finally {
    try { await offView.onClose?.(); } catch { /* ignore cleanup error */ }
    hostEl.remove();
  }
}

async function recordVideoFromFrames(captured, mime, showPro) {
  const { doc, win, width, height, padX, headH, footH, drawW, drawH, pal, dateLabel, frames } = captured;
  const MediaRecorderCtor = win?.MediaRecorder;
  const canvas = doc.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx || typeof canvas.captureStream !== "function" || !MediaRecorderCtor) {
    throw new Error(t("spiral.export_video_unsupported"));
  }

  const fps = 24;
  const frameMs = Math.round(1000 / fps);
  const stream = canvas.captureStream(fps);
  const videoTrack = stream.getVideoTracks?.()?.[0] || null;
  const chunks = [];
  const recorder = new MediaRecorderCtor(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const stopped = new Promise((resolve, reject) => {
    recorder.ondataavailable = (ev) => {
      if (ev?.data && ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = (ev) => reject(ev?.error || new Error(t("spiral.export_failed")));
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime }));
  });

  const drawFrame = (f) => {
    composePlaybackCardFrame(ctx, {
      width, height, padX, headH, footH, drawW, drawH, pal, dateLabel,
      img: f.img,
      progress: f.progress,
      hoverTime: f.hoverTime,
      hoverText: f.hoverText,
      hoverSpans: f.hoverSpans,
      showPro,
    });
    videoTrack?.requestFrame?.();
  };

  try {
    drawFrame(frames[0]);
    recorder.start();
    for (let i = 0; i < frames.length; i++) {
      drawFrame(frames[i]);
      await yieldTick(frameMs);
    }
    for (let h = 0; h < 4; h++) {
      drawFrame(frames[frames.length - 1]);
      await yieldTick(240);
    }
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await stopped;
    if (!blob || blob.size === 0) throw new Error("Empty video recording");
    return blob;
  } finally {
    for (const track of stream.getTracks?.() || []) track.stop?.();
  }
}

/**
 * Render and export the full-day spiral playback as a video (MP4/WebM).
 */
export async function exportSpiralPlayback({ view, plugin, redactNames } = {}) {
  if (playbackExporting) {
    new OB.Notice(t("spiral.export_playback_busy"));
    return false;
  }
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

  const doc = svg.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const videoCandidates = pickPlaybackVideoCandidates(win?.MediaRecorder);
  if (!videoCandidates.length || typeof doc?.createElement("canvas")?.captureStream !== "function") {
    new OB.Notice(t("spiral.export_video_unsupported"));
    return false;
  }

  playbackExporting = true;
  const motionFrames = 96;
  const notice = new OB.Notice(t("spiral.export_playback_rendering_tpl", { v0: 0, v1: motionFrames }), 0);
  let captured = null;

  try {
    const date = view.date();
    const dayKey = date.format(cfg.format);
    const safeDay = dayKey.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "today";
    const customNames = splitList(cfg.exportRedactNames);
    const showPro = isProExportActive(plugin, { forcePro: Boolean(cfg.spiralDepth25d) });

    captured = await capturePlaybackFrames({
      view,
      plugin,
      maxEdge: 960,
      motionFrames,
      redactNames: shouldRedact,
      customNames,
      onProgress: (done, total) => setNoticeText(notice, t("spiral.export_playback_rendering_tpl", { v0: done, v1: total })),
    });

    setNoticeText(notice, t("spiral.export_video_finalizing"));
    let blob = null;
    let chosenCand = null;
    let lastErr = null;
    for (const cand of videoCandidates) {
      try {
        blob = await recordVideoFromFrames(captured, cand.mime, showPro);
        chosenCand = cand;
        break;
      } catch (err) {
        lastErr = err;
        console.warn(`[nautilus-spiral] video codec ${cand.mime} failed, trying fallback`, err);
      }
    }
    if (!blob || !chosenCand) throw lastErr || new Error(t("spiral.export_failed"));

    const filename = `nautilus-spiral-${safeDay}-playback.${chosenCand.ext}`;
    const saved = await saveExportFile({ plugin, doc: captured.doc, blob, filename });
    new OB.Notice(t("spiral.export_video_saved_tpl", { v0: saved.savedPath || filename }));
    return true;
  } catch (err) {
    console.error("[nautilus-spiral] playback export failed", err);
    new OB.Notice(t("spiral.export_failed"));
    return false;
  } finally {
    for (const f of captured?.frames || []) {
      if (f?.img) f.img.src = "";
    }
    notice?.hide?.();
    playbackExporting = false;
  }
}

/**
 * Open the SpiralView header export menu (Copy image, Save PNG, Export full-day playback video).
 * All options apply person-name redaction by default (controllable via Settings -> Appearance).
 */
export function openSpiralExportMenu(view, e, anchorEl = null) {
  e?.preventDefault?.();
  e?.stopPropagation?.();
  const menu = new OB.Menu();
  const plugin = view.plugin;

  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_copy_image"));
    if (typeof mi.setIcon === "function") mi.setIcon("copy");
    mi.onClick(() => exportSpiralViewImage({ view, plugin, mode: "copy" }));
  });
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_save_png"));
    if (typeof mi.setIcon === "function") mi.setIcon("download");
    mi.onClick(() => exportSpiralViewImage({ view, plugin, mode: "save" }));
  });
  menu.addSeparator();
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_playback_video"));
    if (typeof mi.setIcon === "function") mi.setIcon("film");
    mi.onClick(() => exportSpiralPlayback({ view, plugin }));
  });

  if (anchorEl && typeof menu.showAtPosition === "function") {
    const r = anchorEl.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else {
    menu.showAtMouseEvent(e);
  }
}

/**
 * Export full-day playback video for the active SpiralView from a command palette action.
 */
export async function exportActiveSpiralPlayback(plugin) {
  const view = plugin?.views?.()?.[0];
  if (!view) {
    new OB.Notice(t("spiral.export_open_view_first"));
    return false;
  }
  return exportSpiralPlayback({ view, plugin });
}
