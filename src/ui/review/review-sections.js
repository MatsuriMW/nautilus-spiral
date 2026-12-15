import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import { getHooks } from "../../core/hooks.js";
import { resolveReviewReasonLabel, resolveReviewReasons } from "../../core/review.js";
import { cleanLabel, dur, pad, signed } from "../../core/time.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { mount25dHelpPopover } from "../help-popover-25d.js";
import { openAgentDeckBoardOrPrompt, resolveReviewDeckStatus } from "../modals/agent-deck-modal.js";
import {
  renderBudgetBreakdownSvg,
  renderEstimateTrendSvg,
  renderRhythm24hSvg,
} from "./review-charts.js";

function jumpToJournalLine(app, plugin, path, line) {
  if (!path) return;
  const fl = app?.vault?.getAbstractFileByPath?.(path);
  if (isVaultFile(fl)) plugin?.openLine?.(fl, line ?? 0);
}

/**
 * Render the adaptive 2–4 column Headline KPI Strip (zero "—" placeholders).
 */
export function renderHeadlineStrip(root, maturity, { signal } = {}) {
  const metrics = maturity?.headlineMetrics || [];
  if (!metrics.length) return null;
  const kpis = root.createDiv({ cls: `naut-rev-kpis is-cols-${Math.min(4, Math.max(2, metrics.length))}` });
  for (let i = 0; i < metrics.length; i++) {
    const m = metrics[i];
    const c = kpis.createDiv({ cls: `naut-rev-kpi${m.tone ? ` ${m.tone}` : ""}` });
    const top = c.createDiv({ cls: "naut-rev-kpi-top" });
    const kWrap = top.createDiv({ cls: "naut-rev-kpi-k-wrap" });
    kWrap.createDiv({ cls: "naut-rev-kpi-k", text: t(m.labelKey) });
    if (m.help) {
      mount25dHelpPopover({
        btnParent: kWrap,
        popParent: c,
        btnClass: "naut-rev-kpi-help",
        popClass: `naut-rev-kpi-help-pop${i >= Math.ceil(metrics.length / 2) ? " is-pop-right" : ""}`,
        btnTitle: m.help.btnTitle || m.help.title,
        getContent: () => m.help,
        signal,
      });
    }
    const srcKey = m.source === "ai"
      ? "reviewView.src_ai"
      : m.source === "hybrid"
        ? "reviewView.src_hybrid"
        : "reviewView.src_manual";
    top.createSpan({ cls: `naut-pill naut-rev-src-tag is-${m.source || "human"}`, text: t(srcKey) });
    c.createDiv({ cls: "naut-rev-kpi-v", text: m.valueText });
    if (m.subText) c.createDiv({ cls: "naut-rev-kpi-s", text: m.subText });
  }
  return kpis;
}

/**
 * Render a concise completed-tasks list for early `seed` stage users.
 */
export function renderSeedCompletedList(parent, { data, app, plugin, wide = false }) {
  const doneList = data.fulfillment?.recentDone || [];
  if (!doneList.length) return null;
  const card = parent.createDiv({ cls: `naut-card naut-rev-card${wide ? " is-wide" : ""}` });
  card.createDiv({ cls: "naut-card-h", text: t("reviewView.recent_done_title") });
  for (const item of doneList.slice(0, 6)) {
    const row = card.createDiv({ cls: "naut-rev-roll" });
    if (item.main) row.createSpan({ cls: "naut-pill naut-rev-badge is-over", text: "[#A]" });
    const lbl = row.createSpan({ cls: "naut-rev-dev-lbl", text: item.label });
    lbl.onclick = () => jumpToJournalLine(app, plugin, item.path, item.line);
    const meta = [item.day, item.actual > 0 ? dur(item.actual) : ""].filter(Boolean).join(" · ");
    if (meta) row.createSpan({ cls: "naut-muted", text: meta });
  }
  return card;
}

/**
 * Render the Top 3 prioritized Actionable Signals (or a quiet healthy note when empty).
 */
