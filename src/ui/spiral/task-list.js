import { isZh, t } from "../../i18n/index.js";
import { AI_AGENTS } from "../../core/constants.js";
import { aiHoverSession, aiAgentColor, aiAgentName, aiPick, dayAgentKeys, fmtTok } from "../../core/ai-core.js";
import { canFocusItem } from "../../core/focus-now.js";
import { canonKw, isCountedDoneTask, isReviewItem } from "../../core/journal.js";
import { getPinnedTaskKeys, partitionPinnedRows } from "../../core/pinned-tasks.js";
import { calibratedEstimate } from "../../core/review.js";
import { dayReview, formatTaskDur, formatTaskTip, isAutoTask, isUntimedDoneTask, resolveDoneTaskActualMinutes } from "../../core/schedule.js";
import { formatDoneTaskTime, resolveTaskOwner } from "../../core/task-semantics.js";
import { clockDay, clockRange, dur, signed, unionMin, workKey } from "../../core/time.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { bindTouchContextMenu } from "../dom-helpers.js";
import { AiSessionsModal } from "../modals/ai-sessions-modal.js";
import { handleItemActivateClick } from "../item-interactions.js";
import { classifySectionTimeLayout, createTaskRow, resolveRowAutoGlyph, resolveRowStatusGlyph, sectionNeedsGlyphSlot } from "../task-row.js";
import {
  getMultiSelectState,
  openMultiSelectBatchMenu,
  renderMultiSelectBar,
  taskSelectionKey,
  toggleTaskSelection,
} from "./multi-select.js";

/**
 * Render the mainline, fixed events, Up Next, overflow, parked, orphaned, and completed sections.
 */
