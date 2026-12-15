import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { COLORS, DEFAULTS, EXPERIENCE_PRESETS, matchExperiencePreset } from "../../core/constants.js";
import { VISUAL_THEMES, normalizeVisualTheme } from "../../core/visual-themes.js";
import { getHooks } from "../../core/hooks.js";
import { fmtHourClock, parseHourClock } from "../../core/time.js";
import { trimSlash } from "../../core/tokens.js";
import {
  GITHUB_ISSUES_URL,
  GITHUB_REPO_URL,
  GITHUB_WIKI_URL,
  ROADMAP_URL,
  VISION_URL,
  isNewerVersion,
} from "../../core/update-check.js";
import { defaultHost } from "../../host/desktop-adapter.js";
import { hostManagesPluginUpdates } from "../../host/capabilities.js";
import { VaultTemplatePickerModal } from "../modals/journal-setup-modal.js";
import { setVisualTheme } from "../theme-tokens.js";
import { renderActivitySettings } from "./activity-section.js";
import { renderCalendarsSettings } from "./calendars-section.js";
import {
  addChipListSetting,
  addNumberSetting,
  addTextSetting,
  addToggleSetting,
  createAdvancedSection,
  renderSettingsToc,
} from "./controls.js";
import { renderReviewSettings } from "./review-section.js";
import { renderProSettings } from "./pro-section.js";
import { renderScheduleSettings } from "./schedule-section.js";
import xhsGroupQr from "./xhs-group-qr.png";

const AUTHOR_DOUYIN_URL = "https://v.douyin.com/jZEnPKH5etA/";
const AUTHOR_XHS_URL = "https://www.xiaohongshu.com/user/profile/622da76b00000000100083ac";
const GROUP_DOUYIN_URL = "https://v.douyin.com/group/730667959339";
const GROUP_XHS_URL = "https://matsuri.site/portfolio/journal-workflow/#community";
const GROUP_DISCORD_URL = "https://discord.gg/hVPpAnChv7";
const SVG_NS = "http://www.w3.org/2000/svg";

