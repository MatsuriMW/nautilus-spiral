import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import { getHooks } from "../../core/hooks.js";
import { AI_PROJ_OTHER_KEY } from "../../core/overview.js";
import { splitList } from "../../core/path-utils.js";
import { dur, pad } from "../../core/time.js";
import { svgEl } from "../dom-helpers.js";
import {
  createChartExportButton,
  drawCanvasRedactedText,
  exportCanvasChart,
  exportSvgChart,
  openChartExportMenu,
  readChartThemePalette,
} from "../chart-export.js";
import { parseSvgViewBox, prepareExportSvgClone, resolveExportRedactSetting } from "../spiral/export-image.js";

function slugKey(data) {
  return String(data?.label || data?.mode || "period")
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "period";
}

function attachCardHeader(card, title, { doc, onExport, actionBtn } = {}) {
  const h = card.createDiv({ cls: "naut-rev-card-h naut-rev-card-h-row" });
  h.createSpan({ cls: "naut-rev-card-title", text: title });
  if (actionBtn || typeof onExport === "function") {
    const acts = h.createDiv({ cls: "naut-rev-card-acts" });
    if (actionBtn) {
      const btn = acts.createEl("button", {
        cls: "naut-ov-mini-btn",
        text: actionBtn.label,
        attr: { type: "button" },
      });
      btn.onclick = actionBtn.onClick;
    }
    if (typeof onExport === "function") {
      createChartExportButton(acts, {
        doc,
        title: t("chart.export_tip"),
        onClick: onExport,
      });
    }
  }
  return h;
}

function resolveBudgetParts(cfg, tb, includeUnrecorded) {
  const extraRowsHook = getHooks().extraReviewBudgetRows;
  const extraBudget = typeof extraRowsHook === "function" ? extraRowsHook() : [];
  return [
    { key: "mainline", label: t("config.mainline"), color: "var(--naut-main)" },
    { key: "tasks", label: t("review.tasks"), color: "var(--naut-task)" },
    { key: "events", label: t("review.events"), color: "var(--naut-event)" },
    { key: "aiWall", label: t("review.agents"), color: "var(--naut-ai-claude)" },
    ...extraBudget,
    ...(cfg.trackGames || tb.games > 0 ? [{ key: "games", label: t("review.gaming"), color: "var(--naut-game)" }] : []),
    ...(includeUnrecorded ? [{ key: "unrecorded", label: t("review.unrecorded"), color: "var(--background-modifier-border)" }] : []),
  ];
}

function collapseProjectsTop6(projects) {
  const named = (projects || []).filter((p) => p.key !== AI_PROJ_OTHER_KEY);
  const tailOther = (projects || []).find((p) => p.key === AI_PROJ_OTHER_KEY);
  if (named.length <= 6 && !tailOther) return named;
  const top = named.slice(0, 6);
  const rest = [...named.slice(6), ...(tailOther ? [tailOther] : [])];
  if (!rest.length) return top;
  const agg = {
    key: AI_PROJ_OTHER_KEY,
    name: t("overview.ai_proj_other_tpl", { v0: rest.length }),
    agentMin: 0,
    tokens: 0,
    sessions: 0,
    turns: 0,
    mainlineMin: 0,
    plannedMin: 0,
    journaledAiMin: 0,
    unlinkedMin: 0,
  };
  for (const r of rest) {
    agg.agentMin += r.agentMin || 0;
    agg.tokens += r.tokens || 0;
    agg.sessions += r.sessions || 0;
    agg.turns += r.turns || 0;
    agg.mainlineMin += r.mainlineMin || 0;
    agg.plannedMin += r.plannedMin || 0;
    agg.journaledAiMin += r.journaledAiMin || 0;
    agg.unlinkedMin += r.unlinkedMin || 0;
  }
  return agg.agentMin > 0 || agg.tokens > 0 ? [...top, agg] : top;
}

function bindSvgExportButton(headEl, { doc, hostEl, svg, plugin, title, subtitle, filename }) {
  createChartExportButton(headEl, {
    doc,
    title: t("chart.export_tip"),
    onClick: (ev, btn) => openChartExportMenu({
      event: ev,
      targetEl: btn,
      onCopy: () => exportSvgChart({ svg, hostEl, doc, plugin, title, subtitle, filename, mode: "copy" }),
      onSave: () => exportSvgChart({ svg, hostEl, doc, plugin, title, subtitle, filename, mode: "save" }),
    }),
  });
}

