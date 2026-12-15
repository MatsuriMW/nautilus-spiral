import { workKey } from "./time.js";

/**
 * Resolve the canonical per-day pin key for a parsed task item (ignoring non-task items).
 * @param {import("./journal.js").JournalItem | null | undefined} item
 * @returns {string}
 */
export function taskPinKey(item) {
  return item && (item.kind === "task" || item.continuationSid) ? workKey(item.label) : "";
}

function resolvePinKey(itemOrKey) {
  if (typeof itemOrKey === "string") return workKey(itemOrKey);
  return taskPinKey(itemOrKey);
}

/**
 * Return a clean, deduplicated ordered list of pinned task keys for `dayKey`.
 * @param {Record<string, unknown> | null | undefined} pinnedTasks
 * @param {string | null | undefined} dayKey
 * @returns {string[]}
 */
export function getPinnedTaskKeys(pinnedTasks, dayKey) {
  if (!pinnedTasks || typeof pinnedTasks !== "object" || !dayKey) return [];
  const raw = pinnedTasks[dayKey];
  if (!Array.isArray(raw) || !raw.length) return [];
  const seen = new Set();
  const out = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const key = workKey(entry);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

/**
 * Check whether a task (or canonical key) is pinned for `dayKey`.
 * @param {Record<string, unknown> | null | undefined} pinnedTasks
 * @param {string | null | undefined} dayKey
 * @param {import("./journal.js").JournalItem | string | null | undefined} itemOrKey
 * @returns {boolean}
 */
export function isTaskPinned(pinnedTasks, dayKey, itemOrKey) {
  const key = resolvePinKey(itemOrKey);
  if (!dayKey || !key) return false;
  return getPinnedTaskKeys(pinnedTasks, dayKey).includes(key);
}

/**
 * Toggle a task's pinned state for `dayKey`, preserving pin insertion order.
 * @param {Record<string, string[]> | null | undefined} pinnedTasks
 * @param {string | null | undefined} dayKey
 * @param {import("./journal.js").JournalItem | string | null | undefined} itemOrKey
 */
export function togglePinnedTask(pinnedTasks, dayKey, itemOrKey) {
  const map = pinnedTasks && typeof pinnedTasks === "object" ? pinnedTasks : {};
  const key = resolvePinKey(itemOrKey);
  if (!dayKey || !key) return { pinnedTasks: map, key: "", pinned: false, changed: false };
  const cur = getPinnedTaskKeys(map, dayKey);
  if (cur.includes(key)) {
    const next = cur.filter((k) => k !== key);
    if (next.length) map[dayKey] = next;
    else delete map[dayKey];
    return { pinnedTasks: map, key, pinned: false, changed: true };
  }
  map[dayKey] = [...cur, key];
  return { pinnedTasks: map, key, pinned: true, changed: true };
}

/**
 * Clear all pinned tasks for `dayKey`.
 * @param {Record<string, string[]> | null | undefined} pinnedTasks
 * @param {string | null | undefined} dayKey
 */
export function clearPinnedTasks(pinnedTasks, dayKey) {
  const map = pinnedTasks && typeof pinnedTasks === "object" ? pinnedTasks : {};
  if (!dayKey || !(dayKey in map)) return { pinnedTasks: map, changed: false };
  const hadItems = Array.isArray(map[dayKey]) && map[dayKey].length > 0;
  delete map[dayKey];
  return { pinnedTasks: map, changed: hadItems };
}

/**
 * Partition rendered task rows into a top pinned list (in pin order) and remaining
 * unpinned `upNextRows`, `overRows`, and `parkedRows` without duplicating partially-placed overflow rows.
 */
export function partitionPinnedRows({
  pinnedKeys = [],
  upNextRows = [],
  overRows = [],
  parkedRows = [],
  continuedRows = [],
  doneRows = [],
} = {}) {
  if (!Array.isArray(pinnedKeys) || !pinnedKeys.length) {
    return { pinnedRows: [], upNextRows, overRows, parkedRows, continuedRows, movedFromOver: false };
  }

  const keys = [];
  const seenKeys = new Set();
  for (const raw of pinnedKeys) {
    if (typeof raw !== "string") continue;
    const k = workKey(raw);
    if (!k || seenKeys.has(k)) continue;
    seenKeys.add(k);
    keys.push(k);
  }
  if (!keys.length) {
    return { pinnedRows: [], upNextRows, overRows, parkedRows, continuedRows, movedFromOver: false };
  }

  const pinnedRows = [];
  const removedUpNext = new Set();
  const removedOver = new Set();
  const removedParked = new Set();
  const removedContinued = new Set();
  let movedFromOver = false;

  for (const key of keys) {
    let matchedForKey = false;

    for (const r of upNextRows) {
      if (removedUpNext.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true });
      removedUpNext.add(r);
      matchedForKey = true;
      for (const r2 of overRows) {
        if (removedOver.has(r2)) continue;
        if (
          r2.item === r.item
          || (r.item?.line != null && r2.item?.line === r.item.line && taskPinKey(r2.item) === key)
        ) {
          removedOver.add(r2);
          movedFromOver = true;
        }
      }
    }

    for (const r of overRows) {
      if (removedOver.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true, canMenu: r.canMenu || Boolean(r.canPinMenu) });
      removedOver.add(r);
      movedFromOver = true;
      matchedForKey = true;
    }

    for (const r of parkedRows) {
      if (removedParked.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true });
      removedParked.add(r);
      matchedForKey = true;
    }

    for (const r of continuedRows) {
      if (removedContinued.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true });
      removedContinued.add(r);
      matchedForKey = true;
    }

    if (!matchedForKey) {
      for (const r of doneRows) {
        if (taskPinKey(r.item) !== key) continue;
        pinnedRows.push({ ...r, isPinned: true });
      }
    }
  }

  return {
    pinnedRows,
    upNextRows: upNextRows.filter((r) => !removedUpNext.has(r)),
    overRows: overRows.filter((r) => !removedOver.has(r)),
    parkedRows: parkedRows.filter((r) => !removedParked.has(r)),
    continuedRows: continuedRows.filter((r) => !removedContinued.has(r)),
    movedFromOver,
  };
}
