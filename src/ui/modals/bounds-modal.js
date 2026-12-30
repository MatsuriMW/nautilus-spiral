import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { clockDay, resolveBoundInput, resolveDayBounds } from "../../core/time.js";
import { addModalFieldRow, createModalForm } from "./modal-form.js";

export class BoundsModal extends OB.Modal {
  constructor(app, plugin, date) {
    super(app);
    this.plugin = plugin;
    this.date = date;
  }

  onOpen() {
    const { contentEl } = this;
    const cfg = this.plugin.settings;
    const dayKey = this.date.format(cfg.format);
    const { bounds: b, start: S, end: E } = resolveDayBounds(cfg, dayKey);
    const isToday = this.date.isSame(this.plugin.today(), "day");
    contentEl.addClass("naut-bounds-modal");
    contentEl.createEl("h3", { text: t("modals.start_and_end_of_day_tpl", { v0: this.date.format(t("spiral.ddd_mmm_d")) }) });
    const inputs = {};
    const fmtVal = (tm) => (tm === 1440 ? "24:00" : clockDay(tm));
    const save = async () => {
      const st = resolveBoundInput("start", inputs.start.value, S, cfg);
      if (st.bad) { err.setText(st.bad); return; }
      const s1 = st.t ?? S;
      const en = resolveBoundInput("end", inputs.end.value, s1, cfg);
      if (en.bad) { err.setText(en.bad); return; }
      const e1 = en.t ?? E;
      if (e1 - s1 < 30) { err.setText(t("modals.end_must_be_at_least_tpl", { v0: clockDay(e1), v1: clockDay(s1) })); return; }
      const all = (cfg.dayBounds ||= {});
      const nb = {};
      if (st.t != null) nb.start = st.t;
      if (en.t != null) nb.end = en.t;
      if (Object.keys(nb).length) all[dayKey] = nb; else delete all[dayKey];
      await this.plugin.saveData(cfg);
      this.plugin.refresh();
      new OB.Notice(`${this.date.format("M/D")} ☀️ ${clockDay(s1)} → 🌙 ${clockDay(e1)}`);
      this.close();
    };
    const form = createModalForm(contentEl);
    const row = (kind, name, def) => {
      const { fieldEl } = addModalFieldRow(form, name);
      const inp = fieldEl.createEl("input", { type: "text", placeholder: kind === "end" ? t("modals.leave_empty_until_you_stop") : t("modals.default_tpl", { v0: fmtVal(def) }) });
      inp.value = b[kind] != null ? fmtVal(b[kind]) : "";
      inputs[kind] = inp;
      if (isToday) fieldEl.createEl("button", { text: t("modals.now_1") }).onclick = () => { inp.value = OB.moment().format("HH:mm"); inp.focus(); };
      fieldEl.createEl("button", { text: t("journal.default") }).onclick = () => { inp.value = ""; inp.focus(); };
      inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) { ev.preventDefault(); save(); } });
    };
    row("start", t("modals.start"), S);
    row("end", t("modals.end"), E);
    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.schedule_presets_are_only_defaults") });
    const err = contentEl.createDiv({ cls: "naut-modal-err" });
    const bar = contentEl.createDiv({ cls: "naut-modal-actions" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    setTimeout(() => inputs.start.focus(), 0);
  }

  onClose() { this.contentEl.empty(); }
}
