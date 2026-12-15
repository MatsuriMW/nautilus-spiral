import { isAbsPath, normPath, pathBase, splitList } from "../core/path-utils.js";
import { splitLines } from "../core/tokens.js";

export { isAbsPath, normPath, pathBase, splitList };

export function hostManagesPluginUpdates(app) {
  return app?.hostBridge?.managesPluginUpdates === true;
}

export function setHostTimeout(fn, ms) {
  return typeof window !== "undefined" && typeof window.setTimeout === "function"
    ? window.setTimeout(fn, ms)
    : setTimeout(fn, ms);
}

export function clearHostTimeout(id) {
  return typeof window !== "undefined" && typeof window.clearTimeout === "function"
    ? window.clearTimeout(id)
    : clearTimeout(id);
}

export function resolvePlatformName(
  platform = null,
  fallback = typeof process !== "undefined" ? process.platform : "web",
) {
  if (platform?.isAndroidApp) return "android";
  if (platform?.isIosApp) return "ios";
  if (platform?.isWin) return "win32";
  if (platform?.isMacOS) return "darwin";
  if (platform?.isLinux) return "linux";
  if (platform && platform.isMacOS === false && fallback === "darwin") return "linux";
  return fallback;
}

/**
 * Inspect host runtime environment and expose explicit capability flags so callers
 * can cleanly gate macOS/desktop-only features and degrade safely on mobile/web.
 */
export function createHostCapabilities({
  platform = null,
  nodeRequire = null,
  env = null,
  osModule = null,
  electronShell = null,
  platformStr = null,
} = {}) {
  const plat = platformStr || resolvePlatformName(platform);
  const desktop = Boolean(platform?.isDesktopApp && !platform?.isMobile);
  const macOS = !!(platform?.isMacOS || (!platform && plat === "darwin"));
  const windows = !!(platform?.isWin || plat === "win32");
  const hasNode = Boolean(nodeRequire);
  const hasFs = Boolean(nodeRequire && (() => { try { return !!nodeRequire("fs"); } catch { return false; } })());
  const hasChildProcess = Boolean(nodeRequire && (() => { try { return !!nodeRequire("child_process"); } catch { return false; } })());
  const hasHttp = Boolean(nodeRequire && (() => { try { return !!nodeRequire("http"); } catch { return false; } })());
  const hasCrypto = Boolean(nodeRequire && (() => { try { return !!nodeRequire("crypto"); } catch { return false; } })());
  const hasZlib = Boolean(nodeRequire && (() => { try { return !!nodeRequire("zlib"); } catch { return false; } })());
  const hasElectronShell = Boolean(electronShell && typeof electronShell.openExternal === "function");

  return Object.freeze({
    platform: plat,
    desktop,
    macDesktop: desktop && macOS,
    windows,
    mobile: !desktop,
    hasNode,
    hasFs,
    hasChildProcess,
    hasHttp,
    hasCrypto,
    hasZlib,
    hasElectronShell,
    macCalendar: desktop && macOS && hasChildProcess && hasFs,
    gameTracking: desktop && hasChildProcess && (macOS || windows),
    terminalLaunch: desktop && hasChildProcess && (macOS || windows),
    dshPortDiscovery: desktop && hasChildProcess && (macOS || windows || plat === "linux"),
    widgets: desktop && hasFs,
    localAiScan: desktop && hasFs,
    localAudioFile: desktop && hasChildProcess && hasFs && (macOS || windows),
    googleOAuthLoopback: desktop && hasHttp && hasCrypto,
    homedir: String(osModule?.homedir?.() || env?.HOME || env?.USERPROFILE || ""),
  });
}

