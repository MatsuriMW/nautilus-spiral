import { findPersonNameSpans } from "../../core/name-redact.js";
import { mixCssColors, parseCssColorToRgb } from "../../core/projection-25d.js";
import { resolveCanvasFontFamily } from "../canvas-25d-primitives.js";
import { drawCanvasMosaicPill } from "../export/primitives.js";
import { readNautTheme } from "../theme-tokens.js";

const STAR_LUT = [
  "rgba(220,232,255,0.12)",
  "rgba(220,232,255,0.19)",
  "rgba(220,232,255,0.27)",
  "rgba(220,232,255,0.35)",
];
const SPARK_LUT = [
  "rgba(255,252,244,0.60)",
  "rgba(255,252,244,0.72)",
  "rgba(255,252,244,0.84)",
  "rgba(255,252,244,0.95)",
];
const galaxyCache = new WeakMap();

function getGalaxyAssets(geom) {
  let cached = galaxyCache.get(geom);
  if (cached) return cached;
  const { W, H, padB, xs, samples, layers } = geom;
  const bgRand = mulberry32(99173);
  const starYMax = Math.max(20, H - padB);
  const starBuckets = [[], [], [], []];
  for (let i = 0; i < 150; i++) {
    const sx = bgRand() * W;
    const sy = bgRand() * starYMax;
    const r = 0.4 + bgRand() * 0.95;
    const alpha = 0.08 + bgRand() * 0.28;
    const sb = Math.min(3, Math.max(0, Math.floor(((alpha - 0.08) / 0.28) * 4)));
    starBuckets[sb].push({ x: sx, y: sy, r });
  }

  const layerParticles = layers.map((L, li) => {
    const rgb = colorToRgb(L.galaxyColor);
    const fillLUT = [
      ...Array.from({ length: 8 }, (_, k) => rgba(rgb, 0.14 + (k / 7) * 0.58)),
      ...SPARK_LUT,
    ];
    const tmpBins = Array.from({ length: 12 }, () => []);
    let kept = 0;
    if (samples > 0) {
      const pRand = mulberry32(7717 + li * 997);
      let areaPx = 0;
      for (let xi = 0; xi < samples; xi += 4) areaPx += Math.max(0, L.y0[xi] - L.y1[xi]);
      const pCount = Math.max(220, Math.min(2000, Math.round(350 + areaPx * 0.32)));
      for (let pi = 0; pi < pCount; pi++) {
        const u = pRand();
        const fxi = u * (samples - 1);
        const i0 = Math.floor(fxi);
        const i1 = Math.min(samples - 1, i0 + 1);
        const fracX = fxi - i0;
        const x = xs[i0] + (xs[i1] - xs[i0]) * fracX;
        const yTop = L.y1[i0] + (L.y1[i1] - L.y1[i0]) * fracX;
        const yBot = L.y0[i0] + (L.y0[i1] - L.y0[i0]) * fracX;
        const rawV = (pRand() + pRand() + pRand()) / 3;
        const isSpark = pRand() < 0.032;
        const r = isSpark ? (1.1 + pRand() * 1.1) : (0.55 + pRand() * 1.0);
        const sparkAlphaIdx = Math.min(3, Math.floor(pRand() * 4));
        const span = yBot - yTop;
        if (span < 1.2) continue;

        let bin;
        if (isSpark) {
          bin = 8 + sparkAlphaIdx;
        } else {
          const baseAlpha = (0.16 + 0.52 * (1 - Math.abs((rawV - 0.5) * 0.92) * 1.6)) * Math.min(1, span / 14);
          if (baseAlpha <= 0.04) continue;
          bin = Math.min(7, Math.max(0, Math.round(((baseAlpha - 0.14) / 0.58) * 7)));
        }
        tmpBins[bin].push(u, x, yTop, span, rawV, r);
        kept++;
      }
    }

    const uArr = new Float32Array(kept);
    const xArr = new Float32Array(kept);
    const yTopArr = new Float32Array(kept);
    const spanArr = new Float32Array(kept);
    const rawVArr = new Float32Array(kept);
    const rArr = new Float32Array(kept);
    const binOffsets = new Int32Array(13);
    let cursor = 0;
    for (let b = 0; b < 12; b++) {
      binOffsets[b] = cursor;
      const list = tmpBins[b];
      for (let k = 0; k < list.length; k += 6) {
        uArr[cursor] = list[k];
        xArr[cursor] = list[k + 1];
        yTopArr[cursor] = list[k + 2];
        spanArr[cursor] = list[k + 3];
        rawVArr[cursor] = list[k + 4];
        rArr[cursor] = list[k + 5];
        cursor++;
      }
    }
    binOffsets[12] = cursor;
    return { fillLUT, binOffsets, uArr, xArr, yTopArr, spanArr, rawVArr, rArr };
  });

  cached = { starBuckets, layerParticles };
  galaxyCache.set(geom, cached);
  return cached;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rgba(rgb, a) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function colorToRgb(col, fallback = [120, 130, 145]) {
  return parseCssColorToRgb(col) || fallback;
}

/**
 * Read CSS theme tokens for the Overview Streamgraph canvas (Ink + Galaxy).
 */
export function readStreamInkPalette(win, el) {
  const pal = readNautTheme(el, win);
  const { cs, bg, bg2, border, text, muted, faint, streamSpace, mono, main, kwDone, done, event, game, ai, agents, proj, projOther } = pal;
  const font = resolveCanvasFontFamily(cs);
  const bgRgb = colorToRgb(bg, [255, 255, 255]);
  const isDark = (bgRgb[0] * 299 + bgRgb[1] * 587 + bgRgb[2] * 114) / 1000 < 128;

  const tokens = {
    "--naut-main": mixCssColors(main, kwDone, 0.45),
    "--naut-kw-done": kwDone,
    "--naut-done": done,
    "--naut-event": event,
    "--naut-game": game,
    "--naut-ai": ai,
    "--naut-ai-claude": agents.claude,
    "--naut-ai-codex": agents.codex,
    "--naut-ai-workbuddy": agents.workbuddy,
    "--naut-ai-dsh": agents.dsh,
    "--naut-ai-antigravity": agents.antigravity,
    "--naut-proj-0": proj[0],
    "--naut-proj-1": proj[1],
    "--naut-proj-2": proj[2],
    "--naut-proj-3": proj[3],
    "--naut-proj-4": proj[4],
    "--naut-proj-5": proj[5],
    "--naut-proj-other": projOther,
  };

  return {
    bg,
    bg2,
    border,
    text,
    muted,
    faint,
    streamSpace,
    isDark,
    font,
    mono,
    resolveToken: (tokenVar, fallback) => tokens[tokenVar] || fallback || faint,
  };
}

function drawDateAxis(ctx, geom, pal, forceDark) {
  const { days, padL, padR, plotW, W, H, padB } = geom;
  const n = days?.length || 0;
  if (!n) return;

  ctx.save();
  ctx.font = `11px ${pal.mono}`;
  ctx.textBaseline = "bottom";

  const tickColor = forceDark ? "rgba(218, 224, 235, 0.52)" : pal.faint;
  const lineColor = forceDark
    ? "rgba(255, 255, 255, 0.06)"
    : rgba(colorToRgb(pal.border), pal.isDark ? 0.55 : 0.7);

  const stepPx = n > 200 ? 64 : 58;
  let lastX = -999;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? padL + plotW * 0.5 : padL + (plotW * i) / (n - 1);
    const d = days[i].date || "";
    const isMonthStart = d.endsWith("-01");
    const isLast = i === n - 1 && n > 1;
    const isSparse = (n <= 40 && i % 5 === 0) || (n > 40 && n <= 120 && (isMonthStart || d.endsWith("-15")));
    const show = n === 1 || (n > 150 ? isMonthStart : (isMonthStart || isSparse || i === 0 || isLast));
    if (!show || x - lastX < (isLast ? 42 : stepPx)) continue;
    lastX = x;

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x, H - padB + 4);
    ctx.stroke();

    ctx.textAlign = x <= padL + 22 ? "left" : x >= W - padR - 22 ? "right" : "center";
    ctx.fillStyle = tickColor;
    const label = n > 150 ? d.slice(2, 7).replace("-", "/") : d.slice(5);
    ctx.fillText(label, x, H - 6);
  }
  ctx.restore();
}

