import { GAME_LOG_V } from "../core/constants.js";
import { aiDay } from "../core/ai-core.js";
import {
  buildSteamIgnoreMatcher,
  extractNonSteamKeywords,
  hasNonSteamPollingConfig,
  mergeGameDays,
  splitGameSessionsByDay,
  upsertGameJournalLines,
} from "../core/game-core.js";
import { normPath } from "../core/path-utils.js";
import { fmtDate, journalDayCutoff } from "../core/time.js";
import { joinFolder } from "../core/tokens.js";
import { discoverSteamRoot, readSteamGameLog } from "../host/game-tracker.js";
import { isVaultFile } from "../host/obsidian-guards.js";

const AUTO_LOG_SETTLE_MS = 120 * 1000;
const RETENTION_DAYS = 90;
const STEAM_IDLE_FALLBACK_MS = 5 * 60 * 1000;
const STEAM_WAKE_COOLDOWN_MS = 10 * 1000;
const NON_STEAM_IDLE_MS = 3 * 60 * 1000;
const NON_STEAM_ACTIVE_MS = 60 * 1000;
const STEAM_WATCH_DEBOUNCE_MS = 2000;

function gameCalendarSig(cfg) {
  return `${journalDayCutoff(cfg)}|${cfg.format || "YYYY-MM-DD"}|${cfg.steamIgnoreApps || ""}`;
}

function recentDayKeySet(cfg, nowMs) {
  const cutoff = journalDayCutoff(cfg);
  const keys = new Set();
  const fmt = cfg.format || "YYYY-MM-DD";
  for (let i = -1; i <= RETENTION_DAYS + 2; i++) {
    const dt = new Date(nowMs - cutoff * 3600e3 - i * 864e5);
    keys.add(fmtDate(dt, fmt));
  }
  return keys;
}

function normalizeStore(raw) {
  const store = raw && typeof raw === "object" ? raw : {};
  if (store.v !== GAME_LOG_V) {
    if (!store.procDays && store.days && typeof store.days === "object") {
      store.procDays = JSON.parse(JSON.stringify(store.days));
    }
    store.v = GAME_LOG_V;
  }
  if (!store.days || typeof store.days !== "object") store.days = {};
  if (!store.steamDays || typeof store.steamDays !== "object") store.steamDays = {};
  if (!store.procDays || typeof store.procDays !== "object") store.procDays = {};
  if (!store.daySessions || typeof store.daySessions !== "object") store.daySessions = {};
  if (!Array.isArray(store.sessions)) store.sessions = [];
  if (!store.logged || typeof store.logged !== "object") store.logged = {};
  if (store.steamCache === undefined) store.steamCache = null;
  if (typeof store.calendar !== "string") store.calendar = "";
  return store;
}

/**
 * Stop any active Steam log directory watcher and debounce timer on `plugin`.
 */
export function stopSteamLogWatcher(plugin) {
  if (!plugin) return;
  if (plugin._steamWatchTimer) {
    clearTimeout(plugin._steamWatchTimer);
    plugin._steamWatchTimer = null;
  }
  if (typeof plugin._steamWatcher === "function") {
    try { plugin._steamWatcher(); } catch { /* ignore */ }
  }
  plugin._steamWatcher = null;
  plugin._steamWatchDir = "";
}

/**
 * Attach an `fs.watch` listener on `<steamRoot>/logs/` so Steam exits/launches
 * trigger a debounced read without 1-minute polling when idle.
 */
export function ensureSteamLogWatcher(plugin, knownSteamRoot = "") {
  const cfg = plugin?.settings;
  if (!cfg?.trackGames || !plugin?.host?.capabilities?.gameTracking || typeof plugin.host.watchDirectory !== "function") {
    stopSteamLogWatcher(plugin);
    return false;
  }
  const steamRoot = knownSteamRoot || discoverSteamRoot(plugin.host, cfg.steamDir || "");
  if (!steamRoot) {
    stopSteamLogWatcher(plugin);
    return false;
  }
  const logsDir = plugin.host.pathJoin(steamRoot, "logs");
  const isWin = plugin.host.platform?.() === "win32";
  const dirKey = (p) => {
    const n = normPath(p).replace(/\/+$/, "");
    return isWin ? n.toLowerCase() : n;
  };
  if (plugin._steamWatcher && dirKey(plugin._steamWatchDir) === dirKey(logsDir)) return true;

  stopSteamLogWatcher(plugin);
  const close = plugin.host.watchDirectory(
    logsDir,
    (_ev, fname) => {
      if (fname && !/gameprocess_log/i.test(fname)) return;
      if (plugin._steamWatchTimer) clearTimeout(plugin._steamWatchTimer);
      plugin._steamWatchTimer = setTimeout(() => {
        plugin._steamWatchTimer = null;
        if (plugin._unloaded || !plugin.settings?.trackGames) return;
        plugin.pollGames?.({ fromWatch: true }).catch?.(() => {});
      }, STEAM_WATCH_DEBOUNCE_MS);
      if (typeof plugin._steamWatchTimer?.unref === "function") plugin._steamWatchTimer.unref();
    },
    () => {
      stopSteamLogWatcher(plugin);
    },
  );
  plugin._steamWatcher = close;
  plugin._steamWatchDir = close ? logsDir : "";
  return Boolean(close);
}

