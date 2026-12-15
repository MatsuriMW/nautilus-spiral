import { t } from "../../i18n/index.js";
import { FOCUS_LEFT_X, FOCUS_RIGHT_X, FOCUS_SPAN_MIN } from "../../core/focus-now.js";
import { fallbackSpiralMeasure, truncateSpiralText } from "../../core/spiral-math.js";
import { bindAgentArcHover, createHoverController, showTaskSessionsHoverCard } from "../agent-hover-card.js";
import { format25dMomentSub } from "../canvas-25d-primitives.js";
import { bindContextMenu, ensureSpiralDefs, svgEl } from "../dom-helpers.js";
import { bindInteractiveItemEvents } from "../item-interactions.js";
import { resolveToneAttr, toneAttrFromClass } from "../theme-tokens.js";

function fitSvgTextFallback(el, text, maxPx, kind = "title") {
  const s = String(text ?? "");
  if (!s || !(maxPx > 0)) {
    el.textContent = s;
    return;
  }
  el.textContent = truncateSpiralText(s, maxPx, (cand) => fallbackSpiralMeasure(cand, kind));
}

function fitSvgTextExact(el, text, maxPx, kind = "title") {
  const s = String(text ?? "");
  if (!s || !(maxPx > 0)) {
    el.textContent = s;
    return;
  }
  if (typeof el.getComputedTextLength === "function") {
    el.textContent = s;
    const fullW = el.getComputedTextLength();
    if (fullW > 0) {
      if (fullW <= maxPx) return;
      el.textContent = truncateSpiralText(s, maxPx, (cand) => {
        el.textContent = cand;
        return el.getComputedTextLength();
      });
      return;
    }
  }
  fitSvgTextFallback(el, s, maxPx, kind);
}

/**
 * Render the immersive 1-hour / task-scale Focus horizontal unrolled scroll timeline (2D or subtle 2.5D relief).
 */
