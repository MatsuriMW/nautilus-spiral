const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { registerHooks } = require("node:module");
const { ROOT_DIR, makeMockEl } = require("./helpers.cjs");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "obsidian") {
      return {
        url: "data:text/javascript," + encodeURIComponent(`
          export class Notice {
            constructor(msg, timeout) {
              this.msg = msg;
              this.timeout = timeout;
              this.hidden = false;
              globalThis.__tidyTestNotices?.push(this);
            }
            hide() { this.hidden = true; }
          }
          export class Menu { addItem() {} addSeparator() {} showAtMouseEvent() {} showAtPosition() {} }
          export function setIcon() {}
          export function moment() { return { format: () => "2026-12-21", hours: () => 10, minutes: () => 0 }; }
          export class TFile { constructor(p) { this.path = p; } }
        `),
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});

const sortLines = (s) => s.split(/\r?\n/).slice().sort();

(async () => {
  const [
    tidyMod,
    tidyCtrlMod,
    journalMod,
    hooksMod,
    cacheSigMod,
    capacityBarMod,
    itemIntMod,
    constantsMod,
    i18n,
  ] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/tidy.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/plugin/tidy-controller.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/journal.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/hooks.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/cache-sig.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/capacity-bar.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/item-interactions.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
  ]);

  const { planJournalTidy } = tidyMod;
  const { parseJournal } = journalMod;
  const cfg = { ...constantsMod.DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 };

  // 1. Moves manual DONE tasks & elapsed events to front while preserving relative order & subtrees
  {
    const content = [
      "- TODO Write spec 30m",
      "  - outline bullet",
      "- DONE 08:00-08:30 Inbox zero",
      "  - ⏱ 08:00–08:30 · 共 30m",
      "- 10:00-11:00 Future meeting",
      "- 09:00-09:30 Morning standup",
      "  - notes",
      "- DONE 08:35-08:50 Quick reply",
    ].join("\n");
    const items = parseJournal(content, cfg);
    const res = planJournalTidy(content, items, { now: 600, dayRel: 0 }); // 10:00
    assert.equal(res.orderChanged, true);
    assert.equal(res.movedCount, 3);
    assert.equal(res.settledCount, 3);
    const expected = [
      "- DONE 08:00-08:30 Inbox zero",
      "  - ⏱ 08:00–08:30 · 共 30m",
      "- 09:00-09:30 Morning standup",
      "  - notes",
      "- DONE 08:35-08:50 Quick reply",
      "- TODO Write spec 30m",
      "  - outline bullet",
      "- 10:00-11:00 Future meeting",
    ].join("\n");
    assert.equal(res.nextContent, expected);
    assert.deepEqual(sortLines(res.nextContent), sortLines(content), "line multiset must be preserved");
    assert.deepEqual(res.settledFoldLines, [0, 2], "multi-line settled blocks marked for folding");

    // Strict idempotency on second pass
    const second = planJournalTidy(res.nextContent, parseJournal(res.nextContent, cfg), { now: 600, dayRel: 0 });
    assert.equal(second.orderChanged, false);
    assert.equal(second.movedCount, 0);
    assert.equal(second.nextContent, res.nextContent);
    assert.deepEqual(second.settledFoldLines, [0, 2], "collapse-only pass still reports settled multi-line blocks");
    console.log("PASS Tidy stable reorder, subtree preservation, fold targets & idempotency");
  }

  // 2. Excludes active DOING tasks, active Pomodoro task, and events with active DOING children
  {
    const content = [
      "- TODO First open",
      "- DOING 09:40 Active task",
      "- 08:00-09:00 Past event with live child",
      "  - DOING 09:50 Follow-up",
      "- DONE 08:00-08:10 Pomo target",
      "- DONE 08:15-08:25 Actually settled",
    ].join("\n");
    const items = parseJournal(content, cfg);
    const res = planJournalTidy(content, items, {
      now: 600,
      dayRel: 0,
      activeDoingKeys: new Set(["Active task"]),
      activePomoKey: "Pomo target",
    });
    assert.equal(res.movedCount, 1);
    assert.equal(res.nextContent.split("\n")[0], "- DONE 08:15-08:25 Actually settled");
    assert.ok(res.nextContent.includes("- TODO First open\n- DOING 09:40 Active task\n- 08:00-09:00 Past event with live child"));
    console.log("PASS Tidy excludes DOING, active Pomodoro, and events with live child");
  }

  // 3. Strictly protects YAML frontmatter, code fences, journalLineSkip hook subtrees, Agent Deck layout zones & AI barriers
  {
    const content = [
      "---",
      "date: 2026-12-21",
      "---",
      "<!-- agent-deck:layout:start -->",
      "## 还要做",
      "- TODO 🤖 AI pending task",
      "- DONE 🤖 AI done task",
      "<!-- agent-deck:layout:end -->",
      "",
      "- TODO Before AI barrier",
      "- DONE 🤖 Top-level AI barrier",
      "- DONE After AI barrier",
      "",
      "```markdown",
      "- TODO code todo",
      "- DONE code done",
      "```",
      "",
      "- SNAP Protected section",
      "  - DONE nested protected line",
      "- TODO After protected",
      "- DONE After protected done",
    ].join("\n");
    const prevHooks = hooksMod.getHooks();
    hooksMod.setHooks({
      ...prevHooks,
      journalLineSkip: [() => {
        let skipInd = -1;
        return (body, ind) => {
          if (skipInd >= 0 && ind > skipInd) return true;
          skipInd = body.startsWith("SNAP") ? ind : -1;
          return skipInd >= 0;
        };
      }],
    });
    try {
      const items = parseJournal(content, cfg);
      const res = planJournalTidy(content, items, { now: 600, dayRel: 0 });
      assert.equal(res.movedCount, 1, "only the post-protected handwritten pair should move");
      assert.ok(res.nextContent.includes("<!-- agent-deck:layout:start -->\n## 还要做\n- TODO 🤖 AI pending task\n- DONE 🤖 AI done task\n<!-- agent-deck:layout:end -->"));
      assert.ok(res.nextContent.includes("- TODO Before AI barrier\n- DONE 🤖 Top-level AI barrier\n- DONE After AI barrier"));
      assert.ok(res.nextContent.includes("```markdown\n- TODO code todo\n- DONE code done\n```"));
      assert.ok(res.nextContent.includes("- SNAP Protected section\n  - DONE nested protected line"));
      assert.ok(res.nextContent.endsWith("- DONE After protected done\n- TODO After protected"));
      console.log("PASS Tidy strictly protects YAML, Agent Deck layout zone, AI barriers, fences & journalLineSkip");
    } finally {
      hooksMod.setHooks(prevHooks);
    }
  }

  // 4. Unclosed Agent Deck layout marker protects through EOF (fail-safe)
  {
    const content = [
      "<!-- agent-deck:layout:start -->",
      "- TODO Unclosed zone item",
      "- DONE Unclosed zone done",
    ].join("\n");
    const res = planJournalTidy(content, parseJournal(content, cfg), { now: 600, dayRel: 0 });
    assert.equal(res.orderChanged, false);
    assert.equal(res.nextContent, content);
    console.log("PASS Tidy protects to EOF on unclosed Agent Deck layout marker");
  }

  // 5. Skips folding blocks that carry Agent Deck record markers
  {
    const content = [
      "- DONE Manual with ad record",
      "  - 第1轮：**结论**：done <!-- ad-turn:abc123:1 -->",
      "- DONE Plain manual with note",
      "  - plain note",
    ].join("\n");
    const res = planJournalTidy(content, parseJournal(content, cfg), { now: 600, dayRel: 0 });
    assert.deepEqual(res.settledFoldLines, [2], "must not fold block containing Agent Deck record marker");
    console.log("PASS Tidy skips CM6 folding on blocks with Agent Deck record markers");
  }

  // 6. Handles `todos:` direct-child runs and preserves CRLF byte-for-byte
  {
    const content = [
      "- todos:",
      "  - TODO alpha 15m",
      "  - DONE beta 10m",
      "  - TODO gamma 20m",
      "- TODO unrelated top",
      "- DONE unrelated done",
    ].join("\r\n");
    const items = parseJournal(content, cfg);
    const res = planJournalTidy(content, items, { now: 600, dayRel: 0 });
    assert.equal(res.orderChanged, true);
    assert.equal(res.movedCount, 2);
    assert.ok(res.nextContent.includes("\r\n"), "CRLF preserved");
    assert.equal(res.nextContent.replace(/\r\n/g, "").includes("\n"), false, "no bare LF introduced");
    assert.equal(
      res.nextContent,
      [
        "- todos:",
        "  - DONE beta 10m",
        "  - TODO alpha 15m",
        "  - TODO gamma 20m",
        "- DONE unrelated done",
        "- TODO unrelated top",
      ].join("\r\n"),
    );
    console.log("PASS Tidy handles todos: section & preserves CRLF byte-for-byte");
  }

  // 7. pastDayRenderSig reacts to foldedSections changes
  {
    const base = { computeSig: "c1", aiDay: null, gameDay: null, deckCount: 0 };
    const s1 = cacheSigMod.pastDayRenderSig({ ...base, cfg: { ...cfg, foldedSections: {} } });
    const s2 = cacheSigMod.pastDayRenderSig({ ...base, cfg: { ...cfg, foldedSections: { done: true } } });
    assert.notEqual(s1, s2, "pastDayRenderSig must change when foldedSections toggles");
    console.log("PASS pastDayRenderSig reflects foldedSections changes");
  }

  // 8. Capacity bar polish: fragmented left % uses is-neutral + tooltip; burn icon avoids emoji
  {
    const findByCls = (node, cls, out = []) => {
      const classes = String(node.cls || "").split(/\s+/);
      if (classes.includes(cls)) out.push(node);
      for (const ch of node.children || []) findByCls(ch, cls, out);
      return out;
    };
    i18n.setLocale("en");
    const root = makeMockEl("div");
    capacityBarMod.renderCapacitySection({
      root,
      plugin: { mainHistory: () => [], openLine() {} },
      file: { path: "2026-12-21.md" },
      date: { format: () => "2026-12-21" },
      cfg: { ...cfg, showMain: false, showUnrecorded: false },
      cap: {
        taskPct: 40, freePct: 60, overPct: 0, available: 180, totalAvailable: 300,
        fixed: 60, totalFixed: 60, demand: 120, free: 60, left: 20, unplaced: 30,
        tone: "warning", status: { key: "fragmented", label: "No gap fits", value: 30 }, burning: "available",
      },
      rawGaps: [],
      items: [],
      orphans: [],
      plan: { queue: [], suspended: [], demand: 120 },
      effContent: "",
      M: { blocks: [], tasks: [], done: 0, total: 0 },
      cal: null,
      games: [],
      bounds: { start: 420, end: 1440 },
      now: 600,
      dayRel: 0,
      rv: null,
    });
    const leftEls = findByCls(root, "naut-left");
    assert.equal(leftEls.length, 1);
    assert.ok(leftEls[0].cls.includes("is-neutral"), "fragmented left % uses neutral tone");
    assert.ok(!leftEls[0].cls.includes("is-warning"), "fragmented left % drops warning tone");
    assert.ok(leftEls[0].attrs?.title?.includes("20%"), "fragmented left % carries explanatory tooltip");
    const burnEls = findByCls(root, "naut-burn");
    assert.ok(burnEls.length >= 1);
    assert.ok(!burnEls.some((b) => String(b.textContent || "").includes("🔥")), "no raw fire emoji in .naut-burn");
    console.log("PASS Capacity bar fragmented neutral tone & monochrome burn icon verified");
  }

  // 9. handleItemActivateClick modifier routing
  {
    const calls = [];
    const plugin = { openItem: (...a) => calls.push(["openItem", a]) };
    const view = { advanceUpNextProgress: (...a) => calls.push(["progress", a]) };
    const item = { kind: "task", state: "open", container: false, line: 3, label: "Demo" };
    const mkEv = (mods = {}) => ({
      shiftKey: false, altKey: false, ctrlKey: false, metaKey: false,
      preventDefault() {}, stopPropagation() {}, ...mods,
    });
    const base = { item, view, plugin, file: { path: "d.md" }, dayKey: "2026-12-21", autoKeys: new Set(), pStep: 25, playing: false };

    itemIntMod.handleItemActivateClick(mkEv(), base);
    assert.equal(calls[0][0], "openItem");
    assert.equal(calls[0][1][3], undefined);

    itemIntMod.handleItemActivateClick(mkEv({ altKey: true }), base);
    assert.equal(calls[1][0], "openItem");
    assert.deepEqual(calls[1][1][3], { splitRight: true });

    itemIntMod.handleItemActivateClick(mkEv({ shiftKey: true }), base);
    assert.equal(calls[2][0], "progress");
    assert.equal(calls[2][1][3], 25);

    itemIntMod.handleItemActivateClick(mkEv({ shiftKey: true, altKey: true }), base);
    assert.equal(calls[3][0], "progress");
    assert.equal(calls[3][1][3], -25);
    console.log("PASS handleItemActivateClick routes click, Alt+Click splitRight & Shift/Alt+Shift progress");
  }

  // 10. openLineInRightSplit: emulates Obsidian truthy-abort iterateRootLeaves + tab-group distinction
  {
    const { openLineInRightSplit } = tidyCtrlMod;
    const file = { path: "2026-12-21.md" };
    const mainGroup = { id: "main-tabs" };
    const rightGroup = { id: "right-tabs" };
    const iterateWithAbort = (leaves) => (cb) => {
      for (const lf of leaves) { if (cb(lf)) break; }
    };
    const leafBoard = { id: "board", parent: mainGroup, view: {} };
    const leafTabSameGroup = { id: "same-group-tab", parent: mainGroup, view: { file } };
    const leafRightGroup = { id: "right", parent: rightGroup, view: { file } };
    const splitLeaf = { id: "new-split", parent: { id: "split-tabs" }, view: {} };
    const openCalls = [];
    const getLeafCalls = [];
    const activated = [];

    // Multiple tabs in the SAME tab group (even with 2nd tab showing file) -> MUST split vertically
    const pluginSameGroup = {
      app: {
        workspace: {
          iterateRootLeaves: iterateWithAbort([leafBoard, leafTabSameGroup]),
          getLeaf: (...args) => { getLeafCalls.push(args); return splitLeaf; },
          setActiveLeaf: (lf, opts) => activated.push([lf, opts]),
        },
      },
      openLine: async (f, ln, lf) => openCalls.push([f.path, ln, lf.id]),
    };
    await openLineInRightSplit(pluginSameGroup, file, 5);
    assert.deepEqual(getLeafCalls, [["split", "vertical"]], "same-group multi-tab must still open a vertical split");
    assert.deepEqual(openCalls, [["2026-12-21.md", 5, "new-split"]]);

    // Two DISTINCT tab groups where right group shows file -> MUST visit all leaves & reuse right group
    const pluginTwoGroups = {
      app: {
        workspace: {
          iterateRootLeaves: iterateWithAbort([leafBoard, leafTabSameGroup, leafRightGroup]),
          getLeaf: (...args) => { getLeafCalls.push(args); return splitLeaf; },
          setActiveLeaf: (lf, opts) => activated.push([lf, opts]),
        },
      },
      openLine: async (f, ln, lf) => openCalls.push([f.path, ln, lf.id]),
    };
    await openLineInRightSplit(pluginTwoGroups, file, 9);
    assert.equal(getLeafCalls.length, 1, "must reuse right split group without spawning a 3rd split");
    assert.equal(activated[0][0], leafRightGroup);
    assert.deepEqual(openCalls[1], ["2026-12-21.md", 9, "right"]);
    console.log("PASS openLineInRightSplit respects truthy-abort iterateRootLeaves & distinct tab groups");
  }

  // 11. runJournalTidy + undoLastTidy round-trip, populated DocumentFragment Notice, CRLF & stale guard
  {
    const { runJournalTidy, undoLastTidy } = tidyCtrlMod;
    const prevDoc = globalThis.document;
    globalThis.__tidyTestNotices = [];
    globalThis.document = {
      createDocumentFragment() {
        const children = [];
        return { nodeType: 11, children, appendChild(c) { children.push(c); return c; } };
      },
      createElement(tag) {
        const children = [];
        return { tag, children, className: "", type: "", textContent: "", onclick: null, appendChild(c) { children.push(c); return c; } };
      },
    };
    try {
      const file = { path: "2026-12-21.md", extension: "md", basename: "2026-12-21", stat: { mtime: 1 } };
      const initial = "- TODO First open\r\n- DONE Second done\r\n";
      let content = initial;
      const plugin = {
        settings: { ...cfg, pomodoro: { active: null } },
        app: { vault: { getAbstractFileByPath: (p) => (p === file.path ? file : null) } },
        today: () => ({ format: () => "2026-12-21" }),
        todayFile: () => file,
        journalKey: () => "2026-12-21",
        readLiveContent: async () => content,
        editFile: async (_f, fn) => {
          const eol = content.includes("\r\n") ? "\r\n" : "\n";
          const lines = content.split(/\r?\n/);
          const n = fn(lines);
          if (n) content = lines.join(eol);
          return n;
        },
        journalView: () => null,
        autoKeys: () => new Set(),
        pastDayCache: new Map(),
        sound() {},
        refresh() {},
      };
      const tidyRes = await runJournalTidy(plugin, null, { file, dayKey: "2026-12-21" });
      assert.equal(tidyRes.changed, true);
      assert.equal(tidyRes.movedCount, 1);
      assert.equal(content, "- DONE Second done\r\n- TODO First open\r\n");
      assert.equal(globalThis.__tidyTestNotices.length, 1);
      const frag = globalThis.__tidyTestNotices[0].msg;
      assert.equal(frag?.nodeType, 11, "Notice receives populated DocumentFragment");
      assert.equal(frag.children.length, 1, "DocumentFragment is populated BEFORE new Notice(frag)");
      assert.equal(frag.children[0].className, "naut-update-notice");

      // Undo succeeds even if EOL normalized from CRLF to LF (e.g., opened in CM6)
      content = content.replace(/\r\n/g, "\n");
      const undone = await undoLastTidy(plugin, null);
      assert.equal(undone, true);
      assert.equal(content, initial.replace(/\r\n/g, "\n"));

      // Undo refuses if content changed after Tidy
      await runJournalTidy(plugin, null, { file, dayKey: "2026-12-21" });
      content += "- TODO user edit\r\n";
      const staleUndone = await undoLastTidy(plugin, null);
      assert.equal(staleUndone, false);
      assert.ok(content.includes("- TODO user edit"));
      console.log("PASS runJournalTidy + undoLastTidy round-trip, populated Notice, CRLF hash & stale guard");
    } finally {
      globalThis.document = prevDoc;
      delete globalThis.__tidyTestNotices;
    }
  }
  // 9. Recognizes Agent Deck child execution, BTW, and summary-pending markers as AI barriers
  {
    const content = [
      "- TODO Open first",
      "- DONE 09:00-09:10 Manual settled",
      "- TODO Parent task",
      "  - 💡 旁问：问题 <!-- ad-btw:11111111:abcd -->",
      "  - 子代理 · 1 <!-- ad-child-group:11111111 -->",
      "    - [[Proj]] -> 子任务 <!-- ad-child:22222222-3333-4444-8555-666666666666 -->",
      "      - ⏱ 已完成 · 14:05–14:15 · 12k tok <!-- ad-child-detail:22222222-3333-4444-8555-666666666666 -->",
      "- DONE 09:20-09:30 Pending summary <!-- ad-summary-pending:11111111:1 -->",
      "- DONE 09:35-09:45 Another manual settled",
    ].join("\n");
    const items = parseJournal(content, cfg);
    const res = planJournalTidy(content, items, { now: 600, dayRel: 0 });
    assert.equal(res.nextContent.includes("ad-child-detail:22222222-3333-4444-8555-666666666666"), true);
    assert.equal(res.nextContent.includes("ad-btw:11111111:abcd"), true);
    assert.equal(res.nextContent.includes("ad-summary-pending:11111111:1"), true);
    assert.deepEqual(sortLines(res.nextContent), sortLines(content), "line multiset preserved with child/btw/summary-pending markers");
    const outLines = res.nextContent.split("\n");
    const parentIdx = outLines.indexOf("- TODO Parent task");
    assert.equal(outLines[parentIdx + 1], "  - 💡 旁问：问题 <!-- ad-btw:11111111:abcd -->");
    assert.equal(outLines[parentIdx + 2], "  - 子代理 · 1 <!-- ad-child-group:11111111 -->");
    assert.equal(outLines[parentIdx + 3], "    - [[Proj]] -> 子任务 <!-- ad-child:22222222-3333-4444-8555-666666666666 -->");
    assert.equal(outLines[parentIdx + 4], "      - ⏱ 已完成 · 14:05–14:15 · 12k tok <!-- ad-child-detail:22222222-3333-4444-8555-666666666666 -->");
    console.log("PASS Tidy preserves ad-btw, ad-child*, and ad-summary-pending blocks intact");
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
