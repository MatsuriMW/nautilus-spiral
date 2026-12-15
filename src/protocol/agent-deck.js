import { cleanLabel, fmtDate, workKey } from "../core/time.js";
import { assessAgentDeckReviewReadiness, extractDeckProjectRegistry, normalizeProjectSnapshot } from "../core/deck-projects.js";

/**
 * @typedef {Object} AgentDeckUsageDay
 * @property {number} [wall]
 * @property {number} [agent]
 * @property {number} [out]
 * @property {Array<[number, number]>} [segs]
 * @property {Record<string, any>} [by]
 * @property {Array<Record<string, any>>} [list]
 * @property {string} [imported]
 * @property {boolean} [_fromDeck]
 * @property {Record<string, string>} [deckBlockKeys]
 * @property {Record<string, string>} [crossDaySids]
 */

/**
 * @typedef {Object} AgentDeckUsageSnapshot
 * @property {Record<string, AgentDeckUsageDay>} days
 * @property {boolean} _fromDeck
 * @property {Record<string, any>} agents
 * @property {string[]} enabledAgents
 */

/**
 * @typedef {Object} AgentDeckTaskBinding
 * @property {string} [sid]
 * @property {string} [agent]
 * @property {string} [path]
 * @property {string} [blockId]
 * @property {string} [key]
 * @property {boolean} [skip]
 * @property {boolean} [gone]
 * @property {boolean} [crossDayLinked]
 */

/**
 * @typedef {Object} AgentDeckReadOnlySnapshot
 * @property {number} schemaVersion
 * @property {number} generatedAt
 * @property {string} todayKey
 * @property {Record<string, AgentDeckUsageDay>} days
 * @property {Record<string, any>} agents
 * @property {string[]} enabledAgents
 * @property {Record<string, Record<string, AgentDeckTaskBinding>>} autoLogState
 * @property {Record<string, AgentDeckTaskBinding>} taskBindings
 * @property {Record<string, Record<string, any>>} sessionMeta
 * @property {Record<string, any> | null} journalPolicy
 * @property {Record<string, any> | null} [projectRegistry]
 * @property {Record<string, string>} [shortSids]
 */

function attachCrossDayBlockKeys(days, autoLogState, shortSids = null) {
  const crossDay = new Map();
  const fallbackBlocks = new Map();
  for (const [, state] of Object.entries(autoLogState || {}).sort(([a], [b]) => a.localeCompare(b))) {
    for (const [sid, rec] of Object.entries(state || {})) {
      if (!rec || rec.skip || rec.gone) continue;
      const blockId = String(rec.blockId || "").trim();
      if (!blockId) continue;
      if (rec.crossDayLinked) {
        if (!crossDay.has(sid)) crossDay.set(sid, blockId);
      } else if (!fallbackBlocks.has(sid)) {
        fallbackBlocks.set(sid, blockId);
      }
    }
  }
  const dayCounts = new Map();
  for (const d of Object.values(days || {})) {
    if (!d?.list?.length) continue;
    const seenDay = new Set();
    for (const { sid } of d.list) {
      if (!sid || seenDay.has(sid)) continue;
      seenDay.add(sid);
      dayCounts.set(sid, (dayCounts.get(sid) || 0) + 1);
    }
  }
  for (const [sid, blockId] of fallbackBlocks.entries()) {
    if (!crossDay.has(sid) && (dayCounts.get(sid) || 0) >= 2) {
      crossDay.set(sid, blockId);
    }
  }
  const crossSids = new Set(crossDay.keys());
  for (const [sid, count] of dayCounts.entries()) {
    if (count >= 2) crossSids.add(sid);
  }
  if (!crossSids.size) return;
  for (const d of Object.values(days || {})) {
    if (!d) continue;
    for (const { sid } of d.list || []) {
      if (crossDay.has(sid)) (d.deckBlockKeys ??= {})[sid] = crossDay.get(sid);
      if (crossSids.has(sid)) (d.crossDaySids ??= {})[sid] = String(shortSids?.[sid] || "");
    }
  }
}

/**
 * Explicit Agent Deck integration contract (`AgentDeckAdapter`), with both:
 * 1) `ObsidianAgentDeckBridge`: wraps the live in-Obsidian `agent-deck` plugin
 * 2) `ReadOnlySnapshotAgentDeckAdapter`: consumes an exported JSON snapshot so
 *    standalone/mobile/non-Obsidian clients can inspect Agent sessions identically.
 */

