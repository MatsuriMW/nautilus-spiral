const OVERVIEW_META_FIELDS = Object.freeze(["ratings", "notes", "phases", "ctx", "exps", "goals"]);

/**
 * Resolve two Tombstone LWW cells (`ts` larger wins; tie-break `by` lexicographically larger wins).
 * @template T
 * @param {{ v?: T | null, ts?: number, by?: string, del?: boolean | null } | null | undefined} lhs
 * @param {{ v?: T | null, ts?: number, by?: string, del?: boolean | null } | null | undefined} rhs
 */
export function mergeLwwEntry(lhs, rhs) {
  if (!lhs) return rhs || null;
  if (!rhs) return lhs;
  const lt = Number(lhs.ts) || 0;
  const rt = Number(rhs.ts) || 0;
  if (lt !== rt) return lt > rt ? lhs : rhs;
  return String(lhs.by || "") >= String(rhs.by || "") ? lhs : rhs;
}

function mergeLwwMap(target, incoming) {
  if (!incoming || typeof incoming !== "object") return target;
  for (const [k, entry] of Object.entries(incoming)) {
    if (!entry || typeof entry !== "object") continue;
    target[k] = mergeLwwEntry(target[k], entry);
  }
  return target;
}

/**
 * Merge multiple device-sharded `.nautilus-spiral/ios-state/<deviceId>.json` payloads using Tombstone LWW.
 * @param {Array<Record<string, any>>} states
 */
export function mergeIosDeviceStates(states = []) {
  if (!Array.isArray(states) || !states.length) return null;
  const merged = {
    updatedAtMs: 0,
    dayBounds: {},
    pinnedTasks: {},
    overviewMeta: { ratings: {}, notes: {}, phases: {}, ctx: {}, exps: {}, goals: {} },
    pomodoro: null,
    settledSessionIds: [],
  };
  const settledSeen = new Set();
  let hasAny = false;
  for (const st of states) {
    if (!st || typeof st !== "object") continue;
    hasAny = true;
    merged.updatedAtMs = Math.max(merged.updatedAtMs, Number(st.updatedAtMs) || 0);
    mergeLwwMap(merged.dayBounds, st.dayBounds);
    mergeLwwMap(merged.pinnedTasks, st.pinnedTasks);
    if (st.overviewMeta && typeof st.overviewMeta === "object") {
      for (const field of OVERVIEW_META_FIELDS) {
        mergeLwwMap(merged.overviewMeta[field], st.overviewMeta[field]);
      }
    }
    if (st.pomodoro && typeof st.pomodoro === "object") {
      merged.pomodoro = mergeLwwEntry(merged.pomodoro, st.pomodoro);
    }
    if (Array.isArray(st.settledSessionIds)) {
      for (const sid of st.settledSessionIds) {
        if (typeof sid === "string" && sid && !settledSeen.has(sid)) {
          settledSeen.add(sid);
          merged.settledSessionIds.push(sid);
        }
      }
    }
  }
  return hasAny ? merged : null;
}

/**
 * Overlay merged iOS LWW overview annotations onto a desktop `overview-meta.json` object (non-mutating).
 * @param {Record<string, any> | null | undefined} desktopMeta
 * @param {ReturnType<typeof mergeIosDeviceStates>} merged
 */
export function applyIosSidecarToOverviewMeta(desktopMeta, merged) {
  const base = desktopMeta && typeof desktopMeta === "object" ? desktopMeta : {};
  if (!merged?.overviewMeta) return base;
  const out = { ...base };
  for (const field of OVERVIEW_META_FIELDS) {
    const incoming = merged.overviewMeta[field];
    if (!incoming || typeof incoming !== "object" || !Object.keys(incoming).length) continue;
    const next = { ...(base[field] && typeof base[field] === "object" ? base[field] : {}) };
    for (const [k, entry] of Object.entries(incoming)) {
      if (!entry || typeof entry !== "object") continue;
      if (entry.del === true) delete next[k];
      else if (entry.v !== undefined && entry.v !== null) next[k] = entry.v;
    }
    out[field] = next;
  }
  return out;
}

/**
 * Overlay merged iOS LWW dayBounds onto a desktop `dayBounds` map (non-mutating).
 * @param {Record<string, any> | null | undefined} desktopBounds
 * @param {ReturnType<typeof mergeIosDeviceStates>} merged
 */
export function applyIosSidecarToDayBounds(desktopBounds, merged) {
  const base = desktopBounds && typeof desktopBounds === "object" ? desktopBounds : {};
  const incoming = merged?.dayBounds;
  if (!incoming || typeof incoming !== "object" || !Object.keys(incoming).length) return base;
  const out = { ...base };
  for (const [k, entry] of Object.entries(incoming)) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.del === true) delete out[k];
    else if (entry.v && typeof entry.v === "object") out[k] = { ...entry.v };
  }
  return out;
}

/**
 * Overlay merged iOS LWW pinnedTasks onto a desktop `pinnedTasks` map (non-mutating).
 * @param {Record<string, string[]> | null | undefined} desktopPinned
 * @param {ReturnType<typeof mergeIosDeviceStates>} merged
 */
export function applyIosSidecarToPinnedTasks(desktopPinned, merged) {
  const base = desktopPinned && typeof desktopPinned === "object" ? desktopPinned : {};
  const incoming = merged?.pinnedTasks;
  if (!incoming || typeof incoming !== "object" || !Object.keys(incoming).length) return base;
  const out = { ...base };
  for (const [k, entry] of Object.entries(incoming)) {
    if (!entry || typeof entry !== "object") continue;
    if (entry.del === true) delete out[k];
    else if (Array.isArray(entry.v)) out[k] = [...entry.v];
  }
  return out;
}

/**
 * Return the active unsettled peer Pomodoro lease from merged iOS state, or `null`.
 * @param {ReturnType<typeof mergeIosDeviceStates>} merged
 * @param {number} nowMs
 */
export function resolveIosPeerPomodoro(merged, nowMs = Date.now()) {
  const entry = merged?.pomodoro;
  if (!entry || entry.del === true || !entry.v || typeof entry.v !== "object") return null;
  const lease = entry.v;
  if (!lease.sessionId || (merged.settledSessionIds || []).includes(lease.sessionId)) return null;
  const endMs = Number(lease.targetEndAtMs) || 0;
  if (endMs <= nowMs) return null;
  return lease;
}
