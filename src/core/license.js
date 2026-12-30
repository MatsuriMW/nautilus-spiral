import { SITE_WORKFLOW_URL } from "./update-check.js";

export const PRO_PRODUCT_ID = "ns-pro";
export const PRO_KEY_PREFIX = "NSPRO-";
export const PRO_TRIAL_DAYS = 14;
export const PRO_TRIAL_TRIGGER_OPENS = 2;
export const PRO_ENFORCE_LOCK = true;
export const PRO_GATE_START_DATE = "2026-12-04";
export const PRO_BUILD_DATE = "2026-12-30";
export const PRO_PURCHASE_URL = `${SITE_WORKFLOW_URL}#pro`;
export const PRO_CREEM_CHECKOUT_URL = "https://www.creem.io/payment/prod_32sTauJcSojrghSoAxtBb6";
export const PRO_ACTIVATION_URL = "https://matsuri.site/api/nautilus-license";
export const ONLINE_PRO_CHECK_INTERVAL_MS = 30 * 60_000;
export const ONLINE_PRO_CHECK_JITTER_MS = 5 * 60_000;
export const ONLINE_PRO_RETRY_THROTTLE_MS = 55_000;

export const PRO_SCOPES = Object.freeze({
  REVIEW: "review",
  OVERVIEW: "overview",
  OVERVIEW_STREAM: "overview-stream",
  AI_PLANNER: "ai-planner",
  SPIRAL_25D: "spiral-25d",
  FOCUS_VIEW: "focus-view",
});

export const PRO_FEATURE_REGISTRY = Object.freeze({
  [PRO_SCOPES.REVIEW]: Object.freeze({
    scope: PRO_SCOPES.REVIEW,
    trialEligible: true,
    lockedNoticeKey: "pro.status_locked",
    expiredNoticeKey: "pro.lock_title_expired",
  }),
  [PRO_SCOPES.OVERVIEW]: Object.freeze({
    scope: PRO_SCOPES.OVERVIEW,
    trialEligible: true,
    lockedNoticeKey: "pro.status_locked",
    expiredNoticeKey: "pro.lock_title_expired",
  }),
  [PRO_SCOPES.AI_PLANNER]: Object.freeze({
    scope: PRO_SCOPES.AI_PLANNER,
    trialEligible: true,
    lockedNoticeKey: "pro.ai_planner_locked_notice",
    expiredNoticeKey: "pro.ai_planner_expired_notice",
  }),
  [PRO_SCOPES.SPIRAL_25D]: Object.freeze({
    scope: PRO_SCOPES.SPIRAL_25D,
    trialEligible: true,
    lockedNoticeKey: "pro.spiral_25d_locked_notice",
    expiredNoticeKey: "pro.spiral_25d_expired_notice",
  }),
  [PRO_SCOPES.OVERVIEW_STREAM]: Object.freeze({
    scope: PRO_SCOPES.OVERVIEW_STREAM,
    trialEligible: true,
    lockedNoticeKey: "pro.overview_stream_locked_notice",
    expiredNoticeKey: "pro.overview_stream_expired_notice",
  }),
  [PRO_SCOPES.FOCUS_VIEW]: Object.freeze({
    scope: PRO_SCOPES.FOCUS_VIEW,
    trialEligible: true,
    lockedNoticeKey: "pro.focus_view_locked_notice",
    expiredNoticeKey: "pro.focus_view_expired_notice",
  }),
});

/**
 * Look up declarative Pro scope metadata (`review` | `overview` | `overview-stream` | `ai-planner` | `spiral-25d` | `focus-view`).
 * @param {string} [scope]
 */
export function getProFeatureSpec(scope = PRO_SCOPES.REVIEW) {
  return PRO_FEATURE_REGISTRY[scope] || PRO_FEATURE_REGISTRY[PRO_SCOPES.REVIEW];
}

/**
 * Resolve the localized lock/error message key for a blocked Pro scope evaluation.
 * @param {{ mode?: string, reason?: string } | null | undefined} pro
 * @param {string} [scope]
 * @returns {string}
 */
