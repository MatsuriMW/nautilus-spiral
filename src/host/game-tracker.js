import { normPath, stripOuterQuotes } from "../core/path-utils.js";
import {
  parseSteamAppManifest,
  parseSteamGameProcessLog,
  parseSteamVdfLibraryPaths,
} from "../core/game-core.js";

/**
 * Candidate Steam root folders for the active desktop platform.
 */
export function candidateSteamRoots(host, customSteamDir = "") {
  const plat = host.platform();
  const rootKey = (p) => {
    const norm = normPath(p).replace(/\/+$/, "");
    return plat === "win32" ? norm.toLowerCase() : norm;
  };
  const roots = [];
  const seen = new Set();
  const push = (p) => {
    const val = stripOuterQuotes(p);
    const key = rootKey(val);
    if (!key || seen.has(key)) return;
    seen.add(key);
    roots.push(val);
  };

  const custom = stripOuterQuotes(customSteamDir);
  if (custom) push(host.expandHome(custom));

  const home = host.homedir();
  if (plat === "darwin") {
    if (home) push(host.pathJoin(home, "Library", "Application Support", "Steam"));
  } else if (plat === "win32") {
    const pf86 = host.env("ProgramFiles(x86)");
    const pf = host.env("ProgramFiles");
    if (pf86) push(host.pathJoin(pf86, "Steam"));
    if (pf) push(host.pathJoin(pf, "Steam"));
    push("C:\\Program Files (x86)\\Steam");
    push("C:\\Program Files\\Steam");
    push("D:\\Steam");
    push("E:\\Steam");
    push("F:\\Steam");
    push("G:\\Steam");
    push("D:\\Program Files (x86)\\Steam");
    push("E:\\Program Files (x86)\\Steam");
    push("D:\\Games\\Steam");
    push("E:\\Games\\Steam");
  } else {
    if (home) {
      push(host.pathJoin(home, ".local", "share", "Steam"));
      push(host.pathJoin(home, ".steam", "steam"));
      push(host.pathJoin(home, ".var", "app", "com.valvesoftware.Steam", ".local", "share", "Steam"));
    }
  }
  return roots;
}

/**
 * Discover the first existing Steam root containing `logs/gameprocess_log.txt`
 * or `steamapps/libraryfolders.vdf`.
 */
export function discoverSteamRoot(host, customSteamDir = "") {
  if (!host?.capabilities?.hasFs) return "";
  for (const root of candidateSteamRoots(host, customSteamDir)) {
    const logFile = host.pathJoin(root, "logs", "gameprocess_log.txt");
    const vdfFile = host.pathJoin(root, "steamapps", "libraryfolders.vdf");
    if (host.pathExists(logFile) || host.pathExists(vdfFile)) return root;
  }
  return "";
}

/**
 * Read `libraryfolders.vdf` + all `<library>/steamapps/appmanifest_*.acf` files
 * and return `{ [appId]: gameName }`.
 */
export async function readSteamAppNames(host, steamRoot) {
  const names = {};
  if (!host?.capabilities?.hasFs || !steamRoot) return names;

  const plat = host.platform?.() || "";
  const libKey = (p) => {
    const norm = normPath(p).replace(/\/+$/, "");
    return plat === "win32" ? norm.toLowerCase() : norm;
  };
  const libs = [steamRoot];
  const seenLibs = new Set([libKey(steamRoot)]);
  const vdfPath = host.pathJoin(steamRoot, "steamapps", "libraryfolders.vdf");
  try {
    const vdfText = await host.readTextFile(vdfPath);
    for (const p of parseSteamVdfLibraryPaths(vdfText)) {
      const k = libKey(p);
      if (k && !seenLibs.has(k)) {
        seenLibs.add(k);
        libs.push(p);
      }
    }
  } catch { /* missing libraryfolders.vdf */ }

  for (const lib of libs) {
    const appsDir = host.pathJoin(lib, "steamapps");
    let entries = [];
    try {
      entries = await host.readdir(appsDir);
    } catch {
      continue;
    }
    for (const ent of entries) {
      const fname = typeof ent === "string" ? ent : ent?.name;
      if (!fname || !/^appmanifest_\d+\.acf$/i.test(fname)) continue;
      try {
        const acfText = await host.readTextFile(host.pathJoin(appsDir, fname));
        const parsed = parseSteamAppManifest(acfText);
        if (parsed && parsed.appId && parsed.name) {
          names[parsed.appId] = parsed.name;
        }
      } catch { /* ignore unreadable manifest */ }
    }
  }
  return names;
}