export class AgentDeckAdapter {
  isAvailable() { return false; }
  getMode() { return "none"; }
  getRawPlugin() { return null; }
  getCatalog() { return {}; }
  /** @returns {AgentDeckUsageSnapshot | null} */
  getAiUsageSnapshot(_format) { return null; }
  /** @returns {Record<string, AgentDeckTaskBinding>} */
  getDayState(_dayKey, _format) { return {}; }
  /** @returns {Record<string, AgentDeckTaskBinding>} */
  getTaskBindings() { return {}; }
  /** @returns {Map<string, AgentDeckTaskBinding>} */
  getJournalBindings(_dayKey, _filePath, _format) { return new Map(); }
  getSessionMeta(_sid) { return null; }
  getSessionState(_sid) { return null; }
  listMetaKeys() { return []; }
  canOpenConversation() { return false; }
  openConversation(_session) { return false; }
  sessionsAtTask(_filePath, _line, _lines) { return []; }
  openSession(_sid, _agent, _session) { return false; }
  /** @param {Record<string, any>} [_opts] @returns {Record<string, any> | null} */
  getProjectRegistry(_opts) { return null; }
  canOpenProjectBoard() { return false; }
  openProjectTaskBoard(_opts) { return false; }
  invalidateSnapshotCache() {}
  /** @param {"project_board" | "dashboard"} [feature] */
  getCompanionStatus(feature = "project_board") { return assessAgentDeckReviewReadiness({ requiredFeature: feature }); }
  getOwnJournalPolicy() { return null; }
  async applySharedJournalPolicy(_policy, _meta) { return false; }
}

const SNAP_MEMO_TTL_MS = 4000;

/**
 * Live Obsidian plugin bridge wrapping `app.plugins.plugins["agent-deck"]`.
 */
export class ObsidianAgentDeckBridge extends AgentDeckAdapter {
  constructor(getPluginFn, parseFormattedDayFn = null, getManifestFn = null) {
    super();
    this._getPlugin = getPluginFn;
    this._parseDay = parseFormattedDayFn;
    this._getManifest = getManifestFn;
    this._snapMemo = null;
    this._projMemo = null;
  }

  invalidateSnapshotCache() {
    this._snapMemo = null;
    this._projMemo = null;
  }

  getRawPlugin() { return this._getPlugin?.() || null; }
  isAvailable() { return Boolean(this.getRawPlugin()); }
  getMode() { return this.isAvailable() ? "obsidian-live" : "none"; }
  getCatalog() { const d = this.getRawPlugin(); return (typeof d?.agentCatalog === "function" ? d.agentCatalog() : null) || d?.catalog || d?.agents || {}; }

  getAiUsageSnapshot(format) {
    const deck = this.getRawPlugin();
    const fn = deck?.spiralUsageSnapshot;
    if (!deck || typeof fn !== "function") return null;
    const now = Date.now();
    const memo = this._snapMemo;
    if (memo && memo.deck === deck && memo.fn === fn && memo.settings === deck.settings && memo.format === format && now - memo.at < SNAP_MEMO_TTL_MS) return memo.value;
    const snap = fn.call(deck, format);
    if (!snap || !snap.days) { this._snapMemo = { deck, fn, settings: deck.settings, format, at: now, value: null }; return null; }
    const days = {};
    for (const [k, d] of Object.entries(snap.days)) if (d) days[k] = { ...d, _fromDeck: true };
    attachCrossDayBlockKeys(days, deck.settings?.autoLogState, snap.shortSids);
    const value = { days, _fromDeck: true, agents: snap.agents || {}, enabledAgents: snap.enabledAgents || [] };
    this._snapMemo = { deck, fn, settings: deck.settings, format, at: now, value };
    return value;
  }

  getDayState(dayKey, format) {
    const states = this.getRawPlugin()?.settings?.autoLogState;
    if (!states || !dayKey) return {};
    if (/^\d{4}_\d{2}_\d{2}$/.test(dayKey)) return states[dayKey] || {};
    if (this._parseDay) {
      const under = this._parseDay(dayKey, format);
      if (under) return states[under] || {};
    }
    const norm = String(dayKey).replace(/-/g, "_");
    return states[norm] || {};
  }

  getTaskBindings() { return this.getRawPlugin()?.settings?.taskBindings || {}; }

