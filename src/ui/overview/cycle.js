import { t } from "../../i18n/index.js";
import {
  OVERVIEW_KIND_MAP,
  computeCyclePeriod,
  cycleSpiralPath,
  cycleSpiralPoint,
} from "../../core/overview.js";
import { dur, pad, unionMin } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";

const CYC_C = 320;
const CYC_R0 = 248;
const CYC_R1 = 112;
const CYC_TRACK = 30;
const f1 = (n) => n.toFixed(1);
let hatchSeq = 0;

function hm(m) {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
}

function dayTipText(d) {
  const wdNames = t("overview.weekdays_short").split("|");
  const lines = [
    `${d.date} ${wdNames[d.wd] || ""}`.trim(),
    t("overview.tip_day_summary_tpl", { v0: dur(d.humanMin), v1: d.doneN, v2: dur(d.aiMin) }),
  ];
  if (d.mainTotal) lines.push(t("overview.tip_day_main_tpl", { v0: d.mainDone, v1: d.mainTotal }));
  if (d.first != null && d.last != null) lines.push(t("overview.tip_day_span_tpl", { v0: hm(d.first), v1: hm(d.last) }));
  if (d.listed) lines.push(t("overview.tip_plan_fulfill_tpl", { v0: d.doneN, v1: d.listed }));
  if (!d.has) lines.push(t("overview.no_journal_paren"));
  return lines.join("\n");
}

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

  const defs = svgEl("defs", {}, svg, doc);
  const hatchId = `naut-ov-cyc-hatch-${++hatchSeq}`;
  const pat = svgEl("pattern", {
    id: hatchId,
    width: 6,
    height: 6,
    patternUnits: "userSpaceOnUse",
    patternTransform: "rotate(45)",
  }, defs, doc);
  svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "naut-ov-cyc-hatch-line" }, pat, doc);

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

  for (const { k, d } of slots) {
    if (!d) continue;
    const slotG = svgEl("g", {}, svg, doc);
    slotG.dataset.dayIdx = String(d.i);
    const anomTxt = anomalies.has(d.i) ? `\n⚑ ${anomalies.get(d.i).join("；")}` : "";
    svgEl("path", {
      d: cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1)),
      fill: "none",
      stroke: "transparent",
      "stroke-width": String(CYC_TRACK + 4),
      class: "hit naut-ov-cyc-hit",
      "data-tip": dayTipText(d) + anomTxt,
    }, slotG, doc);
    if (fine) {
      if (showAi) {
        for (const [a, b] of d.ai) {
          const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, a), frac(k, b), -CYC_TRACK / 2 - 5);
          if (ap) {
            svgEl("path", {
              d: ap,
              fill: "none",
              stroke: "var(--naut-ai)",
              "stroke-width": state.filter === "ai" ? "4" : "2",
            }, slotG, doc);
          }
        }
        for (const sg of d.aiTasks) {
          const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, sg.a), frac(k, Math.max(sg.b, sg.a + 6)));
          if (ap) {
            svgEl("path", {
              d: ap,
              fill: "none",
              stroke: "var(--naut-ai)",
              "stroke-width": f1(CYC_TRACK * 0.35),
              class: "hit",
              "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  AI\n${sg.l}`,
            }, slotG, doc);
          }
        }
      }
      for (const sg of d.segs) {
        const K = OVERVIEW_KIND_MAP[sg.k] || OVERVIEW_KIND_MAP.plan;
        const sp = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, sg.a), frac(k, Math.max(sg.b, sg.a + 8)));
        if (!sp) continue;
        svgEl("path", {
          d: sp,
          fill: "none",
          stroke: K.color,
          "stroke-width": String(CYC_TRACK - 6),
          opacity: segOn(sg.k) ? "1" : "0.1",
          class: "hit",
          "data-tip": `${d.date}  ${hm(sg.a)}–${hm(sg.b)}  ${t(K.labelKey)}\n${sg.l}`,
        }, slotG, doc);
      }
      for (const p of d.pts) {
        const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k, p.t));
        const isMain = p.k === "mainDone";
        svgEl("circle", {
          cx: f1(x),
          cy: f1(y),
          r: isMain ? "4.6" : "2.5",
          fill: isMain ? OVERVIEW_KIND_MAP.main.color : "var(--naut-kw-done)",
          opacity: ptOn(p) ? "1" : "0.1",
          class: "naut-ov-pt hit",
          "data-tip": `${d.date}  ${hm(p.t)} ${isMain ? t("overview.tip_done_main") : t("overview.tip_done")}\n${p.l}`,
        }, slotG, doc);
      }
    } else {
      const v = metricVal(d);
      if (v > 0) {
        const p = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k) + 0.0008, frac(k + 1) - 0.0008);
        if (p) {
          svgEl("path", {
            d: p,
            fill: "none",
            stroke: heatCol,
            "stroke-width": String(CYC_TRACK - 6),
            opacity: (0.15 + 0.85 * Math.sqrt(v / vmax)).toFixed(2),
          }, slotG, doc);
        }
      }
      if (showAi && state.filter !== "ai" && d.aiMin > 0) {
        const ap = cycleSpiralPath(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k), frac(k + 1), -CYC_TRACK / 2 - 5);
        if (ap) {
          svgEl("path", {
            d: ap,
            fill: "none",
            stroke: "var(--naut-ai)",
            "stroke-width": "3",
            opacity: (0.2 + 0.8 * Math.min(1, d.aiMin / 600)).toFixed(2),
          }, slotG, doc);
        }
      }
      if (d.mainDone && (state.filter === "all" || state.filter === "main")) {
        const [x, y] = cycleSpiralPoint(CYC_C, CYC_C, CYC_R0, CYC_R1, frac(k + 0.5));
        svgEl("circle", {
          cx: f1(x),
          cy: f1(y),
          r: "3.4",
          fill: OVERVIEW_KIND_MAP.main.color,
          class: "naut-ov-pt",
        }, slotG, doc);
      }
    }

    const anomalies = state.anomalies || new Map();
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
