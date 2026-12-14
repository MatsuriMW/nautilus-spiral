import { isZh } from "../i18n/index.js";
import { AUTO_MARK, DEFAULTS } from "./constants.js";
import { inWin, median, overlapWin } from "./overview.js";
import { extractCats } from "./review.js";
import { selectPriorityDeckProjects } from "./deck-projects.js";
import {
  isAutoTask,
  isCountedDoneTask,
  isScheduledTask,
  resolveTaskActualMinutes,
  resolveTaskWorkSegments,
} from "./task-semantics.js";
import { addDaysYmd, clockDay, clockRange, dur, formatScheduleDesc, journalDayCutoff, pad, unionMin } from "./time.js";

const AI_ICON = AUTO_MARK.trim();

const hm = (m) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

const isAiItem = (it, autoKeys = null) => Boolean(
  it && (it.auto || String(it.label || "").includes(AI_ICON) || isAutoTask(it, autoKeys)),
);

const hasHumanTiming = (d) => Boolean(
  (d?.segs || []).some((s) => s && s.k !== "ai" && !String(s.l || "").includes(AI_ICON) && (s.b || 0) > (s.a || 0))
  || (d?.pts || []).some((p) => p && !p.hasSeg && !p.isAi && !String(p.l || "").includes(AI_ICON)),
);

function findPeakWindow(days, winLenMin = 180) {
  let bestStart = 0;
  let bestWeight = 0;
  for (let ws = 0; ws < 1440; ws += 30) {
    const w = [ws, (ws + winLenMin) % 1440];
    let weight = 0;
    for (const d of days) {
      for (const s of d.segs || []) {
        if (s.k === "ai" || String(s.l || "").includes(AI_ICON)) continue;
        weight += overlapWin(s.a, s.b, w);
      }
      for (const p of d.pts || []) {
        if (!p.hasSeg && !p.isAi && !String(p.l || "").includes(AI_ICON) && inWin(p.t, w)) weight += 15;
      }
    }
    if (weight > bestWeight) {
      bestWeight = weight;
      bestStart = ws;
    }
  }
  return bestWeight >= 30 ? [bestStart, (bestStart + winLenMin) % 1440] : null;
}

function summarizeCohort(days) {
  return {
    n: days.length,
    start: median(days.map((d) => d.first)),
    end: median(days.map((d) => d.last)),
    humanMin: median(days.map((d) => d.humanMin).filter((x) => x > 0)),
  };
}

function computeCategoryActualMedians(rec) {
  const byCat = new Map();
  for (const d of rec) {
    for (const s of d.segs || []) {
      if (!s || !["main", "plan", "unplan"].includes(s.k) || String(s.l || "").includes(AI_ICON)) continue;
      const len = Math.round((s.b || 0) - (s.a || 0));
      if (len <= 0) continue;
      for (const cat of extractCats(s.l || "")) {
        if (!byCat.has(cat)) byCat.set(cat, []);
        byCat.get(cat).push(len);
      }
    }
  }
  return [...byCat.entries()]
    .filter(([, lens]) => lens.length >= 2)
    .map(([cat, lens]) => ({ cat, n: lens.length, medianMin: Math.round(median(lens) || 0) }))
    .filter((x) => x.medianMin > 0)
    .sort((a, b) => b.n - a.n || b.medianMin - a.medianMin)
    .slice(0, 5);
}

/**
 * Summarize multi-day overview history into a compact profile for AI daily planning.
 */