  getJournalBindings(dayKey, filePath, format) {
    const deck = this.getRawPlugin();
    const valid = (rec) => rec && !rec.skip && !rec.gone && (!rec.path || rec.path === filePath);
    const bindings = new Map(Object.entries(this.getDayState(dayKey, format)).filter(([, rec]) => valid(rec)));
    for (const [key, rec] of Object.entries(this.getTaskBindings())) {
      if (!valid(rec) || !rec.blockId) continue;
      let sid = rec.sid || key;
      if (!rec.sid && key.includes(":")) {
        const prefix = key.split(":")[1];
        if (!prefix) continue;
        const matches = [...(deck?.usage?.meta?.keys() || [])].filter((id) => id.startsWith(prefix));
        if (matches.length !== 1) continue;
        sid = matches[0];
      }
      if (!bindings.has(sid)) bindings.set(sid, rec);
    }
    return bindings;
  }

  getSessionMeta(sid) {
    const deck = this.getRawPlugin();
    return (sid && (deck?.usage?.meta?.get(sid) || deck?._rescanMeta?.get(sid))) || null;
  }

  getSessionState(sid) {
    const deck = this.getRawPlugin();
    const meta = this.getSessionMeta(sid);
    if (!meta) return null;
    return (deck.applyExternalState?.(meta) || meta).state || null;
  }

  canOpenConversation() { return typeof this.getRawPlugin()?.openConversation === "function"; }

  openConversation(session) {
    const deck = this.getRawPlugin();
    const sid = session?.sid || session?.sessionId;
    if (!deck || typeof deck.openConversation !== "function" || !sid) return false;
    const meta = this.getSessionMeta(sid);
    deck.openConversation({
      ...(meta || {}),
      ...(session || {}),
      sid,
      agent: session?.agent || meta?.agent || "claude",
    });
    return true;
  }

