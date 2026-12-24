#!/usr/bin/env node
// Render benchmark for Nautilus Spiral (2D/2.5D cold layout vs camera-only reprojection).
// Structured around Brendan Gregg's benchmark checklist (基准七问).

import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { setLocale } from "../src/i18n/index.js";
import { createDefaults } from "../src/core/constants.js";
import { parseJournal } from "../src/core/journal.js";
import { schedule } from "../src/core/schedule.js";
import { buildSpiral2dLayout, computeSpiral2dRadii } from "../src/core/spiral-2d.js";
import { buildSpiral25dSliceSkeleton, projectMesh25d, projectSpiral25dSlices } from "../src/core/spiral-25d.js";
import {
  SPIRAL_25D_MAX_Z,
  SPIRAL_25D_PITCH,
  buildSpiral25dStack,
  buildSpiralWorkloadProfile,
  computeConvexHull2d,
  forEachSpiralSegment,
  spiralGeometry,
  spiralTaskSpans,
} from "../src/core/spiral-math.js";
import { buildSpiralScene, isUnworkedFutureSeg } from "../src/core/spiral-scene.js";
import { clock, computeSpiralBounds } from "../src/core/time.js";

const DEFAULT_RUNS = 9;
const DEFAULT_WARMUP = 3;
const FRAME_BUDGET_MS = 16.67;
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

/**
 * Compute linear-interpolated percentile `p` in `[0, 100]` over finite numbers.
 * @param {number[]} values
 * @param {number} p
 * @returns {number}
 */