export function summarizePlanningHistory(days = [], cfg = DEFAULTS, meta = null, { targetDateStr = "" } = {}) {
  const list = Array.isArray(days) ? days : [];
  const rec = list.filter((d) => d && d.has && (d.first != null || d.humanMin > 0 || d.doneN > 0));
  const withSpan = rec.filter((d) => d.first != null && d.last != null);

  const medianStart = median(withSpan.map((d) => d.first));
  const medianEnd = median(withSpan.map((d) => d.last));
  const medianHumanMin = median(rec.map((d) => d.humanMin).filter((x) => x > 0));
  const avgDonePerDay = rec.length ? rec.reduce((n, d) => n + (d.doneN || 0), 0) / rec.length : 0;

  const wdDays = withSpan.filter((d) => d.wd < 5);
  const weDays = withSpan.filter((d) => d.wd >= 5);
  const weekdaySplit = wdDays.length >= 3 && weDays.length >= 3
    ? { weekday: summarizeCohort(wdDays), weekend: summarizeCohort(weDays) }
    : null;

  const aiActive = list.filter((d) => (d?.aiMin || 0) > 0);
  const avgAiMin = aiActive.length ? aiActive.reduce((n, d) => n + d.aiMin, 0) / aiActive.length : 0;

  const withSegs = rec.filter((d) => (d.segN || 0) > 0 && d.avgLen > 0);
  const avgSegMin = withSegs.length ? withSegs.reduce((n, d) => n + d.avgLen, 0) / withSegs.length : 0;
  const fragmentedDays = rec.filter((d) => d.fragmented).length;
  const humanTimedDays = rec.filter(hasHumanTiming).length;
  const peakWindow = rec.length ? findPeakWindow(rec, 180) : null;
  const peakConfidence = peakWindow ? (humanTimedDays >= 5 ? "high" : "low") : null;
  const actualByCat = rec.length ? computeCategoryActualMedians(rec) : [];

  const latest = list[list.length - 1];
  const rollovers = [...(latest?.rolled || [])]
    .filter((o) => o && (o.age || 0) >= 1)
    .sort((a, b) => (b.age || 0) - (a.age || 0))
    .slice(0, 5)
    .map((o) => ({ label: o.l, days: (o.age || 0) + 1 }));

  const rawGoals = meta?.goals || {};
  const goals = {};
  for (const k of ["start", "end", "mainFrom", "mainTo"]) {
    if (typeof rawGoals[k] === "string" && rawGoals[k].trim()) goals[k] = rawGoals[k].trim();
  }

  const refDate = targetDateStr || latest?.date || "";
  const ctxCutoff = refDate ? addDaysYmd(refDate, -3) : "";
  const activeContexts = (meta?.ctx || [])
    .filter((c) => c && c.from && c.to && c.label && (
      targetDateStr ? (c.from <= targetDateStr && c.to >= targetDateStr) || (c.to >= ctxCutoff && c.from <= refDate) : true
    ))
    .slice(-3)
    .map((c) => ({ from: c.from, to: c.to, label: c.label }));

  const recentExperiments = (meta?.exps || [])
    .filter((e) => e && e.date && e.text)
    .slice(-3)
    .map((e) => ({ date: e.date, text: e.text }));

  const recentNotes = [];
  const lookbackStart = Math.max(0, list.length - 14);
  for (let i = list.length - 1; i >= lookbackStart && recentNotes.length < 3; i--) {
    const dt = list[i]?.date;
    if (!dt) continue;
    const rating = meta?.ratings?.[dt] ?? null;
    const note = meta?.notes?.[dt] || "";
    if (rating != null || note) recentNotes.push({ date: dt, rating, note });
  }

  return {
    windowDays: list.length,
    recordedDays: rec.length,
    humanTimedDays,
    medianStart,
    medianEnd,
    medianHumanMin,
    avgDonePerDay,
    weekdaySplit,
    avgAiMin,
    aiDays: aiActive.length,
    avgSegMin,
    fragmentedDays,
    peakWindow,
    peakConfidence,
    actualByCat,
    rollovers,
    goals: Object.keys(goals).length ? goals : null,
    activeContexts,
    recentExperiments,
    recentNotes,
    defaultSchedule: formatScheduleDesc(cfg),
    dayCutoff: journalDayCutoff(cfg),
  };
}

function fmtTaskTag(it, zh) {
  const parts = [];
  if (it.prio) parts.push(`[#${it.prio}]`);
  if (it.doing) parts.push("DOING");
  if (it.spentToday >= 1 && it.dur > 0 && it.spentToday >= it.dur) {
    parts.push(zh
      ? `已超时（原估 ${dur(it.dur)}，已做 ${dur(it.spentToday)}）`
      : `overrun (est ${dur(it.dur)}, ${dur(it.spentToday)} spent)`);
  } else {
    if (it.dur > 0) parts.push(dur(it.dur));
    if (it.progress != null) {
      const pct = Math.round(it.progress * 100);
      parts.push(zh ? `${pct}%，剩 ${dur(it.remaining)}` : `${pct}%, ${dur(it.remaining)} left`);
    } else if (it.spentToday >= 1 && it.remaining >= 0 && it.dur > 0 && it.remaining < it.dur) {
      parts.push(zh ? `已做 ${dur(it.spentToday)}，剩 ${dur(it.remaining)}` : `${dur(it.spentToday)} done, ${dur(it.remaining)} left`);
    }
  }
  if (it.overflow) parts.push(zh ? "排不下" : "overflow");
  return parts.length ? `（${parts.join(" · ")}）` : "";
}

function buildLegendLines(cfg, zh) {
  const cutoff = journalDayCutoff(cfg);
  const cutoffStr = `${pad(Math.floor(cutoff))}:00`;
  if (zh) {
    return [
      "## 1. 如何读懂 Nautilus Spiral 时间数据",
      `- 默认作息：\`${formatScheduleDesc(cfg)}\`；日记换日分界：\`${cutoffStr}\`（凌晨早于分界记为前一天 \`次日 HH:MM\`）。`,
      "- **估时偏差系数（×倍率）**：`×1.5` 表示该类任务历史上平均比预估多花 50% 时间，排程时请按倍率放大或拆小。",
      "- **语义标记**：`- HH:MM-HH:MM` 是不可移动的固定事件；`[#A]` 是核心主线；`- ⏱` 为真实分段耗时；`🤖` 为 AI 并行子任务（不占用人类专注容量）。",
    ];
  }
  return [
    "## 1. How to Read Nautilus Spiral Time Data",
    `- Default schedule: \`${formatScheduleDesc(cfg)}\`; daily note cutoff: \`${cutoffStr}\` (hours before cutoff count toward the previous day as \`+1 HH:MM\`).`,
    "- **Estimate multiplier (`×ratio`)**: `×1.5` means this category historically takes 50% longer than estimated—scale or split estimates accordingly.",
    "- **Markers**: `- HH:MM-HH:MM` are fixed events; `[#A]` is mainline priority; `- ⏱` records actual work spans; `🤖` marks AI-parallel subtasks (zero human focus capacity).",
  ];
}

