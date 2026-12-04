import { t } from "../../i18n/index.js";
import { computeRhythmGravity } from "../../core/overview.js";
import { svgEl } from "../dom-helpers.js";

const GRAVITY_R = 35;
const GRAVITY_MAX_OFF = 22;
const f1 = (n) => n.toFixed(1);

/**
 * Render the centered reference circle, rhythm gravity ring(s), needle, and readout in the dial core.
 */
export function renderDialGravity(baseLayer, { hist, aiHist = null, state, mini = false, doc, dialC, hm }) {
  const primary = computeRhythmGravity(hist);
  const ai = aiHist ? computeRhythmGravity(aiHist) : null;
  if (!primary && !ai) return;

  svgEl("circle", { cx: dialC, cy: dialC, r: f1(GRAVITY_R), class: "naut-ov-gravity-ref" }, baseLayer, doc);

  const drawRing = (g, kind, isSecondaryAi) => {
    const isAiVisual = isSecondaryAi || state.filter === "ai";
    const off = Math.sqrt(g.concentration) * GRAVITY_MAX_OFF;
    const cos = Math.cos(g.angle);
    const sin = Math.sin(g.angle);
    const gx = dialC + cos * off;
    const gy = dialC + sin * off;
    const pct = Math.round(g.concentration * 100);
    const hasDir = g.concentration >= 0.05;
    const tip = isSecondaryAi
      ? (hasDir ? t("overview.tip_gravity_ai_tpl", { v0: hm(g.meanMin), v1: pct }) : t("overview.tip_gravity_ai_even_tpl", { v0: pct }))
      : (hasDir ? t("overview.tip_gravity_tpl", { v0: hm(g.meanMin), v1: pct }) : t("overview.tip_gravity_even_tpl", { v0: pct }));

    const gEl = svgEl("g", {
      class:
        "naut-ov-gravity-g" +
        (isAiVisual ? " is-ai" : "") +
        (isSecondaryAi ? " is-secondary" : "") +
        (state.activeGravity === kind ? " is-active" : ""),
    }, baseLayer, doc);
    gEl.dataset.gravityKind = kind;
    gEl.dataset.meanMin = String(g.meanMin);
    gEl.dataset.conc = g.concentration.toFixed(3);

    svgEl("circle", { cx: f1(gx), cy: f1(gy), r: f1(GRAVITY_R), class: "naut-ov-gravity-ring" }, gEl, doc);
    svgEl("circle", { cx: f1(gx), cy: f1(gy), r: f1(GRAVITY_R), class: "naut-ov-gravity-hit hit", "data-tip": tip }, gEl, doc);

    if (hasDir) {
      const ax = gx + GRAVITY_R * cos;
      const ay = gy + GRAVITY_R * sin;
      const needleLen = mini ? 3.5 : 5.5;
      svgEl("line", {
        x1: f1(ax),
        y1: f1(ay),
        x2: f1(gx + (GRAVITY_R + needleLen) * cos),
        y2: f1(gy + (GRAVITY_R + needleLen) * sin),
        class: "naut-ov-gravity-needle hit",
        "data-tip": tip,
      }, gEl, doc);
      svgEl("circle", {
        cx: f1(ax),
        cy: f1(ay),
        r: mini ? "1.8" : "2.3",
        class: "naut-ov-gravity-dot hit",
        "data-tip": tip,
      }, gEl, doc);
    }
    return tip;
  };

  if (ai) drawRing(ai, "ai", true);
  const primaryTip = primary ? drawRing(primary, "primary", false) : "";

  if (!mini && primary) {
    const pct = Math.round(primary.concentration * 100);
    const lbl = svgEl("text", {
      x: dialC,
      y: dialC + 11,
      class: "naut-ov-gravity-lbl hit" + (state.filter === "ai" ? " is-ai" : ""),
      "data-tip": primaryTip,
    }, baseLayer, doc);
    lbl.dataset.gravityKind = "primary";
    lbl.textContent = primary.concentration >= 0.05 ? `◎ ${hm(primary.meanMin)} · ${pct}%` : `◎ ${pct}%`;
    if (state.win) lbl.style.display = "none";
  }
}

/**
 * Sync locked gravity ring, reference circle, readout, and inner half-hour petals.
 */