export function percentile(values, p) {
  const nums = (Array.isArray(values) ? values : []).filter((v) => typeof v === "number" && Number.isFinite(v));
  if (!nums.length) return 0;
  nums.sort((a, b) => a - b);
  const clampedP = Math.max(0, Math.min(100, Number(p) || 0));
  if (nums.length === 1) return nums[0];
  const idx = (clampedP / 100) * (nums.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return nums[lo];
  return nums[lo] + (nums[hi] - nums[lo]) * (idx - lo);
}

/** @param {number[]} values */
export function median(values) {
  return percentile(values, 50);
}

/** @param {number[]} values */
export function p95(values) {
  return percentile(values, 95);
}

/** @param {number[]} values */
export function iqr(values) {
  return percentile(values, 75) - percentile(values, 25);
}

/**
 * Summarize timing samples into `{ count, min, median, p95, iqr, max }`.
 * @param {number[]} samples
 */
export function summarizeSamples(samples) {
  const nums = (Array.isArray(samples) ? samples : []).filter((v) => typeof v === "number" && Number.isFinite(v));
  if (!nums.length) {
    return { count: 0, min: 0, median: 0, p95: 0, iqr: 0, max: 0 };
  }
  nums.sort((a, b) => a - b);
  return {
    count: nums.length,
    min: nums[0],
    median: median(nums),
    p95: p95(nums),
    iqr: iqr(nums),
    max: nums[nums.length - 1],
  };
}

/**
 * Parse `--runs=<N>` and `--warmup=<W>` CLI flags.
 * @param {string[]} argv
 * @returns {{ runs: number, warmup: number }}
 */
export function parseCliArgs(argv = []) {
  let runs = DEFAULT_RUNS;
  let warmup = DEFAULT_WARMUP;
  for (let i = 0; i < argv.length; i++) {
    const arg = String(argv[i] || "");
    if (arg.startsWith("--runs=")) {
      runs = Number(arg.slice("--runs=".length));
    } else if (arg === "--runs" && i + 1 < argv.length) {
      runs = Number(argv[++i]);
    } else if (arg.startsWith("--warmup=")) {
      warmup = Number(arg.slice("--warmup=".length));
    } else if (arg === "--warmup" && i + 1 < argv.length) {
      warmup = Number(argv[++i]);
    }
  }
  runs = Number.isFinite(runs) && runs >= 1 ? Math.round(runs) : DEFAULT_RUNS;
  warmup = Number.isFinite(warmup) && warmup >= 0 ? Math.round(warmup) : DEFAULT_WARMUP;
  return { runs, warmup };
}

/**
 * Evaluate Brendan Gregg's 7-question benchmark checklist over collected benchmark entries.
 * @param {Array<{
 *   id: string,
 *   phase: "cold" | "camera-only",
 *   taskCount: number,
 *   stats: { count: number, min: number, median: number, p95: number, iqr: number, max: number },
 *   ok: boolean,
 *   elements: number,
 * }>} results
 * @param {{ frameBudgetMs?: number, runs?: number, warmup?: number }} [opts]
 */
export function evaluateRenderChecklist(results = [], { frameBudgetMs = FRAME_BUDGET_MS, runs = DEFAULT_RUNS, warmup = DEFAULT_WARMUP } = {}) {
  const cameraEntries = results.filter((r) => r.phase === "camera-only");
  const coldEntries = results.filter((r) => r.phase === "cold");
  const allOk = results.length > 0 && results.every((r) => r.ok && r.elements > 0);
  const cameraWithinBudget = cameraEntries.length > 0 && cameraEntries.every((r) => r.stats.p95 <= frameBudgetMs);
  const worstCamera = cameraEntries.reduce((acc, cur) => (!acc || cur.stats.p95 > acc.stats.p95 ? cur : acc), null);
  const worstCold = coldEntries.reduce((acc, cur) => (!acc || cur.stats.p95 > acc.stats.p95 ? cur : acc), null);
  const noisyEntries = results.filter((r) => r.stats.median > 0.2 && r.stats.iqr / r.stats.median > 0.35);

  const items = [
    {
      q: "1. 测什么 (What)",
      status: coldEntries.length > 0 && cameraEntries.length > 0 ? "PASS" : "WARN",
      detail: `显式分离冷布局 (${coldEntries.length} 项: buildSpiralScene / buildSpiral2dLayout / buildSpiral25dSliceSkeleton) 与仅相机重投影 (${cameraEntries.length} 项: projectSpiral25dSlices / projectMesh25d)`,
    },
    {
      q: "2. 为什么测 (Why)",
      status: "PASS",
      detail: `拖拽/缩放 60fps 交互预算为 ${frameBudgetMs.toFixed(2)}ms；冷布局衡量切日/重排开销，重投影衡量每帧转盘与缩放开销`,
    },
    {
      q: "3. 怎么测 (How)",
      status: runs >= 3 && warmup >= 1 ? "PASS" : "WARN",
      detail: `确定性 30/120 任务高密度日程，丢弃 warmup=${warmup} 轮，采样 runs=${runs} 轮（performance.now() 高精度计时）`,
    },
    {
      q: "4. 谁的耗时 (Whose time)",
      status: "PASS",
      detail: "纯 JS 核心布局与 2D/2.5D 几何投影 CPU 时间（盲区：不含浏览器 SVG/Canvas 光栅化、样式重算与 GPU 合成）",
    },
    {
      q: "5. 防空算/等价校验 (Equivalence)",
      status: allOk ? "PASS" : "FAIL",
      detail: allOk
        ? `全部 ${results.length} 项通过非空产物与全有限坐标断言（0 NaN/Infinity）`
        : "存在空结果或非有限坐标，基准失效",
    },
    {
      q: "6. 噪声与误差 (Noise)",
      status: noisyEntries.length === 0 ? "PASS" : "WARN",
      detail: noisyEntries.length === 0
        ? "全部测量项 IQR/median <= 0.35（或低于 0.2ms 噪声地板）"
        : `以下测量项波动偏大: ${noisyEntries.map((r) => `${r.id}(iqr=${r.stats.iqr.toFixed(2)}ms)`).join(", ")}`,
    },
    {
      q: "7. 下一步怎么判 (Decision)",
      status: cameraWithinBudget ? "PASS" : "WARN",
      detail: worstCamera
        ? `仅相机重投影最慢 p95=${worstCamera.stats.p95.toFixed(2)}ms (${worstCamera.id}) ${cameraWithinBudget ? "<=" : ">"} ${frameBudgetMs.toFixed(2)}ms 预算；冷布局最慢 p95=${worstCold ? worstCold.stats.p95.toFixed(2) : "0.00"}ms (${worstCold?.id || "none"})`
        : "缺少仅相机重投影采样",
    },
  ];

  return {
    ok: allOk,
    cameraWithinBudget,
    noisyCount: noisyEntries.length,
    frameBudgetMs,
    items,
  };
}

function assertFinitePath(d, label) {
  if (typeof d !== "string" || !d.length) throw new Error(`Empty SVG path at ${label}`);
  if (BAD_PATH_NUM_RE.test(d)) throw new Error(`Non-finite coordinate in SVG path at ${label}`);
}

function assertFinitePoint(x, y, label) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`Non-finite point (${x}, ${y}) at ${label}`);
  }
}

