import { t } from "../i18n/index.js";
import { AI_AGENTS, AI_FRESH_DAYS, AI_IDLE, AI_STORE_V, DSH_TOUCH } from "../core/constants.js";
import { aiAgent, aiDay, aiIsPrompt, aiJoin, aiOn, aiPick, aiPrimary, aiProject, aiStep, todoOf } from "../core/ai-core.js";
import { isAbsPath, normPath, stripOuterQuotes } from "../core/path-utils.js";
import { fmtDate, journalDayCutoff, unionSegs } from "../core/time.js";
import { splitLines } from "../core/tokens.js";
import { defaultHost } from "./desktop-adapter.js";
import { dshUnzstd } from "./unzstd.js";

export function codexHome(host = defaultHost) {
  const home = host.homedir();
  return host.env("CODEX_HOME") || (home ? host.pathJoin(home, ".codex") : "");
}

export function resetFromText(text, at) {
  const m = /resets\s+(?:([A-Z][a-z]{2})\s+(\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(String(text || ""));
  if (!m) return 0;
  const h = (+m[3] % 12) + (/pm/i.test(m[5]) ? 12 : 0);
  const dt = new Date(at);
  dt.setHours(h, +(m[4] || 0), 0, 0);
  const mon = m[1] ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].toLowerCase()) / 3 : -1;
  if (mon >= 0 && Number.isInteger(mon)) {
    dt.setMonth(mon, +m[2]);
    if (dt.getTime() < at) dt.setFullYear(dt.getFullYear() + 1);
  } else if (!m[1] && dt.getTime() <= at) {
    dt.setDate(dt.getDate() + 1);
  }
  return dt.getTime();
}

export function dshApiPorts(cfg, host = defaultHost) {
  return host.listDshPorts(cfg);
}

export function dshApiGet(port, urlPath, timeout = 8000, host = defaultHost) {
  return host.httpGetLocalJson(port, urlPath, timeout);
}

export async function dshApiDay(port, cfg, key, host = defaultHost) {
  const m = /^(\d{4})[_-](\d{2})[_-](\d{2})$/.exec(key);
  if (!m) return null;
  const cutoff = journalDayCutoff(cfg);
  const from = new Date(+m[1], +m[2] - 1, +m[3], Math.floor(cutoff), Math.round((cutoff % 1) * 60)).getTime();
  const to = from + 864e5 - 1;
  const snap = await dshApiGet(port, `/api/token-usage-stats?from=${from}&to=${to}&granularity=hour`, 8000, host);
  const totals = snap.totals || {};
  const out = totals.outputTokens || 0;
  const fresh = (totals.uncachedInputTokens || 0) + (totals.cacheWriteTokens || 0);
  const cached = totals.cacheReadTokens || 0;
  if (!(out || fresh || cached || totals.requestCount)) return null;
  const mid = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  const segs = [];
  for (const b of snap.series || []) {
    const u = b.totals || {};
    if (!((u.outputTokens || 0) + (u.uncachedInputTokens || 0) + (u.cacheReadTokens || 0))) continue;
    const at = Math.max(cutoff * 60, Math.min(cutoff * 60 + 1439, (b.startTime + 18e5 - mid) / 60000));
    segs.push([at, at + 1]);
  }
  const wall = segs.length;
  const models = {};
  for (const x of snap.models || []) models[x.model] = (models[x.model] || 0) + ((x.totals && x.totals.outputTokens) || 0);
  const list = (snap.topSessions || []).map((x) => {
    const u = x.totals || {};
    const at = Math.max(cutoff * 60, Math.min(cutoff * 60 + 1439, ((x.lastTime || from) - mid) / 60000));
    return {
      sid: x.id,
      agent: "dsh",
      dir: "DeepSeek Harness",
      cwd: "",
      app: "dsh",
      title: x.title || "",
      text: "",
      min: 0,
      out: u.outputTokens || 0,
      fresh: (u.uncachedInputTokens || 0) + (u.cacheWriteTokens || 0),
      cached: u.cacheReadTokens || 0,
      segs: [[at, at + 1]],
    };
  });
  const ds = {
    wall,
    agent: wall,
    out,
    fresh,
    cached,
    segs: segs.map(([a, b]) => [Math.round(a), Math.round(b)]),
    calls: totals.requestCount || 0,
    prompts: 0,
    models,
  };
  return {
    wall,
    agent: wall,
    sessions: list.length,
    prompts: 0,
    calls: totals.requestCount || 0,
    out,
    fresh,
    cached,
    segs: ds.segs,
    proj: { "DeepSeek Harness": { min: wall, out, agents: { dsh: wall } } },
    models,
    list,
    by: { dsh: ds },
  };
}

export class AiUsage {
  constructor(cfg, host = defaultHost) {
    this.cfg = cfg;
    this.host = host;
    this.live = new Map();
    this.subs = new Map();
    this.files = new Map();
    this.titles = new Map();
    this.dshApi = new Map();
    this._dshApiKeys = new Set();
    this._dshPort = 0;
  }

