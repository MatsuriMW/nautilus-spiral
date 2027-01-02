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
    spiral2d,
    projection25d,
    spiral25d,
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
    gameCore,
    visualThemes,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal-edits.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/priority.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-math.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-2d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/projection-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-25d.js")).href),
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
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/game-core.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/visual-themes.js")).href),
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

  // 3b. 2.5D projection, workload relief slices (AI/human/note pulses, stable scale, ruler & angle)
  assert.equal(constants.createDefaults().spiralDepth25d, false);
  assert.equal(constants.createDefaults().spiral25dAngle, "iso");
  assert.equal(constants.createDefaults().visualTheme, "paper");

  assert.equal(visualThemes.normalizeVisualTheme("INK-DARK"), "ink-dark");
  assert.equal(visualThemes.normalizeVisualTheme("unknown"), "paper");
  {
    const paperL = visualThemes.resolveVisualThemeMaterial("paper", false);
    const paperD = visualThemes.resolveVisualThemeMaterial("paper", true);
    const inkInLightHost = visualThemes.resolveVisualThemeMaterial("ink-dark", false);
    const inkInDarkHost = visualThemes.resolveVisualThemeMaterial("ink-dark", true);
    const parchL = visualThemes.resolveVisualThemeMaterial("parchment", false);
    const vividL = visualThemes.resolveVisualThemeMaterial("vivid", false);
    assert.equal(paperL.isDarkSurface, false);
    assert.equal(paperL.workedMix, 0.52);
    assert.equal(paperL.doneMix, 0.66);
    assert.equal(paperL.planMix, 0.84);
    assert.equal(paperD.isDarkSurface, true);
    assert.equal(inkInLightHost.isDarkSurface, true, "ink-dark forces dark stage surface even in light Obsidian");
    assert.equal(inkInLightHost.workedMix, 0.72);
    for (const k of [
      "lightHex", "shadeHex", "planMix", "workedMix", "doneMix", "wallOut", "wallIn", "wallCap",
      "ridgeMix", "ridgeAlpha", "lightStrength",
      "overviewMix", "overviewSatBoost", "overviewLightBoost", "overviewWallOut", "overviewWallIn", "overviewWallCap",
    ]) {
      assert.equal(paperD[k], inkInDarkHost[k], `auto-dark default paper matches ink-dark on ${k}`);
    }
    assert.equal(parchL.workedMix, 0.54);
    assert.equal(vividL.workedMix, 0.76);
    assert.equal(paperL.overviewMix, 0.88);
    assert.equal(paperL.overviewWallOut, 0.84);
  }
  {
    const liftedAi = projection25d.liftCssColorHsl("#d97757", 0.16, 0.11);
    const [lr, lg, lb] = projection25d.parseCssColorToRgb(liftedAi);
    assert.ok(lr > lg && lg > lb, "liftCssColorHsl preserves warm coral channel order");
    const gray = projection25d.liftCssColorHsl("#8b919d", 0.25, 0.08);
    const [gr, gg, gb] = projection25d.parseCssColorToRgb(gray);
    assert.ok(Math.max(gr, gg, gb) - Math.min(gr, gg, gb) <= 22, "liftCssColorHsl avoids over-saturating near-gray fallbacks");
    assert.equal(projection25d.liftCssColorHsl("not-a-color", 0.1, 0.1), "not-a-color");
  }
  {
    const kLeft = projection25d.computeSliceLightK(10, 50, 10, 60, 25, 50, 25, 60, true);
    const kRight = projection25d.computeSliceLightK(25, 50, 25, 60, 10, 50, 10, 60, true);
    assert.ok(kLeft > 0.5 && kLeft <= 1, "left-facing outer wall receives positive key light");
    assert.ok(kRight < -0.5 && kRight >= -1, "right-facing outer wall receives negative shade factor");
  }
  const [px25, py25] = spiralMath.projectSpiral25d(210, 240, 0, { c: 160, pitch: spiralMath.SPIRAL_25D_PITCH });
  const [ux25, uy25] = spiralMath.unprojectSpiral25d(px25, py25, { c: 160, pitch: spiralMath.SPIRAL_25D_PITCH });
  assert.ok(Math.abs(ux25 - 210) < 1e-9 && Math.abs(uy25 - 240) < 1e-9, "2.5D ground unprojection must round-trip");
  assert.equal(spiralMath.SPIRAL_25D_ZOOM_MIN, 1);
  assert.equal(spiralMath.SPIRAL_25D_ZOOM_MAX, 6);
  for (const [yawT, zoomT] of [[0, 1], [0.85, 1.65], [-2.4, 4.5]]) {
    const [cx, cy] = spiralMath.projectSpiral25d(160, 160, 25, { c: 160, pitch: spiralMath.SPIRAL_25D_PITCH, yaw: yawT, zoom: zoomT });
    assert.equal(cx, 160, "2.5D center Z-axis must stay pinned at x = c");
    assert.ok(cy < 160, "upright center axis extends strictly upward");
    const [rx, ry] = spiralMath.projectSpiral25d(225, 195, 0, { c: 160, pitch: spiralMath.SPIRAL_25D_PITCH, yaw: yawT, zoom: zoomT });
    const [bx, by] = spiralMath.unprojectSpiral25d(rx, ry, { c: 160, pitch: spiralMath.SPIRAL_25D_PITCH, yaw: yawT, zoom: zoomT });
    assert.ok(Math.abs(bx - 225) < 1e-8 && Math.abs(by - 195) < 1e-8, "2.5D yaw+zoom ground unprojection must round-trip");
  }
  const clampedMin = spiralMath.clampSpiral25dCam({ yaw: 0, zoom: 0.5, panX: 40, panY: -40 });
  assert.equal(clampedMin.zoom, 1);
  assert.equal(clampedMin.panX, 0);
  assert.equal(clampedMin.panY, 0);
  const clampedCam = spiralMath.clampSpiral25dCam({ yaw: Math.PI * 3, zoom: 10, panX: 5000, panY: -5000 });
  assert.ok(clampedCam.yaw <= Math.PI && clampedCam.yaw >= -Math.PI);
  assert.equal(clampedCam.zoom, 6);
  assert.ok(clampedCam.panX > 0 && clampedCam.panX <= (6 - 1) * 145);
  assert.ok(clampedCam.panY < 0 && clampedCam.panY >= -(6 - 1) * 145);
  const scaledHull = spiralMath.scaleHull2d([{ x: 180, y: 150 }], 2.5, 160);
  assert.deepEqual(scaledHull, [{ x: 210, y: 135 }]);
  assert.deepEqual(spiralMath.scaleHull2d([{ x: 180, y: 150 }], 2.5, 160, 12, -8), [{ x: 222, y: 127 }]);

  // Shared 2.5D projection, camera clamping & Windows wheel classification
  {
    const cam0 = projection25d.clampTurntable25dCam({ yaw: Math.PI, zoom: 1, panX: -10, panY: -0 }, { zoomMin: 0.75, zoomMax: 4.5, panScale: 280 });
    assert.equal(cam0.yaw, Math.PI);
    assert.ok(Object.is(cam0.panX, 0) && Object.is(cam0.panY, 0), "pan -0 normalized to +0");
    const [ox, oy] = projection25d.projectOrigin25d(60, -40, 12, { cx: 320, cy: 320, pitch: 0.68, cosY: Math.cos(0.7), sinY: Math.sin(0.7), zoom: 1.5, panX: 10, panY: -8 });
    const [gx, gy] = projection25d.unprojectOrigin25d(ox, oy + 12 * 1.5, { cx: 320, cy: 320, pitch: 0.68, cosY: Math.cos(0.7), sinY: Math.sin(0.7), zoom: 1.5, panX: 10, panY: -8 });
    assert.ok(Math.abs(gx - 60) < 1e-8 && Math.abs(gy - (-40)) < 1e-8, "origin 2.5D unprojection round-trips");

    const notch = projection25d.classifyWheel25d({ deltaX: 0, deltaY: 120, deltaMode: 0, shiftKey: false, ctrlKey: false });
    const trackpad = projection25d.classifyWheel25d({ deltaX: 0, deltaY: 20.5, deltaMode: 0, shiftKey: false, ctrlKey: false });
    const lineWin = projection25d.classifyWheel25d({ deltaX: 0, deltaY: 3, deltaMode: 1, shiftKey: false, ctrlKey: false });
    assert.equal(notch.kind, "zoom");
    assert.ok(notch.factor > 0.8 && notch.factor < 0.9, `Windows ±120 notch softened (${notch.factor})`);
    assert.equal(trackpad.kind, "zoom");
    assert.equal(lineWin.kind, "zoom");
    const shiftYaw = projection25d.classifyWheel25d({ deltaX: 0, deltaY: 120, deltaMode: 0, shiftKey: true, ctrlKey: false });
    assert.equal(shiftYaw.kind, "yaw");
    assert.ok(shiftYaw.deltaYaw > 0.4, "Shift+vertical wheel triggers turntable yaw on Windows mice");
    const swipeYaw = projection25d.classifyWheel25d({ deltaX: -24, deltaY: 2, deltaMode: 0, shiftKey: false, ctrlKey: false });
    assert.equal(swipeYaw.kind, "yaw");
    assert.equal(projection25d.mixCssColors("#ff0000", "rgb(0, 0, 255)", 0.5), "rgb(128, 0, 128)");
    assert.deepEqual(projection25d.parseCssColorToRgb("color(srgb 0.5 0.25 1)"), [128, 64, 255]);
    assert.equal(projection25d.mixCssColors("color(srgb 1 0 0)", "#0000ff", 0.5), "rgb(128, 0, 128)");
    const squareHull = projection25d.computeConvexHull2d([
      { x: 100, y: 100 }, { x: 200, y: 100 }, { x: 200, y: 200 }, { x: 100, y: 200 }, { x: 150, y: 150 },
    ]);
    assert.equal(squareHull.length, 4);
    assert.equal(projection25d.isPointInConvexHull(96, 150, squareHull, 6), true, "within pad tolerance");
    assert.equal(projection25d.isPointInConvexHull(92, 150, squareHull, 6), false, "beyond pad tolerance");
  }

  // Minute-level AI pulse creates peaks inside ONE continuous AI session without needing idle gaps
  const singleSessProf = spiralMath.buildSpiralWorkloadProfile({
    S: 480,
    E: 960,
    items: [{ kind: "task", state: "done", label: "连续开发", segments: [[600, 660]], actual: [600, 660], doneAt: 660 }],
    aiDay: {
      list: [{ sid: "s-one", agent: "claude", min: 60, out: 15000, fresh: 2000, segs: [[600, 660]] }],
      pulses: [[605, 80, 1], [630, 12000, 6], [650, 120, 1]],
    },
  });
  assert.ok(singleSessProf.heightAt(632) - singleSessProf.heightAt(615) > 8, "minute-level AI pulse must peak inside single continuous session");
  assert.equal(singleSessProf.describeAt(632).human, true);
  assert.equal(singleSessProf.describeAt(632).aiSessions, 1);
  assert.ok(singleSessProf.describeAt(632).aiTok >= 12000);

  // Pure-human block with clocked humanSegs, subtask doneAt & notePulses + sync storm cap
  const pureHumanProf = spiralMath.buildSpiralWorkloadProfile({
    S: 480,
    E: 960,
    items: [
      { kind: "task", state: "done", label: "深度写作", segments: [[600, 720]], clock: { humanSegs: [[660, 700]] }, doneAt: 720 },
      { kind: "task", state: "done", indent: 4, label: "完成第一章", segments: [[625, 635]], doneAt: 635 },
    ],
    notePulses: Array.from({ length: 20 }, () => 680),
  });
  assert.ok(pureHumanProf.heightAt(680) > pureHumanProf.heightAt(610), "pure-human block must elevate over clocked/subtask/note pulses");
  assert.ok(pureHumanProf.loadAt(680) <= 2.6, "note pulse bulk-sync storm must stay capped");
  assert.equal(pureHumanProf.describeAt(680).notes, 20);

  // Stable cross-day scale: solo 1.0 human focus keeps identical height on quiet day vs 3.0-load busy day
  const quietProf = spiralMath.buildSpiralWorkloadProfile({
    S: 480,
    E: 960,
    items: [{ kind: "task", state: "done", label: "独立写作", segments: [[600, 660]], doneAt: 660 }],
  });
  const busyProf = spiralMath.buildSpiralWorkloadProfile({
    S: 480,
    E: 960,
    items: [
      { kind: "task", state: "done", label: "独立写作", segments: [[600, 660]], doneAt: 660 },
      { kind: "task", state: "done", label: "高峰协作", segments: [[720, 780]], doneAt: 780 },
    ],
    pomoRanges: [[720, 780]],
    reviewArcs: [[720, 780]],
  });
  assert.ok(Math.abs(quietProf.heightAt(630) - busyProf.heightAt(630)) < 0.01, "1x baseline height stays stable below refPeak");

  const reliefItems = [
    { kind: "task", state: "done", label: "深耕开发", segments: [[600, 660]], actual: [600, 660], doneAt: 660, lane: 0 },
    { kind: "task", state: "done", game: true, label: "🎮 休闲", segments: [[660, 700]], actual: [660, 700], doneAt: 700, lane: 0 },
    { kind: "log", label: "阶段节点", start: 630, lane: 0 },
  ];
  const reliefFuture = { kind: "task", state: "open", label: "后续计划", dur: 40, workedN: 0, segments: [[720, 760]], lane: 0 };
  const reliefScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    items: reliefItems,
    plan: { free: [[760, 900]], queue: [reliefFuture], suspended: [] },
    orphans: [],
    cfg: {
      ...cfg,
      spiralDepth25d: true,
      spiral25dAngle: "high",
      pomodoroHistory: { "2026-11-28": [{ start: 625, end: 645, minutes: 20 }] },
    },
    bounds: {},
    now: 710,
    dayRel: 0,
    aiDay: {
      by: { claude: { segs: [[620, 640]], wall: 20, out: 12000 } },
      list: [{ sid: "s-relief", agent: "claude", min: 20, out: 12000, fresh: 2000, segs: [[620, 640]] }],
      segs: [[620, 640]],
    },
  });
  const workSeg25d = reliefScene.segments.find((s) => s.item === reliefItems[0]);
  const gameSeg25d = reliefScene.segments.find((s) => s.item === reliefItems[1]);
  const futureSeg25d = reliefScene.segments.find((s) => s.item === reliefFuture);
  assert.ok(workSeg25d?.slices25d?.length >= 4, "worked segment must be subdivided into 2.5D slices");
  assert.ok(workSeg25d.slices25d.some((sl) => !sl.flat && sl.zMax > 0 && sl.moment && sl.ridgeBackD), "extruded slices carry moment & back ridge");
  const workHeights = workSeg25d.slices25d.map((sl) => sl.zAvg);
  assert.ok(Math.max(...workHeights) - Math.min(...workHeights) > 5, "single segment must show intra-segment height relief from workload bursts");
  assert.ok(gameSeg25d.slices25d.every((sl) => sl.flat) && gameSeg25d.maxZ25d === 0, "leisure game segment must stay flat");
  assert.ok(futureSeg25d.slices25d.every((sl) => sl.flat) && futureSeg25d.maxZ25d === 0, "unworked future task must stay flat");
  assert.equal(reliefScene.angle25d, "high");
  assert.equal(reliefScene.ruler25d?.ticks?.length, 3);
  assert.ok(Array.isArray(reliefScene.hull2d) && reliefScene.hull2d.length >= 3, "2.5D scene exposes silhouette convex hull");
  const spunFrame = reliefScene.reproject25d({ yaw: 1.2, zoom: 1.5 });
  assert.ok(spunFrame.tracks.mainPath && spunFrame.tracks.mainPath !== reliefScene.tracks.mainPath, "reproject25d rotates track path");
  assert.equal(spunFrame.center.x, 160, "rotated frame keeps center anchored");
  assert.ok(Array.isArray(spunFrame.hull2d) && spunFrame.hull2d.length >= 3, "rotated frame recomputes hull2d");

  const labeled25dScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    items: reliefItems,
    plan: { free: [[760, 900]], queue: [reliefFuture], suspended: [] },
    orphans: [],
    cfg: {
      ...cfg,
      spiralDepth25d: true,
      spiral25dAngle: "high",
      showSpiralLabels: "always",
    },
    bounds: {},
    now: 710,
    dayRel: 0,
    containerW: 600,
  });
  const baseCand = labeled25dScene.labelCandidates.find((c) => c.item === reliefItems[0]);
  const flippedFrame = labeled25dScene.reproject25d({ yaw: Math.PI, zoom: 1 });
  const flippedCand = flippedFrame.labelCandidates.find((c) => c.item === reliefItems[0]);
  assert.ok(baseCand && flippedCand, "2.5D scene preserves label candidates across yaw reprojection");
  assert.ok(
    Math.abs((flippedCand.midAngle - baseCand.midAngle) - Math.PI) < 1e-6,
    "2.5D labelCandidate midAngle rotates by cam.yaw so outer labels stay aligned with segments",
  );

  // Skeleton + projectSpiral25dSlices parity, mesh25d gating, zero-callback reproject25d, and orbit moving/settle contract
  {
    const skGeom = spiralMath.spiralGeometry(480, 960);
    const skWl = spiralMath.buildSpiralWorkloadProfile({
      S: 480,
      E: 960,
      items: reliefItems,
      plan: { free: [[760, 900]], queue: [reliefFuture], suspended: [] },
      orphans: [],
      now: 710,
      dayRel: 0,
    });
    const skOpts = { start: 600, end: 660, laneOffset: 0, extruded: true, activeEnd: 660, geom: skGeom, workload: skWl, c: 160, pitch: 0.68, maxZ: 44 };
    const skeleton = spiral25d.buildSpiral25dSliceSkeleton(skOpts);
    assert.ok(skeleton.runs[0].m < Math.ceil(60 / 3), `adaptive flat-plateau simplification compacts 60m span (${skeleton.runs[0].m} < 20)`);
    for (const testYaw of [0, 1.1]) {
      assert.deepEqual(
        spiral25d.projectSpiral25dSlices(skeleton, { c: 160, pitch: 0.68, yaw: testYaw, zoom: 1 }),
        spiralMath.buildSpiral25dSlices({ ...skOpts, yaw: testYaw, zoom: 1 }),
        `skeleton projection matches buildSpiral25dSlices at yaw=${testYaw}`,
      );
    }

    assert.deepEqual(
      spiral25d.projectSpiral25dSlices({}, { c: 160, pitch: 0.68, yaw: 0, zoom: 1 }),
      [],
      "partial skeleton defaults missing runs/flatRibbons to empty arrays",
    );
    const projectedSlices = spiral25d.projectSpiral25dSlices(skeleton, { c: 160, pitch: 0.68, yaw: 0, zoom: 1 });
    const extrudedSlice = projectedSlices.find((s) => !s.flat);
    assert.ok(extrudedSlice, "expected extruded slice from skeleton projection");
    assert.ok(
      Number.isFinite(extrudedSlice.minX) && extrudedSlice.minX <= extrudedSlice.maxX
        && Number.isFinite(extrudedSlice.minY) && extrudedSlice.minY <= extrudedSlice.maxY,
      "extruded slice includes finite 2D screen bounding box",
    );
    assert.ok(Number.isFinite(extrudedSlice.lightK) && Math.abs(extrudedSlice.lightK) <= 1, "extruded slice emits bounded lightK");
    const hoveredTarget = [{ flat: false, sortY: 100, minX: 200, maxX: 230, minY: 80, maxY: 120 }];
    assert.equal(
      spiral25d.isSliceOccludingTarget({ flat: false, sortY: 160, minX: 50, maxX: 90, minY: 90, maxY: 130 }, hoveredTarget),
      false,
      "foreground slice on opposite side without X overlap should not be marked occluding",
    );
    assert.equal(
      spiral25d.isSliceOccludingTarget({ flat: false, sortY: 140, minX: 210, maxX: 240, minY: 95, maxY: 135 }, hoveredTarget),
      true,
      "foreground slice overlapping hovered screen box should be marked occluding",
    );
    assert.equal(
      spiral25d.isSliceOccludingTarget({ flat: false, sortY: 90, minX: 210, maxX: 240, minY: 95, maxY: 135 }, hoveredTarget),
      false,
      "slice painted behind hovered slice should not be marked occluding",
    );

    assert.ok(reliefScene.mesh25d && reliefScene.mesh25d.segments.length === reliefScene.segments.length, "2.5D scene exposes mesh25d");
    const flat2dCheck = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: reliefItems,
      plan: { free: [[760, 900]], queue: [reliefFuture], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: false },
      bounds: {},
      now: 710,
      dayRel: 0,
    });
    assert.equal(flat2dCheck.mesh25d, undefined, "2D scene omits mesh25d");

    let deckCalls = 0;
    let aiCalls = 0;
    const cachedScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: reliefItems,
      plan: { free: [[760, 900]], queue: [reliefFuture], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: true, showSpiralLabels: "always" },
      bounds: {},
      now: 710,
      dayRel: 0,
      containerW: 600,
      deckStateOf: () => { deckCalls++; return null; },
      aiOf: () => { aiCalls++; return []; },
    });
    const deckBefore = deckCalls;
    const aiBefore = aiCalls;
    const fastFrame = cachedScene.reproject25d({ yaw: 1.2, zoom: 1.5 });
    assert.equal(deckCalls, deckBefore, "cached reproject25d does not re-call deckStateOf");
    assert.equal(aiCalls, aiBefore, "cached reproject25d does not re-call aiOf");
    assert.notEqual(fastFrame.tracks.mainPath, cachedScene.tracks.mainPath, "cached reproject25d rotates tracks.mainPath");
    assert.ok(fastFrame.segments.length === cachedScene.segments.length && fastFrame.labelCandidates.length === cachedScene.labelCandidates.length);
    assert.ok(Array.isArray(fastFrame.hull2d) && fastFrame.hull2d.length >= 3);
  }

  // Plan B: Z-axis stacked relief for overlapping/concurrent tasks
  const stackContainA = { kind: "task", state: "done", label: "主开发", segments: [[600, 660]], actual: [600, 660], doneAt: 660, lane: 0 };
  const stackContainB = { kind: "task", state: "done", label: "并行评审", segments: [[620, 640]], actual: [620, 640], doneAt: 640, lane: 1 };
  const containScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    items: [stackContainA, stackContainB],
    plan: { free: [[660, 900]], queue: [], suspended: [] },
    orphans: [],
    cfg: { ...cfg, spiralDepth25d: true, showSpiralLabels: "always" },
    bounds: {},
    now: 710,
    dayRel: 0,
    containerW: 600,
  });
  const segContainA = containScene.segments.find((s) => s.item === stackContainA);
  const segContainB = containScene.segments.find((s) => s.item === stackContainB);
  assert.ok(segContainA.slices25d.every((sl) => (sl.zBotAvg || 0) === 0), "longer base task stays grounded");
  const overlapSlicesA = segContainA.slices25d.filter((sl) => !sl.flat && sl.start >= 620 && sl.end <= 640);
  const overlapSlicesB = segContainB.slices25d.filter((sl) => !sl.flat);
  assert.ok(overlapSlicesA.length > 0 && overlapSlicesB.length > 0, "containment overlap emits stacked slices");
  assert.ok(overlapSlicesB.every((sl) => sl.zBotAvg > 0), "nested shorter task stacks above ground");
  assert.ok(
    Math.abs(overlapSlicesB[0].zBotAvg - overlapSlicesA[0].zAvg) < 0.05,
    "upper layer bottom height matches lower layer roof height with zero gap",
  );
  assert.ok(
    Math.abs(overlapSlicesB[0].sortY - overlapSlicesA[0].sortY) < 1e-4,
    "stacked layers share identical ground-plane sortY",
  );
  const candContainA = containScene.labelCandidates.find((c) => c.item === stackContainA);
  const candContainB = containScene.labelCandidates.find((c) => c.item === stackContainB);
  assert.ok(candContainB.anchorY < candContainA.anchorY, "upper stacked task label anchors visually above base task");

  const stackStagA = { kind: "task", state: "done", label: "错峰任务A", segments: [[600, 660]], actual: [600, 660], doneAt: 660 };
  const stackStagB = { kind: "task", state: "done", label: "错峰任务B", segments: [[630, 690]], actual: [630, 690], doneAt: 690 };
  const stagScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    items: [stackStagA, stackStagB],
    plan: { free: [[690, 900]], queue: [], suspended: [] },
    orphans: [],
    cfg: { ...cfg, spiralDepth25d: true },
    bounds: {},
    now: 710,
    dayRel: 0,
  });
  const segStagB = stagScene.segments.find((s) => s.item === stackStagB);
  const stagOverlap = segStagB.slices25d.filter((sl) => sl.end <= 660.5);
  const stagSolo = segStagB.slices25d.filter((sl) => sl.start >= 659);
  assert.ok(stagOverlap.length > 0 && stagOverlap.every((sl) => sl.zBotAvg > 0), "staggered task stacks above A during overlap");
  assert.ok(stagSolo.length > 0 && stagSolo.every((sl) => sl.zBotAvg === 0), "staggered task drops cleanly to ground after A ends");

  const flatGameItem = { kind: "task", state: "done", game: true, label: "🎮 游戏", segments: [[610, 650]], actual: [610, 650], doneAt: 650 };
  const extrudedWorkItem = { kind: "task", state: "done", label: "正经干活", segments: [[600, 660]], actual: [600, 660], doneAt: 660 };
  const flatMixedScene = spiralScene.buildSpiralScene({
    dayKey: "2026-11-28",
    items: [extrudedWorkItem, flatGameItem],
    plan: { free: [[660, 900]], queue: [], suspended: [] },
    orphans: [],
    cfg: { ...cfg, spiralDepth25d: true },
    bounds: {},
    now: 710,
    dayRel: 0,
  });
  const flatMixedGame = flatMixedScene.segments.find((s) => s.item === flatGameItem);
  const flatMixedWork = flatMixedScene.segments.find((s) => s.item === extrudedWorkItem);
  assert.ok(flatMixedGame.slices25d.every((sl) => sl.flat && sl.zMax === 0), "overlapping game segment stays flat");
  assert.ok(flatMixedWork.slices25d.every((sl) => (sl.zBotAvg || 0) === 0), "flat segment never lifts overlapping extruded task");

  // 2D view B+C: dominant main band + outer concurrency contours, stream rail, golden 2-turn folding & packed AI lanes
  {
    const ov2dA = { kind: "task", state: "done", label: "主任务", segments: [[600, 660]], actual: [600, 660], doneAt: 660 };
    const ov2dB = { kind: "task", state: "done", label: "重叠任务1", segments: [[615, 635]], actual: [615, 635], doneAt: 635 };
    const ov2dC = { kind: "task", state: "done", label: "重叠任务2", segments: [[640, 655]], actual: [640, 655], doneAt: 655 };
    const ov2dSolo = { kind: "task", state: "done", label: "独立任务", segments: [[720, 750]], actual: [720, 750], doneAt: 750 };
    const ov2dPairScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [ov2dA, ov2dB, ov2dSolo],
      plan: { free: [[660, 720], [750, 900]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: false },
      bounds: {},
      now: 710,
      dayRel: 0,
    });
    const seg2dA = ov2dPairScene.segments.find((s) => s.item === ov2dA);
    const seg2dB = ov2dPairScene.segments.find((s) => s.item === ov2dB);
    const seg2dSolo = ov2dPairScene.segments.find((s) => s.item === ov2dSolo);
    assert.equal(seg2dA.role2d, "main", "dominant task remains unbroken on 2D main band");
    assert.equal(seg2dA.slices2d.length, 1, "dominant task emits single unbroken main ribbon");
    assert.equal(seg2dA.slices2d[0].kind, "main");
    assert.match(seg2dA.slices2d[0].d, /^M .+ Z$/);
    assert.equal(seg2dB.role2d, "contour", "overlapping secondary task steps cleanly onto outer contour");
    assert.equal(seg2dB.slices2d[0].kind, "contour");
    assert.equal(seg2dB.slices2d[0].level, 1);
    assert.ok(seg2dB.slices2d[0].drIn > seg2dA.slices2d[0].drOut, "contour halo sits cleanly outside main band");
    assert.equal(seg2dSolo.role2d, "main");
    assert.equal(seg2dSolo.slices2d[0].kind, "main");

    const ov2dThreeScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [ov2dA, ov2dB, ov2dC],
      plan: { free: [[660, 900]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: false },
      bounds: {},
      now: 710,
      dayRel: 0,
    });
    const triA = ov2dThreeScene.segments.find((s) => s.item === ov2dA);
    const triB = ov2dThreeScene.segments.find((s) => s.item === ov2dB);
    const triC = ov2dThreeScene.segments.find((s) => s.item === ov2dC);
    assert.equal(triA.role2d, "main");
    assert.equal(triB.slices2d[0].level, 1);
    assert.equal(triC.slices2d[0].level, 1, "disjoint secondary tasks reuse contour level 1");

    // Long overlapping background stream promotes to outer companion rail while solo 6h task or event stays on main
    const bgLongAuto = { kind: "task", state: "done", auto: true, label: "后台长流", segments: [[480, 1409]], actual: [480, 1409], doneAt: 1409 };
    const dayWork = { kind: "task", state: "done", label: "主线开发", segments: [[540, 720]], actual: [540, 720], doneAt: 720, mainA: true };
    const longEvent = { kind: "event", state: "done", label: "全天会议", start: 480, end: 960 };
    const streamScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [bgLongAuto, dayWork, longEvent],
      plan: { free: [[720, 900]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, dayStart: 8, dayEnd: 24, spiralDepth25d: false },
      bounds: {},
      now: 1000,
      dayRel: 0,
    });
    const streamSeg = streamScene.segments.find((s) => s.item === bgLongAuto);
    const evSeg = streamScene.segments.find((s) => s.item === longEvent);
    assert.equal(streamSeg.role2d, "stream", "long overlapping background task promotes to outer stream rail");
    assert.equal(streamSeg.slices2d[0].kind, "stream");
    assert.equal(streamSeg.streamDots?.length, 2);
    assert.equal(evSeg.role2d, "main", "fixed events never demote to stream rail");

    const soloLongTask = { kind: "task", state: "done", label: "独立长任务", segments: [[540, 900]], actual: [540, 900], doneAt: 900 };
    const soloLongScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [soloLongTask],
      plan: { free: [[900, 960]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, dayStart: 8, dayEnd: 24, spiralDepth25d: false },
      bounds: {},
      now: 1000,
      dayRel: 0,
    });
    assert.equal(soloLongScene.segments[0].role2d, "main", "non-overlapping long task stays on main band");

    // Heavy 6-way simultaneous concurrency stays inside radial pitch budget without squashing main band
    const heavyItems = Array.from({ length: 6 }, (_, idx) => ({
      kind: "task",
      state: "done",
      label: `并发任务${idx}`,
      segments: [[600, 720]],
      actual: [600, 720],
      doneAt: 720,
      ...(idx === 0 ? { mainA: true } : {}),
    }));
    const heavyScene = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: heavyItems,
      plan: { free: [[720, 900]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, dayStart: 8, dayEnd: 24, spiralDepth25d: false },
      bounds: {},
      now: 1000,
      dayRel: 0,
    });
    assert.ok(heavyScene.tracks.trackWidth >= 10.5, `bold main band preserved under 6-way concurrency (${heavyScene.tracks.trackWidth})`);
    assert.ok(
      heavyScene.geometry.metrics2d.outerReach + heavyScene.geometry.metrics2d.innerReach < heavyScene.geometry.metrics2d.pitch,
      "outer contour + inner AI reach strictly fit within turn pitch",
    );

    // Golden 2-turn folding for sparse post-midnight tasks vs dense overnight retention
    const sparseLateCfg = { ...cfg, dayStart: 8, dayEnd: 32, dayCutoff: 0, spiralDepth25d: false };
    const midTask1 = { kind: "task", state: "done", label: "界面颜色设计吐槽", segments: [[2, 26]], actual: [2, 26], doneAt: 26 };
    const midTask2 = { kind: "task", state: "done", label: "继续往下做", segments: [[3, 26]], actual: [3, 26], doneAt: 26 };
    const dayTask = { kind: "task", state: "done", label: "白天主力", segments: [[600, 720]], actual: [600, 720], doneAt: 720 };
    const foldedScene = spiralScene.buildSpiralScene({
      dayKey: "2026-12-15",
      items: [midTask1, midTask2, dayTask],
      plan: { free: [[720, 1200]], queue: [], suspended: [] },
      orphans: [],
      cfg: sparseLateCfg,
      bounds: {},
      now: 900,
      dayRel: -1,
    });
    assert.deepEqual(foldedScene.bounds, { S: 0, E: 1920, S1: 480, E1: 1920, S0: 480, E0: 1920, expanded: true });
    assert.deepEqual(foldedScene.geometry.dialBounds, { S: 480, E: 1920 });
    assert.equal(foldedScene.geometry.metrics2d.turns, 2);
    assert.ok(foldedScene.geometry.metrics2d.pitch >= 45);
    assert.ok(foldedScene.tracks.overflowBefore, "sparse midnight tasks emit docked overflowBefore badge");
    assert.equal(foldedScene.tracks.overflowBefore.count, 2);
    assert.equal(foldedScene.tracks.overflowBefore.totalMin, 24);
    assert.ok(Number.isFinite(foldedScene.tracks.overflowBefore.x) && Number.isFinite(foldedScene.tracks.overflowBefore.y));
    assert.equal(foldedScene.segments.some((s) => s.item === midTask1 || s.item === midTask2), false, "folded tasks move to capsule badge");

    const denseEarlyTask = { kind: "task", state: "done", label: "通宵上线", segments: [[60, 420]], actual: [60, 420], doneAt: 420 };
    const unfoldedScene = spiralScene.buildSpiralScene({
      dayKey: "2026-12-15",
      items: [denseEarlyTask, dayTask],
      plan: { free: [[720, 1200]], queue: [], suspended: [] },
      orphans: [],
      cfg: sparseLateCfg,
      bounds: {},
      now: 900,
      dayRel: -1,
    });
    assert.deepEqual(unfoldedScene.geometry.dialBounds, { S: 60, E: 1920 }, "dense early work (>120m) stays unfolded on dial");
    assert.equal(unfoldedScene.tracks.overflowBefore, null);

    // Disjoint AI agents pack onto lane 0
    const packedAi = spiral2d.packSpiral2dAiLanes([
      ["claude", { segs: [[500, 560]] }],
      ["codex", { segs: [[600, 660]] }],
      ["workbuddy", { segs: [[700, 760]] }],
    ], { dialS: 480, dialE: 1920, maxLanes: 3 });
    assert.equal(packedAi.laneCount, 1);
    assert.ok(packedAi.arcs.every((a) => a.lane === 0));

    // Cross-day projection remains intact beyond autoLogState's 14-day window via crossDaySids & shortSids
    const { ReadOnlySnapshotAgentDeckAdapter } = require("../src/protocol/agent-deck.js");
    const { crossDayRefCount, deckCrossDaySig, isCrossDaySession, projectDeckWork } = require("../src/core/deck-work.js");
    const oldSid = "11111111-2222-3333-4444-555555555555";
    const oldShortSid = "abc123defg";
    const snapAdapter = new ReadOnlySnapshotAgentDeckAdapter({
      days: {
        "2026_11_01": {
          wall: 40,
          segs: [[600, 640]],
          list: [{ sid: oldSid, agent: "claude", title: "历史跨日会", out: 200, fresh: 50, segs: [[600, 640]] }],
        },
        "2026_11_02": {
          wall: 20,
          segs: [[900, 920]],
          list: [{ sid: oldSid, agent: "claude", title: "历史跨日会", out: 100, fresh: 20, segs: [[900, 920]] }],
        },
      },
      autoLogState: {}, // expired past 14-day window
      shortSids: { [oldSid]: oldShortSid },
    });
    const deckSnap = snapAdapter.getAiUsageSnapshot();
    const { projectAiDay } = require("../src/core/ai-core.js");
    const d1Day = projectAiDay(deckSnap.days["2026_11_01"], cfg);
    assert.equal(d1Day.crossDaySids[oldSid], oldShortSid);
    assert.equal(isCrossDaySession(d1Day, oldSid), true);
    assert.equal(isCrossDaySession(d1Day, "missing-sid"), false);
    assert.equal(crossDayRefCount(d1Day), 1);
    assert.notEqual(
      cacheSig.fingerprintAiDay(d1Day),
      cacheSig.fingerprintAiDay({ ...d1Day, crossDaySids: {} }),
      "fingerprintAiDay invalidates when crossDaySids changes even without deckBlockKeys",
    );
    assert.ok(deckCrossDaySig(d1Day).includes(oldShortSid));

    const d1Lines = [
      "- DONE 🤖 历史跨日会 ^oldblk1",
      `\t- 🔗 [Claude：历史跨日会](claude://resume?session=${oldSid})`,
      "\t- ⏱ 10:00–10:40、次日 15:00–15:20 · 共 1h · Claude <!-- ad-clock:deadbeef -->",
    ];
    const d1Items = journal.parseJournal(d1Lines.join("\n"), cfg);
    const d1Cont = projectDeckWork(d1Items, d1Lines, d1Day);
    assert.deepEqual(d1Cont, []);
    assert.deepEqual(d1Items[0].clock.segs, [[600, 640]], "origin day slices back to origin-day segments even without autoLogState");

    const d2Day = projectAiDay(deckSnap.days["2026_11_02"], cfg);
    const d2Lines = [
      `- 📎 续聊 [[2026_11_01#^oldblk1|历史跨日会]] · 15:00–15:20 · Claude <!-- ad-cont:${oldShortSid}:cafe1234 -->`,
    ];
    const d2Cont = projectDeckWork([], d2Lines, d2Day);
    assert.equal(d2Cont.length, 1);
    assert.equal(d2Cont[0].continuationSid, oldSid);
    assert.deepEqual(d2Cont[0].segs, [[900, 920]]);
  }
  assert.notEqual(
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, spiralDepth25d: false } }),
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, spiralDepth25d: true } }),
  );
  assert.notEqual(
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, spiralDepth25d: true, spiral25dAngle: "iso" } }),
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, spiralDepth25d: true, spiral25dAngle: "high" } }),
  );
  assert.notEqual(
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, visualTheme: "paper" } }),
    cacheSig.pastDayRenderSig({ dayKey: "2026-11-28", cfg: { ...cfg, visualTheme: "ink-dark" } }),
  );

  // 2D spiralGeometry & buildSpiralScene always render at default 0° orientation even if stale cam25d is passed
  {
    const g0 = spiralMath.spiralGeometry(480, 960);
    const [x12, y12] = g0.pt(720);
    assert.ok(Math.abs(x12 - 160) < 1e-6 && Math.abs(y12 - (160 - g0.rad(720))) < 1e-6, "spiralGeometry keeps 12 o'clock at top (0°)");

    const base2d = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [],
      plan: { free: [[480, 960]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: false },
      bounds: {},
      now: 600,
      dayRel: 0,
    });
    const withStaleCam = spiralScene.buildSpiralScene({
      dayKey: "2026-11-28",
      items: [],
      plan: { free: [[480, 960]], queue: [], suspended: [] },
      orphans: [],
      cfg: { ...cfg, spiralDepth25d: false },
      bounds: {},
      now: 600,
      dayRel: 0,
      cam25d: { yaw: Math.PI / 2, zoom: 2 },
    });
    assert.deepEqual(withStaleCam.ticks, base2d.ticks, "2D buildSpiralScene ignores stale cam25d rotation/zoom");
    assert.deepEqual(withStaleCam.nowHand, base2d.nowHand, "2D buildSpiralScene keeps default nowHand");
  }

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

  // Legacy ^nw-* block IDs are still stripped cleanly from goal text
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
    const expectedSiteBase = "https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings";
    assert.equal(updateCheck.SITE_WORKFLOW_URL, expectedSiteBase);
    assert.equal(updateCheck.ROADMAP_URL, `${expectedSiteBase}#wishlist`);
    assert.equal(updateCheck.VISION_URL, `${expectedSiteBase}#vision`);
    assert.equal(updateCheck.COMMUNITY_URL, `${expectedSiteBase}#community`);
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

  // 1. Direct aiProject Windows path case-insensitivity
  assert.equal(aiCore.aiProject("c:\\users\\alice", "C:\\Users\\Alice"), "~");
  assert.equal(aiCore.aiProject("D:\\Work\\App\\", "C:\\Users\\Alice"), "App");

  // 2. Regression: dayEnd > 24 with dayCutoff = 0 must not teleport early-morning activity 24h into the future
  {
    const lateNoCutoff = { ...constants.DEFAULTS, dayStart: 9, dayEnd: 26, dayCutoff: 0, spiralDepth25d: true };
    assert.equal(time.normalize(5, lateNoCutoff), 5);
    assert.equal(time.normalize(30, lateNoCutoff), 30);
    assert.equal(time.normalize(85, lateNoCutoff), 85);
    assert.equal(time.normalize(121, lateNoCutoff), 121);

    const latePreset = { ...constants.DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 };
    assert.equal(time.normalize(239, latePreset), 1679);
    assert.equal(time.normalize(240, latePreset), 240);

    const owlPreset = { ...constants.DEFAULTS, dayStart: 8, dayEnd: 32, dayCutoff: 8 };
    assert.equal(time.normalize(479, owlPreset), 1919);
    assert.equal(time.normalize(480, owlPreset), 480);

    const explicitCrossMidnight = journal.parseJournal("- 23:00-01:30 加班", lateNoCutoff)[0];
    assert.equal(explicitCrossMidnight.kind, "event");
    assert.deepEqual([explicitCrossMidnight.start, explicitCrossMidnight.end], [1380, 1530]);

    const hint0 = time.scheduleConflictHint(lateNoCutoff);
    assert.ok(hint0.includes("02:00") && hint0.includes("00:00"), hint0);
    assert.equal(time.scheduleConflictHint({ ...lateNoCutoff, dayCutoff: 2 }), "");

    const now1550 = time.normalize(15 * 60 + 50, lateNoCutoff);
    assert.equal(now1550, 950);
    const mdMorning = [
      "- DONE 🤖 深夜会话",
      "\t- ⏱ 00:05–01:25 · 共 1h20m · 50k tok · Codex",
      "- DONE 🤖 上午会话",
      "\t- ⏱ 11:15–11:33 · 共 18m · 14k tok · Codex",
      "- TODO 审阅推送文案 20m",
      "- TODO 评测手册 25m",
    ].join("\n");
    const dayItems = journal.parseJournal(mdMorning, lateNoCutoff);
    const aiRaw = {
      _fromDeck: true,
      wall: 98,
      agent: 98,
      out: 64000,
      fresh: 0,
      cached: 0,
      sessions: 2,
      segs: [[5, 85], [675, 693]],
      pulses: [[5, 25000, 5], [30, 12000, 3], [675, 14000, 2]],
      by: { codex: { wall: 98, agent: 98, out: 64000, segs: [[5, 85], [675, 693]] } },
      list: [
        { sid: "s1", agent: "codex", dir: "proj", min: 80, out: 50000, fresh: 0, segs: [[5, 85]] },
        { sid: "s2", agent: "codex", dir: "proj", min: 18, out: 14000, fresh: 0, segs: [[675, 693]] },
      ],
    };
    const projectedAi = aiCore.projectAiDay(aiRaw, lateNoCutoff);
    const dayOrphans = schedule.applyWork(dayItems, lateNoCutoff, "2026-12-14", now1550, 0, {});
    timingRules.settleDoneTasks(dayItems, {});
    const dayPlan = schedule.schedule(dayItems, lateNoCutoff, now1550, 0, {});
    const sceneLateNoCut = spiralScene.buildSpiralScene({
      dayKey: "2026-12-14",
      items: dayItems,
      orphans: dayOrphans,
      plan: dayPlan,
      cfg: lateNoCutoff,
      bounds: {},
      now: now1550,
      dayRel: 0,
      aiDay: projectedAi,
    });
    assert.deepEqual(
      [sceneLateNoCut.bounds.S, sceneLateNoCut.bounds.E, sceneLateNoCut.bounds.expanded],
      [0, 1560, true],
      "early-morning activity expands S outward to 0 instead of wrapping past 24:00",
    );
    assert.equal(sceneLateNoCut.agentTrack.arcs.some((a) => a.start >= 1440), false);
    assert.equal(sceneLateNoCut.segments.some((s) => s.maxZ25d > 0 && s.start >= 1440), false);
    const morningArc = sceneLateNoCut.agentTrack.arcs.find((a) => a.start === 5 && a.rawEnd === 85);
    assert.ok(morningArc, "00:05–01:25 AI arc stays at [5, 85] before now=15:50");
    const morningDone = sceneLateNoCut.segments.find((s) => s.hoverText === "🤖 深夜会话");
    assert.ok(morningDone && morningDone.start === 5 && morningDone.end === 85 && morningDone.maxZ25d > 0);

    // Monotonic continuity around 00:30, 01:59 -> 02:01, explicit overnight, and parseActualTimeInput 次日
    assert.deepEqual(
      [30, 119, 120, 121].map((m) => time.normalize(m, lateNoCutoff)),
      [30, 119, 120, 121],
      "early morning minutes remain strictly monotonic across 02:00",
    );
    const spanAcross2am = journal.parseJournal("- DONE 01:50-02:10 清晨任务\n- 23:30-01:30 加班\n- 08:00-次日08:00 值守", lateNoCutoff);
    assert.deepEqual([...spanAcross2am[0].actual], [110, 130]);
    assert.deepEqual([spanAcross2am[1].start, spanAcross2am[1].end], [1410, 1530]);
    assert.deepEqual([spanAcross2am[2].start, spanAcross2am[2].end], [480, 1920]);
    const actNextDay = time.parseActualTimeInput("08:00-次日08:00", lateNoCutoff);
    assert.deepEqual([actNextDay.start, actNextDay.end, actNextDay.minutes], [480, 1920, 1440]);

    // Custom aligned schedule (dayStart: 9, dayEnd: 26, dayCutoff: 2)
    const customAligned = { ...constants.DEFAULTS, dayStart: 9, dayEnd: 26, dayCutoff: 2 };
    assert.equal(time.normalize(85, customAligned), 1525);
    assert.equal(time.normalize(120, customAligned), 120);
    assert.equal(time.scheduleConflictHint(customAligned), "");

    // projectDaySegs splits across dayCutoff = 4 and aligns cross-cutoff tasks
    assert.deepEqual(time.projectDaySegs([[230, 260]], latePreset), [[240, 260], [1670, 1680]]);
    const crossCutoffTask = journal.parseJournal("- DONE 03:50-04:10 收尾", latePreset)[0];
    assert.deepEqual([...crossCutoffTask.actual], [1670, 1690]);

    // Inverted / extreme config (dayCutoff > dayStart): all modules agree on dayCutoffMinutes(cfg)
    const inverted = { ...constants.DEFAULTS, dayStart: 2, dayEnd: 28, dayCutoff: 4 };
    const zeroStartInverted = { ...constants.DEFAULTS, dayStart: 0, dayEnd: 28, dayCutoff: 4 };
    for (const c of [inverted, zeroStartInverted]) {
      const m0230 = 150;
      const expected = 1590;
      assert.equal(time.normalize(m0230, c), expected);
      assert.deepEqual(time.projectDaySegs([[150, 180]], c), [[1590, 1620]]);
      const projAi = aiCore.projectAiDay({ _fromDeck: true, segs: [[150, 180]], list: [{ sid: "inv", segs: [[150, 180]] }] }, c);
      assert.deepEqual(projAi.segs, [[1590, 1620]]);
      const parsedInv = journal.parseJournal("- DONE 02:30-03:00 深夜修 bug", c)[0];
      assert.deepEqual([...parsedInv.actual], [1590, 1620]);
      assert.deepEqual(gameCore.resolveGameRange({ start: 150, end: 180 }, c), [1590, 1620]);
      const dt0230 = new Date(2026, 11, 14, 2, 30, 0).getTime();
      const pr = pomodoro.pomoTimeRange({ start: dt0230, end: dt0230 + 25 * 60e3 }, c);
      assert.deepEqual(pr.map((v) => Math.round(v)), [1590, 1615]);
      assert.deepEqual(time.normalizePersistedSeg([1590, 1620], c), [1590, 1620]);
      assert.deepEqual(time.normalizePersistedSeg([1740, 1800], c), [300, 360]);
    }
    const invHint = time.scheduleConflictHint(inverted);
    assert.ok(invHint.includes("02:00") && invHint.includes("04:00"), invHint);
  }

  // 7. Shared 2.5D smoothing/stacking & full spiralViewRenderSig key invalidation
  {
    const sm = projection25d.smoothProfile25d([0, 10, 20, 0]);
    assert.ok(sm[0] === 0 && sm[3] === 0);
    assert.ok(Math.abs(sm[1] - (0.2 * 10 + 0.6 * 10 + 0.2 * 20)) < 1e-9);
    assert.equal(projection25d.stackSegWeightAt({ auto: true }, 600), 0.55);
    assert.equal(projection25d.stackSegWeightAt({ main: true }, 600), 1.2);
    const { byIdx } = projection25d.partitionStackedRuns([
      { idx: 0, item: { label: "Parent" }, sa: 540, actB: 660 },
      { idx: 1, item: { label: "Agent", auto: true }, sa: 570, actB: 600 },
    ]);
    assert.equal(byIdx.get(0).subRuns.length, 3);
    assert.equal(byIdx.get(1).subRuns.length, 1);
    const midFracParent = byIdx.get(0).subRuns[1].fracAt(585);
    const midFracAgent = byIdx.get(1).subRuns[0].fracAt(585);
    assert.ok(Math.abs((midFracParent.fracTop - midFracParent.fracBot) + (midFracAgent.fracTop - midFracAgent.fracBot) - 1) < 1e-9);

    const baseArgs = {
      dayKey: "2026-12-15",
      realRel: 0,
      filePath: "Journal/2026-12-15.md",
      hasFile: true,
      computeSig: "c1",
      cfg: { ...constants.DEFAULTS },
      aiLiveSig: "ai1",
      nowMin: 615,
      pomoSig: ["25", 45, 0, null],
      focusSig: [false, false, null],
      rvSig: [3, 1, 0, 2, 2],
      locale: "zh",
    };
    const sig0 = cacheSig.spiralViewRenderSig(baseArgs);
    assert.equal(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs }));
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, nowMin: 616 }), "minute tick invalidates");
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, aiLiveSig: "ai2" }), "live AI state invalidates");
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, pinnedKeys: ["task-1"] }), "pinnedTasks invalidates");
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, widthBucket: 18 }), "width bucket invalidates");
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, pomoSig: ["15", 45, 0, null] }), "pomo change invalidates");
    assert.notEqual(sig0, cacheSig.spiralViewRenderSig({ ...baseArgs, locale: "en" }), "locale invalidates");

    // 8. resolveToneClass & statusCls parity: non-TODO keywords and live Agent Deck states override main/prio
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "TODO", main: true }), "is-main");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "TODO", prio: true }), "is-prio");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "DOING", main: true }), "is-kw-doing");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "PAUSED", prio: true }), "is-kw-paused");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "DOING", main: true }, "wait"), "is-kw-toreview");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "open", kw: "DOING" }, "needs-approval"), "is-kw-needok");
    assert.equal(spiralScene.resolveToneClass({ kind: "task", state: "done", kw: "DONE", mainA: true }), "is-main-done");
    assert.equal(spiralScene.resolveToneClass({ kind: "event", state: "open", kw: "DOING" }, "wait"), "is-kw-toreview");
    assert.equal(spiralScene.resolveToneClass({ kind: "event", state: "open", prio: true }), "is-prio");

    // 9. Unified Core helpers: truncText emoji safety, stripOuterQuotes, projection-25d primitives, predicates, overview formatters
    assert.equal(spiralMath.truncText("😀🎉🚀", 2), "😀…");
    assert.equal(pathUtils.stripOuterQuotes('  "\'nested/path\'"  '), "nested/path");
    assert.equal(projection25d.clamp(12, 0, 10), 10);
    assert.equal(projection25d.fmtPt(1, 2.345), "1.00 2.35");
    assert.equal(projection25d.fmtPt(-0, -0.001), "0.00 0.00");
    assert.equal(projection25d.fmtPt(-12.345, 25000000.126), "-12.35 25000000.13");
    assert.equal(projection25d.fmtLine(0, 0, 1, 2), "M 0.00 0.00 L 1.00 2.00");
    assert.equal(projection25d.fmtPoly(0, 0, 1, 0, 1, 1, 0, 1), "M 0.00 0.00 L 1.00 0.00 L 1.00 1.00 L 0.00 1.00 Z");
    {
      const g24 = spiralMath.spiralGeometry(0, 1440, { R0: 141, R1: 41 });
      const rawPts = spiral25d.sampleRawSpiralPolyline(g24, 0, 1440, 0, 1440, 0);
      const nSeg = (rawPts.length / 2) - 1;
      let maxErr = 0;
      for (let i = 0; i <= nSeg; i++) {
        const [ex, ey] = g24.pt((1440 * i) / nSeg, 0);
        const err = Math.hypot(rawPts[i * 2] - ex, rawPts[i * 2 + 1] - ey);
        if (err > maxErr) maxErr = err;
      }
      assert.ok(maxErr < 0.02, `phasor spiral polyline error (${maxErr.toFixed(6)}px) must be < 0.02px across 24h`);
      const arcD = g24.arc(0, 1440, 0);
      assert.ok(arcD && !/NaN|Infinity/.test(arcD), "phasor arc returns finite SVG path across 24h");
      const firstPt = arcD.match(/^M\s+([-\d.]+)\s+([-\d.]+)/);
      const [fx0, fy0] = g24.pt(0, 0);
      assert.ok(firstPt && Math.hypot(Number(firstPt[1]) - fx0, Number(firstPt[2]) - fy0) < 0.02, "phasor arc starts accurately");
      assert.equal(Object.isFrozen(projection25d.PROJ_FAST), true, "PROJ_FAST must stay frozen");
      const zwjTrunc = spiralMath.truncateSpiralText("ab\u200dc", 3, (s) => s.length);
      assert.equal(zwjTrunc, "a…", "truncateSpiralText must route ZWJ chars through Intl.Segmenter without splitting clusters");
      assert.equal(spiralMath.truncateSpiralText("a\u200d\u200db", 3, (s) => s.length), "…", "truncateSpiralText must keep consecutive ZWJ chars atomic");
      const mixedStack = projection25d.partitionStackedRuns([
        { idx: 0, sa: 600, actB: 660, item: { clock: { humanSegs: [[600, 630]] } } },
        { idx: 1, sa: 600, actB: 660, item: { prio: true } },
      ]);
      const r0 = mixedStack.byIdx.get(0).subRuns[0];
      const r1 = mixedStack.byIdx.get(1).subRuns[0];
      assert.ok(Math.abs(r0.fracAt(615).fracTop - (1.0 / 2.2)) < 1e-6, "mixed stack uses humanSegs weight inside human window");
      assert.ok(Math.abs(r0.fracAt(645).fracTop - (0.45 / 1.65)) < 1e-6, "mixed stack drops to non-human weight outside human window");
      assert.ok(Math.abs(r0.fracAt(615).fracTop - r1.fracAt(615).fracBot) < 1e-6, "mixed stack slices tile seamlessly");
      const abutLayout = spiral2d.buildSpiral2dLayout({
        rawSegs: [
          { a: 600, b: 630, cls: "naut-task", item: { kind: "task", state: "open", label: "A" } },
          { a: 630, b: 660, cls: "naut-task", item: { kind: "task", state: "open", label: "B" } },
        ],
        geom: g24,
        dialS: 480,
        dialE: 1440,
      });
      assert.equal(abutLayout.bySegIdx[0].concurrencyMax, 1, "same-timestamp end/start must not falsely overlap");
      assert.equal(abutLayout.bySegIdx[1].concurrencyMax, 1, "same-timestamp start/end must stay on main band");
    }
    {
      const edgeCfg = { ...constants.createDefaults(), dayCutoff: 0 };
      const edgeItems = journal.parseJournal([
        "- TODO 9am to 10:30am English range task",
        "- TODO 下午2点-3点半 中文时段任务",
        "- TODO plain link [[Some Note|Alias]] 30m",
      ].join("\n"), edgeCfg);
      assert.equal(edgeItems.length, 3);
      assert.deepEqual([edgeItems[0].kind, edgeItems[0].start, edgeItems[0].end], ["event", 540, 630]);
      assert.deepEqual([edgeItems[1].kind, edgeItems[1].start, edgeItems[1].end], ["event", 840, 930]);
      assert.equal(edgeItems[2].kind, "task");
      assert.equal(edgeItems[2].label, "plain link Alias");
      assert.equal(edgeItems[2].dur, 30);
    }
    const circlePts = projection25d.sampleCircleXY(10, 4);
    assert.equal(circlePts.length, 10);
    assert.ok(Math.abs(circlePts[0] - 0) < 1e-6 && Math.abs(circlePts[1] - (-10)) < 1e-6);
    assert.equal(taskSemantics.isMainItem({ main: false, mainA: true }), true);
    assert.equal(taskSemantics.isMainItem({ main: true }), true);
    assert.equal(taskSemantics.isMainItem({ prio: true }), false);
    assert.equal(spiralScene.isUnworkedFutureSeg({ kind: "task", state: "open" }, { isWorked: false, dayRel: 0, now: 600 }), true);
    assert.equal(spiralScene.isUnworkedFutureSeg({ kind: "task", state: "open" }, { isWorked: true, dayRel: 0, now: 600 }), false);
    assert.equal(spiralScene.isUnworkedFutureSeg({ kind: "event", state: "open" }, { start: 540, dayRel: 0, now: 600 }), false);
    assert.equal(spiralScene.isUnworkedFutureSeg({ kind: "event", state: "open" }, { start: 620, dayRel: 0, now: 600 }), true);
    const overviewMod = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href);
    assert.equal(overviewMod.f1(12.34), "12.3");
    const dayTipSample = { date: "2026-12-15", wd: 1, humanMin: 60, doneN: 2, aiMin: 30, mainTotal: 1, mainDone: 1, first: 540, last: 1080, listed: 3, has: true };
    const withListedTip = overviewMod.formatOverviewDayTip(dayTipSample, { withListed: true, showEmptyTimeHint: false });
    assert.ok(withListedTip.includes("09:00") && withListedTip.includes("18:00"));
    const emptyDayTip = overviewMod.formatOverviewDayTip({ date: "2026-12-15", wd: 1, humanMin: 0, doneN: 0, aiMin: 0, mainTotal: 0, mainDone: 0, has: true });
    assert.notEqual(emptyDayTip, overviewMod.formatOverviewDayTip({ date: "2026-12-15", wd: 1, humanMin: 0, doneN: 0, aiMin: 0, mainTotal: 0, mainDone: 0, has: true }, { showEmptyTimeHint: false }));

    // 10. Lossless updateTaskFields, appendSubstepLine, and reorderTaskSubtree
    {
      const rawLine = "- TODO [#B] Old task 30m 50% ^abc-12 %%note%% ← 2026-12-14\r";
      const updated = journal.updateTaskFields(rawLine, {
        title: "Refined task",
        start: 10 * 60,
        end: 11 * 60 + 15,
        priority: "A",
      });
      assert.ok(updated.endsWith("\r"), "preserves CRLF");
      assert.ok(updated.startsWith("- TODO [#A] 10:00-11:15 Refined task"), updated);
      assert.ok(updated.includes("50%") && updated.includes("^abc-12") && updated.includes("%%note%%") && updated.includes("← 2026-12-14"), updated);

      const cleared = journal.updateTaskFields("- TODO 10:00-11:15 Refined task\r", { clearRange: true, duration: 45 });
      assert.equal(cleared, "- TODO Refined task 45m\r");
      assert.equal(journal.updateTaskFields("- DONE 10:00 写周报", { title: "写周报 v2" }), "- DONE 10:00 写周报 v2");
      assert.equal(journal.updateTaskFields("- 10:00-11:00 会议", { title: "例会" }), "- 10:00-11:00 例会");
      assert.equal(journal.updateTaskFields("- [x] 10:00-11:00 写周报", { title: "写周报 v2" }), "- [x] 10:00-11:00 写周报 v2");

      const docLines = [
        "- TODO First task 30m",
        "  - DONE Existing step",
        "- TODO Second task 45m",
        "- TODO Third task 1h",
      ];
      const withSub = journal.appendSubstepLine(docLines, 0, "Added substep", "A");
      assert.deepEqual(withSub, [
        "- TODO First task 30m",
        "  - DONE Existing step",
        "  - TODO [#A] Added substep",
        "- TODO Second task 45m",
        "- TODO Third task 1h",
      ]);

      const movedDown = journal.reorderTaskSubtree(withSub, 0, 4);
      assert.deepEqual(movedDown, [
        "- TODO Second task 45m",
        "- TODO Third task 1h",
        "- TODO First task 30m",
        "  - DONE Existing step",
        "  - TODO [#A] Added substep",
      ]);

      const movedUp = journal.reorderTaskSubtree(movedDown, 2, 0);
      assert.deepEqual(movedUp, withSub);
    }

    // 11. Regression: block-id/identifier duration false positives, multi-segment parseClock across cutoff, and strict Agent Deck spans
    {
      assert.equal(time.parseDuration("- TOREVIEW 🤖 03:56-04:42 **proj -> Guardrail** ^agy-guardrails-review-0u75h3ilrq"), null);
      assert.equal(time.parseDuration("Task ^agy-fix-2h"), null);
      assert.equal(time.parseDuration("Token 0u75h3ilrq in title"), null);
      assert.equal(time.parseDuration("Task `2h` inline code"), null);
      assert.equal(time.parseDuration("Task <!-- 3h --> hidden comment"), null);
      assert.equal(time.parseDuration("Release v1.5h patch"), null);
      assert.equal(time.parseDuration("写稿2h"), 120);
      assert.equal(time.parseDuration("Draft 1h30m"), 90);
      assert.equal(time.parseDuration("测试 30m."), 30);
      assert.equal(time.cleanLabel("03:56-04:42 **0u75h3ilrq** ^agy-fix-2h <!-- 3h -->"), "0u75h3ilrq");

      const agentMd = [
        "- TOREVIEW 🤖 03:56-04:42 **proj -> Guardrail review** ^agy-guardrails-review-0u75h3ilrq",
        "\t- ⏱ 03:56–04:22、04:35–04:42 · 共 26m · 811k tok · Antigravity <!-- ad-clock:9af0b8c4 -->",
      ].join("\n");
      for (const [presetCfg, expSegs, simNow] of [
        [{ ...constants.DEFAULTS, dayStart: 8, dayEnd: 32, dayCutoff: 8 }, [[1676, 1702], [1715, 1722]], 4 * 60 + 42],
        [{ ...constants.DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 }, [[1676, 1702], [1715, 1722]], 4 * 60 + 42],
        [{ ...constants.DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 }, [[236, 262], [275, 282]], 4 * 60 + 42],
      ]) {
        const parsedAgent = journal.parseJournal(agentMd, presetCfg);
        schedule.applyWork(parsedAgent, presetCfg, "2026-12-16", time.normalize(simNow, presetCfg), 1, {});
        const agentPlan = schedule.schedule(parsedAgent, presetCfg, time.normalize(simNow, presetCfg), 1, {});
        const tk = parsedAgent[0];
        assert.equal(tk.explicitDur, false);
        assert.equal(tk.dur, 26);
        assert.equal(tk.remaining, 0);
        assert.deepEqual(tk.worked, expSegs);
        assert.deepEqual(tk.segments, expSegs);
        assert.equal(tk.segments.length, tk.workedN);
        assert.equal(agentPlan.demand, 0);
      }

      const crossMidClock = journal.parseClock("⏱ 23:40–00:10、00:20–00:45", { ...constants.DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 });
      assert.deepEqual(crossMidClock?.segs, [[1420, 1450], [1460, 1485]]);

      const multiGapClock = "⏱ 03:56–04:22、04:35–04:42、11:56–12:17";
      assert.deepEqual(
        journal.parseClock(multiGapClock, { ...constants.DEFAULTS, dayStart: 8, dayEnd: 32, dayCutoff: 8 })?.segs,
        [[716, 737], [1676, 1702], [1715, 1722]],
      );
      assert.deepEqual(
        journal.parseClock(multiGapClock, { ...constants.DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 })?.segs,
        [[716, 737], [1676, 1702], [1715, 1722]],
      );

      const aiHeadline = journal.parseJournal("- DOING 🤖 03:55-04:42 **Test**", { ...constants.DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 });
      assert.deepEqual(aiHeadline[0].aiSpan, [1675, 1722]);
      assert.equal(aiHeadline[0].dur, 47);
      const aiPlan = schedule.schedule(aiHeadline, { ...constants.DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 }, 1722, 0, {});
      assert.equal(aiHeadline[0].remaining, 0);
      assert.deepEqual(aiHeadline[0].segments, [[1675, 1722]]);
      assert.equal(aiPlan.demand, 0);
    }
  }

  console.log("PASS unit-core: pure core isolation, buildSpiralScene ViewModel, label policy/scale, pomodoro, journal, CRLF, update-check, chip-list, and review passed");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
