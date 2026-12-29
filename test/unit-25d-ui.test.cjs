const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "obsidian") return { url: "obsidian-mock://25d-ui", shortCircuit: true };
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "obsidian-mock://25d-ui") {
      return {
        format: "module",
        source: "export const Platform = {}; export class Notice {} export class Menu { addItem() {} showAtPosition() {} showAtMouseEvent() {} } export function setIcon() {}",
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

function makeFakeDom() {
  const docListeners = new Map();
  const winListeners = new Map();
  let dpr = 2;
  let reducedMotion = false;
  let nextRafId = 1;
  const rafQueue = new Map();
  const mqlListeners = new Map();

  const attachListenerHost = (map, target) => {
    target.addEventListener = (type, fn, opts) => {
      if (opts?.signal?.aborted) return;
      const list = map.get(type) || [];
      const entry = { fn, once: Boolean(opts?.once) };
      list.push(entry);
      map.set(type, list);
      if (opts?.signal) {
        opts.signal.addEventListener("abort", () => {
          const cur = map.get(type);
          if (cur) map.set(type, cur.filter((x) => x !== entry));
        }, { once: true });
      }
    };
    target.removeEventListener = (type, fn) => {
      const cur = map.get(type);
      if (cur) map.set(type, cur.filter((x) => x.fn !== fn));
    };
    target.dispatch = (type, ev = {}) => {
      const list = [...(map.get(type) || [])];
      for (const entry of list) {
        if (entry.once) target.removeEventListener(type, entry.fn);
        entry.fn(ev);
      }
    };
  };

  const makeEl = (tag = "div") => {
    const classSet = new Set();
    const listeners = new Map();
    const attrs = {};
    const el = {
      tagName: String(tag).toUpperCase(),
      children: [],
      parentElement: null,
      ownerDocument: null,
      textContent: "",
      title: "",
      clientWidth: 640,
      width: 640,
      height: 640,
      isConnected: true,
      style: {
        display: "",
        cursor: "",
        setProperty() {},
      },
      attrs,
      set className(val) {
        classSet.clear();
        for (const c of String(val || "").split(/\s+/).filter(Boolean)) classSet.add(c);
      },
      get className() {
        return [...classSet].join(" ");
      },
      classList: {
        add(...cs) { for (const c of cs) if (c) classSet.add(c); },
        remove(...cs) { for (const c of cs) classSet.delete(c); },
        toggle(c, force) {
          if (force === undefined) force = !classSet.has(c);
          if (force) classSet.add(c);
          else classSet.delete(c);
        },
        contains(c) { return classSet.has(c); },
      },
      appendChild(child) {
        child.parentElement = el;
        el.children.push(child);
        return child;
      },
      replaceChildren(...nodes) {
        el.children = [];
        for (const n of nodes) el.appendChild(n);
      },
      remove() {
        if (el.parentElement) {
          el.parentElement.children = el.parentElement.children.filter((c) => c !== el);
          el.parentElement = null;
        }
      },
      contains(target) {
        if (!target) return false;
        if (target === el) return true;
        return el.children.some((c) => c.contains?.(target));
      },
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      setText(t) { el.textContent = String(t ?? ""); },
      empty() { el.children = []; },
      createDiv(opts = {}) { return el.createEl("div", opts); },
      createSpan(opts = {}) {
        const sp = makeEl("span");
        if (opts.cls) sp.className = opts.cls;
        if (opts.text != null) sp.textContent = String(opts.text);
        return el.appendChild(sp);
      },
      createEl(t, opts = {}) {
        const c = makeEl(t);
        if (opts.cls) c.className = opts.cls;
        if (opts.text != null) c.textContent = String(opts.text);
        for (const [k, v] of Object.entries(opts.attr || {})) c.setAttribute(k, v);
        return el.appendChild(c);
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 640, height: 640 }),
      setPointerCapture() {},
    };
    attachListenerHost(listeners, el);
    return el;
  };

  const doc = {
    createElement(tag) {
      const el = makeEl(tag);
      el.ownerDocument = doc;
      return el;
    },
  };
  attachListenerHost(docListeners, doc);

  const win = {
    get devicePixelRatio() { return dpr; },
    set devicePixelRatio(v) { dpr = v; },
    get reducedMotion() { return reducedMotion; },
    set reducedMotion(v) { reducedMotion = Boolean(v); },
    matchMedia(query) {
      const q = String(query || "");
      const mql = {
        media: q,
        get matches() {
          if (q.includes("prefers-reduced-motion")) return reducedMotion;
          return true;
        },
        addEventListener(type, fn, opts) {
          const list = mqlListeners.get(q) || [];
          const entry = { type, fn, once: Boolean(opts?.once) };
          list.push(entry);
          mqlListeners.set(q, list);
        },
        removeEventListener(type, fn) {
          const list = mqlListeners.get(q);
          if (list) mqlListeners.set(q, list.filter((e) => !(e.type === type && e.fn === fn)));
        },
      };
      return mql;
    },
    triggerResolutionChange(query) {
      const list = [...(mqlListeners.get(query) || [])];
      for (const entry of list) {
        if (entry.type !== "change") continue;
        if (entry.once) mqlListeners.set(query, (mqlListeners.get(query) || []).filter((e) => e !== entry));
        entry.fn({ matches: false });
      }
    },
    getComputedStyle: () => ({
      fontFamily: "Inter, 'Microsoft YaHei', sans-serif",
      getPropertyValue: () => "",
    }),
    requestAnimationFrame(cb) {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    },
    cancelAnimationFrame(id) {
      rafQueue.delete(id);
    },
    flushRaf(steps = 80) {
      let ran = 0;
      const base = 1000;
      while (rafQueue.size && ran < steps) {
        const batch = [...rafQueue.entries()];
        rafQueue.clear();
        for (const [, cb] of batch) {
          ran++;
          cb(base + ran * 16);
        }
      }
      return ran;
    },
    pendingRafCount: () => rafQueue.size,
  };
  attachListenerHost(winListeners, win);
  doc.defaultView = win;

  return { doc, win, makeEl };
}

function makeInstrumentedCanvasCtx() {
  const textCalls = [];
  const fillCalls = [];
  let pathOps = [];
  const stateStack = [];
  let globalAlpha = 1;
  let fillStyle = "#000000";
  let textAlign = "left";
  let font = "10px sans-serif";

  const ctx = {
    get globalAlpha() { return globalAlpha; },
    set globalAlpha(v) { globalAlpha = v; },
    get fillStyle() { return fillStyle; },
    set fillStyle(v) { fillStyle = v; },
    get textAlign() { return textAlign; },
    set textAlign(v) { textAlign = v; },
    get font() { return font; },
    set font(v) { font = v; },
    setTransform() {},
    clearRect() {},
    fillRect() {},
    drawImage() {},
    clip() {},
    rect() {},
    roundRect() {},
    createLinearGradient() {
      return { addColorStop() {} };
    },
    save() { stateStack.push({ globalAlpha, fillStyle, textAlign, font }); },
    restore() {
      const prev = stateStack.pop();
      if (prev) {
        globalAlpha = prev.globalAlpha;
        fillStyle = prev.fillStyle;
        textAlign = prev.textAlign;
        font = prev.font;
      }
    },
    translate() {},
    scale() {},
    setLineDash() {},
    beginPath() { pathOps = []; },
    moveTo() { pathOps.push("M"); },
    lineTo() { pathOps.push("L"); },
    closePath() { pathOps.push("Z"); },
    arc() { pathOps.push("A"); },
    fill() {
      fillCalls.push({
        ops: pathOps.join(""),
        globalAlpha,
        fillStyle,
      });
    },
    stroke() {},
    strokeText() {},
    measureText(text) {
      return { width: String(text || "").length * 6.5 };
    },
    fillText(text, x, y) {
      textCalls.push({
        text: String(text),
        x,
        y,
        textAlign,
        width: String(text || "").length * 6.5,
      });
    },
  };
  return { ctx, textCalls, fillCalls };
}

(async () => {
  const [
    { setLocale },
    cameraMod,
    primitivesMod,
    projection25dMod,
    popoverMod,
    overviewMod,
    overview3dMod,
    dial3dMod,
    dial3dRenderMod,
    streamMod,
    streamRenderMod,
    searchDistMod,
    themeTokensMod,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/camera-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/canvas-25d-primitives.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/projection-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/help-popover-25d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-3d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/dial-3d.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/dial-3d-render.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/stream.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/overview/stream-render.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/overview-search-distribution.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/theme-tokens.js")).href),
  ]);
  setLocale("zh");

  // 1. camera-25d: auxclick, window.blur, zoomed pan vs Shift+drag yaw, dblclick, reduced-motion
  {
    const { doc, win } = makeFakeDom();
    const targetEl = doc.createElement("canvas");
    const ac = new AbortController();
    let clickCalls = 0;
    let dblClickCalls = 0;
    const changes = [];
    const camCtrl = cameraMod.createTurntable25dController({
      targetEl,
      win,
      signal: ac.signal,
      initialCam: { yaw: 0, zoom: 1, panX: 0, panY: 0 },
      clampCam: overview3dMod.clampOverview25dCam,
      center: overview3dMod.DIAL_3D_CENTER,
      toSceneCoords: (ev) => [ev.clientX, ev.clientY],
      onChange: (cam, meta) => changes.push({ cam: { ...cam }, ...meta }),
      onClick: () => { clickCalls++; },
      onDblClick: () => {
        dblClickCalls++;
        camCtrl.animateTo({ toYaw: 0, toZoom: 1, toPanX: 0, toPanY: 0, durMs: 300 });
      },
    });

    // auxclick(button=1) prevents middle-click autoscroll
    let auxPrevented = false;
    targetEl.dispatch("auxclick", { button: 1, preventDefault: () => { auxPrevented = true; } });
    assert.equal(auxPrevented, true, "auxclick(button=1) calls preventDefault()");

    // pointerdown -> pointermove -> window.blur clears is-dragging without firing onClick
    targetEl.dispatch("pointerdown", { button: 0, pointerId: 1, clientX: 300, clientY: 300 });
    targetEl.dispatch("pointermove", { pointerId: 1, clientX: 340, clientY: 300, shiftKey: false });
    assert.equal(targetEl.classList.contains("is-dragging"), true);
    win.dispatch("blur", {});
    assert.equal(targetEl.classList.contains("is-dragging"), false, "window.blur clears is-dragging");
    assert.equal(clickCalls, 0, "window.blur cleanup does not trigger onClick");
    win.flushRaf();

    // When zoomed (>1.02), plain horizontal drag STILL rotates yaw; Shift+drag (or middle-button) pans
    camCtrl.setCam({ yaw: 0, zoom: 2.0, panX: 0, panY: 0 }, { notify: false });
    targetEl.dispatch("pointerdown", { button: 0, pointerId: 2, clientX: 200, clientY: 200 });
    targetEl.dispatch("pointermove", { pointerId: 2, clientX: 240, clientY: 210, shiftKey: false });
    assert.notEqual(camCtrl.getCam().yaw, 0, "zoomed plain horizontal drag rotates yaw");
    assert.equal(camCtrl.getCam().panX, 0, "zoomed plain drag does not pan X");
    assert.equal(camCtrl.getCam().panY, 0, "zoomed plain drag does not pan Y");
    targetEl.dispatch("pointerup", { pointerId: 2 });

    const yawBeforeShift = camCtrl.getCam().yaw;
    targetEl.dispatch("pointerdown", { button: 0, pointerId: 3, clientX: 200, clientY: 200 });
    targetEl.dispatch("pointermove", { pointerId: 3, clientX: 230, clientY: 215, shiftKey: true });
    assert.notEqual(camCtrl.getCam().panX, 0, "zoomed Shift+drag pans X");
    assert.notEqual(camCtrl.getCam().panY, 0, "zoomed Shift+drag pans Y");
    assert.equal(camCtrl.getCam().yaw, yawBeforeShift, "Shift+drag does not alter yaw");
    targetEl.dispatch("pointerup", { pointerId: 3 });

    const panBeforeMid = { x: camCtrl.getCam().panX, y: camCtrl.getCam().panY };
    targetEl.dispatch("pointerdown", { button: 1, pointerId: 31, clientX: 200, clientY: 200, preventDefault() {} });
    targetEl.dispatch("pointermove", { pointerId: 31, clientX: 225, clientY: 210, shiftKey: false });
    assert.notEqual(camCtrl.getCam().panX, panBeforeMid.x, "middle-button drag still pans X");
    assert.equal(camCtrl.getCam().yaw, yawBeforeShift, "middle-button drag does not rotate yaw");
    targetEl.dispatch("pointerup", { pointerId: 31 });
    win.flushRaf();

    // dblclick resets camera
    targetEl.dispatch("dblclick", {});
    assert.equal(dblClickCalls, 1);
    win.flushRaf();
    assert.deepEqual(
      { yaw: camCtrl.getCam().yaw, zoom: camCtrl.getCam().zoom, panX: camCtrl.getCam().panX, panY: camCtrl.getCam().panY },
      { yaw: 0, zoom: 1, panX: 0, panY: 0 },
      "dblclick resets camera to origin",
    );

    // prefers-reduced-motion: animateTo / steerZoom / steerYaw / inertia complete with zero RAFs
    win.reducedMotion = true;
    let doneCam = null;
    camCtrl.animateTo({ toYaw: 0.75, toZoom: 1.5, durMs: 300, onDone: (c) => { doneCam = c; } });
    assert.equal(win.pendingRafCount(), 0, "reduced-motion animateTo schedules zero RAFs");
    assert.ok(doneCam && Math.abs(doneCam.yaw - 0.75) < 1e-6 && doneCam.zoom === 1.5);

    camCtrl.steerZoom(1.5, [320, 320]);
    assert.equal(win.pendingRafCount(), 0, "reduced-motion steerZoom schedules zero RAFs");
    assert.ok(camCtrl.getCam().zoom > 1.5);

    const yawBefore = camCtrl.getCam().yaw;
    camCtrl.steerYaw(0.25);
    assert.equal(win.pendingRafCount(), 0, "reduced-motion steerYaw schedules zero RAFs");
    assert.ok(Math.abs(camCtrl.getCam().yaw - (yawBefore + 0.25)) < 1e-6);

    camCtrl.setCam({ yaw: 0, zoom: 1, panX: 0, panY: 0 }, { notify: false });
    targetEl.dispatch("pointerdown", { button: 0, pointerId: 4, clientX: 200, clientY: 200 });
    targetEl.dispatch("pointermove", { pointerId: 4, clientX: 245, clientY: 200, shiftKey: false });
    targetEl.dispatch("pointerup", { pointerId: 4 });
    assert.equal(win.pendingRafCount(), 0, "reduced-motion pointerup skips inertia RAF");

    // Pan drag caches getViewportScale once per gesture (zero per-move layout reads)
    let scaleCalls = 0;
    const scaleCtrl = cameraMod.createTurntable25dController({
      targetEl,
      win,
      signal: ac.signal,
      initialCam: { yaw: 0, zoom: 2, panX: 0, panY: 0 },
      clampCam: overview3dMod.clampOverview25dCam,
      center: overview3dMod.DIAL_3D_CENTER,
      toSceneCoords: (ev) => [ev.clientX, ev.clientY],
      getViewportScale: () => { scaleCalls++; return 1; },
      onChange: () => {},
    });
    targetEl.dispatch("pointerdown", { button: 0, pointerId: 9, clientX: 200, clientY: 200 });
    targetEl.dispatch("pointermove", { pointerId: 9, clientX: 215, clientY: 205, shiftKey: true });
    targetEl.dispatch("pointermove", { pointerId: 9, clientX: 230, clientY: 215, shiftKey: true });
    targetEl.dispatch("pointermove", { pointerId: 9, clientX: 245, clientY: 225, shiftKey: true });
    targetEl.dispatch("pointerup", { pointerId: 9 });
    assert.equal(scaleCalls, 1, "pan drag caches getViewportScale once across all pointermove frames");
    scaleCtrl.destroy();

    ac.abort();
    camCtrl.destroy();
  }

  // 2. canvas-25d-primitives: observeDprChange, resolveCanvasFontFamily, clampCanvasDpr motion cap, compare25dSlices, buildSpiral25dSegColors, createOffscreenLayer
  {
    const { doc, win } = makeFakeDom();
    const ac = new AbortController();
    let dprChanges = 0;
    win.devicePixelRatio = 1.25;
    primitivesMod.observeDprChange(win, ac.signal, () => { dprChanges++; });
    win.devicePixelRatio = 2;
    win.triggerResolutionChange("(resolution: 1.25dppx)");
    assert.equal(dprChanges, 1, "observeDprChange fires callback when resolution changes");
    win.devicePixelRatio = 1.5;
    win.triggerResolutionChange("(resolution: 2dppx)");
    assert.equal(dprChanges, 2, "observeDprChange re-arms for new DPR");
    ac.abort();
    win.triggerResolutionChange("(resolution: 1.5dppx)");
    assert.equal(dprChanges, 2, "observeDprChange stops firing after signal.abort()");

    assert.equal(primitivesMod.resolveCanvasFontFamily({ fontFamily: "'Segoe UI', sans-serif" }), "'Segoe UI', sans-serif");
    assert.equal(primitivesMod.resolveCanvasFontFamily({ fontFamily: "" }), "system-ui, sans-serif");
    assert.equal(primitivesMod.resolveCanvasFontFamily({ fontFamily: "inherit" }), "system-ui, sans-serif");

    assert.equal(primitivesMod.clampCanvasDpr({ devicePixelRatio: 2 }, { moving: true, cssSize: 640 }), 1.5, "motion DPR caps large canvases at 1.5");
    assert.equal(primitivesMod.clampCanvasDpr({ devicePixelRatio: 2 }, { moving: true, cssSize: 400 }), 1.5, "motion DPR caps sidebar-width canvases at 1.5");
    assert.equal(primitivesMod.clampCanvasDpr({ devicePixelRatio: 2 }, { moving: false, cssSize: 640 }), 2, "settle restores full 2x DPR");
    assert.equal(primitivesMod.clampCanvasDpr({ devicePixelRatio: 2 }, { moving: true, cssSize: 320 }), 2, "small canvases stay sharp at 2x DPR");

    const sorted = [
      { flat: false, sortY: 20, zBotAvg: 0, zAvg: 5 },
      { flat: true, sortY: -1e6, zBotAvg: 0, zAvg: 0 },
      { flat: false, sortY: 10, zBotAvg: 0, zAvg: 5 },
    ].sort(primitivesMod.compare25dSlices);
    assert.equal(sorted[0].flat, true, "compare25dSlices orders flat slabs first");
    assert.equal(sorted[1].sortY, 10, "compare25dSlices orders extruded slices back-to-front by sortY");

    const fakeTheme = {
      bg: "#ffffff",
      shade: "#1c212b",
      done: "#9ed6b4",
      task: "#5c86b4",
      main: "#cf4d4a",
      game: "#9c6496",
      toneColors: { "is-kw-doing": "#c8635f", "is-main-done": "#997464" },
    };
    const cDoing = primitivesMod.buildSpiral25dSegColors({ cls: "naut-main", kwCls: " naut-kw-doing" }, fakeTheme);
    assert.equal(cDoing.flatStroke, "#c8635f", "buildSpiral25dSegColors applies keyword status color precedence over base class");
    const cDoneEv = primitivesMod.buildSpiral25dSegColors({ cls: "naut-done-event" }, fakeTheme);
    assert.equal(cDoneEv.opacity, 0.42, "buildSpiral25dSegColors matches done-event SVG opacity");
    const cWorked = primitivesMod.buildSpiral25dSegColors({ cls: "naut-task naut-worked" }, fakeTheme);
    assert.equal(
      cWorked.flatFill,
      projection25dMod.mixCssColors(fakeTheme.task, fakeTheme.bg, 0.52),
      "buildSpiral25dSegColors uses 52% face tint for worked segments",
    );
    const cExpiredTask = primitivesMod.buildSpiral25dSegColors({ cls: "naut-task naut-expired-event" }, fakeTheme);
    assert.equal(cWorked.flatFill, cExpiredTask.flatFill, "buildSpiral25dSegColors matches expired-event 52% face tint");

    const cDoneTask = primitivesMod.buildSpiral25dSegColors({ cls: "naut-done" }, fakeTheme);
    assert.equal(
      cDoneTask.flatFill,
      projection25dMod.mixCssColors(fakeTheme.done, fakeTheme.bg, 0.66),
      "buildSpiral25dSegColors softens DONE tasks to 66% matte-paper tint",
    );

    const prismRef = primitivesMod.makePrismShades(cWorked.flatFill, fakeTheme.bg, fakeTheme.shade, { flatStroke: fakeTheme.task });
    assert.deepEqual(prismRef.topShades, cWorked.topShades, "makePrismShades topShades matches buildSpiral25dSegColors");
    assert.equal(prismRef.wallOutShades.length, 5, "makePrismShades computes 5 directional wallOut shades");
    assert.equal(prismRef.wallInShades.length, 5, "makePrismShades computes 5 directional wallIn shades");
    assert.equal(prismRef.wallOutShades[2], prismRef.wallOut, "wallOutShades[2] matches neutral wallOut");
    assert.equal(prismRef.wallInShades[2], prismRef.wallIn, "wallInShades[2] matches neutral wallIn");
    assert.equal(prismRef.wallOut, cWorked.wallOut, "makePrismShades wallOut matches buildSpiral25dSegColors (72%)");
    assert.equal(prismRef.wallIn, cWorked.wallIn, "makePrismShades wallIn matches buildSpiral25dSegColors (56%)");
    assert.equal(prismRef.wallCap, cWorked.wallCap, "makePrismShades wallCap matches buildSpiral25dSegColors (64%)");
    assert.equal(prismRef.flatStroke, fakeTheme.task, "makePrismShades preserves explicit flatStroke");

    const darkPrism = primitivesMod.makePrismShades(
      projection25dMod.mixCssColors("#6ca0d4", "#12161f", 0.72),
      "#12161f",
      "#05070c",
      { light: "#e8effc", flatStroke: "#6ca0d4" },
    );
    const luma = (css) => {
      const m = String(css).match(/\d+/g)?.map(Number) || [0, 0, 0];
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    assert.ok(luma(darkPrism.topShades[4]) > luma(darkPrism.topShades[0]), "dark-mode topShades lift toward luminous light token");
    assert.ok(luma(darkPrism.ridge) > luma(darkPrism.flatFill), "dark-mode ridge lifts above face color");

    const dimFace = projection25dMod.mixCssColors(fakeTheme.task, fakeTheme.bg, 0.22);
    const dimPrism = primitivesMod.makePrismShades(dimFace, fakeTheme.bg, fakeTheme.shade, { flatStroke: fakeTheme.task, dimmed: true });
    assert.equal(dimPrism.wallOut, projection25dMod.mixCssColors(dimFace, fakeTheme.shade, 0.86), "makePrismShades dimmed wallOut uses 86%");
    assert.equal(dimPrism.wallIn, projection25dMod.mixCssColors(dimFace, fakeTheme.shade, 0.80), "makePrismShades dimmed wallIn uses 80%");
    assert.equal(dimPrism.wallCap, projection25dMod.mixCssColors(dimFace, fakeTheme.shade, 0.83), "makePrismShades dimmed wallCap uses 83%");

    const mainCanvas = doc.createElement("canvas");
    const mainCtx = { drawImage() {} };
    assert.equal(primitivesMod.createOffscreenLayer(doc, mainCanvas, mainCtx, 100, 100), null, "createOffscreenLayer returns null when canvas lacks getContext");
    const freshDoc = {
      createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }),
    };
    const offLayer = primitivesMod.createOffscreenLayer(freshDoc, mainCanvas, mainCtx, 200, 150);
    assert.ok(offLayer && offLayer.canvas.width === 200 && offLayer.canvas.height === 150, "createOffscreenLayer allocates independent 2d layer");
  }

  // 3. help-popover-25d: toggle, aria-expanded, inside-click, outside-click, Escape, refreshIfOpen
  {
    const { doc } = makeFakeDom();
    const btnParent = doc.createElement("div");
    const popParent = doc.createElement("div");
    const ac = new AbortController();
    let ver = 1;
    const popCtrl = popoverMod.mount25dHelpPopover({
      btnParent,
      popParent,
      btnClass: "help-btn",
      activeClass: "is-open",
      popClass: "help-pop",
      btnTitle: "读图指南",
      getContent: () => ({
        title: `Title v${ver}`,
        rows: [["Key", `Row v${ver}`]],
        foot: "Gestures",
      }),
      signal: ac.signal,
    });
    assert.equal(popCtrl.btn.getAttribute("aria-expanded"), "false");
    assert.equal(popCtrl.isOpen(), false);

    // No-op when closed
    ver = 2;
    popCtrl.refreshIfOpen();
    assert.equal(popCtrl.pop.children.length, 0);

    // Click toggles open
    popCtrl.btn.dispatch("click", { stopPropagation() {} });
    assert.equal(popCtrl.isOpen(), true);
    assert.equal(popCtrl.btn.getAttribute("aria-expanded"), "true");
    assert.equal(popCtrl.pop.style.display, "block");
    assert.ok(popCtrl.pop.children[0].textContent.includes("Title v2"));

    // refreshIfOpen updates open content
    ver = 3;
    popCtrl.refreshIfOpen();
    assert.ok(popCtrl.pop.children[0].textContent.includes("Title v3"));

    // Inside click keeps open
    doc.dispatch("pointerdown", { target: popCtrl.pop.children[0] });
    assert.equal(popCtrl.isOpen(), true, "inside pointerdown keeps help popover open");

    // Outside click closes
    doc.dispatch("pointerdown", { target: doc.createElement("div") });
    assert.equal(popCtrl.isOpen(), false, "outside pointerdown closes help popover");
    assert.equal(popCtrl.btn.getAttribute("aria-expanded"), "false");

    // Escape closes
    popCtrl.btn.dispatch("click", { stopPropagation() {} });
    assert.equal(popCtrl.isOpen(), true);
    doc.dispatch("keydown", { key: "Escape" });
    assert.equal(popCtrl.isOpen(), false, "Escape closes help popover");

    // open25dHelpPopover: mounts dialog with head + close button and removes on × / outside click / Escape
    const standalone = popoverMod.open25dHelpPopover({
      popParent,
      popClass: "help-pop naut-head-help-pop",
      getContent: () => ({
        title: "Standalone Title",
        rows: [["Path", "Row 1"]],
        foot: "Gestures",
      }),
    });
    assert.equal(standalone.isOpen(), true);
    assert.ok(popParent.children.includes(standalone.pop));
    const headNode = standalone.pop.children.find((c) => c.classList?.contains?.("naut-25d-help-head"));
    const closeBtn = headNode?.children?.find((c) => c.classList?.contains?.("naut-25d-help-close"));
    assert.ok(headNode && closeBtn, "open25dHelpPopover renders header with close button");
    closeBtn.onclick({ stopPropagation() {} });
    assert.equal(standalone.isOpen(), false);
    assert.equal(popParent.children.includes(standalone.pop), false);

    const standaloneEsc = popoverMod.open25dHelpPopover({
      popParent,
      getContent: () => ({ title: "Esc Title", rows: [], foot: "" }),
    });
    doc.dispatch("pointerdown", { target: standaloneEsc.pop });
    assert.equal(standaloneEsc.isOpen(), true);
    doc.dispatch("keydown", { key: "Escape" });
    assert.equal(standaloneEsc.isOpen(), false);

    const standaloneOut = popoverMod.open25dHelpPopover({
      popParent,
      getContent: () => ({ title: "Outside Title", rows: [], foot: "" }),
    });
    doc.dispatch("pointerdown", { target: doc.createElement("div") });
    assert.equal(standaloneOut.isOpen(), false);
    ac.abort();
  }

  // 4. Overview 2.5D controller & renderer: modes, focus toggle/clear, angular dead-zone picking,
  //    opaque prism fills (globalAlpha === 1), ruler label spacing >= 10.5px, ring date collision avoidance
  {
    const daysRaw = [];
    for (let i = 0; i < 30; i++) {
      const dNum = i + 1;
      const dateStr = `2026-11-${String(dNum).padStart(2, "0")}`;
      const wd = new Date(2026, 10, dNum).getDay();
      daysRaw.push({
        date: dateStr,
        wd,
        has: i % 3 !== 0,
        humanMin: i % 3 !== 0 ? 240 + (i % 4) * 60 : 0,
        aiMin: i % 3 !== 0 ? 120 + (i % 3) * 45 : 0,
        doneN: i % 3 !== 0 ? 3 : 0,
        mainDone: i % 6 === 1 ? 1 : 0,
        mainTotal: i % 6 === 1 ? 1 : 0,
        listed: 4,
        first: i % 3 !== 0 ? 540 : null,
        last: i % 3 !== 0 ? 1260 : null,
        segs: i % 3 !== 0
          ? [
            { a: 540, b: 690, k: "main", l: `主线-${i}` },
            { a: 840, b: 960, k: "plan", l: `计划-${i}` },
            { a: 1200, b: 1260, k: "game", l: `游戏-${i}` },
          ]
          : [],
        pts: i % 3 !== 0 ? [{ t: 690, k: "mainDone", l: `完成-${i}` }] : [],
        ai: i % 3 !== 0 ? [[560, 660]] : [],
        aiTasks: [],
        aiPts: [],
        aiProjects: {},
        goals: [690],
        nudges: [600],
        spans: [[540, 690], [840, 960]],
        loadBins: Array.from({ length: 48 }, (_v, b) => (b >= 18 && b <= 32 ? 2.5 : b === 40 ? 1 : 0)),
      });
    }
    const model = overviewMod.buildOverviewModel(daysRaw);
    const { doc, win } = makeFakeDom();
    win.reducedMotion = true;
    const dialWrap = doc.createElement("div");
    const dialSvg = doc.createElement("svg");
    const cycSvg = doc.createElement("svg");
    const zoomLab = doc.createElement("span");
    const subbar = doc.createElement("div");
    const ac = new AbortController();

    const state = {
      model,
      view: "dial",
      dial3d: false,
      dialFocusDim: false,
      cycle: "quarter",
      N: 30,
      end: 29,
      focus: 29,
      filter: "all",
      win: [14 * 60, 17 * 60],
      aiLine: true,
      aiProjFilter: null,
      unit: "day",
      hl: null,
      meta: { phases: {}, anomalies: {}, ratings: {}, notes: {}, exps: [], ctx: [], goals: {} },
    };

    const { ctx, textCalls, fillCalls } = makeInstrumentedCanvasCtx();
    let modeChanges = 0;
    const pickedDays = [];
    const ctrl = dial3dMod.createDial3dController({
      dialWrap,
      dialSvg,
      cycSvg,
      state,
      signal: ac.signal,
      onPickDay: (idx) => { state.focus = idx; pickedDays.push(idx); },
      onShowTip: () => {},
      onHideTip: () => {},
      onModeChange: () => { modeChanges++; },
      render2d: () => {},
      renderCycle2d: () => ({ title: "2026 Q4", slots: [] }),
    });

    const canvas = dialWrap.children.find((c) => c.tagName === "CANVAS");
    assert.ok(canvas, "dial-3d creates canvas element");
    canvas.getContext = () => ctx;

    // mountToggle + setMode(true) + iso/high buttons + setMode(false)
    ctrl.mountToggle(subbar);
    const segBtns = subbar.children[0].children;
    assert.equal(segBtns.length, 2);
    segBtns[1].onclick(); // Switch to 2.5D
    win.flushRaf();
    assert.equal(state.dial3d, true);
    assert.equal(dialWrap.classList.contains("is-3d"), true);
    assert.ok(modeChanges >= 1);

    const presetsBar = dialWrap.children.find((c) => c.className === "naut-ov-3d-presets");
    const [isoBtn, highBtn] = presetsBar.children;
    highBtn.dispatch("click", {});
    assert.equal(highBtn.classList.contains("is-on"), true);
    assert.equal(isoBtn.classList.contains("is-on"), false);
    isoBtn.dispatch("click", {});
    assert.equal(isoBtn.classList.contains("is-on"), true);

    // Build hitList via render() and test click-ring toggle + same-ring untoggle + blank clear + dead-zone hit
    fillCalls.length = 0;
    textCalls.length = 0;
    ctrl.render(zoomLab);
    // Find ring-10 day center via polar coordinates projected at morph=1, iso pitch, yaw=0, zoom=1
    const meshDay = overview3dMod.buildOverviewReliefMesh(
      overviewMod.groupDialUnits(state.model.days, "day"),
      {
        days: state.model.days,
        weekly: false,
        ds: state.model.dayStartMin ?? 420,
        filter: "all",
        showAi: true,
      },
    );
    const runDay28 = meshDay.runs.find((r) => r.dayIdx === 28 && r.hitPts.length);
    assert.ok(runDay28, "day 28 prism has projected hitPts");
    const hp28 = runDay28.hitPts[runDay28.hitPts.length - 1];
    const [sx28, sy28] = overview3dMod.projectOverview25d(hp28[0], hp28[1], hp28[2], {
      cx: overview3dMod.DIAL_3D_CENTER,
      cy: overview3dMod.DIAL_3D_CENTER,
      pitch: overview3dMod.OVERVIEW_25D_PITCH_ISO,
      cosY: 1,
      sinY: 0,
      zoom: 1,
    });
    const clickCanvas = (x, y) => {
      canvas.dispatch("pointerdown", { button: 0, pointerId: 10, clientX: x, clientY: y });
      canvas.dispatch("pointerup", { button: 0, pointerId: 10, clientX: x, clientY: y });
    };
    clickCanvas(sx28, sy28);
    assert.equal(state.focus, 28, "clicking day 28 prism picks day 28");
    assert.equal(state.dialFocusDim, true, "clicking ring turns on dialFocusDim");
    // Clicking same focused ring again toggles dialFocusDim off
    clickCanvas(sx28, sy28);
    assert.equal(state.dialFocusDim, false, "clicking focused ring again toggles dialFocusDim off");
    // Re-focus ring, then click outside blank ground -> clears dialFocusDim
    clickCanvas(sx28, sy28);
    assert.equal(state.dialFocusDim, true);
    clickCanvas(5, 5);
    assert.equal(state.dialFocusDim, false, "clicking blank space clears dialFocusDim");

    // Angular dead-zone click (03:00 empty hour gap on ring 13) hits via unprojectOverview25d
    const ringW = (overview3dMod.DIAL_3D_R_OUT_2D - overview3dMod.DIAL_3D_R_IN_2D) / meshDay.rings.length;
    const rDead = overview3dMod.DIAL_3D_R_IN_2D + (13 + 0.5) * ringW;
    const [gxDead, gyDead] = overview3dMod.dial3dPolarXY(rDead, 180);
    const [sxDead, syDead] = overview3dMod.projectOverview25d(gxDead, gyDead, 0, {
      cx: overview3dMod.DIAL_3D_CENTER,
      cy: overview3dMod.DIAL_3D_CENTER,
      pitch: overview3dMod.OVERVIEW_25D_PITCH_ISO,
      cosY: 1,
      sinY: 0,
      zoom: 1,
    });
    pickedDays.length = 0;
    clickCanvas(sxDead, syDead);
    assert.equal(pickedDays[0], meshDay.rings[13].dayIndices[0], "blank angular dead-zone on ring picks via unprojectOverview25d");

    // Render all 4 modes + dialFocusDim=true + playback frame directly with instrumented ctx
    const assertFrameInvariants = (label, { checkOpaque = true } = {}) => {
      if (checkOpaque) {
        const quadFills = fillCalls.filter((f) => f.ops === "MLLLZ");
        assert.ok(quadFills.length > 0, `${label}: renders prism quad fills`);
        assert.equal(
          quadFills.every((f) => Math.abs(f.globalAlpha - 1) < 1e-6),
          true,
          `${label}: all beveled prism quads render opaque (globalAlpha === 1)`,
        );
      }
      // Ruler ticks are drawn left-aligned at x = rl.x + 7 (mesh.ruler.x = 20 -> x = 27)
      const rulerTickYs = textCalls
        .filter((t) => t.textAlign === "left" && Math.abs(t.x - 27) < 0.5)
        .map((t) => t.y)
        .sort((a, b) => a - b);
      assert.ok(rulerTickYs.length >= 2, `${label}: renders >= 2 non-collapsed ruler ticks`);
      for (let i = 1; i < rulerTickYs.length; i++) {
        assert.ok(
          rulerTickYs[i] - rulerTickYs[i - 1] >= 10.5 - 1e-6,
          `${label}: ruler tick labels keep >= 10.5px spacing (${rulerTickYs})`,
        );
      }
      // Ring date labels must not collide vertically + horizontally
      const dateLabels = textCalls.filter((t) => /^\d{2}\/\d{2}$/.test(t.text) && (t.textAlign === "left" || t.textAlign === "right"));
      for (let i = 0; i < dateLabels.length; i++) {
        const a = dateLabels[i];
        const ax0 = a.textAlign === "right" ? a.x - a.width : a.x;
        const ax1 = ax0 + a.width;
        for (let j = i + 1; j < dateLabels.length; j++) {
          const b = dateLabels[j];
          const bx0 = b.textAlign === "right" ? b.x - b.width : b.x;
          const bx1 = bx0 + b.width;
          const overlaps = Math.abs(a.y - b.y) < 10.5 && ax0 < bx1 && bx0 < ax1;
          assert.equal(overlaps, false, `${label}: ring date labels ${a.text} & ${b.text} must not overlap`);
        }
      }
    };

    const modes = [
      { label: "dial+day", view: "dial", unit: "day", cycle: "quarter", focusDim: false },
      { label: "dial+day+focusDim", view: "dial", unit: "day", cycle: "quarter", focusDim: true },
      { label: "dial+week", view: "dial", unit: "week", cycle: "quarter", focusDim: false },
      { label: "cyc+week", view: "cyc", unit: "day", cycle: "week", focusDim: false },
      { label: "cyc+quarter", view: "cyc", unit: "day", cycle: "quarter", focusDim: false },
    ];
    for (const m of modes) {
      state.view = m.view;
      state.unit = m.unit;
      state.cycle = m.cycle;
      state.dialFocusDim = m.focusDim;
      fillCalls.length = 0;
      textCalls.length = 0;
      ctrl.render(zoomLab);
      assertFrameInvariants(m.label, { checkOpaque: true });
    }

    // Playback frame rendering in dial+day
    state.view = "dial";
    state.unit = "day";
    state.dialFocusDim = false;
    const pbUnits = overviewMod.groupDialUnits(state.model.days, "day");
    const pbFrames = overviewMod.buildDialPlaybackFrames(pbUnits, { filter: "all", showAi: true });
    fillCalls.length = 0;
    textCalls.length = 0;
    ctrl.beginPlayback(pbUnits, pbFrames);
    ctrl.updatePlayback(0.6, Math.floor(pbUnits.length * 0.6), pbFrames[Math.floor(pbFrames.length * 0.6)]);
    assert.ok(textCalls.some((t) => t.text.includes("→")), "playback frame renders progress span label");
    ctrl.endPlayback();

    // Active search in 2.5D Dial dims non-matching prisms (run.dimmed -> globalAlpha < 0.5) while matched prisms stay opaque
    state.view = "dial";
    state.unit = "day";
    state.dialFocusDim = false;
    state.searchQuery = "核心";
    state.model.days[28].segs[0].l = "核心重构";
    state.searchResult = searchDistMod.evaluateOverviewSearch(state.model.days, state.searchQuery, { rangeStart: 0, rangeEnd: 29 });
    fillCalls.length = 0;
    ctrl.render(zoomLab);
    const searchQuads = fillCalls.filter((f) => f.ops === "MLLLZ");
    assert.ok(searchQuads.some((f) => f.globalAlpha < 0.5), "2.5D Dial renders run.dimmed prisms at reduced alpha under active search");
    assert.ok(searchQuads.some((f) => Math.abs(f.globalAlpha - 1) < 1e-6), "2.5D Dial keeps matched prisms opaque");
    state.searchQuery = "";
    state.searchResult = null;

    // 2.5D Cycle (month/quarter/year) draws ground innerTicks cleanly and caches mesh by P0.startStr across same-period focus scrubs
    state.view = "cyc";
    state.cycle = "month";
    state.model.days[25].logN = 3;
    state.model.days[25].pomoN = 2;
    state.focus = 25;
    let strokeCalls = 0;
    const origStroke = ctx.stroke;
    ctx.stroke = () => { strokeCalls++; };
    const pFirst = ctrl.render(zoomLab);
    assert.ok(pFirst && strokeCalls > 0, "2.5D Cycle month renders ground-plane innerTicks without error");
    state.focus = 26;
    const pSecond = ctrl.render(zoomLab);
    assert.equal(pSecond, pFirst, "scrubbing focus within same Cycle period reuses cached mesh by P0.startStr");
    ctx.stroke = origStroke;
    state.view = "dial";

    // Switching Overview relief sub-views (dial <-> cyc) or calling pause() resets camera transform
    ctrl.render(zoomLab);
    ctrl.zoomBy(1.5, zoomLab);
    assert.notEqual(zoomLab.textContent, "100%", "zoomBy updates Overview 2.5D zoom label");
    state.view = "cyc";
    state.cycle = "week";
    ctrl.render(zoomLab);
    assert.equal(zoomLab.textContent, "100%", "switching dial -> cyc resets camera transform");
    ctrl.zoomBy(1.5, zoomLab);
    assert.notEqual(zoomLab.textContent, "100%");
    ctrl.pause();
    assert.equal(zoomLab.textContent, "100%", "pause() (switching to cmp) resets camera transform");
    state.view = "dial";
    ctrl.render(zoomLab);

    // Pure yaw drag skips redundant zoom label DOM writes and lazily skips hull compute until wheel
    let zoomSetTextCalls = 0;
    zoomLab.setText = (t) => { zoomSetTextCalls++; zoomLab.textContent = String(t ?? ""); };
    ctrl.render(zoomLab);
    const writesAfterRender = zoomSetTextCalls;
    canvas.dispatch("pointerdown", { button: 0, pointerId: 21, clientX: 250, clientY: 250 });
    canvas.dispatch("pointermove", { pointerId: 21, clientX: 290, clientY: 250, shiftKey: false });
    win.flushRaf();
    assert.equal(zoomSetTextCalls, writesAfterRender, "syncZoomLab skips redundant DOM setText during pure yaw drag");
    canvas.dispatch("pointerup", { pointerId: 21 });
    win.flushRaf();

    // setMode(false) transitions cleanly back to 2D
    segBtns[0].onclick();
    assert.equal(state.dial3d, false);
    assert.equal(dialWrap.classList.contains("is-3d"), false);

    // Overview 2.5D palette lifts HSL saturation/lightness cleanly while preserving 3D depth luminance hierarchy
    const ovLightPal = dial3dRenderMod.readOverviewDialPalette(win, dialWrap);
    const rgbSat = (css) => {
      const [r, g, b] = projection25dMod.parseCssColorToRgb(css).map((v) => v / 255);
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      const d = mx - mn;
      const l = (mx + mn) / 2;
      return d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
    };
    const rgbLuma = (css) => {
      const m = String(css).match(/\d+/g)?.map(Number) || [0, 0, 0];
      return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
    };
    const oldWorkedAi = primitivesMod.buildSpiral25dSegColors(
      { cls: "naut-task naut-worked" },
      { bg: "#ffffff", shade: "#1c212b", task: ovLightPal.ai },
    );
    const expectedVividAi = projection25dMod.liftCssColorHsl(ovLightPal.ai, 0.16, 0.11);
    assert.equal(
      ovLightPal.kindPrisms.ai.flatFill,
      projection25dMod.mixCssColors(expectedVividAi, ovLightPal.bg, 0.88),
      "Overview AI prism face uses HSL-lifted 88% overviewMix",
    );
    assert.equal(ovLightPal.kindPrisms.ai.flatStroke, expectedVividAi, "Overview flatStroke uses lifted vivid hue");
    assert.ok(
      rgbSat(ovLightPal.kindPrisms.ai.wallOut) > rgbSat(oldWorkedAi.wallOut) + 0.15,
      "Overview AI outer wall stays lively instead of collapsing to muddy gray-brown",
    );
    assert.ok(
      rgbLuma(ovLightPal.kindPrisms.ai.wallIn) < rgbLuma(ovLightPal.kindPrisms.ai.wallOut)
        && rgbLuma(ovLightPal.kindPrisms.ai.wallOut) < rgbLuma(ovLightPal.kindPrisms.ai.topShades[0])
        && rgbLuma(ovLightPal.kindPrisms.ai.topShades[0]) <= rgbLuma(ovLightPal.kindPrisms.ai.topShades[4]),
      "Overview light prisms keep strict 3D depth luminance hierarchy",
    );
    assert.ok(
      rgbSat(ovLightPal.projOtherPrism.flatStroke) < 0.12,
      "achromatic projOther fallback stays neutral without spurious saturation boost",
    );

    // Dark mode dimmed prisms remain darker on walls than tops (no light-border inversion)
    const { doc: darkDoc, win: darkWin } = makeFakeDom();
    darkDoc.body = { classList: { contains: (c) => c === "theme-dark" } };
    const darkWrap = darkDoc.createElement("div");
    const ovDarkPal = dial3dRenderMod.readOverviewDialPalette(darkWin, darkWrap);
    assert.equal(ovDarkPal.isDarkSurface, true, "dark host auto-matches Ink Night surface");
    assert.equal(ovDarkPal.bg, "#12161f", "dark host auto-matches curated Ink Night background");
    assert.equal(ovDarkPal.track, "#1e2636", "dark host auto-matches Ink Night track token");
    assert.equal(
      ovDarkPal.kindPrisms.ai.flatFill,
      projection25dMod.mixCssColors(projection25dMod.liftCssColorHsl(ovDarkPal.ai, 0.12, 0.07), ovDarkPal.bg, 0.90),
      "dark host auto-matches Ink Night 90% overviewMix",
    );
    assert.ok(
      rgbLuma(ovDarkPal.dimKindPrisms.ai.wallOut) < rgbLuma(ovDarkPal.dimKindPrisms.ai.topShades[0]),
      "dark-mode dimmed Overview wallOut stays darker than topShades[0]",
    );

    // applyVisualTheme / clearVisualTheme + ink-dark stage theme in light Obsidian
    const propMap = new Map();
    const themeDoc = {
      body: {
        dataset: {},
        classList: { contains: () => false },
        style: {
          setProperty: (k, v) => propMap.set(k, v),
          removeProperty: (k) => propMap.delete(k),
        },
      },
    };
    themeTokensMod.applyVisualTheme(themeDoc, { visualTheme: "ink-dark", colors: { task: "#557799" } });
    assert.equal(themeDoc.body.dataset.nautTheme, "ink-dark");
    assert.equal(propMap.get("--naut-c-task"), "#557799");
    const inkWrap = { ownerDocument: themeDoc };
    const ovInkPal = dial3dRenderMod.readOverviewDialPalette(darkWin, inkWrap);
    assert.equal(ovInkPal.isDarkSurface, true, "ink-dark Overview palette reports dark stage surface");
    assert.equal(ovInkPal.themeId, "ink-dark");
    assert.equal(
      ovInkPal.kindPrisms.ai.flatFill,
      projection25dMod.mixCssColors(projection25dMod.liftCssColorHsl(ovInkPal.ai, 0.12, 0.07), ovInkPal.bg, 0.90),
      "ink-dark Overview palette uses 90% overviewMix",
    );
    assert.ok(
      rgbLuma(ovInkPal.kindPrisms.ai.topShades[4]) > rgbLuma(ovInkPal.kindPrisms.ai.topShades[0]),
      "ink-dark Overview topShades lift toward luminous light token",
    );
    for (const stageTheme of ["parchment", "vivid"]) {
      themeTokensMod.applyVisualTheme(themeDoc, { visualTheme: stageTheme, colors: {} });
      const pal = dial3dRenderMod.readOverviewDialPalette(win, { ownerDocument: themeDoc });
      for (const key of ["main", "plan", "unplan", "event", "game", "ai"]) {
        const p = pal.kindPrisms[key];
        assert.ok(
          rgbLuma(p.wallIn) < rgbLuma(p.wallOut)
            && rgbLuma(p.wallOut) < rgbLuma(p.topShades[0])
            && rgbLuma(p.topShades[0]) <= rgbLuma(p.topShades[4]),
          `${stageTheme} ${key} prism maintains strict 3D luminance hierarchy`,
        );
      }
    }
    themeTokensMod.clearVisualTheme(themeDoc);
    assert.equal(themeDoc.body.dataset.nautTheme, undefined);
    assert.equal(propMap.has("--naut-c-task"), false);

    ctrl.destroy();
    ac.abort();
  }

  // 4. Overview Streamgraph UI controller: Galaxy default -> Ink switch -> facet switch -> solo/dblclick -> memoization -> pause/destroy
  {
    const { doc, win, makeEl } = makeFakeDom();
    let fillRectCount = 0;
    let drawImageCount = 0;
    const { ctx } = makeInstrumentedCanvasCtx();
    ctx.fillRect = () => { fillRectCount++; };
    ctx.drawImage = () => { drawImageCount++; };
    const origCreate = doc.createElement.bind(doc);
    doc.createElement = (tag) => {
      const el = origCreate(tag);
      if (tag === "canvas") el.getContext = () => ctx;
      return el;
    };
    const ac = new AbortController();
    const wrap = makeEl("div");
    wrap.ownerDocument = doc;
    const subbar = makeEl("div");
    subbar.ownerDocument = doc;
    const picked = [];
    const state = {
      view: "stream",
      focus: 0,
      full: false,
      streamSkin: "galaxy",
      streamFacet: "projects",
      streamFacetTouched: false,
      streamBaseline: "wiggle",
      streamSmooth: 5,
      streamDrift: false,
      streamSolo: null,
    };
    const days = [
      {
        i: 0, date: "2026-12-01", wd: 1, has: true, aiMin: 90,
        segs: [{ a: 540, b: 600, k: "plan" }],
        aiProj: [{ a: 600, b: 690, p: "agent-deck" }],
        aiTasks: [],
        aiModels: { "claude-opus-5-5": 800000 },
        aiAgents: { claude: 90 },
      },
      {
        i: 1, date: "2026-12-02", wd: 2, has: true, aiMin: 120,
        segs: [{ a: 540, b: 620, k: "main" }],
        aiProj: [{ a: 620, b: 740, p: "nautilus-spiral" }],
        aiTasks: [],
        aiModels: { antigravity: 900000 },
        aiAgents: { antigravity: 120 },
      },
    ];
    const streamCtrl = streamMod.createOverviewStreamController({
      container: wrap,
      state,
      plugin: null,
      signal: ac.signal,
      onPickDay: (idx) => picked.push(idx),
      onToggleFull: () => { state.full = !state.full; },
    });
    streamCtrl.mountSubbar(subbar);
    streamCtrl.render(days, 10);

    const box = wrap.children[1];
    assert.equal(box.classList.contains("is-galaxy"), true, "Stream defaults to Galaxy skin");
    assert.equal(subbar.children.length, 3, "Stream subbar slimmed to 3 control groups");
    const facetButtons = subbar.children[0].children;
    const popWrap = subbar.children[1];
    const popTrigger = popWrap.children[0];
    const pop = popWrap.children[1];
    assert.equal(pop.classList.contains("is-hidden"), true, "settings popover starts collapsed");
    popTrigger.onclick();
    assert.equal(pop.classList.contains("is-hidden"), false, "clicking Display Settings opens popover");
    const skinButtons = pop.children[0].children[1].children;
    skinButtons[1].onclick(); // switch to Ink
    assert.equal(state.streamSkin, "ink");
    assert.equal(box.classList.contains("is-galaxy"), false, "Ink skin removes is-galaxy");

    facetButtons[1].onclick(); // switch to Models
    assert.equal(state.streamFacet, "models");
    assert.equal(state.streamFacetTouched, true);

    const legendChips = wrap.children[2].children;
    assert.ok(legendChips.length >= 2, "legend chips rendered for models facet");
    legendChips[0].onclick();
    assert.ok(state.streamSolo != null, "clicking legend chip solos a series");

    const canvas = box.children[0];
    canvas.dispatch("click", { clientX: 600, clientY: 160 });
    assert.equal(picked[0], 11, "clicking stream canvas maps X back to global day index");

    const readoutEl = wrap.children[0];
    const expBtn = subbar.children[2].children[0];
    assert.equal(expBtn.disabled, false, "export PNG enabled when data exists");

    // Focus-only render(days, 10) reuses cached geometry & skips static offscreen rebuild
    state.focus = 10;
    streamCtrl.render(days, 10);
    const fillsBeforeFocusOnly = fillRectCount;
    const drawsBeforeFocusOnly = drawImageCount;
    state.focus = 11;
    streamCtrl.render(days, 10);
    assert.equal(fillRectCount, fillsBeforeFocusOnly, "focus-only re-render skips static offscreen repaint");
    assert.equal(drawImageCount, drawsBeforeFocusOnly + 1, "focus-only re-render only redraws overlay");

    const readoutItems = readoutEl.children[2]?.children || [];
    assert.ok(readoutItems.some((it) => it.classList.contains("is-hit")), "readout highlights active soloed item with is-hit");

    // dblclick on canvas toggles solo on the ribbon under cursor
    const soloBeforeDbl = state.streamSolo;
    canvas.dispatch("dblclick", { clientX: 320, clientY: 320 });
    assert.notEqual(state.streamSolo, soloBeforeDbl, "dblclick toggles ribbon solo");
    if (state.streamSolo != null) {
      canvas.dispatch("dblclick", { clientX: 320, clientY: 320 });
      assert.equal(state.streamSolo, null, "second dblclick clears solo");
    }

    // Smoothing slider lives inside Display Settings popover and coalesces render via RAF
    const livePopWrap = subbar.children[1];
    const livePopTrigger = livePopWrap.children[0];
    const livePop = livePopWrap.children[1];
    const smoothRow = livePop.children[2];
    const slider = smoothRow.children[1].children[0];
    const smoothValEl = smoothRow.children[1].children[1];
    const smoothHintEl = livePop.children[3];
    assert.equal(typeof slider.oninput, "function", "smooth slider binds via oninput");
    slider.value = "9";
    slider.oninput();
    assert.equal(state.streamSmooth, 9);
    win.flushRaf();

    // Short 2-day & 7-day windows protect against over-smoothing & show clamp label in popover
    state.streamSmooth = 5;
    streamCtrl.render(days, 0);
    if (livePop.classList.contains("is-hidden")) livePopTrigger.onclick();
    assert.equal(smoothValEl.textContent, "1d (5d)", "2-day slice clamps effective smoothing display to 1d (5d)");
    assert.equal(smoothHintEl.classList.contains("is-hidden"), false, "short-window smooth hint visible");
    const days7 = Array.from({ length: 7 }, (_, i) => ({ ...days[0], i, date: `2026-12-0${i + 1}`, wd: (i + 1) % 7 }));
    streamCtrl.render(days7, 0);
    assert.equal(smoothValEl.textContent, "2d (5d)", "7-day slice clamps effective smoothing display to 2d (5d)");

    // Non-AI fallback auto-switches facet from projects -> energy AND syncs subbar active button
    state.streamFacetTouched = false;
    state.streamFacet = "projects";
    const humanOnlyDays = [{ i: 0, date: "2026-12-03", wd: 3, has: true, aiMin: 0, segs: [{ a: 540, b: 600, k: "main" }], aiProj: [], aiTasks: [], aiModels: {}, aiAgents: {} }];
    streamCtrl.render(humanOnlyDays, 0);
    assert.equal(state.streamFacet, "energy");
    assert.equal(subbar.children[0].children[3].classList.contains("is-on"), true, "auto-facet syncs subbar highlight");

    // Empty-state disables export PNG & fallback button updates facet and syncs subbar highlight
    state.streamFacet = "models";
    state.streamFacetTouched = true;
    streamCtrl.render(humanOnlyDays, 0);
    assert.equal(subbar.children[2].children[0].disabled, true, "export PNG disabled on empty facet");
    const emptyEl = box.children[1];
    assert.equal(emptyEl.classList.contains("is-hidden"), false, "empty state shown for models on non-AI days");
    const emptySwitchBtn = emptyEl.children[1];
    emptySwitchBtn.onclick();
    assert.equal(state.streamFacet, "energy");
    assert.equal(subbar.children[0].children[3].classList.contains("is-on"), true, "empty-state switch syncs subbar highlight");
    assert.equal(subbar.children[2].children[0].disabled, false, "export PNG re-enabled after switching to non-empty facet");

    // Active search in Streamgraph dims non-matching ribbons via focusKeys Set while keeping galaxyCache warm & drawing overlay markers
    state.streamSkin = "galaxy";
    state.streamFacet = "projects";
    state.streamFacetTouched = true;
    state.streamSolo = null;
    state.searchQuery = "proj:agent-deck";
    state.searchResult = searchDistMod.evaluateOverviewSearch(days, state.searchQuery, { rangeStart: 0, rangeEnd: 1 });
    const drawsBeforeSearch = drawImageCount;
    streamCtrl.render(days, 10);
    assert.ok(drawImageCount > drawsBeforeSearch, "Streamgraph repaints cleanly under active search");
    streamCtrl.drawOverlayOnly();
    assert.ok(drawImageCount > drawsBeforeSearch + 1, "drawOverlayOnly updates crosshair & search day markers without static rebuild");
    streamRenderMod.renderStreamStaticBuffer({
      ctx,
      geom: {
        W: 600, H: 300, padL: 16, padR: 16, padT: 22, padB: 30, plotW: 568, plotH: 248,
        days, samples: 2, xs: new Float64Array([16, 584]),
        layers: [{ key: "agent-deck", label: "agent-deck", tokenVar: "--naut-proj-0", galaxyColor: "#f39b6d", y0: new Float64Array([200, 200]), y1: new Float64Array([100, 100]) }],
        labels: [],
      },
      skin: "galaxy",
      pal: streamRenderMod.readStreamInkPalette(win, box),
      focusKeys: new Set(["agent-deck"]),
    });
    state.searchQuery = "";
    state.searchResult = null;

    streamCtrl.pause();
    assert.equal(win.pendingRafCount(), 0);
    streamCtrl.destroy();
    ac.abort();
  }

  // 8. Shared observeStableWidth, readNautTheme & fitCanvasText helpers
  {
    const [{ observeStableWidth }, { readNautTheme, NAUT_TONE_TOKENS }, { fitCanvasText }] = await Promise.all([
      import(pathToFileURL(path.join(ROOT_DIR, "src/ui/dom-helpers.js")).href),
      import(pathToFileURL(path.join(ROOT_DIR, "src/ui/theme-tokens.js")).href),
      import(pathToFileURL(path.join(ROOT_DIR, "src/ui/export/primitives.js")).href),
    ]);
    let lastCb = null;
    let disconnected = false;
    class MockRO {
      constructor(cb) { lastCb = cb; }
      observe() {}
      disconnect() { disconnected = true; }
    }
    const timers = [];
    const mockWin = {
      ResizeObserver: MockRO,
      setTimeout: (fn) => { const h = { fn, cancelled: false }; timers.push(h); return h; },
      clearTimeout: (h) => { if (h) h.cancelled = true; },
      getComputedStyle: () => ({
        fontFamily: "Inter",
        getPropertyValue: (name) => (name === "--naut-bg" ? "#fafaf9" : ""),
      }),
    };
    const origSet = globalThis.setTimeout, origClr = globalThis.clearTimeout;
    globalThis.setTimeout = mockWin.setTimeout;
    globalThis.clearTimeout = mockWin.clearTimeout;
    try {
      const ac = new AbortController();
      const target = { clientWidth: 400, ownerDocument: { defaultView: mockWin, body: { classList: { contains: () => false } } } };
      const calls = [];
      observeStableWidth(target, (w, prev) => calls.push([w, prev]), { win: mockWin, signal: ac.signal, debounceMs: 50, threshold: 4 });
      // Sub-threshold & height-only jitter (400 -> 402) must be ignored
      lastCb([{ contentRect: { width: 402, height: 600 } }]);
      assert.equal(timers.length, 0);
      // Bounce-back jitter (400 -> 460 -> 400) must cancel pending timer and emit 0 callbacks
      lastCb([{ contentRect: { width: 460, height: 600 } }]);
      assert.equal(timers.length, 1);
      lastCb([{ contentRect: { width: 400, height: 600 } }]);
      assert.equal(timers[0].cancelled, true, "bounce back to committedW cancels pending debounce timer");
      for (const t of timers) if (!t.cancelled) t.fn();
      assert.deepEqual(calls, []);
      // Real width change triggers once after debounce
      lastCb([{ contentRect: { width: 460, height: 600 } }]);
      lastCb([{ contentRect: { width: 480, height: 600 } }]);
      for (const t of timers) if (!t.cancelled) t.fn();
      assert.deepEqual(calls, [[480, 400]]);
      ac.abort();
      assert.equal(disconnected, true);

      const theme = readNautTheme(target, mockWin);
      assert.equal(theme.bg, "#fafaf9");
      assert.equal(theme.isDark, false);
      assert.equal(theme.material.planMix, 0.84);
      assert.equal(theme.material.workedMix, 0.52);
      assert.equal(theme.material.doneMix, 0.66);

      const darkAutoTarget = { clientWidth: 400, ownerDocument: { defaultView: mockWin, body: { classList: { contains: (c) => c === "theme-dark" }, dataset: {} } } };
      const darkWin = { getComputedStyle: () => ({ fontFamily: "Inter", getPropertyValue: () => "" }) };
      const darkAutoTheme = readNautTheme(darkAutoTarget, darkWin);
      assert.equal(darkAutoTheme.bg, "#12161f");
      assert.equal(darkAutoTheme.track, "#1e2636");
      assert.equal(darkAutoTheme.material.workedMix, 0.72);
      assert.equal(darkAutoTheme.material.doneMix, 0.82);

      // Collapsible > toggle inside bindSpiralOrbit25d
      const { bindSpiralOrbit25d } = await import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/orbit-3d.js")).href);
      const { doc: orbDoc, win: orbWin } = makeFakeDom();
      const orbStage = orbDoc.createElement("div");
      const orbSvg = orbDoc.createElement("svg");
      const findByClsOrb = (n, cls) => [
        ...(n.classList?.contains?.(cls) ? [n] : []),
        ...(n.children || []).flatMap((ch) => findByClsOrb(ch, cls)),
      ];
      const fakeView = { render() {} };
      const stopOrb = bindSpiralOrbit25d({
        stage: orbStage,
        svg: orbSvg,
        win: orbWin,
        view: fakeView,
        plugin: { settings: { visualTheme: "paper" }, saveSoon() {} },
        cfg: { spiral25dAngle: "iso", visualTheme: "paper" },
        initialCam: { yaw: 0, zoom: 1, panX: 0, panY: 0 },
        dialCenter: 160,
        getHull: () => [],
        onApplyCam() {},
      });
      const ctrlBar = findByClsOrb(orbStage, "naut-25d-controls")[0];
      const ctrlTray = findByClsOrb(ctrlBar, "naut-25d-ctrl-tray")[0];
      const toggleBtn = findByClsOrb(ctrlBar, "is-toggle")[0];
      assert.equal(findByClsOrb(ctrlBar, "is-theme").length, 0, "2.5D pill no longer duplicates visual theme button");
      assert.equal(findByClsOrb(ctrlBar, "is-help").length, 0, "2.5D pill no longer duplicates 2.5D help button");
      assert.equal(ctrlTray.children.length, 4, "2.5D pill tray keeps strictly the 4 camera controls");
      assert.equal(ctrlBar.classList.contains("is-collapsed"), true, "2.5D controls start collapsed to >");
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "false");
      toggleBtn.onclick({ stopPropagation() {} });
      assert.equal(ctrlBar.classList.contains("is-collapsed"), false, "clicking > expands tray");
      assert.equal(toggleBtn.getAttribute("aria-expanded"), "true");
      assert.equal(fakeView._controls25dOpen, true, "expanded state persists across view re-renders");
      stopOrb();
      for (const k of Object.keys(NAUT_TONE_TOKENS)) {
        assert.ok(theme.toneColors[k], `theme.toneColors includes ${k}`);
      }
      assert.match(theme.toneColors["is-main-done"], /^rgb\(/, "theme.toneColors blends is-main-done");
      assert.equal(theme.toneColors["is-kw-doing"], "#c8635f");
      const mockCtx = { measureText: (s) => ({ width: [...String(s)].length * 10 }) };
      assert.equal(fitCanvasText(mockCtx, "HelloWorld", 50), "Hell…");
      assert.equal(fitCanvasText(mockCtx, "Hi", 50), "Hi");

      // Shared canvas & DOM helpers: parseViewBox, markerScale25d, clampCanvasDpr, ensureSpiralDefs, createFloatingTip
      const [
        { parseViewBox, markerScale25d, clampCanvasDpr },
        { ensureSpiralDefs, createFloatingTip },
      ] = await Promise.all([
        import(pathToFileURL(path.join(ROOT_DIR, "src/ui/canvas-25d-primitives.js")).href),
        import(pathToFileURL(path.join(ROOT_DIR, "src/ui/dom-helpers.js")).href),
      ]);
      assert.deepEqual(parseViewBox("10, 20 400 300"), { x: 10, y: 20, w: 400, h: 300 });
      assert.deepEqual(parseViewBox({ getAttribute: () => "-5 0 200 100" }), { x: -5, y: 0, w: 200, h: 100 });
      assert.deepEqual(parseViewBox("bad"), { x: 0, y: 0, w: 320, h: 320 });
      assert.ok(markerScale25d(4) < markerScale25d(1) && markerScale25d(1) === 1);
      assert.equal(clampCanvasDpr({ devicePixelRatio: 3 }), 2);
      assert.equal(clampCanvasDpr({ devicePixelRatio: 1.5 }), 1.5);

      const { doc: svgDoc } = makeFakeDom();
      svgDoc.createElementNS = (_ns, tag) => svgDoc.createElement(tag);
      svgDoc.body = svgDoc.createElement("body");
      svgDoc.defaultView = { innerWidth: 1000 };
      const emptySvg = svgDoc.createElementNS("http://www.w3.org/2000/svg", "svg");
      const emptyDefs = ensureSpiralDefs(emptySvg, { hatch: false, dots: false, antigravity: null, doc: svgDoc });
      assert.equal(emptyDefs.defsEl, null, "ensureSpiralDefs skips <defs> when nothing is requested");
      const fullSvg = svgDoc.createElementNS("http://www.w3.org/2000/svg", "svg");
      const fullDefs = ensureSpiralDefs(fullSvg, {
        prefix: "t",
        hatch: { size: 6, cls: "h-line" },
        dots: true,
        antigravity: { x1: 0, y1: 0, x2: 10, y2: 10 },
        doc: svgDoc,
      });
      assert.ok(fullDefs.defsEl && fullDefs.hatchId.startsWith("t-hatch-") && fullDefs.dotPatId.startsWith("t-dot-") && fullDefs.agGradId.startsWith("t-ag-"));

      const tip = createFloatingTip(svgDoc, "naut-float-tip");
      tip.show({ clientX: 980, clientY: 50 }, "hello");
      assert.equal(tip.el.style.display, "block");
      assert.equal(tip.el.textContent, "hello");
      tip.hide();
      assert.equal(tip.el.style.display, "none");
      tip.destroy();

      // 2-finger touch pinch-to-zoom & unmoved contextmenu drag cleanup in createTurntable25dController
      const { createTurntable25dController } = await import(pathToFileURL(path.join(ROOT_DIR, "src/ui/camera-25d.js")).href);
      const { doc: camDoc, win: camWin } = makeFakeDom();
      const stageEl = camDoc.createElement("div");
      const dragEnds = [];
      const camCtrl = createTurntable25dController({
        targetEl: stageEl,
        win: camWin,
        clampCam: (c) => ({
          yaw: Number(c.yaw) || 0,
          zoom: Math.max(0.6, Math.min(3.0, Number(c.zoom) || 1)),
          panX: Number(c.panX) || 0,
          panY: Number(c.panY) || 0,
        }),
        toSceneCoords: (ev) => [ev.clientX, ev.clientY],
        onDragEnd: (info) => dragEnds.push(info),
      });
      stageEl.dispatch("pointerdown", { pointerType: "touch", pointerId: 11, button: 0, clientX: 100, clientY: 160 });
      stageEl.dispatch("pointerdown", { pointerType: "touch", pointerId: 12, button: 0, clientX: 200, clientY: 160 });
      assert.equal(camCtrl.isDragging(), true, "two-finger touch starts pinch drag");
      stageEl.dispatch("pointermove", { pointerType: "touch", pointerId: 12, clientX: 300, clientY: 160 });
      assert.equal(Math.round(camCtrl.getCam().zoom * 100), 200, "pinch spreading doubles zoom");
      stageEl.dispatch("pointerup", { pointerType: "touch", pointerId: 12, clientX: 300, clientY: 160 });
      assert.equal(dragEnds.at(-1)?.wasAxis, "zoom", "pinch settle reports zoom drag end");
      stageEl.dispatch("pointerup", { pointerType: "touch", pointerId: 11, clientX: 100, clientY: 160 });
      stageEl.dispatch("pointerdown", { pointerType: "touch", pointerId: 13, button: 0, clientX: 140, clientY: 140 });
      stageEl.dispatch("contextmenu", { clientX: 140, clientY: 140 });
      stageEl.dispatch("pointermove", { pointerType: "touch", pointerId: 13, clientX: 180, clientY: 140 });
      assert.equal(camCtrl.isDragging(), false, "contextmenu cancels unmoved single-finger drag");
      camCtrl.destroy();
    } finally {
      globalThis.setTimeout = origSet;
      globalThis.clearTimeout = origClr;
    }
  }

  // Unified task-row helpers & shared 2D gap/slot + embed spiral E2E
  {
    const {
      classifySectionTimeLayout,
      resolveRowAutoGlyph,
      sectionNeedsGlyphSlot,
    } = await import(pathToFileURL(path.join(ROOT_DIR, "src/ui/task-row.js")).href);
    const { renderSpiralGapsAndSlots } = await import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/svg-2d-layers.js")).href);
    const { drawEmbeddedSpiral } = await import(pathToFileURL(path.join(ROOT_DIR, "src/editor/embed-spiral.js")).href);
    const { DEFAULTS } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href);
    const { parseJournal } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href);
    const { applyWork, schedule } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/schedule.js")).href);
    const { settleDoneTasks } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/timing-rules.js")).href);
    const { resolveDayBounds } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href);

    assert.equal(classifySectionTimeLayout([{ time: "00:00–00:03" }, { time: "00:19" }]), "is-time-range");
    assert.equal(classifySectionTimeLayout([{ time: "23:30–次日 00:30" }, { time: "09:00" }]), "is-time-nextday");
    assert.equal(classifySectionTimeLayout([{ time: "" }, { time: "—" }]), "is-timeless");
    assert.equal(resolveRowAutoGlyph({ item: { kw: "PAUSED", paused: true, state: "open" } }).glyph, "⏸");
    assert.equal(resolveRowAutoGlyph({ item: { kw: "TOREVIEW", paused: true, state: "open" } }).glyph, "◎");
    assert.equal(resolveRowAutoGlyph({ item: { kw: "PAUSED", paused: true, state: "done" } }), null);
    assert.equal(resolveRowAutoGlyph({ upNext: true, item: { kw: "PAUSED", paused: true, state: "open" } }), null);
    assert.equal(sectionNeedsGlyphSlot([{ item: { paused: false } }, { item: { paused: true, state: "open" } }]), true);
    assert.equal(sectionNeedsGlyphSlot([{ upNext: true, item: { paused: true, state: "open" } }]), false);

    const { doc: embDoc } = makeFakeDom();
    embDoc.createElementNS = (_ns, tag) => embDoc.createElement(tag);
    const wrapEl = (el) => {
      el.classList = { add: () => {}, remove: () => {}, toggle: () => {}, contains: () => false };
      el.createEl = (tag, opts = {}) => {
        const c = embDoc.createElement(tag);
        if (opts.cls) c.setAttribute("class", opts.cls);
        if (opts.text != null) c.textContent = String(opts.text);
        for (const [k, v] of Object.entries(opts.attr || {})) c.setAttribute(k, v);
        el.appendChild(c);
        return wrapEl(c);
      };
      el.createDiv = (opts = {}) => el.createEl("div", opts);
      el.createSpan = (opts = {}) => el.createEl("span", opts);
      el.setText = (t) => { el.textContent = String(t ?? ""); };
      el.empty = () => { el.children.length = 0; };
      return el;
    };
    const origDoc = globalThis.document;
    globalThis.document = embDoc;
    try {
      const gsSvg = wrapEl(embDoc.createElementNS("http://www.w3.org/2000/svg", "svg"));
      renderSpiralGapsAndSlots({
        parent: gsSvg,
        gaps: [{ d: "M 0 0 L 10 0", hoverTime: "08:00-08:30", hoverText: "gap" }],
        slots: [{ d: "M 10 0 L 20 0", isNow: true, hoverTime: "10:00-11:00", hoverText: "slot" }],
        hatchId: "h1",
      });
      const walk = (n) => [n, ...(n.children || []).flatMap(walk)];
      const gsEls = walk(gsSvg);
      assert.equal(gsEls.filter((n) => String(n.attrs?.class || "").includes("naut-gap")).length, 1);
      assert.equal(gsEls.filter((n) => String(n.attrs?.class || "").includes("naut-slot")).length, 1);

      const embCfg = { ...DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 0, showSpiralLabels: "off", spiralDepth25d: false, hideDoneOnSpiral: false };
      const md = [
        "- DONE 00:05-00:25 凌晨收尾",
        "\t- ⏱ 00:05–00:25",
        "- DONE 08:00-14:00 后台长流架构",
        "\t- ⏱ 08:00–14:00",
        "- 09:00-10:00 晨会",
        "- DOING 09:15 [#A] 核心主线",
      ].join("\n");
      const items = parseJournal(md, embCfg);
      const { bounds } = resolveDayBounds(embCfg, "2026-11-27");
      const orphans = applyWork(items, embCfg, "2026-11-27", 11 * 60, 0, bounds);
      settleDoneTasks(items, {}, { playing: false, cfg: embCfg });
      const plan = schedule(items, embCfg, 11 * 60, 0, bounds);
      const host = wrapEl(embDoc.createElement("div"));
      const opened = [];
      drawEmbeddedSpiral(host, {
        settings: embCfg,
        app: { workspace: { iterateAllLeaves: () => {} } },
        openItem: (_f, item) => opened.push(item),
      }, { path: "日记/2026-11-27.md" }, { format: (f) => (f === "M/D" ? "11/27" : f === "ddd" ? "Fri" : "2026-11-27") }, {
        items, orphans, plan,
      }, { now: 11 * 60, dayRel: 0, bounds });

      const embNodes = walk(host);
      assert.ok(embNodes.some((n) => String(n.attrs?.class || "").includes("naut-2d-streams")), "embed renders 2D stream sublayer");
      assert.ok(embNodes.some((n) => String(n.attrs?.class || "").includes("naut-2d-contours")), "embed renders 2D contour sublayer");
      assert.ok(embNodes.some((n) => String(n.attrs?.class || "").includes("naut-2d-main")), "embed renders 2D main-band sublayer");
      const overflowBadge = embNodes.find((n) => String(n.attrs?.class || "").includes("naut-overflow-badge"));
      assert.ok(overflowBadge, "embed renders folded overflow badge");
      assert.equal(overflowBadge.attrs?.role, "link", "embed overflow badge uses shared bindEmbedOpenLink");
      overflowBadge.onclick({ preventDefault() {}, stopPropagation() {} });
      assert.equal(opened.length, 1, "clicking embed overflow badge opens its primary item");
    } finally {
      globalThis.document = origDoc;
    }
  }

  console.log("PASS unit-25d-ui: shared 2.5D camera, DPR observer, help popover, Overview 2.5D UI & Streamgraph UI verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