function drawRoundedPill(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === "function") {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  ctx.beginPath();
  ctx.rect(x, y, w, h);
}

function drawCapsuleText(ctx, text, lx, ly, maxW, textColor, pillBg, inkColor, redact) {
  const raw = String(text || "");
  if (!redact) {
    ctx.fillStyle = textColor;
    ctx.fillText(raw, lx, ly, maxW);
    return;
  }
  const spans = findPersonNameSpans(raw, { customNames: redact.customNames });
  if (!spans.length) {
    ctx.fillStyle = textColor;
    ctx.fillText(raw, lx, ly, maxW);
    return;
  }
  const totalW = Math.min(maxW, ctx.measureText(raw).width);
  let curX = lx - totalW / 2;
  let pos = 0;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (const sp of spans) {
    if (sp.start > pos) {
      const chunk = raw.slice(pos, sp.start);
      ctx.fillStyle = textColor;
      ctx.fillText(chunk, curX, ly);
      curX += ctx.measureText(chunk).width;
    }
    const seg = raw.slice(sp.start, sp.end);
    const sw = Math.max(5, ctx.measureText(seg).width);
    drawCanvasMosaicPill(ctx, { x: curX - 0.5, y: ly - 6, w: sw + 1, h: 12, bg: pillBg, ink: inkColor, radius: 2 });
    curX += sw;
    pos = sp.end;
  }
  if (pos < raw.length) {
    ctx.fillStyle = textColor;
    ctx.fillText(raw.slice(pos), curX, ly);
  }
  ctx.textAlign = prevAlign;
}

