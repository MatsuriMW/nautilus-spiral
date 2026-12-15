import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { KW_SOUND, UP_NEXT_MENU_GROUPS, UP_NEXT_PRIORITY_ITEMS } from "../../core/constants.js";
import { canonKw, isReviewItem, kwLineChange, parseJournal, toKeyword } from "../../core/journal.js";
import { isTaskPinned, togglePinnedTask } from "../../core/pinned-tasks.js";
import { toPriority } from "../../core/priority.js";
import { resolveTaskOwner } from "../../core/task-semantics.js";
import { clock } from "../../core/time.js";
import { findBlockIdLine } from "../../core/tokens.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { showMenuAtEvent } from "../dom-helpers.js";
import { attachSubmenuSafeTriangle } from "./submenu-aim.js";

/** Return whether a task item can participate in task-list multi-select batch operations. */
export function isTaskMultiSelectable(item) {
  if (!item || item.container || item.line == null || isReviewItem(item) || item.game) return false;
  if (item.kind === "task") return true;
  return Boolean(item.continuationSid && item.mirror?.path && item.mirror?.blockId);
}

/** Return a stable selection key anchored on owner line or mirrored source block ID. */
export function taskSelectionKey(item) {
  if (!isTaskMultiSelectable(item)) return "";
  if (item.mirror?.path && item.mirror?.blockId && item.inheritedFrom == null) {
    return `m:${item.mirror.path}#${item.mirror.blockId}`;
  }
  const owner = resolveTaskOwner(item);
  return `l:${owner.line}`;
}

export function getMultiSelectState(view, dayKey) {
  const st = view?._multiSelect;
  return st && st.dayKey === dayKey ? st : null;
}

export function isMultiSelectActive(view, dayKey) {
  return Boolean(getMultiSelectState(view, dayKey));
}

export function enterMultiSelect(view, dayKey, initialItem = null) {
  if (!view || !dayKey) return;
  const keys = new Set();
  let lastKey = null;
  const k = taskSelectionKey(initialItem);
  if (k) {
    keys.add(k);
    lastKey = k;
  }
  view._multiSelect = { dayKey, keys, lastKey };
  return view.render?.({ force: true });
}

export function exitMultiSelect(view, { render = true } = {}) {
  if (!view || !view._multiSelect) return;
  view._multiSelect = null;
  if (render) return view.render?.({ force: true });
}

export function toggleTaskSelection(view, dayKey, item, { shiftKey = false, orderedItems = [] } = {}) {
  const st = getMultiSelectState(view, dayKey);
  const key = taskSelectionKey(item);
  if (!st || !key) return;
  if (shiftKey && st.lastKey && Array.isArray(orderedItems) && orderedItems.length) {
    const keysOrder = orderedItems.map(taskSelectionKey).filter(Boolean);
    const a = keysOrder.indexOf(st.lastKey);
    const b = keysOrder.indexOf(key);
    if (a >= 0 && b >= 0) {
      const [lo, hi] = a <= b ? [a, b] : [b, a];
      for (let i = lo; i <= hi; i++) st.keys.add(keysOrder[i]);
      st.lastKey = key;
      return view.render?.({ force: true });
    }
  }
  if (st.keys.has(key)) st.keys.delete(key);
  else st.keys.add(key);
  st.lastKey = key;
  return view.render?.({ force: true });
}

