import { t } from "../../i18n/index.js";
import { appendJournalEntryLine } from "../../core/journal.js";
import { pomoMinutes } from "../../core/pomodoro.js";
import {
  allSchedulePresets, clockDay, clockRange, dur, formatScheduleDesc, matchSchedulePreset, resolveDayBounds,
} from "../../core/time.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { createContextMenu, showMenuAtEvent } from "../dom-helpers.js";
import { BoundsModal } from "../modals/bounds-modal.js";
import { SchedulePresetModal } from "../modals/schedule-preset-modal.js";
import { SpiralSlotEntryModal } from "../modals/slot-entry-modal.js";

/**
 * Populate schedule presets and today's bounds actions into an Obsidian Menu or submenu.
 */
export function populateScheduleMenuItems(targetMenu, view, date, dayKey) {
  const plugin = view.plugin;
  const cfg = plugin.settings;
  const b = resolveDayBounds(cfg, dayKey).bounds;
  const set = b.start != null || b.end != null;
  const todayText = set
    ? t("spiral.actual_edit_tpl", {
      v0: b.start != null ? clockDay(b.start) : "--:--",
      v1: b.end != null ? clockDay(b.end) : "--:--",
    })
    : t("spiral.set_this_day_s_start");
  targetMenu.addItem((mi) => {
    mi.setTitle(todayText);
    mi.onClick(() => new BoundsModal(view.app, plugin, date).open());
  });
  if (set) {
    targetMenu.addItem((mi) => {
      mi.setTitle(t("spiral.reset_this_day_to_schedule"));
      mi.onClick(async () => {
        if (cfg.dayBounds) delete cfg.dayBounds[dayKey];
        await plugin.saveData(cfg);
        plugin.refresh();
      });
    });
  }
  targetMenu.addSeparator();
  const cur = matchSchedulePreset(cfg);
  for (const p of allSchedulePresets(cfg)) {
    targetMenu.addItem((mi) => {
      mi.setTitle(`${p.name}（${p.desc || formatScheduleDesc(p)}）`);
      if (cur?.id === p.id && typeof mi.setChecked === "function") mi.setChecked(true);
      mi.onClick(() => plugin.applySchedule(p, p.name));
    });
  }
  targetMenu.addItem((mi) => {
    mi.setTitle(cur
      ? t("spiral.custom_schedule_presets")
      : t("spiral.custom_tpl", { v0: formatScheduleDesc(cfg) }));
    if (!cur && typeof mi.setChecked === "function") mi.setChecked(true);
    mi.onClick(() => new SchedulePresetModal(view.app, plugin).open());
  });
}

export function openScheduleMenu(view, e, date, dayKey, anchorEl = null) {
  const menu = createContextMenu(view, e);
  populateScheduleMenuItems(menu, view, date, dayKey);
  if (anchorEl && typeof menu.showAtPosition === "function") {
    const r = anchorEl.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else {
    showMenuAtEvent(menu, e);
  }
}

/**
 * Append a newly created task or event line to the daily journal file and refresh the spiral.
 */
export async function appendSpiralSlotEntry(view, file, dayKey, line) {
  const plugin = view?.plugin;
  const cleanLine = String(line || "").trim();
  if (!isVaultFile(file) || !cleanLine || view?._upNextBusy) return false;
  view._upNextBusy = true;
  try {
    const changed = await plugin.editFile(file, (lines) => appendJournalEntryLine(lines, cleanLine));
    if (!changed) return false;
    plugin._review = null;
    plugin._revFileCache?.delete(file.path);
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    plugin.sound?.("tick");
    await view.render?.({ force: true });
    return true;
  } finally {
    view._upNextBusy = false;
  }
}

/**
 * Open a context menu on an uncolored spiral free slot (`.naut-slot`), unrecorded gap
 * (`.naut-gap`), or empty main track (`.naut-track`) to create tasks/events, backfill
 * unrecorded intervals, start a Pomodoro on the active slot, or adjust day start/end bounds.
 */
export function openEmptyBlockMenu(view, e, file, dayKey, block) {
  if (!block || !(block.end > block.start)) return;
  const plugin = view.plugin;
  const headerLabel = block.kind === "gap"
    ? t("spiral.not_recorded")
    : block.isNow
      ? t("spiral.free_now")
      : t("spiral.free_slot");
  const headerText = t("spiral.empty_block_header_tpl", {
    v0: headerLabel,
    v1: clockRange(block.start, block.end),
    v2: dur(block.end - block.start),
  });
  const menu = createContextMenu(view, e, headerText);
  const openModal = (initialMode) => {
    new SpiralSlotEntryModal(view.app, plugin, {
      block,
      initialMode,
      onSaved: (line) => view.appendSpiralSlotEntry(file, dayKey, line),
    }).open();
  };
  const snapMin = Number.isFinite(block.clickedMin) ? Math.round(block.clickedMin / 5) * 5 : null;
  const dayRel = block.dayRel ?? (dayKey === plugin.today?.().format(plugin.settings.format) ? 0 : 1);
  const hasFile = isVaultFile(file);
  let hasTop = false;

  if (block.kind === "slot") {
    if (hasFile) {
      hasTop = true;
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_scheduled_task"));
        mi.onClick(() => openModal("scheduled"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_fixed_event"));
        mi.onClick(() => openModal("event"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_flexible_todo"));
        mi.onClick(() => openModal("todo"));
      });
    }
    if (dayRel === 0 && block.isNow) {
      if (hasTop) menu.addSeparator();
      hasTop = true;
      if (plugin.settings.pomodoro?.active) {
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.stop_current_pomodoro"));
          mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
        });
      } else {
        const pomoM = pomoMinutes(plugin.ensurePomodoro());
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.standalone_pomodoro_won_t_edit_tpl", { v0: dur(pomoM) }));
          mi.onClick(() => plugin.startPomodoro(pomoM, { independent: true }));
        });
        const remMin = Math.floor(block.end - (block.now ?? block.start));
        if (remMin >= 5 && remMin < pomoM) {
          menu.addItem((mi) => {
            mi.setTitle(t("spiral.fill_current_slot_pomo_tpl", { v0: dur(remMin) }));
            mi.onClick(() => plugin.startPomodoro(remMin, { independent: true }));
          });
        }
      }
    }
    const S1 = block.bounds?.S1;
    const canSetEnd = snapMin != null && S1 != null && snapMin >= S1 + 30 && (dayRel > 0 || (block.now != null && snapMin > block.now));
    if (hasTop && (canSetEnd || hasFile)) menu.addSeparator();
    if (canSetEnd) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.set_day_end_at_tpl", { v0: clockDay(snapMin) }));
        mi.onClick(() => plugin.setBounds(dayKey, "end", snapMin));
      });
    }
  } else {
    if (hasFile) {
      hasTop = true;
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.backfill_done_task"));
        mi.onClick(() => openModal("done"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.backfill_fixed_event"));
        mi.onClick(() => openModal("event"));
      });
    }
    const E1 = block.bounds?.E1;
    const canSetStart = snapMin != null && E1 != null && snapMin <= E1 - 30;
    if (hasTop && (canSetStart || hasFile)) menu.addSeparator();
    if (canSetStart) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.set_day_start_at_tpl", { v0: clockDay(snapMin) }));
        mi.onClick(() => plugin.setBounds(dayKey, "start", snapMin));
      });
    }
  }

  if (hasFile) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.show_in_journal_1"));
      mi.onClick(() => plugin.openItem(file, { line: 0 }));
    });
  }
  showMenuAtEvent(menu, e);
}
