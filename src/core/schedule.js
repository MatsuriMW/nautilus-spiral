import { getHooks } from "./hooks.js";
import { t } from "../i18n/index.js";
import { isScheduledTask } from "./journal.js";
import {
  formatDoneTaskTime,
  hasRecordedTaskWork,
  isActiveDoingTask,
  isAutoKey,
  isAutoTask,
  isOwnDoingTask,
  isUntimedDoneTask,
  resolveDoneTaskActualMinutes,
  resolveEffectiveClock,
  resolveTaskActualMinutes,
  resolveTaskOwner,
  resolveTaskSpentMinutes,
  resolveTaskWorkSegments,
  useClockTotal,
} from "./task-semantics.js";
import { dur, normalizePersistedSeg, signed, subtract, unionMin, unionSegs, workKey } from "./time.js";

export {
  formatDoneTaskTime,
  hasRecordedTaskWork,
  isActiveDoingTask,
  isAutoKey,
  isAutoTask,
  isOwnDoingTask,
  isUntimedDoneTask,
  resolveDoneTaskActualMinutes,
  resolveEffectiveClock,
  resolveTaskActualMinutes,
  resolveTaskOwner,
  resolveTaskSpentMinutes,
  resolveTaskWorkSegments,
  useClockTotal,
};

export function applyWork(items, cfg, dayKey, now, dayRel, bounds = {}) {
  const log = cfg.workLog || {};
  const today = log[dayKey] || {};
  const E = bounds.end ?? cfg.dayEnd * 60;
  const sum = (segs) => segs.reduce((n, [a, b]) => n + b - a, 0);
  const close = (segs, est) => segs
    .map((seg) => normalizePersistedSeg(seg, cfg))
    .map(([a, b]) => [a, b ?? (dayRel === 0 ? now : Math.min(E, a + est))])
    .filter(([a, b]) => b > a);
  const seen = new Set();
  for (const tk of items) {
    if (tk.kind === "event") {
      if (tk.clock) {
        tk.worked = tk.clock.segs.map(([a, b]) => [a, b]);
        tk.spentToday = tk.clock.total != null ? tk.clock.total : sum(tk.worked);
        tk._humanSegs = tk.clock.humanSegs || (tk.clock.isAgent ? [] : tk.worked);
        tk._aiSegs = tk.clock.aiSegs || (tk.clock.isAgent ? tk.worked : []);
        tk._humanMin = tk.clock.humanMin != null ? tk.clock.humanMin : (tk.clock.isAgent ? 0 : tk.spentToday);
        tk._aiMin = tk.clock.aiMin != null ? tk.clock.aiMin : (tk.clock.isAgent ? tk.spentToday : 0);
        tk._aiTok = tk.clock.tok || 0;
      } else {
        tk._humanSegs = []; tk._aiSegs = []; tk._humanMin = 0; tk._aiMin = 0; tk._aiTok = 0;
      }
      continue;
    }
    if (tk.kind !== "task" || tk.substep) continue;
    const k = workKey(tk.label);
    seen.add(k);
    const wlSegs = close(today[k] || [], tk.dur);
    tk._workLogSegs = wlSegs;
    let segs = wlSegs;
    if (!segs.length && tk.startedAt != null && tk.state === "open") segs = close([[tk.startedAt, null]], tk.dur);
    const noted = resolveEffectiveClock(tk, wlSegs);
    if (noted && noted.segs.length) segs = noted.segs.map(([a, b]) => [a, b]);
    if (tk.aiSpan) segs = [tk.aiSpan];
    tk.worked = segs;
    tk.spentToday = tk.aiSpan ? sum(segs) : noted && noted.total != null ? noted.total : sum(segs);
    if (tk.auto || tk.aiSpan) {
      tk._humanSegs = [];
      tk._humanMin = 0;
      tk._aiSegs = segs;
      tk._aiMin = tk.spentToday;
      tk._aiTok = tk.clock?.tok || 0;
    } else if (noted) {
      const nHuman = noted.humanSegs || (noted.isAgent ? [] : noted.segs);
      const nAi = noted.aiSegs || (noted.isAgent ? noted.segs : []);
      tk._humanSegs = wlSegs.length ? unionSegs([...wlSegs, ...nHuman]) : nHuman;
      tk._humanMin = wlSegs.length
        ? Math.round(sum(tk._humanSegs))
        : (noted.humanMin != null ? noted.humanMin : (!noted.isAgent ? (noted.total ?? Math.round(sum(nHuman))) : 0));
      tk._aiSegs = nAi;
      tk._aiMin = noted.aiMin != null ? noted.aiMin : (noted.isAgent ? (noted.total ?? Math.round(sum(nAi))) : 0);
      tk._aiTok = noted.tok || 0;
    } else {
      tk._humanSegs = segs;
      tk._humanMin = tk.spentToday;
      tk._aiSegs = [];
      tk._aiMin = 0;
      tk._aiTok = 0;
    }
    tk.spentBefore = 0;
    for (const d in log) if (d < dayKey && log[d][k]) tk.spentBefore += sum(log[d][k].filter(([, b]) => b != null));
  }
  for (let idx = 0; idx < items.length; idx++) {
    const p = items[idx];
    if (!((p.kind === "task" && !p.auto && !p.container) || p.kind === "event")) continue;
    const childWork = [];
    let anyChildDoing = false;
    for (let j = idx + 1; j < items.length && items[j].indent > p.indent; j++) {
      const ch = items[j];
      if (ch.kind !== "task" || !ch.auto) continue;
      if (ch.doing && ch.state === "open") anyChildDoing = true;
      const cSegs = (ch.worked && ch.worked.length) ? ch.worked : (ch.clock?.segs || []);
      const cMin = ch.spentToday > 0 ? ch.spentToday : (ch.clock?.total != null ? ch.clock.total : sum(cSegs));
      const cTok = ch._aiTok || ch.clock?.tok || 0;
      if (cSegs.length || cMin > 0) childWork.push({ item: ch, segs: cSegs, min: cMin, tok: cTok });
    }
    if (!childWork.length) continue;
    p._hasChildAiWork = true;
    p._childAiDoing = anyChildDoing;
    const childSegs = unionSegs(childWork.flatMap((c) => c.segs));
    let childOverlap = false;
    outer: for (let a = 0; a < childWork.length; a++) {
      for (let b = a + 1; b < childWork.length; b++) {
        for (const [s1, e1] of childWork[a].segs) {
          for (const [s2, e2] of childWork[b].segs) {
            if (Math.min(e1, e2) > Math.max(s1, s2)) { childOverlap = true; break outer; }
          }
        }
      }
    }
    const childMinutes = !childOverlap && childWork.every((c) => c.min > 0)
      ? childWork.reduce((acc, c) => acc + c.min, 0)
      : unionMin(childSegs);
    const childTokens = childWork.reduce((acc, c) => acc + (c.tok || 0), 0);
    const ownAiOverlap = (p._aiSegs || []).some(([s1, e1]) => childSegs.some(([s2, e2]) => Math.min(e1, e2) > Math.max(s1, s2)));
    p._aiSegs = unionSegs([...(p._aiSegs || []), ...childSegs]);
    p._aiMin = !ownAiOverlap ? (p._aiMin || 0) + Math.round(childMinutes) : Math.round(sum(p._aiSegs));
    p._aiTok = (p._aiTok || 0) + childTokens;
    const ownSegs = p.worked || [];
    const ownMin = p.spentToday || 0;
    const ownOverlapsChild = ownSegs.some(([s1, e1]) => childSegs.some(([s2, e2]) => Math.min(e1, e2) > Math.max(s1, s2)));
    p.worked = unionSegs([...ownSegs, ...childSegs]);
    p.spentToday = !ownOverlapsChild ? ownMin + childMinutes : unionMin(p.worked);
  }
  return Object.entries(today).filter(([k]) => !seen.has(k)).map(([k, segs]) => ({ label: k, line: 0, segs: close(segs, 30) })).filter((o) => o.segs.length);
}

