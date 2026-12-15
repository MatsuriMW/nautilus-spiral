import { t } from "../i18n/index.js";
import { AI_AGENTS, AI_AGENT_COLORS } from "./constants.js";
import { getHooks } from "./hooks.js";
import { pathBase, normPath } from "./path-utils.js";
import { cleanLabel, fmtDate, journalDayCutoff, normalize, projectDaySegs, unionMin, unionSegs, workKey } from "./time.js";

export function aiDay(ms, cfg) {
  const cutoff = journalDayCutoff(cfg);
  const d = new Date(ms - cutoff * 3600e3);
  const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return { key: fmtDate(d, cfg.format), t: (ms - mid) / 60000 };
}

export const aiAgent = (x) => (x && x.agent ? x.agent : "claude");
export const aiAgentName = (id, catalog = null) => AI_AGENTS[id] || catalog?.[id]?.short || catalog?.[id]?.name || String(id || "Claude");
export const aiAgentColor = (id, catalog = null) => AI_AGENT_COLORS[id] || catalog?.[id]?.color || "#6f86a8";

export const dayAgentKeys = (day) => {
  if (!day) return [];
  if (!day.by) return day.segs?.length ? ["claude"] : [];
  const base = Object.keys(AI_AGENTS).filter((k) => day.by[k]);
  const extra = Object.keys(day.by).filter((k) => !AI_AGENTS[k]).sort();
  return [...base, ...extra];
};

export const aiPrimary = (cfg) => (cfg && AI_AGENTS[cfg.aiPrimary] ? cfg.aiPrimary : "claude");
export const aiOn = (cfg) => Object.keys(AI_AGENTS).filter((k) => !(cfg && cfg.aiAgents) || cfg.aiAgents[k] !== false || k === aiPrimary(cfg));

export const aiWhere = (x, catalog = null) => {
  const a = aiAgent(x), app = x.app || "";
  if (a === "claude") return app === "cli" ? t("ai.terminal") : t("ai.claude_desktop");
  if (a === "codex") return /desktop/i.test(app) ? t("ai.codex_desktop") : /tui|cli|exec/i.test(app) ? t("ai.codex_terminal") : "Codex";
  if (a === "dsh") return "DeepSeek Harness";
  if (a === "antigravity") return "Antigravity";
  return aiAgentName(a, catalog);
};

export function aiPick(day, cfg) {
  if (!day) return null;
  if (day._fromDeck) return day;
  const on = new Set(aiOn(cfg));
  const by = day.by || { claude: { wall: day.wall, agent: day.agent, out: day.out, segs: day.segs } };
  const keep = Object.keys(by).filter((k) => on.has(k));
  if (keep.length === Object.keys(by).length) return day;
  if (!keep.length) return null;
  const list = (day.list || []).filter((x) => on.has(aiAgent(x)));
  const segs = unionSegs(keep.flatMap((k) => (by[k].segs || []).map(([a, b]) => [a, b])));
  const sum = (f) => (keep.every((k) => by[k][f] != null) ? keep.reduce((n, k) => n + by[k][f], 0) : day[f]);
  const proj = {};
  for (const [name, p] of Object.entries(day.proj || {})) {
    const agents = Object.fromEntries(Object.entries(p.agents || {}).filter(([k]) => on.has(k)));
    const min = Object.values(agents).reduce((n, m) => n + m, 0), out = list.filter((x) => x.dir === name).reduce((n, x) => n + x.out, 0);
    if (min || out) proj[name] = { min, out, agents };
  }
  const models = {};
  if (keep.every((k) => by[k].models)) for (const k of keep) for (const [m, v] of Object.entries(by[k].models)) models[m] = (models[m] || 0) + v;
  return {
    ...day,
    by: Object.fromEntries(keep.map((k) => [k, by[k]])),
    list,
    segs,
    proj,
    sessions: list.length,
    wall: Math.round(segs.reduce((n, [a, b]) => n + b - a, 0)),
    agent: sum("agent"),
    out: sum("out"),
    calls: sum("calls"),
    fresh: sum("fresh"),
    cached: sum("cached"),
    prompts: sum("prompts"),
    models: keep.every((k) => by[k].models) ? models : day.models,
  };
}

