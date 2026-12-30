const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { DEFAULT_SOURCE, loadBuiltBundle, makeMoment: baseMakeMoment, makeMockEl } = require('./helpers.cjs');

const source = DEFAULT_SOURCE;
const code = fs.readFileSync(source, 'utf8');
const makeMoment = (input, fmt) => baseMakeMoment(input, fmt, { defaultDate: new Date(2026, 10, 28, 15, 0, 0) });

function loadPluginHarness({ lang = 'zh' } = {}) {
  const scheduledTimeouts = [];
  const doc = { body: { style: { setProperty() {}, removeProperty() {} }, querySelectorAll: () => [] } };
  const { Plugin, OB } = loadBuiltBundle(source, {
    lang,
    defaultDate: new Date(2026, 10, 28, 15, 0, 0),
    obOverrides: {
      Plugin: class Plugin {
        constructor() {
          this.manifest = { id: 'nautilus-spiral', version: '2.8.3', dir: '.obsidian/plugins/nautilus-spiral' };
          this.commands = [];
        }
        addCommand(cmd) { this.commands.push(cmd); return cmd; }
        registerView() {}
        registerMarkdownCodeBlockProcessor() {}
        addRibbonIcon() {}
        registerInterval() {}
        registerObsidianProtocolHandler() {}
        addSettingTab() {}
        registerEvent() {}
        registerEditorExtension() {}
        registerMarkdownPostProcessor() {}
        register() {}
      },
    },
    extraGlobals: {
      window: {
        document: doc,
        MutationObserver: class { observe() {} disconnect() {} },
        setTimeout: (fn, ms) => { scheduledTimeouts.push({ fn, ms }); return scheduledTimeouts.length; },
        clearTimeout: () => {},
        setInterval: () => 1,
        clearInterval: () => {},
      },
      document: doc,
    },
  });
  return { Plugin, TFile: OB.TFile, scheduledTimeouts };
}

function makeFakeApp({ TFile, initialFiles = {} } = {}) {
  const files = new Map();
  const folders = new Set();
  for (const [p, content] of Object.entries(initialFiles)) {
    const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
    if (dir) folders.add(dir);
    files.set(p, { file: new TFile(p), content });
  }
  const leaves = [];
  let activeLeaf = null;
  let promptCalls = 0;
  const app = {
    internalPlugins: { getPluginById: () => null },
    plugins: { plugins: {} },
    vault: {
      adapter: { readBinary: async () => new ArrayBuffer(0) },
      getName: () => 'TestVault',
      getAbstractFileByPath(p) {
        if (files.has(p)) return files.get(p).file;
        if (folders.has(p)) return { path: p };
        return null;
      },
      async createFolder(dir) {
        folders.add(dir);
      },
      async create(p, content) {
        const dir = p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
        if (dir) folders.add(dir);
        const f = new TFile(p);
        files.set(p, { file: f, content });
        return f;
      },
      async read(f) {
        return files.get(f.path)?.content ?? '';
      },
      async cachedRead(f) {
        return files.get(f.path)?.content ?? '';
      },
      async modify(f, next) {
        const entry = files.get(f.path);
        if (!entry) throw new Error(`Missing file: ${f.path}`);
        entry.content = next;
      },
      on: () => ({}),
      getMarkdownFiles: () => [...files.values()].map((e) => e.file),
    },
    workspace: {
      leftSplit: { collapsed: false, expand() {} },
      rootSplit: {},
      onLayoutReady(cb) { app._layoutReadyCallbacks.push(cb); },
      on: () => ({}),
      iterateAllLeaves(cb) { leaves.forEach(cb); },
      iterateRootLeaves(cb) { leaves.forEach(cb); },
      getLeavesOfType: () => [],
      getLeftLeaf: () => ({ setViewState: async () => {}, getRoot: () => app.workspace.leftSplit }),
      getMostRecentLeaf: () => leaves[0] || null,
      getLeaf(mode) {
        const leaf = {
          mode,
          view: null,
          stateHistory: [],
          getViewState() { return { type: 'markdown', pinned: false, state: leaf._state || {} }; },
          async setViewState(vs) { leaf._state = vs.state; leaf.stateHistory.push(vs); },
          async openFile(file, opts) {
            leaf.view = { file };
            leaf._state = opts?.state || {};
            leaf.openedWith = { path: file.path, opts };
          },
        };
        leaves.push(leaf);
        return leaf;
      },
      revealLeaf(leaf) { activeLeaf = leaf; },
      setActiveLeaf(leaf) { activeLeaf = leaf; },
    },
    _layoutReadyCallbacks: [],
    _files: files,
    _folders: folders,
    _leaves: leaves,
    _getActiveLeaf: () => activeLeaf,
    _incPrompt: () => { promptCalls += 1; },
    _getPromptCalls: () => promptCalls,
  };
  return app;
}