export function fill(free, need, min, segs) {
  if (min === Infinity) {
    for (let i = 0; i < free.length && need > 0; i++) {
      const [a, b] = free[i];
      if (b - a < need) continue;
      segs.push([a, a + need]);
      if (a + need >= b) free.splice(i, 1);
      else free[i] = [a + need, b];
      return 0;
    }
    return need;
  }
  for (let i = 0; i < free.length && need > 0;) {
    const [a, b] = free[i];
    let take = Math.min(need, b - a);
    let stopAfter = false;
    if (min > 0 && take < need) {
      if (take < min) { i++; continue; }
      if (need - take < min) {
        if (need - min >= min && free.some((iv, j) => j > i && iv[1] - iv[0] >= min)) {
          take = need - min;
        } else if (need - min < min && free.some((iv, j) => j > i && iv[1] - iv[0] >= need)) {
          i++;
          continue;
        } else {
          stopAfter = true;
        }
      }
    }
    segs.push([a, a + take]);
    need -= take;
    if (a + take >= b) free.splice(i, 1);
    else { free[i] = [a + take, b]; i++; }
    if (stopAfter) break;
  }
  return need;
}

export function fillAfter(free, startAfter, need, min, segs) {
  if (startAfter == null) return fill(free, need, min, segs);
  const before = [], after = [];
  for (const [a, b] of free) {
    if (b <= startAfter) before.push([a, b]);
    else if (a >= startAfter) after.push([a, b]);
    else {
      if (startAfter > a) before.push([a, startAfter]);
      if (b > startAfter) after.push([startAfter, b]);
    }
  }
  const rem = fill(after, need, min, segs);
  const combined = [...before, ...after].sort((u, v) => u[0] - v[0]);
  const merged = [];
  for (const iv of combined) {
    if (iv[1] <= iv[0]) continue;
    const last = merged[merged.length - 1];
    if (last && Math.abs(last[1] - iv[0]) < 1e-6) last[1] = iv[1];
    else merged.push(iv);
  }
  free.splice(0, free.length, ...merged);
  return rem;
}

