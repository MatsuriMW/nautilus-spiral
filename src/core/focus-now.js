import { t } from "../i18n/index.js";
import { fmtTok } from "./ai-core.js";
import { DECK_STATE_STATUS } from "./constants.js";
import { pomoSplit } from "./pomodoro.js";
import { fmtLine, fmtPoly, partitionStackedRuns, smoothProfile25d } from "./projection-25d.js";
import { displayWidth, truncText } from "./spiral-math.js";
import { formatTaskDur, isAutoTask } from "./schedule.js";
import { isUnworkedFutureSeg, resolveToneClass } from "./spiral-scene.js";
import { clock, clockDay, clockRange, dur, unionMin, workKey } from "./time.js";

export const FOCUS_BEFORE_MIN = 15;
export const FOCUS_AFTER_MIN = 45;
export const FOCUS_SPAN_MIN = FOCUS_BEFORE_MIN + FOCUS_AFTER_MIN;
export const FOCUS_LEFT_X = 16;
export const FOCUS_RIGHT_X = 304;
export const FOCUS_VIEWBOX_W = 320;
export const FOCUS_2D_TRACK_Y = 84;
export const FOCUS_2D_HALF_H = 10;
export const FOCUS_25D_FRONT_Y = 108;
export const FOCUS_25D_DEPTH_X = 7;
export const FOCUS_25D_DEPTH_Y = -10;
export const FOCUS_25D_MAX_Z = 42;

/**
 * Create a stable focus target descriptor for matching an item across re-renders.
 */
export function makeFocusTarget(item, dayKey = "") {
  if (!item || (item.kind !== "task" && item.kind !== "event" && !item.continuationSid)) return null;
  return {
    dayKey: String(dayKey || ""),
    kind: item.continuationSid ? "continuation" : item.kind,
    key: workKey(item.label),
    line: item.line ?? null,
    start: Number.isFinite(item.start) ? item.start : null,
    end: Number.isFinite(item.end) ? item.end : null,
    label: item.label || "",
    ...(item.continuationSid ? { continuationSid: item.continuationSid } : {}),
  };
}

/**
 * Check whether `target` currently points to `item` on `dayKey`.
 */
export function isSameFocusTarget(target, item, dayKey = "") {
  if (!target || !item) return false;
  if (target.dayKey && dayKey && target.dayKey !== dayKey) return false;
  if (target.kind === "continuation") {
    if (!item.continuationSid) return false;
    if (target.continuationSid && item.continuationSid === target.continuationSid) return true;
    return workKey(item.label) === target.key;
  }
  if (target.kind !== item.kind) return false;
  const itemKey = workKey(item.label);
  if (target.key !== itemKey) return false;
  if (target.line != null && item.line != null && target.line !== item.line) return false;
  if (target.kind === "event" && target.start != null && item.start != null && Math.abs(target.start - item.start) > 1) return false;
  return true;
}

/**
 * Resolve the live parsed item object corresponding to `target`.
 */
export function matchFocusTargetItem(target, items = [], orphans = []) {
  if (!target) return null;
  if (target.kind === "continuation") {
    const conts = Array.isArray(orphans) ? orphans.filter((o) => o && o.continuationSid) : [];
    if (!conts.length) return null;
    const key = target.key || workKey(target.label);
    return (
      (target.continuationSid && conts.find((o) => o.continuationSid === target.continuationSid))
      || conts.find((o) => target.line != null && o.line === target.line && workKey(o.label) === key)
      || conts.find((o) => workKey(o.label) === key)
      || null
    );
  }
  if (!Array.isArray(items) || !items.length) return null;
  const key = target.key || workKey(target.label);
  const sameKind = items.filter((it) => it && it.kind === target.kind);
  return (
    sameKind.find((it) => target.line != null && it.line === target.line && workKey(it.label) === key)
    || sameKind.find((it) => workKey(it.label) === key && (target.start == null || it.start == null || Math.abs(it.start - target.start) <= 1))
    || sameKind.find((it) => target.line != null && it.line === target.line)
    || null
  );
}

/**
 * Return true when an item carries focusable time geometry (open task, event, timed done task, or continuation).
 */
export function canFocusItem(item) {
  if (!item) return false;
  if (item.continuationSid) return Boolean(item.segs?.length);
  if (item.kind === "event") return Number.isFinite(item.start) && Number.isFinite(item.end) && item.end > item.start;
  if (item.kind !== "task") return false;
  if (item.state !== "done") return true;
  return Boolean(
    item.actual
    || item.worked?.length
    || item.segments?.length
    || item._fullSegments?.length
    || item.clock?.segs?.length
  );
}

function pickAxisTickSteps(winSpan) {
  if (winSpan <= 35) return { major: 5, minor: 1 };
  if (winSpan <= 75) return { major: 15, minor: 5 };
  if (winSpan <= 150) return { major: 30, minor: 10 };
  if (winSpan <= 320) return { major: 60, minor: 15 };
  return { major: 120, minor: 30 };
}

function collectDirectChildItems(focusItem, items = []) {
  if (!focusItem || focusItem.continuationSid || focusItem.line == null) return [];
  const line = focusItem.line;
  return (items || []).filter((it) => it && it !== focusItem && (it.inheritedFrom === line || it.substepOf === line));
}

function collectItemFallbackSpans(item) {
  const spans = [];
  if (!item) return spans;
  if (item.kind === "event" && Number.isFinite(item.start) && Number.isFinite(item.end) && item.end > item.start) {
    spans.push([item.start, item.end]);
  }
  for (const list of [item.segments, item._fullSegments, item.worked, item.clock?.segs, item.segs]) {
    for (const s of list || []) {
      if (Array.isArray(s) && s[1] > s[0]) spans.push([s[0], s[1]]);
    }
  }
  if (Array.isArray(item.actual) && item.actual[1] > item.actual[0]) {
    spans.push([item.actual[0], item.actual[1]]);
  }
  return spans;
}

