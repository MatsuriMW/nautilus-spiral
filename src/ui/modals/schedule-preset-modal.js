import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import {
  fmtHourClock,
  fmtScheduleHour,
  formatScheduleDesc,
  matchSchedulePreset,
  parseHourClock,
  parseScheduleHour,
  sanitizeCustomPresets,
  scheduleConflictHint,
} from "../../core/time.js";
import { addModalFieldRow, createModalForm } from "./modal-form.js";

/**
 * Modal for editing default daily schedule bounds and custom schedule presets.
 */
export class SchedulePresetModal extends OB.Modal {
  constructor(app, plugin, onDone = null) {
    super(app);
    this.plugin = plugin;
    this.onDone = onDone;
    this.changed = false;
  }

  onOpen() { this.render(); }

  render() {
    const { contentEl } = this;
    contentEl.empty();
    const cfg = this.plugin.settings;
    contentEl.addClass("naut-bounds-modal");
    contentEl.addClass("naut-preset-modal");
    contentEl.createEl("h3", { text: t("modals.custom_schedule_presets") });
    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.a_schedule_sets_defaults_and") });
    const form = createModalForm(contentEl);
    const makeRow = (label, val, placeholder, cls = "") => {
      const { fieldEl } = addModalFieldRow(form, label);
      const inp = fieldEl.createEl("input", { type: "text", cls, attr: { placeholder } });
      inp.value = val;
      return inp;
    };
    const matched = matchSchedulePreset(cfg);
    const nameInp = makeRow(t("modals.name"), matched?.custom ? matched.name : "", t("modals.required_when_saving_e_g"), "naut-preset-name-inp");
    const startInp = makeRow(t("modals.start_1"), fmtScheduleHour(cfg.dayStart), "07:00 / 7.5");
    const endInp = makeRow(t("modals.end_1"), fmtScheduleHour(cfg.dayEnd), t("modals.24_00_1_04_00"));
    const cutInp = makeRow(t("modals.cutoff"), fmtHourClock(cfg.dayCutoff ?? 4), "00:00 / 04:00");
    const hint = contentEl.createDiv({ cls: "naut-modal-err" });

    const parseFields = () => {
      const ds = parseScheduleHour(startInp.value, { min: 0, max: 23.99 });
      if (ds == null) return { err: t("modals.start_must_be_between_00") };
      const de = parseScheduleHour(endInp.value, { min: 1, max: 36 });
      if (de == null || de <= ds) return { err: t("modals.end_must_be_after_start") };
      const cut = parseHourClock(cutInp.value);
      if (cut == null) return { err: t("modals.day_cutoff_must_be_00") };
      return { dayStart: ds, dayEnd: de, dayCutoff: cut };
    };
    const updateHint = () => {
      const p = parseFields();
      if (p.err) { hint.removeClass("is-warn"); hint.setText(p.err); return; }
      const warn = scheduleConflictHint(p);
      hint.toggleClass("is-warn", !!warn);
      hint.setText(warn);
    };
    for (const inp of [startInp, endInp, cutInp]) inp.addEventListener("input", updateHint);
    updateHint();

    const applyOnly = async () => {
      const p = parseFields();
      if (p.err) { hint.removeClass("is-warn"); hint.setText(p.err); return; }
      this.changed = true;
      await this.plugin.applySchedule(p, t("modals.applied_tpl", { v0: formatScheduleDesc(p) }));
      this.close();
    };
    const savePresetAndApply = async () => {
      const p = parseFields();
      if (p.err) { hint.removeClass("is-warn"); hint.setText(p.err); return; }
      const name = nameInp.value.trim();
      if (!name) {
        hint.removeClass("is-warn");
        hint.setText(t("modals.enter_a_preset_name_to"));
        nameInp.focus();
        return;
      }
      const list = sanitizeCustomPresets(cfg.customSchedulePresets).map(({ id, name: n, dayStart, dayEnd, dayCutoff }) => ({ id, name: n, dayStart, dayEnd, dayCutoff }));
      const idx = list.findIndex((x) => x.name === name);
      if (idx >= 0) list[idx] = { ...list[idx], ...p };
      else list.push({ id: `custom-${Date.now().toString(36)}`, name, ...p });
      cfg.customSchedulePresets = list;
      this.changed = true;
      await this.plugin.applySchedule(p, t("modals.saved_applied_tpl", { v0: name }));
      this.close();
    };
    for (const inp of [nameInp, startInp, endInp, cutInp]) {
      inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) { ev.preventDefault(); applyOnly(); } });
    }

    const bar = contentEl.createDiv({ cls: "naut-modal-actions" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.apply_now") }).onclick = applyOnly;
    bar.createEl("button", { text: t("modals.save_as_preset_apply") }).onclick = savePresetAndApply;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();

    const customs = sanitizeCustomPresets(cfg.customSchedulePresets);
    if (customs.length) {
      contentEl.createDiv({ cls: "naut-sec", text: t("modals.saved_custom_presets") });
      const listEl = contentEl.createDiv({ cls: "naut-preset-list" });
      for (const p of customs) {
        const row = listEl.createDiv({ cls: "naut-preset-item" });
        const info = row.createDiv({ cls: "naut-preset-info" });
        info.createSpan({ cls: "naut-preset-title", text: p.name });
        info.createSpan({ cls: "naut-preset-meta", text: p.desc });
        const acts = row.createDiv({ cls: "naut-preset-actions" });
        acts.createEl("button", { text: t("modals.use") }).onclick = async () => {
          this.changed = true;
          await this.plugin.applySchedule(p, p.name);
          this.close();
        };
        acts.createEl("button", { text: t("modals.delete") }).onclick = async () => {
          cfg.customSchedulePresets = sanitizeCustomPresets(cfg.customSchedulePresets)
            .filter((x) => x.id !== p.id)
            .map(({ id, name, dayStart, dayEnd, dayCutoff }) => ({ id, name, dayStart, dayEnd, dayCutoff }));
          this.changed = true;
          await this.plugin.saveData(cfg);
          this.plugin.refresh();
          this.render();
        };
      }
    }
    setTimeout(() => startInp.focus(), 0);
  }

  onClose() { this.contentEl.empty(); if (this.changed && this.onDone) this.onDone(); }
}
