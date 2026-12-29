import { t } from "../../i18n/index.js";
import {
  OVERVIEW_KIND_MAP,
  aiHalfHourHist,
  angle24,
  arcPath24,
  buildAiProjectPalette,
  dayAiProjectList,
  dayVisibleAiTasks,
  f1,
  formatOverviewDayTip,
  groupDialUnits,
  halfHourBinsForSeg,
  inWin,
  median,
  polarPoint,
  sectorPath24,
  unitFirst,
  unitLast,
  winLen,
} from "../../core/overview.js";
import { parseGoalMin } from "../../core/overview-analysis.js";
import { getDaySearchMatch } from "../../core/overview-search-distribution.js";
import { clock, dur } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import { renderDial2dAiDay, renderDial2dAiWeek } from "./ai-projects.js";
import { renderDialGravity, syncDialGravityHighlight, syncDialGravityWin } from "./gravity.js";

const DIAL_C = 320;
const DIAL_RIN = 96;
const DIAL_ROUT = 262;

/**
 * Apply zoom & pan viewBox to the multi-day dial SVG.
 */
export function applyDialZoom(svg, state, zoomLabEl = null) {
  const z = state.zoom;
  const size = 640 / z.k;
  z.cx = Math.min(640 - size / 2, Math.max(size / 2, z.cx));
  z.cy = Math.min(640 - size / 2, Math.max(size / 2, z.cy));
  svg.setAttribute("viewBox", `${f1(z.cx - size / 2)} ${f1(z.cy - size / 2)} ${f1(size)} ${f1(size)}`);
  if (zoomLabEl) zoomLabEl.setText(`${Math.round(z.k * 100)}%`);
}

function renderWindowOverlay(winLayer, petalsLayer, state, doc) {
  winLayer.replaceChildren();
  const win = state.win;
  if (petalsLayer) {
    for (const line of petalsLayer.children) {
      const b = Number(line.dataset?.bin);
      if (!Number.isFinite(b)) continue;
      line.classList.toggle("is-in-win", Boolean(win && inWin(b * 30 + 15, win)));
    }
  }
  syncDialGravityWin(winLayer.ownerSVGElement || winLayer.parentNode, Boolean(win));
  if (!win) return;

  const [ws, we] = win;
  const wEnd = ws + winLen([ws, we]);
  svgEl("path", {
    d: sectorPath24(DIAL_C, DIAL_C, DIAL_RIN - 4, DIAL_ROUT + 4, ws, wEnd),
    class: "naut-ov-win-sector",
  }, winLayer, doc);

  const centerTime = svgEl("text", {
    x: DIAL_C,
    y: DIAL_C + 12,
    class: "naut-ov-win-center",
  }, winLayer, doc);
  centerTime.textContent = `${clock(ws)}–${clock(we)}`;

  const body = svgEl("path", {
    d: sectorPath24(DIAL_C, DIAL_C, DIAL_ROUT + 5, DIAL_ROUT + 25, ws, wEnd),
    class: "naut-ov-win-body",
    "data-tip": t("overview.tip_drag_win"),
  }, winLayer, doc);
  body.dataset.winRole = "body";

  for (const [m, hid] of [[ws, "h0"], [we, "h1"]]) {
    const [x, y] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 15, angle24(m));
    const h = svgEl("circle", {
      cx: f1(x),
      cy: f1(y),
      r: 6.5,
      class: "naut-ov-win-handle",
      "data-h": hid,
      "data-tip": t("overview.tip_resize_win"),
    }, winLayer, doc);
    h.dataset.winRole = hid;
  }
}

/**
 * Update only the interactive time-window overlay & center petals (60fps during drag).
 */
export function updateDialWindowOnly(svg, state) {
  const winLayer = svg.querySelector('[data-layer="window"]');
  const petalsLayer = svg.querySelector('[data-layer="petals"]');
  if (winLayer) renderWindowOverlay(winLayer, petalsLayer, state, svg.ownerDocument);
}

/**
 * Update only the 2D dial focus ring overlay in place (zero SVG rebuild during deadband scrub).
 */
