import { t } from "../../i18n/index.js";
import { AI_PROJ_OTHER_KEY, OVERVIEW_KIND_MAP, buildAiProjectPalette, computeCyclePeriod, groupDialUnits, median } from "../../core/overview.js";
import { buildCycleReliefMesh, pickCycleGround } from "../../core/cycle-25d.js";
import {
  DIAL_3D_CENTER,
  DIAL_3D_SIZE,
  OVERVIEW_25D_PITCH_HIGH,
  OVERVIEW_25D_PITCH_ISO,
  OVERVIEW_25D_ZOOM_MAX,
  OVERVIEW_25D_ZOOM_MIN,
  buildOverviewReliefMesh,
  clampOverview25dCam,
  pickNearest3dHit,
  pickOverviewDialGround,
  unprojectOverview25d,
} from "../../core/overview-3d.js";
import { parseGoalMin } from "../../core/overview-analysis.js";
import { dur, pad } from "../../core/time.js";
import { createTurntable25dController } from "../camera-25d.js";
import { createProjectionBuffers, observeDprChange } from "../canvas-25d-primitives.js";
import { mountOverview25dHelp } from "./dial-3d-help.js";
import {
  readOverviewDialPalette,
  renderOverview25dFrame,
} from "./dial-3d-render.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function hm(m) {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

function dayTipText(d, withListed = false) {
  const wdNames = t("overview.weekdays_short").split("|");
  const lines = [
    `${d.date} ${wdNames[d.wd] || ""}`.trim(),
    t("overview.tip_day_summary_tpl", { v0: dur(d.humanMin), v1: d.doneN, v2: dur(d.aiMin) }),
  ];
  if (d.mainTotal) lines.push(t("overview.tip_day_main_tpl", { v0: d.mainDone, v1: d.mainTotal }));
  if (d.first != null && d.last != null) lines.push(t("overview.tip_day_span_tpl", { v0: hm(d.first), v1: hm(d.last) }));
  if (withListed && d.listed) lines.push(t("overview.tip_plan_fulfill_tpl", { v0: d.doneN, v1: d.listed }));
  if (!d.has) lines.push(t("overview.no_journal_paren"));
  else if (!d.humanMin && !d.doneN) lines.push(t("overview.journal_without_time_paren"));
  return lines.join("\n");
}

const unitFirst = (u) => median(u.days.map((d) => d.first));
const unitLast = (u) => median(u.days.map((d) => d.last));

/**
 * Create the Canvas 2D 2.5D Relief controller shared by Overview `dial` and `cycle` views,
 * matching the left main 2.5D spiral's turntable controls, beveled prisms, and cached skeleton architecture.
 */