export function renderActionSignals(parent, { maturity, app, plugin, onJumpOverview, wide = false }) {
  const signals = maturity?.actionSignals || [];
  const card = parent.createDiv({ cls: `naut-card naut-rev-card naut-rev-signals${wide ? " is-wide" : ""}` });
  card.createDiv({ cls: "naut-card-h", text: t("reviewView.signals_title") });

  if (!signals.length) {
    card.createDiv({ cls: "naut-rev-sig-calm", text: t("reviewView.signals_all_clear") });
    return card;
  }

  for (const sig of signals) {
    const row = card.createDiv({ cls: `naut-rev-sig-row is-${sig.severity || "info"}` });
    const textWrap = row.createDiv({ cls: "naut-rev-sig-main" });
    textWrap.createDiv({ cls: "naut-rev-sig-t", text: sig.title });
    textWrap.createDiv({ cls: "naut-rev-sig-m", text: sig.meta });

    if (sig.jump) {
      const boardReady = resolveReviewDeckStatus(plugin, "project_board").ready;
      const openBoard = (opts) => openAgentDeckBoardOrPrompt(plugin, opts);
      const actionBtns = [];
      if (sig.jump.type === "file" && sig.jump.path) {
        actionBtns.push({
          text: t("reviewView.sig_jump_journal"),
          onClick: () => jumpToJournalLine(app, plugin, sig.jump.path, sig.jump.line),
        });
      } else if (sig.jump.type === "project_board") {
        actionBtns.push({
          text: t("reviewView.sig_jump_board"),
          ...(boardReady ? {} : { title: t("deckPrompt.board_requires_tip") }),
          onClick: () => openBoard({
            project: sig.jump.project || "",
            cwd: sig.jump.cwd || "",
            notePath: sig.jump.notePath || "",
            viewMode: sig.jump.viewMode || "board",
          }),
        });
      } else if (sig.jump.type === "overview_stream") {
        if (typeof onJumpOverview === "function") {
          actionBtns.push({
            text: t("reviewView.sig_jump_stream"),
            onClick: () => onJumpOverview({ view: "stream", solo: sig.jump.project || null }),
          });
        }
        if (sig.jump.project) {
          actionBtns.push({
            text: t("reviewView.open_project_board"),
            title: `${sig.jump.project} · ${t(boardReady ? "reviewView.sig_jump_board" : "deckPrompt.board_requires_tip")}`,
            onClick: () => openBoard({
              project: sig.jump.project,
              cwd: sig.jump.cwd || "",
              notePath: sig.jump.notePath || "",
              viewMode: sig.jump.viewMode || "board",
            }),
          });
        }
      } else if (sig.jump.type === "session" && sig.jump.sid && typeof plugin?.openAgentSession === "function") {
        actionBtns.push({
          text: t("reviewView.sig_jump_session"),
          onClick: () => plugin.openAgentSession(sig.jump.sid, sig.jump.agent),
        });
      }
      if (actionBtns.length) {
        const acts = row.createDiv({ cls: "naut-rev-sig-acts" });
        for (const spec of actionBtns) {
          const btn = acts.createEl("button", {
            cls: "naut-mini-btn",
            text: spec.text,
            attr: { type: "button", ...(spec.title ? { title: spec.title } : {}) },
          });
          btn.onclick = spec.onClick;
        }
      }
    }
  }
  return card;
}