function drawProjectAlignmentCanvas(ctx, { width, height, pal, shouldRedact, customNames, spec }) {
  const segCols = { mainlineMin: pal.main, plannedMin: pal.task, journaledAiMin: pal.ai, unlinkedMin: pal.faint };
  if (spec.isAiHero) {
    const rows = spec.rows || [];
    const maxMin = Math.max(15, ...rows.map((r) => r.agentMin || 0));
    const hasManualPlan = spec.hasManualPlan ?? rows.some((r) => (r.mainlineMin || 0) + (r.plannedMin || 0) > 0);
    const totalProjMin = spec.totalProjMin || rows.reduce((s, r) => s + (r.agentMin || 0), 0) || 1;
    const rowH = Math.min(34, Math.max(24, (height - 16) / Math.max(1, rows.length)));
    const labelW = 132, statsW = 148, barW = Math.max(80, width - labelW - statsW - 14);
    ctx.textBaseline = "middle";
    rows.forEach((p, idx) => {
      const y = 6 + idx * rowH;
      ctx.font = `600 12px ${pal.fontFam}`;
      ctx.textAlign = "left";
      drawCanvasRedactedText(ctx, p.name, { x: 2, y: y + 12, maxWidth: labelW - 10, fontSize: 12, color: pal.text, bg: pal.bg, ink: pal.muted, redactNames: shouldRedact, customNames });
      ctx.fillStyle = pal.bg2;
      ctx.fillRect(labelW, y + 5, barW, 14);
      const totalW = Math.max(4, ((p.agentMin || 0) / maxMin) * barW), denom = p.agentMin || 1;
      let bx = labelW;
      for (const f of ["mainlineMin", "plannedMin", "journaledAiMin", "unlinkedMin"]) {
        const val = p[f] || 0;
        if (val <= 0) continue;
        const sw = (val / denom) * totalW;
        ctx.save();
        ctx.fillStyle = segCols[f];
        ctx.globalAlpha = f === "unlinkedMin" ? 0.6 : 0.9;
        ctx.fillRect(bx, y + 5, Math.max(2, sw), 14);
        ctx.restore();
        bx += sw;
      }
      const rowPct = hasManualPlan
        ? Math.round((((p.mainlineMin || 0) + (p.plannedMin || 0)) / denom) * 100)
        : Math.round(((p.agentMin || 0) / totalProjMin) * 100);
      ctx.font = `400 11px ${pal.fontFam}`;
      ctx.textAlign = "right";
      ctx.fillStyle = pal.muted;
      ctx.fillText(`${dur(p.agentMin || 0)} · ${p.tokens ? fmtTok(p.tokens) : "0"} · ${rowPct}%`, width - 2, y + 12);
    });
    return;
  }
  const partCols = { mainline: pal.main, tasks: pal.task, events: pal.orange, aiWall: pal.ai, games: pal.done, unrecorded: pal.border };
  let bx = 0;
  for (const bp of spec.parts || []) {
    const val = spec.tb?.[bp.key] || 0;
    if (val <= 0) continue;
    const sw = Math.max(2, (val / (spec.sum || 1)) * width);
    ctx.save();
    ctx.fillStyle = partCols[bp.key] || pal.task;
    ctx.globalAlpha = bp.key === "unrecorded" ? 0.5 : 0.9;
    ctx.fillRect(bx, 10, sw, 20);
    ctx.restore();
    bx += sw;
  }
}

/**
 * Render the Hero Project Investment vs Plan Alignment card (crisp HTML bars + 2x Canvas export).
 */
