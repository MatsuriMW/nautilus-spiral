const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const [
    { setLocale },
    constants,
    overview,
    aiPlanner,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/ai-planner.js")).href),
  ]);

  const cfg = { ...constants.DEFAULTS, dayStart: 8, dayEnd: 24, dayCutoff: 2, format: "YYYY-MM-DD" };

  // 1. Empty history produces safe null/zero defaults without NaN
  {
    const empty = aiPlanner.summarizePlanningHistory([], cfg, null);
    assert.equal(empty.windowDays, 0);
    assert.equal(empty.recordedDays, 0);
    assert.equal(empty.humanTimedDays, 0);
    assert.equal(empty.medianStart, null);
    assert.equal(empty.medianEnd, null);
    assert.equal(empty.medianHumanMin, null);
    assert.equal(empty.peakWindow, null);
    assert.equal(empty.peakConfidence, null);
    assert.deepEqual(empty.rollovers, []);
    assert.equal(empty.goals, null);
  }

  // 2. Multi-day overview history extracts medians, peak window, AI average, fragmentation, rollovers & goals
  const rawDays = [
    overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      has: true,
      content: [
        "- DONE 09:30-11:30 [#A] 核心架构设计 #研发",
        "- DONE 14:00-14:10 零碎沟通 10m",
        "- DONE 14:15-14:25 零碎确认 10m",
        "- DONE 14:30-14:40 零碎核对 10m",
        "- DONE 14:45-14:55 零碎跟进 10m",
        "- DONE 15:00-15:10 零碎回复 10m",
        "- TODO 整理季度复盘提纲 1h",
      ].join("\n"),
      cfg,
      aiDay: { sessions: 2, segs: [[600, 690]] },
    }),
    overview.extractOverviewDay({
      dateStr: "2026-12-02",
      dayKey: "2026-12-02",
      has: true,
      content: [
        "- DONE 10:00-12:00 [#A] 核心实现 #研发",
        "- DONE 16:00-17:00 评审对接",
        "- TODO 整理季度复盘提纲 1h",
      ].join("\n"),
      cfg,
      aiDay: { sessions: 3, segs: [[600, 720]] },
    }),
    overview.extractOverviewDay({
      dateStr: "2026-12-03",
      dayKey: "2026-12-03",
      has: true,
      content: [
        "- DONE 09:45-11:15 [#A] 联调验证 #研发",
        "- TODO 整理季度复盘提纲 1h",
      ].join("\n"),
      cfg,
    }),
  ];
  const model = overview.buildOverviewModel(rawDays, cfg);
  const hist = aiPlanner.summarizePlanningHistory(model.days, cfg, {
    goals: { start: "09:30", end: "22:30", mainFrom: "09:30", mainTo: "12:30" },
  });

  assert.equal(hist.windowDays, 3);
  assert.equal(hist.recordedDays, 3);
  assert.equal(hist.humanTimedDays, 3);
  assert.equal(hist.medianStart, 585); // 09:45
  assert.ok(hist.medianEnd >= 675); // >= 11:15
  assert.ok(hist.medianHumanMin >= 90);
  assert.equal(hist.aiDays, 2);
  assert.equal(hist.avgAiMin, 105);
  assert.equal(hist.fragmentedDays, 1);
  assert.ok(Array.isArray(hist.peakWindow) && hist.peakWindow.length === 2);
  assert.equal(hist.peakConfidence, "low");
  assert.ok(hist.peakWindow[0] >= 540 && hist.peakWindow[0] <= 630, `peakWindow starts in morning: ${hist.peakWindow}`);
  assert.equal(hist.rollovers.length, 1);
  assert.equal(hist.rollovers[0].label, "整理季度复盘提纲");
  assert.equal(hist.rollovers[0].days, 3);
  assert.deepEqual(hist.goals, { start: "09:30", end: "22:30", mainFrom: "09:30", mainTo: "12:30" });

  // 3. Rich bilingual prompt formatting (zh + en) + AI task separation & overrun display
  const dayItems = [
    { kind: "event", start: 840, end: 900, label: "产品评审", state: "open" },
    { kind: "task", state: "open", doing: true, prio: "A", dur: 90, remaining: 54, progress: 0.4, spentToday: 36, label: "完成首页文案终稿 #写稿", container: false, substep: false },
    { kind: "task", state: "open", doing: true, dur: 15, remaining: 5, spentToday: 99, label: "界面细节收尾", container: false, substep: false },
    { kind: "task", state: "open", doing: true, dur: 35, remaining: 5, spentToday: 35, label: "🤖 后台跑回归测试", container: false, substep: false },
    { kind: "task", state: "open", doing: false, dur: 20, remaining: 20, label: "🤖 待检视草稿 1", container: false, substep: false },
    { kind: "task", state: "open", doing: false, dur: 20, remaining: 20, label: "🤖 待检视草稿 2", container: false, substep: false },
    { kind: "task", state: "open", doing: false, prio: "B", dur: 45, remaining: 45, label: "拆分鉴权中间件", overflow: true, container: false, substep: false },
    { kind: "task", state: "open", doing: false, suspended: true, dur: 30, remaining: 30, label: "等设计稿回传", container: false, substep: false },
  ];
  const reviewSummary = {
    n: 8,
    days: 30,
    sumE: 300,
    sumA: 420,
    ratio: 1.4,
    over: 5,
    under: 1,
    cats: [{ cat: "#写稿", n: 4, e: 120, a: 186, ratio: 1.55 }],
    worst: [{ label: "首页文案", est: 45, actual: 80 }],
  };
  const cap = { available: 240, fixed: 60, demand: 99, overload: 0, unplaced: 0, free: 141 };

  setLocale("zh");
  const promptZh = aiPlanner.formatAiPlanningPrompt({
    targetDateStr: "2026-12-03",
    targetLabel: "2026年12月3日 周四",
    isToday: true,
    nowMin: 600,
    S: 480,
    E: 1440,
    cfg,
    dayItems,
    C: cap,
    history: hist,
    reviewSummary,
    zh: true,
  });
  for (const needle of [
    "Nautilus Spiral",
    "2026-12-03",
    "14:00–15:00 产品评审",
    "完成首页文案终稿 #写稿",
    "已超时（原估 15m，已做 1h39m）",
    "AI 并行会话（不占人类专注容量）",
    "🤖 后台跑回归测试（DOING · 已运行 35m）",
    "另有 2 条待检视 / 未闭环 🤖 会话",
    "拆分鉴权中间件",
    "等设计稿回传",
    "#写稿",
    "×1.55",
    "整理季度复盘提纲",
    "低置信参考",
    "TODO [#A]",
  ]) {
    assert.ok(promptZh.includes(needle), `zh prompt includes ${needle}`);
  }
  assert.equal(promptZh.includes("界面细节收尾（DOING · 15m"), false, "overrun task does not show misleading 剩 5m");
  assert.equal(promptZh.includes("🤖 待检视草稿 1"), false, "pending AI sessions are folded into summary count");
  assert.equal(/\bNaN\b|undefined/.test(promptZh), false, "zh prompt contains no NaN/undefined");

  // 3b. Empty est with existing history explicitly warns against inventing multipliers
  const promptNoEstZh = aiPlanner.formatAiPlanningPrompt({
    targetDateStr: "2026-12-03",
    isToday: true,
    S: 480,
    E: 1440,
    cfg,
    dayItems: [],
    history: hist,
    reviewSummary: { n: 0 },
    zh: true,
  });
  assert.ok(promptNoEstZh.includes("暂无可对比的「预估 vs 实际」样本"), "explicit empty-est notice in zh");

  // 3c. findPeakWindow ignores 🤖-labeled unplan segments
  const aiHeavyDays = [
    {
      has: true,
      first: 600,
      last: 1200,
      humanMin: 120,
      doneN: 2,
      segN: 2,
      avgLen: 60,
      fragmented: false,
      aiMin: 0,
      segs: [
        { a: 600, b: 720, k: "main", l: "人工深度写作" },
        { a: 120, b: 360, k: "unplan", l: "🤖 夜间后台跑会话" },
      ],
      pts: [],
      rolled: [],
    },
  ];
  const histClean = aiPlanner.summarizePlanningHistory(aiHeavyDays, cfg, null);
  assert.ok(histClean.peakWindow && histClean.peakWindow[0] >= 540 && histClean.peakWindow[1] <= 780, `peakWindow ignores 🤖 unplan segs: ${histClean.peakWindow}`);

  // 3d. Weekday vs weekend split, actualByCat medians when est is empty, meta ctx/exps/notes/ratings, and completed today tasks
  {
    const richDays = [
      // 3 weekdays + 3 weekends
      { date: "2026-11-23", wd: 0, has: true, first: 540, last: 1140, humanMin: 180, doneN: 3, segN: 2, avgLen: 90, fragmented: false, aiMin: 0, segs: [{ a: 540, b: 600, k: "main", l: "写稿 #写作" }, { a: 600, b: 680, k: "plan", l: "修订 #写作" }], pts: [], rolled: [] },
      { date: "2026-11-24", wd: 1, has: true, first: 550, last: 1150, humanMin: 190, doneN: 3, segN: 2, avgLen: 95, fragmented: false, aiMin: 0, segs: [{ a: 550, b: 600, k: "main", l: "脚本 #写作" }], pts: [], rolled: [] },
      { date: "2026-11-25", wd: 2, has: true, first: 560, last: 1160, humanMin: 200, doneN: 4, segN: 2, avgLen: 100, fragmented: false, aiMin: 0, segs: [], pts: [], rolled: [] },
      { date: "2026-11-28", wd: 5, has: true, first: 660, last: 1320, humanMin: 90, doneN: 1, segN: 1, avgLen: 90, fragmented: false, aiMin: 0, segs: [], pts: [], rolled: [] },
      { date: "2026-11-29", wd: 6, has: true, first: 670, last: 1330, humanMin: 100, doneN: 2, segN: 1, avgLen: 100, fragmented: false, aiMin: 0, segs: [], pts: [], rolled: [] },
      { date: "2026-11-30", wd: 0, has: true, first: 545, last: 1145, humanMin: 185, doneN: 3, segN: 2, avgLen: 92, fragmented: false, aiMin: 0, segs: [], pts: [], rolled: [] },
      { date: "2026-12-05", wd: 5, has: true, first: 665, last: 1325, humanMin: 95, doneN: 1, segN: 1, avgLen: 95, fragmented: false, aiMin: 0, segs: [], pts: [], rolled: [] },
    ];
    const richMeta = {
      ctx: [{ from: "2026-12-01", to: "2026-12-05", label: "发版冲刺周" }],
      exps: [{ date: "2026-12-02", text: "午饭前不看消息" }],
      ratings: { "2026-12-05": 4 },
      notes: { "2026-12-05": "上午整块写作效率高" },
    };
    const richHist = aiPlanner.summarizePlanningHistory(richDays, cfg, richMeta, { targetDateStr: "2026-12-03" });
    assert.ok(richHist.weekdaySplit, "computes weekday/weekend split when both >= 3d");
    assert.equal(richHist.actualByCat[0].cat, "#写作");
    assert.equal(richHist.actualByCat[0].medianMin, 60);
    assert.equal(richHist.activeContexts.length, 1);
    assert.equal(richHist.recentExperiments.length, 1);
    assert.equal(richHist.recentNotes.length, 1);

    const richPrompt = aiPlanner.formatAiPlanningPrompt({
      targetDateStr: "2026-12-03",
      isToday: true,
      S: 480,
      E: 1440,
      cfg,
      dayItems: [
        { kind: "task", state: "done", label: "完成周报初稿", substep: false, worked: [[540, 585]] },
        { kind: "task", state: "done", label: "🤖 跑测试", substep: false, worked: [[585, 605]] },
      ],
      history: richHist,
      reviewSummary: { n: 0 },
      zh: true,
    });
    for (const token of [
      "工作日 vs 周末",
      "发版冲刺周",
      "午饭前不看消息",
      "上午整块写作效率高",
      "同类任务历史实做中位参考：`#写作` 1h (3)",
      "今日已完成（已消耗参考）**：共 1 件（累计实做 45m）：完成周报初稿",
      "避免重复贴回",
    ]) {
      assert.ok(richPrompt.includes(token), `richPrompt includes ${token}`);
    }
    assert.equal(richPrompt.includes("🤖 跑测试"), false, "completed AI task is excluded from human done summary");
  }

  // 3e. Peak window confidence threshold (>= 5 human-timed days -> high, < 5 -> low) in both zh & en
  {
    const makeHumanDay = (i) => ({
      date: `2026-11-${10 + i}`,
      wd: i % 5,
      has: true,
      first: 600,
      last: 780,
      humanMin: 120,
      doneN: 1,
      segN: 1,
      avgLen: 120,
      fragmented: false,
      aiMin: 0,
      segs: [{ a: 600, b: 720, k: "main", l: "核心写作" }],
      pts: [],
      rolled: [],
    });
    const highHist = aiPlanner.summarizePlanningHistory([0, 1, 2, 3, 4].map(makeHumanDay), cfg, null);
    assert.equal(highHist.humanTimedDays, 5);
    assert.equal(highHist.peakConfidence, "high");

    const highPromptZh = aiPlanner.formatAiPlanningPrompt({
      targetDateStr: "2026-12-03",
      isToday: true,
      S: 480,
      E: 1440,
      cfg,
      dayItems: [],
      history: highHist,
      reviewSummary: null,
      zh: true,
    });
    assert.ok(highPromptZh.includes("优先把高脑力主线放进这段"));
    assert.equal(highPromptZh.includes("低置信参考"), false);

    const highPromptEn = aiPlanner.formatAiPlanningPrompt({
      targetDateStr: "2026-12-03",
      isToday: true,
      S: 480,
      E: 1440,
      cfg,
      dayItems: [],
      history: highHist,
      reviewSummary: null,
      zh: false,
    });
    assert.ok(highPromptEn.includes("reserve this for deep mainline work"));
    assert.equal(highPromptEn.includes("low confidence"), false);

    const lowPromptEn = aiPlanner.formatAiPlanningPrompt({
      targetDateStr: "2026-12-03",
      isToday: true,
      S: 480,
      E: 1440,
      cfg,
      dayItems: [],
      history: hist,
      reviewSummary: null,
      zh: false,
    });
    assert.ok(lowPromptEn.includes("low confidence"), "en low-coverage prompt includes low confidence warning");
  }

  setLocale("en");
  const promptEn = aiPlanner.formatAiPlanningPrompt({
    targetDateStr: "2026-12-04",
    targetLabel: "Fri, Dec 4, 2026",
    isToday: false,
    nowMin: null,
    S: 480,
    E: 1440,
    cfg,
    dayItems: [],
    C: null,
    history: null,
    reviewSummary: null,
    zh: false,
  });
  assert.ok(promptEn.includes("2026-12-04"));
  assert.ok(promptEn.includes("No events or tasks logged yet"));
  assert.ok(promptEn.includes("Limited historical data"));
  assert.equal(/\bNaN\b|undefined/.test(promptEn), false, "en fallback prompt contains no NaN/undefined");

  // 4. Companion docs & canonical SKILL.md match and document required schemas + fast path
  const canonicalSkill = aiPlanner.buildAiPlannerSkillMarkdown().trimEnd();
  const repoSkill = fs.readFileSync(path.join(ROOT_DIR, "skills/nautilus-spiral-planner/SKILL.md"), "utf8").trimEnd();
  assert.equal(repoSkill, canonicalSkill, "skills/nautilus-spiral-planner/SKILL.md matches buildAiPlannerSkillMarkdown()");
  for (const token of ["getAiPlanningContext", "134", "0-based", "milliseconds", "generatedAt", "humanTimedDays", "interval union", "PAUSED", "low-confidence"]) {
    assert.ok(repoSkill.includes(token), `SKILL.md documents ${token}`);
  }
  for (const rel of ["docs/ai-planner-prompt.zh-CN.md", "docs/ai-planner-prompt.md"]) {
    const body = fs.readFileSync(path.join(ROOT_DIR, rel), "utf8");
    assert.ok(body.includes(canonicalSkill), `${rel} embeds exact canonical SKILL.md`);
    for (const token of ["overview-cache.json", "overview-meta.json", "nautilus-spiral-planner", "getAiPlanningContext", "data.json", "dayCutoff", "dayEnd = 32", "TOREVIEW", "null", "1440"]) {
      assert.ok(body.includes(token), `${rel} documents ${token}`);
    }
  }

  console.log("PASS unit-ai-planner: history summary, bilingual planning prompts, empty fallback & companion Skill docs verified");
})();
