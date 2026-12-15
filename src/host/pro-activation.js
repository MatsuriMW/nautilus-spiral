import { Platform, requestUrl } from "obsidian";
import { PRO_ACTIVATION_URL, base64UrlEncode } from "../core/license.js";

export const ONLINE_PRO_KEY = /^NSR-[A-Za-z0-9_-]{43}$/;
const DEVICE_ID_RE = /^[A-Za-z0-9_-]{32,64}$/;
const STORAGE_BINDING_KEY = "nautilus-spiral:pro-activation-v1";
const STORAGE_DEVICE_KEY = "nautilus-spiral:pro-device-v1";

function defaultWebStorage() {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function randomDeviceId(host) {
  const nodeBytes = host?.safeNode?.("crypto")?.randomBytes?.(24);
  if (nodeBytes) return nodeBytes.toString("base64url");
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return base64UrlEncode(bytes);
  }
  return "";
}

function resolveDeviceName(host) {
  const hostname = host?.safeNode?.("os")?.hostname?.() || "";
  if (hostname) return hostname;
  const p = host?._platform || Platform;
  if (p?.isAndroidApp) return p?.isTablet ? "Android Tablet" : "Android";
  if (p?.isIosApp) return p?.isTablet ? "iPad" : "iPhone";
  const plat = host?.platform?.();
  if (plat === "android") return "Android";
  if (plat === "ios") return "iOS";
  if (host?.capabilities?.mobile) return "Mobile";
  return "";
}

async function send(action, fields, token) {
  const r = await requestUrl({
    url: PRO_ACTIVATION_URL,
    method: "POST",
    contentType: "application/json",
    headers: token ? { Authorization: "Bearer " + token } : {},
    body: JSON.stringify({ action, ...fields }),
    throw: false,
  });
  if (r.status !== 200) {
    let reason;
    try { reason = r.json?.error; } catch { /* Non-JSON transport error. */ }
    throw Object.assign(new Error(reason || "service_unavailable"), { code: reason || "service_unavailable", status: r.status });
  }
  let data;
  try { data = r.json; } catch { /* Non-JSON 200 body (e.g., captive portal). */ }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw Object.assign(new Error("service_unavailable"), { code: "service_unavailable", status: r.status });
  }
  return data;
}

