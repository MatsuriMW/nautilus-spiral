import { t } from "../../i18n/index.js";
import {
  OVERVIEW_KIND_MAP,
  computeCyclePeriod,
  cycleSpiralPath,
  cycleSpiralPoint,
  dayAiProjectList,
  dayVisibleAiTasks,
  f1,
  formatOverviewDayTip,
} from "../../core/overview.js";
import {
  CYCLE_AI_SHOULDER_OFF,
  CYCLE_INNER_TICK_CORRIDOR,
  CYCLE_OUTER_ARC_RANGE,
  buildCycleDualTrackTicks,
} from "../../core/cycle-dual-track.js";
import { getDaySearchMatch } from "../../core/overview-search-distribution.js";
import { clock, unionMin } from "../../core/time.js";
import { ensureSpiralDefs, svgEl } from "../dom-helpers.js";

const CYC_C = 320;
const CYC_R0 = 248;
const CYC_R1 = 112;
const CYC_TRACK = 30;

/**
 * Render the 2-turn cycle spiral (`week` / `month` / `quarter` / `year`).
 */
export function renderCycle(svg, state) {
  const doc = svg.ownerDocument;
  svg.replaceChildren();

  const days = state.model?.days || [];
  const dayIdxMap = state.model?.dayIdxMap;
  if (!days.length || !dayIdxMap) return null;

  const P0 = computeCyclePeriod(days, dayIdxMap, state.focus, state.cycle);
  if (!P0) return null;

  const { len, slots, missingSpans, title, sub } = P0;
  const ds = state.model?.dayStartMin ?? 420;
  const fine = state.cycle === "week";
  const showAi = state.aiLine || state.filter === "ai";
  const segOn = (k) => state.filter === "all" || state.filter === k;
  const ptOn = (p) => state.filter === "all" || state.filter === "done" || (p.k === "mainDone" && state.filter === "main");
  const frac = (k, m = ds) => (k + (m - ds) / 1440) / len;

  const { hatchId } = ensureSpiralDefs(svg, {
    prefix: "naut-ov-cyc",
    hatch: { size: 6, cls: "naut-ov-cyc-hatch-line" },
    doc,
  });

  // Full 2-turn track
  svgEl("path", {
    d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, 0, 1),
    "stroke-width": CYC_TRACK,
    class: "naut-ov-cyc-track",
  }, svg, doc);

  // Merged hatch spans for missing / unrecorded days
  for (const [a, b] of missingSpans) {
    svgEl("path", {
      d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(a), frac(b)),
      "stroke-width": CYC_TRACK,
      stroke: `url(#${hatchId})`,
      class: "naut-ov-cyc-missing",
    }, svg, doc);
  }

  // Ticks & outer labels
  const wdChars = t("overview.week_chars").split("");
  const drawTick = (f, strong) => {
    const [x1, y1] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, f, -CYC_TRACK / 2);
    const [x2, y2] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, f, CYC_TRACK / 2 + (strong ? 6 : 0));
    svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: strong ? "naut-ov-cyc-tick is-strong" : "naut-ov-cyc-tick",
    }, svg, doc);
  };
  const drawLbl = (f, txt, cls) => {
    const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, f, CYC_TRACK / 2 + 16);
    const el = svgEl("text", { x: f1(x), y: f1(y + 3.5), class: cls }, svg, doc);
    el.textContent = txt;
  };

  for (const sl of slots) {
    const wkend = sl.wd >= 5;
    if (state.cycle === "week") {
      const dd = sl.d;
      const tail = dd && dd.listed ? ` · ${dd.doneN}/${dd.listed}` : "";
      drawTick(frac(sl.k), true);
      drawLbl(
        frac(sl.k + 0.5),
        `${t("overview.week_prefix")}${wdChars[sl.wd] || ""} ${sl.dom}${tail}`.trim(),
        wkend ? "naut-ov-cyc-lbl is-wkend" : "naut-ov-cyc-lbl",
      );
    } else if (state.cycle === "month") {
      drawTick(frac(sl.k), sl.wd === 0);
      drawLbl(frac(sl.k + 0.5), String(sl.dom), wkend ? "naut-ov-cyc-lbl is-sm is-wkend" : "naut-ov-cyc-lbl is-sm");
    } else if (state.cycle === "quarter") {
      if (sl.dom === 1) {
        drawTick(frac(sl.k), true);
        drawLbl(frac(sl.k + 2), t("overview.month_short_tpl", { v0: sl.month }), "naut-ov-cyc-lbl is-month");
      } else if (sl.wd === 0) {
        drawTick(frac(sl.k), false);
        drawLbl(frac(sl.k + 0.5), String(sl.dom), "naut-ov-cyc-lbl is-xs");
      }
    } else if (sl.dom === 1) {
      drawTick(frac(sl.k), true);
      drawLbl(frac(sl.k + 15), t("overview.month_short_tpl", { v0: sl.month }), "naut-ov-cyc-lbl is-month");
    }
  }

  // Metric intensity for non-week heat arcs
  const metricVal = (d) => {
    if (state.filter === "all") return d.vol;
    if (state.filter === "ai") return d.aiMin;
    if (state.filter === "done") return d.doneN * 15;
    if (state.filter === "main") {
      return d.mainDone * 60 + unionMin(d.segs.filter((x) => x.k === "main").map((x) => [x.a, x.b]));
    }
    return unionMin(d.segs.filter((x) => x.k === state.filter).map((x) => [x.a, x.b]));
  };
  const vmax = Math.max(30, ...slots.filter((x) => x.d).map((x) => metricVal(x.d)));
  const heatCol = state.filter === "ai"
    ? "var(--naut-ai)"
    : (OVERVIEW_KIND_MAP[state.filter]?.color || "var(--naut-kw-done)");

  const anomalies = state.anomalies || new Map();
  const sr = state.searchResult;
  const srActive = Boolean(sr?.active);
  const dualTrack = !fine
    ? buildCycleDualTrackTicks(P0, { meta: state.meta, searchResult: sr, r0: CYC_R0, r1: CYC_R1, center: CYC_C })
    : null;
  const ticksBySlot = new Map();
  if (dualTrack) {
    for (const tk of dualTrack.ticks) {
      let arr = ticksBySlot.get(tk.slotK);
      if (!arr) { arr = []; ticksBySlot.set(tk.slotK, arr); }
      arr.push(tk);
    }
    svgEl("path", {
      d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, 0, 1, CYCLE_INNER_TICK_CORRIDOR.rimOff),
      class: "naut-ov-cyc-rim",
    }, svg, doc);
  }
  const maxMatchedMin = srActive && !fine
    ? Math.max(15, ...slots.map((sl) => (sl.d ? (getDaySearchMatch(sr, sl.d.i)?.matchedMin || 0) : 0)))
    : 15;

  for (const { k, d } of slots) {
    if (!d) continue;
    const dm = srActive ? getDaySearchMatch(sr, d.i) : null;
    const slotG = svgEl("g", {}, svg, doc);
    slotG.dataset.dayIdx = String(d.i);
    const anomTxt = anomalies.has(d.i) ? `\n⚑ ${anomalies.get(d.i).join("；")}` : "";
    const freq = dualTrack?.bySlotK?.get?.(k);
    const evTxt = freq && freq.total > 0
      ? `\n${t("overview.tip_cycle_events_tpl", { v0: freq.total, v1: freq.notes, v2: freq.aiSessions, v3: freq.pomos })}`
      : "";
    svgEl("path", {
      d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1)),
      fill: "none",
      stroke: "transparent",
      "stroke-width": String(CYC_TRACK + 4),
      class: "hit naut-ov-cyc-hit",
      "data-tip": formatOverviewDayTip(d, { withListed: true, showEmptyTimeHint: false }) + evTxt + anomTxt,
    }, slotG, doc);
    if (fine) {
      if (showAi) {
        const aiList = dayAiProjectList(d);
        aiList.forEach((sg, idx) => {
          const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, sg.a), frac(k, sg.b), -CYC_TRACK / 2 - 5);
          if (ap) {
            const hit = !srActive || Boolean(dm?.aiProjMask?.[idx]);
            svgEl("path", {
              d: ap,
              fill: "none",
              stroke: "var(--naut-ai)",
              "stroke-width": state.filter === "ai" ? "4" : "2",
              opacity: hit ? "1" : "0.10",
            }, slotG, doc);
          }
        });
        dayVisibleAiTasks(d).forEach((sg, idx) => {
          const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, sg.a), frac(k, Math.max(sg.b, sg.a + 6)));
          if (ap) {
            const hit = !srActive || Boolean(dm?.aiTaskMask?.[idx]);
            svgEl("path", {
              d: ap,
              fill: "none",
              stroke: "var(--naut-ai)",
              "stroke-width": f1(CYC_TRACK * 0.35),
              opacity: hit ? "1" : "0.10",
              class: "hit",
              "data-tip": `${d.date}  ${clock(sg.a)}–${clock(sg.b)}  AI\n${sg.l}`,
            }, slotG, doc);
          }
        });
      }
      d.segs.forEach((sg, idx) => {
        const K = OVERVIEW_KIND_MAP[sg.k] || OVERVIEW_KIND_MAP.plan;
        const sp = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, sg.a), frac(k, Math.max(sg.b, sg.a + 8)));
        if (!sp) return;
        const hit = segOn(sg.k) && (!srActive || Boolean(dm?.segMask?.[idx]));
        const segPath = svgEl("path", {
          d: sp,
          fill: "none",
          "stroke-width": String(CYC_TRACK - 6),
          opacity: hit ? "1" : "0.10",
          class: "naut-ov-seg hit",
          "data-tip": `${d.date}  ${clock(sg.a)}–${clock(sg.b)}  ${t(K.labelKey)}\n${sg.l}`,
        }, slotG, doc);
        segPath?.style?.setProperty?.("--naut-seg-col", K.color);
      });
      d.pts.forEach((p, idx) => {
        const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, p.t));
        const isMain = p.k === "mainDone";
        const hit = ptOn(p) && (!srActive || Boolean(dm?.ptMask?.[idx]));
        svgEl("circle", {
          cx: f1(x),
          cy: f1(y),
          r: isMain ? "4.6" : "2.5",
          fill: isMain ? OVERVIEW_KIND_MAP.main.color : "var(--naut-kw-done)",
          opacity: hit ? "1" : "0.10",
          class: "naut-ov-pt hit",
          "data-tip": `${d.date}  ${clock(p.t)} ${isMain ? t("overview.tip_done_main") : t("overview.tip_done")}\n${p.l}`,
        }, slotG, doc);
      });
    } else {
      const v = metricVal(d);
      const slotHit = !srActive || Boolean(dm?.matched);
      if (v > 0) {
        const p = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k) + 0.0008, frac(k + 1) - 0.0008, CYCLE_OUTER_ARC_RANGE.centerOff);
        if (p) {
          const op = srActive
            ? (dm?.matched ? (0.28 + 0.72 * Math.sqrt(Math.min(1, (dm.matchedMin || 15) / maxMatchedMin))) : 0.08)
            : (0.15 + 0.85 * Math.sqrt(v / vmax));
          svgEl("path", {
            d: p,
            fill: "none",
            stroke: heatCol,
            "stroke-width": String(CYCLE_OUTER_ARC_RANGE.width2d),
            opacity: op.toFixed(2),
          }, slotG, doc);
        }
      }
      if (showAi && state.filter !== "ai" && d.aiMin > 0) {
        const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), CYCLE_AI_SHOULDER_OFF);
        if (ap) {
          const aiOp = srActive && !slotHit ? 0.10 : (0.2 + 0.8 * Math.min(1, d.aiMin / 600));
          svgEl("path", {
            d: ap,
            fill: "none",
            stroke: "var(--naut-ai)",
            "stroke-width": "3",
            opacity: aiOp.toFixed(2),
          }, slotG, doc);
        }
      }
      for (const tk of ticksBySlot.get(k) || []) {
        svgEl("line", {
          x1: f1(tk.x1),
          y1: f1(tk.y1),
          x2: f1(tk.x2),
          y2: f1(tk.y2),
          "stroke-width": String(tk.sw),
          class: `naut-ov-cyc-evtick is-${tk.colorKey}${tk.dimmed ? " is-search-dim" : ""}`,
        }, slotG, doc);
      }
      if (d.mainDone && (state.filter === "all" || state.filter === "main")) {
        const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k + 0.5), CYCLE_OUTER_ARC_RANGE.centerOff);
        svgEl("circle", {
          cx: f1(x),
          cy: f1(y),
          r: "3.4",
          fill: OVERVIEW_KIND_MAP.main.color,
          opacity: slotHit ? "1" : "0.12",
          class: "naut-ov-pt",
        }, slotG, doc);
      }
    }

    if (anomalies.has(d.i) && d.i !== state.focus) {
      svgEl("path", {
        d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), -CYC_TRACK / 2 - 1),
        class: "naut-ov-cyc-anom",
      }, slotG, doc);
      svgEl("path", {
        d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), CYC_TRACK / 2 + 1),
        class: "naut-ov-cyc-anom",
      }, slotG, doc);
    }

    if (d.i === state.focus) {
      svgEl("path", {
        d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), -CYC_TRACK / 2 - 1),
        class: "naut-ov-cyc-focus",
      }, slotG, doc);
      svgEl("path", {
        d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), CYC_TRACK / 2 + 1),
        class: "naut-ov-cyc-focus",
      }, slotG, doc);
    }
  }

  for (const f of [0, 1]) {
    const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, f);
    svgEl("circle", { cx: f1(x), cy: f1(y), r: 7, class: "naut-ov-cyc-knob" }, svg, doc);
  }

  const titleEl = svgEl("text", { x: CYC_C, y: CYC_C + 4, class: "naut-ov-cyc-title" }, svg, doc);
  titleEl.textContent = title;
  if (sub) {
    const subEl = svgEl("text", { x: CYC_C, y: CYC_C + 26, class: "naut-ov-cyc-sub" }, svg, doc);
    subEl.textContent = sub;
  }

  return P0;
}

/**
 * Bind click and tooltip handlers on the cycle spiral SVG.
 */
export function bindCycleInteractions(svg, callbacks, signal) {
  svg.addEventListener("pointerdown", (e) => {
    const hit = e.target?.closest?.("[data-day-idx]");
    if (hit && hit.dataset.dayIdx != null) {
      callbacks.onPickDay?.(Number(hit.dataset.dayIdx));
    }
  }, { signal });
  svg.addEventListener("pointermove", (e) => {
    const tt = e.target?.closest?.("[data-tip]");
    if (tt) callbacks.onShowTip?.(e, tt.dataset.tip);
    else callbacks.onHideTip?.();
  }, { signal });
  svg.addEventListener("pointerleave", () => callbacks.onHideTip?.(), { signal });
}
