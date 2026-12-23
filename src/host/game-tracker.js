import { normPath } from "../core/path-utils.js";
import {
  buildSteamIgnoreMatcher,
  collectUnclosedSteamEntries,
  extractSteamFolderName,
  isWindowsSteamPidMatch,
  normalizeSteamRootInput,
  parseSteamAppManifest,
  parseSteamGameProcessLog,
  parseSteamVdfLibraryPaths,
  parseWindowsProcessInspectOutput,
  parseWindowsRegSteamPath,
  stripWinExtendedPrefix,
} from "../core/game-core.js";

const WIN_PID_VERIFY_TTL_MS = 5 * 60 * 1000;
const regRootsPromiseCache = new WeakMap();
const regRootsValueCache = new WeakMap();
const winPidVerifyCache = new WeakMap();

const steamRootKey = (p, plat = "") => {
  const norm = normPath(stripWinExtendedPrefix(p)).replace(/\/+$/, "");
  return plat === "win32" ? norm.toLowerCase() : norm;
};

function steamVdfPaths(host, root) {
  return [
    host.pathJoin(root, "config", "libraryfolders.vdf"),
    host.pathJoin(root, "steamapps", "libraryfolders.vdf"),
  ];
}

function steamLogPaths(host, root) {
  return [
    host.pathJoin(root, "logs", "gameprocess_log.txt"),
    host.pathJoin(root, "logs", "gameprocess_log.previous.txt"),
  ];
}

function probeRootSync(host, root) {
  const [curLog, prevLog] = steamLogPaths(host, root);
  const vdfPaths = steamVdfPaths(host, root);
  const hasCurLog = host.pathExists(curLog);
  const hasPrevLog = !hasCurLog && host.pathExists(prevLog);
  const hasLog = hasCurLog || hasPrevLog;
  const hasVdf = vdfPaths.some((p) => host.pathExists(p));
  return {
    root,
    hasLog,
    hasVdf,
    logPath: curLog,
    vdfPaths,
  };
}

/**
 * Query Windows Registry for the authoritative Steam installation path (cached per host).
 */
export async function readWindowsSteamRegistryRoots(host) {
  if (!host || host.platform?.() !== "win32" || !host?.capabilities?.hasChildProcess || typeof host.run !== "function") {
    return [];
  }
  if (regRootsPromiseCache.has(host)) return regRootsPromiseCache.get(host);

  const p = (async () => {
    const queries = [
      ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"],
      ["query", "HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam", "/v", "InstallPath"],
      ["query", "HKLM\\SOFTWARE\\Valve\\Steam", "/v", "InstallPath"],
    ];
    const results = await Promise.all(
      queries.map((args) => host.run("reg.exe", args, 3000).catch(() => ({ code: 1, stdout: "" }))),
    );
    const out = [];
    const seen = new Set();
    for (const r of results) {
      if (!r || r.code !== 0 || !r.stdout) continue;
      const parsed = parseWindowsRegSteamPath(r.stdout);
      const key = steamRootKey(parsed, "win32");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(parsed);
    }
    regRootsValueCache.set(host, out);
    return out;
  })();

  regRootsPromiseCache.set(host, p);
  return p;
}

/**
 * Candidate Steam root folders for the active desktop platform.
 */
