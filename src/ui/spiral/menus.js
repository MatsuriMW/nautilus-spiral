import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { KW_SOUND, UP_NEXT_MENU_GROUPS, UP_NEXT_PRIORITY_ITEMS } from "../../core/constants.js";
import { canFocusItem } from "../../core/focus-now.js";
import { appendJournalEntryLine, canonKw, cycleUpNextStatus, isReviewItem, kwLineChange, parseJournal, stepProgressLine, toKeyword } from "../../core/journal.js";
import { clearPinnedTasks, isTaskPinned, togglePinnedTask } from "../../core/pinned-tasks.js";
import { pomoMinutes } from "../../core/pomodoro.js";
import { taskPriority, toPriority } from "../../core/priority.js";
import { isAutoTask, isUntimedDoneTask } from "../../core/schedule.js";
import { truncText } from "../../core/spiral-math.js";
import { resolveTaskOwner } from "../../core/task-semantics.js";
import { allSchedulePresets, clock, clockDay, clockRange, dur, formatScheduleDesc, matchSchedulePreset, resolveDayBounds, workKey } from "../../core/time.js";
import { upsertManualActualTimeLines } from "../../core/timing-rules.js";
import { findBlockIdLine } from "../../core/tokens.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { ActualTimeModal } from "../modals/actual-time-modal.js";
import { AiSessionsModal } from "../modals/ai-sessions-modal.js";
import { BoundsModal } from "../modals/bounds-modal.js";
import { SchedulePresetModal } from "../modals/schedule-preset-modal.js";
import { SpiralSlotEntryModal } from "../modals/slot-entry-modal.js";
import { bindContextMenu, showMenuAtEvent } from "../dom-helpers.js";

import { attachSubmenuSafeTriangle } from "./submenu-aim.js";

export function handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep, playing = false }) {
  if (!playing && e.shiftKey && item.kind === "task" && item.state === "open" && !item.container && !isAutoTask(item, autoKeys) && item.line != null) {
    e.preventDefault();
    e.stopPropagation();
    view.advanceUpNextProgress(file, dayKey, item, e.altKey ? -pStep : pStep);
    return;
  }
  plugin.openItem(file, item);
}

/**
 * Open the appropriate item context menu (open task, event, or done task) on right-click.
 */
export function handleItemContextMenu(e, { item, header, view, file, dayKey, autoKeys, journalLines }) {
  if (item.kind === "task" && item.state === "open" && !item.container && item.line != null) {
    const prioLine = resolveTaskOwner(item).line;
    const curPrio = item.inheritedFrom != null ? taskPriority(journalLines[prioLine]) : (item.priority || taskPriority(journalLines[prioLine]));
    view.openUpNextMenu(e, file, dayKey, item, curPrio, { header });
  } else if (item.kind === "event") {
    view.openEventMenu(e, file, dayKey, item, { header });
  } else if (item.kind === "task" && item.state === "done" && item.line != null) {
    view.openDoneMenu(e, file, item, { header, dayKey, autoKeys });
  }
}

/**
 * Shared click, Shift+Click progress stepping, and right-click context menu wiring
 * used uniformly across spiral segments and outer callout labels.
 */
export function bindInteractiveItemEvents({ target, item, header, view, plugin, file, dayKey, autoKeys, pStep, journalLines }) {
  target.addEventListener("click", (e) => {
    handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep });
  });
  if ((item.kind === "task" && (item.state === "open" ? !item.container : item.state === "done") && item.line != null) || item.kind === "event") {
    bindContextMenu(target, (e) => {
      handleItemContextMenu(e, { item, header, view, file, dayKey, autoKeys, journalLines });
    });
  }
}

