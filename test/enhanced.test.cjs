const assert = require('node:assert/strict');
const { DEFAULT_SOURCE, loadBuiltBundle, makeMoment } = require('./helpers.cjs');

const { Plugin, core: C, OB } = loadBuiltBundle(DEFAULT_SOURCE, { lang: 'zh' });
const { DEFAULTS } = C;

(async () => {
  // 1. advanceProgressLine: 0% -> 25% -> 50% -> 75% -> DONE (strictly idempotent)
  {
    let cur = '- TODO [#A] 写文档 1h ^ad-t1';
    const r1 = C.advanceProgressLine(cur, 25, '16:10');
    assert.equal(r1.nextPct, 25);
    assert.equal(r1.done, false);
    assert.equal(r1.changed, true);
    assert.equal(r1.nextRaw, '- TODO [#A] 写文档 1h 25% ^ad-t1');

    const r2 = C.advanceProgressLine(r1.nextRaw, 25, '16:10');
    assert.equal(r2.nextPct, 50);
    assert.equal(r2.nextRaw, '- TODO [#A] 写文档 1h 50% ^ad-t1');

    const r3 = C.advanceProgressLine(r2.nextRaw, 25, '16:10');
    assert.equal(r3.nextPct, 75);
    assert.equal(r3.nextRaw, '- TODO [#A] 写文档 1h 75% ^ad-t1');

    const r4 = C.advanceProgressLine(r3.nextRaw, 25, '16:10');
    assert.equal(r4.nextPct, 100);
    assert.equal(r4.done, true);
    assert.equal(r4.nextRaw, '- DONE 16:10 [#A] 写文档 1h ^ad-t1');

    // Idempotent on DONE / CANCELLED / [x]
    const r5 = C.advanceProgressLine(r4.nextRaw, 25, '16:20');
    assert.equal(r5.changed, false);
    assert.equal(r5.nextRaw, r4.nextRaw);
    assert.equal(C.advanceProgressLine('- [x] 已完成', 25, '16:20').changed, false);
    assert.equal(C.advanceProgressLine('- CANCELLED 不做了 25%', 25, '16:20').changed, false);

    // Non-multiple & fraction input
    const rFrac = C.advanceProgressLine('- DOING 10:00 看论文 1/3 2h', 25, '16:20');
    assert.equal(rFrac.nextPct, 50);
    assert.ok(rFrac.nextRaw.includes('50%') && !rFrac.nextRaw.includes('1/3'));
    const rOdd = C.advanceProgressLine('- TODO 梳理 40% ← 2026_11_25', 25, '16:20');
    assert.equal(rOdd.nextPct, 50);
    assert.ok(rOdd.nextRaw.includes('50%') && rOdd.nextRaw.includes('← 2026_11_25'));
  }

  // 2. respectEventOrder barrier in schedule()
  {
    const md = [
      '- TODO 早晨任务 30m',
      '- 14:00-15:00 评审会议',
      '- TODO 会后整理 30m',
      '- DOING 10:00 正在跑的任务 30m',
    ].join('\n');
    const cfgOff = { ...DEFAULTS, respectEventOrder: false, dayStart: 8, dayEnd: 24, minChunk: 0 };
    const itemsOff = C.parseJournal(md, cfgOff);
    // Inject an external calendar event (line: -1) that must NOT act as an outline barrier
    itemsOff.push({ kind: 'event', state: 'none', label: '外部日历', start: 960, end: 1020, line: -1, indent: 0, prio: false, cal: {} });
    const planOff = C.schedule(itemsOff, cfgOff, 600, 0);
    const afterOff = planOff.queue.find((t) => t.label.includes('会后整理'));
    assert.ok(afterOff.segments[0][0] < 840, 'respectEventOrder=false allows below-event task into morning gap');

    const cfgOn = { ...DEFAULTS, respectEventOrder: true, dayStart: 8, dayEnd: 24, minChunk: 0 };
    const itemsOn = C.parseJournal(md, cfgOn);
    itemsOn.push({ kind: 'event', state: 'none', label: '外部日历', start: 960, end: 1020, line: -1, indent: 0, prio: false, cal: {} });
    const planOn = C.schedule(itemsOn, cfgOn, 600, 0);
    const morningOn = planOn.queue.find((t) => t.label.includes('早晨任务'));
    const afterOn = planOn.queue.find((t) => t.label.includes('会后整理'));
    const doingOn = planOn.queue.find((t) => t.label.includes('正在跑的任务'));
    assert.ok(morningOn.segments[0][0] >= 600 && morningOn.segments[0][1] <= 840, 'task above event keeps morning gap');
    assert.ok(afterOn.segments[0][0] >= 900, `task below 14:00-15:00 event starts >= 15:00 (got ${afterOn.segments[0][0]})`);
    assert.equal(doingOn.segments[0][0], 600, 'DOING task ignores outline event barrier');
  }

  // 3. layoutSpiralLabels: CJK width, non-colliding AABB, Bezier leader paths
  {
    assert.equal(C.displayWidth('Ab1'), 3);
    assert.equal(C.displayWidth('中文Ab'), 6);
    const entries = [];
    for (let i = 0; i < 6; i++) {
      const a = -0.3 + i * 0.04;
      entries.push({
        item: { id: i },
        start: 600 + i * 20,
        end: 620 + i * 20,
        label: `并行任务标题测试编号 ${i + 1}`,
        midAngle: a,
        segR: 135,
        anchorX: 160 + 143 * Math.cos(a),
        anchorY: 160 + 143 * Math.sin(a),
        prioWeight: 1,
      });
    }
    const placed = C.layoutSpiralLabels(entries, { cx: 160, cy: 160 });
    assert.ok(placed.length >= 4, 'clusters still place multiple non-overlapping labels');
    for (let i = 0; i < placed.length; i++) {
      assert.match(placed[i].pathD, /^M .+ Q .+ /);
      for (let j = i + 1; j < placed.length; j++) {
        const A = placed[i], B = placed[j];
        const hit = A.x < B.x + B.w + 4 && A.x + A.w + 4 > B.x && A.y < B.y + B.h + 3 && A.y + A.h + 3 > B.y;
        assert.equal(hit, false, `labels ${i} and ${j} do not overlap`);
      }
    }
  }

  // Use measured widths in layout and truncate only at a grapheme boundary.
  {
    const entry = { label: '👩🏽‍💻WWWWWWWWWW', midAngle: 0 };
    const measure = (text) => [...text.replaceAll('👩🏽‍💻', '★')].reduce((width, c) => width + (c === '★' ? 156 : c === 'W' ? 13 : 4), 0);
    const [label] = C.layoutSpiralLabels([entry], { measure });
    assert.equal(label.text, '…', 'a grapheme wider than the available label must stay intact');
    assert.ok(measure(label.text) <= label.w - 14);
    const [wide] = C.layoutSpiralLabels([{ ...entry, label: 'WWWWWWWWWWWW' }], { measure });
    assert.equal(wide.text, 'WWWWWWWWWW…');
    assert.ok(measure(wide.text) <= wide.w - 14);
  }

  {
    const plugin = Object.create(Plugin.prototype);
    const path = 'Journal/2026-11-28.md';
    const cfg = { ...DEFAULTS };
    const raw = '- DOING 12:00 做任务 1h';
    const first = plugin.parsedSpiralJournal(path, raw, cfg);
    assert.equal(plugin.parsedSpiralJournal(path, raw, { ...cfg, minChunk: 10 }), first);
    plugin.settings = cfg;
    plugin.withCalendar = () => null;
    const snapshot = JSON.stringify(first.items);
    const opts = { content: raw, mirrorMap: new Map(), dayKey: '2026-11-28', bounds: {}, dayRel: 0, realRel: 0 };
    const initial = plugin.prepareSpiralDay({ path }, null, { ...opts, now: 730, realNow: 730 });
    const later = plugin.prepareSpiralDay({ path }, null, { ...opts, now: 750, realNow: 750 });
    assert.equal(initial.plan.from, 730);
    assert.equal(later.plan.from, 750);
    assert.equal(JSON.stringify(first.items), snapshot, 'live scheduling must not mutate cached parsed tasks');
    assert.notEqual(plugin.parsedSpiralJournal(path, raw, { ...cfg, dayCutoff: 0 }), first);
    assert.notEqual(plugin.parsedSpiralJournal(path, raw + '\n- TODO 加一项', cfg), first);
  }

  // 4. Mirror embed parsing, applyMirrorLines, source writeback & cache signatures
  {
    assert.equal(C.parseMirrorEmbed('- ![[项目/A#^ad-1]]').blockId, 'ad-1');
    assert.equal(C.parseMirrorEmbed('- 普通列表项'), null);
    const rawDaily = [
      '- ![[项目/A#^ad-1]]',
      '```md',
      '- ![[项目/A#^ad-1]]',
      '```',
      '\t- ![[项目/B#^b2|别名]]',
    ].join('\n');
    const resolved = new Map([
      [0, { path: '项目/A.md', line: 3, blockId: 'ad-1', rawLine: '- TODO [#A] 镜像源任务 1h 25% ^ad-1' }],
      [2, { path: '项目/A.md', line: 3, blockId: 'ad-1', rawLine: '- TODO 围栏内不应展开 ^ad-1' }],
      [4, { path: '项目/B.md', line: 8, blockId: 'b2', rawLine: '  - 14:00-15:00 镜像固定事件 ^b2' }],
    ]);
    const applied = C.applyMirrorLines(rawDaily, resolved);
    const outLines = applied.content.split('\n');
    assert.equal(outLines[0], '- TODO [#A] 镜像源任务 1h 25% ^ad-1');
    assert.equal(outLines[2], '- ![[项目/A#^ad-1]]', 'fenced code block stays untouched');
    assert.equal(outLines[4], '\t- 14:00-15:00 镜像固定事件 ^b2', 'preserves journal tab indent');
    assert.equal(applied.mirrorMap.get(0).path, '项目/A.md');
    assert.equal(applied.mirrorMap.get(4).line, 8);

    const parsed = C.parseJournal(applied.content, DEFAULTS);
    for (const it of parsed) {
      const mr = applied.mirrorMap.get(it.line);
      if (mr) it.mirror = mr;
    }
    assert.equal(parsed[0].mirror.path, '项目/A.md');
    assert.equal(parsed[0].progress, 0.25);

    // SpiralView._mutateUpNext writes progress advance back to mirror source file
    let srcFileText = '# A\n- TODO [#A] 镜像源任务 1h 25% ^ad-1\n';
    const srcTFile = new OB.TFile('项目/A.md');
    const dailyTFile = new OB.TFile('2026_11_27.md');
    const pStub = Object.create(Plugin.prototype);
    pStub.app = { vault: { getAbstractFileByPath: (p) => (p === '项目/A.md' ? srcTFile : dailyTFile) } };
    pStub.settings = { ...DEFAULTS, pomodoro: {} };
    pStub.agentDeck = () => null;
    pStub.journalView = () => null;
    pStub.editFile = async (f, fn) => {
      assert.equal(f.path, '项目/A.md', 'edits source note instead of daily note');
      const lines = srcFileText.split('\n');
      const ch = fn(lines);
      if (ch) srcFileText = lines.join('\n');
      return ch > 0;
    };
    pStub.kwFresh = () => [];
    pStub.kwSound = () => {};
    pStub.sound = () => {};
    const vStub = Object.create(C.SpiralView.prototype);
    vStub.app = pStub.app;
    vStub.plugin = pStub;
    vStub.render = async () => {};
    await vStub.advanceUpNextProgress(dailyTFile, '2026_11_27', parsed[0], 25);
    assert.ok(srcFileText.includes('- TODO [#A] 镜像源任务 1h 50% ^ad-1'), 'source note updated to 50%');

    // Cache signature invalidates on new settings & mirrors
    const baseC = C.pastDayComputeSig({ dayKey: '2026_11_26', content: 'x', cfg: DEFAULTS, cal: null, mirrorSig: '' });
    assert.notEqual(
      baseC,
      C.pastDayComputeSig({ dayKey: '2026_11_26', content: 'x', cfg: { ...DEFAULTS, respectEventOrder: true }, cal: null, mirrorSig: '' }),
    );
    assert.notEqual(
      baseC,
      C.pastDayComputeSig({ dayKey: '2026_11_26', content: 'x', cfg: DEFAULTS, cal: null, mirrorSig: '0:a.md:1:h' }),
    );
    const baseR = C.pastDayRenderSig({ computeSig: baseC, cfg: DEFAULTS, aiDay: null, gameDay: null, deckCount: 0, wideLabels: false });
    assert.notEqual(baseR, C.pastDayRenderSig({ computeSig: baseC, cfg: { ...DEFAULTS, hideDoneOnSpiral: true }, aiDay: null, gameDay: null, deckCount: 0, wideLabels: false }));
    assert.notEqual(baseR, C.pastDayRenderSig({ computeSig: baseC, cfg: { ...DEFAULTS, spiralCollapsed: true }, aiDay: null, gameDay: null, deckCount: 0, wideLabels: false }));
    assert.notEqual(baseR, C.pastDayRenderSig({ computeSig: baseC, cfg: DEFAULTS, aiDay: null, gameDay: null, deckCount: 0, wideLabels: true }));
    assert.notEqual(baseR, C.pastDayRenderSig({ computeSig: baseC, cfg: { ...DEFAULTS, showSpiralLabels: 'on' }, aiDay: null, gameDay: null, deckCount: 0, wideLabels: true }));
    assert.notEqual(baseR, C.pastDayRenderSig({ computeSig: baseC, cfg: { ...DEFAULTS, progressStep: 10 }, aiDay: null, gameDay: null, deckCount: 0, wideLabels: false }));
  }

  // 5. Items #1-#9 polish: URL stripping, English 12h AM/PM ranges, bidirectional progress step, dynamic tight viewBox, vertex labels, minute alignment
  {
    // 5a. stripLinkUrls prevents URL numbers from polluting time/duration/progress
    assert.equal(C.stripLinkUrls('[Spec](https://example.com/10-12/30m/50%) `code 1h`'), 'Spec `code 1h`');
    const urlItems = C.parseJournal('- TODO [修复 PR](https://github.com/a/b/issues/10-12/30m/50%) 1h', DEFAULTS);
    assert.equal(urlItems.length, 1);
    assert.equal(urlItems[0].kind, 'task');
    assert.equal(urlItems[0].dur, 60);
    assert.equal(urlItems[0].progress, null);

    // 5b. parseEnglishRange: 9am-11am, 2:30pm to 4pm, 2-4pm, 11-1pm; bare prose 1-2 ignored
    const e1 = C.parseEnglishRange('9am-11am Standup');
    assert.deepEqual([e1.start, e1.end], [540, 660]);
    const e2 = C.parseEnglishRange('2:30pm to 4pm Design sync');
    assert.deepEqual([e2.start, e2.end], [870, 960]);
    const e3 = C.parseEnglishRange('2-4pm Deep work');
    assert.deepEqual([e3.start, e3.end], [840, 960]);
    const e4 = C.parseEnglishRange('11-1pm Lunch');
    assert.deepEqual([e4.start, e4.end], [660, 780]);
    const e5 = C.parseEnglishRange('10-12pm Morning block');
    assert.deepEqual([e5.start, e5.end], [600, 720]);
    const e6 = C.parseEnglishRange('12-2pm Afternoon');
    assert.deepEqual([e6.start, e6.end], [720, 840]);
    const e7 = C.parseEnglishRange('12-1am Late night');
    assert.deepEqual([e7.start, e7.end], [0, 60]);
    const e8 = C.parseEnglishRange('11-1am Midnight');
    assert.deepEqual([e8.start, e8.end], [1380, 1500]);
    assert.equal(C.parseEnglishRange('14am-15am Invalid'), null);
    assert.equal(C.parseEnglishRange('方案 1-2 对比'), null);
    const parsedEn = C.parseJournal('- TODO 2-4pm Design review', DEFAULTS);
    assert.equal(parsedEn[0].kind, 'event');
    assert.equal(parsedEn[0].start, 840);
    assert.equal(parsedEn[0].end, 960);
    assert.equal(parsedEn[0].label, 'Design review');

    // 5c. stepProgressLine forward & backward (10% and 25%) + strict DONE/0% idempotency
    const s10 = C.stepProgressLine('- DOING 文档', 10, '16:00');
    assert.equal(s10.nextPct, 10);
    assert.equal(s10.nextRaw, '- DOING 文档 10%');
    const back1 = C.stepProgressLine('- TODO 文档 75% ^ad-1', -25, '16:00');
    assert.equal(back1.nextPct, 50);
    assert.equal(back1.nextRaw, '- TODO 文档 50% ^ad-1');
    const backZero = C.stepProgressLine('- TODO 文档 25% ^ad-1', -25, '16:00');
    assert.equal(backZero.nextPct, 0);
    assert.equal(backZero.nextRaw, '- TODO 文档 ^ad-1');
    const backNoop = C.stepProgressLine('- TODO 文档 ^ad-1', -25, '16:00');
    assert.equal(backNoop.changed, false);
    const backDoneNoop = C.stepProgressLine('- DONE 10:00 文档 ^ad-1', -25, '16:00');
    assert.equal(backDoneNoop.changed, false);

    // 5d. formatSpiralLabel, contour-hugging 2-line / dense 1-line layout, rounded elbow pathD & tight viewBox
    const fmtAi = C.formatSpiralLabel({
      label: '🤖 agent-deck -> 梳理记忆方案并重设计界面',
      start: 125, end: 250, totalDur: 125, isAi: true, progress: 0.5,
    }, 18, false);
    assert.ok(!fmtAi.text.includes('agent-deck ->'), 'strips project prefix and promotes task title');
    assert.ok(fmtAi.text.startsWith('梳理记忆'), `promoted title got ${fmtAi.text}`);
    assert.equal(fmtAi.meta, '🤖 02:05–04:10 · 2h5m · 50%');

    const fmtDone = C.formatSpiralLabel({ label: '跑步', start: 88, end: 138, totalDur: 44, done: true }, 18, false);
    assert.equal(fmtDone.text, '✓ 跑步');
    assert.equal(fmtDone.meta, '01:28–02:18 · 44m');

    const fmtMir = C.formatSpiralLabel({ label: '镜像待办', start: 600, end: 660, isMirror: true }, 18, true);
    assert.equal(fmtMir.text, '↗ 镜像待办');
    assert.equal(fmtMir.meta, '');
    assert.equal(fmtMir.durText, '1h');

    const rightAndTop = [
      { item: { id: 'r1' }, start: 600, end: 660, totalDur: 60, label: '右侧任务一', midAngle: 0, segR: 135, anchorX: 303, anchorY: 160, toneCls: 'is-main', done: false, prioWeight: 3 },
      { item: { id: 'v1' }, start: 720, end: 760, totalDur: 40, label: '顶点任务二', midAngle: -Math.PI / 2, segR: 140, anchorX: 160, anchorY: 11, toneCls: 'is-event', done: true, prioWeight: 2 },
    ];
    const placedRT = C.layoutSpiralLabels(rightAndTop, { cx: 160, cy: 160, maxCols: 20 });
    assert.equal(placedRT.length, 2);
    const rLb = placedRT.find((x) => x.item.id === 'r1');
    assert.equal(rLb.compact, false);
    assert.equal(rLb.h, 27);
    assert.match(rLb.pathD, /^M .+ L .+ Q .+ L .+$/);
    const vLb = placedRT.find((x) => x.item.id === 'v1');
    assert.equal(vLb.atVertex, true);
    assert.equal(vLb.done, true);
    const vbTight = C.computeSpiralViewBox(placedRT);
    assert.equal(vbTight.x, -10, 'no left-side labels -> left viewBox stays tight at -10');
    assert.ok(vbTight.w < 510, `tight viewBox saves left padding (w=${vbTight.w})`);

    // Dense right side (> 6 labels) switches that side to compact 1-line layout
    const denseRight = Array.from({ length: 8 }, (_, idx) => {
      const a = -0.8 + idx * 0.22;
      return {
        item: { id: `d${idx}` }, start: 480 + idx * 45, end: 520 + idx * 45,
        label: `密集任务${idx + 1}`, midAngle: a, segR: 135,
        anchorX: 160 + 143 * Math.cos(a), anchorY: 160 + 143 * Math.sin(a), prioWeight: 1,
      };
    });
    const placedDense = C.layoutSpiralLabels(denseRight, { cx: 160, cy: 160, maxCols: 18 });
    assert.ok(placedDense.every((lb) => lb.atVertex || lb.compact === true), 'dense side falls back to compact 1-line');

    // 5d-2. 4-mode label policy, physical font compensation & narrow both-sides layout
    const policyOf = (...a) => JSON.parse(JSON.stringify(C.resolveSpiralLabelPolicy(...a)));
    assert.deepEqual(policyOf('auto', 320, { dayRel: 0 }), { mode: 'auto', show: false, includeDone: false, narrow: true });
    assert.deepEqual(policyOf('auto', 420, { dayRel: 0 }), { mode: 'auto', show: true, includeDone: false, narrow: true });
    assert.deepEqual(policyOf('auto', 420, { dayRel: -1 }), { mode: 'auto', show: true, includeDone: true, narrow: true });
    assert.deepEqual(policyOf('auto', 580, { dayRel: 0 }), { mode: 'auto', show: true, includeDone: true, narrow: false });
    assert.deepEqual(policyOf('active', 600, { dayRel: 0 }), { mode: 'active', show: true, includeDone: false, narrow: false });
    assert.deepEqual(policyOf('on', 400, { dayRel: 0 }), { mode: 'on', show: true, includeDone: true, narrow: true });
    assert.deepEqual(policyOf('off', 600, { dayRel: 0 }), { mode: 'off', show: false, includeDone: false, narrow: false });

    const narrowScale = C.computeSpiralLabelScale(390, 500);
    assert.ok(narrowScale > 1.2 && 10.5 * narrowScale * (390 / 500) >= 10.7, `narrow font compensation keeps readable >=10.7px (scale=${narrowScale})`);
    assert.equal(C.computeSpiralLabelScale(600, 500), 1);

    const bothNarrowEntries = [
      { item: { id: 'l1' }, start: 1140, end: 1180, totalDur: 40, label: '左侧进行中任务很长的名字', midAngle: Math.PI - 0.15, segR: 135, prioWeight: 4, done: false },
      { item: { id: 'l2' }, start: 1080, end: 1120, totalDur: 40, label: '左侧底部任务很长的名字', midAngle: Math.PI / 2 - 0.35, segR: 135, prioWeight: 3, done: false },
      { item: { id: 'r1' }, start: 840, end: 900, totalDur: 60, label: '右侧已完成任务很长的名字', midAngle: 0.15, segR: 135, prioWeight: 1, done: true },
      { item: { id: 'r2' }, start: 780, end: 820, totalDur: 40, label: '右侧顶部事件很长的名字', midAngle: -Math.PI / 2 + 0.38, segR: 135, prioWeight: 2, done: false },
      { item: { id: 'r3' }, start: 900, end: 950, totalDur: 50, label: '右侧进行中任务很长的名字', midAngle: -0.2, segR: 135, prioWeight: 3, done: false },
    ];
    const activeOnlyPlaced = C.layoutSpiralLabels(bothNarrowEntries, { cx: 160, cy: 160, containerW: 400, fontScale: narrowScale, includeDone: false });
    assert.equal(activeOnlyPlaced.some((lb) => lb.done), false, 'includeDone: false filters out completed labels');
    assert.ok(activeOnlyPlaced.every((lb) => lb.atVertex || (lb.compact && lb.durText === '')), 'narrow both-sides labels force compact 1-line mode without inline duration');
    assert.ok(activeOnlyPlaced.every((lb) => [...lb.text].length >= 5), `narrow both-sides preserves >=5 readable chars: ${activeOnlyPlaced.map((x) => x.text).join(',')}`);
    assert.ok(activeOnlyPlaced.some((lb) => lb.item.id === 'r2' && lb.atVertex), 'angles inside expanded vertexCos (0.52) promote to top/bottom band');
    const allNarrowPlaced = C.layoutSpiralLabels(bothNarrowEntries, { cx: 160, cy: 160, containerW: 400, fontScale: narrowScale, includeDone: true });
    assert.ok(allNarrowPlaced.every((lb) => lb.atVertex || (lb.compact && lb.durText === '')), 'narrow both-sides on-mode drops inline duration');
    assert.ok(allNarrowPlaced.every((lb) => [...lb.text].length >= 5), `narrow both-sides on-mode preserves >=5 readable chars: ${allNarrowPlaced.map((x) => x.text).join(',')}`);
    for (let i = 0; i < allNarrowPlaced.length; i++) {
      for (let j = i + 1; j < allNarrowPlaced.length; j++) {
        const A = allNarrowPlaced[i], B = allNarrowPlaced[j];
        const overlap = A.x < B.x + B.w + 4 && A.x + A.w + 4 > B.x && A.y < B.y + B.h + 3 && A.y + A.h + 3 > B.y;
        assert.equal(overlap, false, `compensated narrow labels ${i} and ${j} never overlap`);
      }
    }

    // 5e. msToNextMinute alignment
    assert.equal(C.msToNextMinute(60000), 60050);
    assert.equal(C.msToNextMinute(60000 + 45000), 15050);
  }

  // 6. Cross-cutoff & overnight 24h time ranges wrap by +1440 (never +720)
  {
    const lateCfg = { ...DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 };
    const sleepEv = C.parseJournal('- 2:46~9:42 😴 睡觉', lateCfg)[0];
    assert.equal(sleepEv.kind, 'event');
    assert.equal(sleepEv.start, 166);
    assert.equal(sleepEv.end, 582);
    assert.equal(sleepEv.end - sleepEv.start, 416);

    const sleepDoneEv = C.parseJournal('- DONE 😴 睡觉 2:46~9:42', lateCfg)[0];
    assert.equal(sleepDoneEv.kind, 'event');
    assert.equal(sleepDoneEv.state, 'done');
    assert.equal(sleepDoneEv.start, 166);
    assert.equal(sleepDoneEv.end, 582);
    assert.equal(sleepDoneEv.end - sleepDoneEv.start, 416);

    const sleepDoneTask = C.parseJournal('- DONE 2:46~9:42 😴 睡觉', lateCfg)[0];
    assert.equal(sleepDoneTask.kind, 'task');
    assert.equal(sleepDoneTask.state, 'done');
    assert.deepEqual([...sleepDoneTask.actual], [1606, 2022]);
    assert.equal(sleepDoneTask.dur, 416);

    const sleepBareDone = C.parseJournal('- DONE 2-9 😴 睡觉', lateCfg)[0];
    assert.equal(sleepBareDone.kind, 'task');
    assert.deepEqual([...sleepBareDone.actual], [1560, 1980]);
    assert.equal(sleepBareDone.dur, 420);

    const sleepToEv = C.parseJournal('- 2:46 to 9:42 Sleep', lateCfg)[0];
    assert.equal(sleepToEv.kind, 'event');
    assert.equal(sleepToEv.start, 166);
    assert.equal(sleepToEv.end, 582);
    assert.equal(sleepToEv.end - sleepToEv.start, 416);

    const overnight23 = C.parseJournal('- 23:00~09:42 睡觉', lateCfg)[0];
    assert.equal(overnight23.start, 1380);
    assert.equal(overnight23.end, 2022);
    assert.equal(overnight23.end - overnight23.start, 642);

    const overnight21 = C.parseJournal('- 21:00~09:42 睡觉', lateCfg)[0];
    assert.equal(overnight21.start, 1260);
    assert.equal(overnight21.end, 2022);
    assert.equal(overnight21.end - overnight21.start, 762);

    const cfgCutoff0 = { ...DEFAULTS, dayStart: 8, dayEnd: 24, dayCutoff: 0 };
    const overnight22 = C.parseJournal('- 22:00~02:00 加班', cfgCutoff0)[0];
    assert.equal(overnight22.start, 1320);
    assert.equal(overnight22.end, 1560);
    assert.equal(overnight22.end - overnight22.start, 240);

    const morningCutoff0 = C.parseJournal('- 2:46~9:42 😴 睡觉', cfgCutoff0)[0];
    assert.equal(morningCutoff0.start, 166);
    assert.equal(morningCutoff0.end, 582);
    assert.equal(morningCutoff0.end - morningCutoff0.start, 416);

    const enOver1 = C.parseEnglishRange('23:00 to 09:42 Sleep');
    assert.deepEqual([enOver1.start, enOver1.end], [1380, 2022]);
    const enOver2 = C.parseEnglishRange('22:00 to 02:00 Work');
    assert.deepEqual([enOver2.start, enOver2.end], [1320, 1560]);

    // End-to-end pipeline check for 2:46~9:42 😴 睡觉
    assert.equal(C.clock(sleepEv.start), '02:46');
    assert.equal(C.clock(sleepEv.end), '09:42');
    assert.equal(C.dur(sleepEv.end - sleepEv.start), '6h56m');
    const sleepNote = '- 2:46~9:42 😴 睡觉\n- TODO 整理笔记 30m';
    const sleepItems = C.parseJournal(sleepNote, lateCfg);
    C.applyWork(sleepItems, { ...lateCfg, workLog: {} }, '2026_11_27', 1700, 0, {});
    const sleepPlan = C.schedule(sleepItems, lateCfg, 1700, 0, {});
    const sleepCapDefault = C.capacity(sleepItems, sleepPlan, lateCfg, 1700, 0, {});
    const owlCfg = { ...DEFAULTS, dayStart: 8, dayEnd: 32, dayCutoff: 8 };
    const sleepItemsOwl = C.parseJournal(sleepNote, owlCfg);
    const sleepPlanOwl = C.schedule(sleepItemsOwl, owlCfg, 1700, 0, {});
    const sleepCapOwl = C.capacity(sleepItemsOwl, sleepPlanOwl, owlCfg, 1700, 0, {});
    const sleepGaps = C.pastGaps(lateCfg.dayStart * 60, lateCfg.dayEnd * 60, 1700, [[sleepEv.start, sleepEv.end]]);
    const sleepDayRev = C.dayReview(sleepItems, lateCfg, { live: true });
    const sleepPeriodRev = C.buildPeriodReview([{ dayKey: '2026_11_27', dateStr: '2026-11-27', content: sleepNote, isToday: true, now: 1700 }], lateCfg);
    assert.ok(sleepPlan.available >= 0 && sleepCapDefault.totalFixed === 102 && sleepCapOwl.totalFixed === 314);
    assert.ok(sleepGaps.every(([a, b]) => b > a));
    assert.ok(sleepDayRev.rows.every((r) => (r.actualMinutes ?? 0) >= 0));
    assert.ok(sleepPeriodRev.timeBudget.events >= 0 && sleepPeriodRev.timeBudget.unrecorded >= 0);

    // English AM/PM precedence over RANGE_RE & DONE leading ranges
    const pm1 = C.parseJournal('- 2:30-4pm Meeting', DEFAULTS)[0];
    assert.equal(pm1.kind, 'event');
    assert.deepEqual([pm1.start, pm1.end], [870, 960]);
    assert.equal(pm1.label, 'Meeting');

    const pm2 = C.parseJournal('- 11:00-1:00pm Lunch', DEFAULTS)[0];
    assert.equal(pm2.kind, 'event');
    assert.deepEqual([pm2.start, pm2.end], [660, 780]);
    assert.equal(pm2.label, 'Lunch');

    const pm3 = C.parseJournal('- 9:30-11pm Dinner', DEFAULTS)[0];
    assert.equal(pm3.kind, 'event');
    assert.deepEqual([pm3.start, pm3.end], [1290, 1380]);
    assert.equal(pm3.label, 'Dinner');

    const pmDone1 = C.parseJournal('- DONE 2:30-4pm Meeting', DEFAULTS)[0];
    assert.equal(pmDone1.kind, 'task');
    assert.deepEqual([...pmDone1.actual], [870, 960]);
    assert.equal(pmDone1.dur, 90);

    const pmDone2 = C.parseJournal('- DONE 2-4pm Meeting', DEFAULTS)[0];
    assert.equal(pmDone2.kind, 'task');
    assert.deepEqual([...pmDone2.actual], [840, 960]);
    assert.equal(pmDone2.dur, 120);

    const pmGuard = C.parseJournal('- 14:00-15:00 pm review', DEFAULTS)[0];
    assert.equal(pmGuard.kind, 'event');
    assert.deepEqual([pmGuard.start, pmGuard.end], [840, 900]);
    assert.equal(pmGuard.label, 'pm review');

    // Bare integer range br must not hijack duration ranges
    const durDoneM = C.parseJournal('- DONE 10-15m 整理', DEFAULTS)[0];
    assert.equal(durDoneM.actual, undefined);
    assert.equal(durDoneM.dur, 15);

    const durDoneH = C.parseJournal('- DONE 1-2h 写稿', DEFAULTS)[0];
    assert.equal(durDoneH.actual, undefined);
    assert.equal(durDoneH.dur, 120);

    const durDoneCn = C.parseJournal('- DONE 2-3小时 写稿', DEFAULTS)[0];
    assert.equal(durDoneCn.actual, undefined);
    assert.equal(durDoneCn.dur, 180);

    // Invalid clock bounds rejected
    assert.equal(C.parseJournal('- 10:00-99 价格', DEFAULTS).length, 0);
    assert.equal(C.parseJournal('- 10:75-11:00 错误分钟', DEFAULTS).length, 0);
    assert.equal(C.parseClock('⏱ 10:75–11:00', DEFAULTS), null);

    // clock() and dur() edge cases
    assert.equal(C.clock(59.7), '01:00');
    assert.equal(C.clock(14 * 60 + 59.6), '15:00');
    assert.equal(C.clock(1439.8), '00:00');
    assert.equal(C.clock(-10), '23:50');
    assert.equal(C.clock(1606), '02:46');
    assert.equal(C.clock(2022), '09:42');
    assert.equal(C.dur(416), '6h56m');
    assert.equal(C.dur(-304), '-5h4m');
    assert.equal(C.dur(0), '0m');
  }

  // 7. Chinese period prefixes, symmetric AM/PM inference & zero-length range rejection
  {
    const cnCases = [
      ['- 下午3点到5点 上课', 900, 1020, '上课'],
      ['- 下午3点到4点 开会', 900, 960, '开会'],
      ['- 下午3点-3点半 站会', 900, 930, '站会'],
      ['- 中午12点-1点半 午饭', 720, 810, '午饭'],
      ['- 中午11点半-1点 午饭', 690, 780, '午饭'],
      ['- 晚上8点半-10点 直播', 1230, 1320, '直播'],
      ['- 晚上10点-12点 写总结', 1320, 1440, '写总结'],
      ['- 晚上11点-2点 加班', 1380, 1560, '加班'],
      ['- 晚上11点到早上7点 睡觉', 1380, 1860, '睡觉'],
      ['- 凌晨2点46到早上9点42 睡觉', 166, 582, '睡觉'],
    ];
    for (const [line, expS, expE, expLabel] of cnCases) {
      const it = C.parseJournal(line, { ...DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 })[0];
      assert.equal(it.kind, 'event', line);
      assert.equal(it.start, expS, `${line} start`);
      assert.equal(it.end, expE, `${line} end`);
      assert.equal(it.label, expLabel, `${line} label`);
    }
    const cnPin = C.parseJournal('- TODO 下午3点 打电话 15m', DEFAULTS)[0];
    assert.equal(cnPin.kind, 'event');
    assert.deepEqual([cnPin.start, cnPin.end], [900, 915]);
    assert.equal(cnPin.label, '打电话');
    const cnNoFalse = C.parseJournal('- TODO 下午整理笔记 30m', DEFAULTS)[0];
    assert.equal(cnNoFalse.kind, 'task');
    assert.equal(cnNoFalse.dur, 30);
    assert.equal(cnNoFalse.label, '下午整理笔记');

    const symCases = [
      ['- 2pm-4 Meeting', 840, 960],
      ['- 2:30pm-4 Meeting', 870, 960],
      ['- 12pm-2 Lunch', 720, 840],
      ['- 11:30pm-7:20 Sleep', 1410, 1880],
      ['- 11pm-12 Late', 1380, 1440],
      ['- 10am-12 Morning', 600, 720],
      ['- 11am-1 Lunch', 660, 780],
      ['- 2:00-2:30pm Standup', 840, 870],
      ['- 2:00pm-2:30 Standup', 840, 870],
    ];
    for (const [line, expS, expE] of symCases) {
      const it = C.parseJournal(line, DEFAULTS)[0];
      assert.equal(it.kind, 'event', line);
      assert.deepEqual([it.start, it.end], [expS, expE], line);
    }

    // Zero-length range rejection (explicit 00:00~24:00 preserved)
    assert.equal(C.parseJournal('- 08:00~08:00 同起止', DEFAULTS).length, 0);
    assert.equal(C.parseJournal('- 下午3点半-3点半 测试', DEFAULTS).length, 0);
    assert.equal(C.parseJournal('- 08:00 to 08:00 Test', DEFAULTS).length, 0);
    assert.equal(C.parseJournal('- 2pm-2 Test', DEFAULTS).length, 0);
    const doneZero = C.parseJournal('- DONE 8-8 占位', DEFAULTS)[0];
    assert.equal(doneZero.actual, undefined);
    const fullDay = C.parseJournal('- 00:00~24:00 全天', { ...DEFAULTS, dayStart: 0, dayEnd: 24, dayCutoff: 0 })[0];
    assert.equal(fullDay.end - fullDay.start, 1440);
  }

  // 8. 次日/第二天, single AM/PM, N点 measure guard, cleanLabel preservation, clockDay/clockRange & schedule presets
  {
    const nextDayCases = [
      ['- 23:00-次日7:20 睡觉', 1380, 1880, '睡觉'],
      ['- 23:00~次日07:20 睡觉', 1380, 1880, '睡觉'],
      ['- 23点50分-次日7点20分 睡觉', 1430, 1880, '睡觉'],
      ['- 23:00-第二天7:20 睡觉', 1380, 1880, '睡觉'],
      ['- 晚上11点-次日7点 睡觉', 1380, 1860, '睡觉'],
      ['- 08:00-次日08:00 全天', 480, 1920, '全天'],
    ];
    for (const [line, expS, expE, expL] of nextDayCases) {
      const it = C.parseJournal(line, DEFAULTS)[0];
      assert.equal(it.kind, 'event', line);
      assert.deepEqual([it.start, it.end], [expS, expE], line);
      assert.equal(it.label, expL, `${line} label`);
    }

    const pCall = C.parseJournal('- TODO 3pm Call mom 15m', DEFAULTS)[0];
    assert.equal(pCall.kind, 'event');
    assert.deepEqual([pCall.start, pCall.end], [900, 915]);
    assert.equal(pCall.label, 'Call mom');

    const pStand = C.parseJournal('- TODO 9:30am Standup 30m', DEFAULTS)[0];
    assert.equal(pStand.kind, 'event');
    assert.deepEqual([pStand.start, pStand.end], [570, 600]);
    assert.equal(pStand.label, 'Standup');

    const pRev = C.parseJournal('- TODO 2:30pm Review 30m', DEFAULTS)[0];
    assert.equal(pRev.kind, 'event');
    assert.deepEqual([pRev.start, pRev.end], [870, 900]);
    assert.equal(pRev.label, 'Review');

    const dFinish = C.parseJournal('- DONE 3pm Finish doc', DEFAULTS)[0];
    assert.equal(dFinish.kind, 'task');
    assert.equal(dFinish.doneAt, 900);
    assert.equal(dFinish.label, 'Finish doc');

    const gSpec = C.parseJournal('- DOING 2:30pm Write spec 1h', DEFAULTS)[0];
    assert.equal(gSpec.kind, 'task');
    assert.equal(gSpec.startedAt, 870);
    assert.equal(gSpec.dur, 60);
    assert.equal(gSpec.label, 'Write spec');

    const pGuard = C.parseJournal('- TODO 14:00 pm review 30m', DEFAULTS)[0];
    assert.equal(pGuard.kind, 'event');
    assert.deepEqual([pGuard.start, pGuard.end], [840, 870]);
    assert.equal(pGuard.label, 'pm review');

    // Measure-word "N点" guard
    for (const [line, expDur, expLabel] of [
      ['- TODO 总结3点心得 30m', 30, '总结3点心得'],
      ['- TODO 整理5点反馈 20m', 20, '整理5点反馈'],
      ['- TODO 读第3点到第5点 30m', 30, '读第3点到第5点'],
    ]) {
      const it = C.parseJournal(line, DEFAULTS)[0];
      assert.equal(it.kind, 'task', line);
      assert.equal(it.dur, expDur, line);
      assert.equal(it.label, expLabel, line);
    }
    const call16 = C.parseJournal('- TODO 16点打电话 15m', DEFAULTS)[0];
    assert.equal(call16.kind, 'event');
    assert.deepEqual([call16.start, call16.end], [960, 975]);

    // cleanLabel preservation
    assert.equal(C.parseJournal('- 07:30~08:30 跨8点起床', DEFAULTS)[0].label, '跨8点起床');
    assert.equal(C.parseJournal('- 23:00-07:30 睡了8个半小时', DEFAULTS)[0].label, '睡了8个半小时');
    assert.equal(C.parseJournal('- TODO 报错 10:75 排查', DEFAULTS)[0].label, '报错 10:75 排查');

    // clockDay & clockRange
    assert.equal(C.clockRange(840, 900), '14:00–15:00');
    assert.equal(C.clockRange(1320, 1440), '22:00–00:00');
    assert.equal(C.clockRange(1380, 1880), '23:00–次日07:20');
    assert.equal(C.clockRange(1606, 2022), '次日 02:46–09:42');
    assert.equal(C.clockDay(1606), '次日 02:46');
    assert.equal(C.clockDay(600), '10:00');

    // scheduleConflictHint & SCHEDULE_PRESETS
    const badHint = C.scheduleConflictHint({ dayStart: 8, dayEnd: 24, dayCutoff: 4 });
    assert.ok(badHint.includes('00:00') && badHint.includes('04:00'), badHint);
    const lateCutoff0Hint = C.scheduleConflictHint({ dayStart: 9, dayEnd: 26, dayCutoff: 0 });
    assert.ok(lateCutoff0Hint.includes('02:00') && lateCutoff0Hint.includes('00:00'), lateCutoff0Hint);
    assert.equal(C.scheduleConflictHint({ dayStart: 9, dayEnd: 26, dayCutoff: 2 }), '');
    const invStartHint = C.scheduleConflictHint({ dayStart: 2, dayEnd: 28, dayCutoff: 4 });
    assert.ok(invStartHint.includes('02:00') && invStartHint.includes('04:00'), invStartHint);
    assert.ok(C.scheduleConflictHint({ dayStart: 12, dayEnd: 12, dayCutoff: 0 }).length > 0);
    assert.equal(C.SCHEDULE_PRESETS.length, 3);
    for (const pr of C.SCHEDULE_PRESETS) {
      assert.equal(C.scheduleConflictHint(pr), '', `preset ${pr.id} has no conflict`);
    }

    // Customizable schedule presets & flexible hour parsing
    assert.equal(C.parseScheduleHour('7'), 7);
    assert.equal(C.parseScheduleHour('07:30'), 7.5);
    assert.equal(C.parseScheduleHour('24:00'), 24);
    assert.equal(C.parseScheduleHour('次日04:00'), 28);
    assert.equal(C.parseScheduleHour('+1 02:30'), 26.5);
    assert.equal(C.parseScheduleHour('28'), 28);
    assert.equal(C.parseScheduleHour('24', { min: 0, max: 23.99 }), null);
    assert.equal(C.parseScheduleHour('10:75'), null);
    assert.equal(C.fmtScheduleHour(24), '24:00');
    assert.equal(C.fmtScheduleHour(28), '次日04:00');
    assert.equal(C.fmtScheduleHour(7.5), '07:30');
    assert.equal(C.formatScheduleDesc({ dayStart: 7.5, dayEnd: 28, dayCutoff: 4 }), '07:30–次日04:00 · 04:00换日');

    const cleanedPresets = C.sanitizeCustomPresets([
      { id: 'c1', name: '早鸟', dayStart: 6.5, dayEnd: 23, dayCutoff: 0 },
      { id: 'regular', name: '重名ID', dayStart: 9, dayEnd: 25, dayCutoff: 1 },
      { id: 'bad1', name: '', dayStart: 7, dayEnd: 24, dayCutoff: 0 },
      { id: 'bad2', name: '倒挂', dayStart: 10, dayEnd: 9, dayCutoff: 0 },
      { id: 'bad3', name: '越界分界', dayStart: 8, dayEnd: 24, dayCutoff: 24 },
    ]);
    assert.equal(cleanedPresets.length, 2);
    assert.equal(cleanedPresets[0].custom, true);
    assert.notEqual(cleanedPresets[1].id, 'regular');
    const customCfg = { ...DEFAULTS, dayStart: 6.5, dayEnd: 23, dayCutoff: 0, customSchedulePresets: cleanedPresets };
    assert.equal(C.allSchedulePresets(customCfg).length, 5);
    assert.equal(C.matchSchedulePreset(customCfg)?.name, '早鸟');
    assert.equal(C.matchSchedulePreset({ ...DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 })?.id, 'regular');
    assert.equal(C.matchSchedulePreset({ ...DEFAULTS, dayStart: 7.5, dayEnd: 24, dayCutoff: 0 }), null);

    // Unclamped dayBounds input & auto-expanding spiral bounds
    const regCfg = { ...DEFAULTS, dayStart: 7, dayEnd: 24, dayCutoff: 0 };
    assert.deepEqual({ ...C.resolveBoundInput('start', '06:15', 420, regCfg) }, { t: 375 });
    assert.deepEqual({ ...C.resolveBoundInput('end', '01:30', 420, regCfg) }, { t: 1530 });
    assert.deepEqual({ ...C.resolveBoundInput('end', '09:50', 600, regCfg) }, { t: 590 });
    assert.deepEqual({ ...C.resolveBoundInput('end', '次日02:30', 420, regCfg) }, { t: 1590 });
    assert.deepEqual({ ...C.resolveBoundInput('end', '24:00', 420, regCfg) }, { t: 1440 });
    assert.deepEqual({ ...C.resolveBoundInput('start', '', 420, regCfg) }, { t: null });
    assert.ok(C.resolveBoundInput('start', 'abc', 420, regCfg).bad);

    const lateCfg = { ...DEFAULTS, dayStart: 8, dayEnd: 28, dayCutoff: 4 };
    const bNormal = C.computeSpiralBounds(lateCfg, {}, [[540, 600]]);
    assert.deepEqual([bNormal.S, bNormal.E, bNormal.expanded], [480, 1680, false]);
    const bEarly = C.computeSpiralBounds(lateCfg, {}, [[390, 420], [-10, 50], [900, 9999]]);
    assert.deepEqual([bEarly.S, bEarly.E, bEarly.S1, bEarly.expanded], [360, 1680, 480, true]);
    const bLate = C.computeSpiralBounds(lateCfg, {}, [[1606, 2022]]);
    assert.deepEqual([bLate.S, bLate.E, bLate.expanded], [480, 2040, true]);
    const bExplicit = C.computeSpiralBounds(lateCfg, { start: 330, end: 1890 }, []);
    assert.deepEqual([bExplicit.S, bExplicit.E, bExplicit.S1, bExplicit.E1, bExplicit.expanded], [300, 1920, 330, 1890, true]);

    // schedule() does not truncate worked or startedAt segments earlier than dayStart
    const earlyTasks = [
      { kind: 'task', state: 'open', dur: 120, worked: [[360, 420]], spentToday: 60, spentBefore: 0, label: '早起写稿' },
      { kind: 'task', state: 'open', doing: true, dur: 120, startedAt: 390, label: '早起进行中' },
    ];
    C.schedule(earlyTasks, { ...DEFAULTS, dayStart: 8, dayEnd: 24, dayCutoff: 0 }, 540, 0, {});
    assert.deepEqual([...earlyTasks[0].segments[0]], [360, 420]);
    assert.deepEqual([...earlyTasks[1].segments[0]], [390, 540]);
  }

  // 7. Outer label 2D radial push-out, non-degenerate vertex Bezier, DONE cleanup & playback moment
  {
    const shiftedVertex = [
      { item: { id: 'vt1' }, start: 700, end: 730, totalDur: 30, label: '顶部主标签一', midAngle: -Math.PI / 2, segR: 140, anchorX: 160, anchorY: 11, prioWeight: 3 },
      { item: { id: 'vt2' }, start: 730, end: 760, totalDur: 30, label: '顶部偏移标签二', midAngle: -Math.PI / 2 + 0.08, segR: 140, anchorX: 171, anchorY: 12, prioWeight: 2 },
    ];
    const placedV = C.layoutSpiralLabels(shiftedVertex, { cx: 160, cy: 160, containerW: 680 });
    assert.equal(placedV.length, 2);
    const v2 = placedV.find((x) => x.item.id === 'vt2');
    const qMatch = /^M\s+([-\d.]+),([-\d.]+)\s+Q\s+([-\d.]+),([-\d.]+)\s+([-\d.]+),([-\d.]+)$/.exec(v2.pathD);
    assert.ok(qMatch, `vertex label keeps quadratic Bezier: ${v2.pathD}`);
    assert.equal(Number(qMatch[3]), Number(qMatch[1]), 'vertex Bezier control X stays radial (non-degenerate curve)');

    const crowdedRight = Array.from({ length: 10 }, (_, idx) => {
      const a = -0.32 + idx * 0.07;
      return {
        item: { id: `cr${idx}` },
        start: 540 + idx * 30,
        end: 570 + idx * 30,
        totalDur: 30,
        label: `右簇任务编号${idx + 1}`,
        midAngle: a,
        segR: 135,
        prioWeight: 1,
      };
    });
    const placedCrowded = C.layoutSpiralLabels(crowdedRight, { cx: 160, cy: 160, containerW: 720 });
    assert.equal(placedCrowded.length, 10, '2D radial push-out places all 10 dense right-side labels without dropping');
    const distinctCols = new Set(placedCrowded.map((lb) => Math.round(lb.x / 40)));
    assert.ok(distinctCols.size >= 2, 'dense right cluster spills cleanly into a 2nd radial column');
    for (let i = 0; i < placedCrowded.length; i++) {
      for (let j = i + 1; j < placedCrowded.length; j++) {
        const A = placedCrowded[i], B = placedCrowded[j];
        const hit = A.x < B.x + B.w + 4 && A.x + A.w + 4 > B.x && A.y < B.y + B.h + 3 && A.y + A.h + 3 > B.y;
        assert.equal(hit, false, `2D fallback labels ${i} and ${j} never overlap`);
      }
    }

    assert.equal(C.toKeyword('- TODO 写总结 50%', 'DONE', '18:00'), '- DONE 18:00 写总结');
    assert.equal(C.toKeyword('- DOING 17:00 写总结 50%', 'DONE', '18:00', { hasClock: true }), '- DONE 18:00 写总结');
    assert.equal(C.parseJournal('- DONE 17:00-18:00 写总结 50%', DEFAULTS)[0].progress, null);
    assert.equal(C.parseJournal('- TODO P1 修复 bug', { ...DEFAULTS, priorityMarkers: 'P1' })[0].prio, true);
    assert.equal(C.parseJournal('- TODO P10 修复 bug', { ...DEFAULTS, priorityMarkers: 'P1' })[0].prio, false);

    const pbItems = C.parseJournal('- 09:00-10:00 晨会\n- TODO 写代码 1h', DEFAULTS);
    const pbPlan = C.schedule(pbItems, DEFAULTS, 9 * 60, 0, {});
    assert.equal(C.describePlaybackMoment(9 * 60 + 15, { items: pbItems, plan: pbPlan })?.text, '晨会');
    assert.equal(C.describePlaybackMoment(10 * 60 + 15, { items: pbItems, plan: pbPlan })?.text, '写代码');
  }

  // 6. Execution conflict fixes & UI budget sub-row / overflow summary / showPomodoro
  {
    const { makeMockEl, loadBuiltBundle } = require('./helpers.cjs');
    const openedModals = [];
    const notices = [];
    const makeDomEl = (tag = 'div', opts = {}) => {
      const el = makeMockEl(tag, opts);
      const wrap = (node) => {
        const listeners = {};
        node._listeners = listeners;
        if (!node.dataset) node.dataset = {};
        if (!node.addEventListener) node.addEventListener = (type, fn) => { (listeners[type] ||= []).push(fn); };
        if (!node.querySelector) node.querySelector = () => null;
        if (!node.querySelectorAll) node.querySelectorAll = () => [];
        if (!node.focus) node.focus = () => {};
        if (!node.replaceChildren) node.replaceChildren = () => { node.children = []; };
        if (!node.getAttribute) node.getAttribute = (k) => node.attrs?.[k] ?? null;
        if (!node.removeAttribute) node.removeAttribute = (k) => { if (node.attrs) delete node.attrs[k]; };
        if (!node.getBoundingClientRect) node.getBoundingClientRect = () => ({ left: 0, top: 0, width: 320, height: 280 });
        if (!node.setPointerCapture) node.setPointerCapture = () => {};
        if (node.ownerDocument === undefined) node.ownerDocument = fakeDoc;
        if (node.parentElement === undefined) node.parentElement = null;
        const origCreateEl = node.createEl.bind(node);
        node.createEl = (t, o = {}) => {
          const child = origCreateEl(t, o);
          child.parentElement = node;
          return wrap(child);
        };
        node.createDiv = (o = {}) => node.createEl('div', o);
        node.createSpan = (o = {}) => node.createEl('span', o);
        return node;
      };
      return wrap(el);
    };
    const rafQueue = [];
    const timerQueue = [];
    const makeFakeCtx = () => ({
      setTransform() {}, clearRect() {}, save() {}, restore() {}, translate() {}, scale() {},
      beginPath() {}, moveTo() {}, lineTo() {}, closePath() {}, arc() {}, fill() {}, stroke() {},
      setLineDash() {}, fillText() {}, createPattern() { return {}; },
      createLinearGradient() { return { addColorStop() {} }; },
    });
    const fakeDoc = {
      addEventListener: () => {},
      createComment: () => ({ style: { getPropertyValue: () => '', setProperty: () => {} } }),
      createElement: (t) => {
        const el = makeDomEl(t);
        if (t === 'canvas') el.getContext = () => makeFakeCtx();
        return el;
      },
      createElementNS: (_ns, t) => makeDomEl(t),
    };
    const fakeWin = {
      devicePixelRatio: 2,
      matchMedia: () => ({ matches: false }),
      getComputedStyle: () => ({ getPropertyValue: () => '', fontFamily: 'sans-serif', fontSize: '12px', fill: '#333', stroke: '#333', opacity: '1' }),
      requestAnimationFrame: (cb) => { rafQueue.push(cb); return rafQueue.length; },
      cancelAnimationFrame: (id) => { if (id > 0 && rafQueue[id - 1]) rafQueue[id - 1] = null; },
      setInterval: () => 1,
      clearInterval: () => {},
      setTimeout: (cb) => { timerQueue.push(cb); return timerQueue.length; },
      clearTimeout: (id) => { if (id > 0 && timerQueue[id - 1]) timerQueue[id - 1] = null; },
    };
    const { Plugin: P6, core: C6, OB: OB6 } = loadBuiltBundle(DEFAULT_SOURCE, {
      lang: 'zh',
      defaultDate: new Date(2026, 10, 27, 10, 0, 0),
      fixedHHmm: '10:00',
      onModalOpen: (m) => { openedModals.push(m); },
      onNotice: (msg) => { notices.push(msg); },
      extraGlobals: { document: fakeDoc, window: fakeWin, AbortController, performance },
    });

    const makeTestPlugin = (initialFiles, extraCfg = {}) => {
      const files = new Map();
      const contents = new Map();
      for (const [p, txt] of Object.entries(initialFiles)) {
        files.set(p, new OB6.TFile(p));
        contents.set(p, txt);
      }
      const p = Object.create(P6.prototype);
      p.settings = { ...JSON.parse(JSON.stringify(C6.DEFAULTS)), ...extraCfg };
      p.states = new Map();
      p.kw = new Map();
      p.cal = { cache: new Map() };
      p.journalQueue = { enqueue: async (_f, fn) => fn() };
      p.spiralEmbeds = new Set();
      p.app = {
        vault: {
          getAbstractFileByPath: (fp) => files.get(fp) || null,
          read: async (f) => contents.get(f.path) || '',
          cachedRead: async (f) => contents.get(f.path) || '',
          process: async (f, fn) => {
            const next = fn(contents.get(f.path) || '');
            contents.set(f.path, next);
          },
        },
        metadataCache: {
          getFirstLinkpathDest: (target) => files.get(target.endsWith('.md') ? target : `${target}.md`) || null,
        },
        plugins: { plugins: {} },
        workspace: { getLeavesOfType: () => [], iterateAllLeaves: () => {} },
      };
      p.today = () => {
        const m = OB6.moment('2026-11-27');
        const origFmt = m.format.bind(m);
        m.format = (f = 'YYYY_MM_DD') => (f === 'YYYY/MM/YYYY-MM-DD' ? '2026/11/2026-11-27' : origFmt(f));
        return m;
      };
      p.journalPath = (d) => `${p.settings.folder}/${d.format(p.settings.format)}.md`;
      p.journalDetect = () => {};
      p.ensureToday = async () => {};
      p.mainTick = async () => {};
      p.widgetTick = async () => {};
      p.withCalendar = () => null;
      p.agentDeck = () => null;
      p.autoKeys = () => new Set();
      p.journalView = () => null;
      p.saveData = async () => {};
      p.saveSoon = () => {};
      p.sound = () => {};
      p.notify = () => {};
      p.views = () => [];
      p.refresh = () => {};
      p.statusEl = makeDomEl('div');
      p.statusEl.empty = () => { p.statusEl.children = []; };
      return { p, files, contents };
    };

    // 6a. pause() / askGoal() cancel targets DOING line, never same-name TODO above it
    {
      const dailyPath = '日记/2026/11/2026-11-27.md';
      const { p, files, contents } = makeTestPlugin(
        {
          [dailyPath]: [
            '- TODO [#A] 写周报 30m',
            '- DOING 09:00 [#A] 写周报 30m',
          ].join('\n'),
        },
        { folder: '日记', format: 'YYYY/MM/YYYY-MM-DD', doingLimit: 1, requireMainGoal: true },
      );
      const tf = files.get(dailyPath);
      await p.pause(tf, [{ label: '写周报', line: 1 }]);
      const afterPause = contents.get(dailyPath).split('\n');
      assert.ok(afterPause[0].startsWith('- TODO'), 'same-name TODO above DOING stays untouched');
      assert.ok(afterPause[1].startsWith('- PAUSED'), 'actual DOING line is paused');

      // enforce() pauses overflow victim BEFORE goalCheck(), and askGoal cancel only reverts DOING line
      contents.set(dailyPath, [
        '- TODO [#A] 写周报 30m',
        '- DOING 08:30 最早任务 30m',
        '- DOING 10:00 [#A] 写周报 30m',
      ].join('\n'));
      p.settings.workLog = { '2026/11/2026-11-27': { '最早任务': [[8 * 60 + 30, null]], '写周报': [[10 * 60, null]] } };
      const prev = new Map([['最早任务', { doing: true }]]);
      openedModals.length = 0;
      await p.enforce(tf, contents.get(dailyPath), prev);
      const afterEnforce = contents.get(dailyPath).split('\n');
      assert.ok(afterEnforce[1].startsWith('- PAUSED'), 'overflow victim paused using journalKey(file) workLog');
      assert.equal(openedModals.length, 1, 'goalCheck runs after victim pause for remaining DOING mainline');
      // Cancel GoalModal on line 2 -> must revert line 2, not line 0
      await openedModals[0].done('');
      const afterCancel = contents.get(dailyPath).split('\n');
      assert.ok(afterCancel[0].startsWith('- TODO [#A] 写周报'));
      assert.ok(afterCancel[2].startsWith('- TODO 10:00 [#A] 写周报') || afterCancel[2].startsWith('- TODO [#A] 写周报'));

      // requireMainGoal=false and activePomoKey skip goalCheck
      openedModals.length = 0;
      contents.set(dailyPath, '- DOING 10:00 [#A] 写周报 30m');
      p.settings.requireMainGoal = false;
      p.goalCheck(tf, contents.get(dailyPath));
      assert.equal(openedModals.length, 0, 'requireMainGoal=false suppresses GoalModal');
      p.settings.requireMainGoal = true;
      p.settings.pomodoro = { active: { id: 1, dayKey: '2026/11/2026-11-27', task: { key: '写周报', label: '写周报' } } };
      p.goalCheck(tf, contents.get(dailyPath));
      assert.equal(openedModals.length, 0, 'active Pomodoro mainline task skips GoalModal');

      // refreshCapacity uses journalKey(file) (YYYY/MM/YYYY-MM-DD) consistently
      contents.set(dailyPath, '- TODO 任务A 1h');
      await p.refreshCapacity();
      assert.ok(p._capText.includes('1h'), 'slash date format refreshCapacity calculates capacity via journalKey');

      // Inherited DOING child [#A] task must NOT trigger GoalModal repeatedly; duplicate mainline titles write under exact DOING line
      openedModals.length = 0;
      contents.set(dailyPath, [
        '- DONE [#A] 今日备研 25% 30m',
        '  - 🎯 目标：背单词x10',
        '- DOING [#A] 今日备研 110m',
        '  - DOING [#A] 学习刑法 50m',
      ].join('\n'));
      p.settings.requireMainGoal = true;
      p.settings.pomodoro = { preset: '25', customMinutes: 45, active: null };
      p.goalCheck(tf, contents.get(dailyPath));
      assert.equal(openedModals.length, 1, 'only parent DOING mainline asks for goal (inherited DOING child skipped)');
      assert.equal(openedModals[0].label, '今日备研');
      await openedModals[0].done('学完刑法一章');
      const afterNestedGoal = contents.get(dailyPath).split('\n');
      assert.deepEqual(afterNestedGoal, [
        '- DONE [#A] 今日备研 25% 30m',
        '  - 🎯 目标：背单词x10',
        '- DOING [#A] 今日备研 110m',
        '  - 🎯 目标：学完刑法一章',
        '  - DOING [#A] 学习刑法 50m',
      ], 'writes goal under the exact DOING mainline line with matching 2-space indent');
      openedModals.length = 0;
      p.goalCheck(tf, contents.get(dailyPath));
      assert.equal(openedModals.length, 0, 'subsequent goalCheck does not re-prompt after goal is written');
    }

    // 6b. Mirror-block task enters observe()/workLog, keeps Pomodoro alive, and mirror source change re-observes today
    {
      const dailyPath = '日记/2026-11-27.md';
      const srcPath = '项目/任务池.md';
      const { p, files, contents } = makeTestPlugin(
        {
          [dailyPath]: '- ![[项目/任务池#^m1]]\n',
          [srcPath]: '- DOING 09:30 镜像任务 1h ^m1\n',
        },
        { folder: '日记', format: 'YYYY-MM-DD' },
      );
      p.settings.pomodoro = { active: { id: 2, dayKey: '2026-11-27', start: Date.now() - 120e3, end: Date.now() + 23 * 60e3, minutes: 25, task: { path: dailyPath, key: '镜像任务', label: '镜像任务' } } };
      await p.onFileChange(files.get(dailyPath));
      assert.ok(p.settings.workLog['2026-11-27']?.['镜像任务'], 'mirror task enters workLog via readEffectiveJournal');
      assert.ok(p.settings.pomodoro.active, 'active Pomodoro on mirror task stays alive after daily note save');

      // Source file changed to DONE -> onFileChange on mirror source re-observes today's journal and closes workLog + Pomodoro
      contents.set(srcPath, '- DONE 09:30-10:00 镜像任务 1h ^m1\n');
      await p.onFileChange(files.get(srcPath));
      assert.equal(p.settings.doneTimes['2026-11-27']?.['镜像任务'], 10 * 60);
      assert.equal(p.settings.pomodoro.active, null, 'completing mirrored source task clears active Pomodoro via onFileChange');
    }

    // 6c. SpiralView renders budget sub-row + playback updateBudget, overflow summary, and showPomodoro gating
    {
      const dailyPath = '日记/2026-11-27.md';
      const { p, files } = makeTestPlugin(
        {
          [dailyPath]: [
            '- 10:00-11:00 固定会议',
            '- TODO 整块大任务 2h',
          ].join('\n'),
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 9,
          dayEnd: 12,
          dayCutoff: 0,
          splitTasks: false,
          spiralCollapsed: true,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 300;
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = 0;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const collectText = (node) => {
        const parts = [];
        if (node.text) parts.push(node.text);
        if (node.textContent && node.textContent !== node.text) parts.push(node.textContent);
        for (const c of node.children || []) parts.push(collectText(c));
        return parts.join(' ');
      };
      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };

      await view.render({ force: true });
      assert.equal(findByCls(root, 'naut-pomo').length, 0, 'showPomodoro=false hides Pomodoro bar when idle');
      const budgetEls = findByCls(root, 'naut-cap-budget');
      assert.equal(budgetEls.length, 1, 'renders compact budget sub-row');
      const budgetText = collectText(budgetEls[0]);
      assert.ok(budgetText.includes('可排') && budgetText.includes('事件'), `budget sub-row shows 可排 and 事件: ${budgetText}`);
      const secTexts = findByCls(root, 'naut-sec').map((s) => collectText(s));
      assert.ok(secTexts.some((t) => t.includes('排不下') && t.includes('2h') && t.includes('1')), `overflow header shows plan.unplaced and count: ${secTexts}`);

      // Playback updates budget sub-row dynamically
      view._playing = true;
      view._play = 9 * 60;
      await view.render({ force: true });
      view._playStep(10 * 60 + 15);
      const pbBudget = collectText(findByCls(root, 'naut-cap-budget')[0]);
      assert.ok(pbBudget.includes('可排'), 'playback _playStep updates budget sub-row');

      // Active Pomodoro still shows Pomodoro bar even when showPomodoro=false
      view._playing = false;
      p.settings.pomodoro.active = { id: 9, dayKey: '2026-11-27', start: Date.now() - 30e3, end: Date.now() + 20 * 60e3, minutes: 20, label: '专注', task: null };
      await view.render({ force: true });
      assert.equal(findByCls(root, 'naut-pomo').length, 1, 'showPomodoro=false still shows bar while Pomodoro is active');
    }

    // 6d. Done section shows clockRange for single-segment ⏱ and clockDay(doneAt) for multi-segment/untimed, while hiding CANCELED children
    {
      const dailyPath = '日记/2026-11-27.md';
      const { p } = makeTestPlugin(
        {
          [dailyPath]: [
            '- DONE [#A] 今日备研 110m',
            '  - ⏱ 09:34–09:45、13:35–13:52、00:03–01:05 · 共 1h33m',
            '  - DONE 背单词x10',
            '    - ⏱ 09:34–09:45',
            '  - CANCELED 英语长难句x1 30m',
            '- DONE 吃午饭',
          ].join('\n'),
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 28,
          dayCutoff: 4,
          spiralCollapsed: true,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
          doneTimes: {
            '2026-11-27': {
              '今日备研': 25 * 60 + 6,
              '背单词x10': 18 * 60 + 27,
              '吃午饭': 13 * 60 + 12,
              '英语长难句x1': 25 * 60 + 6,
            },
          },
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 300;
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = 0;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };
      const collectText = (node) => {
        const parts = [];
        if (node.text) parts.push(node.text);
        if (node.textContent && node.textContent !== node.text) parts.push(node.textContent);
        for (const c of node.children || []) parts.push(collectText(c));
        return parts.join(' ');
      };

      await view.render({ force: true });
      const rows = findByCls(root, 'naut-row').filter((r) => String(r.cls || '').includes('is-done'));
      const rowTexts = rows.map((r) => collectText(r));
      assert.equal(rowTexts.some((t) => t.includes('英语长难句x1')), false, 'CANCELED child omitted from done rows');
      assert.ok(rowTexts.some((t) => t.includes('背单词x10') && t.includes('09:34–09:45')), `single-segment done row shows range: ${rowTexts}`);
      assert.ok(rowTexts.some((t) => t.includes('今日备研') && t.includes('次日 01:05')), `multi-segment done row shows final clockDay: ${rowTexts}`);
      assert.ok(rowTexts.some((t) => t.includes('吃午饭') && t.includes('13:12')), `untimed done row keeps doneTimes clockDay: ${rowTexts}`);
    }

    // 6d2. toggleFocusNow & render follow logical today() + dayCutoff after midnight instead of jumping to empty next-day journal
    {
      const { Plugin: Pf, core: Cf, OB: OBf } = loadBuiltBundle(DEFAULT_SOURCE, {
        lang: 'zh',
        defaultDate: new Date(2026, 11, 22, 3, 48, 0),
        fixedHHmm: '03:48',
        extraGlobals: { document: fakeDoc, window: fakeWin, AbortController, performance },
      });
      const filesMap = new Map([
        ['日记/2026_12_21.md', new OBf.TFile('日记/2026_12_21.md')],
        ['日记/2026_12_22.md', new OBf.TFile('日记/2026_12_22.md')],
      ]);
      const textsMap = new Map([
        ['日记/2026_12_21.md', '- DOING 🤖 03:17-03:49 当前凌晨任务\n- TOREVIEW 🤖 02:19-03:48 另一凌晨任务\n- PAUSED 🤖 04:09-04:52 昨天早上任务\n'],
        ['日记/2026_12_22.md', '---\njournal: 每日\n---\n'],
      ]);
      const pf = Object.create(Pf.prototype);
      pf.settings = {
        ...JSON.parse(JSON.stringify(Cf.DEFAULTS)),
        folder: '日记',
        format: 'YYYY_MM_DD',
        dayStart: 8,
        dayEnd: 28,
        dayCutoff: 4,
        spiralFocusNow: false,
        spiralDepth25d: false,
        showAi: true,
        showPomodoro: false,
        showDayReview: false,
        showReview: false,
        trackGames: false,
      };
      pf.states = new Map();
      pf.kw = new Map();
      pf.cal = { cache: new Map() };
      pf.spiralEmbeds = new Set();
      pf.saveSoon = () => {};
      pf.ensurePomodoro = () => (pf.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });
      pf.withCalendar = () => [];
      pf.mainHistory = () => [];
      pf.reviewData = () => null;
      pf.gameDayData = async () => [];
      pf.aiUsage = async () => ({
        days: {
          '2026_12_21': {
            _fromDeck: true,
            segs: [[213, 226]],
            wall: 13,
            out: 500,
            by: { antigravity: { segs: [[213, 226]], wall: 13, out: 500 } },
            list: [{ sid: 'live-early-sid', agent: 'antigravity', segs: [[213, 226]], out: 500, title: '当前凌晨会话' }],
          },
        },
        agents: {},
      });
      pf.app = {
        vault: {
          getAbstractFileByPath: (fp) => filesMap.get(fp) || null,
          read: async (f) => textsMap.get(f.path) || '',
          cachedRead: async (f) => textsMap.get(f.path) || '',
        },
        metadataCache: { getFirstLinkpathDest: () => null },
        plugins: { plugins: {} },
        workspace: { getLeavesOfType: () => [], iterateAllLeaves: () => {} },
      };
      pf.readLiveContent = async (f) => textsMap.get(f.path) || '';
      pf.today = () => OBf.moment('2026-12-21');
      pf.journalPath = (d) => `日记/${d.format('YYYY_MM_DD')}.md`;
      pf.deckJournalBindings = () => new Map();
      pf.autoKeys = () => new Set();

      const root = makeDomEl('div');
      root.clientWidth = 360;
      const view = Object.create(Cf.SpiralView.prototype);
      view.app = pf.app;
      view.plugin = pf;
      view.offset = 0;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view.renderAi = () => {};
      view._taskPriority = Cf.taskPriority;

      await view.toggleFocusNow();
      assert.equal(view.offset, 0, 'toggleFocusNow stays on logical today (2026_12_21) before dayCutoff');
      assert.equal(view.date().format('YYYY_MM_DD'), '2026_12_21');
      assert.equal(view._lastFocusModel.now, 27 * 60 + 48);
      assert.equal(view._lastFocusModel.windowLabel, '03:33 – 04:33 · 此刻 1h');
      const focusCards = view._lastFocusModel.cards || [];
      assert.ok(focusCards.some((c) => c.title.includes('当前凌晨任务')), 'includes active post-midnight task from logical today');
      assert.ok(focusCards.some((c) => c.title.includes('另一凌晨任务')), 'includes second post-midnight task from logical today');
      assert.ok(!focusCards.some((c) => c.title.includes('昨天早上任务')), 'excludes earlier 04:09-04:52 morning task');
      assert.ok(view._lastFocusModel.agentRails?.some((a) => Math.round(a.start) === 1653 && Math.round(a.end) === 1666), 'projects post-midnight AI arc into 1653..1666');

      view.offset = 1;
      await view.toggleFocusNow();
      assert.equal(view.offset, 0, 'toggleFocusNow from another day returns to logical today offset 0');
      assert.equal(pf.settings.spiralFocusNow, true, 'spiralFocusNow stays enabled when returning from another day');

      await view.toggleFocusNow();
      assert.equal(pf.settings.spiralFocusNow, false, 'second toggleFocusNow on offset 0 exits focus mode');
    }

    // 6e. renderSpiralSvg caches view.resolveTaskSessions per unique seg.item across all 2.5D slices
    {
      const dailyPath = '日记/2026-11-27.md';
      const { p } = makeTestPlugin(
        {
          [dailyPath]: '- DONE 09:00-11:00 长时段任务\n',
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 12,
          dayCutoff: 0,
          spiralDepth25d: true,
          spiralCollapsed: false,
          showSpiralLabels: 'off',
          hideDoneOnSpiral: false,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 420;
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = 0;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };
      let resolveCalls = 0;
      const origResolve = C6.SpiralView.prototype.resolveTaskSessions;
      view.resolveTaskSessions = function (...args) {
        resolveCalls++;
        return origResolve.apply(this, args);
      };

      await view.render({ force: true });
      const seg3dEls = findByCls(root, 'naut-seg-3d');
      assert.ok(seg3dEls.length >= 10, `expected >= 10 2.5D slices for 2h segment, got ${seg3dEls.length}`);
      const baseLayer = findByCls(root, 'naut-layer-base')[0];
      const centerG = baseLayer && findByCls(baseLayer, 'naut-25d-center-g')[0];
      assert.ok(centerG, '2.5D mode mounts .naut-25d-center-g inside .naut-layer-base underneath 3D slices');
      assert.ok(String(centerG.attrs?.transform || '').includes('scale(1 0.6800)'), '2.5D center date group tilts with pitch without rotation');
      assert.equal(findByCls(centerG, 'naut-center').length, 1, '2.5D center date renders inside .naut-25d-center-g');
      assert.equal(resolveCalls, 1, `resolveTaskSessions called once for task row (delegated lazily for ${seg3dEls.length} 2.5D slices)`);

      // Drag rotation activates Canvas proxy with zero resolveTaskSessions calls, then settles back to SVG
      const stage = findByCls(root, 'naut-svg-stage')[0];
      assert.ok(stage && stage._listeners?.pointerdown?.length, '2.5D stage binds pointer listeners');
      const fire = (type, ev) => { for (const fn of stage._listeners[type] || []) fn(ev); };
      fire('pointerdown', { button: 0, pointerId: 1, clientX: 160, clientY: 140, target: {} });
      fire('pointermove', { pointerId: 1, clientX: 190, clientY: 140 });
      for (const cb of rafQueue.splice(0)) if (cb) cb(16);
      assert.equal(stage.classList.contains('is-25d-canvas-active'), true, 'drag rotation activates Canvas 2D proxy');
      assert.equal(resolveCalls, 1, 'drag rotation makes zero resolveTaskSessions calls');
      fire('pointerup', { pointerId: 1 });
      for (let step = 0; step < 80 && (rafQueue.length || timerQueue.length); step++) {
        for (const cb of rafQueue.splice(0)) if (cb) cb(16 * (step + 2));
        for (const cb of timerQueue.splice(0)) if (cb) cb();
      }
      assert.equal(stage.classList.contains('is-25d-canvas-active'), false, 'settling deactivates Canvas proxy and restores SVG');
      assert.equal(resolveCalls, 1, 'settling SVG sync preserves lazy session delegation (still 1 call total)');

      // Zooming at yaw=0 activates Canvas proxy during motion and settles without rebuilding slices
      const zoomInBtn = findByCls(stage, 'naut-25d-ctrl-btn').find((b) => b.attrs?.['aria-label'] === C6.t('spiral.depth_25d_zoom_in'));
      assert.ok(zoomInBtn && typeof zoomInBtn.onclick === 'function', '2.5D stage mounts zoom-in control');
      zoomInBtn.onclick();
      for (const cb of rafQueue.splice(0)) if (cb) cb(16);
      assert.equal(stage.classList.contains('is-25d-canvas-active'), true, 'zooming from yaw=0 activates Canvas proxy during motion');
      for (let step = 0; step < 80 && (rafQueue.length || timerQueue.length); step++) {
        for (const cb of rafQueue.splice(0)) if (cb) cb(16 * (step + 2));
        for (const cb of timerQueue.splice(0)) if (cb) cb();
      }
      assert.equal(stage.classList.contains('is-25d-canvas-active'), false, 'zoom settle restores crisp SVG without Canvas proxy');
      assert.equal(resolveCalls, 1, 'zoom settle at unchanged yaw skips full SVG rebuild');

      // Delegated dblclick on a 2.5D slice resolves sessions lazily
      const segsG = findByCls(root, 'naut-segs-g')[0];
      assert.ok(segsG && segsG._listeners?.dblclick?.length, '2.5D segsG binds delegated dblclick listener');
      const sliceTarget = { closest: () => seg3dEls[0] };
      for (const fn of segsG._listeners.dblclick) fn({ target: sliceTarget, preventDefault() {}, stopPropagation() {} });
      assert.equal(resolveCalls, 2, 'delegated dblclick resolves task sessions lazily once');

      // Exiting 2.5D -> 2D smoothly unwinds back to default 0 deg and discards 3D rotation
      const rotatedYaw = view._spiral25dCam?.yaw || 0;
      assert.ok(Math.abs(rotatedYaw) > 0.05, `expected non-zero rotated yaw before 2D exit, got ${rotatedYaw}`);
      const drainMorph = () => {
        const tBase = performance.now();
        for (let step = 0; step < 50 && rafQueue.length; step++) {
          const ts = tBase + 16 * (step + 1);
          for (const cb of rafQueue.splice(0)) if (cb) cb(ts);
        }
      };
      const flushMicrotasks = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
      view.toggleDepth25d();
      drainMorph();
      await flushMicrotasks();
      assert.equal(p.settings.spiralDepth25d, false, 'exiting 2.5D switches mode back to 2D');
      assert.equal(view._spiral25dCam, null, 'exiting 2.5D clears cached 2.5D camera');
      assert.equal(view._flat2dYaw, undefined, 'exiting 2.5D never retains _flat2dYaw');
      const hourPos = (node) => findByCls(node, 'naut-hour').map((el) => [Number(el.attrs?.x), Number(el.attrs?.y)]);
      const exitHourPos = hourPos(root);
      assert.ok(exitHourPos.length > 0, '2D spiral renders hour labels after exit');
      await view.render();
      assert.deepEqual(hourPos(root), exitHourPos, '2D exit already renders canonical default 0 deg hour positions');

      // Re-entering 2.5D starts fresh at 0 deg (does not inherit prior rotation), and date switch clears _spiral25dCam
      await view.toggleDepth25d();
      drainMorph();
      await flushMicrotasks();
      assert.equal(view._spiral25dCam ?? null, null, 're-entering 2.5D starts upright at default 0 deg');
      const stageReenter = findByCls(root, 'naut-svg-stage')[0];
      for (const fn of stageReenter._listeners.pointerdown || []) fn({ button: 0, pointerId: 3, clientX: 160, clientY: 140, target: {} });
      for (const fn of stageReenter._listeners.pointermove || []) fn({ pointerId: 3, clientX: 195, clientY: 140 });
      for (const fn of stageReenter._listeners.pointerup || []) fn({ pointerId: 3 });
      for (let step = 0; step < 80 && (rafQueue.length || timerQueue.length); step++) {
        for (const cb of rafQueue.splice(0)) if (cb) cb(performance.now() + 16 * (step + 2));
        for (const cb of timerQueue.splice(0)) if (cb) cb();
      }
      assert.ok(Math.abs(view._spiral25dCam?.yaw || 0) > 0.05, 'rotated 2.5D before date switch');
      await view.go(-1);
      assert.equal(view._spiral25dCam, null, 'switching date clears 2.5D camera');
      await view.go(0);
      assert.equal(view._spiral25dCam, null, 'returning to date keeps default 2.5D camera');
      view.toggleDepth25d();
      drainMorph();
      await flushMicrotasks();
      assert.deepEqual(hourPos(root), exitHourPos, 'exiting back to 2D restores canonical default 0 deg 2D spiral');

      // Windows hardening checks in 2.5D: middle-click autoscroll preventDefault, Shift+wheel yaw, lostpointercapture recovery
      await view.toggleDepth25d();
      drainMorph();
      const stage2 = findByCls(root, 'naut-svg-stage')[0];
      const fire2 = (type, ev) => { for (const fn of stage2._listeners[type] || []) fn(ev); };
      let midPrevented = false;
      fire2('mousedown', { button: 1, preventDefault: () => { midPrevented = true; } });
      assert.equal(midPrevented, true, 'middle mousedown prevents Windows Chromium autoscroll');

      let wheelPrevented = false;
      fire2('wheel', {
        deltaX: 0, deltaY: 120, deltaMode: 0, shiftKey: true, ctrlKey: false,
        clientX: 100, clientY: 130,
        preventDefault: () => { wheelPrevented = true; },
      });
      for (let step = 0; step < 50 && (rafQueue.length || timerQueue.length); step++) {
        for (const cb of rafQueue.splice(0)) if (cb) cb(performance.now() + 16 * (step + 1));
        for (const cb of timerQueue.splice(0)) if (cb) cb();
      }
      assert.equal(wheelPrevented, true, 'Shift+wheel inside hull captures wheel event');
      assert.ok(Math.abs(view._spiral25dCam?.yaw || 0) > 0.05, 'Shift+wheel rotates yaw');
      assert.equal(view._spiral25dCam?.zoom, 1, 'Shift+wheel does not alter zoom');

      fire2('pointerdown', { button: 0, pointerId: 9, clientX: 160, clientY: 140, target: {} });
      fire2('pointermove', { pointerId: 9, clientX: 185, clientY: 140 });
      assert.equal(stage2.classList.contains('is-dragging'), true, 'drag activates is-dragging class');
      fire2('lostpointercapture', { pointerId: 9 });
      assert.equal(stage2.classList.contains('is-dragging'), false, 'lostpointercapture recovers is-dragging state');
      for (let step = 0; step < 80 && (rafQueue.length || timerQueue.length); step++) {
        for (const cb of rafQueue.splice(0)) if (cb) cb(16 * (step + 2));
        for (const cb of timerQueue.splice(0)) if (cb) cb();
      }
    }

    // 6f. Past-day (offset = -1) 2.5D exit unwinds cleanly to default 0 deg 2D; reduced-motion & onClose clear camera
    {
      const ymdYesterday = '2026-11-26';
      const ymdToday = '2026-11-27';
      const { p } = makeTestPlugin(
        {
          [`日记/${ymdYesterday}.md`]: '- DONE 09:00-10:30 昨日回顾\n',
          [`日记/${ymdToday}.md`]: '- DONE 09:00-10:30 今日推进\n',
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 12,
          dayCutoff: 0,
          spiralDepth25d: true,
          spiralCollapsed: false,
          showSpiralLabels: 'off',
          hideDoneOnSpiral: false,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 420;
      Object.defineProperty(root, 'childElementCount', { get: () => root.children.length });
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = -1;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };
      const hourPos = (node) => findByCls(node, 'naut-hour').map((el) => [Number(el.attrs?.x), Number(el.attrs?.y)]);
      const drain = () => {
        const tBase = performance.now();
        for (let step = 0; step < 60 && (rafQueue.length || timerQueue.length); step++) {
          for (const cb of rafQueue.splice(0)) if (cb) cb(tBase + 16 * (step + 1));
          for (const cb of timerQueue.splice(0)) if (cb) cb();
        }
      };

      await view.render({ force: true });
      const stage = findByCls(root, 'naut-svg-stage')[0];
      const fire = (type, ev) => { for (const fn of stage._listeners[type] || []) fn(ev); };
      fire('pointerdown', { button: 0, pointerId: 21, clientX: 160, clientY: 140, target: {} });
      fire('pointermove', { pointerId: 21, clientX: 205, clientY: 140 });
      fire('pointerup', { pointerId: 21 });
      drain();
      const rotYaw = view._spiral25dCam?.yaw || 0;
      assert.ok(Math.abs(rotYaw) > 0.05, `past-day 2.5D yaw rotated (${rotYaw})`);

      const flushMicrotasks = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
      view.toggleDepth25d();
      drain();
      await flushMicrotasks();
      assert.equal(p.settings.spiralDepth25d, false);
      assert.equal(view._spiral25dCam, null, 'past-day exit clears _spiral25dCam');
      assert.equal(view._flat2dYaw, undefined, 'past-day exit never sets _flat2dYaw');
      assert.ok(view._lastPastRenderKey, 'past-day exit records _lastPastRenderKey');
      const exitPos = hourPos(root);

      // Non-forced render() on cached past day keeps identical default 0 deg 2D hour positions
      await view.render();
      const resetPos = hourPos(root);
      assert.deepEqual(exitPos, resetPos, 'past-day exit immediately renders default 0 deg 2D hour positions');

      // Reduced-motion exit completes immediately without RAF, clears camera, and renders default 0 deg 2D
      p.settings.spiralDepth25d = true;
      await view.render({ force: true });
      const stageRm = findByCls(root, 'naut-svg-stage')[0];
      for (const fn of stageRm._listeners.pointerdown || []) fn({ button: 0, pointerId: 22, clientX: 160, clientY: 140, target: {} });
      for (const fn of stageRm._listeners.pointermove || []) fn({ pointerId: 22, clientX: 205, clientY: 140 });
      for (const fn of stageRm._listeners.pointerup || []) fn({ pointerId: 22 });
      drain();
      const rmYaw = view._spiral25dCam?.yaw || 0;
      assert.ok(Math.abs(rmYaw) > 0.05);

      const prevMatchMedia = fakeWin.matchMedia;
      fakeWin.matchMedia = (q) => ({ matches: String(q).includes('prefers-reduced-motion'), addEventListener() {}, removeEventListener() {} });
      try {
        rafQueue.length = 0;
        const exitPromise = view.toggleDepth25d();
        assert.equal(rafQueue.length, 0, 'prefers-reduced-motion exit morph schedules zero RAF frames');
        await exitPromise;
        await flushMicrotasks();
        assert.equal(p.settings.spiralDepth25d, false);
        assert.equal(view._spiral25dCam, null, 'reduced-motion exit clears _spiral25dCam');
        assert.deepEqual(hourPos(root), resetPos, 'reduced-motion exit renders default 0 deg 2D hour positions');
      } finally {
        fakeWin.matchMedia = prevMatchMedia;
      }

      // Today (offset = 0) skips redundant DOM teardown on unchanged idle refreshes, and invalidates cleanly on non-forced state changes
      view.offset = 0;
      await view.render({ force: true });
      const svgInitial = findByCls(root, 'naut-svg')[0];
      assert.ok(svgInitial, 'today renders spiral SVG');
      await view.render();
      assert.equal(findByCls(root, 'naut-svg')[0], svgInitial, 'idle refresh on today skips redundant DOM rebuild');
      p.settings.pinnedTasks = { [ymdToday]: ['今日推进'] };
      await view.render();
      const svgAfterPin = findByCls(root, 'naut-svg')[0];
      assert.notEqual(svgAfterPin, svgInitial, 'non-forced render invalidates via spiralViewRenderSig when pinnedTasks change');
      await view.render();
      assert.equal(findByCls(root, 'naut-svg')[0], svgAfterPin, 'subsequent idle refresh caches pinned today render');

      // Closing the view also clears any cached 2.5D camera
      view._spiral25dCam = { yaw: 0.7, zoom: 1.5, panX: 10, panY: -5 };
      await view.onClose();
      assert.equal(view._spiral25dCam, null, 'onClose clears _spiral25dCam');

      // 6g. Main Spiral 2.5D Pro gate: expired fallback -> 2D, modal/notice on toggle, synchronous OFF, live license unlock
      {
        const openedModals = [];
        const notices = [];
        let touchCount = 0;
        p._proState = {
          key: '',
          trialStart: Date.now() - 20 * 86400000,
          reviewOpens: 2,
          hasRecord: true,
          grant: null,
          trial: { started: true, daysLeft: 0, expired: true, reviewOpens: 2 },
          earliestArtifactMs: null,
        };
        p.checkProScope = (scope) => ({
          allowed: p._proState?.grant?.status === 'active',
          mode: p._proState?.grant?.status === 'active' ? 'licensed' : 'locked',
          scope,
          trialDaysLeft: 0,
          trialStarted: true,
          updatesUntil: p._proState?.grant?.updatesUntil || '',
        });
        p.refreshOnlinePro = async () => {};
        p.touchProTrialStart = async () => { touchCount++; };
        p.notifyProNotice = (key) => { notices.push(key); };
        p.openProModal = (scope, onChanged) => { openedModals.push({ scope, onChanged }); };

        // Persisted spiralDepth25d=true gracefully renders flat 2D while trial is locked
        p.settings.spiralDepth25d = true;
        await view.render({ force: true });
        assert.equal(findByCls(root, 'naut-seg-3d').length, 0, 'expired trial falls back to flat 2D even if spiralDepth25d=true');
        const depthBtnLocked = findByCls(root, 'naut-head-btn').find((b) => String(b.attrs?.['aria-pressed'] || '') === 'false');
        assert.ok(depthBtnLocked, 'header 2.5D button reflects effective 2D state when locked');

        // Attempting to enable 2.5D opens ProModal("spiral-25d") and keeps flat 2D
        p.settings.spiralDepth25d = false;
        const gateRes = await view.toggleDepth25d();
        assert.equal(gateRes, null);
        assert.equal(p.settings.spiralDepth25d, false);
        assert.equal(touchCount, 1);
        assert.deepEqual(notices, ['pro.spiral_25d_locked_notice']);
        assert.equal(openedModals.length, 1);
        assert.equal(openedModals[0].scope, 'spiral-25d');

        // Right-clicking 2.5D button while locked also hits Pro gate instead of silently switching to 2.5D
        await depthBtnLocked.oncontextmenu?.({ preventDefault() {} });
        assert.equal(p.settings.spiralDepth25d, false);
        assert.equal(openedModals.length, 2);

        // Activating license unlocks Main Spiral 2.5D cleanly on re-render
        p._proState = { ...p._proState, grant: { status: 'active', valid: true, updatesUntil: '2099-12-31' } };
        await view.toggleDepth25d();
        drain();
        assert.equal(p.settings.spiralDepth25d, true);
        assert.ok(findByCls(root, 'naut-seg-3d').length >= 4, 'licensed user enables 2.5D Main Spiral segments');

        // Turning 2.5D OFF stays synchronous and never calls touchProTrialStart or openProModal
        const modalCountBeforeOff = openedModals.length;
        const touchCountBeforeOff = touchCount;
        view.toggleDepth25d();
        drain();
        await Promise.resolve();
        assert.equal(p.settings.spiralDepth25d, false);
        assert.equal(openedModals.length, modalCountBeforeOff);
        assert.equal(touchCount, touchCountBeforeOff);

        // 6h. Focus View (1h Focus Now + single-task focus) Pro gate
        p._proState = { ...p._proState, grant: null };
        p.settings.spiralFocusNow = true;
        await view.render({ force: true });
        assert.equal(findByCls(root, 'naut-focus-svg').length, 0, 'expired trial falls back to normal spiral even if spiralFocusNow=true');
        const focusBtnLocked = findByCls(root, 'naut-head-btn').find((b) => String(b.attrs?.['aria-label'] || '').includes('聚焦到此时此刻') || String(b.attrs?.['aria-label'] || '').includes('Focus on right now'));
        assert.equal(focusBtnLocked?.attrs?.['aria-pressed'], 'false', 'header focus button reflects effective off state when locked');

        p.settings.spiralFocusNow = false;
        notices.length = 0;
        openedModals.length = 0;
        const touchBeforeFocusLock = touchCount;
        const focusNowGate = await view.toggleFocusNow();
        assert.equal(focusNowGate, null);
        assert.equal(p.settings.spiralFocusNow, false);
        assert.equal(touchCount, touchBeforeFocusLock + 1);
        assert.deepEqual(notices, ['pro.focus_view_locked_notice']);
        assert.equal(openedModals.length, 1);
        assert.equal(openedModals[0].scope, 'focus-view');

        const focusTargetTask = { kind: 'task', state: 'open', label: '今日推进', line: 0, dur: 60, remaining: 60 };
        const focusItemGate = await view.focusOnItem(focusTargetTask);
        assert.equal(focusItemGate, null);
        assert.equal(view._focusTaskTarget, null);
        assert.deepEqual(notices, ['pro.focus_view_locked_notice', 'pro.focus_view_locked_notice']);
        assert.equal(openedModals.length, 2);
        assert.equal(openedModals[1].scope, 'focus-view');

        // Activating license unlocks Focus Now and task focus cleanly
        p._proState = { ...p._proState, grant: { status: 'active', valid: true, updatesUntil: '2099-12-31' } };
        await view.toggleFocusNow();
        drain();
        assert.equal(p.settings.spiralFocusNow, true);
        assert.equal(findByCls(root, 'naut-focus-svg').length, 1, 'licensed user enables Focus Now view');

        const touchWhileInFocus = touchCount;
        await view.focusOnItem(focusTargetTask);
        drain();
        assert.ok(view._focusTaskTarget, 'licensed user focuses single task');
        assert.equal(findByCls(root, 'naut-focus-svg').length, 1, 'single-task focus renders focus SVG');
        assert.equal(touchCount, touchWhileInFocus, 'switching to task focus inside Focus View does not burn extra trial touch');

        // Exiting focus stays synchronous and never calls touchProTrialStart or openProModal
        const modalsBeforeFocusOff = openedModals.length;
        const touchBeforeFocusOff = touchCount;
        view.exitFocus();
        drain();
        await Promise.resolve();
        assert.equal(p.settings.spiralFocusNow, false);
        assert.equal(view._focusTaskTarget, null);
        assert.equal(openedModals.length, modalsBeforeFocusOff);
        assert.equal(touchCount, touchBeforeFocusOff);
      }
    }

    // 6h. 2D B+C unified architecture: stream rail, contour halos, golden 2-turn folding & label halos
    {
      const dailyPath = '日记/2026-11-27.md';
      const { p } = makeTestPlugin(
        {
          [dailyPath]: [
            '- DONE 00:05-00:29 凌晨吐槽',
            '- DONE 08:00-14:00 后台长流架构',
            '- 09:00-10:00 晨会',
            '- DOING 09:15 [#A] 核心主线',
          ].join('\n'),
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 28,
          dayCutoff: 0,
          spiralDepth25d: false,
          spiralCollapsed: false,
          showSpiralLabels: 'on',
          hideDoneOnSpiral: false,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 600;
      Object.defineProperty(root, 'childElementCount', { get: () => root.children.length });
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = 0;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };

      await view.render({ force: true });
      assert.equal(findByCls(root, 'naut-2d-streams').length, 1, '2D renders outer stream sublayer');
      assert.equal(findByCls(root, 'naut-2d-contours').length, 1, '2D renders concurrency contour sublayer');
      assert.equal(findByCls(root, 'naut-2d-main').length, 1, '2D renders dominant main-band sublayer');
      assert.equal(findByCls(root, 'naut-overflow-badge').length, 1, '2D renders docked midnight overflow fold badge');
      assert.ok(findByCls(root, 'naut-link-halo').length >= 1, 'outer callout labels render leader halo');
      const ribbons = findByCls(root, 'is-ribbon');
      assert.ok(ribbons.length >= 3, '2D emits closed annular ribbon paths');
      assert.ok(ribbons.every((r) => /^M .+ Z$/.test(String(r.attrs?.d || ''))), 'every 2D ribbon is a closed polygon path');
      const hasNaN = (node) => {
        if (!node) return false;
        if (String(node.textContent || '').includes('NaN')) return true;
        if (Object.values(node.attrs || {}).some((v) => String(v).includes('NaN'))) return true;
        return (node.children || []).some(hasNaN);
      };
      assert.equal(hasNaN(root), false, '2D DOM scene contains zero NaN');
    }

    // 6i. Unified task-row layer: past "没做完" status fidelity, timeless suppression, time-range alignment & StatusModal parity
    {
      const pastPath = '日记/2026-11-26.md';
      const { p } = makeTestPlugin(
        {
          [pastPath]: [
            '- PAUSED 🤖 grant -> Grant GitHub Repository',
            '- TOREVIEW 🤖 dec -> Decision Box Integration',
            '- TODO 决定是否调整跨午夜排程规则',
            '- DONE 00:00-00:03 🤖 核查插件更新与安装一致性',
            '- DONE 00:19 核查 Windows 真机 - ⏱ 00:19–00:19',
          ].join('\n'),
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 24,
          dayCutoff: 0,
          spiralDepth25d: false,
          spiralCollapsed: false,
          showSpiralLabels: 'off',
          hideDoneOnSpiral: false,
          showPomodoro: false,
          showDayReview: false,
          showReview: false,
          showAi: false,
          trackGames: false,
        },
      );
      p.reviewData = () => null;
      p.mainHistory = () => [];
      p.aiDayData = async () => null;
      p.gameDayData = async () => [];
      p.ensurePomodoro = () => (p.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });

      const root = makeDomEl('div');
      root.clientWidth = 520;
      Object.defineProperty(root, 'childElementCount', { get: () => root.children.length });
      const view = Object.create(C6.SpiralView.prototype);
      view.app = p.app;
      view.plugin = p;
      view.offset = -1;
      view.containerEl = { children: [null, root] };
      view._clearPomoTimer = () => {};
      view._hideDotTip = () => {};
      view._taskPriority = C6.taskPriority;

      const findByCls = (node, cls) => {
        const hits = [];
        if (String(node.cls || node.attrs?.class || '').split(/\s+/).includes(cls)) hits.push(node);
        for (const c of node.children || []) hits.push(...findByCls(c, cls));
        return hits;
      };
      const collectText = (n) => (n.text || '') + (n.children || []).map(collectText).join('');

      await view.render({ force: true });
      const unfinishedRows = findByCls(root, 'is-unfinished');
      assert.equal(unfinishedRows.length, 3, 'past-day unfinished section uses is-unfinished instead of brick-red is-over');
      assert.ok(unfinishedRows.every((r) => !String(r.cls).includes('is-over')), 'is-unfinished never mixes is-over');
      assert.ok(unfinishedRows.every((r) => String(r.cls).includes('is-timeless')), 'timeless unfinished rows add is-timeless');
      assert.ok(unfinishedRows.every((r) => findByCls(r, 'naut-time').length === 0), 'timeless rows omit dead "—" .naut-time span');
      assert.ok(unfinishedRows.every((r) => findByCls(r, 'naut-row-glyph').length === 1), 'all unfinished rows allocate equal .naut-row-glyph rail');
      const pausedRow = unfinishedRows.find((r) => collectText(r).includes('Grant GitHub'));
      const reviewRow = unfinishedRows.find((r) => collectText(r).includes('Decision Box'));
      const todoRow = unfinishedRows.find((r) => collectText(r).includes('决定是否调整'));
      assert.ok(pausedRow.cls.includes('is-kw-paused') && findByCls(pausedRow, 'naut-row-glyph')[0].text === '⏸');
      assert.equal(collectText(findByCls(pausedRow, 'naut-label')[0]).startsWith('⏸'), false, 'label text never embeds raw pause symbol');
      assert.ok(reviewRow.cls.includes('is-kw-toreview') && findByCls(reviewRow, 'naut-row-glyph')[0].text === '◎');
      assert.ok(todoRow.cls.includes('is-kw-todo') && findByCls(todoRow, 'is-glyph-quiet').length === 1);

      const doneRows = findByCls(root, 'is-done');
      assert.equal(doneRows.length, 2);
      assert.ok(doneRows.every((r) => String(r.cls).includes('is-time-range')), 'done section aligns both 00:00-00:03 and 00:19 under uniform is-time-range rail');

      // Also verify StatusModal & mainRows/dayReview/review/aiSummary unified .naut-row E2E
      const todayPath = '日记/2026-11-27.md';
      const pastMainPath = '日记/2026-11-25.md';
      const { p: pAll } = makeTestPlugin(
        {
          [pastMainPath]: [
            '- TODO [#A] 昨日未完主线 1小时',
            '- DONE 09:00-09:30 完成小步 30分钟',
          ].join('\n'),
          [todayPath]: [
            '- DOING 10:00 核心推进 1小时',
            '- PAUSED 11:30 暂停任务 30分钟',
            '- 13:00-14:00 午会',
            '- TODO 待办普通 2小时',
            '- TODO 今日塞不下大任务 10小时',
            '- SUSPENDED 挂起任务 30分钟',
            '- DONE 08:30-09:00 晨间回顾 30分钟 - ⏱ 08:30–09:10',
          ].join('\n'),
        },
        {
          folder: '日记',
          format: 'YYYY-MM-DD',
          dayStart: 8,
          dayEnd: 20,
          dayCutoff: 0,
          spiralDepth25d: false,
          spiralCollapsed: false,
          showSpiralLabels: 'off',
          hideDoneOnSpiral: false,
          showPomodoro: false,
          showDayReview: true,
          dayReviewFolded: false,
          showReview: true,
          reviewFolded: false,
          showAi: true,
          trackGames: false,
        },
      );
      pAll.mainHistory = () => [];
      pAll.aiUsage = async () => ({
        days: {
          '2026-11-27': {
            wall: 45, agent: 45, out: 5000, prompts: 4, by: { claude: { wall: 45, out: 5000, segs: [[540, 585]] } },
            proj: { 'demo-proj': { min: 45, out: 5000, agents: { claude: 45 } } },
            list: [{ sid: 's-demo', agent: 'claude', dir: 'demo-proj', min: 45, out: 5000, segs: [[540, 585]] }],
          },
        },
      });
      pAll.reviewData = () => ({
        days: 7, n: 2, sumE: 60, sumA: 90, ratio: 1.5, over: 1, under: 0, median: 1.5,
        cats: [{ cat: '#dev', n: 2, e: 60, a: 90, ratio: 1.5 }],
        worst: [{ path: todayPath, line: 6, label: '晨间回顾', est: 30, actual: 40, day: '2026-11-27' }],
        worstUnder: [],
      });
      pAll.ensurePomodoro = () => (pAll.settings.pomodoro ||= { preset: '25', customMinutes: 45, active: null });
      pAll.hotkeyText = () => '';

      const rootPastMain = makeDomEl('div');
      rootPastMain.clientWidth = 520;
      Object.defineProperty(rootPastMain, 'childElementCount', { get: () => rootPastMain.children.length });
      const viewAll = Object.create(C6.SpiralView.prototype);
      viewAll.app = pAll.app;
      viewAll.plugin = pAll;
      viewAll.offset = -2;
      viewAll.containerEl = { children: [null, rootPastMain] };
      viewAll._clearPomoTimer = () => {};
      viewAll._hideDotTip = () => {};
      viewAll._taskPriority = C6.taskPriority;
      const addIsSame = (m) => (m && !m.isSame ? {
        ...m,
        clone: () => addIsSame(m.clone()),
        subtract: (n, u) => addIsSame(m.subtract(n, u)),
        isSame: (o) => m.format('YYYY-MM-DD') === o.format('YYYY-MM-DD'),
      } : m);
      viewAll.renderAi = (list, store, date, ai) => C6.SpiralView.prototype.renderAi.call(viewAll, list, store, addIsSame(date), ai);
      await viewAll.render({ force: true });
      const mainUnfinished = findByCls(rootPastMain, 'is-main').filter((r) => collectText(r).includes('昨日未完主线'));
      assert.equal(mainUnfinished.length, 1);
      assert.ok(mainUnfinished[0].cls.includes('is-unfinished') && !mainUnfinished[0].cls.includes('is-over'), 'past mainline unfinished uses is-unfinished rather than is-over');

      const rootToday = makeDomEl('div');
      rootToday.clientWidth = 520;
      Object.defineProperty(rootToday, 'childElementCount', { get: () => rootToday.children.length });
      viewAll.containerEl = { children: [null, rootToday] };
      viewAll.offset = 0;
      await viewAll.render({ force: true });
      assert.ok(findByCls(rootToday, 'is-over').some((r) => collectText(r).includes('今日塞不下')), 'today overflow keeps is-over');
      assert.ok(findByCls(rootToday, 'naut-dayrev').some((r) => String(r.cls).includes('is-time-wide')), 'dayReview rows use unified is-time-wide .naut-row');
      assert.ok(findByCls(rootToday, 'naut-review-row').some((r) => String(r.cls).includes('is-time-wide')), 'review rows use unified is-time-wide .naut-row');
      assert.ok(findByCls(rootToday, 'naut-ai-row').length >= 1, 'AI project summary renders unified .naut-ai-row');

      // Verify StatusModal E2E using real makeTestPlugin statusData
      const origWindow = global.window;
      global.window = global.window || { setInterval: () => 1, clearInterval() {} };
      try {
        const stData = await pAll.statusData();
        const stModal = new C6.StatusModal(pAll.app, pAll, stData);
        stModal.onOpen();
        const stRows = findByCls(stModal.contentEl, 'naut-st-row');
        assert.ok(stRows.every((r) => String(r.cls).includes('naut-row')), 'all StatusModal rows inherit unified .naut-row');
        const stUpcomingWithGlyph = stRows.filter((r) => findByCls(r, 'naut-row-glyph').length === 1 && !String(r.cls).includes('is-timeless'));
        assert.ok(stUpcomingWithGlyph.length >= 2, 'StatusModal Upcoming reserves uniform .naut-row-glyph rail when paused item present');
        const stOver = stRows.find((r) => String(r.cls).includes('is-over'));
        assert.ok(stOver && String(stOver.cls).includes('is-timeless') && findByCls(stOver, 'naut-time').length === 0, 'StatusModal over row uses is-timeless and omits dead .naut-time');
        stModal.onClose();
      } finally {
        global.window = origWindow;
      }
    }
  }

  // 7. Past-day cache signatures & legacy setting migration/compatibility
  {
    const today = makeMoment('2026-11-27');
    assert.equal(C.isPastDate(makeMoment('2026-11-26'), today), true);
    assert.equal(C.isPastDate(makeMoment('2026-11-27'), today), false);
    assert.equal(C.isPastDate(makeMoment('2026-11-28'), today), false);

    const baseCfg = {
      dayStart: 8, dayEnd: 24, dayCutoff: 4, defaultDur: 30,
      showMain: true, showAi: true, trackGames: true, showUnrecorded: true,
      dayBounds: {}, doneTimes: {}, workLog: {},
    };
    const c1 = C.pastDayComputeSig({ dayKey: '2026_11_26', content: '- DONE 写代码', cfg: baseCfg, cal: null });
    const c2 = C.pastDayComputeSig({ dayKey: '2026_11_26', content: '- DONE 写代码并补测', cfg: baseCfg, cal: null });
    assert.notEqual(c1, c2);
    const r1 = C.pastDayRenderSig({ computeSig: c1, cfg: baseCfg, aiDay: { wall: 10, out: 100, fresh: 200, cached: 50, calls: 2, sessions: 1 }, gameDay: null, deckCount: 1 });
    const r2 = C.pastDayRenderSig({ computeSig: c1, cfg: baseCfg, aiDay: { wall: 20, out: 100, fresh: 200, cached: 50, calls: 2, sessions: 1 }, gameDay: null, deckCount: 1 });
    const r3 = C.pastDayRenderSig({ computeSig: c1, cfg: baseCfg, aiDay: { wall: 10, out: 100, fresh: 200, cached: 50, calls: 2, sessions: 1 }, gameDay: null, deckCount: 1, pinnedKeys: ['任务 3'] });
    assert.notEqual(r1, r2);
    assert.notEqual(r1, r3, 'pastDayRenderSig must invalidate when pinnedKeys change');

    let calLoads = [];
    const pCal = Object.create(Plugin.prototype);
    pCal.settings = { ...DEFAULTS, calendar: true, googleCal: false };
    pCal.gcal = { connected: () => false };
    pCal.today = () => makeMoment('2026-11-27');
    pCal.cal = { cache: new Map(), busy: new Set() };
    pCal.loadCalendar = (_date, key) => calLoads.push(key);
    const oldTs = Date.now() - 600_000;
    pCal.cal.cache.set('2026-11-26', { at: oldTs, items: [], allDay: [] });
    pCal.calendarFor(makeMoment('2026-11-26'));
    assert.deepEqual(calLoads, [], 'past day valid calendar cache does not reload after 120s');
    pCal.cal.cache.set('2026-11-25', { at: oldTs, items: [], allDay: [], error: 'timeout' });
    pCal.calendarFor(makeMoment('2026-11-25'));
    assert.deepEqual(calLoads, ['2026-11-25'], 'past day errored calendar cache retries');
    pCal.cal.cache.set('2026-11-27', { at: oldTs, items: [], allDay: [] });
    pCal.calendarFor(makeMoment('2026-11-27'));
    assert.deepEqual(calLoads, ['2026-11-25', '2026-11-27'], 'today calendar cache refreshes after 120s');

    let scanCalls = 0;
    pCal.aiStore = { days: { '2026_11_26': { wall: 15 } } };
    pCal._aiAt = 0;
    pCal._aiBusy = false;
    pCal.scanAi = () => { scanCalls++; };
    pCal.aiCalendar = () => '4|YYYY_MM_DD';
    await pCal.aiUsage({ skipScan: true });
    assert.equal(scanCalls, 0, 'past day aiUsage({ skipScan: true }) skips scanAi');
    await pCal.aiUsage();
    assert.equal(scanCalls, 1, 'today aiUsage() runs scanAi when stale');

    // Legacy removed/retired settings stripped while preserving agentStatus & showAi; enforce ignores 吃饭/锻炼
    const retiredKeys = ['autoLog', 'focus', 'focusMinutes', 'autoCreateJournal', 'autoLogCli', 'breakApps', 'dirLog'];
    const legacy = Object.create(Plugin.prototype);
    const legacyPayload = { agentStatus: false, showAi: true };
    for (const k of retiredKeys) legacyPayload[k] = `legacy-${k}`;
    legacy.loadData = async () => ({ ...legacyPayload });
    let savedLegacy;
    legacy.saveData = async (data) => { savedLegacy = { ...data }; };
    const stop = new Error('settings loaded');
    legacy.applyColors = () => { throw stop; };
    await assert.rejects(() => legacy.onload(), (e) => e === stop);
    for (const k of retiredKeys) {
      assert.equal(k in DEFAULTS, false);
      assert.equal(k in legacy.settings, false, `legacy ${k} is discarded`);
      assert.equal(k in savedLegacy, false, `removed setting ${k} is not persisted`);
    }
    assert.equal(legacy.settings.agentStatus, false, 'agentStatus is preserved for Agent Deck compatibility');
    assert.equal(legacy.settings.showAi, true, 'read-only AI display is preserved');
    const pEnf = Object.create(Plugin.prototype);
    pEnf.settings = { ...DEFAULTS, doingLimit: 0 };
    pEnf.todayFile = () => ({ path: 'today.md' });
    pEnf.autoKeys = () => new Set();
    pEnf.touch = () => {};
    pEnf.goalCheck = () => {};
    pEnf.aiWork = () => () => false;
    pEnf.editTasks = () => { throw new Error('must not edit tasks'); };
    for (const word of ['吃饭', '锻炼']) {
      const md = `- DOING 写稿 30分钟\n- ${word}`;
      await pEnf.enforce({ path: 'today.md', basename: 'today' }, md, new Map([['写稿', { doing: true }]]));
      assert.ok(C.parseJournal(md, pEnf.settings).some((t) => t.doing));
    }
  }

  console.log('PASS enhanced: progress advance, event order barrier, outer labels, mirror sync, polish 1-9 & cache sigs');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
