import {
  PRO_BUILD_DATE,
  PRO_ENFORCE_LOCK,
  computeTrialStatus,
  evaluateProAccess,
  verifyLicenseKey,
} from "../core/license.js";

const LICENSE_FILE_VERSION = 1;

function subtleOf(plugin) {
  return plugin?.host?.subtle || (typeof crypto !== "undefined" ? crypto.subtle : null);
}

function normalizeRecord(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const key = typeof src.key === "string" ? src.key.trim() : "";
  const ts = Number(src.trialStart);
  const trialStart = Number.isFinite(ts) && ts > 0 ? ts : null;
  return { v: LICENSE_FILE_VERSION, key, trialStart };
}

/**
 * Probe earliest timestamp among plugin data artifacts to anchor trial start against manual data resets.
 */
export async function probeEarliestArtifactMs(plugin) {
  const adapter = plugin?.app?.vault?.adapter;
  if (!adapter || typeof adapter.stat !== "function") return null;
  const paths = [plugin.overviewCachePath, plugin.overviewMetaPath, plugin.proLicensePath].filter(Boolean);
  let earliest = null;
  for (const p of paths) {
    try {
      const st = await adapter.stat(p);
      if (!st) continue;
      for (const ts of [st.ctime, st.mtime]) {
        if (Number.isFinite(ts) && ts > 0 && (earliest == null || ts < earliest)) {
          earliest = ts;
        }
      }
    } catch {
      // Ignore missing files.
    }
  }
  return earliest;
}

async function readStoredRecord(plugin) {
  if (!plugin?.proLicensePath || !plugin?.host?.readVaultJson || !plugin?.app?.vault?.adapter) {
    return { v: LICENSE_FILE_VERSION, key: "", trialStart: null };
  }
  const raw = await plugin.host.readVaultJson(plugin.app.vault.adapter, plugin.proLicensePath, null);
  return normalizeRecord(raw);
}

async function writeStoredRecord(plugin, rec) {
  if (!plugin?.proLicensePath || !plugin?.host?.writeVaultJson || !plugin?.app?.vault?.adapter) return false;
  try {
    await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.proLicensePath, {
      v: LICENSE_FILE_VERSION,
      key: rec.key || "",
      trialStart: rec.trialStart || null,
    });
    return true;
  } catch (e) {
    console.error("[nautilus-spiral] pro-license write failed", e);
    return false;
  }
}

async function rebuildProState(plugin, rec, earliestArtifactMs) {
  const grant = rec.key
    ? await verifyLicenseKey(rec.key, { subtle: subtleOf(plugin), buildDate: PRO_BUILD_DATE })
    : null;
  const trial = computeTrialStatus({
    trialStart: rec.trialStart,
    earliestArtifactMs,
  });
  const state = Object.freeze({
    key: rec.key || "",
    grant,
    trial,
    earliestArtifactMs,
  });
  plugin._proState = state;
  return state;
}

/**
 * Load and cryptographically verify `pro-license.json` plus earliest local artifact anchor.
 */
export async function initProLicense(plugin) {
  const [rec, earliest] = await Promise.all([
    readStoredRecord(plugin),
    probeEarliestArtifactMs(plugin),
  ]);
  return rebuildProState(plugin, rec, earliest);
}

/**
 * Record the user's first visit to Pro review/overview surfaces if no trial anchor exists yet.
 */
export async function touchProTrialStart(plugin) {
  if (!plugin) return null;
  const cur = plugin._proState || (await initProLicense(plugin));
  if (cur.trial?.started && Number.isFinite(cur.trial.anchorMs)) return cur;
  const rec = await readStoredRecord(plugin);
  const now = Date.now();
  const anchor = Number.isFinite(cur.earliestArtifactMs) && cur.earliestArtifactMs > 0
    ? Math.min(now, cur.earliestArtifactMs)
    : now;
  rec.trialStart = rec.trialStart ? Math.min(rec.trialStart, anchor) : anchor;
  await writeStoredRecord(plugin, rec);
  return rebuildProState(plugin, rec, cur.earliestArtifactMs);
}

/**
 * Cryptographically verify and persist a user-supplied `NSPRO-...` license key.
 */
export async function activateProLicense(plugin, rawKey) {
  const keyText = String(rawKey || "").trim();
  const res = await verifyLicenseKey(keyText, { subtle: subtleOf(plugin), buildDate: PRO_BUILD_DATE });
  if (res.status !== "active" && res.status !== "update_expired") {
    return res;
  }
  const cur = plugin._proState || (await initProLicense(plugin));
  const rec = await readStoredRecord(plugin);
  rec.key = keyText;
  await writeStoredRecord(plugin, rec);
  await rebuildProState(plugin, rec, cur.earliestArtifactMs);
  plugin.refreshReviewViews?.();
  return res;
}

/**
 * Remove the stored Pro license key while retaining the anti-reset trial anchor.
 */
export async function clearProLicense(plugin) {
  const cur = plugin._proState || (await initProLicense(plugin));
  const rec = await readStoredRecord(plugin);
  rec.key = "";
  await writeStoredRecord(plugin, rec);
  const next = await rebuildProState(plugin, rec, cur.earliestArtifactMs);
  plugin.refreshReviewViews?.();
  return next;
}

/**
 * Evaluate access for a specific Pro scope (`review` | `overview` | `ai-planner`).
 */
export function checkProScope(plugin, scope = "review") {
  const st = plugin?._proState;
  return evaluateProAccess(st?.grant || null, st?.trial || null, {
    scope,
    buildDate: PRO_BUILD_DATE,
    enforce: PRO_ENFORCE_LOCK,
  });
}
