import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { encodeGif } from "../../core/gif-encoder.js";
import { findPersonNameSpans } from "../../core/name-redact.js";
import { splitList } from "../../core/path-utils.js";
import { resolveDayBounds } from "../../core/time.js";
import { setHostTimeout } from "../../host/capabilities.js";
import {
  drawCanvasMosaicPill,
  exportSpiralViewImage,
  parseSvgViewBox,
  prepareExportSvgClone,
  resolveExportRedactSetting,
  triggerBlobDownload,
} from "./export-image.js";

const VIDEO_MIME_CANDIDATES = [
  { mime: "video/mp4;codecs=avc1.42E01E", ext: "mp4" },
  { mime: "video/mp4;codecs=avc1", ext: "mp4" },
  { mime: "video/mp4", ext: "mp4" },
  { mime: "video/webm;codecs=vp9", ext: "webm" },
  { mime: "video/webm;codecs=vp8", ext: "webm" },
  { mime: "video/webm", ext: "webm" },
];

let playbackExporting = false;

/**
 * Pick the highest-priority supported MediaRecorder MIME type (preferring MP4, then WebM).
 */
export function pickPlaybackVideoMime(mediaRecorderCtor) {
  if (!mediaRecorderCtor || typeof mediaRecorderCtor.isTypeSupported !== "function") return null;
  for (const cand of VIDEO_MIME_CANDIDATES) {
    try {
      if (mediaRecorderCtor.isTypeSupported(cand.mime)) return cand;
    } catch { /* unsupported candidate */ }
  }
  return null;
}

function setNoticeText(notice, text) {
  if (!notice) return;
  if (typeof notice.setMessage === "function") notice.setMessage(text);
  else if (notice.noticeEl) notice.noticeEl.textContent = text;
}

function yieldTick(ms = 0) {
  return new Promise((resolve) => setHostTimeout(resolve, ms));
}

function fitCanvasText(ctx, text, maxWidth) {
  const s = String(text || "");
  if (!s || maxWidth <= 0 || ctx.measureText(s).width <= maxWidth) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (ctx.measureText(`${s.slice(0, mid)}…`).width <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo > 0 ? `${s.slice(0, lo)}…` : "…";
}

function readCardPalette(win, el) {
  const getCS = win?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const cs = getCS ? getCS(el) : null;
  const getVar = (name, fb) => cs?.getPropertyValue(name)?.trim() || fb;
  return {
    bg: getVar("--naut-bg", getVar("--background-primary", "#ffffff")),
    text: getVar("--naut-text", getVar("--text-normal", "#222222")),
    muted: getVar("--naut-text-muted", getVar("--text-muted", "#5c6370")),
    faint: getVar("--naut-text-faint", getVar("--text-faint", "#8b919d")),
    border: getVar("--naut-border", getVar("--background-modifier-border", "#e0e2e6")),
    accent: getVar("--naut-task", getVar("--interactive-accent", "#5c86b4")),
    fontFam: cs?.fontFamily || "sans-serif",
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
  let curX = x;
  let pos = 0;
  const pillH = capSize * 1.06;
  const pillRadius = Math.max(2, Math.round(capSize * 0.22));
  for (const sp of visibleSpans) {
    if (sp.start > pos) {
      const chunk = visText.slice(pos, sp.start);
      ctx.fillStyle = pal.text;
      ctx.fillText(chunk, curX, y);
      curX += ctx.measureText(chunk).width;
    }
    const maskedChunk = visText.slice(sp.start, sp.end);
    const spanW = Math.max(4, ctx.measureText(maskedChunk).width);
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
}) {
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  const headMidY = Math.round(headH * 0.56);
  const titleSize = Math.max(15, Math.round(headH * 0.34));
  const brandSize = Math.max(11, Math.round(headH * 0.23));
  ctx.textBaseline = "middle";
  if (dateLabel) {
    ctx.fillStyle = pal.text;
    ctx.font = `600 ${titleSize}px ${pal.fontFam}`;
    ctx.textAlign = "left";
    ctx.fillText(dateLabel, padX, headMidY);
  }
  ctx.fillStyle = pal.faint;
  ctx.font = `500 ${brandSize}px ${pal.fontFam}`;
  ctx.textAlign = "right";
  ctx.fillText("Nautilus Spiral", width - padX, headMidY);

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
  collectRgba = false,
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
    const width = drawW + padX * 2;
    const height = headH + drawH + footH;

    const pal = readCardPalette(win, offRoot);
    const Serializer = win?.XMLSerializer || XMLSerializer;
    const ImgCtor = win?.Image || Image;
    const serializer = new Serializer();

    let scratchCanvas = null;
    let scratchCtx = null;
    if (collectRgba) {
      scratchCanvas = doc.createElement("canvas");
      scratchCanvas.width = width;
      scratchCanvas.height = height;
      scratchCtx = scratchCanvas.getContext("2d", { willReadFrequently: true });
      if (!scratchCtx) throw new Error(t("spiral.export_failed"));
    }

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

      const clone = prepareExportSvgClone(offSvg, { win, redactNames, customNames, bgColor: pal.bg });
      clone.setAttribute("width", String(drawW));
      clone.setAttribute("height", String(drawH));
      const xml = serializer.serializeToString(clone);
      const img = new ImgCtor();
      await new Promise((ok, bad) => {
        img.onload = ok;
        img.onerror = () => bad(new Error(t("plugin.could_not_draw_the_spiral")));
        img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
      });

      const meta = { progress: p, hoverTime, hoverText: rawHoverText, hoverSpans };
      if (collectRgba) {
        composePlaybackCardFrame(scratchCtx, {
          width, height, padX, headH, footH, drawW, drawH, pal, dateLabel, img, ...meta,
        });
        const imgData = scratchCtx.getImageData(0, 0, width, height);
        frames.push({
          rgba: new Uint8Array(imgData.data),
          delayCs: i === motionFrames - 1 ? 120 : 6,
        });
      } else {
        frames.push({ img, ...meta });
      }

      if (i % 4 === 3 || i === motionFrames - 1) {
        onProgress?.(i + 1, motionFrames);
        await yieldTick(0);
      }
    }

    return {
      doc,
      win,
      width,
      height,
      padX,
      headH,
      footH,
      drawW,
      drawH,
      pal,
      dateLabel,
      frames,
    };
  } finally {
    try { await offView.onClose?.(); } catch { /* ignore cleanup error */ }
    hostEl.remove();
  }
}