function resolveFocusState(focusKey, focusKeys) {
  if (focusKeys instanceof Set) {
    return { active: true, matches: (k) => focusKeys.has(k) };
  }
  if (focusKey != null) {
    return { active: true, matches: (k) => k === focusKey };
  }
  return { active: false, matches: () => true };
}

function renderInkBuffer(ctx, geom, pal, focusKey, focusKeys = null, redact = null) {
  const { W, H, padL, padR, padT, padB, xs, samples, layers, labels } = geom;
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, W, H);
  drawDateAxis(ctx, geom, pal, pal.isDark);
  if (!samples || !layers.length) return;

  const textRgb = colorToRgb(pal.text, pal.isDark ? [218, 218, 218] : [34, 34, 34]);
  const bgRgb = colorToRgb(pal.bg, pal.isDark ? [30, 30, 30] : [255, 255, 255]);
  const focus = resolveFocusState(focusKey, focusKeys);

  for (const L of layers) {
    const isDim = focus.active && !focus.matches(L.key);
    const isHit = focus.active && focus.matches(L.key);
    const col = pal.resolveToken(L.tokenVar, L.fallbackColor);
    const rgb = colorToRgb(col);

    ctx.save();
    ctx.globalAlpha = isDim ? 0.16 : isHit ? 1.0 : 0.92;

    ctx.beginPath();
    ctx.moveTo(xs[0], L.y1[0]);
    for (let xi = 1; xi < samples; xi++) ctx.lineTo(xs[xi], L.y1[xi]);
    for (let xi = samples - 1; xi >= 0; xi--) ctx.lineTo(xs[xi], L.y0[xi]);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, padT, 0, H - padB);
    grad.addColorStop(0, rgba(rgb, pal.isDark ? 0.42 : 0.34));
    grad.addColorStop(0.5, rgba(rgb, pal.isDark ? 0.28 : 0.22));
    grad.addColorStop(1, rgba(rgb, pal.isDark ? 0.40 : 0.32));
    ctx.fillStyle = grad;
    ctx.fill();

    // Nautilus shell growth-line striations clipped inside the ribbon
    ctx.clip();
    const striaCount = 7;
    for (let k = 1; k <= striaCount; k++) {
      const frac = k / (striaCount + 1);
      const edgeBias = 0.5 + 0.5 * Math.sin((frac - 0.5) * Math.PI);
      const tPos = 0.5 * frac + 0.5 * edgeBias;
      ctx.beginPath();
      for (let xi = 0; xi < samples; xi++) {
        const py = L.y1[xi] + (L.y0[xi] - L.y1[xi]) * tPos;
        if (xi === 0) ctx.moveTo(xs[xi], py);
        else ctx.lineTo(xs[xi], py);
      }
      const nearCore = Math.abs(tPos - 0.5) < 0.15;
      ctx.strokeStyle = rgba(mixRgb(rgb, textRgb, nearCore ? 0.24 : 0.12), nearCore ? 0.34 : 0.18);
      ctx.lineWidth = nearCore ? 1.05 : 0.7;
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = isDim ? 0.18 : 0.85;
    ctx.strokeStyle = rgba(mixRgb(rgb, textRgb, 0.26), 0.72);
    ctx.lineWidth = isHit ? 1.5 : 1.05;
    ctx.beginPath();
    ctx.moveTo(xs[0], L.y1[0]);
    for (let xi = 1; xi < samples; xi++) ctx.lineTo(xs[xi], L.y1[xi]);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(xs[0], L.y0[0]);
    for (let xi = 1; xi < samples; xi++) ctx.lineTo(xs[xi], L.y0[xi]);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.font = `600 11px ${pal.font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const lb of labels) {
    const isDim = focus.active && !focus.matches(lb.key);
    ctx.globalAlpha = isDim ? 0.22 : 0.96;
    const col = pal.resolveToken(lb.tokenVar, lb.fallbackColor);
    const w = Math.min(180, ctx.measureText(lb.label).width + 14);
    const h = 18;
    const lx = Math.max(padL + w / 2 + 2, Math.min(W - padR - w / 2 - 2, lb.x));
    ctx.fillStyle = rgba(bgRgb, 0.88);
    ctx.strokeStyle = rgba(colorToRgb(col), 0.55);
    ctx.lineWidth = 1;
    drawRoundedPill(ctx, lx - w / 2, lb.y - h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();
    drawCapsuleText(ctx, lb.label, lx, lb.y + 0.5, w - 10, pal.text, pal.bg, pal.muted, redact);
  }
  ctx.restore();
}

function renderGalaxyBuffer(ctx, geom, pal, focusKey, focusKeys, driftPhase, redact = null) {
  const { W, H, padL, padR, xs, samples, layers, labels } = geom;
  ctx.fillStyle = pal.streamSpace;
  ctx.fillRect(0, 0, W, H);

  const gAssets = getGalaxyAssets(geom);
  ctx.save();
  for (let sb = 0; sb < 4; sb++) {
    const stars = gAssets.starBuckets[sb];
    if (!stars.length) continue;
    ctx.fillStyle = STAR_LUT[sb];
    ctx.beginPath();
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i];
      ctx.moveTo(st.x + st.r, st.y);
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    }
    ctx.fill();
  }
  ctx.restore();

  drawDateAxis(ctx, geom, pal, true);
  if (!samples || !layers.length) return;

  const focus = resolveFocusState(focusKey, focusKeys);

  for (let li = 0; li < layers.length; li++) {
    const L = layers[li];
    const isDim = focus.active && !focus.matches(L.key);
    const isHit = focus.active && focus.matches(L.key);
    const rgb = colorToRgb(L.galaxyColor);
    const coreWhite = mixRgb(rgb, [255, 252, 245], 0.62);
    const deepTint = mixRgb(rgb, [10, 12, 18], 0.58);

    ctx.save();
    ctx.globalAlpha = isDim ? 0.14 : 1.0;

    ctx.beginPath();
    ctx.moveTo(xs[0], L.y1[0]);
    for (let xi = 1; xi < samples; xi++) ctx.lineTo(xs[xi], L.y1[xi]);
    for (let xi = samples - 1; xi >= 0; xi--) ctx.lineTo(xs[xi], L.y0[xi]);
    ctx.closePath();

    ctx.fillStyle = rgba(deepTint, 0.36);
    ctx.fill();
    ctx.clip();

    ctx.globalCompositeOperation = "lighter";
    const filCount = 8;
    for (let f = 0; f < filCount; f++) {
      const frac = (f + 0.5) / filCount;
      const distCenter = Math.abs(frac - 0.5) * 2;
      const isMainFilament = f === 3 || f === 4;
      ctx.beginPath();
      for (let xi = 0; xi < samples; xi++) {
        const span = L.y0[xi] - L.y1[xi];
        const ripple = Math.sin(xi * 0.12 + f * 1.7 + li + driftPhase) * Math.min(3.4, span * 0.06);
        const py = L.y1[xi] + span * frac + ripple;
        if (xi === 0) ctx.moveTo(xs[xi], py);
        else ctx.lineTo(xs[xi], py);
      }
      ctx.strokeStyle = isMainFilament
        ? rgba(coreWhite, isHit ? 0.42 : 0.28)
        : rgba(rgb, (1 - distCenter * 0.45) * (isHit ? 0.24 : 0.15));
      ctx.lineWidth = isMainFilament ? 2.15 : 1.05;
      ctx.stroke();
    }

    const { fillLUT, binOffsets, uArr, xArr, yTopArr, spanArr, rawVArr, rArr } = gAssets.layerParticles[li];
    const phaseShift = li * 2.1 + driftPhase * 0.5;
    for (let b = 0; b < 12; b++) {
      const start = binOffsets[b];
      const end = binOffsets[b + 1];
      if (start >= end) continue;
      ctx.fillStyle = fillLUT[b];
      for (let pi = start; pi < end; pi++) {
        const ridge = 0.5 + 0.14 * Math.sin(uArr[pi] * 14 + phaseShift);
        const v = Math.max(0.03, Math.min(0.97, ridge + (rawVArr[pi] - 0.5) * 0.92));
        const py = yTopArr[pi] + spanArr[pi] * v;
        const r = rArr[pi];
        ctx.fillRect(xArr[pi] - r * 0.5, py - r * 0.5, r, r);
      }
    }

    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = isDim ? 0.12 : 0.4;
    ctx.strokeStyle = rgba(rgb, 0.7);
    ctx.lineWidth = isHit ? 1.4 : 0.8;
    ctx.beginPath();
    ctx.moveTo(xs[0], L.y1[0]);
    for (let xi = 1; xi < samples; xi++) ctx.lineTo(xs[xi], L.y1[xi]);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.font = `600 11px ${pal.mono}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const lb of labels) {
    const isDim = focus.active && !focus.matches(lb.key);
    ctx.globalAlpha = isDim ? 0.25 : 0.98;
    const text = lb.label;
    const w = Math.min(180, ctx.measureText(text).width + 14);
    const h = 18;
    const lx = Math.max(padL + w / 2 + 2, Math.min(W - padR - w / 2 - 2, lb.x));
    ctx.fillStyle = "rgba(8, 10, 14, 0.78)";
    ctx.strokeStyle = rgba(colorToRgb(lb.galaxyColor), 0.52);
    ctx.lineWidth = 1;
    drawRoundedPill(ctx, lx - w / 2, lb.y - h / 2, w, h, 4);
    ctx.fill();
    ctx.stroke();
    drawCapsuleText(ctx, text, lx, lb.y + 0.5, w - 10, "rgba(244, 246, 251, 0.96)", "#0d1017", "#cbd5e1", redact);
  }
  ctx.restore();
}

