const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

const recordedMenus = [];
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "obsidian") return { url: "obsidian-mock://focus-now", shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "obsidian-mock://focus-now") {
      return {
        format: "module",
        source: `
          export const Platform = {};
          export class Notice {}
          export class Modal { constructor(app) { this.app = app; this.contentEl = {}; this.modalEl = {}; } open() {} close() {} }
          export function setIcon() {}
          export class Menu {
            constructor() { this.entries = []; globalThis.__nautRecordedMenus?.push(this.entries); }
            addItem(fn) {
              const entry = { type: "item", title: "", onClickFn: null, disabled: false, checked: false, submenu: null };
              const mi = {
                setTitle: (s) => { entry.title = String(s); return mi; },
                setIcon: () => mi,
                setDisabled: (v) => { entry.disabled = Boolean(v); return mi; },
                setChecked: (v) => { entry.checked = Boolean(v); return mi; },
                onClick: (cb) => { entry.onClickFn = cb; return mi; },
                setSubmenu: () => { const sub = new Menu(); entry.submenu = sub; return sub; },
              };
              fn(mi);
              this.entries.push(entry);
              return this;
            }
            addSeparator() { this.entries.push({ type: "sep" }); return this; }
            showAtMouseEvent() {}
            showAtPosition() {}
          }
        `,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});
globalThis.__nautRecordedMenus = recordedMenus;

