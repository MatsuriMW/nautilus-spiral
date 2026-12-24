const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DEFAULT_SOURCE, loadBuiltBundle } = require('./helpers.cjs');

const source = DEFAULT_SOURCE;
const cssPath = path.join(path.dirname(source), 'styles.css');
const { Plugin, core, OB } = loadBuiltBundle(source, {
  lang: 'zh',
  obOverrides: {
    moment: (key, format) => ({
      isValid: () => format === 'YYYY-MM-DD' && /^\d{4}-\d{2}-\d{2}$/.test(key),
      format: () => String(key || '').replaceAll('-', '_'),
    }),
  },
});
const { DEFAULTS, parseJournal, parseLink, mainOf, markMain, applyWork, dayReview, schedule, taskStatus, statusCls, toKeyword, taskPriority, toPriority, cycleUpNextStatus, UP_NEXT_MENU_GROUPS, UP_NEXT_PRIORITY_ITEMS, AiSessionsModal, projectAiDay } = core;

{
  const p = Object.create(Plugin.prototype);
  const opens = [];
  p.app = { plugins: { plugins: { 'agent-deck': {
    settings: { autoLogState: { '2026_11_20': { session: { key: '对话标题' } } } },
    openSessionBySid: (sid, agent) => opens.push([sid, agent]),
  } } } };
  p.settings = { format: 'YYYY-MM-DD' };
  assert.ok(p.autoKeys('2026-11-20').has('对话标题'), 'daily note filename format must not affect Agent Deck ownership');
  p.app.plugins.plugins['agent-deck'].settings.taskBindings = {
    'other-session': { sid: 'other-session', path: '日记/2026-11-21.md', blockId: 'ad-other' },
    [ 'manual-session' ]: { path: '日记/2026-11-20.md', blockId: 'ad-manual' },
  };
  const bindings = p.deckJournalBindings('2026-11-20', '日记/2026-11-20.md');
  assert.equal(bindings.get('manual-session')?.blockId, 'ad-manual');
  assert.ok(!bindings.has('other-session'));

  const buttons = [];
  const node = { createDiv: () => node, createEl: (_tag, options) => {
    const button = { text: options.text };
    buttons.push(button);
    return button;
  } };
  const modal = new AiSessionsModal(p, '验收', []);
  modal.close = () => {};
  modal.session(node, { sid: '11111111-2222-4333-8444-555555555555', agent: 'codex', app: 'Codex Desktop' });
  const primary = buttons.find(button => button.text === '打开会话');
  assert.ok(primary, 'the session list uses Agent Deck instead of defaulting desktop Codex to Terminal');
  primary.onclick();
  assert.deepEqual(opens, [['11111111-2222-4333-8444-555555555555', 'codex']]);

  p.settings = { dayCutoff: 0, dayStart: 8, dayEnd: 32, folder: '日记', format: 'YYYY/MM/DD' };
  assert.equal(p.journalDayCutoff(), 0, 'midnight is a valid option');
  p.settings.dayCutoff = 4.5;
  assert.equal(p.journalDayCutoff(), 4.5, 'the cutoff remains editable');
  assert.equal(p.journalKey({path:'日记/2026/11/20.md'}), '2026/11/20');
  const row = { segs:[[120,135]], wall:15, out:20 };
  const day = { ...row, by:{codex:row}, list:[row] };
  const unshifted = projectAiDay(day, {...p.settings, dayCutoff:0});
  assert.equal(JSON.stringify(unshifted.by.codex.segs), JSON.stringify([[120,135]]), 'dayCutoff=0 keeps 02:00-02:15 in morning');
  assert.equal(JSON.stringify(unshifted.list[0].segs), JSON.stringify([[120,135]]));
  const projected = projectAiDay(day, {...p.settings, dayCutoff:4.5});
  assert.equal(JSON.stringify(projected.by.codex.segs), JSON.stringify([[1560,1575]]));
  assert.equal(JSON.stringify(projected.list[0].segs), JSON.stringify([[1560,1575]]));
  assert.equal(JSON.stringify(day.segs), JSON.stringify([[120,135]]), 'visual wrapping leaves measured data intact');
  assert.equal(projected.wall, 15);
}

// 1. parseJournal 提取各任务状态关键词与复选框状态
const items = parseJournal([
  '- TODO 买牛奶 10m',
  '- DOING 写代码 30m',
  '- PAUSED 调样式 15m',
  '- WAITING 等接口 15m',
  '- SUSPENDED 暂缓重构 20m',
  '- TOREVIEW 🤖 审阅改动 15m',
  '- NEEDOK 🤖 审批命令 10m',
  '- ERRORED 🤖 排查失败 10m',
  '- HITLIMIT 🤖 限额等待 10m',
  '- QUEUED 🤖 排队续跑 10m',
  '- DELEGATED 🤖 委派调研 20m',
  '- DONE 10:00-10:30 晨会',
  '- [ ] 复选待办 10m',
  '- [/] 复选进行 10m',
  '- [x] 复选完成 10m',
].join('\n'), DEFAULTS);

assert.deepEqual(
  Array.from(items, (it) => it.kw),
  ['TODO', 'DOING', 'PAUSED', 'WAITING', 'SUSPENDED', 'TOREVIEW', 'NEEDOK', 'ERRORED', 'HITLIMIT', 'QUEUED', 'DELEGATED', 'DONE', 'TODO', 'DOING', 'DONE']
);
assert.deepEqual(
  Array.from(items, (it) => taskStatus(it)),
  ['todo', 'doing', 'paused', 'waiting', 'suspended', 'toreview', 'needok', 'errored', 'hitlimit', 'queued', 'delegated', 'done', 'todo', 'doing', 'done']
);
console.log('PASS parseJournal 与 taskStatus 覆盖全部任务状态');

// 2. Agent Deck 实时会话状态联动与优先级
const doingItem = items.find((it) => it.kw === 'DOING');
const pausedItem = items.find((it) => it.kw === 'PAUSED');
const doneItem = items.find((it) => it.kw === 'DONE');
assert.equal(taskStatus(doingItem, 'wait'), 'toreview', 'Agent Deck wait 实时覆盖 DOING');
assert.equal(taskStatus(doingItem, 'needs-approval'), 'needok', 'Agent Deck needs-approval 实时覆盖 DOING');
assert.equal(taskStatus(doingItem, 'error'), 'errored', 'Agent Deck error 实时覆盖 DOING');
assert.equal(taskStatus(doingItem, 'limit'), 'hitlimit', 'Agent Deck limit 实时覆盖 DOING');
assert.equal(taskStatus(doingItem, 'queued'), 'queued', 'Agent Deck queued 实时覆盖 DOING');
assert.equal(taskStatus(pausedItem, 'run'), 'paused', '用户手动 PAUSED 不被 Agent Deck 覆盖');
assert.equal(taskStatus(doneItem, 'run'), 'done', '已完成任务不被 Agent Deck 覆盖');

// TODO 态的主线/重要/事件保留原色；非 TODO 状态则随状态色变化
assert.equal(statusCls({ kind: 'task', state: 'open', kw: 'TODO', main: true }, 'naut-kw-'), '');
assert.equal(statusCls({ kind: 'task', state: 'open', kw: 'DOING', main: true }, 'naut-kw-'), ' naut-kw-doing');
assert.equal(statusCls({ kind: 'task', state: 'open', kw: 'TODO' }, 'naut-kw-'), ' naut-kw-todo');
if (/\bREVIEW_RE\b/.test(fs.readFileSync(source, 'utf8'))) {
  assert.equal(statusCls({ kind: 'task', state: 'done', kw: 'DONE', label: '复习卡片 20 张' }, 'naut-kw-'), '', '复习卡片保留青色');
}
assert.equal(statusCls({ kind: 'event', state: 'open', kw: 'DOING', cal: { color: '#123456' } }, 'naut-kw-'), '', '日历事件保留日历颜色');
console.log('PASS statusCls 联动 Agent Deck 实时状态并保留主线/复习/日历例外');

