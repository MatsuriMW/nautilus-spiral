const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR, loadBuiltBundle } = require("./helpers.cjs");

function makeMoment(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return {
    format(fmt = "YYYY-MM-DD") {
      return fmt
        .replace("YYYY", String(dt.getFullYear()))
        .replace("MM", String(dt.getMonth() + 1).padStart(2, "0"))
        .replace("DD", String(dt.getDate()).padStart(2, "0"));
    },
    clone() {
      return makeMoment(this.format("YYYY-MM-DD"));
    },
    subtract(n, unit) {
      if (unit === "day" || unit === "days") dt.setDate(dt.getDate() - n);
      return this;
    },
  };
}

(async () => {
  const [
    constants,
    gameCore,
    gameTracker,
    journal,
    schedule,
    review,
    tokens,
    caps,
    settingsStore,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/game-core.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/host/game-tracker.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/tokens.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/host/capabilities.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/storage/settings-store.js")).href),
  ]);

  // 0. inJournalDir vault-root nested format + Windows tasklist CSV + Settings migration
  assert.equal(tokens.inJournalDir("foo.md", ""), true);
  assert.equal(tokens.inJournalDir("sub/foo.md", ""), false);
  assert.equal(tokens.inJournalDir("2026/11/2026-11-30.md", "", "YYYY/MM/YYYY-MM-DD"), true);
  assert.equal(tokens.inJournalDir("Notes/foo.md", "", "YYYY/MM/YYYY-MM-DD"), false);
  assert.equal(tokens.inJournalDir("日记/2026-11-30.md", "日记", "YYYY-MM-DD"), true);

  assert.equal(caps.needsWindowsFullProcessPaths("Minecraft, Genshin"), false);
  assert.equal(caps.needsWindowsFullProcessPaths("D:\\Games\\Foo.exe"), true);
  assert.deepEqual(
    caps.parseWindowsTasklistCsv('"Image Name","PID"\r\n"System Idle Process","0","Services"\r\n"Minecraft.exe","1234","Console"\r\n'),
    ["System Idle Process", "Minecraft.exe"],
  );

  assert.equal(constants.DEFAULTS.trackNonSteamGames, false);
  assert.equal(constants.DEFAULTS.gameProcs, "");
  assert.equal(settingsStore.migrateSettingsPayload({ trackGames: true, gameProcs: "steamapps/common" }).config.trackNonSteamGames, false);
  assert.equal(settingsStore.migrateSettingsPayload({ trackGames: true, gameProcs: "steamapps/common, Minecraft" }).config.trackNonSteamGames, true);
  assert.equal(settingsStore.migrateSettingsPayload({ trackGames: true, gameFrontApps: "Steam" }).config.trackNonSteamGames, true);

  // 1. VDF & ACF parsing
  const vdfModern = `
"libraryfolders"
{
\t"0"
\t{
\t\t"path"\t\t"/Users/player/Library/Application Support/Steam"
\t}
\t"1"
\t{
\t\t"path"\t\t"D:\\\\SteamLibrary"
\t}
}
`;
  assert.deepEqual(
    gameCore.parseSteamVdfLibraryPaths(vdfModern),
    ["/Users/player/Library/Application Support/Steam", "D:\\SteamLibrary"],
  );
  const vdfLegacy = `"LibraryFolders"\n{\n\t"1"\t\t"E:\\\\Games\\\\SteamLib"\n}`;
  assert.deepEqual(gameCore.parseSteamVdfLibraryPaths(vdfLegacy), ["E:\\Games\\SteamLib"]);

  const acf = `"AppState"\n{\n\t"appid"\t\t"646570"\n\t"name"\t\t"Slay the Spire: \\"Edition\\""\n\t"installdir"\t\t"SlayTheSpire"\n\t"LastPlayed"\t\t"1751000000"\n}`;
  assert.deepEqual(gameCore.parseSteamAppManifest(acf), {
    appId: "646570",
    name: 'Slay the Spire: "Edition"',
    installDir: "SlayTheSpire",
    lastPlayed: 1751000000,
  });
  assert.equal(
    gameCore.extractSteamFolderName("D:\\SteamLibrary\\steamapps\\common\\Elden Ring\\Game\\eldenring.exe"),
    "Elden Ring",
  );

  // 2. Steam gameprocess_log.txt state machine (CRLF, multi-PID, crash-relaunch merge, abnormal restart truncation, EOF live/dead PID, fallback naming)
  const sampleLog = [
    "[2026-11-28 19:00:00] Client version: 1788652215",
    "[2026-11-28 20:00:00] AppID 646570 adding PID 1001 as a tracked process \"'/Steam/steamapps/common/SlayTheSpire/SlayTheSpire'\"",
    "[2026-11-28 20:00:04] AppID 646570 adding PID 1002 as a tracked process",
    "[2026-11-28 20:30:00] AppID 646570 no longer tracking PID 1002, exit code 0",
    "[2026-11-28 20:30:00] AppID 646570 no longer tracking PID 1001, exit code 0",
    "[2026-11-28 20:30:00] Remove 646570 from running list",
    // Crash-relaunch within 60s -> merges into 20:00:00 .. 20:45:00
    "[2026-11-28 20:31:00] AppID 646570 adding PID 1009 as a tracked process",
    "[2026-11-28 20:45:00] AppID 646570 no longer tracking PID 1009, exit code 0",
    "[2026-11-28 20:45:00] Remove 646570 from running list",
    // Unclosed session truncated at last related SSGL timestamp before next Client version:
    "[2026-11-28 21:00:00] AppID 1245620 adding PID 2001 as a tracked process \"'D:\\SteamLibrary\\steamapps\\common\\Elden Ring\\Game\\eldenring.exe'\"",
    "[2026-11-28 21:22:00] SSGL: logged on while running",
    "[2026-11-29 10:00:00] Client version: 1788652216",
    // Short 20s launch filtered out (< 60s)
    "[2026-11-29 12:00:00] AppID 999999 adding PID 3001 as a tracked process",
    "[2026-11-29 12:00:20] Remove 999999 from running list",
    // Currently active at EOF
    "[2026-11-29 14:00:00] AppID 1145360 adding PID 4001 as a tracked process",
    "[2026-11-29 14:15:00] SSGL: logged on while running",
  ].join("\r\n");

  const nowMs = gameCore.parseSteamTimestamp("2026-11-29 14:25:00");
  const bootMs = gameCore.parseSteamTimestamp("2026-11-29 09:50:00");
  const sessions = gameCore.parseSteamGameProcessLog(sampleLog, {
    appNames: { 646570: "Slay the Spire" },
    nowMs,
    bootMs,
    isPidAlive: (pid) => pid === 4001,
  });
  assert.equal(sessions.length, 3);
  assert.equal(sessions[0].name, "Slay the Spire");
  assert.equal(sessions[0].startMs, gameCore.parseSteamTimestamp("2026-11-28 20:00:00"));
  assert.equal(sessions[0].endMs, gameCore.parseSteamTimestamp("2026-11-28 20:45:00"));
  assert.equal(sessions[0].abnormal, false);

  // Abnormal truncation at last related SSGL line (21:22:00, not 10:00:00 next morning!)
  assert.equal(sessions[1].name, "Elden Ring");
  assert.equal(sessions[1].startMs, gameCore.parseSteamTimestamp("2026-11-28 21:00:00"));
  assert.equal(sessions[1].endMs, gameCore.parseSteamTimestamp("2026-11-28 21:22:00"));
  assert.equal(sessions[1].abnormal, true);
  assert.equal(sessions[1].active, false);

  // Active EOF extends to nowMs when PID alive
  assert.equal(sessions[2].name, "Steam #1145360");
  assert.equal(sessions[2].active, true);
  assert.equal(sessions[2].endMs, nowMs);

  // Dead PID at EOF or pre-reboot orphan -> truncated to lastSeenMs, abnormal: true
  const deadEndSessions = gameCore.parseSteamGameProcessLog(sampleLog, {
    appNames: { 646570: "Slay the Spire" },
    nowMs,
    bootMs,
    isPidAlive: () => false,
  });
  assert.equal(deadEndSessions[2].active, false);
  assert.equal(deadEndSessions[2].abnormal, true);
  assert.equal(deadEndSessions[2].endMs, gameCore.parseSteamTimestamp("2026-11-29 14:15:00"));
  console.log("PASS Steam VDF/ACF & gameprocess_log state machine verified");

  // 3. Midnight day-splitting across dayCutoff = 0 vs dayCutoff = 4
  const crossMidnight = [{
    id: "steam:646570:cross",
    appId: "646570",
    name: "Slay the Spire",
    source: "steam",
    startMs: gameCore.parseSteamTimestamp("2026-11-28 23:30:00"),
    endMs: gameCore.parseSteamTimestamp("2026-11-29 00:45:00"),
    active: false,
    abnormal: false,
  }];
  const splitCut0 = gameCore.splitGameSessionsByDay(crossMidnight, { format: "YYYY-MM-DD", dayCutoff: 0, dayEnd: 24 });
  assert.deepEqual(splitCut0.days["2026-11-28"], [[23 * 60 + 30, 24 * 60, "Slay the Spire"]]);
  assert.deepEqual(splitCut0.days["2026-11-29"], [[0, 45, "Slay the Spire"]]);
  assert.notEqual(splitCut0.daySessions["2026-11-28"][0].id, splitCut0.daySessions["2026-11-29"][0].id);

  const splitCut4 = gameCore.splitGameSessionsByDay(crossMidnight, { format: "YYYY-MM-DD", dayCutoff: 4, dayEnd: 28 });
  assert.deepEqual(splitCut4.days["2026-11-28"], [[23 * 60 + 30, 24 * 60 + 45, "Slay the Spire"]]);
  assert.equal(splitCut4.days["2026-11-29"], undefined);

  // 4. Non-Steam polling gate & merge dedup
  assert.equal(gameCore.hasNonSteamPollingConfig("steamapps/common", ""), false);
  assert.equal(gameCore.hasNonSteamPollingConfig("steamapps/common, Minecraft", ""), true);
  assert.equal(gameCore.hasNonSteamPollingConfig("steamapps/common", "Steam"), true);
  assert.deepEqual(gameCore.extractNonSteamKeywords("steamapps/common, Minecraft, genshin"), ["Minecraft", "genshin"]);

  const merged = gameCore.mergeGameDays(
    { "2026-11-28": [[1200, 1260, "Into the Dead: Our Darkest Days"]] },
    { "2026-11-28": [[1202, 1258, "Into the Dead Our Darkest Days"], [1300, 1340, "Minecraft"]] },
  );
  assert.deepEqual(merged["2026-11-28"], [
    [1200, 1260, "Into the Dead: Our Darkest Days"],
    [1300, 1340, "Minecraft"],
  ]);
  console.log("PASS day-splitting, non-Steam polling gate & dedup verified");

  // 5. Idempotent auto-log formatting + zero double-counting in parseJournal / dayReview / buildPeriodReview
  const noteLines = [
    "---",
    "date: 2026-11-28",
    "---",
    "",
    "- DONE 09:00-10:00 写文档 60m",
    "",
    "```markdown",
    "- DONE 20:00-20:45 🎮 FakeInCode",
    "```",
    "",
  ];
  const segsToWrite = [{
    id: "steam:646570:1",
    name: "60m Adventure",
    startMin: 20 * 60,
    endMin: 20 * 60 + 45,
  }];
  const up1 = gameCore.upsertGameJournalLines(noteLines, segsToWrite, { dayStart: 7, dayEnd: 24, dayCutoff: 0 });
  assert.equal(up1.added, 1);
  assert.deepEqual(up1.addedIds, ["steam:646570:1"]);
  assert.ok(noteLines.includes("- DONE 20:00-20:45 🎮 60m Adventure"));
  const up2 = gameCore.upsertGameJournalLines(noteLines, segsToWrite, { dayStart: 7, dayEnd: 24, dayCutoff: 0 });
  assert.equal(up2.added, 0);
  assert.deepEqual(up2.skippedIds, ["steam:646570:1"]);

  // Edge: 23:40..24:00 formats with 24:00 and deduplicates
  const edgeLines = ["---", "---"];
  const edgeUp = gameCore.upsertGameJournalLines(edgeLines, [{ id: "e1", name: "Hades", startMin: 23 * 60 + 40, endMin: 24 * 60 }], { dayStart: 7, dayEnd: 24, dayCutoff: 0 });
  assert.equal(edgeUp.added, 1);
  assert.deepEqual(edgeLines, ["---", "---", "", "- DONE 23:40-24:00 🎮 Hades"]);
  assert.equal(gameCore.upsertGameJournalLines(edgeLines, [{ id: "e1", name: "Hades", startMin: 23 * 60 + 40, endMin: 24 * 60 }], { dayStart: 7, dayEnd: 24, dayCutoff: 0 }).added, 0);

  // A split at the late preset's 04:00 boundary belongs to two different journals.
  const late = { ...constants.DEFAULTS, format: "YYYY-MM-DD", dayStart: 8, dayEnd: 28, dayCutoff: 4 };
  const { daySessions: lateSlices } = gameCore.splitGameSessionsByDay([{
    id: "boundary-game",
    name: "Hades",
    startMs: gameCore.parseSteamTimestamp("2026-11-29 03:50:00"),
    endMs: gameCore.parseSteamTimestamp("2026-11-29 04:10:00"),
  }], late);
  for (const [day, expected] of [["2026-11-28", [1670, 1680]], ["2026-11-29", [240, 250]]]) {
    const slices = lateSlices[day];
    assert.deepEqual(slices.map(s => [s.startMin, s.endMin]), [expected]);
    const lines = [];
    assert.equal(gameCore.upsertGameJournalLines(lines, slices, late).added, 1);
    assert.equal(gameCore.upsertGameJournalLines(lines, slices, late).added, 0, `${day}: duplicate write`);
    const items = journal.parseJournal(lines.join("\n"), late);
    assert.deepEqual(items[0].actual, expected, `${day}: game slice must round-trip without changing day`);
    assert.equal(items[0].dur, 10);
    const replay = review.buildPeriodReview([{
      dayKey: day, content: lines.join("\n"), gameSegs: [expected], bounds: { start: 240, end: 1680 },
    }], late);
    assert.equal(replay.timeBudget.games, 10);
  }
  const [normalEvent] = journal.parseJournal("- 03:10-03:20 普通事件", late);
  assert.deepEqual([normalEvent.start, normalEvent.end], [1630, 1640]);

  const cfg = { ...constants.DEFAULTS, format: "YYYY-MM-DD", trackGames: true };
  const parsed = journal.parseJournal(noteLines.join("\n"), cfg);
  const gameTask = parsed.find((i) => i.game);
  assert.ok(gameTask);
  assert.equal(gameTask.est, null, "number inside game name must never create a fake estimate");
  assert.deepEqual(gameTask.actual, [20 * 60, 20 * 60 + 45]);

  const dr = schedule.dayReview(parsed, cfg, { live: false });
  assert.equal(dr.summary.completedCount, 1, "auto-logged game line excluded from task completion stats");
  assert.equal(dr.rows.some((r) => r.item.game), false);

  const pr = review.buildPeriodReview([{
    dayKey: "2026-11-28",
    dateStr: "11-28",
    path: "日记/2026-11-28.md",
    content: noteLines.join("\n"),
    items: parsed,
    aiDay: null,
    gameSegs: [[20 * 60, 20 * 60 + 45]], // Same window in game-log.json
  }], cfg);
  assert.equal(pr.timeBudget.tasks, 60);
  assert.equal(pr.timeBudget.games, 45, "journal game line merges with game-log.json via unionSegs without doubling");
  assert.equal(pr.fulfillment.plannedDone, 1);
  assert.equal(pr.fulfillment.unplannedDone, 0);
  console.log("PASS auto-log formatting, idempotency & zero double-counting verified");

  // 6. Real filesystem Host readSteamGameLog + Built-bundle pollActiveGames integration
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "naut-game-test-"));
  let stopWatcherFn = null;
  let activePlugin = null;
  try {
    const steamRoot = path.join(tmpRoot, "Steam");
    const extraLib = path.join(tmpRoot, "SteamLib2");
    fs.mkdirSync(path.join(steamRoot, "logs"), { recursive: true });
    fs.mkdirSync(path.join(steamRoot, "steamapps"), { recursive: true });
    fs.mkdirSync(path.join(extraLib, "steamapps"), { recursive: true });

    fs.writeFileSync(
      path.join(steamRoot, "steamapps", "libraryfolders.vdf"),
      `"libraryfolders"\n{\n\t"0"\t{ "path" "${steamRoot.replace(/\\/g, "\\\\")}" }\n\t"1"\t{ "path" "${extraLib.replace(/\\/g, "\\\\")}" }\n}`,
    );
    fs.writeFileSync(
      path.join(extraLib, "steamapps", "appmanifest_646570.acf"),
      `"AppState"\n{\n\t"appid"\t"646570"\n\t"name"\t"Slay the Spire"\n}`,
    );
    fs.writeFileSync(
      path.join(steamRoot, "logs", "gameprocess_log.previous.txt"),
      "[2026-11-10 10:00:00] AppID 646570 adding PID 901 as a tracked process\n[2026-11-10 10:30:00] Remove 646570 from running list\n",
    );
    fs.writeFileSync(
      path.join(steamRoot, "logs", "gameprocess_log.txt"),
      [
        "[2026-11-28 20:00:00] Client version: 1788652215",
        "[2026-11-28 20:10:00] AppID 646570 adding PID 902 as a tracked process",
        "[2026-11-28 20:55:00] Remove 646570 from running list",
        "[2026-11-29 15:00:00] AppID 646570 adding PID 903 as a tracked process",
        "[2026-11-29 15:20:00] Remove 646570 from running list",
      ].join("\n"),
    );

    const { HostAdapter, pollActiveGames, stopSteamLogWatcher } = loadBuiltBundle(path.join(ROOT_DIR, "main.js")).core;
    stopWatcherFn = stopSteamLogWatcher;
    const host = new HostAdapter({
      platform: { isDesktopApp: true, isMacOS: true },
      nodeRequire: require,
    });
    const res1 = await gameTracker.readSteamGameLog(host, {
      steamDir: steamRoot,
      nowMs: gameCore.parseSteamTimestamp("2026-11-29 16:00:00"),
    });
    assert.equal(res1.found, true);
    assert.equal(res1.changed, true);
    assert.equal(res1.sessions.length, 3);
    assert.equal(res1.sessions[0].name, "Slay the Spire");

    // Cache hit when files untouched and no active session
    const res2 = await gameTracker.readSteamGameLog(host, {
      steamDir: steamRoot,
      prevCache: res1.cache,
      nowMs: gameCore.parseSteamTimestamp("2026-11-29 16:01:00"),
    });
    assert.equal(res2.found, true);
    assert.equal(res2.changed, false);

    // End-to-end pollActiveGames:
    // - Zero host.pollGames calls when gameProcs == "steamapps/common"
    // - Migrates legacy v1 game-log.json into procDays without losing data
    // - Writes yesterday (2026-11-28) & today (2026-11-29) existing notes, skips missing/old notes
    // - Never re-inserts after user deletes line
    let pollCalls = 0;
    const files = new Map([
      [".obsidian/plugins/nautilus-spiral/game-log.json", JSON.stringify({ days: { "2026-11-20": [[600, 620, "Minecraft"]] } })],
      ["日记/2026-11-28.md", "# Nov 28\n"],
      ["日记/2026-11-29.md", "# Nov 29\n"],
      ["日记/2026-11-10.md", "# Old day\n"],
    ]);
    const mockHost = Object.create(host);
    mockHost.pollGames = async () => { pollCalls++; return new Set(); };
    mockHost.readVaultJson = async (_adapter, p, fb) => (files.has(p) ? JSON.parse(files.get(p)) : fb);
    mockHost.writeVaultJson = async (_adapter, p, obj) => { files.set(p, JSON.stringify(obj)); };

    const plugin = activePlugin = {
      settings: {
        ...constants.DEFAULTS,
        trackGames: true,
        gameAutoLog: true,
        gameAutoLogMinMinutes: 5,
        steamDir: steamRoot,
        folder: "日记",
        format: "YYYY-MM-DD",
      },
      host: mockHost,
      gameLogPath: ".obsidian/plugins/nautilus-spiral/game-log.json",
      today: () => makeMoment("2026-11-29"),
      journalDetect: () => ({ folder: "日记", format: "YYYY-MM-DD" }),
      app: {
        vault: {
          adapter: {},
          getAbstractFileByPath: (p) => (files.has(p) ? { path: p, extension: "md" } : null),
        },
      },
      editFile: async (file, fn) => {
        const lines = files.get(file.path).split("\n");
        const n = fn(lines);
        if (n) files.set(file.path, lines.join("\n"));
        return n;
      },
      pastDayCache: new Map(),
      refresh: () => {},
    };

    const tRun = gameCore.parseSteamTimestamp("2026-11-29 15:25:00");
    await pollActiveGames(plugin, { nowMs: tRun });
    assert.equal(pollCalls, 0, "default steamapps/common skips process polling completely");
    assert.ok(files.get("日记/2026-11-28.md").includes("- DONE 20:10-20:55 🎮 Slay the Spire"));
    assert.ok(files.get("日记/2026-11-29.md").includes("- DONE 15:00-15:20 🎮 Slay the Spire"));
    assert.equal(files.get("日记/2026-11-10.md"), "# Old day\n", "never backfills historical notes older than yesterday");

    const savedStore = JSON.parse(files.get(".obsidian/plugins/nautilus-spiral/game-log.json"));
    assert.equal(savedStore.v, 2);
    assert.deepEqual(savedStore.days["2026-11-20"], [[600, 620, "Minecraft"]], "legacy v1 game-log preserved");

    // Simulate user deleting the auto-logged line -> forced rescan must NOT re-insert
    files.set("日记/2026-11-29.md", "# Nov 29\n");
    await pollActiveGames(plugin, { force: true, nowMs: tRun + 60000 });
    assert.equal(files.get("日记/2026-11-29.md"), "# Nov 29\n", "deleted line remembered in store.logged");

    // trackNonSteamGames=false skips host.pollGames even when keywords exist
    plugin.settings.trackNonSteamGames = false;
    plugin.settings.gameProcs = "Minecraft";
    await pollActiveGames(plugin, { force: true, nowMs: tRun + 120000 });
    assert.equal(pollCalls, 0, "trackNonSteamGames=false disables process polling even with keywords");

    // Adaptive non-Steam backoff (3m idle -> 1m active) + Steam fs.watch 5m fallback
    let nextPollResult = new Set();
    let steamReadCount = 0;
    mockHost.pollGames = async () => { pollCalls++; return nextPollResult; };
    const origStat = mockHost.stat.bind(mockHost);
    mockHost.stat = async (p) => { if (p.endsWith("gameprocess_log.txt")) steamReadCount++; return origStat(p); };

    plugin.settings.trackNonSteamGames = true;
    plugin._nonSteamPollAt = 0;
    plugin._steamPollAt = tRun + 120000;
    steamReadCount = 0;
    pollCalls = 0;

    // +60s while watching & idle: Steam fallback skipped (5m), non-Steam first poll runs -> idle
    await pollActiveGames(plugin, { nowMs: tRun + 180000 });
    assert.equal(steamReadCount, 0, "Steam polling skipped within 5m when watcher is active");
    assert.equal(pollCalls, 1, "first non-Steam poll runs");

    // +60s more while idle: non-Steam skipped because idle interval is 3m
    await pollActiveGames(plugin, { nowMs: tRun + 240000 });
    assert.equal(pollCalls, 1, "idle non-Steam polling backs off to 3 minutes");

    // +180s from last non-Steam poll: runs again and detects active game
    nextPollResult = new Set(["Minecraft"]);
    await pollActiveGames(plugin, { nowMs: tRun + 360000 });
    assert.equal(pollCalls, 2, "non-Steam poll runs after 3 minutes");

    // +60s while non-Steam game is active -> runs at 1-minute cadence!
    await pollActiveGames(plugin, { nowMs: tRun + 420000 });
    assert.equal(pollCalls, 3, "active non-Steam game tightens polling back to 1 minute");

    // +300s (5m) fallback triggers Steam check even without watcher event; fromWatch also triggers immediately
    assert.ok(steamReadCount >= 1, "5m fallback triggered Steam check by +300s");
    const prevSteamCount = steamReadCount;
    await pollActiveGames(plugin, { fromWatch: true, nowMs: tRun + 430000 });
    assert.ok(steamReadCount > prevSteamCount, "fromWatch triggers immediate Steam check");

    // Existing log that fails readTextFile after stat must NOT cache partial/empty read as clean
    const origReadText = mockHost.readTextFile.bind(mockHost);
    mockHost.readTextFile = async (p) => {
      if (p.endsWith("gameprocess_log.txt")) {
        const err = new Error("EACCES: permission denied");
        err.code = "EACCES";
        throw err;
      }
      return origReadText(p);
    };
    const staleCache = { ...res1.cache, fileSig: { ...res1.cache.fileSig, cur: [1, 1] } };
    const errRes = await gameTracker.readSteamGameLog(mockHost, {
      steamDir: steamRoot,
      prevCache: staleCache,
      nowMs: tRun + 440000,
    });
    assert.equal(errRes.found, true);
    assert.equal(errRes.changed, false);
    assert.equal(errRes.readError, true);
    assert.deepEqual(errRes.cache, staleCache, "failed read keeps prevCache for retry");
    mockHost.readTextFile = origReadText;

    // Rotating old sessions out of Steam's 2 log files retains historical finished sessions within 90d window
    fs.writeFileSync(path.join(steamRoot, "logs", "gameprocess_log.previous.txt"), "");
    fs.writeFileSync(
      path.join(steamRoot, "logs", "gameprocess_log.txt"),
      "[2026-11-29 15:00:00] AppID 646570 adding PID 903 as a tracked process\n[2026-11-29 15:20:00] Remove 646570 from running list\n",
    );
    await pollActiveGames(plugin, { force: true, nowMs: tRun + 490000 });
    const rotatedStore = JSON.parse(files.get(".obsidian/plugins/nautilus-spiral/game-log.json"));
    assert.ok(rotatedStore.steamDays["2026-11-10"]?.length === 1, "2026-11-10 Steam history survives log rotation");
    assert.ok(rotatedStore.steamDays["2026-11-28"]?.length === 1, "2026-11-28 Steam history survives log rotation");
    assert.ok(rotatedStore.steamDays["2026-11-29"]?.length === 1);

    // Windows quoted Steam path + case-insensitive Windows libraryfolders.vdf dedup
    const winVdfHost = {
      platform: () => "win32",
      homedir: () => "C:\\Users\\Alice",
      env: () => "",
      expandHome: (p) => p,
      pathJoin: (...parts) => path.win32.join(...parts),
      capabilities: { hasFs: true },
      readTextFile: async (p) => {
        if (/libraryfolders\.vdf$/i.test(p)) {
          return `"libraryfolders"\n{\n\t"0"\t{ "path" "C:\\\\Program Files (x86)\\\\Steam" }\n\t"1"\t{ "path" "c:/program files (x86)/steam/" }\n}`;
        }
        return `"AppState"\n{\n\t"appid"\t"646570"\n\t"name"\t"Slay the Spire"\n}`;
      },
      readdir: async () => ["appmanifest_646570.acf"],
    };
    const winRoots = gameTracker.candidateSteamRoots(winVdfHost, '"C:\\Program Files (x86)\\Steam"');
    assert.equal(winRoots[0], "C:\\Program Files (x86)\\Steam");
    assert.equal(winRoots.filter((r) => /^c:\\program files \(x86\)\\steam$/i.test(r)).length, 1, "quoted customSteamDir deduplicates case-insensitively on win32");
    let vdfAppReads = 0;
    const origReaddir = winVdfHost.readdir;
    winVdfHost.readdir = async (dir) => { vdfAppReads++; return origReaddir(dir); };
    const winNames = await gameTracker.readSteamAppNames(winVdfHost, "C:\\Program Files (x86)\\Steam");
    assert.equal(winNames["646570"], "Slay the Spire");
    assert.equal(vdfAppReads, 1, "case-different duplicate library path in VDF is scanned once on win32");

    console.log("PASS Steam host reader, watcher, adaptive backoff & pollActiveGames integration verified");
  } finally {
    if (activePlugin && stopWatcherFn) stopWatcherFn(activePlugin);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