export function schedule(items, cfg, now, dayRel, bounds = {}) {
  const S = bounds.start ?? cfg.dayStart * 60, E = bounds.end ?? cfg.dayEnd * 60;
  const from = dayRel === 0 ? Math.min(Math.max(now, S), E) : dayRel < 0 ? E : S;
  const events = items.filter((i) => i.kind === "event");
  const busy = events.map((e) => [Math.max(e.start, from), Math.min(e.end, E)]).filter(([a, b]) => b > a);
  const free = subtract([[from, E]], busy);
  const available = free.reduce((s, [a, b]) => s + b - a, 0);

  const open = items.filter((i) => isScheduledTask(i) && i.state === "open" && !i.suspended);
  for (const tk of open) tk.startAfter = null;
  if (cfg.respectEventOrder === true) {
    let lastEventEnd = null;
    for (const it of items.filter((i) => i.line != null && i.line >= 0).sort((a, b) => a.line - b.line)) {
      if (it.kind === "event") {
        lastEventEnd = lastEventEnd == null ? it.end : Math.max(lastEventEnd, it.end);
      } else if (isScheduledTask(it) && it.state === "open" && !it.doing && !it.suspended && lastEventEnd != null) {
        it.startAfter = lastEventEnd;
      }
    }
  }
  const isNestedAuto = (tk) => Boolean(tk.auto && tk.indent > 0);
  const queue = [
    ...open.filter((tk) => tk.doing && !isNestedAuto(tk)),
    ...open.filter((tk) => tk.doing && isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && tk.main && !isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && !tk.main && !isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && isNestedAuto(tk)),
  ];
  let demand = 0;
  for (const tk of queue) {
    tk.segments = [];
    let need = tk.dur;
    if (tk.worked) {
      for (const [a, b] of tk.worked) if (b > a) tk.segments.push([a, b]);
      const spent = resolveTaskSpentMinutes(tk);
      if (tk.progress == null && spent > 0) need = Math.max(5, tk.dur - spent);
    } else if (tk.aiSpan && tk.aiSpan[1] > tk.aiSpan[0]) {
      tk.segments.push([tk.aiSpan[0], tk.aiSpan[1]]);
      if (tk.progress == null) need = Math.max(5, tk.dur - (tk.aiSpan[1] - tk.aiSpan[0]));
    } else if (tk.startedAt != null && dayRel === 0 && tk.startedAt < now) {
      tk.segments.push([tk.startedAt, now]);
      if (tk.progress == null) need = Math.max(5, tk.dur - (now - tk.startedAt));
    }
    if (tk.progress != null) {
      need = tk.dur * (1 - tk.progress);
      if (tk.derivedProgress != null) need = Math.max(Math.min(5, tk.dur), need);
    }
    if (tk.auto && !tk.explicitDur && tk.progress == null) {
      need = 0;
    }
    tk.workedN = tk.segments.length;
    tk.remaining = need;
  }
  const doing = queue.filter((tk) => tk.doing);
  const parallel = cfg.parallelDoing !== false && doing.length > 1;
  if (parallel) {
    const span = Math.max(...doing.map((tk) => tk.remaining));
    const win = [];
    fill(free, span, 0, win);
    demand += span;
    doing.forEach((tk, lane) => {
      tk.lane = lane;
      let need = tk.remaining;
      for (const [a, b] of win) {
        if (need <= 0) break;
        const take = Math.min(need, b - a);
        tk.segments.push([a, a + take]);
        need -= take;
      }
      tk.overflow = need;
    });
  }
  for (const tk of queue) {
    if (parallel && tk.doing) continue;
    demand += tk.remaining;
    const chunkMin = tk.doing ? 0 : (cfg.splitTasks === false ? Infinity : (cfg.minChunk ?? 0));
    tk.overflow = fillAfter(free, (!tk.doing && cfg.respectEventOrder === true) ? tk.startAfter : null, tk.remaining, chunkMin, tk.segments);
  }
  const eventLeft = unionSegs(busy).reduce((s, [a, b]) => s + b - a, 0);
  const unplaced = (parallel ? Math.max(...doing.map((tk) => tk.overflow)) : 0) + queue.filter((tk) => !(parallel && tk.doing)).reduce((n, tk) => n + tk.overflow, 0);
  const suspended = items.filter((i) => isScheduledTask(i) && i.state === "open" && i.suspended);
  for (const tk of suspended) {
    if (tk.auto && !tk.explicitDur && tk.progress == null) {
      tk.remaining = 0;
      continue;
    }
    tk.remaining = tk.progress != null ? tk.dur * (1 - tk.progress) : Math.max(5, tk.dur - resolveTaskSpentMinutes(tk));
    if (tk.derivedProgress != null) tk.remaining = Math.max(Math.min(5, tk.dur), tk.remaining);
  }
  return { from, available, demand, overflow: Math.max(0, demand - available), unplaced, free: free.map(([a, b]) => [a, b]), eventLeft, queue, suspended };
}