export function resolveProLockMessageKey(pro, scope = PRO_SCOPES.REVIEW) {
  if (pro?.reason === "device_unbound") return "pro.online_unbound";
  if (pro?.reason === "service_unavailable") return "pro.online_unavailable";
  const spec = getProFeatureSpec(scope);
  return pro?.mode === "update_expired" ? spec.expiredNoticeKey : spec.lockedNoticeKey;
}
export const PRO_PUBLIC_KEY_JWK = Object.freeze({
  kty: "OKP",
  crv: "Ed25519",
  x: "YfFYfOtfrbXsD04tahL8OnjbFKbtBRfIa9ZL4gwd2LE",
});

const B64U_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const B64U_LUT = (() => {
  const m = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64U_CHARS.length; i++) m[B64U_CHARS.charCodeAt(i)] = i;
  return m;
})();
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;

/**
 * Encode raw bytes to unpadded base64url without relying on Node `Buffer` or DOM `btoa`.
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function base64UrlEncode(bytes) {
  let out = "";
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const has1 = i + 1 < len;
    const has2 = i + 2 < len;
    const b1 = has1 ? bytes[i + 1] : 0;
    const b2 = has2 ? bytes[i + 2] : 0;
    const n = (b0 << 16) | (b1 << 8) | b2;
    out += B64U_CHARS[(n >>> 18) & 63];
    out += B64U_CHARS[(n >>> 12) & 63];
    if (has1) out += B64U_CHARS[(n >>> 6) & 63];
    if (has2) out += B64U_CHARS[n & 63];
  }
  return out;
}

/**
 * Decode an unpadded base64url string into bytes (returns `null` on invalid input).
 * @param {string} str
 * @returns {Uint8Array | null}
 */
export function base64UrlDecode(str) {
  if (typeof str !== "string" || !str.length) return null;
  const s = str.replace(/=+$/, "");
  if (!s.length || s.length % 4 === 1) return null;
  const outLen = Math.floor((s.length * 3) / 4);
  const out = new Uint8Array(outLen);
  let oi = 0;
  for (let i = 0; i < s.length; i += 4) {
    const c0 = s.charCodeAt(i);
    const c1 = s.charCodeAt(i + 1);
    const c2 = i + 2 < s.length ? s.charCodeAt(i + 2) : -1;
    const c3 = i + 3 < s.length ? s.charCodeAt(i + 3) : -1;
    if (c0 > 127 || c1 > 127 || c2 > 127 || c3 > 127) return null;
    const v0 = B64U_LUT[c0];
    const v1 = B64U_LUT[c1];
    const v2 = c2 >= 0 ? B64U_LUT[c2] : 0;
    const v3 = c3 >= 0 ? B64U_LUT[c3] : 0;
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;
    if (c2 < 0 && (v1 & 0x0f) !== 0) return null;
    if (c2 >= 0 && c3 < 0 && (v2 & 0x03) !== 0) return null;
    const n = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[oi++] = (n >>> 16) & 255;
    if (c2 >= 0 && oi < outLen) out[oi++] = (n >>> 8) & 255;
    if (c3 >= 0 && oi < outLen) out[oi++] = n & 255;
  }
  return out;
}

/**
 * Parse and structurally validate an offline Pro license key (`NSPRO-<payload>.<sig>`).
 * @param {string} raw
 */
export function parseLicenseKey(raw) {
  const text = String(raw || "").replace(/\s+/g, "");
  if (!text.startsWith(PRO_KEY_PREFIX)) return null;
  const body = text.slice(PRO_KEY_PREFIX.length);
  const dot = body.indexOf(".");
  if (dot <= 0 || body.indexOf(".", dot + 1) !== -1) return null;
  const payloadB64 = body.slice(0, dot);
  const sigB64 = body.slice(dot + 1);
  const payloadBytes = base64UrlDecode(payloadB64);
  const sigBytes = base64UrlDecode(sigB64);
  if (!payloadBytes || !sigBytes || sigBytes.length !== 64) return null;
  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(payloadBytes));
  } catch {
    return null;
  }
  if (!payload || typeof payload !== "object") return null;
  if (payload.p !== PRO_PRODUCT_ID || payload.v !== 1) return null;
  if (!YMD_RE.test(String(payload.updatesUntil || ""))) return null;
  return {
    key: text,
    payloadB64,
    sigBytes,
    payload,
    signingInput: `${PRO_KEY_PREFIX}${payloadB64}`,
  };
}

