import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { clock, clockRange, dur, durTag, parseActualTimeInput } from "../../core/time.js";
import { addModalFieldRow, createModalForm } from "./modal-form.js";

/**
 * Modal for entering actual duration or start-end range on a completed task.
 */
export class ActualTimeModal extends OB.Modal {
  constructor(app, plugin, { item, onSaved }) {
    super(app);
    this.plugin = plugin;
    this.item = item;
    this.onSaved = onSaved;
  }

  _initialValue() {
    const it = this.item;
    if (!it) return "";
    if (it.clock && !it.clock.isAgent) {
      if (it.clock.segs?.length === 1) {
        return `${clock(it.clock.segs[0][0])}-${clock(it.clock.segs[0][1])}`;
      }
      if (it.clock.total > 0) return durTag(it.clock.total);
    }
    if (Array.isArray(it.actual) && it.actual.length === 2) {
      return `${clock(it.actual[0])}-${clock(it.actual[1])}`;
    }
    return "";
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("naut-bounds-modal", "naut-actual-modal");
    contentEl.createEl("h3", { text: t("modals.record_actual_time") });
    if (this.item?.label) {
      contentEl.createDiv({ cls: "naut-proj-note", text: this.item.label });
    }

    const form = createModalForm(contentEl);
    const { fieldEl } = addModalFieldRow(form, t("modals.actual_time_label"));
    const inp = fieldEl.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp",
      attr: { placeholder: t("modals.actual_time_placeholder") },
    });
    inp.value = this._initialValue();

    const presets = form.createDiv({ cls: "naut-actual-presets" });
    for (const label of ["15m", "30m", "45m", "1h"]) {
      const btn = presets.createEl("button", { type: "button", text: label });
      btn.onclick = () => {
        inp.value = label;
        err.setText("");
        inp.focus();
      };
    }

    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.actual_time_hint") });
    const err = contentEl.createDiv({ cls: "naut-modal-err" });

    let saving = false;
    const save = async () => {
      if (saving) return;
      const parsed = parseActualTimeInput(inp.value, this.plugin?.settings || {});
      if (parsed.empty) {
        err.setText(t("modals.actual_time_required"));
        inp.focus();
        return;
      }
      if (parsed.bad) {
        err.setText(parsed.bad);
        inp.focus();
        return;
      }
      saving = true;
      try {
        await this.onSaved?.(parsed);
        const msg = parsed.kind === "range"
          ? `⏱ ${clockRange(parsed.start, parsed.end)} · ${dur(parsed.minutes)}`
          : `⏱ ${dur(parsed.minutes)}`;
        new OB.Notice(msg);
        this.close();
      } finally {
        saving = false;
      }
    };

    inp.addEventListener("input", () => err.setText(""));
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.isComposing) {
        ev.preventDefault();
        save();
      }
    });

    const bar = contentEl.createDiv({ cls: "naut-modal-actions" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    setTimeout(() => { inp.focus(); inp.select(); }, 0);
  }

  onClose() { this.contentEl.empty(); }
}
