import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { fmtTok } from "../../core/ai-core.js";
import { REVIEW_VIEW_TYPE } from "../../core/constants.js";
import { getHooks } from "../../core/hooks.js";
import { ONLINE_PRO_CHECK_INTERVAL_MS, PRO_BUILD_DATE, PRO_PURCHASE_URL } from "../../core/license.js";
import { formatReviewAiPrompt, formatReviewMarkdown, resolveReviewReasonLabel, resolveReviewReasons } from "../../core/review.js";
import { cleanLabel, dur, pad, signed } from "../../core/time.js";
import { splitLines } from "../../core/tokens.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { svgEl } from "../dom-helpers.js";
import { formatProPillMeta } from "../modals/pro-modal.js";
import { mountOverviewPanel } from "../overview/panel.js";

/**
 * Six-dimensional Day/Week/Month Spiral Review dashboard view.
 */
export class SpiralReviewView extends OB.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    const dm = plugin?.settings?.reviewDefaultMode;
    this.mode = (dm === "day" || dm === "week" || dm === "month") ? dm : "week";
    this.offset = 0;
    this.tab = "period";
    this._overviewCtrl = null;
  }

  getViewType() { return REVIEW_VIEW_TYPE; }
  getDisplayText() { return t("reviewView.nautilus_review"); }
  getIcon() { return "bar-chart-2"; }

  _cleanupOverview() {
    if (this._overviewCtrl) {
      this._overviewCtrl.destroy();
      this._overviewCtrl = null;
    }
  }

  async onOpen() {
    await this.plugin.refreshOnlinePro?.();
    if (this.plugin.checkProScope?.("review")?.mode !== "licensed") {
      await this.plugin.touchProTrialStart?.();
    }
    await this.render();
  }
  async onClose() {
    this._cleanupOverview();
    this.contentEl.empty();
  }

  async _ensureTodayNote() {
    if (typeof this.plugin.ensureTodayFile === "function") {
      return this.plugin.ensureTodayFile({ manualTrigger: true, missingNoticeKey: "reviewView.today_s_daily_note_does" });
    }
    const d = this.plugin.today();
    const path = this.plugin.journalPath(d);
    const file = this.app.vault.getAbstractFileByPath(path);
    return isVaultFile(file) ? file : null;
  }

  async _writeToTodayJournal(data) {
    const file = await this._ensureTodayNote();
    if (!isVaultFile(file)) return;
    const md = formatReviewMarkdown(data, this.plugin.settings);
    let targetLine = 0;
    await this.plugin.editFile(file, (lines) => {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (lines.length) lines.push("");
      targetLine = lines.length;
      lines.push(...splitLines(md));
      return 1;
    });
    await this.plugin.openLine(file, targetLine);
    new OB.Notice(t("reviewView.appended_review_card_to_today"));
  }

  async _delegateToAgent(data) {
    const promptText = formatReviewAiPrompt(data, this.plugin.settings);
    const deck = this.plugin.agentDeck();
    if (!deck || typeof deck.delegateDrop !== "function") {
      try {
        if (!(await this.plugin.host.writeClipboard(promptText))) throw new Error("clipboard unavailable");
        new OB.Notice(t("reviewView.agent_deck_delegation_unavailable_copied"));
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
      return;
    }
    const file = await this._ensureTodayNote();
    if (!isVaultFile(file)) return;
    const titleLine = `- TODO 📋 ${t("reviewView.spiral_review_checkup_tpl", { v0: data.label })}`;
    let taskLine = 0;
    await this.plugin.editFile(file, (lines) => {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (lines.length) lines.push("");
      taskLine = lines.length;
      lines.push(titleLine);
      for (const pl of splitLines(promptText)) {
        lines.push(pl.trim() ? `\t- ${pl.trim()}` : "\t");
      }
      return 1;
    });
    await this.plugin.openLine(file, taskLine);
    await deck.delegateDrop(deck.defaultTarget(), { path: file.path, line: taskLine, lineText: titleLine }, null, { newSession: true });
  }

  _renderHeader(root, pro, scope) {
    const head = root.createDiv({ cls: "naut-rev-head" });
    head.createDiv({ cls: "naut-rev-title", text: t("reviewView.nautilus_review_1") });
    const topTabs = head.createDiv({ cls: "naut-rev-seg" });
    for (const [tbId, labelKey] of [["period", "reviewView.tab_period"], ["overview", "reviewView.tab_overview"]]) {
      const b = topTabs.createEl("button", { cls: this.tab === tbId ? "is-on" : "", text: t(labelKey) });
      b.onclick = () => { if (this.tab !== tbId) { this.tab = tbId; this.render(); } };
    }
    const pillMeta = formatProPillMeta(pro);
    const pill = head.createEl("button", {
      cls: pillMeta.cls,
      text: pillMeta.text,
      attr: { type: "button", title: pillMeta.title },
    });
    pill.onclick = () => this.plugin.openProModal?.(scope, () => this.render({ keepScroll: true }));
    return head;
  }

  _renderProLockCard(root, pro, scope) {
    const expired = pro?.mode === "update_expired";
    const onlineReason = pro?.reason === "device_unbound" || pro?.reason === "service_unavailable";
    const card = root.createDiv({ cls: "naut-pro-lock" });
    card.createSpan({
      cls: "naut-pro-badge is-locked",
      text: t(onlineReason ? "pro.online_pending" : expired ? "pro.badge_expired" : "pro.badge_locked"),
    });
    card.createDiv({
      cls: "naut-pro-lock-title",
      text: t(onlineReason ? "pro.online_title" : expired ? "pro.lock_title_expired" : "pro.lock_title"),
    });
    card.createDiv({
      cls: "naut-pro-lock-desc",
      text: expired
        ? t("pro.lock_desc_expired_tpl", { v0: pro.updatesUntil || "", v1: PRO_BUILD_DATE })
        : pro.reason === "device_unbound"
          ? t("pro.online_unbound")
          : pro.reason === "service_unavailable" ? t("pro.online_unavailable") : t("pro.lock_desc"),
    });
    const actions = card.createDiv({ cls: "naut-pro-lock-actions" });
    const actBtn = actions.createEl("button", {
      cls: "mod-cta",
      text: t("pro.lock_activate_btn"),
      attr: { type: "button" },
    });
    actBtn.onclick = () => this.plugin.openProModal?.(scope, () => this.render({ keepScroll: true }));
    const buyBtn = actions.createEl("button", {
      text: t("pro.buy_early_bird"),
      attr: { type: "button" },
    });
    buyBtn.onclick = () => this.plugin.host?.openExternalUrl?.(PRO_PURCHASE_URL);
  }

  async render({ keepScroll = false, forceOnlineCheck = false } = {}) {
    const seq = (this._renderSeq = (this._renderSeq || 0) + 1);
    await this.plugin.refreshOnlinePro?.(forceOnlineCheck ? {} : { maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    if (seq !== this._renderSeq) return;
    const root = this.contentEl;
    const prevScroll = keepScroll ? root.scrollTop : 0;

    if (this.tab === "overview") {
      this._cleanupOverview();
      root.empty();
      root.addClass("naut-rev-root");
      root.addClass("is-overview");
      const pro = this.plugin.checkProScope?.("overview");
      this._renderHeader(root, pro, "overview");
      if (pro && pro.allowed === false) {
        this._renderProLockCard(root, pro, "overview");
        return;
      }
      const ovHost = root.createDiv({ cls: "naut-ov-host" });
      this._overviewCtrl = mountOverviewPanel(ovHost, this.plugin);
      return;
    }

    const proPeriod = this.plugin.checkProScope?.("review");
    if (proPeriod && proPeriod.allowed === false) {
      this._cleanupOverview();
      root.empty();
      root.addClass("naut-rev-root");
      root.removeClass?.("is-overview");
      this._renderHeader(root, proPeriod, "review");
      this._renderProLockCard(root, proPeriod, "review");
      return;
    }

    const data = await this.plugin.computePeriodReview(this.mode, this.offset);
    if (seq !== this._renderSeq) return;
    const cfg = this.plugin.settings;
    this._cleanupOverview();
    root.empty();
    root.addClass("naut-rev-root");
    root.removeClass?.("is-overview");

    const head = this._renderHeader(root, proPeriod, "review");
    const seg = head.createDiv({ cls: "naut-rev-seg" });
    for (const [m, name] of [["day", t("reviewView.day")], ["week", t("reviewView.week")], ["month", t("reviewView.month")]]) {
      const b = seg.createEl("button", { cls: this.mode === m ? "is-on" : "", text: name });
      b.onclick = () => { this.mode = m; this.offset = 0; this.render(); };
    }
    const nav = head.createDiv({ cls: "naut-rev-nav" });
    const prevBtn = nav.createEl("button", { text: "‹" });
    const curBtn = nav.createEl("button", {
      text: this.mode === "day" ? t("modals.today") : this.mode === "month" ? t("reviewView.this_mo") : t("reviewView.this_wk"),
    });
    const nextBtn = nav.createEl("button", { text: "›" });
    curBtn.disabled = this.offset === 0;
    nextBtn.disabled = this.offset >= 0;
    prevBtn.onclick = () => { this.offset -= 1; this.render(); };
    curBtn.onclick = () => { this.offset = 0; this.render(); };
    nextBtn.onclick = () => { if (this.offset < 0) { this.offset += 1; this.render(); } };
    head.createDiv({ cls: "naut-rev-range", text: data.label });

    const actions = head.createDiv({ cls: "naut-rev-actions" });
    const deck = this.plugin.agentDeck();
    const refreshBtn = actions.createEl("button", { text: t("reviewView.refresh") });
    refreshBtn.onclick = () => this.render({ keepScroll: true, forceOnlineCheck: true });
    const writeBtn = actions.createEl("button", { text: t("reviewView.append_to_journal") });
    writeBtn.onclick = () => this._writeToTodayJournal(data);
    const copyBtn = actions.createEl("button", { text: t("reviewView.copy_markdown") });
    copyBtn.onclick = async () => {
      try {
        if (!(await this.plugin.host.writeClipboard(formatReviewMarkdown(data, cfg)))) throw new Error("clipboard unavailable");
        new OB.Notice(t("reviewView.copied_markdown_review"));
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
    };
    const planBtn = actions.createEl("button", { text: t("reviewView.copy_ai_plan") });
    planBtn.onclick = (ev) => this.plugin.openAiPlanMenu?.(ev);
    if (typeof deck?.activateDashboard === "function" && deck.settings?.experimentalDashboard !== false) {
      const deckDashBtn = actions.createEl("button", { text: t("reviewView.agent_deck_dashboard") });
      deckDashBtn.onclick = () => deck.activateDashboard();
    }
    const aiBtn = actions.createEl("button", { cls: "mod-cta", text: t("reviewView.ask_primary_agent_to_review") });
    aiBtn.onclick = () => this._delegateToAgent(data);

    const e = data.estimate, tb = data.timeBudget, f = data.fulfillment, ha = data.humanAi, fr = data.rhythm.fragmentation;

    // 1. KPI cards
    const kpis = root.createDiv({ cls: "naut-rev-kpis" });
    const kpiCard = (title, mainVal, subText, tone = "") => {
      const c = kpis.createDiv({ cls: `naut-rev-kpi ${tone}` });
      c.createDiv({ cls: "naut-rev-kpi-k", text: title });
      c.createDiv({ cls: "naut-rev-kpi-v", text: mainVal });
      c.createDiv({ cls: "naut-rev-kpi-s", text: subText });
    };
    kpiCard(
      t("review.estimate_accuracy"),
      e.n ? `×${e.ratio.toFixed(2)}` : "—",
      e.n
        ? t("reviewView.tasks_close_med_tpl", { v0: e.n, v1: e.close, v2: e.median.toFixed(1) })
        : t("reviewView.no_compared_tasks_yet"),
      e.n && e.ratio > 1.2 ? "is-warn" : e.n && e.ratio <= 1.1 ? "is-ok" : "",
    );
    kpiCard(
      t("reviewView.mainline_fulfillment"),
      f.mainTotal ? `${Math.round(f.mainRate * 100)}%` : f.plannedTotal ? `${Math.round(f.plannedRate * 100)}%` : "—",
      t("reviewView.main_planned_stalled_3d_tpl", {
        v0: f.mainDone,
        v1: f.mainTotal,
        v2: f.plannedDone,
        v3: f.plannedTotal,
        v4: f.stalledCount,
      }),
      f.stalledCount > 0 ? "is-warn" : "",
    );
    kpiCard(
      t("reviewView.human_vs_ai_leverage"),
      ha.aiWallTotal ? `×${ha.leverageRatio.toFixed(1)}` : dur(ha.humanMin),
      t("reviewView.human_task_ai_agents_tok_tpl", {
        v0: dur(ha.humanMin),
        v1: dur(ha.aiTaskMin),
        v2: dur(ha.aiWallTotal),
        v3: fmtTok(ha.aiTokensTotal),
      }),
    );
    kpiCard(
      t("reviewView.focus_integrity"),
      fr.avgSegMin ? dur(fr.avgSegMin) : "—",
      t("reviewView.avg_block_pomo_events_d_tpl", {
        v0: fr.pomoDoneCount,
        v1: fr.pomoInterruptedCount,
        v2: fr.avgEventsPerDay.toFixed(1),
      }),
      fr.pomoInterruptRate > 0.35 ? "is-warn" : "",
    );

    const showTrend = cfg.reviewShowTrend !== false;
    const showRhythm = cfg.reviewShowRhythm !== false;
    const showAiSynergy = cfg.reviewShowAiSynergy !== false;

    const grid = root.createDiv({ cls: "naut-rev-grid" });
    const card = (title, span2 = false) => {
      const c = grid.createDiv({ cls: "naut-rev-card" + (span2 ? " is-wide" : "") });
      c.createDiv({ cls: "naut-rev-card-h", text: title });
      return c;
    };

    // 2. Time budget breakdown
    const extraRowsHook = getHooks().extraReviewBudgetRows;
    const extraBudget = typeof extraRowsHook === "function" ? extraRowsHook() : [];
    const budgetParts = [
      { key: "mainline", label: t("config.mainline"), color: "var(--naut-main)" },
      { key: "tasks", label: t("review.tasks"), color: "var(--naut-task)" },
      { key: "events", label: t("review.events"), color: "var(--naut-event)" },
      { key: "aiWall", label: t("review.agents"), color: "var(--naut-ai-claude)" },
      ...extraBudget,
      ...(cfg.trackGames || tb.games > 0 ? [{ key: "games", label: t("review.gaming"), color: "var(--naut-game)" }] : []),
      { key: "unrecorded", label: t("review.unrecorded"), color: "var(--background-modifier-border)" },
    ];
    const cBudget = card(t("reviewView.time_budget_breakdown"), !showTrend);
    const tbSum = tb.spanTotal || 1;
    const svgBar = svgEl("svg", { viewBox: "0 0 600 28", class: "naut-rev-svg-bar" }, cBudget);
    let bx = 0;
    for (const bp of budgetParts) {
      const val = tb[bp.key] || 0;
      if (val <= 0) continue;
      const w = Math.max(2, (val / tbSum) * 600);
      const r = svgEl("rect", {
        x: bx.toFixed(1),
        y: 2,
        width: w.toFixed(1),
        height: 22,
        rx: 3,
        fill: bp.color,
        opacity: bp.key === "unrecorded" ? "0.55" : "0.9",
      }, svgBar);
      svgEl("title", {}, r).textContent = `${bp.label}: ${dur(val)} (${Math.round((val / tbSum) * 100)}%)`;
      bx += w;
    }
    const leg = cBudget.createDiv({ cls: "naut-rev-legend" });
    for (const bp of budgetParts) {
      const val = tb[bp.key] || 0;
      const item = leg.createSpan({ cls: "naut-rev-leg-item" });
      item.createSpan({ cls: "naut-rev-dot", attr: { style: `background:${bp.color}` } });
      item.appendText(`${bp.label} ${dur(val)}`);
    }
    if (tb.daily.length > 1) {
      const maxD = Math.max(60, ...tb.daily.map((d) => d.mainline + d.tasks + d.events + d.aiWall + (d.reviewCards || 0) + d.games + d.unrecorded));
      const dCols = cBudget.createDiv({ cls: "naut-rev-daily" });
      for (const d of tb.daily) {
        const col = dCols.createDiv({
          cls: "naut-rev-dcol",
          attr: { title: `${d.dateStr}\n` + budgetParts.map((bp) => `${bp.label} ${dur(d[bp.key] || 0)}`).join(" · ") },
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

    // 3. 8-week trend line
    if (showTrend) {
      const cTrend = card(t("reviewView.8_week_estimate_ratio_trend"));
      if (data.weeklyTrend.length < 2) {
        cTrend.createDiv({ cls: "naut-muted", text: t("reviewView.needs_at_least_2_weeks") });
      } else {
        const tw = 420, th = 120, padX = 28, padY = 16;
        const svgT = svgEl("svg", { viewBox: `0 0 ${tw} ${th}`, class: "naut-rev-svg-trend" }, cTrend);
        const yFor = (ratio) => {
          const clamped = Math.max(0.3, Math.min(2.4, ratio));
          return padY + (1 - (clamped - 0.3) / (2.4 - 0.3)) * (th - padY * 2 - 14);
        };
        const y1 = yFor(1);
        svgEl("line", { x1: padX, y1, x2: tw - 12, y2: y1, stroke: "var(--text-faint)", "stroke-dasharray": "4 3", "stroke-width": 1 }, svgT);
        svgEl("text", { x: 4, y: y1 + 3, fill: "var(--text-faint)", "font-size": 9 }, svgT).textContent = "1.0×";
        const stepX = (tw - padX - 18) / Math.max(1, data.weeklyTrend.length - 1);
        const pts = data.weeklyTrend.map((w, idx) => `${(padX + idx * stepX).toFixed(1)},${yFor(w.ratio).toFixed(1)}`).join(" ");
        svgEl("polyline", { points: pts, fill: "none", stroke: "var(--naut-main)", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, svgT);
        data.weeklyTrend.forEach((w, idx) => {
          const cx = padX + idx * stepX, cy = yFor(w.ratio);
          const dot = svgEl("circle", {
            cx,
            cy,
            r: 4,
            fill: "var(--background-primary)",
            stroke: w.ratio > 1.2 ? "var(--naut-main)" : "var(--naut-task)",
            "stroke-width": 2,
          }, svgT);
          svgEl("title", {}, dot).textContent = t("reviewView.week_trend_tip_tpl", {
            v0: w.weekLabel,
            v1: w.ratio.toFixed(2),
            v2: w.n,
            v3: dur(w.sumE),
            v4: dur(w.sumA),
          });
          svgEl("text", { x: cx, y: th - 2, "text-anchor": "middle", fill: "var(--text-faint)", "font-size": 9 }, svgT).textContent = w.weekLabel.slice(-3);
        });
      }
    }

    // 4. 24h rhythm & fragmentation
    if (showRhythm) {
      const cRhythm = card(t("reviewView.24h_rhythm_fragmentation"), true);
      const maxWorkH = Math.max(15, ...data.rhythm.hourly.map((h) => h.workMin));
      const maxAiH = Math.max(15, ...data.rhythm.hourly.map((h) => h.aiMin || 0));
      const maxGapH = Math.max(15, ...data.rhythm.hourly.map((h) => h.unrecordedMin));
      const strip = cRhythm.createDiv({ cls: "naut-rev-heat" });
      for (const h of data.rhythm.hourly) {
        const concNote = h.aiConcurrentMin > 0
          ? t("reviewView.concurrent_peak_tpl", { v0: dur(h.aiConcurrentMin), v1: h.maxConcurrent })
          : "";
        const cell = strip.createDiv({
          cls: "naut-rev-hcell",
          attr: {
            title: `${pad(h.hour)}:00 · ${t("reviewView.focus")} ${dur(h.workMin)}（${t("reviewView.main")} ${dur(h.mainMin)}） · AI ${dur(h.aiMin)}${concNote} · ${t("reviewView.gap")} ${dur(h.unrecordedMin)}`,
          },
        });
        const topFill = cell.createDiv({ cls: "naut-rev-hwork" });
        topFill.style.opacity = h.workMin > 0 ? String((0.18 + 0.82 * (h.workMin / maxWorkH)).toFixed(2)) : "0.04";
        const aiFill = cell.createDiv({ cls: "naut-rev-hai" + (h.aiConcurrentMin > 0 ? " is-conc" : "") });
        aiFill.style.opacity = (h.aiMin || 0) > 0 ? String((0.18 + 0.82 * (h.aiMin / maxAiH)).toFixed(2)) : "0.04";
        const gapFill = cell.createDiv({ cls: "naut-rev-hgap" });
        gapFill.style.opacity = h.unrecordedMin > 0 ? String((0.16 + 0.7 * (h.unrecordedMin / maxGapH)).toFixed(2)) : "0.04";
        cell.createDiv({ cls: "naut-rev-hlbl", text: pad(h.hour) });
      }
      const peakStr = data.rhythm.peakHours.map((h) => `${pad(h.hour)}:00 (${dur(h.workMin)})`).join(" · ") || "—";
      const gapStr = data.rhythm.gapHours.map((h) => `${pad(h.hour)}:00 (${dur(h.unrecordedMin)})`).join(" · ") || "—";
      cRhythm.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.peak_hours_unrecorded_peaks_tpl", { v0: peakStr, v1: gapStr }) });
      cRhythm.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.avg_block_segs_task_pomodoro_tpl", {
          v0: dur(fr.avgSegMin),
          v1: fr.avgSegsPerTask.toFixed(1),
          v2: fr.pomoDoneCount,
          v3: fr.pomoInterruptedCount,
          v4: Math.round(fr.pomoInterruptRate * 100),
          v5: fr.avgEventsPerDay.toFixed(1),
          v6: dur(fr.avgFreeBlockMin),
        }),
      });
      const conc = data.agentInsights?.concurrency;
      if (conc && ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0)) {
        const parCompare = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0
          ? t("reviewView.high_parallel_avg_block_vs_tpl", {
            v0: dur(conc.highParallelDays.avgSegMin),
            v1: dur(conc.lowParallelDays.avgSegMin),
          })
          : "";
        cRhythm.createDiv({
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

    // 4.5 Agent Deck synergy diagnostics
    const aiIns = data.agentInsights;
    if (showAiSynergy && aiIns?.hasData) {
      const cAi = card(t("reviewView.agent_deck_synergy_alignment_efficiency"), true);
      const aiGrid = cAi.createDiv({ cls: "naut-rev-ai-grid" });

      const colAlign = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
      colAlign.createDiv({ cls: "naut-rev-subh", text: t("reviewView.mainline_plan_alignment") });
      const al = aiIns.alignment;
      if (al.totalSessions > 0 && al.totalAgentMin > 0) {
        const jAiMin = al.journaledAi?.agentMin || 0;
        const uMin = al.unlinked?.agentMin ?? al.adHoc?.agentMin ?? 0;
        const barEl = colAlign.createDiv({ cls: "naut-rev-align-bar" });
        const segSpec = [
          [al.mainline.agentMin, "var(--naut-main)", t("config.mainline")],
          [al.planned.agentMin, "var(--naut-task)", t("review.planned_1")],
          [jAiMin, "var(--naut-ai-claude)", t("reviewView.ai_logged")],
          [uMin, "var(--text-faint)", t("review.unlinked")],
        ];
        for (const [m, bg, lbl] of segSpec) {
          if (m <= 0) continue;
          const pct = (m / al.totalAgentMin) * 100;
          barEl.createDiv({ attr: { style: `width:${pct.toFixed(1)}%;background:${bg}`, title: `${lbl}: ${dur(m)} (${Math.round(pct)}%)` } });
        }
        const mPct = Math.round((al.mainlineRate || 0) * 100);
        const pPct = Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100);
        const jPct = Math.round((jAiMin / al.totalAgentMin) * 100);
        const uPct = Math.round((uMin / al.totalAgentMin) * 100);
        colAlign.createDiv({
          cls: "naut-rev-meta-row",
          text: t("reviewView.journaled_main_manual_ai_log_tpl", {
            v0: Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100),
            v1: mPct,
            v2: dur(al.mainline.agentMin),
            v3: pPct,
            v4: dur(al.planned.agentMin),
            v5: jPct,
            v6: dur(jAiMin),
            v7: uPct,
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
        const trkRow = (label, count, avgMin) => {
          const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
          it.createSpan({ text: label });
          it.createSpan({
            cls: "naut-muted",
            text: count ? t("reviewView.timed_avg_tpl", { v0: count, v1: dur(avgMin) }) : t("reviewView.none"),
          });
        };
        trkRow(t("reviewView.ai_tasks"), aiTrackedCount, aiTrackedAvgMin);
        trkRow(t("reviewView.human_tasks"), humanTrackedCount, humanTrackedAvgMin);
        colEff.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.add_estimates_e_g_30m") });
      } else {
        const effRow = (label, co) => {
          const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
          it.createSpan({ text: label });
          it.createSpan({
            cls: co.n && co.ratio > 1.2 ? "naut-over-text" : "naut-muted",
            text: co.n ? t("reviewView.avg_tpl", { v0: co.n, v1: co.ratio.toFixed(2), v2: dur(co.avgActual) }) : t("reviewView.no_samples"),
          });
        };
        effRow(t("reviewView.ai_assisted"), aiAssisted);
        effRow(t("reviewView.human_only"), humanOnly);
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
          lbl.onclick = () => {
            const fl = this.app.vault.getAbstractFileByPath(tk.path);
            if (isVaultFile(fl)) this.plugin.openLine(fl, tk.line);
          };
          const stats = [
            tk.aiTurns ? t("review.t_tpl", { v0: tk.aiTurns }) : "",
            tk.aiSessions ? t("review.s_tpl", { v0: tk.aiSessions }) : "",
            tk.est ? `${dur(tk.est)}→${dur(tk.actual)}` : dur(tk.actual),
          ].filter(Boolean).join(" · ");
          it.createSpan({ cls: "naut-rev-badge is-over", text: stats });
        }
      } else if (fxUnlinked.length) {
        for (const s of fxUnlinked.slice(0, 3)) {
          const it = colFric.createDiv({ cls: "naut-rev-ai-item" });
          const lbl = it.createSpan({
            cls: typeof deck?.openSessionBySid === "function" ? "naut-rev-dev-lbl" : "",
            text: s.title || s.dir,
            attr: { title: s.title || s.dir },
          });
          if (typeof deck?.openSessionBySid === "function") lbl.onclick = () => this.plugin.openAgentSession(s.sid, s.agent);
          it.createSpan({ cls: "naut-rev-badge", text: t("reviewView.t_tpl", { v0: s.turns, v1: dur(s.agentMin) }) });
        }
      } else {
        colFric.createDiv({ cls: "naut-muted", text: t("reviewView.no_high_friction_rework_flagged") });
      }
    }

    // 5. Category calibration table
    const cCat = card(t("reviewView.human_ai_split_category_calibration"), true);
    if (!e.byCat.length) {
      cCat.createDiv({ cls: "naut-muted", text: t("reviewView.add_tags_or_links_to") });
    } else {
      const tbl = cCat.createEl("table", { cls: "naut-rev-table" });
      const thr = tbl.createEl("thead").createEl("tr");
      for (const h of [
        t("reviewView.category"),
        t("reviewView.n"),
        t("reviewView.human"),
        t("reviewView.ai"),
        "Token",
        t("reviewView.ratio"),
        t("reviewView.calibration"),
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

    // 6. Over & under-estimates + reason tagging
    const baseReasons = resolveReviewReasons(cfg);
    const cDev = card(t("reviewView.over_under_estimates_reason_tagging"));
    const renderDevList = (title, itemsList) => {
      cDev.createDiv({ cls: "naut-rev-subh", text: title });
      if (!itemsList.length) {
        cDev.createDiv({ cls: "naut-muted", text: t("reviewView.none_1") });
        return;
      }
      for (const r of itemsList) {
        const box = cDev.createDiv({ cls: "naut-rev-dev" });
        const top = box.createDiv({ cls: "naut-rev-dev-top" });
        top.createSpan({ cls: `naut-rev-badge ${r.variance > 0 ? "is-over" : "is-under"}`, text: `×${r.ratio.toFixed(1)}` });
        const linkEl = top.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
        linkEl.onclick = () => {
          const fl = this.app.vault.getAbstractFileByPath(r.path);
          if (isVaultFile(fl)) this.plugin.openLine(fl, r.line);
        };
        top.createSpan({ cls: "naut-muted", text: `${r.day} · ${dur(r.est)}→${dur(r.actual)} (${signed(r.variance)})` });
        if (r.aiSessions > 0 || r.aiTurns > 0) {
          top.createSpan({
            cls: "naut-rev-badge",
            text: `🤖 ${[
              r.aiSessions ? t("review.s_tpl", { v0: r.aiSessions }) : "",
              r.aiTurns ? t("review.t_tpl", { v0: r.aiTurns }) : "",
            ].filter(Boolean).join(" · ")}`,
          });
        }
        const activeId = cfg.reviewReasons?.[r.reasonKey];
        const rowReasons = activeId && !baseReasons.some((rs) => rs.id === activeId)
          ? [...baseReasons, { id: activeId, label: resolveReviewReasonLabel(activeId, cfg) }]
          : baseReasons;
        const pills = box.createDiv({ cls: "naut-rev-pills" });
        for (const rs of rowReasons) {
          const active = activeId === rs.id;
          const p = pills.createEl("button", { cls: "naut-rev-pill" + (active ? " is-on" : ""), text: rs.label });
          p.onclick = () => {
            cfg.reviewReasons ||= {};
            if (active) delete cfg.reviewReasons[r.reasonKey];
            else cfg.reviewReasons[r.reasonKey] = rs.id;
            this.plugin.saveSoon();
            this.plugin._review = null;
            this.render({ keepScroll: true });
          };
        }
      }
    };
    renderDevList(t("reviewView.top_5_underestimated"), e.worstOver);
    renderDevList(t("reviewView.top_5_overestimated"), e.worstUnder);
    if (data.reasons.items.length) {
      cDev.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.reasons") + data.reasons.items.map((x) => t("reviewView.reason_stat_tpl", {
          v0: x.label,
          v1: x.count,
          v2: signed(x.totalVariance),
        })).join(" · "),
      });
    }

    // 7. Cross-day rollovers
    const cRoll = card(t("reviewView.cross_day_rollovers_stalled_tasks"));
    if (!f.rollovers.length) {
      cRoll.createDiv({ cls: "naut-muted", text: t("reviewView.no_recurring_rollover_tasks_found") });
    } else {
      for (const r of f.rollovers.slice(0, 10)) {
        const row = cRoll.createDiv({ cls: "naut-rev-roll" + (!r.done && r.daysSeen >= 3 ? " is-stalled" : "") });
        row.createSpan({ cls: "naut-rev-badge", text: t("reviewView.d_tpl", { v0: r.daysSeen }) });
        const lbl = row.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
        lbl.onclick = () => {
          const fl = this.app.vault.getAbstractFileByPath(r.path);
          if (isVaultFile(fl)) this.plugin.openLine(fl, r.line);
        };
        row.createSpan({ cls: "naut-muted", text: (r.done ? t("reviewView.done") : t("reviewView.still_open")) + ` · ${r.latestDay}` });
      }
    }

    if (keepScroll) root.scrollTop = prevScroll;
  }
}
