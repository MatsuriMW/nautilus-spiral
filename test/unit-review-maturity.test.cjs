const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const [maturityMod, reviewMod, streamMod, constMod, i18nMod] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review-maturity.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-stream.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
  ]);

  const { assessReviewMaturity, assessOverviewDefaultView } = maturityMod;
  const { buildPeriodReview } = reviewMod;
  const { resolveEffectiveStreamSmooth } = streamMod;
  const { DEFAULTS } = constMod;
  i18nMod.setLocale("zh");

  const makeReviewBase = (overrides = {}) => ({
    mode: "week",
    label: "2026-W49",
    daysCount: 7,
    activeDays: 1,
    estimate: { n: 0, sumE: 0, sumA: 0, ratio: 1, median: 1, close: 0, over: 0, under: 0, byCat: [], worstOver: [], worstUnder: [] },
    fulfillment: {
      plannedDone: 0,
      plannedTotal: 0,
      plannedRate: 0,
      unplannedDone: 0,
      mainDone: 0,
      mainTotal: 0,
      mainRate: 0,
      mainDays: 0,
      stalledCount: 0,
      rollovers: [],
      recentDone: [],
    },
    timeBudget: { mainline: 0, tasks: 0, events: 0, aiWall: 0, aiAgent: 0, reviewCards: 0, games: 0, unrecorded: 0, recordedTotal: 0, spanTotal: 0, daily: [] },
    humanAi: { humanMin: 0, aiWallTotal: 0, aiAgentTotal: 0, aiTokensTotal: 0, leverageRatio: 0 },
    rhythm: {
      hourly: Array.from({ length: 24 }, (_, hour) => ({ hour, workMin: 0, mainMin: 0, aiMin: 0, unrecordedMin: 0, aiConcurrentMin: 0, maxConcurrent: 0 })),
      peakHours: [],
      gapHours: [],
      fragmentation: { totalSegs: 0, avgSegMin: 0, avgSegsPerTask: 0, pomoDoneCount: 0, pomoInterruptedCount: 0, pomoInterruptRate: 0, avgEventsPerDay: 0, avgFreeBlockMin: 0 },
    },
    weeklyTrend: [],
    agentInsights: {
      hasData: false,
      hasDeck: false,
      alignment: { totalSessions: 0, totalAgentMin: 0, mainline: { agentMin: 0 }, planned: { agentMin: 0 }, journaledAi: { agentMin: 0 }, unlinked: { agentMin: 0 }, mainlineRate: 0, alignedRate: 0, journaledRate: 0, unlinkedRate: 0, driftRate: 0, totalTurns: 0, totalPrompts: 0, topDriftDirs: [] },
      assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 0, ratio: 1, avgActual: 0 }, aiTrackedCount: 0, aiTrackedAvgMin: 0, humanTrackedCount: 0, humanTrackedAvgMin: 0 },
      friction: { tasks: [], highTurnUnlinked: [] },
      concurrency: { concurrentMin: 0, maxConcurrent: 0, coActiveMin: 0, bgAiMin: 0 },
      projects: [],
    },
    ...overrides,
  });

  // 1. Cold-start seed (activeDays = 2, no AI, 2 completed tasks)
  {
    const rev = makeReviewBase({
      activeDays: 2,
      fulfillment: {
        plannedDone: 2,
        plannedTotal: 2,
        plannedRate: 1,
        unplannedDone: 0,
        mainDone: 0,
        mainTotal: 0,
        mainRate: 0,
        mainDays: 0,
        stalledCount: 0,
        rollovers: [],
        recentDone: [{ label: "阅读规范", day: "12-01", actual: 25 }],
      },
      timeBudget: { mainline: 0, tasks: 45, events: 0, aiWall: 0, aiAgent: 0, reviewCards: 0, games: 0, unrecorded: 300, recordedTotal: 45, spanTotal: 345, daily: [] },
      humanAi: { humanMin: 45, aiWallTotal: 0, aiAgentTotal: 0, aiTokensTotal: 0, leverageRatio: 0 },
    });
    const m = assessReviewMaturity(rev, { activeDays: 2, aiActiveDays: 0, humanActiveDays: 2, spanDays: 14 });
    assert.equal(m.stage, "seed");
    assert.equal(m.profile, "minimal");
    assert.ok(m.headlineMetrics.length >= 2 && m.headlineMetrics.length <= 4);
    assert.equal(m.headlineMetrics.some((k) => k.valueText === "—"), false, "seed stage must have zero dash KPIs");
    assert.equal(m.modules.aiSynergy, "hidden");
    assert.equal(m.modules.manualEstimate, "hidden");
    assert.equal(m.modules.unlockStrip, "visible");
    assert.ok(m.unlockHints.length >= 1);
    assert.equal(m.defaultOverviewView, "dial");
  }

  // 2. Pure-human mature (20 active days, 0 AI, 12 estimates, 4 weekly trend weeks)
  {
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      workMin: hour >= 9 && hour <= 13 ? 50 : 0,
      mainMin: hour === 9 || hour === 10 ? 45 : 0,
      aiMin: 0,
      unrecordedMin: 10,
      aiConcurrentMin: 0,
      maxConcurrent: 0,
    }));
    const rev = makeReviewBase({
      activeDays: 5,
      estimate: {
        n: 12,
        sumE: 360,
        sumA: 420,
        ratio: 1.17,
        median: 1.1,
        close: 8,
        over: 3,
        under: 1,
        byCat: [{ cat: "#写作", n: 6, e: 180, a: 210, ratio: 1.17, humanMin: 210, aiMin: 0, aiTok: 0 }],
        worstOver: [{ day: "2026_12_01", label: "深写草稿", est: 30, actual: 65, variance: 35, ratio: 2.17 }],
        worstUnder: [],
      },
      weeklyTrend: [
        { weekLabel: "W46", n: 4, sumE: 120, sumA: 140, ratio: 1.17 },
        { weekLabel: "W47", n: 5, sumE: 150, sumA: 165, ratio: 1.10 },
        { weekLabel: "W48", n: 6, sumE: 180, sumA: 190, ratio: 1.06 },
        { weekLabel: "W49", n: 4, sumE: 120, sumA: 135, ratio: 1.13 },
      ],
      timeBudget: { mainline: 400, tasks: 300, events: 100, aiWall: 0, aiAgent: 0, reviewCards: 0, games: 0, unrecorded: 800, recordedTotal: 800, spanTotal: 1600, daily: [] },
      humanAi: { humanMin: 800, aiWallTotal: 0, aiAgentTotal: 0, aiTokensTotal: 0, leverageRatio: 0 },
      rhythm: {
        hourly,
        peakHours: [{ hour: 9, workMin: 50 }],
        gapHours: [{ hour: 15, unrecordedMin: 40 }],
        fragmentation: { totalSegs: 12, avgSegMin: 42, avgSegsPerTask: 1.2, pomoDoneCount: 4, pomoInterruptedCount: 1, pomoInterruptRate: 0.2, avgEventsPerDay: 2.0, avgFreeBlockMin: 60 },
      },
    });
    const m = assessReviewMaturity(rev, { activeDays: 20, aiActiveDays: 0, humanActiveDays: 20, spanDays: 30 });
    assert.equal(m.stage, "mature");
    assert.equal(m.profile, "human");
    assert.equal(m.modules.aiSynergy, "hidden");
    assert.equal(m.modules.projectAlignment, "hero");
    assert.equal(m.modules.manualEstimate, "drawer");
    assert.equal(m.modules.rhythm24h, "drawer");
    assert.equal(m.defaultOverviewView, "stream");
  }

  // 3. AI-heavy sprout (10 active days, 8 AI days, 0 estimates, 0 pomos, 5 projects)
  {
    const rev = makeReviewBase({
      activeDays: 5,
      timeBudget: { mainline: 0, tasks: 0, events: 0, aiWall: 240, aiAgent: 320, reviewCards: 0, games: 0, unrecorded: 0, recordedTotal: 240, spanTotal: 240, daily: [] },
      humanAi: { humanMin: 10, aiWallTotal: 240, aiAgentTotal: 320, aiTokensTotal: 125000, leverageRatio: 0 },
      agentInsights: {
        hasData: true,
        hasDeck: true,
        alignment: {
          totalSessions: 9,
          totalAgentMin: 320,
          mainline: { agentMin: 180 },
          planned: { agentMin: 60 },
          journaledAi: { agentMin: 20 },
          unlinked: { agentMin: 60 },
          mainlineRate: 180 / 320,
          alignedRate: 240 / 320,
          journaledRate: 260 / 320,
          unlinkedRate: 60 / 320,
          driftRate: 80 / 320,
          totalTurns: 42,
          totalPrompts: 20,
          topDriftDirs: [{ dir: "side-tool", agentMin: 60, sessions: 2 }],
        },
        assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 0, ratio: 1, avgActual: 0 } },
        friction: { tasks: [], highTurnUnlinked: [] },
        concurrency: { concurrentMin: 40, maxConcurrent: 3, coActiveMin: 10, bgAiMin: 230 },
        projects: [
          { key: "p1", name: "proj-1", agentMin: 120, tokens: 50000, mainlineMin: 100, plannedMin: 20, journaledAiMin: 0, unlinkedMin: 0 },
          { key: "p2", name: "proj-2", agentMin: 80, tokens: 30000, mainlineMin: 50, plannedMin: 10, journaledAiMin: 20, unlinkedMin: 0 },
          { key: "p3", name: "proj-3", agentMin: 60, tokens: 20000, mainlineMin: 30, plannedMin: 10, journaledAiMin: 0, unlinkedMin: 20 },
          { key: "p4", name: "proj-4", agentMin: 40, tokens: 15000, mainlineMin: 0, plannedMin: 20, journaledAiMin: 0, unlinkedMin: 20 },
          { key: "p5", name: "proj-5", agentMin: 20, tokens: 10000, mainlineMin: 0, plannedMin: 0, journaledAiMin: 0, unlinkedMin: 20 },
        ],
      },
    });
    const m = assessReviewMaturity(rev, { activeDays: 10, aiActiveDays: 8, humanActiveDays: 2, spanDays: 21 });
    assert.equal(m.stage, "sprout");
    assert.equal(m.profile, "ai");
    assert.equal(m.modules.projectAlignment, "hero");
    assert.equal(m.modules.aiSynergy, "drawer");
    assert.equal(m.modules.manualEstimate, "hidden", "0 manual estimates stays hidden in auto mode");
    assert.equal(m.headlineMetrics.some((k) => k.id === "ai_projects"), true);
    assert.equal(m.headlineMetrics.some((k) => k.id === "ai_output"), true);
    assert.equal(m.headlineMetrics.some((k) => k.valueText === "—"), false);
    assert.equal(m.defaultOverviewView, "stream");
  }

  // 4. Mature hybrid Monthly Review with all 9 gates passing
  {
    const hourly = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      workMin: hour >= 9 && hour <= 14 ? 40 : 0,
      mainMin: hour >= 9 && hour <= 11 ? 30 : 0,
      aiMin: hour >= 10 && hour <= 16 ? 45 : 0,
      unrecordedMin: 0,
      aiConcurrentMin: 15,
      maxConcurrent: 2,
    }));
    const rev = makeReviewBase({
      mode: "month",
      label: "2026-12",
      daysCount: 30,
      activeDays: 25,
      estimate: {
        n: 10,
        sumE: 400,
        sumA: 410,
        ratio: 1.03,
        median: 1.0,
        close: 8,
        over: 1,
        under: 1,
        byCat: [{ cat: "#coding", n: 4, e: 120, a: 130, ratio: 1.08, humanMin: 80, aiMin: 50, aiTok: 20000 }],
        worstOver: [],
        worstUnder: [],
      },
      weeklyTrend: [
        { weekLabel: "W45", n: 2, sumE: 60, sumA: 65, ratio: 1.08 },
        { weekLabel: "W46", n: 3, sumE: 90, sumA: 92, ratio: 1.02 },
      ],
      timeBudget: { mainline: 2400, tasks: 1200, events: 600, aiWall: 1800, aiAgent: 2400, reviewCards: 0, games: 0, unrecorded: 3000, recordedTotal: 6000, spanTotal: 9000, daily: [] },
      humanAi: { humanMin: 3600, aiWallTotal: 1800, aiAgentTotal: 2400, aiTokensTotal: 500000, leverageRatio: 2.3 },
      rhythm: {
        hourly,
        peakHours: [{ hour: 10, workMin: 40 }],
        gapHours: [],
        fragmentation: { totalSegs: 40, avgSegMin: 45, avgSegsPerTask: 1.1, pomoDoneCount: 15, pomoInterruptedCount: 1, pomoInterruptRate: 0.06, avgEventsPerDay: 2.0, avgFreeBlockMin: 90 },
      },
      agentInsights: {
        hasData: true,
        hasDeck: true,
        alignment: {
          totalSessions: 25,
          totalAgentMin: 2400,
          mainline: { agentMin: 1600 },
          planned: { agentMin: 500 },
          journaledAi: { agentMin: 100 },
          unlinked: { agentMin: 200 },
          mainlineRate: 1600 / 2400,
          alignedRate: 2100 / 2400,
          journaledRate: 2200 / 2400,
          unlinkedRate: 200 / 2400,
          driftRate: 300 / 2400,
          totalTurns: 120,
          totalPrompts: 50,
          topDriftDirs: [],
        },
        assistCompare: { aiAssisted: { n: 5, ratio: 1.0, avgActual: 40 }, humanOnly: { n: 5, ratio: 1.05, avgActual: 42 } },
        friction: { tasks: [], highTurnUnlinked: [] },
        concurrency: { concurrentMin: 400, maxConcurrent: 4, coActiveMin: 800, bgAiMin: 1000 },
        projects: [{ key: "core", name: "core", agentMin: 2400, tokens: 500000, mainlineMin: 1600, plannedMin: 500, journaledAiMin: 100, unlinkedMin: 200 }],
      },
    });
    const m = assessReviewMaturity(rev, { activeDays: 30, aiActiveDays: 20, humanActiveDays: 15, spanDays: 30 });
    assert.equal(m.stage, "mature");
    assert.equal(m.profile, "hybrid");
    for (const [gKey, gVal] of Object.entries(m.gates)) {
      assert.equal(gVal.ready, true, `gate ${gKey} should be ready in mature hybrid scenario`);
    }
    const levKpi = m.headlineMetrics.find((k) => k.id === "leverage");
    assert.ok(levKpi && levKpi.help, "leverage KPI carries structured help popover metadata");
    assert.ok(levKpi.help.btnTitle && levKpi.help.title && levKpi.help.foot, "leverage help includes btnTitle, title, and foot");
    assert.equal(levKpi.help.rows.length, 4, "leverage help contains 4 explanation rows");
    assert.ok(
      levKpi.help.rows[0][1].includes("40h") && levKpi.help.rows[0][1].includes("30h") && levKpi.help.rows[0][1].includes("×2.3"),
      "leverage formula row renders live agentTotal, aiWallTotal, and ratio",
    );
    assert.equal(m.modules.monthStream, undefined);
    assert.equal(m.modules.unlockStrip, "hidden", "no unlock hints needed when all gates pass");
    assert.equal(m.defaultOverviewView, "stream");
  }

  // 5. displayMode: "full" override & default setting
  {
    assert.equal(DEFAULTS.reviewDisplayMode, "auto");
    const sparse = makeReviewBase({
      activeDays: 2,
      estimate: { n: 1, sumE: 30, sumA: 45, ratio: 1.5, median: 1.5, close: 0, over: 1, under: 0, byCat: [], worstOver: [{ day: "2026_12_01", label: "x", est: 30, actual: 45, variance: 15, ratio: 1.5 }], worstUnder: [] },
      timeBudget: { mainline: 0, tasks: 45, events: 0, aiWall: 0, aiAgent: 0, reviewCards: 0, games: 0, unrecorded: 200, recordedTotal: 45, spanTotal: 245, daily: [] },
      agentInsights: {
        hasData: true,
        alignment: { totalSessions: 1, totalAgentMin: 10, mainline: { agentMin: 0 }, planned: { agentMin: 10 }, journaledAi: { agentMin: 0 }, unlinked: { agentMin: 0 }, totalTurns: 2, totalPrompts: 1, topDriftDirs: [] },
        assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 1, ratio: 1.5, avgActual: 45 } },
        friction: { tasks: [], highTurnUnlinked: [] },
        concurrency: {},
        projects: [],
      },
    });
    const mFull = assessReviewMaturity(sparse, { activeDays: 2, aiActiveDays: 1, humanActiveDays: 2, spanDays: 14 }, { displayMode: "full" });
    assert.equal(mFull.isFullOverride, true);
    assert.equal(mFull.modules.unlockStrip, "hidden");
    assert.equal(mFull.modules.aiSynergy, "drawer");
    assert.equal(mFull.modules.rhythm24h, "drawer");
    assert.equal(mFull.modules.manualEstimate, "drawer");
  }

  // 6. 9-gate boundary edges + Pro streamAllowed gate + Overview default & smoothing clamp
  {
    const bound = (opts = {}, patch = {}, hist = { activeDays: 6, aiActiveDays: 2, humanActiveDays: 6, spanDays: 14 }) =>
      assessReviewMaturity(makeReviewBase(patch), hist, opts);

    const gEst2 = bound({}, { estimate: { n: 2, byCat: [], worstOver: [], worstUnder: [] } });
    assert.equal(gEst2.gates.estimate.ready, false);
    assert.equal(gEst2.gates.estimate.partial, true);

    const gEst3 = bound({}, { estimate: { n: 3, byCat: [], worstOver: [], worstUnder: [] } });
    assert.equal(gEst3.gates.estimate.ready, true);
    assert.equal(gEst3.gates.estimate.partial, false);

    assert.equal(bound({}, { activeDays: 1, timeBudget: { recordedTotal: 119 } }).gates.unrecordedGap.ready, false);
    assert.equal(bound({}, { activeDays: 1, timeBudget: { recordedTotal: 120 } }).gates.unrecordedGap.ready, true);

    assert.equal(bound({}, { humanAi: { humanMin: 29, aiWallTotal: 15 } }).gates.leverage.ready, false);
    assert.equal(bound({}, { humanAi: { humanMin: 30, aiWallTotal: 15 } }).gates.leverage.ready, true);

    assert.equal(bound({}, {}, { activeDays: 6, aiActiveDays: 3, humanActiveDays: 3, spanDays: 14 }).gates.streamHero.ready, false);
    assert.equal(bound({}, {}, { activeDays: 7, aiActiveDays: 3, humanActiveDays: 3, spanDays: 14 }).gates.streamHero.ready, true);
    assert.equal(bound({ streamAllowed: false }, {}, { activeDays: 20, aiActiveDays: 10, humanActiveDays: 10, spanDays: 30 }).gates.streamHero.ready, false);
    assert.equal(bound({ streamAllowed: false }, {}, { activeDays: 20, aiActiveDays: 10, humanActiveDays: 10, spanDays: 30 }).defaultOverviewView, "dial");

    // Overview helper & short-window smoothing clamp
    const ov7 = Array.from({ length: 7 }, (_, i) => ({
      i,
      date: `2026-12-0${i + 1}`,
      has: true,
      humanMin: 60,
      aiMin: i < 3 ? 30 : 0,
      segs: [{ a: 540, b: 600, k: "main" }],
    }));
    assert.equal(assessOverviewDefaultView(ov7, { streamAllowed: true }).defaultView, "stream");
    assert.equal(assessOverviewDefaultView(ov7, { streamAllowed: false }).defaultView, "dial");
    assert.equal(assessOverviewDefaultView(ov7.slice(0, 3)).stage, "seed");

    assert.equal(resolveEffectiveStreamSmooth(2, 5), 1);
    assert.equal(resolveEffectiveStreamSmooth(7, 5), 2);
    assert.equal(resolveEffectiveStreamSmooth(10, 5), 3);
    assert.equal(resolveEffectiveStreamSmooth(14, 5), 5);
  }

  // 7. buildPeriodReview produces sorted agentInsights.projects & fulfillment.recentDone
  {
    const snaps = [{
      dayKey: "2026_12_01",
      dateStr: "2026-12-01",
      path: "日记/2026_12_01.md",
      content: "- DONE 09:00-10:00 交付功能 alpha\n",
      bounds: { start: 8 * 60, end: 22 * 60 },
      aiDay: {
        wall: 90,
        agent: 120,
        list: [
          { sid: "s1", dir: "beta", agent: "claude", min: 30, tokens: 1000, turns: 4, segs: [[540, 570]] },
          { sid: "s2", dir: "alpha", agent: "codex", min: 70, tokens: 4000, turns: 8, segs: [[570, 640]] },
          { sid: "s3", dir: "", cwd: "", agent: "claude", min: 20, tokens: 500, turns: 2, segs: [[650, 670]] },
        ],
      },
      gameSegs: [],
      pomoDone: [],
      pomoInterrupted: [],
    }];
    const res = buildPeriodReview(snaps, { ...DEFAULTS }, { mode: "day", label: "2026-12-01" });
    assert.ok(res.fulfillment.recentDone.some((d) => d.label.includes("交付功能 alpha")));
    const keys = res.agentInsights.projects.map((p) => p.key);
    assert.equal(keys[0], "alpha", "largest AI project sorted first");
    assert.equal(keys[keys.length - 1], "__other__", "untagged tail placed last");
  }

  // 8. Pure Agent Deck auto-log KPI #3 shows journal coverage (no contradictory "计划外 100%") & no false drift
  {
    const autoOnlyRev = makeReviewBase({
      activeDays: 4,
      timeBudget: { mainline: 0, tasks: 0, events: 0, aiWall: 90, aiAgent: 100, reviewCards: 0, games: 0, unrecorded: 0, recordedTotal: 90, spanTotal: 90, daily: [] },
      humanAi: { humanMin: 0, aiWallTotal: 90, aiAgentTotal: 100, aiTokensTotal: 50000, leverageRatio: 0 },
      agentInsights: {
        hasData: true,
        hasDeck: true,
        alignment: {
          totalSessions: 4,
          totalAgentMin: 100,
          mainline: { agentMin: 0 },
          planned: { agentMin: 0 },
          journaledAi: { agentMin: 92 },
          unlinked: { agentMin: 8 },
          mainlineRate: 0,
          alignedRate: 0,
          journaledRate: 0.92,
          unlinkedRate: 0.08,
          driftRate: 1,
          totalTurns: 18,
          totalPrompts: 8,
          topDriftDirs: [{ dir: "alpha", agentMin: 8, sessions: 1 }],
        },
        assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 0, ratio: 1, avgActual: 0 } },
        friction: { tasks: [], highTurnUnlinked: [] },
        concurrency: { concurrentMin: 0, maxConcurrent: 1, coActiveMin: 0, bgAiMin: 90 },
        projects: [{ key: "alpha", name: "alpha", agentMin: 100, tokens: 50000, mainlineMin: 0, plannedMin: 0, journaledAiMin: 92, unlinkedMin: 8 }],
      },
    });
    const mAuto = assessReviewMaturity(autoOnlyRev, { activeDays: 8, aiActiveDays: 6, humanActiveDays: 0, spanDays: 14 });
    const covKpi = mAuto.headlineMetrics.find((k) => k.id === "ai_alignment");
    assert.equal(covKpi.labelKey, "reviewView.kpi_journal_coverage");
    assert.equal(covKpi.valueText, "92%");
    assert.equal(covKpi.subText, "AI 记入 92% · 未入日记 8%");

    const manualRev = makeReviewBase({
      ...autoOnlyRev,
      agentInsights: {
        ...autoOnlyRev.agentInsights,
        alignment: {
          ...autoOnlyRev.agentInsights.alignment,
          mainline: { agentMin: 50 },
          planned: { agentMin: 20 },
          journaledAi: { agentMin: 10 },
          unlinked: { agentMin: 20 },
          alignedMin: 70,
          mainlineRate: 0.5,
          alignedRate: 0.7,
          journaledRate: 0.8,
          unlinkedRate: 0.2,
        },
      },
    });
    const mManual = assessReviewMaturity(manualRev, { activeDays: 8, aiActiveDays: 6, humanActiveDays: 4, spanDays: 14 });
    const alKpi = mManual.headlineMetrics.find((k) => k.id === "ai_alignment");
    assert.equal(alKpi.labelKey, "reviewView.kpi_plan_alignment");
    assert.equal(alKpi.valueText, "70%");
    assert.equal(alKpi.subText, "主线 50% · 未入日记 20%");

    // buildPeriodReview with 100% journaledAi sessions emits empty topDriftDirs & non-1m friction duration
    const allJournaledSnap = [{
      dayKey: "2026_12_07",
      dateStr: "2026-12-07",
      path: "2026-12-07.md",
      content: "- PAUSED 🤖 **agent-deck -> Deep refactor** ^codex-s1\n  - 第22轮：**任务**：排查\n",
      bounds: { start: 8 * 60, end: 24 * 60 },
      deckBindings: new Map([["codex-s1", { sid: "codex-s1", blockId: "codex-s1", key: "🤖 **agent-deck -> Deep refactor**", agent: "codex", lastRounds: 22 }]]),
      aiDay: {
        wall: 65,
        agent: 65,
        list: [{ sid: "codex-s1", agent: "codex", dir: "agent-deck", min: 65, tokens: 20000, turns: 22, segs: [[600, 665]] }],
      },
      gameSegs: [],
      pomoDone: [],
      pomoInterrupted: [],
    }];
    const jRev = buildPeriodReview(allJournaledSnap, { ...DEFAULTS }, {
      mode: "week",
      label: "2026-W50",
      autoKeysByDay: { "2026_12_07": new Set(["🤖 **agent-deck -> Deep refactor**"]) },
    });
    assert.equal(jRev.agentInsights.alignment.topDriftDirs.length, 0, "100% journaled AI emits no false drift dir");
    assert.ok((jRev.agentInsights.friction.tasks[0]?.actual || 0) >= 65, "friction task falls back to AI duration when manual clock missing");
  }

  console.log("PASS unit-review-maturity: all 9 gates, stages, profiles, Overview default, smooth clamp, and project rollup verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
