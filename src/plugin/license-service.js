import {
  ONLINE_PRO_CHECK_INTERVAL_MS,
  PRO_BUILD_DATE,
  PRO_ENFORCE_LOCK,
  PRO_GATE_START_DATE,
  PRO_SCOPES,
  PRO_TRIAL_TRIGGER_OPENS,
  computeTrialStatus,
  evaluateProAccess,
  getProFeatureSpec,
  parseLicenseKey,
  resolveProLockMessageKey,
  verifyLicenseKey,
} from "../core/license.js";

const LICENSE_FILE_VERSION = 1;

function subtleOf(plugin) {
  return plugin?.host?.subtle || (typeof crypto !== "undefined" ? crypto.subtle : null) || plugin?.host?.safeNode?.("crypto")?.webcrypto?.subtle || null;
}

function normalizeRecord(raw) {
  const exists = Boolean(raw && typeof raw === "object");
  const src = exists ? raw : {};
  const key = typeof src.key === "string" ? src.key.trim() : "";
  const ts = Number(src.trialStart);
  const trialStart = Number.isFinite(ts) && ts > 0 ? ts : null;
  const rawOpens = Number.isFinite(Number(src.reviewOpens)) && Number(src.reviewOpens) >= 0
    ? Math.floor(Number(src.reviewOpens))
    : 0;
  const reviewOpens = trialStart != null ? Math.max(rawOpens, PRO_TRIAL_TRIGGER_OPENS) : rawOpens;
  return { exists, v: LICENSE_FILE_VERSION, key, trialStart, reviewOpens };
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
    return { exists: false, v: LICENSE_FILE_VERSION, key: "", trialStart: null, reviewOpens: 0 };
  }
  const raw = await plugin.host.readVaultJson(plugin.app.vault.adapter, plugin.proLicensePath, null);
  return normalizeRecord(raw);
}

async function writeStoredRecord(plugin, rec) {
  if (!plugin?.proLicensePath || !plugin?.host?.writeVaultJson || !plugin?.app?.vault?.adapter) return false;
  try {
    return await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.proLicensePath, {
      v: LICENSE_FILE_VERSION,
      key: rec.key || "",
      trialStart: rec.trialStart || null,
      reviewOpens: Number(rec.reviewOpens) || 0,
    });
  } catch (e) {
    console.error("[nautilus-spiral] pro-license write failed", e);
    return false;
  }
}