function appendMetaLines(lines, history, zh) {
  if (history.activeContexts?.length) {
    const ctxTxt = history.activeContexts.map((c) => `${c.label}（${c.from.slice(5)}→${c.to.slice(5)}）`).join(zh ? "；" : "; ");
    lines.push(zh ? `- 当前特殊时段标注：${ctxTxt}。` : `- Active special context: ${ctxTxt}.`);
  }
  if (history.recentExperiments?.length) {
    const expTxt = history.recentExperiments.map((e) => `${e.date.slice(5)} ${e.text}`).join(zh ? "；" : "; ");
    lines.push(zh ? `- 近期节律调整实验：${expTxt}。` : `- Recent rhythm experiments: ${expTxt}.`);
  }
  if (history.recentNotes?.length) {
    const noteTxt = history.recentNotes.map((n) => {
      const parts = [n.date.slice(5)];
      if (n.rating != null) parts.push(`${n.rating}/5`);
      if (n.note) parts.push(`「${n.note}」`);
      return parts.join(" ");
    }).join(zh ? "；" : "; ");
    lines.push(zh ? `- 近期自评与批注：${noteTxt}。` : `- Recent self-ratings & notes: ${noteTxt}.`);
  }
}

function buildHistoryLines(history, reviewSummary, zh) {
  const lines = [zh ? "## 2. 我的近期时间消费画像" : "## 2. Recent Time-Consumption Profile"];
  const hasHistory = history && history.recordedDays > 0;
  const hasEst = reviewSummary && reviewSummary.n > 0;

  if (!hasHistory && !hasEst) {
    lines.push(zh
      ? "- 历史样本较少（暂无足够连续日记记录），请先按今日剩余容量留出 20% 缓冲来保守排程。"
      : "- Limited historical data so far; keep a conservative 20% buffer against today's remaining capacity.");
    return lines;
  }

  if (hasHistory) {
    const spanTxt = history.medianStart != null && history.medianEnd != null
      ? `${clockDay(history.medianStart)} → ${clockDay(history.medianEnd)}`
      : (zh ? "样本不足" : "N/A");
    const volTxt = history.medianHumanMin != null ? dur(history.medianHumanMin) : (zh ? "样本不足" : "N/A");
    if (zh) {
      lines.push(`- 统计窗口：近 ${history.windowDays} 天中 ${history.recordedDays} 天有记录；真实起止中位 \`${spanTxt}\`，日均人类投入中位 \`${volTxt}\`，日均完成 \`${history.avgDonePerDay.toFixed(1)}\` 件。`);
      if (history.weekdaySplit) {
        const { weekday: wd, weekend: we } = history.weekdaySplit;
        lines.push(`- 工作日 vs 周末：工作日（${wd.n} 天）\`${clockDay(wd.start)}→${clockDay(wd.end)}\` 投入 ${wd.humanMin ? dur(wd.humanMin) : "—"}；周末（${we.n} 天）\`${clockDay(we.start)}→${clockDay(we.end)}\` 投入 ${we.humanMin ? dur(we.humanMin) : "—"}。`);
      }
      if (history.avgSegMin > 0) {
        lines.push(`- 专注连续度：单段平均 \`${dur(history.avgSegMin)}\`，碎片化天数 \`${history.fragmentedDays}/${history.recordedDays}\`。`);
      }
      if (history.peakWindow) {
        if (history.peakConfidence === "low") {
          lines.push(`- 高产 3 小时窗口：\`${hm(history.peakWindow[0])}–${hm(history.peakWindow[1])}\`（低置信参考：近 ${history.windowDays} 天仅 ${history.humanTimedDays} 天有人类时段记录，勿据此强推作息或熬夜）。`);
        } else {
          lines.push(`- 高产 3 小时窗口：\`${hm(history.peakWindow[0])}–${hm(history.peakWindow[1])}\`（优先把高脑力主线放进这段）。`);
        }
      }
      if (history.goals) {
        const gParts = [];
        if (history.goals.start) gParts.push(`起手 ≤ ${history.goals.start}`);
        if (history.goals.end) gParts.push(`收工 ≤ ${history.goals.end}`);
        if (history.goals.mainFrom && history.goals.mainTo) gParts.push(`主线窗 ${history.goals.mainFrom}–${history.goals.mainTo}`);
        if (gParts.length) lines.push(`- 个人节律目标：${gParts.join(" · ")}。`);
      }
      if (history.aiDays > 0) {
        lines.push(`- 人机并行：近 ${history.aiDays} 个有 AI 的日子平均 AI 机时 \`${dur(history.avgAiMin)}\`（可把调研、草稿、批量改写拆成 \`🤖\` 并行）。`);
      }
    } else {
      lines.push(`- Window: ${history.recordedDays}/${history.windowDays} active days; real median span \`${spanTxt}\`, median human effort \`${volTxt}/day\`, avg \`${history.avgDonePerDay.toFixed(1)}\` completions/day.`);
      if (history.weekdaySplit) {
        const { weekday: wd, weekend: we } = history.weekdaySplit;
        lines.push(`- Weekdays vs Weekends: weekdays (${wd.n}d) \`${clockDay(wd.start)}→${clockDay(wd.end)}\` ${wd.humanMin ? dur(wd.humanMin) : "—"}; weekends (${we.n}d) \`${clockDay(we.start)}→${clockDay(we.end)}\` ${we.humanMin ? dur(we.humanMin) : "—"}.`);
      }
      if (history.avgSegMin > 0) {
        lines.push(`- Focus continuity: avg block \`${dur(history.avgSegMin)}\`, fragmented days \`${history.fragmentedDays}/${history.recordedDays}\`.`);
      }
      if (history.peakWindow) {
        if (history.peakConfidence === "low") {
          lines.push(`- Peak 3h window: \`${hm(history.peakWindow[0])}–${hm(history.peakWindow[1])}\` (low confidence: only ${history.humanTimedDays}/${history.windowDays} days have human timed records—treat as a rough hint only, not a fixed habit).`);
        } else {
          lines.push(`- Peak 3h window: \`${hm(history.peakWindow[0])}–${hm(history.peakWindow[1])}\` (reserve this for deep mainline work).`);
        }
      }
      if (history.goals) {
        const gParts = [];
        if (history.goals.start) gParts.push(`start ≤ ${history.goals.start}`);
        if (history.goals.end) gParts.push(`wrap-up ≤ ${history.goals.end}`);
        if (history.goals.mainFrom && history.goals.mainTo) gParts.push(`mainline ${history.goals.mainFrom}–${history.goals.mainTo}`);
        if (gParts.length) lines.push(`- Rhythm goals: ${gParts.join(" · ")}.`);
      }
      if (history.aiDays > 0) {
        lines.push(`- AI parallelism: avg \`${dur(history.avgAiMin)}\` AI runtime across ${history.aiDays} days (delegate drafts, research, or batch edits as \`🤖\` subtasks).`);
      }
    }
    appendMetaLines(lines, history, zh);
  }

  if (hasEst) {
    const ratioStr = `×${(reviewSummary.ratio || 1).toFixed(2)}`;
    if (zh) {
      lines.push(`- 总体预估准确度（近 ${reviewSummary.days} 天 ${reviewSummary.n} 件）：预计 ${dur(reviewSummary.sumE)} → 实际 ${dur(reviewSummary.sumA)}（整体 \`${ratioStr}\`，低估 ${reviewSummary.over} 件 / 高估 ${reviewSummary.under} 件）。`);
    } else {
      lines.push(`- Estimate accuracy (${reviewSummary.n} tasks over ${reviewSummary.days}d): est ${dur(reviewSummary.sumE)} → actual ${dur(reviewSummary.sumA)} (\`${ratioStr}\`, ${reviewSummary.over} underestimated / ${reviewSummary.under} overestimated).`);
    }
    if (reviewSummary.cats?.length) {
      const catList = reviewSummary.cats.map((c) => `\`${c.cat}\` ×${c.ratio.toFixed(2)} (${c.n})`).join(zh ? "、" : ", ");
      lines.push(zh ? `- 分类偏差倍率：${catList}。` : `- Category multipliers: ${catList}.`);
    }
    if (reviewSummary.worst?.length) {
      const worstList = reviewSummary.worst.map((w) => `${w.label} (${dur(w.est)}→${dur(w.actual)})`).join(zh ? "；" : "; ");
      lines.push(zh ? `- 近期低估最重：${worstList}。` : `- Most underestimated recently: ${worstList}.`);
    }
  } else if (hasHistory) {
    lines.push(zh
      ? "- 估时校准：近期暂无可对比的「预估 vs 实际」样本，请直接给出注明为「临时预算」的保守时长，不要编造历史倍率。"
      : "- Estimate calibration: no comparable estimate-vs-actual samples yet; propose explicit conservative budgets labeled as temporary estimates rather than inventing multipliers.");
    if (history.actualByCat?.length) {
      const medList = history.actualByCat.map((c) => `\`${c.cat}\` ${dur(c.medianMin)} (${c.n})`).join(zh ? "、" : ", ");
      lines.push(zh ? `- 同类任务历史实做中位参考：${medList}。` : `- Historical median actual durations by category: ${medList}.`);
    }
  }

  if (history?.rollovers?.length) {
    const rollStr = history.rollovers.map((r) => `${r.label} (${zh ? `已顺延 ${r.days} 天` : `${r.days}d`})`).join(zh ? "；" : "; ");
    lines.push(zh ? `- 连续顺延未完：${rollStr}。` : `- Multi-day rollovers: ${rollStr}.`);
  }
  return lines;
}

