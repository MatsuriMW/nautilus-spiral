import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { COLORS, DEFAULTS, EXPERIENCE_PRESETS, matchExperiencePreset } from "../../core/constants.js";
import { getHooks } from "../../core/hooks.js";
import { fmtHourClock, parseHourClock } from "../../core/time.js";
import { defaultHost } from "../../host/desktop-adapter.js";
import { renderVisualThemePicker } from "./theme-picker.js";

/**
 * Render the "Display & appearance" settings page (presets, theme, colors, mainline, status bar, sounds, startup).
 */
export function renderDisplaySettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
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
    (expRow.settingEl || expRow.el)?.addClass?.("naut-setting-stack");
    for (const preset of EXPERIENCE_PRESETS) {
      expRow.addButton((b) => {
        b.setButtonText(preset.name).setTooltip(preset.desc);
        expBtns.push({ p: preset, btn: b });
        b.onClick(async () => {
          Object.assign(s, preset.values);
          tab.plugin.pastDayCache?.clear();
          await tab.plugin.saveData(s);
          tab.plugin.refresh();
          tab.plugin.refreshCapacity();
          tab.display();
        });
      });
    }
    syncExpBtns();
  }
  tab.toggleSetting(containerEl, t("settings.show_pomodoro_bar"), t("settings.show_pomodoro_bar_desc"), "showPomodoro", { defaultOn: true, after: syncExpBtns });
  tab.toggleSetting(containerEl, t("settings.show_unrecorded_time"), t("settings.past_time_with_no_event"), "showUnrecorded", { defaultOn: true, after: syncExpBtns });
  tab.toggleSetting(
    containerEl,
    t("settings.export_redact_person_names"),
    t("settings.export_redact_person_names_desc"),
    "exportRedactPersonNames",
    { defaultOn: true, after: () => tab.display() },
  );
  if (s.exportRedactPersonNames !== false) {
    const sub = tab.subGroup(containerEl);
    tab.chipListSetting(
      sub,
      t("settings.export_redact_names"),
      t("settings.export_redact_names_desc"),
      "exportRedactNames",
      { placeholder: t("settings.export_redact_names_placeholder") },
    );
  }
  {
    const options = tab.advancedSettings(containerEl, t("settings.progress_shortcuts"));
    new OB.Setting(options)
      .setName(t("settings.progress_quick_step"))
      .setDesc(t("settings.percentage_step_for_shift_click"))
      .addDropdown((d) => d
        .addOption("25", t("settings.25_4_steps"))
        .addOption("10", t("settings.10_10_steps"))
        .setValue(String(s.progressStep || 25))
        .onChange(async (v) => {
          s.progressStep = Number(v) || 25;
          await tab.plugin.saveData(s);
          tab.plugin.refresh();
        }));
  }

  containerEl.createEl("h3", { text: t("settings.colors") });
  containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.colors_of_each_kind_of") });
  renderVisualThemePicker(tab, containerEl);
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
      await tab.plugin.saveData(s);
      tab.plugin.applyColors();
      if (containerEl.ownerDocument && containerEl.ownerDocument !== document) {
        tab.plugin.applyColors(containerEl.ownerDocument);
      }
    };
    new OB.Setting(containerEl)
      .setName(name)
      .setDesc(colorDesc[k])
      .addColorPicker((c) => c.setValue((s.colors || {})[k] || d).onChange(set))
      .addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip(t("settings.restore_default")).onClick(async () => {
        await set("");
        tab.display();
      }));
    if (k === "prio") {
      tab.chipListSetting(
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
  tab.toggleSetting(containerEl, t("config.mainline"), t("settings.tasks_whose_block_carries_a_1"), "showMain", {
    defaultOn: true,
    redraw: true,
    after: () => tab.plugin.refreshCapacity(),
  });
  if (s.showMain !== false) {
    const sub = tab.subGroup(containerEl);
    tab.toggleSetting(sub, t("settings.require_main_goal"), t("settings.require_main_goal_desc"), "requireMainGoal", { defaultOn: true, after: syncExpBtns });
    tab.chipListSetting(sub, t("settings.mainline_reminder_times"), t("settings.at_these_times_if_the"), "mainNudge", {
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
    tab.toggleSetting(containerEl, t("settings.status_bar"), statusDesc, "statusBar", {
      defaultOn: true,
      redraw: true,
      after: () => tab.plugin.refreshCapacity(),
    });
    if (s.statusBar !== false) {
      const sub = tab.subGroup(containerEl);
      const options = tab.advancedSettings(sub, t("settings.status_bar_timer_alerts"));
      tab.numberSetting(options, t("settings.highlight_continuous_work_after_minutes"), t("settings.after_working_on_one_thing"), "pomoMinutes", 0, 600);
      tab.numberSetting(options, t("settings.forgotten_timer_reminder_minutes"), t("settings.after_a_timer_has_run"), "forgottenMinutes", 0, 1440);
    }
  }
  tab.toggleSetting(containerEl, t("settings.ui_sounds"), t("settings.a_very_soft_synthesized_sound"), "uiSound", {
    defaultOn: true,
    after: (v) => { if (v) tab.plugin.sound("done"); },
  });
  tab.toggleSetting(containerEl, t("settings.open_today_s_note_on"), t("settings.today_follows_the_daily_note"), "openTodayOnStartup", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.show_nautilus_spiral_in_the"), t("settings.expands_the_left_sidebar_and"), "revealOnStartup", { defaultOn: true });
}