export function projectAiDay(raw, cfg) {
  const day = aiPick(raw, cfg);
  if (!day) return null;
  const entry = (row) => ({ ...row, segs: projectDaySegs(row.segs, cfg) });
  let pulses;
  if (Array.isArray(day.pulses) && day.pulses.length) {
    const pm = new Map();
    for (const [bMin, tok, calls] of day.pulses) {
      const nb = Math.floor(normalize(bMin, cfg) / 5) * 5;
      const row = pm.get(nb) || [nb, 0, 0];
      row[1] += tok || 0;
      row[2] += calls || 0;
      pm.set(nb, row);
    }
    pulses = [...pm.values()].sort((a, b) => a[0] - b[0]);
  }
  return {
    ...entry(day),
    ...(pulses ? { pulses } : {}),
    by: day.by && Object.fromEntries(Object.entries(day.by).map(([agent, row]) => [agent, entry(row)])),
    list: (day.list || []).map(entry),
  };
}

/**
 * Assemble a calendar-day (`00:00–24:00`) AI activity slice when `dayCutoff > 0`
 * shifts early-morning hours (`00:00..dayCutoff`) into the previous logical day.
 */
export function sliceCalendarDayAi(aiDays, { calendarDayKey = "", prevDayKey = "", cfg = {} } = {}) {
  if (!aiDays || !calendarDayKey) return null;
  const prevProj = prevDayKey && aiDays[prevDayKey] ? projectAiDay(aiDays[prevDayKey], cfg) : null;
  const curProj = aiDays[calendarDayKey] ? projectAiDay(aiDays[calendarDayKey], { ...cfg, dayCutoff: 0 }) : null;
  if (!prevProj && !curProj) return null;

  const clipSegs = (segs, lo, hi, shift = 0) => {
    const out = [];
    for (const seg of segs || []) {
      if (!Array.isArray(seg) || seg.length < 2) continue;
      const a = Math.max(lo, Number(seg[0])), b = Math.min(hi, Number(seg[1]));
      if (Number.isFinite(a) && Number.isFinite(b) && b > a) out.push([a - shift, b - shift]);
    }
    return unionSegs(out);
  };

  const sources = [
    ...(prevProj ? [{ day: prevProj, lo: 1440, hi: 2880, shift: 1440 }] : []),
    ...(curProj ? [{ day: curProj, lo: 0, hi: 1440, shift: 0 }] : []),
  ];

  const listByKey = new Map();
  const by = {};
  const pulseMap = new Map();
  const topSegs = [];
  let deckBlockKeys = null, crossDaySids = null, fromDeck = false;
  let out = 0, fresh = 0, cached = 0, agentMin = 0, prompts = 0;

  for (const { day, lo, hi, shift } of sources) {
    if (day._fromDeck) fromDeck = true;
    if (day.deckBlockKeys) deckBlockKeys = { ...(deckBlockKeys || {}), ...day.deckBlockKeys };
    if (day.crossDaySids) crossDaySids = { ...(crossDaySids || {}), ...day.crossDaySids };

    const daySegs = clipSegs(day.segs, lo, hi, shift);
    topSegs.push(...daySegs);
    if (daySegs.length) {
      out += day.out || 0;
      fresh += day.fresh || 0;
      cached += day.cached || 0;
      agentMin += day.agent || 0;
      prompts += day.prompts || 0;
    }

    for (const [ag, row] of Object.entries(day.by || {})) {
      const segs = clipSegs(row?.segs, lo, hi, shift);
      if (!segs.length) continue;
      const prev = by[ag];
      const merged = unionSegs([...(prev?.segs || []), ...segs]);
      by[ag] = {
        ...(prev || row),
        segs: merged,
        wall: Math.round(unionMin(merged)),
        out: (prev?.out || 0) + (row.out || 0),
        agent: (prev?.agent || 0) + (row.agent || 0),
      };
    }

    for (const row of day.list || []) {
      const segs = clipSegs(row?.segs, lo, hi, shift);
      if (!segs.length) continue;
      const k = row.sid || `${row.agent || "claude"}\0${row.title || row.dir || ""}\0${segs[0][0]}`;
      const prev = listByKey.get(k);
      const merged = unionSegs([...(prev?.segs || []), ...segs]);
      listByKey.set(k, {
        ...(prev || row),
        segs: merged,
        min: Math.round(unionMin(merged)),
        out: (prev?.out || 0) + (row.out || 0),
        fresh: (prev?.fresh || 0) + (row.fresh || 0),
      });
    }

    for (const [bMin, tok, calls] of day.pulses || []) {
      if (bMin < lo || bMin >= hi) continue;
      const nb = bMin - shift;
      const pr = pulseMap.get(nb) || [nb, 0, 0];
      pr[1] += tok || 0;
      pr[2] += calls || 0;
      pulseMap.set(nb, pr);
    }
  }

  const segs = unionSegs(topSegs);
  const list = [...listByKey.values()];
  if (!segs.length && !list.length) return null;
  const pulses = pulseMap.size ? [...pulseMap.values()].sort((a, b) => a[0] - b[0]) : undefined;
  return {
    ...(fromDeck ? { _fromDeck: true } : {}),
    ...(deckBlockKeys ? { deckBlockKeys } : {}),
    ...(crossDaySids ? { crossDaySids } : {}),
    ...(pulses ? { pulses } : {}),
    by,
    list,
    sessions: list.length,
    segs,
    wall: Math.round(unionMin(segs)),
    agent: agentMin,
    out,
    fresh,
    cached,
    prompts,
  };
}