export function renderProjectAlignmentChart(parent, { data, maturity, cfg, plugin, onJumpOverview, wide = false }) {
  const doc = parent.ownerDocument;
  const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const gates = maturity.gates;
  const projects = data.agentInsights?.projects || [];
  const isAiHero = gates.ai.ready && projects.length > 0;
  const card = parent.createDiv({ cls: `naut-rev-card naut-rev-hero-card${wide ? " is-wide" : ""}` });

  const aiRows = isAiHero ? collapseProjectsTop6(projects) : [];
  const hasManualPlan = aiRows.some((r) => (r.mainlineMin || 0) + (r.plannedMin || 0) > 0);
  const totalProjMin = aiRows.reduce((sum, r) => sum + (r.agentMin || 0), 0) || 1;
  const title = isAiHero
    ? (hasManualPlan ? t("reviewView.project_alignment_title") : t("reviewView.project_investment_title"))
    : t("reviewView.human_budget_title");
  let heroSpec = null;
  let heroSvg = null;

  const runHeroExport = (mode) => {
    if (heroSpec) {
      const logH = isAiHero ? Math.max(110, (heroSpec.rows?.length || 1) * 30 + 36) : 64;
      const p0 = readChartThemePalette(win, card);
      const legendItems = isAiHero
        ? [
          ...(hasManualPlan ? [[p0.main, t("config.mainline")], [p0.task, t("review.planned_1")]] : []),
          [p0.ai, t("reviewView.ai_logged")],
          [p0.faint, t("reviewView.outside_plan")],
        ].map(([color, label]) => ({ label, color }))
        : null;
      return exportCanvasChart({
        hostEl: card,
        doc,
        win,
        plugin,
        title,
        subtitle: data.label,
        legendItems,
        filename: `nautilus-review-projects-${data.mode}-${slugKey(data)}.png`,
        logicalWidth: 560,
        logicalHeight: logH,
        mode,
        drawFn: (exCtx, { width, height, pal, shouldRedact, customNames }) => {
          exCtx.save();
          exCtx.scale(2, 2);
          drawProjectAlignmentCanvas(exCtx, { width: width / 2, height: height / 2, pal, shouldRedact, customNames, spec: heroSpec });
          exCtx.restore();
        },
      });
    }
    return heroSvg
      ? exportSvgChart({ svg: heroSvg, hostEl: card, doc, plugin, title, subtitle: data.label, filename: `nautilus-review-projects-${data.mode}-${slugKey(data)}.png`, mode })
      : false;
  };

  attachCardHeader(card, title, {
    doc,
    actionBtn: (typeof onJumpOverview === "function" && gates.streamHero?.ready && (data.daysCount || 0) >= 2)
      ? { label: t("reviewView.explore_in_overview"), onClick: () => onJumpOverview({ view: "stream", facet: isAiHero ? "projects" : "energy" }) }
      : null,
    onExport: (ev, btn) => openChartExportMenu({ event: ev, targetEl: btn, onCopy: () => runHeroExport("copy"), onSave: () => runHeroExport("save") }),
  });

  if (isAiHero) {
    const rows = aiRows;
    const maxMin = Math.max(15, ...rows.map((r) => r.agentMin || 0));
    const allSegDefs = [
      ["mainlineMin", "var(--naut-main)", t("config.mainline")],
      ["plannedMin", "var(--naut-task)", t("review.planned_1")],
      ["journaledAiMin", "var(--naut-ai-claude)", t("reviewView.ai_logged")],
      ["unlinkedMin", "var(--text-faint)", t("reviewView.outside_plan")],
    ];
    const segDefs = hasManualPlan ? allSegDefs : allSegDefs.filter(([f]) => f === "journaledAiMin" || f === "unlinkedMin");

    const canOpenBoard = Boolean(
      plugin?.agentDeckBridge?.canOpenProjectBoard?.()
      || typeof plugin?.agentDeck?.()?.openProjectTaskBoard === "function",
    );
    const hasDelta = rows.some((p) => p.key !== AI_PROJ_OTHER_KEY && (p.isNew || (p.deltaPct != null && Math.abs(p.deltaPct) >= 15)));
    const listEl = card.createDiv({ cls: `naut-rev-proj-list${hasDelta ? " has-delta" : ""}${canOpenBoard ? " has-board" : ""}` });
    const openBoard = (opts) => (
      plugin?.agentDeckBridge?.openProjectTaskBoard?.(opts)
      || plugin?.agentDeck?.()?.openProjectTaskBoard?.(opts)
    );

    for (const p of rows) {
      const canJump = p.key !== AI_PROJ_OTHER_KEY && typeof onJumpOverview === "function";
      const showBoardBtn = canOpenBoard && p.key !== AI_PROJ_OTHER_KEY;
      const rowHintParts = [p.name];
      if (p.goals) rowHintParts.push(`Goals: ${p.goals}`);
      else if (p.ruleSummary) rowHintParts.push(p.ruleSummary);
      if ((p.avgTurns || 0) > 0) rowHintParts.push(`avg ${p.avgTurns}t`);
      if ((p.prevMin || 0) > 0) rowHintParts.push(`prev ${dur(p.prevMin)}`);
      if ((p.errorCount || 0) + (p.limitCount || 0) > 0) rowHintParts.push(`err/limit ${(p.errorCount || 0) + (p.limitCount || 0)}`);
      const rowHint = rowHintParts.join(" · ");
      const rowEl = listEl.createDiv({
        cls: `naut-rev-proj-row${canJump ? " is-link" : ""}${showBoardBtn ? " has-board" : ""}`,
        attr: { title: rowHint },
      });
      if (canJump) rowEl.onclick = () => onJumpOverview({ view: "stream", solo: p.key });
      const nameWrap = rowEl.createSpan({ cls: "naut-rev-proj-name-wrap" });
      if (p.priority) {
        nameWrap.createSpan({ cls: `naut-rev-proj-prio is-${p.priority.toLowerCase()}`, text: p.priority });
      }
      if (p.pinned) {
        nameWrap.createSpan({ cls: "naut-rev-proj-pin", text: "★", attr: { title: t("reviewView.pinned_lbl") } });
      }
      nameWrap.createSpan({ cls: "naut-rev-proj-name", text: p.name, attr: { title: rowHint } });
      const track = rowEl.createDiv({ cls: "naut-rev-proj-track" });
      const totalPct = Math.max(2, ((p.agentMin || 0) / maxMin) * 100);
      const fill = track.createDiv({ cls: "naut-rev-proj-fill", attr: { style: `width:${totalPct.toFixed(1)}%` } });
      const denom = p.agentMin || 1;
      for (const [field, fillCol, segLabel] of allSegDefs) {
        const val = p[field] || 0;
        if (val <= 0) continue;
        const pct = (val / denom) * 100;
        fill.createDiv({
          cls: "naut-rev-proj-seg",
          attr: { style: `width:${pct.toFixed(1)}%;background:${fillCol};opacity:${field === "unlinkedMin" ? "0.6" : "0.9"}`, title: `${p.name} · ${segLabel}: ${dur(val)} (${Math.round(pct)}%)` },
        });
      }
      const rowPct = hasManualPlan
        ? Math.round((((p.mainlineMin || 0) + (p.plannedMin || 0)) / denom) * 100)
        : Math.round(((p.agentMin || 0) / totalProjMin) * 100);
      rowEl.createSpan({ cls: "naut-rev-proj-stat", text: `${dur(p.agentMin || 0)} · ${p.tokens ? fmtTok(p.tokens) : "0"} · ${rowPct}%` });
      if (hasDelta) {
        const deltaCell = rowEl.createSpan({ cls: "naut-rev-proj-delta-cell" });
        if (p.key !== AI_PROJ_OTHER_KEY) {
          if (p.isNew) deltaCell.createSpan({ cls: "naut-rev-delta is-new", text: t("reviewView.proj_delta_new") });
          else if (p.deltaPct != null && Math.abs(p.deltaPct) >= 15) {
            const capped = Math.max(-99, Math.min(999, p.deltaPct));
            deltaCell.createSpan({ cls: `naut-rev-delta ${capped > 0 ? "is-up" : "is-down"}`, text: `${capped > 0 ? "+" : ""}${capped}%` });
          }
        }
      }
      if (showBoardBtn) {
        const bBtn = rowEl.createEl("button", {
          cls: "naut-ov-mini-btn naut-rev-proj-board-btn",
          text: t("reviewView.open_project_board"),
          attr: { type: "button", title: `${p.name} · ${t("reviewView.sig_jump_board")}` },
        });
        bBtn.onclick = (ev) => {
          ev?.stopPropagation?.();
          openBoard({ project: p.name, cwd: p.cwd || "", notePath: p.notePath || "", viewMode: p.hasLiveBlocker ? "decision" : "board" });
        };
      }
    }

    const leg = card.createDiv({ cls: "naut-rev-legend" });
    for (const [, col, lbl] of segDefs) {
      const item = leg.createSpan({ cls: "naut-rev-leg-item" });
      item.createSpan({ cls: "naut-rev-dot", attr: { style: `background:${col}` } });
      item.appendText(lbl);
    }
    heroSpec = { isAiHero: true, rows, maxMin, hasManualPlan, totalProjMin };
    card._heroProjectSpec = heroSpec;
    return card;
  }

  // Pure human recorded breakdown (unrecorded segment hidden unless unrecordedGap gate passes)
  const tb = data.timeBudget || {};
  const includeUnrec = gates.unrecordedGap.ready;
  const parts = resolveBudgetParts(cfg, tb, includeUnrec);
  const sum = includeUnrec ? (tb.spanTotal || 1) : (tb.recordedTotal || 1);
  heroSvg = svgEl("svg", { viewBox: "0 0 600 22", preserveAspectRatio: "none", class: "naut-rev-svg-bar" }, card, doc);
  let bx = 0;
  for (const bp of parts) {
    const val = tb[bp.key] || 0;
    if (val <= 0) continue;
    const w = Math.max(2, (val / sum) * 600);
    const r = svgEl("rect", { x: bx.toFixed(1), y: 2, width: w.toFixed(1), height: 18, rx: 3, fill: bp.color, opacity: bp.key === "unrecorded" ? "0.5" : "0.9" }, heroSvg, doc);
    svgEl("title", {}, r).textContent = `${bp.label}: ${dur(val)} (${Math.round((val / sum) * 100)}%)`;
    bx += w;
  }
  const leg = card.createDiv({ cls: "naut-rev-legend" });
  for (const bp of parts) {
    const val = tb[bp.key] || 0;
    if (val <= 0 && bp.key !== "mainline") continue;
    const item = leg.createSpan({ cls: "naut-rev-leg-item" });
    item.createSpan({ cls: "naut-rev-dot", attr: { style: `background:${bp.color}` } });
    item.appendText(`${bp.label} ${dur(val)}`);
  }
  heroSpec = { isAiHero: false, tb, parts, sum };
  card._heroSvg = heroSvg;
  card._heroProjectSpec = heroSpec;
  return card;
}

