const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");
const BAD_PATH_NUM_RE = /\b(?:NaN|Infinity|-Infinity)\b/;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));

function assertFinitePath(d, ctx) {
  if (d == null) return;
  assert.equal(typeof d, "string", `${ctx}: path must be string`);
  assert.equal(BAD_PATH_NUM_RE.test(d), false, `${ctx}: non-finite number in path: ${d.slice(0, 120)}`);
}

function assertCamInvariants(cam, { zoomMin, zoomMax, panScale }, ctx) {
  assert.ok(Number.isFinite(cam.yaw), `${ctx}: yaw not finite (${cam.yaw})`);
  assert.ok(cam.yaw >= -Math.PI - 1e-12 && cam.yaw <= Math.PI + 1e-12, `${ctx}: yaw out of [-pi, pi]: ${cam.yaw}`);
  assert.equal(Object.is(cam.yaw, -0), false, `${ctx}: yaw must not be -0`);
  assert.ok(Number.isFinite(cam.zoom), `${ctx}: zoom not finite (${cam.zoom})`);
  assert.ok(cam.zoom >= zoomMin && cam.zoom <= zoomMax, `${ctx}: zoom ${cam.zoom} outside [${zoomMin}, ${zoomMax}]`);
  const maxPan = Math.max(0, (cam.zoom - 1) * panScale);
  assert.ok(Number.isFinite(cam.panX) && Math.abs(cam.panX) <= maxPan + 1e-9, `${ctx}: panX ${cam.panX} exceeds maxPan ${maxPan}`);
  assert.ok(Number.isFinite(cam.panY) && Math.abs(cam.panY) <= maxPan + 1e-9, `${ctx}: panY ${cam.panY} exceeds maxPan ${maxPan}`);
  assert.equal(Object.is(cam.panX, -0), false, `${ctx}: panX must not be -0`);
  assert.equal(Object.is(cam.panY, -0), false, `${ctx}: panY must not be -0`);
}