function assertValid25dSlices(slices, label) {
  let count = 0;
  for (const sl of slices || []) {
    count++;
    assertFinitePath(sl.topD, `${label}.topD`);
    if (sl.wallOutD) assertFinitePath(sl.wallOutD, `${label}.wallOutD`);
    if (sl.wallInD) assertFinitePath(sl.wallInD, `${label}.wallInD`);
    if (sl.capStartD) assertFinitePath(sl.capStartD, `${label}.capStartD`);
    if (sl.capEndD) assertFinitePath(sl.capEndD, `${label}.capEndD`);
    if (!Number.isFinite(sl.sortY)) throw new Error(`Non-finite sortY at ${label}`);
  }
  return count;
}

function assertValid2dLayout(layout, label) {
  if (!layout || !Array.isArray(layout.bySegIdx) || layout.bySegIdx.length === 0) {
    throw new Error(`Empty 2D layout at ${label}`);
  }
  let slices = 0;
  for (const entry of layout.bySegIdx) {
    if (!entry) continue;
    for (const sl of entry.slices2d || []) {
      slices++;
      if (!Number.isFinite(sl.start) || !Number.isFinite(sl.end) || !(sl.end >= sl.start)) {
        throw new Error(`Invalid 2D slice range at ${label}`);
      }
      if (sl.d) assertFinitePath(sl.d, `${label}.slice.d`);
    }
  }
  if (slices === 0) throw new Error(`Zero 2D slices generated at ${label}`);
  return slices;
}

function assertValidScene(scene, { expect25d = false, label = "scene" } = {}) {
  if (!scene || !Array.isArray(scene.segments) || scene.segments.length === 0) {
    throw new Error(`Empty scene segments at ${label}`);
  }
  let count = scene.segments.length;
  for (const seg of scene.segments) {
    if (seg.d) assertFinitePath(seg.d, `${label}.seg.d`);
    if (expect25d && Array.isArray(seg.slices25d)) {
      count += assertValid25dSlices(seg.slices25d, `${label}.seg.slices25d`);
    }
  }
  for (const tk of scene.ticks || []) assertFinitePoint(tk.x, tk.y, `${label}.tick`);
  for (const hd of scene.handles || []) assertFinitePoint(hd.x, hd.y, `${label}.handle`);
  if (scene.nowHand) {
    assertFinitePoint(scene.nowHand.x1, scene.nowHand.y1, `${label}.nowHand.1`);
    assertFinitePoint(scene.nowHand.x2, scene.nowHand.y2, `${label}.nowHand.2`);
  }
  if (scene.tracks?.mainPath) assertFinitePath(scene.tracks.mainPath, `${label}.tracks.mainPath`);
  return count;
}

function assertValidMeshFrame(frame, label) {
  if (!frame || !Array.isArray(frame.segments) || frame.segments.length === 0) {
    throw new Error(`Empty mesh frame at ${label}`);
  }
  let count = frame.segments.length;
  for (const seg of frame.segments) {
    if (seg.d) assertFinitePath(seg.d, `${label}.seg.d`);
    count += assertValid25dSlices(seg.slices25d, `${label}.seg.slices25d`);
  }
  for (const pt of frame.hull2d || []) assertFinitePoint(pt.x, pt.y, `${label}.hull2d`);
  if (frame.tracks?.mainPath) assertFinitePath(frame.tracks.mainPath, `${label}.tracks.mainPath`);
  return count;
}