export function capacity(items, plan, cfg, now, dayRel, bounds = {}) {
  const S = bounds.start ?? cfg.dayStart * 60, E = bounds.end ?? cfg.dayEnd * 60;
  const events = items.filter((i) => i.kind === "event");
  const totalFixed = unionSegs(events.map((e) => [Math.max(e.start, S), Math.min(e.end, E)]).filter(([a, b]) => b > a)).reduce((n, [a, b]) => n + b - a, 0);
  const totalAvailable = Math.max(0, E - S - totalFixed);
  const available = plan.available, demand = plan.demand;
  const overload = Math.max(0, demand - available), free = Math.max(0, available - demand);
  const unplaced = Math.round(plan.unplaced || 0);
  const whole = totalAvailable > 0 ? totalAvailable : available;
  const left = Math.min(100, free > 0 ? Math.max(1, whole > 0 ? Math.round(free / whole * 100) : 0) : 0);
  const status = overload > 0 ? { key: "overload", label: t("review.overload"), value: overload }
    : unplaced > 0 ? { key: "fragmented", label: t("review.no_gap_fits"), value: unplaced }
    : { key: "remaining", label: t("review.spare"), value: free };
  const tone = overload > 0 || unplaced > 0 ? "warning" : free > 0 ? "positive" : "neutral";
  const burning = dayRel === 0 && now >= S && now < E ? (events.some((e) => e.state !== "done" && now >= e.start && now < e.end) ? "events" : "available") : null;
  return { available, totalAvailable, fixed: plan.eventLeft, totalFixed, demand, overload, free, unplaced, left, status, tone, burning };
}

export const capSummary = (c) => t("review.planned_free_tpl", {
  v0: dur(c.demand),
  v1: c.status.label,
  v2: dur(c.status.value),
  v3: c.left,
});

export function pastGaps(S, E, upto, occupied) {
  const end = Math.min(E, upto);
  if (!(end > S)) return [];
  return subtract([[S, end]], unionSegs(occupied.map(([a, b]) => [Math.max(a, S), Math.min(b, end)]).filter(([a, b]) => b > a)));
}

export function formatTaskDur(tk, autoKeys = null) {
  if (!tk) return "";
  const spent = resolveTaskSpentMinutes(tk);
  if (isAutoTask(tk, autoKeys) && tk.state === "open" && !tk.explicitDur && tk.progress == null) {
    return spent >= 1 ? t("review.done_tpl", { v0: dur(Math.max(1, Math.round(spent))) }) : "";
  }
  const pct = tk.progress != null ? Math.round(tk.progress * 100) : spent >= 1 ? Math.min(99, Math.round(spent / (spent + tk.remaining) * 100)) : null;
  return pct == null ? dur(tk.dur) : t("review.left_tpl", { v0: pct, v1: dur(tk.remaining) });
}