function buildDaySnapshotLines({ targetDateStr, targetLabel, isToday, nowMin, S, E, dayItems, C, autoKeys, zh }) {
  const dayDesc = targetLabel ? `${targetDateStr}（${targetLabel}）` : targetDateStr;
  const lines = [zh ? `## 3. 目标日现状（${dayDesc}）` : `## 3. Target Day Snapshot (${dayDesc})`];

  const winText = S != null && E != null ? clockRange(S, E) : "--:--–--:--";
  const nowText = isToday && nowMin != null ? ` · ${zh ? "当前时刻" : "Now"} \`${clockDay(nowMin)}\`` : "";
  if (C) {
    const remCap = C.overload > 0
      ? (zh ? `已超载 ${dur(C.overload)}` : `overload ${dur(C.overload)}`)
      : C.unplaced > 0
        ? (zh ? `碎片排不下 ${dur(C.unplaced)}` : `${dur(C.unplaced)} unplaced`)
        : (zh ? `余量 ${dur(C.free)}` : `${dur(C.free)} free`);
    lines.push(zh
      ? `- 排程窗口：\`${winText}\`${nowText}；剩余可排 \`${dur(C.available)}\`，固定事件占 \`${dur(C.fixed)}\`，待办需求 \`${dur(C.demand)}\`（${remCap}）。`
      : `- Scheduling window: \`${winText}\`${nowText}; schedulable left \`${dur(C.available)}\`, events left \`${dur(C.fixed)}\`, open demand \`${dur(C.demand)}\` (${remCap}).`);
  } else {
    lines.push(zh ? `- 排程窗口：\`${winText}\`${nowText}。` : `- Scheduling window: \`${winText}\`${nowText}.`);
  }

  const items = Array.isArray(dayItems) ? dayItems : [];
  if (!items.length) {
    lines.push(zh
      ? "- 目标日尚未记录任何事件或待办，请直接帮我起草一份合理安排。"
      : "- No events or tasks logged yet for this day—please draft a realistic schedule from scratch.");
    return lines;
  }

  const events = items.filter((it) => it && it.kind === "event").sort((a, b) => (a.start ?? 0) - (b.start ?? 0));
  if (events.length) {
    lines.push(zh ? "- **固定事件**：" : "- **Fixed events**:");
    for (const ev of events.slice(0, 12)) {
      lines.push(`  - ${clockRange(ev.start, ev.end)} ${ev.label}${ev.state === "done" ? (zh ? "（已结束）" : " (done)") : ""}`);
    }
  }

  const doneHuman = items.filter((it) => isCountedDoneTask(it) && !isAiItem(it, autoKeys));
  if (doneHuman.length) {
    const doneSegs = doneHuman
      .flatMap((it) => resolveTaskWorkSegments(it))
      .filter((s) => Array.isArray(s) && Number.isFinite(s[0]) && Number.isFinite(s[1]) && s[1] > s[0]);
    const segUnion = Math.round(unionMin(doneSegs));
    const doneMin = segUnion > 0
      ? segUnion
      : Math.round(doneHuman.reduce((n, it) => n + Math.max(0, resolveTaskActualMinutes(it) || 0), 0));
    const sampleTitles = doneHuman.slice(0, 5).map((it) => it.label).join(zh ? "、" : ", ");
    const more = doneHuman.length > 5 ? (zh ? ` 等 ${doneHuman.length} 件` : ` (+${doneHuman.length - 5} more)`) : "";
    lines.push(zh
      ? `- **今日已完成（已消耗参考）**：共 ${doneHuman.length} 件${doneMin > 0 ? `（累计实做 ${dur(doneMin)}）` : ""}：${sampleTitles}${more}`
      : `- **Completed today (energy already spent)**: ${doneHuman.length} task(s)${doneMin > 0 ? ` (${dur(doneMin)} logged)` : ""}: ${sampleTitles}${more}`);
  }

  const open = items.filter((it) => isScheduledTask(it) && it.state === "open");
  const humanOpen = open.filter((it) => !isAiItem(it, autoKeys));
  const aiOpen = open.filter((it) => isAiItem(it, autoKeys));
  const doing = humanOpen.filter((it) => it.doing);
  const active = humanOpen.filter((it) => !it.doing && !it.suspended);
  const parked = humanOpen.filter((it) => it.suspended);

  if (doing.length) {
    lines.push(zh ? "- **当前进行中（DOING）**：" : "- **Currently DOING**:");
    for (const tk of doing.slice(0, 8)) lines.push(`  - ${tk.label}${fmtTaskTag(tk, zh)}`);
  }
  if (active.length) {
    lines.push(zh ? "- **未完成待办**：" : "- **Open to-dos**:");
    for (const tk of active.slice(0, 18)) lines.push(`  - ${tk.label}${fmtTaskTag(tk, zh)}`);
  }
  if (parked.length) {
    lines.push(zh ? "- **暂缓/等待中（不主动排入）**：" : "- **Parked / Waiting (exclude unless needed)**:");
    for (const tk of parked.slice(0, 6)) lines.push(`  - ${tk.label}${fmtTaskTag(tk, zh)}`);
  }
  if (aiOpen.length) {
    const activeAi = aiOpen.filter((it) => it.doing).slice(0, 3);
    const restCount = aiOpen.length - activeAi.length;
    lines.push(zh ? "- **AI 并行会话（不占人类专注容量）**：" : "- **AI-parallel sessions (zero human capacity)**:");
    for (const tk of activeAi) {
      const spent = tk.spentToday >= 1 ? (zh ? `（DOING · 已运行 ${dur(tk.spentToday)}）` : ` (DOING · ${dur(tk.spentToday)} elapsed)`) : " (DOING)";
      lines.push(`  - ${tk.label}${spent}`);
    }
    if (restCount > 0) {
      lines.push(zh
        ? `  - 另有 ${restCount} 条待检视 / 未闭环 ${AI_ICON} 会话`
        : `  - Plus ${restCount} pending / awaiting-review ${AI_ICON} session(s)`);
    }
  }
  return lines;
}

