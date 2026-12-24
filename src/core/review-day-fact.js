import { DEFAULTS } from "./constants.js";
import { aiAgent, aiFor, projectAiDay, tokUsed } from "./ai-core.js";
import { resolveEffectiveAiProject } from "./deck-projects.js";
import { isCrossDaySession, projectDeckWork } from "./deck-work.js";
import { isCarriedOverLabel, isCountedDoneTask, isMainItem, isReviewItem, isScheduledTask, mainOf, markMain, parseJournal, parseLink, subtree } from "./journal.js";
import { AI_PROJ_OTHER_KEY, extractAiProjectName, normalizeAiProjectName } from "./overview.js";
import { pathBase } from "./path-utils.js";
import { applyWork, hasRecordedTaskWork, isAutoTask, pastGaps, resolveTaskActualMinutes, resolveTaskWorkSegments } from "./schedule.js";
import { cleanLabel, dayCutoffMinutes, isoWeekFromDayStr, resolveDayBounds, subtract, unionMin, unionSegs, workKey } from "./time.js";
import { splitLines } from "./tokens.js";
import { t } from "../i18n/index.js";

/**
 * Extract unique `#tag` and `[[WikiLink]]` category tokens from a raw journal line (excluding date links).
 */
export function extractCats(rawLine) {
  const raw = String(rawLine || "");
  const tags = [...raw.matchAll(/#([^\s#[\],，。;；:：]+)/gu)].map((m) => `#${m[1]}`);
  const links = [...raw.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter((x) => !/^\d{4}[-_]\d{2}[-_]\d{2}$/.test(x));
  return [...new Set([...tags, ...links])];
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

/**
 * Correlate a day's AI sessions against parsed journal tasks/events and Agent Deck bindings.
 */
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
  const continued = new Set(continuations.map((row) => row.continuationSid));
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
    let turns = 0;
    let tokens = 0;
    let fallbackMin = 0;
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

  const isPlannedTask = (tk) => Boolean(tk && (tk.kind === "task" || tk.kind === "event") && !isAutoTask(tk, autoSet));
  const sessionAlignments = sessions.map((s) => {
    const linked = sessionTasks.get(s.sid) || [];
    let bucket = "unlinked";
    if (linked.some(isMainItem)) bucket = "mainline";
    else if (linked.some(isPlannedTask)) bucket = "planned";
    else if (linked.length || continued.has(s.sid)) bucket = "unplannedTask";
    const dir = s.dir || (s.cwd ? pathBase(s.cwd) : "") || "?";
    const labelProj = extractAiProjectName(linked[0]?.label || "") || extractAiProjectName(s.title || "");
    const fallbackProj = normalizeAiProjectName(s.proj || s.project || dir) || labelProj;
    const resolved = resolveEffectiveAiProject(
      projectRegistry,
      { cwd: s.cwd, dir, proj: s.proj || labelProj, project: s.project, sid: s.sid, assignedProject: s.assignedProject, remoteHost: s.remoteHost },
      fallbackProj,
    );
    const project = resolved.hidden ? "" : normalizeAiProjectName(resolved.name);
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
      isCrossDay: isCrossDaySession(aiDay, s.sid),
    };
  });
  return { taskAiMap, sessionAlignments };
}

/**
 * Sweep-line AI session concurrency per day and per 24h hour bucket.
 */
export function computeHourlyConcurrency(sessions = [], lo = 0, hi = 1440) {
  const clipped = [];
  for (const s of sessions || []) {
    for (const [ra, rb] of s?.segs || []) {
      const a = Math.max(lo, ra);
      const b = Math.min(hi, rb);
      if (b > a) clipped.push([a, b]);
    }
  }
  const byHour = new Map();
  if (!clipped.length) return { concurrentMin: 0, maxConcurrent: 0, byHour };

  const sweep = (events) => {
    events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let active = 0;
    let prev = events[0][0];
    let conc = 0;
    let peak = 0;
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

function clipSegs(segs, lo, hi) {
  return (segs || []).map(([a, b]) => [Math.max(lo, a), Math.min(hi, b)]).filter(([a, b]) => b > a);
}

function addDayHourly(hourMap, segs, field, lo, hi) {
  for (const [ra, rb] of clipSegs(segs, lo, hi)) {
    let cur = ra;
    while (cur < rb) {
      const hIdxAbs = Math.floor(cur / 60);
      const hEnd = Math.min(rb, (hIdxAbs + 1) * 60);
      const h = ((hIdxAbs % 24) + 24) % 24;
      let b = hourMap.get(h);
      if (!b) hourMap.set(h, b = { hour: h, workMin: 0, mainMin: 0, aiMin: 0, aiConcurrentMin: 0, maxConcurrent: 0, unrecordedMin: 0 });
      b[field] += hEnd - cur;
      cur = hEnd;
    }
  }
}

function resolveHumanAiAttribution(tk, ta, totalMin, preferAiWhenUnassigned = false) {
  let hMin = Math.round(tk._humanMin || 0);
  let aMin = Math.round(tk._aiMin || 0);
  const aTok = Math.max(tk._aiTok || 0, ta.tokens || 0);
  if (aMin === 0 && ta.min > 0) aMin = ta.min;
  if (totalMin > 0 && hMin + aMin === 0) {
    if (preferAiWhenUnassigned && tk.auto) aMin = totalMin;
    else hMin = totalMin;
  }
  return { hMin, aMin, aTok, aiAssisted: Boolean(ta.aiAssisted || aMin > 0 || aTok > 0) };
}

/**
 * Extract one compact, cacheable `DayReviewFact` from a single day snapshot and drop raw Markdown immediately.
 */
export function extractReviewDayFact(snap, cfg = DEFAULTS, opts = {}) {
  const dayKey = snap.dayKey;
  const dateStr = snap.dateStr || dayKey;
  const content = snap.content || "";
  const weekLabel = isoWeekFromDayStr(dateStr || dayKey || "", cfg.format || "YYYY_MM_DD");
  const projectRegistry = opts.projectRegistry || null;
  const autoSet = new Set(opts.autoKeys || []);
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

  const { taskAiMap, sessionAlignments } = correlateDayAgentSessions(items, lines, dayAi, snap.deckBindings, autoSet, continuations, projectRegistry);
  const alignBuckets = {
    mainline: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    planned: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    journaledAi: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    unlinked: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
  };
  let aiSessions = 0;
  let aiAgentMin = 0;
  let aiSessTokens = 0;
  let aiSessTurns = 0;
  const sessionRecords = [];
  const dayProjMap = new Map();
  const dayProjectsMap = new Map();
  const dayDriftDirs = new Map();
  const unlinkedHighTurns = [];

  for (const sa of sessionAlignments) {
    aiSessions++;
    aiAgentMin += sa.agentMin;
    aiSessTokens += sa.tokens;
    aiSessTurns += sa.turns;
    const bKey = sa.bucket === "mainline" ? "mainline" : sa.bucket === "planned" ? "planned" : sa.bucket === "unplannedTask" ? "journaledAi" : "unlinked";
    const bk = alignBuckets[bKey];
    bk.sessions++;
    bk.agentMin += sa.agentMin;
    bk.tokens += sa.tokens;
    bk.turns += sa.turns;
    if (sa.hidden) continue;
    sessionRecords.push({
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
    const pRec = dayProjectsMap.get(pKey) || {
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
    dayProjectsMap.set(pKey, pRec);
    if (bKey === "unlinked") {
      const dirKey = sa.project || sa.dir;
      const dRec = dayDriftDirs.get(dirKey) || { dir: dirKey, sessions: 0, agentMin: 0, tokens: 0 };
      dRec.sessions++;
      dRec.agentMin += sa.agentMin;
      dRec.tokens += sa.tokens;
      dayDriftDirs.set(dirKey, dRec);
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
  const mainSegs = [];
  const taskSegs = [];
  const eventSegs = [];
  const reviewSegs = [];
  const taskWorkRows = [];
  const rolloverHitMap = new Map();
  const recentDone = [];
  let plannedTotal = 0;
  let plannedDone = 0;
  let unplannedDone = 0;
  let totalDoneTasks = 0;
  let totalSegs = 0;
  let totalSegMin = 0;
  let taskWithSegCount = 0;
  let eventCount = 0;
  let hasHumanActivity = false;

  for (const tk of items) {
    if (!tk.cal && !isAutoTask(tk, autoSet) && (tk.kind === "event" || tk.state === "done" || tk.doing || hasRecordedTaskWork(tk))) {
      hasHumanActivity = true;
    }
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
        taskWorkRows.push({
          _isEst: true,
          day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "event",
          est, actual, humanMin: hMin, aiMin: aMin, aiTok: aTok,
          aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
          variance: actual - est, ratio: actual / est, cats, reasonKey: `${dayKey}|${tk.label}`, weekLabel,
        });
      }
      continue;
    }
    if (tk.kind !== "task" || tk.substep) continue;
    if (isReviewItem(tk) && tk.state === "done") {
      reviewSegs.push(...(tk.actual ? [tk.actual] : (tk.worked || [])));
      continue;
    }
    if (tk.game && tk.state === "done" && !(tk.est > 0)) {
      gameSegs.push(...(tk.actual ? [tk.actual] : (tk.worked || [])));
      continue;
    }
    const isAuto = isAutoTask(tk, autoSet);
    if (!tk.container && !isReviewItem(tk)) {
      const isPlanned = !isAuto && (tk.explicitDur || tk.est > 0 || isMainItem(tk) || tk.prio);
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
          let hit = rolloverHitMap.get(baseKey);
          if (!hit) {
            hit = { key: baseKey, explicitCarries: 0, done: false, isMain: false, path: snap.path || "", line: tk.line ?? 0 };
            rolloverHitMap.set(baseKey, hit);
          }
          if (isMainItem(tk)) hit.isMain = true;
          if (carried) hit.explicitCarries++;
          hit.done = tk.state === "done";
          hit.path = snap.path || hit.path;
          hit.line = tk.line ?? hit.line;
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
      if (isMainItem(tk)) mainSegs.push(...workSegs);
      else taskSegs.push(...workSegs);
    }

    const spentAny = resolveTaskActualMinutes(tk);
    if (!isAuto && !tk.container && !isReviewItem(tk) && isCountedDoneTask(tk) && tk.label) {
      recentDone.push({
        day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0,
        label: cleanLabel(tk.label) || tk.label, main: isMainItem(tk), actual: spentAny,
      });
    }
    const cats = extractCats(lines[tk.line] || "");
    const { hMin, aMin, aTok, aiAssisted } = resolveHumanAiAttribution(tk, ta, spentAny, true);
    const reasonKey = `${dayKey}|${tk.label}`;
    if (!isAuto && isCountedDoneTask(tk) && tk.est > 0 && hasRecordedTaskWork(tk) && spentAny >= 1) {
      taskWorkRows.push({
        _isEst: true,
        day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "task",
        est: tk.est, actual: spentAny, humanMin: hMin, aiMin: aMin, aiTok: aTok,
        aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
        variance: spentAny - tk.est, ratio: spentAny / tk.est, cats, reasonKey, weekLabel,
      });
    } else if (spentAny >= 1 || ta.sessions > 0) {
      taskWorkRows.push({
        _isEst: false,
        day: dayKey, dateStr, path: snap.path || "", line: tk.line ?? 0, label: tk.label, key: workKey(tk.label), kind: "task",
        est: isAuto ? null : (tk.est || null), actual: spentAny, humanMin: hMin, aiMin: aMin, aiTok: aTok,
        aiAssisted, aiSessions: ta.sessions, aiTurns: ta.turns, aiAgents: ta.agents,
        variance: null, ratio: null, cats, reasonKey, weekLabel,
      });
    }
  }

  const mLog = snap.mainLog;
  const mainHas = Boolean(M.total > 0 || (mLog && mLog.total > 0));
  const mainTotal = M.total > 0 ? M.total : (mLog?.total || 0);
  const mainDone = M.total > 0 ? M.done : (mLog?.total > 0 ? (mLog.done || 0) : 0);

  let freeBlockSum = 0;
  let freeBlockCount = 0;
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
  const coActiveMin = Math.round(unionMin(subtract(dayAiSegs, subtract(dayAiSegs, humanFocusSegs))));
  const bgAiMin = Math.round(unionMin(subtract(dayAiSegs, humanFocusSegs)));
  const dayConc = computeHourlyConcurrency(dayAi?.list || [], dayLo, recUpto);

  const hourMap = new Map();
  for (const [h, hc] of dayConc.byHour) {
    hourMap.set(h, { hour: h, workMin: 0, mainMin: 0, aiMin: 0, aiConcurrentMin: hc.concurrentMin, maxConcurrent: hc.maxConcurrent, unrecordedMin: 0 });
  }
  addDayHourly(hourMap, dayMainSegs, "mainMin", dayLo, recUpto);
  addDayHourly(hourMap, humanFocusSegs, "workMin", dayLo, recUpto);
  addDayHourly(hourMap, dayAiSegs, "aiMin", dayLo, recUpto);
  addDayHourly(hourMap, gapSegs, "unrecordedMin", S1, upto);

  const dMain = Math.round(unionMin(dayMainSegs));
  const dTasks = Math.round(unionMin(dayTaskSegs));
  const dEvents = Math.round(unionMin(dayEventSegs));
  const dAiWall = Math.round(dayAi?.wall ?? unionMin(dayAiSegs));
  const dAiAgent = Math.round(dayAi?.agent ?? dAiWall);
  const dRev = Math.round(unionMin(dayRevSegs));
  const dGames = Math.round(unionMin(dayGameSegs));
  const dUnrec = Math.round(unionMin(gapSegs));
  const dRecorded = dMain + dTasks + dEvents + dAiWall + dRev + dGames;
  const parClass = dayConc.concurrentMin >= 15 ? "high" : ((dayAi?.wall || 0) > 0 || totalSegs > 0 ? "low" : "none");

  return {
    dayKey,
    dateStr,
    path: snap.path || "",
    weekLabel,
    activeDay: Boolean(dRecorded > 0 || items.length > 0),
    hasHumanActivity,
    budget: { dayKey, dateStr, mainline: dMain, tasks: dTasks, events: dEvents, aiWall: dAiWall, aiAgent: dAiAgent, reviewCards: dRev, games: dGames, unrecorded: dUnrec },
    hourly: [...hourMap.values()],
    aiTotals: {
      tokens: dayAi ? tokUsed(dayAi) : 0,
      prompts: Number(dayAi?.prompts) || 0,
      calls: Number(dayAi?.calls) || 0,
      cached: Number(dayAi?.cached) || 0,
      sessions: aiSessions,
      agentMin: aiAgentMin,
      sessTokens: aiSessTokens,
      sessTurns: aiSessTurns,
    },
    alignBuckets,
    sessionRecords,
    dayProjects: [...dayProjMap.values()],
    projectContribs: [...dayProjectsMap.values()],
    driftDirs: [...dayDriftDirs.values()],
    unlinkedHighTurns,
    fulfillment: {
      plannedTotal,
      plannedDone,
      unplannedDone,
      totalDoneTasks,
      mainHas,
      mainTotal,
      mainDone,
      rolloverHits: [...rolloverHitMap.values()],
      recentDone,
    },
    rhythm: {
      totalSegs,
      totalSegMin,
      taskWithSegCount,
      pomoDoneCount: pomoDone.length,
      pomoInterruptedCount: pomoInt.length,
      eventCount,
      freeBlockSum,
      freeBlockCount,
      coActiveMin,
      bgAiMin,
      concurrentMin: dayConc.concurrentMin,
      maxConcurrent: dayConc.maxConcurrent,
      parClass,
    },
    taskWorkRows,
  };
}
