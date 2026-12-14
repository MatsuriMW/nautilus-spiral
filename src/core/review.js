import { projectDeckWork } from "./deck-work.js";
import {
  buildProjectDeepInsights,
  computeProjectDeltas,
  computeProjectSwitchingMetrics,
  formatProjectReviewPromptLines,
  resolveDeckProject,
} from "./deck-projects.js";
import { t } from "../i18n/index.js";
import { DEFAULTS, REVIEW_REASON_MAP, getReviewReasons } from "./constants.js";
import { aiAgent, aiFor, fmtTok, projectAiDay, tokUsed } from "./ai-core.js";
import { isCarriedOverLabel, isCountedDoneTask, isReviewItem, isScheduledTask, mainOf, markMain, parseJournal, parseLink, subtree } from "./journal.js";
import { AI_PROJ_OTHER_KEY, extractAiProjectName, normalizeAiProjectName } from "./overview.js";
import { pathBase, splitList } from "./path-utils.js";
import { applyWork, hasRecordedTaskWork, isAutoTask, pastGaps, resolveTaskActualMinutes, resolveTaskWorkSegments } from "./schedule.js";
import { resolveDayBounds, cleanLabel, dayCutoffMinutes, dur, isoWeekFromDayStr, subtract, unionMin, unionSegs, workKey } from "./time.js";
import { splitLines } from "./tokens.js";

/**
 * Resolve the list of deviation reasons by combining localized built-in reasons
 * with any unique custom tags configured in `cfg.reviewCustomReasons`.
 */
export function resolveReviewReasons(cfg = DEFAULTS) {
  const list = getReviewReasons().map((r) => ({ ...r, custom: false }));
  const seen = new Set();
  for (const r of list) {
    seen.add(String(r.id).toLowerCase());
    seen.add(String(r.label).toLowerCase());
  }
  for (const raw of splitList(cfg?.reviewCustomReasons)) {
    const tok = String(raw || "").trim();
    const low = tok.toLowerCase();
    if (!tok || seen.has(low)) continue;
    seen.add(low);
    list.push({ id: tok, label: tok, custom: true });
  }
  return list;
}

/**
 * Resolve a stored reason ID to its localized display label, keeping legacy built-in IDs
 * and removed custom tags readable across reloads and locale switches.
 */
export function resolveReviewReasonLabel(reasonId, cfg = DEFAULTS) {
  const id = String(reasonId || "").trim();
  if (!id) return "";
  if (REVIEW_REASON_MAP[id]) return REVIEW_REASON_MAP[id];
  const hit = resolveReviewReasons(cfg).find((r) => r.id === id);
  return hit ? hit.label : id;
}

/**
 * Default AI review instruction header used when `cfg.reviewAiPrompt` is blank.
 */
export function defaultReviewAiPrompt() {
  return [
    t("review.please_review_these_real_time"),
    t("review.1_identify_which_task_categories"),
    t("review.2_diagnose_mainline_plan_alignment"),
    t("review.3_suggest_3_concrete_scheduling"),
  ].join("\n");
}