export async function mutateUpNextLine(view, file, dayKey, item, mutate) {
  const plugin = view.plugin;
  const owner = resolveTaskOwner(item);
  let targetLine = owner.line;
  const mirror = item?.mirror?.path && item?.mirror?.blockId && item?.inheritedFrom == null ? item.mirror : null;
  if ((!file && !mirror) || targetLine == null || view._upNextBusy) return;
  view._upNextBusy = true;
  try {
    const targetKey = owner.key;
    let beforeRaw = null, out = null;
    let soundPath = file?.path || mirror?.path;
    let changed = false;

    if (mirror) {
      const srcFile = view.app.vault.getAbstractFileByPath(mirror.path);
      if (!isVaultFile(srcFile)) return;
      soundPath = srcFile.path;
      const applyMirrorLinesMut = (lines) => {
        const srcIdx = findBlockIdLine(lines, mirror.blockId);
        if (srcIdx < 0) return 0;
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        const hit = curItems.find((tk) => tk.line === srcIdx) || null;
        const cur = lines[srcIdx];
        out = mutate(cur, srcIdx, hit);
        if (!out || out.nextRaw === cur) return 0;
        beforeRaw = cur;
        lines[srcIdx] = out.nextRaw;
        targetLine = srcIdx;
        return 1;
      };
      const deck = plugin.agentDeck();
      if (deck && typeof deck.updateMirrorBlock === "function" && !plugin.journalView(srcFile)) {
        const res = await deck.updateMirrorBlock(mirror, (cur, srcIdx, srcLines) => {
          const curItems = parseJournal(srcLines.join("\n"), plugin.settings);
          const hit = curItems.find((tk) => tk.line === srcIdx) || null;
          out = mutate(cur, srcIdx, hit);
          if (!out || out.nextRaw === cur) return cur;
          beforeRaw = cur;
          targetLine = srcIdx;
          return out.nextRaw;
        });
        changed = Boolean(res?.changed);
      } else {
        changed = await plugin.editFile(srcFile, applyMirrorLinesMut);
      }
    } else {
      changed = await plugin.editFile(file, (lines) => {
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        let hit = null;
        if (targetKey) {
          const hits = curItems.filter((tk) => tk.kind === "task" && resolveTaskOwner(tk).key === targetKey);
          if (hits.length) {
            hit = hits.find((tk) => resolveTaskOwner(tk).line === targetLine) || hits.find((tk) => tk.state === "open") || hits[0];
            targetLine = resolveTaskOwner(hit).line;
          }
        }
        if (targetLine < 0 || targetLine >= lines.length) return 0;
        const cur = lines[targetLine];
        out = mutate(cur, targetLine, hit);
        if (!out || out.nextRaw === cur) return 0;
        beforeRaw = cur;
        lines[targetLine] = out.nextRaw;
        return 1;
      });
    }
    if (!changed || !out) return;
    out.after?.(targetLine);
    if (out.soundKw && canonKw(out.soundKw) !== "DOING") {
      const active = plugin.settings.pomodoro?.active;
      if (active && active.dayKey === dayKey && active.task?.key === targetKey) {
        plugin._pomoModalTask = { dayKey: active.dayKey, key: targetKey };
        try { await plugin.stopPomodoro(false, { ask: false, silent: true }); }
        finally { if (plugin._pomoModalTask?.key === targetKey) plugin._pomoModalTask = null; }
      }
    }
    const ch = beforeRaw != null ? kwLineChange(beforeRaw, out.nextRaw) : null;
    const shouldSound = ch ? plugin.kwFresh(soundPath, [ch]).length > 0 : true;
    if (shouldSound && out.soundKw) plugin.kwSound(KW_SOUND[out.soundKw] || "TODO");
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    await view.render({ force: true });
  } finally {
    view._upNextBusy = false;
  }
}

function singleOpenSinceOf(plugin, dayKey, targetKey) {
  if (!targetKey || typeof plugin?.today !== "function") return "";
  if (dayKey !== plugin.today().format(plugin.settings.format)) return "";
  const segs = (plugin.settings?.workLog?.[dayKey] || {})[targetKey];
  if (!Array.isArray(segs) || segs.length !== 1) return "";
  const [start, end] = segs[0] || [];
  return end == null && Number.isFinite(start) ? clock(start) : "";
}

