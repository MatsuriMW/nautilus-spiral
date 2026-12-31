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

  // 5c. 跨夜作息下，Deck 跨天链接会话在 buildPeriodReview 中先经 projectAiDay 归一化，且续聊引用归入 journaledAi
  {
    const lateCfg = { ...DEFAULTS, format: 'YYYY_MM_DD', dayStart: 8, dayEnd: 32, dayCutoff: 8 };
    const blk = 'codex-overnight-012345abcd';
    const blkMain = 'codex-mainlate-012345abce';
    const d1Content = [
      '- DONE [#A] 人工主线',
      `  - DONE 🤖 跨夜主线子项 ^${blkMain}`,
      '    - ⏱ 01:00–03:00 · 共 2h · 10k tok · Codex <!-- ad-clock:abcdef02 -->',
      `- DONE 🤖 跨夜任务 ^${blk}`,
      '  - ⏱ 01:00–03:00 · 共 2h · 10k tok · Codex <!-- ad-clock:abcdef01 -->',
    ].join('\n');
    const d2Content = `- 📎 续聊 [[2026_11_29#^${blk}|跨夜任务]] · 02:00–02:15 <!-- ad-cont:012345abcd:abcdef01 -->`;
    const revLate = C.buildPeriodReview([
      {
        dayKey: '2026_11_29', dateStr: '2026-11-29', path: '日记/2026_11_29.md', content: d1Content,
        bounds: { start: 8 * 60, end: 32 * 60 },
        deckBindings: new Map([
          ['sid-d1', { sid: 'sid-d1', blockId: blk, key: '跨夜任务', agent: 'codex' }],
          ['sid-main', { sid: 'sid-main', blockId: blkMain, key: '跨夜主线子项', agent: 'codex' }],
        ]),
        aiDay: {
          _fromDeck: true, wall: 15, agent: 15, out: 2000, fresh: 400, cached: 0, prompts: 2, calls: 4,
          segs: [[120, 135]],
          deckBlockKeys: { 'sid-d1': blk, 'sid-main': blkMain },
          list: [
            { sid: 'sid-d1', agent: 'codex', dir: 'proj', min: 15, out: 1000, fresh: 200, cached: 0, turns: 2, segs: [[120, 135]] },
            { sid: 'sid-main', agent: 'codex', dir: 'proj', min: 15, out: 1000, fresh: 200, cached: 0, turns: 2, segs: [[120, 135]] },
          ],
        },
        gameSegs: [], pomoDone: [], pomoInterrupted: [],
      },
      {
        dayKey: '2026_11_30', dateStr: '2026-11-30', path: '日记/2026_11_30.md', content: d2Content,
        bounds: { start: 8 * 60, end: 32 * 60 },
        deckBindings: new Map(),
        aiDay: {
          _fromDeck: true, wall: 15, agent: 15, out: 1000, fresh: 200, cached: 0, prompts: 1, calls: 2,
          segs: [[150, 165]],
          deckBlockKeys: { 'sid-d2': blk },
          list: [{ sid: 'sid-d2', agent: 'codex', dir: 'proj', min: 15, out: 1000, fresh: 200, cached: 0, turns: 3, segs: [[150, 165]] }],
        },
        gameSegs: [], pomoDone: [], pomoInterrupted: [],
      },
    ], lateCfg, {
      mode: 'week', label: '2026-W49', hasDeck: true,
      autoKeysByDay: { '2026_11_29': new Set(['🤖 跨夜任务', '🤖 跨夜主线子项']), '2026_11_30': new Set() },
    });
    assert.equal(revLate.timeBudget.mainline, 15, '跨夜主线子项经 projectAiDay 归一化至 [1560,1575]，上卷后主线工时为 15m');
    assert.equal(revLate.rhythm.hourly[2].mainMin, 15, '归一化后主线工时落在次日 02:00 小时桶');
    assert.equal(revLate.rhythm.hourly[2].aiMin, 30, '归一化后两天 02:xx 的 AI 工时均落在次日 02:00 小时桶 (15m + 15m)');
    assert.equal(revLate.agentInsights.concurrency.concurrentMin, 15, '跨夜双会话 02:00–02:15 并发计入 concurrency');
    assert.equal(revLate.agentInsights.concurrency.coActiveMin, 15, '跨夜人机同屏计入 coActiveMin');
    assert.equal(revLate.humanAi.aiTaskMin, 45, '跨夜主线(上卷15m) + 子项(15m) + 独立项(15m) 应为投影后的 45m，而非原 2h ⏱');
    assert.equal(revLate.agentInsights.alignment.journaledAi.sessions, 3, 'Day 1 两项任务与 Day 2 续聊共 3 个会话均归入 journaledAi 而非 unlinked');
    assert.equal(revLate.agentInsights.alignment.unlinked.sessions, 0);

    // dayCutoff=0 且 dayStart=9, dayEnd=26 时，00:05-01:25 仍计入时间账单/节律/同屏，而未记录空白仅统计 [09:00, now]
    const cut0Cfg = { ...DEFAULTS, format: 'YYYY_MM_DD', dayStart: 9, dayEnd: 26, dayCutoff: 0 };
    const revCut0 = C.buildPeriodReview([{
      dayKey: '2026_12_14', dateStr: '2026-12-14', path: '日记/2026_12_14.md',
      content: '- DONE 凌晨开发 1h\n  - ⏱ 00:05–01:25 · 共 1h20m',
      isToday: true, now: 15 * 60 + 50,
      bounds: {},
      deckBindings: new Map(),
      aiDay: {
        _fromDeck: true, wall: 80, agent: 80, out: 5000, fresh: 1000, cached: 0, prompts: 2, calls: 4,
        segs: [[5, 85]],
        list: [{ sid: 's-cut0', agent: 'codex', dir: 'proj', min: 80, out: 5000, fresh: 1000, cached: 0, turns: 2, segs: [[5, 85]] }],
      },
      gameSegs: [], pomoDone: [], pomoInterrupted: [],
    }], cut0Cfg, { mode: 'day', label: '2026-12-14', hasDeck: true });
    assert.equal(revCut0.timeBudget.tasks, 80, '00:05-01:25 早间工作在 dayStart=9,dayCutoff=0 下正常计入工时');
    assert.equal(revCut0.rhythm.hourly[0].workMin, 55);
    assert.equal(revCut0.rhythm.hourly[1].workMin, 25);
    assert.equal(revCut0.rhythm.hourly[0].aiMin, 55);
    assert.equal(revCut0.agentInsights.concurrency.coActiveMin, 80);
    assert.equal(revCut0.timeBudget.unrecorded, 15 * 60 + 50 - 9 * 60, '09:00 前的睡眠不计入未记录空白');
  }
  console.log('PASS 5. Agent Deck 交叉复盘（对齐/漂移、人机效率对比、高拉扯返工、并发节律与跨凌晨）验证通过');

  // 6. 重叠展示清理 & 独立用户回退验证
  const mainSrc = fs.readFileSync(source, 'utf8');
  assert.equal(mainSrc.includes('naut-cap-ai'), false, '面板顶部协作行 naut-cap-ai 应已彻底移除');
  assert.match(mainSrc, /!agentDeck\s*&&\s*\(\s*ai\s*\|\|\s*aiStore\s*&&\s*realRel\s*===\s*0\s*\)/, '存在 Agent Deck 时隐藏底部 renderAi 区块');
  assert.match(mainSrc, /\bsess\s*=\s*(?:!agentDeck\s*\?\s*aiOf\(r\.item\)\s*:\s*\[\]|agentDeck\s*\?\s*\[\]\s*:\s*aiOf\(r\.item\))/, '存在 Agent Deck 时隐藏任务行 🤖N 徽章');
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

    // Upcoming rows carry both structural is-task/is-event class AND semantic resolveToneClass for --naut-tone parity
    const toneSample = runStatusModal(true);
    toneSample.statusData.events = [{ kind: 'event', state: 'open', start: 13 * 60, end: 13 * 60 + 45, label: '评审会议' }];
    toneSample.statusData.next = [
      { kind: 'task', state: 'open', main: true, label: '主线任务', dur: 60, remaining: 60, workedN: 0, segments: [[14 * 60, 15 * 60]] },
      { kind: 'task', state: 'open', kw: 'PAUSED', paused: true, label: '暂缓任务', dur: 30, remaining: 30, workedN: 0, segments: [[15 * 60, 15 * 60 + 30]] },
    ];
    const modalTone = new TestStatusModal(toneSample.fakeApp, toneSample.fakePlugin, toneSample.statusData);
    modalTone.modalEl = makeMockEl('div');
    modalTone.contentEl = makeMockEl('div');
    modalTone.onOpen();
    clearInterval(modalTone.timer);
    const stRows = (modalTone.contentEl.children || []).filter((n) => String(n.cls || '').includes('naut-st-row'));
    assert.ok(stRows.some((n) => n.cls.includes('is-event')), 'StatusModal upcoming event keeps is-event tone');
    assert.ok(stRows.some((n) => n.cls.includes('is-task') && n.cls.includes('is-main')), 'StatusModal upcoming mainline task carries is-task is-main');
    assert.ok(stRows.some((n) => n.cls.includes('is-task') && n.cls.includes('is-kw-paused')), 'StatusModal upcoming PAUSED task carries is-task is-kw-paused');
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
      const hourlyWithActivity = Array.from({ length: 24 }, (_, hour) => ({
        hour,
        workMin: (hour === 9 || hour === 10 || hour === 14) ? 45 : 0,
        mainMin: hour === 9 ? 40 : 0,
        aiMin: hour === 10 || hour === 11 ? 30 : 0,
        unrecordedMin: hour === 15 ? 40 : 0,
        aiConcurrentMin: 0,
        maxConcurrent: hour === 10 ? 2 : 0,
      }));
      // Ensure we always have gate-passing data + worstOver + hasData to exercise progressive drawers & reason pills
      const viewData = {
        ...sampleReview,
        activeDays: 10,
        estimate: {
          ...sampleReview.estimate,
          n: 3,
          close: 1,
          ratio: 1.5,
          median: 1.4,
          byCat: [{ cat: '#编程', n: 2, e: 60, a: 90, ratio: 1.5, humanMin: 70, aiMin: 20, aiTok: 5000 }],
          worstOver: [{
            day: '2026_11_27', path: '日记/2026_11_27.md', line: 0, label: '偏慢任务',
            est: 30, actual: 90, variance: 60, ratio: 3, aiSessions: 1, aiTurns: 4,
            reasonKey: '2026_11_27|偏慢任务',
          }],
          worstUnder: [],
        },
        weeklyTrend: [
          { weekLabel: '2026-W47', n: 3, sumE: 90, sumA: 105, ratio: 1.17 },
          { weekLabel: '2026-W48', n: 3, sumE: 90, sumA: 135, ratio: 1.5 },
        ],
        timeBudget: {
          ...sampleReview.timeBudget,
          mainline: 180,
          tasks: 120,
          recordedTotal: 320,
          spanTotal: 600,
        },
        humanAi: {
          ...sampleReview.humanAi,
          humanMin: 300,
          aiWallTotal: 40,
          aiAgentTotal: 55,
          aiTokensTotal: 18000,
          leverageRatio: 1.18,
        },
        rhythm: {
          ...sampleReview.rhythm,
          hourly: hourlyWithActivity,
          peakHours: [{ hour: 9, workMin: 45 }, { hour: 10, workMin: 45 }],
          gapHours: [{ hour: 15, unrecordedMin: 40 }],
          fragmentation: { ...sampleReview.rhythm.fragmentation, totalSegs: 4, avgSegMin: 35 },
        },
        agentInsights: {
          hasData: true,
          hasDeck: true,
          alignment: { totalSessions: 2, totalAgentMin: 55, mainline: { agentMin: 40 }, planned: { agentMin: 15 }, journaledAi: { agentMin: 0 }, unlinked: { agentMin: 0 }, mainlineRate: 40 / 55, alignedRate: 1, journaledRate: 1, unlinkedRate: 0, driftRate: 0, totalTurns: 6, totalPrompts: 2, topDriftDirs: [] },
          assistCompare: { aiAssisted: { n: 0, ratio: 1, avgActual: 0 }, humanOnly: { n: 0, ratio: 1, avgActual: 0 }, aiTrackedCount: 1, aiTrackedAvgMin: 20, humanTrackedCount: 0, humanTrackedAvgMin: 0 },
          friction: { tasks: [], highTurnUnlinked: [] },
          concurrency: { concurrentMin: 0, coActiveMin: 0, bgAiMin: 0, maxConcurrent: 2 },
          projects: [{ key: 'demo-proj', name: 'demo-proj', agentMin: 55, tokens: 18000, sessions: 2, turns: 6, mainlineMin: 40, plannedMin: 15, journaledAiMin: 0, unlinkedMin: 0 }],
        },
        historyStats: { activeDays: 10, aiActiveDays: 4, humanActiveDays: 8, spanDays: 20 },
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
          checkProScope: () => ({ allowed: true, mode: 'trial' }),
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
      const kpiVals = [];
      let fullDrawers = 0;
      let heroCard = null;
      let hasProjRow = false;
      walk(full.root, (n) => {
        if (n.hasClass?.('naut-rev-drawer')) fullDrawers++;
        if (n.hasClass?.('naut-rev-drawer-title') || n.hasClass?.('naut-rev-subh') || n.hasClass?.('naut-rev-card-title')) fullTitles.push(n.text);
        if (n.hasClass?.('naut-rev-hero-card')) heroCard = n;
        if (n.hasClass?.('naut-rev-proj-row')) hasProjRow = true;
        if (n.hasClass?.('naut-rev-kpi-v')) kpiVals.push(n.text);
        if (n.hasClass?.('naut-rev-pill')) fullPills.push(n.text);
      });
      assert.ok(heroCard && !heroCard.hasClass?.('is-wide'), 'project investment hero card pairs in 2-col layout beside signals');
      assert.equal(hasProjRow, true, 'HTML project investment rows render crisply without upscaled SVG');
      assert.ok(kpiVals.length >= 2 && kpiVals.every((v) => v && v !== '—'), 'adaptive KPI strip has zero "—" placeholders');
      assert.ok(fullDrawers >= 3, 'progressive drawers mounted for unlocked modules');
      assert.ok(fullTitles.some((x) => x.includes('8 周')));
      assert.ok(fullTitles.some((x) => x.includes('24 小时')));
      assert.ok(fullTitles.some((x) => x.includes('Agent Deck')));
      assert.ok(fullPills.includes('外部阻塞'), 'custom reason renders as pill inside manual drawer');
      assert.ok(fullPills.includes('历史原因'), 'removed active custom reason stays clickable on tagged row');

      // Day review opens 24h rhythm drawer automatically when available, without leaking into Week/Month
      const dayView = await renderWithCfg({ reviewDefaultMode: 'day' });
      const getDrawerByTitle = (rootEl, needle) => {
        let found = null;
        walk(rootEl, (n) => {
          if (n.hasClass?.('naut-rev-drawer')) {
            walk(n, (c) => { if (c.hasClass?.('naut-rev-drawer-title') && c.text?.includes(needle)) found = n; });
          }
        });
        return found;
      };
      const dayRhythmDet = getDrawerByTitle(dayView.root, '24 小时');
      assert.equal(Boolean(dayRhythmDet?.open), true, 'Day review auto-expands 24h rhythm drawer on initial render');
      dayRhythmDet?.ontoggle?.(); // simulate Chromium async initial toggle event when det.open is set programmatically
      assert.equal(dayView.view._openDrawers.has('rhythm24h'), false, 'initial Day auto-open does not pollute persistent _openDrawers');

      dayView.view.mode = 'week';
      await dayView.view.render();
      assert.equal(Boolean(getDrawerByTitle(dayView.root, '24 小时')?.open), false, 'switching Day -> Week keeps 24h rhythm collapsed');

      // Explicit user toggle DOES persist across mode switch
      const wkRhythmDet = getDrawerByTitle(dayView.root, '24 小时');
      wkRhythmDet.open = true;
      wkRhythmDet.ontoggle();
      dayView.view.mode = 'month';
      await dayView.view.render();
      assert.equal(Boolean(getDrawerByTitle(dayView.root, '24 小时')?.open), true, 'explicit user toggle persists to Month');

      const hidden = await renderWithCfg({ reviewShowTrend: false, reviewShowRhythm: false, reviewShowAiSynergy: false });
      const hiddenTitles = [];
      let hiddenHasUnlock = false;
      walk(hidden.root, (n) => {
        if (n.hasClass?.('naut-rev-drawer-title') || n.hasClass?.('naut-rev-subh') || n.hasClass?.('naut-rev-card-title')) hiddenTitles.push(n.text);
        if (n.hasClass?.('naut-rev-unlock')) hiddenHasUnlock = true;
      });
      assert.equal(hiddenTitles.some((x) => x.includes('8 周')), false);
      assert.equal(hiddenTitles.some((x) => x.includes('24 小时')), false);
      assert.equal(hiddenTitles.some((x) => x.includes('Agent Deck')), false);
      assert.equal(hiddenHasUnlock, false, 'unlock strip stays hidden when all progressive gates already pass');

      // Seed-stage fixture shows unlock strip in auto mode and hides it in full override
      const seedData = {
        ...viewData,
        estimate: { ...viewData.estimate, n: 1 },
        weeklyTrend: [],
        historyStats: { activeDays: 2, aiActiveDays: 1, humanActiveDays: 2, spanDays: 14 },
      };
      const seedAutoPlugin = {
        settings: { ...DEFAULTS, reviewDefaultMode: 'month', reviewDisplayMode: 'auto' },
        agentDeck: () => null,
        computePeriodReview: async () => seedData,
        checkProScope: () => ({ allowed: true, mode: 'trial' }),
        saveSoon() {},
        openLine() {},
      };
      const seedView = new C.SpiralReviewView({ view: null }, seedAutoPlugin);
      seedView.app = { vault: { getAbstractFileByPath: () => null } };
      seedView.contentEl = makeMockEl('div');
      await seedView.render();
      let seedHasUnlock = false;
      walk(seedView.contentEl, (n) => { if (n.hasClass?.('naut-rev-unlock')) seedHasUnlock = true; });
      assert.equal(seedHasUnlock, true, 'unlock strip shows upcoming unlock hint during seed stage in auto mode');

      const denseFull = await renderWithCfg({ reviewDisplayMode: 'full' });
      let fullHasUnlock = false;
      walk(denseFull.root, (n) => { if (n.hasClass?.('naut-rev-unlock')) fullHasUnlock = true; });
      assert.equal(fullHasUnlock, false, 'reviewDisplayMode="full" hides progressive unlock strip');

      // DEFAULTS.reviewDefaultMode defaults to 30d; openReviewView inherits it and lets explicit mode win
      assert.equal(DEFAULTS.reviewDefaultMode, '30d', 'default review period is 30d');
      const defView = new C.SpiralReviewView({ view: null }, { settings: { ...DEFAULTS }, today: () => makeMoment('2026-12-14') });
      assert.equal(defView.mode, 'custom');
      assert.equal(defView.customRange?.days, 30);
      assert.equal(defView.customRange?.endDate, '2026-12-14');

      const mockView = Object.create(C.SpiralReviewView.prototype);
      mockView.mode = 'week';
      mockView.customRange = null;
      mockView.offset = 0;
      mockView.render = async () => {};
      const mockLeaf = { view: mockView, async setViewState() {} };
      const op = Object.create(Plugin.prototype);
      op.today = () => makeMoment('2026-12-14');
      op.settings = { ...DEFAULTS };
      op.app = { workspace: { getLeavesOfType: () => [mockLeaf], revealLeaf() {} } };
      await op.openReviewView({ offset: 0 });
      assert.equal(mockView.mode, 'custom');
      assert.equal(mockView.customRange?.days, 30);
      op.settings = { ...DEFAULTS, reviewDefaultMode: 'day' };
      await op.openReviewView({ offset: 0 });
      assert.equal(mockView.mode, 'day');
      assert.equal(mockView.customRange, null);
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

      let refreshCalls = 0;
      const refreshArgs = [];
      lockedPlugin.refreshOnlinePro = async (opts = {}) => { refreshCalls++; refreshArgs.push(opts); };
      lockedView.tab = 'overview';
      await lockedView.render();
      assert.equal(touchCalls, 1, 'switching tabs inside render() does not double-count review opens');
      assert.equal(refreshCalls, 1);
      assert.equal(refreshArgs[0].maxAgeMs, 30 * 60_000, 'tab switch render uses throttled online check');
      const ovLockCards = [];
      walk(lockedView.contentEl, (n) => { if (n.hasClass?.('naut-pro-lock')) ovLockCards.push(n); });
      assert.equal(ovLockCards.length, 1, 'locked overview tab renders Pro lock card');

      // Clicking the header Pro pill or the lock card's Pro settings button routes to openProSettings('overview')
      const openedProSettings = [];
      lockedPlugin.openProSettings = (scope) => { openedProSettings.push(scope); return true; };
      await lockedView.render();
      const pills = [];
      const proPageBtns = [];
      walk(lockedView.contentEl, (n) => {
        if (n.hasClass?.('naut-rev-pro-pill')) pills.push(n);
        if (n.tagName === 'BUTTON' && /查看 Pro 权益与图览|View Pro perks/.test(n.text)) proPageBtns.push(n);
      });
      assert.equal(pills.length, 1);
      assert.equal(proPageBtns.length, 1);
      pills[0].onclick();
      proPageBtns[0].onclick();
      assert.deepEqual(openedProSettings, ['overview', 'overview']);

      // Plugin.prototype.openProSettings opens Settings on this plugin's Pro tab (page 5), or falls back to openProModal
      const openedSettingTabs = [];
      let settingOpens = 0;
      let fallbackModalScope = null;
      const navPlugin = Object.create(Plugin.prototype);
      navPlugin.manifest = { id: 'nautilus-spiral' };
      navPlugin.settingTab = { page: 0, proPageIndex: 5, containerEl: { isConnected: false } };
      navPlugin.app = {
        setting: {
          open: () => { settingOpens++; },
          openTabById: (id) => { openedSettingTabs.push(id); },
        },
      };
      assert.equal(navPlugin.openProSettings('review'), true);
      assert.equal(settingOpens, 1);
      assert.deepEqual(openedSettingTabs, ['nautilus-spiral']);
      assert.equal(navPlugin.settingTab.page, 5);
      navPlugin.app = {};
      navPlugin.openProModal = (scope) => { fallbackModalScope = scope; };
      assert.equal(navPlugin.openProSettings('overview'), false);
      assert.equal(fallbackModalScope, 'overview');

      // Online unbound/unavailable lock card shows online-pending title instead of "Trial ended"
      lockedPlugin.checkProScope = (scope) => ({
        allowed: false,
        mode: 'locked',
        reason: 'device_unbound',
        scope,
        trialDaysLeft: 0,
        trialStarted: true,
        enforced: true,
      });
      await lockedView.render();
      const unboundTexts = [];
      walk(lockedView.contentEl, (n) => { if (n.text) unboundTexts.push(n.text); });
      assert.ok(unboundTexts.some((txt) => /在线激活|Online activation/.test(txt)), 'device_unbound lock card shows online activation title');
      assert.equal(unboundTexts.some((txt) => /试用已结束|Trial Ended/.test(txt)), false, 'device_unbound lock card must not falsely show trial-ended title');

      const aiRes = await lockedPlugin.copyAiPlanPrompt({ offset: 0 });
      assert.equal(aiRes, null, 'locked AI planner prompt returns null');
      assert.equal(clipboardWrites, 0, 'locked AI planner never writes clipboard');
      assert.equal(openedModalScope, 'ai-planner', 'locked AI planner opens ProModal with ai-planner scope');

      // delegateAiPlanningPrompt fallback without Agent Deck only counts 1 trial touch (not 2)
      let delegateTouches = 0;
      const fallbackDelegatePlugin = Object.create(Plugin.prototype);
      fallbackDelegatePlugin.settings = { ...DEFAULTS };
      fallbackDelegatePlugin.agentDeck = () => null;
      fallbackDelegatePlugin.refreshOnlinePro = async () => {};
      fallbackDelegatePlugin.touchProTrialStart = async () => { delegateTouches++; };
      fallbackDelegatePlugin.checkProScope = () => ({ allowed: false, mode: 'locked', scope: 'ai-planner' });
      fallbackDelegatePlugin.openProModal = () => {};
      await fallbackDelegatePlugin.delegateAiPlanPrompt({ offset: 0 });
      assert.equal(delegateTouches, 1, 'delegateAiPlanningPrompt fallback calls touchProTrialStart only once');

      // delegateAiPlanningPrompt uses targetDate from buildAiPlanningContextForDay (never undefined)
      const delegateLines = [];
      let delegatedTitle = '';
      const todayFile = new OB.TFile('日记/2026_12_31.md');
      const delegateOkPlugin = Object.create(Plugin.prototype);
      delegateOkPlugin.settings = { ...DEFAULTS, folder: '日记', format: 'YYYY_MM_DD' };
      delegateOkPlugin.app = { vault: { getAbstractFileByPath: () => todayFile, read: async () => '' } };
      delegateOkPlugin.today = () => OB.moment('2026-12-31');
      delegateOkPlugin.journalPath = () => todayFile.path;
      delegateOkPlugin.ensureTodayFile = async () => todayFile;
      delegateOkPlugin.checkProScope = () => ({ allowed: true, mode: 'licensed', scope: 'ai-planner' });
      delegateOkPlugin.refreshOnlinePro = async () => {};
      delegateOkPlugin.touchProTrialStart = async () => {};
      delegateOkPlugin.agentDeck = () => ({
        defaultTarget: () => 'codex',
        delegateDrop: async (_target, ref) => { delegatedTitle = ref.lineText; },
      });
      delegateOkPlugin.editFile = async (_f, fn) => { fn(delegateLines); };
      delegateOkPlugin.openLine = async () => {};
      await delegateOkPlugin.delegateAiPlanPrompt({ offset: 0 });
      assert.ok(delegatedTitle.includes('2026-12-31'), `delegated task title should contain targetDate, got: ${delegatedTitle}`);
      assert.equal(delegatedTitle.includes('undefined'), false, 'delegated task title must not contain undefined');

      // 8b. ProModal & OnlineProModal UI regression checks
      const makeEventMockEl = (tag = 'div', opts = {}) => {
        const el = makeMockEl(tag, opts);
        el._listeners = {};
        el.validity = { valid: true };
        el.focus = () => {};
        el.addEventListener = (type, fn) => { (el._listeners[type] ||= []).push(fn); };
        el.createEl = (t, o = {}) => {
          const child = makeEventMockEl(t, o);
          el.children.push(child);
          return child;
        };
        return el;
      };
      let resolveRefresh;
      const modalPlugin = {
        app: { workspace: {} },
        _proState: { key: '', grant: null },
        _onlinePro: { allowed: true, mode: 'licensed', updatesUntil: '2027-06-05' },
        proActivation: {
          async read() { return null; },
          async deviceId() { return 'dev-fallback-1'; },
          async request() { return { challenge: 'chl-1' }; },
          async verify() {
            const err = new Error('expired');
            err.code = 'email_verification_required';
            throw err;
          },
          async devices() { return { devices: [] }; },
          async bind() { return { device: 'dev-fallback-1', updatesUntil: '2027-06-05' }; },
        },
        checkProScope: () => modalPlugin._onlinePro,
        refreshOnlinePro: () => new Promise((r) => { resolveRefresh = r; }),
        async activateProLicense() { return { status: 'update_expired', updatesUntil: '2026-11-01', valid: false }; },
        async clearOnlineProBinding() { modalPlugin._onlinePro = null; return true; },
        host: { openExternalUrl() {} },
      };
      const proModal = new C.ProModal(modalPlugin.app, modalPlugin, { scope: 'spiral-25d' });
      proModal.modalEl = makeEventMockEl('div');
      proModal.contentEl = makeEventMockEl('div');
      proModal.close = () => {};
      proModal.onOpen();

      // Clear-online-binding button renders when _onlinePro is set even with empty offline st.key
      const clearOnlineBtns = [];
      walk(proModal.contentEl, (n) => { if (n.tagName === 'BUTTON' && /移除本机绑定|Clear local binding/.test(n.text)) clearOnlineBtns.push(n); });
      assert.equal(clearOnlineBtns.length, 1, 'ProModal shows clear-online-binding button without requiring offline st.key');

      // Typing a draft key before async refreshOnlinePro completes is preserved when status changes
      const textarea = [];
      walk(proModal.contentEl, (n) => { if (n.tagName === 'TEXTAREA') textarea.push(n); });
      assert.equal(textarea.length, 1);
      textarea[0].value = 'NSPRO-DRAFT-1234';
      textarea[0]._listeners?.input?.forEach((fn) => fn());
      modalPlugin._onlinePro = { allowed: false, mode: 'locked', reason: 'device_unbound' };
      resolveRefresh();
      await Promise.resolve();
      const textareaAfter = [];
      walk(proModal.contentEl, (n) => { if (n.tagName === 'TEXTAREA') textareaAfter.push(n); });
      assert.equal(textareaAfter[0].value, 'NSPRO-DRAFT-1234', 'ProModal preserves unsaved draft key across async refresh');

      // update_expired preserves error text in _msgEl after _render()
      const actButtons = [];
      walk(proModal.contentEl, (n) => { if (n.tagName === 'BUTTON' && n.hasClass?.('mod-cta')) actButtons.push(n); });
      assert.equal(actButtons.length, 1);
      await actButtons[0].onclick();
      assert.ok(String(proModal._msgEl.text || '').includes('2026-11-01'), 'ProModal keeps update_expired error text visible after re-render');

      // OnlineProModal uses deviceId() fallback and resets to email form on email_verification_required
      const onlineModal = new C.OnlineProModal(modalPlugin, { code: 'NSR-TEST-1234' });
      onlineModal.modalEl = makeEventMockEl('div');
      onlineModal.contentEl = makeEventMockEl('div');
      onlineModal.close = () => {};
      await onlineModal.onOpen();
      assert.equal(onlineModal.currentDevice, 'dev-fallback-1', 'OnlineProModal uses client.deviceId() fallback');
      onlineModal.email = 'buyer@example.com';
      onlineModal.challenge = 'chl-1';
      onlineModal.otp = '12345'; // invalid (< 6 digits)
      onlineModal.render();
      const onlineBtns1 = [];
      walk(onlineModal.contentEl, (n) => { if (n.tagName === 'BUTTON') onlineBtns1.push(n); });
      const verifyBtn = onlineBtns1.find((b) => b.hasClass?.('mod-cta'));
      await verifyBtn.onclick();
      assert.ok(String(onlineModal.message.text || '').length > 0, 'invalid 5-digit OTP fails client-side check immediately');

      onlineModal.otp = '123456';
      await verifyBtn.onclick();
      assert.equal(onlineModal.challenge, '', 'email_verification_required resets challenge back to email verification form');
      assert.equal(onlineModal.otp, '', 'email_verification_required clears stale OTP');
    } finally {
      ctx.document = prevDoc;
    }

    // 9. Overview panel default state (30天 / 一天 / 季度) and hidden caption in 2.5D mode
    const prevDocOv = ctx.document;
    const prevAc = ctx.AbortController;
    try {
      const fakeCtx2d = {
        setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
        setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, quadraticCurveTo() {},
        closePath() {}, arc() {}, rect() {}, roundRect() {}, clip() {},
        fillRect() {}, drawImage() {},
        fill() {}, stroke() {}, strokeText() {}, fillText() {},
        createLinearGradient: () => ({ addColorStop() {} }),
        createRadialGradient: () => ({ addColorStop() {} }),
        measureText: (s) => ({ width: String(s || '').length * 6.5 }),
      };
      const fakeWin = {
        devicePixelRatio: 1,
        innerWidth: 1200,
        matchMedia: (q) => ({ matches: String(q).includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }),
        getComputedStyle: () => ({ fontFamily: 'sans-serif', getPropertyValue: () => '' }),
        requestAnimationFrame: (cb) => { cb(1000); return 1; },
        cancelAnimationFrame() {},
        addEventListener() {},
        removeEventListener() {},
      };
      const ovDoc = {
        defaultView: fakeWin,
        body: null,
        addEventListener() {},
        removeEventListener() {},
        createElement: (tag) => wrapOvEl(makeMockEl(tag)),
        createElementNS: (_ns, tag) => wrapOvEl(makeMockEl(tag)),
      };
      const wrapOvEl = (node) => {
        node.ownerDocument = ovDoc;
        node.dataset = node.dataset || {};
        node.isConnected = true;
        node.clientWidth = 640;
        if (!node.addEventListener) node.addEventListener = () => {};
        if (!node.removeEventListener) node.removeEventListener = () => {};
        if (!node.remove) node.remove = () => {};
        if (!node.replaceChildren) node.replaceChildren = () => { node.children = []; };
        if (!node.querySelector) node.querySelector = () => null;
        if (!node.querySelectorAll) node.querySelectorAll = () => [];
        if (!node.contains) node.contains = () => false;
        if (!node.getBoundingClientRect) node.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 640 });
        if (!node.setAttributeNS) node.setAttributeNS = (k, v) => { node.attrs[k] = String(v); };
        if (String(node.tagName).toUpperCase() === 'CANVAS') node.getContext = () => fakeCtx2d;
        const origCreateEl = node.createEl.bind(node);
        node.createEl = (t, o = {}) => wrapOvEl(origCreateEl(t, o));
        node.createDiv = (o = {}) => node.createEl('div', o);
        node.createSpan = (o = {}) => node.createEl('span', o);
        return node;
      };
      ovDoc.body = wrapOvEl(makeMockEl('body'));
      ctx.document = ovDoc;
      ctx.AbortController = AbortController;

      const ovDaysRaw = [];
      for (let i = 0; i < 35; i++) {
        const dNum = i + 1;
        const mm = dNum <= 30 ? '10' : '11';
        const dd = String(dNum <= 30 ? dNum : dNum - 30).padStart(2, '0');
        ovDaysRaw.push({
          date: `2026-${mm}-${dd}`,
          wd: (i + 4) % 7,
          has: true,
          humanMin: 180,
          aiMin: 60,
          doneN: 2,
          mainDone: 1,
          mainTotal: 1,
          listed: 2,
          first: 540,
          last: 1140,
          segs: [{ a: 540, b: 660, k: 'main', l: `主线-${i}` }],
          pts: [{ t: 660, k: 'mainDone', l: `主线-${i}` }],
          ai: [[560, 620]],
          aiTasks: [],
          aiPts: [],
          aiProjects: {},
          goals: [],
          nudges: [],
          spans: [[540, 660]],
          loadBins: new Array(48).fill(0),
        });
      }
      const ovModel = C.buildOverviewModel(ovDaysRaw);
      const ovPlugin = {
        settings: { ...DEFAULTS, format: 'YYYY-MM-DD' },
        today: () => makeMoment('2026-11-05'),
        checkProScope: () => ({ allowed: true, mode: 'trial' }),
        touchProTrialStart: async () => {},
        loadOverviewMeta: async () => ({ v: 1, phases: {}, anomalies: {}, ratings: {}, notes: {}, exps: [], ctx: [], goals: {} }),
        saveOverviewMeta: async () => {},
        loadOverview: async ({ onUpdate }) => {
          onUpdate?.({ model: ovModel, loadedDays: ovDaysRaw.length, totalDays: ovDaysRaw.length, done: true });
          return { model: ovModel };
        },
        openLine() {},
        agentDeck: () => null,
      };
      const ovView = new C.SpiralReviewView({ view: null }, ovPlugin);
      ovView.app = { vault: { getAbstractFileByPath: () => null } };
      ovView.tab = 'overview';
      ovView.contentEl = wrapOvEl(makeMockEl('div'));
      await ovView.onOpen();

      const buttonsByText = new Map();
      let captionEl = null;
      const walkOv = (n) => {
        if (n.tagName === 'BUTTON') buttonsByText.set(n.text, n);
        if (n.hasClass?.('naut-ov-caption')) captionEl = n;
        for (const ch of n.children || []) walkOv(ch);
      };
      walkOv(ovView.contentEl);

      assert.equal(buttonsByText.get('流向图')?.hasClass?.('is-on'), true, 'Overview defaults to stream view on 35 active AI days');
      assert.equal(buttonsByText.get('30天')?.hasClass?.('is-on'), true, 'Overview defaults to 30天 range');

      // Switch to 多日钟盘 -> preserves dial defaults (一天 + 2D caption + 2.5D hidden caption)
      buttonsByText.get('多日钟盘').onclick();
      buttonsByText.clear();
      captionEl = null;
      walkOv(ovView.contentEl);
      assert.equal(buttonsByText.get('一天')?.hasClass?.('is-on'), true, 'Overview multi-day dial defaults to 一环 = 一天');
      assert.ok(captionEl && captionEl.text.length > 0 && captionEl.style.display !== 'none', '2D dial shows caption text');

      // Switch to 2.5D -> caption hidden & cleared
      buttonsByText.get('2.5D').onclick();
      buttonsByText.clear();
      walkOv(ovView.contentEl);
      assert.equal(captionEl.text, '', '2.5D dial clears caption text');
      assert.equal(captionEl.style.display, 'none', '2.5D dial hides caption element');

      // Switch to 周期螺旋 -> defaults to 季 (and remains captionless in 2.5D)
      buttonsByText.get('周期螺旋').onclick();
      buttonsByText.clear();
      walkOv(ovView.contentEl);
      assert.equal(buttonsByText.get('季')?.hasClass?.('is-on'), true, 'Overview cycle defaults to 季');
      assert.equal(captionEl.text, '', '2.5D cycle hides caption text');

      await ovView.onClose();
    } finally {
      ctx.document = prevDocOv;
      ctx.AbortController = prevAc;
    }

    // 10. Startup _proInit + refreshOnlinePro must never deadlock when spiralDepth25d=true and unlicensed
    const prevWin10 = ctx.window;
    const prevDoc10 = ctx.document;
    try {
      const fakeDoc10 = { body: { style: { setProperty() {}, removeProperty() {} }, querySelectorAll: () => [] } };
      ctx.document = fakeDoc10;
      ctx.window = {
        ...(prevWin10 || {}),
        document: fakeDoc10,
        MutationObserver: class { observe() {} disconnect() {} },
        setInterval: () => 1,
        clearInterval: () => {},
        setTimeout: () => 1,
        clearTimeout: () => {},
      };
      const pInit = Object.create(Plugin.prototype);
      let refreshViewsCalls = 0;
      pInit.manifest = { id: 'nautilus-spiral', version: '2.8.10', dir: '.obsidian/plugins/nautilus-spiral' };
      pInit.app = {
        vault: {
          configDir: '.obsidian',
          adapter: { stat: async () => null, read: async () => { throw new Error('ENOENT'); } },
          on: () => ({}),
          getAbstractFileByPath: () => null,
        },
        workspace: { getLeavesOfType: () => [], on: () => ({}), onLayoutReady: () => {} },
      };
      pInit.loadData = async () => ({ spiralDepth25d: true });
      pInit.saveData = async () => {};
      pInit.applyColors = () => {};
      pInit.journalDetect = () => ({ folder: '', format: 'YYYY-MM-DD', from: 'default' });
      pInit.pruneLogs = () => {};
      pInit.registerInterval = () => {};
      pInit.registerView = () => {};
      pInit.registerSpiralEmbeds = () => {};
      pInit.addRibbonIcon = () => {};
      pInit.actions = () => [];
      pInit.registerEvent = () => {};
      pInit.registerEditorExtension = () => {};
      pInit.registerMarkdownPostProcessor = () => {};
      pInit.addSettingTab = () => {};
      pInit.registerObsidianProtocolHandler = () => {};
      pInit.setupStatusBar = () => {};
      pInit.addStatusBarItem = () => ({ setText() {}, onclick: null });
      pInit.setupStatus = () => {};
      pInit.tick = () => {};
      pInit.refreshReviewViews = () => { refreshViewsCalls++; };
      pInit._proActivation = { async read() { return null; } };
      pInit.addCommand = () => {};
      pInit.register = () => {};
      await pInit.onload();
      const timeoutErr = new Promise((_, rej) => setTimeout(() => rej(new Error('_proInit deadlock timeout')), 500));
      await Promise.race([pInit._proInit, timeoutErr]);
      await Promise.race([pInit.refreshOnlinePro({ maxAgeMs: 55_000 }), timeoutErr]);
      assert.ok(refreshViewsCalls >= 1, 'post-init 2.5D reconciliation triggers refreshReviewViews without deadlocking');
      pInit._unloaded = true;
    } finally {
      ctx.window = prevWin10;
      ctx.document = prevDoc10;
    }

    // 11. Custom sliding window review (computePeriodReviewDashboard + SpiralReviewView shared timeline & range presets)
    {
      const makeMutableMoment = (input, _fmt) => {
        let d;
        if (input && typeof input.valueOf === 'function') {
          d = new Date(input.valueOf());
        } else if (typeof input === 'string') {
          const m = /^(\d{4})[-_](\d{2})[-_](\d{2})$/.exec(input.trim());
          d = m ? new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0) : new Date(input);
        } else {
          d = input instanceof Date ? new Date(input.getTime()) : new Date(2026, 11, 14, 12, 0, 0);
        }
        const pad2 = (n) => String(n).padStart(2, '0');
        const ymd = () => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
        const api = {
          format(f = 'YYYY_MM_DD') {
            if (f === 'YYYY-MM-DD') return ymd();
            if (f === 'HH:mm') return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
            if (f === 'YYYY/MM/DD') return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
            if (f === 'M/D') return `${d.getMonth() + 1}/${d.getDate()}`;
            return `${d.getFullYear()}_${pad2(d.getMonth() + 1)}_${pad2(d.getDate())}`;
          },
          isoWeekYear: () => d.getFullYear(),
          isoWeek() {
            const jan1 = new Date(d.getFullYear(), 0, 1);
            return Math.ceil((((d - jan1) / 86400000) + jan1.getDay() + 1) / 7);
          },
          day: () => d.getDay(),
          hours: () => d.getHours(),
          minutes: () => d.getMinutes(),
          year: () => d.getFullYear(),
          month: () => d.getMonth(),
          date: () => d.getDate(),
          valueOf: () => d.getTime(),
          isValid: () => !Number.isNaN(d.getTime()),
          isSame: (other) => Boolean(other && ymd() === other.format('YYYY-MM-DD')),
          isAfter: (other) => Boolean(other && ymd() > other.format('YYYY-MM-DD')),
          isBefore: (other) => Boolean(other && ymd() < other.format('YYYY-MM-DD')),
          clone: () => makeMutableMoment(new Date(d.getTime())),
          add(n, unit = 'days') {
            const u = String(unit).toLowerCase();
            if (u.startsWith('month')) d.setMonth(d.getMonth() + n);
            else if (u.startsWith('week')) d.setDate(d.getDate() + n * 7);
            else d.setDate(d.getDate() + n);
            return api;
          },
          subtract(n, unit = 'days') { return api.add(-n, unit); },
          startOf(unit = 'day') {
            const u = String(unit).toLowerCase();
            if (u === 'month') d.setDate(1);
            else if (u === 'isoweek' || u === 'week') {
              const shift = (d.getDay() + 6) % 7;
              d.setDate(d.getDate() - shift);
            }
            d.setHours(0, 0, 0, 0);
            return api;
          },
          endOf(unit = 'day') {
            const u = String(unit).toLowerCase();
            if (u === 'month') {
              d.setMonth(d.getMonth() + 1, 0);
            } else if (u === 'isoweek' || u === 'week') {
              const shift = (d.getDay() + 6) % 7;
              d.setDate(d.getDate() + (6 - shift));
            }
            d.setHours(23, 59, 59, 999);
            return api;
          },
          diff(other) {
            const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
            const b = new Date(
              other?.year ? other.year() : d.getFullYear(),
              other?.month ? other.month() : d.getMonth(),
              other?.date ? other.date() : d.getDate(),
            );
            return Math.round((a - b) / 86400000);
          },
        };
        return api;
      };
      const prevMoment11 = OB.moment;
      OB.moment = (input, fmt) => makeMutableMoment(input || '2026-12-14', fmt);
      try {
      const todayKey = '2026-12-14';
      const noteFiles = new Map();
      const customAiDays = {};
      for (let d = 1; d <= 14; d++) {
        const ymd = `2026-12-${String(d).padStart(2, '0')}`;
        const fObj = Object.assign(new OB.TFile(`日记/${ymd}.md`), { stat: { mtime: 1000 + d }, extension: 'md' });
        noteFiles.set(fObj.path, {
          file: fObj,
          content: `- DONE 09:00-10:00 #编程 阶段任务 ${d}\n`,
        });
        customAiDays[ymd] = {
          wall: 30, agent: 30, out: 1000, fresh: 200, cached: 100, calls: 2, prompts: 1,
          segs: [[540, 570]],
          by: { claude: { wall: 30, agent: 30, out: 1000, segs: [[540, 570]] } },
          proj: { 'alpha-proj': { min: 30, out: 1000, agents: { claude: 30 } } },
          list: [{ sid: `c-${d}`, agent: 'claude', dir: 'alpha-proj', min: 30, out: 1000, segs: [[540, 570]] }],
        };
      }
      // Equal-length preceding window baseline (2026-11-17..2026-11-30)
      for (let d = 17; d <= 30; d++) {
        const ymd = `2026-11-${String(d).padStart(2, '0')}`;
        customAiDays[ymd] = {
          wall: 15, agent: 15, out: 500, fresh: 0, cached: 0, calls: 1, prompts: 1,
          segs: [[600, 615]],
          by: { claude: { wall: 15, agent: 15, out: 500, segs: [[600, 615]] } },
          proj: { 'alpha-proj': { min: 15, out: 500, agents: { claude: 15 } } },
          list: [{ sid: `p-${d}`, agent: 'claude', dir: 'alpha-proj', min: 15, out: 500, segs: [[600, 615]] }],
        };
      }
      const customPlugin = Object.create(Plugin.prototype);
      customPlugin.settings = { ...DEFAULTS, folder: '日记', format: 'YYYY-MM-DD', showAi: true, reviewReasons: {} };
      customPlugin.today = () => makeMutableMoment(todayKey);
      customPlugin.journalPath = (m) => `日记/${m.format('YYYY-MM-DD')}.md`;
      customPlugin.autoKeys = () => new Set();
      customPlugin.deckJournalBindings = () => [];
      customPlugin.agentDeck = () => null;
      customPlugin.agentDeckBridge = null;
      customPlugin.loadPomodoroHistory = async () => [];
      customPlugin.gameSegsFor = async () => [];
      customPlugin.aiUsage = async () => ({ days: customAiDays, agents: { claude: { id: 'claude', name: 'Claude', short: 'Claude' } } });
      customPlugin.readLiveContent = async (f) => noteFiles.get(f.path)?.content || '';
      customPlugin.app = {
        vault: {
          getAbstractFileByPath: (p) => noteFiles.get(p)?.file || null,
          cachedRead: async (f) => noteFiles.get(f.path)?.content || '',
          adapter: { read: async () => '{}' },
        },
      };
      const customRev = await customPlugin.computePeriodReview('custom', 0, { endDate: '2026-12-14', days: 14 });
      assert.equal(customRev.mode, 'custom');
      assert.equal(customRev.daysCount, 14);
      assert.equal(customRev.startDate, '2026-12-01');
      assert.equal(customRev.endDate, '2026-12-14');
      assert.equal(customRev.activeDays, 14);
      const alphaProj = customRev.agentInsights.projects.find((p) => p.name === 'alpha-proj');
      assert.equal(alphaProj?.agentMin, 420);
      assert.equal(alphaProj?.deltaPct, 100, 'compares against equal-length preceding 14d window (420 vs 210 = +100%)');
      assert.match(C.formatReviewMarkdown(customRev, customPlugin.settings), /自定义复盘/);

      // SpiralReviewView mounts range selector + compact shared timeline and switches to custom window
      const prevDoc11 = ctx.document;
      const prevAc11 = ctx.AbortController;
      try {
        const fakeCtx11 = {
          setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
          setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, bezierCurveTo() {}, quadraticCurveTo() {},
          closePath() {}, arc() {}, rect() {}, roundRect() {}, clip() {},
          fillRect() {}, drawImage() {}, fill() {}, stroke() {}, strokeText() {}, fillText() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
          measureText: (s) => ({ width: String(s || '').length * 6.5 }),
        };
        const fakeDoc11 = {
          body: null,
          defaultView: {
            devicePixelRatio: 1,
            innerWidth: 1200,
            matchMedia: (q) => ({ matches: String(q).includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} }),
            getComputedStyle: () => ({ fontFamily: 'sans-serif', getPropertyValue: () => '' }),
            requestAnimationFrame: (cb) => { cb(1000); return 1; },
            cancelAnimationFrame() {},
          },
          createElement: (tag) => wrapDom11(makeMockEl(tag)),
          createElementNS: (_ns, tag) => wrapDom11(makeMockEl(tag)),
          createTextNode: (txt) => ({ nodeType: 3, text: String(txt ?? ''), textContent: String(txt ?? '') }),
        };
        const wrapDom11 = (node) => {
          node.ownerDocument = fakeDoc11;
          node.dataset = node.dataset || {};
          node.isConnected = true;
          node.clientWidth = 640;
          if (!node.addEventListener) node.addEventListener = () => {};
          if (!node.removeEventListener) node.removeEventListener = () => {};
          if (!node.remove) node.remove = () => {};
          if (!node.replaceChildren) node.replaceChildren = () => { node.children = []; };
          if (!node.querySelector) node.querySelector = () => null;
          if (!node.querySelectorAll) node.querySelectorAll = () => [];
          if (!node.getBoundingClientRect) node.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 180 });
          if (String(node.tagName).toUpperCase() === 'CANVAS') node.getContext = () => fakeCtx11;
          const origCreate = node.createEl.bind(node);
          node.createEl = (t, o = {}) => wrapDom11(origCreate(t, o));
          node.createDiv = (o = {}) => node.createEl('div', o);
          node.createSpan = (o = {}) => node.createEl('span', o);
          return node;
        };
        fakeDoc11.body = wrapDom11(makeMockEl('body'));
        ctx.document = fakeDoc11;
        ctx.AbortController = globalThis.AbortController;

        const periodCalls = [];
        const modelDays = Array.from({ length: 30 }, (_, idx) => {
          const date = `2026-11-${String(idx + 15).padStart(2, '0')}`;
          const fixedDate = idx < 16 ? date : `2026-12-${String(idx - 15).padStart(2, '0')}`;
          return { i: idx, date: fixedDate, wd: idx % 7, has: true, vol: 60, humanMin: 60, aiMin: 30, mainDone: 1, doneN: 1, cover: 'seg' };
        });
        const dayIdxMap = new Map(modelDays.map((d, i) => [d.date, i]));
        const sharedPlugin = {
          settings: { ...DEFAULTS, reviewDefaultMode: 'week', reviewDisplayMode: 'full' },
          today: () => makeMutableMoment('2026-12-14'),
          agentDeck: () => null,
          checkProScope: () => ({ allowed: true, mode: 'trial' }),
          saveSoon() {},
          openLine() {},
          computePeriodReview: async (mode, offset, rangeOpts) => {
            periodCalls.push({ mode, offset, rangeOpts });
            if (mode === 'custom') {
              return { ...customRev, mode: 'custom', startDate: '2026-11-15', endDate: '2026-12-14', daysCount: 30 };
            }
            return { ...customRev, mode: 'week', startDate: '2026-12-08', endDate: '2026-12-14', daysCount: 7 };
          },
          loadOverview: async () => ({
            model: { days: modelDays, dayIdxMap },
            loadedDays: 30,
            totalDays: 30,
            done: true,
          }),
        };
        const rView = new C.SpiralReviewView({ view: null }, sharedPlugin);
        rView.app = { vault: { getAbstractFileByPath: () => null } };
        rView.contentEl = wrapDom11(makeMockEl('div'));
        await rView.render();
        await new Promise((r) => setTimeout(r, 10));

        const walk = (n, fn) => { fn(n); for (const ch of n.children || []) walk(ch, fn); };
        const revTlCard = [];
        const rangeBtns = new Map();
        const resizeHits = [];
        walk(rView.contentEl, (n) => {
          if (n.hasClass?.('naut-rev-tl-card')) revTlCard.push(n);
          if (n.hasClass?.('naut-seg-ctrl') && n.hasClass?.('naut-rev-range-seg')) {
            for (const ch of n.children || []) {
              if (ch.tag === 'button') rangeBtns.set(ch.text, ch);
            }
          }
          if (n.attrs?.class === 'naut-ov-tl-edge-hit') resizeHits.push(n.attrs?.['data-resize']);
        });
        assert.equal(revTlCard.length, 1);
        assert.equal(revTlCard[0].hasClass('is-hidden'), false, 'Period Review displays shared timeline when history has >=2 active days');
        assert.deepEqual([...rangeBtns.keys()], ['7天', '30天', '60天', '自定义']);
        assert.deepEqual(resizeHits, ['start', 'end'], 'shared timeline renders left/right resize edge handles');

        rangeBtns.get('30天').onclick();
        await new Promise((r) => setTimeout(r, 10));
        assert.equal(rView.mode, 'custom');
        assert.equal(rView.customRange?.endDate, '2026-12-14');
        assert.equal(rView.customRange?.days, 30);
        assert.equal(periodCalls.at(-1)?.mode, 'custom');
        assert.equal(periodCalls.at(-1)?.rangeOpts?.days, 30);
        let hasDupStreamCard = false;
        let hasStreamJumpBtn = false;
        walk(rView.contentEl, (n) => {
          if (n.hasClass?.('naut-rev-stream-card')) hasDupStreamCard = true;
          if (n.tag === 'button' && n.hasClass?.('naut-mini-btn') && n.text === '流向图 →') hasStreamJumpBtn = true;
        });
        assert.equal(hasDupStreamCard, false, 'duplicate compact stream preview card removed from Period Review');
        assert.equal(hasStreamJumpBtn, true, 'hero card keeps lightweight streamgraph shortcut button');
        await rView.onClose();

        // Agent Deck companion install/update prompt on board buttons when missing / outdated / ready
        const findButtonsByText = (rootEl, txt) => {
          const out = [];
          walk(rootEl, (n) => { if (n.tag === 'button' && n.text === txt) out.push(n); });
          return out;
        };
        const collectAllText = (n) => [n?.text, ...(n?.children || []).map(collectAllText)].filter(Boolean).join('\n');
        const openedExternalUrls = [];
        const modalOpens = [];
        const origDeckOpen = C.AgentDeckCompanionModal.prototype.open;
        C.AgentDeckCompanionModal.prototype.open = function spyOpen() {
          this.onOpen();
          modalOpens.push(this);
        };
        try {
          // Case A: Agent Deck not installed -> hero row & signal still expose board buttons and open install modal
          const notInstalledPlugin = {
            ...sharedPlugin,
            loadOverview: undefined,
            settings: { ...DEFAULTS, reviewDisplayMode: 'full' },
            app: { plugins: { plugins: {}, manifests: {} }, vault: { getAbstractFileByPath: () => null } },
            host: { openExternalUrl: (u) => openedExternalUrls.push(u) },
            computePeriodReview: async () => ({
              ...customRev,
              mode: 'custom',
              startDate: '2026-11-15',
              endDate: '2026-12-14',
              daysCount: 30,
              agentInsights: {
                ...customRev.agentInsights,
                projects: [{ key: 'alpha-proj', name: 'alpha-proj', agentMin: 420, tokens: 12000, sessions: 3, turns: 12 }],
                deckProjects: [{ name: 'alpha-proj', priority: 'A', cwd: '/repo/alpha', notePath: 'Alpha.md', agentMin: 5 }],
              },
            }),
          };
          const vNoDeck = new C.SpiralReviewView({ view: null }, notInstalledPlugin);
          vNoDeck.app = notInstalledPlugin.app;
          vNoDeck.contentEl = wrapDom11(makeMockEl('div'));
          await vNoDeck.render();
          const boardBtnsA = findButtonsByText(vNoDeck.contentEl, '看板');
          assert.ok(boardBtnsA.length >= 1, '看板 button stays visible even when Agent Deck is not installed');
          boardBtnsA[0].onclick({ stopPropagation() {} });
          assert.equal(modalOpens.length, 1);
          const modalTxtA = collectAllText(modalOpens[0].contentEl);
          assert.ok(modalTxtA.includes('https://obsidian.md/plugins?id=agent-deck'), 'install modal shows Community Plugins URL');
          const installBtnA = findButtonsByText(modalOpens[0].contentEl, '在社区插件市场安装 ↗')[0];
          assert.ok(installBtnA);
          installBtnA.onclick();
          assert.equal(openedExternalUrls.at(-1), 'obsidian://show-plugin?id=agent-deck');

          // Case B1: Agent Deck v1.25.2 (too old, no openProjectTaskBoard) -> shows update modal without fallback button
          const oldDeckPlugin = {
            ...notInstalledPlugin,
            agentDeck: () => ({ manifest: { id: 'agent-deck', version: '1.25.2' } }),
          };
          C.openAgentDeckBoardOrPrompt(oldDeckPlugin, { project: 'alpha-proj' });
          assert.equal(modalOpens.length, 2);
          const modalTxtB1 = collectAllText(modalOpens[1].contentEl);
          assert.ok(modalTxtB1.includes('v1.25.2') && modalTxtB1.includes(C.AGENT_DECK_MIN_REVIEW_VERSION));
          assert.equal(findButtonsByText(modalOpens[1].contentEl, '仍尝试打开当前看板').length, 0);

          // Case B2: Agent Deck v1.26.1 (has board API, older than 1.26.2) -> shows update modal + fallback open button
          const fallbackArgs = [];
          const deck1261 = { manifest: { id: 'agent-deck', version: '1.26.1' }, openProjectTaskBoard: (o) => fallbackArgs.push(o) };
          C.openAgentDeckBoardOrPrompt({ ...notInstalledPlugin, agentDeck: () => deck1261 }, { project: 'alpha-proj' });
          assert.equal(modalOpens.length, 3);
          const fbBtn = findButtonsByText(modalOpens[2].contentEl, '仍尝试打开当前看板')[0];
          assert.ok(fbBtn);
          fbBtn.onclick();
          assert.deepEqual(fallbackArgs[0], { project: 'alpha-proj' });

          // Case C: Agent Deck >= 1.26.2 ready -> opens board directly without modal
          const directArgs = [];
          const deckReady = { manifest: { id: 'agent-deck', version: C.AGENT_DECK_MIN_REVIEW_VERSION }, openProjectTaskBoard: (o) => directArgs.push(o) };
          const didOpen = C.openAgentDeckBoardOrPrompt({ ...notInstalledPlugin, agentDeck: () => deckReady }, { project: 'alpha-proj' });
          assert.equal(didOpen, true);
          assert.equal(modalOpens.length, 3, 'ready Agent Deck skips prompt modal');
          assert.deepEqual(directArgs[0], { project: 'alpha-proj' });
        } finally {
          C.AgentDeckCompanionModal.prototype.open = origDeckOpen;
        }
      } finally {
        ctx.document = prevDoc11;
        ctx.AbortController = prevAc11;
      }
      } finally {
        OB.moment = prevMoment11;
      }
    }
  }
  console.log('PASS 7-9. 复盘默认周期、卡片显隐、自定义归因胶囊、openReviewView、Pro 门控 UI 与纵览默认视图验证通过');
})();