/**
 * Generate a deterministic dense schedule fixture with fixed events, overlapping tasks,
 * cross-midnight intervals, AI agent arcs, and pomodoro history.
 * @param {number} taskCount
 * @param {number} [seed]
 */
export function generateDenseFixture(taskCount, seed = 20261225) {
  const rng = mulberry32((seed + taskCount * 97) >>> 0);
  const cfg = {
    ...createDefaults(),
    dayStart: 7,
    dayEnd: 24,
    dayCutoff: 4,
    showSpiralLabels: "all",
    spiralDepth25d: false,
    spiral25dAngle: "iso",
    parallelDoing: true,
    splitTasks: true,
  };
  const dayKey = "2026-12-25";
  const now = 15 * 60 + 20;
  const lines = [];
  const aiSegs = [];
  const pomoHist = [];

  const eventCount = Math.max(4, Math.floor(taskCount * 0.15));
  for (let i = 0; i < eventCount; i++) {
    const start = 480 + Math.floor((i * 880) / eventCount);
    const dur = 30 + Math.floor(rng() * 60);
    lines.push(`- ${clock(start)}-${clock(start + dur)} Event_${i}`);
  }

  for (let i = 0; i < taskCount; i++) {
    const roll = rng();
    const isMain = i % 7 === 0 ? " [#A]" : (i % 11 === 0 ? " [#B]" : "");
    const dur = [15, 25, 30, 45, 60, 90, 120][Math.floor(rng() * 7)];
    const start = 420 + Math.floor(rng() * 1020);
    if (i === taskCount - 1) {
      // Cross-midnight anchor task
      lines.push(`- TODO${isMain} Overnight_${i} 23:30-01:00`);
    } else if (roll < 0.35) {
      lines.push(`- DONE ${clock(start)}-${clock(start + dur)}${isMain} DoneTask_${i}`);
    } else if (roll < 0.55) {
      lines.push(`- DOING ${clock(Math.min(start, now - 15))}${isMain} ActiveTask_${i} ${dur}m`);
    } else if (roll < 0.72) {
      lines.push(`- TODO${isMain} ${clock(start)}-${clock(start + dur)} ScheduledTask_${i}`);
    } else {
      lines.push(`- TODO${isMain} BacklogTask_${i} ${dur}m`);
    }
    if (i % 6 === 0) {
      aiSegs.push([start, start + Math.max(20, Math.floor(dur * 0.8))]);
    }
    if (i % 10 === 0 && start + 25 < 1440) {
      pomoHist.push({ start, end: start + 25, label: `DoneTask_${i}`, done: true });
    }
  }

  const doc = lines.join("\n");
  const items = parseJournal(doc, cfg);
  const plan = schedule(items, cfg, now, 0, { start: 420, end: 1440 });
  cfg.pomodoroHistory = { [dayKey]: pomoHist };
  const aiDay = {
    segs: aiSegs,
    wall: aiSegs.reduce((s, [a, b]) => s + (b - a), 0),
    out: aiSegs.length * 12000,
    by: { claude: { segs: aiSegs, wall: aiSegs.length * 30, out: aiSegs.length * 12000 } },
  };
  const gameDay = [[1260, 1305, "GameSession"]];
  const baseBounds = { start: 420, end: 1440 };
  const spans = [...spiralTaskSpans(items, plan, [], false), ...aiSegs, ...gameDay.map(([a, b]) => [a, b])];
  const spiralBounds = computeSpiralBounds(cfg, baseBounds, spans);

  const rawGeom = spiralGeometry(spiralBounds.S, spiralBounds.E);
  const rawSegs = [];
  forEachSpiralSegment(items, plan, [], { hideDone: false, playing: false, now, dayRel: 0 }, (a, b, cls, item) => {
    const isUnworkedFuture = isUnworkedFutureSeg(item, { isWorked: cls.includes("naut-worked"), start: a, dayRel: 0, now });
    rawSegs.push({
      a,
      b,
      cls,
      item,
      extruded: !item.game && !isUnworkedFuture,
      activeEnd: item.kind === "event" && item.state !== "done" ? Math.min(b, now) : b,
    });
  });

  const workload = buildSpiralWorkloadProfile({
    S: spiralBounds.S,
    E: spiralBounds.E,
    items,
    plan,
    aiDay,
    now,
    dayRel: 0,
    playing: false,
  });
  const stack25d = buildSpiral25dStack(rawSegs, { geom: rawGeom, workload, maxZ: SPIRAL_25D_MAX_Z });
  const radii2d = computeSpiral2dRadii(spiralBounds.S, spiralBounds.E);
  const geom2d = spiralGeometry(spiralBounds.S, spiralBounds.E, { R0: radii2d.R0, R1: radii2d.R1 });

  return {
    taskCount,
    dayKey,
    now,
    items,
    plan,
    cfg,
    bounds: baseBounds,
    spiralBounds,
    aiDay,
    gameDay,
    rawGeom,
    geom2d,
    rawSegs,
    workload,
    stack25d,
  };
}

