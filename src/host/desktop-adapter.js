import * as OB from "obsidian";
import { splitList, stripOuterQuotes } from "../core/path-utils.js";
import { hasSecretStorage as hasSecretStorageApi, supportsEncryptedSecretStore } from "../core/secret-store.js";
import { splitLines } from "../core/tokens.js";
import { WIDGETS_JSON_SCHEMA } from "../protocol/contracts.js";
import {
  buildWindowsTerminalArgs,
  createHostCapabilities,
  expandHomeWith,
  isAbsPath,
  matchGameProcesses,
  needsWindowsFullProcessPaths,
  normPath,
  parseDshPortLines,
  parseWindowsTasklistCsv,
  pathBase,
  quoteShellPath,
  resolveAppCacheDir,
  resolveAppDataDir,
  resolvePlatformName,
} from "./capabilities.js";

const isNodeBuiltinId = (id) => {
  const s = String(id || "");
  return s.startsWith("node:") || [
    "fs", "path", "os", "child_process", "http", "https", "crypto", "zlib", "electron",
  ].includes(s);
};

const safeNode = (id) => {
  if (!isDesktop() && isNodeBuiltinId(id)) return null;
  try {
    return typeof require === "function" ? require(id) : null;
  } catch {
    return null;
  }
};

export const isDesktop = () => Boolean(OB.Platform?.isDesktopApp && !OB.Platform?.isMobile);
export const isPhoneHost = (host = defaultHost) => {
  const p = host?._platform || OB.Platform;
  return Boolean(p?.isPhone && !p?.isTablet && !(p?.isDesktopApp && !p?.isMobile));
};
export const hasSecretStorage = (app) => hasSecretStorageApi(app?.secretStorage);
export const hasEncryptedSecretStore = (app) => supportsEncryptedSecretStore(app?.secretStorage, OB.apiVersion);
export const isMacDesktop = () => Boolean(OB.Platform?.isMacOS && OB.Platform?.isDesktopApp && !OB.Platform?.isMobile);

export const homedir = () => safeNode("os")?.homedir?.() || "";
export const expandHome = (p) => expandHomeWith(p, homedir());
export const appCacheDir = () => {
  const path = safeNode("path"), home = homedir();
  return resolveAppCacheDir({ pathMod: path, home });
};
export const appDataDir = () => {
  const path = safeNode("path"), home = homedir();
  return resolveAppDataDir({ pathMod: path, home });
};

export { isAbsPath, normPath, pathBase, quoteShellPath, safeNode };

