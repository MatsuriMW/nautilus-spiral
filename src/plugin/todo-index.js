import { openTasks } from "../core/journal.js";

/**
 * Incrementally index open vault to-dos (`todo-idx-v1.json`) for clientBridge snapshots.
 */
export async function scanVaultTodos(plugin) {
  const cacheDir = plugin.localCacheDir();
  const cacheFile = plugin.host.capabilities.hasFs && cacheDir ? plugin.host.pathJoin(cacheDir, "todo-idx-v1.json") : "";
  if (!plugin._todoIdx) {
    plugin._todoIdx = new Map();
    if (cacheFile) {
      const raw = await plugin.host.readJsonFile(cacheFile);
      if (raw && raw.v === 1 && Array.isArray(raw.entries)) {
        for (const [p, mtime, tasks] of raw.entries) plugin._todoIdx.set(p, { mtime, tasks: tasks || [] });
      }
    }
  }
  const idx = plugin._todoIdx;
  const seen = new Set();
  let dirty = false;
  for (const f of plugin.app.vault.getMarkdownFiles()) {
    seen.add(f.path);
    const c = idx.get(f.path);
    if (c && c.mtime === f.stat.mtime) continue;
    const meta = plugin.app.metadataCache?.getFileCache?.(f);
    if (!meta) continue;
    idx.set(f.path, { mtime: f.stat.mtime, tasks: meta.listItems ? openTasks(await plugin.app.vault.cachedRead(f)) : [] });
    dirty = true;
  }
  for (const k of [...idx.keys()]) {
    if (!seen.has(k)) {
      idx.delete(k);
      dirty = true;
    }
  }
  if (dirty && cacheFile && !plugin._todoSaving) {
    plugin._todoSaving = true;
    const payload = JSON.stringify({ v: 1, entries: [...idx].map(([p, v]) => [p, v.mtime, v.tasks]) });
    plugin.host.writeJsonFileAtomic(cacheFile, payload)
      .catch(() => {})
      .finally(() => { plugin._todoSaving = false; });
  }
  return [...idx].filter(([, v]) => v.tasks.length).sort((a, b) => b[1].mtime - a[1].mtime);
}