function collectSelectedItems(st, selectableItems = []) {
  const seen = new Set();
  const out = [];
  for (const item of selectableItems) {
    const k = taskSelectionKey(item);
    if (!k || seen.has(k) || !st?.keys?.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}

function singleOpenSinceOf(plugin, dayKey, targetKey) {
  if (!targetKey || typeof plugin?.today !== "function") return "";
  if (dayKey !== plugin.today().format(plugin.settings.format)) return "";
  const segs = (plugin.settings?.workLog?.[dayKey] || {})[targetKey];
  if (!Array.isArray(segs) || segs.length !== 1) return "";
  const [start, end] = segs[0] || [];
  return end == null && Number.isFinite(start) ? clock(start) : "";
}

function resolveBatchTargetLine(lines, item, pluginSettings) {
  const owner = resolveTaskOwner(item);
  let targetLine = owner.line;
  const curItems = parseJournal(lines.join("\n"), pluginSettings);
  let hit = null;
  if (owner.key) {
    const hits = curItems.filter((tk) => tk.kind === "task" && resolveTaskOwner(tk).key === owner.key);
    if (hits.length) {
      hit = hits.find((tk) => resolveTaskOwner(tk).line === targetLine) || hits.find((tk) => tk.state === "open") || hits[0];
      targetLine = resolveTaskOwner(hit).line;
    }
  }
  if (targetLine == null || targetLine < 0 || targetLine >= lines.length) return { targetLine: -1, hit: null };
  return { targetLine, hit };
}

async function applyBatchTransform(view, file, dayKey, selectedItems, { transform, finalize }) {
  const plugin = view?.plugin;
  if (!plugin || view?._upNextBusy || !selectedItems?.length) return 0;
  const dedup = [];
  const seenKey = new Set();
  for (const item of selectedItems) {
    const k = taskSelectionKey(item);
    if (!k || seenKey.has(k)) continue;
    seenKey.add(k);
    dedup.push(item);
  }
  if (!dedup.length) return 0;

  view._upNextBusy = true;
  let totalChanged = 0;
  const changedLines = [];
  const changedItems = [];
  const soundChanges = [];
  try {
    const mainBatch = [];
    const mirrorBatch = [];
    for (const item of dedup) {
      if (item.mirror?.path && item.mirror?.blockId && item.inheritedFrom == null) mirrorBatch.push(item);
      else if (file) mainBatch.push(item);
    }

    if (mainBatch.length && isVaultFile(file)) {
      const edits = await plugin.editFile(file, (lines) => {
        const used = new Set();
        let editsCount = 0;
        for (const item of mainBatch) {
          const { targetLine, hit } = resolveBatchTargetLine(lines, item, plugin.settings);
          if (targetLine < 0 || used.has(targetLine)) continue;
          used.add(targetLine);
          const cur = lines[targetLine];
          const nextRaw = transform(cur, item, hit);
          if (!nextRaw || nextRaw === cur) continue;
          lines[targetLine] = nextRaw;
          changedLines.push(targetLine);
          changedItems.push(item);
          const ch = kwLineChange(cur, nextRaw);
          if (ch) soundChanges.push([file.path, ch]);
          editsCount++;
        }
        return editsCount;
      });
      totalChanged += Number(edits) || 0;
    }

    for (const item of mirrorBatch) {
      const mirror = item.mirror;
      const srcFile = view.app?.vault?.getAbstractFileByPath?.(mirror.path);
      if (!isVaultFile(srcFile)) continue;
      let changed = false;
      const deck = plugin.agentDeck?.();
      if (deck && typeof deck.updateMirrorBlock === "function" && !plugin.journalView?.(srcFile)) {
        const res = await deck.updateMirrorBlock(mirror, (cur, srcIdx, srcLines) => {
          const curItems = parseJournal(srcLines.join("\n"), plugin.settings);
          const hit = curItems.find((tk) => tk.line === srcIdx) || null;
          const nextRaw = transform(cur, item, hit);
          if (!nextRaw || nextRaw === cur) return cur;
          const ch = kwLineChange(cur, nextRaw);
          if (ch) soundChanges.push([srcFile.path, ch]);
          changedItems.push(item);
          return nextRaw;
        });
        changed = Boolean(res?.changed);
      } else {
        changed = Boolean(await plugin.editFile(srcFile, (lines) => {
          const srcIdx = findBlockIdLine(lines, mirror.blockId);
          if (srcIdx < 0) return 0;
          const curItems = parseJournal(lines.join("\n"), plugin.settings);
          const hit = curItems.find((tk) => tk.line === srcIdx) || null;
          const cur = lines[srcIdx];
          const nextRaw = transform(cur, item, hit);
          if (!nextRaw || nextRaw === cur) return 0;
          lines[srcIdx] = nextRaw;
          const ch = kwLineChange(cur, nextRaw);
          if (ch) soundChanges.push([srcFile.path, ch]);
          changedItems.push(item);
          return 1;
        }));
      }
      if (changed) {
        totalChanged++;
        const srcKey = plugin.journalKey?.(srcFile) || srcFile.basename;
        if (srcKey) plugin.pastDayCache?.delete(srcKey);
      }
    }

    if (totalChanged > 0) {
      await finalize({ totalChanged, changedLines, changedItems, soundChanges });
      if (dayKey) plugin.pastDayCache?.delete(dayKey);
      view._multiSelect = null;
      await view.render?.({ force: true });
    }
    return totalChanged;
  } finally {
    view._upNextBusy = false;
  }
}

export function applyBatchKeyword(view, file, dayKey, selectedItems, kw) {
  const plugin = view?.plugin;
  const target = String(kw || "TODO").toUpperCase();
  const isToday = !dayKey
    || typeof plugin?.today !== "function"
    || dayKey === plugin.today().format(plugin.settings.format);
  const nowStr = OB.moment().format("HH:mm");
  return applyBatchTransform(view, file, dayKey, selectedItems, {
    transform: (cur, item, hit) => {
      const targetIsToday = isToday && !(item?.continuationSid && item?.mirror?.path && file?.path && item.mirror.path !== file.path);
      return toKeyword(cur, target, nowStr, {
        hasClock: Boolean(hit?.clock),
        since: targetIsToday ? singleOpenSinceOf(plugin, dayKey, resolveTaskOwner(item).key) : "",
        isToday: targetIsToday,
      });
    },
    finalize: async ({ totalChanged, changedLines, changedItems, soundChanges }) => {
      for (const ln of changedLines) view._upNextHold?.get(dayKey)?.delete(ln);
      if (canonKw(target) !== "DOING") {
        const active = plugin.settings.pomodoro?.active;
        const hitActive = active && active.dayKey === dayKey && active.task
          && changedItems.some((it) => (active.task.blockId && it.mirror?.blockId && active.task.blockId === it.mirror.blockId)
            || (active.task.key && resolveTaskOwner(it).key === active.task.key));
        if (hitActive) {
          plugin._pomoModalTask = { dayKey: active.dayKey, key: active.task.key };
          try { await plugin.stopPomodoro(false, { ask: false, silent: true }); }
          finally { if (plugin._pomoModalTask?.key === active.task.key) plugin._pomoModalTask = null; }
        }
      }
      const anyFresh = soundChanges.length
        ? soundChanges.some(([p, ch]) => plugin.kwFresh?.(p, [ch]).length > 0)
        : true;
      if (anyFresh) plugin.kwSound?.(KW_SOUND[target] || "TODO");
      new OB.Notice(t("spiral.multi_select_applied_kw_tpl", { v0: totalChanged, v1: target }), 2200);
    },
  });
}

export function applyBatchPriority(view, file, dayKey, selectedItems, prio) {
  const plugin = view?.plugin;
  return applyBatchTransform(view, file, dayKey, selectedItems, {
    transform: (cur) => toPriority(cur, prio, true),
    finalize: async ({ totalChanged, changedLines }) => {
      for (const ln of changedLines) view._upNextHold?.get(dayKey)?.delete(ln);
      plugin?.sound?.("tick");
      new OB.Notice(t("spiral.multi_select_applied_prio_tpl", { v0: totalChanged }), 2000);
    },
  });
}

export async function applyBatchPin(view, dayKey, selectedItems, pin = true) {
  const plugin = view?.plugin;
  if (!plugin?.settings || !dayKey) return 0;
  const store = (plugin.settings.pinnedTasks ||= {});
  let count = 0;
  for (const item of selectedItems || []) {
    if (!item || item.state === "done") continue;
    const pinnedNow = isTaskPinned(store, dayKey, item);
    if (Boolean(pin) === pinnedNow) continue;
    const res = togglePinnedTask(store, dayKey, item);
    if (res.changed) count++;
  }
  if (!count) return 0;
  plugin.saveSoon?.();
  plugin.sound?.("tick");
  new OB.Notice(t(pin ? "spiral.multi_select_applied_pin_tpl" : "spiral.multi_select_applied_unpin_tpl", { v0: count }), 2000);
  view._multiSelect = null;
  await view.render?.({ force: true });
  return count;
}

function populateStatusChoices(targetMenu, view, file, dayKey, selectedItems) {
  UP_NEXT_MENU_GROUPS.forEach((group, gi) => {
    if (gi > 0) targetMenu.addSeparator();
    for (const [kw, label] of group) {
      targetMenu.addItem((mi) => {
        mi.setTitle(label);
        mi.onClick(() => applyBatchKeyword(view, file, dayKey, selectedItems, kw));
      });
    }
  });
}

function populatePriorityChoices(targetMenu, view, file, dayKey, selectedItems) {
  for (const [prio, label] of UP_NEXT_PRIORITY_ITEMS) {
    targetMenu.addItem((mi) => {
      mi.setTitle(label);
      mi.onClick(() => applyBatchPriority(view, file, dayKey, selectedItems, prio));
    });
  }
}

function showMenuNearButton(menu, anchorEl) {
  if (anchorEl && typeof anchorEl.getBoundingClientRect === "function" && typeof menu.showAtPosition === "function") {
    const r = anchorEl.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else {
    menu.showAtMouseEvent?.({ clientX: 0, clientY: 0 });
  }
}

/** Append an entry point on task-panel context menus to enter multi-select mode on that task. */
export function appendMultiSelectMenuItem(menu, view, dayKey, item) {
  if (!dayKey || !isTaskMultiSelectable(item)) return;
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.multi_select_enter"));
    if (typeof mi.setIcon === "function") mi.setIcon("check-square");
    mi.onClick(() => enterMultiSelect(view, dayKey, item));
  });
  menu.addSeparator();
}

/** Open batch context menu when right-clicking a task while multi-select mode is active. */
export function openMultiSelectBatchMenu(view, e, file, dayKey, clickedItem, selectableItems = []) {
  const st = getMultiSelectState(view, dayKey);
  if (!st || !isTaskMultiSelectable(clickedItem)) return;
  e?.preventDefault?.();
  e?.stopPropagation?.();
  view._hideDotTip?.();

  const key = taskSelectionKey(clickedItem);
  if (key && !st.keys.has(key)) {
    st.keys.add(key);
    st.lastKey = key;
    view.render?.({ force: true });
  }

  const selected = collectSelectedItems(st, selectableItems);
  const targets = selected.length ? selected : [clickedItem];
  const menu = new OB.Menu();
  const submenuEntries = [];
  const allowSub = view?.plugin?.host?.isDesktop?.() !== false && !e?._nautTouch;

  menu.addItem((mi) => {
    mi.setTitle(t("spiral.multi_select_count_tpl", { v0: targets.length }));
    if (typeof mi.setDisabled === "function") mi.setDisabled(true);
  });
  menu.addSeparator();

  menu.addItem((mi) => {
    mi.setTitle(t("spiral.task_status"));
    if (allowSub && typeof mi.setSubmenu === "function") {
      const sub = mi.setSubmenu();
      populateStatusChoices(sub, view, file, dayKey, targets);
      submenuEntries.push({ parentItem: mi, subMenu: sub });
    } else if (typeof mi.setDisabled === "function") {
      mi.setDisabled(true);
    }
  });
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.task_priority"));
    if (allowSub && typeof mi.setSubmenu === "function") {
      const sub = mi.setSubmenu();
      populatePriorityChoices(sub, view, file, dayKey, targets);
      submenuEntries.push({ parentItem: mi, subMenu: sub });
    } else if (typeof mi.setDisabled === "function") {
      mi.setDisabled(true);
    }
  });

  const openTargets = targets.filter((it) => it.state !== "done");
  if (openTargets.length) {
    const store = view.plugin?.settings?.pinnedTasks;
    const allPinned = openTargets.every((it) => isTaskPinned(store, dayKey, it));
    menu.addItem((mi) => {
      mi.setTitle(t(allPinned ? "spiral.multi_select_unpin" : "spiral.multi_select_pin"));
      mi.onClick(() => applyBatchPin(view, dayKey, openTargets, !allPinned));
    });
  }

  menu.addSeparator();
  menu.addItem((mi) => {
    mi.setTitle(t(st.keys.has(key) ? "spiral.multi_select_deselect" : "spiral.multi_select_select"));
    mi.onClick(() => toggleTaskSelection(view, dayKey, clickedItem, { orderedItems: selectableItems }));
  });
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.multi_select_exit"));
    mi.onClick(() => exitMultiSelect(view));
  });

  showMenuAtEvent(menu, e);
  if (submenuEntries.length > 0 && allowSub) attachSubmenuSafeTriangle(menu, submenuEntries);
}