  async fetchDshApi(days) {
    if (!days.length || !this.host.capabilities.hasHttp) return new Set();
    const ports = await dshApiPorts(this.cfg, this.host);
    if (this._dshPort && !ports.includes(this._dshPort)) ports.unshift(this._dshPort);
    let port = 0;
    for (const p of ports) {
      try {
        await dshApiGet(p, `/api/token-usage-stats?from=${Date.now() - 36e5}&to=${Date.now()}&granularity=hour`, 5000, this.host);
        port = p;
        break;
      } catch { /* not DSH */ }
    }
    if (!port) { this._dshPort = 0; return new Set(); }
    this._dshPort = port;
    const touched = new Set();
    for (const key of days) {
      try {
        const day = await dshApiDay(port, this.cfg, key, this.host);
        if (day) { this.dshApi.set(key, day); this._dshApiKeys.add(key); touched.add(key); }
      } catch { /* retain previous */ }
    }
    return touched;
  }

  dshDays(n) {
    const today = aiDay(Date.now(), this.cfg).key, out = [];
    for (let i = 0; i < n; i++) {
      const key = aiDay(Date.now() - i * 864e5, this.cfg).key;
      if (key === today || !this._dshApiKeys.has(key)) out.push(key);
    }
    return out;
  }

  stale(agent, ms) {
    if (agent === aiPrimary(this.cfg)) return false;
    const now = Date.now();
    if (!this._todayAt || now - this._todayAt > 60e3) {
      this._todayKey = aiDay(now, this.cfg).key;
      this._freshKey = aiDay(now - AI_FRESH_DAYS * 864e5, this.cfg).key;
      this._todayAt = now;
    }
    return aiDay(ms, this.cfg).key < this._freshKey;
  }

  static roots(cfg, host = defaultHost) {
    if (!host.capabilities.localAiScan) return [];
    const home = host.homedir();
    if (!home) return [];
    const dshHome = host.env("DSH_HOME") || host.pathJoin(home, ".dsh");
    const r = [
      [host.pathJoin(home, ".claude/projects"), "claude"],
      [host.pathJoin(home, ".config/claude/projects"), "claude"],
    ];
    for (const rawDir of host.env("CLAUDE_CONFIG_DIR").split(",")) {
      const d = stripOuterQuotes(rawDir);
      if (d) r.push([host.pathJoin(host.expandHome(d), "projects"), "claude"]);
    }
    const cHome = codexHome(host);
    r.push(
      [host.pathJoin(cHome, "sessions"), "codex"],
      [host.pathJoin(cHome, "archived_sessions"), "codex"],
      [host.pathJoin(home, ".workbuddy/projects"), "workbuddy"],
      [host.pathJoin(dshHome, "sessions"), "dsh"],
      [host.pathJoin(home, ".gemini/antigravity/brain"), "antigravity"],
    );
    const on = new Set(aiOn(cfg)), seen = new Set();
    return r.filter(([d, a]) => on.has(a) && !seen.has(d) && seen.add(d));
  }

  static async codexArchived(host = defaultHost) {
    const out = new Set();
    if (!host.capabilities.localAiScan) return out;
    let names = [];
    try { names = await host.readdir(host.pathJoin(codexHome(host), "archived_sessions")); } catch { /* ignore */ }
    for (const f of names) {
      const m = /([0-9a-f]{8}-[0-9a-f-]{27})\.jsonl$/.exec(f);
      if (m) out.add(m[1]);
    }
    return out;
  }

  async codexTitles() {
    if (!this.host.capabilities.localAiScan) return;
    const p = this.host.pathJoin(codexHome(this.host), "session_index.jsonl");
    try {
      const st = await this.host.stat(p);
      if (!st || st.mtimeMs === this._idxAt) return;
      this._idxAt = st.mtimeMs;
      for (const line of splitLines(await this.host.readTextFile(p))) {
        if (!line) continue;
        try { const d = JSON.parse(line); if (d.id && d.thread_name) this.titles.set(d.id, String(d.thread_name)); } catch { /* partial */ }
      }
    } catch { /* ignore */ }
  }

  liveOf(sid, agent, ms) {
    let v = this.live.get(sid);
    if (!v) this.live.set(sid, v = { agent, at: 0, state: "run", step: "", todo: null, turns: 0, _waitReply: false });
    if (ms < v.at) return null;
    v.at = ms;
    return v;
  }

  bumpTurn(v) {
    if (!v) return;
    if (!v.turns || v._waitReply !== true) {
      v.turns = (v.turns || 0) + 1;
      v._waitReply = true;
    }
  }

  endTurn(v) {
    if (v) v._waitReply = false;
  }