export function syncDial2dFocusOnly(svg, state) {
  const focusLayer = svg?.querySelector?.('[data-layer="focus"]');
  if (!focusLayer) return false;
  const rings = [...(svg.querySelectorAll?.(".naut-ov-ring-g") || [])];
  const hitG = rings.find((g) => (g.dataset?.dayList || "").split(",").includes(String(state.focus)));
  focusLayer.replaceChildren();
  const hasDim = Boolean(state.dialFocusDim && hitG);
  svg.classList.toggle("has-ring-focus", hasDim);
  for (const g of rings) {
    g.classList.toggle("is-focus", hasDim && g === hitG);
    g.classList.toggle("is-dim", hasDim && g !== hitG);
  }
  if (!hitG) return false;
  const r = Number(hitG.dataset.r), w = Number(hitG.dataset.w), doc = svg.ownerDocument;
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r), "stroke-width": f1(w), class: "naut-ov-ring-focus-band" }, focusLayer, doc);
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r - w / 2), class: "naut-ov-ring-focus" }, focusLayer, doc);
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r + w / 2), class: "naut-ov-ring-focus" }, focusLayer, doc);
  return true;
}

/**
 * Render the 24h concentric multi-day (or multi-week) dial SVG.
 */
export function renderDial(svg, state, zoomLabEl = null, opts = {}) {
  const mini = Boolean(opts.mini);
  const doc = svg.ownerDocument;
  svg.replaceChildren();

  const allDays = state.model?.days || [];
  const r0 = Math.max(0, state.end - state.N + 1);
  const days = opts.overrideDays || allDays.slice(r0, state.end + 1);
  const unit = mini ? (days.length > 45 ? "week" : "day") : (state.unit === "week" ? "week" : "day");
  const U = groupDialUnits(days, unit);
  const N = Math.max(1, U.length);
  const w = (DIAL_ROUT - DIAL_RIN) / N;
  const rOf = (k) => DIAL_RIN + (k + 0.5) * w;
  const weekly = unit === "week";
  const showAi = state.aiLine || state.filter === "ai";
  const aiProjPal = showAi ? buildAiProjectPalette(days) : null;
  const segOn = (k) => state.filter === "all" || state.filter === k;
  const ptOn = (p) => state.filter === "all" || state.filter === "done" || (p.k === "mainDone" && state.filter === "main");
  const anomalies = state.anomalies || new Map();
  const meta = state.meta || {};
  const goals = meta.goals || {};
  const cfg = state.cfg || {};
  const sr = state.searchResult;
  const srActive = Boolean(sr?.active);
  const hasFocusDim = !mini && Boolean(state.dialFocusDim) && U.some((u) => u.days.some((d) => d.i === state.focus));
  svg.classList.toggle("has-ring-focus", hasFocusDim);

  const base = svgEl("g", { "data-layer": "base" }, svg, doc);
  const petalsLayer = svgEl("g", { "data-layer": "petals" }, svg, doc);
  const focusLayer = svgEl("g", { "data-layer": "focus" }, svg, doc);
  const winLayer = svgEl("g", { "data-layer": "window" }, svg, doc);
  if (!mini) {
    const hoverLayer = svgEl("g", { "data-layer": "hover", "pointer-events": "none" }, svg, doc);
    hoverLayer.style.display = "none";
    svgEl("circle", { cx: DIAL_C, cy: DIAL_C, class: "naut-ov-dial-hov" }, hoverLayer, doc);
    svgEl("circle", { cx: DIAL_C, cy: DIAL_C, class: "naut-ov-dial-hov" }, hoverLayer, doc);
  }

  // Outer bezel + inner ring + 24h radial grid
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: DIAL_ROUT + 26, class: "naut-ov-bezel-outer" }, base, doc);
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: DIAL_ROUT + 4, class: "naut-ov-bezel-inner" }, base, doc);
  svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: DIAL_RIN - 4, class: "naut-ov-bezel-core" }, base, doc);

  for (let h = 0; h < 24; h++) {
    const a = angle24(h * 60);
    const [x1, y1] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 4, a);
    const [x2, y2] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + (h % 2 ? 10 : 16), a);
    svgEl("line", { x1: f1(x1), y1: f1(y1), x2: f1(x2), y2: f1(y2), class: h % 6 ? "naut-ov-tick" : "naut-ov-tick is-major" }, base, doc);
    if (h % 2 === 0) {
      const [gx, gy] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 4, a);
      const [gx2, gy2] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 4, a);
      svgEl("line", { x1: f1(gx), y1: f1(gy), x2: f1(gx2), y2: f1(gy2), class: h % 6 ? "naut-ov-grid" : "naut-ov-grid is-major" }, base, doc);
      const [tx, ty] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 40, a);
      const hLbl = svgEl("text", { x: f1(tx), y: f1(ty + 4), class: mini ? "naut-ov-hour-lbl is-mini" : "naut-ov-hour-lbl" }, base, doc);
      hLbl.textContent = String(h);
    }
  }

  // Spiral start reference radial + mainNudge triangles + user goal guides
  const ds = state.model?.dayStartMin ?? 420;
  {
    const a = angle24(ds);
    const [x1, y1] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 26, a);
    const [x2, y2] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 4, a);
    svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: "naut-ov-ds-line",
      "data-tip": t("overview.tip_spiral_start_tpl", { v0: clock(ds) }),
    }, base, doc);
  }
  if (!mini) {
    for (const m of state.model?.nudges || []) {
      const a = angle24(m);
      const [x, y] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 20, a);
      const g = svgEl("g", {
        transform: `translate(${f1(x)},${f1(y)}) rotate(${f1((a * 180) / Math.PI + 90)})`,
        class: "hit",
        "data-tip": t("overview.tip_main_nudge_tpl", { v0: clock(m) }),
      }, base, doc);
      svgEl("path", { d: "M0,3.5 L-3,-2.5 L3,-2.5Z", class: "naut-ov-nudge-tri" }, g, doc);
    }
  }
  for (const [gk, wordKey] of [["end", "overview.goal_end_short"], ["start", "overview.goal_start_short"]]) {
    const gm = parseGoalMin(goals[gk], cfg);
    if (gm == null) continue;
    const a = angle24(gm);
    const [x1, y1] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 4, a);
    const [x2, y2] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 26, a);
    const [tx, ty] = polarPoint(DIAL_C, DIAL_C, DIAL_ROUT + 52, a);
    svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: "naut-ov-goal-line hit",
      "data-tip": `${t(wordKey)} ${clock(gm)}`,
    }, base, doc);
    if (!mini) {
      const gt = svgEl("text", { x: f1(tx), y: f1(ty + 3), class: "naut-ov-goal-lbl" }, base, doc);
      gt.textContent = t(wordKey);
    }
  }
  {
    const ga = parseGoalMin(goals.mainFrom, cfg);
    const gb = parseGoalMin(goals.mainTo, cfg);
    if (ga != null && gb != null) {
      const gap = arcPath24(DIAL_C, DIAL_C, DIAL_ROUT + 1.5, ga, ga + winLen([ga, gb]));
      if (gap) {
        svgEl("path", {
          d: gap,
          class: "naut-ov-goal-main hit",
          "data-tip": t("overview.tip_goal_main_tpl", { v0: clock(ga), v1: clock(gb) }),
        }, base, doc);
      }
    }
  }

  const sw = Math.max(1, Math.min(9, w * 0.72));
  const ptZ = Math.max(1.6, Math.min(4.5, w * 0.55));

  U.forEach((u, k) => {
    const r = rOf(k);
    const d0 = u.days[0];
    const recorded = u.days.some((d) => d.humanMin || d.doneN);
    const isFocusRing = !mini && u.days.some((d) => d.i === state.focus);
    const ringG = svgEl("g", { class: "naut-ov-ring-g" + (hasFocusDim ? (isFocusRing ? " is-focus" : " is-dim") : "") }, base, doc);
    const segW = hasFocusDim && isFocusRing ? Math.min(10, sw * 1.25) : sw;
    ringG.dataset.ringIdx = String(u.days[u.days.length - 1].i);
    ringG.dataset.dayList = u.days.map((d) => d.i).join(",");
    ringG.dataset.unitK = String(k);
    ringG.dataset.r = f1(r);
    ringG.dataset.w = f1(w);

    if (!mini && u.days.some((d) => state.hl?.has(d.i))) {
      svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r), "stroke-width": f1(w), class: "naut-ov-ring-hl" }, ringG, doc);
    }

    svgEl("circle", {
      cx: DIAL_C,
      cy: DIAL_C,
      r: f1(r),
      class: "naut-ov-ring-track" + (recorded ? "" : " is-empty"),
    }, ringG, doc);

    if (!weekly && d0.wd === 0) {
      svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r - w / 2), class: "naut-ov-week-sep" }, ringG, doc);
    }

    const anomTxt = !weekly && anomalies.has(d0.i) ? `\n⚑ ${anomalies.get(d0.i).join("；")}` : "";
    const tipTxt = weekly
      ? t("overview.tip_week_ring_tpl", {
          v0: d0.date,
          v1: u.days.length,
          v2: dur(u.days.reduce((acc, d) => acc + d.humanMin, 0)),
          v3: u.days.reduce((acc, d) => acc + d.doneN, 0),
          v4: unitFirst(u) != null ? clock(unitFirst(u)) : "—",
          v5: unitLast(u) != null ? clock(unitLast(u)) : "—",
        })
      : formatOverviewDayTip(d0) + anomTxt;
    svgEl("circle", {
      cx: DIAL_C,
      cy: DIAL_C,
      r: f1(r),
      fill: "none",
      stroke: "transparent",
      "stroke-width": f1(Math.max(w, 4)),
      class: "hit naut-ov-ring-hit",
      "data-tip": tipTxt,
    }, ringG, doc);

    if (!weekly) {
      const d = d0;
      const dm = srActive ? getDaySearchMatch(sr, d.i) : null;
      const nextFirst = allDays[d.i + 1]?.first;
      const restGap = d.last != null && nextFirst != null ? nextFirst + 1440 - d.last : 0;
      if (restGap >= 240 && restGap < 1440) {
        const sleepPath = arcPath24(DIAL_C, DIAL_C, r, d.last, nextFirst + 1440);
        if (sleepPath) {
          svgEl("path", {
            d: sleepPath,
            "stroke-width": f1(Math.max(1, w * 0.9)),
            class: "naut-ov-rest-arc",
          }, ringG, doc);
        }
      }
      if (d.fragmented && d.first != null) {
        const fragPath = arcPath24(DIAL_C, DIAL_C, r - w * 0.42, d.first, d.last);
        if (fragPath) {
          svgEl("path", {
            d: fragPath,
            class: "naut-ov-frag-arc hit",
            "data-tip": t("overview.tip_frag_day_tpl", {
              v0: d.date,
              v1: d.segN,
              v2: dur(d.avgLen),
              v3: Math.round((d.shortN / d.segN) * 100),
            }),
          }, ringG, doc);
        }
      }
      if (showAi && aiProjPal) {
        renderDial2dAiDay(ringG, doc, { d, r, w, sw, ptZ, state, aiProjPal, hm: clock, dialC: DIAL_C, dm, srActive });
      }

      d.segs.forEach((sg, idx) => {
        const K = OVERVIEW_KIND_MAP[sg.k] || OVERVIEW_KIND_MAP.plan;
        const sp = arcPath24(DIAL_C, DIAL_C, r, sg.a, Math.max(sg.b, sg.a + 4));
        if (!sp) return;
        const hit = segOn(sg.k) && (!srActive || Boolean(dm?.segMask?.[idx]));
        const segPath = svgEl("path", {
          d: sp,
          "stroke-width": f1(srActive && hit ? Math.min(10, segW * 1.12) : segW),
          fill: "none",
          opacity: hit ? "1" : "0.10",
          class: "naut-ov-seg hit",
          "data-tip": `${d.date}  ${clock(sg.a)}–${clock(sg.b)}  ${t(K.labelKey)}\n${sg.l}`,
        }, ringG, doc);
        segPath?.style?.setProperty?.("--naut-seg-col", K.color);
      });

      d.pts.forEach((p, idx) => {
        const [x, y] = polarPoint(DIAL_C, DIAL_C, r, angle24(p.t));
        const isMain = p.k === "mainDone";
        const hit = ptOn(p) && (!srActive || Boolean(dm?.ptMask?.[idx]));
        svgEl("circle", {
          cx: f1(x),
          cy: f1(y),
          r: f1(isMain ? Math.max(2.4, Math.min(4, w * 0.55)) : Math.max(1.8, Math.min(3.4, w * 0.45))),
          fill: isMain ? OVERVIEW_KIND_MAP.main.color : "var(--naut-kw-done)",
          class: "naut-ov-pt hit",
          opacity: hit ? "1" : "0.10",
          "data-tip": `${d.date}  ${clock(p.t)} ${isMain ? t("overview.tip_done_main") : t("overview.tip_done")}\n${p.l}`,
        }, ringG, doc);
      });
    } else if (state.filter === "ai" && aiProjPal) {
      renderDial2dAiWeek(ringG, doc, {
        u, d0, r, w, state, aiProjPal, hm: clock, dialC: DIAL_C, hasFocusDim, isFocusRing, isPrimaryAiFilter: true,
      });
    } else {
      const cnt = new Array(48).fill(0);
      const matchCnt = new Array(48).fill(0);
      for (const d of u.days) {
        const dm = srActive ? getDaySearchMatch(sr, d.i) : null;
        const hit = new Set();
        const mHit = new Set();
        if (state.filter !== "done") {
          d.segs.forEach((sg, idx) => {
            if (!segOn(sg.k)) return;
            const isM = !srActive || Boolean(dm?.segMask?.[idx]);
            for (const bin of halfHourBinsForSeg(sg.a, sg.b)) {
              hit.add(bin);
              if (isM) mHit.add(bin);
            }
          });
        }
        d.pts.forEach((p, idx) => {
          if (!ptOn(p)) return;
          const bin = ((Math.floor(p.t / 30) % 48) + 48) % 48;
          hit.add(bin);
          if (!srActive || Boolean(dm?.ptMask?.[idx])) mHit.add(bin);
        });
        for (const bin of hit) cnt[bin]++;
        for (const bin of mHit) matchCnt[bin]++;
      }
      const col = OVERVIEW_KIND_MAP[state.filter]?.color || "var(--naut-kw-done)";
      cnt.forEach((c, bin) => {
        if (!c) return;
        const ap = arcPath24(DIAL_C, DIAL_C, r, bin * 30, bin * 30 + 30);
        if (!ap) return;
        const op = srActive && !matchCnt[bin] ? 0.10 : (0.12 + (0.88 * c) / u.days.length);
        svgEl("path", {
          d: ap,
          stroke: col,
          "stroke-width": f1(w * (hasFocusDim && isFocusRing ? 0.92 : 0.8)),
          fill: "none",
          opacity: op.toFixed(2),
          class: "hit",
          "data-tip": t("overview.tip_week_bin_tpl", {
            v0: d0.date.slice(5),
            v1: clock(bin * 30),
            v2: clock(bin * 30 + 30),
            v3: c,
            v4: u.days.length,
          }),
        }, ringG, doc);
      });

      if (showAi && aiProjPal) {
        renderDial2dAiWeek(ringG, doc, {
          u, d0, r, w, state, aiProjPal, hm: clock, dialC: DIAL_C, hasFocusDim, isFocusRing, isPrimaryAiFilter: false,
        });
      }

      if (state.filter === "all" || state.filter === "main") {
        for (const d of u.days) {
          for (const p of d.pts) {
            if (p.k !== "mainDone") continue;
            const [x, y] = polarPoint(DIAL_C, DIAL_C, r, angle24(p.t));
            svgEl("circle", {
              cx: f1(x),
              cy: f1(y),
              r: "3.4",
              fill: OVERVIEW_KIND_MAP.main.color,
              class: "naut-ov-pt hit",
              "data-tip": `${d.date}  ${clock(p.t)} ${t("overview.tip_done_main")}\n${p.l}`,
            }, ringG, doc);
          }
        }
      }
    }

    if (!weekly && !mini && anomalies.has(d0.i)) {
      const [ax, ay] = polarPoint(DIAL_C, DIAL_C, r, angle24(ds) - 0.03);
      svgEl("circle", {
        cx: f1(ax),
        cy: f1(ay),
        r: f1(Math.max(1.5, Math.min(2.6, w * 0.34))),
        class: "naut-ov-ring-anom-dot hit",
        "data-tip": `${d0.date}\n⚑ ${anomalies.get(d0.i).join("；")}`,
      }, ringG, doc);
    }
    if (!weekly && !mini && meta.notes?.[d0.date]) {
      const [nx, ny] = polarPoint(DIAL_C, DIAL_C, r, angle24(ds) - 0.07);
      const nt = svgEl("text", {
        x: f1(nx),
        y: f1(ny + 3),
        "font-size": f1(Math.max(7, Math.min(10, w * 1.3))),
        class: "naut-ov-ring-note hit",
        "data-tip": `${d0.date}  ${t("overview.note_label")}：${meta.notes[d0.date]}`,
      }, ringG, doc);
      nt.textContent = "✎";
    }
    if (!weekly && !mini && meta.ratings?.[d0.date]) {
      const rt = meta.ratings[d0.date];
      const [rx, ry] = polarPoint(DIAL_C, DIAL_C, r, angle24(ds) - 0.12);
      svgEl("circle", {
        cx: f1(rx),
        cy: f1(ry),
        r: f1(Math.max(1.6, Math.min(3, w * 0.4))),
        opacity: (0.2 + 0.16 * rt).toFixed(2),
        class: "naut-ov-ring-rate hit",
        "data-tip": t("overview.tip_rating_tpl", { v0: d0.date, v1: rt }),
      }, ringG, doc);
    }

    if (!mini && ((!weekly && d0.wd === 0) || (weekly && k % 2 === (N - 1) % 2))) {
      const [x, y] = polarPoint(DIAL_C, DIAL_C, r, angle24(ds) + 0.035);
      const dl = svgEl("text", { x: f1(x), y: f1(y + 2.5), class: "naut-ov-ring-date" }, ringG, doc);
      dl.textContent = d0.date.slice(5).replace("-", "/");
    }

    if (isFocusRing) {
      svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r), "stroke-width": f1(w), class: "naut-ov-ring-focus-band" }, focusLayer, doc);
      svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r - w / 2), class: "naut-ov-ring-focus" }, focusLayer, doc);
      svgEl("circle", { cx: DIAL_C, cy: DIAL_C, r: f1(r + w / 2), class: "naut-ov-ring-focus" }, focusLayer, doc);
    }
  });

  // Start & End 3-unit median curves + per-unit radial ticks
  const drawCurve = (fn, srcKey, isEndCurve, word) => {
    const raw = U.map(fn);
    const sm = raw.map((v, k) => (v == null ? null : median(raw.slice(Math.max(0, k - 1), k + 2))));
    let pathD = "";
    let prev = null;
    sm.forEach((m, k) => {
      if (m == null) { prev = null; return; }
      if (prev && Math.abs(m - prev.m) <= 240) {
        for (let j = 1; j <= 8; j++) {
          const frac = j / 8;
          const [px, py] = polarPoint(DIAL_C, DIAL_C, rOf(prev.k + frac * (k - prev.k)), angle24(prev.m + frac * (m - prev.m)));
          pathD += `L${f1(px)},${f1(py)}`;
        }
      } else {
        const [x, y] = polarPoint(DIAL_C, DIAL_C, rOf(k), angle24(m));
        pathD += `M${f1(x)},${f1(y)}`;
      }
      prev = { k, m };
    });
    if (pathD) {
      svgEl("path", {
        d: pathD,
        pathLength: "1",
        class: "naut-ov-curve" + (isEndCurve ? " is-end" : ""),
        "pointer-events": "none",
      }, base, doc);
    }
    raw.forEach((m, k) => {
      if (m == null) return;
      const a = angle24(m);
      const [x1, y1] = polarPoint(DIAL_C, DIAL_C, rOf(k) - w * 0.48, a);
      const [x2, y2] = polarPoint(DIAL_C, DIAL_C, rOf(k) + w * 0.48, a);
      const inferred = !weekly && U[k].d[srcKey] === "pt";
      const who = weekly ? t("overview.week_of_tpl", { v0: U[k].days[0].date.slice(5) }) : U[k].days[0].date.slice(5);
      svgEl("line", {
        x1: f1(x1),
        y1: f1(y1),
        x2: f1(x2),
        y2: f1(y2),
        "stroke-width": f1(Math.max(1.4, Math.min(2.4, w * 0.35))),
        "data-unit-k": String(k),
        class: "naut-ov-curve-tick hit" + (isEndCurve ? " is-end" : "") + (inferred ? " is-inferred" : ""),
        "data-tip": `${who}  ${word} ${clock(m)}${inferred ? `\n${t("overview.tip_inferred_pt")}` : ""}`,
      }, base, doc);
    });
  };
  drawCurve(weekly ? unitFirst : (u) => u.d.first, "firstSrc", false, t("overview.first_record"));
  drawCurve(weekly ? unitLast : (u) => u.d.last, "lastSrc", true, t("overview.last_record"));

  // Inner 48 half-hour petal histogram (scoped to search matches when active)
  const hist = new Array(48).fill(0);
  for (const d of days) {
    const dm = srActive ? getDaySearchMatch(sr, d.i) : null;
    if (srActive && !dm?.matched) continue;
    const hit = new Set();
    const aiSegsForDay = () => {
      const all = [
        ...dayAiProjectList(d).filter((_, idx) => !dm || Boolean(dm.aiProjMask?.[idx])),
        ...dayVisibleAiTasks(d).filter((_, idx) => !dm || Boolean(dm.aiTaskMask?.[idx])),
      ];
      return state.aiProjFilter && aiProjPal ? all.filter((sg) => aiProjPal.matches(sg.p, state.aiProjFilter)) : all;
    };
    const segs = state.filter === "ai"
      ? aiSegsForDay()
      : state.filter === "done"
        ? []
        : d.segs.filter((x, idx) => segOn(x.k) && (!dm || Boolean(dm.segMask?.[idx])));
    for (const sg of segs) {
      for (const bin of halfHourBinsForSeg(sg.a, sg.b)) hit.add(bin);
    }
    if (state.filter !== "ai") {
      d.pts.forEach((p, idx) => {
        if (ptOn(p) && (!dm || Boolean(dm.ptMask?.[idx]))) hit.add(((Math.floor(p.t / 30) % 48) + 48) % 48);
      });
    }
    for (const bin of hit) hist[bin]++;
  }
  const hmax = Math.max(1, ...hist);
  const PETAL = 24;
  const aiHist = showAi && state.filter !== "ai" ? aiHalfHourHist(days) : null;
  hist.forEach((v, bin) => {
    if (!v) return;
    const len = (v / hmax) * PETAL;
    const mid = bin * 30 + 15;
    const [x1, y1] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 8, angle24(mid));
    const [x2, y2] = polarPoint(DIAL_C, DIAL_C, DIAL_RIN - 8 - len, angle24(mid));
    const line = svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: "naut-ov-petal hit" + (!mini && state.win && inWin(mid, state.win) ? " is-in-win" : ""),
      "data-tip": t("overview.tip_petal_tpl", { v0: clock(bin * 30), v1: clock(bin * 30 + 30), v2: v, v3: days.length }),
    }, petalsLayer, doc);
    line.dataset.bin = String(bin);
    if (aiHist?.[bin] > 0) line.dataset.ai = "1";
  });

  renderDialGravity(base, { hist, aiHist, state, mini, doc, dialC: DIAL_C, hm: clock });

  if (days.length) {
    const centerDates = svgEl("text", {
      x: DIAL_C,
      y: DIAL_C - 4,
      class: mini ? "naut-ov-dial-center is-mini" : "naut-ov-dial-center",
    }, base, doc);
    centerDates.textContent = `${days[0].date.slice(5)} → ${days[days.length - 1].date.slice(5)}`;
  }

  if (!mini) {
    renderWindowOverlay(winLayer, petalsLayer, state, doc);
    syncDialGravityHighlight(svg, state.activeGravity || null, null);
    applyDialZoom(svg, state, zoomLabEl);
  }
}

