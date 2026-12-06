import { t } from "../../i18n/index.js";
import {
  angle24,
  buildDialPlaybackFrames,
  dialPlaybackDurationMs,
  dialPlaybackEase,
  groupDialUnits,
  polarPoint,
} from "../../core/overview.js";
import { pad } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import { updateDialGravity } from "./gravity.js";

const DIAL_C = 320;
const DIAL_RIN = 96;
const DIAL_ROUT = 262;
const PETAL_LEN = 24;
const f1 = (n) => n.toFixed(1);

function hm(m) {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

/**
 * Manage concentric dial growth-ring playback (`年轮生长回放`) inside the Overview stage.
 */
export function createDialPlayback({ zoomBar, svg, dial3d = null, state, plugin, signal }) {
  const doc = svg.ownerDocument;
  const win = doc.defaultView || globalThis;
  const playBtn = doc.createElement("button");
  playBtn.type = "button";
  playBtn.className = "naut-ov-play-btn";
  zoomBar.insertBefore(playBtn, zoomBar.firstChild);

  let playing = false;
  let rafId = 0;
  let snapshot = null;

  const syncBtn = () => {
    const label = playing ? t("overview.stop_growth") : t("overview.play_growth");
    playBtn.textContent = playing ? "⏹" : "▶";
    playBtn.classList.toggle("is-on", playing);
    playBtn.setAttribute("title", label);
    playBtn.setAttribute("aria-label", label);
  };
  syncBtn();

  const stop = ({ sound = false } = {}) => {
    const wasPlaying = playing;
    if (rafId && typeof win.cancelAnimationFrame === "function") {
      win.cancelAnimationFrame(rafId);
    }
    rafId = 0;
    playing = false;
    dial3d?.endPlayback?.();
    svg.classList.remove("is-playing");
    svg.querySelector('[data-layer="play"]')?.remove();

    for (const el of svg.querySelectorAll(".naut-ov-ring-g")) {
      el.style.opacity = "";
      el.classList.remove("is-play-head");
    }
    for (const el of svg.querySelectorAll(".naut-ov-curve")) {
      el.style.strokeDasharray = "";
      el.style.strokeDashoffset = "";
      el.style.opacity = "";
    }
    for (const el of svg.querySelectorAll(".naut-ov-curve-tick")) {
      el.style.opacity = "";
    }
    if (snapshot) {
      for (const [el, coords] of snapshot.petals) {
        el.setAttribute("x2", coords.x2);
        el.setAttribute("y2", coords.y2);
        el.style.opacity = "";
      }
      if (snapshot.centerEl && snapshot.centerText != null) {
        snapshot.centerEl.textContent = snapshot.centerText;
      }
      updateDialGravity(svg, {
        primary: snapshot.finalFrame?.primary || null,
        ai: snapshot.finalFrame?.ai || null,
        dialC: DIAL_C,
        hm,
        mini: false,
        hasWin: Boolean(state.win),
      });
      snapshot = null;
    }
    syncBtn();
    if (wasPlaying && sound) plugin.sound?.("stop");
  };

  const start = () => {
    if (playing || state.view !== "dial") return;
    const allDays = state.model?.days || [];
    if (!allDays.length) return;
    const r0 = Math.max(0, state.end - state.N + 1);
    const days = allDays.slice(r0, state.end + 1);
    const unit = state.unit === "week" ? "week" : "day";
    const U = groupDialUnits(days, unit);
    if (U.length < 2) return;

    const showAi = Boolean(state.aiLine || state.filter === "ai");
    const frames = buildDialPlaybackFrames(U, { filter: state.filter, showAi });
    if (!frames.length) return;

    const durMs = dialPlaybackDurationMs(U.length);
    const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();
    let lastStep = -1;

    if (state.dial3d && dial3d) {
      playing = true;
      syncBtn();
      plugin.sound?.("play");
      dial3d.beginPlayback(U, frames);
      const tick3d = (ts) => {
        if (!playing || signal.aborted) return;
        const p = Math.min(1, (ts - t0) / durMs);
        if (p >= 1) {
          stop({ sound: true });
          return;
        }
        const ep = dialPlaybackEase(p);
        const stepIdx = Math.min(U.length - 1, Math.max(0, Math.floor(ep * U.length)));
        dial3d.updatePlayback(ep, stepIdx, frames[stepIdx]);
        rafId = win.requestAnimationFrame(tick3d);
      };
      if (typeof win.requestAnimationFrame === "function") {
        rafId = win.requestAnimationFrame(tick3d);
      } else {
        stop({ sound: false });
      }
      return;
    }

    const rings = [...svg.querySelectorAll(".naut-ov-ring-g")];
    const curves = [...svg.querySelectorAll(".naut-ov-curve")];
    const ticks = [...svg.querySelectorAll(".naut-ov-curve-tick")];
    const petals = [...svg.querySelectorAll(".naut-ov-petal")];
    const centerEl = svg.querySelector(".naut-ov-dial-center");
    snapshot = {
      petals: petals.map((el) => [el, { x2: el.getAttribute("x2") || "", y2: el.getAttribute("y2") || "" }]),
      centerEl,
      centerText: centerEl ? centerEl.textContent : null,
      finalFrame: frames[frames.length - 1],
    };

    state.dialFocusDim = false;
    svg.classList.remove("has-ring-focus");
    for (const g of rings) g.classList.remove("is-focus", "is-dim");

    const playLayer = svgEl("g", { "data-layer": "play", "pointer-events": "none" }, svg, doc);
    const front = svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(DIAL_RIN), class: "naut-ov-play-front" }, playLayer, doc);

    playing = true;
    svg.classList.add("is-playing");
    syncBtn();
    plugin.sound?.("play");

    const applyStep = (stepIdx) => {
      const frame = frames[stepIdx];
      if (!frame) return;
      for (const el of petals) {
        const bin = Number(el.dataset?.bin);
        if (!Number.isFinite(bin)) continue;
        const v = frame.hist[bin] || 0;
        if (v <= 0) {
          el.style.opacity = "0";
        } else {
          const len = (v / frame.hmax) * PETAL_LEN;
          const [, ] = [0, 0];
          const [x2, y2] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 8 - len, angle24(bin * 30 + 15));
          el.setAttribute("x2", f1(x2));
          el.setAttribute("y2", f1(y2));
          el.style.opacity = "";
        }
      }
      updateDialGravity(svg, {
        primary: frame.primary,
        ai: frame.ai,
        dialC: DIAL_C,
        hm,
        mini: false,
        hasWin: Boolean(state.win),
      });
      if (centerEl && days[0]?.date && frame.endDate) {
        centerEl.textContent = `${days[0].date.slice(5)} → ${frame.endDate.slice(5)}`;
      }
    };

    const tick = (ts) => {
      if (!playing || signal.aborted) return;
      const p = Math.min(1, (ts - t0) / durMs);
      if (p >= 1) {
        stop({ sound: true });
        return;
      }
      const ep = dialPlaybackEase(p);
      const cur = ep * U.length;
      const stepIdx = Math.min(U.length - 1, Math.max(0, Math.floor(cur)));

      for (const el of rings) {
        const k = Number(el.dataset.unitK);
        if (!Number.isFinite(k)) continue;
        const alpha = Math.min(1, Math.max(0, (cur - k) / 1.15));
        el.style.opacity = alpha.toFixed(3);
        el.classList.toggle("is-play-head", k === stepIdx);
      }
      front.setAttribute("r", f1(DIAL_RIN + ep * (DIAL_ROUT - DIAL_RIN)));

      for (const el of curves) {
        el.style.strokeDasharray = "1";
        el.style.strokeDashoffset = (1 - ep).toFixed(4);
        el.style.opacity = ep <= 0.01 ? "0" : "";
      }
      for (const el of ticks) {
        const k = Number(el.dataset.unitK);
        if (!Number.isFinite(k)) continue;
        el.style.opacity = cur >= k + 0.35 ? "" : "0";
      }

      if (stepIdx !== lastStep) {
        lastStep = stepIdx;
        applyStep(stepIdx);
      }
      rafId = win.requestAnimationFrame(tick);
    };

    applyStep(0);
    if (typeof win.requestAnimationFrame === "function") {
      rafId = win.requestAnimationFrame(tick);
    } else {
      stop({ sound: false });
    }
  };

  const toggle = () => {
    if (playing) stop({ sound: true });
    else start();
  };

  playBtn.addEventListener("click", toggle, { signal });
  doc.addEventListener("keydown", (e) => {
    if (e.key !== " " || !(svg.isConnected || dial3d?.isConnected?.()) || state.view !== "dial") return;
    if (e.target?.closest?.("input, textarea, select, button, [contenteditable='true']")) return;
    e.preventDefault();
    toggle();
  }, { signal });
  signal.addEventListener("abort", () => stop(), { once: true });

  return {
    start,
    stop,
    toggle,
    isPlaying: () => playing,
  };
}