export function renderTaskSectionsInto({
  list,
  insertBeforeNode = null,
  view,
  plugin,
  file,
  dayKey,
  items,
  orphans,
  plan: curPlan,
  M,
  autoKeys,
  journalLines,
  playing,
  dayRel,
  agentDeck,
  aiOf,
  aiName,
  deckStateOf,
  link,
  rv,
  statusCls,
}) {
  const multiState = !playing ? getMultiSelectState(view, dayKey) : null;
  let selectableItems = [];
  const placeInList = (el) => {
    if (insertBeforeNode) list.insertBefore(el, insertBeforeNode);
    return el;
  };
  const renderRow = (parent, r, { placeFn = null, timeLayoutCls = "", reserveGlyphSlot = false } = {}) => {
    const deckSt = deckStateOf(r.item);
    const kwCls = statusCls(r.item, "is-kw-", deckSt);
    const selKey = multiState ? taskSelectionKey(r.item) : "";
    const isSelected = Boolean(selKey && multiState.keys.has(selKey));
    const curKw = r.upNext ? canonKw(r.item.kw) : "";
    const parentPrefix = r.upNext && r.item.inheritedFrom != null
      ? t("spiral.controlled_by_parent_tpl", { v0: r.item.inheritedLabel })
      : "";
    const dotTip = r.upNext
      ? parentPrefix + (curKw === "DONE"
        ? t("spiral.click_suspended_click_again_to")
        : curKw === "SUSPENDED"
          ? t("spiral.click_restore_original_state_right")
          : t("spiral.click_done_suspended_original_right"))
      : "";
    const sess = !agentDeck ? aiOf(r.item) : [];
    const rel = sess.filter((x) => x.related).length;
    const pStep = Number(plugin.settings.progressStep) || 25;
    const rowGlyph = resolveRowAutoGlyph(r, deckSt);
    const { row } = createTaskRow(parent, {
      placeFn,
      cls: `${r.cls}${kwCls}${r.upNext ? " is-upnext" : ""}${r.isPinned ? " is-pinned" : ""}${selKey ? " is-selectable" : ""}${isSelected ? " is-selected" : ""}`,
      timeLayoutCls,
      timeless: Boolean(r.timeless),
      borderLeftColor: r.item.cal?.color || "",
      checkbox: selKey
        ? {
          ariaLabel: r.item.label || t("spiral.multi_select_select"),
          checked: isSelected,
          onclick: (e) => {
            e.stopPropagation();
            return toggleTaskSelection(view, dayKey, r.item, { shiftKey: e.shiftKey, orderedItems: selectableItems });
          },
        }
        : null,
      statusDot: r.upNext
        ? {
          text: curKw === "DONE" ? "✓" : curKw === "SUSPENDED" ? "⏸" : "●",
          onPointerEnter: (ev) => {
            if (ev.pointerType && ev.pointerType !== "mouse") return;
            view._showDotTip(ev.currentTarget, dotTip);
          },
          onPointerLeave: () => view._hideDotTip(),
          onclick: (e) => {
            e.stopPropagation();
            view._hideDotTip();
            if (selKey) return toggleTaskSelection(view, dayKey, r.item, { shiftKey: e.shiftKey, orderedItems: selectableItems });
            return view.cycleUpNext(file, dayKey, r.item, r.upNextIdx);
          },
        }
        : null,
      time: r.time,
      glyph: rowGlyph,
      reserveGlyphSlot,
      labelAttr: r.item.cal
        ? {
          title: t("spiral.calendar_tpl", {
            v0: r.item.cal.calendar,
            v1: r.item.cal.location ? " · " + r.item.cal.location : "",
          }),
        }
        : {},
      priority: r.item.priority,
      showMainIcon: Boolean(r.item.mainA && !r.inMain),
      showCalIcon: Boolean(r.item.cal),
      label: r.item.label,
      liveProgress: r.liveProgress,
      mirrorPath: r.item.continuationSid ? "" : (r.item.mirror?.path || ""),
      mirrorTitle: r.item.continuationSid ? "" : (r.item.mirror?.path ? t("spiral.mirrored_from_click_to_open_tpl", { v0: r.item.mirror.path }) : ""),
      aiBadge: sess.length
        ? {
          cls: "naut-ai-badge" + (rel ? "" : " is-weak"),
          text: `🤖${rel || sess.length}`,
          title: t("spiral.agents_during_this_task_click_tpl", {
            v0: sess.map((x) => (x.related
              ? `· ${aiName(x)}（${dur(x.overlap)}）`
              : isZh() ? `  （同时段）${aiName(x)}（${dur(x.overlap)}）` : `  (same time) ${aiName(x)} (${dur(x.overlap)})`)).join("\n"),
          }),
          onclick: (e) => {
            e.stopPropagation();
            new AiSessionsModal(plugin, t("spiral.agent_sessions_during_tpl", { v0: r.item.label }), [{ list: sess }]).open();
          },
        }
        : null,
      dur: r.dur,
      durTip: r.tip,
      focusBtn: !playing && !selKey && canFocusItem(r.item)
        ? (() => {
          const isFocused = Boolean(view.isItemFocused?.(r.item, dayKey));
          const isEvent = r.item?.kind === "event";
          return {
            active: isFocused,
            title: isEvent
              ? (isFocused ? t("spiral.exit_event_focus") : t("spiral.focus_this_event"))
              : (isFocused ? t("spiral.exit_task_focus") : t("spiral.focus_this_task")),
            onclick: () => view.focusOnItem?.(r.item, dayKey),
          };
        })()
        : null,
      onclick: selKey
        ? (e) => {
          e.preventDefault();
          return toggleTaskSelection(view, dayKey, r.item, { shiftKey: e.shiftKey, orderedItems: selectableItems });
        }
        : (e) => handleItemActivateClick(e, { item: r.item, view, plugin, file, dayKey, autoKeys, pStep, playing }),
    });
    if (!playing) link(r.item, row);
    if (!playing && !selKey && (r.item?.kind === "task" || r.item?.continuationSid)) {
      const taskSessions = view.resolveTaskSessions?.(r.item, { file, dayKey }) || [];
      if (taskSessions.length) {
        row.ondblclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (taskSessions.length === 1 && plugin.canOpenAgentConversation?.()) {
            plugin.openAgentConversation(taskSessions[0]);
          } else {
            new AiSessionsModal(plugin, r.item.label, [{ list: taskSessions.map((s) => ({ ...s, related: true })) }]).open();
          }
        };
      }
    }
    const touchFilter = (ev) => !ev.target?.closest?.(".naut-st-dot, .naut-ai-badge, .naut-sel-cb, .naut-row-focus-btn, button, a");
    if (selKey) {
      const h = (e) => openMultiSelectBatchMenu(view, e, file, dayKey, r.item, selectableItems);
      row.oncontextmenu = h;
      bindTouchContextMenu(row, h, { filter: touchFilter });
    } else if (r.upNext || r.canMenu) {
      const prioLine = resolveTaskOwner(r.item).line;
      const curPrio = r.item.continuationSid
        ? (r.item.priority || "")
        : (r.item.inheritedFrom != null
          ? r.taskPriority(journalLines[prioLine])
          : (r.item.priority || r.taskPriority(journalLines[prioLine])));
      const h = (e) => view.openUpNextMenu(e, file, dayKey, r.item, curPrio, { fromTaskList: true });
      row.oncontextmenu = h;
      bindTouchContextMenu(row, h, { filter: touchFilter });
    } else if (r.canEventMenu) {
      const h = (e) => view.openEventMenu(e, file, dayKey, r.item);
      row.oncontextmenu = h;
      bindTouchContextMenu(row, h, { filter: touchFilter });
    } else if (r.canDoneMenu) {
      const h = (e) => view.openDoneMenu(e, file, r.item, { dayKey, autoKeys, fromTaskList: true });
      row.oncontextmenu = h;
      bindTouchContextMenu(row, h, { filter: touchFilter });
    }
  };
  const section = (title, rows, opts = {}) => {
    if (!rows.length) return;
    if (opts.foldKey) {
      const folded = Boolean(plugin.settings?.foldedSections?.[opts.foldKey]);
      const label = `${folded ? "▸ " : "▾ "}${title}${folded && opts.showCountWhenFolded !== false ? ` (${rows.length})` : ""}`;
      const head = placeInList(list.createDiv({
        cls: "naut-sec naut-sec-fold",
        text: label,
        attr: { title: t("spiral.section_fold_tip"), "aria-expanded": folded ? "false" : "true" },
      }));
      if (!playing) {
        head.onclick = () => {
          const map = (plugin.settings.foldedSections ||= {});
          map[opts.foldKey] = !folded;
          plugin.saveSoon();
          view.render();
        };
      }
      if (folded) return;
    } else {
      placeInList(list.createDiv({ cls: "naut-sec", text: title }));
    }
    const timeLayoutCls = classifySectionTimeLayout(rows);
    const reserveGlyphSlot = sectionNeedsGlyphSlot(rows);
    for (const r of rows) renderRow(list, r, { placeFn: placeInList, timeLayoutCls, reserveGlyphSlot });
  };

  const durText = (tk) => formatTaskDur(tk, autoKeys);
  const rvCatMap = rv?.catMap || null;
  const tipOf = (tk) => {
    const base = formatTaskTip(tk, autoKeys);
    if (!rvCatMap || !tk || tk.state === "done" || tk.kind !== "task" || isAutoTask(tk, autoKeys)) return base;
    const calEst = calibratedEstimate(journalLines[tk.line] || "", tk.dur, rvCatMap);
    if (!calEst) return base;
    const note = t("spiral.history_for_tpl", { v0: calEst.cat, v1: dur(calEst.calibratedMin), v2: calEst.ratio.toFixed(1) });
    return base ? `${base}\n${note}` : note;
  };

  let mainRows = [];
  if (M.blocks.length) {
    mainRows = [];
    for (const tk of M.tasks) {
      const it = items.find((i) => i.line === tk.line);
      if (!it) {
        mainRows.push({
          item: { line: tk.line, label: tk.label, kind: "task", state: tk.state, priority: "A", segs: [] },
          inMain: true,
          cls: "is-main" + (tk.state === "failed" ? " is-over" : tk.state === "done" ? " is-done" : ""),
          time: tk.state === "failed"
            ? t("spiral.failed")
            : tk.state === "done"
              ? "✓"
              : tk.state === "doing"
                ? t("spiral.doing")
                : t("spiral.handed_to_ai"),
          dur: "",
          taskPriority: view._taskPriority,
        });
        continue;
      }
      const q = it.kind === "task" && it.state === "open" ? it : null;
      const live = q && it.doing && dayRel === 0;
      const time = tk.state === "done"
        ? "✓" + (it.doneAt != null ? " " + clockDay(it.doneAt) : "")
        : it.kind === "event"
          ? clockDay(it.start)
          : live
            ? t("spiral.doing")
            : q && q.suspended
              ? "💤"
              : q && q.container
                ? t("spiral.in_steps")
                : q && q.segments && q.segments.length > q.workedN
                  ? clockDay(q.segments[q.workedN][0])
                  : dayRel < 0
                    ? t("spiral.unfinished")
                    : q && isAutoTask(q, autoKeys) && !q.overflow
                      ? (q.segments?.length === 1
                        ? clockRange(q.segments[0][0], q.segments[0][1])
                        : q.segments?.length > 1
                          ? clockDay(q.segments[0][0])
                          : t("spiral.handed_to_ai"))
                      : t("spiral.won_t_fit");
      const isDoneTask = tk.state === "done" && it.kind === "task";
      const untimedDone = isDoneTask && isUntimedDoneTask(it, autoKeys);
      const doneActual = isDoneTask ? resolveDoneTaskActualMinutes(it, autoKeys, { includeBefore: true, floor: false }) : 0;
      mainRows.push({
        item: it,
        inMain: true,
        canMenu: !playing && it.kind === "task" && it.state === "open" && !it.container && it.line != null,
        canDoneMenu: !playing && isDoneTask && it.line != null,
        cls: "is-main" + (tk.state === "done" ? " is-done" : "") + (untimedDone ? " is-untimed" : "") + (live ? " is-doing" : "") + (time === t("spiral.won_t_fit") ? " is-over" : time === t("spiral.unfinished") ? " is-unfinished" : ""),
        time,
        dur: isDoneTask
          ? (untimedDone ? t("spiral.not_timed") : doneActual > 0 ? dur(doneActual) : dur(it.dur))
          : tk.state === "done"
            ? dur(it.dur)
            : q
              ? durText(q)
              : dur(it.end - it.start),
        tip: isDoneTask && untimedDone ? t("spiral.right_click_to_record_actual") : (q ? tipOf(q) : ""),
        taskPriority: view._taskPriority,
      });
    }
  }

  const events = items.filter((i) => i.kind === "event").sort((a, b) => a.start - b.start);
  const eventRows = events.map((e) => ({
    item: e,
    canEventMenu: !playing,
    cls: e.state === "done" ? "is-done" : "is-event",
    time: clockRange(e.start, e.end),
    dur: dur(e.end - e.start),
  }));

  const placed = curPlan.queue
    .filter((tk) => tk.segments.length > tk.workedN)
    .sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]);
  const unscheduledOpen = dayRel >= 0
    ? curPlan.queue.filter((tk) => !tk.overflow && tk.segments.length <= tk.workedN)
    : [];
  const upNextItems = [...placed, ...unscheduledOpen];
  const upNextRows = upNextItems.map((tk) => {
    const hasPlanned = tk.segments.length > tk.workedN;
    const time = tk.doing && dayRel === 0
      ? t("spiral.doing")
      : hasPlanned
        ? clockDay(tk.segments[tk.workedN][0]) + (tk.overflow ? t("spiral.on") : "")
        : tk.segments.length === 1
          ? clockRange(tk.segments[0][0], tk.segments[0][1])
          : tk.segments.length > 1
            ? clockDay(tk.segments[0][0])
            : "";
    return {
      item: tk,
      cls: (tk.mainA ? "is-main" : tk.prio ? "is-prio" : "is-task") + (tk.doing && dayRel === 0 ? " is-doing" : ""),
      time,
      dur: durText(tk),
      tip: tipOf(tk),
      upNext: !playing,
      taskPriority: view._taskPriority,
    };
  });

  const hold = view._upNextHold?.get(dayKey);
  if (hold && hold.size && !playing) {
    const seen = new Set();
    for (const tk of upNextItems) { seen.add(tk.line); if (tk.inheritedFrom != null) seen.add(tk.inheritedFrom); }
    const extras = [];
    for (const [ln, rec] of [...hold.entries()]) {
      if (seen.has(ln)) { hold.delete(ln); continue; }
      const it = items.find((i) => i.line === ln && i.kind === "task");
      const curKw = canonKw(it?.kw);
      if (!it || (rec.key && workKey(it.label) !== rec.key) || (curKw !== "DONE" && curKw !== "SUSPENDED")) {
        hold.delete(ln);
        continue;
      }
      extras.push({
        idx: rec.idx ?? upNextRows.length,
        row: {
          item: it,
          cls: curKw === "DONE" ? "is-done" : "is-susp",
          time: curKw === "DONE" ? (it.doneAt != null ? `✓ ${clockDay(it.doneAt)}` : "✓") : "💤",
          dur: dur(it.dur),
          upNext: true,
          taskPriority: view._taskPriority,
        },
      });
    }
    extras.sort((a, b) => a.idx - b.idx);
    for (const ex of extras) upNextRows.splice(Math.min(ex.idx, upNextRows.length), 0, ex.row);
  }
  upNextRows.forEach((r, idx) => { r.upNextIdx = idx; });

  const over = dayRel < 0
    ? curPlan.queue.filter((tk) => tk.overflow || tk.segments.length <= tk.workedN)
    : curPlan.queue.filter((tk) => tk.overflow);
  const overRows = over.map((tk) => ({
    item: tk,
    canMenu: !playing && tk.line != null,
    cls: dayRel < 0 ? "is-unfinished" : "is-over",
    timeless: true,
    time: "",
    glyph: resolveRowStatusGlyph(tk, deckStateOf(tk)),
    dur: !isAutoTask(tk, autoKeys) && tk.segments.length > tk.workedN ? t("spiral.short_tpl", { v0: dur(tk.overflow) }) : durText(tk),
    tip: tipOf(tk),
    taskPriority: view._taskPriority,
  }));
  const parkedRows = curPlan.suspended.map((tk) => ({
    item: tk,
    canMenu: !playing,
    cls: "is-susp",
    timeless: true,
    time: "",
    glyph: { glyph: "💤", kind: "suspended", quiet: false },
    dur: durText(tk),
    tip: tipOf(tk),
    taskPriority: view._taskPriority,
  }));
  const orphanRows = orphans.filter((o) => !o.continuationSid && o.segs.length).map((o) => ({
    item: o,
    cls: "is-done",
    time: clockRange(o.segs[0][0], o.segs.at(-1)[1]),
    dur: dur(o.segs.reduce((n, [a, b]) => n + b - a, 0)),
  }));
  const doneTasks = items.filter((i) => isCountedDoneTask(i)).sort((a, b) => (a.doneAt ?? 1e9) - (b.doneAt ?? 1e9));
  const doneRows = doneTasks.map((tk) => {
    const rev = isReviewItem(tk);
    const untimed = isUntimedDoneTask(tk, autoKeys);
    const actualMin = resolveDoneTaskActualMinutes(tk, autoKeys, { includeBefore: true, floor: false });
    return {
      item: tk,
      canDoneMenu: !playing && tk.line != null,
      cls: (rev ? "is-done is-review" : "is-done") + (untimed ? " is-untimed" : ""),
      time: formatDoneTaskTime(tk),
      dur: untimed ? t("spiral.not_timed") : (!rev && actualMin > 0 ? dur(actualMin) : dur(tk.dur)),
      tip: untimed ? t("spiral.right_click_to_record_actual") : "",
    };
  });

  const continued = orphans.filter((o) => o.continuationSid && o.segs.length);
  const contStates = {
    run: t("spiral.running"), wait: t("spiral.waiting_for_reply"),
    quiet: t("spiral.quiet"), queued: t("spiral.queued"),
    "needs-approval": t("spiral.needs_approval"), error: t("spiral.error"),
    limit: t("spiral.limit_reached"),
  };
  const continuedRows = continued.map((o) => {
    const isDone = o.state === "done";
    const isDrop = o.state === "drop";
    const state = !playing && dayRel === 0 && !isDone && !isDrop ? deckStateOf(o) : null;
    const meta = state ? plugin.agentDeckBridge?.getSessionMeta?.(o.continuationSid) : null;
    const info = meta ? aiHoverSession(meta, meta) : null;
    const round = meta?.turns > 0 ? t("ai.turn_tpl", { v0: meta.turns }) : info?.progress;
    return {
      item: o,
      canMenu: !playing && !isDone,
      canDoneMenu: !playing && isDone,
      cls: "is-continuation" + (isDone || isDrop ? " is-done" : state === "run" ? " is-doing" : ""),
      time: isDone ? "✓" : isDrop ? "✕" : (contStates[state] || "↪ " + clockDay(o.segs[0][0])),
      liveProgress: isDone || isDrop ? "" : [round, state === "run" && info?.step].filter(Boolean).join(" · "),
      dur: dur(unionMin(o.segs)),
      tip: o.segs.map(([a, b]) => clockRange(a, b)).join(", "),
      taskPriority: view._taskPriority,
    };
  });

  const pinnedKeys = getPinnedTaskKeys(plugin.settings?.pinnedTasks, dayKey);
  const {
    pinnedRows,
    upNextRows: unpinnedUpNextRows,
    overRows: unpinnedOverRows,
    parkedRows: unpinnedParkedRows,
    continuedRows: unpinnedContinuedRows,
    movedFromOver,
  } = partitionPinnedRows({ pinnedKeys, upNextRows, overRows, parkedRows, continuedRows, doneRows });

  if (multiState) {
    selectableItems = [
      ...pinnedRows,
      ...mainRows,
      ...unpinnedUpNextRows,
      ...unpinnedOverRows,
      ...unpinnedParkedRows,
      ...unpinnedContinuedRows,
      ...doneRows,
    ].map((r) => r.item).filter((it) => Boolean(taskSelectionKey(it)));
    renderMultiSelectBar({ list, insertBeforeNode, view, plugin, file, dayKey, selectableItems });
  }

  if (pinnedRows.length) {
    const head = placeInList(list.createDiv({ cls: "naut-sec naut-sec-pinned" }));
    head.createSpan({ text: t("spiral.pinned_tpl", { v0: pinnedRows.length }) });
    if (!playing) {
      const clearBtn = head.createEl("button", {
        cls: "naut-pin-clear",
        text: t("spiral.unpin_all"),
        attr: { type: "button", title: t("spiral.unpin_all_tip") },
      });
      clearBtn.onclick = (e) => {
        e.stopPropagation();
        return view.clearPinnedTasks(dayKey);
      };
    }
    const group = placeInList(list.createDiv({ cls: "naut-pin-group" }));
    const pinnedTimeLayoutCls = classifySectionTimeLayout(pinnedRows);
    const pinnedReserveGlyph = sectionNeedsGlyphSlot(pinnedRows);
    for (const r of pinnedRows) renderRow(group, r, { timeLayoutCls: pinnedTimeLayoutCls, reserveGlyphSlot: pinnedReserveGlyph });
  }

  if (M.blocks.length) {
    section(t("spiral.mainline_1_tpl", { v0: M.done, v1: M.total, v2: Math.round((M.done / M.total) * 100) }), mainRows);
  }
  section(t("config.fixed_events"), eventRows, { foldKey: "events" });
  section(t("modals.up_next"), unpinnedUpNextRows);
  const overSummaryDur = movedFromOver
    ? unpinnedOverRows.reduce((n, r) => n + (r.item.overflow || 0), 0)
    : (curPlan.unplaced || 0);
  section(
    dayRel < 0
      ? t("spiral.unfinished_summary_tpl", { v0: unpinnedOverRows.length })
      : t("spiral.won_t_fit_summary_tpl", { v0: dur(overSummaryDur), v1: unpinnedOverRows.length }),
    unpinnedOverRows,
  );
  section(t("spiral.parked"), unpinnedParkedRows, { foldKey: "parked" });
  if (unpinnedContinuedRows.length) {
    const wall = unionMin(unpinnedContinuedRows.flatMap((r) => r.item.segs));
    section(t("spiral.continuations") + " · " + dur(wall), unpinnedContinuedRows, { foldKey: "continued" });
  }
  section(t("spiral.worked_on_moved_away"), orphanRows, { foldKey: "orphans" });
  section(t("spiral.done_tpl", { v0: doneTasks.length }), doneRows, { foldKey: "done", showCountWhenFolded: false });
}

