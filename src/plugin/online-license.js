import {
  ONLINE_PRO_CHECK_INTERVAL_MS,
  ONLINE_PRO_CHECK_JITTER_MS,
  ONLINE_PRO_RETRY_THROTTLE_MS,
  PRO_BUILD_DATE,
} from "../core/license.js";

export {
  ONLINE_PRO_CHECK_INTERVAL_MS,
  ONLINE_PRO_CHECK_JITTER_MS,
  ONLINE_PRO_RETRY_THROTTLE_MS,
};

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
export const ONLINE_PRO_OFFLINE_GRACE_MS = 7 * 86_400_000;
const UNBOUND_CODES = new Set(["device_unbound", "license_not_found", "invalid_license", "invalid_device"]);

/** Return next background check delay (30 min + [0, 5 min) jitter) to avoid synchronized check spikes. */
export function nextOnlineCheckDelayMs(random = Math.random) {
  const r = Number(random());
  const unit = Number.isFinite(r) ? Math.max(0, Math.min(0.999999, r)) : 0;
  return ONLINE_PRO_CHECK_INTERVAL_MS + Math.floor(unit * ONLINE_PRO_CHECK_JITTER_MS);
}

/** Clear the saved online device binding and refresh Review views. */
export async function clearOnlineLicense(plugin) {
  const ok = await plugin?.proActivation?.clear?.();
  if (plugin) {
    plugin._onlinePro = null;
    plugin._onlineProCheckedAt = 0;
  }
  plugin?.refreshReviewViews?.();
  return Boolean(ok);
}

/** Verify the current machine's online Pro binding with 7-day offline grace for previously verified bindings. */
export function refreshOnlineLicense(plugin, { nowMs = Date.now(), maxAgeMs = 0 } = {}) {
  if (plugin._onlineProCheck) return plugin._onlineProCheck;
  const isFreshLicensed = Boolean(plugin._onlinePro?.allowed && !plugin._onlinePro?.offlineGrace);
  const effectiveMaxAgeMs = isFreshLicensed ? maxAgeMs : Math.min(maxAgeMs, ONLINE_PRO_RETRY_THROTTLE_MS);
  if (
    effectiveMaxAgeMs > 0
    && plugin._onlinePro !== undefined
    && Number.isFinite(plugin._onlineProCheckedAt)
    && nowMs - plugin._onlineProCheckedAt < effectiveMaxAgeMs
  ) {
    return Promise.resolve(plugin._onlinePro);
  }
  const run = async () => {
    if (plugin._proInit) {
      try { await plugin._proInit; } catch { /* Logged during init. */ }
    }
    if (plugin._proState?.grant?.status === "active") {
      plugin._onlinePro = null;
      plugin._onlineProCheckedAt = nowMs;
      return null;
    }
    if (!plugin.proActivation) return null;
    const binding = await plugin.proActivation.read();
    if (!binding) {
      plugin._onlinePro = null;
      plugin._onlineProCheckedAt = nowMs;
      return null;
    }
    try {
      const { updatesUntil } = await plugin.proActivation.check(binding);
      if (typeof updatesUntil !== "string" || !YMD_RE.test(updatesUntil)) {
        throw new Error("service_unavailable");
      }
      const allowed = PRO_BUILD_DATE <= updatesUntil;
      if (binding.updatesUntil !== updatesUntil || !Number.isFinite(binding.lastCheckedAt) || nowMs - binding.lastCheckedAt > 3600_000) {
        try { await plugin.proActivation.save?.({ ...binding, updatesUntil, lastCheckedAt: nowMs }); }
        catch { /* Best-effort cache timestamp update. */ }
      }
      plugin._onlinePro = { allowed, mode: allowed ? "licensed" : "update_expired", updatesUntil, lastCheckedAt: nowMs };
      plugin._onlineProCheckedAt = nowMs;
    } catch (error) {
      if (UNBOUND_CODES.has(error?.code)) {
        plugin._onlinePro = { allowed: false, mode: "locked", reason: "device_unbound" };
        plugin._onlineProCheckedAt = nowMs;
        return plugin._onlinePro;
      }
      const cachedUntil = typeof binding.updatesUntil === "string" && YMD_RE.test(binding.updatesUntil) ? binding.updatesUntil : "";
      const checkedAt = Number(binding.lastCheckedAt);
      const withinGrace = Boolean(
        cachedUntil
        && Number.isFinite(checkedAt)
        && checkedAt > 0
        && nowMs >= checkedAt - 300_000
        && nowMs - checkedAt <= ONLINE_PRO_OFFLINE_GRACE_MS,
      );
      if (withinGrace) {
        const allowed = PRO_BUILD_DATE <= cachedUntil;
        plugin._onlinePro = {
          allowed,
          mode: allowed ? "licensed" : "update_expired",
          updatesUntil: cachedUntil,
          offlineGrace: allowed,
          lastCheckedAt: checkedAt,
        };
      } else {
        plugin._onlinePro = { allowed: false, mode: "locked", reason: "service_unavailable" };
      }
      plugin._onlineProCheckedAt = nowMs;
    }
    return plugin._onlinePro;
  };
  plugin._onlineProCheck = run().finally(() => { plugin._onlineProCheck = null; });
  return plugin._onlineProCheck;
}