export function advanceUpNextProgress(view, file, dayKey, item, delta = 25) {
  const targetKey = resolveTaskOwner(item).key;
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => {
    const res = stepProgressLine(cur, delta, OB.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, targetKey),
    });
    if (!res.changed) return { nextRaw: cur, soundKw: null };
    return {
      nextRaw: res.nextRaw,
      soundKw: res.done ? "DONE" : null,
      after: () => {
        view._upNextHold?.get(dayKey)?.delete(targetLine);
        if (!res.done) view.plugin.sound("tick");
      },
    };
  });
}

function createContextMenu(view, e, headerText = "") {
  e?.preventDefault?.();
  e?.stopPropagation?.();
  view._hideDotTip?.();
  const menu = new OB.Menu();
  if (headerText) {
    menu.addItem((mi) => {
      mi.setTitle(headerText);
      if (typeof mi.setDisabled === "function") mi.setDisabled(true);
    });
    menu.addSeparator();
  }
  return menu;
}

export function cycleUpNext(view, file, dayKey, item, rowIdx = 0) {
  if (!view._upNextHold) view._upNextHold = new Map();
  let hold = view._upNextHold.get(dayKey);
  if (!hold) { hold = new Map(); view._upNextHold.set(dayKey, hold); }
  const key = resolveTaskOwner(item).key;
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => {
    const rawPrev = hold.get(targetLine);
    const prev = rawPrev && (!rawPrev.lastRaw || rawPrev.lastRaw === cur) ? rawPrev : null;
    const res = cycleUpNextStatus(cur, prev?.origRaw ?? null, OB.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, key),
    });
    return {
      nextRaw: res.nextRaw,
      soundKw: res.nextKw,
      after: () => {
        if (res.origRaw != null) hold.set(targetLine, { origRaw: res.origRaw, lastRaw: res.nextRaw, key, idx: rawPrev?.idx ?? rowIdx });
        else hold.delete(targetLine);
      },
    };
  });
}

export function setUpNextKeyword(view, file, dayKey, item, kw) {
  const target = String(kw || "TODO").toUpperCase();
  const targetKey = resolveTaskOwner(item).key;
  const isToday = !dayKey
    || typeof view.plugin?.today !== "function"
    || dayKey === view.plugin.today().format(view.plugin.settings.format);
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => ({
    nextRaw: toKeyword(cur, target, OB.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, targetKey),
      isToday,
    }),
    soundKw: target,
    after: () => view._upNextHold?.get(dayKey)?.delete(targetLine),
  }));
}

export function setUpNextPriority(view, file, dayKey, item, prio) {
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine) => ({
    nextRaw: toPriority(cur, prio, true),
    soundKw: null,
    after: () => {
      view._upNextHold?.get(dayKey)?.delete(targetLine);
      view.plugin.sound("tick");
    },
  }));
}

/**
 * Toggle per-day pin status for a task in `plugin.settings.pinnedTasks` and re-render.
 */
export async function toggleTaskPin(view, dayKey, item) {
  const plugin = view?.plugin;
  if (!plugin?.settings) return { pinnedTasks: {}, key: "", pinned: false, changed: false };
  const store = (plugin.settings.pinnedTasks ||= {});
  const res = togglePinnedTask(store, dayKey, item);
  if (res.changed) {
    plugin.saveSoon?.();
    plugin.sound?.("tick");
    await view.render?.({ force: true });
  }
  return res;
}

/**
 * Clear all pinned tasks for `dayKey` and re-render.
 */
export async function clearPinnedTasksForDay(view, dayKey) {
  const plugin = view?.plugin;
  if (!plugin?.settings) return { pinnedTasks: {}, changed: false };
  const res = clearPinnedTasks(plugin.settings.pinnedTasks, dayKey);
  if (res.changed) {
    plugin.saveSoon?.();
    plugin.sound?.("tick");
    await view.render?.({ force: true });
  }
  return res;
}