export function extractCats(rawLine) {
  const raw = String(rawLine || "");
  const tags = [...raw.matchAll(/#([^\s#[\],，。;；:：]+)/gu)].map((m) => "#" + m[1]);
  const links = [...raw.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter((x) => !/^\d{4}[-_]\d{2}[-_]\d{2}$/.test(x));
  return [...new Set([...tags, ...links])];
}

export function calibratedEstimate(rawLine, estMin, catMap) {
  if (!rawLine || !(estMin > 0) || !catMap) return null;
  let best = null;
  for (const cat of extractCats(rawLine)) {
    const stat = catMap[cat];
    if (!stat || !(stat.n >= 2) || !(stat.ratio > 0) || Math.abs(stat.ratio - 1) < 0.15) continue;
    if (!best || stat.n > best.n || (stat.n === best.n && Math.abs(Math.log(stat.ratio)) > Math.abs(Math.log(best.ratio)))) {
      best = { cat, ratio: stat.ratio, n: stat.n, calibratedMin: Math.max(1, Math.round(estMin * stat.ratio)) };
    }
  }
  return best;
}

function extractJournalExcerpt(lines = [], lineIdx = -1) {
  if (lineIdx == null || lineIdx < 0 || lineIdx >= lines.length) return "";
  let found = "";
  for (const subLine of splitLines(subtree(lines, lineIdx))) {
    const s = subLine.trim();
    const m = /^[-*+]\s+(?:💬\s*(?:(?:第\d+轮|Round\s+\d+)[：:]\s*)?|(?:第\d+轮|Round\s+\d+)[：:]\s*)(.+)$/u.exec(s);
    if (!m) continue;
    const body = m[1].replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1").replace(/^结论[：:]\s*/u, "").trim();
    if (body) found = body;
  }
  return found.length > 120 ? `${found.slice(0, 119).trimEnd()}…` : found;
}

export function correlateDayAgentSessions(items = [], lines = [], aiDay = null, deckBindings = null, autoSet = null, continuations = [], projectRegistry = null) {
  const bindings = typeof deckBindings?.entries === "function"
    ? new Map(deckBindings.entries())
    : new Map(deckBindings && typeof deckBindings === "object" ? Object.entries(deckBindings) : []);
  const sessions = Array.isArray(aiDay?.list) ? aiDay.list.filter((s) => s && s.sid) : [];
  const sessBySid = new Map(sessions.map((s) => [s.sid, s]));
  const bindingsByBlock = new Map();
  const bindingsByKey = new Map();
  const normTaskKey = (v) => workKey(cleanLabel(String(v || "")).replace(/^🤖\s*/, ""));
  for (const [sid, rec] of bindings) {
    if (!rec || rec.skip || rec.gone) continue;
    if (rec.blockId) {
      let arr = bindingsByBlock.get(rec.blockId);
      if (!arr) bindingsByBlock.set(rec.blockId, arr = []);
      arr.push([sid, rec]);
    }
    const bk = normTaskKey(rec.key || rec.label);
    if (bk) {
      let arr = bindingsByKey.get(bk);
      if (!arr) bindingsByKey.set(bk, arr = []);
      arr.push([sid, rec]);
    }
  }
  const resolvePrefix = (pref) => {
    if (!pref) return [];
    const out = new Set();
    for (const sid of sessBySid.keys()) if (sid === pref || sid.startsWith(pref)) out.add(sid);
    for (const sid of bindings.keys()) if (sid === pref || sid.startsWith(pref)) out.add(sid);
    return [...out];
  };
  const targets = items.filter((tk) => ((isScheduledTask(tk) && !isReviewItem(tk)) || tk.kind === "event"));
  const explicitSidsByTask = new Map();
  const continued = new Set(continuations.map(row => row.continuationSid));
  const explicitClaimed = new Set(continued);
  for (const tk of targets) {
    const sids = new Set();
    const raw = tk.line != null ? (lines[tk.line] || "") : "";
    const bm = /\^([a-z0-9-]+)\s*$/i.exec(raw.trimEnd());
    if (bm && bindingsByBlock.has(bm[1])) {
      for (const [sid] of bindingsByBlock.get(bm[1])) sids.add(sid);
    }
    const tkKey = normTaskKey(tk.label);
    if (tkKey && bindingsByKey.has(tkKey)) {
      for (const [sid] of bindingsByKey.get(tkKey)) sids.add(sid);
    }
    if (tk.line != null && tk.line < lines.length) {
      const sub = subtree(lines, tk.line);
      for (const subLine of splitLines(sub)) {
        const lnk = parseLink(subLine);
        if (lnk?.sid) sids.add(lnk.sid);
        for (const am of subLine.matchAll(/<!--\s*ad-clock:([a-z0-9-]+)\s*-->/ig)) {
          for (const sid of resolvePrefix(am[1])) sids.add(sid);
        }
      }
    }
    for (const sid of sids) explicitClaimed.add(sid);
    explicitSidsByTask.set(tk, sids);
  }

  const taskAiMap = new Map();
  const sessionTasks = new Map();
  for (const tk of targets) {
    const sids = new Set(explicitSidsByTask.get(tk) || []);
    const segs = unionSegs([...(tk.worked || []), ...(tk.state === "done" && tk.actual ? [tk.actual] : [])]);
    if (segs.length && sessions.length) {
      for (const x of aiFor(segs, sessions, tk.label)) {
        if (x.related && !explicitClaimed.has(x.sid)) sids.add(x.sid);
      }
    }
    let turns = 0, tokens = 0, fallbackMin = 0;
    const matchedSegs = [];
    const agentSet = new Set();
    for (const sid of sids) {
      const s = sessBySid.get(sid);
      const rec = bindings.get(sid);
      const aId = s ? aiAgent(s) : rec?.agent;
      if (aId) agentSet.add(aId);
      turns += Number(s?.turns) || Number(rec?.lastRounds) || 0;
      if (s) tokens += tokUsed(s);
      if (Array.isArray(s?.segs) && s.segs.length) matchedSegs.push(...s.segs);
      else fallbackMin += Number(s?.min) || Number(rec?.min) || 0;
      let list = sessionTasks.get(sid);
      if (!list) sessionTasks.set(sid, list = []);
      list.push(tk);
    }
    const min = matchedSegs.length ? Math.round(unionMin(matchedSegs)) : Math.round(fallbackMin);
    const aiAssisted = Boolean((tk._aiMin || 0) > 0 || (tk._aiTok || 0) > 0 || tk._hasChildAiWork || tk.auto || sids.size > 0);
    taskAiMap.set(tk, { sids, sessions: sids.size, turns, tokens, min, agents: [...agentSet], aiAssisted });
  }

  const isPlannedTask = (tk) => {
    if (!tk || (tk.kind !== "task" && tk.kind !== "event")) return false;
    return !isAutoTask(tk, autoSet);
  };
  const sessionAlignments = sessions.map((s) => {
    const linked = sessionTasks.get(s.sid) || [];
    let bucket = "unlinked";
    if (linked.some((tk) => tk.main || tk.mainA)) bucket = "mainline";
    else if (linked.some(isPlannedTask)) bucket = "planned";
    else if (linked.length || continued.has(s.sid)) bucket = "unplannedTask";
    const dir = s.dir || (s.cwd ? pathBase(s.cwd) : "") || "?";
    const resolved = resolveDeckProject(projectRegistry, { cwd: s.cwd, dir, proj: s.proj, project: s.project, sid: s.sid });
    const project = resolved.hidden
      ? ""
      : (resolved.name || normalizeAiProjectName(s.proj || s.project || dir)
        || extractAiProjectName(linked[0]?.label || "")
        || extractAiProjectName(s.title || ""));
    const hi = s.sid && projectRegistry?.sessionHighlights?.[s.sid] ? projectRegistry.sessionHighlights[s.sid] : null;
    const excerpt = hi?.excerpt || (linked[0] ? extractJournalExcerpt(lines, linked[0].line) : "");
    return {
      session: s,
      bucket,
      agentMin: Number(s.min) > 0 ? Number(s.min) : Math.round(unionMin(s.segs || [])),
      tokens: tokUsed(s),
      turns: Number(s.turns) || 0,
      dir,
      project,
      hidden: Boolean(resolved.hidden),
      projectInfo: resolved.info || null,
      excerpt,
      model: s.model || hi?.model || "",
      err: Boolean(hi?.err),
      limit: Boolean(hi?.limit),
      liveBlocker: Boolean(hi?.liveBlocker),
      isCrossDay: Boolean(aiDay?.deckBlockKeys?.[s.sid]),
    };
  });
  return { taskAiMap, sessionAlignments };
}

export function computeHourlyConcurrency(sessions = [], lo = 0, hi = 1440) {
  const clipped = [];
  for (const s of sessions || []) {
    for (const [ra, rb] of s?.segs || []) {
      const a = Math.max(lo, ra), b = Math.min(hi, rb);
      if (b > a) clipped.push([a, b]);
    }
  }
  const byHour = new Map();
  if (!clipped.length) return { concurrentMin: 0, maxConcurrent: 0, byHour };

  const sweep = (events) => {
    events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let active = 0, prev = events[0][0], conc = 0, peak = 0;
    for (const [pos, delta] of events) {
      if (pos > prev && active >= 2) conc += pos - prev;
      active += delta;
      if (active > peak) peak = active;
      prev = pos;
    }
    return { concurrentMin: Math.round(conc), maxConcurrent: peak };
  };

  const dayEvents = [];
  const hourEvents = new Map();
  for (const [a, b] of clipped) {
    dayEvents.push([a, 1], [b, -1]);
    let cur = a;
    while (cur < b) {
      const hAbs = Math.floor(cur / 60);
      const nextBound = Math.min(b, (hAbs + 1) * 60);
      const h = ((hAbs % 24) + 24) % 24;
      let ev = hourEvents.get(h);
      if (!ev) hourEvents.set(h, ev = []);
      ev.push([cur, 1], [nextBound, -1]);
      cur = nextBound;
    }
  }
  const dayRes = sweep(dayEvents);
  for (const [h, ev] of hourEvents) byHour.set(h, sweep(ev));
  return { ...dayRes, byHour };
}

export function buildPeriodReview(daySnapshots = [], cfg = DEFAULTS, opts = {}) {
  const mode = opts.mode || "week";
  const projectRegistry = opts.projectRegistry || null;
  const reasons = opts.reasons || {};
  const autoKeysByDay = opts.autoKeysByDay || {};
  const rows = [];
  const taskWorkRows = [];
  const dailyBudget = [];
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, workMin: 0, mainMin: 0, aiMin: 0, aiConcurrentMin: 0, maxConcurrent: 0, unrecordedMin: 0 }));
  const rolloverMap = new Map();
  let plannedTotal = 0, plannedDone = 0, unplannedDone = 0, totalDoneTasks = 0;
  let mainDays = 0, mainDone = 0, mainTotal = 0;
  let activeDays = 0;
  let totalSegs = 0, totalSegMin = 0, taskWithSegCount = 0;
  let pomoDoneCount = 0, pomoInterruptedCount = 0;
  let eventCount = 0, freeBlockSum = 0, freeBlockCount = 0;
  let totalAiTokensFromDays = 0;
  let totalPrompts = 0, totalCalls = 0, totalCached = 0;
  let aiSessionsTotal = 0, aiSessMinTotal = 0, aiSessTokTotal = 0, aiSessTurnsTotal = 0;
  const alignBuckets = {
    mainline: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    planned: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    journaledAi: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    unlinked: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
  };
  const driftDirs = new Map();
  const projectsMap = new Map();
  const periodSessionRecords = [];
  const dailyProjectRows = [];
  const recentDone = [];
  const unlinkedHighTurns = [];
  let aiConcurrentMin = 0, aiMaxConcurrent = 0, coActiveMin = 0, bgAiMin = 0;
  const highParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };
  const lowParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };

  const clipSegs = (segs, lo, hi) => (segs || []).map(([a, b]) => [Math.max(lo, a), Math.min(hi, b)]).filter(([a, b]) => b > a);
  const addHourly = (segs, field, lo, hi) => {
    for (const [ra, rb] of clipSegs(segs, lo, hi)) {
      let cur = ra;
      while (cur < rb) {
        const hIdxAbs = Math.floor(cur / 60);
        const hEnd = Math.min(rb, (hIdxAbs + 1) * 60);
        const h = ((hIdxAbs % 24) + 24) % 24;
        hourly[h][field] += hEnd - cur;
        cur = hEnd;
      }
    }
  };
  const resolveHumanAiAttribution = (tk, ta, totalMin, preferAiWhenUnassigned = false) => {
    let hMin = Math.round(tk._humanMin || 0);
    let aMin = Math.round(tk._aiMin || 0);
    const aTok = Math.max(tk._aiTok || 0, ta.tokens || 0);
    if (aMin === 0 && ta.min > 0) aMin = ta.min;
    if (totalMin > 0 && hMin + aMin === 0) {
      if (preferAiWhenUnassigned && tk.auto) aMin = totalMin;
      else hMin = totalMin;
    }
    return { hMin, aMin, aTok, aiAssisted: Boolean(ta.aiAssisted || aMin > 0 || aTok > 0) };
  };
  const isoWeekOf = (snap) => isoWeekFromDayStr(snap.dateStr || snap.dayKey || "", cfg.format || "YYYY_MM_DD");

  for (const snap of daySnapshots) {
    const dayKey = snap.dayKey;
    const dateStr = snap.dateStr || dayKey;
    const content = snap.content || "";
    const bounds = snap.bounds || {};
    const { start: S1, end: E1 } = resolveDayBounds({
      dayStart: cfg.dayStart ?? 8,
      dayEnd: cfg.dayEnd ?? 32,
      dayBounds: { [dayKey]: bounds },
    }, dayKey);
    const dayLo = Math.min(S1, dayCutoffMinutes(cfg));
    const recHi = Math.max(E1, dayLo + 1440);
    const upto = snap.isToday && snap.now != null ? Math.min(Math.max(snap.now, S1), E1) : E1;
    const recUpto = snap.isToday && snap.now != null ? Math.min(Math.max(snap.now, dayLo), recHi) : recHi;
    const lines = content ? splitLines(content) : [];
    const items = content ? parseJournal(content, cfg) : [];
    const M = mainOf(cfg.showMain !== false ? content : "");
    markMain(items, M);
    for (const e of snap.calItems || []) {
      const dup = items.some((i) => i.kind === "event" && Math.abs(i.start - e.start) <= 5 && (i.label.includes(e.label) || e.label.includes(i.label)));
      if (!dup) items.push({ ...e });
    }
    const dayAi = snap.aiDay ? projectAiDay(snap.aiDay, cfg) : null;
    const continuations = dayAi?._fromDeck ? projectDeckWork(items, lines, dayAi) : [];
    const dayCfg = { ...cfg, workLog: opts.fullWorkLog || { [dayKey]: snap.workLog || {} } };
    applyWork(items, dayCfg, dayKey, snap.isToday && snap.now != null ? snap.now : E1, snap.isToday ? 0 : -1, bounds);

    const autoSet = new Set(autoKeysByDay[dayKey] || []);
    const dayAiTok = dayAi ? tokUsed(dayAi) : 0;
    totalAiTokensFromDays += dayAiTok;
    totalPrompts += Number(dayAi?.prompts) || 0;
    totalCalls += Number(dayAi?.calls) || 0;
    totalCached += Number(dayAi?.cached) || 0;
    const { taskAiMap, sessionAlignments } = correlateDayAgentSessions(items, lines, dayAi, snap.deckBindings, autoSet, continuations, projectRegistry);
    const dayProjMap = new Map();
    for (const sa of sessionAlignments) {
      aiSessionsTotal++;
      aiSessMinTotal += sa.agentMin;
      aiSessTokTotal += sa.tokens;
      aiSessTurnsTotal += sa.turns;
      const bKey = sa.bucket === "mainline" ? "mainline" : sa.bucket === "planned" ? "planned" : sa.bucket === "unplannedTask" ? "journaledAi" : "unlinked";
      const bk = alignBuckets[bKey];
      bk.sessions++; bk.agentMin += sa.agentMin; bk.tokens += sa.tokens; bk.turns += sa.turns;
      if (sa.hidden) continue;
      periodSessionRecords.push({
        dayKey,
        dateStr,
        sid: sa.session?.sid || "",
        agent: sa.session ? aiAgent(sa.session) : "",
        model: sa.model || "",
        turns: sa.turns,
        agentMin: sa.agentMin,
        tokens: sa.tokens,
        project: sa.project || "",
        dir: sa.dir || "",
        title: sa.session?.title || (sa.session?.text || "").split(" / ")[0] || sa.dir || "",
        excerpt: sa.excerpt || "",
        err: Boolean(sa.err),
        limit: Boolean(sa.limit),
        liveBlocker: Boolean(sa.liveBlocker),
        isCrossDay: Boolean(sa.isCrossDay),
      });
      if (sa.project) {
        const dp = dayProjMap.get(sa.project) || { key: sa.project, name: sa.project, min: 0, segs: [] };
        dp.min += sa.agentMin;
        if (Array.isArray(sa.session?.segs)) dp.segs.push(...sa.session.segs);
        dayProjMap.set(sa.project, dp);
      }
      const pKey = sa.project || AI_PROJ_OTHER_KEY;
      const pRec = projectsMap.get(pKey) || {
        key: pKey,
        name: sa.project || t("overview.ai_proj_untagged"),
        agentMin: 0,
        tokens: 0,
        sessions: 0,
        turns: 0,
        mainlineMin: 0,
        plannedMin: 0,
        journaledAiMin: 0,
        unlinkedMin: 0,
        priority: sa.projectInfo?.priority || "",
        pinned: Boolean(sa.projectInfo?.pinned),
        cwd: sa.projectInfo?.cwd || sa.session?.cwd || "",
        notePath: sa.projectInfo?.notePath || "",
        goals: sa.projectInfo?.goals || "",
        nonGoals: sa.projectInfo?.nonGoals || "",
        ruleSummary: sa.projectInfo?.ruleSummary || "",
        ruleFile: sa.projectInfo?.ruleFile || "",
        hasLiveBlocker: Boolean(sa.projectInfo?.hasLiveBlocker),
      };
      if (sa.projectInfo) {
        if (!pRec.priority && sa.projectInfo.priority) pRec.priority = sa.projectInfo.priority;
        if (sa.projectInfo.pinned) pRec.pinned = true;
        if (!pRec.cwd && sa.projectInfo.cwd) pRec.cwd = sa.projectInfo.cwd;
        if (!pRec.notePath && sa.projectInfo.notePath) pRec.notePath = sa.projectInfo.notePath;
        if (!pRec.goals && sa.projectInfo.goals) pRec.goals = sa.projectInfo.goals;
        if (!pRec.nonGoals && sa.projectInfo.nonGoals) pRec.nonGoals = sa.projectInfo.nonGoals;
        if (!pRec.ruleSummary && sa.projectInfo.ruleSummary) pRec.ruleSummary = sa.projectInfo.ruleSummary;
        if (!pRec.ruleFile && sa.projectInfo.ruleFile) pRec.ruleFile = sa.projectInfo.ruleFile;
        if (sa.projectInfo.hasLiveBlocker) pRec.hasLiveBlocker = true;
      }
      pRec.sessions++;
      pRec.agentMin += sa.agentMin;
      pRec.tokens += sa.tokens;
      pRec.turns += sa.turns;
      if (bKey === "mainline") pRec.mainlineMin += sa.agentMin;
      else if (bKey === "planned") pRec.plannedMin += sa.agentMin;
      else if (bKey === "journaledAi") pRec.journaledAiMin += sa.agentMin;
      else pRec.unlinkedMin += sa.agentMin;
      projectsMap.set(pKey, pRec);
      if (bKey === "unlinked") {
        const dirKey = sa.project || sa.dir;
        const dRec = driftDirs.get(dirKey) || { dir: dirKey, sessions: 0, agentMin: 0, tokens: 0 };
        dRec.sessions++; dRec.agentMin += sa.agentMin; dRec.tokens += sa.tokens;
        driftDirs.set(dirKey, dRec);
      }
      if ((bKey === "journaledAi" || bKey === "unlinked") && sa.turns >= 10) {
        unlinkedHighTurns.push({
          sid: sa.session.sid,
          agent: sa.session.agent || "claude",
          title: sa.session.title || (sa.session.text || "").split(" / ")[0] || sa.dir,
          dir: sa.project || sa.dir,
          day: dayKey,
          turns: sa.turns,
          agentMin: sa.agentMin,
          tokens: sa.tokens,
        });
      }
    }

    const gameSegs = (snap.gameSegs || []).map(([a, b]) => [a, b]).filter(([a, b]) => b > a);
    const pomoDone = snap.pomoDone || [];
    const pomoInt = snap.pomoInterrupted || [];
    pomoDoneCount += pomoDone.length;
    pomoInterruptedCount += pomoInt.length;
    const prevTotalSegs = totalSegs, prevTotalSegMin = totalSegMin;

    const mainSegs = [], taskSegs = [], eventSegs = [], reviewSegs = [];
    for (const tk of items) {
      const ta = taskAiMap.get(tk) || { sids: new Set(), sessions: 0, turns: 0, tokens: 0, min: 0, agents: [], aiAssisted: false };
      if (tk.kind === "event") {
        eventCount++;
        const eSegs = [[tk.start, tk.end]].filter(([a, b]) => b > a);
        eventSegs.push(...eSegs);
        const actual = resolveTaskActualMinutes(tk);
        if ((tk.clock || tk._hasChildAiWork) && actual >= 1) {
          const est = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
          const cats = extractCats(lines[tk.line] || "");
          const { hMin, aMin, aTok, aiAssisted } = resolveHumanAiAttribution(tk, ta, actual, false);
          const rk = `${dayKey}|${tk.label}`;
          const row = {
            day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "event",
            est, actual, humanMin: hMin, aiMin: aMin, aiTok: aTok,
            aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
            variance: actual - est, ratio: actual / est, cats, reasonKey: rk, reason: reasons[rk] || "", weekLabel: isoWeekOf(snap),
          };
          rows.push(row);
          taskWorkRows.push(row);
        }
        continue;
      }
      if (tk.kind !== "task") continue;
      if (tk.substep) continue;
      if (isReviewItem(tk) && tk.state === "done") {
        const rSegs = tk.actual ? [tk.actual] : (tk.worked || []);
        reviewSegs.push(...rSegs);
        continue;
      }
      if (tk.game && tk.state === "done" && !(tk.est > 0)) {
        const gSegs = tk.actual ? [tk.actual] : (tk.worked || []);
        gameSegs.push(...gSegs);
        continue;
      }
      const isAuto = isAutoTask(tk, autoSet);
      if (!tk.container && !isReviewItem(tk)) {
        const isPlanned = !isAuto && (tk.explicitDur || tk.est > 0 || tk.main || tk.mainA || tk.prio);
        if (tk.state === "done") {
          totalDoneTasks++;
          if (isPlanned) { plannedTotal++; plannedDone++; }
          else unplannedDone++;
        } else if (isPlanned) {
          plannedTotal++;
        }
        if (!isAuto && tk.label) {
          const carried = isCarriedOverLabel(tk.label);
          const baseKey = workKey(cleanLabel(tk.label));
          if (baseKey) {
            let entry = rolloverMap.get(baseKey);
            if (!entry) {
              entry = { key: baseKey, label: baseKey, days: new Set(), explicitCarries: 0, done: false, isMain: false, latestDay: dayKey, latestDateStr: dateStr, path: snap.path || "", line: tk.line ?? 0 };
              rolloverMap.set(baseKey, entry);
            }
            if (tk.main || tk.mainA) entry.isMain = true;
            entry.days.add(dayKey);
            if (carried) entry.explicitCarries++;
            if (dayKey >= entry.latestDay) {
              entry.latestDay = dayKey;
              entry.latestDateStr = dateStr;
              entry.done = tk.state === "done";
              entry.path = snap.path || entry.path;
              entry.line = tk.line ?? entry.line;
            }
          }
        }
      }

      const workSegs = unionSegs(resolveTaskWorkSegments(tk));
      if (workSegs.length) {
        totalSegs += workSegs.length;
        totalSegMin += unionMin(workSegs);
        taskWithSegCount++;
      }
      if (!tk.auto && workSegs.length) {
        if (tk.main || tk.mainA) mainSegs.push(...workSegs);
        else taskSegs.push(...workSegs);
      }

      const spentAny = resolveTaskActualMinutes(tk);
      if (!isAuto && !tk.container && !isReviewItem(tk) && isCountedDoneTask(tk) && tk.label) {
        recentDone.push({
          day: dayKey,
          dateStr,
          path: snap.path || "",
          line: tk.line ?? 0,
          label: cleanLabel(tk.label) || tk.label,
          main: Boolean(tk.main || tk.mainA),
          actual: spentAny,
        });
      }
      const cats = extractCats(lines[tk.line] || "");
      const { hMin, aMin, aTok, aiAssisted } = resolveHumanAiAttribution(tk, ta, spentAny, true);
      const rk = `${dayKey}|${tk.label}`;
      if (!isAuto && isCountedDoneTask(tk) && tk.est > 0 && hasRecordedTaskWork(tk) && spentAny >= 1) {
        const row = {
          day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "task",
          est: tk.est, actual: spentAny, humanMin: hMin, aiMin: aMin, aiTok: aTok,
          aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
          variance: spentAny - tk.est, ratio: spentAny / tk.est, cats, reasonKey: rk, reason: reasons[rk] || "", weekLabel: isoWeekOf(snap),
        };
        rows.push(row);
        taskWorkRows.push(row);
      } else if (spentAny >= 1 || ta.sessions > 0) {
        taskWorkRows.push({
          day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "task",
          est: isAuto ? null : (tk.est || null), actual: spentAny, humanMin: hMin, aiMin: aMin, aiTok: aTok,
          aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
          variance: null, ratio: null, cats, reasonKey: rk, reason: reasons[rk] || "", weekLabel: isoWeekOf(snap),
        });
      }
    }

    const mLog = snap.mainLog;
    if (M.total > 0) { mainDays++; mainTotal += M.total; mainDone += M.done; }
    else if (mLog && mLog.total > 0) { mainDays++; mainTotal += mLog.total; mainDone += (mLog.done || 0); }

    const evFree = E1 > S1 ? subtract([[S1, E1]], unionSegs(eventSegs)) : [];
    for (const [fa, fb] of evFree) {
      if (fb - fa >= 5) { freeBlockSum += fb - fa; freeBlockCount++; }
    }

    const dayMainSegs = clipSegs(unionSegs(mainSegs), dayLo, recUpto);
    const dayTaskSegs = clipSegs(subtract(unionSegs(taskSegs), dayMainSegs), dayLo, recUpto);
    const dayEventSegs = clipSegs(subtract(unionSegs(eventSegs), unionSegs([...dayMainSegs, ...dayTaskSegs])), dayLo, recUpto);
    const dayRevSegs = clipSegs(unionSegs(reviewSegs), dayLo, recUpto);
    const dayAiSegs = clipSegs(unionSegs(dayAi?.segs || []), dayLo, recUpto);
    const dayGameSegs = clipSegs(unionSegs(gameSegs), dayLo, recUpto);
    const allRecorded = unionSegs([...dayMainSegs, ...dayTaskSegs, ...dayEventSegs, ...dayRevSegs, ...dayAiSegs, ...dayGameSegs]);
    const gapSegs = upto > S1 ? pastGaps(S1, E1, upto, allRecorded) : [];

    const humanFocusSegs = unionSegs([...dayMainSegs, ...dayTaskSegs]);
    const coActiveSegs = subtract(dayAiSegs, subtract(dayAiSegs, humanFocusSegs));
    coActiveMin += Math.round(unionMin(coActiveSegs));
    bgAiMin += Math.round(unionMin(subtract(dayAiSegs, humanFocusSegs)));

    const dayConc = computeHourlyConcurrency(dayAi?.list || [], dayLo, recUpto);
    aiConcurrentMin += dayConc.concurrentMin;
    if (dayConc.maxConcurrent > aiMaxConcurrent) aiMaxConcurrent = dayConc.maxConcurrent;
    for (const [h, hc] of dayConc.byHour) {
      hourly[h].aiConcurrentMin += hc.concurrentMin;
      if (hc.maxConcurrent > hourly[h].maxConcurrent) hourly[h].maxConcurrent = hc.maxConcurrent;
    }

    const daySegsCount = totalSegs - prevTotalSegs;
    const daySegsMin = totalSegMin - prevTotalSegMin;
    dailyProjectRows.push({ dayKey, dateStr, projects: [...dayProjMap.values()], humanSegs: daySegsCount, humanSegMin: daySegsMin });
    if (dayConc.concurrentMin >= 15) {
      highParStats.days++; highParStats.segs += daySegsCount; highParStats.segMin += daySegsMin;
      highParStats.pomoDone += pomoDone.length; highParStats.pomoInt += pomoInt.length;
    } else if ((dayAi?.wall || 0) > 0 || daySegsCount > 0) {
      lowParStats.days++; lowParStats.segs += daySegsCount; lowParStats.segMin += daySegsMin;
      lowParStats.pomoDone += pomoDone.length; lowParStats.pomoInt += pomoInt.length;
    }

    const dMain = Math.round(unionMin(dayMainSegs));
    const dTasks = Math.round(unionMin(dayTaskSegs));
    const dEvents = Math.round(unionMin(dayEventSegs));
    const dAiWall = Math.round(dayAi?.wall ?? unionMin(dayAiSegs));
    const dAiAgent = Math.round(dayAi?.agent ?? dAiWall);
    const dRev = Math.round(unionMin(dayRevSegs));
    const dGames = Math.round(unionMin(dayGameSegs));
    const dUnrec = Math.round(unionMin(gapSegs));
    const dRecorded = dMain + dTasks + dEvents + dAiWall + dRev + dGames;
    if (dRecorded > 0 || items.length > 0) activeDays++;
    dailyBudget.push({ dayKey, dateStr, mainline: dMain, tasks: dTasks, events: dEvents, aiWall: dAiWall, aiAgent: dAiAgent, reviewCards: dRev, games: dGames, unrecorded: dUnrec });

    addHourly(dayMainSegs, "mainMin", dayLo, recUpto);
    addHourly(humanFocusSegs, "workMin", dayLo, recUpto);
    addHourly(dayAiSegs, "aiMin", dayLo, recUpto);
    addHourly(gapSegs, "unrecordedMin", S1, upto);
  }

  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.ratio).sort((a, b) => a - b);
  const byCatMap = new Map();
  for (const r of rows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c) || { n: 0, e: 0, a: 0, humanMin: 0, aiMin: 0, aiTok: 0 };
      v.n++; v.e += r.est; v.a += r.actual;
      byCatMap.set(c, v);
    }
  }
  for (const r of taskWorkRows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c);
      if (!v) continue;
      v.humanMin += r.humanMin || 0;
      v.aiMin += r.aiMin || 0;
      v.aiTok += r.aiTok || 0;
    }
  }
  const catMap = {};
  const byCat = [...byCatMap].map(([cat, v]) => {
    const ratio = v.e > 0 ? v.a / v.e : 1;
    const rec = { cat, n: v.n, e: v.e, a: v.a, ratio, humanMin: v.humanMin, aiMin: v.aiMin, aiTok: v.aiTok };
    catMap[cat] = rec;
    return rec;
  }).sort((x, y) => y.n - x.n || Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio)));

  const overRows = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => (y.actual - y.est) - (x.actual - x.est));
  const underRows = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => (x.actual - x.est) - (y.actual - y.est));

  const timeBudget = {
    mainline: dailyBudget.reduce((n, d) => n + d.mainline, 0),
    tasks: dailyBudget.reduce((n, d) => n + d.tasks, 0),
    events: dailyBudget.reduce((n, d) => n + d.events, 0),
    aiWall: dailyBudget.reduce((n, d) => n + d.aiWall, 0),
    aiAgent: dailyBudget.reduce((n, d) => n + d.aiAgent, 0),
    reviewCards: dailyBudget.reduce((n, d) => n + d.reviewCards, 0),
    games: dailyBudget.reduce((n, d) => n + d.games, 0),
    unrecorded: dailyBudget.reduce((n, d) => n + d.unrecorded, 0),
    daily: dailyBudget,
  };
  timeBudget.recordedTotal = timeBudget.mainline + timeBudget.tasks + timeBudget.events + timeBudget.aiWall + timeBudget.reviewCards + timeBudget.games;
  timeBudget.spanTotal = timeBudget.recordedTotal + timeBudget.unrecorded;

  const rollovers = [...rolloverMap.values()]
    .map((x) => ({
      key: x.key,
      label: x.label,
      daysSeen: x.days.size,
      carryCount: Math.max(x.days.size - 1, x.explicitCarries),
      done: x.done,
      isMain: Boolean(x.isMain),
      latestDay: x.latestDay,
      latestDateStr: x.latestDateStr,
      path: x.path,
      line: x.line,
    }))
    .filter((x) => x.carryCount >= 1)
    .sort((a, b) => Number(a.done) - Number(b.done) || b.carryCount - a.carryCount || b.daysSeen - a.daysSeen);

  const taskHumanMin = taskWorkRows.reduce((n, r) => n + (r.humanMin || 0), 0);
  const taskAiMin = taskWorkRows.reduce((n, r) => n + (r.aiMin || 0), 0);
  const taskAiTok = taskWorkRows.reduce((n, r) => n + (r.aiTok || 0), 0);

  const reasonCounts = new Map();
  for (const r of rows) {
    const label = resolveReviewReasonLabel(r.reason, cfg);
    if (!r.reason || !label) continue;
    const prev = reasonCounts.get(r.reason) || { id: r.reason, label, count: 0, totalVariance: 0 };
    prev.count++;
    prev.totalVariance += r.variance;
    reasonCounts.set(r.reason, prev);
  }

  const weekMap = new Map();
  const trendSource = Array.isArray(opts.weeklyRows) ? opts.weeklyRows : rows;
  for (const r of trendSource) {
    const wk = r.weekLabel || "—";
    const cur = weekMap.get(wk) || { weekLabel: wk, n: 0, sumE: 0, sumA: 0 };
    cur.n++; cur.sumE += r.est; cur.sumA += r.actual;
    weekMap.set(wk, cur);
  }
  const weeklyTrend = [...weekMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([, v]) => ({ ...v, ratio: v.sumE > 0 ? v.sumA / v.sumE : 1 }));

  const peakHours = [...hourly].filter((h) => h.workMin > 0).sort((a, b) => b.workMin - a.workMin).slice(0, 3);
  const gapHours = [...hourly].filter((h) => h.unrecordedMin > 0).sort((a, b) => b.unrecordedMin - a.unrecordedMin).slice(0, 3);
  const pomoTotal = pomoDoneCount + pomoInterruptedCount;

  const alignedMin = alignBuckets.mainline.agentMin + alignBuckets.planned.agentMin;
  const journaledMin = alignedMin + alignBuckets.journaledAi.agentMin;
  const adHocBucket = {
    sessions: alignBuckets.journaledAi.sessions + alignBuckets.unlinked.sessions,
    agentMin: alignBuckets.journaledAi.agentMin + alignBuckets.unlinked.agentMin,
    tokens: alignBuckets.journaledAi.tokens + alignBuckets.unlinked.tokens,
    turns: alignBuckets.journaledAi.turns + alignBuckets.unlinked.turns,
  };
  const alignmentDenom = aiSessMinTotal || 1;
  const summarizeCohort = (list) => {
    const eSum = list.reduce((n, r) => n + r.est, 0);
    const aSum = list.reduce((n, r) => n + r.actual, 0);
    const cRatios = list.map((r) => r.ratio).sort((a, b) => a - b);
    const overC = list.filter((r) => r.actual > r.est * 1.2).length;
    const underC = list.filter((r) => r.actual < r.est * 0.8).length;
    return {
      n: list.length,
      sumE: eSum,
      sumA: aSum,
      ratio: eSum > 0 ? aSum / eSum : 1,
      median: cRatios.length ? cRatios[Math.floor(cRatios.length / 2)] : 1,
      over: overC,
      under: underC,
      close: list.length - overC - underC,
      avgActual: list.length ? Math.round(aSum / list.length) : 0,
      avgTurns: list.length ? list.reduce((n, r) => n + (r.aiTurns || 0), 0) / list.length : 0,
      totalTokens: list.reduce((n, r) => n + (r.aiTok || 0), 0),
    };
  };
  const rolloverByKey = new Map(rollovers.map((r) => [r.key, r]));
  const frictionByKey = new Map();
  for (const r of taskWorkRows) {
    if (!r.aiAssisted) continue;
    const normK = workKey(cleanLabel(r.label));
    const ro = rolloverByKey.get(normK);
    const carryCount = ro ? ro.carryCount : 0;
    const turns = r.aiTurns || 0;
    const sessionsN = r.aiSessions || 0;
    const overEst = Boolean(r.est && r.est > 0 && r.ratio >= 1.5 && turns >= 5);
    const stalledAi = Boolean(ro && !ro.done && carryCount >= 2 && sessionsN >= 1);
    if (!(turns >= 8 || sessionsN >= 2 || overEst || stalledAi)) continue;
    const fk = `${r.day}|${r.label}`;
    const score = turns + Math.max(0, sessionsN - 1) * 6 + (r.ratio && r.ratio > 1.2 ? Math.round((r.ratio - 1) * 10) : 0) + carryCount * 4;
    const prev = frictionByKey.get(fk);
    if (!prev || score > prev.score) {
      const actualMin = !r.est ? Math.max(r.actual || 0, r.aiMin || 0) : (r.actual || 0);
      frictionByKey.set(fk, {
        day: r.day, path: r.path, line: r.line, label: r.label,
        est: r.est, actual: actualMin, ratio: r.ratio,
        aiSessions: sessionsN, aiTurns: turns, aiTok: r.aiTok || 0,
        carryCount, stalled: Boolean(ro && !ro.done), score,
      });
    }
  }
  const parBucket = (b) => {
    const pt = b.pomoDone + b.pomoInt;
    return { days: b.days, avgSegMin: b.segs > 0 ? Math.round(b.segMin / b.segs) : 0, pomoDone: b.pomoDone, pomoInterrupted: b.pomoInt, pomoInterruptRate: pt > 0 ? b.pomoInt / pt : 0 };
  };
  const trackedAiRows = taskWorkRows.filter((r) => r.aiAssisted && (r.actual || 0) >= 1);
  const trackedHumRows = taskWorkRows.filter((r) => !r.aiAssisted && (r.actual || 0) >= 1);
  const deckProjectsList = (projectRegistry?.projects || []).filter((p) => !p.hidden);
  const { crossDayThreads, totalErrors, totalLimits } = buildProjectDeepInsights(periodSessionRecords, projectsMap);
  const sortedProjects = [...projectsMap.values()].sort((a, b) => {
    if (a.key === AI_PROJ_OTHER_KEY) return 1;
    if (b.key === AI_PROJ_OTHER_KEY) return -1;
    return (b.agentMin - a.agentMin) || (b.tokens - a.tokens) || a.name.localeCompare(b.name);
  });
  const periodDays = Number(opts.periodElapsedDays) || daySnapshots.length;
  const minCooledDays = (mode === "month" || (mode === "custom" && periodDays >= 14)) ? 5 : 3;
  const suppressCooled = mode === "day" || (mode === "custom" && periodDays <= 1) || Boolean(opts.isPartialPeriod && periodDays < minCooledDays);
  const { projects: projectsWithDeltas, cooledProjects } = computeProjectDeltas(sortedProjects, opts.prevProjectMins || null, deckProjectsList, { suppressCooled });
  const switching = computeProjectSwitchingMetrics(dailyProjectRows);
  const agentInsights = {
    hasData: Boolean(aiSessionsTotal > 0 || timeBudget.aiWall > 0 || taskWorkRows.some((r) => r.aiAssisted)),
    hasDeck: Boolean(opts.hasDeck),
    alignment: {
      totalSessions: aiSessionsTotal,
      totalAgentMin: aiSessMinTotal,
      totalTokens: aiSessTokTotal,
      totalTurns: aiSessTurnsTotal,
      totalPrompts,
      totalCalls,
      totalCached,
      mainline: alignBuckets.mainline,
      planned: alignBuckets.planned,
      journaledAi: alignBuckets.journaledAi,
      unlinked: alignBuckets.unlinked,
      adHoc: adHocBucket,
      alignedMin,
      journaledMin,
      alignedRate: aiSessMinTotal > 0 ? alignedMin / alignmentDenom : 0,
      mainlineRate: aiSessMinTotal > 0 ? alignBuckets.mainline.agentMin / alignmentDenom : 0,
      journaledRate: aiSessMinTotal > 0 ? journaledMin / alignmentDenom : 0,
      unlinkedRate: aiSessMinTotal > 0 ? alignBuckets.unlinked.agentMin / alignmentDenom : 0,
      driftRate: aiSessMinTotal > 0 ? adHocBucket.agentMin / alignmentDenom : 0,
      topDriftDirs: [...driftDirs.values()].sort((a, b) => b.agentMin - a.agentMin || b.tokens - a.tokens).slice(0, 3),
    },
    assistCompare: {
      aiAssisted: summarizeCohort(rows.filter((r) => r.aiAssisted)),
      humanOnly: summarizeCohort(rows.filter((r) => !r.aiAssisted)),
      aiTrackedCount: trackedAiRows.length,
      aiTrackedAvgMin: trackedAiRows.length ? Math.round(trackedAiRows.reduce((n, r) => n + r.actual, 0) / trackedAiRows.length) : 0,
      humanTrackedCount: trackedHumRows.length,
      humanTrackedAvgMin: trackedHumRows.length ? Math.round(trackedHumRows.reduce((n, r) => n + r.actual, 0) / trackedHumRows.length) : 0,
    },
    friction: {
      tasks: [...frictionByKey.values()].sort((a, b) => b.score - a.score || b.aiTurns - a.aiTurns).slice(0, 5),
      highTurnUnlinked: unlinkedHighTurns.sort((a, b) => b.turns - a.turns || b.agentMin - a.agentMin).slice(0, 3),
    },
    concurrency: {
      concurrentMin: aiConcurrentMin,
      maxConcurrent: aiMaxConcurrent,
      concurrentShare: timeBudget.aiWall > 0 ? Math.min(1, aiConcurrentMin / timeBudget.aiWall) : 0,
      coActiveMin,
      bgAiMin,
      highParallelDays: parBucket(highParStats),
      lowParallelDays: parBucket(lowParStats),
    },
    projects: projectsWithDeltas,
    cooledProjects,
    switching,
    crossDayThreads,
    totalErrors,
    totalLimits,
    deckProjects: deckProjectsList,
  };

  return {
    mode,
    label: opts.label || "",
    startDate: opts.startDate || daySnapshots[0]?.dateStr || "",
    endDate: opts.endDate || daySnapshots[daySnapshots.length - 1]?.dateStr || "",
    daysCount: daySnapshots.length,
    activeDays,
    historyStats: opts.historyStats || null,
    estimate: {
      n: rows.length,
      sumE,
      sumA,
      ratio: sumE > 0 ? sumA / sumE : 1,
      median: ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1,
      over: overRows.length,
      under: underRows.length,
      close: rows.length - overRows.length - underRows.length,
      rows,
      byCat,
      catMap,
      worstOver: overRows.slice(0, 5),
      worstUnder: underRows.slice(0, 5),
    },
    timeBudget,
    fulfillment: {
      plannedTotal,
      plannedDone,
      plannedRate: plannedTotal > 0 ? plannedDone / plannedTotal : 0,
      unplannedDone,
      unplannedShare: totalDoneTasks > 0 ? unplannedDone / totalDoneTasks : 0,
      mainDays,
      mainDone,
      mainTotal,
      mainRate: mainTotal > 0 ? mainDone / mainTotal : 0,
      rollovers,
      avgRollover: rollovers.length ? rollovers.reduce((n, r) => n + r.carryCount, 0) / rollovers.length : 0,
      stalledCount: rollovers.filter((r) => !r.done && r.daysSeen >= 3).length,
      recentDone: recentDone.slice(-8).reverse(),
    },
    humanAi: {
      humanMin: taskHumanMin,
      aiTaskMin: taskAiMin,
      wallTaskMin: taskWorkRows.reduce((n, r) => n + (r.actual || 0), 0),
      aiWallTotal: timeBudget.aiWall,
      aiAgentTotal: timeBudget.aiAgent,
      leverageRatio: timeBudget.aiWall > 0 ? timeBudget.aiAgent / timeBudget.aiWall : 0,
      aiTokensTotal: Math.max(totalAiTokensFromDays, taskAiTok),
      byCat: byCat.filter((c) => c.humanMin > 0 || c.aiMin > 0 || c.aiTok > 0),
    },
    agentInsights,
    rhythm: {
      hourly,
      peakHours,
      gapHours,
      fragmentation: {
        totalSegs,
        avgSegMin: totalSegs > 0 ? Math.round(totalSegMin / totalSegs) : 0,
        avgSegsPerTask: taskWithSegCount > 0 ? totalSegs / taskWithSegCount : 0,
        pomoDoneCount,
        pomoInterruptedCount,
        pomoInterruptRate: pomoTotal > 0 ? pomoInterruptedCount / pomoTotal : 0,
        eventCount,
        avgEventsPerDay: daySnapshots.length > 0 ? eventCount / daySnapshots.length : 0,
        avgFreeBlockMin: freeBlockCount > 0 ? Math.round(freeBlockSum / freeBlockCount) : 0,
      },
    },
    reasons: {
      totalTagged: [...reasonCounts.values()].reduce((n, x) => n + x.count, 0),
      items: [...reasonCounts.values()].sort((a, b) => b.count - a.count),
    },
    weeklyTrend,
  };
}