function buildRulesLines(zh) {
  if (zh) {
    return [
      "## 4. 请帮我规划今日工作安排（严格遵守）",
      "1. **先扣固定事件与真实作息**：不要把任务塞进已占用的事件时间，按我的真实起止与剩余容量留出 **15–20% 缓冲**，超载的任务明确建议推迟或缩范围。",
      "2. **主线与高产窗对齐**：只保留 **1–3 件 `[#A]` 主线**放进我的高产时段；对于连续顺延的任务，拆成 ≤45m 的可起步第一步。",
      "3. **按历史倍率校准估时**：对照第 2 节的分类倍率或同类实做中位给出更现实的时长（简要标出「原估 → 校准」或注明「临时预算」）。",
      "4. **区分人类专注与 AI 并行**：指出哪些可以挂为缩进 `🤖` 子任务让 AI 并行跑，哪些需要我自己连续整块时间处理。",
      "5. **避免重复贴回 & 规范语法**：对第 3 节里已存在的 `DOING`/待办，直接说明「保留/收束/推迟」建议，不要在代码块里重复新建；**末尾仅把需新增或替换的条目放进可直接复制的螺旋日程代码块**，严格使用以下语法：",
      "```markdown",
      "- TODO [#A] 最关键的主线任务 1h",
      "\t- [ ] 可执行的第一步",
      "- TODO 15:00 需要按点提醒或钉住的待办 30m",
      "- TODO 普通灵活待办 45m",
      "```",
      "",
      "## 5. 我今天的补充情况（按需填写）",
      "- 今天额外一定要完成的事：",
      "- 精力/身体状态或临时约束：",
    ];
  }
  return [
    "## 4. Planning Rules & Output Format",
    "1. **Respect fixed events & real rhythm**: Never overlap fixed events; leave a **15–20% buffer** within my remaining capacity and explicitly defer or trim overflow tasks.",
    "2. **Align mainline with peak hours**: Keep **1–3 `[#A]` mainline tasks** inside my peak window; slice multi-day rollovers into a ≤45m concrete first step.",
    "3. **Calibrate durations by history**: Apply category multipliers or category actual medians from Section 2 (noting `original → calibrated` or labeling temporary budgets).",
    "4. **Separate deep human work from AI delegation**: Call out tasks that can run in parallel as indented `🤖` AI work vs continuous human focus blocks.",
    "5. **Avoid duplicating existing tasks & use strict syntax**: For tasks already open in Section 3, state keep/wrap-up/defer advice in prose rather than duplicating them; **put only new or replacement lines inside the copy-ready Markdown block** at the end:",
    "```markdown",
    "- TODO [#A] Highest-priority mainline task 1h",
    "\t- [ ] Concrete first sub-step",
    "- TODO 15:00 Time-pinned to-do 30m",
    "- TODO Flexible to-do 45m",
    "```",
    "",
    "## 5. Extra Context for Today (optional)",
    "- Must-do items or new deadlines:",
    "- Energy level / constraints:",
  ];
}

