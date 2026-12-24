const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const [deckProjMod, protoMod, overviewMod, reviewMod, maturityMod, plannerMod, constMod, i18nMod] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/deck-projects.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/protocol/agent-deck.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/review-maturity.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/ai-planner.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
  ]);

  const {
    AGENT_DECK_MIN_REVIEW_VERSION,
    assessAgentDeckReviewReadiness,
    extractDeckProjectRegistry,
    extractWorktreeRepoHint,
    normalizeProjectSnapshot,
    normProjPath,
    isTempProjectPath,
    resolveDeckProject,
    resolveEffectiveAiProject,
    findPriorityInvestmentMismatch,
    selectPriorityDeckProjects,
    isPathInside,
  } = deckProjMod;
  const {
    ObsidianAgentDeckBridge,
    ReadOnlySnapshotAgentDeckAdapter,
    buildAgentDeckReadOnlySnapshot,
  } = protoMod;
  const { extractOverviewDay } = overviewMod;
  const { buildPeriodReview, formatReviewAiPrompt } = reviewMod;
  const { assessReviewMaturity } = maturityMod;
  const { formatAiPlanningPrompt } = plannerMod;
  const { DEFAULTS } = constMod;
  i18nMod.setLocale("zh");

  // 1. Cross-platform path prefix + empty settings handling
  assert.equal(extractDeckProjectRegistry(null), null);
  assert.equal(extractDeckProjectRegistry({}), null);
  assert.equal(isPathInside("/Users/dev/proj/packages/sub", "/Users/dev/proj"), true);
  assert.equal(isPathInside("C:\\work\\repo\\src", "c:/work/repo"), true);
  assert.equal(isPathInside("/Users/dev/proj-other", "/Users/dev/proj"), false);

  // 2. Extraction + alias + subdirectory rollup + hidden filtering
  const sampleSettings = {
    projectFolders: {
      "Spiral Core": "/Users/dev/nautilus-spiral",
      "Deck App": "/Users/dev/agent-deck",
    },
    ui: {
      sidebarProjects: {
        folders: ["/Users/dev/quant-bot"],
        details: {
          "path:/Users/dev/nautilus-spiral": {
            priority: "A",
            pinned: true,
            goals: "Ship Agent Deck project linkage cleanly",
            nonGoals: "No bi-directional writes",
            notePath: "Projects/Nautilus.md",
          },
          "path:/Users/dev/agent-deck": {
            priority: "B",
            goals: "Stabilize project task board",
          },
          "path:/private/tmp/ad-qa-sandbox": {
            hidden: "ad-qa-sandbox (tmp)",
          },
          "project:scratch-runner": {
            priority: "C",
          },
        },
      },
    },
  };

  const reg = extractDeckProjectRegistry(sampleSettings);
  assert.ok(reg && reg.projects.length >= 4 && reg.sig.length > 0);

  const spiralEntry = reg.projects.find((p) => p.name === "Spiral Core");
  assert.equal(spiralEntry.priority, "A");
  assert.equal(spiralEntry.pinned, true);
  assert.equal(spiralEntry.notePath, "Projects/Nautilus.md");

  // Subdirectory resolves to canonical root project
  const subRes = resolveDeckProject(reg, { cwd: "/Users/dev/nautilus-spiral/src/core", dir: "core" });
  assert.equal(subRes.hidden, false);
  assert.equal(subRes.name, "Spiral Core");
  assert.equal(subRes.info?.priority, "A");

  // Hidden folder & hidden-without-cwd fallback
  const hiddenByCwd = resolveDeckProject(reg, { cwd: "/private/tmp/ad-qa-sandbox/nested", dir: "nested" });
  assert.equal(hiddenByCwd.hidden, true);
  const hiddenByName = resolveDeckProject(reg, { cwd: "", dir: "ad-qa-sandbox" });
  assert.equal(hiddenByName.hidden, true);

  // Disambiguated hidden project ("route-omega (qa-1)") with boolean hidden=true also hides ephemeral temp paths
  const ephSettings = {
    projectFolders: {
      "agent-deck": "/Users/dev/agent-deck",
    },
    ui: {
      sidebarProjects: {
        details: {
          "path:/private/tmp/qa-1/route-omega": {
            hidden: true,
            folder: { name: "route-omega (qa-1)", cwd: "/private/tmp/qa-1/route-omega" },
          },
          "path:/private/tmp/qa-1/agent-deck": {
            hidden: true,
            folder: { name: "agent-deck (qa-1)", cwd: "/private/tmp/qa-1/agent-deck" },
          },
        },
      },
    },
  };
  const ephReg = extractDeckProjectRegistry(ephSettings);
  assert.equal(resolveDeckProject(ephReg, { cwd: "/private/tmp/qa-2/dirs/route-omega", dir: "route-omega" }).hidden, true);
  assert.equal(resolveDeckProject(ephReg, { cwd: "/Users/dev/agent-deck", dir: "agent-deck" }).hidden, false);
  assert.equal(resolveDeckProject(ephReg, { cwd: "", dir: "agent-deck" }).hidden, false);
  assert.equal(resolveDeckProject(ephReg, { cwd: "/private/tmp/qa-1/agent-deck/sub", dir: "sub" }).hidden, true);

  // Loose name resolution
  const looseRes = resolveDeckProject(reg, { cwd: "", dir: "deck_app" });
  assert.equal(looseRes.name, "Deck App");

  // 3. extractOverviewDay hides hidden folders & merges subdirs
  const ovDay = extractOverviewDay({
    dateStr: "2026-12-13",
    dayKey: "2026_12_13",
    has: true,
    content: "",
    cfg: { ...DEFAULTS },
    aiDay: {
      wall: 90,
      list: [
        { sid: "s1", cwd: "/Users/dev/nautilus-spiral/widgets", dir: "widgets", min: 40, segs: [[540, 580]] },
        { sid: "s2", cwd: "/Users/dev/nautilus-spiral", dir: "nautilus-spiral", min: 20, segs: [[580, 600]] },
        { sid: "s3", cwd: "/private/tmp/ad-qa-sandbox/run1", dir: "run1", min: 30, segs: [[600, 630]] },
      ],
    },
    projectRegistry: reg,
  });
  assert.equal(ovDay.aiProj.length, 1, "merged subdir + root into Spiral Core and excluded hidden QA sandbox");
  assert.equal(ovDay.aiProj[0].p, "Spiral Core");

  // 4. buildPeriodReview + priority mismatch signal + AI review/planner Goals injection
  const mismatchReg = extractDeckProjectRegistry({
    projectFolders: {
      "Flagship A": "/Users/dev/flagship",
      "Side Noise": "/Users/dev/noise",
    },
    ui: {
      sidebarProjects: {
        details: {
          "path:/Users/dev/flagship": {
            priority: "A",
            pinned: true,
            goals: "Complete v3 release",
            nonGoals: "Skip mobile UI",
            notePath: "Projects/Flagship.md",
          },
          "path:/private/tmp/temp-qa": { hidden: "temp-qa" },
        },
      },
    },
  });

  const periodSnaps = [{
    dayKey: "2026_12_13",
    dateStr: "2026-12-13",
    path: "日记/2026_12_13.md",
    content: "- DONE 09:00-10:00 杂项讨论\n",
    bounds: { start: 8 * 60, end: 24 * 60 },
    aiDay: {
      wall: 100,
      agent: 120,
      list: [
        { sid: "n1", cwd: "/Users/dev/noise", dir: "noise", agent: "claude", min: 90, tokens: 8000, turns: 6, segs: [[540, 630]] },
        { sid: "h1", cwd: "/private/tmp/temp-qa/sub", dir: "sub", agent: "codex", min: 30, tokens: 2000, turns: 3, segs: [[630, 660]] },
      ],
    },
    gameSegs: [],
    pomoDone: [],
    pomoInterrupted: [],
  }];

  const reviewRes = buildPeriodReview(periodSnaps, { ...DEFAULTS }, {
    mode: "week",
    label: "2026-W50",
    projectRegistry: mismatchReg,
  });
  assert.equal(reviewRes.agentInsights.projects.some((p) => p.name === "sub" || p.name === "temp-qa"), false, "hidden project excluded from review projects");
  assert.equal(reviewRes.agentInsights.projects[0].name, "Side Noise");

  const maturity = assessReviewMaturity(reviewRes, { activeDays: 8, aiActiveDays: 4, humanActiveDays: 5, spanDays: 14 });
  const gapSig = maturity.actionSignals.find((s) => s.kind === "priority_gap");
  assert.ok(gapSig, "priority_gap signal emitted when A/pinned project gets 0m while unprioritized takes >50%");
  assert.equal(gapSig.jump.type, "project_board");
  assert.equal(gapSig.jump.project, "Flagship A");
  assert.equal(gapSig.jump.notePath, "Projects/Flagship.md");

  // Direct helper edge check
  assert.equal(findPriorityInvestmentMismatch([{ name: "x", agentMin: 30 }], mismatchReg.projects), null, "below 45m total yields null");
  assert.equal(selectPriorityDeckProjects(mismatchReg.projects, reviewRes.agentInsights.projects, 5)[0].name, "Flagship A");

  // AI review prompt includes active project goals when present
  const aiRevPrompt = formatReviewAiPrompt(reviewRes, { ...DEFAULTS });
  assert.equal(aiRevPrompt.includes("Flagship A"), true);
  assert.equal(aiRevPrompt.includes("Complete v3 release"), true);

  const plainRevPrompt = formatReviewAiPrompt({ ...reviewRes, agentInsights: { ...reviewRes.agentInsights, deckProjects: [] } }, { ...DEFAULTS });
  assert.equal(plainRevPrompt.includes("Agent Deck"), false);

  // AI planner prompt appends Goals only when deckProjects provided
  const plannerWithGoals = formatAiPlanningPrompt({ targetDateStr: "2026-12-14", cfg: { ...DEFAULTS }, deckProjects: mismatchReg.projects, zh: true });
  assert.equal(plannerWithGoals.includes("Flagship A"), true);
  assert.equal(plannerWithGoals.includes("Complete v3 release"), true);
  const plannerWithoutGoals = formatAiPlanningPrompt({ targetDateStr: "2026-12-14", cfg: { ...DEFAULTS }, deckProjects: [], zh: true });
  assert.equal(plannerWithoutGoals.includes("Agent Deck"), false);

  // 5. Protocol adapter live & snapshot paths
  const openedArgs = [];
  const bridge = new ObsidianAgentDeckBridge(() => ({
    settings: sampleSettings,
    openProjectTaskBoard: (opts) => openedArgs.push(opts),
  }));
  assert.equal(bridge.getProjectRegistry()?.projects.some((p) => p.name === "Spiral Core"), true);
  assert.equal(bridge.canOpenProjectBoard(), true);
  assert.equal(bridge.openProjectTaskBoard({ project: "Spiral Core", viewMode: "board" }), true);
  assert.deepEqual(openedArgs[0], { project: "Spiral Core", viewMode: "board" });

  const snap = buildAgentDeckReadOnlySnapshot({ projectRegistry: reg });
  const roAdapter = new ReadOnlySnapshotAgentDeckAdapter(snap);
  assert.equal(roAdapter.getProjectRegistry()?.sig, reg.sig);
  assert.equal(roAdapter.canOpenProjectBoard(), false);

  // 6. High-credibility spiralProjectSnapshot path: temp dir exclusion, /private/var alias,
  // assignedBySid, sessionHighlights, period deltas/cooled projects, switching, cross-day threads, and zero-manual signals
  assert.equal(isTempProjectPath("/private/tmp/ad-codex-live-verify-tTNARL"), true);
  assert.equal(isTempProjectPath("/var/folders/xx/abc/T/tmp1"), true);
  assert.equal(isTempProjectPath("/Users/dev/agent-deck"), false);
  assert.equal(isPathInside("/private/var/folders/a/b", "/var/folders/a"), true);

  const deckSnap = {
    schemaVersion: 1,
    generatedAt: 1765000000000,
    projects: [
      { id: "naut", name: "Nautilus Core", cwd: "/Users/dev/nautilus-spiral", ruleSummary: "Journal-driven time scheduler", hasLiveBlocker: false },
      { id: "deck", name: "Agent Deck", cwd: "/Users/dev/agent-deck", goals: "Unify project tracking", nonGoals: "No fake metrics", hasLiveBlocker: true },
      { id: "cooled", name: "Cooled App", cwd: "/Users/dev/cooled-app", notePath: "Projects/Cooled.md", hasLiveBlocker: false },
      { id: "p3", name: "proj-three", cwd: "/Users/dev/p3", hasLiveBlocker: false },
      { id: "p4", name: "proj-four", cwd: "/Users/dev/p4", hasLiveBlocker: false },
      { id: "p5", name: "proj-five", cwd: "/Users/dev/p5", hasLiveBlocker: false },
    ],
    hiddenPaths: [],
    hiddenNames: [],
    assignedBySid: {
      "s-moved": { name: "Nautilus Core", root: "/Users/dev/nautilus-spiral" },
    },
    sessionHighlights: {
      "s-moved": { excerpt: "Fixed logical day cutoff across review", model: "gpt-5.3-codex" },
      "s-err": { excerpt: "Schema validation failed on edge case", model: "claude-opus-4", err: true, liveBlocker: true },
    },
    sig: "naut|deck|cooled",
  };
  const liveSnapBridge = new ObsidianAgentDeckBridge(() => ({
    spiralProjectSnapshot: () => deckSnap,
  }));
  const bridgeReg = liveSnapBridge.getProjectRegistry();
  assert.equal(bridgeReg?.projects[0]?.ruleSummary, "Journal-driven time scheduler");
  assert.equal(resolveDeckProject(bridgeReg, { cwd: "/Users/dev/other", sid: "s-moved" }).name, "Nautilus Core");
  assert.equal(resolveDeckProject(bridgeReg, { cwd: "/private/tmp/ad-codex-live-verify-abc", dir: "ad-codex-live-verify-abc" }).hidden, true);
  assert.equal(normalizeProjectSnapshot(deckSnap)?.assignedBySid["s-moved"]?.name, "Nautilus Core");

  const multiDaySnaps = [
    {
      dayKey: "2026_12_12",
      dateStr: "2026-12-12",
      path: "日记/2026_12_12.md",
      content: "- DONE 10:00-11:00 Focus block\n",
      bounds: { start: 8 * 60, end: 24 * 60 },
      aiDay: {
        wall: 100,
        agent: 120,
        list: [
          { sid: "s-moved", cwd: "/Users/dev/other", dir: "other", agent: "codex", min: 60, tokens: 5000, turns: 12, segs: [[600, 660]] },
          { sid: "s-err", cwd: "/Users/dev/agent-deck", dir: "agent-deck", agent: "claude", min: 50, tokens: 4000, turns: 10, segs: [[660, 710]] },
          { sid: "s-tmp", cwd: "/private/tmp/ad-codex-live-verify-abc", dir: "ad-codex-live-verify-abc", agent: "codex", min: 10, tokens: 500, turns: 2, segs: [[710, 720]] },
        ],
      },
    },
    {
      dayKey: "2026_12_13",
      dateStr: "2026-12-13",
      path: "日记/2026_12_13.md",
      content: "- DONE 09:00-09:20 Quick A\n- DONE 10:00-10:20 Quick B\n",
      bounds: { start: 8 * 60, end: 24 * 60 },
      aiDay: {
        wall: 150,
        agent: 190,
        list: [
          { sid: "s-moved", cwd: "/Users/dev/other", dir: "other", agent: "codex", min: 55, tokens: 6000, turns: 14, segs: [[540, 595]] },
          { sid: "p3", cwd: "/Users/dev/p3", dir: "proj-three", agent: "claude", min: 45, tokens: 2000, turns: 5, segs: [[600, 645]] },
          { sid: "p4", cwd: "/Users/dev/p4", dir: "proj-four", agent: "codex", min: 45, tokens: 2000, turns: 5, segs: [[650, 695]] },
          { sid: "p5", cwd: "/Users/dev/p5", dir: "proj-five", agent: "dsh", min: 45, tokens: 2000, turns: 5, segs: [[700, 745]] },
        ],
      },
    },
  ];
  const deepRev = buildPeriodReview(multiDaySnaps, { ...DEFAULTS }, {
    mode: "week",
    label: "2026-W50",
    projectRegistry: bridgeReg,
    prevProjectMins: {
      cooledapp: { name: "Cooled App", agentMin: 120, sessions: 3 },
      nautiluscore: { name: "Nautilus Core", agentMin: 50, sessions: 1 },
    },
  });
  assert.equal(deepRev.agentInsights.projects.some((p) => p.name.includes("ad-codex-live-verify")), false);
  const nautProj = deepRev.agentInsights.projects.find((p) => p.name === "Nautilus Core");
  assert.ok(nautProj && nautProj.agentMin === 115 && nautProj.deltaPct === 130);
  assert.equal(nautProj.avgTurns, 13);
  assert.equal(nautProj.conclusions[0]?.text, "Fixed logical day cutoff across review");
  const deckProj = deepRev.agentInsights.projects.find((p) => p.name === "Agent Deck");
  assert.equal(deckProj.errorCount, 1);
  assert.equal(deepRev.agentInsights.cooledProjects[0]?.name, "Cooled App");
  assert.equal(deepRev.agentInsights.crossDayThreads[0]?.sid, "s-moved");
  assert.equal(deepRev.agentInsights.crossDayThreads[0]?.daysCount, 2);
  assert.equal(deepRev.agentInsights.crossDayThreads[0]?.totalTurns, 26);
  assert.equal(deepRev.agentInsights.switching.maxProjectsDay?.count, 4);
  assert.ok(deepRev.agentInsights.switching.switchCount >= 3);

  const deepRevPartial = buildPeriodReview(multiDaySnaps, { ...DEFAULTS }, {
    mode: "week",
    label: "2026-W50",
    projectRegistry: bridgeReg,
    isPartialPeriod: true,
    periodElapsedDays: 1,
    prevProjectMins: {
      cooledapp: { name: "Cooled App", agentMin: 120, sessions: 3 },
      nautiluscore: { name: "Nautilus Core", agentMin: 50, sessions: 1 },
    },
  });
  assert.equal(deepRevPartial.agentInsights.cooledProjects.length, 0, "early partial week suppresses false cooled alarm");
  assert.equal(deepRevPartial.agentInsights.projects.find((p) => p.name === "Nautilus Core")?.deltaPct, 130);

  const deepMaturity = assessReviewMaturity(deepRev, { activeDays: 10, aiActiveDays: 6, humanActiveDays: 6, spanDays: 14 });
  assert.ok(deepMaturity.actionSignals.some((s) => s.kind === "cooled_project"));
  assert.ok(deepMaturity.actionSignals.some((s) => s.kind === "cross_day_thread"));
  assert.equal(deepMaturity.actionSignals.some((s) => s.kind === "friction" && s.jump?.sid === "s-moved"), false);

  const deepPrompt = formatReviewAiPrompt(deepRev, { ...DEFAULTS });
  assert.equal(deepPrompt.includes("Unify project tracking"), true);
  assert.equal(deepPrompt.includes("Journal-driven time scheduler"), true);
  assert.equal(deepPrompt.includes("Fixed logical day cutoff across review"), true);

  // 7. Agent Deck companion readiness checks for Review board & dashboard actions
  assert.equal(assessAgentDeckReviewReadiness({}).status, "not_installed");
  assert.equal(assessAgentDeckReviewReadiness({ manifest: { id: "agent-deck", version: "1.26.2" } }).status, "disabled");
  assert.equal(assessAgentDeckReviewReadiness({ manifest: { id: "agent-deck", version: "1.25.2" } }).needsUpdate, true);
  const oldNoBoard = assessAgentDeckReviewReadiness({ rawPlugin: { manifest: { version: "1.25.2" } } });
  assert.equal(oldNoBoard.status, "outdated");
  assert.equal(oldNoBoard.canFallbackOpen, false);
  const oldWithBoard = assessAgentDeckReviewReadiness({
    rawPlugin: { manifest: { version: "1.26.1" }, openProjectTaskBoard() {} },
  });
  assert.equal(oldWithBoard.status, "outdated");
  assert.equal(oldWithBoard.canFallbackOpen, true);
  assert.equal(assessAgentDeckReviewReadiness({
    rawPlugin: { manifest: { version: AGENT_DECK_MIN_REVIEW_VERSION }, openProjectTaskBoard() {}, spiralProjectSnapshot() {} },
  }).status, "ready");
  assert.equal(assessAgentDeckReviewReadiness({ rawPlugin: { openProjectTaskBoard() {} } }).status, "ready");

  const disabledBridge = new ObsidianAgentDeckBridge(() => null, null, () => ({ id: "agent-deck", version: "1.26.2" }));
  assert.equal(disabledBridge.getCompanionStatus("project_board").status, "disabled");

  // 8. Protocol alignment checks against live Agent Deck facade signatures
  const openCalls = [];
  const snapOpts = [];
  const facadeDeck = {
    agentCatalog: () => ({ claude: { id: "claude", name: "Claude Code", short: "Claude", color: "#d97757" }, codex: { id: "codex", name: "Codex", short: "Codex", color: "#525663" } }),
    usage: { meta: new Map([["s-live", { sid: "s-live", state: "run" }]]) },
    _rescanMeta: new Map([["s-rescan", { sid: "s-rescan", state: "wait" }]]),
    openSession: (...args) => openCalls.push(["openSession", ...args]),
    activateView: () => openCalls.push(["activateView"]),
    spiralProjectSnapshot: (opts) => { snapOpts.push(opts); return deckSnap; },
  };
  const facadeBridge = new ObsidianAgentDeckBridge(() => facadeDeck);
  assert.equal(facadeBridge.getCatalog().codex?.short, "Codex", "getCatalog reads deck.agentCatalog()");
  assert.equal(facadeBridge.getSessionMeta("s-rescan")?.state, "wait", "getSessionMeta falls back to _rescanMeta");
  facadeBridge.openSession("s-live", "codex", { app: "Codex" });
  assert.deepEqual(openCalls[0], ["openSession", "codex", "s-live", "Codex", { app: "Codex" }], "openSession forwards (agent, sid, app, session)");
  const fallbackViewBridge = new ObsidianAgentDeckBridge(() => ({ activateView: () => openCalls.push(["activateViewFallback"]) }));
  assert.equal(fallbackViewBridge.openSession("s-1", "claude"), true);
  assert.deepEqual(openCalls[1], ["activateViewFallback"], "openSession falls back to activateView()");
  facadeBridge.getProjectRegistry({ days: 120 });
  assert.deepEqual(snapOpts[0], { days: 120 }, "getProjectRegistry forwards { days } to spiralProjectSnapshot");

  const remReg = {
    projects: [{ id: "deck", name: "Agent Deck", cwd: "/Users/dev/agent-deck" }],
    hiddenPaths: ["/Users/dev/secret-repo"],
    hiddenNames: ["secretrepo"],
    assignedBySid: {},
    sig: "r1",
  };
  assert.equal(
    resolveDeckProject(remReg, { cwd: "/Users/dev/other", sid: "s-inline", assignedProject: { name: "Agent Deck", root: "/Users/dev/agent-deck" } }).name,
    "Agent Deck",
    "resolveDeckProject honors inline assignedProject even without assignedBySid",
  );
  const remoteRes = resolveDeckProject(remReg, { cwd: "/Users/dev/secret-repo", dir: "secret-repo", remoteHost: "gpu-box", sid: "s-ssh" });
  assert.equal(remoteRes.hidden, false, "remoteHost sessions are never hidden by local hiddenPaths/hiddenNames");

  // 9. Windows extended-length / UNC / file:// / drive-root path normalization
  assert.equal(normProjPath("\\\\?\\C:\\work\\repo\\"), "C:/work/repo");
  assert.equal(normProjPath("//?/C:/work/repo/"), "C:/work/repo");
  assert.equal(normProjPath("\\\\?\\UNC\\srv\\share\\proj\\sub\\"), "//srv/share/proj/sub");
  assert.equal(normProjPath("file:///C:/work/repo/"), "C:/work/repo");
  assert.equal(normProjPath("C:\\"), "C:/");
  assert.equal(isPathInside("\\\\?\\C:\\work\\repo\\src", "c:/work/repo"), true);
  assert.equal(isPathInside("c:/work/repo/src", "C:\\"), true);
  assert.equal(isPathInside("\\\\?\\UNC\\srv\\share\\proj\\sub", "//srv/share/proj"), true);
  assert.equal(isTempProjectPath("\\\\?\\C:\\Users\\dev\\AppData\\Local\\Temp\\run1"), true);

  // 10. Agent Deck journalLinks extraction, validation, snapshot merge & cache sig
  const jlBaseSettings = {
    projectFolders: {
      "Spiral Core": "/Users/dev/nautilus-spiral",
      "Hidden Proj": "/Users/dev/hidden-proj",
    },
    ui: {
      sidebarProjects: {
        folders: ["/Users/dev/manual-folder"],
        details: {
          "path:/Users/dev/nautilus-spiral": {
            priority: "A",
            goals: "Unify schedule",
            notePath: "Projects/Spiral.md",
          },
          "path:/Users/dev/hidden-proj": {
            hidden: true,
          },
          "path:/Users/dev/pinned-proj": {
            pinned: true,
          },
        },
        journalLinks: [
          { source: "/Users/dev/nautilus-worktree", name: "Spiral Core", path: "/Users/dev/nautilus-spiral" },
          { source: "/Users/dev/bad-missing", name: "Renamed", path: "/Users/dev/nautilus-spiral" },
          { source: "/Users/dev/bad-hidden", name: "Hidden Proj", path: "/Users/dev/hidden-proj" },
          { source: "/Users/dev/manual-folder/sub", name: "Spiral Core", path: "/Users/dev/nautilus-spiral" },
          { source: "/Users/dev/pinned-proj/sub", name: "Spiral Core", path: "/Users/dev/nautilus-spiral" },
          { source: "/Users/dev/overlap-a", name: "Spiral Core", path: "/Users/dev/nautilus-spiral" },
          { source: "/Users/dev/overlap-a/nested", name: "Spiral Core", path: "/Users/dev/nautilus-spiral" },
        ],
      },
    },
  };
  const jlReg = extractDeckProjectRegistry(jlBaseSettings);
  assert.equal(jlReg.journalLinks.length, 1, "only valid non-overlapping journalLinks are kept");
  assert.equal(jlReg.journalLinks[0].source, "/Users/dev/nautilus-worktree");
  assert.equal(resolveDeckProject(jlReg, { cwd: "/Users/dev/nautilus-worktree/packages/a" }).name, "Spiral Core");
  assert.equal(resolveDeckProject(jlReg, { cwd: "/Users/dev/nautilus-worktree/packages/a" }).info?.priority, "A");
  assert.equal(resolveDeckProject(jlReg, { cwd: "/Users/dev/nautilus-worktree", remoteHost: "devbox" }).name, "", "remoteHost skips local journalLinks");

  const snapNoLinks = {
    schemaVersion: 1,
    projects: [{ id: "path:/users/dev/nautilus-spiral", name: "Spiral Core", cwd: "/Users/dev/nautilus-spiral", priority: "A", notePath: "Projects/Spiral.md" }],
    hiddenPaths: [],
    hiddenNames: [],
    assignedBySid: {},
    sessionHighlights: {},
    sig: "base-sig",
  };
  const mergedSnapReg = normalizeProjectSnapshot(snapNoLinks, jlBaseSettings);
  assert.equal(resolveDeckProject(mergedSnapReg, { cwd: "/Users/dev/nautilus-worktree/sub" }).name, "Spiral Core");
  assert.notEqual(mergedSnapReg.sig, "base-sig", "sig reflects journalLinks");
  const roJl = new ReadOnlySnapshotAgentDeckAdapter(buildAgentDeckReadOnlySnapshot({ projectRegistry: mergedSnapReg }));
  assert.equal(roJl.getProjectRegistry()?.sig, mergedSnapReg.sig, "ReadOnlySnapshotAgentDeckAdapter preserves journalLinks sig");

  const jlBridge = new ObsidianAgentDeckBridge(() => ({
    settings: jlBaseSettings,
    spiralProjectSnapshot: () => snapNoLinks,
  }));
  assert.equal(resolveDeckProject(jlBridge.getProjectRegistry(), { cwd: "/Users/dev/nautilus-worktree/x" }).name, "Spiral Core");

  // 11. Startup-window resilience: no throw, no stale null/fallback memoization, no unhandled rejection
  let usageCalls = 0;
  let projCalls = 0;
  const raceDeck = {
    settings: jlBaseSettings,
    spiralUsageSnapshot: () => {
      usageCalls += 1;
      if (usageCalls === 1) throw new TypeError("Cannot read properties of undefined (reading 'days')");
      return { days: { "2026_12_21": { wall: 10, list: [] } }, agents: {}, enabledAgents: [] };
    },
    spiralProjectSnapshot: () => {
      projCalls += 1;
      if (projCalls === 1) throw new TypeError("Cannot read properties of undefined (reading 'sessions')");
      return snapNoLinks;
    },
    openProjectTaskBoard: () => Promise.reject(new Error("boom")),
  };
  const raceBridge = new ObsidianAgentDeckBridge(() => raceDeck);
  assert.equal(raceBridge.getAiUsageSnapshot("YYYY-MM-DD"), null, "startup throw returns null cleanly");
  assert.ok(raceBridge.getAiUsageSnapshot("YYYY-MM-DD")?.days?.["2026_12_21"], "null/error is never memoized; next call succeeds immediately");
  assert.equal(usageCalls, 2);
  const firstProj = raceBridge.getProjectRegistry();
  assert.equal(firstProj?.projects.some((p) => p.name === "Spiral Core"), true, "startup throw falls back to settings extraction");
  const secondProj = raceBridge.getProjectRegistry();
  assert.equal(projCalls, 2, "startup throw fallback is not memoized; next call retries live snapshot");
  assert.equal(secondProj?.sig.includes("base-sig"), true, "retry returns live snapshot merged with journalLinks");
  assert.equal(raceBridge.openProjectTaskBoard({ project: "Spiral Core" }), true, "rejected async board open is handled cleanly");

  // 12. Worktree repo hint rollup, strict known-project boundaries & period review uncategorized folding
  assert.equal(extractWorktreeRepoHint("/Users/dev/.cursor/worktrees/nautilus-spiral/abc"), "nautilus-spiral");
  assert.equal(extractWorktreeRepoHint("/Users/dev/.grokbuild/worktrees/agent-deck/run1"), "agent-deck");
  assert.equal(extractWorktreeRepoHint("/Users/dev/.grok-build/worktrees/agent-deck/run2"), "agent-deck");
  assert.equal(extractWorktreeRepoHint("C:\\Users\\dev\\.codex\\worktrees\\9f31\\nautilus-spiral\\src"), "nautilus-spiral");
  assert.equal(extractWorktreeRepoHint("/Users/dev/plain/repo"), "");

  const wtReg = extractDeckProjectRegistry({
    projectFolders: {
      "Spiral Core": "/Users/dev/nautilus-spiral",
      "Dup A": "/Users/dev/team-a/dup-repo",
      "Dup B": "/Users/dev/team-b/dup-repo",
      "Note Only": "",
    },
    ui: {
      sidebarProjects: {
        details: {
          "path:/private/tmp/hidden-wt": { hidden: "hidden-wt" },
          "project:Note Only": { priority: "B" },
        },
      },
    },
  });
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/.cursor/worktrees/nautilus-spiral/feat", dir: "feat" }).name,
    "Spiral Core",
    "worktree hint resolves renamed project via cwd basename",
  );
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/.codex/worktrees/abcd/dup-repo", dir: "dup-repo" }).name,
    "",
    "ambiguous worktree hint matching two roots does not guess",
  );
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/.grokbuild/worktrees/hidden-wt/s1", dir: "s1" }).hidden,
    true,
    "worktree of a hidden project is hidden",
  );
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/stray-clone/nautilus-spiral", dir: "nautilus-spiral" }).name,
    "",
    "unregistered directory sharing a registered basename does not hijack it",
  );
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/removed", assignedProject: { name: "Removed App", root: "/Users/dev/removed" } }).name,
    "",
    "removed assignedProject does not leak raw name under strict registry",
  );
  assert.deepEqual(
    resolveDeckProject(wtReg, { cwd: "/private/tmp/.cursor/worktrees/nautilus-spiral/feat", dir: "feat" }),
    { hidden: true, name: "", info: null },
    "temp worktree path must be excluded before worktree repo hint lookup",
  );
  assert.deepEqual(
    resolveDeckProject(wtReg, { cwd: "/var/folders/aa/bb/T/.codex/worktrees/1234/nautilus-spiral", dir: "nautilus-spiral" }),
    { hidden: true, name: "", info: null },
    "var/folders temp worktree path must be excluded before worktree repo hint lookup",
  );
  assert.equal(
    resolveDeckProject(wtReg, { cwd: "/Users/dev/nautilus-spiral", dir: "nautilus-spiral", remoteHost: "gpu-box" }).name,
    "",
    "remoteHost never collides with local visible projects",
  );
  assert.equal(
    resolveEffectiveAiProject(wtReg, { cwd: "/Users/dev/stray", dir: "stray" }, "stray").name,
    "",
  );
  assert.equal(
    resolveEffectiveAiProject(null, { cwd: "/Users/dev/stray", dir: "stray" }, "stray").name,
    "stray",
  );

  const strayRev = buildPeriodReview([{
    dayKey: "2026_12_14",
    dateStr: "2026-12-14",
    path: "日记/2026_12_14.md",
    content: "- DONE 09:00-10:00 Focus\n",
    bounds: { start: 8 * 60, end: 24 * 60 },
    aiDay: {
      wall: 90,
      agent: 90,
      list: [
        { sid: "reg1", cwd: "/Users/dev/nautilus-spiral", dir: "nautilus-spiral", agent: "claude", min: 50, out: 3000, turns: 4, segs: [[540, 590]] },
        { sid: "stray1", cwd: "/Users/dev/stray-sandbox", dir: "stray-sandbox", agent: "codex", min: 40, out: 2000, turns: 3, segs: [[600, 640]] },
      ],
    },
  }], { ...DEFAULTS }, { mode: "day", label: "2026-12-14", projectRegistry: wtReg });
  assert.equal(strayRev.agentInsights.alignment.totalSessions, 2);
  assert.equal(strayRev.agentInsights.alignment.totalAgentMin, 90);
  assert.equal(strayRev.agentInsights.projects.some((p) => p.name === "stray-sandbox"), false);
  const otherProj = strayRev.agentInsights.projects.find((p) => p.key === "__other__");
  assert.ok(otherProj && otherProj.agentMin === 40 && otherProj.tokens === 2000, "unregistered session folds into __other__ in period review");
  assert.equal(strayRev.agentInsights.switching.maxProjectsDay?.count, 1, "unregistered session does not inflate switching project count");

  console.log("PASS unit-deck-projects: registry, hidden filter, subdir rollup, mismatch signal, AI goals injection, Windows paths, journalLinks & startup race resilience verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