export function formatReviewMarkdown(review, cfg = DEFAULTS) {
  if (!review) return "";
  const e = review.estimate || {}, tb = review.timeBudget || {}, f = review.fulfillment || {}, ha = review.humanAi || {}, fr = review.rhythm?.fragmentation || {}, ai = review.agentInsights || {};
  const modeTitle = review.mode === "day" ? t("review.daily_review") : review.mode === "month" ? t("review.monthly_review") : review.mode === "custom" ? t("review.custom_review") : t("review.weekly_review");
  const lines = [];
  lines.push(`## 📏 ${modeTitle} · ${review.label || ""}`.trim());
  lines.push("");
  lines.push(`- **${t("review.time_budget")}**：${t("config.mainline")} ${dur(tb.mainline || 0)} · ${t("review.tasks")} ${dur(tb.tasks || 0)} · ${t("review.events")} ${dur(tb.events || 0)} · ${t("review.agents")} ${dur(tb.aiWall || 0)}${tb.reviewCards ? ` · ${t("review.review")} ${dur(tb.reviewCards)}` : ""}${tb.games ? ` · ${t("review.gaming")} ${dur(tb.games)}` : ""} · ${t("review.unrecorded")} ${dur(tb.unrecorded || 0)}`);
  lines.push(`- **${t("review.estimate_accuracy")}**：${e.n || 0} ${t("review.compared")}（${t("review.est")} ${dur(e.sumE || 0)} → ${t("review.actual")} ${dur(e.sumA || 0)}，×${(e.ratio || 1).toFixed(2)}，±20% ${t("review.within")} ${e.close || 0} ${t("review.msg")}）`);
  lines.push(`- **${t("review.fulfillment")}**：${t("config.mainline")} ${f.mainDone || 0}/${f.mainTotal || 0}（${Math.round((f.mainRate || 0) * 100)}%） · ${t("review.planned")} ${f.plannedDone || 0}/${f.plannedTotal || 0}（${Math.round((f.plannedRate || 0) * 100)}%） · ${t("review.unplanned_done")} ${f.unplannedDone || 0} · ${t("review.stalled_3d")} ${f.stalledCount || 0} ${t("review.msg")}`);
  lines.push(`- **${t("review.human_vs_ai")}**：${t("review.human")} ${dur(ha.humanMin || 0)} · ${t("review.task_ai")} ${dur(ha.aiTaskMin || 0)} · ${t("review.global_wall_agent")} ${dur(ha.aiWallTotal || 0)} / ${dur(ha.aiAgentTotal || 0)}（×${(ha.leverageRatio || 0).toFixed(1)} ${t("review.parallel")} · ${fmtTok(ha.aiTokensTotal || 0)} tok）`);
  lines.push(`- **${t("review.rhythm_fragmentation")}**：${t("review.avg_block")} ${dur(fr.avgSegMin || 0)} · ${t("review.pomodoro_done_int")} ${fr.pomoDoneCount || 0}/${fr.pomoInterruptedCount || 0} · ${t("review.events_day")} ${(fr.avgEventsPerDay || 0).toFixed(1)} · ${t("review.avg_free_block")} ${dur(fr.avgFreeBlockMin || 0)}`);
  if (ai.hasData) {
    const al = ai.alignment || {}, ac = ai.assistCompare || {}, fx = ai.friction || {}, conc = ai.concurrency || {};
    if (al.totalSessions > 0) {
      const driftStr = al.topDriftDirs?.length ? t("review.drift_tpl", { v0: al.topDriftDirs.map((d) => `${d.dir} ${dur(d.agentMin)}`).join(" / ") }) : "";
      const jAiPct = Math.round(al.totalAgentMin > 0 ? ((al.journaledAi?.agentMin || 0) / al.totalAgentMin) * 100 : 0);
      const uPct = Math.round((al.unlinkedRate ?? al.driftRate ?? 0) * 100);
      lines.push(`- **${t("review.plan_alignment")}**：${t("review.in_journal")} ${Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100)}%（${t("review.main")} ${Math.round((al.mainlineRate || 0) * 100)}% · ${t("review.planned_1")} ${Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100)}% · ${t("review.ai_logged")} ${jAiPct}%）· ${t("review.unlinked")} ${uPct}%${driftStr}`);
    }
    if ((ac.aiAssisted?.n || 0) > 0 || (ac.humanOnly?.n || 0) > 0) {
      const parts = [];
      if (ac.aiAssisted?.n) parts.push(t("review.ai_assisted_tpl", { v0: ac.aiAssisted.n, v1: ac.aiAssisted.ratio.toFixed(2) }));
      if (ac.humanOnly?.n) parts.push(t("review.human_only_tpl", { v0: ac.humanOnly.n, v1: ac.humanOnly.ratio.toFixed(2) }));
      lines.push(`- **${t("review.ai_vs_human_estimates")}**：${parts.join(" · ")}`);
    }
    if (fx.tasks?.length) {
      lines.push(`- **${t("review.high_friction_rework")}**：` + fx.tasks.slice(0, 3).map((x) => `${x.label}（${[x.aiTurns ? t("review.t_tpl", { v0: x.aiTurns }) : "", x.aiSessions ? t("review.s_tpl", { v0: x.aiSessions }) : "", x.est ? `${dur(x.est)}→${dur(x.actual)}` : dur(x.actual)].filter(Boolean).join(" · ")}）`).join("；"));
    }
    if ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0) {
      const parCmp = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0
        ? t("review.high_parallel_block_vs_low_tpl", { v0: dur(conc.highParallelDays.avgSegMin), v1: dur(conc.lowParallelDays.avgSegMin) })
        : "";
      lines.push(`- **${t("review.concurrency_rhythm")}**：${t("review.co_active")} ${dur(conc.coActiveMin || 0)} · ${t("review.background_ai")} ${dur(conc.bgAiMin || 0)} · ${t("review.concurrent_2")} ${dur(conc.concurrentMin || 0)}（${t("review.peak")} ${conc.maxConcurrent || 0}）${parCmp}`);
    }
    const sw = ai.switching || {};
    if ((sw.activeDays || 0) >= 2 && sw.maxProjectsDay) {
      lines.push(`- **${t("reviewView.switching_summary_tpl", { v0: sw.avgProjectsPerDay, v1: Math.round((sw.top2Share || 0) * 100), v2: sw.switchCount || 0 })}**`);
    }
    if (ai.crossDayThreads?.length) {
      lines.push(`- **${t("reviewView.crossday_threads_title")}**：` + ai.crossDayThreads.slice(0, 3).map((th) => `${th.project ? `[${th.project}] ` : ""}${th.title}（${th.daysCount}d · ${th.totalTurns}t · ${dur(th.totalMin)}）`).join("；"));
    }
  }
  if (e.worstOver?.length) {
    lines.push(`- **${t("review.most_underestimated")}**：` + e.worstOver.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}${w.reason ? ` · ${resolveReviewReasonLabel(w.reason, cfg)}` : ""}）`).join("；"));
  }
  if (e.worstUnder?.length) {
    lines.push(`- **${t("review.most_overestimated")}**：` + e.worstUnder.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}）`).join("；"));
  }
  if (f.rollovers?.length) {
    lines.push(`- **${t("review.rollovers")}**：` + f.rollovers.slice(0, 4).map((r) => `${r.label}（${t("review.d_tpl", { v0: r.daysSeen })}${r.done ? " ✓" : ""}）`).join("；"));
  }
  if (review.reasons?.items?.length) {
    lines.push(`- **${t("review.deviation_reasons")}**：` + review.reasons.items.map((it) => `${it.label} ${it.count} ${t("review.x")}`).join(" · "));
  }
  lines.push("");
  lines.push(`### ${t("review.notes_reflection")}`);
  lines.push(`- ${t("review.what_worked_well")} `);
  lines.push(`- ${t("review.one_adjustment_for_next_period")} `);
  return lines.join("\n");
}