function appendAgentSessionMenuItems(menu, view, item, { file, dayKey } = {}) {
  const sessions = view?.resolveTaskSessions?.(item, { file, dayKey }) || [];
  if (!sessions.length) return false;
  const plugin = view.plugin;
  const deck = plugin?.agentDeck?.();
  const canConv = typeof deck?.openConversation === "function";
  const canOpenClient = typeof deck?.openSessionBySid === "function"
    || typeof deck?.openSession === "function"
    || sessions.some((s) => s.agent === "claude" || s.agent === "codex" || s.agent === "dsh");
  const openListModal = () => new AiSessionsModal(
    plugin,
    item?.label || t("modals.agent_sessions"),
    [{ list: sessions.map((s) => ({ ...s, related: true })) }],
  ).open();
  if (canConv) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.view_original_conversation"));
      mi.onClick(() => {
        if (sessions.length === 1) plugin.openAgentConversation(sessions[0]);
        else openListModal();
      });
    });
  }
  if (canOpenClient || !canConv) {
    menu.addItem((mi) => {
      mi.setTitle(canConv ? t("spiral.open_in_agent_client") : t("spiral.open_original_dialog"));
      mi.onClick(() => {
        if (sessions.length === 1 && canOpenClient) {
          plugin.openAgentSession(sessions[0].sid, sessions[0].agent, sessions[0]);
        } else {
          openListModal();
        }
      });
    });
  }
  return true;
}

function addSubmenuSection(menu, title, populate, submenuEntries, allowSubmenu = true) {
  let usedSubmenu = false;
  menu.addItem((mi) => {
    mi.setTitle(title);
    if (allowSubmenu && typeof mi.setSubmenu === "function") {
      const subMenu = mi.setSubmenu();
      populate(subMenu);
      submenuEntries.push({ parentItem: mi, subMenu });
      usedSubmenu = true;
    } else if (typeof mi.setDisabled === "function") {
      mi.setDisabled(true);
    }
  });
  if (!usedSubmenu) populate(menu);
}

function appendStatusSubmenu(menu, view, file, dayKey, item, curKw, submenuEntries, allowSubmenu = true) {
  const title = curKw ? t("spiral.task_status_tpl", { v0: curKw }) : t("spiral.task_status");
  addSubmenuSection(menu, title, (targetMenu) => {
    UP_NEXT_MENU_GROUPS.forEach((group, gi) => {
      if (gi > 0) targetMenu.addSeparator();
      for (const [kw, label] of group) {
        targetMenu.addItem((mi) => {
          mi.setTitle(label);
          if (curKw === kw && typeof mi.setChecked === "function") mi.setChecked(true);
          mi.onClick(() => view.setUpNextKeyword(file, dayKey, item, kw));
        });
      }
    });
  }, submenuEntries, allowSubmenu);
}

function appendPrioritySubmenu(menu, view, file, dayKey, item, curPrio, submenuEntries, allowSubmenu = true) {
  const title = curPrio ? t("spiral.task_priority_tpl", { v0: curPrio }) : t("spiral.task_priority");
  addSubmenuSection(menu, title, (targetMenu) => {
    for (const [prio, label] of UP_NEXT_PRIORITY_ITEMS) {
      targetMenu.addItem((mi) => {
        mi.setTitle(label);
        if (prio && curPrio === prio && typeof mi.setChecked === "function") mi.setChecked(true);
        mi.onClick(() => view.setUpNextPriority(file, dayKey, item, prio));
      });
    }
  }, submenuEntries, allowSubmenu);
}

function showContextMenu(menu, e, submenuEntries = []) {
  showMenuAtEvent(menu, e);
  if (submenuEntries.length > 0 && !e?._nautTouch) attachSubmenuSafeTriangle(menu, submenuEntries);
}

