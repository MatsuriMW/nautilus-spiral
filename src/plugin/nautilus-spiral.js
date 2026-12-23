import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { DEFAULTS, REVIEW_VIEW_TYPE, VIEW_TYPE } from "../core/constants.js";
import { getHooks } from "../core/hooks.js";
import { ganttOf, kwChanges, kwCue, kwSnapshot, mainOf, openTasks, parseJournal } from "../core/journal.js";
import { isAiSubtreeTask, upsertAutoClockLine } from "../core/timing-rules.js";
import { findBlockIdLine, inJournalDir, joinFolder, splitLines, trimSlash } from "../core/tokens.js";
import { applyWork, fill, schedule } from "../core/schedule.js";
import { resolveReviewInitialState } from "../core/review.js";
import { msToNextMinute } from "../core/spiral-math.js";
import {
  journalDayCutoff,
  normalize,
  parseDuration,
  parseProgress,
  stripDuration,
  stripProgress,
  workKey,
} from "../core/time.js";
import { isValidDiscordWebhook } from "../core/validation.js";
import { ObsidianAgentDeckBridge, extractAutoKeysFromState } from "../protocol/agent-deck.js";
import { CLIENT_BRIDGE_SCHEMA_VERSION } from "../protocol/contracts.js";
import { createNautilusSpiralApi } from "../protocol/plugin-api.js";
import { JournalWriteQueue } from "../storage/journal-queue.js";
import {
  SETTINGS_SCHEMA_VERSION,
  SettingsStore,
  serializeSettingsPayload,
} from "../storage/settings-store.js";
import { GoogleCalendar } from "../host/calendar-google.js";
import { IcalCalendar, feedLinesFromSecret } from "../host/calendar-ical.js";
import { MacCalendar } from "../host/calendar-mac.js";
import { defaultHost, isPhoneHost } from "../host/desktop-adapter.js";
import { buildTerminalResumeCommand, clearHostTimeout, hostManagesPluginUpdates, setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { registerPluginStyles } from "../host/plugin-styles.js";
import { createProActivationClient } from "../host/pro-activation.js";
import { blip } from "../host/sound.js";
import { registerSpiralEmbedsPlugin } from "../editor/embed-spiral.js";
import { createKwLiveExtension } from "../editor/kw-live.js";
import { createMainSliderExtension } from "../editor/main-slider.js";
import {
  createPriorityAutoExtension,
  createPriorityBadgeExtension,
  registerPriorityMarkdownPostProcessor,
} from "../editor/priority-dom.js";
import {
  createWidgetIdHideExtension,
  registerWidgetIdMarkdownPostProcessor,
} from "../editor/widget-id-dom.js";
import { lucideWatch } from "../ui/dom-helpers.js";
import { BoundsModal } from "../ui/modals/bounds-modal.js";
import { ProModal } from "../ui/modals/pro-modal.js";
import { QuickPanel } from "../ui/modals/quick-panel.js";
import { StatusModal } from "../ui/modals/status-modal.js";
import { SpiralReviewView } from "../ui/review/review-view.js";
import { SpiralSettings } from "../ui/settings/settings-tab.js";
import { exportActiveSpiralImage } from "../ui/export/spiral-image.js";
import { exportActiveSpiralPlayback } from "../ui/export/spiral-playback.js";
import { SpiralView } from "../ui/spiral/view.js";
import { applyVisualTheme, clearVisualTheme } from "../ui/theme-tokens.js";
import {
  applyDaySchedule,
  applySharedSpiralJournalPolicy,
  buildJournalInitialContent,
  detectAndSyncJournalConfig,
  editJournalFile,
  editJournalTasks,
  ensureOrCreateTodayJournal,
  ensureTodayJournal,
  evaluateJournalDay,
  findJournalSourceView,
  getEffectiveJournalPolicy,
  getJournalKey,
  getJournalPath,
  getJournalSeed,
  getOwnSpiralJournalPolicy,
  getParsedSpiralJournal,
  getTodayMoment,
  openSpiralItem,
  openTodayJournal,
  prepareSpiralDayData,
  promptSpiralJournalPolicyIfNeeded,
  readEffectiveJournalContent,
  readJournalContent,
  readLiveJournalContent,
  resolveJournalMirrorLines,
  setDayBounds,
  updateSpiralJournalPolicy,
  writeJournalContent,
  writeJournalUnlocked,
} from "./journal-service.js";
import {
  getCalendarForDate,
  loadCalendarForDate,
  mergeCalendarItems,
  useGoogleCalendar,
  useIcalCalendar,
  useMacCalendar,
} from "./calendar-service.js";
import {
  checkStaleDoing,
  enforceDoingLimit,
  flushClockWriteback,
  handleJournalFileChange,
  observeJournalTiming,
  pauseTasks,
  queueClockWriteback,
  touchDoingKey,
} from "./doing-controller.js";
import {
  checkMainlineGoals,
  getMainlineHistory,
  handleStatusBarClick,
  nudgeMainline,
  promptMainlineGoal,
  recordMainlineForDay,
  refreshStatusCapacity,
  setupStatusBarItem,
  tickMainline,
  tickStatusBar,
} from "./status-main-controller.js";
import {
  ONLINE_PRO_CHECK_INTERVAL_MS,
  PRO_SCOPES,
} from "../core/license.js";
import {
  activateProLicense,
  checkProScope,
  clearProLicense,
  initProLicense,
  requireProFeature,
  touchProTrialStart,
} from "./license-service.js";
import { clearOnlineLicense, nextOnlineCheckDelayMs, refreshOnlineLicense } from "./online-license.js";
import {
  accessPluginSecret, applySecretStoragePolicy, buildPluginDebugInfo, checkPluginUpdates,
  copyPluginDebugInfo, dismissScheduleCheckin, handleLeftSpiralPanelVisit, openProSettings,
  openWelcomeGuideNote, pruneStoredLogs, recordScheduleCheckinFirstDay,
  registerScheduleCheckinLifecycle, registerVisibilityLifecycle, shouldAutoOpenGuide, showUpdatePrompt,
} from "./lifecycle-tools.js";
import {
  buildCapacityText,
  buildDayTail,
  buildTelegramReport,
  flushNotifications,
  markDayBoundary,
  playNotificationSound,
  queueNotification,
  renderSpiralPng,
  sayNotification,
  sendDiscordNotification,
  sendTelegramWithSpiral,
  showLocalNotification,
} from "./notifier.js";
import {
  aiBytesSignature,
  aiCalendarSig,
  copyAiCacheFields,
  getOrScanAiUsage,
  loadAiFileCache,
  prepAiCacheSavePayload,
  buildAiCachePayload,
  runAiUsageScan,
  saveAiFileCache,
  saveAiFileCacheSync,
} from "./ai-cache.js";
import { pollActiveGames, readGameLogStore, stopSteamLogWatcher } from "./game-cache.js";
import { focusActiveTask, openLineInRightSplit, runJournalTidy, undoLastTidy } from "./tidy-controller.js";
import {
  completePomodoroSession,
  ensurePomodoroState,
  findActiveDoingTaskRef,
  openPomodoroTaskLine,
  recordPomodoroWorkSpan,
  resumePomodoroDoingState,
  setPomodoroCustomMinutes,
  setPomodoroPresetState,
  setPomodoroTaskKeywordState,
  startPomodoroSession,
  startPomodoroSessionAtCursor,
  stopPomodoroSession,
  tickPomodoroTimer,
} from "./pomodoro-controller.js";
import {
  buildAiPlanningContextForDay,
  buildDayReviewStatusData,
  cancelReviewMemoryRelease,
  computeEstimatedVsActualReview,
  computePeriodReviewDashboard,
  copyAiPlannerSkill,
  copyAiPlanningPrompt,
  delegateAiPlanningPrompt,
  openAiPlanMenu,
  releaseReviewMemory,
  scheduleReviewMemoryRelease,
  showDoingAiModal,
} from "./review-runner.js";
import {
  appendOverviewNoteToJournal,
  appendOverviewSuggestionToToday,
  loadOverviewHistory,
  loadOverviewMeta,
  openDayInSpiral,
  saveOverviewMeta,
} from "./overview-service.js";
import {
  applyWidgetCommand,
  assignWidgetIds,
  buildWidgetClientSnapshot,
  createPlanNote,
  detectActiveWidgetUsage,
  ensureWidgetInboxWatcher,
  markWidgetUsed,
  processWidgetInbox,
  scanVaultTodos,
  stopWidgetInboxWatcher,
  tickWidgetExport,
  triggerWidgetReload,
} from "./widget-bridge.js";

/**
 * Nautilus Spiral Obsidian Plugin orchestrator.
 * Delegates pure scheduling/parsing to `src/core/`, host side effects to `src/host/`,
 * cross-plugin contracts to `src/protocol/`, settings/write queues to `src/storage/`,
 * and views/modals to `src/ui/` and `src/editor/`.
 */
export default class NautilusSpiral extends OB.Plugin {
  get host() {
    if (!this._host) this._host = defaultHost;
    return this._host;
  }

  setHost(host) {
    this._host = host || defaultHost;
    return this._host;
  }

  get store() {
    if (!this._store) this._store = new SettingsStore(DEFAULTS);
    return this._store;
  }

  get journalQueue() {
    if (!this._journalQueue) this._journalQueue = new JournalWriteQueue();
    return this._journalQueue;
  }

  get agentDeckBridge() {
    if (!this._agentDeckBridge) {
      this._agentDeckBridge = new ObsidianAgentDeckBridge(
        () => this.agentDeck(),
        (dayKey, format) => {
          const d = OB.moment(dayKey, format || this.settings?.format, true);
          return d.isValid() ? d.format("YYYY_MM_DD") : "";
        },
        () => this.app?.plugins?.manifests?.["agent-deck"] || null,
      );
    }
    return this._agentDeckBridge;
  }

  async saveData(data) {
    const payload = serializeSettingsPayload(data ?? this.settings, DEFAULTS);
    return super.saveData(payload);
  }

  async onload() {
    const loaded = await this.loadData();
    const mig = this.store.load(loaded, DEFAULTS);
    this.settings = this.store.settings;

    if (mig.meta.clearedLegacyWebhook && mig.meta.legacyWebhook) {
      const legacyWebhook = mig.meta.legacyWebhook;
      const hasKeychain = typeof this.app?.secretStorage?.getSecret === "function";
      if (hasKeychain && isValidDiscordWebhook(legacyWebhook) && !this.secret("discord-webhook")) {
        this.secret("discord-webhook", legacyWebhook);
      } else if (!hasKeychain && isValidDiscordWebhook(legacyWebhook)) {
        try {
          new OB.Notice(t("plugin.legacy_discord_webhook_in_data"), 10000);
        } catch { /* ignore in test harness */ }
      }
    }
    if (applySecretStoragePolicy(this) || mig.meta.needsSave) await this.saveData(this.settings);
    this.ensurePomodoro();
    registerPluginStyles(this);
    this.applyColors();
    lucideWatch(this, window);
    this.registerEvent(this.app.workspace.on("window-open", (w) => {
      lucideWatch(this, w.win);
      this.applyColors(w.doc);
    }));
    this.registerEvent(this.app.workspace.on("css-change", () => { if (!this._unloaded) this.refreshReviewViews({ themeOnly: true }); }));
    getHooks().soundSamplesLoader?.(this.app);

    this.states = new Map();
    this.pastDayCache = new Map();
    this.cal = new MacCalendar(this.host);
    const http = async (req) => {
      const r = await OB.requestUrl({ ...req, throw: false });
      let json = null, text = "";
      try { json = r.json; } catch { /* non-JSON body */ }
      try { text = r.text; } catch { /* binary body */ }
      return { status: r.status, json: json || {}, text };
    };
    this.gcal = new GoogleCalendar({
      get: (id) => this.secret(`google-${id}`),
      set: (id, value) => this.secret(`google-${id}`, value),
      clientId: () => String(this.settings.googleClientId || "").trim(),
      http,
      open: (url) => this.host.openExternalUrl(url),
    }, this.host);
    this.ical = new IcalCalendar({ urls: () => feedLinesFromSecret(this.secret("ical-urls")), http });

    this.core = {
      parseJournal,
      parseDuration,
      parseProgress,
      stripProgress,
      stripDuration,
      applyWork,
      workKey,
      schedule,
      fill,
      normalize,
    };
    this.clientBridge = {
      schemaVersion: CLIENT_BRIDGE_SCHEMA_VERSION,
      dataDir: () => this.widgetDir(),
      cacheDir: () => this.localCacheDir(),
      snapshot: (opts = {}) => this.buildClientSnapshot({ writeIds: false, includeLive: true, ...opts }),
      applyCommand: (cmd) => this.widgetApply(cmd),
    };
    this.api = createNautilusSpiralApi(this, { schemaVersion: SETTINGS_SCHEMA_VERSION });

    this.saveSoon = OB.debounce(() => this.saveData(this.settings), 1000, true);
    this.journalDetect();
    this.refresh = OB.debounce(() => {
      if (this.dragging || this._unloaded) return;
      this.views().forEach((v) => v.render());
      for (const embed of this.spiralEmbeds || []) embed.render();
    }, 300, true);
    this.pruneLogs();
    const pluginDir = trimSlash(this.manifest?.dir || (this.app?.vault?.configDir ? `${this.app.vault.configDir}/plugins/${this.manifest?.id || "nautilus-spiral"}` : ""));
    this.aiStorePath = pluginDir ? joinFolder(pluginDir, "ai-usage.json") : "";
    this.gameLogPath = pluginDir ? joinFolder(pluginDir, "game-log.json") : "";
    this.overviewCachePath = pluginDir ? joinFolder(pluginDir, "overview-cache.json") : "";
    this.overviewMetaPath = pluginDir ? joinFolder(pluginDir, "overview-meta.json") : "";
    this.proLicensePath = pluginDir ? joinFolder(pluginDir, "pro-license.json") : "";
    const proInit = initProLicense(this).catch((e) => {
      console.error("[nautilus-spiral] pro license init failed", e);
      return null;
    });
    this._proInit = proInit;
    proInit.then(async (state) => {
      if (this._unloaded) return;
      const proSpiral = Boolean(this.settings?.spiralDepth25d || this.settings?.spiralFocusNow);
      if (proSpiral && this.checkProScope(PRO_SCOPES.SPIRAL_25D)?.mode !== "licensed") await refreshOnlineLicense(this, { maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
      if (!this._unloaded && (state?.grant?.status === "active" || proSpiral)) this.refreshReviewViews();
    }).catch((e) => {
      console.error("[nautilus-spiral] pro post-init refresh failed", e);
    });
    const scheduleOnlineProCheck = () => {
      if (this._unloaded) return;
      this._onlineProTimer = setHostTimeout(async () => {
        try {
          const hasReviewLeaf = Boolean(this.app?.workspace?.getLeavesOfType?.(REVIEW_VIEW_TYPE)?.length);
          const openViews = this.views();
          const hasActiveProSpiral = Boolean(openViews.length && (this.settings?.spiralDepth25d || this.settings?.spiralFocusNow || openViews.some((v) => v?._focusTaskTarget)));
          if (!this._unloaded && this._onlinePro && (hasReviewLeaf || hasActiveProSpiral)) {
            const previous = this._onlinePro;
            const current = await refreshOnlineLicense(this, { maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS - 30_000 });
            if (
              !this._unloaded && (
                previous.allowed !== current?.allowed
                || previous.mode !== current?.mode
                || previous.offlineGrace !== current?.offlineGrace
                || previous.reason !== current?.reason
                || previous.updatesUntil !== current?.updatesUntil
              )
            ) {
              this.refreshReviewViews();
            }
          }
        } catch (e) {
          console.error("[nautilus-spiral] online pro refresh failed", e);
        } finally {
          scheduleOnlineProCheck();
        }
      }, nextOnlineCheckDelayMs());
    };
    scheduleOnlineProCheck();
    this.registerInterval(window.setInterval(() => this.pollGames(), 60 * 1000));

    this.registerView(VIEW_TYPE, (leaf) => new SpiralView(leaf, this));
    this.registerView(REVIEW_VIEW_TYPE, (leaf) => new SpiralReviewView(leaf, this));
    this.registerSpiralEmbeds();
    this.addRibbonIcon("orbit", t("ai.nautilus_spiral"), () => this.activate());

    const formatCmdName = getHooks().commandNameFormatter || ((s) => s);
    for (const a of this.actions()) {
      const cmd = { id: a.id, name: formatCmdName(a.name) };
      if (a.editor) cmd.editorCallback = (editor, view) => a.run(editor, view);
      else if (a.when) cmd.checkCallback = (check) => { if (!a.when()) return false; if (!check) a.run(); return true; };
      else cmd.callback = () => a.run();
      this.addCommand(cmd);
    }

    this.registerInterval(window.setInterval(
      () => this.checkStale().catch((e) => console.error("[螺旋日程] 检查 DOING 失败", e)),
      60 * 1000,
    ));

    this.registerObsidianProtocolHandler("nautilus-open", async (p) => {
      const f = this.app.vault.getAbstractFileByPath(trimSlash(p.note || ""));
      if (!isVaultFile(f)) return;
      markWidgetUsed(this);
      const text = p.text ? await this.app.vault.cachedRead(f) : "";
      const W = (x) => { const s = String(x); return typeof s.toWellFormed === "function" ? s.toWellFormed() : s; };
      const same = (x) => (p.kind === "doing" ? workKey(W(x.label)) === workKey(p.text) : W(x.label) === p.text);
      const cleanId = p.id ? String(p.id).replace(/[^\w-]/g, "") : "";
      const byId = cleanId && text ? findBlockIdLine(splitLines(text), cleanId) : -1;
      if (byId >= 0) return this.openLine(f, byId);
      const list = !text
        ? []
        : p.kind === "plan"
          ? ganttOf(text)
          : p.kind === "todo"
            ? openTasks(text)
            : p.kind === "doing"
              ? parseJournal(text, this.settings).filter((i) => i.kind === "task")
              : mainOf(text).tasks;
      const hit = list.find((x) => same(x) && (p.line == null || x.line === +p.line)) || list.find(same);
      this.openLine(f, hit ? hit.line : 0);
    });

    this.setupWidgetInbox();
    this.settingTab = new SpiralSettings(this.app, this);
    this.addSettingTab(this.settingTab);
    this.setupStatusBar();
    this.registerEvent(this.app.workspace.on("shared:journal-policy-changed", (payload) => {
      if (payload && payload.from !== "nautilus-spiral" && payload.policy) {
        this.applySharedJournalPolicy(payload.policy, { from: payload.from });
      }
    }));

    this.registerEvent(this.app.workspace.on("file-open", (f) => {
      if (!isVaultFile(f) || !inJournalDir(f.path, this.settings.folder, this.settings.format)) return;
      const d = OB.moment(this.journalKey(f), this.settings.format, true);
      if (!d.isValid()) return;
      const offset = d.startOf("day").diff(this.today(), "days");
      for (const v of this.views()) if (v.offset !== offset) v.go(offset);
    }));

    this._unloaded = false;
    this.registerEvent(this.app.vault.on("modify", (f) => this.onFileChange(f)));
    this.kw = new Map();
    this.registerEvent(this.app.vault.on("modify", (f) => this.onAnyModify(f)));
    this.registerEditorExtension(this.kwLiveExtension());
    this.registerEditorExtension(this.priorityAutoExtension());
    this.registerEditorExtension(this.priorityBadgeExtension());
    this.registerEditorExtension(this.mainSliderExtension());
    this.registerEditorExtension(createWidgetIdHideExtension(this));
    this.registerPriorityPostProcessor();
    registerWidgetIdMarkdownPostProcessor(this);
    this.registerEvent(this.app.workspace.on("file-open", (f) => this.kwBaseline(f)));
    this.app.workspace.onLayoutReady(() => {
      this.app.workspace.iterateAllLeaves((l) => { if (l.view?.file) this.kwBaseline(l.view.file); });
    });
    this.registerEvent(this.app.vault.on("create", (f) => this.onFileChange(f)));
    this.registerEvent(this.app.workspace.on("agent-deck:sessions-changed", () => { this.agentDeckBridge?.invalidateSnapshotCache?.(); this.refresh(); }));

    const scheduleMinuteRefresh = () => {
      if (this._unloaded) return;
      this._minuteTimer = setHostTimeout(() => {
        if (this._unloaded) return;
        this.refresh();
        scheduleMinuteRefresh();
      }, msToNextMinute());
    };
    scheduleMinuteRefresh(); registerVisibilityLifecycle(this, () => { clearHostTimeout(this._minuteTimer); scheduleMinuteRefresh(); this.tickPomodoro(); this.refresh(); this.refreshCapacity(); if (this.settings.trackGames) this.pollGames({ fromWake: true }).catch(() => {}); });
    registerScheduleCheckinLifecycle(this);
    this.registerInterval(window.setInterval(() => this.tickPomodoro(), 5 * 1000));

    this.app.workspace.onLayoutReady(async () => {
      this._layoutReady = true;
      recordScheduleCheckinFirstDay(this);
      this.journalDetect();
      this.getJournalPolicy();
      this.tickPomodoro();
      const f = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
      if (isVaultFile(f)) {
        const { content } = await this.readEffectiveJournal(f, { live: false });
        this.observe(f, content, false);
      }
      const firstOpen = !this.settings.autoOpened;
      if (firstOpen) {
        this.settings.autoOpened = true;
        this.saveSoon();
        if (!isPhoneHost(this.host)) await this.activate(true, true);
      }
      this._startupTimer = setHostTimeout(async () => {
        this._startupTimer = null;
        if (this._unloaded) return;
        try {
          const needGuide = this.shouldAutoOpenWelcomeGuide();
          const todayFile = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
          const canOpenTodaySilently = isVaultFile(todayFile) || this.getJournalPolicy().configured;
          if (this.settings.openTodayOnStartup && (!needGuide || canOpenTodaySilently)) {
            await this.openToday(true);
          }
          if (needGuide) await this.maybeOpenWelcomeGuide();
          if ((firstOpen || this.settings.revealOnStartup) && !isPhoneHost(this.host)) await this.activate(false, true);
        } catch (e) { console.error("[螺旋日程] 启动页失败", e); }
      }, 600);
      if (this.settings.trackGames) {
        this._gameBootTimer = setHostTimeout(() => {
          this._gameBootTimer = null;
          if (!this._unloaded) this.pollGames().catch((e) => console.error("[螺旋日程] 游戏追踪", e));
        }, 2500);
      }
      if (!hostManagesPluginUpdates(this.app)) {
        this._updateCheckTimer = setHostTimeout(() => {
          this._updateCheckTimer = null;
          if (!this._unloaded) this.checkForUpdates({ manual: false }).catch(() => {});
        }, 12000);
      }
    });
  }

  // ---- Companion Client Summaries ----

  async capacityText() { return buildCapacityText(this); }
  async telegramReport(title = t("ai.nautilus_spiral")) { return buildTelegramReport(this, title); }
  async spiralPng(offset = 0, px = 1080) { return renderSpiralPng(this, offset, px); }
  async tgSendWithSpiral(token, chatId, text, opts = { html: true }) { return sendTelegramWithSpiral(this, token, chatId, text, opts); }
  async dayTail(dayKey, items) { return buildDayTail(this, dayKey, items); }
  async markDay(kind, ms = Date.now()) { return markDayBoundary(this, kind, ms); }

  // ---- Actions & Quick Panel ----

  actions() {
    const list = [
      { id: "quick-panel", name: t("plugin.quick_panel_every_nautilus_spiral"), run: () => new QuickPanel(this.app, this).open(), hidden: true },
      { id: "status", name: t("plugin.status_now_doing_capacity_up"), run: () => this.showStatus() },
      { id: "doing-ai", name: t("plugin.agent_sessions_for_what_you"), run: () => this.showDoingAi() },
      ...(getHooks().getExtraActions?.(this) || []),
      { id: "review", name: t("plugin.estimate_vs_actual_review"), run: () => this.showReview() },
      { id: "overview", name: t("plugin.open_history_overview"), run: () => this.openReviewView({ tab: "overview" }) },
      { id: "ai-plan-today", name: t("plugin.copy_ai_plan_today"), run: () => this.copyAiPlanPrompt({ offset: 0 }) },
      { id: "ai-plan-tomorrow", name: t("plugin.copy_ai_plan_tomorrow"), run: () => this.copyAiPlanPrompt({ offset: 1 }) },
      { id: "ai-plan-skill", name: t("plugin.copy_ai_planner_skill"), run: () => this.copyAiPlannerSkill() },
      { id: "open", name: t("plugin.open_nautilus_spiral"), run: () => this.activate() },
      { id: "toggle-focus-now", name: t("plugin.toggle_focus_now"), run: async () => { await this.activate(false); await this.views()[0]?.toggleFocusNow?.(); } },
      { id: "focus-active-task", name: t("plugin.focus_active_task"), run: () => this.focusActiveTask() },
      { id: "tidy-journal", name: t("plugin.tidy_journal"), run: () => this.tidyJournal(this.views()[0]) },
      { id: "open-guide", name: t("plugin.open_nautilus_spiral_guide_example"), run: () => this.openWelcomeGuide() },
      ...(!hostManagesPluginUpdates(this.app) ? [
        { id: "check-update", name: t("plugin.check_for_updates"), run: () => this.checkForUpdates({ manual: true }) },
      ] : []),
      {
        id: "insert-spiral-embed",
        name: t("plugin.insert_spiral_chart_into_daily"),
        editor: true,
        run: (editor, view) => {
          if (!this.spiralEmbedDate(view?.file)) {
            new OB.Notice(t("plugin.open_a_daily_note_first"));
            return;
          }
          const line = editor.getCursor().line;
          editor.replaceRange("\n\n```nautilus-spiral\n```\n", { line, ch: editor.getLine(line).length });
        },
      },
      { id: "debug-spiral-labels", name: t("plugin.toggle_spiral_label_bounds"), hidden: true, run: () => { this.debugSpiralLabels = !this.debugSpiralLabels; this.views().forEach((v) => v.render({ force: true })); } },
      { id: "export-spiral-copy", name: t("plugin.copy_spiral_image"), run: () => exportActiveSpiralImage(this, { mode: "copy" }) },
      { id: "export-spiral-png", name: t("plugin.export_spiral_png"), run: () => exportActiveSpiralImage(this, { mode: "save" }) },
      { id: "export-spiral-video", name: t("plugin.export_spiral_video"), run: () => exportActiveSpiralPlayback(this) },
      { id: "day-bounds", name: t("plugin.set_today_s_start_end"), run: () => new BoundsModal(this.app, this, this.today()).open() },
      { id: "open-today", name: t("plugin.open_today_s_daily_note"), run: () => this.openToday() },
      { id: "pomodoro-start", name: t("plugin.start_pomodoro_reserve_an_upcoming"), when: () => !this.settings.pomodoro?.active, run: () => this.startPomodoro() },
      { id: "pomodoro-stop", name: t("plugin.stop_current_pomodoro"), when: () => !!this.settings.pomodoro?.active, run: () => this.stopPomodoro(false, { ask: true }) },
      { id: "pomodoro-cursor", name: t("plugin.start_pomodoro_on_task_at"), editor: true, run: (editor, view) => this.startPomodoroAtCursor(editor, view) },
      { id: "calendar-refresh", name: t("plugin.reload_calendars_macos_calendar_google"), run: () => {
        this.cal?.cache?.clear?.();
        this.pastDayCache?.clear();
        if (this.gcal) this.gcal.cals = null;
        this.views().forEach((v) => v.render({ force: true }));
        for (const embed of this.spiralEmbeds || []) embed.render();
      } },
    ];
    return list;
  }

  hotkeyText(id) {
    const hm = this.app?.hotkeyManager;
    const full = `${this.manifest.id}:${id}`;
    const k = (hm?.customKeys?.[full] || hm?.getDefaultHotkeys?.(full) || [])[0];
    if (!k) return "";
    const mac = this.host?.capabilities?.platform === "darwin";
    const mod = mac
      ? { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Mod: "⌘", Meta: "⌘" }
      : { Ctrl: "Ctrl", Alt: "Alt", Shift: "Shift", Mod: "Ctrl", Meta: "Win" };
    const order = ["Ctrl", "Alt", "Shift", "Mod", "Meta"];
    const mods = [...k.modifiers].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((m) => mod[m] || m);
    const key = { Enter: "↵", " ": "Space" }[k.key] || k.key.toUpperCase();
    return mac ? mods.join("") + key : [...mods, key].join("+");
  }

  async showStatus() {
    new StatusModal(this.app, this, await this.statusData()).open();
  }

  async statusData() { return buildDayReviewStatusData(this); }
  async showDoingAi() { return showDoingAiModal(this); }

  async openReviewView({ mode, offset = 0, tab, customRange } = {}) {
    if (!this.app?.workspace) return null;
    const leaves = this.app.workspace.getLeavesOfType(REVIEW_VIEW_TYPE);
    const isNewLeaf = !leaves.length;
    const wasActive = Boolean(leaves[0] && this.app.workspace.activeLeaf === leaves[0]);
    const leaf = leaves[0] || this.app.workspace.getLeaf("tab");
    if (!leaf) return null;
    await leaf.setViewState({ type: REVIEW_VIEW_TYPE, active: true });
    const init = resolveReviewInitialState(mode, this.settings?.reviewDefaultMode, { offset, todayStr: this.today?.()?.format?.("YYYY-MM-DD") || "", customRange });
    if (leaf.view instanceof SpiralReviewView) {
      if (!isNewLeaf && !wasActive) {
        await this.refreshOnlinePro({ maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
        if (this.checkProScope(PRO_SCOPES.REVIEW)?.mode !== "licensed") await this.touchProTrialStart();
      }
      if (tab === "overview" || tab === "period") leaf.view.tab = tab;
      leaf.view.mode = init.mode;
      leaf.view.customRange = init.customRange;
      leaf.view.offset = init.offset;
      await leaf.view.render();
    }
    this.app.workspace.revealLeaf(leaf);
    return leaf;
  }

  async showReview(mode, offset = 0) { return this.openReviewView({ mode, offset }); }
  onReviewViewOpen() { cancelReviewMemoryRelease(this); }
  onReviewViewClose() { scheduleReviewMemoryRelease(this); }
  invalidateReviewCaches() { releaseReviewMemory(this, { immediate: false }); this.agentDeckBridge?.invalidateSnapshotCache?.(); }

  async loadOverview(opts = {}) { return loadOverviewHistory(this, opts); }
  async loadOverviewMeta() { return loadOverviewMeta(this); }
  async saveOverviewMeta(meta) { return saveOverviewMeta(this, meta); }
  async appendOverviewDayNote(dateStr, path, noteText) { return appendOverviewNoteToJournal(this, dateStr, path, noteText); }
  async appendOverviewReviewNote(markdown) { return appendOverviewSuggestionToToday(this, markdown); }
  async openDayInSpiral(dateStr) { return openDayInSpiral(this, dateStr); }
  checkProScope(scope = PRO_SCOPES.REVIEW) { return checkProScope(this, scope); }
  notifyProNotice(messageKey, ms = 5000) { new OB.Notice(t(messageKey), ms); }
  requireProFeature(scope = PRO_SCOPES.REVIEW, opts = {}) { return requireProFeature(this, scope, opts); }
  get proActivation() {
    if (!this._proActivation) this._proActivation = createProActivationClient(this.host);
    return this._proActivation;
  }
  refreshOnlinePro(opts = {}) { return refreshOnlineLicense(this, opts); }
  touchProTrialStart() { return touchProTrialStart(this); }
  async activateProLicense(rawKey) { return activateProLicense(this, rawKey); }
  async clearProLicense() { return clearProLicense(this); }
  async clearOnlineProBinding() { return clearOnlineLicense(this); }
  openProModal(scope = PRO_SCOPES.REVIEW, onChanged = null) {
    new ProModal(this.app, this, { scope, onChanged }).open();
  }
  openProSettings(scope = PRO_SCOPES.REVIEW, onChanged = null) { return openProSettings(this, { scope, onChanged }); }

  refreshReviewViews({ themeOnly = false } = {}) {
    for (const leaf of this.app?.workspace?.getLeavesOfType?.(REVIEW_VIEW_TYPE) || []) {
      if (leaf.view instanceof SpiralReviewView) {
        if (themeOnly && typeof leaf.view.refreshVisualTheme === "function") leaf.view.refreshVisualTheme();
        else leaf.view.render({ keepScroll: true });
      }
    }
    for (const view of this.views?.() || []) {
      view.render?.({ force: true });
    }
  }

  reviewData() {
    if (!this._review || Date.now() - this._review.at > 600e3) {
      if (!this._reviewBusy) {
        this._reviewBusy = true;
        this.computeReview(this.settings.reviewDays || 30)
          .then((data) => {
            const changed = JSON.stringify(data) !== JSON.stringify(this._review?.data);
            this._review = { at: Date.now(), data };
            if (changed) this.refresh();
          })
          .catch((e) => console.error("[螺旋日程] 预估复盘失败", e))
          .finally(() => { this._reviewBusy = false; });
      }
    }
    return this._review?.data || null;
  }

  async computeReview(days) { return computeEstimatedVsActualReview(this, days); }
  async computePeriodReview(mode = "week", offset = 0, rangeOpts = null) { return computePeriodReviewDashboard(this, mode, offset, rangeOpts); }
  async getAiPlanningContext(opts = {}) { return buildAiPlanningContextForDay(this, opts); }
  async copyAiPlanPrompt(opts = {}) { return copyAiPlanningPrompt(this, opts); }
  async copyAiPlannerSkill() { return copyAiPlannerSkill(this); }
  async delegateAiPlanPrompt(opts = {}) { return delegateAiPlanningPrompt(this, opts); }
  openAiPlanMenu(event) { return openAiPlanMenu(this, event); }

  // ---- Secrets & Keychain ----

  secret(id, value) { return accessPluginSecret(this, id, value); }

  // ---- Calendars & Journal Pipeline ----

  useMacCal() { return useMacCalendar(this); }
  useGoogleCal() { return useGoogleCalendar(this); }
  useIcalCal() { return useIcalCalendar(this); }
  calendarFor(date) { return getCalendarForDate(this, date); }
  async loadCalendar(date, key) { return loadCalendarForDate(this, date, key); }
  withCalendar(items, date) { return mergeCalendarItems(this, items, date); }

  parsedSpiralJournal(path, content, cfg = this.settings) { return getParsedSpiralJournal(this, path, content, cfg); }
  prepareSpiralDay(file, date, opts) { return prepareSpiralDayData(this, file, date, opts); }
  async evaluateDay(opts) { return evaluateJournalDay(this, opts); }
  async resolveJournalMirrors(content, sourcePath = "") { return resolveJournalMirrorLines(this, content, sourcePath); }
  openItem(file, item, leaf, opts) { return openSpiralItem(this, file, item, leaf, opts); }
  tidyJournal(view, opts) { return runJournalTidy(this, view, opts); }
  undoLastTidy(view) { return undoLastTidy(this, view); }
  focusActiveTask(view) { return focusActiveTask(this, view); }

  // ---- DOING Limits & Notifications ----

  touch(key) { return touchDoingKey(this, key); }

  todayFile() {
    const f = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
    return isVaultFile(f) ? f : null;
  }

  async enforce(file, content, prev) { return enforceDoingLimit(this, file, content, prev); }
  aiWork(lines, items, auto) { return isAiSubtreeTask(lines, items, auto); }
  async pause(file, tasks) { return pauseTasks(this, file, tasks); }
  async checkStale() { return checkStaleDoing(this); }

  async toDiscord(text) { return sendDiscordNotification(this, text); }
  notify(title, body, file, line, actions = {}) { return queueNotification(this, title, body, file, line, actions); }
  flushNotify() { return flushNotifications(this); }
  ding() { return playNotificationSound(this); }
  local(title, body, file, line, actions = {}) { return showLocalNotification(this, title, body, file, line, actions); }
  say(title, body, file, line) { return sayNotification(this, title, body, file, line); }

  // ---- Serialized Journal Read/Write ----

  async readLiveContent(file) { return readLiveJournalContent(this, file); }
  async readEffectiveJournal(file, opts) { return readEffectiveJournalContent(this, file, opts); }
  async editFile(file, fn) { return editJournalFile(this, file, fn); }
  async editTasks(path, keys, fn, hint) { return editJournalTasks(this, path, keys, fn, hint); }
  async setBounds(dayKey, kind, tm) { return setDayBounds(this, dayKey, kind, tm); }
  async applySchedule(next, label = "") { return applyDaySchedule(this, next, label); }

  // ---- AI Cache & Game Log ----

  async gameLog() { return readGameLogStore(this); }
  async pollGames(opts) { return pollActiveGames(this, opts); }
  stopGameWatcher() { stopSteamLogWatcher(this); }
  localCacheDir() { return this.host.appCacheDir(); }
  aiCachePath() { const d = this.localCacheDir(); return d ? this.host.pathJoin(d, "ai-files-v1.json.gz") : ""; }
  aiCalendar(cfg = this.settings) { return aiCalendarSig(cfg); }
  aiBytesSig(ai) { return aiBytesSignature(ai); }
  aiCacheFields(src, dst) { return copyAiCacheFields(src, dst); }
  async loadAiCache(ai) { return loadAiFileCache(this, ai); }
  aiCachePayload(ai) { return buildAiCachePayload(ai); }
  prepAiCacheSave(ai) { return prepAiCacheSavePayload(ai); }
  saveAiCacheSync(ai) { return saveAiFileCacheSync(this, ai); }
  async saveAiCache(ai) { return saveAiFileCache(this, ai); }
  deckAiStore() {
    const snap = this.agentDeckBridge.getAiUsageSnapshot(this.settings.format);
    if (!snap) return null;
    this._deckAgentCatalog = snap.agents || {};
    return snap;
  }
  async aiUsage(opts = {}) { return getOrScanAiUsage(this, opts); }
  async scanAi() { return runAiUsageScan(this); }

  // ---- Status Bar & Mainline ----

  setupStatusBar() { return setupStatusBarItem(this); }
  tickStatus() { return tickStatusBar(this); }
  async refreshCapacity(opts = {}) { return refreshStatusCapacity(this, opts); }
  async mainTick() { return tickMainline(this); }
  async mainRecord(day) { return recordMainlineForDay(this, day); }
  mainNudge(file, M, key) { return nudgeMainline(this, file, M, key); }
  goalCheck(file, content, M = mainOf(content)) { return checkMainlineGoals(this, file, content, M); }
  askGoal(file, label, line = null) { return promptMainlineGoal(this, file, label, line); }
  mainHistory(date) { return getMainlineHistory(this, date); }

  // ---- Widget / Client Bridge ----

  widgetDir() { return this.host.appDataDir(); }
  async buildClientSnapshot(opts = {}) { return buildWidgetClientSnapshot(this, opts); }
  async widgetTick() { return tickWidgetExport(this); }
  widgetReload() { return triggerWidgetReload(this); }
  async createPlan(path) { return createPlanNote(this, path); }
  async widgetIds(file, content, rows, items, dayKey) { return assignWidgetIds(this, file, content, rows, items, dayKey); }
  async widgetActiveUsage(opts = {}) { return detectActiveWidgetUsage(this, opts); }
  async todoScan() { return scanVaultTodos(this); }
  ensureWidgetInbox() { return ensureWidgetInboxWatcher(this); }
  stopWidgetInbox() { return stopWidgetInboxWatcher(this); }
  setupWidgetInbox() {
    if (!this.host.capabilities.widgets) return;
    this.inboxSoon = OB.debounce(() => this.widgetInbox(), 250, true);
    this.ensureWidgetInbox();
    if (!this.settings.widgets) return;
    this.widgetInbox();
    this.registerInterval(window.setInterval(() => {
      if (this.settings.widgets) this.widgetInbox();
    }, 30000));
  }
  async widgetInbox() { return processWidgetInbox(this); }
  async widgetApply(cmd) { return applyWidgetCommand(this, cmd); }
  async statusClick(ev) { return handleStatusBarClick(this, ev); }

  // ---- Clock Write-back ----

  queueClock(file, keys, hints = null) { return queueClockWriteback(this, file, keys, hints); }
  async flushClock(file, tries = 0) { return flushClockWriteback(this, file, tries); }

  // ---- Agent Deck Integration ----

  autoKeys(dayKey) {
    return extractAutoKeysFromState(this.deckState(dayKey));
  }

  agentDeck() { return this.app?.plugins?.plugins?.["agent-deck"] || null; }

  deckState(dayKey) {
    return this.agentDeckBridge?.getDayState(dayKey, this.settings.format) || {};
  }

  deckJournalBindings(dayKey, filePath) {
    return this.agentDeckBridge.getJournalBindings(dayKey, filePath, this.settings.format);
  }

  journalView(file) { return findJournalSourceView(this, file); }
  async readJournal(file) { return readJournalContent(this, file); }
  async _writeJournalUnlocked(file, base, next) { return writeJournalUnlocked(this, file, base, next); }
  async writeJournal(file, base, next) { return writeJournalContent(this, file, base, next); }

  autoClock(text, key, segs, opts = {}) {
    return upsertAutoClockLine(text, key, segs, this.settings, opts);
  }

  // ---- Views, Embeds, Journal Policy & Startup ----

  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).map((l) => l.view).filter((v) => v instanceof SpiralView);
  }

  spiralEmbedDate(file) {
    if (!isVaultFile(file) || file.extension !== "md" || !inJournalDir(file.path, this.settings.folder, this.settings.format)) return null;
    const date = OB.moment(this.journalKey(file), this.settings.format, true);
    return date.isValid() ? date.startOf("day") : null;
  }

  registerSpiralEmbeds() { registerSpiralEmbedsPlugin(this); }
  journalDayCutoff() { return journalDayCutoff(this.settings); }
  today() { return getTodayMoment(this); }
  journalPath(m) { return getJournalPath(this, m); }
  journalKey(file) { return getJournalKey(this, file); }
  journalDetect() { return detectAndSyncJournalConfig(this); }
  journalSeed(d) { return getJournalSeed(this, d); }
  getOwnJournalPolicy() { return getOwnSpiralJournalPolicy(this); }
  getJournalPolicy() { return getEffectiveJournalPolicy(this); }
  async applySharedJournalPolicy(policy, opts = {}) { return applySharedSpiralJournalPolicy(this, policy, opts); }
  async updateJournalPolicy(patch = {}) { return updateSpiralJournalPolicy(this, patch); }
  async promptJournalPolicyIfNeeded(opts = {}) { return promptSpiralJournalPolicyIfNeeded(this, opts); }
  async journalInitialContent(d, path = "") { return buildJournalInitialContent(this, d, path); }
  async ensureTodayFile(opts = {}) { return ensureOrCreateTodayJournal(this, opts); }
  async ensureToday() { return ensureTodayJournal(this); }

  async activate(focus = true, forceLeft = false) {
    const leftSplit = this.app.workspace.leftSplit;
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    let leaf = leaves.find((l) => !leftSplit || l.getRoot?.() === leftSplit) || leaves[0];
    if (forceLeft && leaf && leftSplit && leaf.getRoot?.() !== leftSplit) {
      leaf.detach();
      leaf = null;
    }
    if (!leaf) {
      leaf = this.app.workspace.getLeftLeaf(false) || this.app.workspace.getLeftLeaf(true) || this.app.workspace.getLeaf("tab");
      if (!leaf) return null;
      await leaf.setViewState({ type: VIEW_TYPE, active: focus });
    }
    if (leftSplit?.collapsed && (!leaf.getRoot || leaf.getRoot() === leftSplit)) leftSplit.expand();
    if (focus) {
      this.app.workspace.revealLeaf(leaf);
      handleLeftSpiralPanelVisit(this, leaf);
    } else {
      this._suppressVisitCheckin = true;
      try {
        const group = leaf.parent;
        if (group && typeof group.selectTab === "function") group.selectTab(leaf);
        else this.app.workspace.revealLeaf(leaf);
      } finally {
        this._suppressVisitCheckin = false;
      }
    }
    return leaf;
  }

  onSpiralPanelVisit(leaf = null) { return handleLeftSpiralPanelVisit(this, leaf); }
  dismissScheduleCheckin(opts) { return dismissScheduleCheckin(this, opts); }

  async openToday(reuse = false) { return openTodayJournal(this, reuse); }

  shouldAutoOpenWelcomeGuide() { return shouldAutoOpenGuide(this); }
  async maybeOpenWelcomeGuide() {
    if (this._unloaded || !this.shouldAutoOpenWelcomeGuide()) return false;
    return Boolean(await this.openWelcomeGuide({ refresh: true }));
  }
  async openWelcomeGuide(opts = {}) { return openWelcomeGuideNote(this, opts); }
  async checkForUpdates(opts = {}) { return checkPluginUpdates(this, opts); }
  promptUpdate(info) { return showUpdatePrompt(this, info); }
  getDebugInfo() { return buildPluginDebugInfo(this); }
  async copyDebugInfo() { return copyPluginDebugInfo(this); }

  // ---- File Observation & Editor Extensions ----

  async onFileChange(f) { return handleJournalFileChange(this, f); }
  observe(file, content, record) { return observeJournalTiming(this, file, content, record); }

  watchKeywords(file, content) {
    const cur = kwSnapshot(content), prev = this.kw.get(file.path);
    this.kw.delete(file.path);
    this.kw.set(file.path, cur);
    if (this.kw.size > 80) this.kw.delete(this.kw.keys().next().value);
    if (!prev) return;
    const changes = this.kwFresh(file.path, kwChanges(prev, cur));
    if (changes.length && changes.length <= 3) this.kwSound(kwCue(changes));
  }

  kwLiveExtension() { return createKwLiveExtension(this); }

  kwFresh(path, changes) {
    const now = Date.now(), heard = (this.kwHeard ||= new Map());
    for (const [k, v] of heard) if (now - v.at > 60000) heard.delete(k);
    return changes.filter((c) => {
      const k = path + "\n" + c.body, was = heard.get(k);
      heard.set(k, { to: c.to, at: now });
      return !(was && was.to === c.to);
    });
  }

  async onAnyModify(f) {
    if (!isVaultFile(f) || f.extension !== "md" || this.settings.uiSound === false) return;
    try { this.watchKeywords(f, await this.app.vault.cachedRead(f)); } catch { /* skip unreadable */ }
  }

  async kwBaseline(f) {
    if (!isVaultFile(f) || f.extension !== "md" || this.kw.has(f.path) || this.settings.uiSound === false) return;
    try { this.kw.set(f.path, kwSnapshot(await this.app.vault.cachedRead(f))); } catch { /* skip unreadable */ }
  }

  mainSliderExtension() { return createMainSliderExtension(this); }
  hasExternalPriorityRender() {
    const plugins = this.app?.plugins;
    if (!plugins?.enabledPlugins?.has("logseq-style-tasks")) return false;
    return plugins.plugins?.["logseq-style-tasks"]?.settings?.formatTaskKeywords === true;
  }
  priorityAutoExtension() { return createPriorityAutoExtension(this); }
  priorityBadgeExtension() { return createPriorityBadgeExtension(this); }
  registerPriorityPostProcessor() { return registerPriorityMarkdownPostProcessor(this); }

  // ---- Sessions & Audio ----

  canOpenAgentConversation() {
    return Boolean(this.agentDeckBridge?.canOpenConversation?.());
  }

  openAgentConversation(sessionOrSid, agent = "claude") {
    const sess = typeof sessionOrSid === "string"
      ? { sid: sessionOrSid, agent }
      : { ...(sessionOrSid || {}), sid: sessionOrSid?.sid || sessionOrSid?.sessionId, agent: sessionOrSid?.agent || agent };
    if (this.agentDeckBridge?.openConversation?.(sess)) return true;
    this.openAgentSession(sess.sid, sess.agent, sess);
    return false;
  }

  openAgentSession(sid, agent = "claude", session = null) {
    const deck = this.agentDeck();
    if (deck && typeof deck.openSessionBySid === "function") return deck.openSessionBySid(sid, agent);
    if (deck && typeof deck.openSession === "function") return deck.openSession(agent, sid, session?.app || "", session || undefined);
    if (agent === "claude") return this.openSession(sid);
    if (agent === "dsh") {
      return this.host.openExternalUrl(
        "dsh://open",
        (e) => new OB.Notice(t("plugin.can_t_open_the_claude") + (e?.message || e)),
      );
    }
    if (agent === "codex" && sid) {
      const cmd = buildTerminalResumeCommand("codex", sid, session?.cwd, this.host.platform());
      if (this.host.capabilities?.terminalLaunch) return this.host.openInTerminal(cmd, session?.cwd);
      Promise.resolve(this.host.writeClipboard(cmd)).then((ok) => {
        if (ok) new OB.Notice(t("modals.copied") + cmd);
      }).catch(() => {});
      return true;
    }
    if (sid) {
      Promise.resolve(this.host.writeClipboard(sid)).then((ok) => {
        if (ok) new OB.Notice(t("modals.copied") + sid);
      }).catch(() => {});
      return true;
    }
    return false;
  }

  openSession(sid) {
    if (!sid || !/^[0-9a-f-]{36}$/i.test(sid)) return;
    this.host.openExternalUrl(
      `claude://resume?session=${sid}`,
      (e) => new OB.Notice(t("plugin.can_t_open_the_claude") + (e?.message || e)),
    );
  }

  sound(name) {
    if (this.settings.uiSound !== false && document.hasFocus()) blip(name);
  }

  kwSound(name) {
    if (this.app.plugins?.enabledPlugins?.has("logseq-style-tasks")) return;
    this.sound(name);
  }

  // ---- Pomodoro ----

  ensurePomodoro() { return ensurePomodoroState(this); }
  async setPomodoroPreset(preset) { return setPomodoroPresetState(this, preset); }
  async setPomodoroCustom(val) { return setPomodoroCustomMinutes(this, val); }
  async activeDoingTaskRef(dayKey) { return findActiveDoingTaskRef(this, dayKey); }
  async recordPomodoroWork(active, endMs) { return recordPomodoroWorkSpan(this, active, endMs); }
  async startPomodoro(minutes = null, taskSpec = null) { return startPomodoroSession(this, minutes, taskSpec); }
  async startPomodoroAtCursor(editor, view) { return startPomodoroSessionAtCursor(this, editor, view); }
  async resumePomodoroDoing(taskRef, dayKey = this.today().format(this.settings.format)) { return resumePomodoroDoingState(this, taskRef, dayKey); }
  async stopPomodoro(completed = false, opts = {}) { return stopPomodoroSession(this, completed, opts); }
  tickPomodoro() { return tickPomodoroTimer(this); }
  async completePomodoro(active) { return completePomodoroSession(this, active); }
  async setPomodoroTaskKeyword(taskRef, kw) { return setPomodoroTaskKeywordState(this, taskRef, kw); }
  async completePomodoroTask(taskRef) { return this.setPomodoroTaskKeyword(taskRef, "DONE"); }
  async pausePomodoroTask(taskRef) { return this.setPomodoroTaskKeyword(taskRef, "PAUSED"); }
  async openPomodoroTask(taskRef) { return openPomodoroTaskLine(this, taskRef); }

  // ---- Housekeeping & Lifecycle ----

  pruneLogs() { return pruneStoredLogs(this); }

  async openLine(file, line, leaf, opts) {
    if (opts?.splitRight && !leaf) return openLineInRightSplit(this, file, line);
    const view = leaf?.view;
    if (view?.file === file && view?.getMode?.() === "source" && view.editor) {
      const pos = { line, ch: 0 };
      view.editor.setCursor(pos);
      view.editor.scrollIntoView({ from: pos, to: pos }, true);
      view.editor.focus();
      return;
    }
    await (leaf || this.app.workspace.getLeaf(false)).openFile(file, { eState: { line } });
  }

  applyColors(doc = document) {
    applyVisualTheme(doc, this.settings);
  }

  onunload() {
    this._unloaded = true;
    releaseReviewMemory(this, { immediate: true });
    stopSteamLogWatcher(this);
    this.refresh?.cancel?.();
    this.stopWidgetInbox?.();
    for (const embed of this.spiralEmbeds || []) embed.unload();
    clearHostTimeout(this._reloadT);
    clearHostTimeout(this._widgetBootT);
    clearHostTimeout(this._startupTimer);
    clearHostTimeout(this._gameBootTimer);
    clearHostTimeout(this._updateCheckTimer);
    clearHostTimeout(this._inboxRefreshT);
    clearHostTimeout(this._nqTimer);
    clearHostTimeout(this._clockTimer);
    clearHostTimeout(this._minuteTimer);
    clearHostTimeout(this._onlineProTimer);
    if (typeof document !== "undefined") {
      document.querySelectorAll(".naut-dot-tip").forEach((el) => el.remove());
      clearVisualTheme(document);
    }
    if (this._ai) this.saveAiCacheSync(this._ai);
  }
}

export { SETTINGS_SCHEMA_VERSION };