export function aiJoin(a, b) {
  if (!a || !b) return a || b || null;
  const segs = unionSegs([...(a.segs || []), ...(b.segs || [])].map(([x, y]) => [x, y]));
  const proj = JSON.parse(JSON.stringify(a.proj || {}));
  for (const [n, p] of Object.entries(b.proj || {})) {
    const q = (proj[n] ||= { min: 0, out: 0 });
    q.min += p.min || 0; q.out += p.out || 0;
    for (const [k, m] of Object.entries(p.agents || {})) (q.agents ||= {})[k] = (q.agents[k] || 0) + m;
  }
  const models = { ...(a.models || {}) };
  for (const [m, v] of Object.entries(b.models || {})) models[m] = (models[m] || 0) + v;
  const add = (f) => (a[f] || 0) + (b[f] || 0), list = [...(a.list || []), ...(b.list || [])];
  let pulses;
  if (Array.isArray(a.pulses) || Array.isArray(b.pulses)) {
    const pm = new Map();
    for (const [bMin, tok, calls] of [...(a.pulses || []), ...(b.pulses || [])]) {
      const row = pm.get(bMin) || [bMin, 0, 0];
      row[1] += tok || 0;
      row[2] += calls || 0;
      pm.set(bMin, row);
    }
    if (pm.size) pulses = [...pm.values()].sort((x, y) => x[0] - y[0]);
  }
  return {
    ...a,
    ...(pulses ? { pulses } : {}),
    by: { ...(a.by || {}), ...(b.by || {}) },
    list,
    sessions: list.length,
    segs,
    wall: Math.round(segs.reduce((n, [x, y]) => n + y - x, 0)),
    proj,
    models,
    agent: add("agent"),
    out: add("out"),
    fresh: add("fresh"),
    cached: add("cached"),
    calls: add("calls"),
    prompts: add("prompts"),
  };
}

