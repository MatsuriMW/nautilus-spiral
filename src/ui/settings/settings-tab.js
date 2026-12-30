import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { renderAboutSettings } from "./about-section.js";
import { renderActivitySettings } from "./activity-section.js";
import { renderCalendarsSettings } from "./calendars-section.js";
import {
  addChipListSetting,
  addNumberSetting,
  addTextSetting,
  addToggleSetting,
  createAdvancedSection,
  createSettingSubgroup,
  renderSettingsToc,
} from "./controls.js";
import { renderDisplaySettings } from "./display-section.js";
import { renderProSettings } from "./pro-section.js";
import { renderReviewSettings } from "./review-section.js";
import { renderScheduleSettings } from "./schedule-section.js";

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
  subGroup(containerEl) { return createSettingSubgroup(containerEl); }
  textSetting(containerEl, name, desc, key) { return addTextSetting(this.plugin, containerEl, name, desc, key); }
  chipListSetting(containerEl, name, desc, key, opts = {}) { return addChipListSetting(this.plugin, containerEl, name, desc, key, opts); }
  numberSetting(containerEl, name, desc, key, min, max, opts = {}) { return addNumberSetting(this.plugin, containerEl, name, desc, key, min, max, opts); }
  toggleSetting(containerEl, name, desc, key, opts = {}) { return addToggleSetting(this, containerEl, name, desc, key, opts); }

  renderSchedule(containerEl) { renderScheduleSettings(this, containerEl); }
  renderCalendars(containerEl) { renderCalendarsSettings(this, containerEl); }
  renderDisplay(containerEl) { renderDisplaySettings(this, containerEl); }
  renderReview(containerEl) { renderReviewSettings(this, containerEl); }
  renderActivity(containerEl) { renderActivitySettings(this, containerEl); }
  renderPro(containerEl) { renderProSettings(this, containerEl); }
  renderAbout(containerEl) { renderAboutSettings(this, containerEl); }
}
