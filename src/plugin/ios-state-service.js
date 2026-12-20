import {
  applyIosSidecarToDayBounds,
  applyIosSidecarToPinnedTasks,
  mergeIosDeviceStates,
} from "../core/ios-state.js";

const IOS_STATE_DIR = ".nautilus-spiral/ios-state";
const IOS_STATE_CACHE_TTL_MS = 3000;

/**
 * Read-only merge of `.nautilus-spiral/ios-state/*.json` device shards with short TTL cache.
 * Never creates, modifies, or deletes any sidecar file.
 */
export async function loadMergedIosState(plugin, { force = false } = {}) {
  const adapter = plugin?.app?.vault?.adapter;
  const readJson = plugin?.host?.readVaultJson;
  if (!adapter || typeof adapter.list !== "function" || typeof readJson !== "function") return null;

  const now = Date.now();
  if (!force && plugin._iosStateCache && now - plugin._iosStateCache.at < IOS_STATE_CACHE_TTL_MS) {
    return plugin._iosStateCache.state;
  }

  try {
    const listed = await adapter.list(IOS_STATE_DIR);
    const files = (listed?.files || [])
      .filter((p) => {
        const name = String(p).split("/").pop() || "";
        return name.endsWith(".json") && !name.startsWith(".tmp-");
      })
      .sort();
    if (!files.length) {
      plugin._iosStateCache = { at: now, state: null };
      return null;
    }
    const states = [];
    for (const filePath of files) {
      const parsed = await readJson(adapter, filePath, null);
      if (parsed && typeof parsed === "object") states.push(parsed);
    }
    const merged = mergeIosDeviceStates(states);
    plugin._iosStateCache = { at: now, state: merged };
    return merged;
  } catch {
    plugin._iosStateCache = { at: now, state: null };
    return null;
  }
}

/**
 * Return a read-only shallow config copy with merged iOS `dayBounds` and `pinnedTasks` overlaid.
 */
export function withIosSidecarConfig(cfg, mergedIosState) {
  if (!cfg || !mergedIosState) return cfg;
  return {
    ...cfg,
    dayBounds: applyIosSidecarToDayBounds(cfg.dayBounds, mergedIosState),
    pinnedTasks: applyIosSidecarToPinnedTasks(cfg.pinnedTasks, mergedIosState),
  };
}