/**
 * Format a self-contained bilingual AI daily planning prompt combining recent time-consumption
 * profile, estimate calibration, target-day capacity/tasks, and Nautilus Spiral Markdown rules.
 */
function buildDeckProjectLines(deckProjects, zh) {
  const picks = selectPriorityDeckProjects(deckProjects, [], 5);
  if (!picks.length) return [];
  const lines = [zh ? "- **Agent Deck 活跃项目与目标边界**：" : "- **Active Agent Deck Projects & Goals**:"];
  for (const p of picks) {
    const tags = [p.priority ? `[${p.priority}]` : "", p.pinned ? (zh ? "置顶" : "Pinned") : ""].filter(Boolean).join(" ");
    const parts = [];
    if (p.goals) parts.push(`Goals: ${p.goals.slice(0, 120)}`);
    if (p.nonGoals) parts.push(`Non-Goals: ${p.nonGoals.slice(0, 100)}`);
    if (!p.goals && !p.nonGoals && p.ruleSummary) parts.push(`Scope: ${p.ruleSummary.slice(0, 120)}`);
    lines.push(`  - ${tags ? `${tags} ` : ""}**${p.name}**${parts.length ? ` — ${parts.join(" · ")}` : ""}`);
  }
  return lines;
}

export function formatAiPlanningPrompt({
  targetDateStr = "",
  targetLabel = "",
  isToday = true,
  nowMin = null,
  S = null,
  E = null,
  cfg = DEFAULTS,
  dayItems = [],
  C = null,
  autoKeys = null,
  history = null,
  reviewSummary = null,
  deckProjects = [],
  zh = isZh(),
} = {}) {
  const title = zh
    ? `请作为我的务实日程规划助手，根据下面来自 Obsidian **Nautilus Spiral（螺旋日程）** 的真实时间消费数据，帮我合理安排 **${targetDateStr || "今天"}** 的工作计划：`
    : `Act as a realistic daily work planner. Using my real time-consumption history from Obsidian **Nautilus Spiral**, help me plan **${targetDateStr || "today"}**:`;

  const projLines = buildDeckProjectLines(deckProjects, zh);
  return [
    title,
    "",
    ...buildLegendLines(cfg, zh),
    "",
    ...buildHistoryLines(history, reviewSummary, zh),
    ...(projLines.length ? ["", ...projLines] : []),
    "",
    ...buildDaySnapshotLines({ targetDateStr, targetLabel, isToday, nowMin, S, E, dayItems, C, autoKeys, zh }),
    "",
    ...buildRulesLines(zh),
  ].join("\n");
}

