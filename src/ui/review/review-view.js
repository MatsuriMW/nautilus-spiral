import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { REVIEW_VIEW_TYPE } from "../../core/constants.js";
import { ONLINE_PRO_CHECK_INTERVAL_MS, PRO_BUILD_DATE, PRO_PURCHASE_URL, PRO_SCOPES } from "../../core/license.js";
import { DEFAULT_REVIEW_WINDOW_DAYS, formatReviewAiPrompt, formatReviewMarkdown, resolveReviewInitialState } from "../../core/review.js";
import { assessReviewMaturity } from "../../core/review-maturity.js";
import { splitLines } from "../../core/tokens.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { createFloatingTip } from "../dom-helpers.js";
import { openAgentDeckDashboardOrPrompt } from "../modals/agent-deck-modal.js";
import { formatProPillMeta } from "../modals/pro-modal.js";
import { mountOverviewPanel } from "../overview/panel.js";
import {
  bindTimelineInteractions,
  mountRangeSelector,
  mountTimelineBox,
  renderTimeline,
} from "../overview/timeline.js";
import {
  exportReviewSummaryCard,
  renderProjectAlignmentChart,
} from "./review-charts.js";
import {
  renderActionSignals,
  renderHeadlineStrip,
  renderReviewDrawers,
  renderSeedCompletedList,
  renderUnlockStrip,
} from "./review-sections.js";

const RANGE_OPTIONS = [
  { n: 7, labelKey: "overview.range_7" },
  { n: 30, labelKey: "overview.range_30" },
  { n: 60, labelKey: "overview.range_60" },
];

/**
 * Progressive Day/Week/Month Spiral Review & Long-Range Overview workspace view.
 */