export function aiProject(cwd, homeDir = "") {
  if (!cwd) return "?";
  const norm = normPath(cwd);
  if (/\/WorkBuddy\/\d{4}-\d\d-\d\d/i.test(norm)) return "WorkBuddy";
  const p = norm.split("/.claude/worktrees/")[0].replace(/\/+$/, "");
  const resolvedHome = homeDir || getHooks().getHomeDir?.() || "";
  const home = normPath(resolvedHome).replace(/\/+$/, "");
  const sameHome = home && (/^[a-z]:\//i.test(p) ? p.toLowerCase() === home.toLowerCase() : p === home);
  return sameHome ? "~" : pathBase(p) || p;
}

export function aiIsPrompt(d) {
  if (d.isMeta || d.isSidechain) return false;
  const c = d.message && d.message.content;
  const text = typeof c === "string" ? c : Array.isArray(c) && !c.some((b) => b.type === "tool_result") ? c.filter((b) => b.type === "text").map((b) => b.text).join("") : "";
  return text.trim() && !/^\s*(<(command-|local-command|system-reminder|task-notification|ci-monitor)|\[Request interrupted)/.test(text) ? text.trim() : "";
}

export function aiStep(name, input) {
  const i = input || {}, n = String(name || "");
  const cut = (x) => { x = String(x || "").replace(/\s+/g, " ").trim(); return x.length > 36 ? x.slice(0, 35) + "…" : x; };
  if (/^(Bash|shell|local_shell_call|exec_command|shell_command)$/i.test(n)) return cut(i.description || (Array.isArray(i.command) ? i.command[i.command.length - 1] : i.command || i.cmd) || t("ai.running_a_command"));
  if (/^(Edit|MultiEdit|NotebookEdit|apply_patch|str_replace_editor)$/i.test(n)) return cut(t("ai.editing_tpl", { v0: pathBase(i.file_path || i.notebook_path || i.path) || t("ai.a_file") }));
  if (/^(Write|create_file)$/i.test(n)) return cut(t("ai.writing_tpl", { v0: pathBase(i.file_path || i.path) }));
  if (/^(Read|view)$/i.test(n)) return cut(t("ai.reading_tpl", { v0: pathBase(i.file_path || i.path) }));
  if (/^(Grep|Glob|search)$/i.test(n)) return cut(t("ai.searching_tpl", { v0: i.pattern || i.query || "" }));
  if (/^(Agent|Task|subagent)$/i.test(n)) return cut(t("ai.delegating_tpl", { v0: i.description || "" }));
  if (/^(WebSearch|web_search)$/i.test(n)) return cut(t("ai.searching_the_web_for_tpl", { v0: i.query || "" }));
  if (/^(WebFetch|web_fetch)$/i.test(n)) return t("ai.reading_a_web_page");
  if (n === "Skill") return cut(t("ai.using_skill_tpl", { v0: i.skill || "" }));
  if (/^todo/i.test(n)) return t("ai.updating_to_dos");
  return cut(n.startsWith("mcp__") ? n.split("__").pop() : n);
}

export const todoOf = (pairs) => {
  if (!pairs.length) return null;
  const cur = (pairs.find(([st]) => st === "in_progress") || [])[1] || "";
  return { done: pairs.filter(([st]) => st === "completed").length, total: pairs.length, cur: String(cur).replace(/\s+/g, " ").slice(0, 36) };
};

export const fmtTok = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n));
export const tokUsed = (x) => (x ? (x.out || 0) + (x.fresh || 0) : 0);

export function aiFor(segs, list, label = "") {
  const words = new Set([...(label.toLowerCase().match(/[a-z0-9][a-z0-9.+-]{2,}/g) || [])]);
  for (const run of label.match(/\p{Script=Han}+/gu) || []) for (let i = 0; i + 1 < run.length; i++) words.add(run.slice(i, i + 2));
  const out = [];
  for (const x of list || []) {
    let ov = 0;
    for (const [a, b] of segs || []) for (const [c, d] of x.segs || []) ov += Math.max(0, Math.min(b, d) - Math.max(a, c));
    if (ov < 2) continue;
    const hay = `${x.title || ""} ${x.text || ""}`.toLowerCase();
    let hit = 0;
    for (const w of words) if (hay.includes(w)) hit++;
    out.push({ ...x, overlap: Math.round(ov), related: words.size > 0 && hit >= Math.min(2, words.size) });
  }
  return out.sort((a, b) => b.related - a.related || b.overlap - a.overlap);
}

export function aiSegmentSessions(list, agent, start, end) {
  return (list || []).filter((x) => aiAgent(x) === agent).map((x) => ({
    ...x,
    overlap: unionMin((x.segs || []).map(([a, b]) => [Math.max(start, a), Math.min(end, b)]).filter(([a, b]) => b > a)),
  })).filter((x) => x.overlap > 0).sort((a, b) => b.overlap - a.overlap || (b.min || 0) - (a.min || 0));
}

export function aiHoverSession(x, meta = {}, current = true) {
  const clean = (v, max = 160) => String(v || "").replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^\s*[-*+]\s+/gm, "").replace(/\s*\^[a-z0-9-]+\s*$/i, "").replace(/\s+/g, " ").trim().slice(0, max);
  const m = current ? meta : {};
  const rounds = Array.isArray(m.rounds) ? m.rounds : [];
  const done = rounds.filter((r) => r.summary || (r.doneAt && r.said)).slice(-1)[0];
  const todo = aiAgent(x) === "claude" && m.todo;
  return {
    title: clean(m.title || x.title || (x.text || "").split(" / ")[0] || x.dir, 400),
    state: m.state || null,
    progress: todo?.total
      ? t("ai.steps_tpl", { v0: todo.done, v1: todo.total, v2: todo.cur ? ` · ${clean(todo.cur, 70)}` : "" })
      : m.turns > 0
        ? t("ai.turn_tpl", { v0: m.turns })
        : "",
    step: clean(m.step, 100),
    model: clean(m.model || x.model, 100),
    cwd: m.cwd || x.cwd || "",
    reply: current ? clean(done?.summary || done?.said || m.lastText, 100) : "",
  };
}