function appendFocusAndPinItems(menu, view, dayKey, item, { allowPin = false, pinOnlyIfPinned = false } = {}) {
  const plugin = view?.plugin;
  const isFocused = Boolean(view?.isItemFocused?.(item, dayKey));
  let added = false;
  if (canFocusItem(item) || isFocused) {
    added = true;
    menu.addItem((mi) => {
      mi.setTitle(item?.kind === "event"
        ? (isFocused ? t("spiral.exit_event_focus") : t("spiral.focus_this_event"))
        : (isFocused ? t("spiral.exit_task_focus") : t("spiral.focus_this_task")));
      mi.onClick(() => view.focusOnItem?.(item, dayKey));
    });
  }
  if (allowPin && dayKey && item?.kind === "task") {
    const pinned = isTaskPinned(plugin?.settings?.pinnedTasks, dayKey, item);
    if (!pinOnlyIfPinned || pinned) {
      added = true;
      menu.addItem((mi) => {
        mi.setTitle(pinned ? t("spiral.unpin_task") : t("spiral.pin_task"));
        mi.onClick(() => view.toggleTaskPin(dayKey, item));
      });
    }
  }
  if (added) menu.addSeparator();
}

export function openUpNextMenu(view, e, file, dayKey, item, curPrio = "", opts = {}) {
  const plugin = view.plugin;
  const headerText = opts?.header || (item.inheritedFrom != null && item.inheritedLabel
    ? t("spiral.controlled_by_tpl", { v0: truncText(item.inheritedLabel, 20) })
    : "");
  const menu = createContextMenu(view, e, headerText);
  const submenuEntries = [];
  appendFocusAndPinItems(menu, view, dayKey, item, { allowPin: true });
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const isAuto = isAutoTask(item, plugin.autoKeys(dayKey));
  if (isToday && item.state !== "done") {
    const targetKey = resolveTaskOwner(item).key;
    const active = plugin.settings.pomodoro?.active;
    const isCurrentPomo = Boolean(active && active.dayKey === dayKey && active.task?.key && active.task.key === targetKey);
    if (isCurrentPomo) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.stop_current_pomodoro"));
        mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
      });
    } else {
      const pomoM = pomoMinutes(plugin.ensurePomodoro());
      const shownDurs = new Set([pomoM]);
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.start_pomodoro_tpl", { v0: dur(pomoM) }));
        mi.onClick(() => plugin.startPomodoro(pomoM, { file, dayKey, item }));
      });
      if (!isAuto && item.explicitDur) {
        const estM = Math.min(240, Math.max(1, Math.round(item.remaining != null && item.remaining > 0 ? item.remaining : item.dur)));
        if (estM !== pomoM) {
          shownDurs.add(estM);
          menu.addItem((mi) => {
            mi.setTitle(t("spiral.start_with_estimate_tpl", { v0: dur(estM) }));
            mi.onClick(() => plugin.startPomodoro(estM, { file, dayKey, item }));
          });
        }
      }
      for (const qm of [25, 15]) {
        if (shownDurs.has(qm)) continue;
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.quick_tpl", { v0: dur(qm) }));
          mi.onClick(() => plugin.startPomodoro(qm, { file, dayKey, item }));
        });
      }
    }
    menu.addSeparator();
  }
  const curKw = canonKw(item.kw);
  if (item.state !== "done" && !isAuto) {
    const pStep = Number(plugin.settings.progressStep) || 25;
    const curPct = item.progress != null ? Math.round(item.progress * 100) : 0;
    const nextPct = Math.min(100, (Math.floor(curPct / pStep) + 1) * pStep);
    menu.addItem((mi) => {
      mi.setTitle(nextPct >= 100 ? t("spiral.advance_progress_done") : t("spiral.advance_progress_tpl", { v0: curPct, v1: nextPct }));
      mi.onClick(() => view.advanceUpNextProgress(file, dayKey, item, pStep));
    });
    if (curPct > 0) {
      const prevPct = Math.max(0, (Math.ceil(curPct / pStep) - 1) * pStep);
      menu.addItem((mi) => {
        mi.setTitle(prevPct <= 0 ? t("spiral.clear_progress_marker") : t("spiral.step_back_progress_tpl", { v0: curPct, v1: prevPct }));
        mi.onClick(() => view.advanceUpNextProgress(file, dayKey, item, -pStep));
      });
    }
    menu.addSeparator();
  }
  const allowSubmenu = plugin?.host?.isDesktop?.() !== false && !e?._nautTouch;
  appendStatusSubmenu(menu, view, file, dayKey, item, curKw, submenuEntries, allowSubmenu);
  appendPrioritySubmenu(menu, view, file, dayKey, item, curPrio, submenuEntries, allowSubmenu);
  menu.addSeparator();
  if (appendAgentSessionMenuItems(menu, view, item, { file, dayKey })) {
    menu.addSeparator();
  }
  menu.addItem((mi) => {
    mi.setTitle(item.mirror?.path ? t("spiral.show_in_source_note") : t("spiral.show_in_journal_1"));
    mi.onClick(() => plugin.openItem(file, item));
  });
  showContextMenu(menu, e, submenuEntries);
}