(async () => {
  const { Plugin } = loadPluginHarness({ lang: 'zh' });
  const C = Plugin.core;

  // 1. Version helpers & auto-trigger rules
  assert.deepEqual([...C.parseVersionTuple('2.8.3')], [2, 8, 3]);
  assert.deepEqual([...C.parseVersionTuple('v2.8')], [2, 8, 0]);
  assert.equal(C.parseVersionTuple(''), null);
  assert.equal(C.compareVersionTuple('2.8.3', '2.8.2'), 1);
  assert.equal(C.compareVersionTuple('2.8.3', '2.8.3'), 0);
  assert.equal(C.compareVersionTuple('2.8.2', '2.8.3'), -1);

  assert.equal(C.WELCOME_GUIDE_FLOOR, '2.8.3');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', ''), true, 'fresh install triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', undefined), true, 'missing seen version triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', '2.8.0'), true, 'upgrading from 2.8.0 to 2.8.3 triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', '2.8.1'), true, 'upgrading from 2.8.1 to 2.8.3 triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', '2.8.2'), true, 'upgrading from 2.8.2 to 2.8.3 triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.4', '2.8.1'), true, 'upgrading from 2.8.1 to 2.8.4 triggers once');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.3', '2.8.3'), false, 'same version does not re-trigger');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.8.4', '2.8.3'), false, 'patch upgrade >= floor does not re-trigger without floor bump');
  assert.equal(C.shouldAutoOpenWelcomeGuide('2.9.0', '2.8.3', { floor: '2.9.0' }), true, 'future floor bump triggers again');

  // 2. Bilingual content, ordering, safety invariants, and journal isolation
  const mdZh = C.buildWelcomeGuideMarkdown({ zh: true, version: '2.8.3' });
  const mdEn = C.buildWelcomeGuideMarkdown({ zh: false, version: '2.8.3' });

  for (const [label, md] of [['zh', mdZh], ['en', mdEn]]) {
    assert.ok(md.includes('## 中文指南'), `${label}: includes Chinese section`);
    assert.ok(md.includes('## English Guide'), `${label}: includes English section`);
    assert.ok(md.includes('Agent Deck'), `${label}: covers Agent Deck pairing`);
    assert.ok(md.includes('nautilus-spiral'), `${label}: covers embedded daily spiral`);
    assert.ok(md.includes('打开螺旋日程示例与使用指南') && md.includes('Open Nautilus Spiral guide & example note'), `${label}: mentions Command Palette reopen`);
    assert.ok(md.includes('长程纵览') && md.includes('Long-Range Overview'), `${label}: covers Long-Range Overview`);
    assert.ok(md.includes('Nautilus Spiral Pro') && md.includes('iOS'), `${label}: announces Nautilus Spiral Pro + upcoming iOS unlock`);
    assert.ok(md.includes('Pro（买断制 · 含半年免费更新') && md.includes('One-Time Purchase · 6 Months Free Updates'), `${label}: highlights one-time purchase with 6 months free updates right after Pro`);
    const expectedUtmBase = 'https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings';
    assert.ok(md.includes(`${expectedUtmBase}#pro`) && md.includes('想体验或支持 Nautilus Spiral Pro') && md.includes('Want to Try or Support Nautilus Spiral Pro'), `${label}: includes explicit Pro purchase callout link`);
    assert.ok(md.includes(`${expectedUtmBase}#community`), `${label}: includes user group link`);
    assert.ok(md.includes(`${expectedUtmBase}#wishlist`), `${label}: includes roadmap link with UTM`);
    assert.ok(md.includes('**聚焦视图图览（此刻 1h · 单任务聚焦）**') && md.includes('**Focus View (1h Focus Now · Single-Task Focus)**'), `${label}: lists Focus View under Pro capabilities`);
    assert.ok(md.includes('**我们重视付费用户的意见**') && md.includes("**we value paid users' feedback**"), `${label}: emphasizes paid users' feedback in Pro benefits`);
    assert.ok(md.includes('¥48（国内）/$9（国外）') && md.includes('$9'), `${label}: includes clean pricing copy`);
    assert.ok(!md.startsWith('# '), `${label}: omits redundant H1 heading below frontmatter`);
    assert.ok(md.includes('1. **🧭 长程纵览') && md.includes('1. **🧭 Long-Range Overview'), `${label}: formats What's New as numbered outline`);
    assert.ok(md.includes('\t- ') && md.includes('4. **🖱'), `${label}: uses indented outline sub-bullets and numbering`);
    assert.ok(md.indexOf('推出 Nautilus Spiral Pro') < md.indexOf('最近更新的功能'), `${label}: places ZH Pro spotlight before What's New`);
    assert.ok(md.indexOf('Introducing Nautilus Spiral Pro') < md.indexOf("What's New"), `${label}: places EN Pro spotlight before What's New`);
    for (const imgUrl of [
      'https://matsuri.site/images/nautilus-spiral-guide/guide-hero-showcase.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-review-entry.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-review-period.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-review-overview.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-spiral-25d.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-overview-dial-25d.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-overview-cycle-25d.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-overview-search-cycle.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-overview-stream-ink.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-focus-now-25d.webp',
      'https://matsuri.site/images/nautilus-spiral-guide/guide-focus-task-25d.webp',
    ]) {
      assert.ok(md.includes(imgUrl), `${label}: embeds hosted screenshot ${imgUrl}`);
    }
    const extImgUrls = [...md.matchAll(/!\[[^\]]*\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1]);
    assert.equal(extImgUrls.length, 21, `${label}: embeds 1 hero + 10 ZH + 10 EN external images`);
    assert.ok(
      md.includes('https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.mp4')
      && md.includes('https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream-poster.webp'),
      `${label}: embeds domestic-accessible timeline-stream demo video and poster`,
    );
    assert.equal(
      md.includes('github.com/user-attachments') || md.includes('raw.githubusercontent.com') || md.includes('cdn.jsdelivr.net'),
      false,
      `${label}: guide uses domestic-accessible matsuri.site URLs exclusively`,
    );
    {
      let inFence = false;
      md.split('\n').forEach((line, idx) => {
        if (/^\s*```/.test(line)) { inFence = !inFence; return; }
        if (!inFence) {
          assert.equal(line.includes('）**：'), false, `${label}: line ${idx + 1} avoids fullwidth-paren bold delimiter followed by colon (Live Preview literal ** bug)`);
        }
      });
    }
    assert.ok(md.includes('原地搜索即分布') && md.includes('Live Search-as-Distribution'), `${label}: documents v2.14.0 search-as-distribution`);
    assert.ok(md.includes('**外弧持续时长 × 内沿对数短刺**') && md.includes('Dual-Track'), `${label}: documents v2.14.0 dual-track cycle ticks cleanly`);
    assert.ok(md.includes('滞后拖拽') && md.includes('Hysteresis Timeline Drag'), `${label}: documents v2.14.0 hysteresis timeline drag`);
    assert.ok(
      md.indexOf('6. **流向图 Streamgraph') > 0
      && md.indexOf('流向图 →') > md.indexOf('6. **流向图 Streamgraph')
      && md.indexOf('6. **流向图 Streamgraph') < md.indexOf('7. **时间线滞后拖拽'),
      `${label}: places concise ZH Streamgraph entry + Ink image before item 7 demo video`,
    );
    assert.ok(
      md.indexOf('6. **Streamgraph (Galaxy default / Ink toggle)**') > 0
      && md.indexOf('Streamgraph →') > md.indexOf('6. **Streamgraph (Galaxy default / Ink toggle)**')
      && md.indexOf('6. **Streamgraph (Galaxy default / Ink toggle)**') < md.indexOf('7. **Hysteresis Timeline Drag'),
      `${label}: places concise EN Streamgraph entry + Ink image before item 7 demo video`,
    );
    for (const u of extImgUrls) {
      assert.ok(u.startsWith('https://matsuri.site/images/nautilus-spiral-guide/') && u.endsWith('.webp'), `${label}: image uses domestic-accessible matsuri.site WebP host (${u})`);
    }
    const heroIdx = md.indexOf('https://matsuri.site/images/nautilus-spiral-guide/guide-hero-showcase.webp');
    assert.ok(heroIdx > 0 && heroIdx < md.indexOf('## 中文指南') && heroIdx < md.indexOf('## English Guide'), `${label}: places hero showcase image at the opening before both language sections`);
    assert.equal(md.includes('Pro · 14-day trial') || md.includes('Pro · 14 天试用'), false, `${label}: omits Pro trial label from At a glance caption`);
    assert.ok(
      md.indexOf('### 🚀 2. 基础使用教程（3 分钟上手）') < md.indexOf('> [!info] 安全练习说明')
      && md.indexOf('> [!info] 安全练习说明') < md.indexOf('#### 1）确认日记目录与作息'),
      `${label}: places 安全练习说明 immediately under 2. 基础使用教程（3 分钟上手）`,
    );
    assert.ok(
      md.indexOf('### 🚀 2. Getting Started (3-Minute Quickstart)') < md.indexOf('> [!info] Safe Practice Note')
      && md.indexOf('> [!info] Safe Practice Note') < md.indexOf('#### Step 1: Check your daily notes folder & schedule preset'),
      `${label}: places Safe Practice Note immediately under 2. Getting Started (3-Minute Quickstart)`,
    );
    assert.ok(md.indexOf('螺旋复盘功能图览') < md.indexOf('最近更新的功能'), `${label}: places ZH visual guide above What's New`);
    assert.ok(md.indexOf('Spiral Review Visual Guide') < md.indexOf("What's New"), `${label}: places EN visual guide above What's New`);
    assert.equal(md.includes('AGPL-3.0') || md.includes('Ed25519'), false, `${label}: avoids unnecessary technical jargon (AGPL-3.0 / Ed25519) in Pro copy`);
    assert.equal(md.includes('3D 信息展示图（制作中）') || md.includes('3D visual analytics view (in progress)'), false, `${label}: removes stale 3D in-progress wording`);
    assert.ok(md.includes('完整清晰的长期日记复盘') && md.includes('对作息节律、精力高峰的洞察') && md.includes('主螺旋 2.5D 工作量立体视图'), `${label}: includes expanded ZH Pro nested list items`);
    assert.ok(md.includes('Clear, complete long-term journal review') && md.includes('Insights into daily rhythm & peak energy windows') && md.includes('2.5D Main Spiral workload relief view'), `${label}: includes expanded EN Pro nested list items`);
    assert.ok(md.includes('节奏重心偏心圆') && md.includes('Rhythm Gravity Ring'), `${label}: covers v2.8.2 Rhythm Gravity Ring`);
    assert.ok(md.includes('## 📏 周复盘') && md.includes('## 📏 Weekly review'), `${label}: includes Spiral Review example showcase`);
    assert.ok(md.includes('复制给 AI 规划今日日程') && md.includes('Copy AI daily planning prompt for today'), `${label}: covers AI planning prompt`);
    assert.ok(md.includes('打开长程历史纵览') && md.includes('Open long-term history overview'), `${label}: lists overview command`);
    assert.ok(md.includes('上轴：人类记录、下轴：AI 记录') && md.includes('Upper axis: Human records · Lower axis: AI records'), `${label}: documents upper/lower timeline axes`);
    assert.ok(md.includes('置顶') && md.includes('Pin'), `${label}: covers daily task pinning`);
    assert.ok(md.includes('补录实际用时') && md.includes('manual actual-time backfill'), `${label}: covers manual actual-time backfill`);
    assert.ok(md.includes('空白/未记录块') && md.includes('Empty-slot right-click'), `${label}: covers empty-slot right-click entry`);
    assert.ok(md.includes('七页设置导航') && md.includes('7-tab settings'), `${label}: covers 7-tab settings`);
    assert.ok(md.includes('![[示例项目笔记#^demo-mirror-task]]') && md.includes('![[Example Project Note#^demo-mirror-task]]'), `${label}: includes mirror task examples`);
    assert.deepEqual([...C.openTasks(md)], [], `${label}: sample tasks must stay inside code fences so TODO scans ignore them`);

    // Ensure no unescaped ```nautilus-spiral block outside 4-backtick wrappers
    let inQuadFence = false;
    md.split('\n').forEach((line, idx) => {
      if (/^````/.test(line)) { inQuadFence = !inQuadFence; return; }
      if (!inQuadFence) {
        assert.equal(/^```\s*nautilus-spiral\b/.test(line), false, `${label}: line ${idx + 1} must not have unescaped nautilus-spiral fence`);
      }
    });
  }
  assert.ok(mdZh.indexOf('## 中文指南') < mdZh.indexOf('## English Guide'), 'zh UI puts Chinese guide first');
  assert.ok(mdEn.indexOf('## English Guide') < mdEn.indexOf('## 中文指南'), 'en UI puts English guide first');

  // Guide path must never fall inside default daily note folders or match date filenames
  assert.equal(C.WELCOME_GUIDE_PATH.startsWith('日记/'), false);
  assert.equal(C.WELCOME_GUIDE_PATH.startsWith('Journal/'), false);
  assert.equal(C.formatRegex('YYYY_MM_DD').test(path.basename(C.WELCOME_GUIDE_PATH, '.md')), false);

  // 3. Upgrade path simulation (existing user on <2.8.3 -> 2.8.3)
  {
    const { Plugin: P, TFile, scheduledTimeouts } = loadPluginHarness({ lang: 'zh' });
    const saved = [];
    const todayNote = '日记/2026_11_28.md';
    const app = makeFakeApp({ TFile, initialFiles: { [todayNote]: '- TODO 测试\n' } });
    const plugin = new P();
    plugin.app = app;
    let persisted = { autoOpened: true, folder: '日记', format: 'YYYY_MM_DD', openTodayOnStartup: true, revealOnStartup: true, welcomeGuideVersion: '2.8.1' };
    plugin.loadData = async () => ({ ...persisted });
    plugin.saveData = async (next) => { persisted = JSON.parse(JSON.stringify(next)); saved.push(persisted.welcomeGuideVersion); };
    const activated = [];
    plugin.activate = async (focus, forceLeft) => { activated.push([focus, forceLeft]); return null; };
    plugin.setupStatusBar = () => {};
    plugin.pollGames = () => {};
    plugin.tickPomodoro = () => {};
    plugin.applyColors = () => {};

    await plugin.onload();
    for (const cb of app._layoutReadyCallbacks) await cb();
    const startupTimer = scheduledTimeouts.find((t) => t.ms === 600);
    assert.ok(startupTimer, '600ms startup timer registered');
    await startupTimer.fn();

    assert.ok(app._files.has(C.WELCOME_GUIDE_PATH), 'upgrade path creates bilingual guide note');
    assert.equal(persisted.welcomeGuideVersion, '2.8.3', 'persists welcomeGuideVersion after upgrade auto-open');
    const openedGuideLeaf = app._leaves.find((l) => l.view?.file?.path === C.WELCOME_GUIDE_PATH);
    assert.ok(openedGuideLeaf, 'upgrade path opens guide note in a tab');
    assert.deepEqual({ ...openedGuideLeaf._state }, { mode: 'source', source: false }, 'opens in Live Preview');
    assert.ok(app._leaves.some((l) => l.view?.file?.path === todayNote), 'still opens today note when available');
    assert.ok(activated.some(([focus, forceLeft]) => focus === false && forceLeft === true), 'reveals left sidebar without stealing focus');

    // Second startup must NOT reopen or overwrite user edits
    await app.vault.modify(app._files.get(C.WELCOME_GUIDE_PATH).file, 'USER EDITED GUIDE\n');
    const leafCountBefore = app._leaves.length;
    await startupTimer.fn();
    assert.equal(app._leaves.length, leafCountBefore, 'second startup does not reopen guide');
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, 'USER EDITED GUIDE\n', 'second startup preserves user edits');

    // Manual Command Palette reopen preserves existing edits on same version and brings leaf forward
    const cmd = plugin.commands.find((c) => c.id === 'open-guide');
    assert.ok(cmd, 'open-guide command registered');
    await cmd.callback();
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, 'USER EDITED GUIDE\n', 'manual reopen preserves existing edits on same version');
    assert.equal(app._getActiveLeaf(), openedGuideLeaf, 'manual reopen focuses existing guide tab');

    // Deleting the file and running manual command recreates it
    app._files.delete(C.WELCOME_GUIDE_PATH);
    await cmd.callback();
    assert.ok(app._files.has(C.WELCOME_GUIDE_PATH), 'manual reopen recreates deleted guide file');
    assert.ok(app._files.get(C.WELCOME_GUIDE_PATH).content.includes('## 中文指南'));

    // Version bump refreshes existing guide file only when it carries guide frontmatter
    app._files.get(C.WELCOME_GUIDE_PATH).content = '---\nnautilus-spiral-guide: "2.8.2"\n---\nOLD VERSION CONTENT';
    plugin.settings.welcomeGuideVersion = '2.8.2';
    await cmd.callback();
    assert.ok(app._files.get(C.WELCOME_GUIDE_PATH).content.includes('## 中文指南'), 'version upgrade refreshes guide content');
    assert.equal(persisted.welcomeGuideVersion, '2.8.3');

    // Personal note with frontmatter + body example mentioning nautilus-spiral-guide must also stay untouched
    const bodyTrap = '---\ntitle: My own doc\n---\n\n```yaml\nnautilus-spiral-guide: "2.8.2"\n```\nKeep my doc';
    app._files.get(C.WELCOME_GUIDE_PATH).content = bodyTrap;
    plugin.settings.welcomeGuideVersion = '2.8.2';
    await cmd.callback();
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, bodyTrap, 'ownership check only inspects opening frontmatter block');
    plugin.settings.welcomeGuideVersion = '2.8.3';

    // Same-version manual reopen migrates legacy jsDelivr URLs to matsuri.site while preserving user edits
    app._files.get(C.WELCOME_GUIDE_PATH).content = '---\nnautilus-spiral-guide: "2.8.3"\n---\nUSER NOTE\n![demo](https://cdn.jsdelivr.net/gh/MatsuriMW/images@main/nautilus-spiral-guide/guide-hero-showcase.webp)\n';
    plugin.settings.welcomeGuideVersion = '2.8.3';
    await cmd.callback();
    assert.equal(
      app._files.get(C.WELCOME_GUIDE_PATH).content,
      '---\nnautilus-spiral-guide: "2.8.3"\n---\nUSER NOTE\n![demo](https://matsuri.site/images/nautilus-spiral-guide/guide-hero-showcase.webp)\n',
      'same-version reopen migrates legacy jsDelivr URLs while preserving user edits',
    );

    // Personal note without guide frontmatter must survive both first open AND subsequent version upgrades (even if it mentions legacy CDN URLs)
    const personalWithLegacy = '# Personal Note\nDo not touch\n![ref](https://cdn.jsdelivr.net/gh/MatsuriMW/images@main/nautilus-spiral-guide/guide-hero-showcase.webp)';
    app._files.get(C.WELCOME_GUIDE_PATH).content = personalWithLegacy;
    await cmd.callback();
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, personalWithLegacy, 'same-version reopen leaves personal note with legacy URL untouched');
    app._files.get(C.WELCOME_GUIDE_PATH).content = '# Personal Note\nDo not touch';
    plugin.settings.welcomeGuideVersion = '2.8.2';
    await cmd.callback();
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, '# Personal Note\nDo not touch', 'version bump preserves non-guide personal note');
    plugin.settings.welcomeGuideVersion = '2.8.3';
  }

  // 4. Fresh-install simulation (no data.json, no today note, unconfigured policy)
  {
    const { Plugin: P, TFile, scheduledTimeouts } = loadPluginHarness({ lang: 'en' });
    const app = makeFakeApp({ TFile });
    const plugin = new P();
    plugin.app = app;
    let persisted = null;
    plugin.loadData = async () => persisted;
    plugin.saveData = async (next) => { persisted = JSON.parse(JSON.stringify(next)); };
    plugin.activate = async () => null;
    plugin.setupStatusBar = () => {};
    plugin.pollGames = () => {};
    plugin.tickPomodoro = () => {};
    plugin.applyColors = () => {};
    plugin.promptJournalPolicyIfNeeded = async () => { app._incPrompt(); return { saved: false }; };

    await plugin.onload();
    for (const cb of app._layoutReadyCallbacks) await cb();
    const startupTimer = scheduledTimeouts.find((t) => t.ms === 600);
    await startupTimer.fn();

    assert.equal(persisted.autoOpened, true, 'fresh install marks autoOpened');
    assert.equal(persisted.welcomeGuideVersion, '2.8.3', 'fresh install persists welcomeGuideVersion');
    assert.equal(app._getPromptCalls(), 0, 'fresh install opens bilingual guide without blocking on missing-daily-note modal');
    const guideEntry = app._files.get(C.WELCOME_GUIDE_PATH);
    assert.ok(guideEntry, 'fresh install creates bilingual guide note');
    assert.ok(guideEntry.content.indexOf('## English Guide') < guideEntry.content.indexOf('## 中文指南'), 'English UI writes English section first');
  }

  const { Plugin: P, TFile } = loadPluginHarness({ lang: 'zh' });
  const isStrippedPublic = !/\bREVIEW_RE\b/.test(code);

  // 5. Public defaults, Discord webhook validation/sending, and game polling guards
  {
    assert.equal(C.isValidDiscordWebhook('https://discord.com/api/webhooks/1234567890/abc_DEF-123'), true);
    assert.equal(C.isValidDiscordWebhook('https://canary.discord.com/api/webhooks/123/token?wait=true'), true);
    assert.equal(C.isValidDiscordWebhook('https://example.com/api/webhooks/123/token'), false);
    assert.equal(C.isValidDiscordWebhook(''), false);

    assert.equal(C.DEFAULTS.trackGames, false, 'gaming time tracking is opt-in by default');
    assert.equal(C.DEFAULTS.gameProcs.includes('Hearthstone'), false, 'no personal game defaults');
    assert.equal('widgets' in C.DEFAULTS, false, 'widgets removed from defaults');
    assert.equal('widgetPlan' in C.DEFAULTS, false, 'widgetPlan removed from defaults');
    assert.ok(C.REMOVED_SETTINGS.includes('widgets') && C.REMOVED_SETTINGS.includes('widgetPlan'), 'legacy widget keys registered in REMOVED_SETTINGS');

    if (isStrippedPublic) {
      assert.equal('discordChannel' in C.DEFAULTS, false, 'local notify-discord setting stripped in public');
      assert.equal('askVia' in C.DEFAULTS, false, 'experimental Swift notify setting stripped in public');
      const pSeed = Object.create(P.prototype);
      const seed = pSeed.journalSeed(makeMoment('2026-11-28'));
      assert.equal(seed, '---\ndate: 2026-11-28\n---\n', 'public journalSeed uses universal date frontmatter');
    }

    const pWebhook = Object.create(P.prototype);
    pWebhook.settings = { ...C.DEFAULTS };
    const secrets = new Map([['nautilus-spiral-discord-webhook', 'https://discord.com/api/webhooks/999/secretToken']]);
    pWebhook.app = { secretStorage: { getSecret: (k) => secrets.get(k) || '', setSecret: (k, v) => secrets.set(k, v), deleteSecret: (k) => secrets.delete(k) } };
    const posted = [];
    // Patch OB.requestUrl via fresh VM context with requestUrl support
    const obHook = {
      Plugin: class {}, ItemView: class {}, PluginSettingTab: class {}, Modal: class {}, FuzzySuggestModal: class {},
      TFile, getLanguage: () => 'zh', moment: (i, f) => makeMoment(i, f),
      Platform: { isMacOS: false, isDesktopApp: true },
      requestUrl: async (req) => { posted.push(req); return { status: 204 }; },
    };
    const ctx2 = { require: (id) => (id === 'obsidian' ? obHook : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
    vm.runInNewContext(code, ctx2, { filename: source });
    const P2 = ctx2.module.exports;
    const inst = Object.create(P2.prototype);
    inst.settings = { ...P2.core.DEFAULTS };
    inst.app = { secretStorage: pWebhook.app.secretStorage };
    const ok = await inst.toDiscord('Test reminder');
    assert.equal(ok, true, 'toDiscord posts via Discord Webhook');
    assert.equal(posted.length, 1);
    assert.equal(posted[0].method, 'POST');
    assert.equal(posted[0].url, 'https://discord.com/api/webhooks/999/secretToken');
    assert.equal(JSON.parse(posted[0].body).content, 'Test reminder');

    // Non-macOS / trackGames=false pollGames must be a safe no-op
    inst.settings.trackGames = false;
    await inst.pollGames();
    inst.settings.trackGames = true;
    await inst.pollGames(); // isMacOS is false in obHook

    // Clean public defaults check (default schedule is Late night: 08:00–+1 04:00, 04:00 cutoff)
    assert.equal(C.DEFAULTS.dayStart, 8);
    assert.equal(C.DEFAULTS.dayEnd, 28);
    assert.equal(C.DEFAULTS.dayCutoff, 4);
    assert.deepEqual({ ...C.DEFAULTS.scheduleCheckin }, { firstDay: '', shown: false, dismissed: false });
    assert.equal(C.DEFAULTS.format, 'YYYY-MM-DD');
    assert.equal(C.DEFAULTS.priorityMarkers, '⭐, ‼️');
    assert.equal(C.DEFAULTS.mainNudge, '15:00, 20:00');
    assert.equal(C.DEFAULTS.reviewFolded, false);

    // Non-macOS local() skips afplay & sends silent:false; macOS sends silent:true
    const notifCalls = [];
    const afplayCalls = [];
    const obNonMac = { ...obHook, Platform: { isMacOS: false, isDesktopApp: true } };
    const ctxNonMac = {
      require: (id) => {
        if (id === 'obsidian') return obNonMac;
        if (id === 'child_process') return { ...require('child_process'), execFile: (cmd, args, opts, cb) => { afplayCalls.push(cmd); (typeof opts === 'function' ? opts : cb)?.(null, '', ''); } };
        return require(id);
      },
      module: { exports: {} },
      console,
      process,
      Buffer,
      Date,
      setTimeout,
      clearTimeout,
      Notification: function FakeNotif(title, opts) { notifCalls.push({ title, opts }); },
    };
    vm.runInNewContext(code, ctxNonMac, { filename: source });
    const instNonMac = Object.create(ctxNonMac.module.exports.prototype);
    instNonMac.settings = { ...ctxNonMac.module.exports.core.DEFAULTS };
    instNonMac.local('Reminder', 'Body');
    assert.equal(afplayCalls.length, 0, 'non-macOS local() must not invoke /usr/bin/afplay');
    assert.equal(notifCalls[0].opts.silent, false, 'non-macOS local() leaves system notification sound active');

    // Discord webhook must NEVER fall back to data.json when secretStorage is unavailable
    const instNoSecret = Object.create(P2.prototype);
    instNoSecret.settings = { ...P2.core.DEFAULTS, secrets: { 'nautilus-spiral-discord-webhook': 'https://discord.com/api/webhooks/1/legacy' } };
    instNoSecret.app = {};
    instNoSecret.saveSoon = () => {};
    assert.equal(instNoSecret.secret('discord-webhook', 'https://discord.com/api/webhooks/1/tok'), '', 'refuses saving webhook without secretStorage');
    assert.equal(instNoSecret.secret('discord-webhook'), '', 'refuses reading webhook from data.json without secretStorage');

    // Legacy webhook migration into SecretStorage on onload() when SecretStorage is available
    const legacyHook = 'https://discord.com/api/webhooks/777/migratedToken';
    const secMap = new Map();
    const noticeMsgs = [];
    const obMigrate = {
      ...obHook,
      Notice: function FakeNotice(msg) { noticeMsgs.push(msg); this.hide = () => {}; },
    };
    const ctxMig = { require: (id) => (id === 'obsidian' ? obMigrate : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
    vm.runInNewContext(code, ctxMig, { filename: source });
    const PMig = ctxMig.module.exports;
    const instMig = Object.create(PMig.prototype);
    instMig.loadData = async () => ({ secrets: { 'nautilus-spiral-discord-webhook': legacyHook } });
    let savedMig = null;
    instMig.saveData = async (d) => { savedMig = JSON.parse(JSON.stringify(d)); };
    instMig.app = {
      secretStorage: {
        getSecret: (k) => secMap.get(k) || '',
        setSecret: (k, v) => secMap.set(k, v),
        deleteSecret: (k) => secMap.delete(k),
      },
    };
    const stopMig = new Error('migrated');
    instMig.applyColors = () => { throw stopMig; };
    await assert.rejects(() => instMig.onload(), (e) => e === stopMig);
    assert.equal(secMap.get('nautilus-spiral-discord-webhook'), legacyHook, 'migrates legacy webhook into SecretStorage before deletion');
    assert.equal(savedMig.secrets, undefined, 'clears plaintext secrets bag after migration');

    // Interactive actions in flushNotify() reach local() and remain clickable
    const acted = [];
    const notices = [];
    const makeDomNode = (tag) => {
      const node = {
        tagName: tag.toUpperCase(),
        children: [],
        style: {},
        appendChild(c) { node.children.push(c); return c; },
      };
      return node;
    };
    const obAct = {
      ...obHook,
      Notice: function FakeActNotice(msg) { notices.push(msg); this.hide = () => {}; },
    };
    const ctxAct = {
      require: (id) => (id === 'obsidian' ? obAct : require(id)),
      module: { exports: {} },
      console,
      process,
      Buffer,
      Date,
      setTimeout,
      clearTimeout,
      document: {
        createDocumentFragment: () => makeDomNode('#frag'),
        createElement: (t) => makeDomNode(t),
      },
      Notification: function FakeNotif() {},
    };
    vm.runInNewContext(code, ctxAct, { filename: source });
    const instAct = Object.create(ctxAct.module.exports.prototype);
    instAct.settings = { ...ctxAct.module.exports.core.DEFAULTS };
    instAct.app = { secretStorage: { getSecret: () => '' } };
    instAct._nq = [{ title: 'Stale', body: 'Paused task', file: null, line: 0, actions: { 'Still working': () => acted.push('restored') } }];
    instAct.flushNotify();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(notices.length, 1, 'local fallback creates interactive action Notice');
    const btns = [];
    const walkBtns = (n) => { if (n.tagName === 'BUTTON') btns.push(n); for (const c of n.children || []) walkBtns(c); };
    walkBtns(notices[0]);
    assert.equal(btns.length, 1);
    assert.equal(btns[0].textContent, 'Still working');
    await btns[0].onclick();
    assert.deepEqual(acted, ['restored'], 'clicking local action button invokes callback');

    // dshApiPorts does not spawn lsof on win32
    const origPlatform = process.platform;
    Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
    try {
      const winPorts = await ctx2.module.exports.core.dshApiPorts({ dshApiPort: 4321 });
      assert.deepEqual([...winPorts], [4321]);
      assert.deepEqual([...await ctx2.module.exports.core.dshApiPorts({ dshApiPort: 0 })], []);
    } finally {
      Object.defineProperty(process, 'platform', { value: origPlatform, configurable: true });
    }
  }

  // 6. First auto-open must NOT overwrite an existing user file without guide frontmatter
  {
    const { Plugin: P, TFile } = loadPluginHarness({ lang: 'zh' });
    const app = makeFakeApp({ TFile, initialFiles: { [C.WELCOME_GUIDE_PATH]: '# My personal notes\nKeep me safe\n' } });
    const plugin = new P();
    plugin.app = app;
    plugin.settings = { ...C.DEFAULTS, welcomeGuideVersion: '' };
    plugin.saveData = async () => {};
    await plugin.maybeOpenWelcomeGuide();
    assert.equal(app._files.get(C.WELCOME_GUIDE_PATH).content, '# My personal notes\nKeep me safe\n', 'does not overwrite existing non-guide file on first open');
  }

  // 7. SpiralSettings.renderActivity collapses standalone fallback when Agent Deck provides store
  {
    const makeEl = (tag = 'div', cls = '') => {
      const classSet = new Set(String(cls || '').split(/\s+/).filter(Boolean));
      const listeners = new Map();
      const el = {
        tagName: tag.toUpperCase(),
        className: cls,
        children: [],
        style: {},
        attrs: {},
        textContent: '',
        value: '',
        createEl(t, o = {}) {
          const c = makeEl(t, o.cls || '');
          if (el.ownerDocument) c.ownerDocument = el.ownerDocument;
          if (o.text != null) c.textContent = o.text;
          if (o.attr) Object.assign(c.attrs, o.attr);
          el.children.push(c);
          return c;
        },
        createDiv(o = {}) { return el.createEl('div', o); },
        createSpan(o = {}) { return el.createEl('span', o); },
        setText(s) { el.textContent = String(s ?? ''); },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        getBoundingClientRect() { return { top: 0, bottom: 0 }; },
        setAttribute(k, v) { el.attrs[k] = v; },
        addClass(c) { for (const x of String(c || '').split(/\s+/).filter(Boolean)) classSet.add(x); el.className = [...classSet].join(' '); },
        toggleClass(c, force) {
          const on = force === undefined ? !classSet.has(c) : Boolean(force);
          if (on) classSet.add(c); else classSet.delete(c);
          el.className = [...classSet].join(' ');
        },
        removeClass(c) { classSet.delete(c); el.className = [...classSet].join(' '); },
        hasClass(c) { return classSet.has(c); },
        empty() { el.children = []; },
        appendChild(c) { el.children.push(c); return c; },
        addEventListener(ev, fn) { if (!listeners.has(ev)) listeners.set(ev, []); listeners.get(ev).push(fn); },
        dispatch(ev, payload = {}) {
          const eventObj = { preventDefault() {}, stopPropagation() {}, ...payload };
          for (const fn of listeners.get(ev) || []) fn(eventObj);
        },
        focus() {},
      };
      return el;
    };
    class FakeSetting {
      constructor(parent) { this.parent = parent; this.el = parent.createDiv({ cls: 'setting-item' }); this.settingEl = this.el; this.controlEl = this.el; this.buttons = []; this.texts = []; this.toggles = []; this.dropdowns = []; this.textAreas = []; this.extraButtons = []; }
      setName(n) { this.name = n; this.el.createDiv({ cls: 'setting-item-name', text: n }); return this; }
      setDesc(d) { this.desc = d; this.el.createDiv({ cls: 'setting-item-description', text: d }); return this; }
      setDisabled(v) { this.disabled = v; return this; }
      addToggle(fn) { const t = { val: false, setValue: (v) => { t.val = v; return t; }, setDisabled: () => t, onChange: (cb) => { t.cb = cb; return t; } }; fn(t); this.toggles.push(t); return this; }
      addDropdown(fn) { const d = { options: [], val: '', addOption: (k, v) => { d.options.push([k, v]); return d; }, setValue: (v) => { d.val = v; return d; }, onChange: (cb) => { d.cb = cb; return d; } }; fn(d); this.dropdowns.push(d); return this; }
      addText(fn) { const i = makeEl('input'); const t = { inputEl: i, setPlaceholder: () => t, setValue: (v) => { i.value = v; return t; }, setDisabled: () => t, onChange: (cb) => { t.cb = cb; return t; } }; fn(t); this.texts.push(t); return this; }
      addTextArea(fn) { const i = makeEl('textarea'); const ta = { inputEl: i, setPlaceholder: (p) => { i.attrs.placeholder = p; return ta; }, setValue: (v) => { i.value = v; return ta; }, onChange: (cb) => { ta.cb = cb; return ta; } }; fn(ta); this.textAreas.push(ta); return this; }
      addColorPicker(fn) { const cp = { setValue: () => cp, onChange: () => cp }; fn(cp); return this; }
      addExtraButton(fn) { const b = { setIcon: () => b, setTooltip: () => b, onClick: (cb) => { b.cb = cb; return b; } }; fn(b); this.extraButtons.push(b); return this; }
      addButton(fn) { const b = { buttonEl: makeEl('button'), setButtonText: (txt) => { b.text = txt; return b; }, setTooltip: () => b, setCta: () => b, removeCta: () => b, onClick: (cb) => { b.cb = cb; return b; }, setDisabled: () => b }; fn(b); this.buttons.push(b); this.el.appendChild(b.buttonEl); return this; }
    }
    const { TFile } = loadPluginHarness({ lang: 'zh' });
    const obSettings = {
      Plugin: class {}, ItemView: class {}, PluginSettingTab: class { constructor(app) { this.app = app; } }, Modal: class {}, FuzzySuggestModal: class {},
      Setting: FakeSetting, TFile, Platform: { isMacOS: false, isDesktopApp: true },
      getLanguage: () => 'zh', moment: (i, f) => makeMoment(i, f), debounce: (fn) => fn,
    };
    const ctxS = { require: (id) => (id === 'obsidian' ? obSettings : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
    vm.runInNewContext(code, ctxS, { filename: source });
    const { SpiralSettings, DEFAULTS } = ctxS.module.exports.core;
    const openedTabs = [];
    const fakePlugin = {
      settings: { ...DEFAULTS },
      deckAiStore: () => ({ days: {}, _fromDeck: true, enabledAgents: ['claude', 'codex', 'gemini'], agents: {} }),
      saveData: async () => {},
      refresh: () => {},
    };
    const tab = new SpiralSettings({ setting: { openTabById: (id) => openedTabs.push(id) } }, fakePlugin);
    tab.display = () => {};
    const root = makeEl('div');
    tab.renderActivity(root);
    const details = root.children.find((c) => c.tagName === 'DETAILS');
    assert.ok(details, 'standalone agent options collapse into <details> when Agent Deck is active');
    assert.ok(details.children.some((c) => c.tagName === 'SUMMARY' && c.textContent.includes('独立运行回退选项')));
    assert.ok(details.children.some((c) => c.children.some((n) => n.textContent === '主力 Agent')), 'Primary agent lives inside collapsed fallback');
    const deckItem = root.children.find((c) => c.children.some((n) => n.textContent === '当前数据源：Agent Deck'));
    assert.ok(deckItem, 'shows Agent Deck active data source row');

    // Obsidian Mobile (isDesktopApp: false) must renderActivity safely without Node fs crash
    const manifestJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'manifest.json'), 'utf8'));
    assert.equal(manifestJson.isDesktopOnly, false, 'manifest.json enables mobile/tablet installation');

    const obMobile = {
      ...obSettings,
      apiVersion: '1.11.5',
      Platform: { isMacOS: false, isDesktopApp: false, isAndroidApp: true, isTablet: true },
    };
    const ctxMob = { require: (id) => (id === 'obsidian' ? obMobile : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout, window: { setInterval: () => 999, clearInterval: () => {} } };
    vm.runInNewContext(code, ctxMob, { filename: source });
    const PMob = ctxMob.module.exports;
    const mobInst = Object.create(PMob.prototype);
    mobInst.settings = { ...PMob.core.DEFAULTS };
    mobInst.app = { workspace: { onLayoutReady() {} } };

    let mobStatusBarCalls = 0;
    let mobIntervalCalls = 0;
    mobInst.addStatusBarItem = () => { mobStatusBarCalls += 1; return makeEl('div'); };
    mobInst.registerInterval = (id) => { mobIntervalCalls += 1; clearInterval(id); };
    mobInst.setupStatusBar();
    assert.equal(mobStatusBarCalls, 0, 'mobile skips addStatusBarItem');
    assert.equal(mobIntervalCalls, 1, 'mobile skips 1s status ticker while retaining 60s refreshCapacity');

    const mobPlugin = {
      settings: { ...PMob.core.DEFAULTS },
      host: new PMob.core.HostAdapter({ platform: obMobile.Platform, nodeRequire: null }),
      deckAiStore: () => null,
      saveData: async () => {},
      refresh: () => {},
      secret: () => '',
      cal: { resetCache() {} },
      gcal: { connected: () => false },
    };
    const mobApp = { secretStorage: { getSecret: () => '', setSecret() {} } };
    mobPlugin.app = mobApp;
    const mobTab = new PMob.core.SpiralSettings(mobApp, mobPlugin);
    mobTab.app = mobApp;
    const mobRoot = makeEl('div');
    mobTab.renderActivity(mobRoot);
    assert.ok(mobRoot.children.some((c) => c.tagName === 'P' && c.textContent.includes('仅支持桌面端')), 'mobile shows desktop-only log note safely');

    const mobDisplayRoot = makeEl('div');
    mobTab.renderDisplay(mobDisplayRoot);
    const collectAllTexts = (node) => [
      node.textContent || '',
      ...(node.children || []).flatMap(collectAllTexts),
    ].join('\n');
    const dispText = collectAllTexts(mobDisplayRoot);
    assert.equal(dispText.includes('状态栏计时提醒'), false, 'mobile Display settings omits Status bar timer alerts');
    assert.equal(dispText.includes('在右下角显示一个常驻状态栏'), false, 'mobile Display settings omits Status bar toggle');
    assert.equal(dispText.includes('小组件'), false, 'mobile Display settings omits Widgets section');

    const mobCalRoot = makeEl('div');
    mobTab.renderCalendars(mobCalRoot);
    const calText = collectAllTexts(mobCalRoot);
    assert.ok(calText.includes('Google 日历 OAuth 授权需要桌面端本地回调'), 'mobile Calendar settings explains desktop-only Google OAuth');
    const collectButtonTexts = (node) => [
      ...(node.tagName === 'BUTTON' ? [node.textContent || ''] : []),
      ...(node.children || []).flatMap(collectButtonTexts),
    ];
    assert.equal(collectButtonTexts(mobCalRoot).some((txt) => txt === '连接' || txt === 'Connect'), false, 'mobile Calendar settings omits Connect button');
    assert.ok(calText.includes('iCal 订阅'), 'mobile Calendar settings keeps iCal subscriptions');

    // Mobile Up Next menu flattens status/priority items directly onto root menu without setSubmenu()
    let mobSubmenuCalls = 0;
    const mobBuiltMenus = [];
    const { ctx: mobMenuCtx } = loadBuiltBundle(source, {
      lang: 'zh',
      onMenuBuild: (m) => {
        const origAdd = m.addItem.bind(m);
        m.addItem = (fn) => origAdd((it) => {
          it.setSubmenu = () => { mobSubmenuCalls += 1; return { addItem() {}, addSeparator() {} }; };
          fn(it);
        });
        mobBuiltMenus.push(m);
      },
      appendCode: 'module.exports.__mobMenuTest = { openUpNextMenu };',
    });
    const fakeMobView = {
      plugin: {
        ...mobPlugin,
        today: () => makeMoment('2026-12-15'),
        autoKeys: () => new Set(),
        ensurePomodoro: () => ({ preset: '25', customMinutes: 25, active: null }),
        agentDeck: () => null,
      },
      _hideDotTip() {},
      isItemFocused: () => false,
    };
    const fakeEvent = { preventDefault() {}, stopPropagation() {}, _nautTouch: true, clientX: 80, clientY: 120 };
    mobMenuCtx.module.exports.__mobMenuTest.openUpNextMenu(fakeMobView, fakeEvent, { path: '2026-12-15.md' }, '2026-12-15', {
      kind: 'task', state: 'open', kw: 'TODO', line: 0, label: 'Flat touch menu',
    }, 'B');
    assert.equal(mobSubmenuCalls, 0, 'mobile/touch context menu flattens submenus without calling setSubmenu()');
    assert.ok(mobBuiltMenus.at(-1).items.some((it) => it.title && it.title.includes('DOING')), 'flattened mobile menu exposes status items directly');

    // About page puts brand intro card first, 版本与支持 second (with tiered Wiki primary button), and hides empty TOC
    const aboutOpenedUrls = [];
    const aboutTab = new SpiralSettings({}, {
      ...fakePlugin,
      host: { openExternalUrl: (u) => aboutOpenedUrls.push(u) },
      manifest: { version: '2.7.0' },
      _latestReleaseInfo: { latestVersion: '2.8.0', currentVersion: '2.7.0', url: 'https://github.com/MatsuriMW/nautilus-spiral/releases/tag/v2.8.0' },
      checkForUpdates: async () => null,
      copyDebugInfo: async () => true,
      openWelcomeGuide: async () => null,
    });
    const aboutRoot = makeEl('div');
    aboutRoot.ownerDocument = { createElementNS: (_ns, t) => makeEl(t) };
    aboutTab.renderAbout(aboutRoot);
    const aboutStack = aboutRoot.children[0];
    const findNodes = (node, pred, out = []) => {
      if (pred(node)) out.push(node);
      for (const ch of node.children || []) findNodes(ch, pred, out);
      return out;
    };
    assert.ok(findNodes(aboutStack.children[0], (n) => n.textContent === 'Nautilus Spiral').length === 1, 'Nautilus Spiral intro is the first card in About');
    assert.ok(findNodes(aboutStack.children[1], (n) => n.textContent === '其他作品').length === 1, 'More Works is the second card in About');
    assert.ok(findNodes(aboutStack.children[2], (n) => n.textContent === '版本与支持').length === 1, 'Version & support is the third card in About');
    const aboutBtnNodes = findNodes(aboutRoot, (n) => n.tagName === 'BUTTON');
    const aboutButtons = aboutBtnNodes.map((b) => b.textContent);
    assert.ok(aboutButtons.includes('检查更新'));
    assert.ok(aboutButtons.includes('学习手册（Wiki）'));
    assert.ok(aboutButtons.includes('打开 GitHub 仓库'));
    assert.ok(aboutButtons.includes('反馈 Issue'));
    assert.ok(aboutButtons.includes('查看 Roadmap'));
    assert.ok(aboutButtons.includes('我们的愿景'));
    assert.ok(aboutButtons.includes('复制调试信息'));
    assert.ok(aboutButtons.includes('去更新'));
    aboutBtnNodes.find((b) => b.textContent === '学习手册（Wiki）').onclick();
    aboutBtnNodes.find((b) => b.textContent === '我们的愿景').onclick();
    assert.deepEqual(aboutOpenedUrls, [
      'https://github.com/MatsuriMW/nautilus-spiral/wiki',
      'https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings#vision',
    ]);

    const introCard = aboutStack.children[0];
    assert.ok(findNodes(introCard, (n) => n.textContent === '开发者').length === 1);
    assert.ok(findNodes(introCard, (n) => n.textContent === '马自立').length === 1);
    assert.ok(findNodes(introCard, (n) => n.textContent === '用户群').length === 1);
    assert.ok(findNodes(introCard, (n) => n.hasClass?.('naut-about-guide-btn')).length === 1, 'guide button sits inside intro header');
    assert.ok(findNodes(aboutStack.children[2], (n) => n.hasClass?.('naut-about-link-btn')).length === 4, 'secondary repo/issue/roadmap/vision links use quiet link buttons');

    const expectedSocialUrls = [
      ['data-social', 'douyin', 'https://v.douyin.com/jZEnPKH5etA/'],
      ['data-social', 'xiaohongshu', 'https://www.xiaohongshu.com/user/profile/622da76b00000000100083ac'],
      ['data-community', 'douyin', 'https://v.douyin.com/group/730667959339'],
      ['data-community', 'xiaohongshu', 'https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings#community'],
      ['data-community', 'discord', 'https://discord.gg/hVPpAnChv7'],
    ];
    for (const [attrName, kind, expectedUrl] of expectedSocialUrls) {
      const btn = findNodes(introCard, (n) => n.tagName === 'BUTTON' && n.attrs?.[attrName] === kind)[0];
      assert.ok(btn, `missing ${attrName}=${kind} button`);
      assert.ok(btn.children.some((c) => c.tagName === 'SVG'), `${attrName}=${kind} button renders svg icon`);
      assert.ok(btn.children.some((c) => c.hasClass?.('naut-about-social-text')), `${attrName}=${kind} chip renders short text label`);
      aboutOpenedUrls.length = 0;
      btn.onclick();
      assert.deepEqual(aboutOpenedUrls, [expectedUrl]);
    }

    const worksCard = aboutStack.children[1];
    assert.ok(worksCard && findNodes(worksCard, (n) => n.textContent === '其他作品').length === 1, 'More Works is the second card in About');
    const expectedWorks = [
      ['agent-deck', 'obsidian', 'https://community.obsidian.md/plugins/agent-deck'],
      ['whiteboard-sidebar', 'github', 'https://github.com/MatsuriMW/whiteboard-sidebar'],
      ['notchpad', 'github', 'https://github.com/MatsuriMW/notchpad'],
      ['roam-backlinks', 'obsidian', 'https://community.obsidian.md/plugins/roam-backlinks'],
      ['logseq-style-tasks', 'obsidian', 'https://community.obsidian.md/plugins/logseq-style-tasks'],
      ['blog', 'blog', 'https://matsuri.site/'],
    ];
    const workBtns = findNodes(worksCard, (n) => n.hasClass?.('naut-about-work-item'));
    assert.equal(workBtns.length, expectedWorks.length, 'More Works renders all 6 works');
    expectedWorks.forEach(([id, src, url], idx) => {
      assert.equal(workBtns[idx].attrs?.['data-work'], id);
      const srcEl = findNodes(workBtns[idx], (n) => n.hasClass?.('naut-about-work-src'))[0];
      assert.equal(srcEl?.attrs?.['data-source'], src);
      aboutOpenedUrls.length = 0;
      workBtns[idx].onclick();
      assert.deepEqual(aboutOpenedUrls, [url]);
    });

    const qrWrap = findNodes(introCard, (n) => n.hasClass?.('naut-about-qr-wrap'))[0];
    assert.ok(qrWrap, 'Xiaohongshu community button is wrapped in .naut-about-qr-wrap');
    const qrPop = findNodes(qrWrap, (n) => n.hasClass?.('naut-about-qr-pop'))[0];
    assert.ok(qrPop, 'QR popover exists inside .naut-about-qr-wrap');
    const qrImg = findNodes(qrPop, (n) => n.tagName === 'IMG')[0];
    assert.ok(qrImg?.attrs?.src?.startsWith('data:image/png;base64,'), 'QR img embeds PNG data URL');
    assert.equal(qrImg?.attrs?.alt, '小红书用户群二维码');
    assert.ok(findNodes(qrPop, (n) => n.textContent === '扫码加入小红书群').length === 1);
    const tocMock = makeEl('nav');
    aboutTab.containerEl = makeEl('div');
    aboutTab.containerEl.scrollTop = 0;
    aboutTab.renderToc(tocMock, makeEl('div'), [], 0);
    assert.equal(tocMock.style.display, 'none', 'About page hides empty TOC bar');

    // Display page fuses 重要标记 directly under 重要 / 溢出 color and renders chip-tag controls
    const dispPlugin = {
      settings: { ...DEFAULTS, priorityMarkers: '[[important]], [[重要]], ⭐, ‼️', mainNudge: '15:00, 20:00' },
      saveData: async () => {},
      refresh: () => {},
      applyColors: () => {},
      refreshCapacity: () => {},
    };
    const dispTab = new SpiralSettings({}, dispPlugin);
    dispTab.display = () => {};
    const dispRoot = makeEl('div');
    dispTab.renderDisplay(dispRoot);

    const findByCls = (node, cls) => {
      const out = [];
      if (node.hasClass?.(cls)) out.push(node);
      for (const ch of node.children || []) out.push(...findByCls(ch, cls));
      return out;
    };
    const colorH3Idx = dispRoot.children.findIndex((c) => c.tagName === 'H3' && c.textContent.includes('颜色'));
    assert.ok(colorH3Idx >= 0);
    assert.equal(dispRoot.children[colorH3Idx + 1].tagName, 'P', 'colors description sits directly under 颜色 heading');
    const colorGroupEnd = dispRoot.children.findIndex((c, idx) => idx > colorH3Idx && c.tagName === 'H3');
    const colorSlice = dispRoot.children.slice(colorH3Idx + 2, colorGroupEnd);
    const prioColorIdx = colorSlice.findIndex((c) => c.children.some((n) => n.textContent === '重要 / 超出'));
    const markersIdx = colorSlice.findIndex((c) => c.children.some((n) => n.textContent === '重要标记'));
    assert.equal(markersIdx, prioColorIdx + 1, '重要标记 sits immediately after 重要 / 超出 color without a breaking <p>');

    const markerRow = colorSlice[markersIdx];
    assert.equal(markerRow.hasClass('naut-setting-chips'), true);
    assert.deepEqual(findByCls(markerRow, 'naut-chip-text').map((n) => n.textContent), ['[[important]]', '[[重要]]', '⭐', '‼️']);
    assert.equal(findByCls(markerRow, 'naut-chip-dot').length, 4, 'priority marker chips carry live color dots');

    const markerInput = findByCls(markerRow, 'naut-chips-input')[0];
    markerInput.value = '#urgent';
    markerInput.dispatch('keydown', { key: 'Enter' });
    assert.equal(dispPlugin.settings.priorityMarkers, '[[important]], [[重要]], ⭐, ‼️, #urgent');

    const firstRm = findByCls(markerRow, 'naut-chip-x')[0];
    firstRm.onclick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(dispPlugin.settings.priorityMarkers, '[[重要]], ⭐, ‼️, #urgent');

    const resetBtn = findByCls(markerRow, 'naut-chips-reset')[0];
    resetBtn.onclick({ preventDefault() {}, stopPropagation() {} });
    assert.equal(dispPlugin.settings.priorityMarkers, '⭐, ‼️');

    const themePreviews = findByCls(dispRoot, 'naut-theme-preview');
    assert.equal(themePreviews.length, 4, 'all 4 visual theme cards render miniature surface/arc previews');
    assert.equal(findByCls(dispRoot, 'naut-setting-sub').length >= 2, true, 'conditional sub-settings render inside indented .naut-setting-sub groups');
    assert.equal(findByCls(dispRoot, 'naut-disclosure-sum').length >= 1, true, 'advanced settings use shared .naut-disclosure-sum chevron');

    const nudgeRow = findNodes(dispRoot, (n) => n.hasClass?.('setting-item') && n.children.some((c) => n.hasClass?.('setting-item') && c.children?.some?.((t) => t.textContent === '主线提醒时刻')))[0]
      || findNodes(dispRoot, (n) => n.children?.some?.((c) => c.textContent === '主线提醒时刻'))[0];
    const nudgeBox = findByCls(nudgeRow, 'naut-chips-box')[0];
    const nudgeInput = findByCls(nudgeRow, 'naut-chips-input')[0];
    nudgeInput.value = '99:99';
    nudgeInput.dispatch('keydown', { key: 'Enter' });
    assert.equal(nudgeBox.hasClass('naut-bad-input'), true, 'mainNudge rejects invalid clock time');
    assert.equal(dispPlugin.settings.mainNudge, '15:00, 20:00');
    nudgeInput.value = '18.5';
    nudgeInput.dispatch('keydown', { key: 'Enter' });
    assert.equal(nudgeBox.hasClass('naut-bad-input'), false);
    assert.equal(dispPlugin.settings.mainNudge, '15:00, 20:00, 18:30');

    const expSettingRow = findNodes(dispRoot, (n) => n.hasClass?.('setting-item') && n.children.some((c) => c.textContent === '体验预设'))[0];
    assert.equal(expSettingRow?.hasClass('naut-setting-stack'), true, 'experience preset multi-button row stacks vertically');
    const collectDisplayTexts = (node) => [
      node.textContent || '',
      ...(node.children || []).flatMap(collectDisplayTexts),
    ].join('\n');
    const desktopDispText = collectDisplayTexts(dispRoot);
    assert.equal(desktopDispText.includes('小组件'), false, 'desktop Display settings omits removed Widgets section');
    assert.equal(desktopDispText.includes('外部客户端'), false, 'desktop Display settings omits removed External client bridge section');
    assert.equal(desktopDispText.includes('计划笔记'), false, 'desktop Display settings omits removed Plan note setting');

    // Dedicated "复盘与计时" tab sits after "显示与外观" and renders all 3 groups + interactive controls
    const createdSettings = [];
    class SpySetting extends FakeSetting {
      constructor(parent) { super(parent); createdSettings.push(this); }
    }
    const obRev = { ...obSettings, Setting: SpySetting };
    const ctxRev = { require: (id) => (id === 'obsidian' ? obRev : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
    vm.runInNewContext(code, ctxRev, { filename: source });
    const revCalls = [];
    let closedSetting = false;
    const revPlugin = {
      settings: { ...ctxRev.module.exports.core.DEFAULTS },
      saveData: async () => {},
      refresh: () => revCalls.push('refresh'),
      applyColors: () => {},
      refreshCapacity: () => {},
      openReviewView: (opts) => revCalls.push(['openReview', opts]),
      refreshReviewViews: () => revCalls.push('refreshReviewViews'),
      deckAiStore: () => null,
      journalDetect: () => ({ folder: '', format: 'YYYY-MM-DD', from: 'default' }),
      getJournalPolicy: () => ({ mode: 'auto', templateSource: 'obsidian' }),
      agentDeck: () => null,
    };
    const revTab = new ctxRev.module.exports.core.SpiralSettings({ setting: { close: () => { closedSetting = true; } }, vault: { getAbstractFileByPath: () => null } }, revPlugin);
    revTab.containerEl = makeEl('div');
    revTab.containerEl.scrollTop = 0;
    revTab.containerEl.querySelector = () => null;
    revTab.containerEl.querySelectorAll = () => [];
    revTab.display();
    const navEl = findByCls(revTab.containerEl, 'naut-settings-tabs')[0];
    assert.deepEqual(navEl.children.map((b) => b.textContent), ['作息与日记', '日历与提醒', '显示与外观', '复盘与计时', 'Agent 与活动', 'Pro', '关于']);
    {
      const proUrls = [];
      const proCopied = [];
      const proNotices = [];
      const proModalOpens = [];
      const offlineActivations = [];
      let guideOpened = 0;
      const obPro = {
        ...obSettings,
        Notice: function FakeProNotice(msg) { proNotices.push(msg); },
        Modal: class FakeModal {
          constructor(app) { this.app = app; this.contentEl = makeEl('div'); this.modalEl = makeEl('div'); }
          open() { proModalOpens.push(this); this.onOpen?.(); }
          close() { this.onClose?.(); }
        },
      };
      const ctxPro = { require: (id) => (id === 'obsidian' ? obPro : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
      vm.runInNewContext(code, ctxPro, { filename: source });
      const { SpiralSettings: ProTab, DEFAULTS: ProDefaults } = ctxPro.module.exports.core;
      const proPlugin = {
        settings: { ...ProDefaults },
        _proState: { key: '', grant: null },
        checkProScope: () => ({ mode: 'trial', trialStarted: true, trialDaysLeft: 12 }),
        proActivation: { read: async () => null, deviceId: async () => 'dev-1' },
        activateProLicense: async (raw) => { offlineActivations.push(raw); return { status: 'invalid' }; },
        host: {
          openExternalUrl: (u) => proUrls.push(u),
          writeClipboard: async (v) => { proCopied.push(v); return true; },
        },
        openWelcomeGuide: async () => { guideOpened += 1; },
      };
      const proTab = new ProTab({ setting: {} }, proPlugin);
      proTab.containerEl = makeEl('div');
      proTab.containerEl.scrollTop = 0;
      proTab.containerEl.querySelector = () => null;
      proTab.containerEl.querySelectorAll = () => [];
      proTab.page = 5;
      proTab.display();

      const proHeadings = [];
      const walkProH3 = (n) => {
        if (n.tagName === 'H3') proHeadings.push(n.textContent);
        for (const ch of n.children || []) walkProH3(ch);
      };
      walkProH3(proTab.containerEl);
      assert.deepEqual(proHeadings, ['当前状态与激活', '永久免费 vs Pro', 'Pro 功能图览', '早鸟买断与激活步骤', '常见问题']);

      const imgs = findNodes(proTab.containerEl, (n) => n.tagName === 'IMG').map((img) => img.attrs.src);
      const expectedGallery = [
        'guide-focus-now-25d.webp',
        'guide-focus-task-25d.webp',
        'guide-review-entry.webp',
        'guide-review-period.webp',
        'guide-review-overview.webp',
        'guide-spiral-25d.webp',
        'guide-overview-dial-25d.webp',
        'guide-overview-cycle-25d.webp',
        'guide-overview-stream-entry.webp',
        'guide-overview-stream-projects.webp',
        'guide-overview-stream-models.webp',
        'guide-overview-stream-agents.webp',
        'guide-overview-stream-energy.webp',
        'guide-overview-stream-ink.webp',
      ].map((f) => `https://matsuri.site/images/nautilus-spiral-guide/${f}`);
      for (const u of expectedGallery) {
        assert.ok(imgs.includes(u), `Pro tab renders gallery screenshot: ${u}`);
      }
      assert.ok(imgs.includes('https://matsuri.site/portfolio/assets/wechat-pay-48.png'), 'Pro tab renders WeChat Pay QR image');

      const allText = [];
      const collectText = (n) => {
        if (n.textContent) allText.push(n.textContent);
        for (const ch of n.children || []) collectText(ch);
      };
      collectText(proTab.containerEl);
      const joined = allText.join('\n');
      for (const expected of [
        '聚焦视图（此刻 1h · 单任务聚焦）',
        '主螺旋 2.5D 工作量立体视图',
        '长程纵览（7–400 天）',
        '六维螺旋复盘（日 / 周 / 月）',
        '一键 AI 日规划画像',
        '解锁插件版 + 后续 iOS 版',
        '我们重视付费用户的意见',
        '付款拿码',
        '打开激活入口',
        '邮箱验证绑定',
        '支持几台设备与几个库？',
        '换电脑或重装系统怎么恢复？',
        '日记或日程数据会上云吗？',
        '半年更新期后与退款政策？',
      ]) {
        assert.ok(joined.includes(expected), `Pro tab includes "${expected}"`);
      }

      const proBtns = findNodes(proTab.containerEl, (n) => n.tagName === 'BUTTON');
      assert.equal(proBtns.filter((b) => b.textContent === '前往官网购买页').length, 1, 'purchase page link is not duplicated across payment boxes');
      assert.equal(findByCls(proTab.containerEl, 'naut-pro-panel').length, 1, 'Pro tab wraps status & activation controls in unified .naut-pro-panel');
      const onlineCols = findByCls(proTab.containerEl, 'naut-pro-pay-online');
      const wechatCols = findByCls(proTab.containerEl, 'naut-pro-pay-wechat');
      const stepItems = findByCls(proTab.containerEl, 'naut-pro-step');
      assert.equal(onlineCols.length, 1, 'Pro tab renders dedicated online checkout column');
      assert.equal(wechatCols.length, 1, 'Pro tab renders dedicated WeChat QR column');
      assert.equal(stepItems.length, 3, 'Pro tab renders horizontal 3-step activation strip');
      const creemBtn = findNodes(onlineCols[0], (n) => n.tagName === 'BUTTON' && n.textContent === '在线直付 · $9 秒发码')[0];
      assert.ok(creemBtn, 'online column exposes single compact Creem primary CTA');
      creemBtn.onclick();
      assert.ok(proUrls.includes('https://www.creem.io/payment/prod_32sTauJcSojrghSoAxtBb6'), 'Pro tab primary CTA opens Creem checkout');
      const qrBtn = findByCls(wechatCols[0], 'naut-pro-qr-btn')[0];
      assert.ok(qrBtn, 'QR image is directly clickable to open full image');
      qrBtn.onclick();
      assert.ok(proUrls.includes('https://matsuri.site/portfolio/assets/wechat-pay-48.png'), 'clicking QR opens full image');
      const receiptBtn = proBtns.find((b) => b.textContent === '发账单截图');
      assert.ok(receiptBtn, 'WeChat QR column exposes quiet receipt link');
      receiptBtn.onclick();
      assert.ok(proUrls.some((u) => u.startsWith('mailto:klauschen2799@gmail.com')), 'receipt link opens mailto');
      proBtns.find((b) => b.textContent === '售前 / 发票咨询').onclick();
      proBtns.find((b) => b.textContent === '打开示例与使用指南').onclick();
      assert.equal(guideOpened, 1);
      await proBtns.find((b) => b.textContent === '复制邮箱').onclick();
      assert.deepEqual(proCopied, ['klauschen2799@gmail.com']);
      assert.ok(proNotices.some((m) => m.includes('klauschen2799@gmail.com')));
      proBtns.find((b) => b.textContent === '前往官网购买页').onclick();
      proBtns.find((b) => b.textContent === '加入用户群').onclick();
      proBtns.find((b) => b.textContent === '功能路线图').onclick();
      proBtns.find((b) => b.textContent === '退款政策').onclick();
      proBtns.find((b) => b.textContent === '服务条款').onclick();
      proBtns.find((b) => b.textContent === '隐私政策').onclick();
      assert.ok(proUrls.includes('https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings#pro'));
      assert.ok(proUrls.includes('https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings#community'));
      assert.ok(proUrls.includes('https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings#wishlist'));
      assert.ok(proUrls.includes('https://matsuri.site/legal/refund/'));
      assert.ok(proUrls.includes('https://matsuri.site/legal/terms/'));
      assert.ok(proUrls.includes('https://matsuri.site/legal/privacy/'));

      const keyTa = findNodes(proTab.containerEl, (n) => n.tagName === 'TEXTAREA')[0];
      const actBtn = proBtns.find((b) => b.textContent === '激活 License Key');
      keyTa.value = '';
      await actBtn.onclick();
      assert.equal(keyTa.hasClass('naut-bad-input'), true, 'empty key flags bad input');
      keyTa.value = 'NSPRO-invalid';
      await actBtn.onclick();
      assert.deepEqual(offlineActivations, ['NSPRO-invalid']);
      assert.equal(keyTa.hasClass('naut-bad-input'), true, 'invalid NSPRO key flags bad input');
      keyTa.value = 'NSR-' + 'A'.repeat(43);
      await actBtn.onclick();
      assert.equal(proModalOpens.length, 1, 'NSR code opens OnlineProModal');
      assert.equal(proModalOpens[0].code, 'NSR-' + 'A'.repeat(43));
    }
    revTab.page = 2;
    revTab.display();
    assert.equal(findByCls(revTab.containerEl, 'setting-item-name').some((n) => n.textContent === '当日复盘'), false, 'day review moved out of Display tab');

    createdSettings.length = 0;
    revTab.page = 3;
    revTab.display();
    const revHeadingTexts = [];
    const walkHeadings = (n) => {
      if (n.tagName === 'H3') revHeadingTexts.push(n.textContent);
      for (const ch of n.children || []) walkHeadings(ch);
    };
    walkHeadings(revTab.containerEl);
    assert.deepEqual(revHeadingTexts, ['侧栏与计时', '完整复盘视图', '偏差归因与 AI 复盘']);

    const openBtn = createdSettings.find((x) => x.name === '完整螺旋复盘')?.buttons?.[0];
    assert.ok(openBtn);
    openBtn.cb();
    assert.equal(closedSetting, true);
    assert.deepEqual(JSON.parse(JSON.stringify(revCalls.find((x) => Array.isArray(x)))), ['openReview', { offset: 0 }]);

    const modeDropdown = createdSettings.find((x) => x.name === '完整复盘默认打开周期')?.dropdowns?.[0];
    assert.ok(modeDropdown);
    assert.equal(modeDropdown.val, '30d', 'default full-review period dropdown starts on 30d');
    await modeDropdown.cb('month');
    assert.equal(revPlugin.settings.reviewDefaultMode, 'month');
    assert.equal(revPlugin.settings.reviewDefaultModeUserSet, true);

    const trendToggle = createdSettings.find((x) => x.name === '显示近 8 周预估准确度趋势')?.toggles?.[0];
    assert.ok(trendToggle);
    await trendToggle.cb(false);
    assert.equal(revPlugin.settings.reviewShowTrend, false);
    assert.ok(revCalls.includes('refreshReviewViews'));

    const customReasonRow = createdSettings.find((x) => x.name === '自定义偏差原因标签');
    const crInput = findByCls(customReasonRow.el, 'naut-chips-input')[0];
    crInput.value = '需求变更';
    crInput.dispatch('keydown', { key: 'Enter' });
    await Promise.resolve();
    assert.equal(revPlugin.settings.reviewCustomReasons, '需求变更');

    const promptRow = createdSettings.find((x) => x.name === 'AI 复盘提示词模板');
    assert.equal(promptRow.el.hasClass('naut-setting-stack'), true, 'AI review prompt row stacks vertically');
    const promptTa = promptRow.textAreas[0];
    const promptReset = promptRow.extraButtons[0];
    await promptTa.cb('自定义复盘指令');
    assert.equal(revPlugin.settings.reviewAiPrompt, '自定义复盘指令');
    await promptReset.cb();
    assert.equal(revPlugin.settings.reviewAiPrompt, '');
    assert.equal(promptTa.inputEl.value, '');

    const plannerRow = createdSettings.find((x) => x.name === 'AI 日工作规划提示词 & 本地 Agent Skill');
    assert.ok(plannerRow, 'AI planner prompt row renders');
    assert.equal(plannerRow.el.hasClass('naut-setting-stack'), true, 'AI planner multi-button row stacks vertically');
    assert.deepEqual(plannerRow.buttons.map((b) => b.text), ['复制今日规划提示词', '复制 Agent Skill', '查看使用文档']);

    // Extracted Schedule (Tab 0) and Calendars (Tab 1) sections & addValidatedTextSetting
    revPlugin.host = { isMacDesktop: () => false, capabilities: { localAudioFile: false } };
    revPlugin.gcal = { connected: () => false };
    revPlugin.cal = { cache: { clear() {} } };
    revPlugin.secret = () => '';
    revTab.app.workspace = { trigger() {} };
    revPlugin.app = revTab.app;
    createdSettings.length = 0;
    revTab.page = 0;
    revTab.display();
    const startRow = createdSettings.find((x) => x.name === '一天从几点开始');
    const presetSettingRow = createdSettings.find((x) => x.name === '作息预设');
    assert.equal(presetSettingRow?.el.hasClass('naut-setting-stack'), true, 'schedule preset multi-button row stacks vertically');
    const autoPauseH3 = findNodes(revTab.containerEl, (n) => n.tagName === 'H3').map((n) => n.textContent);
    assert.ok(autoPauseH3.includes('防忘关计时守护（仅今日）'), 'Schedule tab uses updated stale DOING guard heading');
    assert.equal(createdSettings.find((x) => x.name === '同时进行中上限（DOING）'), undefined, 'doingLimit setting is removed');
    const staleHoursRow = createdSettings.find((x) => x.name === '疑似忘关提醒阈值（小时）');
    assert.equal(staleHoursRow?.texts[0].inputEl.hasClass('naut-num-input'), true, 'staleHours uses compact numeric input class');
    assert.equal(staleHoursRow?.texts[0].inputEl.attrs.inputmode, 'decimal');
    assert.equal(findByCls(revTab.containerEl, 'naut-setting-sub').length >= 2, true, 'Schedule tab indents conditional sub-settings');
    assert.equal(startRow?.texts[0].inputEl.hasClass('naut-num-input'), true, 'dayStart uses compact numeric input class');
    assert.equal(startRow?.texts[0].inputEl.attrs.inputmode, 'decimal');
    assert.ok(startRow && startRow.texts.length === 1, 'Schedule section renders dayStart validated input');
    await startRow.texts[0].cb('not-a-time');
    assert.equal(startRow.texts[0].inputEl.hasClass('naut-bad-input'), true, 'addValidatedTextSetting flags invalid input');
    startRow.texts[0].inputEl.dispatch('blur');
    assert.equal(startRow.texts[0].inputEl.hasClass('naut-bad-input'), false, 'blur clears error class');
    assert.equal(startRow.texts[0].inputEl.value, String(revPlugin.settings.dayStart), 'blur restores formatted setting value');

    // Additional schedule boundary checks: dayStart=0 valid, dayStart>=dayEnd invalid, dayEnd=36 valid, dayCutoff 24:00 invalid / 23:59 valid
    await startRow.texts[0].cb('0');
    assert.equal(startRow.texts[0].inputEl.hasClass('naut-bad-input'), false);
    assert.equal(revPlugin.settings.dayStart, 0, 'dayStart=0 accepted');
    await startRow.texts[0].cb('25');
    assert.equal(startRow.texts[0].inputEl.hasClass('naut-bad-input'), true, 'dayStart >= dayEnd rejected');

    const endRow = createdSettings.find((x) => x.name === '一天到几点结束');
    assert.equal(endRow?.texts[0].inputEl.hasClass('naut-num-input'), true, 'dayEnd uses compact numeric input class');
    assert.equal(endRow?.texts[0].inputEl.attrs.inputmode, 'decimal');
    await endRow.texts[0].cb('36');
    assert.equal(endRow.texts[0].inputEl.hasClass('naut-bad-input'), false);
    assert.equal(revPlugin.settings.dayEnd, 36, 'dayEnd=36 accepted');

    const cutoffRow = createdSettings.find((x) => x.name === '日记日期分界');
    assert.equal(cutoffRow?.texts[0].inputEl.hasClass('naut-num-input'), true, 'dayCutoff uses compact numeric input class');
    assert.equal(cutoffRow?.texts[0].inputEl.attrs.inputmode, 'decimal');
    await cutoffRow.texts[0].cb('24:00');
    assert.equal(cutoffRow.texts[0].inputEl.hasClass('naut-bad-input'), true, 'dayCutoff 24:00 rejected');
    await cutoffRow.texts[0].cb('23:59');
    assert.equal(cutoffRow.texts[0].inputEl.hasClass('naut-bad-input'), false);
    assert.equal(Math.round(revPlugin.settings.dayCutoff * 60), 23 * 60 + 59, 'dayCutoff 23:59 accepted');

    createdSettings.length = 0;
    revTab.page = 1;
    revTab.display();
    assert.ok(createdSettings.some((x) => x.name === '读 Google 日历'), 'Calendars section renders extracted controls');
    const googleRow = createdSettings.find((x) => x.name === '读 Google 日历');
    assert.ok(String(googleRow.desc).includes('1.11.5'), 'a host without encrypted secret storage gets the upgrade prompt');
    assert.equal(googleRow.toggles.length, 0, 'no Google Calendar toggle is offered on such a host');
    const icalRow = createdSettings.find((x) => x.name === '读 iCal 订阅');
    assert.ok(icalRow, 'iCal subscription row renders');
    assert.ok(String(icalRow.desc).includes('1.11.5'), 'iCal row explains the encrypted-storage requirement too');
    assert.equal(icalRow.toggles.length, 0, 'no iCal toggle on a host without encrypted secret storage');
    assert.ok(createdSettings.some((x) => x.name === 'Discord Webhook 提醒'), 'Calendars section renders advanced Discord webhook option');

    // Update checker runtime lifecycle (throttle, manual check, prompt, unloaded guard, command)
    const notices = [];
    const openedUrls = [];
    const origFetch = global.fetch;
    global.fetch = async () => ({
      ok: true,
      json: async () => ({
        tag_name: 'v2.8.0',
        html_url: 'https://github.com/MatsuriMW/nautilus-spiral/releases/tag/v2.8.0',
        body: 'Release notes',
      }),
    });
    try {
      class NoticeMock {
        constructor(msg, ms) { this.msg = msg; this.ms = ms; notices.push(this); }
        hide() { this.hidden = true; }
      }
      const obUpdate = {
        ...obSettings,
        Notice: NoticeMock,
        requestUrl: async () => ({
          json: {
            tag_name: 'v2.8.0',
            html_url: 'https://github.com/MatsuriMW/nautilus-spiral/releases/tag/v2.8.0',
            body: 'Release notes',
          },
        }),
      };
      const ctxU = { require: (id) => (id === 'obsidian' ? obUpdate : require(id)), module: { exports: {} }, console, process, Buffer, Date, setTimeout, clearTimeout };
      vm.runInNewContext(code, ctxU, { filename: source });
      const PU = ctxU.module.exports;
      const up = Object.create(PU.prototype);
      up.manifest = { id: 'nautilus-spiral', version: '2.7.0' };
      up.settings = { ...PU.core.DEFAULTS, updateCheck: true, updateCheckLastAt: 0, updateSkippedVersion: '' };
      up.app = { isDesktopHost: false, setting: { open() {}, openTabById() {} } };
      up._host = { openExternalUrl: (u) => openedUrls.push(u), platform: () => 'darwin', capabilities: { desktop: true, homedir: '/Users/secret' }, writeClipboard: async () => true };
      up.saveData = async () => {};
      up.promptUpdate = (info) => { notices.push({ prompted: info.latestVersion }); };

      // Auto check runs when stale, updates timestamp, and prompts on newer version
      const autoRes = await up.checkForUpdates({ manual: false });
      assert.equal(autoRes.latestVersion, '2.8.0');
      assert.ok(up.settings.updateCheckLastAt > 0);
      assert.equal(notices.some((n) => n.prompted === '2.8.0'), true);

      // Throttled auto check skips within 24h
      notices.length = 0;
      const throttled = await up.checkForUpdates({ manual: false });
      assert.equal(throttled, null);
      assert.equal(notices.length, 0);

      // Manual check when already latest shows up-to-date Notice
      up.manifest.version = '2.8.0';
      const upToDate = await up.checkForUpdates({ manual: true });
      assert.equal(upToDate.hasUpdate, false);
      assert.ok(notices.some((n) => String(n.msg).includes('已是最新版本')));

      // Command list includes check-update
      assert.equal(up.actions().some((a) => a.id === 'check-update'), true);

      // _unloaded prevents check
      up._unloaded = true;
      assert.equal(await up.checkForUpdates({ manual: true }), null);
    } finally {
      global.fetch = origFetch;
    }

    // iCal subscriptions on a host WITH encrypted SecretStorage: paste → save → keychain only, clear, reject invalid
    {
      const collected = [];
      class SpySecure extends FakeSetting { constructor(parent) { super(parent); collected.push(this); } }
      const notices = [];
      const obSecure = {
        ...obSettings,
        apiVersion: '1.12.2',
        Setting: SpySecure,
        Notice: function FakeNotice(msg) { notices.push(msg); this.hide = () => {}; },
      };
      const ctxSecure = { require: (id) => (id === 'obsidian' ? obSecure : require(id)), module: { exports: {} }, console, process, Buffer, Date, URL, URLSearchParams, setTimeout, clearTimeout };
      vm.runInNewContext(code, ctxSecure, { filename: source });
      const { SpiralSettings: SecureTab, DEFAULTS: SecureDefaults } = ctxSecure.module.exports.core;
      const proto = ctxSecure.module.exports.prototype;
      const secretMap = new Map();
      const plugin = {
        settings: { ...SecureDefaults, icalCal: true },
        app: {
          secretStorage: {
            getSecret: (k) => secretMap.get(k) || '',
            setSecret: (k, v) => secretMap.set(k, v),
            deleteSecret: (k) => secretMap.delete(k),
          },
        },
        secret(id, value) { return proto.secret.call(this, id, value); },
        ical: { unsupported: 0, reset() { plugin._reset = true; } },
        cal: { resetCache() { plugin._resetDays = true; } },
        saveData: async () => {},
        refresh: () => {},
      };
      const tab = new SecureTab({}, plugin);
      tab.display = () => {};
      const render = () => { collected.length = 0; tab.renderCalendars(makeEl('div')); };
      const rowOf = (name) => collected.find((s) => s.name === name);
      const feedUrl = 'https://calendar.google.com/calendar/ical/x/private-y/basic.ics';

      render();
      const addressRow = rowOf('日历地址');
      assert.ok(addressRow, 'iCal address row renders once the toggle is on');
      assert.equal(addressRow.el.hasClass('naut-setting-stack'), true, 'iCal address textarea row stacks vertically');
      assert.equal(addressRow.desc, '还没有地址。粘一个私密 iCal 地址，再点「保存地址」');

      addressRow.textAreas[0].inputEl.value = feedUrl;
      await addressRow.buttons.find((b) => b.text === '保存地址').cb();
      assert.equal(plugin.secret('ical-urls'), feedUrl, 'save writes the pasted address');
      assert.equal(secretMap.get('nautilus-spiral-ical-urls'), feedUrl, 'address lives in SecretStorage');
      assert.equal(plugin.settings.icalCal, true, 'saving addresses also turns the toggle on');
      assert.equal(plugin._reset, true, 'feed cache is reset so the new address is used immediately');
      assert.equal(plugin._resetDays, true, 'cached dates are invalidated when subscriptions change');
      assert.equal(plugin.settings.secrets, undefined, 'no plaintext bag is created in data.json');

      render();
      const savedRow = rowOf('日历地址');
      assert.ok(String(savedRow.desc).includes('已保存 1 个地址'), 'settings report the saved count');
      assert.ok(!String(savedRow.desc).includes('private-y'), 'the secret address is never echoed back');

      await savedRow.buttons.find((b) => b.text === '清除地址').cb();
      assert.equal(plugin.secret('ical-urls'), '', 'clear removes the address from SecretStorage');
      assert.equal(plugin.settings.icalCal, false, 'clear also turns the toggle off');

      plugin.settings.icalCal = true;
      render();
      const invalidRow = rowOf('日历地址');
      invalidRow.textAreas[0].inputEl.value = 'http://insecure.example.com/a.ics';
      await invalidRow.buttons.find((b) => b.text === '保存地址').cb();
      assert.ok(notices.some((m) => m.includes('https')), 'non-https input is rejected with a notice');
      assert.equal(plugin.secret('ical-urls'), '', 'rejected input writes nothing');
      assert.equal(plugin.settings.icalCal, true, 'rejected input leaves the toggle untouched');
    }
  }

  // 8. Cross-platform runtime helpers (Windows/Linux/macOS paths) & clientBridge snapshot isolation
  {
    const { aiProject, pathBase, isAbsPath, quoteShellPath, appCacheDir, appDataDir } = C;
    assert.equal(aiProject('C:\\Users\\alice\\repo'), 'repo');
    assert.equal(aiProject('C:\\Users\\alice\\WorkBuddy\\2026-11-28'), 'WorkBuddy');
    assert.equal(aiProject('C:\\work\\proj\\.claude\\worktrees\\feat'), 'proj');
    assert.equal(pathBase('C:\\a\\b\\file.ts'), 'file.ts');
    assert.equal(isAbsPath('C:\\a\\b'), true);
    assert.equal(isAbsPath('\\\\server\\share\\file'), true);
    assert.equal(isAbsPath('relative/path'), false);

    const origPlat = process.platform;
    const origEnv = { ...process.env };
    try {
      Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
      process.env.LOCALAPPDATA = 'C:\\Users\\alice\\AppData\\Local';
      process.env.APPDATA = 'C:\\Users\\alice\\AppData\\Roaming';
      assert.ok(appCacheDir().includes('nautilus-spiral'));
      assert.ok(appDataDir().includes('Nautilus Spiral'));
      assert.equal(quoteShellPath('C:\\Users\\a b\\proj'), '"C:\\Users\\a b\\proj"');

      Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
      process.env.XDG_CACHE_HOME = '/tmp/xdg-cache';
      process.env.XDG_DATA_HOME = '/tmp/xdg-data';
      assert.equal(appCacheDir().replace(/\\/g, '/'), '/tmp/xdg-cache/nautilus-spiral');
      assert.equal(appDataDir().replace(/\\/g, '/'), '/tmp/xdg-data/nautilus-spiral');
    } finally {
      Object.defineProperty(process, 'platform', { value: origPlat, configurable: true });
      process.env = origEnv;
    }

    // buildClientSnapshot: includeLive=false omits volatile generatedAt/capacity;
    // includeLive=true provides schemaVersion + live capacity
    const { Plugin: P, TFile } = loadPluginHarness({ lang: 'zh' });
    const app = makeFakeApp({ TFile, initialFiles: { '日记/2026-11-28.md': '- DOING 14:00 [#A] 交付核心层 1h\n- TODO 补单测 20m\n' } });
    const pSnap = new P();
    pSnap.app = app;
    pSnap.settings = { ...C.DEFAULTS, folder: '日记', format: 'YYYY-MM-DD' };
    pSnap.todoScan = async () => [['日记/2026-11-28.md', { mtime: 1, tasks: [{ label: '补单测', line: 1 }] }]];
    pSnap.readLiveContent = async (f) => app.vault.read(f);
    const stableSnap = await pSnap.buildClientSnapshot({ includeLive: false });
    assert.equal(stableSnap.schemaVersion, 1);
    assert.equal(stableSnap.main.total, 1, 'snapshot computes mainline without requiring mainTick warmup');
    assert.equal('generatedAt' in stableSnap, false, 'non-live snapshot omits volatile generatedAt');
    assert.equal('capacity' in stableSnap, false, 'non-live snapshot omits volatile capacity');
    assert.equal('planPath' in stableSnap, false, 'snapshot omits removed planPath');
    assert.equal('plan' in stableSnap, false, 'snapshot omits removed plan');
    assert.equal(stableSnap.doing.length, 1);
    const liveSnap = await pSnap.buildClientSnapshot({ includeLive: true });
    assert.equal(liveSnap.schemaVersion, 1);
    assert.equal(typeof liveSnap.generatedAt, 'number');
    assert.equal(typeof liveSnap.capacity.available, 'number');

    // applyClientCommand() ignores commands bound to a different vault
    const foreignRes = await pSnap.applyClientCommand({ vault: 'OtherVault', kind: 'main', text: '交付核心层', done: true, day: liveSnap.today });
    assert.equal(foreignRes, false, 'applyClientCommand ignores commands from another vault');
    assert.ok((await app.vault.read(app._files.get('日记/2026-11-28.md').file)).includes('DOING 14:00 [#A] 交付核心层'), 'foreign vault command leaves task untouched');
  }

  // 9. Default late-night schedule & Day-3 left Spiral panel check-in
  {
    assert.equal(C.DEFAULT_SCHEDULE.id, 'late');
    assert.equal(C.calendarDayDiffYmd('2026-12-01', '2026-12-01'), 0);
    assert.equal(C.calendarDayDiffYmd('2026-12-01', '2026-12-02'), 1);
    assert.equal(C.calendarDayDiffYmd('2026-12-01', '2026-12-03'), 2);
    assert.equal(C.isDefaultLateSchedule(C.DEFAULTS), true);
    assert.equal(C.isDefaultLateSchedule({ ...C.DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 }), false);
    assert.equal(C.shouldActivateScheduleCheckin({ ...C.DEFAULTS, scheduleCheckin: { firstDay: '2026-12-01', shown: false, dismissed: false } }, '2026-12-02'), false);
    assert.equal(C.shouldActivateScheduleCheckin({ ...C.DEFAULTS, scheduleCheckin: { firstDay: '2026-12-01', shown: false, dismissed: false } }, '2026-12-03'), true);
    assert.equal(C.shouldActivateScheduleCheckin({ ...C.DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0, scheduleCheckin: { firstDay: '2026-12-01', shown: false, dismissed: false } }, '2026-12-03'), false);
    assert.equal(C.shouldActivateScheduleCheckin({ ...C.DEFAULTS, scheduleCheckin: { firstDay: '2026-12-01', shown: false, dismissed: true } }, '2026-12-03'), false);

    assert.ok(mdZh.includes('08:00–次日04:00') && mdZh.includes('更多选项'), 'ZH welcome guide reflects default late-night schedule & More options menu');
    assert.ok(mdEn.includes('08:00–+1 04:00') && mdEn.includes('More options'), 'EN welcome guide reflects default late-night schedule & More options menu');

    const findByCls = (node, cls) => {
      const out = [];
      const walk = (n) => {
        if (!n) return;
        if (n.hasClass?.(cls)) out.push(n);
        for (const c of n.children || []) walk(c);
      };
      walk(node);
      return out;
    };

    for (const lang of ['zh', 'en']) {
      let curDay = '2026-12-01';
      const menuCalls = [];
      const { Plugin: P, core: C2, OB } = loadBuiltBundle(source, {
        lang,
        defaultDate: new Date(2026, 11, 1, 15, 0, 0),
        obOverrides: {
          Plugin: class Plugin {
            constructor() {
              this.manifest = { id: 'nautilus-spiral', version: '2.13.4', dir: '.obsidian/plugins/nautilus-spiral' };
              this.commands = [];
            }
            addCommand(cmd) { this.commands.push(cmd); return cmd; }
            registerView() {}
            registerMarkdownCodeBlockProcessor() {}
            addRibbonIcon() {}
            registerInterval() {}
            registerObsidianProtocolHandler() {}
            addSettingTab() {}
            registerEvent(ev) { return ev; }
            registerEditorExtension() {}
            registerMarkdownPostProcessor() {}
            register() {}
            async loadData() { return null; }
            async saveData() {}
          },
        },
        extraGlobals: {
          window: {
            document: { body: { style: { setProperty() {}, removeProperty() {} }, querySelectorAll: () => [] } },
            MutationObserver: class { observe() {} disconnect() {} },
            setTimeout: () => 1,
            clearTimeout: () => {},
            setInterval: () => 1,
            clearInterval: () => {},
          },
          document: { body: { style: { setProperty() {}, removeProperty() {} }, querySelectorAll: () => [] } },
        },
      });
      const p = new P();
      const leftSplit = { collapsed: false, expand() {} };
      const app = makeFakeApp({ TFile: OB.TFile });
      app.workspace.leftSplit = leftSplit;
      app.workspace.trigger = () => {};
      p.app = app;
      p.settings = { ...C2.DEFAULTS, scheduleCheckin: { firstDay: '', shown: false, dismissed: false } };
      p.today = () => makeMoment(curDay, 'YYYY-MM-DD');
      p.saveSoon = () => {};
      p.saveData = async () => {};
      p.refresh = () => {};
      p.refreshCapacity = () => {};

      const containerEl = makeMockEl('div');
      containerEl.createDiv();
      const rootEl = containerEl.createDiv();
      const pointerHandlers = [];
      containerEl.addEventListener = (type, fn) => { if (type === 'pointerdown') pointerHandlers.push(fn); };
      containerEl.removeEventListener = () => {};

      const leftLeaf = {
        getRoot: () => leftSplit,
        view: null,
      };
      const fakeView = new C2.SpiralView(leftLeaf, p);
      fakeView.app = app;
      fakeView.leaf = leftLeaf;
      fakeView.containerEl = containerEl;
      p.aiUsage = async () => null;
      fakeView.openScheduleMenu = (e, d, dk, anchorEl) => {
        menuCalls.push({ d, dk, anchorEl, wasDismissed: p.settings.scheduleCheckin.dismissed });
      };
      leftLeaf.view = fakeView;
      p.views = () => [fakeView];
      app.workspace.getLeavesOfType = () => [leftLeaf];

      await fakeView.onOpen();
      assert.equal(pointerHandlers.length, 1, `${lang}: SpiralView binds pointerdown check-in listener`);
      p._layoutReady = true;
      p.onSpiralPanelVisit(leftLeaf); // Day 1: records firstDay, does NOT show card
      assert.equal(p.settings.scheduleCheckin.firstDay, '2026-12-01');
      assert.equal(p.settings.scheduleCheckin.shown, false);
      assert.equal(findByCls(rootEl, 'naut-schedule-checkin').length, 0);

      // Day 2: still must not show
      curDay = '2026-12-02';
      p.onSpiralPanelVisit(leftLeaf);
      assert.equal(p.settings.scheduleCheckin.shown, false);

      // Day 3: background activate(false, true) must NOT trigger check-in
      curDay = '2026-12-03';
      await p.activate(false, true);
      assert.equal(p.settings.scheduleCheckin.shown, false, `${lang}: background activate(false) must not show check-in`);

      // Day 3: non-left Spiral leaf must NOT trigger check-in
      const rightLeaf = { getRoot: () => app.workspace.rootSplit, view: { getViewType: () => 'nautilus-spiral' } };
      assert.equal(p.onSpiralPanelVisit(rightLeaf), false);
      assert.equal(p.settings.scheduleCheckin.shown, false);

      // Day 3: user actively clicks / opens left Spiral panel
      await p.activate(true, true);
      assert.equal(p.settings.scheduleCheckin.shown, true, `${lang}: active visit on Day 3 activates check-in`);
      const cards = findByCls(rootEl, 'naut-schedule-checkin');
      assert.equal(cards.length, 1, `${lang}: check-in card renders below header`);
      const moreBtns = findByCls(rootEl, 'naut-more-btn');
      assert.equal(moreBtns[0].hasClass('is-hint'), true, `${lang}: More options button receives hint highlight`);

      const bodyText = findByCls(cards[0], 'naut-schedule-checkin-body')[0].text;
      if (lang === 'zh') {
        assert.ok(bodyText.includes('晚睡') && bodyText.includes('08:00–次日04:00') && bodyText.includes('更多选项') && bodyText.includes('自定义作息'));
      } else {
        assert.ok(bodyText.includes('Late night') && bodyText.includes('08:00–+1 04:00') && bodyText.includes('More options') && bodyText.includes('Custom schedule'));
      }

      // Clicking primary CTA opens schedule menu anchored to More button BEFORE dismissing
      const actionWrap = findByCls(cards[0], 'naut-schedule-checkin-actions')[0];
      const adjustBtn = actionWrap.children[0];
      adjustBtn.onclick({});
      assert.equal(menuCalls.length, 1);
      assert.equal(menuCalls[0].anchorEl, moreBtns[0], `${lang}: schedule menu anchors to More options button`);
      assert.equal(menuCalls[0].wasDismissed, false, `${lang}: openScheduleMenu runs before dismissing/removing anchor`);
      assert.equal(moreBtns[0].hasClass('is-hint'), false, `${lang}: hint cleared after CTA`);
      assert.equal(p.settings.scheduleCheckin.dismissed, true, `${lang}: check-in marked dismissed after CTA`);

      // Pointerdown on left SpiralView also triggers check-in on Day 3
      p.settings.scheduleCheckin = { firstDay: '2026-12-01', shown: false, dismissed: false };
      pointerHandlers[0]();
      assert.equal(p.settings.scheduleCheckin.shown, true, `${lang}: pointerdown inside left SpiralView activates check-in on Day 3`);

      // Test "Keep current" & applySchedule dismissal paths on a fresh Day 3 session
      await fakeView.render({ force: true });
      const keepCard = findByCls(rootEl, 'naut-schedule-checkin')[0];
      assert.ok(keepCard);
      findByCls(keepCard, 'naut-schedule-checkin-actions')[0].children[1].onclick({});
      await new Promise((r) => setImmediate(r));
      assert.equal(p.settings.scheduleCheckin.dismissed, true);
      assert.equal(findByCls(rootEl, 'naut-schedule-checkin').length, 0, `${lang}: card removed on dismiss`);

      // applySchedule also permanently dismisses check-in before Day 3
      p.settings.scheduleCheckin = { firstDay: '2026-12-01', shown: false, dismissed: false };
      await p.applySchedule({ dayStart: 7, dayEnd: 24, dayCutoff: 0 });
      assert.equal(p.settings.scheduleCheckin.dismissed, true);
      assert.equal(p.onSpiralPanelVisit(leftLeaf), false);
    }
  }

  // Theme cards wrap cleanly without colliding with the checkmark, and chip input suppresses inner focus rings
  {
    const settingsCss = fs.readFileSync(path.join(__dirname, '..', 'src', 'styles', 'views', 'settings.css'), 'utf8');
    const cardBlock = settingsCss.match(/button\.naut-theme-card\s*\{([^}]*)\}/)?.[1] || '';
    assert.ok(cardBlock.includes('white-space: normal'), 'theme card overrides Obsidian button nowrap');
    assert.ok(cardBlock.includes('overflow: hidden'), 'theme card clips unexpected overflow');
    const metaBlock = settingsCss.match(/\.naut-theme-meta\s*\{([^}]*)\}/)?.[1] || '';
    assert.ok(metaBlock.includes('flex: 1 1 auto'), 'theme meta shrinks and grows within card');
    assert.ok(metaBlock.includes('min-width: 0'), 'theme meta allows text wrapping inside flex row');
    assert.ok(settingsCss.includes('.naut-chips-input:focus-visible'), 'chip input resets :focus-visible');
    const chipFocusBlock = settingsCss.match(/\.naut-chips-input:active\s*\{([^}]*)\}/)?.[1] || '';
    assert.ok(chipFocusBlock.includes('outline: none') && chipFocusBlock.includes('box-shadow: none'), 'chip input suppresses inner focus ring');
  }

  console.log('PASS welcome-guide: version rules, bilingual content, code-block safety, upgrade & fresh-install triggers, manual reopen, and clean public defaults');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