(async () => {
  const [i18nMod, timeMod, sceneMod, focusMod, morphMod, focusViewMod, menusMod, pinnedMod] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/spiral-scene.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/focus-now.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/focus/morph-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/focus/view.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/menus.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/pinned-tasks.js")).href),
  ]);

  i18nMod.setLocale("zh");
  const { clock } = timeMod;
  const { buildSpiralScene } = sceneMod;
  const {
    FOCUS_AFTER_MIN,
    FOCUS_BEFORE_MIN,
    FOCUS_LEFT_X,
    FOCUS_RIGHT_X,
    buildFocusNowModel,
    canFocusItem,
    isSameFocusTarget,
    makeFocusTarget,
    matchFocusTargetItem,
  } = focusMod;

  const cfg = { dayStart: 8, dayEnd: 23, dayCutoff: 4, spiralDepth25d: true, showUnrecorded: true };
  const bounds = { start: 8 * 60, end: 23 * 60 };
  const now = 14 * 60 + 22; // 14:22

  const items = [
    {
      kind: "event",
      label: "Long Deep Work Block",
      start: 13 * 60 + 30,
      end: 15 * 60 + 30,
      state: "open",
      line: 1,
    },
    {
      kind: "task",
      label: "Fix Focus Morph",
      state: "open",
      doing: true,
      main: true,
      dur: 25,
      worked: [[14 * 60 + 10, 14 * 60 + 22]],
      segments: [[14 * 60 + 10, 14 * 60 + 22], [14 * 60 + 22, 14 * 60 + 35]],
      workedN: 1,
      progress: 0.4,
      line: 2,
    },
    {
      kind: "task",
      label: "Code Review",
      state: "open",
      dur: 20,
      segments: [[14 * 60 + 35, 14 * 60 + 55]],
      workedN: 0,
      line: 3,
    },
    {
      kind: "task",
      label: "Evening Wrap",
      state: "open",
      dur: 30,
      segments: [[19 * 60, 19 * 60 + 30]],
      workedN: 0,
      line: 4,
    },
  ];

  const plan = {
    queue: [items[1], items[2], items[3]],
    suspended: [],
    free: [[14 * 60 + 55, 15 * 60 + 30]],
    available: 120,
    demand: 75,
    overflow: 0,
  };

  const aiDay = {
    segs: [[14 * 60 + 5, 14 * 60 + 30]],
    by: { claude: { segs: [[14 * 60 + 5, 14 * 60 + 30]] } },
    list: [{ sid: "s1", agent: "claude", title: "Focus Debug", min: 25, segs: [[14 * 60 + 5, 14 * 60 + 30]] }],
  };

  const scene25d = buildSpiralScene({
    dayKey: "2026-12-15",
    dateShortLabel: "12/15",
    weekdayLabel: "Tue",
    items,
    orphans: [],
    plan,
    cfg: { ...cfg, spiralDepth25d: true },
    bounds,
    now,
    dayRel: 0,
    playing: false,
    aiDay,
    aiPulses: [[14 * 60 + 15, 2400, 3]],
    notePulses: [14 * 60 + 18],
    sessionStateOf: (sid) => (sid === "s1" ? "run" : null),
    aiOf: () => [],
    containerW: 420,
  });

  assert.ok(scene25d.workload25d, "scene exposes workload25d in 2.5D mode");

  // 1. 2.5D Focus-Now model check
  const f25 = buildFocusNowModel({
    scene: scene25d,
    items,
    plan,
    now,
    dayRel: 0,
    depth25d: true,
  });

  assert.equal(f25.winStart, now - FOCUS_BEFORE_MIN);
  assert.equal(f25.winEnd, now + FOCUS_AFTER_MIN);
  assert.equal(f25.depth25d, true);
  assert.equal(f25.nowMarker.clockText, clock(now));
  const expectedXNow = FOCUS_LEFT_X + (FOCUS_BEFORE_MIN / (FOCUS_BEFORE_MIN + FOCUS_AFTER_MIN)) * (FOCUS_RIGHT_X - FOCUS_LEFT_X);
  assert.ok(Math.abs(f25.nowMarker.x - expectedXNow) < 0.05, "now marker anchored at exact left 1/4 position");
  assert.ok(f25.majorTicks.some((t) => t.minute === 14 * 60 + 15 && Number.isFinite(t.x)));
  assert.ok(f25.majorTicks.some((t) => t.isHour && t.minute === 15 * 60 && Number.isFinite(t.x)));
  assert.ok(f25.minorTicks.length >= 6);
  assert.ok(f25.agentRails.length === 1 && f25.agentRails[0].isLive === true && f25.agentRails[0].x0 < f25.agentRails[0].x1, "live AI companion rail clipped horizontally to 1h scroll");

  const extrudedSegs = f25.segments.filter((s) => s.slices?.length > 0);
  assert.ok(extrudedSegs.length >= 2, "2.5D Focus segments build horizontal undulating slices");
  assert.ok(extrudedSegs.every((s) => s.slices.every((sl) => sl.wallFront && sl.top && sl.ridge && sl.ridgeBack && !sl.top.includes("NaN"))), "zero NaN in 2.5D horizontal relief paths");
  for (let i = 1; i < extrudedSegs.length; i++) {
    assert.ok(extrudedSegs[i].stackOrder >= extrudedSegs[i - 1].stackOrder, "extruded horizontal strata sorted bottom-to-top");
  }
  assert.ok(extrudedSegs.some((s) => s.slices.some((sl) => sl.cap)), "right cap closes extruded prism");
  assert.ok(f25.segments.some((s) => s.flatSlab?.poly), "future segments render flat dashed isometric slabs");

  // Clipped event labels + horizontal span cards below axis
  const longCard = f25.cards.find((c) => c.title.includes("Long Deep Work"));
  assert.ok(longCard, "long spanning event appears in Focus cards");
  assert.ok(longCard.clippedTopText.includes("←") && longCard.clippedTopText.includes("13:30"), "clipped start indicator shows original start");
  assert.ok(longCard.clippedBotText.includes("→") && longCard.clippedBotText.includes("15:30"), "clipped end indicator shows original end");
  assert.ok(longCard.spanX1 > longCard.spanX0, "card top indicator bar aligns with horizontal time span");
  for (let i = 1; i < f25.cards.length; i++) {
    assert.ok(f25.cards[i].cardY >= f25.cards[i - 1].cardY + f25.cards[i - 1].cardH, "bottom cards never overlap");
  }
  assert.equal(f25.headline.kind, "active", "headline reflects currently active item");
  assert.equal(f25.restCount, 2, "restCount excludes active item and counts remaining open top-level tasks");

  // 2. 2D Focus-Now overlapping horizontal lane split check
  const scene2d = buildSpiralScene({
    dayKey: "2026-12-15",
    dateShortLabel: "12/15",
    weekdayLabel: "Tue",
    items,
    orphans: [],
    plan,
    cfg: { ...cfg, spiralDepth25d: false },
    bounds,
    now,
    dayRel: 0,
    playing: false,
    aiDay: null,
    aiOf: () => [],
    containerW: 420,
  });
  const f2d = buildFocusNowModel({ scene: scene2d, items, plan, now, dayRel: 0, depth25d: false });
  assert.equal(f2d.depth25d, false);
  const overlapping = f2d.segments.filter((s) => s.ca <= now && s.cb > now);
  assert.ok(overlapping.length >= 2 && overlapping[0].y !== overlapping[1].y, "2D Focus splits overlapping bars into distinct horizontal lanes");

  // 3. Free-next & clear headline states
  const emptyFocus = buildFocusNowModel({
    scene: { bounds, segments: [], rawGaps: [], agentTrack: { arcs: [] }, pomodoro: { history: [], active: null } },
    items: [],
    plan: { free: [[now - 10, now + 45]] },
    now,
    dayRel: 0,
    depth25d: false,
  });
  assert.equal(emptyFocus.headline.kind, "clear");

  // 4. Task-scale Focus target matching, adaptive ticks, spotlight dimming & past-day nowMarker=null
  assert.equal(canFocusItem(items[0]), true);
  assert.equal(canFocusItem(items[1]), true);
  assert.equal(canFocusItem({ kind: "task", state: "done", label: "Untimed Done" }), false);
  assert.equal(canFocusItem({ kind: "task", state: "done", label: "Timed Done", actual: [600, 620] }), true);

  const tgt = makeFocusTarget(items[1], "2026-12-15");
  assert.equal(isSameFocusTarget(tgt, items[1], "2026-12-15"), true);
  assert.equal(isSameFocusTarget(tgt, items[2], "2026-12-15"), false);
  assert.equal(matchFocusTargetItem(tgt, items), items[1]);

  const shortChild = {
    kind: "task",
    label: "Substep Verify",
    state: "open",
    inheritedFrom: items[1].line,
    substep: true,
    dur: 10,
    segments: [[14 * 60 + 15, 14 * 60 + 25]],
    line: 99,
  };
  const taskItems = [...items, shortChild];
  items[1].explicitDur = true;
  items[1].clock = { total: 22, humanMin: 12, aiMin: 10, segs: [[14 * 60 + 10, 14 * 60 + 32]] };
  const fTask = buildFocusNowModel({
    scene: scene25d,
    items: taskItems,
    plan,
    now,
    dayRel: 0,
    depth25d: true,
    focusItem: items[1],
    aiSessions: aiDay.list,
  });
  assert.equal(fTask.mode, "task");
  assert.ok(fTask.spotlight && fTask.spotlight.x1 > fTask.spotlight.x0, "task mode builds base spotlight bar");
  assert.ok(fTask.segments.some((s) => s.isPrimary && !s.isDim), "focused task segments remain prominent");
  assert.ok(fTask.segments.some((s) => s.isDim), "non-focused concurrent segments are dimmed");
  assert.equal(fTask.cards[0].isHero, true);
  assert.ok(fTask.cards[0].timeText.includes("实 22m") && fTask.cards[0].timeText.includes("预 25m"), "hero card includes actual/est summary");
  assert.ok(fTask.cards[0].timeText.includes("人 12m") && fTask.cards[0].timeText.includes("🤖 10m"), "hero card splits human vs AI");
  assert.ok(fTask.cards.some((c) => c.isSessionCard), "split task emits session breakdown cards");
  assert.ok(fTask.cards.some((c) => c.isAiCard), "task focus includes linked AI session card");
  assert.ok(fTask.cards.some((c) => c.isContext && c.item === items[0]), "task focus includes overlapping context card");

  const pastTaskModel = buildFocusNowModel({
    scene: scene25d,
    items,
    plan,
    now,
    dayRel: -1,
    depth25d: true,
    focusItem: items[3],
  });
  assert.equal(pastTaskModel.nowMarker, null, "past-day task focus omits out-of-window nowMarker");
  assert.ok(pastTaskModel.majorTicks.length >= 2 && (pastTaskModel.majorTicks[1].minute - pastTaskModel.majorTicks[0].minute) <= 15, "short 30m task scales down axis ticks");
  assert.equal(f25.viewBox.w, 320, "default containerW=0 preserves 320px backwards-compatible viewBox width");

  // Responsive full-width scaling + untruncated long titles + goal line on hero card
  const longAiTitle = "Decision Inbox Redesign: Evaluate Unroll Scroll & Multi-Lane Context Density across Obsidian Sidebar";
  const wideModel = buildFocusNowModel({
    scene: scene25d,
    items: taskItems,
    plan,
    now,
    dayRel: 0,
    depth25d: true,
    focusItem: items[1],
    aiSessions: [{
      sid: "s-long",
      agent: "antigravity",
      title: longAiTitle,
      dir: "nautilus-spiral",
      out: 12400,
      min: 18,
      segs: [[14 * 60 + 10, 14 * 60 + 28]],
    }],
    containerW: 500,
    focusGoal: "Ship v1 cleanly",
  });
  assert.ok(wideModel.viewBox.w > 440, `responsive viewBox expands for 500px pane (got ${wideModel.viewBox.w})`);
  assert.ok(wideModel.rightX > 440);
  assert.ok(wideModel.cards[0].cardW > 430);
  assert.ok(wideModel.cards[0].titleMaxW > 340);
  assert.equal(wideModel.cards[0].goalText, "🎯 Ship v1 cleanly");
  assert.equal(wideModel.cards[0].cardH, 50);
  const wideAiCard = wideModel.cards.find((c) => c.isAiCard);
  assert.ok(wideAiCard && wideAiCard.title.includes(longAiTitle), "AI card keeps full untruncated title for pixel-exact SVG fitting");
  assert.ok(wideAiCard.timeText.includes("nautilus-spiral"), "AI card metadata includes project directory");

  // 5. 2.5D -> Focus-Now / Task-Focus morph transition regression test (enter & exit + null nowMarker)
  const { captureFocusMorphPalette, playFocusMorph25d } = morphMod;
  const runMorphTest = (direction, focusModelOverride = f25) => {
    let rafSeq = 0;
    const rafQueue = new Map();
    const fillStyles = new Set();
    let fillCount = 0;
    let strokeCount = 0;
    let nanDetected = false;
    const chk = (v) => { if (!Number.isFinite(v)) nanDetected = true; };
    const ctx = {
      fillStyle: "",
      strokeStyle: "",
      lineWidth: 1,
      globalAlpha: 1,
      setTransform() {},
      clearRect() {},
      save() {},
      restore() {},
      translate: chk,
      scale: chk,
      beginPath() {},
      moveTo: chk,
      lineTo: chk,
      closePath() {},
      arc: chk,
      fill() { fillCount++; if (this.fillStyle) fillStyles.add(this.fillStyle); },
      stroke() { strokeCount++; },
    };
    const canvas = {
      style: {},
      width: 0,
      height: 0,
      removed: false,
      getContext: (kind) => (kind === "2d" ? ctx : null),
      remove() { this.removed = true; },
    };
    const doc = {
      defaultView: null,
      body: { classList: { contains: () => false } },
      createElement: (tag) => (tag === "canvas" ? canvas : {}),
    };
    const win = {
      devicePixelRatio: 2,
      performance: { now: () => 0 },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame(cb) { const id = ++rafSeq; rafQueue.set(id, cb); return id; },
      cancelAnimationFrame(id) { rafQueue.delete(id); },
    };
    doc.defaultView = win;
    const children = [];
    const targetSvg = { getBoundingClientRect: () => ({ left: 40, top: 0, width: 320, height: 310 }) };
    const stage = {
      ownerDocument: doc,
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 310 }),
      querySelector: () => targetSvg,
      appendChild(el) { children.push(el); },
    };

    let doneCalls = 0;
    const palette = captureFocusMorphPalette(null);
    const cleanup = playFocusMorph25d({
      stage,
      targetSvg,
      spiralScene: scene25d,
      spiralCam: { yaw: 0.25, zoom: 1.05, panX: 4, panY: -2 },
      focusModel: focusModelOverride,
      palette,
      direction,
      onDone: () => { doneCalls++; },
    });
    assert.equal(typeof cleanup, "function");
    assert.equal(children.length, 1, `${direction}: canvas appended to stage`);

    for (const ts of [0, 200, 500]) {
      const pending = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of pending) cb(ts);
    }
    assert.equal(nanDetected, false, `${direction}: no NaN coordinates drawn`);
    assert.ok(fillCount > 10, `${direction}: drew morph quads (fillCount=${fillCount})`);
    assert.ok(strokeCount > 5, `${direction}: drew ridge/marker strokes`);
    assert.ok(fillStyles.size >= 3, `${direction}: resolved distinct segment colors from staticSeg seeds`);
    assert.equal(doneCalls, 1, `${direction}: onDone fired once after completion`);
    assert.equal(canvas.removed, true, `${direction}: morph canvas cleaned up`);
  };

  runMorphTest("enter", f25);
  runMorphTest("exit", f25);
  runMorphTest("enter", pastTaskModel);

  // 5b. Focus-In morph is the exact time-reversal of Focus-Out morph (320ms, p_enter(t) === p_exit(320 - t))
  {
    const captureMorphAt = (direction, sampleTs, extraOpts = {}) => {
      let rafSeq = 0;
      const rafQueue = new Map();
      const recorded = [];
      let curPoly = [];
      const ctx = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        globalAlpha: 1,
        setTransform() {},
        clearRect() {},
        save() {},
        restore() {},
        translate() {},
        scale() {},
        beginPath() { curPoly = []; },
        moveTo(x, y) { curPoly.push([+x.toFixed(3), +y.toFixed(3)]); },
        lineTo(x, y) { curPoly.push([+x.toFixed(3), +y.toFixed(3)]); },
        closePath() {},
        arc() {},
        fill() { recorded.push({ kind: "fill", alpha: +this.globalAlpha.toFixed(5), poly: curPoly }); },
        stroke() { recorded.push({ kind: "stroke", alpha: +this.globalAlpha.toFixed(5), poly: curPoly }); },
      };
      const canvas = {
        style: {},
        width: 0,
        height: 0,
        removed: false,
        getContext: (kind) => (kind === "2d" ? ctx : null),
        remove() { this.removed = true; },
      };
      const doc = {
        defaultView: null,
        body: { classList: { contains: () => false } },
        createElement: (tag) => (tag === "canvas" ? canvas : {}),
      };
      const win = {
        devicePixelRatio: 1,
        performance: { now: () => 0 },
        matchMedia: () => ({ matches: false }),
        requestAnimationFrame(cb) { const id = ++rafSeq; rafQueue.set(id, cb); return id; },
        cancelAnimationFrame(id) { rafQueue.delete(id); },
      };
      doc.defaultView = win;
      const targetSvg = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 310 }) };
      const stage = {
        ownerDocument: doc,
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 310 }),
        querySelector: () => targetSvg,
        appendChild() {},
      };
      const cleanup = playFocusMorph25d({
        stage,
        targetSvg,
        spiralScene: scene25d,
        spiralCam: { yaw: 0.25, zoom: 1.05, panX: 4, panY: -2 },
        focusModel: f25,
        palette: captureFocusMorphPalette(null),
        direction,
        ...extraOpts,
      });
      const pending = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, cb] of pending) cb(sampleTs);
      cleanup();
      return { recorded, canvas };
    };

    const enterAt80 = captureMorphAt("enter", 80, { sourceRect: { left: 0, top: 0, width: 400, height: 310 } });
    const exitAt240 = captureMorphAt("exit", 240);
    assert.deepEqual(enterAt80.recorded, exitAt240.recorded, "enter(80ms) matches exit(320 - 80ms) frame-for-frame");

    const posOffset = captureMorphAt("enter", 80, { sourceRect: { left: 30, top: 56, width: 340, height: 295 } });
    assert.equal(posOffset.canvas.height >= 351, true, "positive sourceRect.top expands morph canvas height to avoid clipping");
    const negOffset = captureMorphAt("enter", 80, { sourceRect: { left: 30, top: -20, width: 340, height: 295 } });
    assert.equal(negOffset.canvas.style.top, "-20px", "negative sourceRect.top shifts morph canvas top upward");
  }

  // 6. Status color parity across Focus segments, cards, headline & live Agent Deck AI session states
  const parityTask = items[0]; // mainline DOING item
  const parityDeckState = (it) => (it === parityTask ? "wait" : null);
  const parityScene = buildSpiralScene({
    dayKey: "2026-12-14",
    dateShortLabel: "12/14",
    weekdayLabel: "Mon",
    items,
    orphans: [],
    plan,
    cfg: { ...cfg, spiralDepth25d: true },
    bounds: { S: 8 * 60, E: 23 * 60 },
    now,
    dayRel: 0,
    deckStateOf: parityDeckState,
  });
  const parityFocus = buildFocusNowModel({
    scene: parityScene,
    items,
    plan,
    now,
    dayRel: 0,
    depth25d: true,
    deckStateOf: parityDeckState,
    focusItem: parityTask,
    aiSessions: [
      { sid: "ai-wait", agent: "codex", title: "Review session", state: "wait", segs: [[now - 12, now - 4]] },
      { sid: "ai-done", agent: "claude", title: "Old session", segs: [[now - 20, now - 14]] },
    ],
  });
  assert.equal(parityFocus.headline.toneCls, "is-kw-toreview", "headline inherits live Agent Deck wait state even on mainline task");
  assert.equal(parityFocus.cards[0].toneCls, "is-kw-toreview", "hero card inherits live Agent Deck wait state");
  assert.equal(parityFocus.segments.find((s) => s.item === parityTask)?.toneCls, "is-kw-toreview", "focus 2.5D segment matches headline/card state color");
  const aiWaitCard = parityFocus.cards.find((c) => c.isAiCard && c.session?.sid === "ai-wait");
  const aiDoneCard = parityFocus.cards.find((c) => c.isAiCard && c.session?.sid === "ai-done");
  assert.equal(aiWaitCard?.toneCls, "is-kw-toreview", "AI session card maps Agent Deck state wait -> is-kw-toreview");
  assert.equal(aiDoneCard?.toneCls, "is-kw-done", "finished AI session card without live state falls back to is-kw-done");

  // 7. DOM integration: renderFocusNowSection + fitSvgText + ensureSpiralDefs + toneCls propagation
  {
    const makeDomNode = (tag, docRef) => {
      const attrs = {};
      const classSet = new Set();
      const props = new Map();
      const node = {
        tagName: tag,
        ownerDocument: docRef,
        children: [],
        textContent: "",
        attrs,
        dataset: {},
        style: {
          setProperty(k, v) { props.set(k, String(v)); },
          getPropertyValue(k) { return props.get(k) || ""; },
        },
        classList: {
          add: (...cs) => cs.forEach((c) => classSet.add(c)),
          remove: (...cs) => cs.forEach((c) => classSet.delete(c)),
          contains: (c) => classSet.has(c),
        },
        setAttribute(k, v) {
          attrs[k] = String(v);
          if (k === "class") {
            classSet.clear();
            String(v).split(/\s+/).filter(Boolean).forEach((c) => classSet.add(c));
          }
        },
        getAttribute: (k) => attrs[k] ?? null,
        addEventListener() {},
        appendChild(ch) { node.children.push(ch); return ch; },
        empty() { node.children = []; },
        createEl(t, opts = {}) {
          const ch = makeDomNode(t, docRef);
          if (opts.cls) ch.setAttribute("class", opts.cls);
          if (opts.text != null) ch.textContent = String(opts.text);
          for (const [k, v] of Object.entries(opts.attr || {})) ch.setAttribute(k, v);
          return node.appendChild(ch);
        },
        createDiv(opts = {}) { return node.createEl("div", opts); },
        createSpan(opts = {}) { return node.createEl("span", opts); },
        getComputedTextLength: () => [...String(node.textContent || "")].length * 7.2,
      };
      return node;
    };
    const findAll = (root, pred, out = []) => {
      if (pred(root)) out.push(root);
      for (const ch of root.children || []) findAll(ch, pred, out);
      return out;
    };
    const fakeDoc = {
      createElementNS: (_ns, t) => makeDomNode(t, fakeDoc),
      addEventListener() {},
      removeEventListener() {},
      defaultView: { addEventListener() {}, removeEventListener() {} },
    };
    const rootEl = makeDomNode("div", fakeDoc);
    const { stage, svg } = focusViewMod.renderFocusNowSection({
      root: rootEl,
      focusModel: { ...wideModel, hasAntigravity: true },
      view: { exitFocus() {}, resolveTaskSessions: () => [] },
      plugin: { settings: { pomodoro: {} }, openItem() {}, agentDeck: () => null },
      file: { path: "日记/2026_12_15.md" },
      date: null,
      dayKey: "2026_12_15",
      bounds,
      items: taskItems,
      autoKeys: new Set(),
      pStep: 25,
      journalLines: [],
      now,
      dayRel: 0,
      agentDeck: null,
      deckBindings: null,
      aiName: (k) => k,
      link() {},
    });
    assert.ok(stage && svg, "renderFocusNowSection returns mounted stage and SVG");
    assert.ok(findAll(rootEl, (n) => n.classList.contains("naut-focus-back-btn")).length === 1, "task mode mounts Back to Spiral button");
    const defs = findAll(svg, (n) => n.tagName === "defs");
    assert.equal(defs.length, 1, "ensureSpiralDefs mounts single <defs>");
    assert.ok(findAll(defs[0], (n) => n.tagName === "pattern").length === 1, "hatch <pattern> mounted");
    assert.ok(findAll(defs[0], (n) => n.tagName === "linearGradient").length === 1, "Antigravity <linearGradient> mounted");
    const renderedCards = findAll(svg, (n) => n.classList.contains("naut-focus-card"));
    assert.equal(renderedCards.length, wideModel.cards.length);
    const aiTextNodes = findAll(renderedCards[wideModel.cards.indexOf(wideAiCard)], (n) => n.classList.contains("naut-label-text"));
    assert.ok(aiTextNodes.length === 1 && aiTextNodes[0].textContent.endsWith("…"), "fitSvgText truncates oversized text with ellipsis based on SVG measured width");
    assert.ok(aiTextNodes[0].textContent.length >= 40, `wide 500px card keeps rich multi-word title (${aiTextNodes[0].textContent})`);
  }

  // 8. Right-click menu contract: #1 Focus this item, #2 Pin to top
  {
    recordedMenus.length = 0;
    const taskItem = { kind: "task", state: "open", label: "重要计划 30m", line: 3, dur: 30, remaining: 30 };
    const eventItem = { kind: "event", state: "open", label: "设计评审", line: 4, start: 600, end: 660 };
    const mkView = (focused) => ({
      plugin: {
        settings: { format: "YYYY_MM_DD", pinnedTasks: {}, pomodoro: {}, progressStep: 25 },
        today: () => ({ format: () => "2026_12_15" }),
        autoKeys: () => new Set(),
        ensurePomodoro: () => ({ minutes: 25 }),
        agentDeck: () => null,
      },
      isItemFocused: () => focused,
      resolveTaskSessions: () => [],
      focusOnItem() {},
      toggleTaskPin() {},
    });
    const fakeEvt = { clientX: 100, clientY: 100 };
    recordedMenus.length = 0;
    menusMod.openUpNextMenu(mkView(false), fakeEvt, { path: "日记/2026_12_15.md" }, "2026_12_15", taskItem);
    const upNextTitles = recordedMenus[0].filter((e) => e.type === "item").map((e) => e.title);
    assert.equal(upNextTitles[0], i18nMod.t("spiral.focus_this_task"), "#1 menu item focuses the task");
    assert.equal(upNextTitles[1], i18nMod.t("spiral.pin_task"), "#2 menu item pins the task to top");

    recordedMenus.length = 0;
    menusMod.openUpNextMenu({
      ...mkView(true),
      plugin: {
        ...mkView(true).plugin,
        settings: {
          format: "YYYY_MM_DD",
          pinnedTasks: { "2026_12_15": [timeMod.workKey(taskItem.label)] },
          pomodoro: {},
          progressStep: 25,
        },
      },
    }, fakeEvt, { path: "日记/2026_12_15.md" }, "2026_12_15", taskItem);
    const activeTitles = recordedMenus[0].filter((e) => e.type === "item").map((e) => e.title);
    assert.equal(activeTitles[0], i18nMod.t("spiral.exit_task_focus"), "#1 menu item toggles back to exit focus when already focused");
    assert.equal(activeTitles[1], i18nMod.t("spiral.unpin_task"), "#2 menu item toggles unpin when already pinned");

    recordedMenus.length = 0;
    menusMod.openEventMenu(mkView(false), fakeEvt, { path: "日记/2026_12_15.md" }, "2026_12_15", eventItem);
    const eventTitles = recordedMenus[0].filter((e) => e.type === "item").map((e) => e.title);
    assert.equal(eventTitles[0], i18nMod.t("spiral.focus_this_event"), "event context menu puts Focus Event at #1");
    assert.equal(eventTitles.includes(i18nMod.t("spiral.pin_task")), false, "event context menu omits task-only pin action");
  }

  // Split task (worked → gap for a fixed event / day start → planned remainder): "left" badge counts
  // only remaining planned minutes, never the wall-clock gap up to the last segment end.
  {
    const splitTask = { kind: "task", label: "Split Remainder Task", state: "open", doing: true, dur: 5, line: 7 };
    const gapScene = {
      bounds: { S1: 0, E1: 1440 },
      segments: [
        { start: 3 * 60 + 8, end: 5 * 60 + 23, item: splitTask, cls: "naut-worked" },
        { start: 8 * 60, end: 8 * 60 + 5, item: splitTask, cls: "" },
      ],
    };
    const nowGap = 5 * 60 + 23;
    const remLabel = i18nMod.t("spiral.focus_rem_tpl", { v0: "5m" });
    const taskModel = buildFocusNowModel({ scene: gapScene, items: [splitTask], now: nowGap, dayRel: 0, focusItem: splitTask });
    assert.equal(taskModel.cards[0].isHero, true);
    assert.equal(taskModel.cards[0].badgeText, remLabel, "task-focus hero 'left' badge excludes the gap before the planned remainder");
    const autoTask = { ...splitTask, label: "🤖 Agent Session", auto: true, spentToday: 135 };
    const autoScene = { ...gapScene, segments: gapScene.segments.map((s) => ({ ...s, item: autoTask })) };
    const autoModel = buildFocusNowModel({ scene: autoScene, items: [autoTask], now: nowGap, dayRel: 0, focusItem: autoTask });
    assert.equal(autoModel.cards[0].badgeText, i18nMod.t("review.done_tpl", { v0: "2h15m" }), "agent-recorded open task hero shows time spent like the list, not a placeholder 'left'");
    const contigScene = {
      bounds: { S1: 0, E1: 1440 },
      segments: [
        { start: nowGap - 20, end: nowGap, item: splitTask, cls: "naut-worked" },
        { start: nowGap, end: nowGap + 5, item: splitTask, cls: "" },
        { start: nowGap + 10, end: nowGap + 12, item: splitTask, cls: "" },
      ],
    };
    const nowModel = buildFocusNowModel({ scene: contigScene, items: [splitTask], now: nowGap, dayRel: 0 });
    const nowCard = nowModel.cards.find((c) => c.item === splitTask);
    assert.equal(nowCard.badgeText, i18nMod.t("spiral.focus_rem_tpl", { v0: "7m" }), "1h focus card sums remaining planned segments instead of spanning the gap");
  }

  // 9. Focus-In performance fast paths: focusOnly scene parity, deferred text measure, offscreen context layer & exit queue without _lastSpiralScene
  {
    const fullScene = sceneMod.buildSpiralScene({
      dayKey: "2026_12_15",
      dateShortLabel: "12/15",
      weekdayLabel: "Tue",
      items,
      orphans: [],
      plan,
      cfg,
      bounds,
      now,
      dayRel: 0,
      aiDay: { segs: [[now - 10, now + 5]], by: { antigravity: { segs: [[now - 10, now + 5]], wall: 15, out: 15 } }, list: [] },
      containerW: 640,
    });
    const lightScene = sceneMod.buildSpiralScene({
      dayKey: "2026_12_15",
      dateShortLabel: "12/15",
      weekdayLabel: "Tue",
      items,
      orphans: [],
      plan,
      cfg,
      bounds,
      now,
      dayRel: 0,
      aiDay: { segs: [[now - 10, now + 5]], by: { antigravity: { segs: [[now - 10, now + 5]], wall: 15, out: 15 } }, list: [] },
      containerW: 640,
      focusOnly: true,
    });
    assert.equal(lightScene.mesh25d, null, "focusOnly skips full-day 2.5D mesh build");
    assert.equal(lightScene.labelsLayout, null, "focusOnly skips outer spiral label layout");
    const fullFocus = buildFocusNowModel({ scene: fullScene, items, plan, now, dayRel: 0, depth25d: true, containerW: 640 });
    const lightFocus = buildFocusNowModel({ scene: lightScene, items, plan, now, dayRel: 0, depth25d: true, containerW: 640 });
    assert.deepEqual(
      lightFocus.segments.map((s) => ({ cls: s.cls, ca: s.ca, cb: s.cb, maxZ: s.maxZ, slicesLen: s.slices?.length || 0 })),
      fullFocus.segments.map((s) => ({ cls: s.cls, ca: s.ca, cb: s.cb, maxZ: s.maxZ, slicesLen: s.slices?.length || 0 })),
      "focusOnly scene produces identical Focus segments and 2.5D geometry",
    );
    assert.deepEqual(
      lightFocus.cards.map((c) => ({ title: c.title, badgeText: c.badgeText })),
      fullFocus.cards.map((c) => ({ title: c.title, badgeText: c.badgeText })),
      "focusOnly scene produces identical Focus cards",
    );

    // playFocusMorph25d uses single offscreen drawImage per frame when independent offscreen canvas is available
    let drawImageCalls = 0;
    let offscreenFills = 0;
    let mainFills = 0;
    const mkCtx = (isMain) => ({
      fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1,
      setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {},
      fill() { if (isMain) mainFills++; else offscreenFills++; },
      stroke() {},
      ...(isMain ? { drawImage() { drawImageCalls++; } } : {}),
    });
    let created = 0;
    const mainCanvas = { style: {}, width: 0, height: 0, getContext: () => mkCtx(true), remove() {} };
    const offCanvas = { style: {}, width: 0, height: 0, getContext: () => mkCtx(false), remove() {} };
    const doc = {
      defaultView: null,
      body: { classList: { contains: () => false } },
      createElement: () => (created++ === 0 ? mainCanvas : offCanvas),
    };
    const rafQ = new Map();
    let rSeq = 0;
    doc.defaultView = {
      devicePixelRatio: 1,
      performance: { now: () => 0 },
      matchMedia: () => ({ matches: false }),
      requestAnimationFrame(cb) { const id = ++rSeq; rafQ.set(id, cb); return id; },
      cancelAnimationFrame(id) { rafQ.delete(id); },
    };
    const targetSvg = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 310 }) };
    const stage = { ownerDocument: doc, getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 310 }), querySelector: () => targetSvg, appendChild() {} };
    const cleanupOff = morphMod.playFocusMorph25d({
      stage, targetSvg, spiralScene: scene25d, focusModel: f25,
      palette: morphMod.captureFocusMorphPalette(null), direction: "enter",
    });
    assert.ok(offscreenFills > 10, "contextSlices pre-rendered once onto offscreen layer");
    const pending1 = [...rafQ.entries()]; rafQ.clear();
    for (const [, cb] of pending1) cb(50);
    assert.equal(drawImageCalls, 1, "active morph frame composites static context via 1 drawImage call");
    const fillsAtFrame1 = mainFills;
    const pending2 = [...rafQ.entries()]; rafQ.clear();
    for (const [, cb] of pending2) cb(100);
    assert.equal(drawImageCalls, 2, "subsequent morph frame reuses offscreen context layer");
    assert.ok(mainFills - fillsAtFrame1 === fillsAtFrame1, "main canvas only draws interpolating focus prisms each frame");
    cleanupOff();

    // queueFocusMorphTransition allows direction="exit" even after focusOnly skipped _lastSpiralScene
    const mockExitView = {
      plugin: { settings: { spiralDepth25d: true, spiralCollapsed: false } },
      _is25dEffective: () => true,
      _lastSpiralScene: null,
      _spiral25dCam: null,
      containerEl: { children: [null, null] },
    };
    assert.equal(morphMod.queueFocusMorphTransition(mockExitView, "exit", f25), true, "exit morph queues without prior _lastSpiralScene");
    assert.equal(morphMod.queueFocusMorphTransition(mockExitView, "enter", null), false, "enter morph requires full mesh25d");

    // deferTextMeasure=true defers getComputedTextLength calls until refineText()
    let measureCalls = 0;
    const mkNode = (tag, d) => {
      const attrs = {}; const cs = new Set();
      const n = {
        tagName: tag, ownerDocument: d, children: [], textContent: "", attrs, dataset: {}, style: { setProperty() {} },
        classList: { add: (...x) => x.forEach((c) => cs.add(c)), contains: (c) => cs.has(c) },
        setAttribute(k, v) { attrs[k] = String(v); }, getAttribute: (k) => attrs[k] ?? null,
        addEventListener() {}, appendChild(ch) { n.children.push(ch); return ch; },
        createEl(t, o = {}) { const ch = mkNode(t, d); if (o.cls) ch.setAttribute("class", o.cls); if (o.text != null) ch.textContent = String(o.text); return n.appendChild(ch); },
        createDiv(o = {}) { return n.createEl("div", o); }, createSpan(o = {}) { return n.createEl("span", o); },
        getComputedTextLength() { measureCalls++; return [...String(n.textContent || "")].length * 7.2; },
      };
      return n;
    };
    const dRef = { createElementNS: (_ns, t) => mkNode(t, dRef), addEventListener() {}, removeEventListener() {}, defaultView: { addEventListener() {}, removeEventListener() {} } };
    const focusRes = focusViewMod.renderFocusNowSection({
      root: mkNode("div", dRef), focusModel: wideModel, view: { exitFocus() {}, resolveTaskSessions: () => [] },
      plugin: { settings: { pomodoro: {} }, openItem() {}, agentDeck: () => null }, file: { path: "日记/2026_12_15.md" },
      date: null, dayKey: "2026_12_15", bounds, items: wideModel.cards.map((c) => c.item).filter(Boolean),
      autoKeys: new Set(), pStep: 25, journalLines: [], now, dayRel: 0, agentDeck: null, deckBindings: null, aiName: (k) => k, link() {},
      deferTextMeasure: true,
    });
    assert.equal(measureCalls, 0, "deferTextMeasure skips getComputedTextLength during morph startup");
    focusRes.refineText();
    assert.ok(measureCalls > 0, "refineText performs exact SVG text measurement after morph completion");
  }

  // Continuation item supports canFocusItem, makeFocusTarget, matchFocusTargetItem, and partitionPinnedRows
  {
    const contOrphan = { line: 4, label: "跨日任务", segs: [[540, 570]], continuationSid: "sid-cont-1", auto: true, state: "open" };
    assert.equal(canFocusItem(contOrphan), true);
    const ft = makeFocusTarget(contOrphan, "2026_12_15");
    assert.equal(ft.kind, "continuation");
    assert.equal(isSameFocusTarget(ft, contOrphan, "2026_12_15"), true);
    assert.equal(matchFocusTargetItem(ft, [], [contOrphan]), contOrphan);
    const part = pinnedMod.partitionPinnedRows({
      pinnedKeys: [pinnedMod.taskPinKey(contOrphan)],
      upNextRows: [],
      overRows: [],
      parkedRows: [],
      continuedRows: [{ item: contOrphan, canMenu: true }],
      doneRows: [],
    });
    assert.equal(part.pinnedRows.length, 1);
    assert.equal(part.continuedRows.length, 0);
  }

  // Post-midnight Focus Now (depth25d=true) renders logical-day segments & offStrips, and task focus formats >=1440 with 次日
  {
    const nowLate = 27 * 60 + 48;
    const pmCfg = { ...cfg, dayStart: 8, dayEnd: 28, dayCutoff: 4, spiralDepth25d: true };
    const pmBounds = { start: 8 * 60, end: 28 * 60 };
    const pmItem = { kind: "task", state: "open", doing: true, line: 0, label: "当前凌晨任务", segs: [[1637, 1669]], segments: [[1637, 1669]], worked: [[1637, 1669]], workedN: 1, dur: 32, explicitDur: true };
    const pmPlan = { queue: [pmItem], suspended: [], free: [] };
    const pmScene = buildSpiralScene({ dayKey: "2026_12_21", items: [pmItem], plan: pmPlan, cfg: pmCfg, bounds: pmBounds, now: nowLate, dayRel: 0 });
    const pmModel = buildFocusNowModel({ scene: pmScene, items: [pmItem], plan: pmPlan, now: nowLate, dayRel: 0, depth25d: true });
    assert.equal(pmModel.winStart, 1653);
    assert.equal(pmModel.winEnd, 1713);
    assert.equal(pmModel.windowLabel, "03:33 – 04:33 · 此刻 1h");
    assert.equal(pmModel.nowMarker?.clockText, "03:48");
    assert.ok(pmModel.segments.some((s) => s.item === pmItem && s.slices?.length > 0), "post-midnight worked segment is extruded in 2.5D");
    assert.ok(pmModel.cards.some((c) => c.title.includes("当前凌晨任务")), "post-midnight task appears in focus cards");
    assert.equal(pmModel.offStrips.length, 1, "future tail beyond dayEnd 28:00 renders offStrip");
    const expectedOffX = pmModel.leftX + ((1680 - pmModel.winStart) / pmModel.winSpan) * (pmModel.rightX - pmModel.leftX);
    assert.ok(Math.abs(pmModel.offStrips[0].x - expectedOffX) < 0.1, `offStrip starts at dayEnd 1680 (got ${pmModel.offStrips[0].x} vs ${expectedOffX})`);

    const lateItem = { kind: "task", state: "open", line: 0, label: "凌晨收尾", segs: [[1750, 1780]], segments: [[1750, 1780]], dur: 30, explicitDur: true };
    const lateBounds = { start: 8 * 60, end: 32 * 60 };
    const latePlan = { queue: [lateItem], suspended: [], free: [] };
    const lateCfg = { ...cfg, dayStart: 8, dayEnd: 32, dayCutoff: 8 };
    const lateScene = buildSpiralScene({ dayKey: "2026_12_15", items: [lateItem], plan: latePlan, cfg: lateCfg, bounds: lateBounds, now: 1755, dayRel: 0 });
    const lateModel = buildFocusNowModel({ scene: lateScene, items: [lateItem], plan: latePlan, now: 1755, dayRel: 0, focusItem: lateItem });
    assert.ok(lateModel.windowLabel.includes("次日 05:10") && lateModel.windowLabel.includes("次日 05:40"), `late task focus label uses 次日: ${lateModel.windowLabel}`);
  }

  console.log("PASS unit-focus-now: 1h & task-scale horizontal scroll, DOM render/fitSvgText, #1 focus / #2 pin menus, card/AI parity & morph verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