/** Keeps the registered device and its credential outside synced Obsidian vaults in persistent appDataDir (or device-local storage on mobile). */
export function createProActivationClient(host, { storage = null } = {}) {
  const cacheDir = host.appCacheDir?.() || "";
  const dataDir = host.appDataDir?.() || cacheDir;
  const legacyDir = cacheDir && cacheDir !== dataDir ? cacheDir : "";
  const bindingPath = dataDir && host.pathJoin(dataDir, "pro-activation-v1.json");
  const devicePath = dataDir && host.pathJoin(dataDir, "pro-device-v1.id");
  const legacyBindingPath = legacyDir && host.pathJoin(legacyDir, "pro-activation-v1.json");
  const legacyDevicePath = legacyDir && host.pathJoin(legacyDir, "pro-device-v1.id");
  const webStorage = () => storage || defaultWebStorage();
  const useFs = () => Boolean(bindingPath && host.safeNode("fs")?.promises);

  async function readValidId(fsPromises, filePath) {
    if (!filePath) return "";
    try {
      const raw = (await fsPromises.readFile(filePath, "utf8")).trim();
      return DEVICE_ID_RE.test(raw) ? raw : "";
    } catch {
      return "";
    }
  }

  async function localDevice() {
    if (!useFs()) {
      const store = webStorage();
      if (!store) throw new Error("storage_error");
      const existing = String(store.getItem(STORAGE_DEVICE_KEY) || "").trim();
      if (DEVICE_ID_RE.test(existing)) return existing;
      const candidate = randomDeviceId(host);
      if (!DEVICE_ID_RE.test(candidate)) throw new Error("storage_error");
      store.setItem(STORAGE_DEVICE_KEY, candidate);
      return candidate;
    }
    if (!devicePath) throw new Error("storage_error");
    const fs = host.safeNode("fs")?.promises;
    if (!fs) throw new Error("storage_error");
    await fs.mkdir(dataDir, { recursive: true, mode: 0o700 });
    const existing = await readValidId(fs, devicePath);
    if (existing) return existing;
    const legacy = await readValidId(fs, legacyDevicePath);
    if (legacy) {
      await fs.writeFile(devicePath, legacy, { encoding: "utf8", mode: 0o600 }).catch(() => {});
      return legacy;
    }
    const candidate = randomDeviceId(host);
    if (!DEVICE_ID_RE.test(candidate)) throw new Error("storage_error");
    try {
      await fs.writeFile(devicePath, candidate, { encoding: "utf8", mode: 0o600, flag: "wx" });
      return candidate;
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      const raced = await readValidId(fs, devicePath);
      if (raced) return raced;
      await fs.writeFile(devicePath, candidate, { encoding: "utf8", mode: 0o600 });
      return candidate;
    }
  }

  async function read() {
    if (!useFs()) {
      const store = webStorage();
      if (!store) return null;
      try {
        const raw = store.getItem(STORAGE_BINDING_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    }
    if (!bindingPath) return null;
    const cur = await host.readJsonFile(bindingPath, null);
    if (cur) return cur;
    if (!legacyBindingPath) return null;
    const legacy = await host.readJsonFile(legacyBindingPath, null);
    if (!legacy) return null;
    try {
      await host.safeNode("fs")?.promises?.mkdir?.(dataDir, { recursive: true, mode: 0o700 });
      if (await host.writeJsonFileAtomic(bindingPath, legacy, { mode: 0o600 })) {
        await host.safeNode("fs")?.promises?.unlink?.(legacyBindingPath).catch(() => {});
      }
    } catch { /* Keep legacy readable if migration fails transiently. */ }
    return legacy;
  }

  async function save(binding) {
    if (!binding) return false;
    if (!useFs()) {
      const store = webStorage();
      if (!store) return false;
      try {
        store.setItem(STORAGE_BINDING_KEY, typeof binding === "string" ? binding : JSON.stringify(binding));
        return true;
      } catch {
        return false;
      }
    }
    if (!bindingPath) return false;
    try {
      await host.safeNode("fs")?.promises?.mkdir?.(dataDir, { recursive: true, mode: 0o700 });
      return await host.writeJsonFileAtomic(bindingPath, binding, { mode: 0o600 });
    } catch {
      return false;
    }
  }

  async function clear() {
    if (!useFs()) {
      const store = webStorage();
      if (!store) return false;
      try {
        store.removeItem(STORAGE_BINDING_KEY);
        return true;
      } catch {
        return false;
      }
    }
    const fs = host.safeNode("fs")?.promises;
    if (!fs?.unlink) return false;
    let ok = true;
    for (const target of [bindingPath, legacyBindingPath]) {
      if (!target) continue;
      try { await fs.unlink(target); }
      catch (err) { if (err?.code !== "ENOENT") ok = false; }
    }
    return ok;
  }

  async function deviceId() {
    if (!useFs()) {
      const store = webStorage();
      if (!store) return "";
      try {
        const raw = String(store.getItem(STORAGE_DEVICE_KEY) || "").trim();
        return DEVICE_ID_RE.test(raw) ? raw : "";
      } catch {
        return "";
      }
    }
    const fs = host.safeNode("fs")?.promises;
    if (!fs) return "";
    return (await readValidId(fs, devicePath)) || (await readValidId(fs, legacyDevicePath)) || "";
  }

  return {
    read,
    save,
    clear,
    deviceId,
    request: (code, email) => send("request", { code, email }),
    verify: (challenge, otp) => send("verify", { challenge, otp }),
    devices: (token) => send("devices", {}, token),
    unbind: (token, device) => send("unbind", { device }, token),
    check: ({ license, device, token }) => send("check", { license, device }, token),
    async bind(login, code, email) {
      let device;
      try { device = await localDevice(); }
      catch { throw Object.assign(new Error("storage_error"), { code: "storage_error" }); }
      const name = resolveDeviceName(host);
      const issued = await send("bind", { device, name }, login);
      const binding = { ...issued, email, code, lastCheckedAt: Date.now() };
      if (!(await save(binding))) {
        throw Object.assign(new Error("storage_error"), { code: "storage_error" });
      }
      return binding;
    },
  };
}
