import * as OB from "obsidian";
import { AI_FRESH_DAYS, AI_STORE_V } from "../core/constants.js";
import { aiOn, aiPick } from "../core/ai-core.js";
import { journalDayCutoff } from "../core/time.js";
import { AiUsage } from "../host/ai-usage.js";

export function aiCalendarSig(cfg) {
  return `${journalDayCutoff(cfg)}|${cfg.format}`;
}

export function aiBytesSignature(ai) {
  let n = ai.files.size;
  for (const fc of ai.files.values()) n += (fc.offset || fc.size || 0);
  return n;
}

export function copyAiCacheFields(src, dst) {
  for (const k of ["sub", "cwd", "app", "model", "createdAt", "tot", "cur", "_inChars"]) {
    if (src[k]) dst[k] = src[k];
  }
  return dst;
}

export async function loadAiFileCache(plugin, ai) {
  if (ai._cacheLoaded) return false;
  ai._cacheLoaded = true;
  try {
    const file = plugin.aiCachePath();
    if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return false;
    const data = await plugin.host.readGzipJson(file);
    if (!data || data.v !== 1 || data.calendar !== aiCalendarSig(ai.cfg) || !Array.isArray(data.files)) return false;
    ai._lastScan = Number(data.lastScan) || 0;
    for (const f of data.files) {
      if (!f || !f.path) continue;
      ai.files.set(f.path, copyAiCacheFields(f, {
        size: f.size || 0,
        offset: f.offset || 0,
        agent: f.agent,
        sid: f.sid,
        id: f.id,
        days: new Map((f.days || []).map(([k, d]) => [k, { prompts: d.prompts || 0, sess: new Map(d.sess || []) }])),
        msgs: new Map(f.msgs || []),
        titles: new Map(f.titles || []),
      }));
    }
    for (const [sid, v] of data.live || []) if (v) ai.live.set(sid, v);
    for (const [sid, entries] of data.subs || []) {
      ai.subs.set(sid, new Map((entries || []).map(([id, r]) => [id, { ...r, tok: new Map(r.tok || []) }])));
    }
    return true;
  } catch {
    return false;
  }
}

export function buildAiCachePayload(ai) {
  const cut = OB.moment().subtract(AI_FRESH_DAYS + 7, "days").format("YYYY_MM_DD");
  const files = [];
  for (const [p, fc] of ai.files) {
    const days = [...fc.days].filter(([k]) => k >= cut).map(([k, d]) => [k, { prompts: d.prompts || 0, sess: [...d.sess] }]);
    const msgs = [...fc.msgs].filter(([, m]) => !m || !m.key || m.key >= cut);
    if (!days.length && !msgs.length && !fc.titles.size && !fc.offset && !fc.size) continue;
    files.push(copyAiCacheFields(fc, {
      path: p,
      size: fc.size || 0,
      offset: fc.offset || 0,
      agent: fc.agent,
      sid: fc.sid,
      id: fc.id,
      days,
      msgs,
      titles: [...fc.titles],
    }));
  }
  const liveCutoff = Date.now() - 2 * 864e5;
  const live = [...ai.live].filter(([, v]) => v && (v.at || 0) >= liveCutoff);
  const subs = [...ai.subs].map(([sid, m]) => [sid, [...m].map(([id, r]) => [id, { ...r, tok: [...(r.tok || [])] }])]);
  return JSON.stringify({ v: 1, calendar: aiCalendarSig(ai.cfg), lastScan: ai._lastScan || 0, files, live, subs });
}

export function prepAiCacheSavePayload(ai) {
  const payload = buildAiCachePayload(ai);
  ai._cacheDirty = false;
  ai._cacheSavedAt = Date.now();
  return payload;
}

export function saveAiFileCacheSync(plugin, ai) {
  if (!ai || !ai._cacheDirty) return;
  const file = plugin.aiCachePath();
  if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return;
  try {
    const payload = prepAiCacheSavePayload(ai);
    if (!plugin.host.writeGzipJsonAtomicSync(file, payload)) ai._cacheDirty = true;
  } catch {
    ai._cacheDirty = true;
  }
}

export async function saveAiFileCache(plugin, ai) {
  if (!ai || !ai._cacheDirty || plugin._aiCacheSaving) return;
  const file = plugin.aiCachePath();
  if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return;
  plugin._aiCacheSaving = true;
  try {
    const payload = prepAiCacheSavePayload(ai);
    if (!(await plugin.host.writeGzipJsonAtomic(file, payload))) ai._cacheDirty = true;
  } catch {
    ai._cacheDirty = true;
  } finally {
    plugin._aiCacheSaving = false;
  }
}

