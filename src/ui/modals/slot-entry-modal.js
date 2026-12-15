import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { formatSpiralEntryLine } from "../../core/journal.js";
import { suggestSlotRange } from "../../core/spiral-math.js";
import { clock, clockRange, dur, durTag, parseActualTimeInput } from "../../core/time.js";
import { setHostTimeout } from "../../host/capabilities.js";

const RANGE_PRESETS = [
  ["15m", 15],
  ["30m", 30],
  ["1h", 60],
];
const TODO_PRESETS = ["15m", "30m", "45m", "1h"];
const PRIO_OPTIONS = [
  ["", "modals.entry_priority_none"],
  ["A", "[#A]"],
  ["B", "[#B]"],
  ["C", "[#C]"],
];

function formatRangeInput(start, end) {
  const s = Math.round(start);
  const e = Math.round(end);
  return `${clock(s)}-${s < 1440 && e === 1440 ? "24:00" : clock(e)}`;
}

/**
 * Modal for creating a scheduled task, fixed event, or flexible to-do from an empty
 * spiral slot, or backfilling a completed task / event into an unrecorded past gap.
 */
export class SpiralSlotEntryModal extends OB.Modal {
  constructor(app, plugin, { block, initialMode = "scheduled", onSaved }) {
    super(app);
    this.plugin = plugin;
    this.block = block;
    this.initialMode = initialMode;
    this.onSaved = onSaved;
  }