function computeTaskFocusWindow(focusItem, childItems, scene, now) {
  const family = new Set([focusItem, ...childItems]);
  const spans = [];
  for (const seg of scene?.segments || []) {
    if (family.has(seg.item) && seg.end > seg.start) spans.push([seg.start, seg.end]);
  }
  if (!spans.length) {
    for (const it of family) spans.push(...collectItemFallbackSpans(it));
  }
  if (!spans.length) {
    const start = Number.isFinite(now) ? now : 540;
    const d = Math.max(30, Number(focusItem?.dur) || 30);
    spans.push([start, start + d]);
  }
  let taskStart = Infinity, taskEnd = -Infinity;
  for (const [a, b] of spans) {
    if (a < taskStart) taskStart = a;
    if (b > taskEnd) taskEnd = b;
  }
  const rawSpan = Math.max(5, taskEnd - taskStart);
  const pad = Math.max(5, Math.min(20, Math.round(rawSpan * 0.14)));
  let winStart = Math.floor((taskStart - pad) / 5) * 5;
  let winEnd = Math.ceil((taskEnd + pad) / 5) * 5;
  if (winEnd - winStart < 25) {
    const extra = 25 - (winEnd - winStart);
    const half = Math.floor(extra / 2);
    winStart -= half;
    winEnd += extra - half;
  }
  return { taskStart, taskEnd, winStart, winEnd, winSpan: Math.max(10, winEnd - winStart) };
}

function buildFocus25dStack(extrudedRecs) {
  if (!extrudedRecs.length) return { runsFor: () => null, rankOf: () => 0 };
  const { byIdx } = partitionStackedRuns(extrudedRecs);
  return {
    runsFor: (idx) => byIdx.get(idx)?.subRuns || null,
    rankOf: (idx) => byIdx.get(idx)?.avgRank ?? 0,
  };
}

function assignHorizontal2dLanes(segs) {
  const trackH = FOCUS_2D_HALF_H * 2;
  const gap = 1.5;
  const n = segs.length;
  const out = Array.from({ length: n }, () => ({ y: FOCUS_2D_TRACK_Y - FOCUS_2D_HALF_H, h: trackH }));
  const overlaps = (i, j) => Math.min(segs[i].cb, segs[j].cb) - Math.max(segs[i].ca, segs[j].ca) > 0.5;
  const visited = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    const queue = [i], cluster = [];
    visited[i] = 1;
    for (let hIdx = 0; hIdx < queue.length; hIdx++) {
      const cur = queue[hIdx];
      cluster.push(cur);
      for (let k = 0; k < n; k++) {
        if (!visited[k] && overlaps(cur, k)) {
          visited[k] = 1;
          queue.push(k);
        }
      }
    }
    if (cluster.length < 2) continue;
    cluster.sort((a, b) => ((segs[b].cb - segs[b].ca) - (segs[a].cb - segs[a].ca)) || (segs[a].ca - segs[b].ca) || (a - b));
    const laneEnds = [];
    const laneOf = new Map();
    for (const idx of cluster) {
      let lane = laneEnds.findIndex((endT) => segs[idx].ca >= endT - 0.5);
      if (lane < 0) { lane = laneEnds.length; laneEnds.push(segs[idx].cb); }
      else laneEnds[lane] = Math.max(laneEnds[lane], segs[idx].cb);
      laneOf.set(idx, lane);
    }
    const rows = Math.max(1, laneEnds.length);
    const h = Math.max(3, (trackH - gap * (rows - 1)) / rows);
    const y0 = FOCUS_2D_TRACK_Y - FOCUS_2D_HALF_H;
    for (const idx of cluster) {
      out[idx] = { y: +(y0 + laneOf.get(idx) * (h + gap)).toFixed(2), h: +h.toFixed(2) };
    }
  }
  return out;
}