  sessionsAtTask(filePath, line, lines) {
    const deck = this.getRawPlugin();
    if (!deck || typeof deck.sessionsAtTask !== "function" || !filePath || line == null) return [];
    try {
      const list = deck.sessionsAtTask(filePath, line, lines);
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  openSession(sid, agent = "claude", session = null) {
    const deck = this.getRawPlugin();
    if (!deck) return false;
    if (typeof deck.openSessionBySid === "function") {
      deck.openSessionBySid(sid, agent);
      return true;
    }
    if (typeof deck.openSession === "function") {
      deck.openSession(agent, sid, session?.app || "", session || undefined);
      return true;
    }
    if (typeof deck.activateView === "function") {
      deck.activateView();
      return true;
    }
    return false;
  }

  getProjectRegistry(opts) {
    const deck = this.getRawPlugin();
    const fn = deck?.spiralProjectSnapshot;
    const reqDays = Math.max(1, Number(opts?.days) || 45);
    const now = Date.now();
    const memo = this._projMemo;
    if (deck && memo && memo.deck === deck && memo.fn === fn && memo.settings === deck.settings && memo.days >= reqDays && now - memo.at < SNAP_MEMO_TTL_MS) return memo.value;
    const snap = typeof fn === "function" ? fn.call(deck, opts) : null;
    const value = snap ? normalizeProjectSnapshot(snap) : extractDeckProjectRegistry(deck?.settings);
    if (deck) this._projMemo = { deck, fn, settings: deck.settings, days: reqDays, at: now, value };
    return value;
  }
  canOpenProjectBoard() { return typeof this.getRawPlugin()?.openProjectTaskBoard === "function"; }
  /** @param {"project_board" | "dashboard"} [feature] */
  getCompanionStatus(feature = "project_board") { return assessAgentDeckReviewReadiness({ rawPlugin: this.getRawPlugin(), manifest: this._getManifest?.() || null, requiredFeature: feature }); }
  openProjectTaskBoard(opts = {}) {
    const deck = this.getRawPlugin();
    if (!deck || typeof deck.openProjectTaskBoard !== "function") return false;
    try { deck.openProjectTaskBoard(opts); return true; } catch { return false; }
  }
  getOwnJournalPolicy() { const d = this.getRawPlugin(); return typeof d?.getOwnJournalPolicy === "function" ? d.getOwnJournalPolicy() : null; }

  async applySharedJournalPolicy(policy, meta) {
    const deck = this.getRawPlugin();
    if (typeof deck?.applySharedJournalPolicy === "function") {
      await deck.applySharedJournalPolicy(policy, meta);
      return true;
    }
    return false;
  }
}

/**
 * Pure read-only Snapshot adapter for standalone clients, mobile views, and offline tests.
 * Consumes a plain JSON snapshot `{ schemaVersion: 1, days, agents, enabledAgents, autoLogState, taskBindings, sessionMeta, journalPolicy }`.
 */
export class ReadOnlySnapshotAgentDeckAdapter extends AgentDeckAdapter {
  /** @param {Partial<AgentDeckReadOnlySnapshot>} [snapshot] */
  constructor(snapshot = {}) {
    super();
    /** @type {Partial<AgentDeckReadOnlySnapshot>} */
    this._snap = snapshot && typeof snapshot === "object" ? snapshot : {};
    this._meta = new Map(Object.entries(this._snap.sessionMeta || {}));
  }

  isAvailable() { return Boolean(this._snap && (this._snap.days || this._snap.autoLogState || this._meta.size)); }
  getMode() { return "readonly-snapshot"; }
  getCatalog() { return this._snap.agents || {}; }

  getAiUsageSnapshot(_format) {
    if (!this._snap.days) return null;
    const days = {};
    for (const [k, d] of Object.entries(this._snap.days)) {
      if (d) days[k] = { ...d, _fromDeck: true };
    }
    attachCrossDayBlockKeys(days, this._snap.autoLogState, this._snap.shortSids);
    return {
      days,
      _fromDeck: true,
      agents: this._snap.agents || {},
      enabledAgents: this._snap.enabledAgents || [],
    };
  }

  getDayState(dayKey) {
    const states = this._snap.autoLogState || {};
    if (!dayKey) return {};
    if (states[dayKey]) return states[dayKey];
    const norm = String(dayKey).replace(/-/g, "_");
    return states[norm] || {};
  }

  getTaskBindings() { return this._snap.taskBindings || {}; }

  getJournalBindings(dayKey, filePath) {
    const valid = (rec) => rec && !rec.skip && !rec.gone && (!rec.path || rec.path === filePath);
    const bindings = new Map(Object.entries(this.getDayState(dayKey)).filter(([, rec]) => valid(rec)));
    for (const [key, rec] of Object.entries(this.getTaskBindings())) {
      if (!valid(rec) || !rec.blockId) continue;
      let sid = rec.sid || key;
      if (!rec.sid && key.includes(":")) {
        const prefix = key.split(":")[1];
        if (!prefix) continue;
        const matches = [...this._meta.keys()].filter((id) => id.startsWith(prefix));
        if (matches.length !== 1) continue;
        sid = matches[0];
      }
      if (!bindings.has(sid)) bindings.set(sid, rec);
    }
    return bindings;
  }

  getSessionMeta(sid) { return this._meta.get(sid) || null; }
  getSessionState(sid) { return this.getSessionMeta(sid)?.state || null; }
  getProjectRegistry() { return this._snap.projectRegistry ? normalizeProjectSnapshot(this._snap.projectRegistry) : null; }
  getOwnJournalPolicy() { return this._snap.journalPolicy || null; }
}

export function extractAutoKeysFromState(dayStateObj = {}) {
  const out = new Set();
  for (const r of Object.values(dayStateObj || {})) {
    if (!r?.key || r.skip || r.gone) continue;
    out.add(r.key);
    const cleaned = workKey(cleanLabel(r.key));
    if (cleaned) out.add(cleaned);
  }
  return out;
}

/** @param {Record<string, any>} [opts] @returns {AgentDeckReadOnlySnapshot} */
export function buildAgentDeckReadOnlySnapshot({ usageStore, autoLogState, taskBindings, sessionMeta, journalPolicy, projectRegistry, dateNow = new Date() } = {}) {
  return {
    schemaVersion: 1,
    generatedAt: dateNow.getTime(),
    todayKey: fmtDate(dateNow, "YYYY_MM_DD"),
    days: usageStore?.days || {},
    agents: usageStore?.agents || {},
    enabledAgents: usageStore?.enabledAgents || [],
    autoLogState: autoLogState || {},
    taskBindings: taskBindings || {},
    sessionMeta: sessionMeta instanceof Map ? Object.fromEntries(sessionMeta.entries()) : (sessionMeta || {}),
    journalPolicy: journalPolicy || null,
    projectRegistry: projectRegistry || null,
  };
}
