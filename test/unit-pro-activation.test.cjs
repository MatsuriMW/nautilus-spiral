const assert = require("node:assert/strict");

(async () => {
  const { createActivationService } = await import("../services/pro-activation/service.mjs");
  const { refreshOnlineLicense } = await import("../src/plugin/online-license.js");
  const { checkProScope } = await import("../src/plugin/license-service.js");
  const { PRO_BUILD_DATE } = await import("../src/core/license.js");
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
    async replace(key, expected, value) {
      const entry = data.get(key);
      if (!entry || entry.expires <= now || entry.value !== expected) return false;
      if (value === null) data.delete(key);
      else data.set(key, { ...entry, value });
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
      return Response.json({ result: await store.replace(params[2], params[3], params[4] === "" ? null : params[4]) ? 1 : 0 });
    };
    const http = async (action, fields, token) => {
      const result = {};
      await handle({ method: "POST", headers: { authorization: token ? "Bearer " + token : "" }, body: { action, ...fields } }, {
        setHeader() {},
        status(status) { result.status = status; return this; },
        json(body) { result.body = body; return this; },
      });
      assert.equal(result.status, 200, result.body?.error);
      return result.body;
    };
    const issued = await http("issue", { ...order, order: "wechat:http-test" }, settings.NAUTILUS_LICENSE_ADMIN_TOKEN);
    const { challenge } = await http("request", { code: issued.code, email: buyer });
    const verified = await http("verify", { challenge, otp: messages.at(-1).otp });
    const registered = await http("bind", { device: id("e"), name: "HTTP test" }, verified.token);
    assert.equal((await http("check", { license: registered.license, device: registered.device }, registered.token)).updatesUntil, order.updatesUntil);
  } finally {
    globalThis.fetch = fetchBefore;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  console.log("PASS pro-activation: unique order allocation, email verification, concurrent device limit, replacement and revocation");
})().catch(error => { console.error(error); process.exitCode = 1; });
