const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR, makeMockEl } = require("./helpers.cjs");

registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === "obsidian") return { shortCircuit: true, url: "data:text/javascript,export default {};" };
    return next(specifier, ctx);
  },
});

(async () => {
  const [
    { setLocale },
    constants,
    overview,
    overviewAnalysis,
    timelineUi,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-analysis.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/timeline.js")).href),
  ]);

  setLocale("zh");
  const cfg = { ...constants.DEFAULTS, dayStart: 8, dayEnd: 24, dayCutoff: 0, format: "YYYY-MM-DD" };

  // 1. Respects dayCutoff=0 even when dayStart=8: 06:40-07:10 stays at 400..430 (not wrapped to next day).
  {
    const raw = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      path: "2026-12-01.md",
      has: true,
      content: "- 06:40-07:10 早间散步\n",
      cfg,
    });
    assert.equal(raw.segs.length, 1);
    assert.equal(raw.segs[0].a, 400);
    assert.equal(raw.segs[0].b, 430);
    const model = overview.buildOverviewModel([raw], cfg);
    assert.equal(model.days[0].first, 400);
    assert.equal(model.days[0].last, 430);
  }

  // 2. Absorbed child substep is not double-counted in open or doneN.
  {
    const md = [
      "- DONE 09:00-10:00 父任务 1h",
      "\t- DONE 子步骤一",
      "\t- TODO 子步骤二",
    ].join("\n");
    const raw = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      path: "2026-12-01.md",
      has: true,
      content: md,
      cfg,
    });
    assert.equal(raw.open.length, 0, "absorbed open substep must not be counted");
    assert.equal(raw.pts.length, 1, "absorbed done substep must not be double-counted");
  }

  // 3. Volume (`vol`) does not double-count timed tasks that also emit a completion point.
  {
    const md = [
      "- DONE 10:00-11:00 有时段任务 1h",
      "- DONE 12:30 仅完成点任务",
    ].join("\n");
    const raw = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      path: "2026-12-01.md",
      has: true,
      content: md,
      cfg,
    });
    const model = overview.buildOverviewModel([raw], cfg);
    assert.equal(model.days[0].humanMin, 60);
    assert.equal(model.days[0].doneN, 2);
    assert.equal(model.days[0].vol, 75, "60m timed + 15m for point-only completion");
  }

  // 4. halfHourBinsForSeg covers short segments crossing a 30-minute boundary.
  {
    assert.deepEqual(overview.halfHourBinsForSeg(625, 635), [20, 21]);
    assert.deepEqual(overview.halfHourBinsForSeg(600, 630), [20]);
    assert.deepEqual(overview.halfHourBinsForSeg(600, 600), []);
  }

  // 5. computeWindowStats unions overlapping human/AI segments so totals never exceed window span.
  {
    const dayRaw = {
      date: "2026-12-01",
      dayKey: "2026-12-01",
      has: true,
      segs: [
        { a: 14 * 60, b: 16 * 60, k: "plan", l: "A" },
        { a: 14 * 60, b: 16 * 60, k: "event", l: "B" },
      ],
      pts: [{ t: 16 * 60, k: "done", l: "A", hasSeg: true }],
      ai: [[14 * 60, 15 * 60]],
      aiSessions: 1,
      mainTotal: 0,
      mainDone: 0,
      main: [],
      open: [],
      est: [],
    };
    const model = overview.buildOverviewModel([dayRaw], cfg);
    const stats = overview.computeWindowStats([14 * 60, 17 * 60], model.days);
    assert.equal(stats.hum, 120);
    assert.equal(stats.ai, 60);
    assert.equal(stats.act, 1);
    assert.equal(stats.done, 1);
  }

  // 6. Rollover streak skips days without a journal (`has: false`).
  {
    const d1 = { date: "2026-12-01", has: true, segs: [], pts: [], ai: [], open: [{ l: "写周报" }] };
    const d2 = { date: "2026-12-02", has: false, segs: [], pts: [], ai: [], open: [] };
    const d3 = { date: "2026-12-03", has: true, segs: [], pts: [], ai: [], open: [{ l: "写周报" }] };
    const model = overview.buildOverviewModel([d1, d2, d3], cfg);
    assert.equal(model.days[2].rolled[0].age, 1);
  }

  // 7. computeCyclePeriod for week, month, quarter, and leap-year year + merged missingSpans.
  {
    const rawDays = [
      { date: "2024-02-28", has: true, segs: [], pts: [], ai: [], open: [] },
      { date: "2024-02-29", has: false, segs: [], pts: [], ai: [], open: [] },
      { date: "2024-03-01", has: false, segs: [], pts: [], ai: [], open: [] },
    ];
    const model = overview.buildOverviewModel(rawDays, cfg);
    const wk = overview.computeCyclePeriod(model.days, model.dayIdxMap, 0, "week");
    assert.equal(wk.len, 7);
    assert.equal(wk.startStr, "2024-02-26");
    const mo = overview.computeCyclePeriod(model.days, model.dayIdxMap, 0, "month");
    assert.equal(mo.len, 29, "leap Feb has 29 days");
    const qt = overview.computeCyclePeriod(model.days, model.dayIdxMap, 0, "quarter");
    assert.equal(qt.len, 91, "Q1 in leap year has 31+29+31=91 days");
    const yr = overview.computeCyclePeriod(model.days, model.dayIdxMap, 0, "year");
    assert.equal(yr.len, 366, "2024 leap year has 366 days");
    assert.ok(yr.missingSpans.length <= 2, "contiguous missing days collapse into spans");
  }

  // 8. typicalDayOf computes share[0..47] and medians over prior recorded days.
  {
    const rawDays = [
      { date: "2026-12-01", has: true, segs: [{ a: 600, b: 660, k: "plan", l: "T1" }], pts: [], ai: [], open: [] },
      { date: "2026-12-02", has: true, segs: [{ a: 600, b: 660, k: "plan", l: "T2" }], pts: [], ai: [], open: [] },
      { date: "2026-12-03", has: true, segs: [], pts: [], ai: [], open: [] },
    ];
    const model = overview.buildOverviewModel(rawDays, cfg);
    const typ = overview.typicalDayOf(model.days, 2);
    assert.equal(typ.n, 2);
    assert.equal(typ.share[20], 1);
    assert.equal(typ.share[21], 1);
    assert.equal(typ.first, 600);
    assert.equal(typ.last, 660);
    assert.equal(typ.vol, 60);
  }

  // 7. Phase 2 fix: open DOING human task worked segments appear in overview day segments.
  {
    const raw = overview.extractOverviewDay({
      dateStr: "2026-12-03",
      dayKey: "2026-12-03",
      path: "2026-12-03.md",
      has: true,
      content: "- DOING 深度编码 1h\n  - ⏱ 10:15-10:45\n",
      cfg,
    });
    assert.equal(raw.segs.length, 1);
    assert.equal(raw.segs[0].a, 615);
    assert.equal(raw.segs[0].b, 645);
    assert.equal(raw.segs[0].k, "plan");
  }

  // 8. Phase 2 analytics: anomaliesOf, computePhases, correlations, compare sets & summary, findings, suggestions.
  {
    const makeDay = (date, segs, donePts = [], opts = {}) => {
      const doneLines = donePts.map((p, idx) => `- [x] ${p.hm} ${p.main ? "[#A] " : ""}完成${idx + 1} ✅ ${date}`).join("\n");
      const segLines = segs.map(([a, b], idx) => `- ${a}-${b} 块${idx + 1}`).join("\n");
      const extra = opts.game ? "\n- 22:00-22:30 🎮 试玩\n" : "";
      const raw = overview.extractOverviewDay({
        dateStr: date,
        dayKey: date,
        path: `${date}.md`,
        has: opts.has !== false,
        content: opts.has === false ? "" : `${segLines}\n${doneLines}${extra}\n`,
        cfg,
        aiSessions: opts.aiMin ? [{ startMin: 1200, endMin: 1200 + opts.aiMin, tool: "claude", label: "ai" }] : [],
      });
      return raw;
    };

    const baseDate = new Date(Date.UTC(2026, 10, 1));
    const fmtUtc = (offset) => {
      const d = new Date(baseDate.getTime() + offset * 86400000);
      return d.toISOString().slice(0, 10);
    };

    // Build 32 days: days 0..9 start at 09:00, days 10..20 missing (11d gap >= 10), days 21..31 start at 12:00; day 30 outlier at 17:00
    const raws = [];
    for (let i = 0; i < 32; i++) {
      const date = fmtUtc(i);
      if (i >= 10 && i <= 20) {
        raws.push(makeDay(date, [], [], { has: false }));
      } else if (i === 30) {
        raws.push(makeDay(date, [["17:00", "23:30"]], [{ hm: "18:00", main: true }]));
      } else if (i < 10) {
        raws.push(makeDay(date, [["09:00", "11:00"]], [{ hm: "10:00", main: i % 2 === 0 }]));
      } else {
        raws.push(makeDay(date, [["12:00", "14:00"]], [{ hm: "13:00", main: i % 2 === 0 }], { aiMin: i % 3 === 0 ? 400 : 0 }));
      }
    }
    const model = overview.buildOverviewModel(raws, cfg);
    const days = model.days;

    // Anomalies skips todayStr (last day if passed), detects extreme outlier day 30.
    const anoms = overviewAnalysis.anomaliesOf(days, days[31].date);
    assert.ok(anoms.has(30), "outlier day 30 detected");
    assert.ok(!anoms.has(31), "todayStr skipped from anomaly map");

    // Phases detect gap (10..20) and shifted phase (21..31 vs 0..9), respecting custom phase name.
    const meta = overviewAnalysis.normalizeOverviewMeta({
      phases: { [days[21].date]: "午后节律" },
      ratings: { [days[0].date]: 5, [days[1].date]: 2 },
      exps: [{ date: days[21].date, text: "推迟作息" }],
      ctx: [{ from: days[25].date, to: days[27].date, label: "出差周" }],
      goals: { start: "11:00", end: "23:00", main: "1" },
    });
    const phases = overviewAnalysis.computePhases(days, meta.phases);
    assert.ok(phases.some((p) => p.type === "gap"), "gap phase created for >=10 missing days");
    assert.ok(phases.some((p) => p.name === "午后节律"), "custom phase name applied");

    // Correlations mark small samples as enough:false and compute diff when present.
    const corrs = overviewAnalysis.computeCorrelations(days, meta.ratings);
    assert.ok(corrs.length >= 5);
    const rateCorr = corrs.find((c) => c.id === "rate-start");
    assert.equal(rateCorr.enough, false);
    const wkndCorr = corrs.find((c) => c.id === "wknd-start");
    assert.equal(wkndCorr.enough, true);
    assert.ok(overviewAnalysis.formatCorrSummary(wkndCorr).includes("周末"));

    // Compare sets & summary work across prev / wk / phase / exp / ctx and produce Delta + 48 bins.
    for (const mode of ["prev", "wk", "phase", "exp", "ctx"]) {
      const sets = overviewAnalysis.buildCompareSets(days, model.dayIdxMap, phases, meta, {
        cmp: mode,
        rangeEnd: days.length - 1,
        rangeN: 12,
        focus: 25,
        cmpExp: 0,
        cmpPhaseA: 0,
        cmpPhaseB: phases.length - 1,
        cmpCtx: 0,
      });
      assert.ok(sets.an && sets.bn);
      const cmpSum = overviewAnalysis.computeCompareSummary(sets.A, sets.B, meta, cfg);
      assert.equal(cmpSum.shareDiff.length, 48);
      assert.ok(cmpSum.rows.some((r) => "delta" in r && r.delta != null));
    }

    // Findings & suggestions return structured actionable items.
    const rangeDays = days.slice(18);
    const findings = overviewAnalysis.buildFindings(rangeDays, days, phases, anoms, corrs, meta, cfg);
    assert.ok(findings.length >= 2);
    const suggs = overviewAnalysis.buildSuggestions(rangeDays, [600, 1200], model.dayStartMin);
    assert.ok(suggs.some((s) => Boolean(s.applyNudge)));
    const md = overviewAnalysis.formatOverviewSuggestionMarkdown(rangeDays, suggs[0]);
    assert.ok(md.startsWith("## "));
  }

  // 6. 🤖-labeled tasks are excluded from human segs/humanMin/first/last even with empty autoKeys or legacy cached k="unplan"
  {
    const raw = overview.extractOverviewDay({
      dateStr: "2026-12-03",
      dayKey: "2026-12-03",
      path: "2026-12-03.md",
      has: true,
      content: [
        "- DONE 09:00-10:00 人工深度写作",
        "- DONE 23:00-23:45 🤖 后台跑测试",
      ].join("\n"),
      cfg,
      autoKeys: new Set(),
    });
    assert.equal(raw.segs.some((s) => s.k === "ai" && /🤖/.test(s.l)), true);
    assert.equal(raw.segs.some((s) => s.k !== "ai" && /🤖/.test(s.l)), false);

    // Also simulate a legacy cached entry where a 🤖 seg was stored under k: "unplan"
    const legacyRaw = {
      date: "2026-12-03",
      dayKey: "2026-12-03",
      has: true,
      segs: [
        { a: 540, b: 600, k: "plan", l: "人工深度写作", line: 0 },
        { a: 1380, b: 1425, k: "unplan", l: "🤖 后台跑测试", line: 1 },
      ],
      pts: [{ t: 1425, k: "done", l: "🤖 后台跑测试", line: 1, hasSeg: true }],
      ai: [],
      aiSessions: 1,
    };
    const m = overview.buildOverviewModel([legacyRaw], cfg);
    const d = m.days[0];
    assert.equal(d.humanMin, 60);
    assert.equal(d.aiMin, 45);
    assert.equal(d.first, 540);
    assert.equal(d.last, 600);
    assert.equal(d.doneN, 0);
  }

  // 7. arcPath24 & sectorPath24 split >= 720m spans into two large-arc=0 segments to avoid SVG center-shift singularity.
  {
    assert.equal(overview.arcPath24(320, 320, 140, 895, 895), "");
    assert.equal(overview.arcPath24(320, 320, 0, 0, 100), "");
    const small = overview.arcPath24(320, 320, 140, 600, 660);
    assert.equal((small.match(/A/g) || []).length, 1);
    assert.ok(!/ 1 1 /.test(small));

    for (const [m1, m2] of [[895, 895 + 1500], [900, 900 + 1439.9], [0, 720]]) {
      const full = overview.arcPath24(320, 320, 140, m1, m2);
      assert.equal((full.match(/A/g) || []).length, 2, `span ${m2 - m1} should split into two arcs`);
      assert.ok(!/ 1 1 /.test(full), `span ${m2 - m1} must not use large-arc-flag=1`);
    }

    const sec = overview.sectorPath24(320, 320, 92, 266, 0, 1440);
    assert.equal((sec.match(/A/g) || []).length, 4);
    assert.ok(!/ 1 [01] /.test(sec));
  }

  // 8. computeRhythmGravity computes circular mean time and concentration across 48 half-hour bins.
  {
    assert.equal(overview.computeRhythmGravity(new Array(48).fill(0)), null);

    const single = new Array(48).fill(0);
    single[2] = 5; // 01:00-01:30 -> midpoint 01:15 (75m)
    const g1 = overview.computeRhythmGravity(single);
    assert.equal(g1.meanMin, 75);
    assert.ok(g1.concentration > 0.99);

    const midnight = new Array(48).fill(0);
    midnight[46] = 3; // 23:15
    midnight[1] = 3;  // 00:45 -> symmetric around 00:00
    const g2 = overview.computeRhythmGravity(midnight);
    assert.equal(g2.meanMin, 0);
    assert.ok(g2.concentration > 0.9);

    const even = new Array(48).fill(2);
    const g3 = overview.computeRhythmGravity(even);
    assert.ok(g3.concentration < 0.01);
  }

  // 9. aiHalfHourHist deduplicates overlapping d.ai and d.aiTasks within the same day and sums across days.
  {
    const emptyHist = overview.aiHalfHourHist([]);
    assert.equal(emptyHist.length, 48);
    assert.equal(emptyHist.reduce((a, b) => a + b, 0), 0);

    const h = overview.aiHalfHourHist([
      { ai: [[600, 645]], aiTasks: [{ a: 615, b: 650 }] }, // covers bins 20 and 21 once for day 1
      { ai: [[600, 620]], aiTasks: [] },                   // covers bin 20 for day 2
    ]);
    assert.equal(h[20], 2);
    assert.equal(h[21], 1);
  }

  // 10. Overview range selector: 7/30/60 presets (no 90) + inline custom day input and clamping.
  {
    assert.equal(timelineUi.clampCustomRangeDays("14"), 14);
    assert.equal(timelineUi.clampCustomRangeDays("999", 400), 400);
    assert.equal(timelineUi.clampCustomRangeDays("0"), null);
    assert.equal(timelineUi.clampCustomRangeDays("-3"), null);
    assert.equal(timelineUi.clampCustomRangeDays(""), null);
    assert.equal(timelineUi.clampCustomRangeDays("abc"), null);

    const makeEvtEl = (tag = "div", opts = {}) => {
      const el = makeMockEl(tag, opts);
      const listeners = new Map();
      el.addEventListener = (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      };
      el.dispatchEvent = (type, ev = {}) => {
        for (const fn of listeners.get(type) || []) fn({ preventDefault() {}, ...ev });
      };
      el.createEl = (t, o = {}) => {
        const c = makeEvtEl(t, o);
        el.children.push(c);
        return c;
      };
      el.createSpan = (o = {}) => el.createEl("span", o);
      return el;
    };

    const seg = makeEvtEl("span");
    const picked = [];
    const ctrl = timelineUi.mountRangeSelector(seg, {
      presets: [
        { n: 7, labelKey: "overview.range_7" },
        { n: 30, labelKey: "overview.range_30" },
        { n: 60, labelKey: "overview.range_60" },
      ],
      onSelect: (n) => picked.push(n),
    });

    const buttons = seg.children.filter((c) => c.tag === "button");
    const input = seg.children.find((c) => c.tag === "input");
    assert.deepEqual(buttons.map((b) => b.text), ["7天", "30天", "60天", "自定义"]);
    const customBtn = buttons[3];

    ctrl.sync({ n: 7, isMonth: false, maxDays: 400 });
    assert.equal(buttons[0].classList.contains("is-on"), true);
    assert.equal(customBtn.classList.contains("is-on"), false);
    assert.equal(customBtn.text, "自定义");

    // Enter commits clamped custom range
    customBtn.onclick();
    assert.equal(customBtn.classList.contains("is-hidden"), true);
    assert.equal(input.classList.contains("is-hidden"), false);
    assert.equal(input.value, "7");
    input.value = "120";
    input.dispatchEvent("keydown", { key: "Enter" });
    assert.deepEqual(picked, [120]);
    assert.equal(input.classList.contains("is-hidden"), true);

    ctrl.sync({ n: 120, isMonth: false, maxDays: 400 });
    assert.equal(buttons[0].classList.contains("is-on"), false);
    assert.equal(customBtn.classList.contains("is-on"), true);
    assert.equal(customBtn.text, "120天");

    // Escape cancels without committing
    customBtn.onclick();
    input.value = "45";
    input.dispatchEvent("keydown", { key: "Escape" });
    assert.deepEqual(picked, [120]);
    assert.equal(input.classList.contains("is-hidden"), true);
  }

  // 11. Dial growth-ring playback frames, duration, and ease curve.
  {
    assert.deepEqual(overview.buildDialPlaybackFrames([]), []);
    assert.equal(overview.dialPlaybackDurationMs(7), 2640);
    assert.equal(overview.dialPlaybackDurationMs(30), 5400);
    assert.equal(overview.dialPlaybackDurationMs(60), 7200);
    assert.equal(overview.dialPlaybackEase(0), 0);
    assert.equal(overview.dialPlaybackEase(1), 1);
    assert.ok(overview.dialPlaybackEase(0.5) > 0.45 && overview.dialPlaybackEase(0.5) < 0.55);

    const sampleDays = [
      {
        date: "2026-11-01",
        segs: [{ k: "plan", a: 540, b: 600 }],
        pts: [{ t: 605, k: "done" }],
        ai: [[540, 570]],
        aiTasks: [],
      },
      {
        date: "2026-11-02",
        segs: [{ k: "plan", a: 540, b: 600 }, { k: "main", a: 840, b: 900 }],
        pts: [{ t: 905, k: "mainDone" }],
        ai: [],
        aiTasks: [{ a: 840, b: 870 }],
      },
    ];
    const units = overview.groupDialUnits(sampleDays, "day");
    const frames = overview.buildDialPlaybackFrames(units, { filter: "all", showAi: true });
    assert.equal(frames.length, 2);
    assert.equal(frames[0].endDate, "2026-11-01");
    assert.equal(frames[0].hist[18], 1);
    assert.equal(frames[0].hist[28], 0);
    assert.equal(frames[1].endDate, "2026-11-02");
    assert.equal(frames[1].hist[18], 2);
    assert.equal(frames[1].hist[28], 1);
    assert.equal(frames[1].aiHist[18], 1);
    assert.equal(frames[1].aiHist[28], 1);
    assert.ok(frames[1].primary && Number.isFinite(frames[1].primary.meanMin));
    assert.ok(frames[1].ai && Number.isFinite(frames[1].ai.meanMin));

    const aiOnlyFrames = overview.buildDialPlaybackFrames(units, { filter: "ai", showAi: true });
    assert.equal(aiOnlyFrames[1].aiHist, null);
    assert.equal(aiOnlyFrames[1].hist[18], 1);
    assert.equal(aiOnlyFrames[1].hist[28], 1);
  }

  console.log("PASS unit-overview: cutoff, substep dedup, vol, 30m boundary, window union, rollover, cycle periods, typical day, custom range, and Phase 2 analytics verified");
})();