/**
 * Extract comparable estimate-vs-actual rows for timed events and completed human tasks in one day.
 */
export function extractEstimateRows(items = [], lines = [], { dayKey = "", path = "", auto = null } = {}) {
  const fileRows = [];
  for (const tk of items) {
    if (tk.kind === "event") {
      if (!tk.clock && !tk._hasChildAiWork) continue;
      const est = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
      const actual = resolveTaskActualMinutes(tk);
      if (actual < 1) continue;
      fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est, actual, cats: extractCats(lines[tk.line] || "") });
      continue;
    }
    if (!isCountedDoneTask(tk) || !(tk.est > 0) || isAutoTask(tk, auto)) continue;
    if (!hasRecordedTaskWork(tk)) continue;
    const actual = resolveTaskActualMinutes(tk);
    if (actual < 1) continue;
    fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est: tk.est, actual, cats: extractCats(lines[tk.line] || "") });
  }
  return fileRows;
}

export function summarizeEstimateRows(rows = [], days = 0) {
  if (!rows.length) return { n: 0, days, catMap: {}, worstUnder: [], worst: [], cats: [] };
  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.actual / r.est).sort((a, b) => a - b);
  const byCat = new Map();
  for (const r of rows) {
    for (const c of r.cats || []) {
      const v = byCat.get(c) || { n: 0, e: 0, a: 0 };
      v.n++;
      v.e += r.est;
      v.a += r.actual;
      byCat.set(c, v);
    }
  }
  const catMap = {};
  for (const [cat, v] of byCat) if (v.e > 0) catMap[cat] = { cat, ...v, ratio: v.a / v.e };
  const cats = [...byCat]
    .filter(([, v]) => v.n >= 2)
    .map(([cat, v]) => ({ cat, ...v, ratio: v.a / v.e }))
    .sort((x, y) => Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio)))
    .slice(0, 5);
  const worst = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => (y.actual - y.est) - (x.actual - x.est)).slice(0, 3);
  const worstUnder = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => (x.actual - x.est) - (y.actual - y.est)).slice(0, 3);
  return {
    n: rows.length,
    days,
    sumE,
    sumA,
    ratio: sumA / sumE,
    median: ratios[Math.floor(ratios.length / 2)],
    over: rows.filter((r) => r.actual > r.est * 1.2).length,
    under: rows.filter((r) => r.actual < r.est * 0.8).length,
    cats,
    catMap,
    worst,
    worstUnder,
  };
}

export function formatReviewAiPrompt(review, cfg = DEFAULTS) {
  const md = formatReviewMarkdown(review, cfg);
  const header = String(cfg?.reviewAiPrompt || "").trim() || defaultReviewAiPrompt();
  const extraLines = formatProjectReviewPromptLines(review, {
    pinnedLbl: t("reviewView.pinned_lbl"),
    goalsHeading: t("review.active_project_goals"),
    outputsHeading: t("review.period_project_outputs"),
    crossDayHeading: t("reviewView.crossday_threads_title"),
    durFn: dur,
  });
  return extraLines.length ? `${header}\n\n${md}\n\n${extraLines.join("\n")}` : `${header}\n\n${md}`;
}
