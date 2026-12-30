import * as OB from "obsidian";
import { isZh, t } from "../../i18n/index.js";
import { getReviewReasons } from "../../core/constants.js";
import { defaultReviewAiPrompt, normalizeReviewDefaultMode } from "../../core/review.js";
import { GITHUB_REPO_URL } from "../../core/update-check.js";
import { defaultHost } from "../../host/desktop-adapter.js";

/**
 * Render the dedicated "Review & timing" settings tab.
 */
export function renderReviewSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const refreshReview = () => {
    tab.plugin._review = null;
    tab.plugin.refreshReviewViews?.();
  };

  containerEl.createEl("h3", { text: t("settings.review_sidebar_timing") });
  new OB.Setting(containerEl)
    .setName(t("settings.review_open_full"))
    .setDesc(t("settings.review_open_full_desc"))
    .addButton((b) => b
      .setButtonText(t("settings.review_open_full_btn"))
      .setCta()
      .onClick(() => {
        tab.app?.setting?.close?.();
        tab.plugin.openReviewView?.({ offset: 0 });
      }));
  tab.toggleSetting(containerEl, t("settings.estimate_vs_actual"), t("settings.at_the_bottom_of_the"), "showReview", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.day_review"), t("settings.today_s_review_in_the"), "showDayReview", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.write_actual_time_into_the"), t("settings.when_a_task_you_did"), "clockToNote", { defaultOn: true });
  {
    const options = tab.advancedSettings(containerEl, t("settings.estimate_calibration_range"));
    tab.numberSetting(options, t("settings.review_the_last_n_days"), t("settings.the_plugin_keeps_its_own"), "reviewDays", 7, 365, { after: refreshReview });
  }

  containerEl.createEl("h3", { text: t("settings.review_full_view") });
  new OB.Setting(containerEl)
    .setName(t("settings.review_default_mode"))
    .setDesc(t("settings.review_default_mode_desc"))
    .addDropdown((d) => d
      .addOption("30d", t("settings.review_mode_30d"))
      .addOption("day", t("settings.review_mode_day"))
      .addOption("week", t("settings.review_mode_week"))
      .addOption("month", t("settings.review_mode_month"))
      .setValue(normalizeReviewDefaultMode(s.reviewDefaultMode))
      .onChange(async (v) => {
        s.reviewDefaultMode = normalizeReviewDefaultMode(v);
        s.reviewDefaultModeUserSet = true;
        await tab.plugin.saveData(s);
        tab.plugin.refresh();
      }));
  new OB.Setting(containerEl)
    .setName(t("settings.review_display_mode"))
    .setDesc(t("settings.review_display_mode_desc"))
    .addDropdown((d) => d
      .addOption("auto", t("settings.review_display_auto"))
      .addOption("full", t("settings.review_display_full"))
      .setValue(s.reviewDisplayMode === "full" ? "full" : "auto")
      .onChange(async (v) => {
        s.reviewDisplayMode = v === "full" ? "full" : "auto";
        await tab.plugin.saveData(s);
        refreshReview();
      }));
  tab.toggleSetting(containerEl, t("settings.review_show_trend"), t("settings.review_show_trend_desc"), "reviewShowTrend", { defaultOn: true, after: refreshReview });
  tab.toggleSetting(containerEl, t("settings.review_show_rhythm"), t("settings.review_show_rhythm_desc"), "reviewShowRhythm", { defaultOn: true, after: refreshReview });
  tab.toggleSetting(containerEl, t("settings.review_show_ai_synergy"), t("settings.review_show_ai_synergy_desc"), "reviewShowAiSynergy", { defaultOn: true, after: refreshReview });

  containerEl.createEl("h3", { text: t("settings.review_reasons_ai") });
  const builtInReasons = getReviewReasons().map((r) => r.label).join(t("settings.list_sep"));
  tab.chipListSetting(
    containerEl,
    t("settings.review_custom_reasons"),
    t("settings.review_custom_reasons_desc_tpl", { v0: builtInReasons }),
    "reviewCustomReasons",
    {
      defaultValue: "",
      placeholder: t("settings.review_custom_reasons_placeholder"),
      after: refreshReview,
    },
  );

  let promptTa = null;
  const promptSetting = new OB.Setting(containerEl)
    .setName(t("settings.review_ai_prompt"))
    .setDesc(t("settings.review_ai_prompt_desc"));
  (promptSetting.settingEl || promptSetting.el)?.addClass?.("naut-setting-stack");
  promptSetting.addTextArea((ta) => {
    promptTa = ta;
    ta.setPlaceholder(defaultReviewAiPrompt());
    ta.setValue(s.reviewAiPrompt || "");
    ta.inputEl.rows = 5;
    ta.inputEl.addClass("naut-jpolicy-ta");
    ta.onChange(async (v) => {
      s.reviewAiPrompt = v;
      await tab.plugin.saveData(s);
    });
  });
  promptSetting.addExtraButton((b) => b
    .setIcon("rotate-ccw")
    .setTooltip(t("settings.restore_default"))
    .onClick(async () => {
      s.reviewAiPrompt = "";
      promptTa?.setValue("");
      await tab.plugin.saveData(s);
    }));

  const plannerSetting = new OB.Setting(containerEl)
    .setName(t("settings.ai_planner_prompt"))
    .setDesc(t("settings.ai_planner_prompt_desc"))
    .addButton((b) => b
      .setButtonText(t("settings.ai_planner_copy_today"))
      .setCta()
      .onClick(() => tab.plugin.copyAiPlanPrompt?.({ offset: 0 })))
    .addButton((b) => b
      .setButtonText(t("settings.ai_planner_copy_skill"))
      .setTooltip("SKILL.md")
      .onClick(() => tab.plugin.copyAiPlannerSkill?.()))
    .addButton((b) => b
      .setButtonText(t("settings.ai_planner_open_doc"))
      .onClick(() => (tab.plugin.host || defaultHost).openExternalUrl(
        `${GITHUB_REPO_URL}/blob/main/docs/${isZh() ? "ai-planner-prompt.zh-CN.md" : "ai-planner-prompt.md"}`,
      )));
  (plannerSetting.settingEl || plannerSetting.el)?.addClass?.("naut-setting-stack");
}