export async function getOrScanAiUsage(plugin, { skipScan = false } = {}) {
  const deckStore = plugin.deckAiStore();
  if (deckStore) return deckStore;
  if (!plugin.aiStore) {
    plugin.aiStore = await plugin.host.readVaultJson(plugin.app?.vault?.adapter, plugin.aiStorePath, { days: {} });
    plugin._aiStoreVer = (plugin._aiStoreVer || 0) + 1;
  }
  if (skipScan) return plugin.aiStore;
  const sig = aiCalendarSig(plugin.settings);
  const reindex = Boolean(
    (plugin._ai && aiCalendarSig(plugin._ai.cfg) !== sig)
    || (plugin.aiStore.calendar && plugin.aiStore.calendar !== sig),
  );
  if (plugin.host.capabilities.localAiScan && !plugin._aiBusy && (reindex || Date.now() - (plugin._aiAt || 0) > 55000)) {
    plugin.scanAi();
  }
  return plugin.aiStore;
}

export async function runAiUsageScan(plugin) {
  if (plugin.deckAiStore() || !plugin.host.capabilities.localAiScan) return;
  plugin._aiBusy = true;
  try {
    const sig = aiCalendarSig(plugin.settings);
    const calChanged = Boolean(
      (plugin.aiStore.calendar && plugin.aiStore.calendar !== sig)
      || (plugin._ai && aiCalendarSig(plugin._ai.cfg) !== sig),
    );
    if (!plugin._ai || aiCalendarSig(plugin._ai.cfg) !== sig) {
      plugin._ai = new AiUsage({ ...plugin.settings }, plugin.host);
    }
    const ai = plugin._ai;
    Object.assign(ai.cfg, plugin.settings);
    await loadAiFileCache(plugin, ai);
    if (!ai.dshApi.size && !calChanged) {
      for (const [k, v] of Object.entries(plugin.aiStore.days || {})) {
        if (!v || !v.by || !v.by.dsh) continue;
        const d = aiPick(v, { aiAgents: { dsh: true }, aiPrimary: "dsh" });
        if (d) { ai.dshApi.set(k, d); ai._dshApiKeys.add(k); }
      }
    }
    const upgrade = plugin.aiStore.v !== AI_STORE_V || calChanged;
    const since = plugin.aiStore.backfilled && !upgrade ? Date.now() - (AI_FRESH_DAYS + 2) * 864e5 : 0;
    const scanSince = ai.files.size && plugin.aiStore.backfilled && !upgrade
      ? (ai._lastScan ? Math.max(since, ai._lastScan - 120e3) : Date.now() - 2 * 864e5)
      : since;
    const scanStarted = Date.now(), prevSig = aiBytesSignature(ai);
    const touched = await ai.scan(scanSince);
    if (aiCalendarSig(ai.cfg) !== aiCalendarSig(plugin.settings)) return;
    ai._lastScan = scanStarted;
    if (touched.size || aiBytesSignature(ai) !== prevSig) ai._cacheDirty = true;
    if (aiOn(plugin.settings).includes("dsh")) {
      for (const k of await ai.fetchDshApi(ai.dshDays(AI_FRESH_DAYS))) touched.add(k);
    }
    if (calChanged) plugin.aiStore.days = {};
    const changed = ai.merge(plugin.aiStore, touched, upgrade) || !plugin.aiStore.backfilled || upgrade || plugin._aiDirty;
    plugin._aiDirty = false;
    plugin.aiStore.backfilled = true;
    plugin.aiStore.v = AI_STORE_V;
    plugin.aiStore.calendar = sig;
    if (changed) {
      plugin._aiStoreVer = (plugin._aiStoreVer || 0) + 1;
      await plugin.host.writeVaultJson(plugin.app?.vault?.adapter, plugin.aiStorePath, plugin.aiStore);
      plugin.refresh();
    }
    if (ai._cacheDirty && (!ai._cacheSavedAt || Date.now() - ai._cacheSavedAt > 30000)) {
      saveAiFileCache(plugin, ai);
    }
  } catch (e) {
    console.error("[螺旋日程] 人机协作统计失败", e);
  } finally {
    plugin._aiBusy = false;
    const reindex = plugin._ai && aiCalendarSig(plugin._ai.cfg) !== aiCalendarSig(plugin.settings);
    plugin._aiAt = reindex ? 0 : Date.now();
    if (reindex) plugin.refresh();
  }
}