// 3. styles.css 色板与 Agent Deck keyword.css 一致
const css = fs.readFileSync(cssPath, 'utf8');
const expectedColors = {
  doing: '#c8635f',
  done: '#629c7f',
  paused: '#b39a3e',
  waiting: '#8f7fb6',
  suspended: '#a17f66',
  toreview: '#6fa9b8',
  needok: '#bf7a45',
  errored: '#93606b',
  hitlimit: '#8a5a8c',
  queued: '#6f86a8',
  delegated: '#5b9690',
};
for (const [k, hex] of Object.entries(expectedColors)) {
  assert.ok(css.includes(`--naut-kw-${k}: ${hex};`), `styles.css 应包含 --naut-kw-${k}: ${hex}`);
  assert.ok(new RegExp(`\\[data-naut-tone=["']?kw-${k}["']?\\]`).test(css), `styles.css 应包含 [data-naut-tone=kw-${k}]`);
}
console.log('PASS styles.css 状态色板与 Agent Deck 完全一致');

// 4. activate(focus, forceLeft)：安装后强制在左侧打开并展开左侧栏
(async () => {
  const leftSplit = { collapsed: true, expanded: 0, expand() { this.collapsed = false; this.expanded++; } };
  const rightSplit = {};
  let detached = 0;
  let createdInLeft = 0;
  let revealed = null;
  const wrongLeaf = { getRoot: () => rightSplit, detach() { detached++; } };
  const newLeftLeaf = {
    getRoot: () => leftSplit,
    parent: { selected: null, selectTab(l) { this.selected = l; } },
    async setViewState(st) { this.viewState = st; },
  };
  const p = Object.create(Plugin.prototype);
  p.app = {
    workspace: {
      leftSplit,
      getLeavesOfType: () => [wrongLeaf],
      getLeftLeaf: (split) => { createdInLeft++; return split ? newLeftLeaf : null; },
      revealLeaf: (l) => { revealed = l; },
    },
  };
  const leaf = await p.activate(true, true);
  assert.equal(detached, 1, '非左侧栏的旧面板应被移除');
  assert.equal(createdInLeft, 2, 'getLeftLeaf(false) 为空时应回退到 getLeftLeaf(true)');
  assert.equal(leaf, newLeftLeaf);
  assert.equal(newLeftLeaf.viewState.type, 'nautilus-spiral');
  assert.equal(leftSplit.collapsed, false, '应强制展开折叠的左侧栏');
  assert.equal(leftSplit.expanded, 1);
  assert.equal(revealed, newLeftLeaf);

  // focus = false 时同样展开左侧栏并选中 tab
  leftSplit.collapsed = true;
  p.app.workspace.getLeavesOfType = () => [newLeftLeaf];
  await p.activate(false, true);
  assert.equal(leftSplit.collapsed, false);
  assert.equal(newLeftLeaf.parent.selected, newLeftLeaf);
  console.log('PASS activate(focus, forceLeft) 强制在左侧打开并展开左侧栏');

  // 5. 「接下来」三段循环：原状态 → DONE → SUSPENDED → 原状态；以及右键菜单状态切换
  const orig = '- DOING 21:30 [#A] 写代码 30m';
  const step1 = cycleUpNextStatus(orig, null, '22:10');
  assert.equal(step1.nextKw, 'DONE');
  assert.equal(step1.nextRaw, '- DONE 21:30-22:10 [#A] 写代码 30m');
  assert.equal(step1.origRaw, orig);

  const step2 = cycleUpNextStatus(step1.nextRaw, step1.origRaw, '22:10');
  assert.equal(step2.nextKw, 'SUSPENDED');
  assert.equal(step2.nextRaw, '- SUSPENDED [#A] 写代码 30m');
  assert.equal(step2.origRaw, orig);

  const step3 = cycleUpNextStatus(step2.nextRaw, step2.origRaw, '22:10');
  assert.equal(step3.nextKw, 'DOING');
  assert.equal(step3.nextRaw, orig, '第三下应无损恢复原状态');
  assert.equal(step3.origRaw, null);

  assert.equal(toKeyword('- TODO 买牛奶 10m', 'WAITING', '22:10'), '- WAITING 买牛奶 10m');
  assert.equal(toKeyword('- TODO 买牛奶 10m', 'FAILED', '22:10'), '- FAILED 买牛奶 10m');
  assert.equal(toKeyword('- TODO 买牛奶 10m', 'TOREVIEW', '22:10'), '- TOREVIEW 买牛奶 10m');
  assert.equal(toKeyword('- TODO 买牛奶 10m', 'DOING', '22:10'), '- DOING 22:10 买牛奶 10m');
  assert.equal(toKeyword('- todo a 写稿 30m', 'DONE', '22:10'), '- DONE 22:10 [#A] 写稿 30m', '简写 todo a 切状态应展开为 [#A] 不残留原词');
  assert.equal(toKeyword('- DONE [#A] 21:30-22:10 写代码 30m', 'SUSPENDED', '22:15'), '- SUSPENDED [#A] 写代码 30m', 'DONE 优先级在前的时间段应干净剥离');
  assert.equal(toKeyword('- DONE 22:10 买牛奶 10m', 'DONE', '22:15'), '- DONE 22:10 买牛奶 10m', '同状态切换应幂等不改时间戳');
  assert.equal(toKeyword('- PAUSED 🤖 19:17-19:23 写稿 30m', 'TODO', '22:15'), '- TODO 🤖 写稿 30m', 'PAUSED 记录时段切回 TODO 时必须剥离，保留 🤖');
  assert.equal(toKeyword('- DOING 🤖 14:05 写稿 30m', 'DONE', '15:00'), '- DONE 14:05-15:00 🤖 写稿 30m', 'DOING 🤖 后的开始时间应识别并保留 🤖');
  assert.equal(toKeyword('- TODO 14:00-15:00 开会', 'DOING', '13:55'), '- DOING 13:55 14:00-15:00 开会', 'TODO 固定事件预约时段不可误剥');
  assert.equal(toKeyword('- LATER 买牛奶 10m', 'TODO', '22:15'), '- LATER 买牛奶 10m', '等价别名切换应幂等');
  const yesStep = cycleUpNextStatus('- YES 写稿 10m', null, '22:15');
  assert.equal(yesStep.nextKw, 'SUSPENDED', 'YES 归为 DONE，点击应直接切去 SUSPENDED');
  assert.equal(yesStep.nextRaw, '- SUSPENDED 写稿 10m');
  const menuKws = Array.from(UP_NEXT_MENU_GROUPS.flat(), ([k]) => k);
  assert.deepEqual(
    menuKws,
    ['DONE', 'CANCELLED', 'FAILED', 'SUSPENDED', 'TODO', 'DOING', 'PAUSED', 'WAITING'],
    '右键菜单人工状态顺序应为 DONE/CANCELLED/FAILED/SUSPENDED 在前',
  );
  for (const k of ['TOREVIEW', 'NEEDOK', 'DELEGATED', 'QUEUED', 'HITLIMIT', 'ERRORED']) {
    assert.ok(!menuKws.includes(k), `右键菜单不应包含 AI 机器状态 ${k}`);
  }
  assert.deepEqual(Array.from(UP_NEXT_PRIORITY_ITEMS, ([p]) => p), ['A', 'B', 'C', ''], '右键菜单应提供 A/B/C/清除 重要程度');
  assert.equal(toPriority('- TODO 写周报 25m', 'A'), '- TODO [#A] 写周报 25m');
  assert.equal(toPriority('- TODO [#A] 写周报 25m', 'B'), '- TODO [#B] 写周报 25m');
  assert.equal(toPriority('- DOING 20:30 [#B] 写周报', 'A'), '- DOING 20:30 [#A] 写周报');
  assert.equal(toPriority('- TODO [#C] 写周报', ''), '- TODO 写周报');
  assert.equal(taskPriority('- DOING 20:30 [#B] 写周报'), 'B');
  assert.equal(taskPriority('- todo a 写周报'), 'A');
  console.log('PASS 「接下来」点击三段循环与右键菜单状态/重要程度切换');

  // 6. 母块/子块状态继承：母块无状态或 TODO 保留子块各自状态；母块为其他状态时覆盖带状态的子块
  const nested = parseJournal([
    '- 普通母块',
    '  - TODO 自由待办 10m',
    '  - DONE 自由完成 10m',
    '- TODO 容器任务',
    '  - DONE 已完成子步 10m',
    '  - DOING 进行中子步 15m',
    '- DOING 正在做的母块',
    '  - TODO 继承进行中 20m',
    '- SUSPENDED 搁置的母块',
    '  - DOING 继承搁置 20m',
    '  - 普通备注无状态',
    '- DONE 做完的母块',
    '  - TODO 继承完成 15m',
    '  - CANCELED 取消的子任务 30m',
    '    - TODO 取消子任务下的孙任务 10m',
    '    - ⏱ 09:00-09:30',
    '  - [-] 复选框取消的子任务 15m',
    '  - FAILED 失败的子任务 20m',
    '- DOING 正在做的母块二',
    '  - CANCELED 进行母块下取消子项 15m',
    '- CANCELLED 取消的母块',
    '  - TODO 跟着取消 15m',
    '- PAUSED 暂停的母块',
    '^parent-block-id',
    '  - 普通中间层',
    '    - TODO 孙块也继承暂停 10m',
  ].join('\n'), DEFAULTS);
  const byLabel = Object.fromEntries(nested.map((it) => [it.label, it]));
  assert.equal(byLabel['自由待办'].kw, 'TODO');
  assert.equal(byLabel['自由待办'].inheritedFrom, undefined);
  assert.equal(byLabel['自由完成'].kw, 'DONE');
  assert.equal(byLabel['已完成子步'].kw, 'DONE');
  assert.equal(byLabel['已完成子步'].state, 'done');
  assert.equal(byLabel['进行中子步'].kw, 'DOING');
  assert.equal(byLabel['进行中子步'].doing, true);
  assert.equal(byLabel['继承进行中'].kw, 'DOING');
  assert.equal(byLabel['继承进行中'].doing, true);
  assert.equal(byLabel['继承进行中'].inheritedFrom, byLabel['正在做的母块'].line);
  assert.equal(byLabel['继承搁置'].kw, 'SUSPENDED');
  assert.equal(byLabel['继承搁置'].suspended, true);
  assert.equal(byLabel['继承搁置'].doing, false);
  assert.equal(byLabel['普通备注无状态'], undefined, '无状态子块不会被强行变成任务');
  assert.equal(byLabel['继承完成'].kw, 'DONE');
  assert.equal(byLabel['继承完成'].state, 'done');
  assert.equal(byLabel['取消的子任务'], undefined, 'DONE 母块下的 CANCELED 子任务不得被复活');
  assert.equal(byLabel['取消子任务下的孙任务'], undefined, 'CANCELED 子任务下的孙任务必须随子树丢弃');
  assert.equal(byLabel['复选框取消的子任务'], undefined, 'DONE 母块下的 [-] 子任务不得被复活');
  assert.equal(byLabel['失败的子任务'], undefined, 'DONE 母块下的 FAILED 子任务不得被复活');
  assert.equal(byLabel['进行母块下取消子项'], undefined, 'DOING 母块下的 CANCELED 子项不得被复活');
  assert.equal(byLabel['跟着取消'], undefined, 'CANCELLED 母块下的子任务一起丢弃');
  assert.equal(byLabel['孙块也继承暂停'].kw, 'PAUSED');
  assert.equal(byLabel['孙块也继承暂停'].paused, true);
  assert.equal(byLabel['孙块也继承暂停'].inheritedFrom, byLabel['暂停的母块'].line);

  // schedule() 搁置列表不重复列 container 母块
  const plan = schedule(nested, DEFAULTS, 10 * 60, 0);
  assert.deepEqual(Array.from(plan.suspended, (t) => t.label), ['继承搁置'], '搁置列表应排除 container 母块避免重复');

  // mainOf() 与 parseJournal 遵守同一条母块/子块状态继承规则（含 [x] **01:44** 顺序与 ^block-id）
  const mainDoc = mainOf([
    '- [x] **01:44** 已完成的母块',
    '^done-block-id',
    '  - TODO [#A] 继承完成主线',
    '  - CANCELED [#A] 取消的主线子项',
    '  - FAILED [#A] 失败的主线子项',
    '- CANCELLED 取消的母块',
    '  - TODO [#A] 继承取消主线',
    '- TODO 容器主线',
    '  - DONE [#A] 保留完成子步',
    '  - DOING [#A] 保留进行子步',
  ].join('\n'));
  assert.equal(mainDoc.tasks.length, 4);
  assert.deepEqual(
    Array.from(mainDoc.tasks, (t) => [t.label, t.state]),
    [['继承完成主线', 'done'], ['失败的主线子项', 'failed'], ['保留完成子步', 'done'], ['保留进行子步', 'doing']]
  );
  const dropReview = dayReview(parseJournal([
    '- DONE [#A] 今日备研 110m',
    '  - DONE 学习刑法 50m',
    '    - ⏱ 00:04-00:39 · 共 35m',
    '  - CANCELED 英语长难句x1 30m',
  ].join('\n'), DEFAULTS), DEFAULTS);
  assert.equal(dropReview.summary.totalCount, 2, 'CANCELED 子任务不得计入 dayReview 总数');
  assert.equal(dropReview.summary.completedCount, 2, 'CANCELED 子任务不得计入 dayReview 已完成');
  assert.equal(dropReview.rows.some((r) => r.label === '英语长难句x1'), false, 'CANCELED 子任务不得进入 dayReview 列表');
  console.log('PASS 母块/子块状态继承（含 schedule 去重与 mainOf 一致性）验证通过');

  // 7. 🤖 AI 子块：不被非 DONE 母块覆盖、不把未写时长 TODO 母块变容器、母块标 DONE 时未完子块收口、showTimeRange=false 读 ⏱
  const aiChildDoc = parseJournal([
    '- DOING 正在做的日注 1h',
    '  - DONE 🤖 14:00-14:20 历史调研',
    '  - TOREVIEW 🤖 14:25-14:40 待验收改动',
    '- PAUSED 暂停的日注 1h',
    '  - DOING 🤖 15:00-15:15 跑回归测试',
    '- CANCELLED 放弃的方案',
    '  - DONE 🤖 13:00-13:20 保留调研记录',
    '- DONE 收口的日注',
    '  - DONE 🤖 11:00-11:15 已完子块',
    '  - TOREVIEW 🤖 11:20-11:35 未完子块',
    '- TODO 未写时长的日注',
    '  - DOING 🤖 16:00-16:15 异步调研',
    '- TODO 带子任务的人类容器',
    '  - TODO 普通人类子任务 15m',
  ].join('\n'), DEFAULTS);
  const byL = Object.fromEntries(aiChildDoc.map((it) => [it.label, it]));
  assert.equal(byL['🤖 历史调研'].state, 'done');
  assert.equal(byL['🤖 历史调研'].inheritedFrom, undefined);
  assert.equal(byL['🤖 待验收改动'].kw, 'TOREVIEW');
  assert.equal(byL['🤖 待验收改动'].paused, true);
  assert.equal(byL['🤖 待验收改动'].inheritedFrom, undefined);
  assert.equal(byL['🤖 跑回归测试'].kw, 'DOING');
  assert.equal(byL['🤖 跑回归测试'].doing, true);
  assert.equal(byL['🤖 跑回归测试'].inheritedFrom, undefined);
  assert.equal(byL['🤖 保留调研记录']?.state, 'done', 'CANCELLED 母块不得丢弃历史 DONE 🤖 子块');
  assert.equal(byL['🤖 已完子块'].state, 'done');
  assert.equal(byL['🤖 已完子块'].inheritedFrom, undefined);
  assert.equal(byL['🤖 未完子块'].state, 'done', 'DONE 母块应将未完成 🤖 子块收口为 done');
  assert.equal(byL['🤖 未完子块'].inheritedFrom, byL['收口的日注'].line);
  assert.equal(byL['未写时长的日注'].container, undefined, '挂 🤖 子块不把人工 TODO 降格为 container');
  assert.equal(byL['带子任务的人类容器'].container, true, '普通人类子任务仍触发 container');

  const aiMain = mainOf([
    '- DOING 人类母块',
    '  - DONE [#A] 🤖 历史主线调研',
    '  - TODO [#A] 🤖 进行中主线',
    '- DONE 完成母块',
    '  - TODO [#A] 🤖 未完主线子块',
  ].join('\n'));
  assert.deepEqual(
    Array.from(aiMain.tasks, (t) => [t.label, t.state]),
    [['🤖 历史主线调研', 'done'], ['🤖 进行中主线', 'open'], ['🤖 未完主线子块', 'done']]
  );

  // showTimeRange=false（母块无时段、子块带 - ⏱）的 DOING 🤖 在 applyWork 中正确读取实际耗时，并在 dayReview 中排除纯 AI 行
  const noRangeItems = parseJournal([
    '- DOING 🤖 **纯子块时段任务**',
    '  - ⏱ 10:00–10:25 · 共 25m · Codex',
  ].join('\n'), DEFAULTS);
  applyWork(noRangeItems, DEFAULTS, '2026_11_26', 11 * 60, 0);
  assert.deepEqual(Array.from(noRangeItems[0].worked[0]), [10 * 60, 10 * 60 + 25]);
  assert.equal(noRangeItems[0].spentToday, 25);
  const rev = dayReview(noRangeItems, DEFAULTS, { live: true, auto: new Set(['🤖 纯子块时段任务']) });
  assert.equal(rev.rows.length, 0, '纯 AI 自动记录条目不进入今日复盘预估对比');

  // 8. 母块展示与排程优先级高于缩进 🤖 子块：不抢 main、顶格 DOING 拿 lane 0、非进行中母块排在子块前、paintSegs 浅层压深层
  const prioMd = [
    '- TODO [#A] 大任务母块 1h',
    '  - TOREVIEW 🤖 14:10-14:30 子任务调研',
    '  - DOING 🤖 14:40-14:55 子任务跑测',
    '  - DOING [#A] 🤖 14:45-14:55 显式标A子任务',
    '- DOING 14:05 顶格手写任务 45m',
  ].join('\n');
  const prioItems = parseJournal(prioMd, DEFAULTS);
  const prioM = mainOf(prioMd);
  markMain(prioItems, prioM);
  const byP = Object.fromEntries(prioItems.map((it) => [it.label, it]));
  assert.equal(byP['大任务母块'].main, true);
  assert.equal(byP['🤖 子任务调研'].main, undefined, '挂在 [#A] 母块下的 🤖 子块不自动继承 main');
  assert.equal(byP['🤖 子任务跑测'].main, undefined, '挂在 [#A] 母块下的 DOING 🤖 子块不自动继承 main');
  assert.equal(byP['🤖 显式标A子任务'].main, true, '自身显式带 [#A] 的 🤖 子块保留 main');
  const prioPlan = schedule(prioItems, DEFAULTS, 15 * 60, 0);
  assert.equal(byP['顶格手写任务'].lane, 0, '顶格 DOING 优先占用中心泳道 lane 0');
  assert.ok(byP['🤖 子任务跑测'].lane > 0, '缩进 DOING 🤖 子块排在顶格 DOING 之后');
  const qLabels = prioPlan.queue.map((t) => t.label);
  assert.ok(qLabels.indexOf('顶格手写任务') < qLabels.indexOf('🤖 子任务跑测'), qLabels.join(' -> '));
  assert.ok(qLabels.indexOf('大任务母块') < qLabels.indexOf('🤖 子任务调研'), '母块待办排在非进行中 🤖 子块之前');

  const srcText = fs.readFileSync(source, 'utf8');
  assert.match(
    srcText,
    /\bshallowTop\s*=\s*\(?\s*arr\s*\)?\s*=>\s*\[\.\.\.arr\]\.sort\(\s*\(\s*a\s*,\s*b\s*\)\s*=>\s*\(\s*b\.indent\s*\|\|\s*0\s*\)\s*-\s*\(\s*a\.indent\s*\|\|\s*0\s*\)\s*\)/,
    'paintSegs 应按 shallowTop 保证母块绘制在子块之上',
  );
  console.log('PASS 🤖 AI 子块不覆盖 / DONE 收口 / 非容器 / 纯子块 ⏱ / 母块优先排程与绘制验证通过');

  // 9. Agent Deck × 螺旋日程深度协同：ad-clock 签名剥离、多条 ⏱ 合并与共存、🤖 子块上卷母块对比、DOING 直绑实时读取、固定事件对比
  const parsedAd = Plugin.core.parseClock('⏱ 10:00–10:25 · 共 25m · 12k tok · Claude <!-- ad-clock:7a2f8443 -->', DEFAULTS);
  assert.equal(parsedAd?.who, 'Claude', 'parseClock 剥除 <!-- ad-clock:... --> 后正确识别 Agent 名称');
  assert.equal(parsedAd?.total, 25);

  const multiClockMd = [
    '- DONE 调研鉴权方案 1h',
    '  - ⏱ 09:00–09:25 · 共 25m',
    '  - ⏱ 10:00–10:30 · 共 30m · Claude <!-- ad-clock:deadbeef -->',
  ].join('\n');
  const multiClockItems = parseJournal(multiClockMd, DEFAULTS);
  assert.equal(multiClockItems[0].clock.total, 55, '同任务下多条 ⏱ 合并总分钟');
  assert.equal(multiClockItems[0].clock.who, 'Claude');
  assert.equal(multiClockItems[0].clock.segs.length, 2);

  const pClock = Object.create(Plugin.prototype);
  pClock.settings = { ...DEFAULTS };
  const coexisting = pClock.autoClock([
    '- DOING 调研鉴权方案 1h',
    '  - ⏱ 10:00–10:30 · 共 30m · Claude <!-- ad-clock:deadbeef -->',
  ].join('\n'), '调研鉴权方案', [[9 * 60, 9 * 60 + 25]]);
  assert.ok(coexisting.includes('⏱ 10:00–10:30 · 共 30m · Claude <!-- ad-clock:deadbeef -->'), 'autoClock 保留 Agent Deck ⏱ 行');
  assert.ok(/⏱ 09:00–09:25 · (?:共|total) 25m/.test(coexisting), 'autoClock 另起并更新螺旋自身 ⏱ 行');

  const rollupMd = [
    '- DONE 重构模块 1h',
    '  - DONE 🤖 卡片搬迁',
    '    - ⏱ 14:00–14:40 · 共 40m · Codex <!-- ad-clock:1111aaaa -->',
  ].join('\n');
  const rollupItems = parseJournal(rollupMd, DEFAULTS);
  applyWork(rollupItems, DEFAULTS, '2026_11_27', 16 * 60, 0);
  const rollupRev = dayReview(rollupItems, DEFAULTS, { live: false, auto: new Set(['🤖 卡片搬迁']) });
  const parentRev = rollupRev.rows.find((r) => r.label === '重构模块');
  assert.ok(parentRev, '挂接 🤖 子块的人工母块进入当日复盘');
  assert.equal(parentRev.plannedMinutes, 60);
  assert.equal(parentRev.actualMinutes, 40);
  assert.equal(parentRev.varianceMinutes, -20);

  const directDoing = parseJournal([
    '- DOING 直绑人工任务 45m',
    '  - ⏱ 11:00–11:20 · 共 20m · Claude <!-- ad-clock:2222bbbb -->',
  ].join('\n'), DEFAULTS);
  applyWork(directDoing, DEFAULTS, '2026_11_27', 12 * 60, 0);
  assert.equal(directDoing[0].spentToday, 20, '直绑人工任务在 DOING 且无 workLog 时实时读取子块 ⏱');

  const eventMd = [
    '- 14:00-15:00 评审预约',
    '  - ⏱ 14:05–14:45 · 共 40m · Claude <!-- ad-clock:3333cccc -->',
    '- 16:00-17:00 普通日历会议',
  ].join('\n');
  const eventItems = parseJournal(eventMd, DEFAULTS);
  applyWork(eventItems, DEFAULTS, '2026_11_27', 18 * 60, 0);
  const evRev = dayReview(eventItems, DEFAULTS, { live: false });
  assert.equal(evRev.rows.length, 1, '只有挂载了 ⏱ 或 🤖 子块的预约事件进入复盘，普通事件不计入');
  assert.equal(evRev.rows[0].plannedMinutes, 60);
  assert.equal(evRev.rows[0].actualMinutes, 40);
  assert.equal(evRev.rows[0].varianceMinutes, -20);

  // journalPolicy：首次缺失日记弹引导、拒绝/手动模式防抢跑建文件 + journalInitialContent 多模板与双向同步
  const created = [];
  const pNoCreate = Object.create(Plugin.prototype);
  pNoCreate.settings = {
    ...DEFAULTS,
    folder: '笔记/Log',
    format: 'YYYYMMDD',
    autoCreateJournal: false,
    journalPolicy: { ...Plugin.core.SPIRAL_DEFAULT_JOURNAL_POLICY, configured: true, mode: 'manual', updatedAt: 10 },
  };
  pNoCreate.today = () => ({ format: (fmt) => (fmt === 'YYYY/MM/DD' ? '2026/11/27' : fmt === 'YYYYMMDD' ? '20261127' : '2026-11-27') });
  pNoCreate.views = () => [{}];
  pNoCreate.app = {
    vault: {
      getAbstractFileByPath: () => null,
      createFolder: async () => {},
      create: async (pPath, content) => { created.push({ pPath, content }); return { path: pPath }; },
    },
    workspace: { iterateRootLeaves() {}, getMostRecentLeaf() { return null; }, getLeaf() { return { view: {}, openFile: async () => {} }; }, setActiveLeaf() {} },
  };
  await pNoCreate.ensureToday();
  await pNoCreate.openToday(true);
  assert.equal(created.length, 0, 'configured manual mode 时 ensureToday 与 openToday(true) 均不新建日记');

  // 未配置状态时调用 promptJournalPolicyIfNeeded（关闭弹窗不建文件）
  let prompted = 0;
  pNoCreate.settings.journalPolicy = { ...Plugin.core.SPIRAL_DEFAULT_JOURNAL_POLICY, configured: false, mode: 'auto' };
  pNoCreate.promptJournalPolicyIfNeeded = async () => { prompted++; return { saved: false, dismissed: true }; };
  await pNoCreate.ensureToday();
  assert.equal(prompted, 1, '首次缺失日记且未配置时先触发引导');
  assert.equal(created.length, 0, '关闭引导弹窗后不建文件');

  // 4 种 templateSource（obsidian / file / custom / none）与 {{ai}} 标记保留/剥离
  const coreTpl = { path: 'Templates/CoreDaily.md', extension: 'md' };
  const pnTpl = { path: 'Templates/PNDaily.md', extension: 'md' };
  const customFileTpl = { path: 'Templates/CustomFile.md', extension: 'md' };
  let coreEnabled = true;
  pNoCreate.settings.journalPolicy = { ...Plugin.core.SPIRAL_DEFAULT_JOURNAL_POLICY, configured: true, mode: 'auto', templateSource: 'obsidian' };
  pNoCreate.app.internalPlugins = {
    getPluginById: (id) => {
      if (id === 'daily-notes') return { enabled: coreEnabled, instance: { options: { template: coreTpl.path } } };
      if (id === 'templates') return { enabled: true, instance: { options: { dateFormat: 'YYYY-MM-DD', timeFormat: 'HH:mm' } } };
      return null;
    },
  };
  pNoCreate.app.plugins = { plugins: { 'periodic-notes': { settings: { daily: { enabled: true, template: pnTpl.path } } } } };
  pNoCreate.app.vault.getAbstractFileByPath = (pPath) => (pPath === coreTpl.path ? coreTpl : pPath === pnTpl.path ? pnTpl : pPath === customFileTpl.path ? customFileTpl : null);
  pNoCreate.app.vault.read = async (f) => (f === coreTpl ? 'core:{{title}}:{{date:YYYY/MM/DD}}' : f === customFileTpl ? 'file:{{title}}\n{{ai}}' : 'pn:{{title}}:{{date}}');
  const dMock = pNoCreate.today();
  assert.equal(await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md'), 'core:20261127 - 日笔记:2026/11/27');
  coreEnabled = false;
  assert.equal(await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md'), 'pn:20261127 - 日笔记:2026-11-27');

  // file 模板（独立运行时 {{ai}} 清空；接入 agent-deck 时保留 <!-- agent-deck:ai-anchor -->）
  pNoCreate.settings.journalPolicy.templateSource = 'file';
  pNoCreate.settings.journalPolicy.templatePath = customFileTpl.path;
  assert.equal(await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md'), 'file:20261127 - 日笔记\n');
  pNoCreate.app.plugins.plugins['agent-deck'] = { applySharedJournalPolicy: () => {} };
  assert.equal(await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md'), 'file:20261127 - 日笔记\n<!-- agent-deck:ai-anchor -->');

  // custom 文本模板与 none 回退
  pNoCreate.settings.journalPolicy.templateSource = 'custom';
  pNoCreate.settings.journalPolicy.templateText = 'inline:{{title}}\n{{ai}}';
  assert.equal(await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md'), 'inline:20261127 - 日笔记\n<!-- agent-deck:ai-anchor -->');
  pNoCreate.settings.journalPolicy.templateSource = 'none';
  const expectedSeedField = /\bREVIEW_RE\b/.test(fs.readFileSync(source, 'utf8')) ? 'journal-date: 2026-11-27' : 'date: 2026-11-27';
  assert.ok((await pNoCreate.journalInitialContent(dMock, '笔记/Log/20261127 - 日笔记.md')).includes(expectedSeedField));

  // 双向同步到 agent-deck（含防回环）
  const deckUpdates = [];
  pNoCreate.app.plugins.plugins['agent-deck'] = {
    getOwnJournalPolicy: () => ({ ...Plugin.core.SPIRAL_DEFAULT_JOURNAL_POLICY }),
    applySharedJournalPolicy: async (pol, meta) => { deckUpdates.push({ pol, meta }); },
  };
  pNoCreate.saveData = async () => {};
  const nextPol = await pNoCreate.updateJournalPolicy({ mode: 'manual', aiPlacement: 'top', updatedAt: 500 });
  assert.equal('autoCreateJournal' in pNoCreate.settings, false, 'dual-write autoCreateJournal should be retired');
  assert.equal(pNoCreate.settings.journalPolicy.mode, 'manual');
  assert.equal(nextPol.mode, 'manual');
  assert.equal(deckUpdates.length, 1);
  assert.equal(deckUpdates[0].meta.from, 'nautilus-spiral');
  await pNoCreate.applySharedJournalPolicy({ configured: true, mode: 'auto', updatedAt: 600 }, { from: 'agent-deck' });
  assert.equal(pNoCreate.settings.journalPolicy.mode, 'auto');
  assert.equal('autoCreateJournal' in pNoCreate.settings, false);

  console.log('PASS Agent Deck × 螺旋日程（ad-clock / 多 ⏱ / 🤖 上卷 / 直绑 DOING / 事件对比 / 共享日记引导与模板）验证通过');
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

{
  const p = Object.create(Plugin.prototype);
  const key = '012345abcd', block = 'codex-sample-' + key;
  const ref = '- 📎 续聊 [[2026-01-01#^' + block + '|Example -> Docs]] · … 11:00–11:10 <!-- ad-cont:' + key + ':abcdef01 -->';
  const days = {
    yesterday: { list: [{ sid: 'first', segs: [[600,610]] }] },
    today: { list: [
      { sid: 'first', segs: [[500,520],[510,530],[660,670]] },
      { sid: 'second', segs: [[510,540]] },
      { sid: 'other', segs: [[0,1440]] },
    ] },
  };
  const state = {
    first: { blockId: block, crossDayLinked: true },
    second: { blockId: 'codex-012345abce', crossDayLinked: true },
  };
  p.app = { plugins: { plugins: { 'agent-deck': {
    settings: { autoLogState: { yesterday: state } },
    spiralUsageSnapshot: () => ({ days }),
  } } } };
  p.settings = { ...DEFAULTS, doneTimes: {}, workLog: {} };
  p.withCalendar = () => [];
  const snap = p.deckAiStore();
  const prep = (content, dayKey = 'today', aiDay = snap.days[dayKey]) =>
    p.prepareSpiralDay({ path: dayKey + '.md' }, null, {
      content, aiDay, dayKey, mirrorMap: new Map(), realNow: 800, realRel: 0,
      now: 800, dayRel: 0, bounds: { start: 420, end: 1440 },
    });
  const text = ['```',ref,'```',ref,ref,ref.replaceAll(key, '012345abce').replace('sample-', '')].join('\n');
  for (let i = 0; i < 2; ++i) {
    const { orphans, plan } = prep(text);
    assert.equal(orphans.length, 2);
    assert.equal(orphans[0].line, 3);
    assert.equal(orphans[0].label, 'Example -> Docs');
    assert.equal(JSON.stringify(orphans[0].segs), '[[500,530],[660,670]]');
    assert.equal(plan.queue.length, 0);
    assert.equal(core.unionMin(orphans.flatMap(o => o.segs)), 50);
  }
  assert.equal(prep(text, 'today', null).orphans.length, 0);
  assert.equal(prep(ref.replace(block, 'other')).orphans.length, 0);
  const origin = '- DOING 🤖 Example ^' + block + '\n\t- ⏱ 08:00–09:00 · 共 1h · Codex <!-- ad-clock:abcdef01 -->';
  assert.equal(prep(origin, 'yesterday').items[0].spentToday, 10);
  assert.equal(prep(origin, 'yesterday', null).items[0].spentToday, 60);
  assert.equal(prep(origin + '\n' + ref).orphans.length, 0);
  assert.equal(days.today.deckBlockKeys, undefined);

  // 6-char permanentBlockId, no-alias ref fallback, mismatched short suffix, ReadOnlySnapshotAgentDeckAdapter, and taskStatus
  const permState = {
    perm: { blockId: 'abc123', crossDayLinked: true },
    first: { blockId: block, crossDayLinked: true },
  };
  const permDays = {
    today: { list: [
      { sid: 'perm', title: 'Perm Session Title', segs: [[700, 720]] },
      { sid: 'first', title: 'First Session', segs: [[730, 750]] },
    ] },
  };
  const ro = new core.ReadOnlySnapshotAgentDeckAdapter({
    days: permDays,
    autoLogState: { yesterday: permState },
  });
  const roSnap = ro.getAiUsageSnapshot();
  assert.equal(roSnap.days.today.deckBlockKeys.perm, 'abc123');
  assert.equal(permDays.today.deckBlockKeys, undefined);

  const permOrigin = '- DONE 🤖 Perm Task ^abc123\n\t- ⏱ 09:00–10:00 · 共 1h · Codex <!-- ad-clock:11223344 -->';
  assert.equal(prep(permOrigin, 'today', roSnap.days.today).items[0].spentToday, 20);
  const noAliasRef = '- 📎 续聊 [[2026-01-01#^abc123]] · 11:40–12:00 <!-- ad-cont:9988776655:abcdef01 -->';
  const mismatchRef = '- 📎 续聊 [[2026-01-01#^' + block + '|Mismatch]] <!-- ad-cont:wrongkey99:abcdef01 -->';
  const permPrep = prep([noAliasRef, mismatchRef].join('\n'), 'today', roSnap.days.today);
  assert.equal(permPrep.orphans.length, 1);
  assert.equal(permPrep.orphans[0].label, 'Perm Session Title');
  assert.equal(taskStatus({ continuationSid: 's1' }, 'run'), 'doing');
  assert.equal(taskStatus({ continuationSid: 's1' }, 'wait'), 'toreview');
  assert.equal(taskStatus({ continuationSid: 's1' }, null), null);

  // attachCrossDayBlockKeys: crossDayLinked=false multi-day fallback, crossDayLinked=true priority, single-day dup exclusion, skip/gone filtering
  const fbState = {
    '2026_12_01': {
      multiNoFlag: { blockId: 'early-blk', crossDayLinked: false },
      singleDup: { blockId: 'single-dup-blk', crossDayLinked: false },
      ignoredSkip: { blockId: 'skip-blk', crossDayLinked: true, skip: true },
      ignoredGone: { blockId: 'gone-blk', crossDayLinked: true, gone: true },
      preferFlagged: { blockId: 'late-wrong-blk', crossDayLinked: false },
    },
    '2026_12_02': {
      multiNoFlag: { blockId: 'later-blk', crossDayLinked: false },
      preferFlagged: { blockId: 'true-origin-blk', crossDayLinked: true },
    },
  };
  const fbDays = {
    '2026_12_01': { list: [
      { sid: 'multiNoFlag', segs: [[600, 620]] },
      { sid: 'singleDup', segs: [[630, 640]] },
      { sid: 'singleDup', segs: [[650, 660]] },
      { sid: 'ignoredSkip', segs: [[670, 680]] },
      { sid: 'ignoredGone', segs: [[690, 700]] },
      { sid: 'preferFlagged', segs: [[710, 720]] },
    ] },
    '2026_12_02': { list: [
      { sid: 'multiNoFlag', segs: [[700, 715]] },
      { sid: 'preferFlagged', segs: [[730, 745]] },
    ] },
  };
  for (const snapObj of [
    new core.ReadOnlySnapshotAgentDeckAdapter({ days: fbDays, autoLogState: fbState }).getAiUsageSnapshot(),
    (() => {
      const px = Object.create(Plugin.prototype);
      px.app = { plugins: { plugins: { 'agent-deck': { settings: { autoLogState: fbState }, spiralUsageSnapshot: () => ({ days: fbDays }) } } } };
      px.settings = { ...DEFAULTS };
      return px.deckAiStore();
    })(),
  ]) {
    assert.equal(snapObj.days['2026_12_01'].deckBlockKeys.multiNoFlag, 'early-blk', 'crossDayLinked=false >=2 distinct days resolves earliest blockId');
    assert.equal(snapObj.days['2026_12_02'].deckBlockKeys.multiNoFlag, 'early-blk');
    assert.equal(snapObj.days['2026_12_01'].deckBlockKeys.preferFlagged, 'true-origin-blk', 'crossDayLinked=true beats earlier/other unflagged blockId');
    assert.equal(snapObj.days['2026_12_01'].deckBlockKeys.singleDup, undefined, 'duplicate rows on a single day do not trigger cross-day fallback');
    assert.equal(snapObj.days['2026_12_01'].deckBlockKeys.ignoredSkip, undefined);
    assert.equal(snapObj.days['2026_12_01'].deckBlockKeys.ignoredGone, undefined);
  }
  assert.equal(fbDays['2026_12_01'].deckBlockKeys, undefined, 'caller days remain unmutated');

  // projectDeckWork edge cases: trailing ^block-id, CRLF, manually converted task lines, sid collision, manual human clock preservation, bad segs filtering, ~~~ fence
  const trailingKey = '1fiadz53kc';
  const trailingBlock = 'codex-' + trailingKey;
  const crlfDoc = [
    '~~~',
    '- 📎 续聊 [[2026-12-05#^' + trailingBlock + '|In Fence]] <!-- ad-cont:' + trailingKey + ':ac54a37d -->',
    '~~~',
    '- PAUSED 15:35-17:35 📎 续聊 [[2026-12-05#^' + trailingBlock + '|Manual Paused]] <!-- ad-cont:' + trailingKey + ':ac54a37d --> ^agy-manual',
    '- DONE 18:41-21:12 📎 续聊 [[2026-12-05#^' + trailingBlock + '|Manual Done]] <!-- ad-cont:' + trailingKey + ':ac54a37d -->',
    '- 📎 续聊 [[2026-12-05#^' + trailingBlock + '|Trailing BlockId]] · 00:00–00:59 <!-- ad-cont:' + trailingKey + ':ac54a37d --> ^agy-1x69rm7j47',
    '- 📎 续聊 [[2026-12-05#^coll-blk|Collided]] <!-- ad-cont:coll123456:ac54a37d -->',
    '- DONE 🤖 Manual Kept ^man-blk',
    '\t- ⏱ 08:00–09:00 · 共 1h',
    '\t- ⏱ 09:00–09:15 · 共 15m · Codex <!-- ad-clock:deadbeef -->',
  ].join('\r\n');
  const edgeAiDay = {
    _fromDeck: true,
    deckBlockKeys: {
      trailSid: trailingBlock,
      collA: 'coll-blk',
      collB: 'coll-blk',
      manSid: 'man-blk',
    },
    list: [
      { sid: 'trailSid', segs: [[500, 500], [520, 510], [NaN, 530], [540, 565]], title: 'Trailing' },
      { sid: 'collA', segs: [[600, 610]], title: 'Coll A' },
      { sid: 'collB', segs: [[620, 630]], title: 'Coll B' },
      { sid: 'manSid', segs: [[580, 590]], title: 'Manual' },
    ],
  };
  const edgeRes = prep(crlfDoc, '2026_12_06', edgeAiDay);
  assert.equal(edgeRes.orphans.length, 1, 'trailing ^block-id matches; ~~~ fence, manual PAUSED/DONE, and sid collisions excluded');
  assert.equal(edgeRes.orphans[0].label, 'Trailing BlockId');
  assert.equal(JSON.stringify(edgeRes.orphans[0].segs), '[[540,565]]', 'zero-length, inverted, and NaN segs filtered out');
  const manualOrigin = edgeRes.items.find((it) => it.label === '🤖 Manual Kept');
  assert.equal(manualOrigin.clock.total, 75, 'origin task with human manual ⏱ clock is preserved instead of overwritten');

  // resolveTaskAgentSessions handles continuation orphan items cleanly
  const contResolved = core.resolveTaskAgentSessions({
    item: { line: 5, label: 'Trailing BlockId', segs: [[540, 565]], continuationSid: 'trailSid', auto: true },
    aiList: [{ sid: 'trailSid', agent: 'codex', out: 5000, turns: 11, segs: [[540, 565]] }],
    sessionMeta: (sid) => (sid === 'trailSid' ? { sid: 'trailSid', agent: 'codex', title: 'Live Title', state: 'wait' } : null),
  });
  assert.equal(contResolved.length, 1);
  assert.equal(contResolved[0].sid, 'trailSid');
  assert.equal(contResolved[0].state, 'wait');
  assert.equal(contResolved[0].out, 5000);

  // evaluateDay() (evaluateJournalDay) passes midnight-wrapped deckAiStore slice automatically
  (async () => {
    const pEval = Object.create(Plugin.prototype);
    const midnightBlock = 'codex-2adta0g02m';
    pEval.settings = { ...DEFAULTS, dayCutoff: 4, dayStart: 8, dayEnd: 32, folder: '日记', format: 'YYYY-MM-DD', doneTimes: {}, workLog: {} };
    pEval.withCalendar = () => [];
    pEval.readEffectiveJournal = async () => ({
      raw: '- 📎 续聊 [[2026-12-12#^' + midnightBlock + '|评估 Gemini]] · 03:19–03:55 <!-- ad-cont:2adta0g02m:e264fb04 -->',
      content: '- 📎 续聊 [[2026-12-12#^' + midnightBlock + '|评估 Gemini]] · 03:19–03:55 <!-- ad-cont:2adta0g02m:e264fb04 -->',
      mirrorMap: new Map(),
    });
    pEval.prepareSpiralDay = Plugin.prototype.prepareSpiralDay;
    pEval.app = {
      plugins: {
        plugins: {
          'agent-deck': {
            settings: { autoLogState: { '2026_12_12': { 'sid-mid': { blockId: midnightBlock, crossDayLinked: true } } } },
            spiralUsageSnapshot: () => ({
              days: { '2026-12-13': { list: [{ sid: 'sid-mid', segs: [[199, 235]], out: 1200 }] } },
            }),
          },
        },
      },
    };
    const ev = await pEval.evaluateDay({
      file: { path: '日记/2026-12-13.md', basename: '2026-12-13', extension: 'md' },
      date: { format: () => '2026-12-13' },
      live: false,
      now: 1700,
    });
    assert.equal(ev.orphans.length, 1, 'evaluateDay automatically includes continuation orphans from deckAiStore');
    assert.equal(ev.orphans[0].continuationSid, 'sid-mid');
    assert.equal(JSON.stringify(ev.orphans[0].segs), '[[1639,1675]]', 'midnight segs wrapped into 08:00–32:00 day window');

    pEval.settings = { ...DEFAULTS, dayCutoff: 0, dayStart: 9, dayEnd: 26, folder: '日记', format: 'YYYY-MM-DD', doneTimes: {}, workLog: {} };
    pEval.app.plugins.plugins['agent-deck'].spiralUsageSnapshot = () => ({
      days: { '2026-12-13': { list: [{ sid: 'sid-mid', segs: [[5, 85]], out: 1200 }] } },
    });
    const evNoCut = await pEval.evaluateDay({
      file: { path: '日记/2026-12-13.md', basename: '2026-12-13', extension: 'md' },
      date: { format: () => '2026-12-13' },
      live: false,
      now: 950,
    });
    assert.equal(JSON.stringify(evNoCut.orphans[0].segs), '[[5,85]]', 'dayCutoff=0 keeps 00:05-01:25 in morning');

    assert.equal(core.DECK_STATE_STATUS.running, 'doing');
    assert.equal(core.DECK_STATE_STATUS.starting, 'doing');
    const builtCss = fs.readFileSync(cssPath, 'utf8');
    assert.equal(builtCss.includes('.naut-deck-modal'), true, 'built styles.css scopes --naut-* tokens to .naut-deck-modal');

    // Cross-day continuation origin resolution, unified right-click menus, pin, focus, and non-destructive editing
    const origBlk = 'codex-contorig01';
    const originPath = '日记/2026-12-14.md';
    const todayPath = '日记/2026-12-15.md';
    const contLine = `- 📎 续聊 [[2026-12-14#^${origBlk}|跨日任务标题]] · 09:00–09:30 <!-- ad-cont:contorig01:abcdef01 -->`;
    const fileContents = new Map([
      [originPath, `- TOREVIEW [#B] 🤖 跨日任务标题 ^${origBlk}\n\t- ⏱ 22:00–22:30 · 共 30m · Codex <!-- ad-clock:abcdef01 -->`],
      [todayPath, contLine],
    ]);
    const originFile = new OB.TFile(originPath);
    const todayFile = new OB.TFile(todayPath);
    const pm = Object.create(Plugin.prototype);
    pm.settings = { ...DEFAULTS, folder: '日记', format: 'YYYY-MM-DD', doneTimes: {}, workLog: {}, pinnedTasks: {}, pomodoro: { preset: '25', customMinutes: 45, active: null }, pomodoroHistory: {} };
    pm.states = new Map();
    pm.pastDayCache = new Map([['2026-12-14', { sig: 'stale' }], ['2026-12-15', { sig: 'stale' }]]);
    pm.today = () => ({ format: () => '2026-12-15' });
    pm.journalPath = (m) => `日记/${typeof m === 'string' ? m : m.format('YYYY-MM-DD')}.md`;
    pm.journalKey = (f) => f.basename;
    pm.withCalendar = () => [];
    pm.saveData = async () => {};
    pm.saveSoon = () => {};
    pm.sound = () => {};
    pm.kwSound = () => {};
    pm.kwFresh = () => [];
    pm.refresh = () => {};
    pm.app = {
      vault: {
        getAbstractFileByPath: (fp) => (fp === originPath ? originFile : fp === todayPath ? todayFile : null),
        cachedRead: async (f) => fileContents.get(f.path) || '',
        read: async (f) => fileContents.get(f.path) || '',
      },
      metadataCache: {
        getFirstLinkpathDest: (target) => (target === '2026-12-14' || target === originPath ? originFile : null),
      },
      plugins: {
        plugins: {
          'agent-deck': {
            settings: { autoLogState: { '2026_12_14': { contSid1: { blockId: origBlk, crossDayLinked: true } } } },
            spiralUsageSnapshot: () => ({
              days: { '2026-12-15': { list: [{ sid: 'contSid1', agent: 'codex', segs: [[540, 570]], out: 800, title: '跨日任务标题' }] } },
            }),
          },
        },
      },
    };
    pm.readLiveContent = async (f) => fileContents.get(f.path) || '';
    pm.editFile = async (f, fn) => {
      const lines = (fileContents.get(f.path) || '').split('\n');
      const n = fn(lines);
      if (n) fileContents.set(f.path, lines.join('\n'));
      return n;
    };
    const evCont = await pm.evaluateDay({
      file: todayFile,
      date: { format: () => '2026-12-15' },
      live: true,
      now: 600,
    });
    assert.equal(evCont.orphans.length, 1);
    const contItem = evCont.orphans[0];
    assert.equal(contItem.mirror?.path, originPath);
    assert.equal(contItem.mirror?.blockId, origBlk);
    assert.equal(contItem.kw, 'TOREVIEW');
    assert.equal(contItem.state, 'open');
    assert.equal(contItem.priority, 'B');
    assert.equal(contItem.paused, true);

    // Pinning and Focus via SpiralView on continuation item
    const menuView = Object.create(core.SpiralView.prototype);
    menuView.plugin = pm;
    menuView.app = pm.app;
    menuView.render = async () => {};
    menuView.resolveTaskSessions = () => [{ sid: 'contSid1', agent: 'codex', segs: [[540, 570]] }];
    await menuView.toggleTaskPin('2026-12-15', contItem);
    assert.deepEqual([...pm.settings.pinnedTasks['2026-12-15']], ['跨日任务标题']);
    const builtContMenus = [];
    const OrigMenu = OB.Menu;
    OB.Menu = class {
      constructor() { this.items = []; builtContMenus.push(this); }
      addSeparator() { this.items.push({ sep: true }); return this; }
      addItem(fn) {
        const it = {
          setTitle(v) { it.title = v; return it; },
          setDisabled(v) { it.disabled = v; return it; },
          setChecked(v) { it.checked = v; return it; },
          setSubmenu() { it.submenu = new OB.Menu(); return it.submenu; },
          onClick(cb) { it.cb = cb; return it; },
        };
        fn(it);
        this.items.push(it);
        return this;
      }
      showAtMouseEvent() {}
      showAtPosition() {}
    };
    try {
      const mockEv = { preventDefault() {}, stopPropagation() {}, clientX: 10, clientY: 10 };
      menuView.openUpNextMenu(mockEv, todayFile, '2026-12-15', contItem, contItem.priority, { fromTaskList: true });
      const topTitles = builtContMenus[0].items.filter((x) => !x.sep).map((x) => x.title);
      assert.ok(topTitles.includes('◎ 聚焦此任务'));
      assert.ok(topTitles.includes('📌 取消置顶'));
      assert.ok(topTitles.some((s) => s.includes('用番茄钟开始')));
      const statusItem = builtContMenus[0].items.find((x) => x.title?.startsWith('任务状态'));
      const prioItem = builtContMenus[0].items.find((x) => x.title?.startsWith('重要程度'));
      assert.ok(statusItem?.submenu && prioItem?.submenu, 'continuation with resolved origin offers Status & Priority submenus');
      assert.ok(topTitles.includes('☑️ 多选任务'));
      assert.ok(topTitles.includes('定位到源笔记'));

      // Changing priority & status mutates the origin file, never today's `- 📎 续聊` line, and never stamps today's clock
      await prioItem.submenu.items.find((x) => x.title.includes('[#A]')).cb();
      assert.match(fileContents.get(originPath), /\[#A\]/);
      assert.equal(fileContents.get(todayPath), contLine);
      await statusItem.submenu.items.find((x) => x.title.includes('DONE')).cb();
      assert.equal(fileContents.get(originPath).split('\n')[0], `- DONE [#A] 🤖 跨日任务标题 ^${origBlk}`);
      assert.equal(fileContents.get(todayPath), contLine);
      assert.equal(pm.pastDayCache.has('2026-12-14'), false, 'mutating mirror origin clears origin day cache');

      // Re-evaluating shows DONE state and openDoneMenu allows status submenu back to TODO
      const evDoneCont = await pm.evaluateDay({ file: todayFile, date: { format: () => '2026-12-15' }, live: true, now: 600 });
      assert.equal(evDoneCont.orphans[0].state, 'done');
      builtContMenus.length = 0;
      menuView.openDoneMenu(mockEv, todayFile, evDoneCont.orphans[0], { dayKey: '2026-12-15', fromTaskList: true });
      const doneStatus = builtContMenus[0].items.find((x) => x.title?.startsWith('任务状态'));
      assert.ok(doneStatus?.submenu);

      // Missing origin file gracefully omits Status/Priority submenus and never touches today's `- 📎 续聊` line
      builtContMenus.length = 0;
      const unresolvedCont = { line: 0, label: 'Missing Origin', segs: [[540, 560]], continuationSid: 'missingSid', auto: true, state: 'open' };
      menuView.openUpNextMenu(mockEv, todayFile, '2026-12-15', unresolvedCont, '');
      const unresolvedTitles = builtContMenus[0].items.filter((x) => !x.sep).map((x) => x.title);
      assert.ok(!unresolvedTitles.some((s) => s.startsWith('任务状态') || s.startsWith('重要程度')));
      assert.ok(unresolvedTitles.some((s) => s.includes('用番茄钟开始')));
    } finally {
      OB.Menu = OrigMenu;
    }

    // 7. Agent Deck v1.27.x link formats, child execution / BTW marker parsing, and Windows vault path bindings
    assert.deepEqual(
      { ...parseLink('- 🔗 [OpenCode：修复解析](obsidian://agent-deck?do=open&agent=opencode&sid=ses_abc_123)') },
      { sid: 'ses_abc_123', agent: 'opencode' },
      'parseLink parses obsidian://agent-deck URI with non-UUID SID',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [Cursor：检查](obsidian://agent-deck?do=open&agent=cursor&sid=chat%2F42%3Axyz)') },
      { sid: 'chat/42:xyz', agent: 'cursor' },
      'parseLink decodes URL-encoded SID in obsidian://agent-deck URI',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [Custom：测试](obsidian://agent-deck?do=open&agent=my-custom_1&sid=custom-sid-9)') },
      { sid: 'custom-sid-9', agent: 'my-custom_1' },
      'parseLink supports custom agent IDs',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [WorkBuddy：日常](workbuddy://chat/wb_non_uuid_99)') },
      { sid: 'wb_non_uuid_99', agent: 'workbuddy' },
      'parseLink parses workbuddy://chat/ non-UUID SID',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [Codex：线程](codex://threads/11111111-2222-4333-8444-555555555555)') },
      { sid: '11111111-2222-4333-8444-555555555555', agent: 'codex' },
      'parseLink parses codex://threads/ URI',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [Claude：会话](claude://resume?session=11111111-2222-4333-8444-555555555555)') },
      { sid: '11111111-2222-4333-8444-555555555555', agent: 'claude' },
      'parseLink parses claude://resume?session= URI',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 [DeepSeek Harness：推理](dsh://open) `session-11111111-2222-4333-8444-555555555555`') },
      { sid: 'session-11111111-2222-4333-8444-555555555555', agent: 'dsh' },
      'parseLink preserves session- prefix for DeepSeek Harness',
    );
    assert.deepEqual(
      { ...parseLink('- 🔗 gemini：任务 `gem_12345`') },
      { sid: 'gem_12345', agent: 'gemini' },
      'parseLink supports generic backtick fallback agent label',
    );

    const childJournal = [
      '- DOING 🤖 [[Proj]] -> 主任务 ^ad-main1',
      '  - 🔗 [Antigravity：主任务](obsidian://agent-deck?do=open&agent=antigravity&sid=11111111-2222-4333-8444-555555555555)',
      '  - ⏱ 14:00–14:30 · 共 30m · 20k tok · Antigravity <!-- ad-clock:deadbeef -->',
      '  - 💡 旁问：这个接口兼容吗 <!-- ad-btw:11111111:abcd -->',
      '  - 子代理 · 1 <!-- ad-child-group:11111111 -->',
      '    - [[Proj]] -> 子调研 <!-- ad-child:22222222-3333-4444-8555-666666666666 -->',
      '      - [Antigravity](obsidian://agent-deck?do=open&agent=antigravity&sid=22222222-3333-4444-8555-666666666666)',
      '      - ⏱ 已完成 · 14:05–14:15 · 12k tok <!-- ad-child-detail:22222222-3333-4444-8555-666666666666 -->',
    ].join('\n');
    const childItems = parseJournal(childJournal, { ...DEFAULTS, dayCutoff: 0 });
    assert.equal(childItems.length, 1, 'child-group/child/child-detail/btw lines must not become tasks');
    assert.equal(Boolean(childItems[0].hasManualClock), false, 'ad-child-detail clock line must not set hasManualClock');
    assert.equal(childItems[0].clock?.isAgent, true, 'parent clock stays agent-attributed');
    assert.equal(childItems[0].clock?.humanMin, 0, 'parent humanMin must stay 0');
    assert.equal(JSON.stringify(childItems[0].clock?.segs), JSON.stringify([[14 * 60, 14 * 60 + 30]]), 'child clock must not merge into parent clock');

    // Mixed Windows backslash rec.path in deckJournalBindings
    const winP = Object.create(Plugin.prototype);
    winP.app = {
      plugins: {
        plugins: {
          'agent-deck': {
            settings: {
              autoLogState: { '2026_11_20': { sWin: { path: '日记\\2026-11-20.md', blockId: 'ad-win' } } },
              taskBindings: { 'sTask': { sid: 'sTask', path: '日记\\2026-11-20.md', blockId: 'ad-task' } },
            },
          },
        },
      },
    };
    winP.settings = { format: 'YYYY-MM-DD' };
    const winBindings = winP.deckJournalBindings('2026-11-20', '日记/2026-11-20.md');
    assert.equal(winBindings.get('sWin')?.blockId, 'ad-win', 'deckJournalBindings normalizes Windows backslashes in autoLogState');
    assert.equal(winBindings.get('sTask')?.blockId, 'ad-task', 'deckJournalBindings normalizes Windows backslashes in taskBindings');
    console.log('PASS parseLink (22+ agents/non-UUID/session-), ad-child*/ad-btw clock isolation & Windows rec.path bindings');
  })().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