/**
 * Render static offscreen Streamgraph buffer in either `"galaxy"` or `"ink"` skin.
 * Accepts either a single `focusKey` or a multi-key `focusKeys` Set (preserves `galaxyCache` particle buffer).
 */
export function renderStreamStaticBuffer({ ctx, geom, skin = "galaxy", pal, focusKey = null, focusKeys = null, driftPhase = 0, redact = null }) {
  if (!ctx || !geom) return;
  if (skin === "ink") renderInkBuffer(ctx, geom, pal, focusKey, focusKeys, redact);
  else renderGalaxyBuffer(ctx, geom, pal, focusKey, focusKeys, driftPhase, redact);
}

/**
 * Render interactive day focus, search day markers & hover crosshair overlay on top of the cached Streamgraph buffer.
 */
export function renderStreamOverlay({
  ctx,
  geom,
  skin = "galaxy",
  pal,
  hoverIdx = -1,
  focusDayIdx = -1,
  hoverSeriesKey = null,
  matchedDayMask = null,
}) {
  if (!ctx || !geom || !geom.days?.length) return;
  const { days, padL, plotW, padT, padB, H } = geom;
  const isGalaxy = skin !== "ink";
  const xAtIdx = (idx) => (days.length === 1 ? padL + plotW * 0.5 : padL + (plotW * idx) / (days.length - 1));

  if (matchedDayMask && matchedDayMask.length === days.length) {
    const stepX = days.length > 1 ? plotW / (days.length - 1) : plotW;
    const veilCol = isGalaxy ? "rgba(5, 6, 8, 0.34)" : rgba(colorToRgb(pal.bg), 0.34);
    const tickCol = isGalaxy ? "rgba(244, 246, 251, 0.85)" : pal.text;
    ctx.save();
    ctx.fillStyle = veilCol;
    for (let i = 0; i < days.length; i++) {
      if (matchedDayMask[i]) continue;
      const cx = xAtIdx(i);
      const x0 = Math.max(padL, cx - stepX * 0.5);
      const x1 = Math.min(padL + plotW, cx + stepX * 0.5);
      if (x1 > x0) ctx.fillRect(x0, padT, x1 - x0, H - padB - padT);
    }
    ctx.strokeStyle = tickCol;
    ctx.lineWidth = Math.max(1.2, Math.min(2.4, stepX * 0.35));
    ctx.beginPath();
    for (let i = 0; i < days.length; i++) {
      if (!matchedDayMask[i]) continue;
      const mx = xAtIdx(i);
      ctx.moveTo(mx, H - padB + 1);
      ctx.lineTo(mx, H - padB + 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (focusDayIdx >= 0 && focusDayIdx < days.length) {
    const fx = xAtIdx(focusDayIdx);
    ctx.save();
    ctx.strokeStyle = isGalaxy ? "rgba(255, 255, 255, 0.24)" : rgba(colorToRgb(pal.text), 0.24);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(fx, padT - 4);
    ctx.lineTo(fx, H - padB + 2);
    ctx.stroke();
    ctx.restore();
  }

  if (hoverIdx >= 0 && hoverIdx < days.length) {
    const hx = xAtIdx(hoverIdx);
    ctx.save();
    ctx.strokeStyle = isGalaxy ? "rgba(255, 255, 255, 0.48)" : rgba(colorToRgb(pal.text), 0.45);
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, padT - 4);
    ctx.lineTo(hx, H - padB + 4);
    ctx.stroke();
    ctx.setLineDash([]);

    if (hoverSeriesKey && geom.samples) {
      const layer = geom.layers.find((l) => l.key === hoverSeriesKey);
      if (layer) {
        const u = (hx - padL) / Math.max(1, plotW);
        const xi = Math.min(geom.samples - 1, Math.max(0, Math.round(u * (geom.samples - 1))));
        const midY = 0.5 * (layer.y0[xi] + layer.y1[xi]);
        if (layer.y0[xi] - layer.y1[xi] > 2) {
          ctx.fillStyle = isGalaxy ? layer.galaxyColor : pal.resolveToken(layer.tokenVar, layer.fallbackColor);
          ctx.strokeStyle = isGalaxy ? pal.streamSpace : pal.bg;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(hx, midY, 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }
}
