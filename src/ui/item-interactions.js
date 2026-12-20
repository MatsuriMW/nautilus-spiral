import { taskPriority } from "../core/priority.js";
import { isAutoTask } from "../core/schedule.js";
import { resolveTaskOwner } from "../core/task-semantics.js";
import { bindContextMenu } from "./dom-helpers.js";

/**
 * Handle click activation on a task/event segment or label, supporting Shift+Click progress stepping.
 */
export function handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep, playing = false }) {
  if (!playing && e.shiftKey && item.kind === "task" && item.state === "open" && !item.container && !isAutoTask(item, autoKeys) && item.line != null) {
    e.preventDefault();
    e.stopPropagation();
    view.advanceUpNextProgress(file, dayKey, item, e.altKey ? -pStep : pStep);
    return;
  }
  if (!playing && e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && !item?.cal) {
    e.preventDefault();
    e.stopPropagation();
    plugin.openItem(file, item, undefined, { splitRight: true });
    return;
  }
  plugin.openItem(file, item);
}

/**
 * Open the appropriate item context menu (open task, event, or done task) on right-click.
 */
export function handleItemContextMenu(e, { item, header, view, file, dayKey, autoKeys, journalLines }) {
  if (item.continuationSid && item.line != null) {
    if (item.state === "done") view.openDoneMenu(e, file, item, { header, dayKey, autoKeys });
    else view.openUpNextMenu(e, file, dayKey, item, item.priority || "", { header });
  } else if (item.kind === "task" && item.state === "open" && !item.container && item.line != null) {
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
 * used uniformly across spiral segments, focus timeline items, and outer callout labels.
 */
export function bindInteractiveItemEvents({ target, item, header, view, plugin, file, dayKey, autoKeys, pStep, journalLines }) {
  target.addEventListener("click", (e) => {
    handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep });
  });
  if ((item.kind === "task" && (item.state === "open" ? !item.container : item.state === "done") && item.line != null) || item.kind === "event" || (item.continuationSid && item.line != null)) {
    bindContextMenu(target, (e) => {
      handleItemContextMenu(e, { item, header, view, file, dayKey, autoKeys, journalLines });
    });
  }
}