async function recordVideoFromFrames(captured, mime) {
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
      width,
      height,
      padX,
      headH,
      footH,
      drawW,
      drawH,
      pal,
      dateLabel,
      img: f.img,
      progress: f.progress,
      hoverTime: f.hoverTime,
      hoverText: f.hoverText,
      hoverSpans: f.hoverSpans,
    });
  };

  try {
    drawFrame(frames[0]);
    recorder.start();
    for (let i = 0; i < frames.length; i++) {
      drawFrame(frames[i]);
      await yieldTick(frameMs);
    }
    // Hold final state briefly (~1s) before stopping
    await yieldTick(960);
    if (recorder.state !== "inactive") recorder.stop();
    return await stopped;
  } finally {
    for (const track of stream.getTracks?.() || []) track.stop?.();
  }
}

/**
 * Render and export the full-day spiral playback as a video (MP4/WebM) or animated GIF.
 */
export async function exportSpiralPlayback({ view, plugin, format = "video", redactNames } = {}) {
  if (playbackExporting) {
    new OB.Notice(t("spiral.export_playback_busy"));
    return false;
  }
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

  const doc = svg.ownerDocument || (typeof document !== "undefined" ? document : null);
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  let pickedVideo = null;
  if (format === "video") {
    pickedVideo = pickPlaybackVideoMime(win?.MediaRecorder);
    if (!pickedVideo || typeof doc?.createElement("canvas")?.captureStream !== "function") {
      new OB.Notice(t("spiral.export_video_unsupported"));
      return false;
    }
  }

  playbackExporting = true;
  const motionFrames = format === "gif" ? 64 : 96;
  const notice = new OB.Notice(t("spiral.export_playback_rendering_tpl", { v0: 0, v1: motionFrames }), 0);

  try {
    const date = view.date();
    const dayKey = date.format(cfg.format);
    const safeDay = dayKey.replace(/[^A-Za-z0-9_-]+/g, "-") || "today";
    const customNames = splitList(cfg.exportRedactNames);

    const captured = await capturePlaybackFrames({
      view,
      plugin,
      maxEdge: format === "gif" ? 640 : 960,
      motionFrames,
      redactNames: shouldRedact,
      customNames,
      collectRgba: format === "gif",
      onProgress: (done, total) => setNoticeText(notice, t("spiral.export_playback_rendering_tpl", { v0: done, v1: total })),
    });

    if (format === "gif") {
      setNoticeText(notice, t("spiral.export_gif_encoding"));
      await yieldTick(16);
      const gifBytes = encodeGif(captured.frames, captured.width, captured.height, { loop: 0 });
      const blob = new Blob([gifBytes], { type: "image/gif" });
      const filename = `nautilus-spiral-${safeDay}-playback.gif`;
      triggerBlobDownload({ doc: captured.doc, blob, filename });
      new OB.Notice(t("spiral.export_saved_tpl", { v0: filename }));
      return true;
    }

    setNoticeText(notice, t("spiral.export_video_finalizing"));
    const blob = await recordVideoFromFrames(captured, pickedVideo.mime);
    const filename = `nautilus-spiral-${safeDay}-playback.${pickedVideo.ext}`;
    triggerBlobDownload({ doc: captured.doc, blob, filename });
    new OB.Notice(t("spiral.export_saved_tpl", { v0: filename }));
    return true;
  } catch (err) {
    console.error("[nautilus-spiral] playback export failed", err);
    new OB.Notice(t("spiral.export_failed"));
    return false;
  } finally {
    notice?.hide?.();
    playbackExporting = false;
  }
}

/**
 * Open the SpiralView header export menu (Copy image, Save PNG, Export full-day playback Video/GIF).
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
    mi.onClick(() => exportSpiralPlayback({ view, plugin, format: "video" }));
  });
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.export_playback_gif"));
    if (typeof mi.setIcon === "function") mi.setIcon("play");
    mi.onClick(() => exportSpiralPlayback({ view, plugin, format: "gif" }));
  });

  if (anchorEl && typeof menu.showAtPosition === "function") {
    const r = anchorEl.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else {
    menu.showAtMouseEvent(e);
  }
}

/**
 * Export full-day playback video/GIF for the active SpiralView from a command palette action.
 */
export async function exportActiveSpiralPlayback(plugin, { format = "video" } = {}) {
  const view = plugin?.views?.()?.[0];
  if (!view) {
    new OB.Notice(t("spiral.export_open_view_first"));
    return false;
  }
  return exportSpiralPlayback({ view, plugin, format });
}