/**
 * Render the exportable dual-sided 24h Rhythm & Concurrency Pulse SVG chart.
 */
export function renderRhythm24hSvg(parent, { data, plugin }) {
  const doc = parent.ownerDocument;
  const hourly = data.rhythm?.hourly || [];
  const maxHuman = Math.max(15, ...hourly.map((h) => h.workMin || 0));
  const maxAi = Math.max(15, ...hourly.map((h) => h.aiMin || 0));
  const hasAi = hourly.some((h) => (h.aiMin || 0) > 0);

  const head = parent.createDiv({ cls: "naut-rev-subh-row" });
  head.createSpan({ cls: "naut-rev-subh", text: t("reviewView.rhythm_svg_title") });
  const W = 640;
  const H = hasAi ? 128 : 88;
  const axisY = hasAi ? 62 : 66;
  const topMaxH = 48;
  const botMaxH = 42;
  const padX = 16;
  const colW = (W - padX * 2) / 24;

  const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "naut-rev-svg-rhythm" }, parent, doc);
  svgEl("line", { x1: padX, y1: axisY, x2: W - padX, y2: axisY, stroke: "var(--naut-border)", "stroke-width": 1 }, svg, doc);

  for (const h of hourly) {
    const x = padX + h.hour * colW + 2;
    const bw = Math.max(6, colW - 4);
    const workH = h.workMin > 0 ? Math.max(3, (h.workMin / maxHuman) * topMaxH) : 0;
    const mainH = h.mainMin > 0 ? Math.min(workH, Math.max(2, (h.mainMin / maxHuman) * topMaxH)) : 0;
    if (workH > 0) {
      const rWork = svgEl("rect", {
        x: x.toFixed(1),
        y: (axisY - workH - 2).toFixed(1),
        width: bw.toFixed(1),
        height: workH.toFixed(1),
        rx: 2,
        fill: "var(--naut-task)",
        opacity: "0.78",
      }, svg, doc);
      svgEl("title", {}, rWork).textContent = `${pad(h.hour)}:00 · ${t("reviewView.focus")} ${dur(h.workMin)} (${t("reviewView.main")} ${dur(h.mainMin)})`;
    }
    if (mainH > 0) {
      svgEl("rect", {
        x: x.toFixed(1),
        y: (axisY - mainH - 2).toFixed(1),
        width: bw.toFixed(1),
        height: mainH.toFixed(1),
        rx: 2,
        fill: "var(--naut-main)",
        opacity: "0.9",
      }, svg, doc);
    }
    if (hasAi && (h.aiMin || 0) > 0) {
      const aiH = Math.max(3, (h.aiMin / maxAi) * botMaxH);
      const rAi = svgEl("rect", {
        x: x.toFixed(1),
        y: (axisY + 2).toFixed(1),
        width: bw.toFixed(1),
        height: aiH.toFixed(1),
        rx: 2,
        fill: h.aiConcurrentMin > 0 ? "var(--naut-main)" : "var(--naut-ai-claude)",
        opacity: h.aiConcurrentMin > 0 ? "0.92" : "0.72",
      }, svg, doc);
      const concNote = h.aiConcurrentMin > 0
        ? t("reviewView.concurrent_peak_tpl", { v0: dur(h.aiConcurrentMin), v1: h.maxConcurrent })
        : "";
      svgEl("title", {}, rAi).textContent = `${pad(h.hour)}:00 · AI ${dur(h.aiMin)}${concNote}`;
    }
    if (h.hour % 3 === 0) {
      const tx = svgEl("text", {
        x: (x + bw / 2).toFixed(1),
        y: H - 4,
        "text-anchor": "middle",
        fill: "var(--naut-text-faint)",
        "font-size": 9.5,
      }, svg, doc);
      tx.textContent = pad(h.hour);
    }
  }

  bindSvgExportButton(head, {
    doc,
    hostEl: parent,
    svg,
    plugin,
    title: t("reviewView.24h_rhythm_fragmentation"),
    subtitle: data.label,
    filename: `nautilus-review-rhythm-${data.mode}-${slugKey(data)}.png`,
  });
  return svg;
}

