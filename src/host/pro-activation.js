import { requestUrl } from "obsidian";
import { PRO_ACTIVATION_URL } from "../core/license.js";

export const ONLINE_PRO_KEY = /^NSR-[A-Za-z0-9_-]{43}$/;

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
  return r.json;
}

/** Keeps the registered device and its credential outside synced Obsidian vaults. */
export function createProActivationClient(host) {
  const dir = host.appCacheDir();
  const bindingPath = dir && host.pathJoin(dir, "pro-activation-v1.json");
  const devicePath = dir && host.pathJoin(dir, "pro-device-v1.id");

  async function localDevice() {
    if (!devicePath) throw new Error("storage_error");
    const fs = host.safeNode("fs").promises;
    const { randomBytes, randomUUID } = host.safeNode("crypto");
    const candidate = randomBytes(24).toString("base64url");
    const tmp = devicePath + "." + randomUUID();
    await fs.mkdir(dir, { recursive: true, mode: 0o700 });
    await fs.writeFile(tmp, candidate, { mode: 0o600, flag: "wx" });
    try {
      try { await fs.link(tmp, devicePath); }
      catch (error) { if (error.code !== "EEXIST") throw error; }
      return (await fs.readFile(devicePath, "utf8")).trim();
    } finally {
      await fs.unlink(tmp).catch(() => {});
    }
  }

  return {
    read: () => bindingPath ? host.readJsonFile(bindingPath, null) : Promise.resolve(null),
    request: (code, email) => send("request", { code, email }),
    verify: (challenge, otp) => send("verify", { challenge, otp }),
    devices: (token) => send("devices", {}, token),
    unbind: (token, device) => send("unbind", { device }, token),
    check: ({ license, device, token }) => send("check", { license, device }, token),
    async bind(login, code, email) {
      let device;
      try { device = await localDevice(); }
      catch { throw Object.assign(new Error("storage_error"), { code: "storage_error" }); }
      const name = host.safeNode("os")?.hostname() || "";
      const issued = await send("bind", { device, name }, login);
      const binding = { ...issued, email, code };
      const fs = host.safeNode("fs").promises;
      const tmp = bindingPath + "." + host.safeNode("crypto").randomUUID();
      try {
        await fs.writeFile(tmp, JSON.stringify(binding), { mode: 0o600, flag: "wx" });
        await fs.rename(tmp, bindingPath);
      } catch {
        throw Object.assign(new Error("storage_error"), { code: "storage_error" });
      }
      finally { await fs.unlink(tmp).catch(() => {}); }
      return binding;
    },
  };
}