function buildFocus25dGeometry(segRec, subRuns, workload, xOf) {
  const yFront = FOCUS_25D_FRONT_Y;
  const dx = FOCUS_25D_DEPTH_X;
  const yBack = FOCUS_25D_FRONT_Y + FOCUS_25D_DEPTH_Y;
  const slices = [];
  const sampleRuns = [];
  let maxZ = 0;

  if (subRuns?.length) {
    for (const run of subRuns) {
      const { u0, u1, fracAt } = run;
      const m = Math.max(2, Math.min(48, Math.ceil((u1 - u0) / 1.5)));
      const nPts = m + 1;
      const ts = new Float64Array(nPts);
      const xs = new Float64Array(nPts);
      const hs = new Float64Array(nPts);
      const zBot = new Float64Array(nPts);
      const zTop = new Float64Array(nPts);
      for (let i = 0; i <= m; i++) {
        const t = u0 + ((u1 - u0) * i) / m;
        ts[i] = t;
        xs[i] = xOf(t);
        hs[i] = Math.max(7, workload ? workload.heightAt(t, { maxZ: FOCUS_25D_MAX_Z }) : 14);
      }
      const smoothH = smoothProfile25d(hs);
      for (let i = 0; i <= m; i++) {
        const { fracBot, fracTop } = fracAt(ts[i]);
        zBot[i] = smoothH[i] * fracBot;
        zTop[i] = smoothH[i] * fracTop;
        if (zTop[i] > maxZ) maxZ = zTop[i];
      }
      for (let i = 0; i < m; i++) {
        const x0 = xs[i], x1 = xs[i + 1];
        const zb0 = zBot[i], zb1 = zBot[i + 1];
        const zt0 = zTop[i], zt1 = zTop[i + 1];
        const fyB0 = yFront - zb0, fyB1 = yFront - zb1;
        const fyT0 = yFront - zt0, fyT1 = yFront - zt1;
        const bxT0 = x0 + dx, byT0 = yBack - zt0;
        const bxT1 = x1 + dx, byT1 = yBack - zt1;
        const bxB1 = x1 + dx, byB1 = yBack - zb1;
        slices.push({
          wallFront: fmtPoly(x0, fyB0, x0, fyT0, x1, fyT1, x1, fyB1),
          top: fmtPoly(x0, fyT0, bxT0, byT0, bxT1, byT1, x1, fyT1),
          ridge: fmtLine(x0, fyT0, x1, fyT1),
          ridgeBack: fmtLine(bxT0, byT0, bxT1, byT1),
          cap: i === m - 1 ? fmtPoly(x1, fyB1, x1, fyT1, bxT1, byT1, bxB1, byB1) : null,
          moment: workload?.describeAt?.((ts[i] + ts[i + 1]) / 2) || null,
        });
      }
      sampleRuns.push({ ts, xs, zBot, zTop, yFront, yBack, dx });
    }
  }

  let flatSlab = null;
  let flatSamples = null;
  const flatA = subRuns?.length ? segRec.actEnd : segRec.ca;
  const flatB = segRec.cb;
  if (flatB > flatA + 0.2) {
    const x0 = xOf(flatA), x1 = xOf(flatB);
    flatSlab = {
      poly: fmtPoly(x0, yFront, x0 + dx, yBack, x1 + dx, yBack, x1, yFront),
      x: +x0.toFixed(2),
      y: yBack,
      w: +Math.max(1, x1 - x0).toFixed(2),
      h: Math.abs(FOCUS_25D_DEPTH_Y),
    };
    const m = Math.max(2, Math.min(24, Math.ceil((flatB - flatA) / 2)));
    const ts = new Float64Array(m + 1);
    const xs = new Float64Array(m + 1);
    for (let i = 0; i <= m; i++) {
      ts[i] = flatA + ((flatB - flatA) * i) / m;
      xs[i] = xOf(ts[i]);
    }
    flatSamples = { ts, xs, yFront, yBack, dx };
  }

  return { slices, sampleRuns, flatSlab, flatSamples, maxZ };
}

function clampSpanPx(x0, x1, cardX, cardW) {
  const sx0 = Math.max(cardX + 6, Math.min(cardX + cardW - 14, x0));
  const sx1 = Math.max(sx0 + 8, Math.min(cardX + cardW - 6, x1));
  return [+sx0.toFixed(2), +sx1.toFixed(2)];
}

function cardMetrics(badgeText, cardW) {
  const badgeReserve = Math.max(48, Math.round(displayWidth(badgeText) * 6.4) + 16);
  return {
    titleMaxW: Math.max(100, cardW - badgeReserve - 18),
    metaMaxW: Math.max(120, cardW - 18),
  };
}

/** Minutes of an item's segments still ahead of `now`; gaps between split segments (fixed events, day start) are not counted. */
function futureWorkMin(segs, now) {
  let m = 0;
  for (const s of segs) m += Math.max(0, s.origEnd - Math.max(s.origStart, now));
  return m;
}

function buildFocusCards({ rawRecs, winStart, winEnd, now, viewW, cardsTopY, xOf, deckStateOf }) {
  const byItem = new Map();
  for (const r of rawRecs) {
    if (!r.item || (r.item.kind !== "task" && r.item.kind !== "event") || !r.item.label) continue;
    let ent = byItem.get(r.item);
    if (!ent) {
      ent = {
        item: r.item, ca: r.ca, cb: r.cb, origStart: r.origStart, origEnd: r.origEnd,
        hoverTime: r.hoverTime, hoverText: r.hoverText, hoverSub: r.hoverSub, menuHeader: r.menuHeader,
        toneCls: r.toneCls, color: r.calColor || "", segs: [r],
      };
      byItem.set(r.item, ent);
    } else {
      ent.ca = Math.min(ent.ca, r.ca);
      ent.cb = Math.max(ent.cb, r.cb);
      ent.origStart = Math.min(ent.origStart, r.origStart);
      ent.origEnd = Math.max(ent.origEnd, r.origEnd);
      ent.segs.push(r);
    }
  }

  const entries = [...byItem.values()].sort((a, b) => (a.ca - b.ca) || (b.cb - a.cb));
  if (!entries.length) return [];

  const cardH = entries.length >= 6 ? 31 : 35;
  const gap = 5, cardX = 8, cardW = viewW - 16;
  return entries.map((e, idx) => {
    const isCurrent = e.ca <= now && now < e.cb;
    const isPast = e.cb <= now || e.item.state === "done";
    const toneCls = e.toneCls || resolveToneClass(e.item, deckStateOf(e.item));
    const remMin = isCurrent ? Math.max(1, Math.round(futureWorkMin(e.segs, now))) : Math.max(1, Math.round(e.origEnd - e.origStart));
    const badgeText = isCurrent && e.origEnd > now ? t("spiral.focus_rem_tpl", { v0: dur(remMin) }) : dur(remMin);
    const clippedTopText = e.origStart < winStart - 0.5 ? t("spiral.focus_clipped_top_tpl", { v0: clock(e.origStart) }) : "";
    const clippedBotText = e.origEnd > winEnd + 0.5 ? t("spiral.focus_clipped_bot_tpl", { v0: clock(e.origEnd) }) : "";
    const [spanX0, spanX1] = clampSpanPx(xOf(e.ca), xOf(e.cb), cardX, cardW);
    const timeBase = clockRange(e.origStart, e.origEnd);
    const timeText = !clippedTopText && !clippedBotText && e.hoverSub ? `${timeBase} · ${e.hoverSub}` : timeBase;
    return {
      ...e,
      ...cardMetrics(badgeText, cardW),
      toneCls,
      title: workKey(e.item.label),
      timeText,
      badgeText,
      progress: e.item.kind === "task" && e.item.state === "open" ? (e.item.progress || 0) : 0,
      isCurrent,
      isPast,
      done: e.item.state === "done",
      clippedTopText,
      clippedBotText,
      spanX0,
      spanX1,
      cardX,
      cardY: +(cardsTopY + idx * (cardH + gap)).toFixed(2),
      cardW,
      cardH,
    };
  });
}