export function openEventMenu(view, e, file, dayKey, item, opts = {}) {
  const plugin = view.plugin;
  const menu = createContextMenu(view, e, opts?.header || "");
  appendFocusAndPinItems(menu, view, dayKey, item, { allowPin: false });
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const evLabel = workKey(item.label);
  const active = plugin.settings.pomodoro?.active;
  const isCurrentEvPomo = Boolean(active && active.dayKey === dayKey && !active.task && active.label && active.label === evLabel);
  if (isToday && item.state !== "done") {
    if (isCurrentEvPomo) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.stop_current_pomodoro"));
        mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
      });
    } else {
      const pomoM = pomoMinutes(plugin.ensurePomodoro());
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.standalone_pomodoro_won_t_edit_tpl", { v0: dur(pomoM) }));
        mi.onClick(() => plugin.startPomodoro(pomoM, { independent: true, label: evLabel }));
      });
      for (const qm of [25, 15]) {
        if (qm === pomoM) continue;
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.standalone_won_t_edit_note_tpl", { v0: dur(qm) }));
          mi.onClick(() => plugin.startPomodoro(qm, { independent: true, label: evLabel }));
        });
      }
    }
    menu.addSeparator();
  }
  menu.addItem((mi) => {
    mi.setTitle(item.cal ? t("spiral.open_in_calendar") : t("spiral.show_in_journal_1"));
    mi.onClick(() => plugin.openItem(file, item));
  });
  showMenuAtEvent(menu, e);
}

/**
 * Write a user-entered actual duration or time range under a completed task
 * (supporting both daily notes and mirrored source notes), then refresh review & spiral state.
 */
export async function recordDoneActualTime(view, file, dayKey, item, parsed) {
  const plugin = view.plugin;
  const mirror = item?.mirror?.path && item?.mirror?.blockId && item?.inheritedFrom == null ? item.mirror : null;
  const targetLine = item?.line;
  if ((!file && !mirror) || targetLine == null || !parsed || view._upNextBusy) return false;
  view._upNextBusy = true;
  try {
    let targetFile = file;
    if (mirror) {
      const srcFile = view.app.vault.getAbstractFileByPath(mirror.path);
      if (!isVaultFile(srcFile)) return false;
      targetFile = srcFile;
    }
    if (!isVaultFile(targetFile)) return false;
    const targetKey = workKey(item?.label);
    const changed = await plugin.editFile(targetFile, (lines) => {
      let at = targetLine;
      if (mirror) {
        at = findBlockIdLine(lines, mirror.blockId);
      } else if (targetKey) {
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        const hits = curItems.filter((tk) => tk.kind === "task" && tk.state === "done" && workKey(tk.label) === targetKey);
        if (hits.length) {
          const hit = hits.find((tk) => tk.line === at) || hits[0];
          at = hit.line;
        }
      }
      if (at < 0 || at >= lines.length) return 0;
      return upsertManualActualTimeLines(lines, at, parsed, plugin.settings);
    });
    if (!changed) return false;
    plugin._review = null;
    plugin._revFileCache?.delete(targetFile.path);
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    plugin.sound("tick");
    await view.render({ force: true });
    return true;
  } finally {
    view._upNextBusy = false;
  }
}