/**
 * Bind zoom, pan, ring-focus, hover, and time-window drag interactions to the dial SVG.
 */
export function bindDialInteractions(svg, state, callbacks, signal) {
  let drag = null;
  let hoverGravity = null;
  const clearRingFocusDim = () => {
    if (!state.dialFocusDim) return;
    state.dialFocusDim = false;
    svg.classList.remove("has-ring-focus");
    for (const g of svg.querySelectorAll(".naut-ov-ring-g")) g.classList.remove("is-focus", "is-dim");
  };

  const svgPoint = (ev) => {
    const ctm = svg.getScreenCTM?.();
    if (ctm && typeof svg.createSVGPoint === "function") {
      const pt = svg.createSVGPoint();
      pt.x = ev.clientX;
      pt.y = ev.clientY;
      const q = pt.matrixTransform(ctm.inverse());
      return [q.x, q.y];
    }
    const r = svg.getBoundingClientRect();
    const z = state.zoom;
    const size = 640 / z.k;
    return [
      z.cx - size / 2 + ((ev.clientX - r.left) / Math.max(1, r.width)) * size,
      z.cy - size / 2 + ((ev.clientY - r.top) / Math.max(1, r.height)) * size,
    ];
  };

  const minAt = (ev) => {
    const [px, py] = svgPoint(ev);
    let a = Math.atan2(py - DIAL_C, px - DIAL_C) + Math.PI / 2;
    if (a < 0) a += 2 * Math.PI;
    return (Math.round(((a / (2 * Math.PI)) * 1440) / 15) * 15) % 1440;
  };

  svg.addEventListener("wheel", (e) => {
    if (!(e.ctrlKey || e.metaKey) && state.zoom.k === 1) return;
    e.preventDefault();
    const mode = Number(e.deltaMode) || 0;
    const scale = mode === 1 ? 18 : mode === 2 ? 180 : 1;
    const rawDy = Number(e.deltaY) || 0;
    const dy = Math.max(-140, Math.min(140, rawDy * scale));
    const isNotch = mode === 1 || (mode === 0 && !e.ctrlKey && Math.abs(rawDy) >= 80 && Number.isInteger(rawDy));
    callbacks.onZoomBy?.(Math.exp(-dy * (isNotch ? 0.0015 : 0.0025)), svgPoint(e));
  }, { passive: false, signal });

  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const target = e.target;
    const role = target?.dataset?.winRole;
    if (role === "h0" || role === "h1") {
      drag = { kind: role };
    } else if (role === "body") {
      drag = { kind: "body", at: minAt(e), win: [...state.win] };
    } else {
      const ringEl = target?.closest?.("[data-ring-idx]");
      const ringIdx = ringEl ? Number(ringEl.dataset.ringIdx) : null;
      const gravEl = target?.closest?.("[data-gravity-kind]");
      drag = {
        kind: "maybe",
        x: e.clientX,
        y: e.clientY,
        ring: ringIdx,
        gravity: gravEl?.dataset?.gravityKind || null,
        c: [state.zoom.cx, state.zoom.cy],
      };
    }
    if (drag.kind !== "maybe" || state.zoom.k > 1 || e.pointerType !== "touch") {
      try { svg.setPointerCapture?.(e.pointerId); } catch { /* synthetic pointers may not be capturable */ }
      e.preventDefault();
    }
  }, { signal });

  svg.addEventListener("pointermove", (e) => {
    if (drag && (drag.kind === "maybe" || drag.kind === "pan")) {
      if (drag.kind === "maybe" && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4 && state.zoom.k > 1) {
        drag.kind = "pan";
      }
      if (drag.kind === "pan") {
        const r = svg.getBoundingClientRect();
        const sc = 640 / state.zoom.k / Math.max(1, r.width);
        state.zoom.cx = drag.c[0] - (e.clientX - drag.x) * sc;
        state.zoom.cy = drag.c[1] - (e.clientY - drag.y) * sc;
        callbacks.onPan?.();
        callbacks.onHideTip?.();
        return;
      }
    } else if (drag && state.win) {
      const m = minAt(e);
      if (drag.kind === "body") {
        const delta = m - drag.at;
        state.win = [(drag.win[0] + delta + 1440) % 1440, (drag.win[1] + delta + 1440) % 1440];
      } else if (drag.kind === "h0") {
        const nl = winLen([m, state.win[1]]);
        if (nl >= 30 && nl <= 720) state.win = [m, state.win[1]];
      } else {
        const nl = winLen([state.win[0], m]);
        if (nl >= 30 && nl <= 720) state.win = [state.win[0], m];
      }
      state.lastWin = state.win;
      updateDialWindowOnly(svg, state);
      callbacks.onWindowLiveChange?.();
      callbacks.onHideTip?.();
      return;
    }

    const tt = e.target?.closest?.("[data-tip]");
    if (tt) callbacks.onShowTip?.(e, tt.dataset.tip);
    else callbacks.onHideTip?.();

    const gKind = e.target?.closest?.("[data-gravity-kind]")?.dataset?.gravityKind || null;
    if (gKind !== hoverGravity) {
      hoverGravity = gKind;
      syncDialGravityHighlight(svg, state.activeGravity || null, hoverGravity);
    }

    const hov = svg.querySelector('[data-layer="hover"]');
    const ring = e.target?.closest?.("[data-ring-idx]");
    if (hov) {
      if (ring) {
        const r = Number(ring.dataset.r);
        const w = Number(ring.dataset.w);
        hov.children[0]?.setAttribute("r", f1(r - w / 2));
        hov.children[1]?.setAttribute("r", f1(r + w / 2));
        hov.style.display = "";
      } else {
        hov.style.display = "none";
      }
    }
  }, { signal });

  const finishDrag = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.kind === "maybe") {
      if (d.gravity) {
        clearRingFocusDim();
        state.activeGravity = state.activeGravity === d.gravity ? null : d.gravity;
        syncDialGravityHighlight(svg, state.activeGravity, hoverGravity);
        return;
      }
      if (state.activeGravity) {
        state.activeGravity = null;
        syncDialGravityHighlight(svg, null, hoverGravity);
      }
      if (d.ring != null) {
        state.dialFocusDim = !(state.dialFocusDim && d.ring === state.focus);
        callbacks.onPickDay?.(d.ring);
      } else {
        clearRingFocusDim();
      }
    }
  };

  svg.addEventListener("pointerup", finishDrag, { signal });
  svg.addEventListener("pointercancel", () => { drag = null; }, { signal });
  svg.addEventListener("lostpointercapture", () => { drag = null; }, { signal });
  svg.ownerDocument?.defaultView?.addEventListener?.("blur", () => { drag = null; }, { signal });
  svg.addEventListener("pointerleave", () => {
    callbacks.onHideTip?.();
    if (hoverGravity) {
      hoverGravity = null;
      syncDialGravityHighlight(svg, state.activeGravity || null, null);
    }
    const hov = svg.querySelector('[data-layer="hover"]');
    if (hov) hov.style.display = "none";
  }, { signal });

  svg.addEventListener("dblclick", (e) => {
    callbacks.onZoomBy?.(state.zoom.k >= 4 ? 1 / state.zoom.k : 2, svgPoint(e));
  }, { signal });
}