function buildTaskFocusCards({
  focusItem, childItems, rawRecs, winStart, winEnd, taskStart, taskEnd,
  now, dayRel, viewW, cardsTopY, xOf, deckStateOf, aiSessions, focusGoal = "", autoKeys = null,
}) {
  const cardX = 8, cardW = viewW - 16, gap = 5;
  const heroToneCls = resolveToneClass(focusItem, deckStateOf(focusItem));
  const heroColor = focusItem.cal?.color || "";
  const heroTitle = workKey(focusItem.label);
  const heroTotalMin = Math.max(1, Math.round(taskEnd - taskStart));
  const isHeroLive = dayRel === 0 && focusItem.state !== "done" && taskStart <= now && now < taskEnd;
  const ownSegs = rawRecs.filter((r) => r.item === focusItem).sort((a, b) => a.ca - b.ca);
  // Agent-recorded open tasks without an estimate show time spent, matching the list (formatTaskDur), not a placeholder "left".
  const isAutoOpen = isAutoTask(focusItem, autoKeys) && focusItem.state === "open" && !focusItem.explicitDur && focusItem.progress == null;
  const heroBadge = !isHeroLive
    ? dur(heroTotalMin)
    : (isAutoOpen && formatTaskDur(focusItem, autoKeys))
      || t("spiral.focus_rem_tpl", { v0: dur(Math.max(1, Math.round(ownSegs.length ? futureWorkMin(ownSegs, now) : taskEnd - now))) });
  const actualMin = focusItem.clock?.total > 0
    ? Math.round(focusItem.clock.total)
    : (Array.isArray(focusItem.actual) && focusItem.actual[1] > focusItem.actual[0]
      ? Math.round(focusItem.actual[1] - focusItem.actual[0])
      : (focusItem.segs?.length ? Math.round(unionMin(focusItem.segs)) : 0));
  const estMin = focusItem.explicitDur && focusItem.dur > 0 ? Math.round(focusItem.dur) : 0;
  const heroMetaParts = [clockRange(taskStart, taskEnd)];
  if (actualMin > 0 && estMin > 0) {
    heroMetaParts.push(`${t("spiral.focus_actual_tpl", { v0: dur(actualMin) })} / ${t("spiral.focus_est_tpl", { v0: dur(estMin) })}`);
  } else if (actualMin > 0) {
    heroMetaParts.push(t("spiral.focus_actual_tpl", { v0: dur(actualMin) }));
  } else if (estMin > 0) {
    heroMetaParts.push(t("spiral.focus_est_tpl", { v0: dur(estMin) }));
  }
  if (focusItem.clock?.humanMin > 0 && focusItem.clock?.aiMin > 0) {
    heroMetaParts.push(t("spiral.focus_human_ai_tpl", {
      v0: dur(Math.round(focusItem.clock.humanMin)),
      v1: dur(Math.round(focusItem.clock.aiMin)),
    }));
  } else if (focusItem.cal?.calendar) {
    heroMetaParts.push(`📅 ${focusItem.cal.calendar}`);
  } else if (ownSegs.length >= 2) {
    heroMetaParts.push(t("spiral.focus_parts_tpl", { v0: ownSegs.length }));
  }

  const goalText = focusGoal ? `🎯 ${String(focusGoal).trim()}` : "";
  const [heroSpanX0, heroSpanX1] = clampSpanPx(xOf(taskStart), xOf(taskEnd), cardX, cardW);
  const out = [{
    item: focusItem,
    ...cardMetrics(heroBadge, cardW),
    isHero: true,
    isCurrent: true,
    isPast: false,
    done: focusItem.state === "done",
    toneCls: heroToneCls,
    color: heroColor,
    title: heroTitle,
    timeText: heroMetaParts.join(" · "),
    goalText,
    clippedTopText: "",
    clippedBotText: "",
    badgeText: heroBadge,
    progress: focusItem.kind === "task" && focusItem.state === "open" ? (focusItem.progress || 0) : 0,
    spanX0: heroSpanX0,
    spanX1: heroSpanX1,
    cardX,
    cardW,
    cardH: goalText ? 50 : 40,
    hoverTime: `${clockRange(taskStart, taskEnd)} · ${dur(heroTotalMin)}`,
    hoverText: heroTitle,
    hoverSub: heroMetaParts.slice(1).join(" · "),
    menuHeader: `${truncText(heroTitle, 24)} · ${clockRange(taskStart, taskEnd)}`,
  }];

  const childRecs = new Map();
  for (const r of rawRecs) {
    if (!childItems.includes(r.item)) continue;
    const prev = childRecs.get(r.item);
    if (!prev) childRecs.set(r.item, { item: r.item, a: r.origStart, b: r.origEnd, r });
    else { prev.a = Math.min(prev.a, r.origStart); prev.b = Math.max(prev.b, r.origEnd); }
  }
  const childrenSorted = [...childRecs.values()].sort((x, y) => x.a - y.a);
  for (const ch of childrenSorted) {
    const [sx0, sx1] = clampSpanPx(xOf(ch.a), xOf(ch.b), cardX, cardW);
    const done = ch.item.state === "done";
    const cTitle = `${done ? "✓" : "○"} ${workKey(ch.item.label)}`;
    const badge = dur(Math.max(1, Math.round(ch.b - ch.a)));
    out.push({
      item: ch.item,
      ...cardMetrics(badge, cardW),
      isSubstep: true,
      isCurrent: ch.a <= now && now < ch.b && dayRel === 0,
      isPast: ch.b <= now || done,
      done,
      toneCls: ch.r.toneCls || resolveToneClass(ch.item, deckStateOf(ch.item)),
      color: ch.r.calColor || heroColor,
      title: cTitle,
      timeText: `${t("spiral.focus_substep_tag")} · ${clockRange(ch.a, ch.b)}`,
      clippedTopText: "",
      clippedBotText: "",
      badgeText: badge,
      progress: ch.item.kind === "task" && ch.item.state === "open" ? (ch.item.progress || 0) : 0,
      spanX0: sx0,
      spanX1: sx1,
      cardX,
      cardW,
      cardH: 35,
      hoverTime: `${clockRange(ch.a, ch.b)} · ${dur(ch.b - ch.a)}`,
      hoverText: workKey(ch.item.label),
      hoverSub: ch.r.hoverSub || "",
      menuHeader: ch.r.menuHeader,
    });
  }

  if (!childrenSorted.length && ownSegs.length >= 2) {
    ownSegs.forEach((seg, i) => {
      const [sx0, sx1] = clampSpanPx(xOf(seg.ca), xOf(seg.cb), cardX, cardW);
      const stateTag = seg.worked || seg.done ? t("spiral.focus_seg_worked") : t("spiral.focus_seg_planned");
      const badge = dur(Math.max(1, Math.round(seg.origEnd - seg.origStart)));
      out.push({
        item: focusItem,
        ...cardMetrics(badge, cardW),
        isSessionCard: true,
        isCurrent: seg.ca <= now && now < seg.cb && dayRel === 0,
        isPast: seg.cb <= now || seg.done,
        done: false,
        toneCls: seg.toneCls || heroToneCls,
        color: seg.calColor || heroColor,
        title: `${t("spiral.focus_seg_tpl", { v0: i + 1 })} · ${stateTag}`,
        timeText: clockRange(seg.origStart, seg.origEnd),
        clippedTopText: "",
        clippedBotText: "",
        badgeText: badge,
        progress: 0,
        spanX0: sx0,
        spanX1: sx1,
        cardX,
        cardW,
        cardH: 35,
        hoverTime: seg.hoverTime,
        hoverText: heroTitle,
        hoverSub: `${t("spiral.focus_seg_tpl", { v0: i + 1 })} · ${stateTag}`,
        menuHeader: seg.menuHeader,
      });
    });
  }

  let aiShown = 0;
  for (const s of aiSessions || []) {
    if (aiShown >= 3) break;
    const matched = (s.segs || []).filter(([a, b]) => b > winStart && a < winEnd);
    const a0 = matched.length ? Math.min(...matched.map((x) => x[0])) : null;
    const b0 = matched.length ? Math.max(...matched.map((x) => x[1])) : null;
    if (a0 == null || b0 == null) continue;
    aiShown++;
    const [sx0, sx1] = clampSpanPx(xOf(Math.max(winStart, a0)), xOf(Math.min(winEnd, b0)), cardX, cardW);
    const agName = s.agent ? String(s.agent) : "AI";
    const sTitle = s.title ? `🤖 ${agName} · ${s.title}` : `🤖 ${agName}`;
    const badge = dur(Math.max(1, Math.round(s.min || (b0 - a0))));
    const dirLabel = s.dir && s.dir !== "?" ? s.dir : "";
    const aiMeta = [clockRange(a0, b0), dirLabel, s.out > 0 ? fmtTok(s.out) : ""].filter(Boolean).join(" · ");
    const aiSt = s.state ? DECK_STATE_STATUS[s.state] : null;
    const aiToneCls = aiSt ? `is-kw-${aiSt}` : "is-kw-done";
    out.push({
      item: null,
      session: s,
      ...cardMetrics(badge, cardW),
      isAiCard: true,
      isCurrent: false,
      isPast: false,
      done: !aiSt,
      toneCls: aiToneCls,
      color: "",
      title: sTitle,
      timeText: aiMeta,
      clippedTopText: "",
      clippedBotText: "",
      badgeText: badge,
      progress: 0,
      spanX0: sx0,
      spanX1: sx1,
      cardX,
      cardW,
      cardH: 35,
      hoverTime: `${clockRange(a0, b0)} · ${badge}`,
      hoverText: sTitle,
      hoverSub: [dirLabel, s.out > 0 ? fmtTok(s.out) : ""].filter(Boolean).join(" · "),
    });
  }

  const familySet = new Set([focusItem, ...childItems]);
  const ctxMap = new Map();
  for (const r of rawRecs) {
    if (!r.item || familySet.has(r.item) || (r.item.kind !== "task" && r.item.kind !== "event") || !r.item.label) continue;
    if (!(r.cb > taskStart && r.ca < taskEnd)) continue;
    const prev = ctxMap.get(r.item);
    if (!prev) ctxMap.set(r.item, { item: r.item, ca: r.ca, cb: r.cb, origStart: r.origStart, origEnd: r.origEnd, r });
    else { prev.ca = Math.min(prev.ca, r.ca); prev.cb = Math.max(prev.cb, r.cb); }
  }
  for (const ctx of [...ctxMap.values()].sort((a, b) => a.ca - b.ca).slice(0, 3)) {
    const [sx0, sx1] = clampSpanPx(xOf(ctx.ca), xOf(ctx.cb), cardX, cardW);
    const cTitle = workKey(ctx.item.label);
    const badge = dur(Math.max(1, Math.round(ctx.origEnd - ctx.origStart)));
    out.push({
      item: ctx.item,
      ...cardMetrics(badge, cardW),
      isContext: true,
      isCurrent: false,
      isPast: ctx.cb <= now || ctx.item.state === "done",
      done: ctx.item.state === "done",
      toneCls: ctx.r.toneCls || resolveToneClass(ctx.item, deckStateOf(ctx.item)),
      color: ctx.r.calColor || "",
      title: cTitle,
      timeText: `${t("spiral.focus_parallel_tag")} · ${clockRange(ctx.origStart, ctx.origEnd)}`,
      clippedTopText: "",
      clippedBotText: "",
      badgeText: badge,
      progress: ctx.item.kind === "task" && ctx.item.state === "open" ? (ctx.item.progress || 0) : 0,
      spanX0: sx0,
      spanX1: sx1,
      cardX,
      cardW,
      cardH: 35,
      hoverTime: ctx.r.hoverTime,
      hoverText: cTitle,
      hoverSub: ctx.r.hoverSub,
      menuHeader: ctx.r.menuHeader,
    });
  }

  let curY = cardsTopY;
  for (const c of out) {
    c.cardY = +curY.toFixed(2);
    curY += c.cardH + gap;
  }
  return { cards: out, heroToneCls, heroColor, heroTitle, heroBadge };
}