  liveClaude(d, sid, ms) {
    const v = this.liveOf(sid, "claude", ms);
    if (!v) return;
    if (d.isApiErrorMessage && d.error === "rate_limit") {
      const q = d.quotaLimits || (d.apiErrorParams || {}).rate_limit_info || {};
      const text = (Array.isArray(d.message && d.message.content) ? d.message.content : []).map((b) => b.text || "").join("");
      v.state = "limit";
      v.resets = q.resetsAt ? (q.resetsAt < 1e12 ? q.resetsAt * 1000 : q.resetsAt) : resetFromText(text, ms);
      v.week = q.rateLimitType ? /seven_day|week/.test(q.rateLimitType) : /weekly/i.test(text);
      return;
    }
    if (d.isApiErrorMessage) {
      const text = (Array.isArray(d.message && d.message.content) ? d.message.content : []).map((b) => b.text || "").join("");
      v.state = "error";
      v.err = text.replace(/\s+/g, " ").replace(/^API Error:\s*/, "").trim().slice(0, 80) || d.error || "";
      return;
    }
    const c = d.message && d.message.content;
    if (d.type === "user") {
      const stopped = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("") : "";
      v.state = /^\s*\[Request interrupted/.test(stopped) ? "wait" : "run";
      if (aiIsPrompt(d)) this.bumpTurn(v);
      return;
    }
    this.endTurn(v);
    const stop = d.message && d.message.stop_reason;
    v.state = stop === "end_turn" || stop === "stop_sequence" ? "wait" : "run";
    for (const b of Array.isArray(c) ? c : []) {
      if (b.type !== "tool_use") continue;
      const i = b.input || {};
      if (b.name === "TodoWrite" && Array.isArray(i.todos)) v.todo = todoOf(i.todos.map((tk) => [tk.status, tk.activeForm || tk.content]));
      else if (b.name === "TaskCreate") {
        const tk = (v.tasks ||= { seq: 0, list: [] });
        const id = String(i.id || i.taskId || ++tk.seq);
        const label = String(i.activeForm || i.subject || i.title || i.content || i.description || "").replace(/\s+/g, " ").trim().slice(0, 36);
        tk.list.push({ id, status: String(i.status || "pending"), label });
        v.todo = this.taskTodo(tk);
      } else if (b.name === "TaskUpdate" && (i.taskId != null || i.id != null)) {
        const tk = (v.tasks ||= { seq: 0, list: [] });
        const rawId = String(i.taskId ?? i.id);
        let item = tk.list.find((x) => x.id === rawId);
        if (!item && /^\d+$/.test(rawId)) item = tk.list[+rawId - 1];
        if (!item) { item = { id: rawId, status: "pending", label: "" }; tk.list.push(item); }
        if (i.status) item.status = String(i.status);
        const label = String(i.activeForm || i.subject || i.title || i.content || "").replace(/\s+/g, " ").trim().slice(0, 36);
        if (label) item.label = label;
        v.todo = this.taskTodo(tk);
      } else v.step = aiStep(b.name, i);
    }
  }

  taskTodo(tk) {
    const alive = (tk.list || []).filter((x) => x.status !== "deleted" && x.status !== "cancelled");
    if (!alive.length) return null;
    const done = alive.filter((x) => x.status === "completed" || x.status === "done").length;
    const curItem = alive.find((x) => x.status === "in_progress") || alive.find((x) => x.status !== "completed" && x.status !== "done");
    return { done, total: alive.length, cur: curItem ? curItem.label || "" : "" };
  }

  liveCodex(d, p, sid, ms) {
    const v = this.liveOf(sid, "codex", ms);
    if (!v) return;
    if (d.type === "event_msg") {
      if (p.type === "task_complete" || p.type === "turn_aborted") { v.state = "wait"; this.endTurn(v); }
      else if (p.type === "error") { v.state = "error"; v.err = String(p.message || "").replace(/\s+/g, " ").trim().slice(0, 80); }
      else if (p.type === "task_started" || p.type === "user_message") v.state = "run";
      return;
    }
    if (p.type === "message" && p.role === "assistant") { this.endTurn(v); return; }
    if (p.type !== "function_call" && p.type !== "custom_tool_call" && p.type !== "local_shell_call") return;
    v.state = "run";
    this.endTurn(v);
    let a = {};
    try { a = typeof p.arguments === "string" ? JSON.parse(p.arguments) : p.arguments || p.action || {}; } catch { /* ignore */ }
    v.step = aiStep(p.name || p.type, a);
  }

  async readNew(p, agent, st, touched) {
    if (agent === "dsh") return this.readDsh(p, st, touched);
    let fc = this.files.get(p);
    if (!fc || st.size < fc.size) {
      this.files.set(p, fc = {
        size: 0,
        offset: 0,
        days: new Map(),
        msgs: new Map(),
        titles: new Map(),
        agent,
        sid: (/([0-9a-f]{8}-[0-9a-f-]{27})/i.exec(p) || [])[1] || this.host.pathBasename(p, ".jsonl"),
      });
      fc.id = fc.sid;
      const sm = agent === "claude" && /([0-9a-f]{8}-[0-9a-f-]{27})[\\/]subagents[\\/]agent-([^\\/]+)\.jsonl$/.exec(p);
      if (sm) { fc.sid = fc.id = sm[1]; fc.sub = sm[2]; }
      if (agent === "codex") for (const [q, o] of this.files) if (q !== p && o.agent === "codex" && o.id === fc.id) this.files.delete(q);
    }
    const buf = await this.host.readFileTailBuffer(p, fc.offset, st.size - fc.offset);
    fc.size = st.size;
    const end = buf.lastIndexOf(10);
    if (end < 0) return;
    fc.offset += end + 1;
    const lines = splitLines(buf.toString("utf8", 0, end));
    for (let i = 0; i < lines.length; i++) {
      this.ingest(lines[i], fc, touched);
      if (i % 3000 === 2999) await new Promise((r) => setTimeout(r, 0));
    }
  }

  async scan(since = 0) {
    if (!this.host.capabilities.localAiScan) return new Set();
    const touched = new Set();
    const walk = async (dir, depth, agent) => {
      let ents;
      try { ents = await this.host.readdir(dir, { withFileTypes: true }); } catch { return []; }
      const out = [];
      for (const e of ents) {
        if (agent === "antigravity" && e.isDirectory() && /^(steps|chunks|browser_sandbox|scratch|media)$/.test(e.name)) continue;
        const p = this.host.pathJoin(dir, e.name);
        if (e.isDirectory() && depth < 4) out.push(...await walk(p, depth + 1, agent));
        else if (e.isFile() && (agent === "antigravity" ? e.name === "transcript.jsonl" : /\.jsonl(\.zstd|\.zst)?$/.test(e.name))) out.push(p);
      }
      return out;
    };
    if (aiOn(this.cfg).includes("codex")) await this.codexTitles();
    for (const [root, agent] of AiUsage.roots(this.cfg, this.host)) {
      for (const p of await walk(root, 0, agent)) {
        let st;
        try { st = await this.host.stat(p); } catch { continue; }
        if (!st) continue;
        const fc = this.files.get(p);
        if (!fc && (st.mtimeMs < since || this.stale(agent, st.mtimeMs))) continue;
        if (fc && st.size === fc.size) continue;
        await this.readNew(p, agent, st, touched);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    return touched;
  }

  touchSess(fc, touched, ms, sid, cwd, app) {
    const { key, t: tMin } = aiDay(ms, this.cfg);
    touched.add(key);
    let day = fc.days.get(key);
    if (!day) fc.days.set(key, day = { sess: new Map(), prompts: 0 });
    let s = day.sess.get(sid);
    if (!s) day.sess.set(sid, s = { proj: aiProject(cwd, this.host.homedir()), cwd: cwd || "", app: app || "", agent: fc.agent, ts: [], text: "" });
    s.ts.push(tMin);
    return { key, day, s, t: tMin };
  }

  addPrompt(day, s, text) {
    day.prompts++;
    if (s.text.length < 300) s.text += (s.text ? " / " : "") + text.replace(/\s+/g, " ").slice(0, 300 - s.text.length);
  }

  ingestWorkbuddy(line, fc, touched) {
    if (!line) return;
    let d;
    try { d = JSON.parse(line); } catch { return; }
    if (d.type === "ai-title") { if (d.aiTitle) fc.titles.set(fc.sid, d.aiTitle); return; }
    if (!["message", "reasoning", "function_call", "function_call_result"].includes(d.type) || !+d.timestamp || this.stale("workbuddy", +d.timestamp)) return;
    const { key, day, s, t: tMin } = this.touchSess(fc, touched, +d.timestamp, fc.sid, d.cwd, "workbuddy");
    const lv = this.liveOf(fc.sid, "workbuddy", +d.timestamp);
    if (lv) lv.state = d.type === "message" && d.role === "assistant" ? "wait" : "run";
    if (d.type === "message" && d.role === "user") {
      const text = (Array.isArray(d.content) ? d.content : []).filter((b) => b && b.type === "input_text").map((b) => b.text || "").join("")
        .replace(/<system-reminder[\s\S]*?<\/system-reminder>/g, "").trim();
      if (text) {
        this.addPrompt(day, s, text);
        this.bumpTurn(lv);
      }
    } else if (d.type === "message" && d.role === "assistant") {
      this.endTurn(lv);
    } else if (d.type === "function_call" && lv) {
      this.endTurn(lv);
      lv.step = aiStep(d.name, d.arguments || d.input || {});
    }
    const pd = d.providerData || {}, u = pd.usage;
    if (u && pd.messageId) {
      const cached = (u.inputTokensDetails || []).reduce((k, x) => k + ((x && x.cached_tokens) || 0), 0);
      fc.msgs.set("wb:" + pd.messageId, {
        key,
        t: Math.round(tMin),
        sid: fc.sid,
        proj: s.proj,
        model: pd.requestModelName || pd.model,
        out: u.outputTokens || 0,
        fresh: Math.max(0, (u.inputTokens || 0) - cached),
        cached,
      });
    }
  }

  async readDsh(p, st, touched) {
    let fc = this.files.get(p);
    if (!fc || st.size < fc.size) {
      const dir = this.host.pathBasename(this.host.pathDirname(p));
      const base = this.host.pathBasename(p).replace(/\.jsonl(\.zstd|\.zst)?$/, "");
      const sid = /^session-/.test(dir) ? dir : (/([0-9a-f]{8}-[0-9a-f-]{27})/.exec(base) || [])[1] || base;
      this.files.set(p, fc = { size: 0, offset: 0, days: new Map(), msgs: new Map(), titles: new Map(), agent: "dsh", sid, id: sid, cwd: "", app: "dsh" });
    }
    let text;
    try {
      const rawBuf = await this.host.readFileBuffer(p);
      text = /\.(?:zst|zstd)$/i.test(p) ? Buffer.from(dshUnzstd(rawBuf)).toString("utf8") : rawBuf.toString("utf8");
    } catch { return; }
    fc.size = st.size;
    fc.days = new Map();
    fc.msgs = new Map();
    fc.titles = new Map();
    fc.cwd = "";
    this.live.delete(fc.sid);
    const lines = splitLines(text);
    for (let i = 0; i < lines.length; i++) {
      this.ingestDsh(lines[i], fc, touched);
      if (i % 2000 === 1999) await new Promise((r) => setTimeout(r, 0));
    }
  }

  ingestDsh(line, fc, touched) {
    if (!line) return;
    let d;
    try { d = JSON.parse(line); } catch { return; }
    const typ = d.type, data = d.data || {}, ms = +d.time || 0;
    if (typ === "session") {
      fc.sid = fc.id = d.id || fc.sid;
      fc.cwd = d.cwd || fc.cwd;
      fc.app = "dsh";
      fc.createdAt = d.createdAt || fc.createdAt;
      return;
    }
    if (!ms) return;
    if (typ === "session/title") {
      const title = data.title;
      if (title) fc.titles.set(fc.sid, String(title));
      return;
    }
    if (!DSH_TOUCH.has(typ) || this.stale("dsh", ms)) return;
    const { key, day, s, t: tMin } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd, "dsh");
    const v = this.liveOf(fc.sid, "dsh", ms);
    if (typ === "user/message") {
      const content = data.message ? data.message.content : data.content;
      const text = (Array.isArray(content) ? content : []).filter((b) => b && b.type === "text").map((b) => b.text || "").join("").trim();
      if (text && data.source && data.source.kind === "user") {
        this.addPrompt(day, s, text);
        if (v) { v.state = "run"; this.bumpTurn(v); }
      }
      return;
    }
    if (typ === "turn/start" || typ === "step/start") {
      if (v) { v.state = "run"; v.err = ""; }
      return;
    }
    if (typ === "tool/call") {
      if (!v) return;
      v.state = "run";
      this.endTurn(v);
      let a = {};
      try { a = typeof data.arguments === "string" ? JSON.parse(data.arguments) : data.arguments || {}; } catch { /* ignore */ }
      v.step = aiStep(data.name, a);
      return;
    }
    if (typ === "assistant/message") {
      const msg = data.message || {};
      if (v) {
        v.state = "run";
        this.endTurn(v);
        for (const b of Array.isArray(msg.content) ? msg.content : []) if (b.type === "tool-call" || b.type === "tool_use") v.step = aiStep(b.name, b.arguments || b.input);
      }
      const model = (msg.source && msg.source.model) || fc.model;
      if (model) fc.model = model;
      const u = data.usage;
      if (!u || !(u.outputTokens || u.inputTokens || u.cacheReadTokens || u.cacheWriteTokens)) return;
      const id = msg.id || `dsh:${fc.sid}:${d.seq ?? fc.msgs.size}`;
      fc.msgs.set("dsh:" + id, {
        key,
        t: Math.round(tMin),
        sid: fc.sid,
        proj: s.proj,
        model,
        out: u.outputTokens || 0,
        fresh: (u.inputTokens || 0) + (u.cacheWriteTokens || 0),
        cached: u.cacheReadTokens || 0,
      });
      return;
    }
    if (typ === "turn/end") {
      if (!v) return;
      this.endTurn(v);
      const reason = data.reason || {};
      v.state = reason.kind === "error" ? "error" : "wait";
      v.err = reason.kind === "error" ? String((reason.error && reason.error.message) || "").slice(0, 120) : "";
      v.todo = null;
    }
  }

  ingestAntigravity(line, fc, touched) {
    if (!line) return;
    let d;
    try { d = JSON.parse(line); } catch { return; }
    const ms = Date.parse(d.created_at || d.timestamp || "") || 0;
    if (!ms || (d.type !== "USER_INPUT" && d.type !== "PLANNER_RESPONSE" && d.type !== "TOOL_RESPONSE") || this.stale("antigravity", ms)) return;
    if (d.type === "PLANNER_RESPONSE" && !fc.cwd && Array.isArray(d.tool_calls)) {
      for (const tc of d.tool_calls) {
        const a = tc.args || tc.arguments || {};
        const fp = a.Path || a.TargetFile || a.DirectoryPath || "";
        if (typeof fp === "string" && isAbsPath(fp)) {
          const clean = normPath(fp).replace(/\/+$/, "");
          const parent = clean.includes("/") ? clean.slice(0, clean.lastIndexOf("/")) : clean;
          fc.cwd = /^[a-z]:$/i.test(parent) ? `${parent}/` : parent;
          break;
        }
      }
    }
    const { key, day, s, t: tMin } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd || "Antigravity", "antigravity");
    const v = this.liveOf(fc.sid, "antigravity", ms);
    if (d.type === "USER_INPUT") {
      const raw = String(d.content || "");
      const ur = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i.exec(raw);
      const text = (ur ? ur[1] : raw.replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, "").replace(/<system-reminder[\s\S]*?<\/system-reminder>/gi, "")).trim();
      if (text) {
        if (!fc.titles.has(fc.sid)) fc.titles.set(fc.sid, text.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 60) || text.slice(0, 60));
        this.addPrompt(day, s, text);
        fc._inChars = (fc._inChars || 0) + text.length;
        if (v) { v.state = "run"; v.step = t("ai.thinking"); this.bumpTurn(v); }
      }
      return;
    }
    if (d.type === "PLANNER_RESPONSE") {
      const calls = Array.isArray(d.tool_calls) ? d.tool_calls : [];
      if (v) {
        this.endTurn(v);
        if (calls.length) {
          const ask = calls.find((c) => /ask_question|notify_user/i.test(c.name || ""));
          if (ask) {
            v.state = "wait";
            v.step = t("ai.waiting_for_your_answer");
          } else {
            v.state = "run";
            const last = calls[calls.length - 1], n = String(last.name || "").replace(/^default_api:/, ""), a = last.args || last.arguments || {};
            if (n === "run_command") v.step = aiStep("Bash", { description: a.toolSummary || a.CommandLine });
            else if (n === "edit_file" || n === "replace_file_content" || n === "multi_replace_file_content") v.step = aiStep("Edit", { path: a.Path || a.TargetFile });
            else if (n === "write_file" || n === "write_to_file") v.step = aiStep("Write", { path: a.Path || a.TargetFile });
            else if (n === "read_file" || n === "view_file") v.step = aiStep("Read", { path: a.Path || a.AbsolutePath });
            else v.step = aiStep(n, a);
          }
        } else {
          v.state = "wait";
          v.step = "";
        }
      }
      const outChars = String(d.content || "").length + String(d.thinking || "").length + calls.reduce((n, tc) => n + JSON.stringify(tc.args || tc.arguments || {}).length, 0);
      const inChars = fc._inChars || 0;
      fc._inChars = 0;
      const outTok = Math.ceil(outChars / 3.5), inTok = Math.ceil(inChars / 3.5);
      if (outTok || inTok) {
        fc.msgs.set(`ag:${fc.sid}:${d.step_index ?? fc.msgs.size}`, { key, t: Math.round(tMin), sid: fc.sid, proj: s.proj, model: "antigravity", out: outTok, fresh: inTok, cached: 0 });
      }
    }
  }

  ingestCodex(line, fc, touched) {
    if (!line) return;
    let d;
    try { d = JSON.parse(line); } catch { return; }
    const p = d.payload || {};
    if (d.type === "session_meta") {
      fc.cwd = p.cwd || ""; fc.app = p.originator || "codex";
      if (p.thread_source === "subagent" && p.parent_thread_id) fc.sid = String(p.parent_thread_id);
      return;
    }
    if (d.type === "turn_context") { if (p.model) fc.model = p.model; return; }
    const ms = Date.parse(d.timestamp);
    if (!ms || (d.type !== "event_msg" && d.type !== "response_item")) return;
    if (this.stale("codex", ms)) {
      const tk = d.type === "event_msg" && p.type === "token_count" && p.info && p.info.total_token_usage;
      if (tk) fc.tot = { out: tk.output_tokens || 0, fresh: Math.max(0, (tk.input_tokens || 0) - (tk.cached_input_tokens || 0)), cached: tk.cached_input_tokens || 0 };
      return;
    }
    const { key, day, s, t: tMin } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd, fc.app);
    this.liveCodex(d, p, fc.sid, ms);
    if (d.type === "response_item" && p.type === "message" && p.role === "user") {
      const text = (Array.isArray(p.content) ? p.content : []).filter((b) => b && b.type === "input_text").map((b) => b.text || "").join("").trim();
      if (text && !text.startsWith("<")) {
        this.addPrompt(day, s, text);
        this.bumpTurn(this.live.get(fc.sid));
      }
    }
    const tk = d.type === "event_msg" && p.type === "token_count" && p.info && p.info.total_token_usage;
    if (tk) {
      const prev = fc.tot || { out: 0, fresh: 0, cached: 0 };
      const cur = { out: tk.output_tokens || 0, fresh: Math.max(0, (tk.input_tokens || 0) - (tk.cached_input_tokens || 0)), cached: tk.cached_input_tokens || 0 };
      const m = { key, t: Math.round(tMin), sid: fc.sid, proj: s.proj, model: fc.model, out: Math.max(0, cur.out - prev.out), fresh: Math.max(0, cur.fresh - prev.fresh), cached: Math.max(0, cur.cached - prev.cached) };
      if (m.out || m.fresh || m.cached) fc.msgs.set(`codex:${fc.id || fc.sid}:${fc.msgs.size}`, m);
      fc.tot = cur;
    }
  }

  ingest(line, fc, touched) {
    if (fc.agent === "workbuddy") return this.ingestWorkbuddy(line, fc, touched);
    if (fc.agent === "codex") return this.ingestCodex(line, fc, touched);
    if (fc.agent === "dsh") return this.ingestDsh(line, fc, touched);
    if (fc.agent === "antigravity") return this.ingestAntigravity(line, fc, touched);
    if (!line || (line.indexOf('"type":"assistant"') < 0 && line.indexOf('"type":"user"') < 0 && line.indexOf('"type":"custom-title"') < 0)) return;
    let d;
    try { d = JSON.parse(line); } catch { return; }
    if (d.type === "custom-title") { if (d.customTitle) fc.titles.set(d.sessionId, d.customTitle); return; }
    if (d.type !== "assistant" && d.type !== "user") return;
    const ms = Date.parse(d.timestamp);
    if (!ms || this.stale("claude", ms)) return;
    const { key, t: tMin } = aiDay(ms, this.cfg);
    touched.add(key);
    let day = fc.days.get(key);
    if (!day) fc.days.set(key, day = { sess: new Map(), prompts: 0 });
    const proj = aiProject(d.cwd, this.host.homedir());
    const sid = d.sessionId || "?";
    let s = day.sess.get(sid);
    if (!s) day.sess.set(sid, s = { proj, cwd: d.cwd || "", app: d.entrypoint || "", agent: "claude", ts: [], text: "" });
    s.ts.push(tMin);
    if (!d.isSidechain && !d.isMeta) this.liveClaude(d, sid, ms);
    if (d.type === "user") {
      const text = aiIsPrompt(d);
      if (text) {
        day.prompts++;
        if (s.text.length < 300) s.text += (s.text ? " / " : "") + text.replace(/\s+/g, " ").slice(0, 300 - s.text.length);
      }
      return;
    }
    const u = d.message && d.message.usage;
    if (!u || !d.message.id) return;
    fc.msgs.set(d.message.id + ":" + (d.requestId || ""), {
      key,
      t: Math.round(tMin),
      sid,
      proj: s.proj,
      model: d.message.model,
      out: u.output_tokens || 0,
      fresh: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0),
      cached: u.cache_read_input_tokens || 0,
    });
  }

  summary(key) {
    const sess = new Map(), titles = new Map(this.titles), asked = {};
    let prompts = 0;
    for (const fc of this.files.values()) {
      for (const [sid, title] of fc.titles) titles.set(sid, title);
      const day = fc.days.get(key);
      if (!day) continue;
      prompts += day.prompts;
      asked[fc.agent || "claude"] = (asked[fc.agent || "claude"] || 0) + day.prompts;
      for (const [sid, s] of day.sess) {
        const cur = sess.get(sid);
        if (cur) { cur.ts.push(...s.ts); if (cur.text.length < 300 && s.text) cur.text += " / " + s.text; }
        else sess.set(sid, { proj: s.proj, cwd: s.cwd, app: s.app, agent: aiAgent(s), ts: [...s.ts], text: s.text, segs: [], min: 0, out: 0, fresh: 0, cached: 0 });
      }
    }
    if (!sess.size) return this.dshApi.get(key) || null;
    const res = { wall: 0, agent: 0, sessions: sess.size, prompts, calls: 0, out: 0, fresh: 0, cached: 0, segs: [], proj: {}, models: {}, list: [], by: {} };
    const spans = [];
    for (const s of sess.values()) {
      s.ts.sort((a, b) => a - b);
      let a = s.ts[0], b = a + 1;
      const g = (res.by[s.agent] ||= { wall: 0, agent: 0, out: 0, segs: [], calls: 0, fresh: 0, cached: 0, prompts: asked[s.agent] || 0, models: {} });
      const push = () => {
        spans.push([a, b]); s.segs.push([a, b]); s.min += b - a; res.agent += b - a; g.agent += b - a; g.segs.push([a, b]);
        const pj = (res.proj[s.proj] ||= { min: 0, out: 0 });
        pj.min += b - a;
        (pj.agents ||= {})[s.agent] = (pj.agents[s.agent] || 0) + b - a;
      };
      for (const tMin of s.ts.slice(1)) {
        if (tMin - b <= AI_IDLE) b = Math.max(b, tMin);
        else { push(); a = tMin; b = tMin + 1; }
      }
      push();
    }
    spans.sort((x, y) => x[0] - y[0]);
    for (const [a, b] of spans) {
      const last = res.segs[res.segs.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b); else res.segs.push([a, b]);
    }
    res.wall = res.segs.reduce((s, [a, b]) => s + b - a, 0);
    const seen = new Set();
    const pulseMap = new Map();
    for (const fc of this.files.values()) for (const [id, m] of fc.msgs) {
      if (m.key !== key || seen.has(id)) continue;
      seen.add(id);
      res.calls++; res.out += m.out; res.fresh += m.fresh; res.cached += m.cached;
      if (Number.isFinite(m.t)) {
        const bMin = Math.floor(m.t / 5) * 5;
        const pb = pulseMap.get(bMin) || [bMin, 0, 0];
        pb[1] += (m.out || 0) + Math.round((m.fresh || 0) * 0.25);
        pb[2] += 1;
        pulseMap.set(bMin, pb);
      }
      (res.proj[m.proj] ||= { min: 0, out: 0 }).out += m.out;
      const live = m.model && m.model !== "<synthetic>";
      if (sess.has(m.sid)) {
        const g = res.by[sess.get(m.sid).agent];
        const ss = sess.get(m.sid);
        ss.out += m.out; ss.fresh += m.fresh; ss.cached += m.cached; g.out += m.out; g.calls++; g.fresh += m.fresh; g.cached += m.cached;
        if (live) g.models[m.model] = (g.models[m.model] || 0) + m.out;
      }
      if (live) res.models[m.model] = (res.models[m.model] || 0) + m.out;
    }
    res.wall = Math.round(res.wall); res.agent = Math.round(res.agent);
    res.segs = res.segs.map(([a, b]) => [Math.round(a), Math.round(b)]);
    for (const p of Object.values(res.proj)) { p.min = Math.round(p.min); for (const k in p.agents || {}) p.agents[k] = Math.round(p.agents[k]); }
    for (const g of Object.values(res.by)) {
      g.segs = unionSegs(g.segs).map(([a, b]) => [Math.round(a), Math.round(b)]);
      g.wall = g.segs.reduce((k, [a, b]) => k + b - a, 0);
      g.agent = Math.round(g.agent);
    }
    for (const [sid, s] of sess) {
      res.list.push({
        sid,
        agent: s.agent,
        dir: s.proj,
        cwd: s.cwd || "",
        app: s.app || "",
        title: titles.get(sid) || "",
        text: s.text.slice(0, 300),
        min: Math.round(s.min),
        out: s.out,
        fresh: s.fresh,
        cached: s.cached,
        segs: s.segs.map(([a, b]) => [Math.round(a), Math.round(b)]),
      });
    }
    if (pulseMap.size) res.pulses = [...pulseMap.values()].sort((a, b) => a[0] - b[0]);
    const dsh = !(res.by && res.by.dsh) ? this.dshApi.get(key) : null;
    return dsh ? aiJoin(res, dsh) : res;
  }

  merge(store, touched, force = false) {
    const t0 = new Date();
    t0.setDate(t0.getDate() - AI_FRESH_DAYS);
    const frozen = fmtDate(t0, this.cfg.format);
    let changed = false;
    for (const key of touched) {
      if (store.days[key] && key < frozen && !force) continue;
      let s = this.summary(key);
      const old = store.days[key];
      if (old && key < aiDay(Date.now(), this.cfg).key) {
        const keep = Object.keys(AI_AGENTS).filter((k) => k !== aiPrimary(this.cfg) && !(s && s.by && s.by[k]));
        const part = keep.length ? aiPick(old, { aiAgents: Object.fromEntries(Object.keys(AI_AGENTS).map((k) => [k, keep.includes(k)])), aiPrimary: keep[0] }) : null;
        if (part && part.by && keep.some((k) => part.by[k])) s = aiJoin(s, part);
      }
      if (s && JSON.stringify(s) !== JSON.stringify(store.days[key])) { store.days[key] = s; changed = true; }
    }
    return changed;
  }
}

export { AI_STORE_V };