export function createDial3dController({
  dialWrap,
  dialSvg,
  cycSvg,
  state,
  signal,
  onPickDay,
  onShowTip,
  onHideTip,
  onModeChange,
  render2d,
  renderCycle2d,
}) {
  const doc = dialWrap.ownerDocument;
  const win = doc.defaultView || globalThis;

  const canvas = doc.createElement("canvas");
  canvas.className = "naut-ov-dial-3d";
  dialWrap.appendChild(canvas);

  const presetsBar = doc.createElement("div");
  presetsBar.className = "naut-ov-3d-presets";
  dialWrap.appendChild(presetsBar);

  const presetButtons = {};
  for (const [id, labelKey, tipKey] of [
    ["iso", "overview.cam_iso", "overview.cam_iso_tip"],
    ["high", "overview.cam_side", "overview.cam_side_tip"],
  ]) {
    const btn = doc.createElement("button");
    btn.type = "button";
    btn.textContent = t(labelKey);
    btn.title = t(tipKey);
    btn.addEventListener("click", () => applyPreset(id), { signal });
    presetsBar.appendChild(btn);
    presetButtons[id] = btn;
  }
  const help = mountOverview25dHelp({ presetsBar, dialWrap, state, signal });

  let camCtrl = null;
  let morph = 0;
  let pitchCur = OVERVIEW_25D_PITCH_ISO;
  let hoveredIdx = null;
  let hitList = [];
  let hitsDirty = true;
  let silhouetteHull = [];
  let drawRaf = 0;
  let playback = null;
  let zoomLabEl = null;
  let transitioningOut = false;
  let lastReliefView = null;

  let cachedMesh = null;
  let cachedMeshKey = "";
  let cachedActiveProj = { rank: -1, isOther: false, active: false };
  let cachedPalette = null;

  const buffers = createProjectionBuffers();

  const isMotionActive = () => Boolean(camCtrl?.isMotionActive());
  const resetCamTransform = () => {
    if (!camCtrl) return;
    camCtrl.cancelMotions();
    const cur = camCtrl.getCam();
    camCtrl.setCam({ ...cur, yaw: 0, zoom: 1, panX: 0, panY: 0 }, { notify: false, syncTargets: true });
    hitsDirty = true;
    syncZoomLab();
  };
  const cancelFrame = (id) => {
    if (id && typeof win.cancelAnimationFrame === "function") win.cancelAnimationFrame(id);
  };
  const syncPresetButtons = () => {
    const angle = camCtrl?.getCam().angle || "iso";
    for (const [id, btn] of Object.entries(presetButtons)) btn.classList.toggle("is-on", angle === id);
  };
  const syncZoomLab = () => {
    if (!zoomLabEl) return;
    const z = camCtrl?.getCam().zoom || 1;
    zoomLabEl.setText(`${Math.round(z * 100)}%`);
    const btns = zoomLabEl.parentElement?.querySelectorAll?.("button");
    if (btns?.length >= 4) {
      btns[1].disabled = z <= OVERVIEW_25D_ZOOM_MIN + 0.001;
      btns[3].disabled = z >= OVERVIEW_25D_ZOOM_MAX - 0.001;
    }
  };

  const getPalette = () => cachedPalette || (cachedPalette = readOverviewDialPalette(win, dialWrap));

  const formatSegTip = (d0, sg) => {
    const K = OVERVIEW_KIND_MAP[sg.k] || OVERVIEW_KIND_MAP.plan;
    return `${d0.date}  ${hm(sg.a)}–${hm(sg.b)}  ${t(K.labelKey)}\n${sg.l}`;
  };
  const formatAiTip = (d0, sg, info, isTask) => {
    const lbl = info.label || t("overview.ai_proj_untagged");
    if (isTask) {
      const sfx = info.label ? ` · ${info.label}` : "";
      return `${d0.date}  ${hm(sg.a)}–${hm(sg.b)}  AI${sfx}\n${sg.l}`;
    }
    return `${d0.date}  ${hm(sg.a)}–${hm(sg.b)}  AI · ${lbl}`;
  };
  const formatPtTip = (d0, p, isMain) => `${d0.date}  ${hm(p.t)} ${isMain ? t("overview.tip_done_main") : t("overview.tip_done")}\n${p.l}`;
  const syncActiveProj = (aiProjPal) => {
    if (aiProjPal && state.filter === "ai" && state.aiProjFilter) {
      const info = aiProjPal.resolve(state.aiProjFilter === AI_PROJ_OTHER_KEY ? "" : state.aiProjFilter);
      cachedActiveProj = { rank: info.rank, isOther: info.isOther, active: true };
    } else {
      cachedActiveProj = { rank: -1, isOther: false, active: false };
    }
  };

  const getMesh = () => {
    const allDays = state.model?.days || [];
    const showAi = Boolean(state.aiLine || state.filter === "ai");
    const anomalies = state.anomalies || new Map();
    const ds = state.model?.dayStartMin ?? 420;

    if (state.view === "cyc") {
      const key = [
        "cyc",
        allDays.length,
        state.focus,
        state.cycle,
        state.filter,
        state.aiProjFilter || "",
        showAi ? 1 : 0,
        ds,
        anomalies.size,
      ].join("|");
      if (cachedMesh && cachedMeshKey === key) return cachedMesh;

      const P0 = computeCyclePeriod(allDays, state.model?.dayIdxMap, state.focus, state.cycle);
      if (!P0) return null;
      const periodDays = P0.slots.map((sl) => sl.d).filter(Boolean);
      const aiProjPal = showAi ? buildAiProjectPalette(periodDays) : null;
      syncActiveProj(aiProjPal);
      const wdChars = t("overview.week_chars").split("");
      cachedMesh = buildCycleReliefMesh(P0, {
        filter: state.filter,
        aiProjFilter: state.aiProjFilter,
        aiProjPal,
        showAi,
        ds,
        focusDayIdx: state.focus,
        anomalies,
        angle: camCtrl?.getCam().angle || "iso",
        formatDayTip: (d0) => {
          const anomTxt = anomalies.has(d0.i) ? `\n⚑ ${anomalies.get(d0.i).join("；")}` : "";
          return dayTipText(d0, true) + anomTxt;
        },
        formatSegTip,
        formatAiTip,
        formatPtTip,
        formatTickLabel: (sl, cycle) => {
          const wkend = sl.wd >= 5;
          if (cycle === "week") {
            const dd = sl.d;
            const tail = dd && dd.listed ? ` · ${dd.doneN}/${dd.listed}` : "";
            return {
              text: `${t("overview.week_prefix")}${wdChars[sl.wd] || ""} ${sl.dom}${tail}`.trim(),
              size: "md",
              weekend: wkend,
              f: (sl.k + 0.5) / P0.len,
            };
          }
          if (cycle === "month") {
            return { text: String(sl.dom), size: "sm", weekend: wkend, f: (sl.k + 0.5) / P0.len };
          }
          if (cycle === "quarter") {
            if (sl.dom === 1) return { text: t("overview.month_short_tpl", { v0: sl.month }), size: "month", weekend: false, f: (sl.k + 2) / P0.len };
            if (sl.wd === 0) return { text: String(sl.dom), size: "xs", weekend: false, f: (sl.k + 0.5) / P0.len };
            return null;
          }
          if (sl.dom === 1) return { text: t("overview.month_short_tpl", { v0: sl.month }), size: "month", weekend: false, f: (sl.k + 15) / P0.len };
          return null;
        },
        formatRulerVal: (val, filter) => (filter === "done" ? String(Math.max(1, Math.round(val / 15))) : dur(Math.round(val))),
      });
      cachedMeshKey = key;
      hitsDirty = true;
      return cachedMesh;
    }

    const r0 = Math.max(0, state.end - state.N + 1);
    const unit = state.unit === "week" ? "week" : "day";
    const goals = state.meta?.goals || {};
    const key = [
      "dial",
      allDays.length,
      r0,
      state.end,
      state.N,
      unit,
      state.filter,
      state.aiProjFilter || "",
      showAi ? 1 : 0,
      ds,
      goals.start || "",
      goals.end || "",
      anomalies.size,
    ].join("|");
    if (cachedMesh && cachedMeshKey === key) return cachedMesh;

    const days = allDays.slice(r0, state.end + 1);
    const U = groupDialUnits(days, unit);
    const weekly = unit === "week";
    const aiProjPal = showAi ? buildAiProjectPalette(days) : null;
    syncActiveProj(aiProjPal);
    const cfg = state.cfg || {};
    const goalMins = ["start", "end"].map((gk) => parseGoalMin(goals[gk], cfg)).filter((v) => v != null);

    cachedMesh = buildOverviewReliefMesh(U, {
      days,
      weekly,
      filter: state.filter,
      aiProjFilter: state.aiProjFilter,
      aiProjPal,
      showAi,
      ds,
      goalMins,
      anomalies,
      angle: camCtrl?.getCam().angle || "iso",
      formatRingTip: (u, d0) => {
        const anomTxt = !weekly && anomalies.has(d0.i) ? `\n⚑ ${anomalies.get(d0.i).join("；")}` : "";
        return weekly
          ? t("overview.tip_week_ring_tpl", {
              v0: d0.date,
              v1: u.days.length,
              v2: dur(u.days.reduce((acc, d) => acc + d.humanMin, 0)),
              v3: u.days.reduce((acc, d) => acc + d.doneN, 0),
              v4: unitFirst(u) != null ? hm(unitFirst(u)) : "—",
              v5: unitLast(u) != null ? hm(unitLast(u)) : "—",
            })
          : dayTipText(d0) + anomTxt;
      },
      formatSegTip,
      formatAiTip,
      formatPtTip,
      formatWeekBinTip: (d0, bin, cnt, totalDays, info) => (
        info
          ? t("overview.tip_week_ai_bin_tpl", { v0: d0.date.slice(5), v1: hm(bin * 30), v2: hm(bin * 30 + 30), v3: cnt, v4: totalDays }) + (info.label ? ` · ${info.label}` : "")
          : t("overview.tip_week_bin_tpl", { v0: d0.date.slice(5), v1: hm(bin * 30), v2: hm(bin * 30 + 30), v3: cnt, v4: totalDays })
      ),
    });
    cachedMeshKey = key;
    hitsDirty = true;
    return cachedMesh;
  };

  let pendingHitDraw = false;
  const scheduleDraw = (withHits = false) => {
    if (withHits) pendingHitDraw = true;
    if (typeof win.requestAnimationFrame !== "function") {
      const bh = pendingHitDraw;
      pendingHitDraw = false;
      draw({ buildHits: bh || !isMotionActive() });
      return;
    }
    if (drawRaf) return;
    drawRaf = win.requestAnimationFrame(() => {
      drawRaf = 0;
      const bh = pendingHitDraw;
      pendingHitDraw = false;
      draw({ buildHits: bh || !isMotionActive() });
    });
  };

  const isReliefView = () => state.view === "dial" || state.view === "cyc";

  const draw = ({ buildHits = false } = {}) => {
    if (signal.aborted || !state.dial3d || !isReliefView()) return;
    const ctx = typeof canvas.getContext === "function" ? canvas.getContext("2d") : null;
    if (!ctx) return;

    const mesh = getMesh();
    if (!mesh) return;
    const pal = getPalette();
    const activeProjCol = cachedActiveProj.active
      ? (cachedActiveProj.isOther ? pal.projOther : (pal.proj[cachedActiveProj.rank] || pal.projOther))
      : null;
    const wantHits = buildHits && !isMotionActive();
    const cam = camCtrl.getCam();
    const out = renderOverview25dFrame({
      ctx,
      canvas,
      dialWrap,
      win,
      mesh,
      pal,
      cam,
      morph,
      pitchCur,
      state,
      playback,
      hoveredIdx,
      activeProjCol,
      wantHits,
      buffers,
    });
    silhouetteHull = out.silhouetteHull;
    if (wantHits) {
      hitList = out.hitList || [];
      hitsDirty = false;
    } else if (!isMotionActive() && hitsDirty) {
      scheduleDraw(true);
    }
  };

  const animateTo = ({
    fromYaw, toYaw,
    fromZoom, toZoom,
    fromPanX, toPanX,
    fromPanY, toPanY,
    fromMorph = morph, toMorph = morph,
    fromPitch = pitchCur, toPitch = pitchCur,
    durMs = 340, onDone = null,
  }) => {
    const c = camCtrl.getCam();
    camCtrl.animateTo({
      fromCam: {
        ...c,
        yaw: fromYaw ?? c.yaw,
        zoom: fromZoom ?? c.zoom,
        panX: fromPanX ?? c.panX,
        panY: fromPanY ?? c.panY,
      },
      toYaw: toYaw ?? c.yaw,
      toZoom: toZoom ?? c.zoom,
      toPanX: toPanX ?? c.panX,
      toPanY: toPanY ?? c.panY,
      fromExtra: { morph: fromMorph, pitch: fromPitch },
      toExtra: { morph: toMorph, pitch: toPitch },
      durMs,
      updateCam: true,
      frameOnImmediate: true,
      onFrame: (_curCam, extra, p) => {
        morph = clamp(extra?.morph ?? toMorph, 0, 1);
        pitchCur = extra?.pitch ?? toPitch;
        syncZoomLab();
        draw({ buildHits: p >= 1 });
      },
      onDone: () => {
        hitsDirty = true;
        onDone?.();
      },
    });
  };

  function applyPreset(id) {
    const nextAngle = id === "high" ? "high" : "iso";
    camCtrl.setCam({ ...camCtrl.getCam(), angle: nextAngle }, { notify: false });
    syncPresetButtons();
    const targetPitch = nextAngle === "high" ? OVERVIEW_25D_PITCH_HIGH : OVERVIEW_25D_PITCH_ISO;
    animateTo({ fromPitch: pitchCur, toPitch: targetPitch, fromMorph: morph, toMorph: 1, durMs: 280 });
  }

  const toSceneCoords = (ev) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return [DIAL_3D_CENTER, DIAL_3D_CENTER];
    return [
      ((ev.clientX - rect.left) / rect.width) * DIAL_3D_SIZE,
      ((ev.clientY - rect.top) / rect.height) * DIAL_3D_SIZE,
    ];
  };

  const resolveHit = (mx, my, maxDist = 13) => {
    const direct = pickNearest3dHit(mx, my, hitList, maxDist);
    if (direct) return direct;
    const mesh = cachedMesh;
    if (!mesh) return null;
    const cam = camCtrl.getCam();
    const effPitch = 1 + (pitchCur - 1) * morph;
    const [gx, gy] = unprojectOverview25d(mx, my, {
      cx: DIAL_3D_CENTER,
      cy: DIAL_3D_CENTER,
      pitch: effPitch,
      cosY: Math.cos(cam.yaw),
      sinY: Math.sin(cam.yaw),
      zoom: cam.zoom,
      panX: cam.panX,
      panY: cam.panY,
    });
    return mesh.kind === "cycle" ? pickCycleGround(gx, gy, mesh) : pickOverviewDialGround(gx, gy, mesh);
  };

  camCtrl = createTurntable25dController({
    targetEl: canvas,
    win,
    signal,
    initialCam: { yaw: 0, zoom: 1, panX: 0, panY: 0, angle: "iso" },
    clampCam: clampOverview25dCam,
    center: DIAL_3D_CENTER,
    toSceneCoords,
    getViewportScale: () => {
      const rect = canvas.getBoundingClientRect();
      return rect.width ? DIAL_3D_SIZE / rect.width : 1;
    },
    getHull: () => silhouetteHull,
    isEnabled: () => Boolean(state.dial3d),
    onInteractStart: () => onHideTip?.(),
    onWheelAction: () => onHideTip?.(),
    onChange: (_nextCam, { final }) => {
      hitsDirty = true;
      syncZoomLab();
      scheduleDraw(final);
    },
    onHover: (ev) => {
      if (hitsDirty) draw({ buildHits: true });
      const [mx, my] = toSceneCoords(ev);
      const hit = resolveHit(mx, my, 12);
      const nextIdx = hit ? hit.dayIdx : null;
      if (nextIdx !== hoveredIdx) {
        hoveredIdx = nextIdx;
        scheduleDraw(false);
      }
      canvas.style.cursor = hit ? "pointer" : (camCtrl.getCam().zoom > 1.02 ? "move" : "grab");
      if (hit) onShowTip?.(ev, hit.tip);
      else onHideTip?.();
    },
    onClick: (ev) => {
      if (hitsDirty) draw({ buildHits: true });
      const [mx, my] = toSceneCoords(ev);
      const hit = resolveHit(mx, my, 13);
      if (hit) {
        if (state.view === "dial") state.dialFocusDim = !(state.dialFocusDim && hit.dayIdx === state.focus);
        onPickDay?.(hit.dayIdx);
      } else if (state.view === "dial" && state.dialFocusDim) {
        state.dialFocusDim = false;
        scheduleDraw(false);
      }
    },
    onLeave: () => {
      if (hoveredIdx != null) { hoveredIdx = null; scheduleDraw(false); }
      onHideTip?.();
    },
    onDblClick: () => animateTo({ toYaw: 0, toZoom: 1, toPanX: 0, toPanY: 0, toMorph: 1, durMs: 300 }),
  });
  syncPresetButtons();
  observeDprChange(win, signal, () => {
    if (state.dial3d && isReliefView()) scheduleDraw(true);
  });

  if (typeof win.ResizeObserver === "function") {
    const ro = new win.ResizeObserver(() => {
      if (signal.aborted || !state.dial3d || !isReliefView()) return;
      scheduleDraw(false);
    });
    ro.observe(dialWrap);
    signal.addEventListener("abort", () => ro.disconnect(), { once: true });
  }

  const setMode = (enable3d) => {
    if (enable3d && state.dial3d && !transitioningOut) return;
    if (!enable3d && !state.dial3d) return;
    onHideTip?.();
    help.close();
    if (enable3d) {
      transitioningOut = false;
      state.dial3d = true;
      dialWrap.classList.add("is-3d");
      syncPresetButtons();
      onModeChange?.();
      const targetPitch = camCtrl.getCam().angle === "high" ? OVERVIEW_25D_PITCH_HIGH : OVERVIEW_25D_PITCH_ISO;
      animateTo({ fromYaw: 0, toYaw: 0, fromZoom: 1, toZoom: 1, fromPanX: 0, toPanX: 0, fromPanY: 0, toPanY: 0, fromMorph: 0, toMorph: 1, fromPitch: 1, toPitch: targetPitch, durMs: 360 });
    } else {
      transitioningOut = true;
      animateTo({
        toYaw: 0,
        toZoom: 1,
        toPanX: 0,
        toPanY: 0,
        toMorph: 0,
        toPitch: 1,
        durMs: 300,
        onDone: () => {
          transitioningOut = false;
          state.dial3d = false;
          dialWrap.classList.remove("is-3d");
          onModeChange?.();
        },
      });
    }
  };

  return {
    mountToggle(subbar) {
      const seg = subbar.createSpan({ cls: "naut-ov-seg" });
      const b2d = seg.createEl("button", { cls: !state.dial3d ? "is-on" : "", text: t("overview.mode_2d"), attr: { type: "button" } });
      const b3d = seg.createEl("button", { cls: state.dial3d ? "is-on" : "", text: t("overview.mode_3d"), attr: { type: "button", title: t("overview.tip_mode_3d") } });
      b2d.onclick = () => setMode(false);
      b3d.onclick = () => setMode(true);
    },
    render(zoomLab) {
      zoomLabEl = zoomLab || zoomLabEl;
      cachedPalette = null;
      if (lastReliefView && lastReliefView !== state.view) resetCamTransform();
      lastReliefView = state.view;
      dialWrap.classList.toggle("is-3d", Boolean(state.dial3d));
      if (state.dial3d) {
        if (!isMotionActive() && morph === 0) {
          morph = 1;
          pitchCur = camCtrl.getCam().angle === "high" ? OVERVIEW_25D_PITCH_HIGH : OVERVIEW_25D_PITCH_ISO;
        }
        syncZoomLab();
        help.refreshIfOpen();
        const mesh = getMesh();
        draw({ buildHits: true });
        return state.view === "cyc" ? (mesh?.period || null) : null;
      }
      help.close();
      return state.view === "cyc" ? (renderCycle2d?.() || null) : (render2d?.(), null);
    },
    zoomBy(factor, zoomLab) {
      zoomLabEl = zoomLab || zoomLabEl;
      camCtrl.steerZoom(factor);
    },
    resetCamera(zoomLab) {
      zoomLabEl = zoomLab || zoomLabEl;
      animateTo({ toYaw: 0, toZoom: 1, toPanX: 0, toPanY: 0, toMorph: 1, durMs: 300 });
    },
    beginPlayback(units, frames) { playback = { units, frames, ep: 0, stepIdx: 0, frame: frames[0] || null }; draw({ buildHits: false }); },
    updatePlayback(ep, stepIdx, frame) { if (!playback) return; playback.ep = ep; playback.stepIdx = stepIdx; playback.frame = frame || null; draw({ buildHits: false }); },
    endPlayback() { if (!playback) return; playback = null; draw({ buildHits: true }); },
    isConnected() { return Boolean(state.dial3d && canvas.isConnected); },
    getCanvas() { return canvas; },
    pause() { resetCamTransform(); lastReliefView = null; cancelFrame(drawRaf); drawRaf = 0; playback = null; help.close(); onHideTip?.(); },
    destroy() { camCtrl.destroy(); cancelFrame(drawRaf); drawRaf = 0; playback = null; help.close(); hitList = []; silhouetteHull = []; cachedMesh = null; cachedPalette = null; void dialSvg; void cycSvg; },
  };
}