function renderAiSynergyBody(body, { data, app, plugin }) {
  const aiIns = data.agentInsights;
  const deck = plugin?.agentDeck?.();
  const aiGrid = body.createDiv({ cls: "naut-rev-ai-grid" });

  const colAlign = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
  colAlign.createDiv({ cls: "naut-rev-subh", text: t("reviewView.mainline_plan_alignment") });
  const al = aiIns.alignment;
  if (al.totalSessions > 0 && al.totalAgentMin > 0) {
    const jAiMin = al.journaledAi?.agentMin || 0;
    const uMin = al.unlinked?.agentMin ?? al.adHoc?.agentMin ?? 0;
    const barEl = colAlign.createDiv({ cls: "naut-rev-align-bar" });
    for (const [m, bg, lbl] of [
      [al.mainline.agentMin, "var(--naut-main)", t("config.mainline")],
      [al.planned.agentMin, "var(--naut-task)", t("review.planned_1")],
      [jAiMin, "var(--naut-ai-claude)", t("reviewView.ai_logged")],
      [uMin, "var(--text-faint)", t("reviewView.outside_plan")],
    ]) {
      if (m <= 0) continue;
      const pct = (m / al.totalAgentMin) * 100;
      barEl.createDiv({ attr: { style: `width:${pct.toFixed(1)}%;background:${bg}`, title: `${lbl}: ${dur(m)} (${Math.round(pct)}%)` } });
    }
    colAlign.createDiv({
      cls: "naut-rev-meta-row",
      text: t("reviewView.journaled_main_manual_ai_log_tpl", {
        v0: Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100),
        v1: Math.round((al.mainlineRate || 0) * 100),
        v2: dur(al.mainline.agentMin),
        v3: Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100),
        v4: dur(al.planned.agentMin),
        v5: Math.round((jAiMin / al.totalAgentMin) * 100),
        v6: dur(jAiMin),
        v7: Math.round((uMin / al.totalAgentMin) * 100),
        v8: dur(uMin),
      }),
    });
    colAlign.createDiv({
      cls: "naut-rev-meta-row",
      text: t("reviewView.sessions_turns_prompts_tpl", { v0: al.totalSessions, v1: al.totalTurns, v2: al.totalPrompts }),
    });
    if (al.topDriftDirs?.length) {
      colAlign.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.drift_dirs_tpl", { v0: al.topDriftDirs.map((d) => `${d.dir} ${dur(d.agentMin)}`).join(" · ") }),
      });
    }
  } else {
    colAlign.createDiv({ cls: "naut-muted", text: t("reviewView.add_session_logs_or_journal") });
  }

  const colEff = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
  colEff.createDiv({ cls: "naut-rev-subh", text: t("reviewView.ai_assisted_vs_human_only") });
  const { aiAssisted, humanOnly, aiTrackedCount = 0, aiTrackedAvgMin = 0, humanTrackedCount = 0, humanTrackedAvgMin = 0 } = aiIns.assistCompare;
  if (aiAssisted.n === 0 && humanOnly.n === 0 && (aiTrackedCount > 0 || humanTrackedCount > 0)) {
    for (const [label, count, avgMin] of [
      [t("reviewView.ai_tasks"), aiTrackedCount, aiTrackedAvgMin],
      [t("reviewView.human_tasks"), humanTrackedCount, humanTrackedAvgMin],
    ]) {
      const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
      it.createSpan({ text: label });
      it.createSpan({ cls: "naut-muted", text: count ? t("reviewView.timed_avg_tpl", { v0: count, v1: dur(avgMin) }) : t("reviewView.none") });
    }
    colEff.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.add_estimates_e_g_30m") });
  } else {
    for (const [label, co] of [[t("reviewView.ai_assisted"), aiAssisted], [t("reviewView.human_only"), humanOnly]]) {
      const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
      it.createSpan({ text: label });
      it.createSpan({
        cls: co.n && co.ratio > 1.2 ? "naut-over-text" : "naut-muted",
        text: co.n ? t("reviewView.avg_tpl", { v0: co.n, v1: co.ratio.toFixed(2), v2: dur(co.avgActual) }) : t("reviewView.no_samples"),
      });
    }
    if (aiAssisted.n > 0 && humanOnly.n > 0) {
      const diffNote = aiAssisted.ratio < humanOnly.ratio - 0.1
        ? t("reviewView.ai_assisted_tasks_overran_estimates")
        : aiAssisted.ratio > humanOnly.ratio + 0.1
          ? t("reviewView.ai_assisted_tasks_ran_longer")
          : t("reviewView.both_cohorts_track_estimates_at");
      colEff.createDiv({ cls: "naut-rev-meta-row", text: diffNote });
    }
  }

  const colFric = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
  colFric.createDiv({ cls: "naut-rev-subh", text: t("reviewView.high_friction_rework") });
  const fxTasks = aiIns.friction?.tasks || [];
  const fxUnlinked = aiIns.friction?.highTurnUnlinked || [];
  if (fxTasks.length) {
    for (const tk of fxTasks.slice(0, 4)) {
      const it = colFric.createDiv({ cls: "naut-rev-ai-item" });
      const cleanName = cleanLabel(tk.label).replace(/^🤖\s*/, "") || tk.label;
      const lbl = it.createSpan({ cls: "naut-rev-dev-lbl", text: cleanName, attr: { title: tk.label } });
      lbl.onclick = () => jumpToJournalLine(app, plugin, tk.path, tk.line);
      const stats = [
        tk.aiTurns ? t("review.t_tpl", { v0: tk.aiTurns }) : "",
        tk.aiSessions ? t("review.s_tpl", { v0: tk.aiSessions }) : "",
        tk.est ? `${dur(tk.est)}→${dur(tk.actual)}` : dur(tk.actual),
      ].filter(Boolean).join(" · ");
      it.createSpan({ cls: "naut-pill naut-rev-badge is-over", text: stats });
    }
  } else if (fxUnlinked.length) {
    for (const s of fxUnlinked.slice(0, 3)) {
      const it = colFric.createDiv({ cls: "naut-rev-ai-item" });
      const lbl = it.createSpan({
        cls: typeof deck?.openSessionBySid === "function" ? "naut-rev-dev-lbl" : "",
        text: s.title || s.dir,
        attr: { title: s.title || s.dir },
      });
      if (typeof deck?.openSessionBySid === "function") lbl.onclick = () => plugin.openAgentSession(s.sid, s.agent);
      it.createSpan({ cls: "naut-pill naut-rev-badge", text: t("reviewView.t_tpl", { v0: s.turns, v1: dur(s.agentMin) }) });
    }
  } else {
    colFric.createDiv({ cls: "naut-muted", text: t("reviewView.no_high_friction_rework_flagged") });
  }

  const sw = aiIns.switching || {};
  if ((sw.activeDays || 0) >= 2 && sw.maxProjectsDay) {
    const blkCmp = (sw.focusedDays || 0) >= 2 && (sw.multiDays || 0) >= 2 && sw.focusedAvgSegMin > 0 && sw.multiAvgSegMin > 0
      ? t("reviewView.switching_block_cmp_tpl", { v0: dur(sw.focusedAvgSegMin), v1: dur(sw.multiAvgSegMin) })
      : "";
    body.createDiv({
      cls: "naut-rev-meta-row naut-rev-section",
      text: t("reviewView.switching_summary_tpl", {
        v0: sw.avgProjectsPerDay,
        v1: Math.round((sw.top2Share || 0) * 100),
        v2: sw.switchCount || 0,
      }) + blkCmp,
    });
  }

  const crossList = aiIns.crossDayThreads || [];
  if (crossList.length) {
    const cSec = body.createDiv({ cls: "naut-rev-section" });
    cSec.createDiv({ cls: "naut-rev-subh", text: t("reviewView.crossday_threads_title") });
    for (const th of crossList.slice(0, 4)) {
      const row = cSec.createDiv({ cls: "naut-rev-ai-item is-multiline" });
      const titleWrap = row.createDiv({ cls: "naut-rev-sig-main" });
      const titleTxt = th.project ? `${th.project} · ${th.title}` : th.title;
      const lbl = titleWrap.createSpan({
        cls: typeof plugin?.openAgentSession === "function" && th.sid ? "naut-rev-dev-lbl" : "",
        text: titleTxt,
        attr: { title: th.excerpt ? `${titleTxt}\n${th.excerpt}` : titleTxt },
      });
      if (typeof plugin?.openAgentSession === "function" && th.sid) {
        lbl.onclick = () => plugin.openAgentSession(th.sid, th.agent);
      }
      if (th.excerpt) titleWrap.createDiv({ cls: "naut-rev-thread-ex", text: th.excerpt });
      const badgeCls = th.err || th.limit ? "naut-pill naut-rev-badge is-over" : "naut-pill naut-rev-badge";
      row.createSpan({ cls: badgeCls, text: `${th.daysCount}d · ${th.totalTurns}t · ${dur(th.totalMin)}` });
    }
  }

  const namedProjs = (aiIns.projects || []).filter((p) => p && p.key !== "__other__" && p.sessions > 0);
  if (namedProjs.length && (al.totalSessions || 0) >= 2) {
    const pSec = body.createDiv({ cls: "naut-rev-section" });
    pSec.createDiv({ cls: "naut-rev-subh", text: t("reviewView.proj_friction_title") });
    const hasErrCol = ((aiIns.totalErrors || 0) + (aiIns.totalLimits || 0)) > 0;
    const tbl = pSec.createDiv({ cls: "naut-table-wrap" }).createEl("table", { cls: "naut-table naut-rev-table" });
    const thr = tbl.createEl("thead").createEl("tr");
    const headers = [t("reviewView.category"), t("reviewView.n"), t("reviewView.proj_col_avg_turns"), t("reviewView.proj_col_agent")];
    if (hasErrCol) headers.push(t("reviewView.proj_col_err"));
    for (const h of headers) thr.createEl("th", { text: h });
    const tbody = tbl.createEl("tbody");
    const cat = plugin?.agentDeck?.()?.agentCatalog?.() || {};
    for (const p of namedProjs.slice(0, 6)) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: p.name });
      tr.createEl("td", { text: `${p.sessions} (${dur(p.agentMin || 0)})` });
      tr.createEl("td", {
        text: `${p.avgTurns || 0} / ${p.maxTurns || 0}`,
        cls: (p.avgTurns || 0) >= 12 ? "is-over" : "",
      });
      tr.createEl("td", { text: cat[p.topAgent]?.short || cat[p.topAgent]?.name || p.topAgent || "—" });
      if (hasErrCol) {
        const errs = (p.errorCount || 0) + (p.limitCount || 0);
        tr.createEl("td", { text: errs > 0 ? String(errs) : "—", cls: errs > 0 ? "is-over" : "naut-muted" });
      }
    }
  }
}