const asAppleScriptStr = (x) => `"${String(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;

export function run(cmd, args, timeout = 20000, opts = {}) {
  const cp = safeNode("child_process");
  if (!cp) return Promise.resolve({ code: 1, stdout: "", stderr: "unavailable" });
  return new Promise((res) => cp.execFile(cmd, args, { timeout, maxBuffer: 16e6, windowsHide: true, ...opts },
    (e, stdout, stderr) => res({ code: e ? (e.code ?? 1) : 0, stdout: String(stdout || ""), stderr: String(stderr || (e && e.message) || "") })));
}

export function openExternalUrl(url, onError) {
  const target = String(url || "").trim();
  if (!target) return;
  try {
    const el = safeNode("electron");
    if (el?.shell && typeof el.shell.openExternal === "function") {
      Promise.resolve(el.shell.openExternal(target)).catch((e) => onError?.(e));
      return;
    }
  } catch { /* non-Electron environment */ }
  if (isMacDesktop()) {
    run("/usr/bin/open", [target]).then((r) => { if (r.code !== 0) onError?.(new Error(r.stderr || `exit ${r.code}`)); });
    return;
  }
  try { window.open?.(target, "_blank", "noopener"); } catch (e) { onError?.(e); }
}

export function openInMacTerminal(cmd) {
  if (!isMacDesktop()) return false;
  run("/usr/bin/osascript", ["-e", `tell application "Terminal"\nactivate\ndo script ${asAppleScriptStr(cmd)}\nend tell`]);
  return true;
}

export function openInTerminal(cmd, cwd = "") {
  return defaultHost.openInTerminal(cmd, cwd);
}

/**
 * Cross-platform HostAdapter abstracting filesystem, OS processes, external URLs,
 * local audio, native Swift helper compilation, HTTP, and vault plugin storage.
 */
export class HostAdapter {
  constructor({ platform = OB.Platform, nodeRequire = typeof require === "function" ? require : null, platformStr = null, urlScheme = "" } = {}) {
    this._require = nodeRequire;
    this._platform = platform;
    this._explicitPlatformStr = platformStr || null;
    this._platformStr = this._explicitPlatformStr || resolvePlatformName(platform);
    this._urlScheme = String(urlScheme || "").trim();
    this.capabilities = createHostCapabilities({
      platform,
      platformStr: this._platformStr,
      nodeRequire: (id) => this.safeNode(id),
      env: typeof process !== "undefined" ? process.env : null,
      osModule: this.safeNode("os"),
      electronShell: this.safeNode("electron")?.shell,
    });
    this._swiftBins = new Map();
    this._signedApps = new Map();
  }

  safeNode(id) {
    if (!this._require || (!this.isDesktop() && isNodeBuiltinId(id))) return null;
    try { return this._require(id); } catch { return null; }
  }

  isDesktop() { return Boolean(this._platform?.isDesktopApp && !this._platform?.isMobile); }
  isMacDesktop() { return Boolean(this._platform?.isMacOS && this._platform?.isDesktopApp && !this._platform?.isMobile); }
  env(name, fallback = "") { return (typeof process !== "undefined" && process.env?.[name]) || fallback; }
  platform() { return this._explicitPlatformStr || resolvePlatformName(this._platform); }
  homedir() { return this.safeNode("os")?.homedir?.() || this.capabilities.homedir || ""; }
  expandHome(p) { return expandHomeWith(p, this.homedir()); }
  quoteShellPath(p) { return quoteShellPath(p, this.platform()); }

  isPidAlive(pid) {
    if (!Number.isInteger(pid) || pid <= 0 || typeof process === "undefined" || typeof process.kill !== "function") return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      return e?.code === "EPERM" || e?.code === "EACCES";
    }
  }

  systemBootTimeMs(nowMs = Date.now()) {
    const os = this.safeNode("os");
    if (!os || typeof os.uptime !== "function") return null;
    const up = os.uptime();
    return Number.isFinite(up) && up >= 0 ? nowMs - Math.floor(up * 1000) : null;
  }

  pathJoin(...parts) {
    const p = this.safeNode("path");
    if (p) return p.join(...parts);
    return parts.filter(Boolean).join("/").replace(/\/+/g, "/");
  }
  pathDirname(p) {
    const mod = this.safeNode("path");
    if (mod) return mod.dirname(p);
    const n = normPath(p).replace(/\/+$/, "");
    const idx = n.lastIndexOf("/");
    return idx >= 0 ? n.slice(0, idx) || "/" : ".";
  }
  pathBasename(p, ext = "") {
    const mod = this.safeNode("path");
    if (mod) return mod.basename(p, ext);
    const base = pathBase(p);
    return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
  }

  appCacheDir() {
    return resolveAppCacheDir({
      pathMod: this.safeNode("path"),
      home: this.homedir(),
      platformStr: this.platform(),
      env: typeof process !== "undefined" ? process.env : {},
    });
  }

  appDataDir() {
    return resolveAppDataDir({
      pathMod: this.safeNode("path"),
      home: this.homedir(),
      platformStr: this.platform(),
      env: typeof process !== "undefined" ? process.env : {},
    });
  }

  pathExists(p) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return false;
    try { return fs.existsSync(p); } catch { return false; }
  }

  async stat(p) {
    const fs = this.safeNode("fs");
    if (!fs) return null;
    return fs.promises.stat(p);
  }

  async readdir(p, opts) {
    const fs = this.safeNode("fs");
    if (!fs) return [];
    return fs.promises.readdir(p, opts);
  }

  async mkdirp(p) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return;
    await fs.promises.mkdir(p, { recursive: true });
  }

  async readFileBuffer(p) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    return fs.promises.readFile(p);
  }

  async readTextFile(p) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    return fs.promises.readFile(p, "utf8");
  }

  async writeTextFile(p, content) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    await this.mkdirp(this.pathDirname(p));
    await fs.promises.writeFile(p, content, "utf8");
  }

  async readFileTailBuffer(p, startOffset, length) {
    const fs = this.safeNode("fs");
    if (!fs) return typeof Buffer !== "undefined" ? Buffer.alloc(0) : new Uint8Array(0);
    const fh = await fs.promises.open(p, "r");
    try {
      const buf = Buffer.alloc(length);
      await fh.read(buf, 0, length, startOffset);
      return buf;
    } finally {
      await fh.close();
    }
  }

  async unlink(p) {
    const fs = this.safeNode("fs");
    if (!fs) return;
    try { await fs.promises.unlink(p); } catch { /* ignore */ }
  }

  async readJsonFile(p, fallback = null) {
    try {
      const txt = await this.readTextFile(p);
      return JSON.parse(txt);
    } catch {
      return fallback;
    }
  }

  async _renameAtomic(fs, tmp, p) {
    const retryable = (e) => this.platform() === "win32" && (e?.code === "EPERM" || e?.code === "EBUSY" || e?.code === "EACCES");
    for (let i = 0; ; i++) {
      try { await fs.promises.rename(tmp, p); return; }
      catch (e) { if (!retryable(e) || i >= 4) throw e; await new Promise((r) => setTimeout(r, 25 * (i + 1))); }
    }
  }

  _renameAtomicSync(fs, tmp, p) {
    try { fs.renameSync(tmp, p); }
    catch (e) {
      if (this.platform() !== "win32" || (e?.code !== "EPERM" && e?.code !== "EBUSY" && e?.code !== "EACCES")) throw e;
      try { fs.unlinkSync(p); } catch { /* ignore */ }
      fs.renameSync(tmp, p);
    }
  }

  _uniqueTmpPath(p) {
    return `${p}.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 8)}.tmp`;
  }

  async writeJsonFileAtomic(p, data, opts = {}) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return false;
    const tmp = this._uniqueTmpPath(p);
    await this.mkdirp(this.pathDirname(p));
    const writeOpts = opts?.mode ? { encoding: "utf8", mode: opts.mode } : "utf8";
    try {
      await fs.promises.writeFile(tmp, typeof data === "string" ? data : JSON.stringify(data), writeOpts);
      await this._renameAtomic(fs, tmp, p);
      return true;
    } catch (e) {
      try { await fs.promises.unlink(tmp); } catch { /* ignore */ }
      throw e;
    }
  }

  async readGzipJson(p) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return null;
    const raw = await fs.promises.readFile(p);
    const buf = await new Promise((res, rej) => zlib.gunzip(raw, (e, out) => (e ? rej(e) : res(out))));
    return JSON.parse(buf.toString("utf8"));
  }

  writeGzipJsonAtomicSync(p, payloadStr) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return false;
    const tmp = this._uniqueTmpPath(p);
    fs.mkdirSync(this.pathDirname(p), { recursive: true });
    try {
      fs.writeFileSync(tmp, zlib.gzipSync(payloadStr));
      this._renameAtomicSync(fs, tmp, p);
      return true;
    } catch (e) {
      try { fs.unlinkSync(tmp); } catch { /* ignore */ }
      throw e;
    }
  }

  async writeGzipJsonAtomic(p, payloadStr) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return false;
    const tmp = this._uniqueTmpPath(p);
    await fs.promises.mkdir(this.pathDirname(p), { recursive: true });
    try {
      const gz = await new Promise((res, rej) => zlib.gzip(payloadStr, (e, out) => (e ? rej(e) : res(out))));
      await fs.promises.writeFile(tmp, gz);
      await this._renameAtomic(fs, tmp, p);
      return true;
    } catch (e) {
      try { await fs.promises.unlink(tmp); } catch { /* ignore */ }
      throw e;
    }
  }

  async readVaultJson(vaultAdapter, filePath, fallback = null) {
    if (!vaultAdapter) return fallback;
    try {
      return JSON.parse(await vaultAdapter.read(filePath));
    } catch {
      return fallback;
    }
  }

  async writeVaultJson(vaultAdapter, filePath, data) {
    if (!vaultAdapter || !filePath) return false;
    await vaultAdapter.write(filePath, typeof data === "string" ? data : JSON.stringify(data));
    return true;
  }

  watchDirectory(dir, onChange, onError = null) {
    const fs = this.safeNode("fs");
    if (!fs || !this.capabilities.hasFs || !dir || !this.pathExists(dir)) return null;
    try {
      let closed = false;
      const watcher = fs.watch(dir, { persistent: false }, (eventType, filename) => {
        if (closed) return;
        try {
          onChange?.(eventType, filename ? String(filename) : "");
        } catch { /* ignore listener errors */ }
      });
      const close = () => {
        if (closed) return;
        closed = true;
        try { watcher.close(); } catch { /* ignore */ }
      };
      watcher.on?.("error", (err) => {
        if (closed) return;
        close();
        try { onError?.(err); } catch { /* ignore listener errors */ }
      });
      return close;
    } catch {
      return null;
    }
  }

  run(cmd, args, timeout = 20000, opts = {}) {
    const cp = this.safeNode("child_process");
    if (!cp) return Promise.resolve({ code: 1, stdout: "", stderr: "unavailable" });
    return new Promise((res) => cp.execFile(cmd, args, { timeout, maxBuffer: 16e6, windowsHide: true, ...opts },
      (e, stdout, stderr) => res({ code: e ? (e.code ?? 1) : 0, stdout: String(stdout || ""), stderr: String(stderr || (e && e.message) || "") })));
  }

  openExternalUrl(url, onError) {
    const target = String(url || "").trim();
    if (!target) return;
    const shell = this.safeNode("electron")?.shell;
    if (shell && typeof shell.openExternal === "function") {
      Promise.resolve(shell.openExternal(target)).catch((e) => onError?.(e));
      return;
    }
    if (this.isMacDesktop()) {
      this.run("/usr/bin/open", [target]).then((r) => { if (r.code !== 0) onError?.(new Error(r.stderr || `exit ${r.code}`)); });
      return;
    }
    try { window.open?.(target, "_blank", "noopener"); } catch (e) { onError?.(e); }
  }

  openUrlScheme(fallback = WIDGETS_JSON_SCHEMA.urlScheme) {
    return this._urlScheme || fallback;
  }

  async writeClipboard(text) {
    const value = String(text ?? "");
    try {
      const clipboard = this.safeNode("electron")?.clipboard;
      if (clipboard && typeof clipboard.writeText === "function") {
        clipboard.writeText(value);
        return true;
      }
    } catch { /* fallback to browser clipboard */ }
    try {
      if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch { /* unavailable */ }
    return false;
  }

  async writeClipboardImage(pngBytes) {
    const bytes = ArrayBuffer.isView(pngBytes)
      ? new Uint8Array(pngBytes.buffer, pngBytes.byteOffset, pngBytes.byteLength)
      : (pngBytes instanceof ArrayBuffer || Object.prototype.toString.call(pngBytes) === "[object ArrayBuffer]"
        ? new Uint8Array(pngBytes)
        : null);
    if (!bytes || !bytes.byteLength) return false;
    try {
      const el = this.safeNode("electron");
      if (el?.clipboard?.writeImage && el?.nativeImage?.createFromBuffer && typeof Buffer !== "undefined") {
        const img = el.nativeImage.createFromBuffer(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
        if (img && !img.isEmpty?.()) {
          el.clipboard.writeImage(img);
          return true;
        }
      }
    } catch { /* fallback to browser clipboard */ }
    try {
      const ClipboardItemCtor = typeof window !== "undefined" ? window.ClipboardItem : null;
      if (typeof navigator !== "undefined" && navigator?.clipboard?.write && ClipboardItemCtor && typeof Blob === "function") {
        await navigator.clipboard.write([new ClipboardItemCtor({ "image/png": new Blob([bytes], { type: "image/png" }) })]);
        return true;
      }
    } catch { /* unavailable */ }
    return false;
  }

  openInMacTerminal(cmd) {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/osascript", ["-e", `tell application "Terminal"\nactivate\ndo script ${asAppleScriptStr(cmd)}\nend tell`]);
    return true;
  }

  openInTerminal(cmd, cwd = "") {
    if (this.isMacDesktop()) return this.openInMacTerminal(cmd);
    if (this.capabilities.windows && this.capabilities.terminalLaunch) {
      const cp = this.safeNode("child_process");
      if (!cp || typeof cp.spawn !== "function") return false;
      const { wtArgs, cmdArgs } = buildWindowsTerminalArgs(cmd, cwd);
      const child = cp.spawn("wt.exe", wtArgs, { detached: true, stdio: "ignore", windowsHide: false });
      child.on("error", () => {
        const fb = cp.spawn("cmd.exe", cmdArgs, { detached: true, stdio: "ignore", windowsHide: false });
        fb.on("error", () => {});
        fb.unref?.();
      });
      child.unref?.();
      return true;
    }
    return false;
  }

  openAppleCalendarApp() {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/open", ["-b", "com.apple.iCal"]);
    return true;
  }

  activateObsidianApp() {
    if (this.isMacDesktop()) {
      this.run("/usr/bin/open", ["-a", "Obsidian"]);
      return true;
    }
    if (this.isDesktop() && typeof window !== "undefined" && typeof window.focus === "function") {
      window.focus();
      return true;
    }
    return false;
  }

  triggerWidgetReload() {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/open", ["-g", "nautilus-widgets://reload"]);
    return true;
  }

  playMacSound(soundSetting) {
    if (!this.isMacDesktop()) return false;
    const s = String(soundSetting || "").trim();
    if (!s) return false;
    this.run("/usr/bin/afplay", [s.includes("/") ? this.expandHome(s) : `/System/Library/Sounds/${s}.aiff`]);
    return true;
  }

  playSystemSound(soundSetting) {
    if (this.isMacDesktop()) return this.playMacSound(soundSetting);
    if (this.capabilities.windows && this.capabilities.localAudioFile) {
      const s = stripOuterQuotes(soundSetting);
      if (!s) return false;
      if (/\.wav$/i.test(s) && (s.includes("/") || s.includes("\\") || isAbsPath(s))) {
        const full = this.expandHome(s);
        if (!this.pathExists(full)) return false;
        const baseEnv = typeof process !== "undefined" ? process.env : {};
        this.run(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", "(New-Object Media.SoundPlayer $env:NAUT_SOUND_PATH).PlaySync()"],
          10000,
          { env: { ...baseEnv, NAUT_SOUND_PATH: full }, windowsHide: true },
        );
        return true;
      }
      return false;
    }
    return false;
  }

  async pollGames(gameProcs, gameFrontApps = "") {
    if (!this.capabilities.gameTracking) return new Set();
    const procTerms = splitList(gameProcs);
    if (this.isMacDesktop()) {
      const procs = procTerms.length ? splitLines((await this.run("/bin/ps", ["-axo", "comm="])).stdout) : [];
      const names = procTerms.length ? matchGameProcesses(procs, gameProcs) : new Set();
      const fronts = splitList(gameFrontApps);
      if (fronts.length) {
        const frontRes = await this.run("/usr/bin/lsappinfo", ["front"], 5000);
        const asn = frontRes.code === 0 ? String(frontRes.stdout || "").trim() : "";
        if (asn) {
          const infoRes = await this.run("/usr/bin/lsappinfo", ["info", "-only", "name", asn], 5000);
          const m = /"LSDisplayName"="([^"]*)"/.exec(infoRes.stdout);
          const f = m && fronts.find((x) => x.toLowerCase() === m[1].toLowerCase());
          if (f) names.add(f);
        }
      }
      return names;
    }
    if (this.capabilities.windows) {
      if (!procTerms.length) return new Set();
      if (!needsWindowsFullProcessPaths(gameProcs)) {
        const csv = await this.run("tasklist.exe", ["/FO", "CSV", "/NH"], 5000);
        if (csv.code === 0) return matchGameProcesses(parseWindowsTasklistCsv(csv.stdout), gameProcs);
      }
      const r = await this.run(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); [System.Diagnostics.Process]::GetProcesses() | ForEach-Object { try { $_.MainModule.FileName } catch { $_.ProcessName } }"],
        5000,
      );
      return r.code === 0 ? matchGameProcesses(splitLines(r.stdout), gameProcs) : new Set();
    }
    return new Set();
  }

  async pollMacGames(gameProcs, gameFrontApps) {
    if (!this.isMacDesktop()) return new Set();
    return this.pollGames(gameProcs, gameFrontApps);
  }

  async compileSwiftBinary(name, src, errorMsgPrefix = "Could not compile helper\n") {
    if (!this.capabilities.macCalendar) throw new Error("macOS desktop required");
    if (!this._swiftBins.has(name)) {
      this._swiftBins.set(name, (async () => {
        const fs = this.safeNode("fs"), path = this.safeNode("path"), crypto = this.safeNode("crypto");
        const home = this.homedir();
        if (!fs || !path || !crypto || !home) throw new Error("Desktop Node runtime required");
        const hash = crypto.createHash("md5").update(src).digest("hex").slice(0, 10);
        const dir = path.join(home, "Library/Caches/nautilus-spiral");
        const bin = path.join(dir, `${name}-${hash}`);
        if (fs.existsSync(bin)) return bin;
        await fs.promises.mkdir(dir, { recursive: true });
        await fs.promises.writeFile(`${bin}.swift`, src);
        const r = await this.run("/usr/bin/swiftc", ["-O", "-o", bin, `${bin}.swift`], 300000);
        if (r.code !== 0 || !fs.existsSync(bin)) throw new Error(errorMsgPrefix + r.stderr.slice(0, 500));
        return bin;
      })().catch((e) => { this._swiftBins.delete(name); throw e; }));
    }
    return this._swiftBins.get(name);
  }

  async ensureSignedSwiftApp({ cacheKey, appDirName, exeName, swiftSrc, infoPlistXml }) {
    if (!this.capabilities.macCalendar) return null;
    if (!this._signedApps.has(cacheKey)) {
      this._signedApps.set(cacheKey, (async () => {
        const fs = this.safeNode("fs"), path = this.safeNode("path");
        const home = this.homedir();
        if (!fs || !path || !home) return null;
        const app = path.join(home, "Library/Caches/nautilus-spiral", appDirName);
        const bin = path.join(app, "Contents/MacOS", exeName);
        const plist = path.join(app, "Contents/Info.plist");
        if (fs.existsSync(bin) && fs.existsSync(plist)) return app;
        await fs.promises.mkdir(path.dirname(bin), { recursive: true });
        await fs.promises.writeFile(plist, infoPlistXml);
        await fs.promises.writeFile(`${bin}.swift`, swiftSrc);
        if ((await this.run("/usr/bin/swiftc", ["-O", "-o", bin, `${bin}.swift`], 300000)).code !== 0) return null;
        const rc = await this.run("/usr/bin/codesign", ["--force", "--sign", "-", app], 60000);
        if (rc.code !== 0) return null;
        return app;
      })().catch(() => { this._signedApps.delete(cacheKey); return null; }));
    }
    return this._signedApps.get(cacheKey);
  }

  listDshPorts(cfg) {
    return new Promise((resolve) => {
      const ports = [];
      if (cfg && +cfg.dshApiPort > 0) ports.push(+cfg.dshApiPort);
      const cp = this.safeNode("child_process");
      if (!cp) return resolve(ports);
      const plat = this.platform();
      if (plat === "win32") {
        cp.execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -like 'DeepSeek*') { $_.LocalPort } }"],
          { timeout: 5000, maxBuffer: 4 << 20, windowsHide: true },
          (err, out) => {
            if (!err && out) {
              for (const p of parseDshPortLines(out, "win32")) {
                if (!ports.includes(p)) ports.push(p);
              }
            }
            resolve(ports);
          },
        );
        return;
      }
      const bin = plat === "darwin" ? "/usr/sbin/lsof" : "lsof";
      cp.execFile(bin, ["-nP", "-iTCP", "-sTCP:LISTEN"], { timeout: 5000, maxBuffer: 4 << 20, windowsHide: true }, (err, out) => {
        if (!err && out) {
          for (const p of parseDshPortLines(out, plat)) {
            if (!ports.includes(p)) ports.push(p);
          }
        }
        resolve(ports);
      });
    });
  }

  httpGetLocalJson(port, urlPath, timeout = 8000) {
    return new Promise((resolve, reject) => {
      const http = this.safeNode("http");
      if (!http) return reject(new Error("http unavailable"));
      const req = http.get({ host: "127.0.0.1", port, path: urlPath, timeout, headers: { accept: "application/json" } }, (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (c) => { body += c; });
        res.on("end", () => {
          if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
          try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
        });
      });
      req.on("timeout", () => req.destroy(new Error("timeout")));
      req.on("error", reject);
    });
  }
}

export const defaultHost = new HostAdapter();
export const writeClipboard = (text) => defaultHost.writeClipboard(text);
export const writeClipboardImage = (pngBytes) => defaultHost.writeClipboardImage(pngBytes);