export function openDoneMenu(view, e, file, item, opts = {}) {
  const menu = createContextMenu(view, e, opts?.header || "");
  const submenuEntries = [];
  appendFocusAndPinItems(menu, view, opts?.dayKey, item, { allowPin: true, pinOnlyIfPinned: true });
  if (item?.kind === "task" && item.state === "done" && item.line != null && !isReviewItem(item) && !item.game) {
    const autoKeys = opts?.autoKeys || (opts?.dayKey ? view.plugin.autoKeys?.(opts.dayKey) : null);
    const untimed = isUntimedDoneTask(item, autoKeys);
    menu.addItem((mi) => {
      mi.setTitle(untimed ? t("spiral.record_actual_time") : t("spiral.edit_actual_time"));
      mi.onClick(() => {
        new ActualTimeModal(view.app, view.plugin, {
          item,
          onSaved: (parsed) => recordDoneActualTime(view, file, opts?.dayKey, item, parsed),
        }).open();
      });
    });
    if (file) {
      const curKw = canonKw(item.kw || "DONE");
      menu.addSeparator();
      appendStatusSubmenu(menu, view, file, opts?.dayKey || "", item, curKw, submenuEntries);
    }
    menu.addSeparator();
  }
  if (appendAgentSessionMenuItems(menu, view, item, { file, dayKey: opts?.dayKey })) {
    menu.addSeparator();
  }
  menu.addItem((mi) => {
    mi.setTitle(item.mirror?.path ? t("spiral.show_in_source_note") : t("spiral.show_in_journal_1"));
    mi.onClick(() => view.plugin.openItem(file, item));
  });
  showContextMenu(menu, e, submenuEntries);
}

export function openActivePomoMenu(view, e, activePomo = view.plugin?.settings?.pomodoro?.active) {
  if (!activePomo) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    view._hideDotTip?.();
    return;
  }
  const plugin = view.plugin;
  const baseTitle = activePomo.task?.label || activePomo.label || t("spiral.pomodoro_reservation_1");
  const shortTitle = baseTitle.length > 24 ? baseTitle.slice(0, 23) + "…" : baseTitle;
  const leftMin = Math.max(0, Math.ceil((activePomo.end - Date.now()) / 60e3));
  const menu = createContextMenu(view, e, `🍅 ${shortTitle} · ${t("spiral.left_tpl", { v0: dur(leftMin) })}`);
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.stop_current_pomodoro"));
    mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
  });
  if (activePomo.task) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.show_in_journal_1"));
      mi.onClick(() => plugin.openPomodoroTask(activePomo.task));
    });
  }
  showMenuAtEvent(menu, e);
}

export function openScheduleMenu(view, e, date, dayKey, anchorEl = null) {
  const menu = createContextMenu(view, e);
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
  menu.addItem((mi) => {
    mi.setTitle(todayText);
    mi.onClick(() => new BoundsModal(view.app, plugin, date).open());
  });
  if (set) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.reset_this_day_to_schedule"));
      mi.onClick(async () => {
        if (cfg.dayBounds) delete cfg.dayBounds[dayKey];
        await plugin.saveData(cfg);
        plugin.refresh();
      });
    });
  }
  menu.addSeparator();
  const cur = matchSchedulePreset(cfg);
  for (const p of allSchedulePresets(cfg)) {
    menu.addItem((mi) => {
      mi.setTitle(`${p.name}（${p.desc || formatScheduleDesc(p)}）`);
      if (cur?.id === p.id && typeof mi.setChecked === "function") mi.setChecked(true);
      mi.onClick(() => plugin.applySchedule(p, p.name));
    });
  }
  menu.addItem((mi) => {
    mi.setTitle(cur
      ? t("spiral.custom_schedule_presets")
      : t("spiral.custom_tpl", { v0: formatScheduleDesc(cfg) }));
    if (!cur && typeof mi.setChecked === "function") mi.setChecked(true);
    mi.onClick(() => new SchedulePresetModal(view.app, plugin).open());
  });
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