function renderManualEstimateBody(body, { data, maturity, cfg, plugin, app, onMutate }) {
  const e = data.estimate || {};
  const gates = maturity.gates;
  if (gates.estimate.partial) {
    body.createDiv({
      cls: "naut-rev-meta-row naut-rev-partial-note",
      text: t("reviewView.estimate_partial_hint_tpl", { v0: e.n }),
    });
  } else if (gates.estimate.ready) {
    body.createDiv({
      cls: "naut-rev-meta-row",
      text: t("reviewView.estimate_summary_tpl", {
        v0: e.n,
        v1: (e.ratio || 1).toFixed(2),
        v2: e.close || 0,
        v3: (e.median || 1).toFixed(1),
      }),
    });
  }

  if (cfg.reviewShowTrend !== false && gates.estimateTrend.ready) {
    renderEstimateTrendSvg(body, { data, plugin });
  }

  if ((gates.categoryCal.ready || maturity.isFullOverride) && (e.byCat || []).length) {
    body.createDiv({ cls: "naut-rev-subh", text: t("reviewView.human_ai_split_category_calibration") });
    const tbl = body.createEl("table", { cls: "naut-table naut-rev-table" });
    const thr = tbl.createEl("thead").createEl("tr");
    for (const h of [
      t("reviewView.category"), t("reviewView.n"), t("reviewView.human"), t("reviewView.ai"),
      "Token", t("reviewView.ratio"), t("reviewView.calibration"),
    ]) thr.createEl("th", { text: h });
    const tbody = tbl.createEl("tbody");
    for (const c of e.byCat.slice(0, 12)) {
      const tr = tbody.createEl("tr");
      tr.createEl("td", { text: c.cat });
      tr.createEl("td", { text: String(c.n) });
      tr.createEl("td", { text: dur(c.humanMin) });
      tr.createEl("td", { text: dur(c.aiMin) });
      tr.createEl("td", { text: c.aiTok ? fmtTok(c.aiTok) : "—" });
      tr.createEl("td", { text: `×${c.ratio.toFixed(2)}`, cls: c.ratio > 1.2 ? "is-over" : c.ratio < 0.8 ? "is-under" : "" });
      const calHint = c.n >= 2 && Math.abs(c.ratio - 1) >= 0.15
        ? t("reviewView.1h_est_budget_tpl", { v0: dur(60 * c.ratio) })
        : t("reviewView.well_calibrated");
      tr.createEl("td", { text: calHint, cls: "naut-muted" });
    }
  }

  if (e.worstOver?.length || e.worstUnder?.length) {
    const baseReasons = resolveReviewReasons(cfg);
    const renderDevList = (title, itemsList) => {
      if (!itemsList.length) return;
      body.createDiv({ cls: "naut-rev-subh", text: title });
      for (const r of itemsList) {
        const box = body.createDiv({ cls: "naut-rev-dev" });
        const top = box.createDiv({ cls: "naut-rev-dev-top" });
        top.createSpan({ cls: `naut-pill naut-rev-badge ${r.variance > 0 ? "is-over" : "is-under"}`, text: `×${r.ratio.toFixed(1)}` });
        const linkEl = top.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
        linkEl.onclick = () => jumpToJournalLine(app, plugin, r.path, r.line);
        top.createSpan({ cls: "naut-muted", text: `${r.day} · ${dur(r.est)}→${dur(r.actual)} (${signed(r.variance)})` });
        if (r.aiSessions > 0 || r.aiTurns > 0) {
          top.createSpan({
            cls: "naut-pill naut-rev-badge",
            text: `🤖 ${[r.aiSessions ? t("review.s_tpl", { v0: r.aiSessions }) : "", r.aiTurns ? t("review.t_tpl", { v0: r.aiTurns }) : ""].filter(Boolean).join(" · ")}`,
          });
        }
        const activeId = cfg.reviewReasons?.[r.reasonKey];
        const rowReasons = activeId && !baseReasons.some((rs) => rs.id === activeId)
          ? [...baseReasons, { id: activeId, label: resolveReviewReasonLabel(activeId, cfg) }]
          : baseReasons;
        const pills = box.createDiv({ cls: "naut-rev-pills" });
        for (const rs of rowReasons) {
          const active = activeId === rs.id;
          const p = pills.createEl("button", { cls: `naut-rev-pill${active ? " is-on" : ""}`, text: rs.label });
          p.onclick = () => {
            cfg.reviewReasons ||= {};
            if (active) delete cfg.reviewReasons[r.reasonKey];
            else cfg.reviewReasons[r.reasonKey] = rs.id;
            plugin.saveSoon?.();
            plugin._review = null;
            onMutate?.();
          };
        }
      }
    };
    renderDevList(t("reviewView.top_5_underestimated"), e.worstOver || []);
    renderDevList(t("reviewView.top_5_overestimated"), e.worstUnder || []);
    if (data.reasons?.items?.length) {
      body.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.reasons") + data.reasons.items.map((x) => t("reviewView.reason_stat_tpl", {
          v0: x.label,
          v1: x.count,
          v2: signed(x.totalVariance),
        })).join(" · "),
      });
    }
  }
}

