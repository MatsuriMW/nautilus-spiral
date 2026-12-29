const assert = require("node:assert/strict");
const fs = require("node:fs");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR, makeMockEl } = require("./helpers.cjs");

registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === "obsidian") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export class Notice {} export class Modal {} export class Menu {} export function setIcon() {} export default {};",
      };
    }
    return next(specifier, ctx);
  },
});

(async () => {
  const [
    { setLocale },
    constants,
    overview,
    overview3d,
    overviewStream,
    cycle25d,
    overviewAnalysis,
    timelineUi,
    timelineCtrlUi,
    searchToolbarUi,
    panelUi,
    searchQueryMod,
    searchDistMod,
    cycleDualTrackMod,
    hysteresisMod,
    deckProjMod,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-3d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-stream.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cycle-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-analysis.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/timeline.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/timeline-range-controller.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/overview-search-toolbar.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/panel.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-search-query.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-search-distribution.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cycle-dual-track.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-range-hysteresis.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/deck-projects.js")).href),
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
    assert.equal(corrs.some((c) => c.id === "multi-proj-focus"), false, "pure-human history skips AI multi-project correlation");

    const aiDays = days.map((d, idx) => (idx < 6
      ? { ...d, cover: "seg", segN: 2, avgLen: 25, aiProjCount: 4 }
      : idx < 12
        ? { ...d, cover: "seg", segN: 2, avgLen: 55, aiProjCount: 1 }
        : d));
    const aiCorrs = overviewAnalysis.computeCorrelations(aiDays, meta.ratings);
    const mpCorr = aiCorrs.find((c) => c.id === "multi-proj-focus");
    assert.ok(mpCorr && mpCorr.enough && mpCorr.va === 25 && mpCorr.vb === 55);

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

  // 12. 2.5D Multi-Day Relief Dial helpers, curve fitting, floor histogram, ground picking, and mesh invariants.
  {
    assert.deepEqual(overview3d.subdivideArcMinutes(60, 90, 15), [60, 75, 90]);

    const chains = overview3d.buildDial3dCurves([
      { d: { first: 500, last: 1000 } },
      { d: { first: 510, last: 1010 } },
      { d: { first: 520, last: 1020 } },
      { d: { first: null, last: null } },
      { d: { first: 900, last: 1100 } },
    ], false);
    assert.equal(chains.first.length, 2);
    assert.ok(chains.first[0].length > 3, "Catmull-Rom subdivides continuous runs");
    assert.equal(chains.firstByUnit.length, 5);
    assert.equal(chains.firstByUnit[3], null);

    const floorUnits = [
      { days: [{ segs: [{ k: "plan", a: 1380, b: 1470 }], pts: [], ai: [], aiTasks: [] }] },
      { days: [{ segs: [{ k: "plan", a: 1390, b: 1480 }], pts: [], ai: [], aiTasks: [] }] },
      { days: [{ segs: [], pts: [], ai: [], aiTasks: [] }] },
      { days: [{ segs: [{ k: "plan", a: 540, b: 660 }], pts: [], ai: [], aiTasks: [] }] },
    ];
    const floorHist = overview3d.computeFloorDensityHist(floorUnits.flatMap((u) => u.days), { filter: "all" });
    assert.equal(floorHist.hmax, 2);
    assert.equal(floorHist.hist[46], 2);

    const hit = overview3d.pickNearest3dHit(100, 100, [
      { x: 103, y: 100, depth: -10, dayIdx: 1 },
      { x: 103.5, y: 100, depth: 20, dayIdx: 2 },
    ]);
    assert.equal(hit.dayIdx, 2, "prefers closer depth within 1.5px tie");
    assert.equal(overview3d.pickNearest3dHit(100, 100, [{ x: 130, y: 100, depth: 0, dayIdx: 1 }]), null);

    // 12b. 2.5D Multi-Day Relief Dial pan/unproject & mesh invariants.
    const camZoom1 = overview3d.clampOverview25dCam({ yaw: 0, zoom: 1, panX: 120, panY: -90 });
    assert.equal(camZoom1.panX, 0);
    assert.equal(camZoom1.panY, 0);
    const camHigh = overview3d.clampOverview25dCam({ yaw: 7, zoom: 9, panX: 5000, panY: -5000, angle: "high" });
    assert.equal(camHigh.angle, "high");
    assert.equal(camHigh.zoom, overview3d.OVERVIEW_25D_ZOOM_MAX);
    assert.ok(camHigh.panX > 0 && camHigh.panX <= (camHigh.zoom - 1) * 280);
    assert.ok(camHigh.panY < 0 && camHigh.panY >= -(camHigh.zoom - 1) * 280);
    assert.ok(camHigh.yaw >= -Math.PI && camHigh.yaw <= Math.PI);
    assert.equal(overview3d.clampOverview25dCam({ angle: "bogus" }).angle, "iso");

    const projOpts = { cx: 300, cy: 300, pitch: 0.68, cosY: Math.cos(0.7), sinY: Math.sin(0.7), zoom: 1.8, panX: 35, panY: -22 };
    const [px25, py25] = overview3d.projectOverview25d(125, -75, 0, projOpts);
    const [gx25, gy25] = overview3d.unprojectOverview25d(px25, py25, projOpts);
    assert.ok(Math.abs(gx25 - 125) < 1e-8 && Math.abs(gy25 + 75) < 1e-8, "2.5D overview ground unprojection round-trips with yaw+zoom+pan");

    const projPt = overview3d.projectOverview25d(100, 0, 20, { cx: 300, cy: 300, pitch: 0.68, cosY: 1, sinY: 0, zoom: 1 });
    assert.deepEqual(projPt, [400, 280]);

    const reliefDays = [
      {
        i: 0, date: "2026-11-28", wd: 6, has: true, humanMin: 180, aiMin: 90, doneN: 2, mainDone: 1, mainTotal: 1, first: 540, last: 1200,
        segs: [
          { a: 540, b: 660, k: "main", l: "核心重构" },
          { a: 1260, b: 1320, k: "game", l: "休息一局" },
        ],
        pts: [{ t: 660, k: "mainDone", l: "核心重构" }],
        ai: [[560, 640], [580, 630]],
        aiProj: [
          { a: 560, b: 640, p: "p1" },
          { a: 580, b: 630, p: "p1" },
        ],
      },
      {
        i: 1, date: "2026-12-01", wd: 2, has: true, humanMin: 120, aiMin: 0, doneN: 1, mainDone: 0, mainTotal: 0, first: 600, last: 720,
        segs: [{ a: 600, b: 720, k: "plan", l: "常规推进" }],
        pts: [{ t: 720, k: "done", l: "常规推进" }],
        ai: [],
      },
    ];
    const dailyUnits = overview.groupDialUnits(reliefDays, "day");
    const reliefAiPal = overview.buildAiProjectPalette(reliefDays);
    const reliefAnom = new Map([[0, ["起晚了"]]]);
    const reliefMesh = overview3d.buildOverviewReliefMesh(dailyUnits, {
      days: reliefDays,
      weekly: false,
      filter: "all",
      showAi: true,
      aiProjPal: reliefAiPal,
      anomalies: reliefAnom,
      angle: "iso",
    });
    assert.equal(reliefMesh.rings.length, dailyUnits.length);
    assert.ok(reliefMesh.rings[0].r < reliefMesh.rings[1].r, "oldest inside, newest outside");
    assert.ok(reliefMesh.runs.length >= 2);
    assert.ok(reliefMesh.runs[0].hitPts.length >= 3, "dial runs expose dense hit points");
    assert.ok(reliefMesh.runs.some((r) => r.zTop.some((z) => z > 0)), "extruded prisms have non-zero height");
    const stackedDialAi = reliefMesh.runs.find((r) => r.colorKey === "ai" && r.dayIdx === 0);
    assert.ok(stackedDialAi && stackedDialAi.zBot instanceof Float64Array, "dial AI stacked run has zBot");
    assert.ok(stackedDialAi.zBot.some((zb, idx) => zb > 0 && stackedDialAi.zTop[idx] >= zb), "dial AI sits atop human layer");
    assert.ok(reliefMesh.flatRibbons.some((rb) => rb.isGame === true), "game span stays flat");
    assert.ok(!reliefMesh.runs.some((r) => r.colorKey === "game"), "game span is not extruded");
    const anomDot = reliefMesh.dots.find((d) => d.colorKey === "orange" && d.dayIdx === 0);
    assert.ok(anomDot && anomDot.tip.includes("起晚了"), "anomaly dot carries tooltip text");
    assert.ok(reliefMesh.curves.first[0].every((pt) => Number.isFinite(pt.k)), "curves preserve unit index k for playback");
    assert.equal(reliefMesh.ruler.mode, "load");
    assert.deepEqual(reliefMesh.ruler.ticks.map((tk) => tk.label), ["1×", "2×", "3×"]);
    assert.ok(reliefMesh.hullBaseSamples.length >= 48);
    assert.deepEqual(reliefMesh.centerMeta, { count: 2, weekly: false, startDate: "2026-11-28", endDate: "2026-12-01" });

    const [hitR0x, hitR0y] = overview3d.dial3dPolarXY(reliefMesh.rings[0].r, 300);
    const [hitR1x, hitR1y] = overview3d.dial3dPolarXY(reliefMesh.rings[1].r, 900);
    assert.equal(overview3d.pickOverviewDialGround(hitR0x, hitR0y, reliefMesh)?.dayIdx, 0);
    assert.equal(overview3d.pickOverviewDialGround(hitR1x, hitR1y, reliefMesh)?.dayIdx, 1);
    assert.equal(overview3d.pickOverviewDialGround(10, 10, reliefMesh), null);

    const weekUnits = overview.groupDialUnits(reliefDays, "week");
    const weekMesh = overview3d.buildOverviewReliefMesh(weekUnits, {
      days: reliefDays,
      weekly: true,
      filter: "all",
      showAi: true,
      aiProjPal: reliefAiPal,
      angle: "high",
      formatWeekBinTip: (d0, bin, cnt, denom) => `bin:${bin}:${cnt}/${denom}:${d0.date}`,
    });
    assert.equal(weekMesh.weekly, true);
    assert.equal(weekMesh.rings.length, weekUnits.length);
    assert.ok(weekMesh.runs.length >= 1);
    assert.ok(weekMesh.runs.every((r) => r.alphaScale === 1), "weekly ribbons are opaque");
    const week0HumanRuns = weekMesh.runs.filter((r) => r.unitIdx === 0 && r.colorKey === "plan");
    assert.equal(week0HumanRuns.length, 1, "contiguous weekly active bins merge into one smooth run");
    assert.ok(week0HumanRuns[0].hitPts.length >= 4 && week0HumanRuns[0].hitPts.every((hp) => typeof hp[3] === "string" && hp[3].includes("bin:")), "merged weekly run keeps per-bin tooltips");
    assert.equal(weekMesh.ruler.mode, "density");
    assert.deepEqual(weekMesh.ruler.ticks.map((tk) => tk.label), ["25%", "50%", "100%"]);
    const stackedWeekAi = weekMesh.runs.find((r) => r.colorKey === "ai" && r.zBot.some((zb) => zb > 0));
    assert.ok(stackedWeekAi && stackedWeekAi.zTop.every((zt, idx) => zt >= stackedWeekAi.zBot[idx]), "weekly dial stacks AI atop human bins");
  }

  // 13. AI project extraction, cross-agent project merging, Top-6 palette, and 3D project filtering.
  {
    assert.equal(overview.extractAiProjectName("🤖 「nautilus-spiral」->「新增 3D 视图」"), "nautilus-spiral");
    assert.equal(overview.extractAiProjectName("「agent-deck」→「修复同步」"), "agent-deck");
    assert.equal(overview.extractAiProjectName("「?」->「misc」"), "");
    assert.equal(overview.extractAiProjectName("普通任务没有项目名"), "");

    const rawMixed = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      has: true,
      content: "- DONE 🤖 「nautilus-spiral」->「修样式」\n  - ⏱ 10:15–10:45\n",
      cfg,
      aiDay: {
        segs: [[600, 660]],
        sessions: 2,
        list: [
          { agent: "claude", dir: "nautilus-spiral", segs: [[600, 640]] },
          { agent: "codex", dir: "nautilus-spiral", segs: [[620, 660]] },
          { agent: "claude", dir: "other-app", segs: [[720, 750]] },
        ],
      },
    });
    assert.deepEqual(
      rawMixed.aiProj,
      [
        { a: 600, b: 660, p: "nautilus-spiral" },
        { a: 720, b: 750, p: "other-app" },
      ],
      "merges overlapping claude + codex sessions by project (not by agent)",
    );

    const model = overview.buildOverviewModel([
      rawMixed,
      {
        date: "2026-12-02",
        has: true,
        segs: [],
        pts: [],
        ai: [[600, 620]],
        aiProj: [
          { a: 600, b: 620, p: "p2" },
          { a: 630, b: 650, p: "p3" },
          { a: 660, b: 680, p: "p4" },
          { a: 690, b: 710, p: "p5" },
          { a: 720, b: 740, p: "p6" },
          { a: 750, b: 770, p: "p7" },
          { a: 780, b: 795, p: "" },
        ],
      },
    ], cfg);

    const pal = overview.buildAiProjectPalette(model.days, 6);
    assert.equal(pal.top.length, 6);
    assert.equal(pal.top[0].key, "nautilus-spiral");
    assert.equal(pal.top[0].min, 60, "unions overlapping aiProj + aiTasks on same project");
    assert.equal(pal.top[0].token, "--naut-proj-0");
    assert.equal(pal.resolve("p7").key, overview.AI_PROJ_OTHER_KEY);
    assert.equal(pal.otherCount, 2, "8 named projects -> top 6 + 2 remaining (p6, p7)");
    assert.equal(pal.otherMin, 55, "folds rank>=6 (p6 20m + p7 20m) + untagged (15m)");
    assert.equal(pal.matches("nautilus-spiral", "nautilus-spiral"), true);
    assert.equal(pal.matches("other-app", "nautilus-spiral"), false);
    assert.equal(pal.matches("p7", overview.AI_PROJ_OTHER_KEY), true);

    const fHistAll = overview3d.computeFloorDensityHist(model.days, { filter: "ai" });
    const fHistFiltered = overview3d.computeFloorDensityHist(model.days, {
      filter: "ai",
      aiProjFilter: "other-app",
      aiProjPal: pal,
    });
    assert.equal(fHistAll.hist[20], 2);
    assert.equal(fHistFiltered.hist[20], 0);
    assert.equal(fHistFiltered.hist[24], 1);
  }

  // 14. 2.5D Cycle Spiral geometry & relief mesh (week fine mode & month coarse mode).
  {
    const [sx0, sy0] = cycle25d.cycleSpiralXY(0, 0);
    assert.ok(Math.abs(sx0) < 1e-6 && Math.abs(sy0 + cycle25d.CYCLE_25D_R0) < 1e-6);
    const [sx1, sy1] = cycle25d.cycleSpiralXY(1, 0);
    assert.ok(Math.abs(sx1) < 1e-6 && Math.abs(sy1 + cycle25d.CYCLE_25D_R1) < 1e-6);

    const cycDays = [
      {
        i: 0, date: "2026-12-01", wd: 1, has: true, vol: 200, humanMin: 180, aiMin: 80, doneN: 2, mainDone: 1, mainTotal: 1, first: 540, last: 1200,
        segs: [
          { a: 540, b: 660, k: "main", l: "核心推进" },
          { a: 1260, b: 1320, k: "game", l: "游戏休息" },
        ],
        pts: [{ t: 660, k: "mainDone", l: "核心推进" }],
        ai: [[560, 640]],
        aiProj: [{ a: 560, b: 640, p: "nautilus-spiral" }],
        aiTasks: [{ a: 600, b: 640, l: "Agent fix", p: "nautilus-spiral" }],
        aiPts: [{ t: 640, p: "nautilus-spiral" }],
      },
      {
        i: 1, date: "2026-12-03", wd: 3, has: true, vol: 90, humanMin: 90, aiMin: 0, doneN: 1, mainDone: 0, mainTotal: 0, first: 600, last: 690,
        segs: [{ a: 600, b: 690, k: "plan", l: "例行迭代" }],
        pts: [{ t: 690, k: "done", l: "例行迭代" }],
        ai: [], aiProj: [], aiTasks: [], aiPts: [],
      },
      {
        i: 2, date: "2026-12-04", wd: 4, has: true, vol: 0, humanMin: 0, aiMin: 60, doneN: 0, mainDone: 0, mainTotal: 0, first: null, last: null,
        segs: [], pts: [],
        ai: [[720, 780]], aiProj: [{ a: 720, b: 780, p: "nautilus-spiral" }], aiTasks: [], aiPts: [],
      },
    ];
    const cycIdxMap = new Map(cycDays.map((d) => [d.date, d.i]));
    const palCyc = overview.buildAiProjectPalette(cycDays);

    const weekPeriod = overview.computeCyclePeriod(cycDays, cycIdxMap, 0, "week");
    const weekMesh = cycle25d.buildCycleReliefMesh(weekPeriod, {
      filter: "all",
      showAi: true,
      aiProjPal: palCyc,
      focusDayIdx: 0,
      angle: "iso",
      formatTickLabel: (sl) => ({ text: String(sl.dom), size: "md", weekend: sl.wd >= 5, f: (sl.k + 0.5) / weekPeriod.len }),
    });
    assert.equal(weekMesh.kind, "cycle");
    assert.equal(weekMesh.cycle, "week");
    assert.ok(weekMesh.runs.some((r) => r.colorKey === "main" && r.zTop.some((z) => z > 0)), "week human span extruded");
    const weekAiStacked = weekMesh.runs.find((r) => r.colorKey === "ai" && r.dayIdx === 0);
    assert.ok(weekAiStacked && weekAiStacked.zBot.some((zb, idx) => zb > 0 && weekAiStacked.zTop[idx] >= zb), "week AI stacks atop overlapping human load");
    const weekAiOnly = weekMesh.runs.find((r) => r.colorKey === "ai" && r.dayIdx === 2);
    assert.ok(weekAiOnly && weekAiOnly.zBot.every((zb) => zb === 0) && weekAiOnly.zTop.some((zt) => zt > 0), "week AI-only span rises from ground");
    assert.ok(weekMesh.flatRibbons.some((rb) => rb.isGame === true), "week game span stays flat");
    assert.ok(weekMesh.missingRibbons.length >= 1, "unrecorded week slots create missing hatches");
    assert.deepEqual(weekMesh.ruler.ticks.map((t0) => t0.label), ["1×", "2×", "3×"]);
    assert.equal(weekMesh.knobs.length, 2);

    const monthPeriod = overview.computeCyclePeriod(cycDays, cycIdxMap, 0, "month");
    const monthMesh = cycle25d.buildCycleReliefMesh(monthPeriod, {
      filter: "all",
      showAi: true,
      focusDayIdx: 0,
      angle: "high",
      formatTickLabel: (sl) => ({ text: String(sl.dom), size: "sm", weekend: sl.wd >= 5, f: (sl.k + 0.5) / monthPeriod.len }),
      formatRulerVal: (v) => `${Math.round(v)}m`,
    });
    assert.equal(monthMesh.kind, "cycle");
    assert.equal(monthMesh.cycle, "month");
    const mHuman0 = monthMesh.runs.find((r) => r.colorKey === "plan" && r.dayIdx === 0);
    const mAi0 = monthMesh.runs.find((r) => r.colorKey === "ai" && r.dayIdx === 0);
    const mAiOnly = monthMesh.runs.find((r) => r.colorKey === "ai" && r.dayIdx === 2);
    assert.ok(mHuman0 && mHuman0.zBot[0] === 0 && mHuman0.zTop[0] > 0);
    assert.ok(monthMesh.runs.every((r) => r.ox instanceof Float64Array && r.oy instanceof Float64Array && r.ix instanceof Float64Array && r.iy instanceof Float64Array && r.zBot instanceof Float64Array && r.ox.length === r.m + 1), "every coarse run has ox/oy/ix/iy/zBot Float64Arrays");
    assert.ok(mAi0 && Math.abs(mAi0.zBot[0] - mHuman0.zTop[0]) < 1e-6 && mAi0.zTop[0] > mAi0.zBot[0], "month stacks AI right on top of human layer");
    assert.ok(mAiOnly && mAiOnly.zBot[0] === 0 && mAiOnly.zTop[0] > 0, "month AI-only day rises from ground");
    assert.ok(monthMesh.dots.some((dt) => dt.colorKey === "main" && dt.dayIdx === 0), "month mainDone dot elevated");
    assert.equal(monthMesh.ruler.mode, "volume");
    assert.equal(monthMesh.ruler.ticks.length, 3);
    assert.ok(monthMesh.ruler.ticks[2].baseZ >= monthMesh.ruler.ticks[0].baseZ);

    const day0Slot = weekPeriod.slots.find((sl) => sl.d?.i === 0);
    const [cycGx, cycGy] = cycle25d.cycleSpiralXY((day0Slot.k + 0.5) / weekPeriod.len, 0);
    assert.equal(cycle25d.pickCycleGround(cycGx, cycGy, weekMesh)?.dayIdx, 0);
    assert.equal(cycle25d.pickCycleGround(0, 0, weekMesh), null);
  }

  // 22. Streamgraph cache v9 extraction, model name normalization, 4 facets, 3 baselines, and hit-testing
  {
    assert.equal(overview.OVERVIEW_CACHE_VERSION, 9);
    const r0 = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      has: true,
      content: "- DONE 09:00-10:00 [#A] 主线开发\n- DONE 10:30-11:30 计划工作 1h\n",
      cfg,
      aiDay: {
        sessions: 2,
        wall: 120,
        segs: [[600, 720]],
        models: { "claude-opus-5-5": 1200000, "gpt-6.2-sol": 45000, "zero-tok": 0 },
        by: { claude: { wall: 90 }, codex: { wall: 30 }, empty: { wall: 0 } },
        list: [{ dir: "/tmp/alpha", segs: [[600, 690]] }, { dir: "/tmp/beta", segs: [[690, 720]] }],
      },
    });
    assert.deepEqual(r0.aiModels, { "claude-opus-5-5": 1200000, "gpt-6.2-sol": 45000 });
    assert.deepEqual(r0.aiAgents, { claude: 90, codex: 30 });

    const r1 = overview.extractOverviewDay({
      dateStr: "2026-12-02",
      dayKey: "2026-12-02",
      has: true,
      content: "- DONE 13:00-14:00 日常整理 1h\n",
      cfg,
      aiDay: {
        sessions: 1,
        wall: 80,
        segs: [[780, 860]],
        models: { antigravity: 950000, "deepseek-v4-flash": 30000 },
        by: { antigravity: { wall: 60 }, dsh: { wall: 20 } },
        list: [{ dir: "/tmp/beta", segs: [[780, 860]] }],
      },
    });
    const m = overview.buildOverviewModel([r0, r1], cfg);
    assert.equal(overviewStream.chooseDefaultStreamFacet(m.days), "projects");
    assert.equal(Object.isFrozen(overviewStream.STREAM_SKINS), true);
    assert.equal(Object.isFrozen(overviewStream.STREAM_FACETS), true);
    assert.equal(Object.isFrozen(overviewStream.STREAM_BASELINES), true);
    assert.equal(Object.isFrozen(overviewStream.STREAM_GALAXY_PALETTE), true);
    assert.equal(overviewStream.normalizeStreamModelName("claude/claude-opus-5-5"), "Opus 5.5");
    assert.equal(overviewStream.normalizeStreamModelName("claude-3-5-sonnet-20241022"), "Sonnet 3.5");
    assert.equal(overviewStream.normalizeStreamModelName("gpt-6.2-sol"), "GPT-6.2 Sol");
    assert.equal(overviewStream.normalizeStreamModelName("openai/o3-mini"), "o3 Mini");
    assert.equal(overviewStream.normalizeStreamModelName("gemini-3-flash"), "Gemini 3 Flash");
    assert.equal(overviewStream.normalizeStreamModelName("qwen/qwen3-coder"), "Qwen 3 Coder");
    assert.equal(overviewStream.normalizeStreamModelName("zhipu/glm-5.3"), "GLM-5.3");
    assert.equal(overviewStream.normalizeStreamModelName("moonshot/kimi-k3"), "Kimi K3");
    assert.equal(overviewStream.normalizeStreamModelName("xai/grok-4.7"), "Grok 4.7");
    assert.equal(overviewStream.normalizeStreamModelName("deepseek-v4-flash"), "DeepSeek V4");
    assert.equal(overviewStream.normalizeStreamModelName("deepseek-flash"), "DeepSeek Flash");
    assert.equal(overviewStream.normalizeStreamModelName("deepseek-r1"), "DeepSeek R1");
    assert.equal(overviewStream.normalizeStreamModelName("deepseek-reasoner"), "DeepSeek Reasoner");
    assert.equal(overviewStream.normalizeStreamModelName("antigravity"), "Antigravity");

    for (const facet of overviewStream.STREAM_FACETS) {
      for (const baseline of overviewStream.STREAM_BASELINES) {
        const geom = overviewStream.buildStreamGeometry({
          days: m.days,
          facet,
          baseline,
          smooth: 3,
          width: 720,
          height: 340,
        });
        assert.ok(geom.layers.length >= 2, `facet=${facet} baseline=${baseline} has layers`);
        assert.ok(geom.samples >= 96);
        for (const L of geom.layers) {
          for (let xi = 0; xi < geom.samples; xi++) {
            assert.ok(Number.isFinite(L.y0[xi]) && Number.isFinite(L.y1[xi]) && L.y0[xi] >= L.y1[xi] - 1e-6);
          }
        }
        if (baseline === "wiggle") {
          assert.equal(overviewStream.dayIndexFromStreamX(geom, geom.padL), 0);
          assert.equal(overviewStream.dayIndexFromStreamX(geom, geom.padL + geom.plotW), 1);
          const midLayer = geom.layers[0];
          const midXi = Math.floor(geom.samples / 2);
          const hitKey = overviewStream.seriesKeyAtStreamPoint(
            geom,
            geom.xs[midXi],
            0.5 * (midLayer.y0[midXi] + midLayer.y1[midXi]),
          );
          assert.equal(hitKey, midLayer.key);
        }
      }
    }

    // 0-day, 1-day, and empty-AI fallback edges
    const emptyGeom = overviewStream.buildStreamGeometry({ days: [], facet: "projects", width: 600, height: 300 });
    assert.equal(emptyGeom.layers.length, 0);
    assert.equal(overviewStream.dayIndexFromStreamX(emptyGeom, 100), -1);

    const singleGeom = overviewStream.buildStreamGeometry({ days: [m.days[0]], facet: "models", width: 600, height: 300 });
    assert.ok(singleGeom.layers.length >= 1 && singleGeom.samples >= 96);
    assert.equal(overviewStream.dayIndexFromStreamX(singleGeom, 300), 0);

    const noAiRaw = overview.extractOverviewDay({
      dateStr: "2026-12-03",
      dayKey: "2026-12-03",
      has: true,
      content: "- DONE 09:00-10:00 独立工作\n",
      cfg,
    });
    const noAiModel = overview.buildOverviewModel([noAiRaw], cfg);
    assert.equal(overviewStream.chooseDefaultStreamFacet(noAiModel.days), "energy");

    // aiTasks fallback & zero-value ignore in chooseDefaultStreamFacet
    assert.equal(overviewStream.chooseDefaultStreamFacet([{
      aiProj: [],
      aiTasks: [{ a: 600, b: 660, p: "card-walk" }],
      aiModels: {},
      aiAgents: {},
    }]), "projects");
    assert.equal(overviewStream.chooseDefaultStreamFacet([{
      aiProj: [],
      aiTasks: [],
      aiModels: { "opus-4": 0 },
      aiAgents: { claude: 0 },
    }]), "energy");

    // Multi-peak label placement places labels on both identical-center ribbons using alternate peaks
    const twoPeakDays = Array.from({ length: 15 }, (_, idx) => ({
      i: idx,
      date: `2026-12-${String(idx + 1).padStart(2, "0")}`,
      wd: (idx + 2) % 7,
      has: true,
      aiModels: {
        "claude-opus-5": idx === 7 ? 1000 : idx === 2 ? 700 : 120,
        "gemini-3-flash": idx === 7 ? 1000 : idx === 12 ? 700 : 120,
      },
    }));
    const multiPeakGeom = overviewStream.buildStreamGeometry({
      days: twoPeakDays,
      facet: "models",
      baseline: "wiggle",
      smooth: 2,
      width: 720,
      height: 340,
    });
    assert.equal(multiPeakGeom.labels.length, 2, "multi-peak fallback places labels for both bands peaking at center");
  }

  // 23. Cross-midnight Deck clock projection in extractOverviewDay projects raw segments before replacing DONE task clock
  {
    const lateCfg = { ...cfg, dayStart: 8, dayEnd: 32, dayCutoff: 8 };
    const blockId = "codex-late-012345abcd";
    const ovLate = overview.extractOverviewDay({
      dateStr: "2026-12-04",
      dayKey: "2026-12-04",
      has: true,
      content: `- DONE 🤖 Late session ^${blockId}\n  - ⏱ 01:00–03:00 · 共 2h · Codex <!-- ad-clock:abcdef01 -->\n`,
      cfg: lateCfg,
      aiDay: {
        _fromDeck: true,
        wall: 15,
        sessions: 1,
        segs: [[120, 135]],
        deckBlockKeys: { "sid-late": blockId },
        list: [{ sid: "sid-late", agent: "codex", dir: "/tmp/proj", segs: [[120, 135]], out: 1000, fresh: 200 }],
      },
    });
    const aiSeg = ovLate.segs.find((s) => s.k === "ai");
    assert.deepEqual([aiSeg?.a, aiSeg?.b], [1560, 1575], "unprojected Deck [120,135] projects to [1560,1575] under dayStart=8,dayEnd=32,dayCutoff=8");
    assert.equal(ovLate.pts[0]?.t, 1575, "DONE point uses projected end minute 1575");

    const ovNoCut = overview.extractOverviewDay({
      dateStr: "2026-12-14",
      dayKey: "2026-12-14",
      has: true,
      content: `- DONE 🤖 Morning session ^${blockId}\n  - ⏱ 00:05–01:25 · 共 1h20m · Codex <!-- ad-clock:abcdef01 -->\n`,
      cfg: { ...cfg, dayStart: 9, dayEnd: 26, dayCutoff: 0 },
      aiDay: {
        _fromDeck: true,
        wall: 80,
        sessions: 1,
        segs: [[5, 85]],
        deckBlockKeys: { "sid-late": blockId },
        list: [{ sid: "sid-late", agent: "codex", dir: "/tmp/proj", segs: [[5, 85]], out: 1000, fresh: 200 }],
      },
    });
    const aiSegNoCut = ovNoCut.segs.find((s) => s.k === "ai");
    assert.deepEqual([aiSegNoCut?.a, aiSegNoCut?.b], [5, 85], "dayCutoff=0 keeps 00:05-01:25 in morning");
    assert.equal(ovNoCut.pts[0]?.t, 85, "DONE point stays at morning minute 85");

    const ovSplit = overview.extractOverviewDay({
      dateStr: "2026-12-05",
      dayKey: "2026-12-05",
      has: true,
      content: "",
      cfg: { ...cfg, dayStart: 8, dayEnd: 28, dayCutoff: 4 },
      aiDay: {
        wall: 30,
        sessions: 1,
        segs: [[230, 260]],
        list: [{ sid: "s-split", dir: "/tmp/proj", segs: [[230, 260]] }],
      },
    });
    assert.deepEqual(ovSplit.ai, [[240, 260], [1670, 1680]], "extractOverviewDay splits AI segment across dayCutoff=4");

    const ovInv = overview.extractOverviewDay({
      dateStr: "2026-12-06",
      dayKey: "2026-12-06",
      has: true,
      content: "- DONE 02:30-03:00 深夜任务\n",
      cfg: { ...cfg, dayStart: 2, dayEnd: 28, dayCutoff: 4 },
      aiDay: {
        wall: 30,
        sessions: 1,
        segs: [[150, 180]],
        list: [{ sid: "s-inv", dir: "/tmp/proj", segs: [[150, 180]] }],
      },
    });
    assert.deepEqual(ovInv.ai, [[1590, 1620]], "dayCutoff=4 > dayStart=2 still wraps 02:30-03:00 AI to [1590, 1620]");
    assert.deepEqual([ovInv.segs[0]?.a, ovInv.segs[0]?.b], [1590, 1620]);
  }

  // 24. Shared timeline supports compact height (68px), full height (114px), and edge resize handles.
  {
    const makeSvgDoc = () => {
      const doc = {
        createElementNS: (_ns, tag) => {
          const el = makeMockEl(tag);
          el.ownerDocument = doc;
          el.clientWidth = 640;
          el.replaceChildren = () => { el.children = []; };
          return el;
        },
        createElement: (tag) => {
          const el = makeMockEl(tag);
          el.ownerDocument = doc;
          return el;
        },
        createTextNode: (txt) => ({ nodeType: 3, text: String(txt ?? ""), textContent: String(txt ?? "") }),
      };
      return doc;
    };
    const svgDoc = makeSvgDoc();
    const host = svgDoc.createElement("div");
    const boxFull = timelineUi.mountTimelineBox(host, { doc: svgDoc, compact: false });
    const boxCompact = timelineUi.mountTimelineBox(host, { doc: svgDoc, compact: true });
    assert.equal(boxFull.wrap.hasClass("is-compact"), false);
    assert.ok(boxFull.ghost, "full timeline mounts ghost watermark");
    assert.equal(boxCompact.wrap.hasClass("is-compact"), true);
    assert.equal(boxCompact.ghost, null, "compact timeline omits ghost watermark");

    const tlDays = Array.from({ length: 14 }, (_, idx) => ({
      i: idx,
      date: `2026-12-${String(idx + 1).padStart(2, "0")}`,
      wd: idx % 7,
      has: true,
      vol: 60,
      aiMin: 30,
      mainDone: 1,
      cover: "seg",
    }));
    const tlState = {
      model: { days: tlDays, dayIdxMap: new Map(tlDays.map((d, i) => [d.date, i])) },
      meta: {},
      focus: 13,
      end: 13,
      N: 7,
    };
    timelineUi.renderTimeline(boxFull.svg, tlState, boxFull);
    assert.equal(boxFull.svg.attrs.viewBox, "0 0 640 114");
    assert.equal(boxFull.svg.children.filter((c) => c.attrs?.class === "naut-ov-tl-edge-hit").length, 2);

    timelineUi.renderTimeline(boxCompact.svg, tlState, boxCompact, { compact: true });
    assert.equal(boxCompact.svg.attrs.viewBox, "0 0 640 74");
    assert.equal(boxCompact.svg.children.filter((c) => c.attrs?.class === "naut-ov-tl-edge-hit").length, 2);
  }

  // 25. Strict Agent Deck visible-project alignment across extractOverviewDay, buildOverviewModel, palette, and streamgraph
  {
    const deckReg = deckProjMod.extractDeckProjectRegistry({
      projectFolders: {
        "Spiral Core": "/Users/dev/nautilus-spiral",
      },
      ui: {
        sidebarProjects: {
          details: {
            "path:/private/tmp/ad-qa-sandbox": { hidden: "ad-qa-sandbox" },
          },
        },
      },
    });

    const alignedRaw = overview.extractOverviewDay({
      dateStr: "2026-12-08",
      dayKey: "2026-12-08",
      has: true,
      content: [
        "- DONE 🤖 「nautilus-spiral」->「修对齐」",
        "  - ⏱ 10:00–10:30",
        "- DONE 🤖 「stray-dir」->「杂散测试」",
        "  - ⏱ 11:00–11:20",
        "- DONE 🤖 「ad-qa-sandbox」->「隐藏测试」",
        "  - ⏱ 12:00–12:25",
      ].join("\n"),
      cfg,
      aiDay: {
        segs: [[600, 640], [660, 690], [720, 745]],
        sessions: 3,
        list: [
          { sid: "s1", cwd: "/Users/dev/.cursor/worktrees/nautilus-spiral/feat", dir: "feat", segs: [[600, 640]] },
          { sid: "s2", cwd: "/Users/dev/unregistered-repo", dir: "unregistered-repo", segs: [[660, 690]] },
          { sid: "s3", cwd: "/private/tmp/ad-qa-sandbox/nested", dir: "nested", segs: [[720, 745]] },
        ],
      },
      projectRegistry: deckReg,
    });
    assert.deepEqual(alignedRaw.aiProj, [
      { a: 600, b: 640, p: "Spiral Core" },
      { a: 660, b: 690, p: "" },
    ], "worktree resolves to canonical project, unregistered folds to '', hidden excluded");

    const alignedModel = overview.buildOverviewModel([alignedRaw], cfg);
    const d0 = alignedModel.days[0];
    assert.equal(d0.aiProjCount, 1, "only registered visible projects count toward aiProjCount");
    assert.equal(d0.aiTasks.find((s) => s.l.includes("nautilus-spiral"))?.p, "Spiral Core");
    assert.equal(d0.aiTasks.find((s) => s.l.includes("stray-dir"))?.p, "", "buildOverviewModel never re-extracts raw name over resolved p:''");
    assert.equal(d0.aiTasks.find((s) => s.l.includes("ad-qa-sandbox"))?.pHidden, true);
    assert.equal(d0.aiPts.find((p) => p.l.includes("ad-qa-sandbox"))?.pHidden, true);

    const pal = overview.buildAiProjectPalette(alignedModel.days, 6);
    assert.deepEqual(pal.top.map((x) => [x.key, x.min]), [["Spiral Core", 40]]);
    assert.equal(pal.otherMin, 30, "unregistered session (660-690) and stray aiTask (660-680) union to 30m in Other; hidden task excluded");

    const streamProj = overviewStream.extractStreamSeries(alignedModel.days, "projects");
    assert.deepEqual(
      streamProj.series.map((s) => [s.key, s.total]),
      [["Spiral Core", 40], [overview.AI_PROJ_OTHER_KEY, 30]],
      "streamgraph matches visible projects + Other bucket without stray or hidden ribbons",
    );

    const allHiddenRaw = overview.extractOverviewDay({
      dateStr: "2026-12-09",
      dayKey: "2026-12-09",
      has: true,
      content: "- DONE 🤖 「ad-qa-sandbox」->「隐藏测试」\n  - ⏱ 12:00–12:25\n",
      cfg,
      aiDay: {
        segs: [[720, 745]],
        sessions: 1,
        list: [{ sid: "sh", cwd: "/private/tmp/ad-qa-sandbox/nested", dir: "nested", segs: [[720, 745]] }],
      },
      projectRegistry: deckReg,
    });
    assert.deepEqual(allHiddenRaw.aiProj, [], "all-hidden day preserves empty aiProj instead of resurrecting ai[]");
    const allHiddenModel = overview.buildOverviewModel([allHiddenRaw], cfg);
    assert.equal(overview.buildAiProjectPalette(allHiddenModel.days).totalMin, 0);
    assert.equal(overviewStream.extractStreamSeries(allHiddenModel.days, "projects").totalSum, 0);
    assert.equal(overviewStream.chooseDefaultStreamFacet(allHiddenModel.days), "energy");

    const strayOnlyRaw = overview.extractOverviewDay({
      dateStr: "2026-12-10",
      dayKey: "2026-12-10",
      has: true,
      content: "- DONE 🤖 「stray-dir」->「杂散测试」\n  - ⏱ 11:00–11:20\n",
      cfg,
      aiDay: { segs: [], sessions: 0, list: [] },
      projectRegistry: deckReg,
    });
    const strayOnlyModel = overview.buildOverviewModel([strayOnlyRaw], cfg);
    assert.equal(overviewStream.chooseDefaultStreamFacet(strayOnlyModel.days), "energy", "unregistered aiTask alone does not select projects facet");

    const standaloneRaw = overview.extractOverviewDay({
      dateStr: "2026-12-11",
      dayKey: "2026-12-11",
      has: true,
      content: "- DONE 🤖 「stray-dir」->「本地任务」\n  - ⏱ 11:00–11:20\n",
      cfg,
      aiDay: {
        segs: [[600, 620]],
        sessions: 1,
        list: [{ sid: "sl", cwd: "/Users/dev/standalone-repo", dir: "standalone-repo", segs: [[600, 620]] }],
      },
      projectRegistry: null,
    });
    assert.deepEqual(standaloneRaw.aiProj, [{ a: 600, b: 620, p: "standalone-repo" }], "standalone mode without Agent Deck preserves raw dir");
    const standaloneModel = overview.buildOverviewModel([standaloneRaw], cfg);
    assert.equal(standaloneModel.days[0].aiTasks[0].p, "stray-dir");
  }

  // 24. Feature 1: Live Search-as-Distribution (zero-lookbehind query parser, 400d mask, readout, Streamgraph keys & toolbar)
  {
    assert.deepEqual(searchQueryMod.extractLabelTags("修复 #复盘 和 (#dev/core) 忽略 a#b #BUG"), ["复盘", "dev/core", "bug"]);
    const emptyQ = searchQueryMod.parseOverviewSearchQuery("   ");
    assert.equal(emptyQ.active, false);
    assert.deepEqual(emptyQ.terms, []);

    const q = searchQueryMod.parseOverviewSearchQuery('#复盘 proj:"Spiral Core" @codex title:"代码 审查" extra');
    assert.equal(q.active, true);
    assert.deepEqual(
      q.terms.map((t) => [t.field, t.value]),
      [
        ["tag", "复盘"],
        ["project", "spiral core"],
        ["agent", "codex"],
        ["title", "代码 审查"],
        ["any", "extra"],
      ],
    );

    const d0Raw = overview.extractOverviewDay({
      dateStr: "2026-12-01",
      dayKey: "2026-12-01",
      has: true,
      content: [
        "- **09:00** 晨间记录",
        "- DONE 10:00-11:00 [#A] 架构评审 #复盘",
        "- DONE 14:00 随手完成 #复盘",
        "- TODO 后续优化 #backlog",
      ].join("\n"),
      cfg,
      pomoDone: [{ minutes: 25 }, { minutes: 25 }],
      pomoInterrupted: [{ elapsed: 5 }],
      aiDay: {
        sessions: 2,
        wall: 90,
        segs: [[600, 690]],
        by: { claude: { wall: 60 }, codex: { wall: 30 } },
        models: { "claude-opus-4-5": 100000 },
        list: [
          { sid: "s1", agent: "claude", title: "Fix parser", dir: "Alpha", segs: [[600, 660]] },
          { sid: "s2", agent: "codex", title: "Add unit tests", dir: "Alpha", segs: [[660, 690]] },
        ],
      },
    });
    assert.equal(d0Raw.logN, 1, "extractOverviewDay counts kind === 'log' entries");
    assert.equal(d0Raw.pomoN, 3, "extractOverviewDay sums completed + interrupted pomodoros");
    assert.equal(d0Raw.aiSegs.length, 2, "extractOverviewDay preserves per-(proj, agent, title) aiSegs");

    // Pre-v9 legacy raw day lacking aiSegs / logN / pomoN falls back gracefully
    const legacyV8Day = {
      date: "2026-12-08",
      dayKey: "2026-12-08",
      has: true,
      segs: [{ a: 600, b: 630, k: "plan", l: "周会 #复盘" }],
      pts: [],
      ai: [[660, 720]],
      aiProj: [{ a: 660, b: 720, p: "Beta" }],
      aiSessions: 1,
      aiModels: { "gpt-5": 50000 },
      aiAgents: { codex: 60 },
      mainTotal: 0,
      mainDone: 0,
      main: [],
      open: [],
      est: [],
    };
    const searchModel = overview.buildOverviewModel([d0Raw, legacyV8Day], cfg);
    assert.equal(searchModel.days[1].logN, 0);
    assert.equal(searchModel.days[1].pomoN, 0);
    assert.deepEqual(searchModel.days[1].aiSegs, []);

    // Tag search spans both days, counts unioned seg + 15m point-only, and computes ISO peakWeek
    const tagRes = searchDistMod.evaluateOverviewSearch(searchModel.days, "#复盘", { rangeStart: 0, rangeEnd: 1 });
    assert.equal(tagRes.active, true);
    assert.deepEqual([...tagRes.dayMatchedMask], [1, 1]);
    assert.equal(tagRes.matchedDays, 2);
    assert.equal(tagRes.totalMatchedMin, 60 + 15 + 30);
    assert.equal(tagRes.peakWeek?.weekKey, "2026-W49");
    assert.equal(tagRes.peakWeek?.label, "W49");
    assert.equal(searchDistMod.getDaySearchMatch(tagRes, 0)?.segMask[0], 1);
    assert.equal(searchDistMod.getDaySearchMatch(tagRes, 0)?.ptMask[1], 1);

    // Per-agent search via aiSegs attributes strictly Codex's 30m (not Claude's 60m) on day 0, plus v8 fallback on day 1
    const codexRes = searchDistMod.evaluateOverviewSearch(searchModel.days, "agent:codex", { rangeStart: 0, rangeEnd: 1 });
    assert.equal(codexRes.matchedDays, 2);
    assert.equal(searchDistMod.getDaySearchMatch(codexRes, 0)?.matchedMin, 30);
    assert.equal(searchDistMod.getDaySearchMatch(codexRes, 1)?.matchedMin, 60);

    // Streamgraph resolveStreamMatchedKeys across projects, agents, models, energy
    const projSeries = overviewStream.extractStreamSeries(searchModel.days, "projects").series;
    const projMatch = searchDistMod.resolveStreamMatchedKeys(codexRes, "projects", projSeries, searchModel.days);
    assert.equal(projMatch.matchedKeys.has("Alpha"), true);
    assert.equal(projMatch.matchedKeys.has("Beta"), true);
    assert.deepEqual([...projMatch.matchedDayMask], [1, 1]);

    const agentSeries = overviewStream.extractStreamSeries(searchModel.days, "agents").series;
    const agentMatch = searchDistMod.resolveStreamMatchedKeys(codexRes, "agents", agentSeries, searchModel.days);
    assert.equal(agentMatch.matchedKeys.has("codex"), true);
    assert.equal(agentMatch.matchedKeys.has("claude"), false);

    const modelRes = searchDistMod.evaluateOverviewSearch(searchModel.days, "opus", { rangeStart: 0, rangeEnd: 1 });
    const modelSeries = overviewStream.extractStreamSeries(searchModel.days, "models").series;
    const modelMatch = searchDistMod.resolveStreamMatchedKeys(modelRes, "models", modelSeries, searchModel.days);
    assert.equal(modelMatch.matchedKeys.has("Opus 4.5"), true);
    assert.equal(modelMatch.matchedKeys.has("GPT-5"), false);

    const energySeries = overviewStream.extractStreamSeries(searchModel.days, "energy").series;
    const energyMatch = searchDistMod.resolveStreamMatchedKeys(tagRes, "energy", energySeries, searchModel.days);
    assert.equal(energyMatch.matchedKeys.has("main"), true);
    assert.equal(energyMatch.matchedKeys.has("plan"), true);
    assert.equal(energyMatch.matchedKeys.has("ai"), false);

    // Zero-match readout + search toolbar debouncing & Escape clearing
    const zeroRes = searchDistMod.evaluateOverviewSearch(searchModel.days, "nonexistent_token_xyz");
    assert.equal(zeroRes.matchedDays, 0);

    const makeToolbarEl = (tag = "div", opts = {}) => {
      const el = makeMockEl(tag, opts);
      const listeners = new Map();
      el.addEventListener = (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      };
      el.dispatch = (type, ev = {}) => {
        for (const fn of listeners.get(type) || []) fn({ preventDefault() {}, stopPropagation() {}, ...ev });
      };
      el.blur = () => { el._blurred = true; };
      el.focus = () => { el._focused = true; };
      el.createDiv = (o = {}) => el.createEl("div", o);
      el.createSpan = (o = {}) => el.createEl("span", o);
      el.createEl = (t, o = {}) => {
        const c = makeToolbarEl(t, o);
        el.children.push(c);
        return c;
      };
      return el;
    };
    const barHost = makeToolbarEl("div");
    const tbState = { searchQuery: "" };
    const ac = new AbortController();
    let fastCalls = 0;
    let meshCalls = 0;
    const tb = searchToolbarUi.mountOverviewSearchToolbar({
      parent: barHost,
      state: tbState,
      signal: ac.signal,
      debounceMs: 15,
      onFastUpdate: () => { fastCalls++; },
      onMeshUpdate: () => { meshCalls++; },
    });
    assert.equal(tb.field.hasClass("naut-ov-search-field"), true, "input + clear button live inside .naut-ov-search-field");
    assert.equal(tb.field.children.includes(tb.input), true);
    assert.equal(tb.field.children.includes(tb.clearBtn), true);
    assert.equal(tb.el.children.includes(tb.field), true);
    assert.equal(tb.el.children.includes(tb.readoutEl), true);
    tb.input.value = "#复盘";
    tb.input.dispatch("input");
    assert.equal(tbState.searchQuery, "#复盘");
    assert.equal(fastCalls, 1);
    assert.equal(meshCalls, 0, "2.5D mesh update is debounced");
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(meshCalls, 1, "debounced 2.5D mesh update fires after delay");
    tb.syncReadout(zeroRes);
    assert.equal(tb.readoutEl.textContent, "命中 0 天 · 0m");
    assert.equal(tb.readoutEl.classList.contains("is-zero"), true);
    tb.syncReadout(tagRes);
    assert.equal(tb.readoutEl.classList.contains("is-hidden"), false);
    assert.equal(tb.readoutEl.classList.contains("is-zero"), false);
    assert.match(tb.readoutEl.textContent, /命中 2 天.*W49/);
    tb.input.dispatch("keydown", { key: "Escape" });
    assert.equal(tbState.searchQuery, "");
    assert.equal(tb.input.value, "");
    assert.equal(meshCalls, 2, "Escape clear flushes mesh update immediately");
    tb.input.dispatch("keydown", { key: "Escape" });
    assert.equal(tb.input._blurred, true, "second Escape blurs empty search input");
    ac.abort();

    // Steady-state layout regression: mountOverviewPanel isolates search + readout in .naut-ov-querybar so .naut-ov-bar range controls never shift
    const makePanelEl = (tag = "div", opts = {}, ownerDocument = null) => {
      const el = makeMockEl(tag, opts);
      el.ownerDocument = ownerDocument;
      el.clientWidth = 960;
      el.clientHeight = 640;
      el.isConnected = true;
      el.dataset = {};
      el.value = "";
      const listeners = new Map();
      el.addEventListener = (type, fn) => {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      };
      el.removeEventListener = () => {};
      el.dispatch = (type, ev = {}) => {
        for (const fn of listeners.get(type) || []) fn({ preventDefault() {}, stopPropagation() {}, ...ev });
      };
      el.replaceChildren = () => { el.children = []; };
      el.remove = () => {};
      el.focus = () => {};
      el.blur = () => {};
      el.select = () => {};
      el.getContext = () => null;
      el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 960, height: 114 });
      el.querySelector = () => null;
      el.querySelectorAll = () => [];
      el.createDiv = (o = {}) => el.createEl("div", o);
      el.createSpan = (o = {}) => el.createEl("span", o);
      el.createEl = (t, o = {}) => {
        const c = makePanelEl(t, o, el.ownerDocument);
        el.children.push(c);
        return c;
      };
      return el;
    };
    const panelDoc = {
      defaultView: {
        devicePixelRatio: 1,
        requestAnimationFrame: (cb) => { cb(); return 1; },
        cancelAnimationFrame: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
        matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      },
      addEventListener: () => {},
      removeEventListener: () => {},
      createElement: (t) => makePanelEl(t, {}, panelDoc),
      createElementNS: (_ns, t) => makePanelEl(t, {}, panelDoc),
      createTextNode: (txt) => ({ nodeType: 3, text: String(txt ?? ""), textContent: String(txt ?? "") }),
    };
    panelDoc.body = makePanelEl("body", {}, panelDoc);
    const panelHost = makePanelEl("div", {}, panelDoc);
    const walkEls = (node, pred, out = []) => {
      if (!node || typeof node !== "object") return out;
      if (pred(node)) out.push(node);
      for (const ch of node.children || []) walkEls(ch, pred, out);
      return out;
    };
    const panelCtrl = panelUi.mountOverviewPanel(panelHost, {
      settings: cfg,
      today: () => ({ format: () => "2026-12-08" }),
      checkProScope: () => ({ allowed: true }),
      loadOverviewMeta: async () => ({}),
      loadOverview: async () => ({ model: searchModel, loadedDays: 2, totalDays: 2, done: true }),
    }, {
      initialView: "dial",
      initialModelRes: { model: searchModel, meta: {}, loadedDays: 2, totalDays: 2, loadingMore: false },
    });
    const ovRoot = panelHost.children.find((c) => c.hasClass?.("naut-ov-root"));
    const ovBar = ovRoot?.children.find((c) => c.hasClass?.("naut-ov-bar"));
    const ovQueryBar = ovRoot?.children.find((c) => c.hasClass?.("naut-ov-querybar"));
    const ovTlWrap = ovRoot?.children.find((c) => c.hasClass?.("naut-ov-tl-wrap"));
    assert.ok(ovBar && ovQueryBar && ovTlWrap, "mountOverviewPanel renders .naut-ov-bar, .naut-ov-querybar, and .naut-ov-tl-wrap");
    assert.ok(
      ovRoot.children.indexOf(ovBar) < ovRoot.children.indexOf(ovQueryBar)
        && ovRoot.children.indexOf(ovQueryBar) < ovRoot.children.indexOf(ovTlWrap),
      ".naut-ov-querybar sits directly between .naut-ov-bar and .naut-ov-tl-wrap",
    );
    assert.equal(walkEls(ovBar, (n) => n.hasClass?.("naut-ov-search") || n.hasClass?.("naut-ov-search-readout")).length, 0, "primary .naut-ov-bar excludes search box and dynamic readout");
    const barButtons = walkEls(ovBar, (n) => n.tag === "button").map((b) => b.textContent);
    assert.ok(barButtons.includes("7天") && barButtons.includes("30天") && barButtons.includes("自定义"), "range controls stay anchored inside .naut-ov-bar");
    const qInput = walkEls(ovQueryBar, (n) => n.hasClass?.("naut-ov-search-input"))[0];
    const qReadout = walkEls(ovQueryBar, (n) => n.hasClass?.("naut-ov-search-readout"))[0];
    const qRangeLbl = walkEls(ovQueryBar, (n) => n.hasClass?.("naut-ov-range-lbl"))[0];
    assert.ok(qInput && qReadout && qRangeLbl, ".naut-ov-querybar hosts search input, readout, and range label");
    assert.equal(qReadout.hasClass("is-hidden"), true, "search readout starts hidden");
    const barSnapshotBefore = ovBar.children.map((c) => c.cls);
    qInput.value = "#复盘";
    qInput.dispatch("input");
    assert.equal(qReadout.hasClass("is-hidden"), false, "typing activates readout inside .naut-ov-querybar");
    assert.match(qReadout.textContent, /命中 2 天.*W49/);
    assert.deepEqual(ovBar.children.map((c) => c.cls), barSnapshotBefore, ".naut-ov-bar remains untouched when readout activates");
    qInput.dispatch("keydown", { key: "Escape" });
    assert.equal(qReadout.hasClass("is-hidden"), true, "Escape hides readout again");
    assert.deepEqual(ovBar.children.map((c) => c.cls), barSnapshotBefore, ".naut-ov-bar remains untouched when readout clears");
    panelCtrl.destroy();

    const shellCss = fs.readFileSync(path.join(ROOT_DIR, "src/styles/views/overview-shell.css"), "utf8");
    assert.match(shellCss, /\.naut-ov-querybar\s*\{[^}]*display:\s*flex/, "overview-shell.css styles .naut-ov-querybar as flex row");
    assert.match(shellCss, /\.naut-ov-search-field\s*\{[^}]*position:\s*relative/, "overview-shell.css isolates search input + clear button in relative field");
    assert.match(shellCss, /\.naut-ov-search-field\s+button\.naut-ov-search-clear\s*\{[^}]*position:\s*absolute/, "clear button is absolutely positioned inside field without negative margin reflow");
    assert.equal(shellCss.includes("!important"), false, "overview-shell.css keeps zero !important");
  }

  // 25. Feature 2: Cycle Dual-Track invariants (CYCLE_INNER_TICK_CORRIDOR safety floor + 45d pomo preservation + 2.5D innerTicks)
  {
    const C = cycleDualTrackMod.CYCLE_INNER_TICK_CORRIDOR;
    assert.ok(C.maxOff > C.safetyFloorOff, "max inner tick offset (-27) stays strictly inside safety floor (-28)");
    assert.ok(C.safetyFloorOff > C.turn2LabelTopOff, "safety floor (-28) clears Turn 2 outer labels (-32)");
    assert.equal(cycleDualTrackMod.mergePreservedPomoCount(0, 4, false, false), 4, "preserves cached pomoN after 45d prune");
    assert.equal(cycleDualTrackMod.mergePreservedPomoCount(0, 4, true, false), 0, "respects live empty entry while still within 45d");
    assert.equal(cycleDualTrackMod.mergePreservedPomoCount(2, 4, true, true), 2, "today always uses live pomoN");
    assert.equal(cycleDualTrackMod.resolvePomoSnapshotKey(0, "3", false), "3", "pomo snapshot preserves key after prune");

    const fLow = cycleDualTrackMod.computeCycleDayEventFreq({ date: "2026-12-01", logN: 1, aiSessions: 0, pomoN: 0 }, null);
    const fMid = cycleDualTrackMod.computeCycleDayEventFreq({ date: "2026-12-02", logN: 2, aiSessions: 3, pomoN: 2 }, { notes: { "2026-12-02": "good" } });
    const fHigh = cycleDualTrackMod.computeCycleDayEventFreq({ date: "2026-12-03", logN: 20, aiSessions: 50, pomoN: 30 }, null);
    assert.equal(fMid.total, 8);
    assert.ok(fLow.logVal < fMid.logVal && fMid.logVal < fHigh.logVal, "event frequency logVal is strictly monotonic");

    for (const [cycle, len] of [["month", 31], ["quarter", 92], ["year", 366]]) {
      const slots = Array.from({ length: len }, (_, k) => ({
        k,
        dom: (k % 28) + 1,
        month: (Math.floor(k / 30) % 12) + 1,
        wd: k % 7,
        d: {
          i: k,
          date: `2026-${String((Math.floor(k / 30) % 12) + 1).padStart(2, "0")}-${String((k % 28) + 1).padStart(2, "0")}`,
          has: true,
          vol: 90,
          humanMin: 90,
          aiMin: 30,
          doneN: 1,
          mainDone: k % 5 === 0 ? 1 : 0,
          segs: [{ a: 540, b: 630, k: "plan", l: k === 0 ? "target" : "other" }],
          pts: [],
          ai: [],
          aiProj: [],
          aiTasks: [],
          aiPts: [],
          logN: k === 0 ? 5000 : (k % 3),
          aiSessions: k % 4,
          pomoN: k % 2,
        },
      }));
      const period = { cycle, len, slots, missingSpans: [], title: cycle, sub: "2026", startStr: "2026-01-01", endStr: "2026-12-31" };
      const dt2d = cycleDualTrackMod.buildCycleDualTrackTicks(period, { center: 320 });
      const dt25d = cycleDualTrackMod.buildCycleDualTrackTicks(period, { center: 0 });
      assert.ok(dt2d.ticks.length > 0 && dt2d.ticks.length === dt25d.ticks.length);

      const perSlotCount = new Map();
      for (const tk of dt25d.ticks) {
        assert.ok(Number.isFinite(tk.x1) && Number.isFinite(tk.y1) && Number.isFinite(tk.x2) && Number.isFinite(tk.y2));
        assert.equal(tk.off1, C.rimOff);
        assert.ok(tk.off2 >= C.maxOff && tk.off2 > C.safetyFloorOff, `${cycle}: tick off2=${tk.off2} violates safety corridor`);
        perSlotCount.set(tk.slotK, (perSlotCount.get(tk.slotK) || 0) + 1);
      }
      if (cycle === "month") {
        assert.ok([...perSlotCount.values()].some((c) => c >= 2), "month emits multi-channel micro-ticks when >1 channel active");
      } else {
        assert.ok([...perSlotCount.values()].every((c) => c <= 1), `${cycle} emits at most 1 tick per day to avoid aliasing`);
      }

      const sr = searchDistMod.evaluateOverviewSearch(slots.map((s) => s.d), "target", { cycleSlots: slots });
      const mesh = cycle25d.buildCycleReliefMesh(period, { showAi: true, searchResult: sr });
      assert.equal(mesh.innerTicks.length, dt25d.ticks.length);
      assert.ok(mesh.runs.some((r) => r.dayIdx === 0 && !r.dimmed), "matched day run is not dimmed");
      assert.ok(mesh.runs.some((r) => r.dayIdx > 0 && r.dimmed), "unmatched day run is dimmed");
      assert.ok(mesh.innerTicks.some((tk) => tk.dayIdx === 0 && !tk.dimmed));
      assert.ok(mesh.innerTicks.some((tk) => tk.dayIdx > 0 && tk.dimmed));
    }
  }

  // 26. Feature 3: Range Hysteresis math + Timeline pointer state machine (full Overview vs compact ReviewView)
  {
    assert.equal(hysteresisMod.computeHysteresisMargin(1), 0);
    assert.equal(hysteresisMod.computeHysteresisMargin(3), 0);
    assert.equal(hysteresisMod.computeHysteresisMargin(7), 1);
    assert.equal(hysteresisMod.computeHysteresisMargin(14), 2);
    assert.equal(hysteresisMod.computeHysteresisMargin(30), 5);
    assert.equal(hysteresisMod.computeHysteresisMargin(60), 9);
    assert.equal(hysteresisMod.computeHysteresisMargin(90), 14);
    for (let n = 1; n <= 400; n++) {
      assert.ok(2 * hysteresisMod.computeHysteresisMargin(n) < n, `deadband non-empty for N=${n}`);
    }

    // Deadband keeps [r0, end] anchored
    const stay = hysteresisMod.resolveHysteresisFocus({ nextFocus: 85, prevFocus: 84, end: 99, N: 30, totalDays: 120 });
    assert.deepEqual(stay, { focus: 85, r0: 70, end: 99, N: 30, rangeMoved: false });

    // Entering right cushion pushes gently by margin=5
    const pushR = hysteresisMod.resolveHysteresisFocus({ nextFocus: 96, prevFocus: 94, end: 99, N: 30, totalDays: 120 });
    assert.deepEqual(pushR, { focus: 96, r0: 72, end: 101, N: 30, rangeMoved: true });

    // Reversing left inside the new window does NOT snap back
    const revL = hysteresisMod.resolveHysteresisFocus({ nextFocus: 95, prevFocus: 96, end: 101, N: 30, totalDays: 120 });
    assert.deepEqual(revL, { focus: 95, r0: 72, end: 101, N: 30, rangeMoved: false });

    // Entering left cushion pushes left gently
    const pushL = hysteresisMod.resolveHysteresisFocus({ nextFocus: 74, prevFocus: 77, end: 101, N: 30, totalDays: 120 });
    assert.deepEqual(pushL, { focus: 74, r0: 69, end: 98, N: 30, rangeMoved: true });

    // Rigid window slide preserves N and focusOffset and clamps cleanly
    const slRight = hysteresisMod.slideWindowByDelta({ startR0: 70, N: 30, deltaDays: 10, focusOffset: 12, totalDays: 120 });
    assert.deepEqual(slRight, { a: 80, b: 109, focus: 92, N: 30 });
    const slClamp = hysteresisMod.slideWindowByDelta({ startR0: 70, N: 30, deltaDays: 999, focusOffset: 12, totalDays: 120 });
    assert.deepEqual(slClamp, { a: 90, b: 119, focus: 102, N: 30 });

    // Pointer controller: full Overview slide-win / click-inside / focus-thumb vs compact ReviewView
    const makeSvgStub = () => {
      const listeners = new Map();
      const cls = new Set();
      return {
        classList: {
          add: (...xs) => xs.forEach((x) => cls.add(x)),
          remove: (...xs) => xs.forEach((x) => cls.delete(x)),
          contains: (x) => cls.has(x),
        },
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 114 }),
        setPointerCapture() {},
        addEventListener(type, fn) {
          if (!listeners.has(type)) listeners.set(type, []);
          listeners.get(type).push(fn);
        },
        dispatch(type, ev = {}) {
          for (const fn of listeners.get(type) || []) fn({ button: 0, pointerId: 1, preventDefault() {}, ...ev });
        },
      };
    };
    const targetWith = (attrMap = {}) => ({
      dataset: attrMap,
      closest(sel) {
        if (sel === '[data-win-drag="body"]' && attrMap.winDrag === "body") return this;
        if (sel === "[data-focus-drag]" && attrMap.focusDrag) return this;
        if (sel === "[data-resize]" && attrMap.resize) return this;
        return null;
      },
    });
    const days100 = Array.from({ length: 100 }, (_, i) => ({ i, date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`, wd: i % 7, vol: 60, humanMin: 60, aiMin: 0, doneN: 1, has: true }));
    const tlState = { model: { days: days100 }, end: 79, N: 30, focus: 65 };
    const svgFull = makeSvgStub();
    const events = [];
    timelineUi.bindTimelineInteractions(svgFull, tlState, {
      onSlideWindow: (res, opts) => events.push(["slide", res.a, res.b, res.focus, opts.live]),
      onCommitWindow: (res) => events.push(["commitWin", res.a, res.b, res.focus]),
      onScrubFocus: (i, opts) => events.push(["scrub", i, opts.live]),
      onPickDay: (i, opts) => events.push(["pick", i, Boolean(opts?.live), Boolean(opts?.fromWindowClick)]),
      onCommitPick: (i) => events.push(["commitPick", i]),
      onResizeRange: (a, b) => events.push(["resize", a, b]),
      onCommitRange: (a, b) => events.push(["commitRange", a, b]),
    });

    // Drag window body by +10 days -> rigid slide preserving N=30 & focusOffset=15
    const winTarget = targetWith({ winDrag: "body" });
    svgFull.dispatch("pointerdown", { target: winTarget, clientX: 60, clientY: 40 });
    assert.equal(svgFull.classList.contains("is-sliding"), true);
    svgFull.dispatch("pointermove", { target: winTarget, clientX: 70, clientY: 40 });
    svgFull.dispatch("pointerup", { target: winTarget, clientX: 70, clientY: 40 });
    assert.equal(svgFull.classList.contains("is-sliding"), false);
    assert.deepEqual(events[0], ["slide", 60, 89, 75, true]);
    assert.deepEqual(events[1], ["commitWin", 60, 89, 75]);

    // Click inside window body without moving -> hysteresis pick only (no redundant commitPick)
    events.length = 0;
    svgFull.dispatch("pointerdown", { target: winTarget, clientX: 62, clientY: 40 });
    svgFull.dispatch("pointerup", { target: winTarget, clientX: 62, clientY: 40 });
    assert.deepEqual(events, [["pick", 62, false, true]]);

    // Drag focus thumb -> emits scrub-focus & commitPick
    events.length = 0;
    const focusTarget = targetWith({ focusDrag: "1" });
    svgFull.dispatch("pointerdown", { target: focusTarget, clientX: 65, clientY: 18 });
    svgFull.dispatch("pointermove", { target: focusTarget, clientX: 72, clientY: 18 });
    svgFull.dispatch("pointerup", { target: focusTarget, clientX: 72, clientY: 18 });
    assert.deepEqual(events, [["scrub", 65, true], ["scrub", 72, true], ["commitPick", 72]]);

    // Compact ReviewView (no onSlideWindow/onScrubFocus) keeps original slide/commitPick behavior
    const svgCompact = makeSvgStub();
    const compactEvs = [];
    timelineUi.bindTimelineInteractions(svgCompact, tlState, {
      onPickDay: (i, opts) => compactEvs.push(["pick", i, opts.live]),
      onCommitPick: (i) => compactEvs.push(["commitPick", i]),
    });
    svgCompact.dispatch("pointerdown", { target: winTarget, clientX: 60, clientY: 20 });
    svgCompact.dispatch("pointermove", { target: winTarget, clientX: 68, clientY: 20 });
    svgCompact.dispatch("pointerup", { target: winTarget, clientX: 68, clientY: 20 });
    assert.deepEqual(compactEvs, [["pick", 60, true], ["pick", 68, true], ["commitPick", 68]]);

    // Render scheduler coalesces live frames onto 1 rAF and preserves rangeMoved=true across batch
    const rafQueue = [];
    const schedLog = [];
    const sched = timelineCtrlUi.createOverviewRenderScheduler({
      win: {
        requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
        cancelAnimationFrame: () => {},
      },
      onLiveFrame: (p) => schedLog.push(["live", p.rangeMoved]),
      onCommitFrame: () => schedLog.push(["commit"]),
    });
    sched.scheduleLive({ rangeMoved: false });
    sched.scheduleLive({ rangeMoved: true });
    sched.scheduleLive({ rangeMoved: false });
    assert.equal(rafQueue.length, 1, "multiple live moves coalesce into 1 rAF");
    rafQueue.shift()();
    assert.deepEqual(schedLog, [["live", true]]);
    sched.commit();
    assert.deepEqual(schedLog, [["live", true], ["commit"]]);

    // entry-core pure-JSON round-trip for searchResult across downstream consumers
    const entryCore = await import(pathToFileURL(path.join(ROOT_DIR, "src/entry-core.js")).href);
    const jsonDays = [
      {
        i: 0, date: "2026-12-01", wd: 1, has: true, vol: 60, humanMin: 60, aiMin: 30, doneN: 1,
        segs: [{ a: 540, b: 600, k: "plan", l: "部署 #复盘" }],
        pts: [], ai: [[600, 630]], aiProj: [{ a: 600, b: 630, p: "nautilus-spiral" }],
        aiSegs: [{ a: 600, b: 630, p: "nautilus-spiral", ag: "codex", t: "部署 #复盘" }],
        aiTasks: [], aiPts: [], aiAgents: { codex: 30 }, aiModels: { "gemini-2.5-pro": 1200 }, logN: 2, aiSessions: 1, pomoN: 1,
      },
    ];
    const jsonSr = JSON.parse(JSON.stringify(entryCore.evaluateOverviewSearch(jsonDays, "#复盘")));
    assert.equal(entryCore.getDaySearchMatch(jsonSr, 0)?.matched, true, "entry-core getDaySearchMatch accepts JSON searchResult");
    const modelSr = JSON.parse(JSON.stringify(entryCore.evaluateOverviewSearch(jsonDays, "gemini")));
    const modelMatch = entryCore.getDaySearchMatch(modelSr, 0);
    assert.equal(modelMatch?.matched, true, "entry-core getDaySearchMatch preserves model-only day match");
    assert.deepEqual(modelMatch?.matchedModels, ["gemini-2.5-pro"]);
    const jsonStream = entryCore.resolveStreamMatchedKeys(jsonSr, "projects", [{ key: "nautilus-spiral", label: "nautilus-spiral", raw: [30] }], jsonDays);
    assert.deepEqual(jsonStream.matchedKeys, ["nautilus-spiral"]);
    const jsonTicks = entryCore.buildCycleDualTrackTicks({ cycle: "month", len: 31, slots: [{ k: 0, dom: 1, month: 12, wd: 1, d: jsonDays[0] }] }, { searchResult: jsonSr });
    assert.ok(jsonTicks.ticks.length >= 1 && jsonTicks.ticks.every((tk) => tk.dimmed === false));
  }

  console.log("PASS unit-overview: cutoff, substep dedup, vol, 30m boundary, window union, rollover, cycle periods, typical day, custom range, analytics, streamgraph, live search, cycle dual-track, and hysteresis verified");
})();
