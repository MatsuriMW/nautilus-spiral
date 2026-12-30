const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { DEFAULT_SOURCE, loadBuiltBundle } = require("./helpers.cjs");

function makeDomEl(tag = "div", opts = {}) {
  const classSet = new Set(String(opts.cls || "").split(/\s+/).filter(Boolean));
  const syncCls = (node) => {
    node.cls = [...classSet].join(" ");
    node.className = node.cls;
  };
  const el = {
    tag,
    tagName: String(tag || "div").toUpperCase(),
    cls: [...classSet].join(" "),
    className: [...classSet].join(" "),
    text: opts.text ?? "",
    textContent: opts.text ?? "",
    children: [],
    attrs: { ...(opts.attr || {}) },
    style: {
      values: {},
      setProperty(k, v) { this.values[k] = v; },
      removeProperty(k) { delete this.values[k]; },
      getPropertyValue(k) { return this.values[k] || ""; },
    },
    classList: {
      add(...cs) { for (const c of cs) if (c) classSet.add(c); syncCls(el); },
      remove(...cs) { for (const c of cs) classSet.delete(c); syncCls(el); },
      toggle(c, force) {
        if (force === undefined) force = !classSet.has(c);
        if (force) classSet.add(c);
        else classSet.delete(c);
        syncCls(el);
      },
      contains(c) { return classSet.has(c); },
    },
    addClass(...cs) { for (const c of String(cs.join(" ")).split(/\s+/).filter(Boolean)) classSet.add(c); syncCls(el); },
    removeClass(...cs) { for (const c of cs) classSet.delete(c); syncCls(el); },
    toggleClass(c, force) { el.classList.toggle(c, force); },
    hasClass(c) { return classSet.has(c); },
    empty() { el.children = []; },
    replaceChildren(...kids) { el.children = kids; },
    remove() {
      if (el.parentElement) {
        el.parentElement.children = el.parentElement.children.filter((c) => c !== el);
        el.parentElement = null;
      }
    },
    setText(t) { el.text = String(t ?? ""); el.textContent = el.text; },
    appendText(t) { el.text += String(t ?? ""); el.textContent = el.text; },
    setAttribute(k, v) {
      el.attrs[k] = String(v);
      if (k === "class") {
        classSet.clear();
        for (const c of String(v || "").split(/\s+/).filter(Boolean)) classSet.add(c);
        syncCls(el);
      }
    },
    setAttr(k, v) { el.attrs[k] = String(v); },
    appendChild(child) { el.children.push(child); child.parentElement = el; return child; },
    insertBefore(child, ref) {
      const idx = el.children.indexOf(ref);
      if (idx < 0) el.children.push(child);
      else el.children.splice(idx, 0, child);
      child.parentElement = el;
      return child;
    },
    createDiv(o = {}) { return el.createEl("div", o); },
    createSpan(o = {}) { return el.createEl("span", o); },
    createEl(t, o = {}) {
      const c = makeDomEl(t, o);
      c.parentElement = el;
      el.children.push(c);
      return c;
    },
    addEventListener() {},
    removeEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    focus() {},
    closest() { return null; },
    getBoundingClientRect() { return { left: 0, right: 100, top: 0, bottom: 20, width: 100, height: 20 }; },
    parentElement: null,
  };
  return el;
}

const collectText = (node) => {
  const parts = [];
  if (node.text) parts.push(node.text);
  if (node.textContent && node.textContent !== node.text) parts.push(node.textContent);
  for (const c of node.children || []) parts.push(collectText(c));
  return parts.join(" ");
};

const findByCls = (node, cls) => {
  const hits = [];
  if (String(node.className || node.cls || "").split(/\s+/).includes(cls)) hits.push(node);
  for (const c of node.children || []) hits.push(...findByCls(c, cls));
  return hits;
};

function withStyleSheets(doc = {}) {
  const createElement = doc.createElement || makeDomEl;
  const head = makeDomEl("head");
  Object.defineProperty(doc, "styleSheets", {
    get: () => head.children.map((ownerNode) => ({ ownerNode, disabled: false })),
  });
  return Object.assign(doc, {
    head,
    getElementById: (id) => head.children.find((el) => el.id === id) || null,
    createElement(tag) {
      const node = createElement(tag);
      node.remove = () => {
        if (node.parentElement) {
          node.parentElement.children = node.parentElement.children.filter((child) => child !== node);
          node.parentElement = null;
        }
        head.children = head.children.filter((child) => child !== node);
      };
      return node;
    },
  });
}

