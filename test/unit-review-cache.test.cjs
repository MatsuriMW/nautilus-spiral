const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

function makeCalMoment(input, fmt) {
  let d;
  if (typeof input === "string") {
    const m = /^(\d{4})[-_](\d{2})[-_](\d{2})$/.exec(input);
    d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 15, 0, 0) : new Date(input);
  } else if (input instanceof Date) {
    d = new Date(input.getTime());
  } else {
    d = new Date(2026, 11, 15, 15, 0, 0);
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  const dayOrd = (x) => Math.floor(Date.UTC(x.year ? x.year() : x.getFullYear(), x.month ? x.month() : x.getMonth(), x.date ? x.date() : x.getDate()) / 86400000);
  const api = {
    format(f = "YYYY-MM-DD") {
      if (f === "YYYY-MM-DD") return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      if (f === "YYYY_MM_DD") return `${d.getFullYear()}_${pad2(d.getMonth() + 1)}_${pad2(d.getDate())}`;
      if (f === "M/D") return `${d.getMonth() + 1}/${d.getDate()}`;
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    },
    year: () => d.getFullYear(),
    month: () => d.getMonth(),
    date: () => d.getDate(),
    hours: () => d.getHours(),
    minutes: () => d.getMinutes(),
    isoWeekYear: () => d.getFullYear(),
    isoWeek: () => {
      const jan1 = new Date(d.getFullYear(), 0, 1);
      return Math.ceil((((d - jan1) / 86400000) + jan1.getDay() + 1) / 7);
    },
    isValid: () => !Number.isNaN(d.getTime()),
    clone: () => makeCalMoment(new Date(d.getTime()), fmt),
    startOf: () => makeCalMoment(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0), fmt),
    endOf: () => makeCalMoment(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59), fmt),
    add(n, unit = "days") {
      if (unit === "months") return makeCalMoment(new Date(d.getFullYear(), d.getMonth() + n, d.getDate(), d.getHours(), d.getMinutes()), fmt);
      const mult = unit === "weeks" ? 7 : 1;
      d = new Date(d.getTime() + n * mult * 86400000);
      return api;
    },
    subtract(n, unit = "days") {
      const nd = new Date(d.getTime());
      if (unit === "months") nd.setMonth(nd.getMonth() - n);
      else nd.setTime(nd.getTime() - n * (unit === "weeks" ? 7 : 1) * 86400000);
      return makeCalMoment(nd, fmt);
    },
    isAfter(other) { return dayOrd(d) > dayOrd(other); },
    isBefore(other) { return dayOrd(d) < dayOrd(other); },
    isSame(other) { return dayOrd(d) === dayOrd(other); },
    diff(other) { return dayOrd(d) - dayOrd(other); },
  };
  return api;
}

globalThis.__nautTestMoment = makeCalMoment;

const obStubUrl = `data:text/javascript,${encodeURIComponent(`
  export class Plugin {}
  export class ItemView {}
  export class Modal {}
  export class FuzzySuggestModal {}
  export class SuggestModal {}
  export class PluginSettingTab {}
  export class Setting {}
  export class Notice {}
  export class Menu {}
  export class TFile {}
  export class TFolder {}
  export class MarkdownView {}
  export class MarkdownRenderChild {}
  export const moment = (...args) => globalThis.__nautTestMoment(...args);
  export default { Plugin, ItemView, Modal, FuzzySuggestModal, SuggestModal, PluginSettingTab, Setting, Notice, Menu, TFile, TFolder, MarkdownView, MarkdownRenderChild, moment };
`)}`;

registerHooks({
  resolve(specifier, ctx, next) {
    if (specifier === "obsidian") return { shortCircuit: true, url: obStubUrl };
    return next(specifier, ctx);
  },
});