  onOpen() {
    const { contentEl } = this;
    const cfg = this.plugin?.settings || {};
    const b = this.block || { kind: "slot", start: 540, end: 570 };
    const isGap = b.kind === "gap";
    const modes = isGap ? ["done", "event"] : ["scheduled", "event", "todo"];
    let mode = modes.includes(this.initialMode) ? this.initialMode : modes[0];
    let priority = "";

    const sug = suggestSlotRange(b.start, b.end, b.clickedMin, {
      defaultDur: Math.max(30, Number(cfg.defaultDur) || 30),
      preferFullMax: isGap ? 120 : 60,
    });
    const defTodoDur = durTag(Math.min(Math.max(5, b.end - b.start), Number(cfg.defaultDur) || 30));
    let savedRangeText = formatRangeInput(sug.start, sug.end);
    let savedTodoText = defTodoDur;

    contentEl.addClass("naut-bounds-modal", "naut-slot-entry-modal");
    contentEl.createEl("h3", {
      text: isGap ? t("modals.backfill_gap_entry_title") : t("modals.new_slot_entry_title"),
    });
    contentEl.createDiv({
      cls: "naut-proj-note",
      text: `${clockRange(b.start, b.end)} · ${dur(b.end - b.start)}`,
    });

    const modeBar = contentEl.createDiv({ cls: "naut-slot-pills" });
    const modeBtns = new Map();
    const modeLabelKey = {
      scheduled: "modals.entry_mode_scheduled",
      event: "modals.entry_mode_event",
      todo: "modals.entry_mode_todo",
      done: "modals.entry_mode_done",
    };

    const titleRow = contentEl.createDiv({ cls: "naut-modal-row" });
    titleRow.createSpan({ cls: "naut-modal-label", text: t("modals.entry_content_label") });
    const titleInp = titleRow.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp",
      attr: { placeholder: t("modals.entry_content_placeholder") },
    });

    const timeRow = contentEl.createDiv({ cls: "naut-modal-row" });
    const timeLabel = timeRow.createSpan({ cls: "naut-modal-label" });
    const timeInp = timeRow.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp",
    });

    const presetsEl = contentEl.createDiv({ cls: "naut-actual-presets" });

    const prioRow = contentEl.createDiv({ cls: "naut-modal-row" });
    prioRow.createSpan({ cls: "naut-modal-label", text: t("modals.entry_priority_label") });
    const prioBar = prioRow.createDiv({ cls: "naut-slot-pills naut-slot-prio" });
    const prioBtns = new Map();

    const previewEl = contentEl.createDiv({ cls: "naut-proj-note naut-slot-preview" });
    const err = contentEl.createDiv({ cls: "naut-modal-err" });

    const resolveRangeFromInput = () => {
      const parsed = parseActualTimeInput(timeInp.value, cfg);
      if (parsed.empty || parsed.bad) return parsed;
      if (parsed.kind === "range") return parsed;
      return { kind: "range", start: sug.start, end: sug.start + parsed.minutes, minutes: parsed.minutes };
    };

    const buildCandidateLine = (rawTitle) => {
      if (mode === "todo") {
        const rawDur = timeInp.value.trim();
        let duration = null;
        if (rawDur) {
          const parsed = parseActualTimeInput(rawDur, cfg);
          if (parsed.kind !== "duration") return { bad: parsed.bad || t("modals.actual_time_invalid_tpl", { v0: rawDur }) };
          duration = parsed.minutes;
        }
        return { line: formatSpiralEntryLine({ mode, title: rawTitle, duration, priority }) };
      }
      const parsed = resolveRangeFromInput();
      if (parsed.empty) return { bad: t("modals.entry_range_required") };
      if (parsed.bad) return { bad: parsed.bad };
      return { line: formatSpiralEntryLine({ mode, title: rawTitle, start: parsed.start, end: parsed.end, priority }) };
    };

    const updatePreview = () => {
      const cleanTitle = titleInp.value.trim();
      if (!cleanTitle) {
        previewEl.setText("");
        return;
      }
      const res = buildCandidateLine(cleanTitle);
      previewEl.setText(res.line ? `→ ${res.line}` : "");
    };

    const renderPresets = () => {
      presetsEl.empty();
      if (mode === "todo") {
        for (const label of TODO_PRESETS) {
          const btn = presetsEl.createEl("button", { type: "button", text: label });
          btn.onclick = () => {
            timeInp.value = label;
            savedTodoText = label;
            err.setText("");
            updatePreview();
            titleInp.focus();
          };
        }
        return;
      }
      for (const [label, mins] of RANGE_PRESETS) {
        const btn = presetsEl.createEl("button", { type: "button", text: label });
        btn.onclick = () => {
          const cur = resolveRangeFromInput();
          let start = cur.kind === "range" ? cur.start : sug.start;
          if (start + mins > b.end && b.end - b.start >= mins) start = b.end - mins;
          timeInp.value = formatRangeInput(start, start + mins);
          savedRangeText = timeInp.value;
          err.setText("");
          updatePreview();
          titleInp.focus();
        };
      }
      const fullBtn = presetsEl.createEl("button", {
        type: "button",
        text: t("modals.entry_whole_slot_tpl", { v0: dur(b.end - b.start) }),
      });
      fullBtn.onclick = () => {
        timeInp.value = formatRangeInput(b.start, b.end);
        savedRangeText = timeInp.value;
        err.setText("");
        updatePreview();
        titleInp.focus();
      };
    };

    const syncModeUi = () => {
      for (const [m, btn] of modeBtns) btn.toggleClass("is-active", m === mode);
      const isTodo = mode === "todo";
      timeLabel.setText(isTodo ? t("modals.entry_duration_label") : t("modals.entry_range_label"));
      timeInp.setAttribute("placeholder", isTodo ? t("modals.entry_duration_placeholder") : t("modals.entry_range_placeholder"));
      timeInp.value = isTodo ? savedTodoText : savedRangeText;
      prioRow.toggleClass("is-hidden", mode === "event");
      renderPresets();
      err.setText("");
      updatePreview();
    };

    for (const m of modes) {
      const btn = modeBar.createEl("button", { type: "button", text: t(modeLabelKey[m]) });
      btn.onclick = () => {
        if (m === mode) return;
        if (mode === "todo") savedTodoText = timeInp.value;
        else savedRangeText = timeInp.value;
        mode = m;
        syncModeUi();
        titleInp.focus();
      };
      modeBtns.set(m, btn);
    }

    for (const [val, lbl] of PRIO_OPTIONS) {
      const btn = prioBar.createEl("button", {
        type: "button",
        text: val ? lbl : t(lbl),
      });
      btn.toggleClass("is-active", priority === val);
      btn.onclick = () => {
        priority = val;
        for (const [k, bEl] of prioBtns) bEl.toggleClass("is-active", k === priority);
        updatePreview();
        titleInp.focus();
      };
      prioBtns.set(val, btn);
    }

    let saving = false;
    const save = async () => {
      if (saving) return;
      const cleanTitle = titleInp.value.trim();
      if (!cleanTitle) {
        err.setText(t("modals.entry_content_required"));
        titleInp.focus();
        return;
      }
      const res = buildCandidateLine(cleanTitle);
      if (res.bad || !res.line) {
        err.setText(res.bad || t("modals.entry_range_required"));
        timeInp.focus();
        return;
      }
      saving = true;
      try {
        await this.onSaved?.(res.line);
        new OB.Notice(res.line);
        this.close();
      } finally {
        saving = false;
      }
    };

    titleInp.addEventListener("input", () => {
      err.setText("");
      updatePreview();
    });
    timeInp.addEventListener("input", () => {
      if (mode === "todo") savedTodoText = timeInp.value;
      else savedRangeText = timeInp.value;
      err.setText("");
      updatePreview();
    });
    const onEnter = (ev) => {
      if (ev.key === "Enter" && !ev.isComposing) {
        ev.preventDefault();
        save();
      }
    };
    titleInp.addEventListener("keydown", onEnter);
    timeInp.addEventListener("keydown", onEnter);

    const bar = contentEl.createDiv({ cls: "naut-modal-actions" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();

    syncModeUi();
    setHostTimeout(() => titleInp.focus(), 0);
  }

  onClose() { this.contentEl.empty(); }
}