(async () => {
  const openedModals = [];
  const notices = [];
  const notifications = [];
  const builtMenus = [];
  const fakeDoc = withStyleSheets({
    documentElement: makeDomEl("html"),
    body: makeDomEl("body"),
    createComment: () => ({}),
    createElement: (t) => makeDomEl(t),
    createElementNS: (_ns, t) => makeDomEl(t),
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  const mutationObservers = new Map();
  const fakeWin = {
    document: fakeDoc,
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target) { this.target = target; mutationObservers.set(target, this); }
      disconnect() { mutationObservers.delete(this.target); }
    },
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  fakeDoc.defaultView = fakeWin;

  // Current local time 2026-12-03 01:06 with late-night preset (dayCutoff: 4 -> today = 2026-12-02)
  const { Plugin, core, OB } = loadBuiltBundle(DEFAULT_SOURCE, {
    lang: "zh",
    defaultDate: new Date(2026, 11, 3, 1, 6, 0),
    fixedHHmm: "01:06",
    onModalOpen: (m) => { openedModals.push(m); },
    onMenuBuild: (m) => { builtMenus.push(m); },
    onNotice: (msg) => { notices.push(msg); },
    obOverrides: {
      MarkdownRenderChild: class {
        constructor(containerEl) { this.containerEl = containerEl; }
      },
    },
    extraGlobals: { document: fakeDoc, window: fakeWin, AbortController },
  });

  const makeRichMoment = (ymdStr) => {
    const [y, mo, da] = ymdStr.split("-").map(Number);
    let dt = new Date(y, mo - 1, da, 12, 0, 0);
    const wrap = () => ({
      format: (f) => {
        const pad2 = (n) => String(n).padStart(2, "0");
        const Y = dt.getFullYear(), M = dt.getMonth() + 1, D = dt.getDate();
        if (f === "M/D") return `${M}/${D}`;
        if (!f || f === "YYYY-MM-DD" || f === "ddd, MMM D, YYYY") return `${Y}-${pad2(M)}-${pad2(D)}`;
        return `${Y}_${pad2(M)}_${pad2(D)}`;
      },
      isoWeekYear: () => dt.getFullYear(),
      isoWeek: () => {
        const jan1 = new Date(dt.getFullYear(), 0, 1);
        return Math.ceil((((dt - jan1) / 86400000) + jan1.getDay() + 1) / 7);
      },
      startOf: () => wrap(),
      endOf: () => wrap(),
      clone: () => makeRichMoment(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`),
      add: (n) => { dt = new Date(dt.getTime() + n * 86400000); return wrap(); },
      subtract: (n) => makeRichMoment((() => {
        const s = new Date(dt.getTime() - n * 86400000);
        return `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, "0")}-${String(s.getDate()).padStart(2, "0")}`;
      })()),
      isAfter: (other) => wrap().format("YYYY-MM-DD") > other.format("YYYY-MM-DD"),
      isSame: (other) => wrap().format("YYYY-MM-DD") === other.format("YYYY-MM-DD"),
      diff: (other) => {
        const a = wrap().format("YYYY-MM-DD").split("-").map(Number);
        const b = other.format("YYYY-MM-DD").split("-").map(Number);
        return Math.round((Date.UTC(a[0], a[1] - 1, a[2]) - Date.UTC(b[0], b[1] - 1, b[2])) / 86400000);
      },
      day: () => dt.getDay(),
      hours: () => dt.getHours(),
      minutes: () => dt.getMinutes(),
      isValid: () => true,
      valueOf: () => dt.getTime(),
    });
    return wrap();
  };

  const makeHarness = (initialFiles, extraCfg = {}) => {
    const files = new Map();
    const contents = new Map();
    for (const [p, txt] of Object.entries(initialFiles)) {
      files.set(p, new OB.TFile(p));
      contents.set(p, txt);
    }
    const p = Object.create(Plugin.prototype);
    p.settings = { ...JSON.parse(JSON.stringify(core.DEFAULTS)), ...extraCfg };
    p.states = new Map();
    p.kw = new Map();
    p.cal = { cache: new Map() };
    p.journalQueue = { enqueue: async (_f, fn) => fn() };
    p.spiralEmbeds = new Set();
    p.host = { openUrlScheme: () => "obsidian://nautilus-open", capabilities: { desktop: true } };
    p.app = {
      vault: {
        getName: () => "TestVault",
        getAbstractFileByPath: (fp) => files.get(fp) || null,
        getFiles: () => [...files.values()],
        getMarkdownFiles: () => [...files.values()],
        read: async (f) => contents.get(f.path) || "",
        cachedRead: async (f) => contents.get(f.path) || "",
        process: async (f, fn) => {
          const next = fn(contents.get(f.path) || "");
          contents.set(f.path, next);
          return next;
        },
      },
      metadataCache: {
        getFirstLinkpathDest: (target) => files.get(target.endsWith(".md") ? target : `${target}.md`) || null,
      },
      plugins: { plugins: {} },
      workspace: { getLeavesOfType: () => [], iterateAllLeaves: () => {} },
    };
    p.journalDetect = () => {};
    p.today = () => OB.moment("2026-12-02");
    p.ensureToday = async () => {};
    p.mainTick = async () => {
      const file = p.todayFile();
      const content = file ? await p.readLiveContent(file) : "";
      const M = file ? core.mainOf(content) : null;
      p._main = M;
      if (M) p.goalCheck(file, content, M);
    };
    p.withCalendar = () => null;
    p.agentDeck = () => null;
    p.autoKeys = () => new Set();
    p.journalView = () => null;
    p.saveData = async () => {};
    p.saveSoon = () => {};
    p.sound = () => {};
    p.notify = (title, body) => { notifications.push({ title, body }); };
    p.say = () => {};
    p.views = () => [];
    p.refresh = () => {};
    p.aiUsage = async () => ({ days: {} });
    p.gameLog = async () => ({ days: {} });
    p.aiDayData = async () => null;
    p.gameDayData = async () => [];
    p.mainHistory = () => [];
    p.reviewData = () => null;
    p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: "25", customMinutes: 45, active: null });
    p.statusEl = makeDomEl("div");
    p.statusEl.empty = () => { p.statusEl.children = []; };

    const root = makeDomEl("div");
    root.clientWidth = 360;
    const view = Object.create(core.SpiralView.prototype);
    view.app = p.app;
    view.plugin = p;
    view.offset = 0;
    view.containerEl = { children: [null, root] };
    view._clearPomoTimer = () => {};
    view._hideDotTip = () => {};
    view._taskPriority = core.taskPriority;

    return { p, view, root, files, contents };
  };

  // =========================================================================
  // E2E 1: Full Screenshot Scenario (Bug 1 + Bug 2 + Playback + Status + Review)
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const { p, view, root } = makeHarness(
      {
        [dailyPath]: [
          "- DONE [#A] 今日备研 25% 30m",
          "  ✓ 做完了",
          "  [|] 看板 2",
          "    - 🎯 目标：背单词x10、复习单词x10;",
          "    - DONE 背单词x10",
          "      - ⏱ 9:34-9:45",
          "    - DONE 背单词x10、复习单词x10",
          "      - ⏱ 13:35-13:52",
          "## 下午",
          "- DONE 填写干部3-7个文件",
          "  - ⏱ 15:51–18:12 · 共 2h21m",
          "- DONE 吃午饭",
          "## 晚上",
          "- DONE [#A] 今日备研 110m",
          "  - ⏱ 9:34-9:45、13:35-13:52、00:03-01:05 · 共 1h33m",
          "  - DONE 学习刑法 50m",
          "    - ⏱ 00:04-00:39 · 共 35m",
          "  - DONE 做练习1页 30m",
          "    - ⏱ 00:35-01:05 · 共 30m",
          "  - CANCELED 英语长难句x1 30m",
          "    - TODO 取消子任务下的孙任务 10m",
          "    - ⏱ 00:10-00:25",
          "  - [-] 复选框取消项 15m",
          "  - FAILED 失败项 20m",
          "- DONE 08:00-08:30 带子清单母块 30m",
          "  - [x] 子步骤甲",
          "  - [x] 子步骤乙",
        ].join("\n"),
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralCollapsed: true,
        showPomodoro: false,
        showDayReview: true,
        showReview: true,
        showAi: false,
        trackGames: false,
        doneTimes: {
          "2026-12-02": {
            "今日备研": 25 * 60 + 6,
            "背单词x10": 18 * 60 + 27,
            "背单词x10、复习单词x10": 18 * 60 + 27,
            "填写干部3-7个文件": 18 * 60 + 19,
            "吃午饭": 13 * 60 + 12,
            "学习刑法": 25 * 60 + 6,
            "做练习1页": 25 * 60 + 6,
            "英语长难句x1": 25 * 60 + 6,
          },
        },
      },
    );

    await view.render({ force: true });

    const secTexts = findByCls(root, "naut-sec").map((s) => collectText(s));
    assert.ok(secTexts.some((t) => t.includes("已完成 9")), `done section count excludes CANCELED/FAILED/[-] & substeps: ${secTexts}`);

    const doneRows = findByCls(root, "naut-row").filter((r) => String(r.cls || "").includes("is-done"));
    const doneRowTexts = doneRows.map((r) => collectText(r));

    for (const dropped of ["英语长难句x1", "取消子任务下的孙任务", "复选框取消项", "失败项", "子步骤甲", "子步骤乙"]) {
      assert.equal(doneRowTexts.some((t) => t.includes(dropped)), false, `dropped/substep "${dropped}" must not appear in 已完成`);
    }

    assert.ok(doneRowTexts.some((t) => t.includes("背单词x10") && t.includes("09:34–09:45") && t.includes("11m")), `single-segment range + dur: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("背单词x10、复习单词x10") && t.includes("13:35–13:52") && t.includes("17m")), `single-segment range + dur: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("填写干部3-7个文件") && t.includes("15:51–18:12") && t.includes("2h21m")), `single-segment range + dur: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("学习刑法") && t.includes("次日 00:04–00:39") && t.includes("35m")), `next-day single-segment range: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("做练习1页") && t.includes("次日 00:35–01:05") && t.includes("30m")), `next-day single-segment range: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("今日备研") && t.includes("次日 01:05") && t.includes("1h33m")), `multi-segment doneAt & total: ${doneRowTexts}`);
    assert.ok(doneRowTexts.some((t) => t.includes("吃午饭") && t.includes("13:12") && t.includes("未计时")), `untimed task keeps doneTimes clockDay: ${doneRowTexts}`);

    const idxWord = doneRowTexts.findIndex((t) => t.includes("背单词x10") && t.includes("09:34–09:45"));
    const idxLunch = doneRowTexts.findIndex((t) => t.includes("吃午饭"));
    const idxWord2 = doneRowTexts.findIndex((t) => t.includes("背单词x10、复习单词x10"));
    assert.ok(idxWord >= 0 && idxLunch > idxWord && idxWord2 > idxLunch, "completed tasks sort chronologically by settled doneAt");

    // Day review DOM & summary exclude dropped tasks and substeps
    const dayRevTexts = findByCls(root, "naut-dayrev").map((r) => collectText(r));
    assert.equal(dayRevTexts.some((t) => t.includes("英语长难句x1")), false, "CANCELED child omitted from 今日复盘");
    assert.equal(dayRevTexts.some((t) => t.includes("子步骤甲")), false, "substep omitted from 今日复盘");

    // StatusModal data (buildDayReviewStatusData) counts only counted done tasks (no substeps, no dropped)
    const stData = await p.statusData();
    assert.equal(stData.done, 9, "StatusModal done count uses isCountedDoneTask");
    assert.equal(stData.review.completedCount, stData.review.totalCount, "all counted non-dropped tasks completed");

    // 30d review (computeReview) excludes CANCELED & substeps and summarizes only counted timed+estimated tasks
    const rev30 = await p.computeReview(30);
    assert.equal(rev30.n, 4, "30d review counts only the 4 timed+estimated counted tasks");
    assert.equal(rev30.sumE, 220);
    assert.equal(rev30.sumA, 188);
    const revLabels = [...rev30.worst, ...rev30.worstUnder].map((r) => r.label);
    assert.equal(revLabels.some((l) => l.includes("英语长难句x1") || l.includes("子步骤")), false);

    // Playback uses clipWorkedToMinute cleanly without throwing
    view._playing = true;
    view._play = 10 * 60;
    await view.render({ force: true });
    view._playStep(14 * 60);
    assert.ok(findByCls(root, "naut-cap").length >= 1, "playback renders and steps cleanly");
  }

  // =========================================================================
  // E2E 2: Mainline DOING + Child DOING (No Repeated GoalModal / No Overflow Pause)
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    openedModals.length = 0;
    notifications.length = 0;
    const { p, files, contents } = makeHarness(
      {
        [dailyPath]: [
          "- DOING [#A] 今日备研 110m",
          "  - DOING [#A] 学习刑法 50m",
          "  - TODO 做练习1页 30m",
          "  - [ ] 子清单1",
        ].join("\n"),
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        staleHours: 3,
        requireMainGoal: true,
        workLog: {
          "2026-12-02": {
            "今日备研": [[1440, null]],
            "学习刑法": [[1440, null]],
          },
        },
      },
    );
    const tf = files.get(dailyPath);

    // 2A. enforce() + mainTick() + checkStale(): no overflow pause, no child GoalModal, no substep/inherited doingTouch
    const prev = new Map();
    await p.enforce(tf, contents.get(dailyPath), prev);
    assert.equal(notifications.length, 0, "inherited DOING child must NOT trigger any overflow pause");
    assert.equal(openedModals.length, 1, "only parent mainline asks for GoalModal");
    assert.equal(openedModals[0].label, "今日备研", "GoalModal targets parent mainline, never inherited child");

    // Re-running mainTick() while GoalModal is still open must stay locked (no duplicate modal)
    await p.mainTick();
    assert.equal(openedModals.length, 1, "_goalAsking lock prevents duplicate GoalModal while open");

    // checkStale() only tracks own DOING parent (not inherited DOING child)
    await p.checkStale();
    assert.ok(p.settings.doingTouch["今日备研"], "own DOING parent tracked in doingTouch");
    assert.equal(p.settings.doingTouch["学习刑法"], undefined, "inherited DOING child excluded from doingTouch");

    // Submit goal -> writes with 2-space indent; subsequent edits/mainTick/enforce never re-prompt
    await openedModals[0].done("学完刑法第二章");
    assert.deepEqual(contents.get(dailyPath).split("\n"), [
      "- DOING [#A] 今日备研 110m",
      "  - 🎯 目标：学完刑法第二章",
      "  - DOING [#A] 学习刑法 50m",
      "  - TODO 做练习1页 30m",
      "  - [ ] 子清单1",
    ]);

    openedModals.length = 0;
    await p.mainTick();
    await p.enforce(tf, contents.get(dailyPath), new Map([["今日备研", { doing: true }]]));
    assert.equal(openedModals.length, 0, "no repeated GoalModal after goal is set");

    // 2B. Cancel GoalModal on parent -> reverts parent to TODO; child with own DOING [#A] only prompts once for itself (never parent), then 0 modals
    contents.set(dailyPath, [
      "- DOING [#A] 下午主线 1h",
      "  - DOING [#A] 下午子任务 30m",
    ].join("\n"));
    await p.mainTick();
    assert.equal(openedModals.length, 1);
    assert.equal(openedModals[0].label, "下午主线");
    await openedModals[0].done("");
    assert.ok(contents.get(dailyPath).split("\n")[0].startsWith("- TODO"), "canceled GoalModal reverts parent to TODO");
    openedModals.length = 0;
    await p.mainTick();
    assert.equal(openedModals.length, 1, "only exposed own DOING [#A] child prompts once");
    assert.equal(openedModals[0].label, "下午子任务");
    await openedModals[0].done("");
    assert.ok(contents.get(dailyPath).split("\n")[1].trim().startsWith("- TODO"), "canceling child GoalModal reverts child to TODO");
    openedModals.length = 0;
    await p.mainTick();
    assert.equal(openedModals.length, 0, "no re-prompt after canceling both parent and child GoalModals");

    // 2C. Duplicate mainline titles + ^block-id + Kanban wrapper + Widget snapshot
    contents.set(dailyPath, [
      "- DONE [#A] 今日备研 25% 30m",
      "^nw-top1",
      "  ✓ 做完了",
      "  [|] 看板 2",
      "    - 🎯 目标：背单词x10",
      "- DOING [#A] 今日备研 110m",
      "^nw-bot1",
      "  - DOING [#A] 学习刑法 50m",
    ].join("\n"));
    openedModals.length = 0;
    await p.mainTick();
    assert.equal(openedModals.length, 1, "prompts once for second DOING 今日备研");
    await openedModals[0].done("完成刑法精讲");
    assert.deepEqual(contents.get(dailyPath).split("\n"), [
      "- DONE [#A] 今日备研 25% 30m",
      "^nw-top1",
      "  ✓ 做完了",
      "  [|] 看板 2",
      "    - 🎯 目标：背单词x10",
      "- DOING [#A] 今日备研 110m",
      "^nw-bot1",
      "  - 🎯 目标：完成刑法精讲",
      "  - DOING [#A] 学习刑法 50m",
    ], "goal inserted after ^nw-bot1 under exact DOING parent");
    openedModals.length = 0;
    await p.mainTick();
    assert.equal(openedModals.length, 0, "duplicate mainline does not re-prompt after goal is written");

    const clientSnap = await p.buildClientSnapshot({ includeLive: true });
    assert.deepEqual(Array.from(clientSnap.doing, (d) => d.label), ["今日备研"], "clientBridge doing list includes only own DOING parent");
    const mainActive = clientSnap.main.tasks.find((tk) => tk.label === "今日备研" && tk.state === "doing");
    assert.equal(mainActive.goal, "完成刑法精讲", "clientBridge mainline reflects newly written goal");
  }

  // =========================================================================
  // E2E 3: ActualTime Backfill + Pomodoro AI Guard
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const { p, view, root, files, contents } = makeHarness(
      {
        [dailyPath]: "- DONE 整理笔记 30m\n",
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralCollapsed: true,
        showPomodoro: false,
        showDayReview: false,
        showReview: false,
        showAi: false,
        trackGames: false,
        doneTimes: { "2026-12-02": { "整理笔记": 18 * 60 + 27 } },
      },
    );
    const tf = files.get(dailyPath);

    await view.render({ force: true });
    let rows = findByCls(root, "naut-row").filter((r) => String(r.cls || "").includes("is-done")).map(collectText);
    assert.ok(rows.some((t) => t.includes("18:27") && t.includes("未计时")), `before backfill shows doneTimes + untimed: ${rows}`);

    // Backfill actual time via upsertManualActualTimeLines
    await p.editFile(tf, (lines) => core.upsertManualActualTimeLines(lines, 0, { kind: "range", start: 9 * 60 + 34, end: 9 * 60 + 45, minutes: 11 }, p.settings));
    await view.render({ force: true });
    rows = findByCls(root, "naut-row").filter((r) => String(r.cls || "").includes("is-done")).map(collectText);
    assert.ok(rows.some((t) => t.includes("09:34–09:45") && t.includes("11m")), `after backfill immediately updates to 09:34–09:45 · 11m: ${rows}`);
    assert.equal(rows.some((t) => t.includes("18:27")), false, "old doneTimes no longer shadows backfilled - ⏱");

    // Pomodoro unified isAutoKey guard rejects 🤖 keys
    const nowMs = Date.now();
    const blockedSpan = await p.recordPomodoroWork({
      dayKey: "2026-12-02",
      start: nowMs - 120e3,
      task: { key: "🤖 自动任务", path: dailyPath, label: "🤖 自动任务" },
    }, nowMs);
    assert.equal(blockedSpan, false, "recordPomodoroWork rejects 🤖 auto key via isAutoKey");
    const blockedResume = await p.resumePomodoroDoing({ key: "🤖 自动任务" }, "2026-12-02");
    assert.equal(blockedResume, false, "resumePomodoroDoing rejects 🤖 auto key via isAutoKey");
    assert.equal(contents.get(dailyPath).includes("🤖"), false);
  }

  // =========================================================================
  // E2E 4: 3-Layer Unification (evaluateDay Parity, Weekly Cache Invalidation & resolveJournalDayKey Fallback)
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const projectPath = "projects/roadmap.md";
    const { p, root, view, contents } = makeHarness(
      {
        [projectPath]: "- DONE 10:00-10:30 镜像任务 30m ^m1\n",
        [dailyPath]: [
          "- ![[roadmap.md#^m1]]",
          "- 09:00-10:00 评审会议 #work",
          "  - ⏱ 09:00-10:20",
          "- DONE [#A] 今日备研 60m #study",
          "  - DONE 子步骤",
          "  - ⏱ 11:00-12:00",
          "  - CANCELED 放弃子项 30m",
          "- DONE 写代码 30m #dev",
          "- TODO 写总结 30m",
        ].join("\n"),
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralCollapsed: true,
        showPomodoro: false,
        showDayReview: true,
        showReview: false,
        showAi: false,
        trackGames: false,
        workLog: {
          "2026-12-02": {
            "写代码 #dev": [[13 * 60, 13 * 60 + 20]],
          },
        },
        doneTimes: {
          "2026-12-02": {
            "镜像任务": 10 * 60 + 30,
            "今日备研 #study": 12 * 60,
            "写代码 #dev": 13 * 60 + 20,
          },
        },
      },
    );
    p.app.metadataCache.getFirstLinkpathDest = (target) => {
      if (target === "roadmap.md" || target === "roadmap") return p.app.vault.getAbstractFileByPath(projectPath);
      return null;
    };
    p.autoKeys = (dayKey) => (dayKey === "2026-12-02" ? new Set(["自动代理"]) : new Set());

    // 1. Unified evaluateJournalDay parity across SpiralView, statusData, capacityText, telegramReport & clientBridge
    await view.render({ force: true });
    await p.refreshCapacity();
    const evalDay = await p.evaluateDay({ live: true, includeMirrors: true, includeCapacity: true });
    const stData = await p.statusData();
    const capTxt = await p.capacityText();
    const tgTxt = await p.telegramReport("Daily");
    const clientSnap = await p.buildClientSnapshot({ includeLive: true });

    assert.equal(evalDay.items.filter(core.isCountedDoneTask).length, 3, "counts mirror + 今日备研 + 写代码 (excludes substep & CANCELED)");
    assert.equal(stData.done, 3, "StatusModal agrees on counted done = 3");
    assert.equal(stData.open, 1, "StatusModal agrees on open = 1 (写总结)");
    assert.equal(stData.C.available, evalDay.C.available, "StatusModal capacity matches evaluateDay");
    assert.equal(clientSnap.capacity.available, evalDay.C.available, "clientBridge live capacity matches evaluateDay (with mirrors)");
    assert.ok(capTxt.includes("做完 3 件") && capTxt.includes("还有 1 件"), `capacityText uses unified counts & mirror: ${capTxt}`);
    assert.ok(tgTxt.includes("做完 <b>3</b> · ⬜ 还剩 <b>1</b>"), `telegramReport uses unified counts & mirror: ${tgTxt}`);
    assert.ok(p._capText && p._capText.length > 0, "refreshCapacity populates status bar capacity via evaluateJournalDay");

    // 2. Period review weeklyTrend shares loadCachedDayEstimateRows (includes timed events + invalidates on workLog change without mtime bump)
    p.today = () => makeRichMoment("2026-12-02");
    const revBefore = await p.computeReview(30);
    assert.equal(revBefore.n, 3, "30d review includes event(60->80), parent(60->60), 写代码 #dev(30->20)");
    assert.equal(revBefore.sumE, 150);
    assert.equal(revBefore.sumA, 160);
    const periodBefore = await p.computePeriodReview("day", 0);
    assert.equal(periodBefore.weeklyTrend.length, 1);
    assert.equal(periodBefore.weeklyTrend[0].n, 3, "weeklyTrend includes timed event consistently with computeReview");
    assert.equal(periodBefore.weeklyTrend[0].sumA, 160);

    // Mutate workLog for 写代码 #dev without modifying file mtime -> workSnap must invalidate cache
    p.settings.workLog["2026-12-02"]["写代码 #dev"] = [[13 * 60, 13 * 60 + 45]];
    const periodAfter = await p.computePeriodReview("day", 0);
    assert.equal(periodAfter.weeklyTrend[0].sumA, 185, "weeklyTrend reflects workLog mutation even when file mtime is unchanged");

    // 3. resolveJournalDayKey fallback when file path sits outside cfg.folder
    const outsidePath = "misc/2026-12-02.md";
    contents.set(outsidePath, "- DOING 09:00 自动代理 30m\n");
    const outsideFile = new OB.TFile(outsidePath);
    p.app.vault.getAbstractFileByPath = (fp) => (fp === outsidePath ? outsideFile : null);
    p.todayFile = () => outsideFile;
    p.settings.staleHours = 1;
    p.settings.doingTouch = { "自动代理": { sig: "old", at: Date.now() - 3 * 3600e3 } };
    notifications.length = 0;
    await p.checkStale();
    assert.equal(contents.get(outsidePath).includes("PAUSED"), false, "outside-folder journal still resolves dayKey 2026-12-02 so AI key is skipped");
    assert.equal(notifications.length, 0);
  }

  // =========================================================================
  // E2E 5: Round 1 & 2 Audit Flows (Embeds, clientBridge DONE, DoingAI, nautilus-open, Menus, PomoJump)
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const srcNotePath = "projects/roadmap.md";
    const blockNotePath = "notes/targets.md";
    const { p, view, root, contents } = makeHarness(
      {
        [srcNotePath]: "- DOING 08:30 镜像进行中 40m ^m1\n- DONE 10:00-10:30 镜像完成 30m ^m2\n",
        [dailyPath]: [
          "- ![[roadmap.md#^m1]]",
          "- ![[roadmap.md#^m2]]",
          "- 09:00-10:00 评审",
          "- DOING 09:00 写核心算法 45m",
          "  - ⏱ 09:30-10:00",
          "  - DOING 子步骤",
          "- DOING [#A] 母块任务 60m",
          "  - DOING 子线任务",
        ].join("\n"),
        [blockNotePath]: [
          "```md",
          "- TODO 假目标 ^nw-abc",
          "```",
          "- TODO 真目标 ^nw-abc",
        ].join("\n"),
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralCollapsed: false,
        showPomodoro: true,
        showAi: false,
        trackGames: false,
      },
    );
    delete p.settings.dayBounds; // explicitly exercise undefined dayBounds safety
    p.app.metadataCache.getFirstLinkpathDest = (target) => {
      if (target === "roadmap.md" || target === "roadmap") return p.app.vault.getAbstractFileByPath(srcNotePath);
      return null;
    };

    // 1. Embedded spiral renders with undefined dayBounds + mirrors, and toggles hideDone cleanly
    let codeBlockProc = null;
    p.registerMarkdownCodeBlockProcessor = (_type, fn) => { codeBlockProc = fn; };
    p.registerSpiralEmbeds();
    assert.ok(typeof codeBlockProc === "function", "registerSpiralEmbeds registers nautilus-spiral processor");
    const embedEl = makeDomEl("div");
    let attachedChild = null;
    codeBlockProc("", embedEl, {
      sourcePath: dailyPath,
      addChild: (ch) => { attachedChild = ch; },
    });
    attachedChild.onload();
    await attachedChild.render();
    assert.equal(findByCls(embedEl, "naut-svg").length, 1, `embedded spiral renders SVG safely with undefined dayBounds and mirror embeds: ${collectText(embedEl)}`);
    const hideBtn = findByCls(embedEl, "naut-embed-btn")[0];
    assert.ok(hideBtn, "embed renders hideDone toggle button");
    hideBtn.onclick({ preventDefault() {}, stopPropagation() {} });
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(findByCls(embedEl, "naut-svg").length, 1, "embed re-renders cleanly on toggle");

    // 2. applyClientCommand respects existing - ⏱ clock and picks own DOING parent over inherited child
    await p.applyClientCommand({
      kind: "doing",
      day: "2026-12-02",
      text: "写核心算法",
      done: true,
    });
    const afterCmd = contents.get(dailyPath);
    assert.ok(afterCmd.includes("- DONE 01:06 写核心算法 45m"), `hasClock preserves DONE HH:mm without fabricating 09:00-01:06: ${afterCmd}`);
    assert.equal(afterCmd.includes("09:00-01:06"), false);

    // 3. showDoingAiModal discovers mirrored DOING task via evaluateJournalDay & computePeriodReview counts mirrored done task
    openedModals.length = 0;
    notices.length = 0;
    p.scanAi = async () => {};
    p.deckJournalBindings = () => null;
    p.aiUsage = async () => ({
      days: {
        "2026-12-02": {
          wall: 20,
          agent: 20,
          out: 1000,
          list: [{ sid: "s-1", title: "Mirror work", agent: "claude", segs: [[8 * 60 + 35, 8 * 60 + 55]], out: 1000, prompts: 1, calls: 2 }],
        },
      },
    });
    await p.showDoingAi();
    const aiModal = openedModals.find((m) => Array.isArray(m.groups));
    assert.ok(aiModal, "showDoingAi opens AiSessionsModal");
    assert.ok(aiModal.groups.some((g) => String(g.name).includes("镜像进行中")), `showDoingAi includes mirrored DOING task: ${aiModal.groups.map((g) => g.name)}`);

    p.today = () => makeRichMoment("2026-12-02");
    const dayPeriod = await p.computePeriodReview("day", 0);
    assert.equal(dayPeriod.fulfillment.plannedDone, 2, `today period review includes mirrored done task + completed task: ${JSON.stringify(dayPeriod.fulfillment)}`);
    assert.ok(dayPeriod.estimate.rows.some((r) => r.label.includes("镜像完成")), "today period review rows include mirrored completed task");

    // 4. nautilus-open protocol handler skips fenced code block ^nw-abc via findBlockIdLine
    let protoHandler = null;
    const openedLines = [];
    p.openLine = async (f, ln) => { openedLines.push([f.path, ln]); };
    p.registerInterval = () => 1;
    p.registerEvent = () => {};
    p.registerView = () => {};
    p.registerObsidianProtocolHandler = (name, fn) => { if (name === "nautilus-open") protoHandler = fn; };
    p.registerEditorExtension = () => {};
    p.registerPriorityPostProcessor = () => {};
    p.addRibbonIcon = () => {};
    p.addCommand = () => {};
    p.addSettingTab = () => {};
    p.setupStatusBar = () => {};
    p.actions = () => [];
    p.pruneLogs = () => {};
    p.app.vault.on = () => ({});
    const workspaceHooks = new Map();
    p.app.workspace.on = (name, callback) => {
      const callbacks = workspaceHooks.get(name) || [];
      callbacks.push(callback);
      workspaceHooks.set(name, callbacks);
      return {};
    };
    p.app.workspace.onLayoutReady = () => {};
    p.manifest = { id: "nautilus-spiral", dir: "plugins/nautilus-spiral" };
    p.loadData = async () => null;
    p.kwLiveExtension = () => [];
    p.priorityAutoExtension = () => [];
    p.priorityBadgeExtension = () => [];
    p.mainSliderExtension = () => [];
    p.app.vault.configDir = "cfg";
    const onUnload = [];
    const protoPlugin = Object.create(Plugin.prototype);
    Object.assign(protoPlugin, {
      app: p.app,
      settings: p.settings,
      manifest: p.manifest,
      register: (callback) => onUnload.push(callback),
      registerInterval: () => {},
      registerEvent: () => {},
      registerView: () => {},
      registerObsidianProtocolHandler: (name, fn) => { if (name === "nautilus-open") protoHandler = fn; },
      registerEditorExtension: () => {},
      registerPriorityPostProcessor: () => {},
      registerMarkdownCodeBlockProcessor: () => {},
      registerMarkdownPostProcessor: () => {},
      addRibbonIcon: () => {},
      addCommand: () => {},
      addSettingTab: () => {},
      setupStatusBar: () => {},
      actions: () => [],
      journalDetect: () => {},
      pruneLogs: () => {},
      saveData: async () => {},
      kwLiveExtension: () => [],
      priorityAutoExtension: () => [],
      priorityBadgeExtension: () => [],
      mainSliderExtension: () => [],
      openLine: async (f, ln) => { openedLines.push([f.path, ln]); },
    });
    // Directly test real onload protocol registration + invocation
    protoPlugin.loadData = async () => ({ ...p.settings });
    protoPlugin.loadSettings = async () => { protoPlugin.settings = { ...p.settings }; };
    protoPlugin.agentDeck = () => null;
    protoPlugin.detectJournal = () => {};
    await protoPlugin.onload();
    const css = fs.readFileSync(path.join(path.dirname(DEFAULT_SOURCE), "styles.css"), "utf8");
    assert.deepEqual(fakeDoc.head.children.map((el) => el.textContent), [css], "onload restores the bundled styles when the host sheet is missing");

    const nativeStyle = fakeDoc.createElement("style");
    nativeStyle.textContent = css;
    fakeDoc.head.appendChild(nativeStyle);
    const emitWorkspace = (name, ...args) => workspaceHooks.get(name)?.forEach((callback) => callback(...args));
    mutationObservers.get(fakeDoc.head)?.callback();
    assert.equal(fakeDoc.head.children.length, 1, "fallback is removed when Obsidian attaches its stylesheet after onload");
    assert.equal(fakeDoc.head.children[0], nativeStyle);
    nativeStyle.textContent = ".naut-track { fill: black; }";
    emitWorkspace("css-change");
    emitWorkspace("css-change");
    assert.deepEqual(fakeDoc.head.children.map((el) => el.textContent), [nativeStyle.textContent, css], "mismatched CSS is followed by one current copy");

    const popoutDoc = withStyleSheets({ body: makeDomEl("body"), querySelectorAll: () => [] });
    const popout = { doc: popoutDoc, win: { ...fakeWin, document: popoutDoc } };
    popoutDoc.defaultView = popout.win;
    emitWorkspace("window-open", popout);
    assert.deepEqual(popoutDoc.head.children.map((el) => el.textContent), [css], "popout gets its own fallback sheet");
    emitWorkspace("window-close", popout);
    assert.equal(popoutDoc.head.children.length, 0, "closing the popout removes its fallback sheet");
    assert.equal(mutationObservers.has(popoutDoc.head), false);
    for (const cleanup of onUnload) cleanup();
    assert.deepEqual(fakeDoc.head.children, [nativeStyle], "unload removes only the fallback");
    assert.equal(mutationObservers.has(fakeDoc.head), false);
    nativeStyle.remove();

    assert.ok(typeof protoHandler === "function", "onload registers nautilus-open protocol handler");
    await protoHandler({ note: blockNotePath, kind: "todo", text: "真目标", id: "nw-abc" });
    assert.deepEqual(openedLines, [[blockNotePath, 3]], "nautilus-open skips ^nw-abc inside fenced code block and opens line 3");
    openedLines.length = 0;
    await protoHandler({ note: dailyPath, kind: "doing", text: "写核心算法" });
    assert.equal(openedLines.length, 1, "nautilus-open handles kind=doing");
    assert.equal(openedLines[0][0], dailyPath);
    openedLines.length = 0;
    await protoHandler({ note: dailyPath, kind: "main", text: "主线任务" });
    assert.equal(openedLines.length, 1, "nautilus-open handles kind=main");
    openedLines.length = 0;
    await protoHandler({ note: dailyPath, kind: "plan", text: "旧计划" });
    assert.deepEqual(openedLines, [[dailyPath, 0]], "nautilus-open falls back safely when deprecated kind=plan arrives");
    protoPlugin._unloaded = true;
    protoPlugin.onunload?.();

    // 5. Spiral interactive menus + cycleUpNext owner resolution + openPomodoroTask
    const mockEv = { preventDefault() {}, stopPropagation() {} };
    builtMenus.length = 0;
    const itemsNow = core.parseJournal(contents.get(dailyPath), p.settings);
    const inheritedChild = itemsNow.find((i) => i.label === "子线任务");
    const fixedEv = itemsNow.find((i) => i.kind === "event");
    const doneTk = itemsNow.find((i) => i.label === "写核心算法");
    assert.ok(inheritedChild && inheritedChild.inheritedFrom != null, "child inherits from 母块任务");

    await view.cycleUpNext(p.todayFile(), "2026-12-02", inheritedChild, 0);
    assert.ok(contents.get(dailyPath).includes("- DONE") && contents.get(dailyPath).includes("母块任务 60m"), "cycleUpNext on inherited child toggles parent owner line");

    p.settings.pomodoro = { preset: "25", customMinutes: 45, active: { id: 1, dayKey: "2026-12-02", start: Date.now() - 60e3, end: Date.now() + 600e3, minutes: 25, task: { path: dailyPath, key: "母块任务", label: "母块任务" } } };
    view.openUpNextMenu(mockEv, p.todayFile(), "2026-12-02", inheritedChild, "A");
    view.openEventMenu(mockEv, p.todayFile(), "2026-12-02", fixedEv);
    view.openDoneMenu(mockEv, p.todayFile(), doneTk, { dayKey: "2026-12-02", autoKeys: new Set() });
    view.openActivePomoMenu(mockEv);
    view.openScheduleMenu(mockEv, p.today(), "2026-12-02");
    assert.equal(builtMenus.length, 5, "all 5 context menu builders execute cleanly via createContextMenu");

    openedLines.length = 0;
    await p.openPomodoroTask({ path: dailyPath, key: "母块任务", label: "母块任务" });
    assert.equal(openedLines.length, 1);
    assert.equal(openedLines[0][0], dailyPath);
    assert.equal(openedLines[0][1], itemsNow.find((i) => i.label.includes("母块任务")).line, "openPomodoroTask jumps to parent owner line");

    await view.render({ force: true });
    assert.ok(findByCls(root, "naut-svg").length >= 1, "view renders cleanly via readEffectiveJournal");

    const headEl = findByCls(root, "naut-head")[0];
    assert.equal(findByCls(headEl, "naut-schedule-btn").length, 0, "schedule button consolidated into more dropdown");
    const moreBtns = findByCls(headEl, "naut-more-btn");
    assert.equal(moreBtns.length, 1, "top header has one rightmost more-options dropdown button");
    const headButtons = headEl.children.filter((c) => c.tagName === "BUTTON");
    assert.equal(headButtons.at(-1), moreBtns[0], "more-options button is the rightmost button in .naut-head");

    builtMenus.length = 0;
    moreBtns[0].onclick({ preventDefault() {}, stopPropagation() {} });
    const moreMenu = builtMenus.at(-1);
    const moreItems = moreMenu.items.filter((x) => !x.sep);
    assert.equal(moreItems.length, 5, "header more menu exposes 5 items in order");
    assert.ok(moreItems[0].title.startsWith("自定义作息"), "item 1 is custom schedule");
    assert.ok(moreItems[0].submenu && moreItems[0].submenu.items.length >= 2, "custom schedule submenu populated");
    assert.equal(moreItems[1].title, "切换视觉方案", "item 2 is visual theme");
    assert.equal(moreItems[1].submenu.items.length, 4, "visual theme submenu lists all 4 themes");
    assert.equal(moreItems[2].title, "整理已办（Tidy）", "item 3 is tidy settled items");
    assert.equal(moreItems[3].title, "回放一整天", "item 4 is playback");
    assert.equal(moreItems[4].title, "2.5D 读图说明", "item 5 is 2.5D reading guide");

    moreItems[4].cb();
    const helpPopups = findByCls(headEl, "naut-head-help-pop");
    assert.equal(helpPopups.length, 1, "clicking 2.5D guide menu item opens help popover under .naut-head");
    view._headerHelpClose?.();
    assert.equal(findByCls(headEl, "naut-head-help-pop").length, 0, "closing header help popover removes it cleanly");
  }

  // =========================================================================
  // E2E 5b: Task Panel Right-Click Multi-Select & Batch Operations
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const { p, view, root, contents } = makeHarness(
      {
        [dailyPath]: [
          "- TODO 批量任务A 20m",
          "- TODO 批量任务B 25m",
          "- DONE 10:00-10:30 批量已完成C 30m",
        ].join("\n"),
      },
      { folder: "日记", format: "YYYY-MM-DD", dayStart: 8, dayEnd: 23, hideDoneOnSpiral: false, showAi: false, showReview: false },
    );
    await view.render({ force: true });
    const mockEv = { preventDefault() {}, stopPropagation() {} };
    const taskRows = () => findByCls(root, "naut-row").filter((r) => !r.cls.includes("naut-dayrev"));
    const rowA = taskRows().find((r) => collectText(r).includes("批量任务A"));
    assert.ok(rowA && typeof rowA.oncontextmenu === "function", "task panel row binds context menu");

    builtMenus.length = 0;
    rowA.oncontextmenu(mockEv);
    const enterMenu = builtMenus.at(-1);
    const multiItem = enterMenu.items.find((x) => !x.sep && x.title === "☑️ 多选任务");
    assert.ok(multiItem, "task panel right-click menu includes ☑️ 多选任务 option");

    await multiItem.cb();
    let bulkBars = findByCls(root, "naut-bulk-bar");
    assert.equal(bulkBars.length, 1, "entering multi-select mounts bulk action bar");
    assert.ok(collectText(bulkBars[0]).includes("已选 1 项"), "initial task stays selected");
    assert.equal(findByCls(root, "naut-sel-cb").length, 3, "checkboxes appear on selectable task rows");

    // Clicking second task row selects it too
    const rowB = taskRows().find((r) => collectText(r).includes("批量任务B"));
    assert.ok(rowB, "second task row present in multi-select mode");
    await rowB.onclick({ preventDefault() {}, stopPropagation() {}, shiftKey: false });
    bulkBars = findByCls(root, "naut-bulk-bar");
    assert.ok(collectText(bulkBars[0]).includes("已选 2 项"), "clicking second task row selects 2 items");

    // Batch status change via right-click batch menu sets both to CANCELLED cleanly in one edit
    builtMenus.length = 0;
    const rowB2 = taskRows().find((r) => collectText(r).includes("批量任务B"));
    rowB2.oncontextmenu(mockEv);
    const batchMenu = builtMenus.at(-1);
    const statusSubItem = batchMenu.items.find((x) => !x.sep && x.submenu && x.title.includes("任务状态"));
    assert.ok(statusSubItem, "multi-select right-click menu exposes batch status submenu");
    await statusSubItem.submenu.items.find((x) => x.title === "CANCELLED · 取消").cb();

    const afterStatus = contents.get(dailyPath);
    assert.ok(afterStatus.includes("- CANCELLED 批量任务A 20m"), `batch CANCELLED updates A: ${afterStatus}`);
    assert.ok(afterStatus.includes("- CANCELLED 批量任务B 25m"), `batch CANCELLED updates B: ${afterStatus}`);
    assert.equal(findByCls(root, "naut-bulk-bar").length, 0, "completing batch status action exits multi-select");
    assert.equal(findByCls(root, "naut-sel-cb").length, 0, "exiting multi-select removes checkboxes");

    // Re-enter multi-select on A, Select All, batch Priority [#A], and Escape exit
    const rowADone = taskRows().find((r) => collectText(r).includes("批量已完成C"));
    builtMenus.length = 0;
    rowADone.oncontextmenu(mockEv);
    await builtMenus.at(-1).items.find((x) => x.title === "☑️ 多选任务").cb();
    const prioBtn = findByCls(findByCls(root, "naut-bulk-bar")[0], "naut-bulk-btn").find((b) => b.text === "重要程度 ▾");
    builtMenus.length = 0;
    prioBtn.onclick({ stopPropagation() {} });
    await builtMenus.at(-1).items.find((x) => x.title === "[#A] 重要 · 主线").cb();
    assert.ok(contents.get(dailyPath).includes("[#A]"), "batch priority updates selected task");
  }

  // =========================================================================
  // E2E 6: Boundary & Degradation Flows
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const { p, view, root, files, contents } = makeHarness(
      {},
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralCollapsed: false,
        showPomodoro: true,
        showDayReview: true,
        showAi: false,
        trackGames: false,
      },
    );
    p.today = () => makeRichMoment("2026-12-02");
    p.scanAi = async () => {};
    p.deckJournalBindings = () => null;
    p.openLine = async () => {};

    // 1a. Missing daily note degrades cleanly across every read/evaluation path
    openedModals.length = 0;
    const missingDay = await p.evaluateDay();
    assert.equal(missingDay.file, null);
    assert.equal(missingDay.C, null);
    assert.equal(missingDay.items.length, 0);
    const missingStatus = await p.statusData();
    assert.equal(missingStatus.file, null);
    await p.refreshCapacity({ deferWidget: true });
    assert.equal(p._capText, "");
    assert.ok((await p.capacityText()).includes("2026-12-02"));
    const missingTg = await p.telegramReport("Daily");
    assert.ok(missingTg.includes("Daily") && missingTg.includes("还没有"), `missing daily note telegramReport: ${missingTg}`);
    await p.showDoingAi();
    assert.equal(openedModals.length, 0);
    await p.checkStale();
    await p.mainTick();
    assert.equal((await p.computeReview(30)).n, 0);
    assert.equal((await p.computePeriodReview("day", 0)).estimate.n, 0);
    const missingWidget = await p.buildClientSnapshot({ writeIds: false, includeLive: true });
    assert.equal(missingWidget.capacity, null);

    // 1b. Frontmatter-only daily note & broken mirror embeds degrade cleanly
    const brokenPath = "projects/roadmap.md";
    files.set(brokenPath, new OB.TFile(brokenPath));
    contents.set(brokenPath, "- DONE 10:00-10:15 别的块 ^other\n");
    const df = new OB.TFile(dailyPath);
    files.set(dailyPath, df);
    contents.set(dailyPath, "---\ndate: 2026-12-02\n---\n");
    await view.render({ force: true });
    assert.equal((await p.evaluateDay()).items.length, 0);

    contents.set(dailyPath, [
      "- ![[missing-file.md#^x1]]",
      "- ![[roadmap.md#^missing-id]]",
      "- TODO 正常任务 30m",
    ].join("\n"));
    p.app.metadataCache.getFirstLinkpathDest = (target) => (target.includes("roadmap") ? df && files.get(brokenPath) : null);
    const partialDay = await p.evaluateDay();
    assert.equal(partialDay.items.filter(core.isScheduledTask).length, 1, "broken mirrors do not break normal tasks");
    await view.render({ force: true });
    assert.ok(findByCls(root, "naut-svg").length === 1);
    assert.equal((await p.statusData()).open, 1);
    assert.ok((await p.capacityText()).includes("还有 1 件"));
    assert.ok((await p.telegramReport("Daily")).includes("还剩 <b>1</b>"));
    assert.equal((await p.computePeriodReview("day", 0)).fulfillment.plannedTotal, 1);

    // 2. Canceling GoalModal on duplicate mainline reverts ONLY targeted DOING line and clears lock
    contents.set(dailyPath, [
      "- DONE [#A] 今日备研 30m",
      "  - 🎯 目标：上半场",
      "- DOING [#A] 今日备研 60m",
      "  - DOING 子任务",
    ].join("\n"));
    openedModals.length = 0;
    await p.mainTick();
    assert.equal(openedModals.length, 1);
    await openedModals[0].done("");
    const afterCancel = contents.get(dailyPath).split("\n");
    assert.ok(afterCancel[0].startsWith("- DONE [#A] 今日备研"), "earlier DONE mainline preserved");
    assert.ok(afterCancel[2].startsWith("- TODO [#A] 今日备研"), "only targeted DOING mainline reverted to TODO");
    assert.equal(p._goalAsking.has("今日备研"), false, "cancel releases _goalAsking lock");

    // 3. clientBridge command boundary cases + nautilus-open regex metacharacter safety
    contents.set(dailyPath, [
      "- DOING 09:00 [#A] 主线收口 30m",
      "  - ⏱ 09:10-09:25",
    ].join("\n"));
    assert.equal(await p.applyClientCommand({ kind: "doing", vault: "OtherVault", day: "2026-12-02", text: "主线收口", done: true }), false);
    assert.equal(await p.applyClientCommand({ kind: "plan", day: "2026-12-02", text: "主线收口", done: true }), false);
    assert.equal(await p.applyClientCommand({ kind: "main", day: "2026-12-02", text: "主线收口", done: true }), true);
    assert.ok(contents.get(dailyPath).includes("- DONE 01:06 [#A] 主线收口 30m"), "main clientBridge DONE respects hasClock");
    assert.equal(await p.applyClientCommand({ kind: "main", day: "2026-12-02", text: "主线收口", done: false }), true);
    assert.ok(contents.get(dailyPath).includes("- TODO [#A] 主线收口 30m"), "main clientBridge undone reverts to TODO");
    const snapBeforeMissing = contents.get(dailyPath);
    assert.equal(await p.applyClientCommand({ kind: "doing", day: "2026-12-02", text: "不存在的任务", done: true }), true);
    assert.equal(contents.get(dailyPath), snapBeforeMissing, "missing clientBridge task is a safe no-op");

    // nautilus-open strips non-word chars in id instead of letting regex metacharacters match wrong line
    const regexPath = "notes/regex-id.md";
    files.set(regexPath, new OB.TFile(regexPath));
    contents.set(regexPath, "- TODO 普通任务 ^nw-other\n- TODO 真实目标 ^nw-abc\n");
    let protoHandler = null;
    const openedLines = [];
    p.app.vault.on = () => ({});
    p.app.vault.configDir = "cfg";
    p.app.workspace.on = () => ({});
    p.app.workspace.onLayoutReady = () => {};
    const protoPlugin = Object.create(Plugin.prototype);
    Object.assign(protoPlugin, {
      app: p.app,
      settings: p.settings,
      manifest: { id: "nautilus-spiral", dir: "plugins/nautilus-spiral" },
      register: () => {},
      registerInterval: () => {},
      registerEvent: () => {},
      registerView: () => {},
      registerObsidianProtocolHandler: (name, fn) => { if (name === "nautilus-open") protoHandler = fn; },
      registerEditorExtension: () => {},
      registerPriorityPostProcessor: () => {},
      registerMarkdownCodeBlockProcessor: () => {},
      registerMarkdownPostProcessor: () => {},
      addRibbonIcon: () => {},
      addCommand: () => {},
      addSettingTab: () => {},
      setupStatusBar: () => {},
      actions: () => [],
      journalDetect: () => {},
      pruneLogs: () => {},
      saveData: async () => {},
      loadData: async () => ({ ...p.settings }),
      loadSettings: async () => { protoPlugin.settings = { ...p.settings }; },
      agentDeck: () => null,
      detectJournal: () => {},
      kwLiveExtension: () => [],
      priorityAutoExtension: () => [],
      priorityBadgeExtension: () => [],
      mainSliderExtension: () => [],
      openLine: async (f, ln) => { openedLines.push([f.path, ln]); },
    });
    await protoPlugin.onload();
    await protoHandler({ note: regexPath, kind: "todo", text: "真实目标", id: "nw-ab.*" });
    assert.deepEqual(openedLines, [[regexPath, 1]], "sanitized id falls back cleanly to label match line 1 without regex wildcard match");
    protoPlugin._unloaded = true;
    protoPlugin.onunload?.();
  }

  // =========================================================================
  // E2E 7: Pinned Tasks Section & Context Menu Workflow
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const lines = [];
    for (let i = 1; i <= 10; i++) lines.push(`- TODO 任务${i} 20m`);
    lines.push("- DONE 已完成甲 15m");
    const { p, view, root } = makeHarness(
      { [dailyPath]: lines.join("\n") },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 24,
        dayCutoff: 0,
        spiralCollapsed: false,
        showPomodoro: false,
        showAi: false,
      },
    );
    p.today = () => makeRichMoment("2026-12-02");
    const mockEv = { preventDefault() {}, stopPropagation() {} };
    await view.render({ force: true });

    const listEl0 = findByCls(root, "naut-list")[0];
    assert.equal(findByCls(listEl0, "naut-pin-group").length, 0, "no pinned section before pinning");

    // Pin tasks 3, 4, 5 via right-click openUpNextMenu on rows in 接下来
    for (const label of ["任务3", "任务4", "任务5"]) {
      const row = findByCls(findByCls(root, "naut-list")[0], "naut-row").find((r) => collectText(r).includes(label));
      assert.ok(row && typeof row.oncontextmenu === "function", `row for ${label} has contextmenu`);
      builtMenus.length = 0;
      row.oncontextmenu(mockEv);
      const pinItem = builtMenus.at(-1).items.find((it) => it.title === "📌 置顶到上方");
      assert.ok(pinItem, `${label} menu offers 📌 置顶到上方`);
      await pinItem.cb();
    }

    const listEl1 = findByCls(root, "naut-list")[0];
    const pinGroup = findByCls(listEl1, "naut-pin-group")[0];
    assert.ok(pinGroup, "pinned group renders after pinning tasks 3-5");
    assert.equal(listEl1.children[0].cls.includes("naut-sec-pinned"), true, "pinned header sits at top of .naut-list");
    assert.equal(listEl1.children[1], pinGroup, "pinned group immediately follows pinned header");
    const pinnedLabels = findByCls(pinGroup, "naut-row").map((r) => findByCls(r, "naut-label")[0].text.trim());
    assert.deepEqual(pinnedLabels, ["任务3", "任务4", "任务5"], "pinned group preserves pin order");

    const allRows1 = findByCls(listEl1, "naut-row").filter((r) => r.parentElement === listEl1);
    const unpinnedUpNextLabels = allRows1.map((r) => findByCls(r, "naut-label")[0]?.text.trim());
    for (const label of ["任务3", "任务4", "任务5"]) {
      assert.equal(unpinnedUpNextLabels.includes(label), false, `${label} is moved out of 接下来 without duplication`);
    }

    // Right-clicking a pinned task offers 📌 取消置顶 and restores it to 接下来
    const pinnedRow4 = findByCls(pinGroup, "naut-row")[1];
    builtMenus.length = 0;
    pinnedRow4.oncontextmenu(mockEv);
    const unpinItem = builtMenus.at(-1).items.find((it) => it.title === "📌 取消置顶");
    assert.ok(unpinItem, "pinned task context menu offers 📌 取消置顶");
    await unpinItem.cb();
    const pinnedLabelsAfterUnpin = findByCls(findByCls(root, "naut-pin-group")[0], "naut-row")
      .map((r) => findByCls(r, "naut-label")[0].text.trim());
    assert.deepEqual(pinnedLabelsAfterUnpin, ["任务3", "任务5"]);

    // openDoneMenu shows 📌 取消置顶 ONLY when the completed task is currently pinned
    const doneRow = findByCls(findByCls(root, "naut-list")[0], "naut-row").find((r) => collectText(r).includes("已完成甲"));
    builtMenus.length = 0;
    doneRow.oncontextmenu(mockEv);
    assert.equal(builtMenus.at(-1).items.some((it) => it.title === "📌 取消置顶"), false, "unpinned done task hides unpin item");

    p.settings.pinnedTasks["2026-12-02"].push("已完成甲");
    await view.render({ force: true });
    const doneRowPinned = findByCls(findByCls(root, "naut-pin-group")[0], "naut-row")
      .find((r) => collectText(r).includes("已完成甲"));
    assert.ok(doneRowPinned, "pinned done task renders inside pinned group");
    builtMenus.length = 0;
    doneRowPinned.oncontextmenu(mockEv);
    assert.equal(builtMenus.at(-1).items.some((it) => it.title === "📌 取消置顶"), true, "pinned done task shows 📌 取消置顶");

    // Clicking clear button removes all pinned tasks for that day
    const clearBtn = findByCls(root, "naut-pin-clear")[0];
    assert.ok(clearBtn && typeof clearBtn.onclick === "function");
    await clearBtn.onclick({ stopPropagation() {} });
    assert.equal(findByCls(root, "naut-pin-group").length, 0, "clear button removes pinned section");
    assert.equal(p.settings.pinnedTasks["2026-12-02"], undefined);
  }

  // =========================================================================
  // E2E 8: Past-Day Right-Click Status Editing + AI Log Dialog Access
  // =========================================================================
  {
    const pastPath = "日记/2026-12-01.md";
    const convCalls = [];
    const clientCalls = [];
    const mockDeck = {
      usage: {
        meta: new Map([
          ["sid-past-ai", { sid: "sid-past-ai", agent: "codex", title: "排查箭头问题", cwd: "/tmp/proj" }],
          ["sid-past-done", { sid: "sid-past-done", agent: "claude", title: "旧任务记录", cwd: "/tmp/proj" }],
        ]),
      },
      settings: {
        autoLogState: {
          "2026_12_01": {
            "sid-past-ai": { sid: "sid-past-ai", agent: "codex", key: "🤖 排查箭头" },
          },
        },
        taskBindings: {},
      },
      sessionsAtTask: (_p, line) => (line === 2 ? [{ sid: "sid-past-done", agent: "claude", title: "旧任务记录" }] : []),
      openConversation: (sess) => { convCalls.push(sess); },
      openSessionBySid: (sid, agent) => { clientCalls.push([sid, agent]); },
    };

    const { p, view, root, contents } = makeHarness(
      {
        [pastPath]: [
          "- TOREVIEW 🤖 21:59-00:06 排查箭头",
          "- TODO 昨天未完成的普通任务 30m",
          "- DONE 14:00-14:30 🤖 旧已完成任务",
          "\t- 🔗 [Claude：旧任务记录](claude://resume?session=sid-past-done)",
        ].join("\n"),
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 24,
        dayCutoff: 0,
        spiralCollapsed: false,
        showPomodoro: false,
        showAi: false,
      },
    );
    p.today = () => makeRichMoment("2026-12-02");
    p.agentDeck = () => mockDeck;
    view.offset = -1; // historical day 2026-12-01
    const mockEv = { preventDefault() {}, stopPropagation() {} };

    await view.render({ force: true });

    // 1. Historical unfinished AI task in 没做完 has right-click menu with status switches + Agent dialog items
    const rows0 = findByCls(findByCls(root, "naut-list")[0], "naut-row");
    const aiPastRow = rows0.find((r) => collectText(r).includes("排查箭头"));
    assert.ok(aiPastRow && typeof aiPastRow.oncontextmenu === "function", "past-day AI unfinished row has context menu");
    assert.ok(typeof aiPastRow.ondblclick === "function", "past-day AI row supports double-click to open original dialog");
    aiPastRow.ondblclick(mockEv);
    assert.equal(convCalls.length, 1);
    assert.equal(convCalls[0].sid, "sid-past-ai");

    builtMenus.length = 0;
    aiPastRow.oncontextmenu(mockEv);
    const aiMenu = builtMenus.at(-1).items.filter((x) => !x.sep);
    assert.ok(aiMenu.some((it) => it.title === "💬 查看原对话"), "past-day AI menu offers 💬 查看原对话");
    assert.ok(aiMenu.some((it) => it.title === "↗ 打开原客户端"), "past-day AI menu offers ↗ 打开原客户端");
    aiMenu.find((it) => it.title === "↗ 打开原客户端").cb();
    assert.deepEqual(clientCalls, [["sid-past-ai", "codex"]]);

    const aiStatusSub = aiMenu.find((it) => it.submenu && it.title.startsWith("任务状态")).submenu.items;
    await aiStatusSub.find((it) => it.title === "DONE · 已完成").cb();
    assert.ok(
      contents.get(pastPath).includes("- DONE 21:59-00:06 🤖 排查箭头"),
      `past-day AI TOREVIEW -> DONE preserves original range: ${contents.get(pastPath)}`,
    );

    // 2. Historical unfinished human task TODO -> DONE omits today's clock stamp
    const humanPastRow = findByCls(findByCls(root, "naut-list")[0], "naut-row").find((r) => collectText(r).includes("昨天未完成的普通任务"));
    assert.ok(humanPastRow && typeof humanPastRow.oncontextmenu === "function");
    builtMenus.length = 0;
    humanPastRow.oncontextmenu(mockEv);
    await builtMenus.at(-1).items.find((it) => it.submenu && it.title.startsWith("任务状态")).submenu.items.find((it) => it.title === "DONE · 已完成").cb();
    assert.ok(
      contents.get(pastPath).includes("- DONE 昨天未完成的普通任务 30m"),
      `past-day human TODO -> DONE omits today's clock: ${contents.get(pastPath)}`,
    );

    // 3. Historical completed AI task in 已完成 can reopen status via right-click and view original dialog
    const doneAiRow = findByCls(findByCls(root, "naut-list")[0], "naut-row").find((r) => collectText(r).includes("旧已完成任务"));
    assert.ok(doneAiRow && typeof doneAiRow.oncontextmenu === "function");
    builtMenus.length = 0;
    doneAiRow.oncontextmenu(mockEv);
    const doneAiMenu = builtMenus.at(-1).items.filter((x) => !x.sep);
    assert.ok(doneAiMenu.some((it) => it.title === "💬 查看原对话"), "past-day done AI row offers 💬 查看原对话");
    await doneAiMenu.find((it) => it.submenu && it.title.startsWith("任务状态")).submenu.items.find((it) => it.title === "TODO · 待办").cb();
    assert.ok(
      contents.get(pastPath).includes("- TODO 🤖 旧已完成任务"),
      `past-day DONE AI -> TODO reopens cleanly: ${contents.get(pastPath)}`,
    );
  }

  // =========================================================================
  // E2E 9: Stale DOING Guard (Option B) — ask-before-pause banner, rollback, linked-note touch, legacy doingLimit strip
  // =========================================================================
  {
    const dailyPath = "日记/2026-12-02.md";
    const linkedPath = "projects/spec-note.md";
    const { p, view, root, files, contents } = makeHarness(
      {
        [dailyPath]: "- DOING 09:00 写方案 [[spec-note]] 60m\n",
        [linkedPath]: "# Spec draft\n",
      },
      {
        folder: "日记",
        format: "YYYY-MM-DD",
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        staleHours: 2,
        showAi: false,
        workLog: { "2026-12-02": { "写方案 spec-note": [[9 * 60, null]] } },
      },
    );
    const tf = files.get(dailyPath);
    const lf = files.get(linkedPath);
    const lastActiveMs = new Date(2026, 11, 2, 9, 40, 0, 0).getTime();
    const realNowFn = Date.now;
    const origMoment = OB.moment;
    try {
      Date.now = () => lastActiveMs + 3 * 3600e3;
      const initialSig = `${contents.get(dailyPath)}`;
      p.settings.doingTouch = {
        "写方案 spec-note": { sig: initialSig, at: lastActiveMs },
      };
      OB.moment = (arg) => (arg == null ? origMoment("2026-12-02 12:40") : origMoment(arg));
      p.states.set(dailyPath, new Map([["写方案 spec-note", { doing: true, state: "open", startedAt: 9 * 60 }]]));

      // 1. checkStale() never mutates journal silently; populates alert + notification
      notifications.length = 0;
      await p.checkStale();
      assert.ok(contents.get(dailyPath).startsWith("- DOING 09:00 写方案 [[spec-note]]"), "checkStale must not auto-pause silently");
      assert.equal(p.getStaleDoingAlerts().length, 1);
      assert.equal(notifications.length, 1);

      // 2. SpiralView renders .naut-stale-guard banner with keep / rollback / pause-now controls
      await view.render({ force: true });
      const banner = findByCls(root, "naut-stale-guard")[0];
      assert.ok(banner, "SpiralView renders .naut-stale-guard banner");
      assert.ok(collectText(banner).includes("写方案 spec-note"));
      assert.ok(collectText(banner).includes("按 09:40 暂停"));

      // 3. Editing a non-Markdown file with the same basename must NOT dismiss alert; editing the [[linked note]] MUST
      const nonMdAsset = new OB.TFile("attachments/spec-note.png");
      await p.onFileChange(nonMdAsset);
      assert.equal(p.getStaleDoingAlerts().length, 1, "modifying same-basename non-md asset must not dismiss stale alert");
      assert.equal(p.settings.doingTouch["写方案 spec-note"].at, lastActiveMs, "non-md asset edit must not advance doingTouch");
      await p.onFileChange(lf);
      assert.equal(p.getStaleDoingAlerts().length, 0, "editing [[linked note]] dismisses stale alert");
      assert.ok(p.settings.doingTouch["写方案 spec-note"].at >= lastActiveMs + 3 * 3600e3);

      // 3b. Sleep-gap alert persists across subsequent 60s checkStale() ticks until touched or dismissed
      const sleepStart = new Date(2026, 11, 2, 10, 0, 0, 0).getTime();
      p.settings.doingTouch["写方案 spec-note"] = { sig: initialSig, at: sleepStart };
      p._lastStaleTickMs = sleepStart + 5 * 60e3;
      Date.now = () => sleepStart + 45 * 60e3;
      notifications.length = 0;
      await p.checkStale();
      assert.equal(p.getStaleDoingAlerts().length, 1, "sleep-gap alert created on wake tick");
      assert.equal(p.getStaleDoingAlerts()[0].reason, "sleep");
      assert.equal(notifications.length, 1);
      Date.now = () => sleepStart + 46 * 60e3;
      await p.checkStale();
      assert.equal(p.getStaleDoingAlerts().length, 1, "sleep-gap alert must persist on the next 60s tick");
      assert.equal(p.getStaleDoingAlerts()[0].reason, "sleep");
      assert.equal(p.getStaleDoingAlerts()[0].lastActiveAt, sleepStart);
      assert.equal(notifications.length, 1, "persisted sleep-gap alert must not re-notify every minute");
      Date.now = () => lastActiveMs + 3 * 3600e3;
      p._staleDoingAlerts.clear();
      p._lastStaleTickMs = 0;

      // 4. Trigger alert again, then pause with rollback -> settles workLog at 09:40 instead of 12:40
      p.settings.doingTouch["写方案 spec-note"] = { sig: initialSig, at: lastActiveMs };
      await p.checkStale();
      assert.equal(p.getStaleDoingAlerts().length, 1);
      await p.pauseStaleDoing("写方案 spec-note", { mode: "rollback" });
      assert.ok(contents.get(dailyPath).startsWith("- PAUSED 写方案 [[spec-note]]"));
      p.observe(tf, contents.get(dailyPath), true);
      assert.deepEqual(
        p.settings.workLog["2026-12-02"]["写方案 spec-note"],
        [[9 * 60, 9 * 60 + 40]],
        "rollback pause settles workLog at last active 09:40 instead of 12:40",
      );
      assert.equal(p.getStaleDoingAlerts().length, 0);

      // 5. Legacy doingLimit key is stripped during SettingsStore migration
      const { pathToFileURL } = require("node:url");
      const { migrateSettingsPayload } = await import(pathToFileURL(path.join(__dirname, "..", "src", "storage", "settings-store.js")).href);
      const mig = migrateSettingsPayload({ doingLimit: 3, staleHours: 2 });
      assert.equal("doingLimit" in mig.config, false, "legacy doingLimit is stripped via REMOVED_SETTINGS");
      assert.equal(mig.meta.removedKeys.includes("doingLimit"), true, "removedKeys records doingLimit");
      assert.equal(mig.config.staleHours, 2);
    } finally {
      Date.now = realNowFn;
      OB.moment = origMoment;
    }
  }

  console.log("PASS e2e-user-bugs: dropped-task exclusion, - ⏱ range display & ordering, nested DOING GoalModal/overflow/stale guards, duplicate mainline, backfill, 3-layer unification & boundary E2E verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
