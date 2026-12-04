const assert = require('node:assert/strict');
const fs = require('node:fs');
const { DEFAULT_SOURCE, loadBuiltBundle, makeMoment, makeMockEl } = require('./helpers.cjs');

const source = DEFAULT_SOURCE;
const { Plugin, core: C, OB, ctx } = loadBuiltBundle(source, { lang: 'zh' });
const { DEFAULTS } = C;

(async () => {
  // 1. AI 数据源收口：复用 Agent Deck 21+ Agent，跳过螺旋自身 scanAi()；无 Agent Deck 时回退内置库
  let scanCalled = 0;
  const deckPlugin = {
    spiralUsageSnapshot: (fmt) => ({
      source: 'agent-deck',
      agents: {
        claude: { id: 'claude', name: 'Claude Code', short: 'Claude', color: '#a86f58' },
        hermes: { id: 'hermes', name: 'Hermes Agent', short: 'Hermes', color: '#b57536' },
        cursor: { id: 'cursor', name: 'Cursor', short: 'Cursor', color: '#10b981' },
      },
      enabledAgents: ['claude', 'hermes', 'cursor'],
      days: {
        '2026_11_27': {
          wall: 60, agent: 90, out: 3000, fresh: 1000, cached: 500, calls: 6, prompts: 4,
          segs: [[600, 660]],
          by: {
            claude: { wall: 30, agent: 30, out: 1000, segs: [[600, 630]] },
            hermes: { wall: 30, agent: 30, out: 1200, segs: [[610, 640]] },
            cursor: { wall: 30, agent: 30, out: 800, segs: [[630, 660]] },
          },
          proj: { demo: { min: 90, out: 3000, agents: { claude: 30, hermes: 30, cursor: 30 } } },
          models: { 'claude-opus': 1000, 'hermes-pro': 1200 },
          list: [
            { sid: 'h1', agent: 'hermes', dir: 'demo', min: 30, out: 1200, segs: [[610, 640]] },
            { sid: 'c1', agent: 'cursor', dir: 'demo', min: 30, out: 800, segs: [[630, 660]] },
          ],
        },
      },
    }),
  };
  const p = Object.create(Plugin.prototype);
  p.settings = { ...DEFAULTS, format: 'YYYY_MM_DD' };
  p.app = { plugins: { plugins: { 'agent-deck': deckPlugin } }, vault: { adapter: { read: async () => '{}' } } };
  p._ai = { scan: async () => { scanCalled++; } };

  const store = await p.aiUsage({ skipScan: false });
  assert.equal(store._fromDeck, true, '存在 Agent Deck 时 aiUsage 直接返回其数据源');
  await p.scanAi();
  assert.equal(scanCalled, 0, '存在 Agent Deck 时 scanAi 自动跳过不重复扫盘');
  const picked = C.aiPick(store.days['2026_11_27'], p.settings);
  assert.deepEqual([...C.dayAgentKeys(picked)], ['claude', 'cursor', 'hermes'], '保留全部 21+ Agent 分桶不被 aiPick 裁掉');
  assert.equal(C.aiAgentName('hermes', p._deckAgentCatalog), 'Hermes');
  assert.equal(C.aiAgentColor('cursor', p._deckAgentCatalog), '#10b981');

  // 无 Agent Deck 时安全回退
  p.app = { plugins: { plugins: {} }, vault: { adapter: { read: async () => JSON.stringify({ days: { '2026_11_27': { wall: 20, segs: [[600, 620]], by: { claude: { wall: 20, segs: [[600, 620]] } } } } }) } } };
  const fallbackStore = await p.aiUsage({ skipScan: true });
  assert.equal(fallbackStore.days['2026_11_27'].wall, 20, '无 Agent Deck 时正常回退内置 aiStore');
  console.log('PASS 1. AI 数据源收口（Agent Deck 统一数据源 / 跳过扫盘 / 21+ Agent / 独立回退）验证通过');

  // 2. 人机用时拆分（番茄钟手工 ⏱ + Agent Deck ⏱ + 🤖 子块上卷）
  const splitMd = [
    '- DONE 鉴权改造 1h #dev [[Auth]]',
    '  - ⏱ 09:00–09:25 · 共 25m',
    '  - ⏱ 10:00–10:30 · 共 30m · 12k tok · Claude <!-- ad-clock:aaaa1111 -->',
    '- DONE 母块带子块 1h #dev',
    '  - ⏱ 11:00–11:20 · 共 20m',
    '  - DONE 🤖 子任务调研',
    '    - ⏱ 11:30–12:00 · 共 30m · 8k tok · Hermes <!-- ad-clock:bbbb2222 -->',
  ].join('\n');
  const splitItems = C.parseJournal(splitMd, DEFAULTS);
  C.applyWork(splitItems, DEFAULTS, '2026_11_27', 16 * 60, 0);
  assert.equal(splitItems[0]._humanMin, 25);
  assert.equal(splitItems[0]._aiMin, 30);
  assert.equal(splitItems[0]._aiTok, 12000);
  assert.equal(splitItems[1]._humanMin, 20);
  assert.equal(splitItems[1]._aiMin, 30);
  assert.equal(splitItems[1]._aiTok, 8000);
  console.log('PASS 2. 人机用时拆分（同任务多 ⏱ + 🤖 子块上卷）验证通过');

  // 3. 番茄钟提前中断记录进 pomodoroInterrupted 且不污染 pomodoroHistory
  const sp = Object.create(Plugin.prototype);
  const nowMs = Date.now();
  sp.settings = {
    ...DEFAULTS,
    pomodoro: { preset: '25', customMinutes: 45, active: { id: 1, dayKey: '2026_11_27', start: nowMs - 6 * 60000, end: nowMs + 19 * 60000, minutes: 25, label: '写周报', task: null } },
    pomodoroHistory: {},
    pomodoroInterrupted: {},
  };
  sp.saveData = async () => {};
  sp.sound = () => {};
  sp.refresh = () => {};
  await sp.stopPomodoro(false, { ask: false, silent: true });
  assert.equal((sp.settings.pomodoroHistory['2026_11_27'] || []).length, 0, '提前中止不进入 pomodoroHistory');
  assert.equal(sp.settings.pomodoroInterrupted['2026_11_27'].length, 1, '提前中止满 1 分钟记入 pomodoroInterrupted');
  console.log('PASS 3. 番茄钟中断统计与 pomodoroHistory 隔离验证通过');

  // 4. 6 维度扩展复盘（时间账单 / 兑现与顺延 / 人机杠杆 / 24h 热力与碎片 / 双侧偏差与原因 / 分类校准 / Markdown）
  const d1 = [
    '- DONE [#A] 主线设计 1h #dev [[ProjX]]',
    '  - ⏱ 09:00–10:30 · 共 1h30m',
    '  - DONE 🤖 自动补测',
    '    - ⏱ 10:30–11:00 · 共 30m · 10k tok · Claude <!-- ad-clock:1111aaaa -->',
    '- DONE 简单收尾 2h #ops',
    '  - ⏱ 14:00–14:30 · 共 30m',
    '- TODO 卡壳任务 30m ← 2026_11_25',
    '- 15:00-16:00 周会',
  ].join('\n');
  const d2 = [
    '- DONE [#A] 架构梳理 30m #dev [[ProjX]]',
    '  - ⏱ 10:00–11:00 · 共 1h',
    '- TODO 卡壳任务 30m ← 2026_11_26',
  ].join('\n');
  const d3 = [
    '- TODO 卡壳任务 30m',
  ].join('\n');

  const reasons = { '2026_11_25|主线设计 #dev ProjX': 'scope' };
  const rev = C.buildPeriodReview([
    {
      dayKey: '2026_11_25', dateStr: '2026-11-25', path: '日记/2026_11_25.md', content: d1,
      bounds: { start: 9 * 60, end: 18 * 60 },
      aiDay: { wall: 30, agent: 60, out: 10000, fresh: 2000, segs: [[630, 660]] },
      gameSegs: [],
      pomoDone: [{ minutes: 25 }],
      pomoInterrupted: [{ elapsed: 7 }],
    },
    {
      dayKey: '2026_11_26', dateStr: '2026-11-26', path: '日记/2026_11_26.md', content: d2,
      bounds: { start: 9 * 60, end: 18 * 60 },
      aiDay: null,
      gameSegs: [],
      pomoDone: [{ minutes: 25 }],
      pomoInterrupted: [],
    },
    {
      dayKey: '2026_11_27', dateStr: '2026-11-27', path: '日记/2026_11_27.md', content: d3,
      bounds: { start: 9 * 60, end: 18 * 60 },
      aiDay: null,
      gameSegs: [],
      pomoDone: [],
      pomoInterrupted: [],
    },
  ], { ...DEFAULTS, format: 'YYYY_MM_DD' }, { mode: 'week', label: '2026-W48', reasons });

  assert.equal(rev.estimate.n, 3);
  assert.equal(rev.estimate.worstOver[0].label, '主线设计 #dev ProjX');
  assert.equal(rev.estimate.worstUnder[0].label, '简单收尾 #ops');
  assert.equal(rev.fulfillment.mainDone, 2);
  assert.equal(rev.fulfillment.mainTotal, 2);
  assert.equal(rev.fulfillment.stalledCount, 1, '跨 3 天未收口任务计为卡壳');
  assert.equal(rev.humanAi.aiWallTotal, 30);
  assert.equal(rev.humanAi.aiAgentTotal, 60);
  assert.equal(rev.humanAi.leverageRatio, 2);
  assert.equal(rev.rhythm.fragmentation.pomoDoneCount, 2);
  assert.equal(rev.rhythm.fragmentation.pomoInterruptedCount, 1);
  assert.equal(rev.reasons.totalTagged, 1);
  assert.equal(rev.reasons.items[0].id, 'scope');
  assert.ok(rev.rhythm.hourly[9].workMin > 0, '24h 热力统计记录了 09:00 工作分钟');

  const cal = C.calibratedEstimate('- TODO 新功能 #dev 1h', 60, rev.estimate.catMap);
  assert.ok(cal && cal.calibratedMin === 120, `#dev 历史 ×2.0 校准 1h -> 120m (got ${cal?.calibratedMin})`);

  const md = C.formatReviewMarkdown(rev, DEFAULTS);
  assert.ok(md.includes('周复盘') && md.includes('时间账单') && md.includes('高估最多') && md.includes('手写反思'), 'Markdown 复盘卡片结构完整');
  const prompt = C.formatReviewAiPrompt(rev, DEFAULTS);
  assert.ok(prompt.includes('时间账单') && prompt.includes(md), 'AI 复盘提示词包含账单与提示');
  console.log('PASS 4. 6 维度扩展复盘、分类校准与 Markdown/Agent 导出验证通过');

  // 5. Agent Deck 数据深化：主线对齐与漂移 / AI 辅助 vs 纯人工对比 / 高拉扯返工 / 并行度与 24h 节律 / 跨凌晨并发
  const crossDay1 = [
    '- DONE [#A] 实现导出层 1h #dev',
    '  - ⏱ 09:00–11:00 · 共 2h · 50k tok · Claude <!-- ad-clock:s-main11 --> ^blk-main1',
    '- DONE 清理旧配置 30m #ops',
    '  - ⏱ 14:00–14:25 · 共 25m',
    '- DOING [#A] 顺延排查问题 1h #dev ← 2026_11_25',
    '  - 🔗 [Codex](https://example.com) `s-rework`',
  ].join('\n');
  const crossDay2 = [
    '- DONE 16:00-17:30 [#A] 顺延排查问题 1h #dev ← 2026_11_26',
    '  - ⏱ 16:00–17:30 · 共 1h30m · 80k tok · Codex',
    '- TODO 临时测试 30m #dev',
    '  - ⏱ 23:30–01:30 · 共 2h',
  ].join('\n');

  const sessList1 = [
    { sid: 's-main11-aaaa', agent: 'claude', dir: 'nautilus-spiral', min: 110, out: 40000, fresh: 10000, cached: 5000, turns: 6, segs: [[540, 650]], title: '实现导出层' },
    { sid: 's-rework', agent: 'codex', dir: 'nautilus-spiral', min: 45, out: 20000, fresh: 5000, cached: 1000, turns: 12, segs: [[600, 645]], title: '顺延排查问题' },
    { sid: 's-drift', agent: 'claude', dir: 'side-lab', min: 90, out: 30000, fresh: 10000, cached: 2000, turns: 15, segs: [[600, 690]], title: '临时探索实验脚本' },
  ];
  const sessList2 = [
    { sid: 's-rework-2', agent: 'codex', dir: 'nautilus-spiral', min: 70, out: 60000, fresh: 20000, cached: 3000, turns: 11, segs: [[1410, 1500]], title: '顺延排查问题' },
    { sid: 's-ov', agent: 'antigravity', dir: 'agent-deck', min: 60, out: 15000, fresh: 5000, cached: 1000, turns: 4, segs: [[1440, 1500]], title: '深夜并发讨论' },
  ];

  const concNight = C.computeHourlyConcurrency(sessList2, 7 * 60, 26 * 60);
  assert.equal(concNight.concurrentMin, 60, '跨凌晨 24:00–25:00 并发应计为 60 分钟');
  assert.equal(concNight.maxConcurrent, 2, '最大并发路数为 2');
  assert.equal(concNight.byHour.get(0)?.concurrentMin, 60, '次日 00:00 小时桶归并并发 60 分钟');

  const crossRev = C.buildPeriodReview([
    {
      dayKey: '2026_11_26', dateStr: '2026-11-26', path: '日记/2026_11_26.md', content: crossDay1,
      bounds: { start: 8 * 60, end: 24 * 60 },
      deckBindings: new Map([['s-rework', { sid: 's-rework', blockId: '', key: '顺延排查问题 #dev', agent: 'codex', lastRounds: 12 }]]),
      aiDay: { wall: 150, agent: 245, out: 90000, fresh: 25000, cached: 8000, prompts: 10, calls: 20, segs: [[540, 690]], list: sessList1 },
      gameSegs: [], pomoDone: [{ minutes: 25 }], pomoInterrupted: [],
    },
    {
      dayKey: '2026_11_27', dateStr: '2026-11-27', path: '日记/2026_11_27.md', content: crossDay2,
      bounds: { start: 8 * 60, end: 26 * 60 },
      deckBindings: new Map([['s-rework-2', { sid: 's-rework-2', key: '顺延排查问题 #dev', agent: 'codex', lastRounds: 11 }]]),
      aiDay: { wall: 90, agent: 130, out: 75000, fresh: 25000, cached: 4000, prompts: 6, calls: 12, segs: [[1410, 1500]], list: sessList2 },
      gameSegs: [], pomoDone: [], pomoInterrupted: [{ elapsed: 5 }],
    },
  ], { ...DEFAULTS, format: 'YYYY_MM_DD' }, { mode: 'week', label: '2026-W48', hasDeck: true });

  assert.equal(crossRev.agentInsights.hasData, true);
  assert.equal(crossRev.agentInsights.alignment.totalSessions, 5);
  assert.equal(crossRev.agentInsights.alignment.mainline.agentMin, 225, '主线关联会话汇总（110 + 45 + 70）');
  assert.equal(crossRev.agentInsights.alignment.adHoc.agentMin, 150, '计划外漂移会话汇总（90 + 60）');
  assert.equal(crossRev.agentInsights.alignment.topDriftDirs[0].dir, 'side-lab', '漂移去向按时长排序');
  assert.equal(crossRev.agentInsights.assistCompare.aiAssisted.n, 2, 'AI 辅助已对比任务数（实现导出层 + 顺延排查问题）');
  assert.equal(crossRev.agentInsights.assistCompare.humanOnly.n, 1, '纯人工已对比任务数（清理旧配置）');
  assert.ok(crossRev.agentInsights.friction.tasks.some((t) => t.label.includes('顺延排查问题') && t.aiTurns >= 11), '高轮次顺延任务进入返工预警');
  assert.ok(crossRev.agentInsights.friction.highTurnUnlinked.some((s) => s.sid === 's-drift' && s.turns === 15), '未关联的高轮次会话进入预警');
  assert.equal(crossRev.agentInsights.concurrency.concurrentMin, 110, 'day1 (50m) + day2 (60m) = 110m 并行');
  assert.equal(crossRev.agentInsights.concurrency.coActiveMin, 210, 'day1 (120m: 09:00-11:00) + day2 (90m: 23:30-次日01:00) = 210m 人机同屏');
  assert.ok(crossRev.rhythm.hourly[10].aiConcurrentMin > 0, '10:00 小时桶记录 AI 并行分钟');

  const crossMd = C.formatReviewMarkdown(crossRev, DEFAULTS);
  assert.ok(crossMd.includes('主线与计划对齐') && crossMd.includes('AI 辅助 vs 纯人工') && crossMd.includes('高拉扯 / 返工') && crossMd.includes('人机并行与节律'), 'Markdown 导出包含全部交叉洞察');
  const crossPrompt = C.formatReviewAiPrompt(crossRev, DEFAULTS);
  assert.ok(crossPrompt.includes('计划外 AI 漂移') && crossPrompt.includes(crossMd), 'AI 复盘 Prompt 包含新诊断要点');

  // 5b. 4 桶对齐（无预估手动任务算入 planned、autoKey 🤖 任务归 journaledAi）及无预估实绩兜底
  const fourBucketDay = [
    '- DONE [#A] 主线推进',
    '  - ⏱ 09:00–09:40 · 共 40m · 20k tok · Codex <!-- ad-clock:s-4b-main -->',
    '- DONE 无预估手动排查',
    '  - ⏱ 10:00–10:30 · 共 30m · 15k tok · Codex <!-- ad-clock:s-4b-plan -->',
    '- DONE 无预估纯人工沟通',
    '  - ⏱ 11:00–11:20 · 共 20m',
    '- DOING 🤖 **agent-deck -> 自动记录探索**',
    '  - ⏱ 14:00–15:00 · 共 1h · 30k tok · Claude <!-- ad-clock:s-4b-jai -->',
  ].join('\n');
  const fourBucketSess = [
    { sid: 's-4b-main', agent: 'codex', dir: 'proj', min: 40, out: 15000, fresh: 5000, cached: 0, turns: 4, segs: [[540, 580]] },
    { sid: 's-4b-plan', agent: 'codex', dir: 'proj', min: 30, out: 10000, fresh: 5000, cached: 0, turns: 3, segs: [[600, 630]] },
    { sid: 's-4b-jai', agent: 'claude', dir: 'lab', min: 60, out: 20000, fresh: 10000, cached: 0, turns: 5, segs: [[840, 900]] },
    { sid: 's-4b-unlinked', agent: 'claude', dir: 'scratch', min: 20, out: 5000, fresh: 2000, cached: 0, turns: 2, segs: [[960, 980]] },
  ];
  const rev4b = C.buildPeriodReview([{
    dayKey: '2026_11_28', dateStr: '2026-11-28', path: '日记/2026_11_28.md', content: fourBucketDay,
    bounds: { start: 8 * 60, end: 24 * 60 },
    deckBindings: new Map(),
    aiDay: { wall: 150, agent: 150, out: 50000, fresh: 22000, cached: 0, prompts: 4, calls: 8, segs: [], list: fourBucketSess },
    gameSegs: [], pomoDone: [], pomoInterrupted: [],
  }], { ...DEFAULTS, format: 'YYYY_MM_DD' }, {
    mode: 'day', label: '2026-11-28', hasDeck: true,
    autoKeysByDay: { '2026_11_28': new Set(['🤖 **agent-deck -> 自动记录探索**']) },
  });
  assert.equal(rev4b.agentInsights.alignment.mainline.agentMin, 40);
  assert.equal(rev4b.agentInsights.alignment.planned.agentMin, 30, '无显式时长后缀的手动任务计入 planned');
  assert.equal(rev4b.agentInsights.alignment.journaledAi.agentMin, 60, 'autoKey 的 🤖 任务计入 journaledAi');
  assert.equal(rev4b.agentInsights.alignment.unlinked.agentMin, 20, '未进日记的会话计入 unlinked');
  assert.ok(Math.abs(rev4b.agentInsights.alignment.journaledRate - 130 / 150) < 1e-6);
  assert.equal(rev4b.agentInsights.assistCompare.aiAssisted.n, 0, '无预估时不凑入估时对比样本');
  assert.equal(rev4b.agentInsights.assistCompare.aiTrackedCount, 3, '无预估时实绩对比兜底统计 3 个 AI 任务');
  assert.equal(rev4b.agentInsights.assistCompare.humanTrackedCount, 1, '无预估时实绩对比兜底统计 1 个纯人工任务');
  assert.ok(C.formatReviewMarkdown(rev4b, DEFAULTS).includes('AI 记入 40%'), 'Markdown 导出无 NaN 且正确输出 AI 记入比例');
  console.log('PASS 5. Agent Deck 交叉复盘（对齐/漂移、人机效率对比、高拉扯返工、并发节律与跨凌晨）验证通过');

  // 6. 重叠展示清理 & 独立用户回退验证
  const mainSrc = fs.readFileSync(source, 'utf8');
  assert.equal(mainSrc.includes('naut-cap-ai'), false, '面板顶部协作行 naut-cap-ai 应已彻底移除');
  assert.ok(mainSrc.includes('!agentDeck && (ai || aiStore && realRel === 0)'), '存在 Agent Deck 时隐藏底部 renderAi 区块');
  assert.ok(mainSrc.includes('const sess = !agentDeck ? aiOf(r.item) : [];'), '存在 Agent Deck 时隐藏任务行 🤖N 徽章');
  assert.ok(mainSrc.includes('在 Agent Deck 打开'), '存在 Agent Deck 时内圈详情卡提供直达 Agent Deck 按钮');

  ctx.window = ctx.window || { setInterval: () => 1, clearInterval() {} };
  const collectTexts = (node) => [node.text, ...(node.children || []).flatMap(collectTexts)].filter(Boolean).join('\n');
  const runStatusModal = (hasDeck) => {
    const fakePlugin = {
      agentDeck: () => (hasDeck ? { openSessionBySid() {} } : null),
      hotkeyText: () => '',
      sound() {},
      activate() {},
      showDoingAi() {},
      _deckAgentCatalog: null,
    };
    const fakeApp = {};
    const statusData = {
      date: makeMoment('2026-11-28'), dayKey: '2026_11_28', now: 12 * 60, S: 8 * 60, E: 24 * 60,
      file: new OB.TFile('日记/2026_11_28.md'),
      C: { demand: 60, available: 120, totalAvailable: 240, fixed: 0, totalFixed: 0, free: 60, left: 50, tone: 'ok', status: { key: 'remaining', label: '余量', value: 60 } },
      doing: [], suspended: [], next: [], over: [], events: [], done: 1, open: 1,
      review: null,
      ai: { wall: 45, out: 12000, segs: [[600, 645]], by: { claude: { wall: 45, out: 12000, segs: [[600, 645]] } } },
      games: 0,
    };
    return { fakePlugin, fakeApp, statusData };
  };
  const TestStatusModal = C.StatusModal;
  {
    const { fakePlugin, fakeApp, statusData } = runStatusModal(true);
    const modalWithDeck = new TestStatusModal(fakeApp, fakePlugin, statusData);
    modalWithDeck.modalEl = makeMockEl('div');
    modalWithDeck.contentEl = makeMockEl('div');
    modalWithDeck.onOpen();
    clearInterval(modalWithDeck.timer);
    const outDeck = collectTexts(modalWithDeck.contentEl);
    assert.equal(outDeck.includes('协作 45m'), false, '安装 Agent Deck 时 StatusModal 不显示重叠协作芯片');
    assert.equal(outDeck.includes('Agent 会话'), false, '安装 Agent Deck 时 StatusModal 不显示「Agent 会话」按钮');

    const solo = runStatusModal(false);
    const modalSolo = new TestStatusModal(solo.fakeApp, solo.fakePlugin, solo.statusData);
    modalSolo.modalEl = makeMockEl('div');
    modalSolo.contentEl = makeMockEl('div');
    modalSolo.onOpen();
    clearInterval(modalSolo.timer);
    const outSolo = collectTexts(modalSolo.contentEl);
    assert.ok(outSolo.includes('协作 45m'), '独立用户 StatusModal 仍保留协作芯片');
    assert.ok(outSolo.includes('Agent 会话'), '独立用户 StatusModal 仍保留「Agent 会话」按钮');
  }
  console.log('PASS 6. 顶部协作行移除、Agent Deck 重叠 UI 收起及独立回退验证通过');

  // 7. 复盘默认周期与 SpiralReviewView 模块显隐 / 自定义归因标签验证
  {
    const prevDoc = ctx.document;
    ctx.document = { createElementNS: (_ns, tag) => makeMockEl(tag), createElement: (tag) => makeMockEl(tag) };
    try {
      const revDaySnap = {
        dayKey: '2026_11_27', dateStr: '2026-11-27', path: '日记/2026_11_27.md',
        content: '- DONE 09:00-10:30 偏慢任务 30m\n',
        bounds: { start: 8 * 60, end: 24 * 60 },
        aiDay: null, gameSegs: [], pomoDone: [], pomoInterrupted: [],
      };
      const sampleReview = C.buildPeriodReview([revDaySnap], { ...DEFAULTS, reviewCustomReasons: '外部阻塞' }, {
        mode: 'week',
        label: '2026-W48',
        reasons: { '2026_11_27|偏慢任务': '外部阻塞' },
      });
      // Ensure we always have both worstOver and hasData to exercise trend/rhythm/aiSynergy/reason pills
      const viewData = {
        ...sampleReview,
        estimate: {
          ...sampleReview.estimate,
          worstOver: [{
            day: '2026_11_27', path: '日记/2026_11_27.md', line: 0, label: '偏慢任务',
            est: 30, actual: 90, variance: 60, ratio: 3, aiSessions: 1, aiTurns: 4,
            reasonKey: '2026_11_27|偏慢任务',
          }],
          worstUnder: [],
        },
        agentInsights: {
          hasData: true,
          hasDeck: true,
          alignment: { totalSessions: 1, totalAgentMin: 20, mainline: { agentMin: 20 }, planned: { agentMin: 0 }, journaledAi: { agentMin: 0 }, unlinked: { agentMin: 0 }, mainlineRate: 1, alignedRate: 1, journaledRate: 1, unlinkedRate: 0, totalTurns: 3, totalPrompts: 1, topDriftDirs: [] },
          assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 0, ratio: 1, avgActual: 0 }, aiTrackedCount: 1, aiTrackedAvgMin: 20, humanTrackedCount: 0, humanTrackedAvgMin: 0 },
          friction: { tasks: [], highTurnUnlinked: [] },
          concurrency: { concurrentMin: 0, coActiveMin: 0, bgAiMin: 0, maxConcurrent: 1 },
        },
      };

      const renderWithCfg = async (settingsPatch) => {
        const fakePlugin = {
          settings: {
            ...DEFAULTS,
            reviewDefaultMode: 'month',
            reviewCustomReasons: '外部阻塞',
            reviewReasons: { '2026_11_27|偏慢任务': '历史原因' },
            ...settingsPatch,
          },
          agentDeck: () => null,
          computePeriodReview: async () => viewData,
          saveSoon() {},
          openLine() {},
        };
        const view = new C.SpiralReviewView({ view: null }, fakePlugin);
        view.app = { vault: { getAbstractFileByPath: () => null } };
        view.contentEl = makeMockEl('div');
        await view.render();
        return { view, root: view.contentEl };
      };

      const walk = (n, fn) => { fn(n); for (const ch of n.children || []) walk(ch, fn); };

      const full = await renderWithCfg({});
      assert.equal(full.view.mode, 'month', 'SpiralReviewView constructor inherits reviewDefaultMode');
      const fullTitles = [];
      const fullPills = [];
      let fullBudgetCard = null;
      walk(full.root, (n) => {
        if (n.hasClass?.('naut-rev-card-h')) fullTitles.push(n.text);
        if (n.hasClass?.('naut-rev-card') && n.children?.[0]?.text?.includes('时间')) fullBudgetCard = n;
        if (n.hasClass?.('naut-rev-pill')) fullPills.push(n.text);
      });
      assert.equal(fullBudgetCard?.hasClass?.('is-wide'), false);
      assert.ok(fullTitles.some((x) => x.includes('8 周')));
      assert.ok(fullTitles.some((x) => x.includes('24 小时')));
      assert.ok(fullTitles.some((x) => x.includes('Agent Deck')));
      assert.ok(fullPills.includes('外部阻塞'), 'custom reason renders as pill');
      assert.ok(fullPills.includes('历史原因'), 'removed active custom reason stays clickable on tagged row');

      const hidden = await renderWithCfg({ reviewShowTrend: false, reviewShowRhythm: false, reviewShowAiSynergy: false });
      const hiddenTitles = [];
      let hiddenBudgetCard = null;
      walk(hidden.root, (n) => {
        if (n.hasClass?.('naut-rev-card-h')) hiddenTitles.push(n.text);
        if (n.hasClass?.('naut-rev-card') && n.children?.[0]?.text?.includes('时间')) hiddenBudgetCard = n;
      });
      assert.equal(hiddenBudgetCard?.hasClass?.('is-wide'), true, 'hiding 8-week trend widens Time budget card');
      assert.equal(hiddenTitles.some((x) => x.includes('8 周')), false);
      assert.equal(hiddenTitles.some((x) => x.includes('24 小时')), false);
      assert.equal(hiddenTitles.some((x) => x.includes('Agent Deck')), false);

      // openReviewView uses reviewDefaultMode when mode is omitted, and lets explicit mode win
      const mockView = Object.create(C.SpiralReviewView.prototype);
      mockView.mode = 'week';
      mockView.offset = 0;
      mockView.render = async () => {};
      const mockLeaf = { view: mockView, async setViewState() {} };
      const op = Object.create(Plugin.prototype);
      op.settings = { ...DEFAULTS, reviewDefaultMode: 'day' };
      op.app = { workspace: { getLeavesOfType: () => [mockLeaf], revealLeaf() {} } };
      await op.openReviewView({ offset: 0 });
      assert.equal(mockView.mode, 'day');
      await op.openReviewView({ mode: 'month', offset: -1 });
      assert.equal(mockView.mode, 'month');
      assert.equal(mockView.offset, -1);

      // 8. Pro 试用/更新期门控 UI 与 AI 规划拦截验证
      const lockedPlugin = Object.create(Plugin.prototype);
      let computePeriodCalls = 0;
      let openedModalScope = null;
      let clipboardWrites = 0;
      let touchCalls = 0;
      lockedPlugin.settings = { ...DEFAULTS };
      lockedPlugin.computePeriodReview = async () => { computePeriodCalls++; return null; };
      lockedPlugin.touchProTrialStart = async () => { touchCalls++; };
      lockedPlugin.openProModal = (scope) => { openedModalScope = scope; };
      lockedPlugin.host = {
        ...lockedPlugin.host,
        async writeClipboard() { clipboardWrites++; return true; },
        openExternalUrl() {},
      };
      lockedPlugin.checkProScope = (scope) => ({
        allowed: false,
        mode: scope === 'overview' ? 'update_expired' : 'locked',
        scope,
        updatesUntil: '2026-11-01',
        trialDaysLeft: 0,
        trialStarted: true,
        enforced: true,
      });
      const lockedView = new C.SpiralReviewView({ view: null }, lockedPlugin);
      lockedView.app = { vault: { getAbstractFileByPath: () => null } };
      lockedView.contentEl = makeMockEl('div');
      await lockedView.onOpen();
      assert.equal(touchCalls, 1, 'onOpen records a panel open');
      assert.equal(computePeriodCalls, 0, 'locked period tab skips computePeriodReview');
      const lockCards = [];
      walk(lockedView.contentEl, (n) => { if (n.hasClass?.('naut-pro-lock')) lockCards.push(n); });
      assert.equal(lockCards.length, 1, 'locked period tab renders Pro lock card');

      lockedView.tab = 'overview';
      await lockedView.render();
      assert.equal(touchCalls, 1, 'switching tabs inside render() does not double-count review opens');
      const ovLockCards = [];
      walk(lockedView.contentEl, (n) => { if (n.hasClass?.('naut-pro-lock')) ovLockCards.push(n); });
      assert.equal(ovLockCards.length, 1, 'locked overview tab renders Pro lock card');

      const aiRes = await lockedPlugin.copyAiPlanPrompt({ offset: 0 });
      assert.equal(aiRes, null, 'locked AI planner prompt returns null');
      assert.equal(clipboardWrites, 0, 'locked AI planner never writes clipboard');
      assert.equal(openedModalScope, 'ai-planner', 'locked AI planner opens ProModal with ai-planner scope');
    } finally {
      ctx.document = prevDoc;
    }
  }
  console.log('PASS 7-8. 复盘默认周期、卡片显隐、自定义归因胶囊、openReviewView 与 Pro 门控 UI/AI 拦截验证通过');
})();
