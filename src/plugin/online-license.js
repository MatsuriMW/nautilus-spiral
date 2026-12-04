import { PRO_BUILD_DATE } from "../core/license.js";

export function refreshOnlineLicense(plugin) {
  if (plugin._onlineProCheck) return plugin._onlineProCheck;
  const run = async () => {
    if (plugin._proInit) {
      try { await plugin._proInit; } catch { /* Logged during init. */ }
    }
    if (plugin._proState?.grant?.status === "active") {
      plugin._onlinePro = null;
      return null;
    }
    if (!plugin.proActivation) return null;
    const binding = await plugin.proActivation.read();
    if (!binding) {
      plugin._onlinePro = null;
      return null;
    }
    try {
      const { updatesUntil } = await plugin.proActivation.check(binding);
      if (typeof updatesUntil !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(updatesUntil)) {
        throw new Error("service_unavailable");
      }
      const allowed = PRO_BUILD_DATE <= updatesUntil;
      plugin._onlinePro = { allowed, mode: allowed ? "licensed" : "update_expired", updatesUntil };
    } catch (error) {
      const reason = error?.code === "device_unbound" ? "device_unbound" : "service_unavailable";
      plugin._onlinePro = { allowed: false, mode: "locked", reason };
    }
    return plugin._onlinePro;
  };
  plugin._onlineProCheck = run().finally(() => { plugin._onlineProCheck = null; });
  return plugin._onlineProCheck;
}