export function candidateSteamRoots(host, customSteamDir = "", { extraRoots = null } = {}) {
  const plat = host.platform();
  const roots = [];
  const seen = new Set();
  const push = (p) => {
    const val = normalizeSteamRootInput(p);
    const key = steamRootKey(val, plat);
    if (!key || seen.has(key)) return;
    seen.add(key);
    roots.push(val);
  };

  const custom = normalizeSteamRootInput(customSteamDir);
  if (custom) push(host.expandHome(custom));

  const regRoots = Array.isArray(extraRoots) ? extraRoots : (regRootsValueCache.get(host) || []);
  for (const r of regRoots) push(r);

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
    push("C:\\Steam");
    push("C:\\Games\\Steam");
    push("D:\\Steam");
    push("E:\\Steam");
    push("F:\\Steam");
    push("G:\\Steam");
    push("D:\\Program Files (x86)\\Steam");
    push("E:\\Program Files (x86)\\Steam");
    push("D:\\Program Files\\Steam");
    push("E:\\Program Files\\Steam");
    push("D:\\Games\\Steam");
    push("E:\\Games\\Steam");
    push("F:\\Games\\Steam");
    push("D:\\Game\\Steam");
    push("E:\\Game\\Steam");
    push("D:\\Software\\Steam");
    push("E:\\Software\\Steam");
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
 * Synchronously inspect candidate Steam roots, preferring a root with `gameprocess_log.txt`
 * over a VDF-only leftover directory. Explicit `customSteamDir` wins when valid.
 */
export function inspectSteamRoot(host, customSteamDir = "", { extraRoots = null } = {}) {
  const empty = { root: "", hasLog: false, logPath: "", vdfPaths: [] };
  if (!host?.capabilities?.hasFs) return empty;

  const customNorm = normalizeSteamRootInput(customSteamDir);
  if (customNorm) {
    const customInfo = probeRootSync(host, host.expandHome(customNorm));
    if (customInfo.hasLog || customInfo.hasVdf) {
      return {
        root: customInfo.root,
        hasLog: customInfo.hasLog,
        logPath: customInfo.logPath,
        vdfPaths: customInfo.vdfPaths,
      };
    }
  }

  let firstVdfOnly = null;
  for (const root of candidateSteamRoots(host, customSteamDir, { extraRoots })) {
    const info = probeRootSync(host, root);
    if (info.hasLog) {
      return {
        root: info.root,
        hasLog: true,
        logPath: info.logPath,
        vdfPaths: info.vdfPaths,
      };
    }
    if (!firstVdfOnly && info.hasVdf) firstVdfOnly = info;
  }
  if (firstVdfOnly) {
    return {
      root: firstVdfOnly.root,
      hasLog: false,
      logPath: firstVdfOnly.logPath,
      vdfPaths: firstVdfOnly.vdfPaths,
    };
  }
  return empty;
}

/**
 * Discover the best existing Steam root synchronously (using any cached Windows Registry roots).
 */
export function discoverSteamRoot(host, customSteamDir = "") {
  return inspectSteamRoot(host, customSteamDir).root;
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

/**
 * Async Steam root discovery: reads Windows Registry (cached), checks explicit `customSteamDir`
 * first, and picks the candidate with the newest `gameprocess_log.txt` when multiple installs exist.
 */
export async function discoverSteamRootAsync(host, customSteamDir = "") {
  const empty = { root: "", hasLog: false, logPath: "", vdfPaths: [] };
  if (!host?.capabilities?.hasFs) return empty;

  const customNorm = normalizeSteamRootInput(customSteamDir);
  if (customNorm) {
    const customInfo = probeRootSync(host, host.expandHome(customNorm));
    if (customInfo.hasLog || customInfo.hasVdf) {
      return {
        root: customInfo.root,
        hasLog: customInfo.hasLog,
        logPath: customInfo.logPath,
        vdfPaths: customInfo.vdfPaths,
      };
    }
  }

  const regRoots = await readWindowsSteamRegistryRoots(host);
  const logCandidates = [];
  let firstVdfOnly = null;
  for (const root of candidateSteamRoots(host, customSteamDir, { extraRoots: regRoots })) {
    const info = probeRootSync(host, root);
    if (info.hasLog) logCandidates.push(info);
    else if (!firstVdfOnly && info.hasVdf) firstVdfOnly = info;
  }

  if (logCandidates.length === 1) {
    const only = logCandidates[0];
    return { root: only.root, hasLog: true, logPath: only.logPath, vdfPaths: only.vdfPaths };
  }
  if (logCandidates.length > 1) {
    let best = logCandidates[0];
    let bestMtime = -1;
    for (const info of logCandidates) {
      const [curLog, prevLog] = steamLogPaths(host, info.root);
      const [curSig, prevSig] = await Promise.all([safeFileSig(host, curLog), safeFileSig(host, prevLog)]);
      const mtime = Math.max(curSig?.[0] ?? -1, prevSig?.[0] ?? -1);
      if (mtime > bestMtime) {
        bestMtime = mtime;
        best = info;
      }
    }
    return { root: best.root, hasLog: true, logPath: best.logPath, vdfPaths: best.vdfPaths };
  }
  if (firstVdfOnly) {
    return {
      root: firstVdfOnly.root,
      hasLog: false,
      logPath: firstVdfOnly.logPath,
      vdfPaths: firstVdfOnly.vdfPaths,
    };
  }
  return empty;
}

/**
 * Read both `config/libraryfolders.vdf` and `steamapps/libraryfolders.vdf`, plus all
 * `<library>/steamapps/appmanifest_*.acf` files, and return `{ [appId]: gameName }`.
 */
export async function readSteamAppNames(host, steamRoot) {
  const names = {};
  if (!host?.capabilities?.hasFs || !steamRoot) return names;

  const plat = host.platform?.() || "";
  const libs = [steamRoot];
  const seenLibs = new Set([steamRootKey(steamRoot, plat)]);
  for (const vdfPath of steamVdfPaths(host, steamRoot)) {
    try {
      const vdfText = await host.readTextFile(vdfPath);
      for (const p of parseSteamVdfLibraryPaths(vdfText)) {
        const k = steamRootKey(p, plat);
        if (k && !seenLibs.has(k)) {
          seenLibs.add(k);
          libs.push(p);
        }
      }
    } catch { /* missing libraryfolders.vdf */ }
  }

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

async function safeReadOptionalText(host, filePath, existed = false) {
  try {
    return { text: await host.readTextFile(filePath), failed: false };
  } catch (e) {
    if (!existed || e?.code === "ENOENT") return { text: "", failed: false };
    return { text: "", failed: true };
  }
}

async function buildWindowsPidVerifier(host, openEntries, nowMs) {
  const rawAlive = (pid) => (typeof host.isPidAlive === "function" ? host.isPidAlive(pid) : false);
  let cache = winPidVerifyCache.get(host);
  if (!cache) {
    cache = new Map();
    winPidVerifyCache.set(host, cache);
  }

  const keyFor = (pid, meta) => `${pid}:${meta?.addedMs ?? ""}:${meta?.exeName || ""}`;
  const toQuery = [];
  const seenQueryPids = new Set();

  for (const entry of openEntries || []) {
    for (const pm of entry.pids || []) {
      const pid = Number(pm?.pid);
      if (!Number.isInteger(pid) || pid <= 0) continue;
      const k = keyFor(pid, pm);
      if (!rawAlive(pid)) {
        cache.delete(k);
        continue;
      }
      const cached = cache.get(k);
      if (cached && nowMs - cached.checkedAt >= 0 && nowMs - cached.checkedAt < WIN_PID_VERIFY_TTL_MS) {
        continue;
      }
      if (!seenQueryPids.has(pid)) {
        seenQueryPids.add(pid);
        toQuery.push(pid);
      }
    }
  }

  let procMap = null;
  if (toQuery.length && host?.capabilities?.hasChildProcess && typeof host.run === "function") {
    const filter = toQuery.map((pid) => `ProcessId=${pid}`).join(" OR ");
    const psCmd = `[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-CimInstance Win32_Process -Filter '${filter}' -ErrorAction SilentlyContinue | ForEach-Object { $c = if ($_.CreationDate) { ([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds() } else { '' }; "$($_.ProcessId)\`t$c\`t$($_.Name)\`t$($_.ExecutablePath)" }`;
    try {
      const res = await host.run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", psCmd], 4000);
      if (res && res.code === 0) {
        procMap = parseWindowsProcessInspectOutput(res.stdout);
      }
    } catch {
      procMap = null;
    }
  }

  if (procMap) {
    for (const entry of openEntries || []) {
      for (const pm of entry.pids || []) {
        const pid = Number(pm?.pid);
        if (!Number.isInteger(pid) || pid <= 0 || !seenQueryPids.has(pid)) continue;
        const alive = isWindowsSteamPidMatch(procMap.get(pid) || null, {
          addedMs: pm.addedMs,
          exeName: pm.exeName,
        });
        cache.set(keyFor(pid, pm), { alive, checkedAt: nowMs });
      }
    }
  }

  return (pid, meta) => {
    const numPid = Number(pid);
    if (!Number.isInteger(numPid) || numPid <= 0) return false;
    if (!rawAlive(numPid)) return false;
    const cached = cache.get(keyFor(numPid, meta));
    if (cached && nowMs - cached.checkedAt >= 0 && nowMs - cached.checkedAt < WIN_PID_VERIFY_TTL_MS) {
      return cached.alive;
    }
    return true;
  };
}

/**
 * Incrementally read and parse Steam `gameprocess_log.previous.txt` + `gameprocess_log.txt`.
 * Skips re-parsing when no game is active and file mtimes/sizes are unchanged.
 */
export async function readSteamGameLog(host, { steamDir = "", prevCache = null, nowMs = Date.now(), ignoreApps = "" } = {}) {
  const discovered = await discoverSteamRootAsync(host, steamDir);
  const steamRoot = discovered.root;
  if (!steamRoot) {
    return {
      found: false,
      hasLog: false,
      changed: false,
      steamRoot: "",
      logPath: "",
      sessions: [],
      appNames: {},
      hasActive: false,
      cache: null,
    };
  }

  const plat = host.platform?.() || "";
  const [curLogPath, prevLogPath] = steamLogPaths(host, steamRoot);
  const [cfgVdfPath, vdfPath] = steamVdfPaths(host, steamRoot);
  const ignoreStr = String(ignoreApps || "");

  const fileSig = {
    prev: await safeFileSig(host, prevLogPath),
    cur: await safeFileSig(host, curLogPath),
    vdf: await safeFileSig(host, vdfPath),
    cfgVdf: await safeFileSig(host, cfgVdfPath),
  };

  const sameRoot = Boolean(prevCache && steamRootKey(prevCache.root, plat) === steamRootKey(steamRoot, plat));
  if (
    sameRoot
    && !prevCache.hasActive
    && (prevCache.ignoreApps || "") === ignoreStr
    && JSON.stringify(prevCache.fileSig) === JSON.stringify(fileSig)
  ) {
    return {
      found: true,
      hasLog: discovered.hasLog,
      changed: false,
      steamRoot,
      logPath: curLogPath,
      sessions: null,
      appNames: prevCache.appNames || {},
      hasActive: false,
      cache: prevCache,
    };
  }

  const needNames = !sameRoot
    || !prevCache?.appNames
    || JSON.stringify(prevCache.fileSig?.vdf) !== JSON.stringify(fileSig.vdf)
    || JSON.stringify(prevCache.fileSig?.cfgVdf) !== JSON.stringify(fileSig.cfgVdf);
  let appNames = needNames
    ? { ...(sameRoot && prevCache?.appNames ? prevCache.appNames : {}), ...(await readSteamAppNames(host, steamRoot)) }
    : { ...prevCache.appNames };

  const [prevRead, curRead] = await Promise.all([
    safeReadOptionalText(host, prevLogPath, Boolean(fileSig.prev)),
    safeReadOptionalText(host, curLogPath, Boolean(fileSig.cur)),
  ]);
  if (prevRead.failed || curRead.failed) {
    return {
      found: true,
      hasLog: discovered.hasLog,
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
  let isPidAliveFn = typeof host.isPidAlive === "function" ? (pid) => host.isPidAlive(pid) : null;
  if (plat === "win32") {
    const isIgnored = buildSteamIgnoreMatcher(ignoreStr);
    const openEntries = collectUnclosedSteamEntries(combined).filter(
      (entry) => !isIgnored(entry.appId, appNames[entry.appId] || "", extractSteamFolderName(entry.exePath)),
    );
    if (openEntries.length) {
      isPidAliveFn = await buildWindowsPidVerifier(host, openEntries, nowMs);
    }
  }

  const parseOpts = (names) => ({
    appNames: names,
    nowMs,
    bootMs,
    isPidAlive: isPidAliveFn,
    ignoreApps: ignoreStr,
  });
  let sessions = parseSteamGameProcessLog(combined, parseOpts(appNames));

  let missingSet = new Set(sameRoot && !needNames ? (prevCache?.missingAppIds || []) : []);
  if (!needNames) {
    const uncachedIds = [...new Set(
      sessions.map((s) => s.appId).filter((id) => id && !appNames[id] && !missingSet.has(id)),
    )];
    if (uncachedIds.length) {
      const freshNames = await readSteamAppNames(host, steamRoot);
      appNames = { ...appNames, ...freshNames };
      sessions = parseSteamGameProcessLog(combined, parseOpts(appNames));
      for (const id of uncachedIds) {
        if (!appNames[id]) missingSet.add(id);
      }
    }
  } else {
    missingSet = new Set(sessions.map((s) => s.appId).filter((id) => id && !appNames[id]));
  }

  const hasActive = sessions.some((s) => s.active);
  const cache = {
    root: steamRoot,
    hasLog: discovered.hasLog,
    fileSig,
    appNames,
    missingAppIds: [...missingSet].sort(),
    ignoreApps: ignoreStr,
    hasActive,
  };

  return {
    found: true,
    hasLog: discovered.hasLog,
    changed: true,
    steamRoot,
    logPath: curLogPath,
    sessions,
    appNames,
    hasActive,
    cache,
  };
}
