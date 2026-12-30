import { isZh, t } from "../i18n/index.js";
import { linkUnder, parseClock, parseJournal, parseStatusPrefix, subtree } from "./journal.js";
import { pomoTimeRange } from "./pomodoro.js";
import { compilePriorityMarkers, stripPriorityMarkers } from "./priority.js";
import {
  classifyTaskKw,
  isAutoKey,
  isAutoTask,
  isCarriedOverLabel,
  isCountedDoneTask,
  isOwnDoingTask,
  resolveEffectiveClock,
  resolveTaskActualMinutes,
  resolveTaskSpentMinutes,
  resolveTaskWorkSegments,
} from "./task-semantics.js";
import { cleanLabel, clock, durTag, normalizePersistedMinute, normalizePersistedSeg, stripProgress, unionMin, unionSegs, workKey } from "./time.js";
import { BLOCK_ID_RE, LIST_RE, indW, isGoal, isMarkText, isSubMark, splitLines, stripInlineCode } from "./tokens.js";

export { isAutoKey, isAutoTask, resolveTaskActualMinutes, resolveTaskWorkSegments };

export const CLOCK_WRITE_STATUSES = Object.freeze(
  new Set(["DONE", "YES", "PAUSED", "SUSPENDED", "FAILED", "CANCELLED", "CANCELED", "NO"]),
);

export const TERMINAL_DROP_KW_RE = /^(?:CANCELLED|CANCELED|FAILED|NO)$/i;
export const STALE_SLEEP_GAP_MS = 30 * 60 * 1000;

/**
 * Extract normalized wikilink note targets (full path without `.md` and basename)
 * from a task subtree so edits to referenced notes can refresh `DOING` activity.
 */
