const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const golden = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, "test/fixtures/protocol-golden.json"), "utf8"),
  );

  const [
    { setLocale },
    contracts,
    pluginApi,
    settingsStore,
    constants,
    timing,
    journal,
    gameCore,
    scheduleMod,
    spiralScene,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/protocol/contracts.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/protocol/plugin-api.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/storage/settings-store.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/timing-rules.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/game-core.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-scene.js")).href),
  ]);

  // 1. clientBridge v1 contract snapshot
  const cb = golden.clientBridgeV1;
  assert.equal(contracts.CLIENT_BRIDGE_SCHEMA_VERSION, cb.schemaVersion);
  assert.equal(contracts.CLIENT_BRIDGE_SNAPSHOT_SCHEMA.schemaVersion, cb.schemaVersion);
  assert.deepEqual([...contracts.CLIENT_BRIDGE_SNAPSHOT_SCHEMA.requiredFields], cb.requiredFields);
  assert.deepEqual([...contracts.CLIENT_BRIDGE_SNAPSHOT_SCHEMA.optionalFields], cb.optionalFields);
  assert.deepEqual([...contracts.CLIENT_BRIDGE_SNAPSHOT_SCHEMA.commandKinds], cb.commandKinds);
  assert.equal(contracts.CLIENT_BRIDGE_SNAPSHOT_SCHEMA.urlScheme, cb.urlScheme);
  assert.deepEqual(contracts.normalizeClientCommand(cb.commandSampleInput), cb.commandSampleExpected);

  // 2. plugin.api v1 contract snapshot
  const pg = golden.pluginApiV1;
  assert.equal(pluginApi.PLUGIN_API_VERSION, pg.version);
  assert.deepEqual([...pluginApi.PLUGIN_API_METHODS].sort(), pg.methodsSorted);
  const api = pluginApi.createNautilusSpiralApi({
    today: () => null,
    journalPath: () => "",
    journalDetect: () => ({}),
    journalInitialContent: async () => "",
    getJournalPolicy: () => ({}),
    updateJournalPolicy: async () => ({}),
    ensureToday: async () => null,
    openToday: async () => {},
    settings: {},
    startPomodoro: async () => null,
    stopPomodoro: async () => null,
    _pomoModalTask: null,
    activate: async () => null,
    clientBridge: { snapshot: async () => ({}), applyCommand: async () => false },
    store: { config: {}, state: {} },
    host: { capabilities: {} },
  }, { schemaVersion: pg.schemaVersion });
  assert.equal(api.version, pg.version);
  assert.equal(api.pluginId, pg.pluginId);
  assert.equal(api.schemaVersion, pg.schemaVersion);
  assert.deepEqual(
    Object.keys(api).filter((k) => typeof api[k] === "function").sort(),
    pg.methodsSorted,
  );

  // 3. SettingsStore v2 serialization & disk-compat snapshot
  const sg = golden.settingsStoreV2;
  assert.equal(settingsStore.SETTINGS_SCHEMA_VERSION, sg.schemaVersion);
  assert.deepEqual([...settingsStore.STATE_KEYS].sort(), sg.stateKeysSorted);
  assert.deepEqual([...settingsStore.DISK_COMPAT_CONFIG_KEYS].sort(), sg.diskCompatConfigKeysSorted);
  assert.deepEqual([...settingsStore.DISK_COMPAT_STATE_KEYS].sort(), sg.diskCompatStateKeysSorted);
  const store = new settingsStore.SettingsStore(constants.createDefaults());
  store.load({ dayStart: 8, folder: "Daily", agentStatus: false, autoLog: true });
  const disk = store.toJSON();
  assert.equal(disk.schemaVersion, sg.schemaVersion);
  assert.ok(disk.config && disk.state);
  for (const k of sg.diskCompatStateKeysSorted) assert.ok(k in disk, `disk compat state key ${k} must exist`);
  for (const k of sg.diskCompatConfigKeysSorted) {
    if (k !== "agentStatus") assert.ok(k in disk, `disk compat config key ${k} must exist`);
  }
  assert.equal("autoLog" in disk, false, "REMOVED_SETTINGS must be stripped on v2 serialization");

  // 4. Markdown journal contracts (interstitial - ⏱, headline override vs carried ←, game line upsert)
  setLocale("zh-CN");
  const mg = golden.markdownContracts;
  const cfg = { ...constants.createDefaults(), dayCutoff: 0 };
  const clockOut = timing.upsertAutoClockLine(mg.interstitialClockInput, "Task A", [[540, 555]], cfg);
  assert.equal(clockOut, mg.interstitialClockExpected);

  const parsed = journal.parseJournal(mg.headlinePriorityInput, cfg).filter((i) => i.kind === "task");
  const human = parsed.find((i) => i.label.includes("Human Task"));
  const carried = parsed.find((i) => i.label.includes("Carried Task"));
  assert.equal(human.actual, undefined, "human - ⏱ overrides headline HH:MM-HH:MM");
  assert.equal(human._clockOverrodeActual, true);
  assert.equal(human.clock?.total, 15);
  assert.deepEqual(carried.actual, [540, 600], "carried ← task keeps its carried actual range");

  const gameLines = [...mg.gameLineInput];
  const g1 = gameCore.upsertGameJournalLines(gameLines, mg.gameLineSegs, cfg);
  const g2 = gameCore.upsertGameJournalLines(gameLines, mg.gameLineSegs, cfg);
  assert.equal(g1.added, 1);
  assert.equal(g2.added, 0, "game journal upsert must be idempotent");
  assert.deepEqual(gameLines, mg.gameLineExpected);

  // 5. Cross-client buildSpiralScene() ViewModel contract snapshot
  const scg = golden.spiralSceneV1;
  const scCfg = { ...constants.createDefaults(), dayStart: 7, dayEnd: 24, dayCutoff: 0, hideDoneOnSpiral: false };
  const scItems = journal.parseJournal(scg.markdown, scCfg);
  const scOrphans = scheduleMod.applyWork(scItems, { "Write golden spec": [[570, null]] }, scg.now);
  const scPlan = scheduleMod.schedule(scItems, scCfg, {}, scg.now, 0);
  const scene = spiralScene.buildSpiralScene({
    dayKey: scg.dayKey,
    dateShortLabel: "11/30",
    weekdayLabel: "Mon",
    items: scItems,
    orphans: scOrphans,
    plan: scPlan,
    cfg: scCfg,
    bounds: scg.bounds,
    now: scg.now,
    nowMs: 1795979887000,
    dayRel: 0,
    playing: false,
    containerW: 480,
  });
  assert.deepEqual(Object.keys(scene).sort(), scg.keysSorted);
  assert.deepEqual(scene.bounds, scg.expectedBounds);
  assert.equal(scene.defaultViewBox, scg.defaultViewBox);
  assert.equal(scene.ticks.length, scg.tickCount);
  assert.deepEqual(scene.segments.map((s) => s.toneCls), scg.segmentToneClasses);
  assert.equal(scene.slots.length, scg.slotCount);
  assert.equal(scene.gaps.length, scg.gapCount);
  assert.equal(scene.labelsLayout.placed.length, scg.labelsPlacedCount);
  assert.equal(scene.center.text, scg.centerText);
  assert.equal(scene.center.subText, scg.centerSubText);
  assert.equal(JSON.stringify(scene).includes("NaN"), false, "spiral scene ViewModel must never emit NaN");

  console.log("PASS unit-protocol-golden: clientBridge v1, plugin.api v1, SettingsStore v2, Markdown & spiralScene v1 contracts locked");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
