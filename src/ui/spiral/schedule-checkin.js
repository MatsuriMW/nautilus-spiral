import { t } from "../../i18n/index.js";
import { formatScheduleDesc, matchSchedulePreset } from "../../core/time.js";
import { isScheduleCheckinVisible } from "../../core/welcome-guide.js";

/**
 * Listen for direct pointer interaction on a SpiralView so switching focus into
 * the left Spiral panel on Day 3+ can surface the schedule check-in card.
 */
export function bindScheduleCheckinPointer(view) {
  const el = view?.containerEl;
  if (!el || typeof el.addEventListener !== "function") return null;
  const onPointerDown = () => view.plugin?.onSpiralPanelVisit?.(view.leaf);
  el.addEventListener("pointerdown", onPointerDown);
  return () => el.removeEventListener?.("pointerdown", onPointerDown);
}

/**
 * Render the one-time Day-3 schedule check-in card below the SpiralView header
 * and highlight the top-right More Options button until dismissed.
 */
export function renderScheduleCheckinCard({ root, moreBtn, view, plugin, date, dayKey, cfg }) {
  if (!isScheduleCheckinVisible(cfg)) return false;
  if (moreBtn?.addClass) moreBtn.addClass("is-hint");
  else moreBtn?.classList?.add?.("is-hint");

  const preset = matchSchedulePreset(cfg);
  const presetName = preset ? preset.name : t("spiral.custom_schedule");
  const presetDesc = preset?.desc || formatScheduleDesc(cfg);

  const card = root.createDiv({ cls: "naut-schedule-checkin" });
  const clearCardUi = () => {
    card.remove?.();
    if (moreBtn?.removeClass) moreBtn.removeClass("is-hint");
    else moreBtn?.classList?.remove?.("is-hint");
  };
  const top = card.createDiv({ cls: "naut-schedule-checkin-head" });
  top.createSpan({ cls: "naut-schedule-checkin-title", text: t("spiral.schedule_checkin_title") });
  const closeBtn = top.createEl("button", {
    cls: "naut-schedule-checkin-close",
    text: "×",
    attr: { type: "button", "aria-label": t("spiral.schedule_checkin_close") },
  });
  closeBtn.onclick = () => {
    clearCardUi();
    plugin?.dismissScheduleCheckin?.();
  };

  card.createDiv({
    cls: "naut-schedule-checkin-body",
    text: t("spiral.schedule_checkin_body_tpl", { v0: presetName, v1: presetDesc }),
  });

  const actions = card.createDiv({ cls: "naut-schedule-checkin-actions" });
  const adjustBtn = actions.createEl("button", {
    cls: "mod-cta",
    text: t("spiral.schedule_checkin_adjust"),
    attr: { type: "button" },
  });
  adjustBtn.onclick = (e) => {
    view?.openScheduleMenu?.(e, date, dayKey, moreBtn);
    clearCardUi();
    plugin?.dismissScheduleCheckin?.({ save: true, refresh: false });
  };

  const keepBtn = actions.createEl("button", {
    text: t("spiral.schedule_checkin_keep"),
    attr: { type: "button" },
  });
  keepBtn.onclick = () => {
    clearCardUi();
    if (plugin?.settings) plugin.settings.scheduleUserSet = true;
    plugin?.dismissScheduleCheckin?.();
  };
  return true;
}
