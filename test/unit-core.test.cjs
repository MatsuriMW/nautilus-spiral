const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");

function walkJsFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkJsFiles(abs));
    else if (ent.isFile() && ent.name.endsWith(".js")) out.push(abs);
  }
  return out.sort();
}

(async () => {
  // 1. Strict physical isolation check: src/core, src/i18n, src/protocol contain zero host/DOM/Node/Obsidian imports
  const forbiddenImportRe = /^\s*import\s+[\s\S]*?\s+from\s+["'](?:obsidian|electron|@codemirror\/[^"']+|fs(?:\/promises)?|path|os|child_process|crypto|http|https|zlib|node:[^"']+)["']/m;
  const forbiddenGlobalRe = /\b(?:require\s*\(|document\.|window\.|Buffer\.|process\.(?:env|platform|arch)|child_process)\b/;
  for (const sub of ["src/core", "src/i18n", "src/protocol"]) {
    for (const file of walkJsFiles(path.join(ROOT_DIR, sub))) {
      const rel = path.relative(ROOT_DIR, file);
      const code = fs.readFileSync(file, "utf8");
      assert.equal(forbiddenImportRe.test(code), false, `${rel} must have zero host/Node/Obsidian imports`);
      assert.equal(forbiddenGlobalRe.test(code), false, `${rel} must have zero DOM/Node/require globals`);
    }
  }
  console.log("PASS src/core, src/i18n, and src/protocol strictly isolated from Obsidian/DOM/Node");

  const [
    { setLocale },
    constants,
    journal,
    journalEdits,
    priority,
    schedule,
    spiralMath,
    spiralScene,
    review,
    pomodoro,
    updateCheck,
    pathUtils,
    timingRules,
    cacheSig,
    time,
    taskSemantics,
    tokens,
    pinnedTasks,
    aiCore,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal-edits.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/priority.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-math.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-scene.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/pomodoro.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/update-check.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/path-utils.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/timing-rules.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cache-sig.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/task-semantics.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/tokens.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/pinned-tasks.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/ai-core.js")).href),
  ]);

  setLocale("zh");
  const cfg = { ...constants.DEFAULTS, dayStart: 8, dayEnd: 24, dayCutoff: 0, folder: "日记", format: "YYYY-MM-DD" };

  // Daily notes can use TODO in any case, including for pinned tasks.
  for (const keyword of ["todo", "Todo", "tOdO"]) {
    assert.deepEqual(
      journal.parseJournal(`- ${keyword} 10:30 Send an email 20min`, cfg),
      journal.parseJournal("- TODO 10:30 Send an email 20min", cfg),
    );
    assert.deepEqual(
      journal.parseJournal(`- ${keyword} Draft notes 20m`, cfg),
      journal.parseJournal("- TODO Draft notes 20m", cfg),
    );
    assert.equal(journalEdits.toDoing(`- ${keyword} Draft notes 20m`, "09:15"), "- DOING 09:15 Draft notes 20m");
    assert.deepEqual(journalEdits.kwLine(`- ${keyword} Draft notes 20m`), { kw: "TODO", body: "Draft notes 20m" });
    assert.deepEqual(journal.openTasks(`- ${keyword} Draft notes 20m`), journal.openTasks("- TODO Draft notes 20m"));
    assert.equal(journalEdits.todoDone(`- ${keyword} Draft notes 20m`), "- DONE Draft notes 20m");
    assert.equal(
      journalEdits.planDone(`- ${keyword} Ship v2 📅 2026-12-05`, true, "2026-12-03"),
      "- DONE Ship v2 📅 2026-12-05 ✅ 2026-12-03",
    );
    assert.deepEqual(
      journalEdits.kwLineChange(`- ${keyword.slice(0, 3)} Draft notes`, `- ${keyword} Draft notes`),
      { body: "Draft notes", from: "", to: "TODO" },
    );
    assert.equal(journalEdits.kwLineChange(`- ${keyword} Draft notes`, "- TODO Draft notes"), null);
  }
  assert.deepEqual(journal.parseJournal("- todoist export 20m\n- doing Draft notes 20m", cfg), []);
  assert.deepEqual(journal.openTasks("- todoist export 20m\n- doing Draft notes 20m"), []);
  assert.equal(journalEdits.todoDone("- todoist export 20m"), "- todoist export 20m");

  const late = { ...cfg, dayEnd: 28, dayCutoff: 4 };
  const dawnSleep = journal.parseJournal("- 02:46–09:42 😴 睡觉", late)[0];
  assert.deepEqual([dawnSleep.kind, dawnSleep.start, dawnSleep.end], ["event", 166, 582], "sleep crossing 04:00 uses this journal's calendar morning");
  assert.equal(dawnSleep.morningSleep, true, "peer organizers can use the same morning sleep classification");
  const fixedTimeCases = [
    ["- 02:46–09:42 🛏️ 睡眠", 166, 582],
    ["- 2:46am to 9:42am Sleep", 166, 582],
    ["- 02:46–09:42 值班", 1606, 2022],
    ["- 02:46–09:42 睡眠讲座", 1606, 2022],
    ["- 02:46–03:50 睡觉", 1606, 1670],
    ["- 23:00–09:42 睡觉", 1380, 2022],
    ["- 02:46–次日09:42 睡觉", 1606, 2022],
  ];
  for (const [line, start, end] of fixedTimeCases) {
    const [item] = journal.parseJournal(line, late);
    assert.deepEqual([item.start, item.end], [start, end], line);
  }

  // 2. Pure declarative buildSpiralScene ViewModel test (zero DOM / Obsidian / moment)
  const md = [
    "- 09:00-10:00 架构评审",
    "- DONE 10:00-11:00 梳理螺旋数据层 1h",
    "- DOING 11:15 [#A] 实现 buildSpiralScene 2h 50%",
    "- TODO 补充核心单测 30m",
  ].join("\n");
  const items = journal.parseJournal(md, cfg);
  const M = journal.mainOf(md);
  journal.markMain(items, M);
  const orphans = schedule.applyWork(items, cfg, "2026-11-28", 12 * 60, 0, {});
  const plan = schedule.schedule(items, cfg, 12 * 60, 0, {});

  const scene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    dateShortLabel: "11/28",
    weekdayLabel: "周六",
    items,
    orphans,
    plan,
    cfg: {
      ...cfg,
      showSpiralLabels: "on",
      pomodoro: {
        preset: "25",
        customMinutes: 45,
        active: { id: 1, dayKey: "2026-11-28", start: new Date(2026, 10, 28, 11, 50).getTime(), end: new Date(2026, 10, 28, 12, 15).getTime(), minutes: 25, label: "实现 buildSpiralScene", task: null },
      },
      pomodoroHistory: { "2026-11-28": [{ start: new Date(2026, 10, 28, 10, 0).getTime(), end: new Date(2026, 10, 28, 10, 25).getTime(), minutes: 25 }] },
    },
    bounds: {},
    now: 12 * 60,
    dayRel: 0,
    playing: false,
    aiDay: { wall: 40, agent: 60, out: 12000, segs: [[660, 700]], by: { claude: { wall: 40, segs: [[660, 700]] } }, list: [{ sid: "s1", agent: "claude", min: 40, out: 12000, segs: [[660, 700]] }] },
    gameDay: [[720, 735, "GameA"]],
    containerW: 680,
  });

  assert.equal(scene.bounds.S, 8 * 60);
  assert.equal(scene.bounds.E, 24 * 60);
  assert.ok(scene.tracks.mainPath.length > 0);
  assert.ok(scene.segments.length >= 4, "declarative segments produced");
  assert.ok(scene.agentTrack.arcs.length === 1 && scene.agentTrack.arcs[0].agentKey === "claude");
  assert.ok(scene.gameTrack.length === 1);
  assert.ok(scene.pomodoro.history.length === 1);
  assert.ok(scene.pomodoro.active && scene.pomodoro.active.elapsedD && scene.pomodoro.active.reservedD, "pomodoro active splits elapsed + reserved cleanly");
  assert.ok(scene.pomodoro.active.nowDot && Number.isFinite(scene.pomodoro.active.nowDot.cx) && Number.isFinite(scene.pomodoro.active.nowDot.cy), "pomodoro active exposes live nowDot coordinates");

  const liveScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    dateShortLabel: "11/28",
    weekdayLabel: "周六",
    items,
    orphans,
    plan,
    cfg,
    bounds: {},
    now: 12 * 60,
    dayRel: 0,
    playing: false,
    sessionStateOf: (sid) => (sid === "s_live" ? "run" : "quiet"),
    aiDay: {
      wall: 45,
      agent: 45,
      out: 1000,
      segs: [[9 * 60, 9 * 60 + 20], [11 * 60 + 50, 12 * 60]],
      by: { claude: { wall: 45, segs: [[9 * 60, 9 * 60 + 20], [11 * 60 + 50, 12 * 60]] } },
      list: [
        { sid: "s_old", agent: "claude", min: 20, segs: [[9 * 60, 9 * 60 + 20]] },
        { sid: "s_live", agent: "claude", min: 10, segs: [[11 * 60 + 50, 12 * 60]] },
      ],
    },
    containerW: 480,
  });
  assert.equal(liveScene.agentTrack.arcs[0].isLive, false, "stale morning AI arc is not marked live");
  assert.equal(liveScene.agentTrack.arcs[0].headPt, null);
  assert.equal(liveScene.agentTrack.arcs[1].isLive, true, "active running AI tail arc is marked live");
  assert.ok(liveScene.agentTrack.arcs[1].headPt && Number.isFinite(liveScene.agentTrack.arcs[1].headPt.x) && Number.isFinite(liveScene.agentTrack.arcs[1].headPt.y));
  const pastLiveScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-27",
    dateShortLabel: "11/27",
    weekdayLabel: "周五",
    items,
    orphans,
    plan,
    cfg,
    bounds: {},
    now: 12 * 60,
    dayRel: -1,
    playing: false,
    sessionStateOf: () => "run",
    aiDay: { wall: 10, segs: [[11 * 60 + 50, 12 * 60]], by: { claude: { wall: 10, segs: [[11 * 60 + 50, 12 * 60]] } }, list: [{ sid: "s_live", agent: "claude", min: 10, segs: [[11 * 60 + 50, 12 * 60]] }] },
  });
  assert.equal(pastLiveScene.agentTrack.arcs[0].isLive, false, "past days never emit live AI shimmer");
  assert.equal(scene.showLabels, true);
  assert.ok(scene.labelsLayout.placed.length >= 2, "outer labels placed automatically in ViewModel");
  assert.ok(scene.capacity.demand > 0);
  assert.ok(scene.nowHand && scene.nowHand.x2 != null, "now hand geometry generated");
  assert.ok(scene.ticks.some((tk) => tk.minute > scene.bounds.S1 && tk.minute < scene.bounds.E1 && tk.notch && typeof tk.notch.x1 === "number"), "inner-track hour ticks expose notch geometry");
  assert.equal(scene.ticks.find((tk) => tk.minute === scene.bounds.S1)?.notch, null, "boundary start tick does not add extra notch");
  assert.equal(typeof scene.computeSegments, "function");
  assert.equal(typeof scene.computeGapsAndSlots, "function");
  assert.equal(typeof scene.describeMoment, "function");

  assert.equal(scene.describeMoment(9 * 60 + 30)?.text, "架构评审");
  assert.equal(scene.describeMoment(10 * 60 + 30)?.text, "✓ 梳理螺旋数据层");
  assert.equal(scene.describeMoment(11 * 60 + 30)?.text, "实现 buildSpiralScene");
  assert.equal(spiralScene.describePlaybackMoment(10 * 60 + 30, { items, plan, orphans, hideDone: true })?.text, undefined);
  assert.equal(spiralScene.describePlaybackMoment(15 * 60, { items, plan, orphans })?.text, spiralScene.buildSpiralScene({ dayKey: "2026-11-28", items: [], plan: { free: [[900, 960]], queue: [], suspended: [] }, cfg, bounds: {}, now: 900, dayRel: 0 }).describeMoment(900)?.text);

  const sim = scene.computeSegments(plan, 13 * 60);
  assert.ok(Array.isArray(sim.segments) && sim.segments.length >= 3, "playback recomputeSegments works purely headlessly");

  // 3. Outer label 4-state policy & physical scale compensation
  assert.equal(spiralMath.resolveSpiralLabelPolicy("auto", 340).show, false);
  assert.deepEqual(spiralMath.resolveSpiralLabelPolicy("auto", 400, { dayRel: 0 }), { mode: "auto", show: true, includeDone: false, narrow: true });
  assert.deepEqual(spiralMath.resolveSpiralLabelPolicy("auto", 540), { mode: "auto", show: true, includeDone: true, narrow: false });
  assert.equal(spiralMath.resolveSpiralLabelPolicy("active", 340).show, true);
  assert.equal(spiralMath.resolveSpiralLabelPolicy("active", 340).includeDone, false);
  assert.equal(spiralMath.resolveSpiralLabelPolicy("on", 300).mode, "on");
  assert.equal(spiralMath.resolveSpiralLabelPolicy("off", 900).show, false);
  assert.ok(spiralMath.computeSpiralLabelScale(360, 560) > 1.0, "narrow container compensates physical label font size up");

  // 4. Direct pure module checks (Pomodoro, Review, Journal transforms)
  assert.equal(pomodoro.pomoMinutes({ preset: "15" }), 15);
  assert.equal(pomodoro.pomoMinutes({ preset: "custom", customMinutes: 999 }), 240);
  assert.deepEqual(pomodoro.pomoSplit(600, 625, 610), { elapsed: [600, 610], reserved: [610, 625] });
  assert.equal(pomodoro.pomoFormatLeft(61_000), "01:01");

  const todoLine = "- TODO 重构队列 30m";
  assert.equal(journal.toDoing(todoLine, "09:15"), "- DOING 09:15 重构队列 30m");
  assert.equal(journal.toDone("- DOING 09:15 重构队列 30m", "09:15", "09:45"), "- DONE 09:15-09:45 重构队列 30m");
  assert.equal(journal.toPaused("- DOING 09:15 重构队列 30m"), "- PAUSED 重构队列 30m");
  assert.equal(journal.toTodo("- PAUSED 重构队列 30m"), "- TODO 重构队列 30m");
  assert.equal(priority.toPriority("- TODO 重构队列 30m", "A"), "- TODO [#A] 重构队列 30m");

  const concurrency = review.computeHourlyConcurrency([{ segs: [[600, 660]] }, { segs: [[615, 645]] }], 600, 660);
  assert.equal(concurrency.concurrentMin, 30);
  assert.equal(concurrency.maxConcurrent, 2);

  // 5. Windows CRLF (\r\n) resilience across parsers, mutators, mirror embeds, and diffLines
  const crlfMd = "- TODO [#A] 主线任务 15m ^m1\r\n- DOING 10:00 写报告 20m\r\n\t- ⏱ 10:00–10:15\r\n- ![[Src#^b1]]\r\n";
  const crlfParsed = journal.parseJournal(crlfMd, constants.createDefaults());
  assert.equal(crlfParsed.length, 2, "CRLF daily note must parse tasks cleanly");
  assert.equal(crlfParsed[0].label, "主线任务");
  assert.equal(crlfParsed[0].priority, "A");
  assert.deepEqual(crlfParsed[1].clock.segs, [[600, 615]]);
  assert.equal(crlfParsed[1].clock.humanMin, 15);
  assert.equal(journal.mainOf(crlfMd).total, 1);
  assert.equal(journal.openTasks("- TODO 一\r\n- [ ] 二\r\n").length, 2);
  assert.equal(journal.ganttOf("# 分组\r\n- TODO 里程碑 📅 2026-11-30\r\n").length, 1);
  assert.equal(journal.toDone("- DOING 10:00 写报告 ^id1\r", "10:00", "10:25"), "- DONE 10:00-10:25 写报告 ^id1\r");
  assert.equal(journal.stepProgressLine("- TODO 写报告 10m ^id1\r", 25, "10:00").nextRaw, "- TODO 写报告 10m 25% ^id1\r");
  assert.equal(priority.toPriority("- TODO 写报告 ^id1\r", "A"), "- TODO [#A] 写报告 ^id1\r");
  const crlfMirrored = journal.applyMirrorLines(
    "- ![[Src#^b1]]\r\n",
    new Map([[0, { path: "Src.md", line: 0, blockId: "b1", rawLine: "- TODO 镜像 ^b1\r" }]]),
  );
  assert.equal(crlfMirrored.mirrorMap.size, 1);
  assert.equal(crlfMirrored.content, "- TODO 镜像 ^b1\r\n");

  // 6. Pure update-check & sanitized debug info helpers
  assert.equal(updateCheck.normalizeVersion("v2.7.1-beta.1"), "2.7.1");
  assert.equal(updateCheck.compareVersions("2.7.1", "2.7.0"), 1);
  assert.equal(updateCheck.compareVersions("v2.7.0", "2.7.0"), 0);
  assert.equal(updateCheck.compareVersions("2.6.9", "2.7.0"), -1);
  assert.equal(updateCheck.isNewerVersion("v2.7.1", "2.7.0"), true);
  assert.equal(updateCheck.isNewerVersion("2.7.0", "2.7.0"), false);

  const checkNow = 1_700_000_000_000;
  assert.equal(updateCheck.shouldAutoCheckUpdate({ updateCheck: false, updateCheckLastAt: 0 }, checkNow), false);
  assert.equal(updateCheck.shouldAutoCheckUpdate({ updateCheck: true, updateCheckLastAt: 0 }, checkNow), true);
  assert.equal(updateCheck.shouldAutoCheckUpdate({ updateCheck: true, updateCheckLastAt: checkNow - 1000 }, checkNow), false);
  assert.equal(updateCheck.shouldAutoCheckUpdate({ updateCheck: true, updateCheckLastAt: checkNow - updateCheck.UPDATE_CHECK_INTERVAL_MS }, checkNow), true);
  assert.equal(updateCheck.shouldPromptUpdate("2.7.1", "2.7.0", { updateSkippedVersion: "2.7.1" }), false);
  assert.equal(updateCheck.shouldPromptUpdate("2.7.1", "2.7.0", { updateSkippedVersion: "2.7.1" }, { manual: true }), true);
  assert.equal(updateCheck.shouldPromptUpdate("2.7.2", "2.7.0", { updateSkippedVersion: "2.7.1" }), true);

  const rel = await updateCheck.checkLatestRelease({
    currentVersion: "2.7.0",
    fetchJson: async () => ({
      tag_name: "v2.7.1",
      html_url: "https://github.com/MatsuriMW/nautilus-spiral/releases/tag/v2.7.1",
      body: "Added About tab and startup update check.",
      published_at: "2026-11-28T16:00:00Z",
    }),
  });
  assert.equal(rel.latestVersion, "2.7.1");
  assert.equal(rel.hasUpdate, true);
  assert.equal(rel.url, "https://github.com/MatsuriMW/nautilus-spiral/releases/tag/v2.7.1");

  const dbg = updateCheck.buildSanitizedDebugInfo({
    version: "2.7.0",
    platform: "darwin",
    locale: "zh",
    capabilities: { desktop: true, homedir: "/Users/secret-user" },
    config: {
      dayStart: 7,
      folder: "PrivateVaultFolder",
      googleClientId: "secret-id",
      priorityMarkers: "[[secret]]",
      gameProcs: "SecretGame",
      steamDir: "/Users/secret-user/Steam",
      journalPolicy: { configured: true, mode: "auto", templateSource: "custom", templateText: "SECRET", aiPlacement: "bottom" },
      updateCheck: true,
    },
  });
  assert.equal("homedir" in dbg.capabilities, false);
  assert.equal("folder" in dbg.config, false);
  assert.equal("googleClientId" in dbg.config, false);
  assert.equal("priorityMarkers" in dbg.config, false);
  assert.equal("gameProcs" in dbg.config, false);
  assert.equal("steamDir" in dbg.config, false);
  assert.equal("templateText" in dbg.config.journalPolicy, false);
  assert.equal(dbg.config.dayStart, 7);
  assert.equal(dbg.config.updateCheck, true);

  // 7. Pure chip-list helpers & empty priorityMarkers safety
  assert.deepEqual(pathUtils.parseChipTokens("⭐， #urgent\n[[important]], "), ["⭐", "#urgent", "[[important]]"]);
  assert.deepEqual(pathUtils.mergeChipValues(["⭐", "‼️"], ["⭐", "#P0"]), { items: ["⭐", "‼️", "#P0"], changed: true });
  assert.deepEqual(pathUtils.mergeChipValues(["⭐"], ["⭐"]), { items: ["⭐"], changed: false });
  assert.equal(pathUtils.formatChipList([" ⭐ ", "", "‼️"]), "⭐, ‼️");
  assert.equal(journal.parseJournal("- TODO 无标记任务", { ...cfg, priorityMarkers: "" })[0].prio, false);
  assert.equal(journal.parseJournal("- TODO 未定义标记", { ...cfg, priorityMarkers: undefined })[0].prio, false);

  // 8. DONE progress cleanup, unified hasClock, and boundary-aware priorityMarkers
  assert.equal(journal.parseJournal("- DONE 10:00-11:00 写文档 50%", cfg)[0].progress, null);
  assert.equal(spiralMath.formatSpiralLabel({ label: "写文档", start: 600, end: 660, totalDur: 60, done: true, progress: 0.5 }, 18, false).meta, "10:00–11:00 · 1h");
  assert.equal(journal.toDone("- DOING 09:15 写文档 50% ^id1\r", "09:15", "09:45"), "- DONE 09:15-09:45 写文档 ^id1\r");
  assert.equal(journal.toKeyword("- DOING 09:15 写文档 50%", "DONE", "10:00"), "- DONE 09:15-10:00 写文档");
  assert.equal(journal.toKeyword("- DOING 09:15 写文档 50%", "DONE", "10:00", { hasClock: true }), "- DONE 10:00 写文档");
  assert.equal(journal.toKeyword("- DOING 和好友玩游戏", "DONE", "21:40", { hasClock: false, since: "20:00" }), "- DONE 20:00-21:40 和好友玩游戏");
  assert.equal(journal.toKeyword("- DOING 和好友玩游戏", "DONE", "21:40", { hasClock: true, since: "20:00" }), "- DONE 21:40 和好友玩游戏");
  assert.equal(journal.toKeyword("- TODO 和好友玩游戏", "DONE", "21:40", { hasClock: false, since: "20:00" }), "- DONE 21:40 和好友玩游戏");
  assert.equal(journal.markDone("- DOING 09:15 写文档 75%", "10:00"), "- DONE 09:15-10:00 写文档");
  const cyc1 = journal.cycleUpNextStatus("- TODO 写文档 50%", null, "10:00");
  assert.equal(cyc1.nextRaw, "- DONE 10:00 写文档");
  const cyc2 = journal.cycleUpNextStatus(cyc1.nextRaw, cyc1.origRaw, "10:05");
  const cyc3 = journal.cycleUpNextStatus(cyc2.nextRaw, cyc2.origRaw, "10:10");
  assert.equal(cyc3.nextRaw, "- TODO 写文档 50%", "cycleUpNextStatus still restores original progress losslessly");

  const markerCfg = { ...cfg, priorityMarkers: "⭐, !, P1, #重要" };
  const pmItems = journal.parseJournal([
    "- TODO ![[嵌入笔记#^b1]] 10m",
    "- TODO [文档](https://example.com/P1/!) 10m",
    "- TODO implement feature 10m",
    "- TODO P1 修复崩溃 10m",
    "- TODO ! 紧急发布 10m",
    "- TODO #重要 处理反馈 10m",
    "- TODO ⭐ 核心事项 10m",
  ].join("\n"), markerCfg);
  assert.deepEqual(pmItems.map((x) => x.prio), [false, false, false, true, true, true, true]);
  assert.equal(pmItems[3].label, "修复崩溃");
  assert.equal(pmItems[4].label, "紧急发布");
  assert.equal(pmItems[5].label, "处理反馈");
  assert.equal(pmItems[6].label, "核心事项");

  const { summarizeEstimateRows } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href);
  const emptyEstSummary = summarizeEstimateRows([], 30);
  assert.deepEqual(emptyEstSummary, { n: 0, days: 30, catMap: {}, worstUnder: [], worst: [], cats: [] });
  const estSummary = summarizeEstimateRows([
    { day: "2026-11-28", label: "开发 A", est: 60, actual: 90, cats: ["#dev"] },
    { day: "2026-11-29", label: "开发 B", est: 60, actual: 30, cats: ["#dev"] },
    { day: "2026-11-30", label: "整理 C", est: 40, actual: 42, cats: ["#ops"] },
  ], 30);
  assert.equal(estSummary.n, 3);
  assert.equal(estSummary.sumE, 160);
  assert.equal(estSummary.sumA, 162);
  assert.equal(estSummary.over, 1);
  assert.equal(estSummary.under, 1);
  assert.equal(estSummary.catMap["#dev"].n, 2);
  assert.equal(estSummary.cats.length, 1);
  assert.equal(estSummary.worst[0].label, "开发 A");
  assert.equal(estSummary.worstUnder[0].label, "开发 B");

  // Guard fmtDate against hostile Date.prototype.format monkey-patching by third-party plugins
  const { fmtDate } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href);
  Date.prototype.format = function () { return "2026-02-16 00:00:00"; };
  try {
    assert.equal(fmtDate(new Date(2026, 1, 16, 0, 0, 0), "YYYY_MM_DD"), "2026_02_16");
    assert.equal(fmtDate({ format: (f) => `M:${f}` }, "YYYY_MM_DD"), "M:YYYY_MM_DD");
  } finally {
    delete Date.prototype.format;
  }

  // Hidden widget block ID ranges, cursor/typing/Enter redirection, and core label stripping
  const {
    isWidgetBlockId,
    widgetBlockIdRanges,
    redirectHiddenWidgetIdTransaction,
  } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/tokens.js")).href);
  assert.equal(isWidgetBlockId("nw-t4mquj"), true);
  assert.equal(isWidgetBlockId("NW-Ab12"), true);
  assert.equal(isWidgetBlockId("ad-abc123"), false);
  assert.equal(isWidgetBlockId("my-note"), false);

  const widgetDoc = [
    "- TODO [#A] 测试 ^nw-t4mquj",
    "- TODO 用户自定义 ^my-block",
    "```markdown",
    "- TODO 代码示例 ^nw-ignore",
    "```",
    "- DOING 写文档 ^nw-9k2p1a\r",
  ].join("\n");
  const wRanges = widgetBlockIdRanges(widgetDoc);
  assert.equal(wRanges.length, 2, "only non-fenced trailing ^nw-* IDs are matched");
  assert.equal(widgetDoc.slice(wRanges[0].from, wRanges[0].to), " ^nw-t4mquj");
  assert.equal(widgetDoc.slice(wRanges[1].from, wRanges[1].to), " ^nw-9k2p1a");
  assert.equal(widgetDoc[wRanges[1].to], "\r", "CRLF ending stays intact outside range");

  const lineText = "- TODO [#A] 测试 ^nw-t4mquj\n";
  const r0 = widgetBlockIdRanges(lineText)[0];
  assert.deepEqual(
    redirectHiddenWidgetIdTransaction(lineText, { change: { from: r0.from + 3, to: r0.from + 3, insert: "x" } }),
    { change: { from: r0.from, to: r0.from, insert: "x" }, head: r0.from + 1 },
  );
  assert.deepEqual(
    redirectHiddenWidgetIdTransaction(lineText, { change: { from: r0.from, to: r0.from, insert: "\n- " } }),
    { change: { from: r0.to, to: r0.to, insert: "\n- " }, head: r0.to + 3 },
  );
  assert.deepEqual(
    redirectHiddenWidgetIdTransaction(lineText, { prevHead: r0.from + 2, nextHead: r0.from + 4, selectionEmpty: true }),
    { head: r0.from },
  );
  assert.deepEqual(
    redirectHiddenWidgetIdTransaction(lineText, { prevHead: r0.from, nextHead: r0.to, selectionEmpty: true }),
    { head: r0.to + 1 },
  );

  const ganttRows = journal.ganttOf([
    "# 工作 ^nw-h1a2b3",
    "- TODO 核心任务 📅 2026-12-05 ^nw-a1b2c3",
  ].join("\n"));
  assert.equal(ganttRows[0].group, "工作");
  assert.equal(ganttRows[0].label, "核心任务");
  const goalHit = journal.goalUnder([
    "- TODO [#A] 主线 ^nw-a1b2c3",
    "  - 🎯 目标：跑通全流程 ^nw-g1h2j3",
  ], 0);
  assert.equal(goalHit.text, "跑通全流程");

  // Substep absorption, derived progress, exceptions, topLevelBudgetOnly, and 6-site exemption
  {
    const subMd = [
      "- TODO 写周报 1h",
      "  - [x] 拉数据",
      "  - [ ] 写总结",
    ].join("\n");
    const subItems = journal.parseJournal(subMd, cfg);
    assert.equal(subItems[0].substeps.done, 1);
    assert.equal(subItems[0].substeps.total, 2);
    assert.equal(subItems[0].derivedProgress, 0.5);
    assert.equal(subItems[0].progress, 0.5);
    assert.equal(subItems[1].substep, true);
    assert.equal(subItems[1].substepOf, 0);
    assert.equal(subItems[2].substep, true);
    assert.equal(journal.isScheduledTask(subItems[0]), true);
    assert.equal(journal.isScheduledTask(subItems[1]), false);
    assert.equal(journal.isCountedDoneTask(subItems[1]), false);

    const subPlan = schedule.schedule(subItems, cfg, 9 * 60, 0, {});
    assert.deepEqual(subPlan.queue.map((t) => t.label), ["写周报"]);
    assert.equal(subPlan.demand, 30, "no double-counting of absorbed substeps");
    assert.ok(schedule.formatTaskTip(subItems[0]).includes("1/2"), "tooltip includes substep progress count");

    // 100% checked substeps clamp derived progress <= 0.95 and remaining >= min(5, dur)
    const allCheckedItems = journal.parseJournal([
      "- TODO 写周报 1h",
      "  - [x] 拉数据",
      "  - [x] 写总结",
    ].join("\n"), cfg);
    assert.equal(allCheckedItems[0].derivedProgress, 1);
    assert.equal(allCheckedItems[0].progress, 0.95);
    const allCheckedPlan = schedule.schedule(allCheckedItems, cfg, 9 * 60, 0, {});
    assert.equal(allCheckedPlan.queue.length, 1);
    assert.ok(allCheckedPlan.queue[0].remaining >= 5, "open parent with all substeps checked never evaporates");

    // Explicit inline progress overrides derived progress
    const explicitProgItems = journal.parseJournal([
      "- TODO 写周报 1h 40%",
      "  - [x] 拉数据",
      "  - [ ] 写总结",
    ].join("\n"), cfg);
    assert.equal(explicitProgItems[0].progress, 0.4);
    assert.equal(explicitProgItems[0].derivedProgress, undefined);

    // Budgeted parent turned DOING: inherited DOING must not break substep absorption or done count
    const doingParentItems = journal.parseJournal([
      "- DOING 09:00 写周报 1h",
      "  - [x] 拉数据",
      "  - [ ] 写总结",
      "  - DOING 独立子任务 20m",
    ].join("\n"), cfg);
    assert.equal(doingParentItems[0].substeps.done, 1);
    assert.equal(doingParentItems[0].substeps.total, 2);
    assert.equal(doingParentItems[0].progress, 0.5);
    assert.equal(doingParentItems[1].substep, true);
    assert.equal(doingParentItems[2].substep, true);
    assert.equal(doingParentItems[3].substep, undefined, "own explicit DOING child stays independent");
    const doingParentPlan = schedule.schedule(doingParentItems, cfg, 9 * 60 + 15, 0, {});
    assert.deepEqual(doingParentPlan.queue.map((t) => t.label), ["写周报", "独立子任务"]);

    // Budgeted parent turned DONE: untimed substeps remain substep=true and do not leak into done/review/15m arcs
    const doneParentMd = [
      "- DONE 09:00-10:00 写周报 1h",
      "  - [x] 拉数据",
      "  - [x] 写总结",
    ].join("\n");
    const doneParentItems = journal.parseJournal(doneParentMd, cfg);
    assert.equal(doneParentItems[0].substeps.done, 2);
    assert.equal(doneParentItems[1].substep, true);
    assert.equal(doneParentItems[2].substep, true);
    assert.equal(journal.isCountedDoneTask(doneParentItems[0]), true);
    assert.equal(journal.isCountedDoneTask(doneParentItems[1]), false);
    const doneParentObs = timingRules.reconcileObservedTiming({
      content: doneParentMd,
      cfg,
      prev: new Map(),
      workLog: {},
      doneTimes: {},
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 10 * 60,
    });
    assert.equal(doneParentObs.cur.has("拉数据"), false, "checked substep skipped by reconcileObservedTiming");
    schedule.applyWork(doneParentItems, cfg, "2026-11-30", 10 * 60, 0, {});
    assert.equal(doneParentItems[1].worked, undefined, "checked substep skipped by applyWork");
    timingRules.settleDoneTasks(doneParentItems, {});
    assert.equal(doneParentItems[1].segments, undefined, "checked substep does not get fabricated 15m segment");
    const doneSpans = spiralMath.spiralTaskSpans(doneParentItems, schedule.schedule(doneParentItems, cfg, 10 * 60, 0, {}), []);
    assert.deepEqual(doneSpans, [[9 * 60, 10 * 60]]);
    const dayRev = schedule.dayReview(doneParentItems, cfg);
    assert.equal(dayRev.summary.totalCount, 1);
    assert.equal(dayRev.summary.completedCount, 1);
    const periodRev = review.buildPeriodReview([{ dayKey: "2026-11-30", content: doneParentMd }], cfg);
    assert.equal(periodRev.fulfillment.plannedTotal, 1);
    assert.equal(periodRev.fulfillment.plannedDone, 1);
    assert.equal(periodRev.estimate.n, 1);

    // Exceptions NOT absorbed in default mode
    const excItems = journal.parseJournal([
      "- TODO 主任务 2h",
      "  - DONE 10:00-10:20 实做子项",
      "  - TODO 独立计时子项 30m",
      "  - TODO [#A] 主线子项",
      "  - TODO 🤖 AI 子项",
      "  - TODO 钟表子项",
      "    - ⏱ 10:30–10:40",
      "  - [ ] 普通子项",
    ].join("\n"), cfg);
    assert.equal(excItems.find((x) => x.label === "实做子项").substep, undefined);
    assert.equal(excItems.find((x) => x.label === "独立计时子项").substep, undefined);
    assert.equal(excItems.find((x) => x.label === "主线子项").substep, undefined);
    assert.equal(excItems.find((x) => x.label === "🤖 AI 子项").substep, undefined);
    assert.equal(excItems.find((x) => x.label === "钟表子项").substep, undefined);
    assert.equal(excItems.find((x) => x.label === "普通子项").substep, true);

    // topLevelBudgetOnly=true absorbs timed & untimed indented manual children, keeps top-level non-container
    const topCfg = { ...cfg, topLevelBudgetOnly: true };
    const topItems = journal.parseJournal([
      "- TODO 顶层大块",
      "  - TODO 有预算子块 30m",
      "  - DONE 10:00-10:15 实做子块",
      "  - TODO 🤖 AI 子块",
      "  - [x] 普通勾选",
    ].join("\n"), topCfg);
    assert.equal(topItems[0].container, undefined, "top-level parent is never downgraded to container");
    assert.equal(topItems.find((x) => x.label === "有预算子块").substep, true);
    assert.equal(topItems.find((x) => x.label === "实做子块").substep, undefined);
    assert.equal(topItems.find((x) => x.label === "🤖 AI 子块").substep, undefined);
    assert.equal(topItems.find((x) => x.label === "普通勾选").substep, true);
    assert.deepEqual(topItems[0].substeps, { done: 1, total: 2 });
  }

  // Whole-task scheduling (splitTasks=false) + DOING split exception + fragmented status
  {
    const splitCfg = { ...cfg, dayStart: 9, dayEnd: 13, splitTasks: false, minChunk: 10 };
    const md = [
      "- 10:00-11:00 固定会议",
      "- TODO 长任务 90m",
      "- TODO 短任务 30m",
    ].join("\n");
    const items = journal.parseJournal(md, splitCfg);
    const plan = schedule.schedule(items, splitCfg, 9 * 60, 0, {});
    const longTk = plan.queue.find((t) => t.label === "长任务");
    const shortTk = plan.queue.find((t) => t.label === "短任务");
    assert.deepEqual(longTk.segments, [[11 * 60, 12 * 60 + 30]], "whole long TODO skips 60m gap before event");
    assert.deepEqual(shortTk.segments, [[9 * 60, 9 * 60 + 30]], "short TODO backfills earlier 60m gap");

    // DOING task still starts immediately at now and splits across event
    const doingItems = journal.parseJournal([
      "- 10:00-11:00 固定会议",
      "- DOING 09:00 进行中长任务 90m",
    ].join("\n"), splitCfg);
    const doingPlan = schedule.schedule(doingItems, splitCfg, 9 * 60, 0, {});
    assert.deepEqual(doingPlan.queue[0].segments, [[9 * 60, 10 * 60], [11 * 60, 11 * 60 + 30]]);

    // Unplaceable whole task yields fragmented status
    const fragCfg = { ...cfg, dayStart: 9, dayEnd: 12, splitTasks: false };
    const fragItems = journal.parseJournal([
      "- 10:00-11:00 固定会议",
      "- TODO 超大整块任务 90m",
    ].join("\n"), fragCfg);
    const fragPlan = schedule.schedule(fragItems, fragCfg, 9 * 60, 0, {});
    const fragCap = schedule.capacity(fragItems, fragPlan, fragCfg, 9 * 60, 0, {});
    assert.equal(fragCap.status.key, "fragmented");
    assert.equal(fragCap.unplaced, 90);
  }

  // Stateless EXPERIENCE_PRESETS, matchExperiencePreset, and pastDayComputeSig invalidation
  {
    const lightCfg = { ...constants.DEFAULTS, ...constants.EXPERIENCE_PRESETS.find((p) => p.id === "lightweight").values };
    const fullCfg = { ...constants.DEFAULTS, ...constants.EXPERIENCE_PRESETS.find((p) => p.id === "full").values };
    assert.equal(constants.matchExperiencePreset(lightCfg)?.id, "lightweight");
    assert.equal(constants.matchExperiencePreset(fullCfg)?.id, "full");
    assert.equal(constants.matchExperiencePreset({ ...lightCfg, showPomodoro: true }), null);

    const sigBase = cacheSig.pastDayComputeSig({ dayKey: "2026-11-30", content: "a", cfg, cal: null, mirrorSig: "" });
    assert.notEqual(sigBase, cacheSig.pastDayComputeSig({ dayKey: "2026-11-30", content: "a", cfg: { ...cfg, splitTasks: false }, cal: null, mirrorSig: "" }));
    assert.notEqual(sigBase, cacheSig.pastDayComputeSig({ dayKey: "2026-11-30", content: "a", cfg: { ...cfg, topLevelBudgetOnly: true }, cal: null, mirrorSig: "" }));
  }

  // Indented plain context notes and Agent Deck turn/summary lines are never misparsed as fixed events
  {
    const md = [
      "- 10:00-11:00 顶层评审",
      "  - 上次 09:00-09:30 的会议纪要",
      "- 今日日程",
      "  - 14:00-15:00 分组下的固定事件",
      "- TODO 准备发布会 1h",
      "  - 第6轮：预计 17:04–17:05 自动触发 <!-- ad-turn:20hyq0lfym:6 -->",
      "  - 摘要：17:10-17:20 完成 <!-- ad-summary:abc123:1 -->",
      "  - 待汇总 17:30-17:40 <!-- ad-summary-pending:abc123:2 -->",
      "  - 一级备注 15:00-15:30 讨论方案",
      "    - 二级备注 15:30-16:00 补充细节",
      "  - DONE 10:00-10:30 子任务",
      "  - TODO 16:00-16:30 彩排",
    ].join("\n");
    const parsed = journal.parseJournal(md, cfg);
    const events = parsed.filter((i) => i.kind === "event").map((i) => i.label);
    assert.deepEqual(events, ["顶层评审", "分组下的固定事件", "彩排"]);
    const doneSub = parsed.find((i) => i.label === "子任务");
    assert.equal(doneSub.kind, "task");
    assert.deepEqual(doneSub.actual, [10 * 60, 10 * 60 + 30]);
    assert.equal(parsed.some((i) => i.label.includes("ad-turn") || i.label.includes("第6轮") || i.label.includes("摘要") || i.label.includes("待汇总")), false);
  }

  // Review customization: custom deviation reason resolution, historical label fallback, AI prompt & debug sanitization
  {
    const revCfg = {
      ...cfg,
      reviewCustomReasons: "需求变更, 环境问题, scope, 需求变更",
      reviewAiPrompt: "请用一句话总结本周失控点：",
    };
    const reasons = review.resolveReviewReasons(revCfg);
    assert.equal(reasons.length, 8, "appends unique custom reasons after the 6 built-ins without duplicating 'scope'");
    assert.equal(reasons[6].id, "需求变更");
    assert.equal(reasons[6].custom, true);
    assert.equal(review.resolveReviewReasonLabel("scope", revCfg), constants.REVIEW_REASON_MAP.scope);
    assert.equal(review.resolveReviewReasonLabel("需求变更", revCfg), "需求变更");
    assert.equal(review.resolveReviewReasonLabel("已移除旧标签", { ...cfg, reviewCustomReasons: "" }), "已移除旧标签", "removed custom tag still displays cleanly");

    const daySnap = {
      dayKey: "2026_11_28",
      dateStr: "2026-11-28",
      path: "日记/2026_11_28.md",
      content: "- DONE 09:00-10:30 实现模块 30m\n",
      bounds: { start: 8 * 60, end: 24 * 60 },
      aiDay: null,
      gameSegs: [],
      pomoDone: [],
      pomoInterrupted: [],
    };
    const period = review.buildPeriodReview([daySnap], revCfg, {
      mode: "week",
      label: "2026-W48",
      reasons: { "2026_11_28|实现模块": "需求变更" },
    });
    assert.equal(period.reasons.totalTagged, 1);
    assert.deepEqual(period.reasons.items.map((x) => [x.id, x.label, x.count]), [["需求变更", "需求变更", 1]]);
    const md = review.formatReviewMarkdown(period, revCfg);
    assert.ok(md.includes("需求变更"));
    const customPrompt = review.formatReviewAiPrompt(period, revCfg);
    assert.ok(customPrompt.startsWith("请用一句话总结本周失控点：\n\n## 📏"));
    const defaultPrompt = review.formatReviewAiPrompt(period, { ...revCfg, reviewAiPrompt: "   " });
    assert.ok(defaultPrompt.startsWith(review.defaultReviewAiPrompt()));

    const dbg = updateCheck.buildSanitizedDebugInfo({
      version: "2.7.5",
      config: {
        ...revCfg,
        reviewDefaultMode: "month",
        reviewShowTrend: false,
        reviewShowRhythm: true,
        reviewShowAiSynergy: false,
      },
    });
    assert.equal(dbg.config.reviewDefaultMode, "month");
    assert.equal(dbg.config.reviewShowTrend, false);
    assert.equal("reviewCustomReasons" in dbg.config, false);
    assert.equal("reviewAiPrompt" in dbg.config, false);
    assert.equal(updateCheck.GITHUB_WIKI_URL, "https://github.com/MatsuriMW/nautilus-spiral/wiki");
  }

  // Agent Deck cross-day continuation reference line (<!-- ad-cont:... -->) must never be parsed as a fixed event
  {
    const contLines = [
      "- 📎 今天 10:20–10:27 续聊：[[2026_11_30#^ad-cross]]（Claude · 第 34–36 轮） <!-- ad-cont:0123456789:abcdef01 -->",
      "- 📎 Continued today 10:20–10:27: [[2026_11_30#^ad-cross]] (Claude · Rounds 34–36) <!-- ad-cont:0123456789:abcdef02 -->",
    ].join("\n");
    assert.deepEqual(journal.parseJournal(contLines, cfg), [], "ignores Agent Deck cross-day continuation refs");
  }

  // AI auto-logged estimate exemption + duration-only clock + untimed done predicates
  {
    assert.deepEqual(time.parseActualTimeInput("", cfg), { empty: true });
    assert.deepEqual(time.parseActualTimeInput("25m", cfg), { kind: "duration", minutes: 25 });
    assert.deepEqual(time.parseActualTimeInput("1h10m", cfg), { kind: "duration", minutes: 70 });
    assert.deepEqual(time.parseActualTimeInput("25", cfg), { kind: "duration", minutes: 25 });
    assert.deepEqual(time.parseActualTimeInput("14:00-14:25", cfg), { kind: "range", start: 14 * 60, end: 14 * 60 + 25, minutes: 25 });
    assert.ok(time.parseActualTimeInput("10:75-11:00", cfg).bad);
    assert.ok(time.parseActualTimeInput("14:00-14:00", cfg).bad);
    assert.ok(time.parseActualTimeInput("1-2h", cfg).bad);
    assert.ok(time.parseActualTimeInput("25m abc", cfg).bad);

    const durClock = journal.parseClock("⏱ 共 25m", cfg);
    assert.deepEqual(durClock?.segs, []);
    assert.equal(durClock?.total, 25);
    assert.equal(durClock?.isAgent, false);
    assert.equal(journal.parseClock("⏱ total 1h15m", cfg)?.total, 75);
    assert.equal(journal.parseClock("⏱ 10:75–11:00", cfg), null);

    const aiDoneMd = [
      "- DONE 🤖 14:00-14:20 自动修复 30m 漏洞",
      "- DONE 🤖 15:00 自动记录 45m 清理",
      "- DONE 🤖 16:00 带计时子项 20m",
      "  - ⏱ 15:40–16:00 · 共 20m · Claude <!-- ad-clock:abcd1234 -->",
      "- DONE 🤖 无时间戳总结 15m",
      "- DONE 未计时人工任务 30m",
      "- DONE 人工补填时长 30m",
      "  - ⏱ 共 25m",
      "- DONE 重构模块 1h",
      "  - DONE 🤖 子项协助",
      "    - ⏱ 17:00–17:40 · 共 40m · Codex <!-- ad-clock:efgh5678 -->",
    ].join("\n");
    const aiDoneItems = journal.parseJournal(aiDoneMd, cfg);
    assert.equal(aiDoneItems[0].est, null);
    assert.equal(aiDoneItems[1].est, null);
    assert.equal(aiDoneItems[1].explicitDur, false);
    assert.equal(aiDoneItems[2].est, null);
    assert.equal(aiDoneItems[2].explicitDur, false);
    assert.equal(aiDoneItems[3].est, null);
    assert.equal(aiDoneItems[3].explicitDur, false);

    schedule.applyWork(aiDoneItems, cfg, "2026-12-01", 18 * 60, 0, {});
    assert.equal(schedule.isUntimedDoneTask(aiDoneItems[4]), true);
    assert.equal(schedule.isUntimedDoneTask(aiDoneItems[5]), false);
    assert.equal(schedule.resolveDoneTaskActualMinutes(aiDoneItems[5]), 25);

    const dr = schedule.dayReview(aiDoneItems, cfg, { live: false });
    assert.deepEqual(
      dr.rows.map((r) => [r.label, r.state, r.plannedMinutes, r.actualMinutes]),
      [
        ["未计时人工任务", "not-tracked", 30, 0],
        ["人工补填时长", "compared", 30, 25],
        ["重构模块", "compared", 60, 40],
      ],
    );

    const pr = review.buildPeriodReview([
      {
        dayKey: "2026-12-01",
        dateStr: "2026-12-01",
        path: "日记/2026-12-01.md",
        content: "- DONE 🤖 14:00-14:30 自动修 bug 1h\n- DONE 15:00-15:40 人工任务 30m\n",
        bounds: { start: 8 * 60, end: 24 * 60 },
        aiDay: null,
        gameSegs: [],
        pomoDone: [],
        pomoInterrupted: [],
      },
    ], cfg, { mode: "day", label: "2026-12-01" });
    assert.equal(pr.estimate.n, 1);
    assert.equal(pr.estimate.sumE, 30);
    assert.equal(pr.estimate.sumA, 40);
    assert.equal(pr.humanAi.aiTaskMin, 30);
  }

  // Unified task-semantics layer + goalUnder / insertGoalLine nested wrapper & indent handling
  {
    assert.equal(taskSemantics.checkboxToKw(" "), "TODO");
    assert.equal(taskSemantics.checkboxToKw("/"), "DOING");
    assert.equal(taskSemantics.checkboxToKw("-"), "CANCELLED");
    assert.equal(taskSemantics.checkboxToKw("x"), "DONE");
    assert.equal(taskSemantics.checkboxToKw("X"), "DONE");
    assert.equal(taskSemantics.checkboxToKw("?"), null);

    const kDoing = taskSemantics.classifyTaskKw("IN-PROGRESS");
    assert.equal(kDoing.canon, "DOING");
    assert.equal(kDoing.state, "open");
    assert.equal(kDoing.doing, true);
    const kFail = taskSemantics.classifyTaskKw("FAILED");
    assert.equal(kFail.state, "drop");
    assert.equal(kFail.mainState, "failed");
    assert.equal(kFail.isDrop, true);
    assert.equal(kFail.isTerminal, true);
    const kWait = taskSemantics.classifyTaskKw("MAYBE");
    assert.equal(kWait.canon, "WAITING");
    assert.equal(kWait.suspended, true);
    const kAgent = taskSemantics.classifyTaskKw("TOREVIEW");
    assert.equal(kAgent.paused, true);
    assert.equal(kAgent.agentKw, "TOREVIEW");

    assert.equal(taskSemantics.shouldInheritAncestorState({ inherited: { state: "done" }, state: "drop" }), false);
    assert.equal(taskSemantics.shouldInheritAncestorState({ inherited: "done", state: "failed", isMain: true }), false);
    assert.equal(taskSemantics.shouldInheritAncestorState({ inherited: { state: "done" }, state: "open", auto: true }), true);
    assert.equal(taskSemantics.shouldInheritAncestorState({ inherited: { state: "doing" }, state: "open", auto: true }), false);

    assert.equal(taskSemantics.isCarriedOverLabel("修 bug ← 2026-12-01"), true);
    assert.equal(taskSemantics.isCarriedOverLabel("修 bug"), false);
    assert.equal(taskSemantics.resolveTaskSpentMinutes({ spentToday: 12, spentBefore: 18 }), 30);
    assert.ok(taskSemantics.resolveEffectiveClock({ label: "正常任务", state: "done", clock: { segs: [[600, 620]], total: 20 } }));
    assert.equal(taskSemantics.resolveEffectiveClock({ label: "顺延任务 ← 2026-12-01", state: "done", clock: { segs: [[600, 620]], total: 20 } }), null);
    assert.equal(taskSemantics.resolveEffectiveClock({ label: "进行中", state: "open", doing: true, _workLogSegs: [[600, 620]], clock: { segs: [[600, 620]], total: 20 } }, [[600, 620]]), null);
    assert.equal(taskSemantics.hasRecordedTaskWork({ kind: "task", state: "done", clock: { total: 20 } }), true);

    const kanbanLines = [
      "- DOING [#A] 今日备研 25% 30m",
      "  ✓ 做完了",
      "  [|] 看板 2",
      "    - 🎯 目标：背单词x10、复习单词x10",
      "  - DOING 背单词x10",
    ];
    assert.equal(journal.goalUnder(kanbanLines, 0)?.text, "背单词x10、复习单词x10");

    const childGoalOnlyLines = [
      "- DOING [#A] 母块主线 1h",
      "  - DOING [#A] 子任务",
      "    - 🎯 目标：仅属于子任务",
    ];
    assert.equal(journal.goalUnder(childGoalOnlyLines, 0), null, "child task goal must not satisfy parent mainline");
    assert.equal(journal.goalUnder(childGoalOnlyLines, 1)?.text, "仅属于子任务");

    const twoSpaceChildLines = [
      "- DOING [#A] 备研主线",
      "^main-id",
      "  - DOING 子步骤",
    ];
    assert.equal(taskSemantics.findDirectChildIndent(twoSpaceChildLines, 0), "  ");
    assert.equal(journal.insertGoalLine(twoSpaceChildLines, 0, "完成一章"), true);
    assert.deepEqual(twoSpaceChildLines, [
      "- DOING [#A] 备研主线",
      "^main-id",
      "  - 🎯 目标：完成一章",
      "  - DOING 子步骤",
    ]);

    const bareParentLines = ["- DOING [#A] 单独主线"];
    assert.equal(taskSemantics.findDirectChildIndent(bareParentLines, 0), "\t");
    assert.equal(journal.insertGoalLine(bareParentLines, 0, "写出草稿"), true);
    assert.deepEqual(bareParentLines, ["- DOING [#A] 单独主线", "\t- 🎯 目标：写出草稿"]);

    // 3-layer extractions: journal-edits re-export parity, resolveDayBounds, and extractEstimateRows
    assert.equal(journal.toDoing, journalEdits.toDoing);
    assert.equal(journal.toDone, journalEdits.toDone);
    assert.equal(journal.toKeyword, journalEdits.toKeyword);
    assert.equal(journal.cycleUpNextStatus, journalEdits.cycleUpNextStatus);
    assert.equal(journal.stepProgressLine, journalEdits.stepProgressLine);
    assert.equal(journal.kwLine, journalEdits.kwLine);
    assert.equal(journal.kwLineChange, journalEdits.kwLineChange);

    const bCfg = { dayStart: 8, dayEnd: 28, dayBounds: { "2026-12-02": { start: 9 * 60 }, "2026-12-03": { start: 7 * 60 + 30, end: 25 * 60 } } };
    assert.deepEqual(time.resolveDayBounds(bCfg, "2026-12-01"), { bounds: {}, start: 480, end: 1680 });
    assert.deepEqual(time.resolveDayBounds(bCfg, "2026-12-02"), { bounds: { start: 540 }, start: 540, end: 1680 });
    assert.deepEqual(time.resolveDayBounds(bCfg, "2026-12-03"), { bounds: { start: 450, end: 1500 }, start: 450, end: 1500 });

    const rowMd = [
      "- 09:00-10:00 评审会议 #work",
      "  - ⏱ 09:00-10:20",
      "- DONE [#A] 今日备研 1h #study",
      "  - DONE 子步骤",
      "  - ⏱ 10:30-11:20",
      "  - CANCELED 放弃子项 30m",
      "- DONE 未计时任务 20m",
      "- DONE 🤖 自动代理 30m",
      "  - ⏱ 12:00-12:15",
    ].join("\n");
    const rowLines = rowMd.split("\n");
    const rowItems = journal.parseJournal(rowMd, cfg);
    schedule.applyWork(rowItems, cfg, "2026-12-02", 0, -1, {});
    const extracted = review.extractEstimateRows(rowItems, rowLines, { dayKey: "2026-12-02", path: "日记/2026-12-02.md", auto: new Set(["自动代理"]) });
    assert.deepEqual(
      extracted.map((r) => [r.label, r.est, r.actual, r.cats]),
      [
        ["评审会议 #work", 60, 80, ["#work"]],
        ["今日备研 #study", 60, 50, ["#A", "#study"]],
      ],
    );

    // Edge cases 1: CRLF preservation, mixed indent goal/block lookup, and mirror EOL preservation
    const crlfMd = [
      "- DOING [#A] 跨平台主线 1h",
      "^crlf-id",
      "    - ⏱ 09:00-09:20",
      "- ![[src.md#^m1]]",
    ].join("\r\n");
    const crlfLines = tokens.splitLines(crlfMd);
    assert.equal(tokens.findBlockIdLine(crlfLines, "crlf-id"), 1);
    assert.equal(journal.insertGoalLine(crlfLines, 0, "保持 CRLF"), true);
    assert.equal(crlfLines[2], "    - 🎯 目标：保持 CRLF");
    assert.equal(journal.goalUnder(crlfLines, 0)?.text, "保持 CRLF");
    const mirOut = journal.applyMirrorLines(crlfMd, new Map([[3, { path: "src.md", line: 0, blockId: "m1", rawLine: "- DOING 09:30 远程任务 30m\r" }]]));
    assert.ok(mirOut.content.includes("\r\n"), "applyMirrorLines preserves CRLF");
    assert.equal(mirOut.mirrorMap.get(3)?.rawLine, "- DOING 09:30 远程任务 30m");

    const kwCr = journalEdits.toKeyword("- TODO 测试 CRLF 30m\r", "DOING", "10:00");
    assert.equal(kwCr, "- DOING 10:00 测试 CRLF 30m\r");
    const cycCr = journalEdits.cycleUpNextStatus("- DOING 10:00 测试 CRLF 30m\r", null, "10:30", { hasClock: false });
    assert.equal(cycCr.nextRaw, "- DONE 10:00-10:30 测试 CRLF 30m\r");
    const stepCr = journalEdits.stepProgressLine("- DOING 10:00 测试 CRLF 75% 30m\r", 25, "10:40", { hasClock: true });
    assert.equal(stepCr.nextRaw, "- DONE 10:40 测试 CRLF 30m\r");

    // Edge cases 2: midnight, multi-segment, duration-only, and carry-over - ⏱ semantics
    const midClockTask = { kind: "task", label: "夜读", state: "done", clock: { segs: [[23 * 60 + 40, 24 * 60 + 25]], total: 45 }, doneAt: 24 * 60 + 30 };
    assert.equal(taskSemantics.formatDoneTaskTime(midClockTask), "23:40–次日00:25");
    const multiSegTask = { kind: "task", label: "分段", state: "done", clock: { segs: [[540, 560], [600, 620]], total: 40 }, doneAt: 25 * 60 + 5 };
    assert.equal(taskSemantics.formatDoneTaskTime(multiSegTask), "次日 01:05");
    const durOnlyClockTask = { kind: "task", label: "只记时长", state: "done", clock: { segs: [], total: 25 }, doneAt: 18 * 60 };
    assert.equal(taskSemantics.formatDoneTaskTime(durOnlyClockTask), "18:00");
    assert.equal(taskSemantics.hasRecordedTaskWork(durOnlyClockTask), true);
    assert.equal(taskSemantics.resolveDoneTaskActualMinutes(durOnlyClockTask), 25);
    assert.equal(taskSemantics.isUntimedDoneTask(durOnlyClockTask), false);

    const carryTask = { kind: "task", label: "顺延任务 ← 2026-12-01", state: "done", actual: [600, 630], clock: { segs: [[700, 710]], total: 10 }, doneAt: 630 };
    assert.equal(taskSemantics.resolveEffectiveClock(carryTask), null);
    assert.equal(taskSemantics.resolveDoneTaskActualMinutes(carryTask), 30);

    // Edge cases 3: resolveDayBounds handles falsy midnight start:0 and undefined inputs
    assert.deepEqual(time.resolveDayBounds({ dayStart: 8, dayEnd: 24, dayBounds: { "2026-12-02": { start: 0, end: 24 * 60 } } }, "2026-12-02"), {
      bounds: { start: 0, end: 1440 },
      start: 0,
      end: 1440,
    });
    assert.deepEqual(time.resolveDayBounds(undefined, ""), { bounds: {}, start: 420, end: 1440 });

    // Edge cases 4: deeply nested drop subtrees do not leak - ⏱ or resurrect descendants
    const deepDropMd = [
      "- DONE [#A] 备研主块 2h",
      "  - DONE 兄弟任务甲 30m",
      "  - CANCELED 取消分支 30m",
      "    - DONE 不应复活的孙任务 20m",
      "      - ⏱ 10:00-10:20",
      "    - ⏱ 10:20-10:30",
      "  - DONE 兄弟任务乙 30m",
      "    - ⏱ 11:00-11:30",
      "- CANCELED 整棵取消树 1h",
      "  - DOING 被吞掉的进行中 20m",
      "  - DONE 被吞掉的已完成 20m",
    ].join("\n");
    const deepItems = journal.parseJournal(deepDropMd, cfg);
    assert.deepEqual(
      deepItems.filter((i) => i.kind === "task").map((i) => [i.label, i.clock?.segs || []]),
      [
        ["备研主块", []],
        ["兄弟任务甲", []],
        ["兄弟任务乙", [[11 * 60, 11 * 60 + 30]]],
      ],
      "deeply nested drop subtrees isolate - ⏱ and suppress all dropped descendants",
    );

    // Pinned tasks pure domain helpers
    const dayKey = "2026-12-03";
    const store = {};
    assert.equal(pinnedTasks.taskPinKey({ kind: "event", label: "开会" }), "");
    assert.equal(pinnedTasks.taskPinKey({ kind: "task", label: "任务 3 ← 2026-12-02" }), "任务 3");
    assert.equal(pinnedTasks.togglePinnedTask(store, dayKey, { kind: "event", label: "开会" }).changed, false);

    // Pin tasks 5, 3, 4 -> preserved in pin order
    const t3 = { kind: "task", line: 2, label: "任务 3" };
    const t4 = { kind: "task", line: 3, label: "任务 4" };
    const t5 = { kind: "task", line: 4, label: "任务 5" };
    const t6 = { kind: "task", line: 5, label: "任务 6" };
    const t7 = { kind: "task", line: 6, label: "任务 7", overflow: 20 };
    const t8 = { kind: "task", line: 7, label: "任务 8" };
    const t9 = { kind: "task", line: 8, label: "任务 9" };

    pinnedTasks.togglePinnedTask(store, dayKey, t5);
    pinnedTasks.togglePinnedTask(store, dayKey, t3);
    pinnedTasks.togglePinnedTask(store, dayKey, t4);
    pinnedTasks.togglePinnedTask(store, dayKey, t7);
    pinnedTasks.togglePinnedTask(store, dayKey, t8);
    pinnedTasks.togglePinnedTask(store, dayKey, t9);
    pinnedTasks.togglePinnedTask(store, dayKey, "不存在的任务");
    assert.deepEqual(
      pinnedTasks.getPinnedTaskKeys(store, dayKey),
      ["任务 5", "任务 3", "任务 4", "任务 7", "任务 8", "任务 9", "不存在的任务"],
    );
    assert.equal(pinnedTasks.isTaskPinned(store, dayKey, t3), true);

    const partialT3Over = { item: t3, canMenu: true, canPinMenu: true };
    const part = pinnedTasks.partitionPinnedRows({
      pinnedKeys: pinnedTasks.getPinnedTaskKeys(store, dayKey),
      upNextRows: [
        { item: { kind: "task", line: 0, label: "任务 1" } },
        { item: t3 },
        { item: t4 },
        { item: t5 },
        { item: t6 },
      ],
      overRows: [
        partialT3Over,
        { item: t7, canMenu: false, canPinMenu: true },
      ],
      parkedRows: [{ item: t8 }],
      doneRows: [{ item: t9 }, { item: { kind: "task", line: 9, label: "任务 10" } }],
    });

    assert.deepEqual(part.pinnedRows.map((r) => r.item.label), ["任务 5", "任务 3", "任务 4", "任务 7", "任务 8", "任务 9"]);
    assert.equal(part.pinnedRows.every((r) => r.isPinned), true);
    assert.equal(part.pinnedRows[3].canMenu, true, "overflow pinned row promotes canPinMenu to canMenu");
    assert.deepEqual(part.upNextRows.map((r) => r.item.label), ["任务 1", "任务 6"]);
    assert.deepEqual(part.overRows.map((r) => r.item.label), [], "partially placed t3 and t7 are both removed from overRows");
    assert.deepEqual(part.parkedRows, []);
    assert.equal(part.movedFromOver, true);

    const unpinned = pinnedTasks.togglePinnedTask(store, dayKey, t3);
    assert.equal(unpinned.pinned, false);
    assert.equal(pinnedTasks.isTaskPinned(store, dayKey, t3), false);
    const cleared = pinnedTasks.clearPinnedTasks(store, dayKey);
    assert.equal(cleared.changed, true);
    assert.deepEqual(pinnedTasks.getPinnedTaskKeys(store, dayKey), []);
    assert.equal(pinnedTasks.clearPinnedTasks(store, dayKey).changed, false);

    // Historical toKeyword + resolveTaskAgentSessions
    assert.equal(
      journalEdits.toKeyword("- TOREVIEW 🤖 21:59-00:06 排查箭头", "DONE", "03:50", { isToday: false }),
      "- DONE 21:59-00:06 🤖 排查箭头",
      "non-DONE recorded range is preserved when marking DONE",
    );
    assert.equal(
      journalEdits.toKeyword("- TODO 补历史任务", "DONE", "03:50", { isToday: false }),
      "- DONE 补历史任务",
      "non-today TODO -> DONE omits today's current clock stamp",
    );
    assert.equal(
      journalEdits.toKeyword("- TODO 补历史任务", "DOING", "03:50", { isToday: false }),
      "- DOING 补历史任务",
      "non-today TODO -> DOING omits today's current clock stamp",
    );

    const resolved = aiCore.resolveTaskAgentSessions({
      item: { kind: "task", line: 0, label: "🤖 排查箭头" },
      journalLines: ["- TOREVIEW 🤖 21:59-00:06 排查箭头 ^b1"],
      linkInfo: { sid: "sid-link", agent: "codex" },
      deckSessions: [{ sid: "sid-deck", agent: "claude", title: "Deck session" }],
      deckBindings: new Map([
        ["sid-bind", { sid: "sid-bind", agent: "codex", blockId: "b1" }],
        ["sid-deck", { sid: "sid-deck", agent: "claude", key: "🤖 排查箭头" }],
      ]),
      aiList: [{ sid: "sid-link", agent: "codex", title: "Link title", min: 25 }],
      sessionMeta: (sid) => (sid === "sid-bind" ? { cwd: "/repo/proj", title: "Bind title" } : null),
    });
    assert.deepEqual(resolved.map((s) => s.sid), ["sid-deck", "sid-link", "sid-bind"]);
    assert.equal(resolved[1].title, "Link title");
    assert.equal(resolved[2].cwd, "/repo/proj");

    const fallbackOnly = aiCore.resolveTaskAgentSessions({
      item: { kind: "task", line: 0, label: "🤖 自动任务", auto: true },
      fallbackSessions: [{ sid: "sid-fb", agent: "claude", related: false, overlap: 12 }],
      isAuto: true,
    });
    assert.deepEqual(fallbackOnly.map((s) => s.sid), ["sid-fb"], "auto task falls back to first overlapping session");
  }

  // Empty spiral slot/gap helpers: nearestSpiralMinute, suggestSlotRange, formatSpiralEntryLine, appendJournalEntryLine
  {
    const geom = spiralMath.spiralGeometry(7 * 60, 24 * 60);
    const [tx, ty] = geom.pt(15 * 60 + 20);
    assert.equal(
      spiralMath.nearestSpiralMinute(tx, ty, { pt: geom.pt, min: 14 * 60, max: 18 * 60, step: 5 }),
      15 * 60 + 20,
      "nearestSpiralMinute recovers exact clicked minute on the spiral curve",
    );
    assert.equal(
      spiralMath.nearestSpiralMinute(NaN, ty, { pt: geom.pt, min: 14 * 60, max: 18 * 60, fallback: 14 * 60 }),
      14 * 60,
      "nearestSpiralMinute returns fallback on invalid coordinates",
    );

    assert.deepEqual(
      spiralMath.suggestSlotRange(900, 945, 912, { defaultDur: 30, preferFullMax: 60 }),
      { start: 900, end: 945 },
      "short slot <= preferFullMax selects the whole slot",
    );
    assert.deepEqual(
      spiralMath.suggestSlotRange(900, 1140, 963, { defaultDur: 30, preferFullMax: 60 }),
      { start: 965, end: 995 },
      "long slot snaps near clickedMin",
    );
    assert.deepEqual(
      spiralMath.suggestSlotRange(900, 1140, 1135, { defaultDur: 30, preferFullMax: 60 }),
      { start: 1110, end: 1140 },
      "near-end click clamps within slot end",
    );
    assert.deepEqual(
      spiralMath.suggestSlotRange(600, 705, 620, { defaultDur: 30, preferFullMax: 120 }),
      { start: 600, end: 705 },
      "past gap with preferFullMax=120 selects full gap",
    );

    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "scheduled", title: "写方案", start: 930, end: 960, priority: "A" }),
      "- TODO [#A] 15:30-16:00 写方案",
    );
    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "event", title: "午休", start: 720, end: 780 }),
      "- 12:00-13:00 午休",
    );
    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "todo", title: "整理笔记", duration: 45, priority: "b" }),
      "- TODO [#B] 整理笔记 45m",
    );
    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "todo", title: "读论文 1h", duration: 30 }),
      "- TODO 读论文 1h",
      "todo mode does not duplicate duration already written in title",
    );
    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "done", title: "补录复盘", start: 1380, end: 1440 }),
      "- DONE 23:00-24:00 补录复盘",
    );
    assert.equal(
      journalEdits.formatSpiralEntryLine({ mode: "done", title: "深夜收尾", start: 1440, end: 1500 }),
      "- DONE 00:00-01:00 深夜收尾",
    );

    // Round-trip through parseJournal
    const rtItems = journal.parseJournal([
      "- TODO [#A] 15:30-16:00 写方案",
      "- 12:00-13:00 午休",
      "- TODO [#B] 整理笔记 45m",
      "- DONE 23:00-24:00 补录复盘",
    ].join("\n"), cfg);
    assert.equal(rtItems[0].kind, "event");
    assert.equal(rtItems[0].start, 930);
    assert.equal(rtItems[0].end, 960);
    assert.equal(rtItems[0].priority, "A");
    assert.equal(rtItems[1].kind, "event");
    assert.equal(rtItems[1].start, 720);
    assert.equal(rtItems[2].kind, "task");
    assert.equal(rtItems[2].dur, 45);
    assert.equal(rtItems[3].kind, "task");
    assert.equal(rtItems[3].state, "done");
    assert.deepEqual(rtItems[3].actual, [1380, 1440]);

    // appendJournalEntryLine edge cases
    const lEmpty = [""];
    assert.equal(journalEdits.appendJournalEntryLine(lEmpty, "- TODO 15:30-16:00 写方案"), 1);
    assert.deepEqual(lEmpty, ["- TODO 15:30-16:00 写方案"]);

    const lTrailing = ["- TODO 早会", "", ""];
    journalEdits.appendJournalEntryLine(lTrailing, "- TODO 15:30-16:00 写方案");
    assert.deepEqual(lTrailing, ["- TODO 早会", "- TODO 15:30-16:00 写方案", "", ""]);

    const lFront = ["---", "date: 2026-12-03", "---"];
    journalEdits.appendJournalEntryLine(lFront, "- 12:00-13:00 午休");
    assert.deepEqual(lFront, ["---", "date: 2026-12-03", "---", "", "- 12:00-13:00 午休"]);

    const lFence = ["```js", "const a = 1;"];
    journalEdits.appendJournalEntryLine(lFence, "- TODO 15:30-16:00 写方案");
    assert.deepEqual(lFence, ["```js", "const a = 1;", "- TODO 15:30-16:00 写方案"]);
  }

  console.log("PASS unit-core: pure core isolation, buildSpiralScene ViewModel, label policy/scale, pomodoro, journal, CRLF, update-check, chip-list, and review passed");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