/**
 * Render the Time Budget Breakdown SVG + daily stacked bars (preserving local hook rows).
 */
export function renderBudgetBreakdownSvg(parent, { data, maturity, cfg, plugin }) {
  const doc = parent.ownerDocument;
  const tb = data.timeBudget || {};
  const includeUnrec = maturity.gates.unrecordedGap.ready;
  const budgetParts = resolveBudgetParts(cfg, tb, includeUnrec);
  const tbSum = (includeUnrec ? tb.spanTotal : tb.recordedTotal) || 1;

  const head = parent.createDiv({ cls: "naut-rev-subh-row" });
  head.createSpan({ cls: "naut-rev-subh", text: t("reviewView.time_budget_breakdown") });

  const svgBar = svgEl("svg", { viewBox: "0 0 600 22", preserveAspectRatio: "none", class: "naut-rev-svg-bar" }, parent, doc);
  let bx = 0;
  for (const bp of budgetParts) {
    const val = tb[bp.key] || 0;
    if (val <= 0) continue;
    const w = Math.max(2, (val / tbSum) * 600);
    const r = svgEl("rect", {
      x: bx.toFixed(1),
      y: 2,
      width: w.toFixed(1),
      height: 18,
      rx: 3,
      fill: bp.color,
      opacity: bp.key === "unrecorded" ? "0.55" : "0.9",
    }, svgBar, doc);
    svgEl("title", {}, r).textContent = `${bp.label}: ${dur(val)} (${Math.round((val / tbSum) * 100)}%)`;
    bx += w;
  }

  bindSvgExportButton(head, {
    doc,
    hostEl: parent,
    svg: svgBar,
    plugin,
    title: t("reviewView.time_budget_breakdown"),
    subtitle: data.label,
    filename: `nautilus-review-budget-${slugKey(data)}.png`,
  });

  const leg = parent.createDiv({ cls: "naut-rev-legend" });
  for (const bp of budgetParts) {
    const val = tb[bp.key] || 0;
    const item = leg.createSpan({ cls: "naut-rev-leg-item" });
    item.createSpan({ cls: "naut-rev-dot", attr: { style: `background:${bp.color}` } });
    item.appendText(`${bp.label} ${dur(val)}`);
  }

  if (tb.daily?.length > 1) {
    const maxD = Math.max(
      60,
      ...tb.daily.map((d) => d.mainline + d.tasks + d.events + d.aiWall + (d.reviewCards || 0) + d.games + (includeUnrec ? d.unrecorded : 0)),
    );
    const dCols = parent.createDiv({ cls: "naut-rev-daily" });
    for (const d of tb.daily) {
      const col = dCols.createDiv({
        cls: "naut-rev-dcol",
        attr: { title: `${d.dateStr}\n${budgetParts.map((bp) => `${bp.label} ${dur(d[bp.key] || 0)}`).join(" · ")}` },
      });
      const stack = col.createDiv({ cls: "naut-rev-dstack" });
      for (const bp of budgetParts) {
        const val = d[bp.key] || 0;
        if (val <= 0) continue;
        stack.createDiv({
          cls: "naut-rev-dseg",
          attr: { style: `height:${((val / maxD) * 100).toFixed(1)}%;background:${bp.color};opacity:${bp.key === "unrecorded" ? 0.45 : 0.9}` },
        });
      }
      col.createDiv({ cls: "naut-rev-dlbl", text: d.dateStr.slice(-2) });
    }
  }
  return svgBar;
}