export function syncDialGravityHighlight(svg, activeKind, hoverKind = null) {
  for (const el of svg.querySelectorAll(".naut-ov-gravity-g")) {
    el.classList.toggle("is-active", el.dataset.gravityKind === activeKind);
  }
  const eff = hoverKind || activeKind || null;
  svg.querySelector(".naut-ov-gravity-ref")?.classList.toggle("is-lit", Boolean(eff));
  svg.querySelector(".naut-ov-gravity-lbl")?.classList.toggle("is-lit", eff === "primary");

  const petals = [...svg.querySelectorAll(".naut-ov-petal")];
  for (const p of petals) p.classList.remove("is-grav-lit", "is-grav-dim", "is-grav-ai");
  if (!eff) return;

  const gEl = svg.querySelector(`.naut-ov-gravity-g[data-gravity-kind="${eff}"]`);
  if (!gEl) return;
  const meanMin = Number(gEl.dataset.meanMin);
  const conc = Number(gEl.dataset.conc);
  const isAiRing = gEl.classList.contains("is-ai");

  if (conc < 0.05) {
    for (const p of petals) {
      p.classList.add("is-grav-lit");
      if (isAiRing) p.classList.add("is-grav-ai");
    }
    return;
  }

  const inCore = (p) => {
    const b = Number(p.dataset?.bin);
    if (!Number.isFinite(b)) return false;
    const mid = b * 30 + 15;
    const d = Math.abs(mid - meanMin);
    return Math.min(d, 1440 - d) <= 240;
  };
  let litSet = new Set(petals.filter((p) => inCore(p) && (eff !== "ai" || p.dataset.ai === "1")));
  if (!litSet.size && eff === "ai") litSet = new Set(petals.filter(inCore));
  for (const p of petals) {
    if (litSet.has(p)) {
      p.classList.add("is-grav-lit");
      if (isAiRing) p.classList.add("is-grav-ai");
    } else {
      p.classList.add("is-grav-dim");
    }
  }
}

/**
 * Hide the core gravity readout when the interactive time-window label occupies the center.
 */
export function syncDialGravityWin(svg, hasWin) {
  const lbl = svg?.querySelector?.(".naut-ov-gravity-lbl");
  if (lbl) lbl.style.display = hasWin ? "none" : "";
}

/**
 * Update existing center gravity rings, needles, and readout in place during dial playback.
 */
export function updateDialGravity(svg, { primary, ai = null, dialC = 320, hm, mini = false, hasWin = false }) {
  if (!svg) return;
  const needleLen = mini ? 3.5 : 5.5;
  const syncKind = (kind, g) => {
    const gEl = svg.querySelector(`.naut-ov-gravity-g[data-gravity-kind="${kind}"]`);
    if (!gEl) return;
    if (!g) {
      gEl.style.display = "none";
      return;
    }
    gEl.style.display = "";
    const off = Math.sqrt(g.concentration) * GRAVITY_MAX_OFF;
    const cos = Math.cos(g.angle);
    const sin = Math.sin(g.angle);
    const gx = dialC + cos * off;
    const gy = dialC + sin * off;
    const hasDir = g.concentration >= 0.05;
    gEl.dataset.meanMin = String(g.meanMin);
    gEl.dataset.conc = g.concentration.toFixed(3);
    for (const c of gEl.querySelectorAll(".naut-ov-gravity-ring, .naut-ov-gravity-hit")) {
      c.setAttribute("cx", f1(gx));
      c.setAttribute("cy", f1(gy));
    }
    const needle = gEl.querySelector(".naut-ov-gravity-needle");
    const dot = gEl.querySelector(".naut-ov-gravity-dot");
    const ax = gx + GRAVITY_R * cos;
    const ay = gy + GRAVITY_R * sin;
    if (needle) {
      if (hasDir) {
        needle.style.display = "";
        needle.setAttribute("x1", f1(ax));
        needle.setAttribute("y1", f1(ay));
        needle.setAttribute("x2", f1(gx + (GRAVITY_R + needleLen) * cos));
        needle.setAttribute("y2", f1(gy + (GRAVITY_R + needleLen) * sin));
      } else {
        needle.style.display = "none";
      }
    }
    if (dot) {
      if (hasDir) {
        dot.style.display = "";
        dot.setAttribute("cx", f1(ax));
        dot.setAttribute("cy", f1(ay));
      } else {
        dot.style.display = "none";
      }
    }
  };
  syncKind("primary", primary);
  syncKind("ai", ai);

  const lbl = svg.querySelector(".naut-ov-gravity-lbl");
  if (lbl) {
    if (!primary || hasWin) {
      lbl.style.display = "none";
    } else {
      lbl.style.display = "";
      const pct = Math.round(primary.concentration * 100);
      lbl.textContent = primary.concentration >= 0.05 ? `◎ ${hm(primary.meanMin)} · ${pct}%` : `◎ ${pct}%`;
    }
  }
}