/**
 * Verify an Ed25519-signed offline Pro license key against the embedded public key and build date.
 * @param {string} raw
 * @param {{ subtle?: SubtleCrypto | null, buildDate?: string, pubKeyJwk?: JsonWebKey }} [opts]
 * @returns {Promise<{ status: string, valid: boolean, reason?: string, updatesUntil?: string, issued?: string, tier?: string, id?: string, verifiedAt?: string }>}
 */
export async function verifyLicenseKey(raw, { subtle = null, buildDate = PRO_BUILD_DATE, pubKeyJwk = PRO_PUBLIC_KEY_JWK } = {}) {
  const parsed = parseLicenseKey(raw);
  if (!parsed) return Object.freeze({ status: "invalid", valid: false, reason: "malformed_key" });
  if (!subtle || typeof subtle.importKey !== "function" || typeof subtle.verify !== "function") {
    return Object.freeze({ status: "invalid", valid: false, reason: "crypto_unavailable" });
  }
  let key;
  try {
    key = await subtle.importKey("jwk", pubKeyJwk, { name: "Ed25519" }, false, ["verify"]);
  } catch (err) {
    if (err?.name === "NotSupportedError") {
      return Object.freeze({ status: "invalid", valid: false, reason: "crypto_unavailable" });
    }
    return Object.freeze({ status: "invalid", valid: false, reason: "bad_signature" });
  }
  let ok = false;
  try {
    const msgBytes = new TextEncoder().encode(parsed.signingInput);
    const sigCopy = new Uint8Array(parsed.sigBytes);
    ok = await subtle.verify("Ed25519", key, sigCopy, msgBytes);
  } catch {
    ok = false;
  }
  if (!ok) return Object.freeze({ status: "invalid", valid: false, reason: "bad_signature" });

  const updatesUntil = String(parsed.payload.updatesUntil);
  const issued = typeof parsed.payload.issued === "string" ? parsed.payload.issued : "";
  const tier = typeof parsed.payload.tier === "string" ? parsed.payload.tier : "early";
  const id = typeof parsed.payload.id === "string" ? parsed.payload.id : "";
  const bDate = YMD_RE.test(String(buildDate || "")) ? String(buildDate) : PRO_BUILD_DATE;
  if (bDate > updatesUntil) {
    return Object.freeze({
      status: "update_expired",
      valid: false,
      reason: "update_window_ended",
      updatesUntil,
      issued,
      tier,
      id,
    });
  }
  return Object.freeze({
    status: "active",
    valid: true,
    updatesUntil,
    issued,
    tier,
    id,
    verifiedAt: bDate,
  });
}

/**
 * Parse a strict `YYYY-MM-DD` string into UTC midnight milliseconds, or `null` if empty/invalid.
 * @param {string} ymd
 * @returns {number | null}
 */