/**
 * Render progressive, default-collapsed `<details>` drawers governed by Evidence Gates.
 */
export function renderReviewDrawers(root, { data, maturity, cfg, plugin, app, openDrawers, touchedDrawers, defaultOpenIds, onMutate }) {
  const mods = maturity.modules;
  const gates = maturity.gates;
  const tb = data.timeBudget || {};
  const fr = data.rhythm?.fragmentation || {};
  const f = data.fulfillment || {};
  const extraRowsHook = getHooks().extraReviewBudgetRows;
  const extraBudget = typeof extraRowsHook === "function" ? extraRowsHook() : [];
  const showBudgetDrawer = (tb.recordedTotal > 0 || (maturity.isFullOverride && (tb.spanTotal || 0) > 0))
    && (maturity.isFullOverride || gates.ai.ready || (tb.daily?.length || 0) > 1 || extraBudget.length > 0);

  const hasAny = mods.aiSynergy === "drawer" || mods.rhythm24h === "drawer"
    || mods.manualEstimate === "drawer" || showBudgetDrawer || mods.rollovers === "drawer";
  if (!hasAny) return null;

  const wrap = root.createDiv({ cls: "naut-rev-drawers" });
  const createDrawer = (id, title, badgeText = "") => {
    const det = wrap.createEl("details", { cls: "naut-disclosure naut-rev-drawer" });
    const isOpen = openDrawers?.has?.(id) || (!touchedDrawers?.has?.(id) && defaultOpenIds?.has?.(id));
    let ignoreInitToggle = Boolean(isOpen);
    if (isOpen) {
      det.open = true;
      det.setAttribute?.("open", "");
    }
    det.ontoggle = () => {
      if (ignoreInitToggle && det.open) {
        ignoreInitToggle = false;
        return;
      }
      ignoreInitToggle = false;
      touchedDrawers?.add?.(id);
      if (det.open) openDrawers?.add?.(id);
      else openDrawers?.delete?.(id);
    };
    const sum = det.createEl("summary", { cls: "naut-disclosure-sum naut-rev-drawer-sum" });
    sum.createSpan({ cls: "naut-rev-drawer-title", text: title });
    if (badgeText) sum.createSpan({ cls: "naut-pill naut-rev-manual-badge", text: badgeText });
    return det.createDiv({ cls: "naut-rev-drawer-body" });
  };

  if (mods.aiSynergy === "drawer") {
    const body = createDrawer("aiSynergy", t("reviewView.agent_deck_synergy_alignment_efficiency"));
    renderAiSynergyBody(body, { data, app, plugin });
  }

  if (mods.rhythm24h === "drawer") {
    const body = createDrawer("rhythm24h", t("reviewView.24h_rhythm_fragmentation"));
    if (gates.rhythm24h.ready || maturity.isFullOverride) {
      renderRhythm24hSvg(body, { data, plugin });
    }
    if (gates.rhythm24h.ready) {
      const peakStr = (data.rhythm?.peakHours || []).map((h) => `${pad(h.hour)}:00 (${dur(h.workMin)})`).join(" · ") || "—";
      const gapStr = gates.unrecordedGap.ready
        ? ((data.rhythm?.gapHours || []).map((h) => `${pad(h.hour)}:00 (${dur(h.unrecordedMin)})`).join(" · ") || "—")
        : "—";
      body.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.peak_hours_unrecorded_peaks_tpl", { v0: peakStr, v1: gapStr }) });
    }
    if (gates.focus.ready || maturity.isFullOverride) {
      body.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.avg_block_segs_task_pomodoro_tpl", {
          v0: dur(fr.avgSegMin || 0),
          v1: (fr.avgSegsPerTask || 0).toFixed(1),
          v2: fr.pomoDoneCount || 0,
          v3: fr.pomoInterruptedCount || 0,
          v4: Math.round((fr.pomoInterruptRate || 0) * 100),
          v5: (fr.avgEventsPerDay || 0).toFixed(1),
          v6: dur(fr.avgFreeBlockMin || 0),
        }),
      });
    }
    const conc = data.agentInsights?.concurrency;
    if (conc && ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0)) {
      const parCompare = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0
        ? t("reviewView.high_parallel_avg_block_vs_tpl", { v0: dur(conc.highParallelDays.avgSegMin), v1: dur(conc.lowParallelDays.avgSegMin) })
        : "";
      body.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.co_active_background_ai_concurrent_tpl", {
          v0: dur(conc.coActiveMin || 0),
          v1: dur(conc.bgAiMin || 0),
          v2: dur(conc.concurrentMin || 0),
          v3: conc.maxConcurrent || 0,
          v4: parCompare,
        }),
      });
    }
  }

  if (mods.manualEstimate === "drawer") {
    const body = createDrawer("manualEstimate", t("reviewView.drawer_manual_estimate"), t("reviewView.manual_ref_badge"));
    renderManualEstimateBody(body, { data, maturity, cfg, plugin, app, onMutate });
  }

  if (showBudgetDrawer) {
    const body = createDrawer("timeBudget", t("reviewView.time_budget_breakdown"));
    renderBudgetBreakdownSvg(body, { data, maturity, cfg, plugin });
  }

  if (mods.rollovers === "drawer") {
    const body = createDrawer("rollovers", t("reviewView.cross_day_rollovers_stalled_tasks"));
    for (const r of (f.rollovers || []).slice(0, 10)) {
      const row = body.createDiv({ cls: `naut-rev-roll${!r.done && r.daysSeen >= 3 ? " is-stalled" : ""}` });
      row.createSpan({ cls: "naut-pill naut-rev-badge", text: t("reviewView.d_tpl", { v0: r.daysSeen }) });
      const lbl = row.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
      lbl.onclick = () => jumpToJournalLine(app, plugin, r.path, r.line);
      row.createSpan({ cls: "naut-muted", text: `${r.done ? t("reviewView.done") : t("reviewView.still_open")} · ${r.latestDay}` });
    }
  }

  return wrap;
}

/**
 * Render the compact bottom Unlock Strip showing at most 3 upcoming capabilities.
 */
export function renderUnlockStrip(root, maturity) {
  if (maturity?.modules?.unlockStrip !== "visible") return null;
  const hints = maturity.unlockHints || [];
  if (!hints.length) return null;
  const text = hints.map((h) => t(h.textKey, h.params)).join(" · ");
  return root.createDiv({ cls: "naut-rev-unlock", text });
}