/**
 * Build the pure zero-host ViewModel for the Focus horizontal unrolled scroll
 * (`now - 15m`..`now + 45m`, or scaled to a single right-clicked task/event).
 */
export function buildFocusNowModel({
  scene,
  items = [],
  plan = null,
  now = 0,
  dayRel = 0,
  depth25d = false,
  deckStateOf = () => null,
  focusItem = null,
  aiSessions = [],
  containerW = 0,
  focusGoal = "",
  autoKeys = null,
} = {}) {
  const mode = focusItem ? "task" : "now";
  const availW = containerW > 48 ? Math.round(containerW - 24) : 0;
  const viewW = Math.max(FOCUS_VIEWBOX_W, Math.min(720, availW || FOCUS_VIEWBOX_W));
  const leftX = FOCUS_LEFT_X;
  const rightX = viewW - FOCUS_LEFT_X;
  const usableW = rightX - leftX;

  const childItems = focusItem ? collectDirectChildItems(focusItem, items) : [];
  const winGeom = focusItem
    ? computeTaskFocusWindow(focusItem, childItems, scene, now)
    : { taskStart: now - FOCUS_BEFORE_MIN, taskEnd: now + FOCUS_AFTER_MIN, winStart: now - FOCUS_BEFORE_MIN, winEnd: now + FOCUS_AFTER_MIN, winSpan: FOCUS_SPAN_MIN };
  const { taskStart, taskEnd, winStart, winEnd, winSpan } = winGeom;
  const xOf = (tMin) => leftX + ((tMin - winStart) / winSpan) * usableW;
  const xNow = +xOf(now).toFixed(2);
  const { S1 = 0, E1 = 1440 } = scene?.bounds || {};
  const workload = depth25d ? (scene?.workload25d || null) : null;

  const yFront = FOCUS_25D_FRONT_Y;
  const dx = FOCUS_25D_DEPTH_X;
  const yBack = FOCUS_25D_FRONT_Y + FOCUS_25D_DEPTH_Y;
  const yTop2d = FOCUS_2D_TRACK_Y - FOCUS_2D_HALF_H;
  const h2d = FOCUS_2D_HALF_H * 2;
  const trackTopY = depth25d ? yBack : yTop2d;
  const trackBotY = depth25d ? yFront : (FOCUS_2D_TRACK_Y + FOCUS_2D_HALF_H);
  const axisY = trackBotY + 27;
  const axisLabelY = axisY + 13;

  const groundPoly = (x0, x1) => fmtPoly(x0, yFront, x0 + dx, yBack, x1 + dx, yBack, x1, yFront);
  const makeStrip = (a, b) => {
    const x0 = xOf(a), x1 = xOf(b);
    return {
      x: +x0.toFixed(2),
      y: depth25d ? yBack : yTop2d,
      w: +Math.max(1.5, x1 - x0).toFixed(2),
      h: depth25d ? Math.abs(FOCUS_25D_DEPTH_Y) : h2d,
      poly: depth25d ? groundPoly(x0, x1) : null,
    };
  };

  const track = depth25d
    ? { poly: groundPoly(leftX, rightX), x: leftX, y: yBack, w: usableW, h: Math.abs(FOCUS_25D_DEPTH_Y), yFront, yBack, dx }
    : { poly: null, x: leftX, y: yTop2d, w: usableW, h: h2d, yFront: trackBotY, yBack: yTop2d, dx: 0 };

  const { major: majorStep, minor: minorStep } = pickAxisTickSteps(winSpan);
  const majorTicks = [];
  const startQ = Math.ceil(winStart / majorStep) * majorStep;
  const endQ = Math.floor(winEnd / majorStep) * majorStep;
  for (let m = startQ; m <= endQ; m += majorStep) {
    majorTicks.push({ minute: m, x: +xOf(m).toFixed(2), label: clock(m), isHour: ((m % 60) + 60) % 60 === 0 });
  }
  const minorTicks = [];
  const startMin = Math.ceil(winStart / minorStep) * minorStep;
  const endMin = Math.floor(winEnd / minorStep) * minorStep;
  for (let m = startMin; m <= endMin; m += minorStep) {
    if (((m % majorStep) + majorStep) % majorStep === 0) continue;
    minorTicks.push({ minute: m, x: +xOf(m).toFixed(2) });
  }

  const offRanges = [];
  if (S1 > winStart) offRanges.push([winStart, Math.min(S1, winEnd)]);
  if (E1 < winEnd) offRanges.push([Math.max(E1, winStart), winEnd]);
  const offStrips = offRanges.filter(([a, b]) => b > a + 0.2).map(([a, b]) => makeStrip(a, b));

  const gaps = [];
  for (const [ga, gb] of scene?.rawGaps || []) {
    const ca = Math.max(winStart, ga), cb = Math.min(winEnd, gb);
    if (cb - ca < 0.5) continue;
    gaps.push({
      start: ga, end: gb, ca, cb, ...makeStrip(ca, cb),
      hoverTime: `${clockRange(ga, gb)} · ${dur(gb - ga)}`, hoverText: t("spiral.not_recorded"),
    });
  }

  const slots = [];
  if (dayRel >= 0) {
    for (const [sa, sb] of plan?.free || []) {
      const ca = Math.max(winStart, sa), cb = Math.min(winEnd, sb);
      if (cb - ca < 0.5) continue;
      const isNow = dayRel === 0 && sa <= now && now < sb;
      slots.push({
        start: sa, end: sb, ca, cb, isNow, ...makeStrip(ca, cb),
        hoverTime: `${clockRange(sa, sb)} · ${dur(sb - sa)}`,
        hoverText: isNow ? t("spiral.free_now") : t("spiral.free_slot"),
      });
    }
  }

  const pomoY = +(trackBotY + 7).toFixed(2);
  const pomoHistory = [];
  for (const ph of scene?.pomodoro?.history || []) {
    const ca = Math.max(winStart, ph.start), cb = Math.min(winEnd, ph.end);
    if (cb - ca < 0.4) continue;
    pomoHistory.push({ ...ph, y: pomoY, x0: +xOf(ca).toFixed(2), x1: +xOf(cb).toFixed(2) });
  }
  let pomoActive = null;
  const pa = scene?.pomodoro?.active;
  if (pa?.range && dayRel === 0) {
    const [ra, rb] = pa.range;
    const ca = Math.max(winStart, ra), cb = Math.min(winEnd, rb);
    if (cb > ca + 0.3) {
      const sp = pomoSplit(ca, cb, now);
      pomoActive = {
        ...pa,
        y: pomoY,
        elapsed: sp.elapsed && sp.elapsed[1] - sp.elapsed[0] >= 0.3
          ? { x0: +xOf(sp.elapsed[0]).toFixed(2), x1: +xOf(sp.elapsed[1]).toFixed(2) } : null,
        reserved: sp.reserved && sp.reserved[1] - sp.reserved[0] >= 0.3
          ? { x0: +xOf(sp.reserved[0]).toFixed(2), x1: +xOf(sp.reserved[1]).toFixed(2) } : null,
        nowX: now >= ca && now <= cb ? xNow : null,
        endX: rb >= winStart && rb <= winEnd ? +xOf(rb).toFixed(2) : null,
      };
    }
  }

  const primarySids = new Set((aiSessions || []).map((s) => s.sid).filter(Boolean));
  const agentRails = [];
  for (const arc of scene?.agentTrack?.arcs || []) {
    const ca = Math.max(winStart, arc.start), cb = Math.min(winEnd, arc.end);
    if (cb - ca < 0.4) continue;
    const y = +(trackBotY + 13 + Math.min(2, arc.lane || 0) * 4.5).toFixed(2);
    const headT = arc.isLive ? Math.min(cb, Math.max(ca, now)) : null;
    const isPrimary = !focusItem
      || (primarySids.size > 0
        ? (arc.sids?.some((id) => primarySids.has(id)) || (arc.sid && primarySids.has(arc.sid)))
        : (ca < taskEnd && cb > taskStart));
    agentRails.push({
      ...arc, ca, cb, y, x0: +xOf(ca).toFixed(2), x1: +xOf(cb).toFixed(2),
      headX: headT != null ? +xOf(headT).toFixed(2) : null,
      isPrimary, isDim: Boolean(focusItem && !isPrimary),
    });
  }

  const focusItemSet = focusItem ? new Set([focusItem, ...childItems]) : null;
  const clipped = [];
  for (const seg of scene?.segments || []) {
    const ca = Math.max(winStart, seg.start), cb = Math.min(winEnd, seg.end);
    if (cb - ca < 0.5) continue;
    const item = seg.item || {};
    const cls = seg.cls || "";
    const isUnworkedFuture = isUnworkedFutureSeg(item, { isWorked: cls.includes("naut-worked"), start: seg.start, dayRel, now });
    const hasExtruded = depth25d && !item.game && !isUnworkedFuture
      && (Array.isArray(seg.slices25d?.runs) ? seg.slices25d.runs.length > 0 : true);
    const actEnd = hasExtruded && item.kind === "event" && item.state !== "done" && dayRel === 0 ? Math.min(cb, now) : cb;
    const isPrimary = !focusItemSet || focusItemSet.has(item);
    clipped.push({
      idx: clipped.length, origStart: seg.start, origEnd: seg.end, ca, cb, sa: ca, actB: actEnd, actEnd,
      extruded: hasExtruded && actEnd > ca + 0.2,
      isPrimary, isDim: !isPrimary,
      item, cls, fullClass: seg.fullClass || `naut-seg ${cls}`,
      toneCls: seg.toneCls || resolveToneClass(item, deckStateOf(item)), calColor: seg.calColor || "",
      hasProgressDots: Boolean(seg.hasProgressDots), worked: cls.includes("naut-worked"),
      done: item.state === "done" || cls.includes("naut-done-event") || cls.includes("naut-expired-event"),
      hoverTime: seg.hoverTime || `${clockRange(seg.start, seg.end)} · ${dur(seg.end - seg.start)}`,
      hoverText: seg.hoverText || workKey(item.label || ""), hoverSub: seg.hoverSub || "",
      menuHeader: seg.menuHeader || `${truncText(workKey(item.label || ""), 24)} · ${clockRange(seg.start, seg.end)}`,
      laneOffset: seg.laneOffset || 0,
    });
  }

  let segments = [];
  if (depth25d) {
    const stack = buildFocus25dStack(clipped.filter((r) => r.extruded));
    segments = clipped.map((rec) => {
      const subRuns = rec.extruded ? stack.runsFor(rec.idx) : null;
      const geom25d = buildFocus25dGeometry(rec, subRuns, workload, xOf);
      rec.maxZ = geom25d.maxZ;
      return { ...rec, stackOrder: rec.extruded ? stack.rankOf(rec.idx) : -1, ...geom25d };
    }).sort((a, b) => ((a.isPrimary ? 1 : 0) - (b.isPrimary ? 1 : 0)) || (a.stackOrder - b.stackOrder) || (a.idx - b.idx));
  } else {
    const lanes = assignHorizontal2dLanes(clipped);
    segments = clipped.map((rec, i) => ({
      ...rec, x: +xOf(rec.ca).toFixed(2), w: +Math.max(2, xOf(rec.cb) - xOf(rec.ca)).toFixed(2),
      y: lanes[i].y, h: lanes[i].h, maxZ: 0,
    })).sort((a, b) => (a.isPrimary ? 1 : 0) - (b.isPrimary ? 1 : 0));
  }

  const cardsTopY = axisY + 24;
  let cards, headline, windowLabel, spotlight = null;
  if (focusItem) {
    const taskRes = buildTaskFocusCards({
      focusItem, childItems, rawRecs: segments, winStart, winEnd, taskStart, taskEnd,
      now, dayRel, viewW, cardsTopY, xOf, deckStateOf, aiSessions, focusGoal, autoKeys,
    });
    cards = taskRes.cards;
    spotlight = {
      x0: +xOf(taskStart).toFixed(2),
      x1: +Math.max(xOf(taskStart) + 4, xOf(taskEnd)).toFixed(2),
      y: +(trackBotY + 0.5).toFixed(2),
      toneCls: taskRes.heroToneCls,
      color: taskRes.heroColor,
    };
    headline = {
      kind: "task", toneCls: taskRes.heroToneCls, color: taskRes.heroColor,
      text: taskRes.heroTitle, badge: taskRes.heroBadge, item: focusItem,
    };
    windowLabel = t("spiral.focus_task_window_tpl", {
      v0: clockDay(taskStart), v1: clockDay(taskEnd), v2: dur(Math.max(1, Math.round(taskEnd - taskStart))),
    });
  } else {
    cards = buildFocusCards({ rawRecs: segments, winStart, winEnd, now, viewW, cardsTopY, xOf, deckStateOf });
    const curCard = cards.find((c) => c.isCurrent) || null;
    const nextCard = !curCard ? cards.find((c) => c.origStart > now) || null : null;
    if (curCard) {
      headline = { kind: "active", toneCls: curCard.toneCls, color: curCard.color, text: t("spiral.focus_active_tpl", { v0: curCard.title }), badge: curCard.badgeText, item: curCard.item };
    } else if (nextCard) {
      headline = { kind: "free_next", toneCls: nextCard.toneCls, color: nextCard.color, text: t("spiral.focus_free_next_tpl", { v0: dur(Math.max(1, Math.round(nextCard.origStart - now))), v1: nextCard.title }), badge: clock(nextCard.origStart), item: nextCard.item };
    } else {
      headline = { kind: "clear", toneCls: "is-task", color: "", text: t("spiral.focus_free_clear"), badge: "", item: null };
    }
    windowLabel = t("spiral.focus_window_tpl", { v0: clock(winStart), v1: clock(winEnd) });
  }

  const lastCard = cards[cards.length - 1];
  const viewH = Math.round(lastCard ? lastCard.cardY + lastCard.cardH + 9 : axisY + 28);
  const activeItems = new Set(cards.filter((c) => c.isCurrent).map((c) => c.item));
  const excludedItems = focusItemSet ? new Set([...activeItems, ...focusItemSet]) : activeItems;
  const restCount = items.filter((i) => i.kind === "task" && i.state === "open" && !i.substep && !excludedItems.has(i)).length;

  const isNowInWindow = dayRel === 0 && now >= winStart && now <= winEnd;
  let nowMarker = null;
  if (isNowInWindow) {
    const hasCurrentSeg = segments.some((s) => s.extruded && s.ca <= now && now <= s.actEnd + 0.5);
    const zNow = depth25d && hasCurrentSeg && workload ? Math.max(7, workload.heightAt(now, { maxZ: FOCUS_25D_MAX_Z })) : 0;
    const pillW = 42;
    const pillX = +Math.max(4, Math.min(viewW - pillW - 4, xNow - pillW / 2)).toFixed(2);
    nowMarker = {
      x: xNow, pillX, pillY: 8, pillW, pillH: 17, lineTopY: 25, lineBotY: axisY,
      baseX: xNow, baseY: depth25d ? yFront : FOCUS_2D_TRACK_Y, topX: xNow,
      topY: depth25d ? +(yFront - zNow).toFixed(2) : FOCUS_2D_TRACK_Y, zNow, clockText: clock(now),
    };
  }

  return {
    mode, now, winStart, winEnd, winSpan, windowLabel, focusItem, spotlight,
    viewW, leftX, rightX, viewBox: { x: 0, y: 0, w: viewW, h: viewH },
    depth25d: Boolean(depth25d),
    trackTopY, trackBotY, axisY, axisLabelY,
    track, majorTicks, minorTicks, offStrips, gaps, slots, agentRails,
    hasAntigravity: Boolean(scene?.agentTrack?.hasAntigravity),
    pomoHistory, pomoActive, segments, cards, nowMarker, headline, restCount,
  };
}
