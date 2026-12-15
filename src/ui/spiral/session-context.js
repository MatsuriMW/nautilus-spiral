import { aiDay as resolveAiDay, resolveTaskAgentSessions } from "../../core/ai-core.js";
import { fastHash } from "../../core/cache-sig.js";
import { linkUnder } from "../../core/journal.js";
import { isAutoTask } from "../../core/schedule.js";
import { normalize } from "../../core/time.js";

/**
 * Aggregate Agent Deck round timestamps into 5-minute AI pulse buckets for 2.5D relief overlays.
 */
export function collectDeckAiPulses(agentDeck, ai, dayKey, cfg, bridge = null) {
  if (Array.isArray(ai?.pulses) && ai.pulses.length) return ai.pulses;
  if ((!agentDeck && !bridge) || !Array.isArray(ai?.list)) return null;
  const getMeta = (sid) => (sid ? (bridge?.getSessionMeta?.(sid) || agentDeck?.getSessionMeta?.(sid) || agentDeck?.usage?.meta?.get(sid) || agentDeck?._rescanMeta?.get(sid) || null) : null);
  const buckets = new Map();
  for (const s of ai.list) {
    const meta = getMeta(s?.sid);
    const rounds = Array.isArray(meta?.rounds) ? meta.rounds : [];
    if (!rounds.length) continue;
    const avgTok = Math.round(((s.out || 0) + (s.fresh || 0) * 0.25) / rounds.length);
    for (const r of rounds) {
      const ms = r?.isBtw ? 0 : Number(r?.doneAt || r?.startedAt || r?.at || 0);
      if (!(ms > 0)) continue;
      const d = resolveAiDay(ms, cfg);
      if (d.key !== dayKey) continue;
      const bMin = Math.floor(normalize(d.t, cfg) / 5) * 5;
      const row = buckets.get(bMin) || [bMin, 0, 0];
      const roundTok = Number(r?.out || 0) + Number(r?.tok || 0) || avgTok;
      row[1] += roundTok;
      row[2] += 1;
      buckets.set(bMin, row);
    }
  }
  return buckets.size ? [...buckets.values()].sort((a, b) => a[0] - b[0]) : null;
}

/**
 * Collect Markdown file modification timestamps falling on `dayKey` for 2.5D note pulse markers.
 */
export function collectDayNotePulses(app, dayKey, cfg) {
  const files = app?.vault?.getMarkdownFiles?.();
  if (!Array.isArray(files) || !files.length) return [];
  const out = [];
  for (const f of files) {
    const ms = Number(f?.stat?.mtime);
    if (!(ms > 0)) continue;
    const d = resolveAiDay(ms, cfg);
    if (d.key !== dayKey) continue;
    out.push(Math.round(normalize(d.t, cfg)));
  }
  return out;
}

/**
 * Build a stable signature over live Agent Deck session states and round counts for incremental renders.
 */
export function buildLiveAiSig({ realRel, playing, aiDayRaw, deckBindings, agentDeck, plugin }) {
  if (realRel !== 0 || playing) return "";
  const getMeta = (sid) => (sid ? (plugin?.agentDeckBridge?.getSessionMeta?.(sid) || agentDeck?.getSessionMeta?.(sid) || agentDeck?.usage?.meta?.get(sid) || agentDeck?._rescanMeta?.get(sid) || null) : null);
  const stateOf = (sid) => {
    const meta = getMeta(sid);
    return meta ? ((agentDeck?.applyExternalState?.(meta) || meta).state || "") : (sid ? plugin._ai?.live?.get(sid)?.state || "" : "");
  };
  const rc = (sid) => { const rs = getMeta(sid)?.rounds; return Array.isArray(rs) ? rs.filter((r) => r && !r.isBtw).length : 0; };
  const aiRows = (aiDayRaw?.list || []).map((s) => [s?.sid || "", s?.agent || "", s?.segs || null, s?.out || 0, s?.turns || 0, s?.title || "", stateOf(s?.sid), rc(s?.sid)]);
  const bindRows = deckBindings ? [...deckBindings.entries()].map(([sid, r]) => [sid, r?.blockId || "", r?.key || "", stateOf(sid)]) : [];
  return fastHash(JSON.stringify([aiRows, bindRows]));
}

/**
 * Resolve AI Agent sessions linked to a given task item within the active day context.
 */
export function resolveViewTaskSessions({ plugin, sessionCtx, item, override = {} }) {
  if (!item || (item.kind !== "task" && !item.continuationSid)) return [];
  const ctx = { ...(sessionCtx || {}), ...override };
  const lines = ctx.journalLines || null;
  const linkInfo = lines && item.line != null ? linkUnder(lines, item.line) : null;
  const deckSessions = ctx.file?.path && item.line != null && lines
    ? (plugin?.agentDeckBridge?.sessionsAtTask?.(ctx.file.path, item.line, lines) || [])
    : [];
  const sessionMeta = (sid) => plugin?.agentDeckBridge?.getSessionMeta?.(sid) || ctx.agentDeck?.usage?.meta?.get(sid) || ctx.agentDeck?._rescanMeta?.get(sid) || plugin?._ai?.live?.get(sid) || null;
  const fallbackSessions = typeof ctx.aiOf === "function" ? ctx.aiOf(item) : [];
  const isAuto = Boolean(item.auto || isAutoTask(item, ctx.autoKeys));
  return resolveTaskAgentSessions({
    item,
    journalLines: lines,
    linkInfo,
    deckSessions,
    deckBindings: ctx.deckBindings,
    aiList: ctx.aiDay?.list || null,
    sessionMeta,
    fallbackSessions,
    isAuto,
  });
}
