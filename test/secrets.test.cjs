const assert = require("node:assert/strict");
const { DEFAULT_SOURCE, loadBuiltBundle } = require("./helpers.cjs");

function makeSecretStore() {
  const map = new Map();
  return {
    map,
    getSecret: (k) => map.get(k) || "",
    setSecret: (k, v) => map.set(k, v),
    deleteSecret: (k) => map.delete(k),
  };
}

function loadWith({ apiVersion, notices }) {
  return loadBuiltBundle(DEFAULT_SOURCE, {
    lang: "zh",
    obOverrides: {
      apiVersion,
      Notice: function FakeNotice(msg) { notices.push(msg); this.hide = () => {}; },
    },
  });
}

(async () => {
  // 1. No SecretStorage at all: never read, never write plaintext out of data.json
  {
    const { Plugin } = loadWith({ apiVersion: "1.12.2", notices: [] });
    const legacy = { "nautilus-spiral-google-refresh": "plain-refresh-token" };
    const plugin = { settings: { ...Plugin.core.DEFAULTS, secrets: { ...legacy } }, app: {} };
    assert.equal(Plugin.prototype.secret.call(plugin, "google-refresh"), "", "refuses reading a plaintext token without SecretStorage");
    assert.equal(Plugin.prototype.secret.call(plugin, "google-refresh", "new-token"), "", "refuses writing a plaintext token without SecretStorage");
    assert.deepEqual(plugin.settings.secrets, legacy, "leaves the existing plaintext value alone instead of destroying it");
  }

  // 2. SecretStorage present: everything goes to the store, never to the data.json bag
  {
    const store = makeSecretStore();
    const { Plugin } = loadWith({ apiVersion: "1.12.2", notices: [] });
    const plugin = { settings: { ...Plugin.core.DEFAULTS, secrets: { ...{} } }, app: { secretStorage: store } };
    assert.equal(Plugin.prototype.secret.call(plugin, "google-refresh", "refresh-token"), "refresh-token", "writes into SecretStorage");
    assert.equal(store.map.get("nautilus-spiral-google-refresh"), "refresh-token", "store holds the prefixed key");
    assert.equal(Plugin.prototype.secret.call(plugin, "google-refresh"), "refresh-token", "reads back from SecretStorage");
    assert.equal(Plugin.prototype.secret.call(plugin, "google-refresh", ""), "", "clearing deletes the stored value");
    assert.equal(store.map.has("nautilus-spiral-google-refresh"), false, "store entry removed on disconnect");
    assert.deepEqual(plugin.settings.secrets, {}, "data.json bag stays empty");
  }

  // 3. Obsidian 1.11.4 has SecretStorage but stores it unencrypted: Discord keeps working, Google never migrates in
  {
    const store = makeSecretStore();
    const notices = [];
    const { Plugin } = loadWith({ apiVersion: "1.11.4", notices });
    const plugin = { settings: { ...Plugin.core.DEFAULTS }, app: { secretStorage: store } };
    assert.equal(Plugin.prototype.secret.call(plugin, "discord-webhook", "https://discord.com/api/webhooks/1/t"), "https://discord.com/api/webhooks/1/t", "Discord webhook unchanged on 1.11.4");
    for (const id of ["google-secret", "google-refresh", "ical-urls"]) {
      const key = `nautilus-spiral-${id}`;
      store.map.set(key, "legacy-value");
      assert.equal(Plugin.prototype.secret.call(plugin, id), "", "unencrypted calendar credentials cannot be read");
      assert.equal(Plugin.prototype.secret.call(plugin, id, "new-value"), "", "unencrypted calendar credentials cannot be written");
      assert.equal(store.map.get(key), "legacy-value");
      store.map.delete(key);
    }

    const inst = Object.create(Plugin.prototype);
    inst.loadData = async () => ({ autoCreateJournal: true, googleCal: true, icalCal: true, secrets: { "nautilus-spiral-google-refresh": "plain-refresh" } });
    let saved = null;
    inst.saveData = async (d) => { saved = JSON.parse(JSON.stringify(d)); };
    inst.app = { secretStorage: store };
    const stop = new Error("pre-1.11.5");
    inst.applyColors = () => { throw stop; };
    await assert.rejects(() => inst.onload(), (e) => e === stop);
    assert.equal(store.map.has("nautilus-spiral-google-refresh"), false, "no migration into storage that does not encrypt");
    assert.deepEqual(saved.secrets, { "nautilus-spiral-google-refresh": "plain-refresh" }, "legacy plaintext kept until it can be stored safely");
    assert.equal(saved.googleCal, false, "Google calendar switched off on a host that cannot encrypt");
    assert.equal(saved.icalCal, false, "iCal subscriptions switched off on a host that cannot encrypt");
    assert.ok(notices.some((m) => m.includes("1.11.5")), "upgrade prompt explains why the feature is off");
  }

  // 4. Obsidian 1.11.5+ encrypts on disk: plaintext in data.json migrates in and is deleted
  {
    const store = makeSecretStore();
    const notices = [];
    const { Plugin } = loadWith({ apiVersion: "1.12.2", notices });
    const inst = Object.create(Plugin.prototype);
    inst.loadData = async () => ({
      autoCreateJournal: true,
      googleCal: true,
      secrets: {
        "nautilus-spiral-google-refresh": "plain-refresh",
        "nautilus-spiral-google-secret": "plain-secret",
      },
    });
    let saved = null;
    inst.saveData = async (d) => { saved = JSON.parse(JSON.stringify(d)); };
    inst.app = { secretStorage: store };
    const stop = new Error("migrated");
    inst.applyColors = () => { throw stop; };
    await assert.rejects(() => inst.onload(), (e) => e === stop);
    assert.equal(store.map.get("nautilus-spiral-google-refresh"), "plain-refresh", "refresh token moved into encrypted storage");
    assert.equal(store.map.get("nautilus-spiral-google-secret"), "plain-secret", "client secret moved into encrypted storage");
    assert.equal(saved.secrets, undefined, "plaintext bag removed from data.json");
    assert.equal(saved.googleCal, true, "Google calendar keeps working once storage is encrypted");
    assert.equal(notices.length, 0, "no upgrade prompt on a capable host");
  }

  // 5. Migration never overwrites a value that is already in SecretStorage
  {
    const store = makeSecretStore();
    store.map.set("nautilus-spiral-google-refresh", "current-refresh");
    const notices = [];
    const { Plugin } = loadWith({ apiVersion: "1.12.2", notices });
    const inst = Object.create(Plugin.prototype);
    inst.loadData = async () => ({ secrets: { "nautilus-spiral-google-refresh": "stale-plain-refresh" } });
    let saved = null;
    inst.saveData = async (d) => { saved = JSON.parse(JSON.stringify(d)); };
    inst.app = { secretStorage: store };
    const stop = new Error("migrated");
    inst.applyColors = () => { throw stop; };
    await assert.rejects(() => inst.onload(), (e) => e === stop);
    assert.equal(store.map.get("nautilus-spiral-google-refresh"), "current-refresh", "existing store value wins over the stale plaintext copy");
    assert.equal(saved.secrets, undefined, "stale plaintext copy still removed from data.json");
  }

  console.log("PASS secrets only ever persist in encrypted SecretStorage");
})();