export function renderFocusNowSection({
  root,
  focusModel,
  view,
  plugin,
  file,
  date,
  dayKey,
  bounds,
  items,
  autoKeys,
  pStep,
  journalLines,
  now,
  dayRel,
  agentDeck,
  deckBindings,
  aiName,
  link,
  deferTextMeasure = false,
}) {
  const headlineEl = root.createDiv({ cls: "naut-focus-headline" });
  if (focusModel.mode === "task") {
    const backBtn = headlineEl.createEl("button", {
      cls: "naut-focus-back-btn",
      text: t("spiral.focus_back_spiral"),
      attr: { type: "button" },
    });
    backBtn.onclick = () => view.exitFocus?.();
  }
  const hl = focusModel.headline;
  const hlTone = toneAttrFromClass(hl.toneCls || "is-task");
  const hlDot = headlineEl.createSpan({
    cls: `naut-focus-hl-dot ${hl.toneCls || "is-task"}`,
    ...(hlTone ? { attr: { "data-naut-tone": hlTone } } : {}),
  });
  if (hl.color) hlDot.style.setProperty("--naut-tone", hl.color);
  const hlText = headlineEl.createSpan({ cls: "naut-focus-hl-text", text: hl.text });
  if (hl.item) {
    hlText.classList.add("is-clickable");
    hlText.onclick = () => plugin.openItem(file, hl.item);
  }
  if (hl.badge) headlineEl.createSpan({ cls: "naut-focus-hl-badge", text: hl.badge });
  headlineEl.createSpan({ cls: "naut-focus-hl-win", text: focusModel.windowLabel });

  const hover = root.createDiv({ cls: "naut-hover" });
  const stage = root.createDiv({ cls: "naut-svg-stage naut-focus-stage" });
  const vb = focusModel.viewBox;
  const svg = svgEl("svg", {
    viewBox: `${vb.x} ${vb.y} ${vb.w} ${vb.h}`,
    "data-naut-export-pro": "1",
    class: "naut-svg naut-focus-svg" + (focusModel.depth25d ? " is-25d" : ""),
  }, stage);
  stage.addEventListener("click", (e) => {
    if (e.target?.closest?.(".naut-focus-slot, .naut-focus-bar, .naut-focus-card")) plugin?.sound?.("tick");
  });

  const hoverController = createHoverController({ root, hover, getSvg: () => svg, view });
  const { hov } = hoverController;

  const leftX = focusModel.leftX ?? FOCUS_LEFT_X;
  const rightX = focusModel.rightX ?? FOCUS_RIGHT_X;
  const winSpan = focusModel.winSpan || FOCUS_SPAN_MIN;
  const pointerMinute = (ev, min, max, fallback) => {
    const rect = svg.getBoundingClientRect?.();
    if (!rect || !rect.width) return fallback;
    const svgX = ((ev.clientX - rect.left) / rect.width) * vb.w;
    const frac = Math.max(0, Math.min(1, (svgX - leftX) / Math.max(1, rightX - leftX)));
    const raw = focusModel.winStart + frac * winSpan;
    const snapped = Math.round(raw / 5) * 5;
    return Math.max(min, Math.min(max, snapped));
  };

  const { hatchId, agGradId } = ensureSpiralDefs(svg, {
    prefix: "naut-focus",
    hatch: true,
    antigravity: focusModel.hasAntigravity ? { x1: leftX, y1: 0, x2: rightX, y2: 0 } : null,
  });

  // 1. Horizontal axis baseline, vertical gridlines & time labels
  const axisG = svgEl("g", { class: "naut-focus-axis-g" }, svg);
  const gridTopY = focusModel.depth25d ? 46 : (focusModel.trackTopY - 8);
  svgEl("line", {
    x1: leftX, y1: focusModel.axisY, x2: rightX, y2: focusModel.axisY,
    class: "naut-focus-axis-base",
  }, axisG);
  for (const tk of focusModel.minorTicks) {
    svgEl("line", { x1: tk.x, y1: focusModel.axisY - 3, x2: tk.x, y2: focusModel.axisY, class: "naut-focus-tick" }, axisG);
  }
  for (const tk of focusModel.majorTicks) {
    svgEl("line", {
      x1: tk.x, y1: gridTopY, x2: tk.x, y2: focusModel.axisY,
      class: "naut-focus-grid-line" + (tk.isHour ? " is-hour" : ""),
    }, axisG);
    svgEl("line", {
      x1: tk.x, y1: focusModel.axisY, x2: tk.x, y2: focusModel.axisY + 4,
      class: "naut-focus-tick",
    }, axisG);
    svgEl("text", {
      x: tk.x, y: focusModel.axisLabelY,
      class: "naut-focus-axis-lbl" + (tk.isHour ? " is-hour" : ""),
    }, axisG).textContent = tk.label;
  }

  // 2. Scroll base track, off-hours, past gaps & future free slots
  const baseG = svgEl("g", { class: "naut-focus-base-g" }, svg);
  const tr = focusModel.track;
  if (tr.poly) {
    svgEl("path", { d: tr.poly, class: "naut-focus-track" }, baseG);
  } else {
    svgEl("rect", { x: tr.x, y: tr.y, width: tr.w, height: tr.h, rx: 3, class: "naut-focus-track" }, baseG);
  }

  const shapeEl = (item, attrs) => (item.poly
    ? svgEl("path", { d: item.poly, ...attrs }, baseG)
    : svgEl("rect", { x: item.x, y: item.y, width: item.w, height: item.h, ...attrs }, baseG));

  for (const off of focusModel.offStrips) {
    shapeEl(off, { ...(off.poly ? {} : { rx: 2 }), class: "naut-focus-off" });
  }
  for (const g of focusModel.gaps) {
    const el = shapeEl(g, { class: "naut-focus-gap", fill: `url(#${hatchId})` });
    hov(el, g.hoverTime, g.hoverText);
    bindContextMenu(el, (e) => {
      view.openEmptyBlockMenu(e, file, dayKey, {
        kind: "gap", start: g.start, end: g.end, isNow: false,
        clickedMin: pointerMinute(e, g.start, g.end, g.start),
        date, dayRel, bounds, now,
      });
    });
  }
  for (const sl of focusModel.slots) {
    const el = shapeEl(sl, { class: "naut-focus-slot" + (sl.isNow ? " is-now" : "") });
    hov(el, sl.hoverTime, sl.hoverText);
    bindContextMenu(el, (e) => {
      view.openEmptyBlockMenu(e, file, dayKey, {
        kind: "slot", start: sl.start, end: sl.end, isNow: sl.isNow,
        clickedMin: pointerMinute(e, sl.start, sl.end, sl.start),
        date, dayRel, bounds, now,
      });
    });
  }
  if (focusModel.spotlight) {
    const sp = focusModel.spotlight;
    const spTone = toneAttrFromClass(sp.toneCls || "is-task");
    const spEl = svgEl("rect", {
      x: sp.x0, y: sp.y, width: Math.max(4, sp.x1 - sp.x0), height: 2.2, rx: 1.1,
      class: `naut-focus-spotlight ${sp.toneCls || "is-task"}`,
      ...(spTone ? { "data-naut-tone": spTone } : {}),
    }, baseG);
    if (sp.color) spEl.style.setProperty("--naut-tone", sp.color);
  }

  // 3. `now` vertical cursor line + top pill when `now` falls inside the focused window
  const nm = focusModel.nowMarker;
  if (nm) {
    const nowLineG = svgEl("g", { class: "naut-focus-now-line-g" }, svg);
    svgEl("line", { x1: nm.x, y1: nm.lineTopY, x2: nm.x, y2: nm.lineBotY, class: "naut-focus-now-line" }, nowLineG);
    svgEl("rect", { x: nm.pillX, y: nm.pillY, width: nm.pillW, height: nm.pillH, rx: 4, class: "naut-focus-now-pill" }, nowLineG);
    svgEl("text", { x: nm.pillX + nm.pillW / 2, y: nm.pillY + nm.pillH / 2, class: "naut-focus-now-text" }, nowLineG).textContent = nm.clockText;
  }

  // 4. Horizontal Pomodoro companion rail (under track base)
  const pomoG = svgEl("g", { class: "naut-focus-pomo-g" }, svg);
  const fatLine = (d, vis) => {
    const hit = svgEl("path", { d, class: "naut-hit" }, pomoG);
    hit.addEventListener("mouseenter", () => vis.classList.add("is-hot"));
    hit.addEventListener("mouseleave", () => vis.classList.remove("is-hot"));
    return hit;
  };
  for (const ph of focusModel.pomoHistory) {
    const d = `M ${ph.x0} ${ph.y} L ${ph.x1} ${ph.y}`;
    const vis = svgEl("path", { d, class: "naut-pomo-hist" }, pomoG);
    hov(fatLine(d, vis), ph.hoverTime, ph.hoverText);
  }
  const pa = focusModel.pomoActive;
  if (pa) {
    const bindPomo = (el, clickable = false) => {
      if (clickable) el.classList.add("is-clickable");
      bindContextMenu(el, (e) => view.openActivePomoMenu(e));
      el.addEventListener("click", (e) => {
        const cur = plugin.settings.pomodoro?.active;
        if (!cur) return;
        if (cur.task) plugin.openPomodoroTask(cur.task);
        else view.openActivePomoMenu(e);
      });
    };
    if (pa.elapsed) {
      const d = `M ${pa.elapsed.x0} ${pa.y} L ${pa.elapsed.x1} ${pa.y}`;
      const vis = svgEl("path", { d, class: "naut-pomo-elapsed" }, pomoG);
      bindPomo(hov(fatLine(d, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.reserved) {
      const d = `M ${pa.reserved.x0} ${pa.y} L ${pa.reserved.x1} ${pa.y}`;
      const vis = svgEl("path", { d, class: "naut-pomo-plan" }, pomoG);
      bindPomo(hov(fatLine(d, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.nowX != null) {
      svgEl("circle", { cx: pa.nowX, cy: pa.y, r: 2.5, class: "naut-pomo-now-halo" }, pomoG);
      svgEl("circle", { cx: pa.nowX, cy: pa.y, r: 2.2, class: "naut-pomo-now-dot" }, pomoG);
    }
    if (pa.endX != null) {
      const dot = svgEl("circle", { cx: pa.endX, cy: pa.y, r: 2.8, class: "naut-pomo-end-dot" }, pomoG);
      hov(dot, pa.hoverTime, pa.title, pa.sub);
      bindPomo(dot, false);
    }
  }

  // 5. Horizontal AI Agent companion rails (under Pomodoro rail)
  const aiG = svgEl("g", { class: "naut-focus-ai-g" }, svg);
  for (const ar of focusModel.agentRails) {
    const d = `M ${ar.x0} ${ar.y} L ${ar.x1} ${ar.y}`;
    const cls = "naut-ai"
      + (ar.knownAgent ? ` naut-by-${ar.agentKey}` : "")
      + (ar.isLive ? " is-live" : "")
      + (ar.isDim ? " is-focus-dim" : "");
    const attrs = { d, class: cls };
    if (ar.useAntigravityGradient && agGradId) attrs.stroke = `url(#${agGradId})`;
    else if (!ar.knownAgent && ar.agentColor) attrs.style = `stroke:${ar.agentColor}`;
    const vis = svgEl("path", attrs, aiG);
    if (ar.isLive && ar.headX != null) {
      const dotCls = ar.knownAgent ? ` naut-by-${ar.agentKey}` : "";
      const dotStyle = !ar.knownAgent && ar.agentColor ? `--naut-ai:${ar.agentColor}` : "";
      svgEl("circle", { cx: ar.headX, cy: ar.y, r: 4, class: `naut-ai-live-halo${dotCls}`, ...(dotStyle ? { style: dotStyle } : {}) }, aiG);
      svgEl("circle", { cx: ar.headX, cy: ar.y, r: 2.1, class: `naut-ai-live-dot${dotCls}`, ...(dotStyle ? { style: dotStyle } : {}) }, aiG);
    }
    const hit = svgEl("path", { d, class: "naut-hit is-clickable" }, aiG);
    hit.addEventListener("mouseenter", () => vis.classList.add("is-hot"));
    hit.addEventListener("mouseleave", () => vis.classList.remove("is-hot"));
    bindAgentArcHover({
      hit, vis, arcData: ar, view, plugin, hover, hoverController,
      file, items, journalLines, dayKey, dayRel, playing: false, agentDeck, deckBindings, aiName,
    });
  }

  // 6. Main segments (2D horizontal lane-split bars OR 2.5D upward undulating workload terrain)
  const segsG = svgEl("g", { class: "naut-focus-segs-g" }, svg);
  const segSessionsCache = new Map();
  const getSessions = (item) => {
    if (!item) return [];
    if (!segSessionsCache.has(item)) segSessionsCache.set(item, view.resolveTaskSessions?.(item) || []);
    return segSessionsCache.get(item);
  };
  const bindSegActions = (target, seg) => {
    bindInteractiveItemEvents({
      target, item: seg.item, header: seg.menuHeader, view, plugin, file, dayKey, autoKeys, pStep, journalLines,
    });
    const sessions = getSessions(seg.item);
    if (sessions.length) {
      target.addEventListener("dblclick", (e) => {
        e.preventDefault();
        e.stopPropagation();
        showTaskSessionsHoverCard({
          hover, hoverController, view, plugin, file, item: seg.item,
          sessions, dayRel, playing: false, agentDeck,
        });
      });
    }
    link(seg.item, target);
  };

  for (const seg of focusModel.segments) {
    if (focusModel.depth25d) {
      const gCls = `naut-seg-3d ${seg.cls} ${seg.toneCls || ""}`
        + (seg.extruded ? " is-extruded" : " is-flat")
        + (seg.worked ? " is-worked" : "")
        + (seg.done ? " is-done" : "")
        + (seg.isDim ? " is-focus-dim" : "");
      const gTone = toneAttrFromClass(seg.toneCls) || resolveToneAttr(seg.cls, { allowDoneTone: true });
      const g = svgEl("g", {
        class: gCls,
        ...(gTone ? { "data-naut-tone": gTone } : {}),
      }, segsG);
      if (seg.calColor) g.style.setProperty("--naut-tone", seg.calColor);

      if (seg.flatSlab) {
        const fl = seg.flatSlab.poly
          ? svgEl("path", { d: seg.flatSlab.poly, class: "naut-3d-flat" }, g)
          : svgEl("rect", { x: seg.flatSlab.x, y: seg.flatSlab.y, width: seg.flatSlab.w, height: seg.flatSlab.h, rx: 2, class: "naut-3d-flat" }, g);
        hov(fl, seg.hoverTime, seg.hoverText, seg.hoverSub);
      }
      for (const sl of seg.slices || []) {
        const sg = svgEl("g", {}, g);
        if (sl.wallFront) svgEl("path", { d: sl.wallFront, class: "naut-3d-wall-out" }, sg);
        if (sl.cap) svgEl("path", { d: sl.cap, class: "naut-3d-wall-cap" }, sg);
        svgEl("path", { d: sl.top, class: "naut-3d-top" }, sg);
        if (sl.ridge) svgEl("path", { d: sl.ridge, class: "naut-3d-ridge" }, sg);
        if (sl.ridgeBack) svgEl("path", { d: sl.ridgeBack, class: "naut-3d-ridge-back" }, sg);
        hov(sg, seg.hoverTime, seg.hoverText, format25dMomentSub(sl.moment, seg.hoverSub));
      }
      bindSegActions(g, seg);
    } else {
      const barTone = toneAttrFromClass(seg.toneCls) || resolveToneAttr(seg.cls, { allowDoneTone: false });
      const bar = svgEl("rect", {
        x: seg.x, y: seg.y, width: seg.w, height: seg.h, rx: 2.5,
        class: `naut-focus-bar ${seg.cls} ${seg.toneCls || ""}`
          + (seg.worked ? " is-worked" : "")
          + (seg.done ? " is-done" : "")
          + (seg.isDim ? " is-focus-dim" : ""),
        ...(barTone ? { "data-naut-tone": barTone } : {}),
      }, segsG);
      if (seg.calColor) bar.style.fill = seg.calColor;
      hov(bar, seg.hoverTime, seg.hoverText, seg.hoverSub);
      bindSegActions(bar, seg);
    }
  }

  // 7. Elevated `now` stem + ridge dot above the scroll terrain
  if (nm) {
    const nowG = svgEl("g", { class: "naut-focus-now-g" }, svg);
    if (focusModel.depth25d && nm.zNow > 0) {
      svgEl("line", { x1: nm.baseX, y1: nm.baseY, x2: nm.topX, y2: nm.topY, class: "naut-now-stem" }, nowG);
    }
    svgEl("circle", { cx: nm.topX, cy: nm.topY, r: 3.5, class: "naut-now-halo" }, nowG);
    svgEl("circle", { cx: nm.topX, cy: nm.topY, r: 3.5, class: "naut-now-dot" }, nowG);
  }

  // 8. Full-width readable task cards stacked below the horizontal axis
  const cardsG = svgEl("g", { class: "naut-focus-cards-g" }, svg);
  const pendingTextFits = [];
  const fitCardText = (el, text, maxPx, kind) => {
    fitSvgTextFallback(el, text, maxPx, kind);
    pendingTextFits.push([el, text, maxPx, kind]);
  };
  for (const card of focusModel.cards) {
    const cardTone = toneAttrFromClass(card.toneCls);
    const cg = svgEl("g", {
      class: `naut-focus-card naut-label-item ${card.toneCls}${card.isHero ? " is-hero" : ""}${card.isContext ? " is-context" : ""}${card.isCurrent ? " is-current" : ""}${card.isPast ? " is-past" : ""}${card.done ? " is-done" : ""}`,
      ...(cardTone ? { "data-naut-tone": cardTone } : {}),
    }, cardsG);
    if (card.color) cg.style.setProperty("--naut-tone", card.color);

    const body = svgEl("g", { class: "naut-focus-card-body" }, cg);
    svgEl("rect", {
      x: card.cardX, y: card.cardY, width: card.cardW, height: card.cardH,
      rx: 5, class: "naut-focus-card-bg",
    }, body);
    svgEl("rect", {
      x: card.spanX0, y: card.cardY + 0.5, width: Math.max(8, card.spanX1 - card.spanX0), height: 2,
      rx: 1, class: "naut-focus-card-span",
    }, body);
    svgEl("rect", {
      x: card.cardX, y: card.cardY + 3, width: 2.5, height: Math.max(8, card.cardH - 6),
      rx: 1.25, class: "naut-label-bar",
    }, body);

    const metaParts = [card.clippedTopText, card.clippedBotText].filter(Boolean);
    const metaStr = metaParts.length ? metaParts.join(" · ") : (card.timeText || "");
    const hasMeta = card.cardH >= 28 && Boolean(metaStr);
    const titleY = hasMeta ? card.cardY + (card.isHero ? 13 : 12) : card.cardY + card.cardH / 2;

    const titleEl = svgEl("text", {
      x: card.cardX + 8, y: titleY,
      class: "naut-label-text",
      "dominant-baseline": "central",
    }, body);
    fitCardText(titleEl, card.title, card.titleMaxW || (card.cardW - 64), "title");

    svgEl("text", {
      x: card.cardX + card.cardW - 7, y: titleY,
      class: "naut-focus-card-badge",
      "text-anchor": "end",
      "dominant-baseline": "central",
    }, body).textContent = card.badgeText;

    if (hasMeta) {
      const metaEl = svgEl("text", {
        x: card.cardX + 8, y: card.cardY + (card.isHero ? 26.5 : 24.5),
        class: "naut-focus-card-meta",
        "dominant-baseline": "central",
      }, body);
      fitCardText(metaEl, metaStr, card.metaMaxW || (card.cardW - 18), "meta");
    }

    if (card.goalText && card.cardH >= 44) {
      const goalEl = svgEl("text", {
        x: card.cardX + 8, y: card.cardY + 39,
        class: "naut-focus-card-goal",
        "dominant-baseline": "central",
      }, body);
      fitCardText(goalEl, card.goalText, card.metaMaxW || (card.cardW - 18), "meta");
    }

    if (card.progress > 0 && card.progress < 1) {
      const pw = Math.max(16, card.cardW - 15);
      svgEl("rect", {
        x: card.cardX + 8, y: card.cardY + card.cardH - 3.2, width: pw, height: 1.8, rx: 0.9,
        class: "naut-focus-prog-track",
      }, body);
      svgEl("rect", {
        x: card.cardX + 8, y: card.cardY + card.cardH - 3.2, width: +(pw * card.progress).toFixed(1), height: 1.8, rx: 0.9,
        class: "naut-focus-prog-fill",
      }, body);
    }

    const fullTip = [card.title, metaStr, card.goalText].filter(Boolean).join("\n");
    if (fullTip) svgEl("title", {}, cg).textContent = fullTip;

    hov(cg, card.hoverTime, card.hoverText, card.hoverSub);
    if (card.isAiCard && card.session) {
      cg.addEventListener("click", () => {
        const deck = plugin?.agentDeck?.();
        if (typeof deck?.openConversation === "function") plugin.openAgentConversation(card.session);
        else plugin.openAgentSession(card.session.sid, card.session.agent, card.session);
      });
    } else if (card.item) {
      bindInteractiveItemEvents({
        target: cg, item: card.item, header: card.menuHeader, view, plugin, file, dayKey, autoKeys, pStep, journalLines,
      });
      link(card.item, cg);
    }
  }

  const refineText = () => {
    for (const [el, text, maxPx, kind] of pendingTextFits) fitSvgTextExact(el, text, maxPx, kind);
    pendingTextFits.length = 0;
  };
  if (!deferTextMeasure) refineText();

  return { stage, svg, refineText };
}

export function renderFocusRestToggle({ root, open, restCount, onToggle }) {
  const restBtn = root.createEl("button", {
    cls: "naut-focus-more-btn" + (open ? " is-open" : ""),
    text: open ? `${t("spiral.focus_hide_rest")} ▾` : `${t("spiral.focus_show_rest_tpl", { v0: restCount })} ▸`,
    attr: { type: "button" },
  });
  restBtn.onclick = onToggle;
  return restBtn;
}