/**
 * Return the canonical `SKILL.md` content for the `nautilus-spiral-planner` local agent skill.
 */
export function buildAiPlannerSkillMarkdown() {
  return [
    "---",
    "name: nautilus-spiral-planner",
    "description: Read Obsidian Nautilus Spiral daily notes and plugin JSON caches (`overview-cache.json`, `overview-meta.json`, `data.json`, `game-log.json`) or query the live plugin API to interpret historical time consumption and produce realistic daily work plans in Nautilus Spiral Markdown syntax.",
    "---",
    "",
    "# Nautilus Spiral Planner Skill",
    "",
    "## 1. Fast Path (Preferred When Obsidian CLI Is Available)",
    "When Obsidian is running and the `obsidian` CLI is available, prefer fetching the plugin's pre-computed, UI-identical planning context instead of scanning 400 days of JSON manually:",
    "- Today (`offset: 0`):",
    "  `obsidian vault=<vaultName> eval code=\"JSON.stringify(await app.plugins.plugins['nautilus-spiral']?.getAiPlanningContext?.({ offset: 0 }))\"`",
    "- Tomorrow (`offset: 1`, automatically hydrates external calendar events):",
    "  `obsidian vault=<vaultName> eval code=\"JSON.stringify(await app.plugins.plugins['nautilus-spiral']?.getAiPlanningContext?.({ offset: 1 }))\"`",
    "",
    "The returned object contains `{ generatedAt, timezone, targetDate, targetLabel, isToday, now, window, capacity, hasNote, coverage, history, reviewSummary, prompt }` (`coverage` reports `{ windowDays, recordedDays, humanTimedDays }`). You can answer directly from `history`, `capacity`, and `prompt`, and read only the target day's Markdown note if extra line-level context is needed.",
    "- **Fallback triggers**: If `obsidian eval` returns a non-zero exit code (e.g. exit `134` in sandboxed environments where Electron IPC is blocked), empty stdout / `undefined`, invalid JSON, or a mismatched `targetDate`, immediately fall back to Section 2 offline direct-file reading without retrying or erroring.",
    "- **Read-only side-effect boundary**: `getAiPlanningContext` only populates in-memory calendar/overview caches when missing and **never** creates or modifies daily notes or `data.json`.",
    "",
    "## 2. Offline / Direct File Fallback (Plugin JSONs Are READ-ONLY)",
    "Inside the user's Obsidian vault (`<vault>`):",
    "- **Plugin config & caches**: `<vault>/<configDir>/plugins/nautilus-spiral/` (usually `.obsidian/plugins/nautilus-spiral/`):",
    "  - `data.json` (**READ-ONLY**, never modify):",
    "    - `config.folder` (daily note folder), `config.format` (Moment date format, e.g. `YYYY-MM-DD` or `YYYY_MM_DD`), `config.dayStart`, `config.dayEnd` (**in hours** — `dayEnd = 32` is valid and means `+1 08:00` next morning), `config.dayCutoff` (hour `0..23`), `config.defaultDur`, `config.splitTasks`",
    "    - `state.workLog` (`workLog[dayKey][taskKey] = [[startMin, endMin | null], ...]` in **minutes from 00:00**; `null` means an active/unclosed timer—never subtract `null` or assume uninterrupted focus since `startMin`), `state.pinnedTasks`",
    "  - `overview-cache.json` (`v: 3`, caches **past** days only, up to 400 days — **today is never cached**, and entries may lag behind recent note edits; `mtime` is **epoch milliseconds**, and `line` across `segs`/`pts`/`open`/`est` is **0-based**, so add `1` for human line numbers; always check latest date, `has`, and `mtime`):",
    "    - `entries[\"YYYY-MM-DD\"].summary`:",
    "      - `segs`: `[{ a, b, k, l, line }]` — `a`/`b` are **minutes from 00:00** (`>= 1440` occurs before `dayCutoff` or in explicit cross-midnight ranges such as `22:00-01:30`); `k` in `main | plan | unplan | event | game | ai` (**guard**: older cache rows under `unplan` may still carry `🤖` in `l`—exclude `l` containing `🤖` when summing human focus)",
    "      - `pts`: `[{ t, k, l, line, hasSeg, isAi? }]` — completion timestamps in minutes (`k`: `mainDone | done`)",
    "      - `ai`: `[[a, b]]` — deduplicated AI wall-clock spans (do **not** sum `summary.ai`, `segs[k=ai]`, and inline `- ⏱` spans together); `aiSessions`: raw logged session/segment counter (check for outlier values before interpreting)",
    "      - `mainTotal`, `mainDone`, `main`: mainline items; `open`: unfinished items `{ l, line, p?, est? }`",
    "      - `est`: `[{ l, est, act, line }]` — comparable estimate vs actual minutes for completed human tasks (may be `[]`)",
    "  - `overview-meta.json` (`v: 1`):",
    "    - `ratings[YYYY-MM-DD]` (`1..5`), `notes[YYYY-MM-DD]`, `phases`, `ctx` (special context spans), `exps` (rhythm experiments), `goals` (`start`, `end`, `mainFrom`, `mainTo`) (any field may be empty)",
    "  - `game-log.json` (`v: 2`, optional): `days[dayKey] = [[startMin, endMin, name]]`",
    "- **Daily notes**: `<vault>/<config.folder>/<formatted-date>.md`",
    "",
    "## 3. Journal Markdown Semantics",
    "- **Human keywords**: `TODO`/`LATER`/`[ ]` (open), `DOING`/`[/]` (active), `PAUSED` (paused, still occupies schedule), `WAITING`/`SUSPENDED` (parked, zero capacity), `DONE`/`[x]` (done), `CANCELLED`/`FAILED`/`[-]` (dropped). Note: `TODO` is case-insensitive.",
    "- **Agent Deck workflow states**: `TOREVIEW` (awaiting human review), `NEEDOK` (awaiting human permission), `QUEUED`, `HITLIMIT`, `ERRORED`, `DELEGATED` — non-consuming for human focus capacity, though `TOREVIEW` / `NEEDOK` may warrant a short human review slot.",
    "- **Fixed events**: `- 09:30-10:00 Standup` (immovable).",
    "- **Time-pinned / scheduled to-dos**: `- TODO 15:00 Reply to client 20m` or `- TODO 15:00-15:30 Task`.",
    "- **Mainline**: `[#A]` (top 1–3 priorities; `[#B]`/`[#C]` are secondary).",
    "- **Actual spans**: `- ⏱ HH:MM–HH:MM · 共 Xm` / `total Xm` indented beneath a task. When paused/interrupted, wall-clock span can exceed active sum (`共 Xm` / `total Xm`)—use active `共 Xm` for effort duration and the interval union of spans for clock coverage, never double-counting; if a human line carries AI token tags or an indented `🤖` child, do not fold `🤖` machine time into human focus minutes.",
    "- **AI parallel items**: lines containing `🤖` are AI-assisted/delegated work; do **not** add human estimates or manual `- ⏱` blocks to pure `🤖` entries.",
    "- **Day cutoff & overnight**: times earlier than `dayCutoff` (or explicit cross-midnight ranges ending after 24:00) belong to that journal day (`a >= 1440` or `b > 1440` in `overview-cache.json`).",
    "",
    "## 4. Planning Workflow & Guardrails",
    "1. Try the **Fast Path** (`getAiPlanningContext`) first; fall back to `data.json` + `overview-cache.json` + `overview-meta.json` when offline, always checking cache freshness (`latest date`, `has`, `mtime`) and reading today's (plus missing/stale recent) daily notes directly.",
    "2. Distinguish all-record `first`/`last` bounds (which include AI/events/points) from **human-only** segment bounds; never infer sleep schedule directly from `first`/`last`.",
    "3. Find the busiest 3-hour human window from `segs` (`k` in `main/plan/unplan`, excluding any `l` containing `🤖`). If fewer than 5 days in the window have human timed records (`humanTimedDays < 5`, `peakConfidence === \"low\"`), downgrade the peak 3-hour window to a low-confidence reference rather than treating a single long day as an established habit.",
    "4. Compute estimate calibration (`sum(act) / sum(est)`) from `est`; if `est` is empty, report insufficient calibration samples and use historical category actual medians (from `segs`) or explicit **temporary budgets**.",
    "5. Identify recurring `open` tasks across recent days after stripping carry-over suffixes (`← YYYY-MM-DD`) and status prefixes; mark semantic/reworded matches as candidates rather than exact repeats.",
    "6. Propose a realistic schedule:",
    "   - Keep fixed events untouched and reserve a **15–20% capacity buffer**. When computing capacity offline without the Fast Path, merge overlapping fixed events via **interval union** before subtracting from `[max(now, dayStart), dayEnd]`, and count `PAUSED` tasks as still occupying schedulable demand (while `WAITING`/`SUSPENDED` and pure `🤖` entries consume zero human capacity).",
    "   - Place **1–3 `[#A]` mainlines** inside the peak window; split chronic rollovers into a `<= 45m` first step.",
    "   - Account for tasks already completed today (energy already spent) and active `meta.ctx` / `meta.exps` / recent notes.",
    "   - Separate existing open-task advice (keep / wrap up / defer) from new items so pasting the Markdown block into today's note never duplicates capacity.",
    "7. **Never** edit `data.json`, **never** rewrite past `- ⏱` records, and ask the user before modifying a daily note.",
    "",
  ].join("\n");
}
