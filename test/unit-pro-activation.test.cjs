const assert = require("node:assert/strict");

(async () => {
  const { createActivationService } = await import("../services/pro-activation/service.mjs");
  const {
    refreshOnlineLicense,
    clearOnlineLicense,
    nextOnlineCheckDelayMs,
    ONLINE_PRO_CHECK_INTERVAL_MS,
    ONLINE_PRO_OFFLINE_GRACE_MS,
  } = await import("../src/plugin/online-license.js");
  const { activateProLicense, checkProScope } = await import("../src/plugin/license-service.js");
  const { PRO_BUILD_DATE, PRO_KEY_PREFIX, base64UrlEncode } = await import("../src/core/license.js");
  const { webcrypto } = require("node:crypto");
  const data = new Map();
  let now = Date.UTC(2026, 11, 4);
  const messages = [];
  const store = {
    async read(key) {
      const entry = data.get(key);
      if (!entry || entry.expires <= now) return null;
      return entry.value;
    },
    async create(key, value, ttl) {
      if (data.get(key)?.expires > now) return false;
      data.set(key, { value, expires: ttl ? now + ttl * 1000 : Infinity });
      return true;
    },
    async replace(key, expected, value, opts) {
      const entry = data.get(key);
      if (!entry || entry.expires <= now || entry.value !== expected) return false;
      if (value === null) data.delete(key);
      else data.set(key, { ...entry, value, expires: opts?.persist ? Infinity : entry.expires });
      return true;
    },
  };
  const service = createActivationService({
    secret: "test-only-signing-secret-with-32-bytes",
    adminToken: "test-only-admin-secret-with-32-bytes",
    store,
    sendCode: async (email, otp) => messages.push({ email, otp }),
  });
  const call = (action, params, token) => service({ action, ...params }, token);
  const buyer = "buyer@example.test";
  const order = { order: "wechat:paid-123", email: buyer, updatesUntil: "2027-07-01" };
  await assert.rejects(call("issue", order, "invalid"), { status: 401 });
  const [first, retry] = await Promise.all([call("issue", order, "test-only-admin-secret-with-32-bytes"), call("issue", order, "test-only-admin-secret-with-32-bytes")]);
  assert.equal(first.code, retry.code, "repeated allocation returns the same code");
  await assert.rejects(call("issue", { ...order, email: "other@example.test" }, "test-only-admin-secret-with-32-bytes"), { status: 409 });

  await assert.rejects(call("request", { code: first.code, email: "other@example.test" }), { status: 404 });
  assert.equal(messages.length, 0, "a shared code cannot authorize a different email");
  async function session() {
    const { challenge } = await call("request", { code: first.code, email: buyer });
    assert.equal(messages.at(-1).email, buyer);
    const { otp } = messages.at(-1);
    await assert.rejects(call("verify", { challenge, otp: otp === "000000" ? "000001" : "000000" }), { status: 401 });
    const { token } = await call("verify", { challenge, otp });
    await assert.rejects(call("verify", { challenge, otp }), { status: 401 });
    return token;
  }
  const token = await session();
  await assert.rejects(call("request", { code: first.code, email: buyer }), { status: 429 });
  const id = (letter) => letter.repeat(32);
  const [a, b, c] = await Promise.allSettled([
    call("bind", { device: id("a"), name: "Mac" }, token),
    call("bind", { device: id("b"), name: "Windows" }, token),
    call("bind", { device: id("c"), name: "New Mac" }, token),
  ]);
  assert.equal([a, b, c].filter(result => result.status === "fulfilled").length, 2);
  assert.equal([a, b, c].find(result => result.status === "rejected").reason.status, 409);
  const firstDevice = a.value || b.value || c.value;
  const again = await call("bind", { device: firstDevice.device, name: "Same machine, another vault" }, token);
  assert.equal(again.token, firstDevice.token, "activation on the same device does not consume a slot or invalidate its other vault");
  const devices = await call("devices", {}, token);
  assert.equal(devices.devices.length, 2);
  await assert.rejects(call("devices", {}, firstDevice.token), { status: 401 });
  assert.equal((await call("check", { license: firstDevice.license, device: firstDevice.device }, firstDevice.token)).updatesUntil, "2027-07-01");

  now += 61_000;
  const recoveryToken = await session();
  await call("unbind", { device: firstDevice.device }, recoveryToken);
  await assert.rejects(call("check", { license: firstDevice.license, device: firstDevice.device }, firstDevice.token), { status: 401 });
  const replacement = await call("bind", { device: firstDevice.device, name: "Replacement" }, recoveryToken);
  assert.notEqual(replacement.token, firstDevice.token, "a saved credential stays revoked after registering the same device again");
  assert.equal((await call("devices", {}, recoveryToken)).devices.length, 2);

  now += 61_000;
  const expiring = await call("request", { code: first.code, email: buyer });
  now += 601_000;
  await assert.rejects(call("verify", { challenge: expiring.challenge, otp: messages.at(-1).otp }), { status: 401 });

  const plugin = {
    proActivation: {
      read: async () => replacement,
      check: (binding) => call("check", { license: binding.license, device: binding.device }, binding.token),
    },
  };
  await refreshOnlineLicense(plugin);
  assert.equal(checkProScope(plugin, "review").mode, "licensed");
  assert.equal(checkProScope(plugin, "ai-planner").allowed, true);
  plugin.proActivation.read = async () => firstDevice;
  await refreshOnlineLicense(plugin);
  assert.equal(checkProScope(plugin, "overview").reason, "device_unbound");
  assert.equal(checkProScope(plugin, "overview").allowed, false);
  plugin._proState = { grant: { status: "active", valid: true, verifiedAt: PRO_BUILD_DATE, updatesUntil: "2099-12-31", tier: "founder" } };
  plugin.proActivation.check = () => assert.fail("a valid legacy key does not trigger an online check");
  await refreshOnlineLicense(plugin);
  assert.equal(checkProScope(plugin, "review").tier, "founder");

  // Cold-start race: _proInit pending resolves to active local NSPRO grant while _onlinePro had stale/unbound state
  let resolveInit;
  const racePlugin = {
    _proState: null,
    _onlinePro: { allowed: false, mode: "locked", reason: "device_unbound" },
    _proInit: new Promise(res => { resolveInit = res; }),
    proActivation: {
      read: () => assert.fail("cold start with active local key must not read online binding"),
      check: () => assert.fail("cold start with active local key must not check online service"),
    },
  };
  const pendingRefresh = refreshOnlineLicense(racePlugin);
  racePlugin._proState = {
    grant: { status: "active", valid: true, verifiedAt: PRO_BUILD_DATE, updatesUntil: "2099-12-31", tier: "founder" },
  };
  resolveInit(racePlugin._proState);
  assert.equal(await pendingRefresh, null);
  assert.equal(racePlugin._onlinePro, null);
  for (const scope of ["review", "overview", "ai-planner"]) {
    const res = checkProScope(racePlugin, scope);
    assert.equal(res.allowed, true);
    assert.equal(res.mode, "licensed");
  }

  // Switching from locked/unbound online binding to a local NSPRO key clears _onlinePro immediately
  const kp = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  const pubJwk = await webcrypto.subtle.exportKey("jwk", kp.publicKey);
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify({
    p: "ns-pro", v: 1, tier: "founder", issued: "2026-12-04", updatesUntil: "2099-12-31", id: "local99",
  })));
  const msg = `${PRO_KEY_PREFIX}${payloadB64}`;
  const sig = new Uint8Array(await webcrypto.subtle.sign("Ed25519", kp.privateKey, new TextEncoder().encode(msg)));
  const localKey = `${msg}.${base64UrlEncode(sig)}`;
  let savedRec = null;
  const switchPlugin = {
    proLicensePath: "cfg/pro-license.json",
    app: { vault: { adapter: {} } },
    _onlinePro: { allowed: false, mode: "locked", reason: "service_unavailable" },
    host: {
      subtle: {
        importKey: (format, _emb, ...args) => webcrypto.subtle.importKey(format, pubJwk, ...args),
        verify: (...args) => webcrypto.subtle.verify(...args),
      },
      readVaultJson: async () => savedRec,
      writeVaultJson: async (_ad, _p, data) => { savedRec = data; return true; },
    },
  };
  assert.equal((await activateProLicense(switchPlugin, localKey)).status, "active");
  assert.equal(switchPlugin._onlinePro, null);
  assert.equal(checkProScope(switchPlugin, "review").mode, "licensed");
  assert.equal(checkProScope(switchPlugin, "review").allowed, true);

  // Malformed server payload (e.g. captive portal HTTP 200 JSON without valid YYYY-MM-DD updatesUntil)
  // must report service_unavailable instead of falsely locking as update_expired, while protecting active trials.
  const portalPlugin = {
    proActivation: {
      read: async () => replacement,
      check: async () => ({ ok: true }),
    },
  };
  await refreshOnlineLicense(portalPlugin);
  assert.equal(portalPlugin._onlinePro.mode, "locked");
  assert.equal(portalPlugin._onlinePro.reason, "service_unavailable");
  assert.equal(checkProScope(portalPlugin, "review").mode, "trial");
  assert.equal(checkProScope(portalPlugin, "review").allowed, true);

  // Online key with expired update window (< PRO_BUILD_DATE) blocks access as update_expired
  const expiredOnlinePlugin = {
    proActivation: {
      read: async () => replacement,
      check: async () => ({ updatesUntil: "2026-01-01" }),
    },
  };
  await refreshOnlineLicense(expiredOnlinePlugin);
  assert.equal(checkProScope(expiredOnlinePlugin, "review").allowed, false);
  assert.equal(checkProScope(expiredOnlinePlugin, "review").mode, "update_expired");

  // Online key overrides an expired local 14-day trial across all Pro scopes
  const expiredTrialOnlinePlugin = {
    _proState: {
      key: "",
      trialStart: Date.UTC(2026, 11, 4),
      reviewOpens: 5,
      hasRecord: true,
      grant: null,
      earliestArtifactMs: null,
    },
    proActivation: {
      read: async () => replacement,
      check: async () => ({ updatesUntil: "2027-07-01" }),
    },
  };
  await refreshOnlineLicense(expiredTrialOnlinePlugin);
  for (const scope of ["review", "overview", "ai-planner"]) {
    const res = checkProScope(expiredTrialOnlinePlugin, scope);
    assert.equal(res.allowed, true);
    assert.equal(res.mode, "licensed");
    assert.equal(res.updatesUntil, "2027-07-01");
  }

  // Offline grace: verified binding tolerates network outage for 7 days, expires afterwards, never applies on device_unbound
  {
    const baseMs = Date.UTC(2026, 11, 7, 12, 0, 0);
    let savedBinding = { ...replacement, updatesUntil: "2027-07-01", lastCheckedAt: baseMs };
    let cleared = false;
    const gracePlugin = {
      proActivation: {
        read: async () => savedBinding,
        save: async (b) => { savedBinding = b; return true; },
        clear: async () => { cleared = true; savedBinding = null; return true; },
        check: async () => { throw Object.assign(new Error("service_unavailable"), { code: "service_unavailable" }); },
      },
    };
    await refreshOnlineLicense(gracePlugin, { nowMs: baseMs + 3 * 86_400_000 });
    const gOk = checkProScope(gracePlugin, "review");
    assert.equal(gOk.allowed, true);
    assert.equal(gOk.mode, "licensed");
    assert.equal(gOk.offlineGrace, true);

    await refreshOnlineLicense(gracePlugin, { nowMs: baseMs + ONLINE_PRO_OFFLINE_GRACE_MS + 60_000 });
    assert.equal(gracePlugin._onlinePro.allowed, false);
    assert.equal(gracePlugin._onlinePro.mode, "locked");
    assert.equal(gracePlugin._onlinePro.reason, "service_unavailable");

    // Active 14-day trial must NOT be locked out by transient service_unavailable
    const trialProtectedPlugin = {
      _proState: {
        key: "",
        trialStart: Date.now() - 2 * 86_400_000,
        reviewOpens: 2,
        hasRecord: true,
        grant: null,
        earliestArtifactMs: null,
      },
      _onlinePro: { allowed: false, mode: "locked", reason: "service_unavailable" },
    };
    assert.equal(checkProScope(trialProtectedPlugin, "review").mode, "trial");
    assert.equal(checkProScope(trialProtectedPlugin, "review").allowed, true);

    // Explicit device_unbound bypasses offline grace immediately
    gracePlugin.proActivation.read = async () => ({ ...replacement, updatesUntil: "2027-07-01", lastCheckedAt: baseMs });
    gracePlugin.proActivation.check = async () => { throw Object.assign(new Error("device_unbound"), { code: "device_unbound" }); };
    await refreshOnlineLicense(gracePlugin, { nowMs: baseMs + 1000 });
    assert.equal(checkProScope(gracePlugin, "review").allowed, false);
    assert.equal(checkProScope(gracePlugin, "review").reason, "device_unbound");

    assert.equal(await clearOnlineLicense(gracePlugin), true);
    assert.equal(cleared, true);
    assert.equal(gracePlugin._onlinePro, null);
  }

  // Throttling via maxAgeMs + non-transient revocation codes (license_not_found/invalid_license/invalid_device) bypass grace
  {
    let checkCalls = 0;
    const baseMs = Date.UTC(2026, 11, 7, 12, 0, 0);
    const cachedPlugin = {
      proActivation: {
        read: async () => ({ ...replacement, updatesUntil: "2027-07-01", lastCheckedAt: baseMs }),
        save: async () => true,
        check: async () => { checkCalls++; return { updatesUntil: "2027-07-01" }; },
      },
    };
    await refreshOnlineLicense(cachedPlugin, { nowMs: baseMs });
    assert.equal(checkCalls, 1);
    await refreshOnlineLicense(cachedPlugin, { nowMs: baseMs + 10_000, maxAgeMs: 55_000 });
    assert.equal(checkCalls, 1, "maxAgeMs skips redundant network check within window");
    await refreshOnlineLicense(cachedPlugin, { nowMs: baseMs + 10_000 });
    assert.equal(checkCalls, 2, "default maxAgeMs=0 forces fresh check");

    for (const code of ["license_not_found", "invalid_license", "invalid_device"]) {
      cachedPlugin.proActivation.check = async () => { throw Object.assign(new Error(code), { code }); };
      await refreshOnlineLicense(cachedPlugin, { nowMs: baseMs + 20_000 });
      const res = checkProScope(cachedPlugin, "review");
      assert.equal(res.allowed, false, `${code} must lock access immediately`);
      assert.equal(res.reason, "device_unbound", `${code} maps to device_unbound without 7-day grace`);
    }
  }

  // Jittered 30-35 min polling helper + smart maxAgeMs cap (30m for fresh licensed, 55s for grace/error/null)
  {
    assert.equal(ONLINE_PRO_CHECK_INTERVAL_MS, 1_800_000);
    assert.equal(nextOnlineCheckDelayMs(() => 0), 1_800_000);
    const maxJitterDelay = nextOnlineCheckDelayMs(() => 0.9999);
    assert.ok(maxJitterDelay >= 1_800_000 && maxJitterDelay < 2_100_000);

    let calls = 0;
    let shouldFail = false;
    let hasBinding = true;
    const baseMs = Date.UTC(2026, 11, 7, 15, 0, 0);
    const smartPlugin = {
      proActivation: {
        read: async () => (hasBinding ? { ...replacement, updatesUntil: "2027-07-01", lastCheckedAt: baseMs } : null),
        save: async () => true,
        check: async () => {
          calls++;
          if (shouldFail) throw Object.assign(new Error("service_unavailable"), { code: "service_unavailable" });
          return { updatesUntil: "2027-07-01" };
        },
      },
    };
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs });
    assert.equal(calls, 1);
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 20 * 60_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 1, "fresh licensed state respects full 30m window");
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 30 * 60_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 2, "re-checks after 30m window expires");

    shouldFail = true;
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 31 * 60_000 });
    assert.equal(smartPlugin._onlinePro.offlineGrace, true);
    assert.equal(calls, 3);
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 31 * 60_000 + 10_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 3, "offlineGrace state skips within 55s retry throttle");
    shouldFail = false;
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 31 * 60_000 + 60_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 4, "offlineGrace state recovers after 55s even when maxAgeMs is 30m");
    assert.equal(smartPlugin._onlinePro.offlineGrace, undefined);

    hasBinding = false;
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 33 * 60_000 });
    assert.equal(smartPlugin._onlinePro, null);
    hasBinding = true;
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 33 * 60_000 + 10_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 4, "null cached state skips within 55s");
    await refreshOnlineLicense(smartPlugin, { nowMs: baseMs + 33 * 60_000 + 60_000, maxAgeMs: ONLINE_PRO_CHECK_INTERVAL_MS });
    assert.equal(calls, 5, "null cached state picks up new cross-vault binding after 55s");
  }

  // Multi-byte UTF-8 token of matching .length (43 chars, 86 bytes) must not throw RangeError in timingSafeEqual
  {
    const utf8Token = "é".repeat(43);
    await assert.rejects(call("issue", order, utf8Token), { status: 401 });
    await assert.rejects(call("check", { license: firstDevice.license, device: firstDevice.device }, utf8Token), { status: 401 });
    await assert.rejects(call("verify", { challenge: "a".repeat(43), otp: "123456" }), { status: 401 });
  }

  // Host pro-activation client handles HTML 200 captive portal cleanly and exposes read-only deviceId()
  {
    const os = require("node:os");
    const fs = require("node:fs");
    const path = require("node:path");
    const { loadBuiltBundle } = require("./helpers.cjs");
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "naut-pro-client-"));
    try {
      const bundle = loadBuiltBundle(path.join(__dirname, "..", "main.js"), {
        obOverrides: {
          requestUrl: async () => ({
            status: 200,
            get json() { throw new SyntaxError("Unexpected token '<'"); },
          }),
        },
        appendCode: "module.exports.__proClientTest = { createProActivationClient };",
      });
      const { createProActivationClient } = bundle.ctx.module.exports.__proClientTest;
      const host = new bundle.core.HostAdapter({ platform: { isDesktopApp: true, isMacOS: true }, nodeRequire: require });
      host.appDataDir = () => tmpDir;
      host.appCacheDir = () => tmpDir;
      const client = createProActivationClient(host);
      assert.equal(await client.deviceId(), "", "deviceId() returns empty without creating files");
      assert.equal(fs.readdirSync(tmpDir).length, 0);
      const devId = "existingDeviceId_0123456789abcdef";
      fs.writeFileSync(path.join(tmpDir, "pro-device-v1.id"), devId, "utf8");
      assert.equal(await client.deviceId(), devId);
      await assert.rejects(client.check({ license: "l", device: devId, token: "t" }), { code: "service_unavailable" });
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }

  // Server request() rolls back resend cooldown + challenge when email delivery transiently fails
  {
    let failMail = true;
    const mailService = createActivationService({
      secret: "test-only-signing-secret-with-32-bytes",
      adminToken: "test-only-admin-secret-with-32-bytes",
      store,
      sendCode: async (email, otp) => {
        if (failMail) throw new Error("resend_down");
        messages.push({ email, otp });
      },
    });
    const issued2 = await mailService({ action: "issue", order: "wechat:mail-retry-1", email: buyer, updatesUntil: "2027-07-01" }, "test-only-admin-secret-with-32-bytes");
    await assert.rejects(mailService({ action: "request", code: issued2.code, email: buyer }), /resend_down/);
    failMail = false;
    const retried = await mailService({ action: "request", code: issued2.code, email: buyer });
    assert.ok(retried.challenge, "immediate retry succeeds after sendCode failure rolls back 60s lock");
  }

  // Service revoke action: auth, validation, tombstone, idempotency, immediate device lock & anti-reissue
  {
    await assert.rejects(call("revoke", { order: "wechat:revoke-test-1" }, "invalid"), { status: 401 });
    await assert.rejects(call("revoke", { order: "wechat:revoke-test-1" }, "é".repeat(43)), { status: 401 });
    const adminTok = "test-only-admin-secret-with-32-bytes";
    await assert.rejects(call("revoke", {}, adminTok), { status: 400 });
    await assert.rejects(call("revoke", { order: "bad order" }, adminTok), { status: 400 });
    await assert.rejects(call("revoke", { code: "NSR-bad" }, adminTok), { status: 400 });
    await assert.rejects(call("revoke", { order: "wechat:never-issued" }, adminTok), { status: 404, code: "license_not_found" });

    const revOrder = "wechat:revoke-test-1";
    const revIssued = await call("issue", { order: revOrder, email: buyer, updatesUntil: "2027-07-01" }, adminTok);
    const otherIssued = await call("issue", { order: "wechat:revoke-other", email: buyer, updatesUntil: "2027-07-01" }, adminTok);
    await assert.rejects(call("revoke", { order: revOrder, code: otherIssued.code }, adminTok), { status: 400, code: "order_code_mismatch" });

    const req1 = await call("request", { code: revIssued.code, email: buyer });
    const ver1 = await call("verify", { challenge: req1.challenge, otp: messages.at(-1).otp });
    const dev1 = await call("bind", { device: id("f"), name: "MacBook" }, ver1.token);
    await call("bind", { device: id("g"), name: "Desktop" }, ver1.token);

    // Keep an active verification session token across revocation
    now += 61_000;
    const req2 = await call("request", { code: revIssued.code, email: buyer });
    const ver2 = await call("verify", { challenge: req2.challenge, otp: messages.at(-1).otp });

    const revRes = await call("revoke", { order: revOrder, reason: "refund" }, adminTok);
    assert.equal(revRes.revoked, true);
    assert.equal(revRes.alreadyRevoked, false);
    assert.equal(revRes.clearedDevices, 2);
    assert.ok(Number.isFinite(Date.parse(revRes.revokedAt)));

    const revAgain = await call("revoke", { code: revIssued.code, reason: "dispute" }, adminTok);
    assert.equal(revAgain.revoked, true);
    assert.equal(revAgain.alreadyRevoked, true);
    assert.equal(revAgain.clearedDevices, 0);
    assert.equal(revAgain.revokedAt, revRes.revokedAt);

    await assert.rejects(call("check", { license: dev1.license, device: dev1.device }, dev1.token), { status: 401, code: "device_unbound" });
    const revokedPlugin = {
      proActivation: {
        read: async () => ({ ...dev1, updatesUntil: "2027-07-01", lastCheckedAt: now }),
        save: async () => true,
        check: (binding) => call("check", { license: binding.license, device: binding.device }, binding.token),
      },
    };
    await refreshOnlineLicense(revokedPlugin, { nowMs: now + 1000 });
    assert.equal(checkProScope(revokedPlugin, "review").allowed, false);
    assert.equal(checkProScope(revokedPlugin, "review").mode, "locked");
    assert.equal(checkProScope(revokedPlugin, "review").reason, "device_unbound");

    const msgCountBefore = messages.length;
    now += 61_000;
    await assert.rejects(call("request", { code: revIssued.code, email: buyer }), { status: 404, code: "license_not_found" });
    assert.equal(messages.length, msgCountBefore, "revoked license sends 0 OTP emails");

    await assert.rejects(call("bind", { device: id("h"), name: "New" }, ver2.token), { status: 404, code: "license_not_found" });
    await assert.rejects(call("devices", {}, ver2.token), { status: 404, code: "license_not_found" });
    await assert.rejects(call("unbind", { device: dev1.device }, ver2.token), { status: 404, code: "license_not_found" });
    await assert.rejects(call("issue", { order: revOrder, email: buyer, updatesUntil: "2027-07-01" }, adminTok), { status: 409, code: "license_revoked" });

    const revByCode = await call("revoke", { code: otherIssued.code, reason: "manual" }, adminTok);
    assert.equal(revByCode.revoked, true);
    assert.equal(revByCode.alreadyRevoked, false);
    assert.equal(revByCode.clearedDevices, 0);
  }

  const { default: handle } = await import("../services/pro-activation/api/nautilus-license.mjs");
  const settings = {
    KV_REST_API_URL: "https://redis.example.test",
    KV_REST_API_TOKEN: "test-redis-token",
    RESEND_API_KEY: "test-mail-token",
    NAUTILUS_LICENSE_FROM: "test@example.test",
    NAUTILUS_LICENSE_SECRET: "test-only-signing-secret-with-32-bytes",
    NAUTILUS_LICENSE_ADMIN_TOKEN: "test-only-admin-secret-with-32-bytes",
  };
  const previous = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]));
  const fetchBefore = globalThis.fetch;
  Object.assign(process.env, settings);
  const rlCounters = new Map();
  try {
    globalThis.fetch = async (url, request) => {
      if (url === "https://api.resend.com/emails") {
        assert.equal(request.headers.Authorization, "Bearer test-mail-token");
        const message = JSON.parse(request.body);
        messages.push({ email: message.to[0], otp: message.text.match(/\d{6}/)[0] });
        return Response.json({ id: "test-delivery" });
      }
      assert.equal(url, settings.KV_REST_API_URL);
      assert.equal(request.headers.Authorization, "Bearer test-redis-token");
      const [command, ...params] = JSON.parse(request.body);
      if (command === "GET") return Response.json({ result: await store.read(params[0]) });
      if (command === "SET") {
        assert.equal(params[2], "NX");
        return Response.json({ result: await store.create(params[0], params[1], params[4]) ? "OK" : null });
      }
      assert.equal(command, "EVAL");
      assert.equal(params[1], 1);
      if (params[0].includes("INCR")) {
        const key = params[2];
        const winSec = Number(params[3]);
        assert.ok(Number.isInteger(winSec) && winSec > 0, `rate-limit TTL must be positive integer, got ${params[3]}`);
        const cur = rlCounters.get(key);
        const entry = !cur || cur.expires <= now ? { count: 0, expires: now + winSec * 1000 } : cur;
        entry.count++;
        rlCounters.set(key, entry);
        return Response.json({ result: [entry.count, Math.max(1, Math.ceil((entry.expires - now) / 1000))] });
      }
      return Response.json({
        result: await store.replace(params[2], params[3], params[4] === "" ? null : params[4], { persist: params[5] === "PERSIST" }) ? 1 : 0,
      });
    };
    const httpRaw = async (action, fields, token, extraHeaders = {}) => {
      const result = { headers: {} };
      await handle({ method: "POST", headers: { authorization: token ? "Bearer " + token : "", ...extraHeaders }, body: { action, ...fields } }, {
        setHeader(name, val) { result.headers[String(name).toLowerCase()] = String(val); },
        status(status) { result.status = status; return this; },
        json(body) { result.body = body; return this; },
      });
      return result;
    };
    const http = async (action, fields, token) => {
      const result = await httpRaw(action, fields, token);
      assert.equal(result.status, 200, result.body?.error);
      return result.body;
    };
    const issued = await http("issue", { ...order, order: "wechat:http-test" }, settings.NAUTILUS_LICENSE_ADMIN_TOKEN);
    const { challenge } = await http("request", { code: issued.code, email: buyer });
    const waitRes = await httpRaw("request", { code: issued.code, email: buyer });
    assert.equal(waitRes.status, 429);
    assert.equal(waitRes.body.error, "resend_wait");
    assert.equal(waitRes.headers["retry-after"], "60");
    const verified = await http("verify", { challenge, otp: messages.at(-1).otp });
    const registered = await http("bind", { device: id("e"), name: "HTTP test" }, verified.token);
    assert.equal((await http("check", { license: registered.license, device: registered.device }, registered.token)).updatesUntil, order.updatesUntil);

    // Per-IP fixed-window rate limiting on request (10 per 600s) + Retry-After header + IP isolation
    for (let i = 0; i < 10; i++) {
      const r = await httpRaw("request", { code: issued.code, email: "other@example.test" }, "", {
        "x-forwarded-for": "203.0.113.10, 10.0.0.1",
      });
      assert.equal(r.status, 404);
    }
    const blocked = await httpRaw("request", { code: issued.code, email: "other@example.test" }, "", {
      "x-forwarded-for": "203.0.113.10, 10.0.0.1",
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error, "rate_limited");
    const ra = Number(blocked.headers["retry-after"]);
    assert.ok(Number.isFinite(ra) && ra >= 1 && ra <= 600);
    const otherIp = await httpRaw("request", { code: issued.code, email: "other@example.test" }, "", {
      "x-real-ip": "203.0.113.11",
    });
    assert.equal(otherIp.status, 404, "separate IP is not affected by another IP's rate limit");

    for (const badAction of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
      const protoRes = await httpRaw(badAction, {}, "", { "x-real-ip": "203.0.113.12" });
      assert.equal(protoRes.status, 400);
      assert.equal(protoRes.body.error, "unknown_action");
    }

    const revHttp = await http("revoke", { order: "wechat:http-test", reason: "refund" }, settings.NAUTILUS_LICENSE_ADMIN_TOKEN);
    assert.equal(revHttp.revoked, true);
    assert.equal(revHttp.alreadyRevoked, false);
    assert.equal(revHttp.clearedDevices, 1);
    const checkRevHttp = await httpRaw("check", { license: registered.license, device: registered.device }, registered.token);
    assert.equal(checkRevHttp.status, 401);
    assert.equal(checkRevHttp.body.error, "device_unbound");
    const reissueHttp = await httpRaw("issue", { ...order, order: "wechat:http-test" }, settings.NAUTILUS_LICENSE_ADMIN_TOKEN);
    assert.equal(reissueHttp.status, 409);
    assert.equal(reissueHttp.body.error, "license_revoked");
  } finally {
    globalThis.fetch = fetchBefore;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  console.log("PASS pro-activation: unique order allocation, email verification, concurrent device limit, replacement and revocation");

  const { createHmac } = require("node:crypto");
  const { createCreemWebhookHandler, POST: liveCreemPost } = await import("../services/pro-activation/api/creem-webhook.mjs");
  const deliveredEmails = [];
  let failNextDelivery = false;
  const webhookSecret = "creem-test-webhook-secret-32-bytes";
  const webhook = createCreemWebhookHandler({
    webhookSecret,
    productId: "prod_nautilus_pro",
    store,
    issueLicense: ({ order, email }) => call("issue", { order, email }, "test-only-admin-secret-with-32-bytes"),
    revokeLicense: ({ order, reason }) => call("revoke", { order, reason }, "test-only-admin-secret-with-32-bytes"),
    sendLicenseEmail: async (payload) => {
      if (failNextDelivery) {
        failNextDelivery = false;
        throw new Error("transient resend error");
      }
      deliveredEmails.push(payload);
    },
  });
  const signCreem = (body) => createHmac("sha256", webhookSecret).update(body).digest("hex");
  const sendWebhook = (bodyObj, sigOverride) => {
    const raw = JSON.stringify(bodyObj);
    const sig = sigOverride ?? signCreem(raw);
    return webhook(new Request("https://matsuri.site/api/creem-webhook", {
      method: "POST",
      headers: { "creem-signature": sig, "Content-Type": "application/json" },
      body: raw,
    }));
  };

  assert.equal((await sendWebhook({ eventType: "checkout.completed" }, "deadbeef")).status, 401);
  assert.equal((await sendWebhook({ eventType: "checkout.completed" }, "é".repeat(64))).status, 401);
  const ignoredEvt = await sendWebhook({ eventType: "subscription.paid", object: { id: "sub_1" } });
  assert.equal(ignoredEvt.status, 200);
  assert.equal((await ignoredEvt.json()).ignored, true);

  const otherProdEvt = await sendWebhook({
    eventType: "checkout.completed",
    object: { id: "ch_other", product_id: "prod_unrelated", order: { id: "ord_other" }, customer: { email: buyer } },
  });
  assert.equal(otherProdEvt.status, 200);
  assert.equal((await otherProdEvt.json()).ignored, true);

  const validCheckout = {
    id: "evt_1",
    eventType: "checkout.completed",
    object: {
      id: "ch_123",
      product_id: "prod_nautilus_pro",
      order: { id: "ord_creem_1001" },
      customer: { email: "CreemBuyer@Example.test" },
    },
  };
  failNextDelivery = true;
  assert.equal((await sendWebhook(validCheckout)).status, 503, "transient email error must trigger retry and roll back delivery marker");
  assert.equal(deliveredEmails.length, 0);
  const failedRaw = await store.read("nautilus:pro:v1:delivery_failed:creem:ord_creem_1001");
  assert.ok(failedRaw, "failed delivery writes failure metadata");
  const failedMeta = JSON.parse(failedRaw);
  assert.equal(failedMeta.attempts, 1);
  assert.equal(failedMeta.lastError, "transient resend error");
  assert.ok(!failedRaw.includes("creembuyer") && !failedRaw.includes("NSR-"), "failure record omits PII and license code");

  const okWebhook = await sendWebhook(validCheckout);
  assert.equal(okWebhook.status, 200);
  assert.equal((await okWebhook.json()).delivered, true);
  assert.equal(deliveredEmails.length, 1);
  assert.equal(deliveredEmails[0].email, "creembuyer@example.test");
  assert.equal(deliveredEmails[0].idempotencyKey, "creem-license-ord_creem_1001");
  assert.match(deliveredEmails[0].code, /^NSR-[A-Za-z0-9_-]{43}$/);
  assert.equal(await store.read("nautilus:pro:v1:delivery_failed:creem:ord_creem_1001"), null, "successful retry clears failure record");
  assert.equal(await store.read("nautilus:pro:v1:delivered:creem:ord_creem_1001"), "sent");

  now += 600_000;
  const dupWebhook = await sendWebhook(validCheckout);
  assert.equal(dupWebhook.status, 200);
  assert.equal((await dupWebhook.json()).duplicate, true);
  assert.equal(deliveredEmails.length, 1, "persisted sent marker survives past pending TTL and suppresses duplicate webhook");

  // Backward compatibility with legacy "1" delivery markers
  await store.create("nautilus:pro:v1:delivered:creem:ord_legacy_1", "1");
  const legacyEvt = {
    ...validCheckout,
    object: { ...validCheckout.object, order: { id: "ord_legacy_1" } },
  };
  const legacyRes = await sendWebhook(legacyEvt);
  assert.equal(legacyRes.status, 200);
  assert.equal((await legacyRes.json()).duplicate, true);
  assert.equal(deliveredEmails.length, 1);

  // Crashed / in-flight pending lease returns 503 while active, then recovers once 300s lease expires
  await store.create("nautilus:pro:v1:delivered:creem:ord_crash_1", "pending:stale-worker", 300);
  const crashEvt = {
    ...validCheckout,
    object: { ...validCheckout.object, order: { id: "ord_crash_1" } },
  };
  now += 10_000;
  const inFlightRes = await sendWebhook(crashEvt);
  assert.equal(inFlightRes.status, 503);
  assert.equal((await inFlightRes.json()).error, "delivery_in_progress");
  assert.equal(inFlightRes.headers.get("retry-after"), "30");

  now += 301_000;
  const recoveredRes = await sendWebhook(crashEvt);
  assert.equal(recoveredRes.status, 200);
  assert.equal((await recoveredRes.json()).delivered, true);
  assert.equal(deliveredEmails.length, 2);
  assert.equal(await store.read("nautilus:pro:v1:delivered:creem:ord_crash_1"), "sent");

  // Creem refund.created (via transaction.order without product_id) & dispute.created (via order_id)
  const refundRes = await sendWebhook({
    id: "evt_ref_1",
    eventType: "refund.created",
    object: {
      id: "ref_1001",
      transaction: { order: "ord_creem_1001" },
    },
  });
  assert.equal(refundRes.status, 200);
  assert.deepEqual(await refundRes.json(), { received: true, revoked: true, alreadyRevoked: false });

  const refundDupRes = await sendWebhook({
    id: "evt_ref_1_dup",
    eventType: "refund.created",
    object: {
      id: "ref_1001",
      transaction: { order: "ord_creem_1001" },
    },
  });
  assert.equal(refundDupRes.status, 200);
  assert.deepEqual(await refundDupRes.json(), { received: true, revoked: true, alreadyRevoked: true });

  // Delayed checkout.completed for an already-revoked order must return 200 without resending email
  data.delete("nautilus:pro:v1:delivered:creem:ord_creem_1001");
  const delayedCheckoutRes = await sendWebhook(validCheckout);
  assert.equal(delayedCheckoutRes.status, 200);
  assert.deepEqual(await delayedCheckoutRes.json(), { received: true, delivered: false, revoked: true });
  assert.equal(deliveredEmails.length, 2);

  const disputeRes = await sendWebhook({
    id: "evt_disp_1",
    eventType: "dispute.created",
    object: {
      id: "disp_1",
      order_id: "ord_crash_1",
    },
  });
  assert.equal(disputeRes.status, 200);
  assert.deepEqual(await disputeRes.json(), { received: true, revoked: true, alreadyRevoked: false });

  const otherProdRefund = await sendWebhook({
    id: "evt_ref_other",
    eventType: "refund.created",
    object: { id: "ref_other", product_id: "prod_unrelated", transaction: { order: "ord_other" } },
  });
  assert.equal(otherProdRefund.status, 200);
  assert.equal((await otherProdRefund.json()).ignored, true);

  const unknownRefund = await sendWebhook({
    id: "evt_ref_unknown",
    eventType: "refund.created",
    object: { id: "ref_unknown", transaction: { order: "ord_never_issued" } },
  });
  assert.equal(unknownRefund.status, 200);
  assert.deepEqual(await unknownRefund.json(), { received: true, revoked: false, notFound: true });

  const missingOrderRefund = await sendWebhook({
    id: "evt_ref_missing",
    eventType: "refund.created",
    object: { id: "ref_missing" },
  });
  assert.equal(missingOrderRefund.status, 400);
  assert.equal((await missingOrderRefund.json()).error, "missing_order");

  // Live POST handler passes Idempotency-Key header to Resend
  {
    const liveSettings = {
      ...settings,
      CREEM_WEBHOOK_SECRET: webhookSecret,
      CREEM_PRODUCT_ID: "prod_nautilus_pro",
    };
    const prevEnv = Object.fromEntries(Object.keys(liveSettings).map(k => [k, process.env[k]]));
    const prevFetch = globalThis.fetch;
    const resendCalls = [];
    Object.assign(process.env, liveSettings);
    try {
      globalThis.fetch = async (url, req) => {
        if (url === "https://api.resend.com/emails") {
          resendCalls.push({ headers: req.headers, body: JSON.parse(req.body) });
          return Response.json({ id: "live-email-1" });
        }
        assert.equal(url, liveSettings.KV_REST_API_URL);
        const [command, ...params] = JSON.parse(req.body);
        if (command === "GET") return Response.json({ result: await store.read(params[0]) });
        if (command === "SET") {
          assert.equal(params[2], "NX");
          return Response.json({ result: await store.create(params[0], params[1], params[4]) ? "OK" : null });
        }
        assert.equal(command, "EVAL");
        return Response.json({
          result: await store.replace(params[2], params[3], params[4] === "" ? null : params[4], { persist: params[5] === "PERSIST" }) ? 1 : 0,
        });
      };
      const livePayload = JSON.stringify({
        id: "evt_live_1",
        eventType: "checkout.completed",
        object: {
          id: "ch_live_1",
          product_id: "prod_nautilus_pro",
          order: { id: "ord_live_idem_1" },
          customer: { email: "livebuyer@example.test" },
        },
      });
      const liveRes = await liveCreemPost(new Request("https://matsuri.site/api/creem-webhook", {
        method: "POST",
        headers: { "creem-signature": signCreem(livePayload), "Content-Type": "application/json" },
        body: livePayload,
      }));
      assert.equal(liveRes.status, 200);
      assert.equal((await liveRes.json()).delivered, true);
      assert.equal(resendCalls.length, 1);
      assert.equal(resendCalls[0].headers["Idempotency-Key"], "creem-license-ord_live_idem_1");

      const liveRefundPayload = JSON.stringify({
        id: "evt_live_ref_1",
        eventType: "refund.created",
        object: {
          id: "ref_live_1",
          transaction: { order: "ord_live_idem_1" },
        },
      });
      const liveRefundRes = await liveCreemPost(new Request("https://matsuri.site/api/creem-webhook", {
        method: "POST",
        headers: { "creem-signature": signCreem(liveRefundPayload), "Content-Type": "application/json" },
        body: liveRefundPayload,
      }));
      assert.equal(liveRefundRes.status, 200);
      assert.deepEqual(await liveRefundRes.json(), { received: true, revoked: true, alreadyRevoked: false });
    } finally {
      globalThis.fetch = prevFetch;
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }

  console.log("PASS creem-webhook: signature check, product filter, idempotent allocation, pending->sent lease, Idempotency-Key, transient rollback & failure record");

  // Mobile localStorage fallback for Pro online activation (no Node fs / os)
  {
    const path = require("node:path");
    const { loadBuiltBundle } = require("./helpers.cjs");
    const mem = new Map();
    const mockStorage = {
      getItem: (k) => (mem.has(k) ? mem.get(k) : null),
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k),
    };
    const posted = [];
    const mobBundle = loadBuiltBundle(path.join(__dirname, "..", "main.js"), {
      obOverrides: {
        Platform: { isDesktopApp: false, isAndroidApp: true, isTablet: true },
        requestUrl: async (req) => {
          const body = JSON.parse(req.body);
          posted.push(body);
          if (body.action === "bind") {
            return { status: 200, json: { license: "L".repeat(43), device: body.device, token: "T".repeat(43), updatesUntil: "2027-07-01" } };
          }
          return { status: 200, json: {} };
        },
      },
      extraGlobals: { crypto: webcrypto },
      appendCode: "module.exports.__proMobTest = { createProActivationClient };",
    });
    const { createProActivationClient } = mobBundle.ctx.module.exports.__proMobTest;
    const mobHost = new mobBundle.core.HostAdapter({
      platform: { isDesktopApp: false, isAndroidApp: true, isTablet: true },
      nodeRequire: null,
    });
    const mobClient = createProActivationClient(mobHost, { storage: mockStorage });
    assert.equal(await mobClient.deviceId(), "", "mobile deviceId() returns empty before bind without creating storage");
    assert.equal(mem.size, 0);
    const bound = await mobClient.bind("S".repeat(43), "NSR-" + "C".repeat(43), "tablet@example.test");
    assert.equal(posted.length, 1);
    assert.equal(posted[0].name, "Android Tablet");
    assert.match(posted[0].device, /^[A-Za-z0-9_-]{32,64}$/);
    assert.equal((await mobClient.read()).device, bound.device);
    assert.equal(await mobClient.deviceId(), bound.device);
    assert.equal(await mobClient.clear(), true);
    assert.equal(await mobClient.read(), null);
    assert.equal(await mobClient.deviceId(), bound.device, "clearing binding retains generated device id");
    console.log("PASS mobile localStorage Pro activation fallback");
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
