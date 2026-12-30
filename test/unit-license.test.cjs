const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const lic = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/license.js")).href);
  const svc = await import(pathToFileURL(path.join(ROOT_DIR, "src/plugin/license-service.js")).href);
  const cli = await import(pathToFileURL(path.join(ROOT_DIR, "scripts/issue-license.mjs")).href);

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

    // Activation and removal take effect only after the vault accepts the write.
    let record = null;
    let writable = false;
    const plugin = {
      proLicensePath: "cfg/pro-license.json",
      app: { vault: { adapter: {} } },
      host: {
        subtle: {
          importKey: (format, _embeddedKey, ...args) => webcrypto.subtle.importKey(format, pubJwk, ...args),
          verify: (...args) => webcrypto.subtle.verify(...args),
        },
        readVaultJson: async () => record,
        async writeVaultJson(_adapter, _path, data) {
          if (!writable) return false;
          record = data;
          return true;
        },
      },
    };
    const initial = await svc.initProLicense(plugin);
    assert.equal((await svc.activateProLicense(plugin, validKey)).status, "storage_error");
    assert.equal(plugin._proState, initial);
    assert.equal(record, null);

    writable = true;
    assert.equal((await svc.activateProLicense(plugin, validKey)).status, "active");
    assert.equal(record.key, validKey);
    assert.equal((await svc.initProLicense(plugin)).grant.status, "active");

    // Multi-line wrapped / whitespace-padded key verifies cleanly and saves canonical single-line form
    const wrappedKey = `  ${validKey.slice(0, 48)}\n  ${validKey.slice(48, 120)}\r\n${validKey.slice(120)}  `;
    assert.equal((await svc.activateProLicense(plugin, wrappedKey)).status, "active");
    assert.equal(record.key, validKey);

    // Submitting an invalid/tampered key while licensed does NOT overwrite stored key or revoke license
    const prevKey = record.key;
    assert.equal((await svc.activateProLicense(plugin, tampered)).status, "invalid");
    assert.equal(record.key, prevKey);
    assert.equal(svc.checkProScope(plugin, "review").mode, "licensed");

    // touchProTrialStart with an active local key and trialStart=null performs 0 writes
    let touchWrites = 0;
    const activeNoTrialPlugin = {
      proLicensePath: "cfg/pro-license.json",
      app: { vault: { adapter: {} } },
      host: {
        subtle: plugin.host.subtle,
        readVaultJson: async () => ({ v: 1, key: validKey, trialStart: null, reviewOpens: 0 }),
        writeVaultJson: async () => { touchWrites += 1; return true; },
      },
    };
    const stNoTrial = await svc.initProLicense(activeNoTrialPlugin);
    assert.equal(stNoTrial.grant.status, "active");
    await svc.touchProTrialStart(activeNoTrialPlugin);
    assert.equal(touchWrites, 0);

    // touchProTrialStart awaits in-flight _proInit instead of double-initializing and performs 0 writes for active key
    let initReads = 0;
    let resolveInFlight;
    const inFlightPlugin = {
      proLicensePath: "cfg/pro-license.json",
      app: { vault: { adapter: {} } },
      host: {
        subtle: plugin.host.subtle,
        readVaultJson: async () => { initReads += 1; return { v: 1, key: validKey, trialStart: null, reviewOpens: 0 }; },
        writeVaultJson: async () => { touchWrites += 1; return true; },
      },
    };
    inFlightPlugin._proInit = new Promise((res) => { resolveInFlight = res; });
    const pendingTouch = svc.touchProTrialStart(inFlightPlugin);
    inFlightPlugin._proState = stNoTrial;
    resolveInFlight(stNoTrial);
    const touched = await pendingTouch;
    assert.equal(touched.grant.status, "active");
    assert.equal(initReads, 0);
    assert.equal(touchWrites, 0);

    // 1b. NotSupportedError during importKey returns crypto_unavailable (not bad_signature)
    const unsupportedSubtle = {
      importKey: async () => { throw Object.assign(new Error("Ed25519 unsupported"), { name: "NotSupportedError" }); },
      verify: async () => true,
    };
    const unsupportedRes = await lic.verifyLicenseKey(validKey, { subtle: unsupportedSubtle, buildDate: "2026-12-04", pubKeyJwk: pubJwk });
    assert.equal(unsupportedRes.status, "invalid");
    assert.equal(unsupportedRes.reason, "crypto_unavailable");

    // 1c. initProLicense falls back to host.safeNode("crypto").webcrypto.subtle when globalThis.crypto is unavailable
    const cryptoDesc = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    try {
      if (cryptoDesc?.configurable) {
        Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
      }
      const fallbackPlugin = {
        proLicensePath: "cfg/pro-license.json",
        app: { vault: { adapter: {} } },
        host: {
          safeNode: (id) => (id === "crypto" ? {
            webcrypto: {
              subtle: {
                importKey: (format, _emb, ...args) => webcrypto.subtle.importKey(format, pubJwk, ...args),
                verify: (...args) => webcrypto.subtle.verify(...args),
              },
            },
          } : null),
          readVaultJson: async () => ({ v: 1, key: validKey, trialStart: null, reviewOpens: 0 }),
          writeVaultJson: async () => true,
        },
      };
      const fbState = await svc.initProLicense(fallbackPlugin);
      assert.equal(fbState.grant.status, "active");
    } finally {
      if (cryptoDesc?.configurable) Object.defineProperty(globalThis, "crypto", cryptoDesc);
    }

    writable = false;
    assert.equal(await svc.clearProLicense(plugin), null);
    assert.equal(svc.checkProScope(plugin).mode, "licensed");
    writable = true;
    assert.equal((await svc.clearProLicense(plugin)).key, "");
    assert.equal(record.key, "");
  }

  // 3. computeTrialStatus 2nd-open semantics, anti-reset fallback, and PRO_GATE_START_DATE grandfathering
  {
    const DAY_MS = 86400000;
    const now = Date.UTC(2026, 11, 20);
    const t0 = lic.computeTrialStatus({ nowMs: now });
    assert.equal(t0.started, false);
    assert.equal(t0.daysLeft, 14);
    assert.equal(t0.expired, false);
    assert.equal(t0.reviewOpens, 0);

    // 1st open recorded (hasRecord=true, trialStart=null) with existing overview artifact does NOT start countdown
    const tFirstOpen = lic.computeTrialStatus({
      trialStart: null,
      reviewOpens: 1,
      hasRecord: true,
      earliestArtifactMs: now - 16 * DAY_MS,
      nowMs: now,
    });
    assert.equal(tFirstOpen.started, false);
    assert.equal(tFirstOpen.reviewOpens, 1);
    assert.equal(tFirstOpen.daysLeft, 14);
    assert.equal(tFirstOpen.expired, false);

    // Cleared pro-license.json (hasRecord=false, trialStart=null) with 16-day-old artifact triggers anti-reset -> expired
    const oldArtifact = now - 16 * DAY_MS;
    const t1 = lic.computeTrialStatus({
      trialStart: null,
      hasRecord: false,
      earliestArtifactMs: oldArtifact,
      nowMs: now,
      gateStartDate: "",
    });
    assert.equal(t1.started, true);
    assert.equal(t1.anchorMs, oldArtifact);
    assert.equal(t1.daysLeft, 0);
    assert.equal(t1.expired, true);

    // Explicit 2nd-open trialStart is NOT backdated to an earlier overview-cache.json from the 1st free open
    const t2 = lic.computeTrialStatus({
      trialStart: now - 2 * DAY_MS,
      reviewOpens: 2,
      hasRecord: true,
      earliestArtifactMs: now - 5 * DAY_MS,
      nowMs: now,
    });
    assert.equal(t2.started, true);
    assert.equal(t2.daysUsed, 2);
    assert.equal(t2.daysLeft, 12);
    assert.equal(t2.expired, false);

    // Grandfathering via PRO_GATE_START_DATE gives old preview users a full 14-day trial from gate launch
    assert.equal(lic.parseYmdUtcMs(""), null);
    assert.equal(lic.parseYmdUtcMs("2026-02-30"), null);
    const gateDate = "2027-01-01";
    const gateMs = lic.parseYmdUtcMs(gateDate);
    assert.equal(gateMs, Date.UTC(2027, 0, 1));

    const gfStart = lic.computeTrialStatus({
      trialStart: Date.UTC(2026, 10, 1),
      hasRecord: true,
      nowMs: gateMs,
      gateStartDate: gateDate,
    });
    assert.equal(gfStart.anchorMs, gateMs);
    assert.equal(gfStart.daysLeft, 14);
    assert.equal(gfStart.expired, false);

    const gfAfter14 = lic.computeTrialStatus({
      trialStart: null,
      hasRecord: false,
      earliestArtifactMs: Date.UTC(2026, 10, 1),
      nowMs: gateMs + 14 * DAY_MS,
      gateStartDate: gateDate,
    });
    assert.equal(gfAfter14.anchorMs, gateMs);
    assert.equal(gfAfter14.daysLeft, 0);
    assert.equal(gfAfter14.expired, true);

    const newAfterGate = lic.computeTrialStatus({
      trialStart: gateMs + 5 * DAY_MS,
      hasRecord: true,
      nowMs: gateMs + 8 * DAY_MS,
      gateStartDate: gateDate,
    });
    assert.equal(newAfterGate.anchorMs, gateMs + 5 * DAY_MS);
    assert.equal(newAfterGate.daysUsed, 3);
    assert.equal(newAfterGate.daysLeft, 11);
  }

  // 4. evaluateProAccess scoped checks in preview (enforce=false) and enforced (enforce=true) modes
  {
    const activeGrant = { status: "active", valid: true, updatesUntil: "2027-06-05", tier: "early", verifiedAt: "2026-12-04" };
    const expiredGrant = { status: "update_expired", valid: false, updatesUntil: "2026-11-01", tier: "early" };
    const unstartedTrial = { started: false, daysLeft: 14, expired: false };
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

    // 1st-open pre-trial (started=false) stays allowed with trialStarted=false
    const pFirst = lic.evaluateProAccess(null, unstartedTrial, { scope: "review", buildDate: "2026-12-04", enforce: true });
    assert.equal(pFirst.allowed, true);
    assert.equal(pFirst.mode, "trial");
    assert.equal(pFirst.trialStarted, false);

    // Active trial allowed under enforce=true with trialStarted=true
    const p4 = lic.evaluateProAccess(null, freshTrial, { scope: "overview", buildDate: "2026-12-04", enforce: true });
    assert.equal(p4.allowed, true);
    assert.equal(p4.mode, "trial");
    assert.equal(p4.trialStarted, true);

    // Update-expired key blocked on newer build when enforce=true
    const p5 = lic.evaluateProAccess(expiredGrant, expiredTrial, { scope: "review", buildDate: "2026-12-04", enforce: true });
    assert.equal(p5.allowed, false);
    assert.equal(p5.mode, "update_expired");
  }

  // 5. license-service.js 2nd-open counter, concurrency coalescing, and anti-reset persistence
  {
    const files = new Map();
    const stats = new Map();
    let writes = 0;
    const adapter = {
      async stat(p) { return stats.get(p) || null; },
      async read(p) {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p);
      },
      async write(p, s) { files.set(p, s); },
    };
    const plugin = {
      proLicensePath: "cfg/pro-license.json",
      overviewCachePath: "cfg/overview-cache.json",
      overviewMetaPath: "cfg/overview-meta.json",
      app: { vault: { adapter } },
      host: {
        subtle: webcrypto.subtle,
        async readVaultJson(ad, p, fb = null) {
          try { return JSON.parse(await ad.read(p)); } catch { return fb; }
        },
        async writeVaultJson(ad, p, data) {
          writes += 1;
          await ad.write(p, JSON.stringify(data));
          return true;
        },
      },
    };

    const s0 = await svc.initProLicense(plugin);
    assert.equal(s0.hasRecord, false);
    assert.equal(s0.reviewOpens, 0);
    assert.equal(s0.trial.started, false);

    // 1st open records reviewOpens=1 without starting countdown
    const s1 = await svc.touchProTrialStart(plugin);
    assert.equal(s1.hasRecord, true);
    assert.equal(s1.reviewOpens, 1);
    assert.equal(s1.trial.started, false);
    assert.equal(s1.trialStart, null);
    assert.equal(writes, 1);

    // Even if overview-cache.json gets created during the 1st open, reloading before 2nd open stays unstarted
    const gateMs = lic.parseYmdUtcMs(lic.PRO_GATE_START_DATE);
    const previewArtifactMs = gateMs - 16 * 86400000;
    stats.set(plugin.overviewCachePath, { ctime: previewArtifactMs, mtime: previewArtifactMs });
    const sReload = await svc.initProLicense(plugin);
    assert.equal(sReload.trial.started, false);
    assert.equal(sReload.reviewOpens, 1);

    // Concurrent 2nd open coalesces cleanly to reviewOpens=2 and starts trial once
    const [s2a, s2b] = await Promise.all([svc.touchProTrialStart(plugin), svc.touchProTrialStart(plugin)]);
    assert.equal(writes, 2);
    assert.equal(s2a.reviewOpens, 2);
    assert.equal(s2b.reviewOpens, 2);
    assert.equal(s2a.trial.started, true);
    assert.equal(s2a.trial.daysLeft, 14);
    assert.ok(Number.isFinite(s2a.trialStart));

    // 3rd open does not write or reset anchor
    const s3 = await svc.touchProTrialStart(plugin);
    assert.equal(writes, 2);
    assert.equal(s3.trialStart, s2a.trialStart);

    // Deleting pro-license.json while old overview-cache.json exists triggers anti-reset
    // and applies PRO_GATE_START_DATE grandfathering for preview-era artifacts.
    assert.equal(lic.PRO_ENFORCE_LOCK, true);
    assert.equal(lic.PRO_GATE_START_DATE, "2026-12-04");
    files.delete(plugin.proLicensePath);
    const sReset = await svc.initProLicense(plugin, { nowMs: gateMs + 1000 });
    assert.equal(sReset.hasRecord, false);
    assert.equal(sReset.trial.started, true);
    assert.equal(sReset.trial.anchorMs, gateMs);
    assert.equal(sReset.trial.daysLeft, 14);
    assert.equal(sReset.trial.expired, false);

    // Live wall-clock initProLicense(plugin) must match computeTrialStatus on the current clock.
    const liveNowMs = Date.now();
    const sLive = await svc.initProLicense(plugin);
    const expectedLive = lic.computeTrialStatus({
      trialStart: null,
      hasRecord: false,
      earliestArtifactMs: previewArtifactMs,
      gateStartDate: lic.PRO_GATE_START_DATE,
      nowMs: liveNowMs,
    });
    assert.equal(sLive.trial.anchorMs, gateMs);
    assert.equal(sLive.trial.daysLeft, expectedLive.daysLeft);
    assert.equal(sLive.trial.expired, expectedLive.expired);

    // 14 days after PRO_GATE_START_DATE, default evaluateProAccess (enforced) locks access.
    const tLocked = lic.computeTrialStatus({
      trialStart: null,
      hasRecord: false,
      earliestArtifactMs: previewArtifactMs,
      nowMs: gateMs + 14 * 86400000,
    });
    const gated = lic.evaluateProAccess(null, tLocked, { scope: "review" });
    assert.equal(gated.allowed, false);
    assert.equal(gated.mode, "locked");

    // 5b. PRO_SCOPES, PRO_FEATURE_REGISTRY, resolveProLockMessageKey & requireProFeature unified gate
    assert.deepEqual(Object.values(lic.PRO_SCOPES).sort(), ["ai-planner", "focus-view", "overview", "overview-stream", "review", "spiral-25d"]);
    assert.equal(lic.getProFeatureSpec(lic.PRO_SCOPES.SPIRAL_25D).lockedNoticeKey, "pro.spiral_25d_locked_notice");
    assert.equal(lic.getProFeatureSpec(lic.PRO_SCOPES.OVERVIEW_STREAM).lockedNoticeKey, "pro.overview_stream_locked_notice");
    assert.equal(lic.getProFeatureSpec(lic.PRO_SCOPES.FOCUS_VIEW).lockedNoticeKey, "pro.focus_view_locked_notice");
    assert.equal(lic.getProFeatureSpec("unknown-scope").scope, lic.PRO_SCOPES.REVIEW);
    assert.equal(lic.resolveProLockMessageKey({ mode: "locked", reason: "device_unbound" }, "spiral-25d"), "pro.online_unbound");
    assert.equal(lic.resolveProLockMessageKey({ mode: "locked", reason: "service_unavailable" }, "ai-planner"), "pro.online_unavailable");
    assert.equal(lic.resolveProLockMessageKey({ mode: "update_expired" }, "spiral-25d"), "pro.spiral_25d_expired_notice");
    assert.equal(lic.resolveProLockMessageKey({ mode: "locked" }, "spiral-25d"), "pro.spiral_25d_locked_notice");
    assert.equal(lic.resolveProLockMessageKey({ mode: "update_expired" }, "overview-stream"), "pro.overview_stream_expired_notice");
    assert.equal(lic.resolveProLockMessageKey({ mode: "locked" }, "overview-stream"), "pro.overview_stream_locked_notice");
    assert.equal(lic.resolveProLockMessageKey({ mode: "update_expired" }, "focus-view"), "pro.focus_view_expired_notice");
    assert.equal(lic.resolveProLockMessageKey({ mode: "locked" }, "focus-view"), "pro.focus_view_locked_notice");

    const gateNotices = [];
    const gateModals = [];
    files.delete(plugin.proLicensePath);
    stats.clear();
    plugin._proState = await svc.initProLicense(plugin);
    plugin.checkProScope = (scope) => svc.checkProScope(plugin, scope);
    plugin.touchProTrialStart = () => svc.touchProTrialStart(plugin);
    plugin.notifyProNotice = (key) => gateNotices.push(key);
    plugin.openProModal = (scope, onChanged) => gateModals.push({ scope, onChanged });

    // 1st open via requireProFeature: allowed, records reviewOpens=1 without starting countdown
    const g1 = await svc.requireProFeature(plugin, lic.PRO_SCOPES.SPIRAL_25D);
    assert.equal(g1.allowed, true);
    assert.equal(plugin._proState.reviewOpens, 1);
    assert.equal(plugin._proState.trial.started, false);
    assert.equal(gateModals.length, 0);

    // 2nd open starts 14-day trial
    const g2 = await svc.requireProFeature(plugin, lic.PRO_SCOPES.SPIRAL_25D);
    assert.equal(g2.allowed, true);
    assert.equal(plugin._proState.reviewOpens, 2);
    assert.equal(plugin._proState.trial.started, true);

    // Blocked scope via requireProFeature fires scoped notice and opens ProModal("spiral-25d")
    plugin.checkProScope = (scope) => ({ allowed: false, mode: "locked", scope });
    const onChangedCb = () => {};
    const gLocked = await svc.requireProFeature(plugin, lic.PRO_SCOPES.SPIRAL_25D, { onChanged: onChangedCb });
    assert.equal(gLocked.allowed, false);
    assert.equal(gLocked.messageKey, "pro.spiral_25d_locked_notice");
    assert.deepEqual(gateNotices, ["pro.spiral_25d_locked_notice"]);
    assert.equal(gateModals.length, 1);
    assert.equal(gateModals[0].scope, "spiral-25d");
    assert.equal(gateModals[0].onChanged, onChangedCb);

    const streamLocked = await svc.requireProFeature(plugin, lic.PRO_SCOPES.OVERVIEW_STREAM, { onChanged: onChangedCb });
    assert.equal(streamLocked.allowed, false);
    assert.equal(streamLocked.messageKey, "pro.overview_stream_locked_notice");
    assert.equal(gateModals[1].scope, "overview-stream");

    const focusLocked = await svc.requireProFeature(plugin, lic.PRO_SCOPES.FOCUS_VIEW, { onChanged: onChangedCb });
    assert.equal(focusLocked.allowed, false);
    assert.equal(focusLocked.messageKey, "pro.focus_view_locked_notice");
    assert.equal(gateModals[2].scope, "focus-view");
  }

  // 6. License CLI ledger append, lookup, bilingual delivery reply & scrypt+AES-256-GCM key backup
  {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "naut-lic-test-"));
    try {
      const ledgerPath = path.join(tmpDir, "ledger.jsonl");
      cli.appendLedgerRecords(ledgerPath, [
        { issued: "2026-12-04", id: "1122aabb", tier: "early", updatesUntil: "2027-06-05", buyer: "alice@example.com", channel: "wechat", note: "batch1", key: "NSPRO-foo.bar" },
        { issued: "2026-12-04", id: "3344ccdd", tier: "founder", updatesUntil: "2099-12-31", buyer: "bob@example.com", channel: "email", note: "", key: "NSPRO-baz.qux" },
      ]);
      assert.equal(cli.searchLedgerRecords(ledgerPath, "ALICE").length, 1);
      assert.equal(cli.searchLedgerRecords(ledgerPath, "wechat")[0].id, "1122aabb");
      assert.equal(cli.searchLedgerRecords(ledgerPath, "").length, 2);

      const zhMsg = cli.formatDeliveryReply("zh", { key: "NSPRO-demo", updatesUntil: "2027-06-05" });
      const enMsg = cli.formatDeliveryReply("en", { key: "NSPRO-demo", updatesUntil: "2027-06-05" });
      assert.ok(zhMsg.includes("2027-06-05") && zhMsg.includes("klauschen2799@gmail.com"));
      assert.ok(enMsg.includes("2027-06-05") && enMsg.includes("klauschen2799@gmail.com"));

      // Ledger revocation marking by order, by key, idempotency, unmatched append & raw line preservation
      const revokeLedgerPath = path.join(tmpDir, "revoke-ledger.jsonl");
      fs.writeFileSync(
        revokeLedgerPath,
        [
          JSON.stringify({ issued: "2026-12-07", id: "wechat:ord-1", order: "wechat:ord-1", buyer: "u1@example.com", key: "NSR-key1" }),
          "not-valid-json-comment",
          JSON.stringify({ issued: "2026-12-08", id: "wechat:ord-2", order: "wechat:ord-2", buyer: "u2@example.com", key: "NSR-key2" }),
        ].join("\n") + "\n",
        "utf8",
      );
      const r1 = cli.markLedgerRevoked(revokeLedgerPath, { order: "wechat:ord-1", reason: "refund", revokedAt: "2026-12-08T10:00:00.000Z" });
      assert.deepEqual(r1, { updated: 1, alreadyRevoked: 0, appended: false });
      const r2 = cli.markLedgerRevoked(revokeLedgerPath, { code: "NSR-key2", reason: "dispute", revokedAt: "2026-12-08T10:05:00.000Z" });
      assert.deepEqual(r2, { updated: 1, alreadyRevoked: 0, appended: false });
      const rDup = cli.markLedgerRevoked(revokeLedgerPath, { order: "wechat:ord-1", reason: "later-reason", revokedAt: "2026-12-09T00:00:00.000Z" });
      assert.deepEqual(rDup, { updated: 0, alreadyRevoked: 1, appended: false });
      const rUnmatched = cli.markLedgerRevoked(revokeLedgerPath, { order: "creem:ord-3", reason: "refund.created", revokedAt: "2026-12-08T10:10:00.000Z" });
      assert.deepEqual(rUnmatched, { updated: 0, alreadyRevoked: 0, appended: true });

      const outLines = fs.readFileSync(revokeLedgerPath, "utf8").trim().split("\n");
      assert.equal(outLines.length, 4);
      assert.equal(outLines[1], "not-valid-json-comment");
      const rec1 = JSON.parse(outLines[0]);
      assert.equal(rec1.status, "revoked");
      assert.equal(rec1.revokedAt, "2026-12-08T10:00:00.000Z");
      assert.equal(rec1.revokeReason, "refund");
      const rec2 = JSON.parse(outLines[2]);
      assert.equal(rec2.status, "revoked");
      assert.equal(rec2.revokeReason, "dispute");
      const rec3 = JSON.parse(outLines[3]);
      assert.equal(rec3.type, "revocation");
      assert.equal(rec3.order, "creem:ord-3");
      if (process.platform !== "win32") {
        assert.equal(fs.statSync(revokeLedgerPath).mode & 0o777, 0o600);
      }
      assert.equal(cli.searchLedgerRecords(revokeLedgerPath, "revoked").length, 3);
      assert.equal(cli.searchLedgerRecords(revokeLedgerPath, "dispute").length, 1);
      assert.equal(cli.searchLedgerRecords(revokeLedgerPath, "creem:ord-3").length, 1);

      const fakeJwk = { kty: "OKP", crv: "Ed25519", x: lic.PRO_PUBLIC_KEY_JWK.x, d: "test-private-scalar" };
      const enc = cli.encryptPrivateKeyEnvelope(fakeJwk, "strong-passphrase-123");
      const dec = cli.decryptPrivateKeyEnvelope(enc, "strong-passphrase-123");
      assert.deepEqual(dec, fakeJwk);
      assert.throws(() => cli.decryptPrivateKeyEnvelope(enc, "wrong-passphrase"));
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  console.log("PASS unit-license: Ed25519 sign/verify, 2nd-open trial, PRO_GATE_START_DATE grandfathering, CLI ledger/backup & scoped access verified");

  // formatProStatusText surfaces crypto_unavailable guidance cleanly
  const { loadBuiltBundle } = require("./helpers.cjs");
  const pathMod = require("node:path");
  const { ctx: licCtx } = loadBuiltBundle(pathMod.join(__dirname, "..", "main.js"), {
    appendCode: "module.exports.__licUiTest = { formatProStatusText };",
  });
  const { formatProStatusText } = licCtx.module.exports.__licUiTest;
  const cryptoMsg = formatProStatusText({ mode: "trial", trialDaysLeft: 14 }, { grant: { status: "invalid", reason: "crypto_unavailable" } });
  assert.ok(cryptoMsg.includes("Ed25519"), "crypto_unavailable points users to WebView update or NSR online activation");

  // Creem checkout URL and bilingual dual-channel copy parity
  const { PRO_SETTINGS_ZH, PRO_SETTINGS_EN } = await import("../src/i18n/pro-settings.js");
  assert.equal(lic.PRO_CREEM_CHECKOUT_URL, "https://www.creem.io/payment/prod_32sTauJcSojrghSoAxtBb6");
  assert.ok(PRO_SETTINGS_ZH["proPage.btn_buy_creem"] && PRO_SETTINGS_EN["proPage.btn_buy_creem"]);
  assert.ok(PRO_SETTINGS_ZH["proPage.buy_lead"].includes("早鸟") && PRO_SETTINGS_ZH["proPage.buy_lead"].includes("iOS"));
  assert.ok(/Early-bird/i.test(PRO_SETTINGS_EN["proPage.buy_lead"]) && /iOS/.test(PRO_SETTINGS_EN["proPage.buy_lead"]));
  assert.deepEqual(Object.keys(PRO_SETTINGS_ZH).sort(), Object.keys(PRO_SETTINGS_EN).sort());
})();