const stripAutoPrefix = (v) => workKey(cleanLabel(String(v || "")).replace(/^🤖\s*/, ""));

/**
 * Resolve deduplicated, metadata-enriched Agent sessions bound to or overlapping a task item.
 * @param {Object} [opts]
 * @param {any} [opts.item]
 * @param {string[] | null} [opts.journalLines]
 * @param {any} [opts.linkInfo]
 * @param {any[] | null} [opts.deckSessions]
 * @param {Map<string, any> | null} [opts.deckBindings]
 * @param {any[] | null} [opts.aiList]
 * @param {((sid: string) => any) | null} [opts.sessionMeta]
 * @param {any[] | null} [opts.fallbackSessions]
 * @param {boolean} [opts.isAuto]
 */
export function resolveTaskAgentSessions({
  item = null,
  journalLines = null,
  linkInfo = null,
  deckSessions = null,
  deckBindings = null,
  aiList = null,
  sessionMeta = null,
  fallbackSessions = null,
  isAuto = false,
} = {}) {
  if (!item || (item.kind !== "task" && !item.continuationSid)) return [];
  const aiBySid = new Map();
  for (const entry of aiList || []) {
    if (entry?.sid && !aiBySid.has(entry.sid)) aiBySid.set(entry.sid, entry);
  }
  const bySid = new Map();
  const add = (raw) => {
    const sid = raw?.sid || raw?.sessionId;
    if (!sid || bySid.has(sid)) return;
    const aiRec = aiBySid.get(sid) || null;
    const meta = typeof sessionMeta === "function" ? sessionMeta(sid) : null;
    const merged = {
      ...(aiRec || {}),
      ...(meta || {}),
      ...raw,
      sid,
      agent: raw?.agent || meta?.agent || aiRec?.agent || "claude",
      title: raw?.title || meta?.title || aiRec?.title || "",
      cwd: raw?.cwd || meta?.cwd || aiRec?.cwd || "",
      dir: raw?.dir || aiRec?.dir || (meta?.cwd ? pathBase(meta.cwd) : ""),
      app: raw?.app || meta?.app || aiRec?.app || "",
      min: raw?.min ?? aiRec?.min ?? 0,
      out: raw?.out ?? aiRec?.out ?? 0,
      fresh: raw?.fresh ?? aiRec?.fresh ?? 0,
      cached: raw?.cached ?? aiRec?.cached ?? 0,
      segs: raw?.segs || aiRec?.segs || [],
      related: raw?.related !== false,
    };
    bySid.set(sid, merged);
  };

  if (item.continuationSid) {
    add({ sid: item.continuationSid });
    return [...bySid.values()];
  }

  for (const s of deckSessions || []) add(s);
  if (linkInfo?.sid) add(linkInfo);

  if (deckBindings && typeof deckBindings[Symbol.iterator] === "function") {
    const rawLine = Array.isArray(journalLines) && item.line != null ? (journalLines[item.line] || "") : "";
    const bm = /\^([a-z0-9-]+)\s*$/i.exec(rawLine.trimEnd());
    const blockId = bm ? bm[1] : "";
    const itemNorm = stripAutoPrefix(item.label);
    for (const [sidKey, rec] of deckBindings) {
      if (!rec) continue;
      const sid = rec.sid || sidKey;
      if (!sid) continue;
      const matchBlock = blockId && rec.blockId === blockId;
      const matchKey = itemNorm && rec.key && stripAutoPrefix(rec.key) === itemNorm;
      if (matchBlock || matchKey) {
        add({ sid, agent: rec.agent || "claude", key: rec.key });
      }
    }
  }

  if (!bySid.size && Array.isArray(fallbackSessions) && fallbackSessions.length) {
    const rel = fallbackSessions.filter((s) => s?.related);
    const chosen = rel.length ? rel : (isAuto ? [fallbackSessions[0]] : []);
    for (const s of chosen) add(s);
  }

  return [...bySid.values()];
}