/**
 * Render the 8-week estimate ratio trend line SVG with export menu (called only when `weeklyTrend.length >= 2`).
 */
export function renderEstimateTrendSvg(parent, { data, plugin }) {
  const doc = parent.ownerDocument;
  const trend = data.weeklyTrend || [];
  if (trend.length < 2) return null;

  const head = parent.createDiv({ cls: "naut-rev-subh-row" });
  head.createSpan({ cls: "naut-rev-subh", text: t("reviewView.8_week_estimate_ratio_trend") });

  const tw = 420, th = 120, padX = 28, padY = 16;
  const svgT = svgEl("svg", { viewBox: `0 0 ${tw} ${th}`, class: "naut-rev-svg-trend" }, parent, doc);
  const yFor = (ratio) => {
    const clamped = Math.max(0.3, Math.min(2.4, ratio));
    return padY + (1 - (clamped - 0.3) / (2.4 - 0.3)) * (th - padY * 2 - 14);
  };
  const y1 = yFor(1);
  svgEl("line", { x1: padX, y1, x2: tw - 12, y2: y1, stroke: "var(--text-faint)", "stroke-dasharray": "4 3", "stroke-width": 1 }, svgT, doc);
  svgEl("text", { x: 4, y: y1 + 3, fill: "var(--text-faint)", "font-size": 9 }, svgT, doc).textContent = "1.0×";
  const stepX = (tw - padX - 18) / Math.max(1, trend.length - 1);
  const pts = trend.map((w, idx) => `${(padX + idx * stepX).toFixed(1)},${yFor(w.ratio).toFixed(1)}`).join(" ");
  svgEl("polyline", { points: pts, fill: "none", stroke: "var(--naut-main)", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, svgT, doc);
  trend.forEach((w, idx) => {
    const cx = padX + idx * stepX, cy = yFor(w.ratio);
    const dot = svgEl("circle", {
      cx,
      cy,
      r: 4,
      fill: "var(--background-primary)",
      stroke: w.ratio > 1.2 ? "var(--naut-main)" : "var(--naut-task)",
      "stroke-width": 2,
    }, svgT, doc);
    svgEl("title", {}, dot).textContent = t("reviewView.week_trend_tip_tpl", {
      v0: w.weekLabel,
      v1: w.ratio.toFixed(2),
      v2: w.n,
      v3: dur(w.sumE),
      v4: dur(w.sumA),
    });
    svgEl("text", { x: cx, y: th - 2, "text-anchor": "middle", fill: "var(--text-faint)", "font-size": 9 }, svgT, doc).textContent = w.weekLabel.slice(-3);
  });

  bindSvgExportButton(head, {
    doc,
    hostEl: parent,
    svg: svgT,
    plugin,
    title: t("reviewView.8_week_estimate_ratio_trend"),
    subtitle: data.label,
    filename: `nautilus-review-trend-${slugKey(data)}.png`,
  });
  return svgT;
}

/**
 * Export a composite Review summary PNG card (Headlines + Hero Chart + Top Action Signals).
 */
export async function exportReviewSummaryCard({ data, maturity, heroEl, hostEl, doc, win, plugin, mode = "copy" }) {
  const pal = readChartThemePalette(win, hostEl);
  const kpis = maturity?.headlineMetrics || [];
  const signals = maturity?.actionSignals || [];
  const shouldRedact = resolveExportRedactSetting(plugin?.settings);
  const customNames = splitList(plugin?.settings?.exportRedactNames);

  let heroImg = null;
  let heroAspect = 0.36;
  const heroProjectSpec = heroEl?._heroProjectSpec || null;
  if (heroProjectSpec) {
    const rowsN = heroProjectSpec.isAiHero ? Math.max(1, heroProjectSpec.rows?.length || 1) : 1;
    heroAspect = heroProjectSpec.isAiHero ? (rowsN * 30 + 24) / 560 : 48 / 560;
  } else if (heroEl?._heroSvg) {
    const vb = parseSvgViewBox(heroEl._heroSvg);
    heroAspect = vb.h / Math.max(1, vb.w);
    const clone = prepareExportSvgClone(heroEl._heroSvg, {
      win,
      redactNames: shouldRedact,
      customNames,
      bgColor: pal.bg,
      redactMatch: (el) => String(el?.tagName || "").toLowerCase() === "text",
    });
    const w = 1120;
    const h = Math.max(80, Math.round(w * heroAspect));
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));
    const Serializer = win?.XMLSerializer || XMLSerializer;
    const ImgCtor = win?.Image || Image;
    const xml = new Serializer().serializeToString(clone);
    heroImg = new ImgCtor();
    await new Promise((ok, bad) => {
      heroImg.onload = ok;
      heroImg.onerror = () => bad(new Error(t("chart.export_failed")));
      heroImg.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(xml);
    });
  }

  const cardW = 560;
  const kpiH = 74;
  const hasHero = Boolean(heroProjectSpec || heroImg);
  const heroH = hasHero ? Math.min(260, Math.max(70, Math.round(cardW * heroAspect))) : 0;
  const sigH = signals.length ? 28 + signals.length * 28 : 0;
  const logicalH = kpiH + (heroH ? heroH + 16 : 0) + (sigH ? sigH + 16 : 0) + 12;

  const modeTitle = data.mode === "day"
    ? t("review.daily_review")
    : data.mode === "month"
      ? t("review.monthly_review")
      : data.mode === "custom" ? t("review.custom_review") : t("review.weekly_review");
  return exportCanvasChart({
    hostEl,
    doc,
    win,
    plugin,
    title: `${modeTitle} · ${data.label || ""}`.trim(),
    subtitle: t("reviewView.summary_card_sub_tpl", { v0: kpis.length }),
    filename: `nautilus-review-card-${data.mode}-${slugKey(data)}.png`,
    logicalWidth: cardW,
    logicalHeight: logicalH,
    mode,
    drawFn: (ctx, { width }) => {
      ctx.save();
      ctx.scale(2, 2);
      const innerW = width / 2;
      const cols = Math.max(1, kpis.length);
      const colW = (innerW - (cols - 1) * 10) / cols;
      kpis.forEach((m, i) => {
        const kx = i * (colW + 10);
        ctx.fillStyle = pal.bg2;
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 1;
        ctx.fillRect(kx, 0, colW, kpiH);
        ctx.strokeRect(kx, 0, colW, kpiH);
        ctx.font = `500 11px ${pal.fontFam}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = pal.muted;
        ctx.fillText(t(m.labelKey), kx + 10, 16, colW - 20);
        ctx.font = `700 20px ${pal.fontFam}`;
        ctx.fillStyle = pal.text;
        ctx.fillText(m.valueText, kx + 10, 40, colW - 20);
        ctx.font = `400 10.5px ${pal.fontFam}`;
        drawCanvasRedactedText(ctx, m.subText || "", {
          x: kx + 10,
          y: 60,
          maxWidth: colW - 20,
          fontSize: 10.5,
          color: pal.faint,
          bg: pal.bg2,
          ink: pal.muted,
          redactNames: shouldRedact,
          customNames,
        });
      });

      let curY = kpiH + 16;
      if (heroProjectSpec && heroH > 0) {
        ctx.save();
        ctx.translate(0, curY);
        drawProjectAlignmentCanvas(ctx, { width: innerW, height: heroH, pal, shouldRedact, customNames, spec: heroProjectSpec });
        ctx.restore();
        curY += heroH + 16;
      } else if (heroImg && heroH > 0) {
        ctx.drawImage(heroImg, 0, curY, innerW, heroH);
        curY += heroH + 16;
      }
      if (signals.length) {
        ctx.font = `600 12px ${pal.fontFam}`;
        ctx.fillStyle = pal.text;
        ctx.fillText(t("reviewView.signals_title"), 0, curY + 8);
        curY += 24;
        for (const sig of signals) {
          ctx.font = `600 11.5px ${pal.fontFam}`;
          drawCanvasRedactedText(ctx, `• ${sig.title}  ${sig.meta}`, {
            x: 4,
            y: curY + 10,
            maxWidth: innerW - 8,
            fontSize: 11.5,
            color: pal.muted,
            bg: pal.bg,
            ink: pal.muted,
            redactNames: shouldRedact,
            customNames,
          });
          curY += 26;
        }
      }
      ctx.restore();
    },
  });
}