async function safeFileSig(host, filePath) {
  try {
    const st = await host.stat(filePath);
    if (!st) return null;
    return [Math.round(st.mtimeMs || 0), Number(st.size || 0)];
  } catch {
    return null;
  }
}

async function safeReadOptionalText(host, filePath, existed = false) {
  try {
    return { text: await host.readTextFile(filePath), failed: false };
  } catch (e) {
    if (!existed || e?.code === "ENOENT") return { text: "", failed: false };
    return { text: "", failed: true };
  }
}

/**
 * Incrementally read and parse Steam `gameprocess_log.previous.txt` + `gameprocess_log.txt`.
 * Skips re-parsing when no game is active and file mtimes/sizes are unchanged.
 */
export async function readSteamGameLog(host, { steamDir = "", prevCache = null, nowMs = Date.now() } = {}) {
  const steamRoot = discoverSteamRoot(host, steamDir);
  if (!steamRoot) {
    return {
      found: false,
      changed: false,
      steamRoot: "",
      logPath: "",
      sessions: [],
      appNames: {},
      hasActive: false,
      cache: null,
    };
  }

  const prevLogPath = host.pathJoin(steamRoot, "logs", "gameprocess_log.previous.txt");
  const curLogPath = host.pathJoin(steamRoot, "logs", "gameprocess_log.txt");
  const vdfPath = host.pathJoin(steamRoot, "steamapps", "libraryfolders.vdf");

  const fileSig = {
    prev: await safeFileSig(host, prevLogPath),
    cur: await safeFileSig(host, curLogPath),
    vdf: await safeFileSig(host, vdfPath),
  };

  if (
    prevCache
    && prevCache.root === steamRoot
    && !prevCache.hasActive
    && JSON.stringify(prevCache.fileSig) === JSON.stringify(fileSig)
  ) {
    return {
      found: true,
      changed: false,
      steamRoot,
      logPath: curLogPath,
      sessions: null,
      appNames: prevCache.appNames || {},
      hasActive: false,
      cache: prevCache,
    };
  }

  const needNames = !prevCache?.appNames
    || prevCache.root !== steamRoot
    || JSON.stringify(prevCache.fileSig?.vdf) !== JSON.stringify(fileSig.vdf);
  const appNames = needNames ? await readSteamAppNames(host, steamRoot) : prevCache.appNames;

  const [prevRead, curRead] = await Promise.all([
    safeReadOptionalText(host, prevLogPath, Boolean(fileSig.prev)),
    safeReadOptionalText(host, curLogPath, Boolean(fileSig.cur)),
  ]);
  if (prevRead.failed || curRead.failed) {
    return {
      found: true,
      changed: false,
      readError: true,
      steamRoot,
      logPath: curLogPath,
      sessions: null,
      appNames,
      hasActive: Boolean(prevCache?.hasActive),
      cache: prevCache,
    };
  }
  const combined = prevRead.text && curRead.text
    ? `${prevRead.text}\n${curRead.text}`
    : (prevRead.text || curRead.text);
  const bootMs = typeof host.systemBootTimeMs === "function" ? host.systemBootTimeMs(nowMs) : null;
  const sessions = parseSteamGameProcessLog(combined, {
    appNames,
    nowMs,
    bootMs,
    isPidAlive: typeof host.isPidAlive === "function" ? (pid) => host.isPidAlive(pid) : null,
  });

  const hasActive = sessions.some((s) => s.active);
  const cache = {
    root: steamRoot,
    fileSig,
    appNames,
    hasActive,
  };

  return {
    found: true,
    changed: true,
    steamRoot,
    logPath: curLogPath,
    sessions,
    appNames,
    hasActive,
    cache,
  };
}
