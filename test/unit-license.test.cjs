const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const lic = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/license.js")).href);

  // 1. base64UrlEncode / Decode round-trip & malformed rejection
  {
    const raw = new Uint8Array([0, 1, 2, 250, 251, 255, 65, 90]);
    const enc = lic.base64UrlEncode(raw);
    assert.ok(!/[+/=]/.test(enc));
    assert.deepEqual(lic.base64UrlDecode(enc), raw);
    assert.equal(lic.base64UrlDecode("bad!char"), null);
    assert.equal(lic.base64UrlDecode("a"), null);
  }

  // 2. Ed25519 sign -> verifyLicenseKey -> tamper detection -> buildDate <= updatesUntil check
  {
    const kp = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const pubJwk = await webcrypto.subtle.exportKey("jwk", kp.publicKey);
    const makeKey = async (payloadObj) => {
      const payloadB64 = lic.base64UrlEncode(new TextEncoder().encode(JSON.stringify(payloadObj)));
      const msg = `${lic.PRO_KEY_PREFIX}${payloadB64}`;
      const sig = new Uint8Array(await webcrypto.subtle.sign("Ed25519", kp.privateKey, new TextEncoder().encode(msg)));
      return `${msg}.${lic.base64UrlEncode(sig)}`;
    };

    const validKey = await makeKey({
      p: lic.PRO_PRODUCT_ID,
      v: 1,
      tier: "early",
      issued: "2026-12-04",
      updatesUntil: "2027-06-05",
      id: "ab12cd34",
    });

    const ok = await lic.verifyLicenseKey(validKey, {
      subtle: webcrypto.subtle,
      buildDate: "2026-12-04",
      pubKeyJwk: pubJwk,
    });
    assert.equal(ok.status, "active");
    assert.equal(ok.valid, true);
    assert.equal(ok.updatesUntil, "2027-06-05");
    assert.equal(ok.tier, "early");
    assert.equal(ok.id, "ab12cd34");

    // Exact boundary day still active
    const edgeOk = await lic.verifyLicenseKey(validKey, {
      subtle: webcrypto.subtle,
      buildDate: "2027-06-05",
      pubKeyJwk: pubJwk,
    });
    assert.equal(edgeOk.status, "active");
    assert.equal(edgeOk.valid, true);

    // Build released after updatesUntil -> update_expired (does not unlock future builds)
    const exp = await lic.verifyLicenseKey(validKey, {
      subtle: webcrypto.subtle,
      buildDate: "2027-06-06",
      pubKeyJwk: pubJwk,
    });
    assert.equal(exp.status, "update_expired");
    assert.equal(exp.valid, false);
    assert.equal(exp.reason, "update_window_ended");

    // Tampered payload fails signature check
    const parts = validKey.slice(lic.PRO_KEY_PREFIX.length).split(".");
    const tamperedPayload = lic.base64UrlEncode(new TextEncoder().encode(JSON.stringify({
      p: lic.PRO_PRODUCT_ID,
      v: 1,
      tier: "early",
      issued: "2026-12-04",
      updatesUntil: "2099-12-31",
      id: "ab12cd34",
    })));
    const tampered = `${lic.PRO_KEY_PREFIX}${tamperedPayload}.${parts[1]}`;
    const badSig = await lic.verifyLicenseKey(tampered, {
      subtle: webcrypto.subtle,
      buildDate: "2026-12-04",
      pubKeyJwk: pubJwk,
    });
    assert.equal(badSig.status, "invalid");
    assert.equal(badSig.valid, false);
    assert.equal(badSig.reason, "bad_signature");

    // Wrong public key rejects validKey
    const badProd = await lic.verifyLicenseKey(validKey, {
      subtle: webcrypto.subtle,
      buildDate: "2026-12-04",
    });
    assert.equal(badProd.status, "invalid");
    assert.equal(badProd.reason, "bad_signature");

    // Malformed strings rejected safely
    assert.equal((await lic.verifyLicenseKey("not-a-key", { subtle: webcrypto.subtle })).reason, "malformed_key");
  }

  // 3. computeTrialStatus anti-reset cross-anchor behavior
  {
    const now = Date.UTC(2026, 11, 20);
    const t0 = lic.computeTrialStatus({ nowMs: now });
    assert.equal(t0.started, false);
    assert.equal(t0.daysLeft, 14);
    assert.equal(t0.expired, false);

    // Cleared trialStart (null) still anchored by 16-day-old overview-cache artifact -> expired
    const oldArtifact = now - 16 * 86400000;
    const t1 = lic.computeTrialStatus({ trialStart: null, earliestArtifactMs: oldArtifact, nowMs: now });
    assert.equal(t1.started, true);
    assert.equal(t1.anchorMs, oldArtifact);
    assert.equal(t1.daysLeft, 0);
    assert.equal(t1.expired, true);

    // 5 days used -> 9 days left
    const t2 = lic.computeTrialStatus({
      trialStart: now - 2 * 86400000,
      earliestArtifactMs: now - 5 * 86400000,
      nowMs: now,
    });
    assert.equal(t2.daysUsed, 5);
    assert.equal(t2.daysLeft, 9);
    assert.equal(t2.expired, false);
  }

  // 4. evaluateProAccess scoped checks in preview (enforce=false) and enforced (enforce=true) modes
  {
    const activeGrant = { status: "active", valid: true, updatesUntil: "2027-06-05", tier: "early", verifiedAt: "2026-12-04" };
    const expiredGrant = { status: "update_expired", valid: false, updatesUntil: "2026-11-01", tier: "early" };
    const expiredTrial = { started: true, daysLeft: 0, expired: true };
    const freshTrial = { started: true, daysLeft: 10, expired: false };

    // Phase 2 default (enforce=false): allowed across scopes
    const p1 = lic.evaluateProAccess(null, expiredTrial, { scope: "overview", buildDate: "2026-12-04", enforce: false });
    assert.equal(p1.allowed, true);
    assert.equal(p1.mode, "preview");

    // Licensed overrides even expired trial
    const p2 = lic.evaluateProAccess(activeGrant, expiredTrial, { scope: "ai-planner", buildDate: "2026-12-04", enforce: true });
    assert.equal(p2.allowed, true);
    assert.equal(p2.mode, "licensed");

    // Forged grant object without matching verifiedAt fails when enforced
    const forgedGrant = { status: "active", valid: true, updatesUntil: "2099-01-01", verifiedAt: "tampered" };
    const p3 = lic.evaluateProAccess(forgedGrant, expiredTrial, { scope: "review", buildDate: "2026-12-04", enforce: true });
    assert.equal(p3.allowed, false);
    assert.equal(p3.mode, "locked");

    // Active trial allowed under enforce=true
    const p4 = lic.evaluateProAccess(null, freshTrial, { scope: "overview", buildDate: "2026-12-04", enforce: true });
    assert.equal(p4.allowed, true);
    assert.equal(p4.mode, "trial");

    // Update-expired key blocked on newer build when enforce=true
    const p5 = lic.evaluateProAccess(expiredGrant, expiredTrial, { scope: "review", buildDate: "2026-12-04", enforce: true });
    assert.equal(p5.allowed, false);
    assert.equal(p5.mode, "update_expired");
  }

  console.log("PASS unit-license: Ed25519 sign/verify, tamper resistance, update window, anti-reset trial anchor, and scoped access verified");
})();