function renderAuthorSocialIcon(hostEl, kind) {
  const doc = hostEl?.ownerDocument;
  if (!doc || typeof doc.createElementNS !== "function") return;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const addNode = (tag, attrs) => {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  };
  if (kind === "douyin") {
    addNode("path", {
      fill: "currentColor",
      d: "M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z",
    });
  } else if (kind === "discord") {
    addNode("path", {
      fill: "currentColor",
      d: "M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z",
    });
  } else {
    addNode("rect", { x: "2", y: "2", width: "20", height: "20", rx: "5.5", fill: "none", stroke: "currentColor", "stroke-width": "1.8" });
    addNode("path", { d: "M9.2 6.5 7 9.8h2.6l-2.4 3.4h2.5M6.8 16.5l3.1-.9", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" });
    addNode("path", { d: "M12.2 8.2h5.2M14.8 8.2v7.6M11.6 15.8h6.4", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" });
  }
  hostEl.appendChild(svg);
}

export const SETTINGS_PAGE_PRO = 5;

/**
 * Seven-page Obsidian plugin settings tab with sticky TOC and host-gated sections.
 */
export class SpiralSettings extends OB.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.page = 0;
    this.proPageIndex = SETTINGS_PAGE_PRO;
  }

  openProPage() {
    this.page = SETTINGS_PAGE_PRO;
    if (this.containerEl?.isConnected) {
      this.containerEl.scrollTop = 0;
      this.display();
    }
  }

  hide() {
    this.removeTocScroll?.();
    this.removeTocScroll = null;
    if (this.skipWas !== undefined && this.skipWas !== this.plugin.settings.calendarSkip) {
      this.plugin.cal.resetCache();
      this.plugin.refresh();
    }
    this.skipWas = undefined;
  }

  display() {
    const { containerEl } = this;
    this.removeTocScroll?.();
    if (this.skipWas === undefined) this.skipWas = this.plugin.settings.calendarSkip;
    const scrollTop = containerEl.scrollTop;
    containerEl.empty();
    containerEl.addClass("naut-settings");
    if (containerEl.ownerDocument && containerEl.ownerDocument !== document) {
      this.plugin.applyColors?.(containerEl.ownerDocument);
    }

    const pages = [
      [t("settings.schedule_daily_notes"), this.renderSchedule],
      [t("settings.calendars_reminders"), this.renderCalendars],
      [t("settings.display_appearance"), this.renderDisplay],
      [t("settings.review_timing"), this.renderReview],
      [t("settings.agents_activity"), this.renderActivity],
      [t("settings.pro"), this.renderPro],
      [t("settings.about"), this.renderAbout],
    ];
    const header = containerEl.createDiv({ cls: "naut-settings-header" });
    const tabs = header.createEl("nav", { cls: "naut-settings-tabs", attr: { "aria-label": t("settings.settings_pages") } });
    pages.forEach(([label], index) => {
      const button = tabs.createEl("button", { text: label, attr: { type: "button" } });
      if (index === this.page) button.setAttribute("aria-current", "page");
      button.onclick = () => {
        if (this.page === index) return;
        this.page = index;
        containerEl.scrollTop = 0;
        this.display();
        containerEl.querySelector('.naut-settings-tabs [aria-current="page"]')?.focus({ preventScroll: true });
      };
    });

    const label = t("settings.on_this_page");
    const toc = header.createEl("nav", { cls: "naut-settings-toc", attr: { "aria-label": label } });
    toc.createSpan({ text: label });
    const body = containerEl.createDiv({ cls: "naut-settings-body" });
    pages[this.page][1].call(this, body);
    this.renderToc(toc, header, [...body.querySelectorAll(":scope > h3")], scrollTop);
  }

  renderToc(toc, header, headings, scrollTop) {
    this.removeTocScroll = renderSettingsToc(this.containerEl, toc, header, headings, scrollTop);
  }

  advancedSettings(containerEl, label) { return createAdvancedSection(containerEl, label); }
  textSetting(containerEl, name, desc, key) { return addTextSetting(this.plugin, containerEl, name, desc, key); }
  chipListSetting(containerEl, name, desc, key, opts = {}) { return addChipListSetting(this.plugin, containerEl, name, desc, key, opts); }
  numberSetting(containerEl, name, desc, key, min, max, opts = {}) { return addNumberSetting(this.plugin, containerEl, name, desc, key, min, max, opts); }
  toggleSetting(containerEl, name, desc, key, opts = {}) { return addToggleSetting(this, containerEl, name, desc, key, opts); }

  renderSchedule(containerEl) { renderScheduleSettings(this, containerEl); }
  renderCalendars(containerEl) { renderCalendarsSettings(this, containerEl); }
  renderReview(containerEl) { renderReviewSettings(this, containerEl); }
  renderActivity(containerEl) { renderActivitySettings(this, containerEl); }
  renderPro(containerEl) { renderProSettings(this, containerEl); }

  renderDisplay(containerEl) {
    const s = this.plugin.settings;
    const host = this.plugin.host || defaultHost;
    const desktop = host.isDesktop();
    const macOS = host.capabilities.platform === "darwin";

    containerEl.createEl("h3", { text: t("settings.spiral_display") });
    const expBtns = [];
    const syncExpBtns = () => {
      const cur = matchExperiencePreset(s);
      for (const { p, btn } of expBtns) cur?.id === p.id ? btn.setCta() : btn.removeCta();
    };
    {
      const expRow = new OB.Setting(containerEl)
        .setName(t("settings.experience_preset"))
        .setDesc(t("settings.experience_preset_desc"));
      for (const preset of EXPERIENCE_PRESETS) {
        expRow.addButton((b) => {
          b.setButtonText(preset.name).setTooltip(preset.desc);
          expBtns.push({ p: preset, btn: b });
          b.onClick(async () => {
            Object.assign(s, preset.values);
            this.plugin.pastDayCache?.clear();
            await this.plugin.saveData(s);
            this.plugin.refresh();
            this.plugin.refreshCapacity();
            this.display();
          });
        });
      }
      syncExpBtns();
    }
    this.toggleSetting(containerEl, t("settings.show_pomodoro_bar"), t("settings.show_pomodoro_bar_desc"), "showPomodoro", { defaultOn: true, after: syncExpBtns });
    this.toggleSetting(containerEl, t("settings.show_unrecorded_time"), t("settings.past_time_with_no_event"), "showUnrecorded", { defaultOn: true, after: syncExpBtns });
    this.toggleSetting(
      containerEl,
      t("settings.export_redact_person_names"),
      t("settings.export_redact_person_names_desc"),
      "exportRedactPersonNames",
      { defaultOn: true, after: () => this.display() },
    );
    if (s.exportRedactPersonNames !== false) {
      this.chipListSetting(
        containerEl,
        t("settings.export_redact_names"),
        t("settings.export_redact_names_desc"),
        "exportRedactNames",
        { placeholder: t("settings.export_redact_names_placeholder") },
      );
    }
    {
      const options = this.advancedSettings(containerEl, t("settings.progress_shortcuts"));
      new OB.Setting(options)
        .setName(t("settings.progress_quick_step"))
        .setDesc(t("settings.percentage_step_for_shift_click"))
        .addDropdown((d) => d
          .addOption("25", t("settings.25_4_steps"))
          .addOption("10", t("settings.10_10_steps"))
          .setValue(String(s.progressStep || 25))
          .onChange(async (v) => {
            s.progressStep = Number(v) || 25;
            await this.plugin.saveData(s);
            this.plugin.refresh();
          }));
    }

    containerEl.createEl("h3", { text: t("settings.colors") });
    containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.colors_of_each_kind_of") });
    {
      const themeBox = containerEl.createDiv({ cls: "naut-theme-setting" });
      const head = themeBox.createDiv({ cls: "naut-theme-setting-head" });
      head.createDiv({ cls: "naut-theme-setting-title", text: t("settings.visual_theme") });
      head.createDiv({ cls: "naut-theme-setting-desc", text: t("settings.visual_theme_desc") });
      const grid = themeBox.createDiv({ cls: "naut-theme-grid" });
      const curTheme = normalizeVisualTheme(s.visualTheme);
      const cards = [];
      for (const preset of VISUAL_THEMES) {
        const card = grid.createEl("button", {
          cls: `naut-theme-card is-theme-${preset.id}${curTheme === preset.id ? " is-on" : ""}`,
          attr: { type: "button", "aria-pressed": curTheme === preset.id ? "true" : "false" },
        });
        const sw = card.createSpan({ cls: "naut-theme-swatches" });
        sw.createSpan({ cls: "naut-theme-dot is-a" });
        sw.createSpan({ cls: "naut-theme-dot is-b" });
        const meta = card.createDiv({ cls: "naut-theme-meta" });
        meta.createDiv({ cls: "naut-theme-name", text: t(preset.nameKey) });
        meta.createDiv({ cls: "naut-theme-desc", text: t(preset.descKey) });
        cards.push({ id: preset.id, card });
        card.onclick = () => {
          setVisualTheme(this.plugin, preset.id, containerEl.ownerDocument);
          for (const item of cards) {
            const on = item.id === preset.id;
            item.card.classList.toggle("is-on", on);
            item.card.setAttribute("aria-pressed", on ? "true" : "false");
          }
        };
      }
    }
    const colorDesc = {
      main: t("settings.tasks_whose_block_carries_a"),
      event: t("settings.events_with_a_time_written"),
      task: t("settings.all_other_to_dos"),
      prio: t("settings.tasks_with_an_important_marker"),
      ...(getHooks().extraColorDescriptions || {}),
      game: t("settings.gaming_time_on_the_innermost"),
    };
    for (const [k, [name, d]] of Object.entries(COLORS)) {
      if (k === "game" && !(host.capabilities.gameTracking && s.trackGames)) continue;
      const set = async (v) => {
        s.colors = Object.assign({}, s.colors);
        if (v && v.toLowerCase() !== d) s.colors[k] = v;
        else delete s.colors[k];
        await this.plugin.saveData(s);
        this.plugin.applyColors();
        if (containerEl.ownerDocument && containerEl.ownerDocument !== document) {
          this.plugin.applyColors(containerEl.ownerDocument);
        }
      };
      new OB.Setting(containerEl)
        .setName(name)
        .setDesc(colorDesc[k])
        .addColorPicker((c) => c.setValue((s.colors || {})[k] || d).onChange(set))
        .addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip(t("settings.restore_default")).onClick(async () => {
          await set("");
          this.display();
        }));
      if (k === "prio") {
        this.chipListSetting(
          containerEl,
          t("settings.important_markers"),
          t("settings.tasks_containing_any_of_these"),
          "priorityMarkers",
          {
            tone: "prio",
            defaultValue: DEFAULTS.priorityMarkers,
            placeholder: t("settings.add_marker_placeholder"),
          },
        );
      }
    }

    containerEl.createEl("h3", { text: t("settings.mainline") });
    this.toggleSetting(containerEl, t("config.mainline"), t("settings.tasks_whose_block_carries_a_1"), "showMain", {
      defaultOn: true,
      redraw: true,
      after: () => this.plugin.refreshCapacity(),
    });
    if (s.showMain !== false) {
      this.toggleSetting(containerEl, t("settings.require_main_goal"), t("settings.require_main_goal_desc"), "requireMainGoal", { defaultOn: true, after: syncExpBtns });
      this.chipListSetting(containerEl, t("settings.mainline_reminder_times"), t("settings.at_these_times_if_the"), "mainNudge", {
        defaultValue: DEFAULTS.mainNudge,
        placeholder: t("settings.add_time_placeholder"),
        validate: (v) => parseHourClock(v) != null,
        normalize: (v) => fmtHourClock(parseHourClock(v)),
      });
    }

    containerEl.createEl("h3", { text: t("settings.status_sound_startup") });
    if (desktop) {
      const statusDesc = macOS
        ? t("settings.a_permanent_item_at_the")
        : t("settings.a_permanent_item_at_the").replace(/⌥/g, "Alt").replace(/⇧/g, "Shift");
      this.toggleSetting(containerEl, t("settings.status_bar"), statusDesc, "statusBar", {
        defaultOn: true,
        redraw: true,
        after: () => this.plugin.refreshCapacity(),
      });
      if (s.statusBar !== false) {
        const options = this.advancedSettings(containerEl, t("settings.status_bar_timer_alerts"));
        this.numberSetting(options, t("settings.highlight_continuous_work_after_minutes"), t("settings.after_working_on_one_thing"), "pomoMinutes", 0, 600);
        this.numberSetting(options, t("settings.forgotten_timer_reminder_minutes"), t("settings.after_a_timer_has_run"), "forgottenMinutes", 0, 1440);
      }
    }
    this.toggleSetting(containerEl, t("settings.ui_sounds"), t("settings.a_very_soft_synthesized_sound"), "uiSound", {
      defaultOn: true,
      after: (v) => { if (v) this.plugin.sound("done"); },
    });
    this.toggleSetting(containerEl, t("settings.open_today_s_note_on"), t("settings.today_follows_the_daily_note"), "openTodayOnStartup", { defaultOn: true });
    this.toggleSetting(containerEl, t("settings.show_nautilus_spiral_in_the"), t("settings.expands_the_left_sidebar_and"), "revealOnStartup", { defaultOn: true });

    if (desktop) {
      containerEl.createEl("h3", { text: macOS ? t("settings.macos_widgets_client_bridge") : t("settings.external_client_data_bridge") });
      new OB.Setting(containerEl)
        .setName(t("settings.export_data_for_widgets_external"))
        .setDesc(macOS ? t("settings.exports_widgets_json_and_watches") : t("settings.exports_widgets_json_and_watches_1"))
        .addToggle((tgl) => tgl.setValue(!!s.widgets).onChange(async (v) => {
          s.widgets = v;
          this.plugin._widgetText = "";
          this.plugin._widgetUsageCache = null;
          await this.plugin.saveData(s);
          if (v) { this.plugin.ensureWidgetInbox?.(); this.plugin.widgetTick(); }
          else this.plugin.stopWidgetInbox?.();
          this.display();
        }));
      if (s.widgets) {
        new OB.Setting(containerEl)
          .setName(t("settings.plan_note"))
          .setDesc(t("settings.which_note_the_gantt_chart"))
          .addText((inp) => inp
            .setPlaceholder(t("config.plan_md"))
            .setValue(s.widgetPlan)
            .onChange(async (v) => {
              s.widgetPlan = trimSlash(v);
              await this.plugin.saveData(s);
              this.plugin.refresh();
            }))
          .addButton((b) => b
            .setButtonText(t("modals.choose_file"))
            .onClick(() => new VaultTemplatePickerModal(this.app, async (f) => {
              s.widgetPlan = f.path;
              await this.plugin.saveData(s);
              this.plugin.refresh();
              this.display();
            }).open()));
      }
    }
  }

  renderAbout(containerEl) {
    const s = this.plugin.settings;
    const host = this.plugin.host || defaultHost;
    const version = this.plugin.manifest?.version || "0.0.0";
    const stack = containerEl.createDiv({ cls: "naut-about-stack" });

    const support = stack.createDiv({ cls: "naut-about-card" });
    const supportHead = support.createDiv({ cls: "naut-about-card-head" });
    supportHead.createDiv({ cls: "naut-about-card-title", text: t("settings.version_and_support") });
    supportHead.createSpan({ cls: "naut-about-version-pill", text: `v${version}` });
    const meta = support.createDiv({ cls: "naut-about-meta" });
    meta.createDiv({ text: t("settings.version_license_tpl", { v0: version }) });
    meta.createDiv({ text: t("settings.about_support_desc") });
    const proNoteEl = meta.createDiv({ cls: "naut-about-pro-note" });
    const renderProNote = () => {
      const pro = this.plugin.checkProScope?.("review");
      let proNote = t("settings.about_pro_preview");
      let proNoteCls = "naut-about-pro-note";
      if (pro?.reason === "device_unbound") {
        proNote = t("pro.online_unbound");
        proNoteCls += " is-locked";
      } else if (pro?.reason === "service_unavailable") {
        proNote = t("pro.online_unavailable");
        proNoteCls += " is-locked";
      } else if (pro?.mode === "licensed") {
        proNote = t("pro.about_licensed_tpl", { v0: pro.updatesUntil });
        proNoteCls += " is-active";
      } else if (pro?.mode === "update_expired") {
        proNote = t("pro.about_update_expired_tpl", { v0: pro.updatesUntil });
        proNoteCls += " is-locked";
      } else if (pro?.mode === "locked") {
        proNote = t("pro.about_locked");
        proNoteCls += " is-locked";
      } else if (pro?.mode === "trial") {
        proNote = pro.trialStarted
          ? t("pro.about_trial_tpl", { v0: pro.trialDaysLeft })
          : t("pro.about_trial_first");
      }
      proNoteEl.className = proNoteCls;
      proNoteEl.setText(proNote);
      return pro;
    };
    const initialPro = renderProNote();
    if (initialPro?.mode !== "licensed" && this.plugin.refreshOnlinePro) {
      this.plugin.refreshOnlinePro().then(() => {
        if (proNoteEl.isConnected) renderProNote();
      }).catch(() => {});
    }

    const standaloneUpdates = !hostManagesPluginUpdates(this.app);
    const latestInfo = standaloneUpdates ? this.plugin._latestReleaseInfo : null;
    if (latestInfo && isNewerVersion(latestInfo.latestVersion, version)) {
      const banner = support.createDiv({ cls: "naut-about-update-banner" });
      banner.createSpan({ text: t("settings.update_available_banner_tpl", { v0: latestInfo.latestVersion }) });
      const updBtn = banner.createEl("button", { cls: "mod-cta", text: t("plugin.go_update"), attr: { type: "button" } });
      updBtn.onclick = () => host.openExternalUrl(latestInfo.url);
    }

    if (standaloneUpdates) {
      new OB.Setting(support)
        .setName(t("settings.auto_check_updates"))
        .setDesc(t("settings.auto_check_updates_desc"))
        .addToggle((tgl) => tgl
          .setValue(s.updateCheck !== false)
          .onChange(async (v) => {
            s.updateCheck = v;
            await this.plugin.saveData(s);
          }));
    }

    support.createDiv({ cls: "naut-about-divider" });
    const btns = support.createDiv({ cls: "naut-about-actions" });
    if (standaloneUpdates) {
      const checkBtn = btns.createEl("button", { text: t("settings.check_for_updates"), attr: { type: "button" } });
      checkBtn.onclick = async () => {
        if (checkBtn.disabled) return;
        checkBtn.disabled = true;
        try {
          const res = await this.plugin.checkForUpdates?.({ manual: true });
          if (res && isNewerVersion(res.latestVersion, version)) this.display();
        } finally {
          checkBtn.disabled = false;
        }
      };
    }
    const wikiBtn = btns.createEl("button", { cls: "mod-cta", text: t("settings.open_wiki"), attr: { type: "button" } });
    wikiBtn.onclick = () => host.openExternalUrl(GITHUB_WIKI_URL);
    const repoBtn = btns.createEl("button", { text: t("settings.open_github_repo"), attr: { type: "button" } });
    repoBtn.onclick = () => host.openExternalUrl(GITHUB_REPO_URL);
    const issueBtn = btns.createEl("button", { text: t("settings.report_issue"), attr: { type: "button" } });
    issueBtn.onclick = () => host.openExternalUrl(GITHUB_ISSUES_URL);
    const roadmapBtn = btns.createEl("button", { text: t("settings.view_roadmap"), attr: { type: "button" } });
    roadmapBtn.onclick = () => host.openExternalUrl(ROADMAP_URL);
    const visionBtn = btns.createEl("button", { text: t("settings.our_vision"), attr: { type: "button" } });
    visionBtn.onclick = () => host.openExternalUrl(VISION_URL);
    const copyBtn = btns.createEl("button", { text: t("settings.copy_debug_info"), attr: { type: "button" } });
    copyBtn.onclick = () => this.plugin.copyDebugInfo?.();
    const proBtn = btns.createEl("button", { text: t("pro.manage_key_btn"), attr: { type: "button" } });
    proBtn.onclick = () => {
      if (this.containerEl?.isConnected) {
        this.openProPage();
        return;
      }
      if (typeof this.plugin.openProSettings === "function") {
        this.plugin.openProSettings("review", () => this.display());
      } else {
        this.plugin.openProModal?.("review", () => this.display());
      }
    };

    const intro = stack.createDiv({ cls: "naut-about-card naut-about-intro" });
    intro.createDiv({ cls: "naut-about-card-title", text: "Nautilus Spiral" });
    intro.createDiv({ cls: "naut-about-sub", text: t("settings.about_tagline") });

    const authorRow = intro.createDiv({ cls: "naut-about-author" });
    authorRow.createSpan({ cls: "naut-about-author-label", text: t("settings.about_developer") });
    const socialLinks = authorRow.createSpan({ cls: "naut-about-author-links" });
    for (const [kind, label, url] of [
      ["douyin", t("settings.about_social_douyin"), AUTHOR_DOUYIN_URL],
      ["xiaohongshu", t("settings.about_social_xhs"), AUTHOR_XHS_URL],
    ]) {
      const socialBtn = socialLinks.createEl("button", {
        cls: "naut-about-social-btn",
        attr: { type: "button", title: label, "aria-label": label, "data-social": kind },
      });
      renderAuthorSocialIcon(socialBtn, kind);
      socialBtn.onclick = () => host.openExternalUrl(url);
    }

    const groupRow = intro.createDiv({ cls: "naut-about-author naut-about-community" });
    groupRow.createSpan({ cls: "naut-about-author-label", text: t("settings.about_community") });
    const groupLinks = groupRow.createSpan({ cls: "naut-about-author-links" });
    for (const [kind, label, url] of [
      ["douyin", t("settings.about_group_douyin"), GROUP_DOUYIN_URL],
      ["xiaohongshu", t("settings.about_group_xhs"), GROUP_XHS_URL],
      ["discord", t("settings.about_group_discord"), GROUP_DISCORD_URL],
    ]) {
      const btnHost = kind === "xiaohongshu" ? groupLinks.createSpan({ cls: "naut-about-qr-wrap" }) : groupLinks;
      const communityBtn = btnHost.createEl("button", {
        cls: "naut-about-social-btn",
        attr: { type: "button", title: label, "aria-label": label, "data-community": kind },
      });
      renderAuthorSocialIcon(communityBtn, kind);
      communityBtn.onclick = () => host.openExternalUrl(url);
      if (kind === "xiaohongshu") {
        const pop = btnHost.createDiv({ cls: "naut-about-qr-pop", attr: { role: "tooltip" } });
        pop.createEl("img", {
          cls: "naut-about-qr-pop-img",
          attr: { src: xhsGroupQr, alt: t("settings.about_group_xhs_qr_alt") },
        });
        pop.createDiv({ cls: "naut-about-qr-pop-cap", text: t("settings.about_group_xhs_qr_cap") });
      }
    }

    const introBtns = intro.createDiv({ cls: "naut-about-actions" });
    const guideBtn = introBtns.createEl("button", { text: t("settings.open_guide_example"), attr: { type: "button" } });
    guideBtn.onclick = () => this.plugin.openWelcomeGuide?.();
  }
}