function assertFrameFinite(frame, ctx) {
  assert.ok(frame && Array.isArray(frame.segments), `${ctx}: missing segments array`);
  if (frame.tracks) {
    assertFinitePath(frame.tracks.mainPath, `${ctx}.tracks.mainPath`);
    assertFinitePath(frame.tracks.offBeforePath, `${ctx}.tracks.offBeforePath`);
    assertFinitePath(frame.tracks.offAfterPath, `${ctx}.tracks.offAfterPath`);
  }
  for (const tk of frame.ticks || []) {
    assert.ok(Number.isFinite(tk.x) && Number.isFinite(tk.y), `${ctx}: non-finite tick (${tk.x}, ${tk.y})`);
  }
  for (const hd of frame.handles || []) {
    assert.ok(Number.isFinite(hd.x) && Number.isFinite(hd.y), `${ctx}: non-finite handle (${hd.x}, ${hd.y})`);
  }
  if (frame.nowHand) {
    for (const k of ["x1", "y1", "x2", "y2"]) {
      assert.ok(Number.isFinite(frame.nowHand[k]), `${ctx}: non-finite nowHand.${k}`);
    }
  }
  for (const pt of frame.hull2d || []) {
    assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${ctx}: non-finite hull2d pt`);
  }
  if (frame.ruler25d) {
    assert.ok(Number.isFinite(frame.ruler25d.x) && Number.isFinite(frame.ruler25d.y0), `${ctx}: non-finite ruler25d`);
    for (const rtk of frame.ruler25d.ticks || []) {
      assert.ok(Number.isFinite(rtk.z) && Number.isFinite(rtk.y), `${ctx}: non-finite ruler tick`);
    }
  }
  const gBounds = frame.geometry?.dialBounds || frame.bounds;
  if (frame.geometry?.rad && gBounds && Number.isFinite(gBounds.S) && Number.isFinite(gBounds.E)) {
    const mid = (gBounds.S + gBounds.E) / 2;
    for (const tVal of [gBounds.S, mid, gBounds.E]) {
      const rad = frame.geometry.rad(tVal);
      assert.ok(Number.isFinite(rad) && rad > 0, `${ctx}: invalid spiral radius ${rad} at t=${tVal}`);
      const [px, py] = frame.geometry.pt(tVal);
      assert.ok(Number.isFinite(px) && Number.isFinite(py), `${ctx}: non-finite spiral pt at t=${tVal}`);
    }
  }
  for (const seg of frame.segments) {
    assertFinitePath(seg.d, `${ctx}.seg.d`);
    for (const sl of seg.slices25d || []) {
      assert.ok(Number.isFinite(sl.sortY), `${ctx}: non-finite slice sortY`);
      assertFinitePath(sl.topD, `${ctx}.slice.topD`);
      assertFinitePath(sl.wallOutD, `${ctx}.slice.wallOutD`);
      assertFinitePath(sl.wallInD, `${ctx}.slice.wallInD`);
      assertFinitePath(sl.capStartD, `${ctx}.slice.capStartD`);
      assertFinitePath(sl.capEndD, `${ctx}.slice.capEndD`);
    }
    for (const sl2 of seg.slices2d || []) {
      assert.ok(Number.isFinite(sl2.start) && Number.isFinite(sl2.end), `${ctx}: non-finite 2d slice bounds`);
      assertFinitePath(sl2.d, `${ctx}.slice2d.d`);
    }
  }
  if (frame.labelsLayout?.viewBox) {
    for (const k of ["x", "y", "w", "h"]) {
      assert.ok(Number.isFinite(frame.labelsLayout.viewBox[k]), `${ctx}: non-finite viewBox.${k}`);
    }
  }
}

function assertEolPure(text, useCrlf, ctx) {
  if (useCrlf) {
    assert.equal(/(?<!\r)\n/.test(text), false, `${ctx}: CRLF document gained bare LF`);
  } else {
    assert.equal(text.includes("\r"), false, `${ctx}: LF document gained CR`);
  }
}

function assertDocPreserved(doc, meta, ctx) {
  assertEolPure(doc, meta.useCrlf, ctx);
  const eol = meta.useCrlf ? "\r\n" : "\n";
  const frontBlock = meta.frontmatter.join(eol);
  assert.ok(doc.startsWith(frontBlock), `${ctx}: YAML frontmatter modified or lost`);
  const codeBlock = meta.codeBlock.join(eol);
  assert.ok(doc.includes(codeBlock), `${ctx}: fenced code block modified or lost`);
  for (const keep of meta.unrelated) {
    assert.ok(doc.includes(keep), `${ctx}: unrelated line lost: ${keep}`);
  }
}

function makeInitialDoc(rng, useCrlf) {
  const eol = useCrlf ? "\r\n" : "\n";
  const frontmatter = ["---", "date: 2026-12-25", "tags: [daily, fuzz]", "---"];
  const codeBlock = ["```js", "const keep = 'untouched';", "// - TODO 09:00 fake inside fence", "```"];
  const unrelated = ["# Daily Notes", "Unrelated reflection paragraph stays intact.", "> Quote line preserved"];
  const seedTasks = [
    "- 09:00-10:00 MorningStandup",
    "- TODO [#A] 09:30-11:00 OverlapTaskAlpha",
    "- DOING 10:15 ActiveFocusTask 60m",
    "- TODO 23:30-01:15 OvernightCrossing",
    "- TODO [#B] BacklogWrite 45m",
    "- DONE 08:00-08:40 EarlyReview",
  ];
  if (rng() < 0.5) seedTasks.push("- TODO 23:00-00:30 SecondOvernight");
  const doc = [
    ...frontmatter,
    "",
    ...unrelated,
    "",
    ...codeBlock,
    "",
    ...seedTasks,
  ].join(eol);
  return { doc, frontmatter, codeBlock, unrelated, useCrlf };
}

(async () => {
  const [
    { setLocale },
    constants,
    journal,
    journalEdits,
    scheduleMod,
    spiralMath,
    spiralScene,
    spiral25d,
    projection25d,
    overview3d,
    cycle25d,
    cycleDualTrack,
    hysteresis,
    tokens,
    time,
    benchMod,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal-edits.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-math.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-scene.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/projection-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-3d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cycle-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cycle-dual-track.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-range-hysteresis.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/tokens.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "scripts/bench-spiral-render.mjs")).href),
  ]);

  setLocale("zh");

  // -----------------------------------------------------------------------
  // Part 1: Pure function unit tests for scripts/bench-spiral-render.mjs
  // -----------------------------------------------------------------------
  assert.equal(benchMod.median([]), 0);
  assert.equal(benchMod.median([7]), 7);
  assert.equal(benchMod.median([10, 2, 6, 4]), 5);
  assert.equal(benchMod.median([1, 3, 9]), 3);
  assert.equal(benchMod.iqr([1, 2, 3, 4, 5]), 2);
  assert.equal(benchMod.p95([1, 2, 3, 4, 5]), 4.8);
  const sumStats = benchMod.summarizeSamples([10, NaN, 2, Infinity, 6, 4]);
  assert.equal(sumStats.count, 4);
  assert.equal(sumStats.min, 2);
  assert.equal(sumStats.median, 5);
  assert.equal(sumStats.iqr, 3.5);
  assert.equal(sumStats.max, 10);
  assert.ok(Math.abs(sumStats.p95 - 9.4) < 1e-12);
  assert.deepEqual(benchMod.parseCliArgs(["--runs=11", "--warmup=4"]), { runs: 11, warmup: 4 });
  assert.deepEqual(benchMod.parseCliArgs(["--runs", "5", "--warmup", "0"]), { runs: 5, warmup: 0 });
  assert.deepEqual(benchMod.parseCliArgs(["--runs=abc", "--warmup=-2"]), { runs: 9, warmup: 3 });

  const okChecklist = benchMod.evaluateRenderChecklist([
    { id: "c1", phase: "cold", taskCount: 30, ok: true, elements: 10, stats: { count: 5, min: 1, median: 2, p95: 3, iqr: 0.4, max: 3.1 } },
    { id: "m1", phase: "camera-only", taskCount: 30, ok: true, elements: 10, stats: { count: 5, min: 0.5, median: 1, p95: 2, iqr: 0.2, max: 2.1 } },
  ], { frameBudgetMs: 16.67, runs: 5, warmup: 2 });
  assert.equal(okChecklist.ok, true);
  assert.equal(okChecklist.cameraWithinBudget, true);
  assert.equal(okChecklist.noisyCount, 0);
  assert.equal(okChecklist.items.length, 7);

  const failChecklist = benchMod.evaluateRenderChecklist([
    { id: "m1", phase: "camera-only", taskCount: 120, ok: false, elements: 0, stats: { count: 5, min: 10, median: 15, p95: 24, iqr: 8, max: 25 } },
  ], { frameBudgetMs: 16.67, runs: 2, warmup: 0 });
  assert.equal(failChecklist.ok, false);
  assert.equal(failChecklist.cameraWithinBudget, false);
  assert.equal(failChecklist.noisyCount, 1);

  // Explicit regression guards for non-finite yaw/zoom in 2.5D camera & direct projection entrypoints
  for (const badYaw of [Infinity, -Infinity, NaN, undefined]) {
    assertCamInvariants(projection25d.clampTurntable25dCam({ yaw: badYaw }), { zoomMin: 1, zoomMax: 6, panScale: 145 }, `turntable(yaw=${badYaw})`);
    assertCamInvariants(spiralMath.clampSpiral25dCam({ yaw: badYaw }), { zoomMin: spiralMath.SPIRAL_25D_ZOOM_MIN, zoomMax: spiralMath.SPIRAL_25D_ZOOM_MAX, panScale: 145 }, `spiral(yaw=${badYaw})`);
    assertCamInvariants(overview3d.clampOverview25dCam({ yaw: badYaw }), { zoomMin: overview3d.OVERVIEW_25D_ZOOM_MIN, zoomMax: overview3d.OVERVIEW_25D_ZOOM_MAX, panScale: 280 }, `overview(yaw=${badYaw})`);
    for (const badZoom of [Infinity, -Infinity, NaN, undefined]) {
      const [px, py] = spiralMath.projectSpiral25d(120, 210, 18, { yaw: badYaw, zoom: badZoom });
      assert.ok(Number.isFinite(px) && Number.isFinite(py), `projectSpiral25d(${badYaw}, ${badZoom}) non-finite`);
    }
  }
  {
    const g = spiralMath.spiralGeometry(420, 1440);
    const sk = spiral25d.buildSpiral25dSliceSkeleton({ start: 540, end: 660, geom: g, extruded: true });
    for (const bad of [{ yaw: Infinity, zoom: 1 }, { yaw: -Infinity, zoom: Infinity }, { yaw: NaN, zoom: NaN }]) {
      const sl = spiral25d.projectSpiral25dSlices(sk, { c: g.c, pitch: spiralMath.SPIRAL_25D_PITCH, yaw: bad.yaw, zoom: bad.zoom });
      assert.ok(sl.length > 0);
      for (const s of sl) {
        assertFinitePath(s.topD, `direct-slice(${bad.yaw},${bad.zoom}).topD`);
        assertFinitePath(s.wallOutD || null, `direct-slice.wallOutD`);
        assertFinitePath(s.wallInD || null, `direct-slice.wallInD`);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Part 2: Deterministic stateful UI interaction & journal-edit Fuzz
  // -----------------------------------------------------------------------
  const baseSeed = Number(process.env.FUZZ_SEED) || 20261225;
  const numSeeds = Math.max(40, Number(process.env.FUZZ_SEEDS) || 40);
  const stepsPerSeed = Math.max(60, Number(process.env.FUZZ_STEPS) || 60);

  const EXTREME_NUMS = [
    0, -0, 1, -1, 0.5, -0.5, 6, 100, -100, 1e6, -1e6, 1e-12,
    Math.PI, -Math.PI, Math.PI * 7, -Math.PI * 13,
    NaN, Infinity, -Infinity, undefined,
  ];
  const KWS = ["TODO", "DOING", "PAUSED", "WAITING", "DONE", "SUSPENDED"];

  let totalSteps = 0;
  let editOps = 0;
  let camOps = 0;
  let toggleOps = 0;

  for (let sIdx = 0; sIdx < numSeeds; sIdx++) {
    const seed = (baseSeed + sIdx * 7919) >>> 0;
    const rng = mulberry32(seed);
    const useCrlf = sIdx % 2 === 1;
    const meta = makeInitialDoc(rng, useCrlf);
    let doc = meta.doc;
    const cfg = {
      ...constants.createDefaults(),
      dayStart: pick(rng, [6, 7, 8, 9]),
      dayEnd: pick(rng, [23, 24, 26]),
      dayCutoff: pick(rng, [0, 3, 4]),
      spiralDepth25d: rng() < 0.5,
      spiral25dAngle: rng() < 0.5 ? "iso" : "high",
      showSpiralLabels: pick(rng, ["all", "auto", "off"]),
      parallelDoing: rng() < 0.5,
      splitTasks: rng() < 0.5,
    };
    let cam = { yaw: 0, zoom: 1, panX: 0, panY: 0 };
    let now = randInt(rng, 540, 1380);
    const dayKey = "2026-12-25";

    const buildCurrentScene = (stepCtx) => {
      const items = journal.parseJournal(doc, cfg);
      const S0 = cfg.dayStart * 60;
      const E0 = cfg.dayEnd * 60;
      const plan = scheduleMod.schedule(items, cfg, now, 0, { start: S0, end: E0 });
      const cap = scheduleMod.capacity(items, plan, cfg, now, 0, { start: S0, end: E0 });
      for (const field of ["available", "eventLeft", "unplaced", "overflow"]) {
        assert.ok(Number.isFinite(plan[field]), `${stepCtx}: plan.${field} not finite`);
      }
      for (const field of ["demand", "available", "overload", "free"]) {
        assert.ok(Number.isFinite(cap[field]), `${stepCtx}: cap.${field} not finite`);
      }
      const scene = spiralScene.buildSpiralScene({
        dayKey,
        dateShortLabel: "12/25",
        weekdayLabel: "周五",
        items,
        orphans: [],
        plan,
        cfg,
        bounds: { start: S0, end: E0 },
        now,
        nowMs: 1766676000000,
        dayRel: 0,
        playing: false,
        aiDay: { segs: [[600, 720], [1380, 1470]], wall: 210, out: 24000 },
        gameDay: [[1260, 1310, "GameFuzz"]],
        cam25d: cam,
        containerW: pick(rng, [240, 360, 480, 720]),
      });
      assertFrameFinite(scene, stepCtx);
      return scene;
    };

    let scene = buildCurrentScene(`seed=${seed},init`);

    for (let step = 0; step < stepsPerSeed; step++) {
      totalSteps++;
      const ctx = `seed=${seed},step=${step},mode=${cfg.spiralDepth25d ? "2.5d" : "2d"},eol=${useCrlf ? "CRLF" : "LF"}`;
      const actionRoll = rng();

      if (actionRoll < 0.42) {
        // Random camera drag / focus zoom (including extreme & non-finite values)
        camOps++;
        const rawCam = {
          yaw: rng() < 0.35 ? pick(rng, EXTREME_NUMS) : cam.yaw + (rng() - 0.5) * 18,
          zoom: rng() < 0.35 ? pick(rng, EXTREME_NUMS) : cam.zoom * Math.exp((rng() - 0.5) * 6),
          panX: rng() < 0.35 ? pick(rng, EXTREME_NUMS) : cam.panX + (rng() - 0.5) * 1500,
          panY: rng() < 0.35 ? pick(rng, EXTREME_NUMS) : cam.panY + (rng() - 0.5) * 1500,
          angle: pick(rng, ["iso", "high", "invalid", undefined]),
        };

        const wheel = projection25d.classifyWheel25d({
          deltaX: pick(rng, EXTREME_NUMS),
          deltaY: pick(rng, EXTREME_NUMS),
          deltaMode: pick(rng, [0, 1, 2, NaN]),
          shiftKey: rng() < 0.5,
          ctrlKey: rng() < 0.5,
        });
        if (wheel.kind === "yaw") {
          assert.ok(Number.isFinite(wheel.deltaYaw), `${ctx}: wheel.deltaYaw not finite`);
        } else if (wheel.kind === "zoom") {
          assert.ok(Number.isFinite(wheel.factor) && wheel.factor > 0, `${ctx}: wheel.factor invalid`);
        }

        const spCam = spiralMath.clampSpiral25dCam(rawCam);
        assertCamInvariants(spCam, {
          zoomMin: spiralMath.SPIRAL_25D_ZOOM_MIN,
          zoomMax: spiralMath.SPIRAL_25D_ZOOM_MAX,
          panScale: 145,
        }, `${ctx}.spiralCam`);
        assert.deepEqual(spiralMath.clampSpiral25dCam(spCam), spCam, `${ctx}: spiralCam clamp not idempotent`);

        const ovCam = overview3d.clampOverview25dCam(rawCam);
        assertCamInvariants(ovCam, {
          zoomMin: overview3d.OVERVIEW_25D_ZOOM_MIN,
          zoomMax: overview3d.OVERVIEW_25D_ZOOM_MAX,
          panScale: 280,
        }, `${ctx}.overviewCam`);
        assert.deepEqual(overview3d.clampOverview25dCam(ovCam), ovCam, `${ctx}: overviewCam clamp not idempotent`);

        const [px, py] = spiralMath.projectSpiral25d(120, 210, 18, {
          c: 160,
          pitch: cfg.spiral25dAngle === "high" ? spiralMath.SPIRAL_25D_PITCH_HIGH : spiralMath.SPIRAL_25D_PITCH,
          yaw: spCam.yaw,
          zoom: spCam.zoom,
        });
        assert.ok(Number.isFinite(px) && Number.isFinite(py), `${ctx}: projectSpiral25d non-finite`);

        const [ox, oy] = projection25d.projectOrigin25d(45, -80, 12, {
          cx: 320, cy: 320, pitch: 0.68, cosY: Math.cos(ovCam.yaw), sinY: Math.sin(ovCam.yaw), zoom: ovCam.zoom, panX: ovCam.panX, panY: ovCam.panY,
        });
        assert.ok(Number.isFinite(ox) && Number.isFinite(oy), `${ctx}: projectOrigin25d non-finite`);
        const [ux, uy] = projection25d.unprojectOrigin25d(ox, oy, {
          cx: 320, cy: 320, pitch: 0.68, cosY: Math.cos(ovCam.yaw), sinY: Math.sin(ovCam.yaw), zoom: ovCam.zoom, panX: ovCam.panX, panY: ovCam.panY,
        });
        assert.ok(Number.isFinite(ux) && Number.isFinite(uy), `${ctx}: unprojectOrigin25d non-finite`);

        cam = spCam;
        if (scene.reproject25d) {
          const reproj = scene.reproject25d(rawCam, now);
          assertFrameFinite(reproj, `${ctx}.reproject25d`);
          const fastMesh = spiral25d.projectMesh25d(scene.mesh25d, spCam, { computeHull: spiralMath.computeConvexHull2d });
          assertFrameFinite({ ...reproj, ...fastMesh }, `${ctx}.projectMesh25d`);
        }
        if (scene.hull2d) {
          const scaledHull = projection25d.scaleHull2d(scene.hull2d, spCam.zoom, 160, spCam.panX, spCam.panY);
          for (const pt of scaledHull) {
            assert.ok(Number.isFinite(pt.x) && Number.isFinite(pt.y), `${ctx}: scaleHull2d non-finite`);
          }
        }
      } else if (actionRoll < 0.68) {
        // 2D <-> 2.5D projection toggle & full scene rebuild
        toggleOps++;
        cfg.spiralDepth25d = !cfg.spiralDepth25d;
        if (rng() < 0.4) cfg.spiral25dAngle = cfg.spiral25dAngle === "iso" ? "high" : "iso";
        if (rng() < 0.3) now = randInt(rng, 420, 1500);
        scene = buildCurrentScene(`${ctx}.toggle`);
      } else {
        // Cross-midnight / overlapping Markdown journal edits
        editOps++;
        const eol = useCrlf ? "\r\n" : "\n";
        const editKind = randInt(rng, 0, 5);
        const rawLines = doc.split("\n");
        const taskIndices = [];
        let inCode = false;
        let inFront = false;
        for (let i = 0; i < rawLines.length; i++) {
          const clean = tokens.stripCr(rawLines[i]);
          if (i === 0 && clean.trim() === "---") { inFront = true; continue; }
          if (inFront) { if (clean.trim() === "---") inFront = false; continue; }
          if (/^\s*(?:```|~~~)/.test(clean)) { inCode = !inCode; continue; }
          if (inCode) continue;
          if (/^\s*-\s+(?:TODO|DOING|PAUSED|WAITING|DONE|SUSPENDED|\d{1,2}:\d{2}-)/.test(clean)) {
            taskIndices.push(i);
          }
        }

        if (editKind === 0 || taskIndices.length === 0) {
          // Append cross-midnight or overlapping entry (mirroring editJournalFile CRLF contract)
          const mode = pick(rng, ["scheduled", "event", "todo", "done"]);
          const start = pick(rng, [540, 600, 1380, 1410, 1440]);
          const end = start + pick(rng, [30, 60, 90, 120]);
          const entry = journalEdits.formatSpiralEntryLine({
            mode,
            title: `FuzzTask_${sIdx}_${step}`,
            start,
            end,
            duration: pick(rng, [15, 30, 45, 60]),
            priority: pick(rng, ["", "A", "B", "C"]),
          });
          const logicalLines = tokens.splitLines(doc);
          journalEdits.appendJournalEntryLine(logicalLines, entry);
          doc = logicalLines.join(eol);
        } else if (editKind === 1) {
          const idx = pick(rng, taskIndices);
          const hasCr = rawLines[idx].endsWith("\r");
          const updated = journalEdits.updateTaskFields(rawLines[idx], {
            title: `Renamed_${sIdx}_${step}`,
            ...(rng() < 0.5 ? { duration: pick(rng, [15, 30, 45, 90]) } : {}),
            ...(rng() < 0.4 ? { start: 1380, end: 1470 } : {}),
            ...(rng() < 0.3 ? { priority: pick(rng, ["", "A", "B", "C"]) } : {}),
          });
          assert.equal(updated.endsWith("\r"), hasCr, `${ctx}: updateTaskFields broke CR`);
          rawLines[idx] = updated;
          doc = rawLines.join("\n");
        } else if (editKind === 2) {
          const idx = pick(rng, taskIndices);
          const hasCr = rawLines[idx].endsWith("\r");
          const nextKw = pick(rng, KWS);
          const updated = rng() < 0.5
            ? journalEdits.toKeyword(rawLines[idx], nextKw, time.clock(Math.min(1439, now)), { isToday: rng() < 0.5 })
            : journalEdits.cycleUpNextStatus(rawLines[idx], null, time.clock(Math.min(1439, now))).nextRaw;
          assert.equal(updated.endsWith("\r"), hasCr, `${ctx}: keyword edit broke CR`);
          rawLines[idx] = updated;
          doc = rawLines.join("\n");
        } else if (editKind === 3) {
          const idx = pick(rng, taskIndices);
          const hasCr = rawLines[idx].endsWith("\r");
          const updated = rng() < 0.4
            ? journalEdits.withProgress(rawLines[idx], pick(rng, [0, 25, 50, 75, 100]))
            : rng() < 0.7
              ? journalEdits.stepProgressLine(rawLines[idx], pick(rng, [-25, 25, 50]), time.clock(Math.min(1439, now))).nextRaw
              : journalEdits.stripProgressClean(rawLines[idx]);
          assert.equal(updated.endsWith("\r"), hasCr, `${ctx}: progress edit broke CR`);
          rawLines[idx] = updated;
          doc = rawLines.join("\n");
        } else if (editKind === 4) {
          const idx = pick(rng, taskIndices);
          const hasCr = rawLines[idx].endsWith("\r");
          const updated = rng() < 0.5
            ? journalEdits.planDone(rawLines[idx], rng() < 0.5, dayKey)
            : journalEdits.todoDone(rawLines[idx]);
          assert.equal(updated.endsWith("\r"), hasCr, `${ctx}: done toggle broke CR`);
          rawLines[idx] = updated;
          doc = rawLines.join("\n");
        } else {
          // appendSubstepLine or reorderTaskSubtree (mirroring editJournalFile splitLines/rejoin EOL contract)
          const logicalLines = tokens.splitLines(doc);
          const idx = pick(rng, taskIndices);
          if (logicalLines.length < 40 && rng() < 0.5) {
            const nextLines = journalEdits.appendSubstepLine(logicalLines, idx, `Sub_${sIdx}_${step}`, pick(rng, ["", "A"]));
            doc = nextLines.join(eol);
          } else {
            const topRoots = taskIndices.filter((ti) => !/^\s/.test(logicalLines[ti]));
            if (topRoots.length >= 2) {
              const a = pick(rng, topRoots);
              const b = pick(rng, topRoots);
              const reordered = journalEdits.reorderTaskSubtree(logicalLines, a, b);
              assert.equal(reordered.length, logicalLines.length, `${ctx}: reorder changed line count`);
              doc = reordered.join(eol);
            }
          }
        }

        assertDocPreserved(doc, meta, ctx);
        scene = buildCurrentScene(`${ctx}.afterEdit`);
      }
    }
  }

  // -----------------------------------------------------------------------
  // Part 3: Overview Range Hysteresis & Cycle Dual-Track Tick Fuzz Invariants
  // -----------------------------------------------------------------------
  {
    const hRng = mulberry32(baseSeed ^ 0x51a7c3);
    for (let trial = 0; trial < 200; trial++) {
      const totalDays = randInt(hRng, 1, 400);
      const N = randInt(hRng, 1, 400);
      const effN = Math.min(N, totalDays);
      let end = randInt(hRng, effN - 1, totalDays - 1);
      let focus = randInt(hRng, Math.max(0, end - effN + 1), end);
      for (let step = 0; step < 30; step++) {
        const roll = hRng();
        if (roll < 0.7) {
          const nextFocus = roll < 0.35
            ? focus + randInt(hRng, -5, 5)
            : randInt(hRng, -20, totalDays + 20);
          const res = hysteresis.resolveHysteresisFocus({ nextFocus, prevFocus: focus, end, N, totalDays });
          assert.ok(res.r0 >= 0 && res.r0 <= res.focus && res.focus <= res.end && res.end < totalDays,
            `hysteresis invariant failed: ${JSON.stringify(res)} (totalDays=${totalDays}, N=${N})`);
          assert.equal(res.end - res.r0 + 1, effN, `hysteresis span drift: ${JSON.stringify(res)}`);
          focus = res.focus;
          end = res.end;
        } else {
          const startR0 = end - effN + 1;
          const focusOffset = focus - startR0;
          const deltaDays = randInt(hRng, -totalDays, totalDays);
          const sl = hysteresis.slideWindowByDelta({ startR0, N, deltaDays, focusOffset, totalDays });
          assert.ok(sl.a >= 0 && sl.a <= sl.focus && sl.focus <= sl.b && sl.b < totalDays,
            `slideWindow invariant failed: ${JSON.stringify(sl)} (totalDays=${totalDays}, N=${N})`);
          assert.equal(sl.b - sl.a + 1, effN, `slideWindow span drift: ${JSON.stringify(sl)}`);
          focus = sl.focus;
          end = sl.b;
        }
      }
    }

    const cCorridor = cycleDualTrack.CYCLE_INNER_TICK_CORRIDOR;
    for (const [cycle, len] of [["month", 31], ["quarter", 91], ["year", 365]]) {
      const slots = Array.from({ length: len }, (_, k) => ({
        k,
        dom: (k % 28) + 1,
        month: (Math.floor(k / 30) % 12) + 1,
        wd: k % 7,
        d: {
          i: k,
          date: `2026-${String((Math.floor(k / 30) % 12) + 1).padStart(2, "0")}-${String((k % 28) + 1).padStart(2, "0")}`,
          has: true,
          vol: randInt(hRng, 0, 600),
          humanMin: randInt(hRng, 0, 400),
          aiMin: randInt(hRng, 0, 300),
          doneN: randInt(hRng, 0, 10),
          mainDone: randInt(hRng, 0, 2),
          segs: [],
          pts: [],
          ai: [],
          aiProj: [],
          aiTasks: [],
          aiPts: [],
          logN: hRng() < 0.2 ? randInt(hRng, 0, 500) : randInt(hRng, 0, 5),
          aiSessions: randInt(hRng, 0, 25),
          pomoN: randInt(hRng, 0, 12),
        },
      }));
      const period = { cycle, len, slots, missingSpans: [], title: cycle, sub: "2026" };
      const mesh = cycle25d.buildCycleReliefMesh(period, { showAi: true });
      for (const tk of mesh.innerTicks) {
        assert.ok(Number.isFinite(tk.x1) && Number.isFinite(tk.y1) && Number.isFinite(tk.x2) && Number.isFinite(tk.y2));
        assert.ok(tk.off2 >= cCorridor.maxOff && tk.off2 > cCorridor.safetyFloorOff, `fuzz ${cycle} tick off2=${tk.off2}`);
      }
    }
  }

  console.log(
    `PASS unit-ui-interaction-fuzz: ${numSeeds} seeds × ${stepsPerSeed} steps = ${totalSteps} steps ` +
    `(cam=${camOps}, toggle=${toggleOps}, edits=${editOps}, seed=${baseSeed}) + hysteresis/cycle-dual-track fuzz + bench helper unit tests`,
  );
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
