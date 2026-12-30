const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const [
    { setLocale },
    constants,
    journal,
    timing,
    schedule,
    time,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/timing-rules.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href),
  ]);

  setLocale("zh-CN");
  const cfg = { ...constants.DEFAULTS, format: "YYYY-MM-DD" };
  assert.equal(constants.DEFAULTS.clockToNote, true);

  // 1. CLOCK_WRITE_STATUSES & shouldWriteClockOnKeyword
  for (const kw of ["DONE", "done", "YES", "PAUSED", "SUSPENDED", "FAILED", "CANCELLED", "CANCELED", "NO"]) {
    assert.equal(timing.shouldWriteClockOnKeyword(kw), true, `${kw} should trigger clock writeback`);
  }
  for (const kw of ["TODO", "LATER", "WAITING", "WAIT", "MAYBE", "DOING", ""]) {
    assert.equal(timing.shouldWriteClockOnKeyword(kw), false, `${kw} must stay silent in workLog`);
  }

  // 2. DOING -> TODO stays quiet in note; DOING -> PAUSED / DONE writes cumulative segments
  {
    const workLog = {};
    const doneTimes = {};
    let res = timing.reconcileObservedTiming({
      content: "- DOING 09:00 写架构设计",
      cfg,
      prev: null,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: false,
      now: 9 * 60,
    });
    assert.deepEqual(res.clockKeys, []);

    res = timing.reconcileObservedTiming({
      content: "- TODO 写架构设计",
      cfg,
      prev: res.cur,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 9 * 60 + 20,
    });
    assert.deepEqual(res.clockKeys, [], "DOING -> TODO without prior ⏱ does not clutter note");
    assert.deepEqual(workLog["2026-11-30"]["写架构设计"], [[9 * 60, 9 * 60 + 20]]);

    res = timing.reconcileObservedTiming({
      content: "- DOING 10:00 写架构设计",
      cfg,
      prev: res.cur,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 10 * 60,
    });
    assert.deepEqual(res.clockKeys, []);

    const pausedText = "- PAUSED 写架构设计";
    res = timing.reconcileObservedTiming({
      content: pausedText,
      cfg,
      prev: res.cur,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 10 * 60 + 40,
    });
    assert.deepEqual(res.clockKeys, ["写架构设计"], "DOING -> PAUSED queues cumulative ⏱");
    assert.deepEqual(workLog["2026-11-30"]["写架构设计"], [[9 * 60, 9 * 60 + 20], [10 * 60, 10 * 60 + 40]]);
    const updated = timing.upsertAutoClockLine(pausedText, "写架构设计", workLog["2026-11-30"]["写架构设计"], cfg);
    assert.equal(updated, "- PAUSED 写架构设计\n\t- ⏱ 09:00–09:20、10:00–10:40 · 共 1h");
  }

  // 3. TODO -> PAUSED / SUSPENDED / FAILED / CANCELLED flushes accumulated workLog & writes under target line
  for (const [midKw, endLine, expectedKey] of [
    ["TODO", "- PAUSED 暂停任务", "暂停任务"],
    ["TODO", "- SUSPENDED 暂缓任务", "暂缓任务"],
    ["TODO", "- FAILED 放弃任务", "放弃任务"],
    ["TODO", "- CANCELLED 取消任务", "取消任务"],
    ["DOING 11:00", "- FAILED 直接失败", "直接失败"],
    ["DOING 11:00", "- CANCELLED 直接取消", "直接取消"],
    ["[/]", "- [-] 复选框取消", "复选框取消"],
  ]) {
    const workLog = {};
    const doneTimes = {};
    let res = timing.reconcileObservedTiming({
      content: `- DOING 11:00 ${expectedKey}`,
      cfg,
      prev: null,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: false,
      now: 11 * 60,
    });
    if (midKw === "TODO") {
      res = timing.reconcileObservedTiming({
        content: `- TODO ${expectedKey}`,
        cfg,
        prev: res.cur,
        workLog,
        doneTimes,
        dayKey: "2026-11-30",
        isToday: true,
        record: true,
        now: 11 * 60 + 25,
      });
      assert.deepEqual(res.clockKeys, []);
    }
    res = timing.reconcileObservedTiming({
      content: endLine,
      cfg,
      prev: res.cur,
      workLog,
      doneTimes,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 11 * 60 + 30,
    });
    assert.deepEqual(res.clockKeys, [expectedKey], `${midKw} -> ${endLine} must queue clockKeys`);
    const wrote = timing.upsertAutoClockLine(endLine, expectedKey, workLog["2026-11-30"][expectedKey], cfg);
    assert.ok(wrote.includes("- ⏱ "), `${endLine} receives - ⏱ child line`);
  }

  // 4. Existing manual ⏱ stays synchronized even when switching back to TODO (DOING -> TODO)
  {
    const workLog = { "2026-11-30": { 续做: [[9 * 60, 9 * 60 + 15]] } };
    const startText = "- DOING 10:00 续做\n\t- ⏱ 09:00–09:15 · 共 15m";
    let res = timing.reconcileObservedTiming({
      content: startText,
      cfg,
      prev: null,
      workLog,
      doneTimes: {},
      dayKey: "2026-11-30",
      isToday: true,
      record: false,
      now: 10 * 60,
    });
    res = timing.reconcileObservedTiming({
      content: "- TODO 续做\n\t- ⏱ 09:00–09:15 · 共 15m",
      cfg,
      prev: res.cur,
      workLog,
      doneTimes: {},
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 10 * 60 + 20,
    });
    assert.deepEqual(res.clockKeys, ["续做"], "existing ⏱ task continues syncing even on TODO");
  }

  // 5. clockToNote = false respects user opt-out for DONE / SUSPENDED unless already has ⏱ or forceClock
  {
    const cfgOff = { ...cfg, clockToNote: false };
    const workLog = {};
    let res = timing.reconcileObservedTiming({
      content: "- DOING 13:00 静音任务",
      cfg: cfgOff,
      prev: null,
      workLog,
      doneTimes: {},
      dayKey: "2026-11-30",
      isToday: true,
      record: false,
      now: 13 * 60,
    });
    res = timing.reconcileObservedTiming({
      content: "- SUSPENDED 静音任务",
      cfg: cfgOff,
      prev: res.cur,
      workLog,
      doneTimes: {},
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 13 * 60 + 20,
    });
    assert.deepEqual(res.clockKeys, []);
  }

  // 6. upsertAutoClockLine redundancy guard vs multi-segment & { force: true }
  assert.equal(
    timing.upsertAutoClockLine("- DONE 10:00-10:40 看书", "看书", [[600, 640]], cfg),
    "- DONE 10:00-10:40 看书",
    "single range already in DONE HH:MM-HH:MM skips redundant ⏱ line",
  );
  assert.equal(
    timing.upsertAutoClockLine("- DONE 10:00-10:40 看书", "看书", [[540, 560], [600, 640]], cfg),
    "- DONE 10:00-10:40 看书\n\t- ⏱ 09:00–09:20、10:00–10:40 · 共 1h",
    "multi-segment DONE writes cumulative ⏱ line",
  );
  assert.equal(
    timing.upsertAutoClockLine("- DONE 10:00 看书", "看书", [[600, 640]], cfg),
    "- DONE 10:00 看书\n\t- ⏱ 10:00–10:40 · 共 40m",
    "bare DONE HH:MM receives actual range ⏱ line",
  );
  assert.equal(
    timing.upsertAutoClockLine("- DONE 10:00-10:40 看书", "看书", [[600, 640]], cfg, { force: true }),
    "- DONE 10:00-10:40 看书\n\t- ⏱ 10:00–10:40 · 共 40m",
    "force:true (Pomodoro) writes ⏱ even with single-range DONE",
  );

  // 7. settleDoneTasks staleDoneAt guard
  const settledItems = journal.parseJournal("- DONE 20:00 玩游戏", cfg);
  settledItems[0].worked = [[20 * 60, 21 * 60 + 40]];
  settledItems[0].spentToday = 100;
  settledItems[0].spentBefore = 0;
  timing.settleDoneTasks(settledItems, {});
  assert.equal(settledItems[0].dur, 100);
  assert.equal(settledItems[0].doneAt, 21 * 60 + 40);
  assert.deepEqual(settledItems[0].segments, [[20 * 60, 21 * 60 + 40]]);

  // 8. Manually renamed 🤖 AI conversation tasks must stay out of workLog & clockKeys
  {
    const wl = {};
    const autoKeys = new Set();
    const s1 = timing.reconcileObservedTiming({
      content: "- DOING 🤖 旧标题",
      prevRecord: null,
      dayKey: "2026-11-30",
      isToday: true,
      now: 10 * 60,
      nowMs: 10 * 3600e3,
      cfg,
      workLog: wl,
      autoKeys,
    });
    assert.deepEqual(wl, {});
    assert.deepEqual(s1.clockKeys, []);

    const s2 = timing.reconcileObservedTiming({
      content: "- DOING 🤖 新标题",
      prevRecord: s1.nextRecord,
      dayKey: "2026-11-30",
      isToday: true,
      now: 10 * 60 + 15,
      nowMs: (10 * 60 + 15) * 60e3,
      cfg,
      workLog: wl,
      autoKeys,
    });
    assert.deepEqual(wl, {});
    assert.deepEqual(s2.clockKeys, []);

    const s3 = timing.reconcileObservedTiming({
      content: "- PAUSED 🤖 新标题",
      prevRecord: s2.nextRecord,
      dayKey: "2026-11-30",
      isToday: true,
      now: 10 * 60 + 30,
      nowMs: (10 * 60 + 30) * 60e3,
      cfg,
      workLog: wl,
      autoKeys,
    });
    assert.deepEqual(wl, {});
    assert.deepEqual(s3.clockKeys, []);

    const s4 = timing.reconcileObservedTiming({
      content: "- DONE 🤖 新标题",
      prevRecord: s3.nextRecord,
      dayKey: "2026-11-30",
      isToday: true,
      now: 10 * 60 + 45,
      nowMs: (10 * 60 + 45) * 60e3,
      cfg,
      workLog: wl,
      autoKeys,
    });
    assert.deepEqual(wl, {});
    assert.deepEqual(s4.clockKeys, []);
  }

  // 9. Regression (11/22): headline 🤖 outer envelope + precise child ⏱ slices must render/total ⏱ slices
  {
    const { applyWork } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href);
    const lateCfg = { ...cfg, dayStart: 8, dayEnd: 32, dayCutoff: 8, workLog: {} };
    const md = [
      "- DONE 🤖 18:53-05:28 **配置带中文AI优先级的每日邮件摘要自动化**",
      "\t- ⏱ 04:42–04:43、05:29–05:30 · 共 2m · 798k tok · Antigravity",
      "- PAUSED 🤖 22:39-01:26 **重构**",
      "\t- ⏱ 00:12–01:27 · 共 56m · 728k tok · Antigravity",
    ].join("\n");
    const parsed = journal.parseJournal(md, lateCfg);
    assert.equal(parsed[0].actual, undefined);
    assert.equal(parsed[1].aiSpan, undefined);
    applyWork(parsed, lateCfg, "2026_11_22", 1800, -1, {});
    timing.settleDoneTasks(parsed, {});
    assert.deepEqual(parsed[0].segments, [[1722, 1723], [1769, 1770]]);
    assert.equal(parsed[0].dur, 2);
    assert.equal(parsed[0].doneAt, 1770);
    assert.deepEqual(parsed[1].worked, [[1452, 1527]]);
    assert.equal(parsed[1].spentToday, 56);
    assert.equal(parsed[1].dur, 56);

    const humanMd = [
      "- DONE 10:00-18:00 写方案 2h",
      "\t- ⏱ 10:00–10:30、17:30–18:00 · 共 1h",
      "- DONE 10:00-11:00 无子计时任务",
    ].join("\n");
    const humanParsed = journal.parseJournal(humanMd, lateCfg);
    assert.equal(humanParsed[0].actual, undefined);
    assert.equal(humanParsed[0].est, 120);
    assert.deepEqual(humanParsed[1].actual, [600, 660]);
    applyWork(humanParsed, lateCfg, "2026_11_22", 1800, -1, {});
    timing.settleDoneTasks(humanParsed, {});
    assert.deepEqual(humanParsed[0].segments, [[600, 630], [1050, 1080]]);
    assert.equal(humanParsed[0].dur, 60);
    assert.equal(humanParsed[0].doneAt, 1080);
    assert.deepEqual(humanParsed[1].segments, [[600, 660]]);
    assert.equal(humanParsed[1].dur, 60);
  }

  // 10. Carried-over ← task retains actual, and interstitial writeback appends at end of children & disambiguates duplicate titles
  {
    const carried = journal.parseJournal(
      "- DONE 16:00-17:30 顺延排查 1h ← 2026_11_26\n\t- ⏱ 16:00–17:30 · 共 1h30m",
      cfg,
    )[0];
    assert.deepEqual(carried.actual, [16 * 60, 17 * 60 + 30]);

    const withThoughts = [
      "- **10:30** DONE 调研方案",
      "  - 想法一",
      "  - 想法二",
    ].join("\n");
    const appended = timing.upsertAutoClockLine(withThoughts, "调研方案", [[10 * 60 + 30, 10 * 60 + 55]], cfg);
    assert.equal(
      appended,
      [
        "- **10:30** DONE 调研方案",
        "  - 想法一",
        "  - 想法二",
        "  - ⏱ 10:30–10:55 · 共 25m",
      ].join("\n"),
    );

    const dupDoing = [
      "- **09:30** DONE 看邮件",
      "\t- ⏱ 09:30–09:45 · 共 15m",
      "- **15:00** DOING 看邮件",
    ].join("\n");
    const dupDone = [
      "- **09:30** DONE 看邮件",
      "\t- ⏱ 09:30–09:45 · 共 15m",
      "- **15:00** DONE 看邮件",
    ].join("\n");
    const dupWl = { "2026-11-30": { "看邮件": [[9 * 60 + 30, 9 * 60 + 45], [15 * 60, 15 * 60 + 20]] } };
    const r1 = timing.reconcileObservedTiming({
      content: dupDoing,
      prev: null,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 15 * 60 + 5,
      nowMs: (15 * 60 + 5) * 60e3,
      cfg,
      workLog: dupWl,
      auto: new Set(),
    });
    const r2 = timing.reconcileObservedTiming({
      content: dupDone,
      prev: r1.cur,
      dayKey: "2026-11-30",
      isToday: true,
      record: true,
      now: 15 * 60 + 20,
      nowMs: (15 * 60 + 20) * 60e3,
      cfg,
      workLog: dupWl,
      auto: new Set(),
    });
    assert.deepEqual(r2.clockHints["看邮件"], { targetLine: 2, targetStamp: 900 });
    const withHint = timing.upsertAutoClockLine(
      dupDone,
      "看邮件",
      dupWl["2026-11-30"]["看邮件"],
      cfg,
      r2.clockHints["看邮件"],
    );
    const withoutHint = timing.upsertAutoClockLine(
      dupDone,
      "看邮件",
      dupWl["2026-11-30"]["看邮件"],
      cfg,
    );
    const expectedDup = [
      "- **09:30** DONE 看邮件",
      "\t- ⏱ 09:30–09:45 · 共 15m",
      "- **15:00** DONE 看邮件",
      "\t- ⏱ 15:00–15:20 · 共 20m",
    ].join("\n");
    assert.equal(withHint, expectedDup);
    assert.equal(withoutHint, expectedDup);
  }

  // 11. Unified resolveTaskActualMinutes, isAutoKey/isAutoTask, findBornHumanDoingTasks & reconcileStaleDoingTasks
  {
    assert.equal(timing.isAutoKey("🤖 重命名会话"), true);
    assert.equal(timing.isAutoKey("人工任务", new Set(["人工任务"])), true);
    assert.equal(timing.isAutoKey("普通任务", new Set()), false);
    assert.equal(timing.isAutoTask({ label: "普通任务" }, new Set()), false);
    assert.equal(timing.isAutoTask({ kind: "event", auto: true, label: "🤖 事件" }, new Set()), false);
    assert.equal(timing.isAutoTask({ label: "🤖 重命名会话" }, new Set()), true);

    assert.equal(
      timing.resolveTaskActualMinutes({
        kind: "task",
        state: "done",
        label: "任务",
        worked: [[600, 620]],
        actual: [600, 625],
        spentBefore: 10,
      }),
      35,
    );
    assert.equal(
      timing.resolveTaskActualMinutes({
        kind: "event",
        label: "会议",
        worked: [[600, 630]],
        clock: { total: 42 },
      }),
      42,
    );
    assert.equal(
      timing.resolveTaskActualMinutes({
        kind: "task",
        state: "open",
        label: "母块",
        worked: [[600, 620]],
        _hasChildAiWork: true,
        spentToday: 55,
      }),
      55,
    );

    const aiSubtreeText = [
      "- DOING 09:00 久置人工任务",
      "- DOING 09:30 🤖 重命名AI任务",
      "- DOING 10:00 AI绑定母任务",
      "  - 🔗 [Codex](codex://threads/11111111-2222-3333-4444-555555555555)",
      "- DOING 11:00 新人工任务",
    ].join("\n");
    const aiSubtreeItems = journal.parseJournal(aiSubtreeText, cfg);
    const aiSubtreeLines = aiSubtreeText.split("\n");
    const prevMap = new Map([
      ["久置人工任务", { doing: true }],
      ["🤖 重命名AI任务", { doing: true }],
      ["AI绑定母任务", { doing: true }],
    ]);
    const born = timing.findBornHumanDoingTasks({
      items: aiSubtreeItems,
      prev: prevMap,
      auto: new Set(),
    });
    assert.deepEqual(born.map((tk) => tk.label), ["新人工任务"]);

    assert.deepEqual(
      timing.extractLinkedNoteTargets("- DOING 写稿 [[projects/draft.md#提纲|草稿]] ![[img.png]] [[日常复盘]]").sort(),
      ["draft", "projects/draft", "日常复盘"],
    );

    const touchState = {};
    const sRes0 = timing.reconcileStaleDoingTasks({
      items: aiSubtreeItems,
      lines: aiSubtreeLines,
      touch: touchState,
      cfg: { ...cfg, staleHours: 2 },
      auto: new Set(),
      nowMs: 1000,
    });
    assert.deepEqual(sRes0.stale, []);
    assert.ok(touchState["久置人工任务"]);
    assert.equal(touchState["AI绑定母任务"], undefined, "AI-linked parent subtree is exempt from stale guard");
    assert.equal(touchState["🤖 重命名AI任务"], undefined, "auto AI task is exempt from stale guard");

    const sResPomo = timing.reconcileStaleDoingTasks({
      items: aiSubtreeItems,
      lines: aiSubtreeLines,
      touch: touchState,
      cfg: { ...cfg, staleHours: 2 },
      auto: new Set(),
      activePomoKey: "久置人工任务",
      nowMs: 1000 + 3 * 3600e3,
    });
    assert.deepEqual(sResPomo.candidates.filter((c) => c.key === "久置人工任务"), [], "active Pomodoro task is protected from stale guard");

    const sRes1 = timing.reconcileStaleDoingTasks({
      items: aiSubtreeItems,
      lines: aiSubtreeLines,
      touch: touchState,
      cfg: { ...cfg, staleHours: 2 },
      auto: new Set(),
      nowMs: 1000 + 3 * 3600e3,
    });
    const idleCand = sRes1.candidates.find((c) => c.key === "久置人工任务");
    assert.ok(idleCand);
    assert.equal(idleCand.reason, "idle");
    assert.equal(idleCand.lastActiveAt, 1000);
    assert.equal(idleCand.idleMinutes, 180);

    // Sleep/away gap detection (>= 30m between ticks) reports reason: "sleep" and clamps lastActiveAt <= lastTickMs
    const sleepBase = 10_000;
    const sleepTouch = { "久置人工任务": { sig: aiSubtreeLines[0], at: sleepBase } };
    const sleepRes = timing.reconcileStaleDoingTasks({
      items: aiSubtreeItems,
      lines: aiSubtreeLines,
      touch: sleepTouch,
      cfg: { ...cfg, staleHours: 3 },
      auto: new Set(),
      nowMs: sleepBase + 45 * 60e3,
      lastTickMs: sleepBase + 5 * 60e3,
    });
    const sleepCand = sleepRes.candidates.find((c) => c.key === "久置人工任务");
    assert.ok(sleepCand, "sleep gap >= 30m triggers ask-before-pause alert even before staleHours elapses");
    assert.equal(sleepCand.reason, "sleep");
    assert.equal(sleepCand.lastActiveAt, sleepBase);

    // Updating subtree resets the stale clock
    const touchedLines = [
      "- DOING 09:00 久置人工任务",
      "\t- 补充记录",
      "- DOING 09:30 🤖 重命名AI任务",
      "- DOING 10:00 AI绑定母任务",
      "  - 🔗 [Codex](codex://threads/11111111-2222-3333-4444-555555555555)",
      "- DOING 11:00 新人工任务",
    ];
    const sRes2 = timing.reconcileStaleDoingTasks({
      items: journal.parseJournal(touchedLines.join("\n"), cfg),
      lines: touchedLines,
      touch: touchState,
      cfg: { ...cfg, staleHours: 2 },
      auto: new Set(),
      nowMs: 1000 + 4 * 3600e3,
    });
    assert.equal(sRes2.changed, true);
    assert.deepEqual(sRes2.candidates.filter((c) => c.key === "久置人工任务"), []);

    // stopOverrides rolls back settled workLog segment end minute instead of using wall-clock now
    const workLogRb = { "2026-12-02": { "久置人工任务": [[9 * 60, null]] } };
    const rbRes = timing.reconcileObservedTiming({
      content: "- PAUSED 09:00 久置人工任务\n",
      cfg,
      prev: new Map([["久置人工任务", { doing: true, state: "open", startedAt: 9 * 60 }]]),
      workLog: workLogRb,
      doneTimes: {},
      dayKey: "2026-12-02",
      isToday: true,
      record: true,
      now: 13 * 60,
      stopOverrides: new Map([["久置人工任务", 9 * 60 + 40]]),
    });
    assert.deepEqual(workLogRb["2026-12-02"]["久置人工任务"], [[9 * 60, 9 * 60 + 40]]);
    assert.ok(rbRes.clockKeys.includes("久置人工任务"));

    // Rollback to start minute drops < 1m bogus segment cleanly
    const workLogDrop = { "2026-12-02": { "久置人工任务": [[9 * 60, null]] } };
    timing.reconcileObservedTiming({
      content: "- PAUSED 09:00 久置人工任务\n",
      cfg,
      prev: new Map([["久置人工任务", { doing: true, state: "open", startedAt: 9 * 60 }]]),
      workLog: workLogDrop,
      doneTimes: {},
      dayKey: "2026-12-02",
      isToday: true,
      record: true,
      now: 13 * 60,
      stopOverrides: new Map([["久置人工任务", 9 * 60]]),
    });
    assert.equal(workLogDrop["2026-12-02"], undefined);
  }

  // 11. Dropped (FAILED/CANCELLED) task acts as clock boundary & explicit manual total preserved on disjoint Pomodoro
  {
    const droppedBoundaryMd = [
      "- DONE 09:00-09:30 前置已完成任务",
      "- FAILED 后续放弃的任务",
      "\t- ⏱ 09:35–09:50 · 共 15m",
    ].join("\n");
    const parsed = journal.parseJournal(droppedBoundaryMd, cfg);
    assert.equal(parsed.length, 1);
    assert.deepEqual(parsed[0].actual, [9 * 60, 9 * 60 + 30], "FAILED task must block its child ⏱ from attaching to preceding DONE task");
    assert.equal(parsed[0].clock, undefined);

    const manualExplicit = [
      "- PAUSED 写报告",
      "\t- ⏱ 09:00–09:30 · 共 20m",
    ].join("\n");
    const mergedExplicit = timing.upsertAutoClockLine(manualExplicit, "写报告", [[10 * 60, 10 * 60 + 25]], cfg);
    assert.equal(
      mergedExplicit,
      "- PAUSED 写报告\n\t- ⏱ 09:00–09:30、10:00–10:25 · 共 45m",
      "explicit manual clock total (20m) is preserved + 25m = 45m instead of 55m",
    );
  }

  // 12. upsertManualActualTimeLine + duration-only settleDoneTasks guard
  {
    const durWritten = timing.upsertManualActualTimeLine(
      "- DONE 15:00 复盘收尾 30m\n\t- 补充说明",
      0,
      { kind: "duration", minutes: 25 },
      cfg,
    );
    assert.equal(durWritten, "- DONE 15:00 复盘收尾 30m\n\t- 补充说明\n\t- ⏱ 共 25m");

    const rangeWritten = timing.upsertManualActualTimeLine(
      "- DONE 复盘收尾 30m\r\n\t- ⏱ 共 25m\r\n\t- ⏱ 10:00–10:15 · 共 15m · Claude <!-- ad-clock:deadbeef -->",
      0,
      { kind: "range", start: 14 * 60, end: 14 * 60 + 25, minutes: 25 },
      cfg,
    );
    assert.equal(
      rangeWritten,
      "- DONE 复盘收尾 30m\r\n\t- ⏱ 14:00–14:25 · 共 25m\r\n\t- ⏱ 10:00–10:15 · 共 15m · Claude <!-- ad-clock:deadbeef -->",
      "replaces manual ⏱ in-place, preserves CRLF and ad-clock sibling",
    );

    const settleMd = "- DONE 15:00 复盘收尾 30m\n\t- ⏱ 共 25m\n- DONE 16:00 无预估复盘\n\t- ⏱ 共 25m";
    const settleItems = journal.parseJournal(settleMd, cfg);
    schedule.applyWork(settleItems, cfg, "2026-12-01", 17 * 60, 0, {});
    timing.settleDoneTasks(settleItems, {});
    assert.deepEqual(settleItems[0].segments, [], "duration-only ⏱ must not fabricate a spiral arc");
    assert.equal(settleItems[0].est, 30);
    assert.equal(settleItems[0].spentToday, 25);
    assert.equal(schedule.resolveDoneTaskActualMinutes(settleItems[0]), 25);
    assert.deepEqual(settleItems[1].segments, [], "duration-only ⏱ without estimate also avoids fabricating a spiral arc");
    assert.equal(settleItems[1].dur, 25);
  }

  // 13. settleDoneTasks prioritizes - ⏱ / workedEnd over stale or post-hoc doneTimes
  {
    const lateCfg = { ...cfg, dayStart: 8, dayEnd: 28, dayCutoff: 4, workLog: {} };
    const md = [
      "- DONE 背单词x10",
      "  - ⏱ 9:34-9:45",
      "- DONE 18:27 背单词2",
      "  - ⏱ 13:35-13:52",
      "- DONE [#A] 今日备研110m",
      "  - ⏱ 9:34-9:45、13:35-13:52、00:03-01:05 · 共 1h33m",
      "- DONE 吃午饭",
      "- DONE 复盘",
      "  - ⏱ 共 20m",
      "- DONE 刷题",
    ].join("\n");
    const runCfg = {
      ...lateCfg,
      workLog: {
        "2026-12-02": {
          "刷题": [[9 * 60 + 34, 9 * 60 + 45]],
        },
      },
    };
    const doneTimes = {
      "背单词x10": 18 * 60 + 27,
      "背单词2": 18 * 60 + 27,
      "今日备研": 25 * 60 + 6,
      "吃午饭": 13 * 60 + 12,
      "复盘": 21 * 60 + 10,
      "刷题": 18 * 60 + 27,
    };
    const items = journal.parseJournal(md, runCfg);
    schedule.applyWork(items, runCfg, "2026-12-02", 25 * 60 + 6, 0, {});
    timing.settleDoneTasks(items, doneTimes);

    assert.equal(items[0].doneAt, 9 * 60 + 45, "single-segment ⏱ overrides doneTimes");
    assert.deepEqual(items[0].segments, [[9 * 60 + 34, 9 * 60 + 45]]);
    assert.equal(items[1].doneAt, 13 * 60 + 52, "single-segment ⏱ overrides bare DONE HH:mm");
    assert.equal(items[2].doneAt, 25 * 60 + 5, "multi-segment ⏱ last end overrides post-hoc doneTimes");
    assert.equal(items[3].doneAt, 13 * 60 + 12, "untimed DONE keeps doneTimes fallback");
    assert.deepEqual(items[3].worked, []);
    assert.equal(items[4].doneAt, 21 * 60 + 10, "duration-only ⏱ keeps doneTimes fallback");
    assert.deepEqual(items[4].segments, []);
    assert.equal(items[5].doneAt, 9 * 60 + 45, "workLog workedEnd overrides doneTimes when no ⏱");
  }

  // 13. Unwrap stale persisted workLog & doneTimes (>= cutoff + 1440) after dayCutoff=0 fix
  {
    const cut0Cfg = {
      ...cfg,
      dayStart: 8,
      dayEnd: 32,
      dayCutoff: 0,
      workLog: {
        "2026-12-14": {
          "已暂停晨间任务": [[1618, 1798]],
          "进行中晨间任务": [[1618, null]],
          "跨午夜任务": [[1380, 1500]],
        },
      },
    };
    const items0 = journal.parseJournal([
      "- PAUSED 已暂停晨间任务",
      "- DOING 进行中晨间任务",
      "- DONE 跨午夜任务",
      "- DONE 清晨完成",
    ].join("\n"), cut0Cfg);
    schedule.applyWork(items0, cut0Cfg, "2026-12-14", 1136, 0, {});
    timing.settleDoneTasks(items0, { "清晨完成": 1618 }, { cfg: cut0Cfg });
    assert.deepEqual(items0[0].worked, [[178, 358]], "stale workLog [1618,1798] unwraps to [178,358]");
    assert.deepEqual(items0[1].worked, [[178, 1136]], "stale open workLog [1618,null] unwraps to [178,1136]");
    assert.deepEqual(items0[2].worked, [[1380, 1500]], "explicit cross-midnight [1380,1500] stays untouched");
    assert.equal(items0[3].doneAt, 178, "stale doneTimes 1618 unwraps to 178 under dayCutoff=0");

    const healWork = {
      "2026-12-14": {
        "已暂停晨间任务": [[1618, 1798]],
        "跨午夜任务": [[1380, 1500]],
      },
    };
    const healDone = { "2026-12-14": { "清晨完成": 1618 } };
    const healRes = timing.reconcileObservedTiming({
      content: "- PAUSED 已暂停晨间任务\n- DONE 跨午夜任务\n- DONE 清晨完成",
      cfg: cut0Cfg,
      prev: null,
      workLog: healWork,
      doneTimes: healDone,
      dayKey: "2026-12-14",
      isToday: true,
      record: true,
      now: 1136,
    });
    assert.equal(healRes.changed, true);
    assert.deepEqual(healWork["2026-12-14"]["已暂停晨间任务"], [[178, 358]]);
    assert.deepEqual(healWork["2026-12-14"]["跨午夜任务"], [[1380, 1500]]);
    assert.equal(healDone["2026-12-14"]["清晨完成"], 178);

    const cut4Cfg = {
      ...cfg,
      dayStart: 8,
      dayEnd: 28,
      dayCutoff: 4,
      workLog: {
        "2026-12-14": {
          "合法熬夜": [[1500, 1560]],
          "分界误折": [[1680, 1710]],
        },
      },
    };
    const items4 = journal.parseJournal([
      "- PAUSED 合法熬夜",
      "- PAUSED 分界误折",
      "- DONE 熬夜完成",
    ].join("\n"), cut4Cfg);
    schedule.applyWork(items4, cut4Cfg, "2026-12-14", 1560, 0, {});
    timing.settleDoneTasks(items4, { "熬夜完成": 1506 }, { cfg: cut4Cfg });
    assert.deepEqual(items4[0].worked, [[1500, 1560]], "legitimate [1500,1560] < 1680 stays wrapped under dayCutoff=4");
    assert.deepEqual(items4[1].worked, [[240, 270]], "mis-wrapped boundary [1680,1710] unwraps to [240,270]");
    assert.equal(items4[2].doneAt, 1506, "legitimate doneTimes 1506 stays wrapped under dayCutoff=4");

    const invCfg = { ...cfg, dayStart: 2, dayEnd: 28, dayCutoff: 4 };
    assert.deepEqual(time.normalizePersistedSeg([1590, 1620], invCfg), [1590, 1620]);
    assert.deepEqual(time.normalizePersistedSeg([1740, 1800], invCfg), [300, 360]);
    assert.equal(time.normalizePersistedMinute(1590, invCfg), 1590);
    assert.equal(time.normalizePersistedMinute(1740, invCfg), 300);
  }

  console.log("PASS timing-rules: status triggers, dropped-task clock writeback, redundancy guard & done settlement verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