export function renderAiSummary({ list, plugin, store, date, ai }) {
  const cfg = plugin.settings;
  const catalog = store?.agents || plugin._deckAgentCatalog || null;
  list.createDiv({ cls: "naut-sec naut-sec-ai", text: t("spiral.agents") });
  if (ai) {
    const rows = Object.entries(ai.proj || {})
      .filter(([, p]) => p.out >= 1000 || p.min >= 2)
      .sort((a, b) => b[1].out - a[1].out)
      .slice(0, 5);
    for (const [name, p] of rows) {
      const main = Object.entries(p.agents || {}).sort((a, b) => b[1] - a[1])[0];
      const mainId = main ? main[0] : "claude";
      const { row } = createTaskRow(list, {
        cls: `naut-ai-row ${AI_AGENTS[mainId] ? `naut-by-${mainId}` : ""}`,
        time: dur(p.min),
        label: name,
        labelAttr: main && Object.keys(p.agents).length > 1
          ? { title: Object.entries(p.agents).map(([k, m]) => `${aiAgentName(k, catalog)} ${dur(m)}`).join(" · ") }
          : {},
        dur: fmtTok(p.out),
      });
      if (!AI_AGENTS[mainId]) row.style.setProperty("--naut-ai", aiAgentColor(mainId, catalog));
      row.onclick = () => {
        const sess = (ai.list || [])
          .filter((x) => x.dir === name && x.segs && x.segs.length)
          .sort((x, y) => y.min - x.min)
          .map((x) => ({ ...x, related: true, stopped: true, lastAt: x.segs[x.segs.length - 1][1] }));
        if (sess.length) {
          new AiSessionsModal(plugin, t("spiral.agent_sessions_for_this_day_tpl", { v0: name }), [{ list: sess }]).open();
        }
      };
    }
  }
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = date.clone().subtract(i, "days");
    days.push({ d, s: aiPick(store?.days?.[d.format(cfg.format)], cfg) });
  }
  const max = Math.max(60, ...days.map((x) => (x.s ? x.s.wall : 0)));
  const had = days.filter((x) => x.s);
  const week = list.createDiv({ cls: "naut-ai-week" });
  for (const { d, s } of days) {
    const dateLbl = d.format(t("spiral.m_d_ddd"));
    const title = s
      ? t("spiral.agents_hours_output_prompts_tpl", {
        v0: dateLbl,
        v1: dur(s.wall),
        v2: dur(s.agent),
        v3: fmtTok(s.out),
        v4: s.prompts,
      })
      : t("spiral.no_agents_tpl", { v0: dateLbl });
    const col = week.createDiv({ cls: "naut-ai-col" + (d.isSame(date, "day") ? " is-cur" : ""), attr: { title } });
    const bar = col.createDiv({ cls: "naut-ai-bar", attr: { style: `height:${s ? Math.max(2, (s.wall / max) * 100) : 0}%` } });
    const parts = !s ? [] : s.by ? dayAgentKeys(s).filter((k) => s.by[k] && s.by[k].wall).map((k) => [k, s.by[k].wall]) : [["claude", 1]];
    for (const [k, w] of parts) {
      const part = bar.createDiv({ cls: `naut-ai-part ${AI_AGENTS[k] ? `naut-bg-${k}` : ""}`, attr: { style: `flex-grow:${w}` } });
      if (!AI_AGENTS[k]) part.style.background = aiAgentColor(k, catalog);
    }
    col.createDiv({ cls: "naut-ai-day", text: d.format("dd") });
  }
  const sum = (k) => had.reduce((n, x) => n + x.s[k], 0);
  list.createDiv({
    cls: "naut-proj-note",
    text: had.length
      ? t("spiral.last_7_days_used_on_tpl", { v0: had.length, v1: dur(sum("wall")), v2: fmtTok(sum("out")), v3: dur(sum("wall") / 7) })
      : t("spiral.no_agent_sessions_in_the"),
  });
}