(async () => {
  const [
    { setLocale },
    constants,
    cacheSig,
    reviewMod,
    deckProjMod,
    protoMod,
    reviewRunner,
    overviewService,
    overviewSearchDist,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cache-sig.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/deck-projects.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/protocol/agent-deck.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/plugin/review-runner.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/plugin/overview-service.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-search-distribution.js")).href),
  ]);

  setLocale("zh");
  const cfg = { ...constants.DEFAULTS, format: "YYYY-MM-DD", dayStart: 8, dayEnd: 24, dayCutoff: 2 };

  // 1. LRU helper eviction & recency promotion
  {
    const m = new Map();
    cacheSig.lruSet(m, "a", 1, 2);
    cacheSig.lruSet(m, "b", 2, 2);
    assert.equal(cacheSig.lruGet(m, "a"), 1);
    cacheSig.lruSet(m, "c", 3, 2);
    assert.equal(m.has("a"), true);
    assert.equal(m.has("b"), false);
    assert.equal(m.get("c"), 3);
  }

  // 2. Deep equality: extractReviewDayFact + reducePeriodReviewFacts vs buildPeriodReview
  //    AND reason toggling without mutating cached DayReviewFact objects
  {
    const reg = deckProjMod.extractDeckProjectRegistry({
      projectFolders: { "Spiral": "/Users/dev/nautilus-spiral" },
    });
    const fullWorkLog = {
      "2026-12-10": { "跨日重构": [[540, 560]] },
      "2026-12-11": { "跨日重构": [[600, 630]] },
    };
    const snaps = [
      {
        dayKey: "2026-12-10",
        dateStr: "2026-12-10",
        path: "日记/2026-12-10.md",
        content: [
          "- DOING [#A] 跨日重构 30m #dev",
          "- DONE 10:00-10:45 评审会 30m",
          "  - ⏱ 10:00–10:45 · 共 45m",
          "- TODO 延误任务 30m ← 2026-12-09",
        ].join("\n"),
        bounds: { start: 8 * 60, end: 24 * 60 },
        workLog: fullWorkLog["2026-12-10"],
        aiDay: { wall: 25, agent: 30, segs: [[600, 625]], list: [{ sid: "s1", agent: "claude", cwd: "/Users/dev/nautilus-spiral", dir: "nautilus-spiral", min: 25, turns: 6, segs: [[600, 625]], out: 1000 }] },
        gameSegs: [],
        pomoDone: [{ minutes: 25 }],
        pomoInterrupted: [],
      },
      {
        dayKey: "2026-12-11",
        dateStr: "2026-12-11",
        path: "日记/2026-12-11.md",
        content: [
          "- DONE [#A] 跨日重构 30m #dev",
          "  - ⏱ 10:00–10:30 · 共 30m",
          "- TODO 延误任务 30m",
        ].join("\n"),
        bounds: { start: 8 * 60, end: 24 * 60 },
        workLog: fullWorkLog["2026-12-11"],
        aiDay: null,
        gameSegs: [],
        pomoDone: [],
        pomoInterrupted: [{ elapsed: 5 }],
      },
    ];
    const opts = {
      mode: "custom",
      label: "2d",
      startDate: "2026-12-10",
      endDate: "2026-12-11",
      reasons: { "2026-12-10|评审会": "scope" },
      fullWorkLog,
      projectRegistry: reg,
      hasDeck: true,
    };
    const direct = reviewMod.buildPeriodReview(snaps, cfg, opts);
    const facts = snaps.map((s) => reviewMod.extractReviewDayFact(s, cfg, { projectRegistry: reg, fullWorkLog }));
    const reduced = reviewMod.reducePeriodReviewFacts(facts, cfg, opts);
    assert.deepEqual(reduced, direct, "reducePeriodReviewFacts matches buildPeriodReview 1:1");

    const toggled = reviewMod.reducePeriodReviewFacts(facts, cfg, {
      ...opts,
      reasons: { "2026-12-11|跨日重构 #dev": "dependency" },
    });
    assert.equal(toggled.reasons.totalTagged, 1);
    assert.equal(toggled.reasons.items[0].id, "dependency");
    assert.equal(direct.reasons.items[0].id, "scope");
    assert.equal("reason" in facts[0].taskWorkRows[0], false, "cached DayReviewFact does not embed mutable reason");
  }

  // Helper mock plugin for review-runner & overview-service tests
  function createMockPlugin(initialFiles = {}) {
    const files = new Map();
    for (const [k, v] of Object.entries(initialFiles)) files.set(k, { ...v });
    const reads = [];
    const pastReads = [];
    const liveReads = [];
    const writes = new Map();
    const todayM = makeCalMoment("2026-12-15");
    const plugin = {
      settings: {
        ...cfg,
        folder: "日记",
        workLog: {},
        mainLog: {},
        pomodoroHistory: {},
        pomodoroInterrupted: {},
        reviewReasons: {},
        showAi: false,
        trackGames: false,
      },
      today: () => todayM.clone(),
      journalPath: (m) => `日记/${m.format("YYYY-MM-DD")}.md`,
      autoKeys: () => new Set(),
      deckJournalBindings: () => new Map(),
      agentDeck: () => null,
      overviewCachePath: "plugins/nautilus-spiral/overview-cache.json",
      readLiveContent: async (f) => {
        reads.push(f.path);
        liveReads.push(f.path);
        return files.get(f.path)?.content || "";
      },
      app: {
        vault: {
          adapter: {},
          getAbstractFileByPath: (p) => {
            const entry = files.get(p);
            return entry ? { path: p, extension: "md", stat: { mtime: entry.mtime } } : null;
          },
          cachedRead: async (f) => {
            reads.push(f.path);
            pastReads.push(f.path);
            return files.get(f.path)?.content || "";
          },
        },
        workspace: { getLeavesOfType: () => [] },
      },
      host: {
        readVaultJson: async (_ad, p, fallback) => (writes.has(p) ? JSON.parse(writes.get(p)) : fallback),
        writeVaultJson: async (_ad, p, obj) => { writes.set(p, JSON.stringify(obj)); },
      },
      _reads: reads,
      _pastReads: pastReads,
      _liveReads: liveReads,
      _files: files,
      _writes: writes,
    };
    return plugin;
  }

  // 3. computePeriodReviewDashboard: streaming LRU + zero past reads on reason toggle + incremental window expand + workLog invalidation
  {
    const initial = {};
    for (let i = 0; i < 12; i++) {
      const ds = makeCalMoment("2026-12-15").subtract(i, "days").format("YYYY-MM-DD");
      initial[`日记/${ds}.md`] = {
        mtime: 1000 + i,
        content: `- DONE 09:00-10:00 [#A] 任务-${ds} 30m #dev\n  - ⏱ 09:00–10:00 · 共 1h\n`,
      };
    }
    const plugin = createMockPlugin(initial);
    const resetReadCounters = () => {
      plugin._reads.length = 0;
      plugin._pastReads.length = 0;
      plugin._liveReads.length = 0;
    };

    // Run 1: 7d window
    await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 7 });
    assert.ok(plugin._pastReads.length >= 6, "initial 7d pass reads past files");

    // Toggle reason tag -> 0 past disk reads
    resetReadCounters();
    plugin.settings.reviewReasons["2026-12-14|任务-2026-12-14 #dev"] = "scope";
    const afterReason = await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 7 });
    assert.equal(plugin._pastReads.length, 0, "reason toggle does zero past disk reads");
    assert.equal(afterReason.reasons.totalTagged, 1);

    // Expand window 7d -> 10d: ONLY the 3 newly entered days (Dec 6, 7, 8) are read via cachedRead
    resetReadCounters();
    const expanded = await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 10 });
    assert.equal(expanded.daysCount, 10);
    assert.deepEqual([...plugin._pastReads].sort(), ["日记/2026-12-06.md", "日记/2026-12-07.md", "日记/2026-12-08.md"]);

    // Mutate one past day mtime -> ONLY that day is re-read via cachedRead
    resetReadCounters();
    plugin._files.set("日记/2026-12-10.md", {
      mtime: 9999,
      content: "- DONE 09:00-10:30 [#A] 任务-2026-12-10 30m #dev\n  - ⏱ 09:00–10:30 · 共 1h30m\n",
    });
    await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 10 });
    assert.deepEqual([...new Set(plugin._pastReads)], ["日记/2026-12-10.md"], "only edited past day is re-read");

    // Retroactive workLog edit on 2026-12-09 -> days before 2026-12-09 stay cached; 2026-12-10 reflects updated spentBefore (+15m -> 105m)
    resetReadCounters();
    plugin.settings.workLog["2026-12-09"] = { "任务-2026-12-10 #dev": [[480, 495]] };
    const afterPriorEdit = await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 10 });
    const rereadSet = new Set(plugin._pastReads);
    assert.equal(rereadSet.has("日记/2026-12-06.md"), false);
    assert.equal(rereadSet.has("日记/2026-12-07.md"), false);
    assert.equal(rereadSet.has("日记/2026-12-08.md"), false);
    assert.equal(rereadSet.has("日记/2026-12-10.md"), true);
    const dec10Row = afterPriorEdit.estimate.rows.find((r) => r.day === "2026-12-10");
    assert.equal(dec10Row?.actual, 105, "2026-12-10 includes 15m prior workLog spentBefore");
  }

  // 4. loadOverviewHistory: full model reuse + incremental today/past updates
  {
    const initial = {};
    for (let i = 0; i < 10; i++) {
      const ds = makeCalMoment("2026-12-15").subtract(i, "days").format("YYYY-MM-DD");
      initial[`日记/${ds}.md`] = { mtime: 2000 + i, content: `- DONE 10:00-11:00 Work-${ds}\n` };
    }
    const plugin = createMockPlugin(initial);

    const r1 = await overviewService.loadOverviewHistory(plugin, { totalDays: 10, initialDays: 10 });
    assert.equal(r1.model.days.length, 10);

    // Call again with zero changes -> exact same model object & zero past reads (only today live check)
    plugin._reads.length = 0;
    const r2 = await overviewService.loadOverviewHistory(plugin, { totalDays: 10, initialDays: 10 });
    assert.equal(r2.model, r1.model, "unchanged overview returns identical model reference");
    assert.deepEqual(plugin._reads, ["日记/2026-12-15.md"], "only today is read on unchanged incremental check");

    // Mutate today -> new model, still 0 past reads
    plugin._reads.length = 0;
    plugin._files.set("日记/2026-12-15.md", { mtime: 2000, content: "- DONE 10:00-12:00 Work-updated\n" });
    const r3 = await overviewService.loadOverviewHistory(plugin, { totalDays: 10, initialDays: 10 });
    assert.notEqual(r3.model, r1.model);
    assert.equal(r3.model.days[9].humanMin, 120);
    assert.deepEqual(plugin._reads, ["日记/2026-12-15.md"]);

    // Mutate one past day -> only today + that 1 past day are read
    plugin._reads.length = 0;
    plugin._files.set("日记/2026-12-11.md", { mtime: 8888, content: "- DONE 10:00-13:00 Past-edited\n" });
    const r4 = await overviewService.loadOverviewHistory(plugin, { totalDays: 10, initialDays: 10 });
    assert.equal(r4.model.days[5].humanMin, 180);
    assert.deepEqual([...plugin._reads].sort(), ["日记/2026-12-11.md", "日记/2026-12-15.md"]);
  }

  // 5. Idle memory release & cancel lifecycle
  {
    const plugin = createMockPlugin({ "日记/2026-12-15.md": { mtime: 1, content: "- DONE 10:00-11:00 A\n" } });
    await reviewRunner.computePeriodReviewDashboard(plugin, "day", 0);
    await overviewService.loadOverviewHistory(plugin, { totalDays: 5, initialDays: 5 });
    assert.ok(plugin._revTodayFact && plugin._rev56Summary && plugin._overviewCache && plugin._overviewModelCache);

    // Reopen cancels scheduled eviction
    reviewRunner.scheduleReviewMemoryRelease(plugin, 20);
    reviewRunner.cancelReviewMemoryRelease(plugin);
    await new Promise((r) => setTimeout(r, 40));
    assert.ok(plugin._overviewModelCache, "canceling idle timer preserves caches");

    // Close lets timer evict when no review leaf open
    reviewRunner.scheduleReviewMemoryRelease(plugin, 20);
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(plugin._overviewModelCache, null);
    assert.equal(plugin._overviewCache, null);
    assert.equal(plugin._revTodayFact, null);
    assert.equal(plugin._rev56Summary, null);

    // Immediate unload cleanup also clears _review
    plugin._review = { at: Date.now(), data: {} };
    reviewRunner.releaseReviewMemory(plugin, { immediate: true });
    assert.equal(plugin._review, null);
  }

  // 6. ObsidianAgentDeckBridge snapshot & registry memoization
  {
    let usageCalls = 0;
    let projCalls = 0;
    let liveDeck = {
      settings: { projectFolders: { A: "/tmp/a" } },
      spiralUsageSnapshot: () => {
        usageCalls++;
        return { days: { "2026_12_15": { wall: 10, list: [] } }, agents: {}, enabledAgents: ["claude"] };
      },
      spiralProjectSnapshot: (opts) => {
        projCalls++;
        return { schemaVersion: 1, projects: [{ id: "a", name: `A-${opts?.days || 0}`, cwd: "/Users/dev/a" }], sig: `s-${opts?.days || 0}` };
      },
    };
    const bridge = new protoMod.ObsidianAgentDeckBridge(() => liveDeck);
    const u1 = bridge.getAiUsageSnapshot("YYYY_MM_DD");
    const u2 = bridge.getAiUsageSnapshot("YYYY_MM_DD");
    assert.equal(u1, u2, "same usage snapshot returned within TTL");
    assert.equal(usageCalls, 1);
    const uDiff = bridge.getAiUsageSnapshot("YYYY-MM-DD");
    assert.notEqual(uDiff, u1, "different format invalidates usage memo");
    assert.equal(usageCalls, 2);

    const p60 = bridge.getProjectRegistry({ days: 60 });
    const p30 = bridge.getProjectRegistry({ days: 30 });
    assert.equal(p60, p30, "smaller day window reuses larger memo");
    assert.equal(projCalls, 1);

    const p400 = bridge.getProjectRegistry({ days: 400 });
    assert.notEqual(p400, p60, "larger day window refreshes memo");
    assert.equal(projCalls, 2);

    bridge.invalidateSnapshotCache();
    bridge.getAiUsageSnapshot("YYYY-MM-DD");
    bridge.getProjectRegistry({ days: 400 });
    assert.equal(usageCalls, 3);
    assert.equal(projCalls, 3);
  }

  // 7. Hard cache invalidation forces fresh reads on computePeriodReviewDashboard + Agent Deck bridge
  {
    const files = {};
    for (let i = 0; i < 3; i++) {
      const ds = makeCalMoment("2026-12-15").subtract(i, "days").format("YYYY-MM-DD");
      files[`日记/${ds}.md`] = { mtime: 3000 + i, content: `- DONE 09:00-10:00 Task-${ds}\n` };
    }
    const plugin = createMockPlugin(files);
    let deckSnapCalls = 0;
    let deckProjCalls = 0;
    const deck = {
      settings: { projectFolders: { Core: "/Users/dev/core" } },
      spiralUsageSnapshot: () => {
        deckSnapCalls++;
        return { days: { "2026-12-15": { wall: 20, list: [] } }, agents: {}, enabledAgents: [] };
      },
      spiralProjectSnapshot: () => {
        deckProjCalls++;
        return { schemaVersion: 1, projects: [{ id: "core", name: "Core", cwd: "/Users/dev/core" }], sig: "c1" };
      },
    };
    const bridge = new protoMod.ObsidianAgentDeckBridge(() => deck);
    plugin.settings.showAi = true;
    plugin.agentDeckBridge = bridge;
    plugin.agentDeck = () => deck;
    plugin.aiUsage = async () => bridge.getAiUsageSnapshot(plugin.settings.format);

    await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 3 });
    assert.equal(deckSnapCalls, 1);
    assert.equal(deckProjCalls, 1);

    // Repeat without invalidation -> past reads 0 & bridge memo hits
    plugin._pastReads.length = 0;
    await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 3 });
    assert.equal(plugin._pastReads.length, 0);
    assert.equal(deckSnapCalls, 1);
    assert.equal(deckProjCalls, 1);

    // Hard invalidation (matching NaultilusSpiral.invalidateReviewCaches) -> re-reads past files & re-fetches bridge snapshots
    plugin._pastReads.length = 0;
    reviewRunner.releaseReviewMemory(plugin, { immediate: false });
    bridge.invalidateSnapshotCache();
    await reviewRunner.computePeriodReviewDashboard(plugin, "custom", 0, { endDate: "2026-12-15", days: 3 });
    assert.deepEqual([...new Set(plugin._pastReads)].sort(), ["日记/2026-12-13.md", "日记/2026-12-14.md", "日记/2026-12-15.md"]);
    assert.equal(deckSnapCalls, 2);
    assert.equal(deckProjCalls, 2);
  }

  // 8. Overview cache sig distinguishes null vs empty registry & assignedBySid invalidates only the affected day
  {
    assert.notEqual(
      overviewService.overviewCfgSig(cfg, null),
      overviewService.overviewCfgSig(cfg, { projects: [], hiddenPaths: [], hiddenNames: [], sig: "" }),
      "overviewCfgSig distinguishes standalone (null) from empty Agent Deck registry",
    );

    const files = {};
    for (let i = 0; i < 4; i++) {
      const ds = makeCalMoment("2026-12-15").subtract(i, "days").format("YYYY-MM-DD");
      files[`日记/${ds}.md`] = { mtime: 4000 + i, content: `- DONE 09:00-10:00 Work-${ds}\n` };
    }
    const plugin = createMockPlugin(files);
    plugin.settings.showAi = true;
    const assignedBySid = { "sid-past": { name: "Alpha", root: "/Users/dev/alpha" } };
    const deckReg = {
      projects: [
        { id: "alpha", name: "Alpha", cwd: "/Users/dev/alpha", priority: "", pinned: false, hidden: false },
        { id: "beta", name: "Beta", cwd: "/Users/dev/beta", priority: "", pinned: false, hidden: false },
      ],
      hiddenPaths: [],
      hiddenNames: [],
      assignedBySid,
      journalLinks: [],
      sig: "stable-sig",
    };
    plugin.agentDeckBridge = { getProjectRegistry: () => deckReg };
    plugin.aiUsage = async () => ({
      days: {
        "2026-12-13": { wall: 30, segs: [[600, 630]], list: [{ sid: "sid-past", cwd: "/Users/dev/other", dir: "other", segs: [[600, 630]] }] },
        "2026-12-14": { wall: 20, segs: [[600, 620]], list: [{ sid: "sid-untouched", cwd: "/Users/dev/alpha", dir: "alpha", segs: [[600, 620]] }] },
      },
    });

    const first = await overviewService.loadOverviewHistory(plugin, { totalDays: 4, initialDays: 4 });
    assert.equal(first.model.days.find((d) => d.date === "2026-12-13")?.aiProj[0]?.p, "Alpha");

    plugin._reads.length = 0;
    assignedBySid["sid-past"] = { name: "Beta", root: "/Users/dev/beta" };
    const second = await overviewService.loadOverviewHistory(plugin, { totalDays: 4, initialDays: 4 });
    assert.equal(second.model.days.find((d) => d.date === "2026-12-13")?.aiProj[0]?.p, "Beta");
    assert.deepEqual([...plugin._reads].sort(), ["日记/2026-12-13.md", "日记/2026-12-15.md"], "only today and the reassigned past day are re-read");
  }

  // 9. 45-day Pomodoro pruning preserves cached pomoN + search stays synchronized across streaming backfill chunks
  {
    const files = {};
    for (let i = 0; i < 8; i++) {
      const ds = makeCalMoment("2026-12-15").subtract(i, "days").format("YYYY-MM-DD");
      files[`日记/${ds}.md`] = {
        mtime: 5000 + i,
        content: `- **09:30** 记录点\n- DONE 10:00-11:00 ${i >= 4 ? "历史里程碑 #archive" : "近期任务"}\n`,
      };
    }
    const plugin = createMockPlugin(files);
    plugin.settings.pomodoroHistory = {
      "2026-12-12": [{ minutes: 25 }, { minutes: 25 }],
      "2026-12-15": [{ minutes: 25 }],
    };
    plugin.settings.pomodoroInterrupted = {
      "2026-12-12": [{ elapsed: 5 }],
    };

    const rInit = await overviewService.loadOverviewHistory(plugin, { totalDays: 8, initialDays: 8 });
    assert.equal(rInit.model.days.find((d) => d.date === "2026-12-12")?.pomoN, 3);
    assert.equal(rInit.model.days.find((d) => d.date === "2026-12-12")?.logN, 1);

    // Simulate 45-day pruning removing old pomodoroHistory/pomodoroInterrupted keys
    delete plugin.settings.pomodoroHistory["2026-12-12"];
    delete plugin.settings.pomodoroInterrupted["2026-12-12"];
    plugin._reads.length = 0;
    const rAfterPrune = await overviewService.loadOverviewHistory(plugin, { totalDays: 8, initialDays: 8 });
    assert.equal(rAfterPrune.model.days.find((d) => d.date === "2026-12-12")?.pomoN, 3, "45d prune does not wipe cached pomoN");
    assert.deepEqual(plugin._reads, ["日记/2026-12-15.md"], "45d prune does not trigger false past-day cache invalidation");

    // Even if that past day note is edited later (forcing re-extraction), cached pomoN stays preserved
    plugin._files.set("日记/2026-12-12.md", { mtime: 9999, content: "- 09:30 更新记录\n- DONE 10:00-11:30 近期任务\n" });
    const rAfterEdit = await overviewService.loadOverviewHistory(plugin, { totalDays: 8, initialDays: 8 });
    assert.equal(rAfterEdit.model.days.find((d) => d.date === "2026-12-12")?.pomoN, 3, "post-prune re-extraction preserves historical pomoN");

    // Streaming backfill: initial 3 days miss #archive, background chunk brings all 8 days and search sees all 4 matches
    overviewService.clearOverviewMemory(plugin);
    plugin._writes.clear();
    const updateCounts = [];
    const donePromise = new Promise((resolve) => {
      overviewService.loadOverviewHistory(plugin, {
        totalDays: 8,
        initialDays: 3,
        onUpdate: (upd) => {
          const sr = overviewSearchDist.evaluateOverviewSearch(upd.model.days, "#archive");
          updateCounts.push(sr.matchedDays);
          if (upd.done) resolve(upd);
        },
      }).then((firstRes) => {
        const sr0 = overviewSearchDist.evaluateOverviewSearch(firstRes.model.days, "#archive");
        assert.equal(sr0.matchedDays, 0, "initial 3-day slice has 0 #archive hits before backfill");
      });
    });
    const finalUpd = await donePromise;
    assert.equal(finalUpd.model.days.length, 8);
    assert.equal(updateCounts.at(-1), 4, "re-evaluating search on backfill onUpdate catches all 4 older #archive days");
  }

  console.log("PASS unit-review-cache: DayReviewFact LRU, incremental overview, idle eviction, bridge memo & 45d pomo retention verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