/** Render the compact batch toolbar at the top of the task list while multi-select is active. */
export function renderMultiSelectBar({ list, insertBeforeNode = null, view, plugin, file, dayKey, selectableItems = [] }) {
  const st = getMultiSelectState(view, dayKey);
  if (!st || !list) return null;
  const bar = list.createDiv({ cls: "naut-bulk-bar" });
  if (insertBeforeNode) list.insertBefore(bar, insertBeforeNode);

  const selected = collectSelectedItems(st, selectableItems);
  const allKeys = selectableItems.map(taskSelectionKey).filter(Boolean);
  const openSelected = selected.filter((it) => it.state !== "done");
  const allPinned = openSelected.length > 0 && openSelected.every((it) => isTaskPinned(plugin.settings?.pinnedTasks, dayKey, it));

  bar.createSpan({ cls: "naut-bulk-count", text: t("spiral.multi_select_count_tpl", { v0: selected.length }) });

  const makeBtn = (label, { disabled = false, primary = false, onClick }) => {
    const btn = bar.createEl("button", {
      cls: "naut-bulk-btn" + (primary ? " is-primary" : ""),
      text: label,
      attr: { type: "button" },
    });
    btn.disabled = disabled;
    btn.onclick = (ev) => {
      ev?.stopPropagation?.();
      onClick(btn, ev);
    };
    return btn;
  };

  makeBtn(t("spiral.multi_select_all"), {
    disabled: allKeys.length === 0 || selected.length === allKeys.length,
    onClick: () => {
      for (const k of allKeys) st.keys.add(k);
      view.render?.({ force: true });
    },
  });
  makeBtn(t("spiral.multi_select_none"), {
    disabled: selected.length === 0,
    onClick: () => {
      st.keys.clear();
      st.lastKey = null;
      view.render?.({ force: true });
    },
  });
  makeBtn(t("spiral.multi_select_status"), {
    disabled: selected.length === 0,
    onClick: (btn) => {
      const m = new OB.Menu();
      populateStatusChoices(m, view, file, dayKey, selected);
      showMenuNearButton(m, btn);
    },
  });
  makeBtn(t("spiral.multi_select_priority"), {
    disabled: selected.length === 0,
    onClick: (btn) => {
      const m = new OB.Menu();
      populatePriorityChoices(m, view, file, dayKey, selected);
      showMenuNearButton(m, btn);
    },
  });
  makeBtn(t(allPinned ? "spiral.multi_select_unpin" : "spiral.multi_select_pin"), {
    disabled: openSelected.length === 0,
    onClick: () => applyBatchPin(view, dayKey, openSelected, !allPinned),
  });
  makeBtn(t("spiral.multi_select_done"), {
    primary: true,
    onClick: () => exitMultiSelect(view),
  });

  if (view._hoverListeners?.signal && typeof list.ownerDocument?.addEventListener === "function") {
    list.ownerDocument.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && isMultiSelectActive(view, dayKey)) exitMultiSelect(view);
    }, { signal: view._hoverListeners.signal });
  }
  return bar;
}