export function renderDayReviewSection({ list, view, plugin, items, file, dayKey, live, journalLines = [] }) {
  const cfg = plugin.settings;
  const autoKeys = plugin.autoKeys(dayKey);
  const r = dayReview(items, cfg, { live, auto: autoKeys });
  if (!r.rows.length) return;
  const s = r.summary;
  const open = cfg.dayReviewFolded === false;
  const head = list.createDiv({
    cls: "naut-sec naut-proj-head naut-dayrev-head",
    text: t("spiral.review_done_tpl", {
      v0: open ? "▾" : "▸",
      v1: live ? t("spiral.review_scope_live") : t("spiral.review_scope_day"),
      v2: s.completedCount,
      v3: s.totalCount,
      v4: s.comparedCount ? t("spiral.off_by_prefix_tpl", { v0: signed(s.varianceMinutes) }) : "",
    }),
  });
  head.onclick = () => { cfg.dayReviewFolded = open; plugin.saveSoon(); view.render(); };
  if (!open) return;

  list.createDiv({
    cls: "naut-proj-note",
    text: s.comparedCount
      ? t("spiral.compared_estimated_actual_off_by_tpl", {
        v0: s.comparedCount,
        v1: dur(s.plannedMinutes),
        v2: dur(s.actualMinutes),
        v3: signed(s.varianceMinutes),
      })
      : t("spiral.nothing_to_compare_yet_only"),
    attr: { title: t("spiral.off_by_actual_estimate_counting") },
  });
  const NAME = {
    compared: t("spiral.compared"),
    live: t("spiral.doing"),
    paused: t("spiral.paused"),
    "not-tracked": t("spiral.not_timed"),
    "not-started": t("spiral.not_started"),
    "no-estimate": t("spiral.no_estimate"),
  };
  for (const x of r.rows) {
    const { row } = createTaskRow(list, {
      cls: `naut-dayrev is-${x.state}` + (x.varianceMinutes > 0 ? " is-over-est" : ""),
      timeLayoutCls: "is-time-wide",
      time: x.state === "compared" ? signed(x.varianceMinutes) : NAME[x.state],
      label: x.label,
      dur: [
        x.plannedMinutes != null ? t("spiral.est_tpl", { v0: dur(x.plannedMinutes) }) : "",
        x.actualMinutes > 0 ? t("spiral.actual_tpl", { v0: dur(x.actualMinutes) }) : x.state === "not-tracked" ? t("spiral.not_timed") : "",
      ].filter(Boolean).join(" · "),
      durTip: x.state === "not-tracked" ? t("spiral.right_click_to_record_actual") : "",
      onclick: () => plugin.openItem(file, x.item),
    });
    if (x.item?.kind === "task" && x.item.line != null) {
      if (x.done) {
        const h = (e) => view.openDoneMenu(e, file, x.item, { dayKey, autoKeys, fromTaskList: true });
        row.oncontextmenu = h;
        bindTouchContextMenu(row, h);
      } else if (!x.item.container) {
        const prioLine = resolveTaskOwner(x.item).line;
        const curPrio = x.item.priority || view._taskPriority?.(journalLines[prioLine]) || "";
        const h = (e) => view.openUpNextMenu(e, file, dayKey, x.item, curPrio, { fromTaskList: true });
        row.oncontextmenu = h;
        bindTouchContextMenu(row, h);
      }
    }
  }
}

