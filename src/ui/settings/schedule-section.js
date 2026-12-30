import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import {
  allSchedulePresets,
  fmtHourClock,
  fmtScheduleHour,
  formatScheduleDesc,
  matchSchedulePreset,
  parseHourClock,
  parseScheduleHour,
  scheduleConflictHint,
} from "../../core/time.js";
import { detectObsidianDailyTemplatePath } from "../../core/welcome-guide.js";
import { trimSlash } from "../../core/tokens.js";
import { VaultTemplatePickerModal } from "../modals/journal-setup-modal.js";
import { SchedulePresetModal } from "../modals/schedule-preset-modal.js";
import { addValidatedTextSetting, configureCompactNumericInput } from "./controls.js";

/**
 * Render the "Schedule & daily notes" settings tab.
 */
export function renderScheduleSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  containerEl.createEl("h3", { text: t("settings.schedule") });
  let warnEl = null;
  const updateWarn = () => {
    if (!warnEl) return;
    const msg = scheduleConflictHint(s);
    warnEl.setText(msg);
    warnEl.style.display = msg ? "" : "none";
  };
  const presetRow = new OB.Setting(containerEl)
    .setName(t("settings.schedule_preset"))
    .setDesc(t("settings.presets_only_set_your_default"));
  (presetRow.settingEl || presetRow.el)?.addClass?.("naut-setting-stack");
  const presetBtns = [];
  const syncPresetBtns = () => {
    const cur = matchSchedulePreset(s);
    for (const { p, btn } of presetBtns) {
      if (cur?.id === p.id) btn.setCta();
      else btn.removeCta();
    }
  };
  for (const p of allSchedulePresets(s)) {
    presetRow.addButton((b) => {
      b.setButtonText(p.name).setTooltip(p.desc || formatScheduleDesc(p));
      presetBtns.push({ p, btn: b });
      b.onClick(async () => {
        await tab.plugin.applySchedule(p);
        tab.display();
      });
    });
  }
  presetRow.addButton((b) => {
    b.setButtonText(t("settings.custom")).setTooltip(t("settings.custom_schedule_manage_presets"))
      .onClick(() => new SchedulePresetModal(tab.app, tab.plugin, () => tab.display()).open());
  });
  syncPresetBtns();

  const fmtBoundHour = (h) => (Math.abs(h - Math.round(h)) < 1e-6 ? String(Math.round(h)) : fmtScheduleHour(h));
  const schedHour = (name, desc, key, min, max, check) => addValidatedTextSetting(containerEl, {
    name,
    desc,
    format: () => fmtBoundHour(s[key]),
    configureInput: configureCompactNumericInput,
    parse: (v) => {
      const n = parseScheduleHour(v, { min, max });
      return n != null && (!check || check(n)) ? n : null;
    },
    onValid: async (n) => {
      s[key] = n;
      s.scheduleUserSet = true;
      tab.plugin.dismissScheduleCheckin?.({ save: false, refresh: false });
      tab.plugin.pastDayCache?.clear();
      await tab.plugin.saveData(s);
      syncPresetBtns();
      updateWarn();
      tab.plugin.refresh();
    },
  });
  schedHour(t("settings.day_starts_at"), t("settings.default_spiral_start_0_23"), "dayStart", 0, 23.99, (n) => n < (Number(s.dayEnd) || 24));
  schedHour(t("settings.day_ends_at"), t("settings.default_spiral_end_supports_24"), "dayEnd", 1, 36, (n) => n > (Number(s.dayStart) || 0));

  addValidatedTextSetting(containerEl, {
    name: t("settings.daily_note_cutoff"),
    desc: t("settings.before_this_time_it_still"),
    placeholder: "04:00",
    configureInput: configureCompactNumericInput,
    format: () => fmtHourClock(s.dayCutoff ?? 4),
    parse: (v) => parseHourClock(v),
    onValid: async (h) => {
      if (s.dayCutoff === h) return;
      s.dayCutoff = h;
      s.scheduleUserSet = true;
      tab.plugin.dismissScheduleCheckin?.({ save: false, refresh: false });
      tab.plugin.pastDayCache?.clear();
      tab.plugin.cal?.cache?.clear?.();
      tab.plugin._revFileCache?.clear?.();
      await tab.plugin.saveData(s);
      syncPresetBtns();
      updateWarn();
      tab.plugin.app.workspace.trigger("nautilus-spiral:day-cutoff-changed");
      tab.plugin.refresh();
    },
  });
  warnEl = containerEl.createDiv({ cls: "naut-proj-note naut-setting-warn" });
  updateWarn();

  containerEl.createEl("h3", { text: t("settings.daily_notes") });
  const det = tab.plugin.journalDetect();
  const auto = s.journalAuto !== false;
  new OB.Setting(containerEl)
    .setName(t("settings.find_today_s_daily_note"))
    .setDesc(t("settings.follows_obsidian_s_daily_notes_tpl", {
      v0: det.folder ? det.folder + "/" : t("settings.vault_root"),
      v1: det.format,
      v2: det.from,
    }))
    .addToggle((tgl) => tgl.setValue(auto).onChange(async (v) => {
      s.journalAuto = v;
      if (v) {
        const d2 = tab.plugin.journalDetect();
        s.folder = d2.folder;
        s.format = d2.format;
      }
      await tab.plugin.saveData(s);
      tab.plugin.refresh();
      tab.display();
    }));

  const jt = (name, desc, key, norm = (v) => v.trim()) => new OB.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => inp
    .setValue(s[key])
    .onChange(async (v) => {
      s[key] = norm(v);
      s.journalAuto = false;
      await tab.plugin.saveData(s);
      tab.plugin.refresh();
      tab.display();
    }));
  jt(t("settings.daily_note_folder"), t("settings.filled_in_stop_auto_detecting"), "folder", trimSlash);
  jt(t("settings.daily_note_file_name_format"), t("settings.moment_js_format_e_g"), "format", (v) => v.trim().replace(/\\/g, "/"));

  const jp = tab.plugin.getJournalPolicy();
  const hasDeck = !!tab.plugin.agentDeck?.();
  const obsTpl = detectObsidianDailyTemplatePath(tab.app);
  const creationRow = new OB.Setting(containerEl)
    .setName(t("settings.daily_note_creation"))
    .setDesc(hasDeck ? t("settings.shared_with_agent_deck_manual") : t("settings.what_to_do_when_today"))
    .addDropdown((d) => d
      .addOption("auto", t("settings.auto_create"))
      .addOption("manual", t("settings.create_manually"))
      .setValue(jp.mode === "manual" ? "manual" : "auto")
      .onChange(async (v) => { await tab.plugin.updateJournalPolicy({ mode: v, configured: true }); tab.display(); }))
    .addButton((b) => b
      .setButtonText(t("settings.open_setup_wizard"))
      .onClick(async () => {
        const res = await tab.plugin.promptJournalPolicyIfNeeded({ manualTrigger: true });
        if (res?.saved && res?.policy?.mode === "auto") {
          const d = tab.plugin.today();
          const path = tab.plugin.journalPath(d);
          if (!tab.app.vault.getAbstractFileByPath(path)) {
            await tab.plugin.openToday(true);
          }
        }
        tab.display();
      }));
  (creationRow.settingEl || creationRow.el)?.addClass?.("naut-setting-stack");

  if (jp.mode !== "manual") {
    const jpSub = tab.subGroup(containerEl);
    new OB.Setting(jpSub)
      .setName(t("settings.daily_note_template"))
      .setDesc(t("settings.template_used_when_auto_creating"))
      .addDropdown((d) => d
        .addOption("obsidian", obsTpl ? t("settings.follow_obsidian_template_tpl", { v0: obsTpl }) : t("settings.follow_obsidian_template_none"))
        .addOption("file", t("settings.vault_template_file"))
        .addOption("custom", t("settings.custom_template_text"))
        .addOption("none", t("settings.blank_default_frontmatter"))
        .setValue(jp.templateSource || "obsidian")
        .onChange(async (v) => { await tab.plugin.updateJournalPolicy({ templateSource: v, configured: true }); tab.display(); }));
    if (jp.templateSource === "file") {
      const tplFileRow = new OB.Setting(jpSub)
        .setName(t("settings.template_file_path"))
        .setDesc(t("settings.choose_a_markdown_file_in"))
        .addText((inp) => inp
          .setPlaceholder("Templates/Daily.md")
          .setValue(jp.templatePath || "")
          .onChange(async (v) => { await tab.plugin.updateJournalPolicy({ templatePath: trimSlash(v), configured: true }); }))
        .addButton((b) => b
          .setButtonText(t("modals.choose_file"))
          .onClick(() => new VaultTemplatePickerModal(tab.app, async (f) => {
            await tab.plugin.updateJournalPolicy({ templatePath: f.path, configured: true });
            tab.display();
          }).open()));
      (tplFileRow.settingEl || tplFileRow.el)?.addClass?.("naut-setting-stack");
    } else if (jp.templateSource === "custom") {
      const taSetting = new OB.Setting(jpSub)
        .setName(t("settings.template_content"))
        .setDesc(t("settings.enter_template_body_supports_title"));
      (taSetting.settingEl || taSetting.el)?.addClass?.("naut-setting-stack");
      taSetting.addTextArea((ta) => {
        ta.setPlaceholder(t("settings.date_date_yyyy_mm_dd"));
        ta.setValue(jp.templateText || "");
        ta.inputEl.rows = 4;
        ta.inputEl.addClass("naut-jpolicy-ta");
        ta.onChange(async (v) => { await tab.plugin.updateJournalPolicy({ templateText: v, configured: true }); });
      });
    }
  }

  if (hasDeck) {
    new OB.Setting(containerEl)
      .setName(t("settings.ai_auto_log_placement"))
      .setDesc(t("settings.where_agent_deck_inserts_its"))
      .addDropdown((d) => d
        .addOption("bottom", t("settings.bottom_of_note_default"))
        .addOption("top", t("settings.top_of_note_below_frontmatter"))
        .addOption("after-heading", t("settings.under_a_heading"))
        .addOption("placeholder", t("settings.at_template_ai_placeholder"))
        .setValue(jp.aiPlacement || "bottom")
        .onChange(async (v) => { await tab.plugin.updateJournalPolicy({ aiPlacement: v, configured: true }); tab.display(); }));
    if (jp.aiPlacement === "after-heading") {
      const aiSub = tab.subGroup(containerEl);
      new OB.Setting(aiSub)
        .setName(t("settings.target_heading"))
        .setDesc(t("settings.heading_from_your_template_e"))
        .addText((inp) => inp
          .setPlaceholder(t("settings.ai_log"))
          .setValue(jp.aiAnchorHeading || "")
          .onChange(async (v) => { await tab.plugin.updateJournalPolicy({ aiAnchorHeading: v.trim(), configured: true }); }));
    }
  }

  containerEl.createEl("h3", { text: t("settings.task_scheduling") });
  tab.numberSetting(containerEl, t("settings.default_task_length_minutes"), t("settings.used_for_tasks_without_a"), "defaultDur", 1, 240);
  tab.toggleSetting(containerEl, t("settings.run_doing_tasks_in_parallel"), t("settings.several_doing_tasks_all_start"), "parallelDoing", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.split_tasks_across_events"), t("settings.split_tasks_across_events_desc"), "splitTasks", {
    defaultOn: true,
    redraw: true,
    after: () => { tab.plugin.pastDayCache?.clear(); tab.plugin.refreshCapacity(); },
  });
  if (s.splitTasks !== false) {
    const splitSub = tab.subGroup(containerEl);
    tab.numberSetting(splitSub, t("settings.shortest_chunk_minutes"), t("settings.when_events_split_a_task"), "minChunk", 0, 240);
  }
  tab.toggleSetting(containerEl, t("settings.top_level_budget_only"), t("settings.top_level_budget_only_desc"), "topLevelBudgetOnly", {
    after: () => { tab.plugin.pastDayCache?.clear(); tab.plugin.spiralJournalCache?.clear?.(); tab.plugin.refreshCapacity(); },
  });
  tab.toggleSetting(containerEl, t("settings.respect_journal_event_order"), t("settings.when_on_open_to_dos"), "respectEventOrder", {
    after: () => tab.plugin.pastDayCache?.clear(),
  });

  containerEl.createEl("h3", { text: t("settings.hard_rules_today_s_note") });
  tab.numberSetting(containerEl, t("settings.max_doing_at_once"), t("settings.when_one_more_starts_the"), "doingLimit", 0, 20);
  tab.numberSetting(containerEl, t("settings.pause_doing_after_idle_hours"), t("settings.if_neither_the_line_nor"), "staleHours", 0, 48);
}