export class SpiralReviewView extends OB.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    const init = resolveReviewInitialState(null, plugin?.settings?.reviewDefaultMode, {
      todayStr: plugin?.today?.()?.format?.("YYYY-MM-DD") || "",
    });
    this.mode = init.mode;
    this.offset = init.offset;
    this.customRange = init.customRange;
    this.tab = "period";
    this._overviewCtrl = null;
    this._history = null;
    this._historyPromise = null;
    this._lastData = null;
    this._tlAc = null;
    this._tlTip = null;
    this._periodAc = null;
    this._openDrawers = new Set();
    this._touchedDrawers = new Set();
    this._pendingOverviewOpts = null;
  }

  getViewType() { return REVIEW_VIEW_TYPE; }
  getDisplayText() { return t("reviewView.nautilus_review"); }
  getIcon() { return "bar-chart-2"; }

  _cleanupPeriodTimeline() {
    if (this._tlAc) {
      this._tlAc.abort();
      this._tlAc = null;
    }
    if (this._tlTip) {
      this._tlTip.destroy();
      this._tlTip = null;
    }
  }

  _cleanupPeriodUi() {
    if (this._periodAc) {
      this._periodAc.abort();
      this._periodAc = null;
    }
  }

  _cleanupOverview() {
    if (this._overviewCtrl) {
      this._overviewCtrl.destroy();
      this._overviewCtrl = null;
    }
  }

  _applyOverviewSelection(sel) {
    if (!sel?.endDate || !sel?.N) return;
    const today = this.plugin.today?.()?.startOf?.("day");
    if (sel.monthKey && today) {
      const m = OB.moment(`${sel.monthKey}-01`, "YYYY-MM-DD").startOf("month");
      if (m.isValid?.()) {
        this.mode = "month";
        this.customRange = null;
        this.offset = Math.min(0, m.diff(today.clone().startOf("month"), "months"));
        return;
      }
    }
    if (sel.N === 1 && today) {
      const d = OB.moment(sel.endDate, "YYYY-MM-DD").startOf("day");
      if (d.isValid?.()) {
        this.mode = "day";
        this.customRange = null;
        this.offset = Math.min(0, d.diff(today, "days"));
        return;
      }
    }
    this.mode = "custom";
    this.customRange = { endDate: sel.endDate, days: sel.N };
    this.offset = 0;
  }

  _currentOverviewSeed(data = null) {
    const src = data || this._lastData;
    const endDate = src?.endDate || (this.mode === "custom" ? this.customRange?.endDate : null) || null;
    const nDays = src?.daysCount || (this.mode === "custom" ? this.customRange?.days : null);
    return {
      ...(endDate ? { initialEndDate: endDate } : {}),
      ...(nDays ? { initialN: nDays } : {}),
      ...(this._history?.model ? { initialModelRes: this._history } : {}),
    };
  }

  async _ensureSharedHistory({ forceRefresh = false, onReady = null } = {}) {
    if (typeof this.plugin?.loadOverview !== "function") return null;
    if (!forceRefresh && this._history?.model) {
      onReady?.(this._history);
      if (!this._history.loadingMore) return this._history;
    }
    if (!forceRefresh && this._historyPromise) {
      const res = await this._historyPromise;
      onReady?.(res);
      return res;
    }
    const run = (async () => {
      try {
        const [meta, res] = await Promise.all([
          typeof this.plugin.loadOverviewMeta === "function" ? this.plugin.loadOverviewMeta() : Promise.resolve(null),
          this.plugin.loadOverview({
            totalDays: 400,
            initialDays: 90,
            forceRefresh,
            onUpdate: (upd) => {
              this._history = { ...upd, meta: meta || this._history?.meta || null, loadingMore: upd.done === undefined ? upd.loadingMore : !upd.done };
              onReady?.(this._history);
            },
          }),
        ]);
        this._history = { ...res, meta: meta || null, loadingMore: res.done === undefined ? res.loadingMore : !res.done };
        onReady?.(this._history);
        return this._history;
      } catch (e) {
        console.error("[nautilus-spiral] shared timeline load failed", e);
        return null;
      } finally {
        this._historyPromise = null;
      }
    })();
    this._historyPromise = run;
    return run;
  }

  _mountPeriodTimeline(tlCard, { data, rangeEl, rangeCtrl, hist, cfg }) {
    const days = hist?.model?.days || [];
    const activeCount = days.filter((d) => d.has || d.aiMin > 0).length;
    if (!days.length || (activeCount < 2 && cfg?.reviewDisplayMode !== "full")) {
      tlCard.addClass?.("is-hidden");
      return;
    }
    tlCard.removeClass?.("is-hidden");
    tlCard.empty();
    this._cleanupPeriodTimeline();

    const doc = tlCard.ownerDocument || document;
    const ac = new AbortController();
    this._tlAc = ac;
    const tip = createFloatingTip(doc, "naut-float-tip");
    this._tlTip = tip;
    const showTip = tip.show;
    const hideTip = tip.hide;

    const map = hist.model.dayIdxMap;
    const endIdx = (data.endDate && map?.has?.(data.endDate)) ? map.get(data.endDate) : (days.length - 1);
    const startIdx = (data.startDate && map?.has?.(data.startDate))
      ? map.get(data.startDate)
      : Math.max(0, endIdx - Math.max(1, data.daysCount || DEFAULT_REVIEW_WINDOW_DAYS) + 1);
    const nDays = Math.max(1, endIdx - startIdx + 1);
    const tlState = { model: hist.model, meta: hist.meta || {}, focus: endIdx, end: endIdx, N: nDays };

    rangeCtrl?.sync({
      n: data.daysCount || nDays,
      isMonth: this.mode !== "custom",
      maxDays: Math.min(400, days.length),
    });

    const tl = mountTimelineBox(tlCard, {
      doc,
      compact: true,
      hintText: t("reviewView.tl_hint_period"),
      helpTip: null,
      signal: ac.signal,
      onResize: () => renderTimeline(tl.svg, tlState, tl, { compact: true }),
    });
    renderTimeline(tl.svg, tlState, tl, { compact: true });

    const previewSpan = (a, b) => {
      const da = days[a]?.date;
      const db = days[b]?.date;
      if (!da || !db) return;
      const span = Math.max(1, b - a + 1);
      rangeEl?.setText(span === 1 ? da : t("overview.range_span_tpl", { v0: da, v1: db, v2: span }));
    };
    const today = this.plugin.today?.()?.startOf?.("day");
    const commitRange = (a, b) => {
      const span = Math.max(1, b - a + 1);
      const endDate = days[b]?.date;
      if (!endDate) return;
      if (span === 1 && today) {
        this.mode = "day";
        this.customRange = null;
        this.offset = Math.min(0, OB.moment(endDate, "YYYY-MM-DD").startOf("day").diff(today, "days"));
      } else {
        this.mode = "custom";
        this.customRange = { endDate, days: span };
        this.offset = 0;
      }
      this.render({ keepScroll: true });
    };

    bindTimelineInteractions(tl.svg, tlState, {
      onPickDay: (idx) => {
        tlState.focus = idx;
        tlState.end = idx;
        renderTimeline(tl.svg, tlState, tl, { compact: true });
        previewSpan(Math.max(0, tlState.end - tlState.N + 1), tlState.end);
      },
      onCommitPick: (idx) => commitRange(Math.max(0, idx - tlState.N + 1), idx),
      onResizeRange: (a, b) => {
        tlState.end = b;
        tlState.focus = b;
        tlState.N = Math.max(1, b - a + 1);
        renderTimeline(tl.svg, tlState, tl, { compact: true });
        previewSpan(a, b);
        rangeCtrl?.sync({ n: tlState.N, isMonth: false, maxDays: Math.min(400, days.length) });
      },
      onCommitRange: (a, b) => commitRange(a, b),
      onSelectMonth: (ymKey) => {
        if (!today) return;
        const m = OB.moment(`${ymKey}-01`, "YYYY-MM-DD").startOf("month");
        if (!m.isValid?.()) return;
        this.mode = "month";
        this.customRange = null;
        this.offset = Math.min(0, m.diff(today.clone().startOf("month"), "months"));
        hideTip();
        this.render({ keepScroll: true });
      },
      onShowTip: showTip,
      onHideTip: hideTip,
    }, ac.signal);
  }

  async onOpen() {
    this.plugin?.onReviewViewOpen?.();
    await this.plugin.refreshOnlinePro?.();
    if (this.plugin.checkProScope?.("review")?.mode !== "licensed") {
      await this.plugin.touchProTrialStart?.();
    }
    await this.render();
  }

  async onClose() {
    this._cleanupPeriodTimeline();
    this._cleanupPeriodUi();
    this._cleanupOverview();
    this._history = null;
    this._historyPromise = null;
    this._lastData = null;
    this._pendingOverviewOpts = null;
    this.contentEl.empty();
    this.plugin?.onReviewViewClose?.();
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
    const deck = this.plugin.agentDeck?.();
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
      const b = topTabs.createEl("button", { cls: this.tab === tbId ? "is-on" : "", text: t(labelKey), attr: { type: "button" } });
      b.onclick = () => {
        if (this.tab === tbId) return;
        if (tbId === "overview") {
          this._pendingOverviewOpts = { ...(this._pendingOverviewOpts || {}), ...this._currentOverviewSeed() };
        } else {
          const ovSel = this._overviewCtrl?.getSelection?.();
          const ovHist = this._overviewCtrl?.getHistory?.();
          if (ovHist?.model) this._history = ovHist;
          this._applyOverviewSelection(ovSel);
        }
        this.tab = tbId;
        this.render();
      };
    }
    const pillMeta = formatProPillMeta(pro);
    const pillTitle = pillMeta.title ? `${pillMeta.title}\n${t("proPage.pill_click_hint")}` : t("proPage.pill_click_hint");
    const pill = head.createEl("button", {
      cls: pillMeta.cls,
      text: pillMeta.text,
      attr: { type: "button", title: pillTitle },
    });
    pill.onclick = () => {
      if (typeof this.plugin.openProSettings === "function") {
        this.plugin.openProSettings(scope, () => this.render({ keepScroll: true }));
      } else {
        this.plugin.openProModal?.(scope, () => this.render({ keepScroll: true }));
      }
    };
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
    if (typeof this.plugin.openProSettings === "function") {
      const proPageBtn = actions.createEl("button", {
        text: t("proPage.open_pro_settings_btn"),
        attr: { type: "button" },
      });
      proPageBtn.onclick = () => this.plugin.openProSettings(scope, () => this.render({ keepScroll: true }));
    }
    const buyBtn = actions.createEl("button", {
      text: t("pro.buy_early_bird"),
      attr: { type: "button" },
    });
    buyBtn.onclick = () => this.plugin.host?.openExternalUrl?.(PRO_PURCHASE_URL);
  }

  async _forceRefresh() {
    this.plugin?.invalidateReviewCaches?.();
    this._history = null;
    this._historyPromise = null;
    await this.render({ keepScroll: true, forceOnlineCheck: true });
  }

  _openMoreMenu(ev, anchorBtn, { data, maturity, cfg, heroEl, root }) {
    const doc = root.ownerDocument;
    const win = doc?.defaultView || (typeof window !== "undefined" ? window : null);
    const deck = this.plugin.agentDeck?.();
    const menu = new OB.Menu();

    menu.addItem((mi) => mi.setTitle(t("reviewView.refresh")).onClick(() => this._forceRefresh()));
    menu.addItem((mi) => mi.setTitle(t("reviewView.append_to_journal")).onClick(() => this._writeToTodayJournal(data)));
    menu.addItem((mi) => mi.setTitle(t("reviewView.copy_markdown")).onClick(async () => {
      try {
        if (!(await this.plugin.host.writeClipboard(formatReviewMarkdown(data, cfg)))) throw new Error("clipboard unavailable");
        new OB.Notice(t("reviewView.copied_markdown_review"));
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
    }));

    menu.addItem((mi) => {
      mi.setTitle(t("reviewView.copy_ai_plan"));
      if (typeof mi.setSubmenu === "function" && this.plugin.host?.isDesktop?.() !== false) {
        const sub = mi.setSubmenu();
        sub.addItem((si) => si.setTitle(t("reviewView.ai_plan_menu_today")).onClick(() => this.plugin.copyAiPlanPrompt?.({ offset: 0 })));
        sub.addItem((si) => si.setTitle(t("reviewView.ai_plan_menu_tomorrow")).onClick(() => this.plugin.copyAiPlanPrompt?.({ offset: 1 })));
        if (typeof deck?.delegateDrop === "function") {
          sub.addSeparator();
          sub.addItem((si) => si.setTitle(t("reviewView.ai_plan_menu_delegate")).onClick(() => this.plugin.delegateAiPlanPrompt?.({ offset: 0 })));
        }
        sub.addSeparator();
        sub.addItem((si) => si.setTitle(t("reviewView.ai_plan_menu_skill")).onClick(() => this.plugin.copyAiPlannerSkill?.()));
      } else {
        mi.onClick(() => this.plugin.openAiPlanMenu?.(ev));
      }
    });

    if (deck?.settings?.experimentalDashboard !== false) {
      menu.addItem((mi) => mi.setTitle(t("reviewView.agent_deck_dashboard")).onClick(() => openAgentDeckDashboardOrPrompt(this.plugin)));
    }

    menu.addSeparator();
    menu.addItem((mi) => {
      mi.setTitle(t("reviewView.export_summary_card"));
      if (typeof mi.setSubmenu === "function" && this.plugin.host?.isDesktop?.() !== false) {
        const sub = mi.setSubmenu();
        sub.addItem((si) => si.setTitle(t("spiral.export_copy_image")).onClick(() => exportReviewSummaryCard({ data, maturity, heroEl, hostEl: root, doc, win, plugin: this.plugin, mode: "copy" })));
        sub.addItem((si) => si.setTitle(t("spiral.export_save_png")).onClick(() => exportReviewSummaryCard({ data, maturity, heroEl, hostEl: root, doc, win, plugin: this.plugin, mode: "save" })));
      } else {
        mi.onClick(() => exportReviewSummaryCard({ data, maturity, heroEl, hostEl: root, doc, win, plugin: this.plugin, mode: "save" }));
      }
    });

    menu.addSeparator();
    const curDensity = cfg.reviewDisplayMode === "full" ? "full" : "auto";
    for (const [val, key] of [["auto", "reviewView.density_auto"], ["full", "reviewView.density_full"]]) {
      menu.addItem((mi) => {
        mi.setTitle(t(key));
        if (curDensity === val && typeof mi.setChecked === "function") mi.setChecked(true);
        mi.onClick(() => {
          cfg.reviewDisplayMode = val;
          this.plugin.saveSoon?.();
          this.render({ keepScroll: true });
        });
      });
    }
    if (typeof this.plugin.openProSettings === "function") {
      menu.addSeparator();
      menu.addItem((mi) => mi.setTitle(t("proPage.open_pro_settings_menu")).onClick(() => {
        this.plugin.openProSettings("review", () => this.render({ keepScroll: true }));
      }));
    }

    if (anchorBtn && typeof anchorBtn.getBoundingClientRect === "function" && typeof menu.showAtPosition === "function") {
      const r = anchorBtn.getBoundingClientRect();
      menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
    } else {
      menu.showAtMouseEvent(ev);
    }
  }

  refreshVisualTheme() {
    if (this.tab === "overview" && this._overviewCtrl?.repaint) {
      this._overviewCtrl.repaint();
      return;
    }
    this.render({ keepScroll: true });
  }

  async render({ keepScroll = false, forceOnlineCheck = false } = {}) {
    const seq = (this._renderSeq = (this._renderSeq || 0) + 1);
    await this.plugin.refreshOnlinePro?.(forceOnlineCheck ? {} : { maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    if (seq !== this._renderSeq) return;
    const root = this.contentEl;
    const prevScroll = keepScroll ? root.scrollTop : 0;

    if (this.tab === "overview") {
      const prevOvSel = this._overviewCtrl?.getSelection?.();
      const prevOvHist = this._overviewCtrl?.getHistory?.();
      if (prevOvHist?.model) this._history = prevOvHist;
      this._cleanupPeriodTimeline();
      this._cleanupPeriodUi();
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
      const ovOpts = {
        ...(this._history?.model ? { initialModelRes: this._history } : {}),
        ...(prevOvSel?.endDate ? { initialEndDate: prevOvSel.endDate } : {}),
        ...(prevOvSel?.N ? { initialN: prevOvSel.N } : {}),
        ...(this._pendingOverviewOpts || {}),
      };
      this._pendingOverviewOpts = null;
      this._overviewCtrl = mountOverviewPanel(ovHost, this.plugin, ovOpts);
      if (keepScroll && prevScroll > 0) root.scrollTop = prevScroll;
      return;
    }

    const proPeriod = this.plugin.checkProScope?.("review");
    if (proPeriod && proPeriod.allowed === false) {
      this._cleanupPeriodTimeline();
      this._cleanupPeriodUi();
      this._cleanupOverview();
      root.empty();
      root.addClass("naut-rev-root");
      root.removeClass?.("is-overview");
      this._renderHeader(root, proPeriod, "review");
      this._renderProLockCard(root, proPeriod, "review");
      return;
    }

    const data = await this.plugin.computePeriodReview(this.mode, this.offset, this.mode === "custom" ? this.customRange : null);
    if (seq !== this._renderSeq) return;
    this._lastData = data;
    const cfg = this.plugin.settings;
    this._cleanupPeriodTimeline();
    this._cleanupPeriodUi();
    this._cleanupOverview();
    this._periodAc = typeof AbortController === "function" ? new AbortController() : null;
    root.empty();
    root.addClass("naut-rev-root");
    root.removeClass?.("is-overview");

    const head = this._renderHeader(root, proPeriod, "review");
    const seg = head.createDiv({ cls: "naut-rev-seg" });
    for (const [m, name] of [["day", t("reviewView.day")], ["week", t("reviewView.week")], ["month", t("reviewView.month")]]) {
      const b = seg.createEl("button", { cls: this.mode === m ? "is-on" : "", text: name, attr: { type: "button" } });
      b.onclick = () => { this.mode = m; this.customRange = null; this.offset = 0; this.render(); };
    }
    const todayStr = this.plugin.today?.()?.format?.("YYYY-MM-DD") || "";
    const rangeSeg = head.createSpan({ cls: "naut-seg-ctrl naut-rev-range-seg" });
    const rangeCtrl = mountRangeSelector(rangeSeg, {
      presets: RANGE_OPTIONS,
      onSelect: (n) => {
        this.mode = "custom";
        this.customRange = { endDate: data?.endDate || todayStr, days: n };
        this.offset = 0;
        this.render({ keepScroll: true });
      },
    });
    rangeCtrl.sync({
      n: data?.daysCount || this.customRange?.days || DEFAULT_REVIEW_WINDOW_DAYS,
      isMonth: this.mode !== "custom",
      maxDays: Math.min(400, this._history?.model?.days?.length || 400),
    });

    const nav = head.createDiv({ cls: "naut-rev-nav" });
    const prevBtn = nav.createEl("button", { text: "‹", attr: { type: "button" } });
    const curBtn = nav.createEl("button", {
      text: (this.mode === "day" || this.mode === "custom")
        ? t("modals.today")
        : this.mode === "month"
          ? t("reviewView.this_mo")
          : t("reviewView.this_wk"),
      attr: { type: "button" },
    });
    const nextBtn = nav.createEl("button", { text: "›", attr: { type: "button" } });
    if (this.mode === "custom") {
      const curEnd = data?.endDate || this.customRange?.endDate || todayStr;
      const curDays = data?.daysCount || this.customRange?.days || DEFAULT_REVIEW_WINDOW_DAYS;
      const atLatest = !curEnd || !todayStr || curEnd >= todayStr;
      curBtn.disabled = atLatest;
      nextBtn.disabled = atLatest;
      prevBtn.onclick = () => {
        const nextEnd = OB.moment(curEnd, "YYYY-MM-DD").subtract(curDays, "days").format("YYYY-MM-DD");
        this.customRange = { endDate: nextEnd, days: curDays };
        this.render({ keepScroll: true });
      };
      curBtn.onclick = () => {
        this.customRange = { endDate: todayStr, days: curDays };
        this.render({ keepScroll: true });
      };
      nextBtn.onclick = () => {
        if (atLatest) return;
        const shifted = OB.moment(curEnd, "YYYY-MM-DD").add(curDays, "days");
        const nextEnd = shifted.format("YYYY-MM-DD") > todayStr ? todayStr : shifted.format("YYYY-MM-DD");
        this.customRange = { endDate: nextEnd, days: curDays };
        this.render({ keepScroll: true });
      };
    } else {
      curBtn.disabled = this.offset === 0;
      nextBtn.disabled = this.offset >= 0;
      prevBtn.onclick = () => { this.offset -= 1; this.render(); };
      curBtn.onclick = () => { this.offset = 0; this.render(); };
      nextBtn.onclick = () => { if (this.offset < 0) { this.offset += 1; this.render(); } };
    }
    const rangeEl = head.createDiv({ cls: "naut-rev-range", text: data.label });

    const streamAllowed = this.plugin.checkProScope?.(PRO_SCOPES.OVERVIEW_STREAM)?.allowed !== false;
    const maturity = assessReviewMaturity(data, data.historyStats, {
      displayMode: cfg.reviewDisplayMode || "auto",
      streamAllowed,
      showTrend: cfg.reviewShowTrend !== false,
      showRhythm: cfg.reviewShowRhythm !== false,
      showAiSynergy: cfg.reviewShowAiSynergy !== false,
    });

    const actions = head.createDiv({ cls: "naut-rev-actions" });
    const aiBtn = actions.createEl("button", { cls: "mod-cta", text: t("reviewView.ask_primary_agent_to_review"), attr: { type: "button" } });
    aiBtn.onclick = () => this._delegateToAgent(data);
    const refreshTip = t("reviewView.refresh").replace(/^↻\s*/, "");
    const refreshBtn = actions.createEl("button", {
      cls: "naut-rev-icon-btn",
      attr: { type: "button", title: refreshTip, "aria-label": refreshTip },
    });
    if (OB.setIcon) OB.setIcon(refreshBtn, "refresh-cw");
    else refreshBtn.setText("↻");
    refreshBtn.onclick = () => this._forceRefresh();
    const moreBtn = actions.createEl("button", {
      cls: "naut-rev-more-btn",
      text: "⋯",
      attr: { type: "button", title: t("reviewView.more_actions"), "aria-label": t("reviewView.more_actions") },
    });

    const onJumpOverview = ({ view = "stream", facet = null, solo = null } = {}) => {
      this.tab = "overview";
      this._pendingOverviewOpts = {
        ...this._currentOverviewSeed(data),
        initialView: view,
        ...(facet ? { initialFacet: facet } : {}),
        ...(solo ? { initialSolo: solo } : {}),
      };
      this.render();
    };

    const tlCard = root.createDiv({ cls: "naut-rev-tl-card is-hidden" });
    renderHeadlineStrip(root, maturity, { signal: this._periodAc?.signal });

    const grid = root.createDiv({ cls: "naut-rev-grid" });
    const hasProjHero = maturity.modules.projectAlignment === "hero";
    const heroEl = hasProjHero
      ? renderProjectAlignmentChart(grid, { data, maturity, cfg, plugin: this.plugin, onJumpOverview })
      : null;
    const sideParent = hasProjHero ? grid.createDiv({ cls: "naut-rev-side-stack" }) : grid;
    const wideSide = !hasProjHero;
    if (maturity.stage === "seed") {
      renderSeedCompletedList(sideParent, { data, app: this.app, plugin: this.plugin, wide: wideSide });
    }
    renderActionSignals(sideParent, { maturity, app: this.app, plugin: this.plugin, onJumpOverview, wide: wideSide });

    moreBtn.onclick = (ev) => this._openMoreMenu(ev, moreBtn, { data, maturity, cfg, heroEl, root });

    renderReviewDrawers(root, {
      data,
      maturity,
      cfg,
      plugin: this.plugin,
      app: this.app,
      openDrawers: this._openDrawers,
      touchedDrawers: this._touchedDrawers,
      defaultOpenIds: this.mode === "day" ? new Set(["rhythm24h"]) : null,
      onMutate: () => this.render({ keepScroll: true }),
    });
    renderUnlockStrip(root, maturity);

    if (keepScroll) root.scrollTop = prevScroll;

    this._ensureSharedHistory({
      forceRefresh: forceOnlineCheck,
      onReady: (hist) => {
        if (seq !== this._renderSeq || this.tab !== "period" || tlCard.isConnected === false) return;
        this._mountPeriodTimeline(tlCard, { data, rangeEl, rangeCtrl, hist, cfg });
      },
    });
  }
}