export function renderReviewSection({ list, view, plugin }) {
  const r = plugin.reviewData();
  if (!r || !r.n) return;
  const cfg = plugin.settings;
  const open = !cfg.reviewFolded;
  const head = list.createDiv({
    cls: "naut-sec naut-proj-head naut-review-head",
    text: t("spiral.estimate_vs_actual_last_days_tpl", { v0: open ? "▾" : "▸", v1: r.days }),
  });
  head.onclick = () => { cfg.reviewFolded = open; plugin.saveSoon(); view.render(); };
  if (!open) return;

  const how = (x) => (Math.abs(x - 1) < 0.05
    ? t("spiral.about_right")
    : `${x > 1 ? t("spiral.over_1") : t("spiral.under")} ${Math.round(Math.abs(x - 1) * 100)}%`);
  list.createDiv({
    cls: "naut-proj-note",
    text: t("spiral.tasks_estimated_actual_overall_tpl", { v0: r.n, v1: dur(r.sumE), v2: dur(r.sumA), v3: how(r.ratio) }),
  });
  list.createDiv({
    cls: "naut-proj-note",
    text: t("spiral.underestimated_overestimated_close_within_20_tpl", {
      v0: r.over,
      v1: r.under,
      v2: r.n - r.over - r.under,
      v3: r.median.toFixed(1),
    }),
    attr: { title: t("spiral.only_tasks_that_are_done") },
  });
  const row = (time, label, durText, tip, onclick) => {
    createTaskRow(list, {
      cls: "naut-review-row",
      timeLayoutCls: "is-time-wide",
      time,
      label,
      dur: durText,
      durTip: tip,
      onclick,
    });
  };
  if (r.cats.length) list.createDiv({ cls: "naut-proj-note", text: t("spiral.by_tag_link") });
  for (const c of r.cats) {
    row(
      `×${c.ratio.toFixed(1)}`,
      c.cat,
      t("spiral.tasks_tpl", { v0: c.n }),
      t("spiral.est_actual_tpl", { v0: dur(c.e), v1: dur(c.a), v2: how(c.ratio) }),
    );
  }
  const openReviewTarget = (w) => () => {
    const f = view.app.vault.getAbstractFileByPath(w.path);
    if (isVaultFile(f)) plugin.openLine(f, w.line);
  };
  if (r.worst.length) list.createDiv({ cls: "naut-proj-note", text: t("spiral.most_underestimated") });
  for (const w of r.worst) {
    row(
      `×${(w.actual / w.est).toFixed(1)}`,
      w.label,
      `${dur(w.est)}→${dur(w.actual)}`,
      t("spiral.estimated_actual_tpl", { v0: w.day, v1: dur(w.est), v2: dur(w.actual) }),
      openReviewTarget(w),
    );
  }
  if (r.worstUnder?.length) {
    list.createDiv({ cls: "naut-proj-note", text: t("spiral.most_overestimated") });
    for (const w of r.worstUnder) {
      row(
        `×${(w.actual / w.est).toFixed(1)}`,
        w.label,
        `${dur(w.est)}→${dur(w.actual)}`,
        t("spiral.estimated_actual_tpl", { v0: w.day, v1: dur(w.est), v2: dur(w.actual) }),
        openReviewTarget(w),
      );
    }
  }
  const openFull = list.createEl("button", { cls: "naut-rev-linkbtn", text: t("spiral.open_full_day_week_month") });
  openFull.onclick = () => plugin.openReviewView({ offset: 0 });
}