function measureCase({ id, phase, taskCount, warmup, runs, fn }) {
  let elements = 0;
  for (let w = 0; w < warmup; w++) {
    elements = fn(w);
  }
  const samples = [];
  let ok = true;
  for (let r = 0; r < runs; r++) {
    const t0 = performance.now();
    const out = fn(r);
    const dt = performance.now() - t0;
    samples.push(dt);
    elements = out;
    if (!(out > 0)) ok = false;
  }
  return {
    id,
    phase,
    taskCount,
    elements,
    ok,
    stats: summarizeSamples(samples),
  };
}

/**
 * Run all 2D/2.5D cold layout and camera-only reprojection benchmarks.
 * @param {{ runs?: number, warmup?: number, taskCounts?: number[] }} [opts]
 */
export function runBenchmarks({ runs = DEFAULT_RUNS, warmup = DEFAULT_WARMUP, taskCounts = [30, 120] } = {}) {
  setLocale("zh");
  const cameras = [
    { yaw: 0, zoom: 1 },
    { yaw: 0.45, zoom: 1.35 },
    { yaw: -1.1, zoom: 2.2 },
    { yaw: 2.05, zoom: 3.1 },
    { yaw: -2.4, zoom: 1.8 },
  ];
  const results = [];

  for (const taskCount of taskCounts) {
    const fx = generateDenseFixture(taskCount);
    const cfg2d = { ...fx.cfg, spiralDepth25d: false };
    const cfg25d = { ...fx.cfg, spiralDepth25d: true };
    const sceneOptsBase = {
      dayKey: fx.dayKey,
      dateShortLabel: "12/25",
      weekdayLabel: "周五",
      items: fx.items,
      orphans: [],
      plan: fx.plan,
      bounds: fx.bounds,
      now: fx.now,
      nowMs: 1766676000000,
      dayRel: 0,
      playing: false,
      aiDay: fx.aiDay,
      gameDay: fx.gameDay,
      containerW: 480,
    };

    const prebuilt25dScene = buildSpiralScene({ ...sceneOptsBase, cfg: cfg25d, cam25d: cameras[0] });
    const prebuiltSkeletons = fx.rawSegs.map((seg, idx) => buildSpiral25dSliceSkeleton({
      start: seg.a,
      end: seg.b,
      laneOffset: 0,
      extruded: seg.extruded,
      activeEnd: seg.activeEnd,
      geom: fx.rawGeom,
      workload: fx.workload,
      stackRuns: fx.stack25d.runsFor(idx) || null,
      maxZ: SPIRAL_25D_MAX_Z,
    }));

    results.push(measureCase({
      id: `t${taskCount}-cold-2d-scene`,
      phase: "cold",
      taskCount,
      warmup,
      runs,
      fn: () => assertValidScene(buildSpiralScene({ ...sceneOptsBase, cfg: cfg2d }), { expect25d: false, label: `t${taskCount}-2d` }),
    }));

    results.push(measureCase({
      id: `t${taskCount}-cold-25d-scene`,
      phase: "cold",
      taskCount,
      warmup,
      runs,
      fn: (i) => assertValidScene(
        buildSpiralScene({ ...sceneOptsBase, cfg: cfg25d, cam25d: cameras[i % cameras.length] }),
        { expect25d: true, label: `t${taskCount}-25d` },
      ),
    }));

    results.push(measureCase({
      id: `t${taskCount}-cold-2d-layout`,
      phase: "cold",
      taskCount,
      warmup,
      runs,
      fn: () => assertValid2dLayout(
        buildSpiral2dLayout({ rawSegs: fx.rawSegs, geom: fx.geom2d, dialS: fx.spiralBounds.S, dialE: fx.spiralBounds.E, aiLaneCount: 1 }),
        `t${taskCount}-2d-layout`,
      ),
    }));

    results.push(measureCase({
      id: `t${taskCount}-cold-25d-skeleton`,
      phase: "cold",
      taskCount,
      warmup,
      runs,
      fn: () => {
        let runsTotal = 0;
        for (let idx = 0; idx < fx.rawSegs.length; idx++) {
          const seg = fx.rawSegs[idx];
          const sk = buildSpiral25dSliceSkeleton({
            start: seg.a,
            end: seg.b,
            laneOffset: 0,
            extruded: seg.extruded,
            activeEnd: seg.activeEnd,
            geom: fx.rawGeom,
            workload: fx.workload,
            stackRuns: fx.stack25d.runsFor(idx) || null,
            maxZ: SPIRAL_25D_MAX_Z,
          });
          runsTotal += (sk.runs?.length || 0) + (sk.flatRibbons?.length || 0);
        }
        return runsTotal;
      },
    }));

    results.push(measureCase({
      id: `t${taskCount}-cam-25d-slices`,
      phase: "camera-only",
      taskCount,
      warmup,
      runs,
      fn: (i) => {
        const cam = cameras[i % cameras.length];
        let total = 0;
        for (const sk of prebuiltSkeletons) {
          const slices = projectSpiral25dSlices(sk, { c: fx.rawGeom.c, pitch: SPIRAL_25D_PITCH, yaw: cam.yaw, zoom: cam.zoom });
          total += assertValid25dSlices(slices, `t${taskCount}-slices`);
        }
        return total;
      },
    }));

    results.push(measureCase({
      id: `t${taskCount}-cam-25d-mesh`,
      phase: "camera-only",
      taskCount,
      warmup,
      runs,
      fn: (i) => {
        const cam = cameras[i % cameras.length];
        const frame = projectMesh25d(prebuilt25dScene.mesh25d, cam, { computeHull: computeConvexHull2d });
        return assertValidMeshFrame(frame, `t${taskCount}-mesh`);
      },
    }));
  }

  const checklist = evaluateRenderChecklist(results, { frameBudgetMs: FRAME_BUDGET_MS, runs, warmup });
  return { runs, warmup, results, checklist };
}