export function formatTaskTip(tk, autoKeys = null) {
  if (!tk || (isAutoTask(tk, autoKeys) && !tk.explicitDur && tk.progress == null)) return "";
  const spent = resolveTaskSpentMinutes(tk);
  const pct = tk.progress != null ? Math.round(tk.progress * 100) : spent >= 1 ? Math.min(99, Math.round(spent / (spent + tk.remaining) * 100)) : null;
  const subPart = tk.substeps?.total > 0 ? t("review.substeps_tpl", { v0: tk.substeps.done, v1: tk.substeps.total }) : "";
  if (pct == null) return subPart;
  const beforePart = tk.spentBefore >= 1 ? t("review.estimate_before_sub", { v0: dur(tk.spentBefore) }) : "";
  const donePart = spent >= 1 ? t("review.estimate_done_sub", { v0: dur(spent), v1: dur(tk.spentToday), v2: beforePart }) : "";
  const progPart = tk.progress != null ? t("review.estimate_prog_sub", { v0: pct }) : "";
  const base = t("review.estimate_tpl", { v0: dur(tk.dur), v1: donePart, v2: progPart });
  return subPart ? `${base}\n${subPart}` : base;
}

export function dayReview(items, cfg, { live = false, auto = new Set() } = {}) {
  const isRev = (item) => getHooks().extraReviewParser?.(item) || false;
  const rows = [];
  for (const tk of items) {
    if (tk.kind === "event") {
      if (!tk.clock && !tk._hasChildAiWork) continue;
      const planned = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
      const actual = resolveTaskActualMinutes(tk, { includeBefore: false, floor: true });
      if (!(actual > 0)) continue;
      const done = tk.state === "done" || !live;
      const state = done ? "compared" : tk._childAiDoing ? "live" : "paused";
      rows.push({ item: tk, label: tk.label, done, state, plannedMinutes: planned, actualMinutes: actual, varianceMinutes: state === "compared" ? actual - planned : null });
      continue;
    }
    if (!isScheduledTask(tk) || isRev(tk)) continue;
    if (tk.game && !(tk.est > 0)) continue;
    if (isAutoTask(tk, auto)) continue;
    const done = tk.state === "done";
    const noPlan = done && !(tk.est > 0) && tk.explicitDur === true && !tk.actual;
    const planned = noPlan ? null : done ? (tk.est > 0 ? tk.est : cfg.defaultDur) : tk.dur;
    const actual = done
      ? resolveDoneTaskActualMinutes(tk, auto, { includeBefore: false, floor: true })
      : resolveTaskActualMinutes(tk, { includeBefore: false, floor: true });
    const state = done ? (actual > 0 ? (planned == null ? "no-estimate" : "compared") : "not-tracked")
      : live && (tk.doing || tk._childAiDoing) && actual > 0 ? "live" : actual > 0 ? "paused" : "not-started";
    rows.push({ item: tk, label: tk.label, done, state, plannedMinutes: planned, actualMinutes: actual, varianceMinutes: state === "compared" ? actual - planned : null });
  }
  const compared = rows.filter((r) => r.state === "compared");
  const plannedMinutes = compared.reduce((n, r) => n + r.plannedMinutes, 0), actualMinutes = compared.reduce((n, r) => n + r.actualMinutes, 0);
  return { rows, summary: { totalCount: rows.length, completedCount: rows.filter((r) => r.done).length, comparedCount: compared.length, plannedMinutes, actualMinutes, varianceMinutes: actualMinutes - plannedMinutes } };
}

export const reviewLine = (s) => t("review.done_compared_estimated_actual_off_tpl", {
  v0: s.completedCount,
  v1: s.totalCount,
  v2: s.comparedCount,
  v3: dur(s.plannedMinutes),
  v4: dur(s.actualMinutes),
  v5: signed(s.varianceMinutes),
});

/**
 * Clip playback snapshots (`_fullWorked` / `_fullSegs`) to simulation minute `upto`.
 */
export function clipWorkedToMinute(items, orphans, upto) {
  for (const tk of items || []) if (tk._fullWorked) {
    tk.worked = tk._fullWorked.map(([a, b]) => [a, Math.min(b, upto)]).filter(([a, b]) => b > a);
    tk.spentToday = tk.worked.reduce((k, [a, b]) => k + b - a, 0);
  }
  for (const o of orphans || []) if (o._fullSegs) {
    o.segs = o._fullSegs.map(([a, b]) => [a, Math.min(b, upto)]).filter(([a, b]) => b > a);
  }
}