function trimWinTrailingSlash(raw) {
  const s = String(raw || "").trim().replace(/\//g, "\\");
  if (!s || /^[A-Za-z]:\\$/.test(s)) return s;
  return s.replace(/\\+$/, "");
}

export function quoteShellPath(p, platformStr = typeof process !== "undefined" ? process.platform : "darwin") {
  if (platformStr === "win32") return `"${trimWinTrailingSlash(String(p ?? "").replace(/"/g, ""))}"`;
  return `'${String(p).replace(/'/g, `'\\''`)}'`;
}

export function buildTerminalResumeCommand(
  agent,
  sid,
  cwd = "",
  platformStr = typeof process !== "undefined" ? process.platform : "darwin",
) {
  const resumeCmd = agent === "codex" ? `codex resume ${sid}` : `claude --resume ${sid}`;
  if (!cwd) return resumeCmd;
  const cdCmd = platformStr === "win32"
    ? `cd /d ${quoteShellPath(cwd, "win32")}`
    : `cd ${quoteShellPath(cwd, platformStr)}`;
  return `${cdCmd} && ${resumeCmd}`;
}

export function buildWindowsTerminalArgs(cmd, cwd = "") {
  const cleanCwd = trimWinTrailingSlash(cwd);
  let runCmd = String(cmd || "").trim();
  if (cleanCwd) runCmd = runCmd.replace(/^cd\s+\/d\s+"[^"]*"\s*&&\s*/i, "");
  const wtArgs = cleanCwd ? ["-d", cleanCwd, "cmd", "/k", runCmd] : ["cmd", "/k", runCmd];
  const cmdArgs = cleanCwd ? ["/c", "start", "", "/D", cleanCwd, "cmd", "/k", runCmd] : ["/c", "start", "", "cmd", "/k", runCmd];
  return { wtArgs, cmdArgs };
}

export function needsWindowsFullProcessPaths(gameProcs) {
  return splitList(gameProcs).some((kw) => /[\\/]/.test(kw) || /[^\x20-\x7e]/.test(kw));
}

export function parseWindowsTasklistCsv(stdout) {
  const out = [];
  for (const raw of splitLines(stdout)) {
    const line = raw.trim();
    if (!line.startsWith('"')) continue;
    const endQuote = line.indexOf('","');
    const col = endQuote > 0 ? line.slice(1, endQuote) : (/^"((?:[^"]|"")*)"/.exec(line)?.[1] || "");
    const name = col.replace(/""/g, '"').trim();
    if (name && !/^Image Name$/i.test(name)) out.push(name);
  }
  return out;
}

export function matchGameProcesses(procLines, gameProcs) {
  const names = new Set();
  const terms = splitList(gameProcs);
  if (!terms.length) return names;
  const normalizedProcs = (procLines || []).map((p) => ({
    raw: String(p || ""),
    low: normPath(p).toLowerCase(),
  }));
  for (const term of terms) {
    const lowTerm = normPath(term).toLowerCase();
    for (const { raw, low } of normalizedProcs) {
      if (!low.includes(lowTerm)) continue;
      const steam = /steamapps[\\/]common[\\/]([^\\/]+)/i.exec(raw);
      names.add(steam ? steam[1] : term);
    }
  }
  return names;
}

export function parseDshPortLines(stdout, platformStr = "darwin") {
  const ports = [];
  for (const line of splitLines(stdout)) {
    if (platformStr === "win32") {
      const m = /^\s*(\d{2,5})\s*$/.exec(line);
      const p = m ? +m[1] : 0;
      if (p >= 1 && p <= 65535 && !ports.includes(p)) ports.push(p);
      continue;
    }
    if (!/^DeepSeek\s/.test(line) || !/\(LISTEN\)/.test(line)) continue;
    const m = /:(\d+)\s+\(LISTEN\)/.exec(line);
    const p = m ? +m[1] : 0;
    if (p >= 1 && p <= 65535 && !ports.includes(p)) ports.push(p);
  }
  return ports;
}

export function expandHomeWith(p, home) {
  return home ? String(p || "").replace(/^~(?=[\\/]|$)/, home) : String(p || "");
}

export function resolveAppCacheDir({ pathMod, home, platformStr = typeof process !== "undefined" ? process.platform : "darwin", env = typeof process !== "undefined" ? process.env : {} }) {
  if (!pathMod) return "";
  if (platformStr === "win32") {
    const base = env?.LOCALAPPDATA || (home ? pathMod.join(home, "AppData", "Local") : "");
    return base ? pathMod.join(base, "nautilus-spiral", "cache") : "";
  }
  if (!home) return "";
  if (platformStr === "darwin") return pathMod.join(home, "Library/Caches/nautilus-spiral");
  return pathMod.join(env?.XDG_CACHE_HOME || pathMod.join(home, ".cache"), "nautilus-spiral");
}

export function resolveAppDataDir({ pathMod, home, platformStr = typeof process !== "undefined" ? process.platform : "darwin", env = typeof process !== "undefined" ? process.env : {} }) {
  if (!pathMod) return "";
  if (platformStr === "win32") {
    const base = env?.APPDATA || (home ? pathMod.join(home, "AppData", "Roaming") : "");
    return base ? pathMod.join(base, "Nautilus Spiral") : "";
  }
  if (!home) return "";
  if (platformStr === "darwin") return pathMod.join(home, "Library/Application Support/Nautilus Spiral");
  return pathMod.join(env?.XDG_DATA_HOME || pathMod.join(home, ".local", "share"), "nautilus-spiral");
}