/**
 * Load (and lazily normalize v1 -> v2) `game-log.json` for `plugin`.
 */
export async function readGameLogStore(plugin) {
  if (!plugin._games) {
    const raw = await plugin.host.readVaultJson(
      plugin.app?.vault?.adapter,
      plugin.gameLogPath,
      { v: GAME_LOG_V, days: {} },
    );
    plugin._games = normalizeStore(raw);
  }
  return plugin._games;
}

/**
 * Sync Steam `gameprocess_log.txt` (via `fs.watch` + 5-min idle fallback / 1-min when active)
 * and gated non-Steam process polling (default off, 3-min idle / 1-min active backoff),
 * merge into `days[dayKey]`, auto-log settled sessions to today/yesterday notes, and persist.
 */
export async function pollActiveGames(plugin, { force = false, fromWatch = false, fromWake = false, nowMs = Date.now() } = {}) {
  const cfg = plugin?.settings;
  if (!cfg?.trackGames || !plugin?.host?.capabilities?.gameTracking) {
    stopSteamLogWatcher(plugin);
    return null;
  }
  if (!plugin.app?.vault?.adapter || !plugin.gameLogPath || plugin._gameBusy) return null;

  plugin._gameBusy = true;
  try {
    const store = await readGameLogStore(plugin);
    const calSig = gameCalendarSig(cfg);
    const hasMalformedSteamKeys = Object.keys(store.steamDays || {}).some((k) => /[\s:]/.test(k));
    const calChanged = store.calendar !== calSig || hasMalformedSteamKeys;
    const watching = ensureSteamLogWatcher(plugin);
    let dirty = false;
    let daysChanged = false;

    const shouldCheckSteam = force
      || fromWatch
      || calChanged
      || (fromWake && (!plugin._steamPollAt || (nowMs - plugin._steamPollAt) >= STEAM_WAKE_COOLDOWN_MS))
      || !plugin._steamPollAt
      || Boolean(store.steamCache?.hasActive)
      || !watching
      || (nowMs - plugin._steamPollAt) >= (STEAM_IDLE_FALLBACK_MS - 5000);

    if (shouldCheckSteam) {
      plugin._steamPollAt = nowMs;
      const steamRes = await readSteamGameLog(plugin.host, {
        steamDir: cfg.steamDir || "",
        prevCache: force || calChanged ? null : store.steamCache,
        nowMs,
        ignoreApps: cfg.steamIgnoreApps || "",
      });
      const watchingAfter = steamRes.steamRoot
        ? ensureSteamLogWatcher(plugin, steamRes.steamRoot)
        : watching;
      plugin._steamStatus = {
        found: Boolean(steamRes.found),
        hasLog: Boolean(steamRes.hasLog),
        root: steamRes.steamRoot || "",
        logPath: steamRes.logPath || "",
        watching: watchingAfter,
        checkedAt: nowMs,
      };

      if (steamRes.found && (steamRes.changed || force || calChanged)) {
        const keepSinceMs = nowMs - RETENTION_DAYS * 864e5;
        const keepKeys = recentDayKeySet(cfg, nowMs);
        const isIgnored = buildSteamIgnoreMatcher(cfg.steamIgnoreApps || "");
        const byId = new Map();
        for (const old of store.sessions || []) {
          if (old && !old.active && old.id && Number(old.endMs) >= keepSinceMs && !isIgnored(old.appId, old.name)) {
            byId.set(old.id, old);
          }
        }
        for (const cur of steamRes.sessions || []) {
          if (cur?.id) byId.set(cur.id, cur);
        }
        const mergedSessions = [...byId.values()].filter((s) => s.active || s.endMs >= keepSinceMs);
        const split = splitGameSessionsByDay(mergedSessions, cfg);

        store.steamDays = split.days;
        store.daySessions = Object.fromEntries(
          Object.entries(split.daySessions).filter(([dk, list]) => keepKeys.has(dk) || list.some((s) => s.endMs >= keepSinceMs)),
        );
        store.sessions = mergedSessions.map(({ id, appId, name, source, startMs, endMs, active, abnormal }) => ({
          id,
          appId,
          name,
          source,
          startMs,
          endMs,
          active,
          abnormal,
        }));
        for (const [id, dk] of Object.entries(store.logged)) {
          if (!keepKeys.has(dk)) delete store.logged[id];
        }
        store.steamCache = steamRes.cache;
        store.calendar = calSig;
        dirty = true;
      } else if (!steamRes.found && store.steamCache) {
        store.steamCache = null;
        dirty = true;
      }
    }

    const nonSteamEnabled = Boolean(cfg.trackNonSteamGames) && hasNonSteamPollingConfig(cfg.gameProcs, cfg.gameFrontApps);
    if (!nonSteamEnabled) {
      plugin._nonSteamActive = false;
    } else {
      const intervalMs = plugin._nonSteamActive ? NON_STEAM_ACTIVE_MS - 5000 : NON_STEAM_IDLE_MS - 5000;
      if (force || !plugin._nonSteamPollAt || (nowMs - plugin._nonSteamPollAt) >= intervalMs) {
        plugin._nonSteamPollAt = nowMs;
        const nonSteamKw = extractNonSteamKeywords(cfg.gameProcs).join(", ");
        const names = await plugin.host.pollGames(nonSteamKw, cfg.gameFrontApps || "");
        plugin._nonSteamActive = Boolean(names && names.size > 0);
        if (names && names.size) {
          const { key, t: tMin } = aiDay(nowMs, cfg);
          const day = (store.procDays[key] ||= []);
          const now = Math.round(tMin);
          for (const n of names) {
            const last = day.filter((s) => s[2] === n).at(-1);
            if (last && now - last[1] <= 3) last[1] = Math.max(last[1], now + 1);
            else day.push([now, now + 1, n]);
          }
          dirty = true;
        }
      }
    }

    const nextDays = mergeGameDays(store.steamDays, store.procDays);
    if (JSON.stringify(nextDays) !== JSON.stringify(store.days)) {
      store.days = nextDays;
      dirty = true;
      daysChanged = true;
    }

    if (cfg.gameAutoLog !== false && typeof plugin.editFile === "function") {
      const todayM = typeof plugin.today === "function" ? plugin.today() : null;
      const targetKeys = todayM
        ? [todayM.clone().subtract(1, "day").format(cfg.format), todayM.format(cfg.format)]
        : [aiDay(nowMs - 864e5, cfg).key, aiDay(nowMs, cfg).key];
      const uniqueTargetKeys = [...new Set(targetKeys.filter(Boolean))];
      const minMin = Math.max(1, Number(cfg.gameAutoLogMinMinutes ?? 5) || 5);
      const folder = typeof plugin.journalDetect === "function"
        ? (plugin.journalDetect()?.folder ?? cfg.folder ?? "")
        : (cfg.folder ?? "");

      for (const dk of uniqueTargetKeys) {
        const list = (store.daySessions[dk] || []).filter(
          (s) => s
            && !s.active
            && !store.logged[s.id]
            && (s.endMin - s.startMin) >= minMin
            && (nowMs - s.endMs) >= AUTO_LOG_SETTLE_MS,
        );
        if (!list.length) continue;
        const notePath = joinFolder(folder, `${dk}.md`);
        const file = plugin.app?.vault?.getAbstractFileByPath?.(notePath);
        if (!isVaultFile(file)) continue;

        let res = { added: 0, addedIds: [], skippedIds: [] };
        await plugin.editFile(file, (lines) => {
          res = upsertGameJournalLines(lines, list, cfg);
          return res.added;
        });
        for (const id of [...res.addedIds, ...res.skippedIds]) {
          store.logged[id] = dk;
          dirty = true;
        }
      }
    }

    if (dirty) {
      await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.gameLogPath, store);
    }
    if (daysChanged) {
      plugin.pastDayCache?.clear();
      plugin.refresh?.();
    }
    return store;
  } catch (e) {
    console.error("[螺旋日程] 游戏时间记录失败", e);
    return null;
  } finally {
    plugin._gameBusy = false;
  }
}
