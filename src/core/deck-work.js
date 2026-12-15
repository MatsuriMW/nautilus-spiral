import { linkUnder } from "./journal.js";
import { unionSegs, unionMin } from "./time.js";

/**
 * Check whether an Agent Deck session ID is tracked as a cross-day continuation on `aiDay`.
 * @param {any} aiDay
 * @param {string} sid
 * @returns {boolean}
 */
export function isCrossDaySession(aiDay, sid) {
  return Boolean(
    sid && (aiDay?.deckBlockKeys?.[sid] || (aiDay?.crossDaySids && Object.hasOwn(aiDay.crossDaySids, sid))),
  );
}

/**
 * Count cross-day session linkage entries across `deckBlockKeys` and `crossDaySids`.
 * @param {any} aiDay
 * @returns {number}
 */
export function crossDayRefCount(aiDay) {
  return (aiDay?.deckBlockKeys ? Object.keys(aiDay.deckBlockKeys).length : 0)
    + (aiDay?.crossDaySids ? Object.keys(aiDay.crossDaySids).length : 0);
}

/**
 * Fingerprint cross-day Agent Deck linkage & session segments for past-day render/compute cache keys.
 * @param {any} aiDay
 * @returns {string}
 */
export function deckCrossDaySig(aiDay) {
  const cross = aiDay?.deckBlockKeys || aiDay?.crossDaySids;
  if (!cross) return "";
  return JSON.stringify([
    aiDay.deckBlockKeys || null,
    aiDay.crossDaySids || null,
    (aiDay.list || [])
      .filter((x) => isCrossDaySession(aiDay, x?.sid))
      .map((x) => [x.sid, x.segs]),
  ]);
}

export const CONTINUATION_REF_RE = /^\s*(?:[-*+]|\d+[.)])\s+📎.*?\[\[([^|\]]+#\^([\w-]+))(?:\|([^\]]+))?\]\].*?<!--\s*ad-cont:([A-Za-z0-9_-]+):[a-f0-9]+\s*-->(?:\s+\^[\w-]+)?\s*$/u;

/**
 * Parse an Agent Deck cross-day continuation reference line (`- 📎 续聊 [[origin#^blockId|alias]] ... <!-- ad-cont:key:hash -->`).
 * @param {string} raw
 * @returns {{ target: string, targetPath: string, blockId: string, alias: string, adKey: string } | null}
 */
export function parseContinuationRef(raw) {
  if (!raw || !raw.includes("ad-cont:")) return null;
  const hit = CONTINUATION_REF_RE.exec(raw);
  if (!hit) return null;
  const [, target, blockId, alias, adKey] = hit;
  const hashIdx = target.indexOf("#^");
  const targetPath = hashIdx >= 0 ? target.slice(0, hashIdx) : target;
  return { target, targetPath, blockId, alias: alias || "", adKey };
}

// The continuation's printed time ranges are compacted and sometimes truncated.
// Join by stable Agent Deck block ID first, falling back to multi-day session/short IDs beyond autoLogState retention.
export function projectDeckWork(items, lines, day) {
  if (!day?._fromDeck || (!day.deckBlockKeys && !day.crossDaySids) || !day.list?.length) return [];
  const bySid = new Map();
  const byBlock = new Map();
  const byShortSid = new Map();
  const indexUnique = (map, k, entry) => {
    if (!k) return;
    const prev = map.get(k);
    if (map.has(k) && prev?.sid !== entry.sid) {
      map.set(k, null);
      return;
    }
    map.set(k, entry);
  };
  for (const row of day.list) {
    const key = day.deckBlockKeys?.[row.sid] || "";
    if (!isCrossDaySession(day, row.sid) || !row.segs?.length) continue;
    const validSegs = row.segs.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a);
    if (!validSegs.length) continue;
    const prev = bySid.get(row.sid);
    const segs = unionSegs([...(prev?.segs || []), ...validSegs]);
    if (!segs.length) continue;
    const shortSid = String(day.crossDaySids?.[row.sid] || prev?.shortSid || "").trim();
    const entry = {
      sid: row.sid,
      segs,
      tokens: (prev?.tokens || 0) + (row.out || 0) + (row.fresh || 0),
      title: prev?.title || row.title || row.dir || "",
      shortSid,
    };
    bySid.set(row.sid, entry);
    indexUnique(byBlock, key, entry);
    indexUnique(byShortSid, shortSid, entry);
  }
  if (!bySid.size) return [];
  const seenBlocks = new Set();
  const seenSids = new Set();
  for (const item of items) {
    if (!item.auto || item.kind !== "task") continue;
    const key = /\^([\w-]+)\s*$/.exec(lines[item.line] || "")?.[1] || "";
    const suffix = /-([a-z0-9]{10})$/.exec(key)?.[1] || "";
    const linkedSid = !key || (!byBlock.get(key) && !byShortSid.get(suffix)) ? linkUnder(lines, item.line)?.sid || "" : "";
    const entry = (key && byBlock.get(key)) || (suffix && byShortSid.get(suffix)) || (linkedSid && bySid.get(linkedSid)) || null;
    if (!entry || seenSids.has(entry.sid)) continue;
    if (key) seenBlocks.add(key);
    seenSids.add(entry.sid);
    // Replace only the generated agent clock on this in-memory task copy.
    if (!item.clock?.isAgent || item.clock.humanSegs?.length || item.hasManualClock) continue;
    const { segs, tokens } = entry;
    const total = unionMin(segs);
    item.clock = { ...item.clock, segs, aiSegs: segs, aiMin: total, total, tok: tokens, partial: false };
    if (item.state === "done" && !item.actual) {
      if (!item.explicitDur) item.dur = total;
      if (segs.length) item.doneAt = segs.at(-1)[1];
    }
  }
  const rows = [];
  let fence = null;
  for (const [line, raw] of lines.entries()) {
    if (!fence) {
      const open = /^\s*(`{3,}|~{3,})/.exec(raw)?.[1];
      if (open) { fence = open; continue; }
    } else {
      const close = /^\s*(`{3,}|~{3,})\s*$/.exec(raw)?.[1];
      if (close && close[0] === fence[0] && close.length >= fence.length) fence = null;
      continue;
    }
    const parsed = parseContinuationRef(raw);
    if (!parsed) continue;
    const { target, targetPath, blockId, alias, adKey } = parsed;
    const entry = byBlock.get(blockId) || byShortSid.get(adKey) || null;
    if (!entry || seenBlocks.has(blockId) || seenSids.has(entry.sid)) continue;
    const blockSuffix = /-([a-z0-9]{10})$/.exec(blockId)?.[1];
    if (blockSuffix && blockSuffix !== adKey) continue;
    seenBlocks.add(blockId);
    seenSids.add(entry.sid);
    const label = alias.trim() || entry.title || target.split("#")[0];
    rows.push({
      line,
      label,
      segs: entry.segs,
      continuationSid: entry.sid,
      auto: true,
      originTarget: targetPath,
      originBlockId: blockId,
    });
  }
  return rows;
}