function formatReport(report) {
  const lines = [
    `=== Nautilus Spiral Render Benchmark (runs=${report.runs}, warmup=${report.warmup}, budget=${report.checklist.frameBudgetMs.toFixed(2)}ms/frame) ===`,
    "Scenario                     Phase        Median(ms)  P95(ms)  IQR(ms)  Elements  Budget",
    "-------------------------------------------------------------------------------------------",
  ];
  for (const r of report.results) {
    const budgetTag = r.phase === "camera-only"
      ? (r.stats.p95 <= report.checklist.frameBudgetMs ? "OK" : "OVER")
      : "COLD";
    lines.push(
      `${r.id.padEnd(28)} ${r.phase.padEnd(12)} ${r.stats.median.toFixed(3).padStart(10)} ${r.stats.p95.toFixed(3).padStart(8)} ${r.stats.iqr.toFixed(3).padStart(8)} ${String(r.elements).padStart(9)}  ${budgetTag}`,
    );
  }
  lines.push("", "=== Brendan Gregg 基准七问 Checklist ===");
  for (const item of report.checklist.items) {
    lines.push(`[${item.status}] ${item.q}: ${item.detail}`);
  }
  return lines.join("\n");
}

const isCli = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  const { runs, warmup } = parseCliArgs(process.argv.slice(2));
  const report = runBenchmarks({ runs, warmup });
  console.log(formatReport(report));
  if (!report.checklist.ok) {
    process.exit(1);
  }
}