export function extractLinkedNoteTargets(text) {
  const out = new Set();
  const raw = String(text || "");
  let idx = 0;
  while (idx < raw.length) {
    const open = raw.indexOf("[[", idx);
    if (open === -1) break;
    if (open > 0 && raw[open - 1] === "!") {
      idx = open + 2;
      continue;
    }
    const close = raw.indexOf("]]", open + 2);
    if (close === -1) break;
    const inner = raw.slice(open + 2, close);
    const beforeSep = inner.split(/[|#]/)[0].trim();
    const norm = beforeSep.replace(/\\/g, "/").replace(/^\.?\//, "").replace(/\.md$/i, "").toLowerCase();
    if (norm) {
      out.add(norm);
      const slash = norm.lastIndexOf("/");
      if (slash >= 0 && slash < norm.length - 1) out.add(norm.slice(slash + 1));
    }
    idx = close + 2;
  }
  return [...out];
}

/**
 * True when transitioning into `kw` should write back `- ⏱` actual time into the daily note.
 */
export function shouldWriteClockOnKeyword(kw) {
  return Boolean(kw && CLOCK_WRITE_STATUSES.has(String(kw).toUpperCase()));
}

/**
 * Detect when a bare `DONE HH:mm` stamp simply echoes the original `DOING HH:mm` start time
 * (e.g. a plugin toggling `DOING` → `DONE` without updating the leading timestamp).
 */
export function isStaleStartStamp({ prev, cur, openSeg, now }) {
  if (!cur || cur.state !== "done" || cur.doneAt == null || cur.actual) return false;
  if (prev?.startedAt != null && cur.doneAt === prev.startedAt) return true;
  return Boolean(openSeg && cur.doneAt <= openSeg[0] && now > openSeg[0]);
}

/**
 * Resolve the effective end minute when a task leaves `DOING`.
 */
export function resolveStopMinute({ prev, cur, openSeg, now }) {
  return cur?.state === "done" && cur.doneAt != null && !isStaleStartStamp({ prev, cur, openSeg, now })
    ? cur.doneAt
    : now;
}

/**
 * Scan Markdown lines for terminal dropped tasks (`CANCELLED` / `CANCELED` / `FAILED` / `NO` / `[-]`)
 * that `parseJournal` omits from spiral scheduling, so `- ⏱` writeback can still locate them.
 */
export function findDroppedTerminalTasks(content, cfg = {}) {
  const prioMatchers = compilePriorityMarkers(cfg.priorityMarkers);
  const out = [];
  let inCode = false;

  splitLines(content).forEach((raw, line) => {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    const lm = LIST_RE.exec(raw);
    if (!lm) return;
    const indent = lm[1].replace(/\t/g, "    ").length;
    const s = lm[2];
    if (s.startsWith("🔗") || s.startsWith("💬") || s.startsWith("📋") || s.startsWith("❓") || isSubMark(s) || isGoal(s) || s.startsWith("⏱")) {
      return;
    }
    const p = parseStatusPrefix(s);
    if (!p.kwName || !classifyTaskKw(p.kwName).isDrop) return;

    let body = p.rest.replace(/^\[#[ABC]\]\s*/i, "");
    body = stripProgress(body);
    body = stripPriorityMarkers(body, prioMatchers);
    const label = cleanLabel(body) || body.trim();
    if (!label || isMarkText(stripInlineCode(body))) return;

    out.push({
      line,
      indent,
      kw: p.kwName,
      label,
      key: workKey(label),
    });
  });

  return out;
}

/**
 * Pure state-transition reducer for `observe()`: updates `workLog[dayKey]` and `doneTimes[dayKey]`,
 * stops active Pomodoro when its task leaves `DOING`, and decides which task keys should queue `- ⏱`.
 */
export function reconcileObservedTiming({
  content,
  cfg,
  prev = null,
  workLog = {},
  doneTimes = {},
  dayKey,
  isToday = false,
  record = false,
  now = 0,
  nowMs = Date.now(),
  auto = new Set(),
  activePomo = null,
  liveItems = null,
  pomoModalTask = null,
  stopOverrides = null,
}) {
  const items = parseJournal(content, cfg);
  const cur = new Map();
  for (const i of items) {
    if (i.kind === "task" && !i.substep) {
      const next = {
        state: i.state,
        kw: i.kw,
        doing: i.doing && i.state === "open",
        auto: Boolean(i.auto),
        agentKw: i.agentKw,
        startedAt: i.startedAt,
        doneAt: i.doneAt,
        actual: i.actual,
        dur: i.dur,
        line: i.line,
        stamp: i.stamp ?? null,
      };
      const existing = cur.get(i.label);
      if (!existing || !existing.doing || next.doing) {
        cur.set(i.label, next);
      }
    }
  }

  const droppedList = isToday ? findDroppedTerminalTasks(content, cfg) : [];
  const droppedByKey = new Map();
  for (const d of droppedList) {
    if (d.key && !droppedByKey.has(d.key)) droppedByKey.set(d.key, d);
  }

  let changed = false;
  let clearActivePomo = false;
  let renamedPomo = null;
  const clockKeys = new Set();
  const clockHints = {};
  const recordHint = (k, item) => {
    if (!k || !item) return;
    clockHints[k] = {
      ...(item.line != null ? { targetLine: item.line } : {}),
      ...(item.stamp != null ? { targetStamp: item.stamp } : {}),
    };
  };

  if (isToday) {
    const work = (workLog[dayKey] ||= {});
    for (const segs of Object.values(work)) {
      if (!Array.isArray(segs)) continue;
      for (let idx = 0; idx < segs.length; idx++) {
        if (!Array.isArray(segs[idx]) || segs[idx].length < 2) continue;
        const [na, nb] = normalizePersistedSeg(segs[idx], cfg);
        if (na !== segs[idx][0] || nb !== segs[idx][1]) {
          segs[idx] = [na, nb];
          changed = true;
        }
      }
    }
    const doneDay = doneTimes?.[dayKey];
    if (doneDay && typeof doneDay === "object") {
      for (const [label, at] of Object.entries(doneDay)) {
        const normAt = normalizePersistedMinute(at, cfg);
        if (normAt !== at) {
          doneDay[label] = normAt;
          changed = true;
        }
      }
    }
    const isAuto = (k, item = null) => (item ? isAutoTask({ auto: item.auto, label: k }, auto) : isAutoKey(k, auto));
    const openSeg = (k) => (work[k] || []).find((x) => x[1] == null);
    const hasClockKeys = new Set();
    for (const i of items) {
      if (i.kind === "task" && i.hasManualClock && !isCarriedOverLabel(i.label)) {
        hasClockKeys.add(workKey(i.label));
      }
    }

    const closed = new Set();
    const closedKw = new Map();
    const terminalSettled = new Set();
    const forceClock = new Set();

    const stop = (k, at) => {
      const seg = openSeg(k);
      if (!seg) return;
      seg[1] = Math.max(seg[0], at);
      if (seg[1] - seg[0] < 1) work[k].splice(work[k].indexOf(seg), 1);
      if (!work[k].length) delete work[k];
      changed = true;
      closed.add(k);
    };

    if (!record || !prev) {
      const doingKeys = new Set([...cur].filter(([, c]) => c.doing).map(([l]) => workKey(l)));
      const doneByKey = new Map();
      for (const [l, c] of cur) if (c.state === "done") doneByKey.set(workKey(l), c);
      for (const k of Object.keys(work)) {
        const seg = openSeg(k);
        if (!seg || doingKeys.has(k)) continue;
        const dc = doneByKey.get(k);
        const stopAt = dc?.doneAt != null && dc.doneAt > seg[0] ? Math.min(now, dc.doneAt) : Math.min(now, seg[0] + 30);
        stop(k, stopAt);
      }
      for (const [label, c] of cur) {
        const k = workKey(label);
        const modalHold = pomoModalTask && pomoModalTask.dayKey === dayKey && pomoModalTask.key === k;
        if (c.doing && !modalHold && !openSeg(k) && !isAuto(k, c)) {
          (work[k] ||= []).push([c.startedAt ?? now, null]);
          changed = true;
        }
      }
    } else {
      const gone = [...prev].filter(([l, p]) => p.doing && !cur.has(l) && !isAuto(workKey(l), p)).map(([l]) => l);
      const born = [...cur].filter(([l, c]) => c.doing && !prev.has(l) && !isAuto(workKey(l), c)).map(([l]) => l);
      const renamed = gone.length === 1 && born.length === 1 ? [workKey(gone[0]), workKey(born[0])] : null;
      if (renamed && renamed[0] !== renamed[1] && work[renamed[0]]) {
        work[renamed[1]] = [...(work[renamed[1]] || []), ...work[renamed[0]]];
        delete work[renamed[0]];
        changed = true;
      }
      if (renamed && activePomo?.dayKey === dayKey && activePomo.task?.key === renamed[0]) {
        renamedPomo = renamed;
        changed = true;
      }

      for (const [label, c] of cur) {
        const k = workKey(label);
        const p = prev.get(label);
        const modalHold = pomoModalTask && pomoModalTask.dayKey === dayKey && pomoModalTask.key === k;
        if (c.doing && !modalHold && !openSeg(k) && !isAuto(k, c) && !(renamed && renamed[1] === k && work[k])) {
          (work[k] ||= []).push([c.startedAt ?? now, null]);
          changed = true;
        }
        if (c.doing && c.startedAt != null && openSeg(k) && openSeg(k)[0] !== c.startedAt && (!p || p.startedAt !== c.startedAt)) {
          openSeg(k)[0] = c.startedAt;
          changed = true;
        }

        const cEffKw = c.kw || (c.state === "done" ? "DONE" : "");
        const pEffKw = p ? (p.kw || (p.state === "done" ? "DONE" : "")) : "";

        if (!c.doing && p && p.doing) {
          const seg = openSeg(k);
          const overrideStop = stopOverrides?.get?.(k);
          const stopAt = Number.isFinite(overrideStop)
            ? Math.max(seg ? seg[0] : (p.startedAt ?? overrideStop), Math.min(now, overrideStop))
            : resolveStopMinute({ prev: p, cur: c, openSeg: seg, now });
          closedKw.set(k, cEffKw);
          recordHint(k, c);
          if (seg) stop(k, stopAt);
          else if (p.startedAt != null && !c.actual && !isAuto(k, c) && stopAt - p.startedAt >= 1) {
            (work[k] ||= []).push([p.startedAt, stopAt]);
            changed = true;
            closed.add(k);
          }
        } else if (
          p
          && shouldWriteClockOnKeyword(cEffKw)
          && !shouldWriteClockOnKeyword(pEffKw)
          && !closed.has(k)
          && !isAuto(k, c)
          && (work[k] || []).some((s) => s[1] != null)
        ) {
          terminalSettled.add(k);
          recordHint(k, c);
        }
      }

      if (!renamed) {
        for (const l of gone) {
          const k = workKey(l);
          const seg = openSeg(k);
          const dropped = droppedByKey.get(k);
          if (dropped) {
            closedKw.set(k, dropped.kw);
            recordHint(k, dropped);
          }
          if (seg) stop(k, now - seg[0] > 360 ? seg[0] + prev.get(l).dur : now);
        }
      }

      for (const [label, p] of prev) {
        if (cur.has(label)) continue;
        const k = workKey(label);
        const pEffKw = p.kw || (p.state === "done" ? "DONE" : "");
        if (
          !shouldWriteClockOnKeyword(pEffKw)
          && droppedByKey.has(k)
          && !closed.has(k)
          && !isAuto(k, p)
          && (work[k] || []).some((s) => s[1] != null)
        ) {
          terminalSettled.add(k);
          recordHint(k, droppedByKey.get(k));
        }
      }
    }

    if (activePomo && activePomo.dayKey === dayKey && activePomo.task?.key && !activePomo.task?.continuation) {
      const targetPomoKey = renamedPomo ? renamedPomo[1] : activePomo.task.key;
      const stillDoing = [...cur].some(([l, c]) => c.doing && workKey(l) === targetPomoKey)
        || (liveItems ? liveItems.some((i) => i.kind === "task" && i.state === "open" && i.doing && workKey(i.label) === targetPomoKey) : false);
      if (!stillDoing) {
        clearActivePomo = true;
        changed = true;
        const pk = targetPomoKey;
        const endMs = Math.min(nowMs, activePomo.end);
        if (endMs - activePomo.start >= 60e3 && !isAuto(pk)) {
          const r = pomoTimeRange({ start: activePomo.start, end: endMs }, cfg);
          if (r) {
            const segStart = Math.round(r[0]);
            const segEnd = Math.max(segStart + 1, Math.round(r[1]));
            const segs = (work[pk] ||= []);
            const open = segs.find((s) => s[1] == null);
            if (open) open[1] = Math.max(open[0] + 1, segEnd);
            else segs.push([segStart, segEnd]);
            work[pk] = unionSegs(segs.filter((s) => s[1] != null));
            if (work[pk].length) {
              forceClock.add(pk);
              const targetEntry = [...cur].find(([l]) => workKey(l) === pk)?.[1] || droppedByKey.get(pk);
              if (targetEntry) recordHint(pk, targetEntry);
            }
          }
        }
      }
    }

    if (record) {
      for (const k of closed) {
        if (hasClockKeys.has(k) || (cfg.clockToNote !== false && shouldWriteClockOnKeyword(closedKw.get(k)))) {
          clockKeys.add(k);
        }
      }
      for (const k of terminalSettled) {
        if (cfg.clockToNote !== false || hasClockKeys.has(k)) clockKeys.add(k);
      }
      for (const k of forceClock) clockKeys.add(k);
    }

    if (!Object.keys(work).length) delete workLog[dayKey];
  }

  if (record && prev) {
    const day = (doneTimes[dayKey] ||= {});
    for (const [label, c] of cur) {
      const p = prev.get(label);
      if (c.state === "done" && p?.state === "open" && day[label] == null) {
        day[label] = c.doneAt != null && !isStaleStartStamp({ prev: p, cur: c, now }) ? c.doneAt : now;
        changed = true;
      }
      if (c.state === "open" && day[label] != null) {
        delete day[label];
        changed = true;
      }
    }
  }

  const finalHints = {};
  for (const k of clockKeys) {
    if (clockHints[k]) finalHints[k] = clockHints[k];
  }

  return {
    cur,
    changed,
    clockKeys: [...clockKeys],
    clockHints: finalHints,
    clearActivePomo,
    renamedPomo,
  };
}

/**
 * Pure Markdown upsert for `- ⏱ HH:MM–HH:MM · 共 Xm` child line under a task (including terminal dropped tasks).
 * Preserves Agent Deck `<!-- ad-clock:... -->` lines, merges disjoint manual segments,
 * inserts new `- ⏱` lines at the end of direct child items (interstitial-friendly),
 * targets duplicate-title lines via `targetLine` / `targetStamp` / proximity,
 * and skips inserting a redundant `- ⏱` when a `DONE HH:mm-HH:mm` line already shows the identical single range.
 */
export function upsertAutoClockLine(
  text,
  key,
  segs,
  cfg = {},
  { force = false, targetLine = null, targetStamp = null } = {},
) {
  let merged = unionSegs(segs || []);
  if (!merged.length) return text;

  const parsedHits = parseJournal(text, cfg).filter((i) => i.kind === "task" && workKey(i.label) === key);
  const droppedHits = findDroppedTerminalTasks(text, cfg)
    .filter((d) => d.key === key)
    .map((d) => ({ line: d.line, label: d.label, state: "done", doing: false, actual: null, stamp: null, doneAt: null }));
  const hits = [...parsedHits, ...droppedHits].sort((a, b) => a.line - b.line);
  if (!hits.length) return text;

  let it = null;
  if (targetLine != null) it = hits.find((h) => h.line === targetLine) || null;
  if (!it && targetStamp != null) {
    const matches = hits.filter((h) => h.stamp != null && h.stamp === targetStamp);
    if (matches.length) it = matches[matches.length - 1];
  }
  if (!it) {
    const doingHits = hits.filter((h) => h.doing && h.state === "open");
    if (doingHits.length) it = doingHits[doingHits.length - 1];
  }
  if (!it) {
    const openHits = hits.filter((h) => h.state === "open");
    if (openHits.length) it = openHits[openHits.length - 1];
  }
  if (!it && hits.length > 1) {
    const targetMin = merged[merged.length - 1][0];
    let bestScore = Infinity;
    for (const h of hits) {
      const anchor = h.stamp ?? h.doneAt ?? h.actual?.[0] ?? null;
      if (anchor == null) continue;
      const dist = Math.abs(anchor - targetMin);
      if (dist <= bestScore) {
        bestScore = dist;
        it = h;
      }
    }
  }
  if (!it) it = hits[hits.length - 1];

  const eol = String(text || "").includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(text);

  const extractManualClockSegs = (ownerLine) => {
    const bWidth = indW(lines[ownerLine]);
    let childW = null;
    const out = [];
    for (let i = ownerLine + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const w = indW(lines[i]);
      if (w <= bWidth) break;
      if (childW == null || w < childW) childW = w;
      if (w === childW && /^\s*[-*+]\s+⏱/.test(lines[i]) && !isAgentClockLine(lines[i], cfg)) {
        const parsed = parseClock(lines[i].replace(/^\s*[-*+]\s+/, ""), cfg);
        if (parsed?.segs?.length) out.push(...parsed.segs);
      }
    }
    return out;
  };

  if (hits.length > 1) {
    const siblingSegs = [];
    for (const h of hits) {
      if (h !== it) siblingSegs.push(...extractManualClockSegs(h.line));
    }
    if (siblingSegs.length) {
      const exclusive = merged.filter(([a, b]) => !siblingSegs.some(([sa, sb]) => sa <= a + 1 && sb >= b - 1));
      if (exclusive.length) merged = exclusive;
    }
  }

  const at = it.line;
  const { insertAfter, directChildIndent, existingClockIdx } = findManualClockSlot(lines, at, cfg);
  let hasManualClock = false;
  const incomingDur = merged.reduce((n, [a, b]) => n + b - a, 0);
  let preservedExtraTotal = null;
  if (existingClockIdx >= 0) {
    hasManualClock = true;
    const mc = parseClock(lines[existingClockIdx].replace(/^\s*[-*+]\s+/, ""), cfg);
    if (mc && !mc.partial && !isCarriedOverLabel(it.label)) {
      if (!(mc.segs || []).length && mc.total > 0) {
        preservedExtraTotal = mc.total;
      } else {
        const extra = (mc.segs || []).filter(([ea, eb]) => merged.every(([a, b]) => eb <= a || ea >= b));
        if (extra.length) {
          if (mc.total != null && extra.length === (mc.segs || []).length) {
            preservedExtraTotal = mc.total;
          }
          merged = unionSegs([...merged, ...extra]);
        }
      }
    }
  }

  if (
    !force
    && !hasManualClock
    && it.state === "done"
    && Array.isArray(it.actual)
    && merged.length === 1
    && Math.abs(it.actual[0] - merged[0][0]) <= 1
    && Math.abs(it.actual[1] - merged[0][1]) <= 1
  ) {
    return text;
  }

  const shown = [];
  for (const [a, b] of merged) {
    const last = shown[shown.length - 1];
    if (last && a - last[1] <= 10) last[1] = Math.max(last[1], b);
    else shown.push([a, b]);
  }
  const total = Math.round(preservedExtraTotal != null ? preservedExtraTotal + incomingDur : merged.reduce((n, [a, b]) => n + b - a, 0));
  const indent = directChildIndent ?? (/^\s*/.exec(lines[at])[0] + "\t");
  const line = t("plugin.total_tpl", {
    v0: indent,
    v1: shown.length > 8 ? "… " : "",
    v2: shown.slice(-8).map(([a, b]) => `${clock(a)}–${clock(b)}`).join(isZh() ? "、" : ", "),
    v3: durTag(total),
  });

  if (existingClockIdx >= 0) {
    if (lines[existingClockIdx] === line) return text;
    lines[existingClockIdx] = line;
    return lines.join(eol);
  }
  lines.splice(insertAfter + 1, 0, line);
  return lines.join(eol);
}

function isAgentClockLine(raw, cfg = {}) {
  if (!/^\s*[-*+]\s+⏱/.test(raw)) return false;
  if (/<!--\s*ad-(?:clock:[a-f0-9]+|child-detail:[^>]+)\s*-->/i.test(raw)) return true;
  const parsed = parseClock(raw.replace(/^\s*[-*+]\s+/, ""), cfg);
  return Boolean(parsed?.isAgent);
}

function findManualClockSlot(lines, ownerLine, cfg = {}) {
  const base = indW(lines[ownerLine]);
  let directChildIndentWidth = null;
  let directChildIndent = null;
  let insertAfter = ownerLine;
  for (let i = ownerLine + 1; i < lines.length; i++) {
    if (!lines[i].trim() || BLOCK_ID_RE.test(lines[i].trim())) continue;
    const rawWs = /^\s*/.exec(lines[i])[0];
    const w = rawWs.replace(/\t/g, "    ").length;
    if (w <= base) break;
    if (directChildIndentWidth == null || w < directChildIndentWidth) {
      directChildIndentWidth = w;
      directChildIndent = rawWs;
    }
    insertAfter = i;
  }
  let existingClockIdx = -1;
  for (let i = ownerLine + 1; i <= insertAfter; i++) {
    if (!lines[i].trim()) continue;
    if (indW(lines[i]) !== directChildIndentWidth) continue;
    if (!/^\s*[-*+]\s+⏱/.test(lines[i]) || isAgentClockLine(lines[i], cfg)) continue;
    existingClockIdx = i;
    break;
  }
  return { insertAfter, directChildIndent, existingClockIdx };
}

/**
 * Insert or update the manual `- ⏱` child line under `targetLine` from `parseActualTimeInput()`,
 * preserving any Agent Deck `<!-- ad-clock:... -->` sibling lines.
 */
export function upsertManualActualTimeLines(lines, targetLine, parsed, cfg = {}) {
  if (!Array.isArray(lines) || targetLine == null || targetLine < 0 || targetLine >= lines.length || !parsed) return 0;
  const { insertAfter, directChildIndent, existingClockIdx } = findManualClockSlot(lines, targetLine, cfg);
  const indent = directChildIndent ?? (/^\s*/.exec(lines[targetLine])[0] + "\t");
  const line = parsed.kind === "range"
    ? t("plugin.total_tpl", {
      v0: indent,
      v1: "",
      v2: `${clock(parsed.start)}–${clock(parsed.end)}`,
      v3: durTag(parsed.minutes),
    })
    : t("plugin.clock_duration_only_tpl", {
      v0: indent,
      v1: durTag(parsed.minutes),
    });
  if (existingClockIdx >= 0) {
    if (lines[existingClockIdx] === line) return 0;
    lines[existingClockIdx] = line;
    return 1;
  }
  lines.splice(insertAfter + 1, 0, line);
  return 1;
}

/**
 * String wrapper over `upsertManualActualTimeLines` preserving `\r\n` / `\n` line endings.
 */
export function upsertManualActualTimeLine(text, targetLine, parsed, cfg = {}) {
  const raw = String(text || "");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(raw);
  return upsertManualActualTimeLines(lines, targetLine, parsed, cfg) ? lines.join(eol) : raw;
}

/**
 * Resolve final `dur`, `doneAt`, and `segments` for completed tasks in `prepareSpiralDay()`.
 */
export function settleDoneTasks(items, doneTimesForDay = {}, { playing = false, cfg = null } = {}) {
  for (const tk of items) {
    if (isCountedDoneTask(tk)) {
      const explicitAt = tk.doneAt;
      const recordedDoneAt = doneTimesForDay[tk.label];
      const fallbackAt = tk.stamp ?? (cfg ? normalizePersistedMinute(recordedDoneAt, cfg) : recordedDoneAt);
      const spent = resolveTaskSpentMinutes(tk);
      if (!tk.explicitDur && !tk.actual && spent >= 1) tk.dur = Math.round(spent);
      const workedEnd = tk.worked.length ? tk.worked.at(-1)[1] : null;
      const effClock = resolveEffectiveClock(tk);
      const clockEnd = effClock?.segs?.length ? effClock.segs.at(-1)[1] : null;
      const staleExplicit = Boolean(!tk.actual && tk.worked.length && explicitAt != null && explicitAt <= tk.worked[0][0]);
      tk.doneAt = clockEnd ?? (!staleExplicit ? explicitAt : null) ?? workedEnd ?? fallbackAt ?? null;
      const hasDurationOnlyClock = Boolean(!tk.actual && !tk.worked.length && tk.clock && !tk.clock.segs?.length && tk.clock.total > 0);
      if (tk.actual && tk.worked.length) {
        const all = [...tk.worked, tk.actual].sort((a, b) => a[0] - b[0]);
        tk.segments = [];
        for (const [a, b] of all) {
          const last = tk.segments.at(-1);
          if (last && a <= last[1]) last[1] = Math.max(last[1], b);
          else tk.segments.push([a, b]);
        }
        tk.dur = Math.round(unionMin(tk.segments) + tk.spentBefore);
      } else {
        tk.segments = tk.actual ? [tk.actual] : tk.worked.length ? tk.worked : (!hasDurationOnlyClock && tk.doneAt != null) ? [[Math.max(0, tk.doneAt - tk.dur), tk.doneAt]] : [];
      }
      if (playing) tk._fullSegments = (tk.segments || []).map(([a, b]) => [a, b]);
    } else if (playing && tk.worked) {
      tk._fullWorked = tk.worked.map(([a, b]) => [a, b]);
    }
  }
}

/**
 * Return a predicate recognizing tasks belonging to any subtree linked to an AI session.
 */
export function isAiSubtreeTask(lines, items, auto = new Set()) {
  const root = (n) => {
    let cur = n;
    while (cur > 0 && /^(\s|$)/.test(lines[cur])) cur -= 1;
    return cur;
  };
  const roots = new Set(
    items
      .filter((tk) => tk.kind === "task" && tk.state === "open" && (
        isAutoTask(tk, auto)
        || linkUnder(lines, tk.line)
        || tk.agentKw
        || /\((claude|codex|workbuddy|dsh|antigravity):[0-9a-f]{6,36}\)/i.test(lines[tk.line] || "")
      ))
      .map((tk) => root(tk.line)),
  );
  return (tk) => roots.has(root(tk.line));
}

/**
 * Return human `DOING` tasks newly entering `DOING` compared to `prev`, excluding AI auto-tasks.
 */
export function findBornHumanDoingTasks({ items, prev, auto = new Set() }) {
  return items.filter((i) => isOwnDoingTask(i) && !isAutoTask(i, auto) && !prev?.get(i.label)?.doing && !prev?.get(i.label)?.agentKw);
}

/**
 * Reconcile `cfg.doingTouch` subtree signatures and detect human `DOING` tasks that appear idle
 * or were left open across a system sleep/away gap, excluding AI subtrees and active Pomodoros.
 */
export function reconcileStaleDoingTasks({
  items,
  lines,
  touch = {},
  cfg,
  auto = new Set(),
  activePomoKey = "",
  nowMs = Date.now(),
  lastTickMs = 0,
}) {
  const seen = new Set();
  const candidates = [];
  const ai = isAiSubtreeTask(lines, items, auto);
  const sleepGapMs = lastTickMs > 0 && nowMs - lastTickMs >= STALE_SLEEP_GAP_MS ? nowMs - lastTickMs : 0;
  const staleHours = Number(cfg?.staleHours) || 0;
  const staleMs = staleHours > 0 ? staleHours * 3600e3 : 0;
  let changed = false;
  for (const tk of items) {
    if (!isOwnDoingTask(tk) || isAutoTask(tk, auto) || ai(tk)) continue;
    const k = workKey(tk.label);
    const sig = subtree(lines, tk.line);
    seen.add(k);
    if (!touch[k] || touch[k].sig !== sig) {
      touch[k] = { sig, at: touch[k] && touch[k].sig == null ? touch[k].at : nowMs };
      changed = true;
    }
    if (activePomoKey && k === activePomoKey) continue;
    if (!(staleHours > 0)) continue;
    if (sleepGapMs >= STALE_SLEEP_GAP_MS && touch[k].at <= lastTickMs) {
      const lastActiveAt = Math.min(touch[k].at, lastTickMs);
      candidates.push({
        task: tk,
        key: k,
        reason: "sleep",
        lastActiveAt,
        idleMinutes: Math.max(1, Math.round((nowMs - lastActiveAt) / 60e3)),
      });
    } else if (nowMs - touch[k].at > staleMs) {
      const lastActiveAt = touch[k].at;
      candidates.push({
        task: tk,
        key: k,
        reason: "idle",
        lastActiveAt,
        idleMinutes: Math.max(1, Math.round((nowMs - lastActiveAt) / 60e3)),
      });
    }
  }
  for (const k of Object.keys(touch)) {
    if (!seen.has(k)) {
      delete touch[k];
      changed = true;
    }
  }
  return { stale: candidates.map((c) => c.task), candidates, changed };
}