export function parseYmdUtcMs(ymd) {
  const s = String(ymd || "").trim();
  if (!YMD_RE.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const dt = new Date(ms);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return ms;
}

/**
 * Compute 14-day trial progress starting from the 2nd Review open, with anti-reset fallback
 * and optional `gateStartDate` grandfathering for preview users.
 * @param {{ trialStart?: number | null, reviewOpens?: number, hasRecord?: boolean, earliestArtifactMs?: number | null, nowMs?: number, trialDays?: number, gateStartDate?: string }} [opts]
 */
export function computeTrialStatus({
  trialStart = null,
  reviewOpens = 0,
  hasRecord = false,
  earliestArtifactMs = null,
  nowMs = Date.now(),
  trialDays = PRO_TRIAL_DAYS,
  gateStartDate = PRO_GATE_START_DATE,
} = {}) {
  const opens = Number.isFinite(Number(reviewOpens)) && Number(reviewOpens) >= 0
    ? Math.floor(Number(reviewOpens))
    : 0;
  let rawAnchorMs = null;
  if (Number.isFinite(trialStart) && trialStart > 0) {
    rawAnchorMs = Math.min(Number(trialStart), Number(nowMs));
  } else if (!hasRecord && Number.isFinite(earliestArtifactMs) && earliestArtifactMs > 0) {
    rawAnchorMs = Number(earliestArtifactMs);
  }
  if (rawAnchorMs == null) {
    return Object.freeze({
      started: false,
      anchorMs: null,
      daysUsed: 0,
      daysLeft: trialDays,
      expired: false,
      reviewOpens: opens,
    });
  }
  const gateStartMs = parseYmdUtcMs(gateStartDate);
  const anchorMs = gateStartMs != null ? Math.max(rawAnchorMs, gateStartMs) : rawAnchorMs;
  const elapsedMs = Math.max(0, Number(nowMs) - anchorMs);
  const daysUsed = Math.floor(elapsedMs / DAY_MS);
  const daysLeft = Math.max(0, trialDays - daysUsed);
  return Object.freeze({
    started: true,
    anchorMs,
    daysUsed,
    daysLeft,
    expired: elapsedMs >= trialDays * DAY_MS,
    reviewOpens: Math.max(opens, PRO_TRIAL_TRIGGER_OPENS),
  });
}

/**
 * Evaluate scoped Pro access without a single global `isPro()` gate.
 * @param {{ status?: string, valid?: boolean, updatesUntil?: string, tier?: string, verifiedAt?: string } | null | undefined} grant
 * @param {{ started?: boolean, daysLeft?: number, expired?: boolean } | null | undefined} trial
 * @param {{ scope?: string, buildDate?: string, enforce?: boolean }} [opts]
 */
export function evaluateProAccess(grant, trial, { scope = "review", buildDate = PRO_BUILD_DATE, enforce = PRO_ENFORCE_LOCK } = {}) {
  const bDate = YMD_RE.test(String(buildDate || "")) ? String(buildDate) : PRO_BUILD_DATE;
  const trialLeft = Number.isFinite(trial?.daysLeft) ? trial.daysLeft : PRO_TRIAL_DAYS;
  const trialStarted = Boolean(trial?.started);
  if (grant && grant.valid === true && grant.status === "active" && typeof grant.updatesUntil === "string" && bDate <= grant.updatesUntil && grant.verifiedAt === bDate) {
    return Object.freeze({
      allowed: true,
      mode: "licensed",
      scope,
      updatesUntil: grant.updatesUntil,
      tier: grant.tier || "early",
      trialDaysLeft: trialLeft,
      trialStarted,
      enforced: Boolean(enforce),
    });
  }
  if (grant && grant.status === "update_expired") {
    return Object.freeze({
      allowed: !enforce,
      mode: "update_expired",
      scope,
      updatesUntil: grant.updatesUntil || "",
      tier: grant.tier || "early",
      trialDaysLeft: trialLeft,
      trialStarted,
      enforced: Boolean(enforce),
    });
  }
  if (!enforce) {
    return Object.freeze({
      allowed: true,
      mode: "preview",
      scope,
      updatesUntil: "",
      tier: "",
      trialDaysLeft: trialLeft,
      trialStarted,
      enforced: false,
    });
  }
  if (!trialStarted || !trial?.expired) {
    return Object.freeze({
      allowed: true,
      mode: "trial",
      scope,
      updatesUntil: "",
      tier: "",
      trialDaysLeft: trialLeft,
      trialStarted,
      enforced: true,
    });
  }
  return Object.freeze({
    allowed: false,
    mode: "locked",
    scope,
    updatesUntil: "",
    tier: "",
    trialDaysLeft: 0,
    trialStarted: true,
    enforced: true,
  });
}