async function rebuildProState(plugin, rec, earliestArtifactMs, options = {}) {
  const grant = rec.key
    ? await verifyLicenseKey(rec.key, { subtle: subtleOf(plugin), buildDate: PRO_BUILD_DATE })
    : null;
  const trialOpts = {
    trialStart: rec.trialStart,
    reviewOpens: rec.reviewOpens,
    hasRecord: Boolean(rec.exists),
    earliestArtifactMs,
    gateStartDate: PRO_GATE_START_DATE,
  };
  if (Number.isFinite(options?.nowMs)) trialOpts.nowMs = options.nowMs;
  const trial = computeTrialStatus(trialOpts);
  const state = Object.freeze({
    key: rec.key || "",
    trialStart: rec.trialStart ?? null,
    reviewOpens: Number(rec.reviewOpens) || 0,
    hasRecord: Boolean(rec.exists),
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
export async function initProLicense(plugin, options = {}) {
  const [rec, earliest] = await Promise.all([
    readStoredRecord(plugin),
    probeEarliestArtifactMs(plugin),
  ]);
  return rebuildProState(plugin, rec, earliest, options);
}

/**
 * Record a distinct Review/Overview panel open; starts the 14-day trial on the 2nd open.
 */
export async function touchProTrialStart(plugin) {
  if (!plugin) return null;
  if (plugin._proTouchPromise) return plugin._proTouchPromise;
  const run = async () => {
    if (!plugin._proState && plugin._proInit) {
      try { await plugin._proInit; } catch { /* Logged during init. */ }
    }
    const cur = plugin._proState || (await initProLicense(plugin));
    if (cur.grant?.status === "active") return cur;
    if (cur.trial?.started && Number.isFinite(cur.trial.anchorMs)) return cur;
    const rec = await readStoredRecord(plugin);
    if (!rec.exists && Number.isFinite(cur.earliestArtifactMs) && cur.earliestArtifactMs > 0) {
      rec.reviewOpens = PRO_TRIAL_TRIGGER_OPENS;
      rec.trialStart = cur.earliestArtifactMs;
    } else if (rec.trialStart == null) {
      rec.reviewOpens = (rec.reviewOpens || 0) + 1;
      if (rec.reviewOpens >= PRO_TRIAL_TRIGGER_OPENS) {
        rec.trialStart = Date.now();
      }
    }
    if (!(await writeStoredRecord(plugin, rec))) return cur;
    return rebuildProState(plugin, { ...rec, exists: true }, cur.earliestArtifactMs);
  };
  plugin._proTouchPromise = run().finally(() => {
    plugin._proTouchPromise = null;
  });
  return plugin._proTouchPromise;
}

/**
 * Cryptographically verify and persist a user-supplied `NSPRO-...` license key.
 */
export async function activateProLicense(plugin, rawKey) {
  const parsed = parseLicenseKey(rawKey);
  const keyText = parsed ? parsed.key : String(rawKey || "").trim();
  const res = await verifyLicenseKey(keyText, { subtle: subtleOf(plugin), buildDate: PRO_BUILD_DATE });
  if (res.status !== "active" && res.status !== "update_expired") {
    return res;
  }
  const cur = plugin._proState || (await initProLicense(plugin));
  const rec = await readStoredRecord(plugin);
  rec.key = keyText;
  if (!(await writeStoredRecord(plugin, rec))) {
    return { status: "storage_error", valid: false };
  }
  await rebuildProState(plugin, { ...rec, exists: true }, cur.earliestArtifactMs);
  if (res.status === "active") plugin._onlinePro = null;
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
  if (!(await writeStoredRecord(plugin, rec))) return null;
  const next = await rebuildProState(plugin, { ...rec, exists: true }, cur.earliestArtifactMs);
  plugin.refreshReviewViews?.();
  return next;
}

/**
 * Evaluate access for a specific Pro scope (`review` | `overview` | `overview-stream` | `ai-planner` | `spiral-25d` | `focus-view`).
 */
export function checkProScope(plugin, scope = PRO_SCOPES.REVIEW) {
  const st = plugin?._proState;
  const liveTrial = st
    ? computeTrialStatus({
      trialStart: st.trialStart ?? null,
      reviewOpens: st.reviewOpens ?? 0,
      hasRecord: Boolean(st.hasRecord),
      earliestArtifactMs: st.earliestArtifactMs ?? null,
      gateStartDate: PRO_GATE_START_DATE,
    })
    : null;
  const local = evaluateProAccess(st?.grant || null, liveTrial, {
    scope,
    buildDate: PRO_BUILD_DATE,
    enforce: PRO_ENFORCE_LOCK,
  });
  if (local.mode !== "licensed" && plugin?._onlinePro) {
    if (local.allowed && local.mode === "trial" && !plugin._onlinePro.allowed && plugin._onlinePro.reason === "service_unavailable") {
      return local;
    }
    return { ...local, ...plugin._onlinePro, scope };
  }
  return local;
}

/**
 * Shared Pro gate for action-triggered Pro capabilities (AI Planner, Main Spiral 2.5D, etc.).
 * Keeps `license-service.js` Obsidian-free so unit tests can import it directly under Node.
 * @param {any} plugin
 * @param {string} [scope]
 * @param {{ touchTrial?: boolean, openModal?: boolean, notice?: boolean, maxAgeMs?: number, onChanged?: (() => any) | null, notify?: ((key: string, ms?: number) => void) | null }} [opts]
 */
export async function requireProFeature(
  plugin,
  scope = PRO_SCOPES.REVIEW,
  { touchTrial = true, openModal = true, notice = true, maxAgeMs = ONLINE_PRO_CHECK_INTERVAL_MS, onChanged = null, notify = null } = {},
) {
  const spec = getProFeatureSpec(scope);
  await plugin?.refreshOnlinePro?.({ maxAgeMs });
  const before = plugin?.checkProScope?.(spec.scope);
  if (touchTrial && spec.trialEligible && before?.mode !== "licensed") {
    await plugin?.touchProTrialStart?.();
  }
  const pro = plugin?.checkProScope?.(spec.scope);
  if (pro && pro.allowed === false) {
    const messageKey = resolveProLockMessageKey(pro, spec.scope);
    if (notice) {
      const showNotice = notify || plugin?.notifyProNotice;
      showNotice?.call(plugin, messageKey, 5000);
    }
    if (openModal) {
      plugin?.openProModal?.(spec.scope, onChanged);
    }
    return { allowed: false, pro, messageKey };
  }
  return {
    allowed: true,
    pro: pro || { allowed: true, mode: "preview", scope: spec.scope },
    messageKey: null,
  };
}
