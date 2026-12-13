import { unionSegs, unionMin } from "./time.js";

// The continuation's printed time ranges are compacted and sometimes truncated.
// Join by the stable Agent Deck origin block ID, never by title or display time.
export function projectDeckWork(items, lines, day) {
  if (!day?._fromDeck || !day.deckBlockKeys || !day.list?.length) return [];
  const sessions = new Map();
  for (const row of day.list) {
    const key = day.deckBlockKeys[row.sid];
    if (!key || !row.segs?.length) continue;
    const prev = sessions.get(key);
    if (sessions.has(key) && prev?.sid !== row.sid) {
      sessions.set(key, null);
      continue;
    }
    const segs = unionSegs([
      ...(prev?.segs || []),
      ...row.segs.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a),
    ]);
    if (segs.length) {
      sessions.set(key, {
        sid: row.sid,
        segs,
        tokens: (prev?.tokens || 0) + (row.out || 0) + (row.fresh || 0),
        title: prev?.title || row.title || row.dir || "",
      });
    }
  }
  if (!sessions.size) return [];
  const seen = new Set();
  for (const item of items) {
    const key = /\^([\w-]+)\s*$/.exec(lines[item.line] || "")?.[1];
    const entry = sessions.get(key);
    if (!entry || !item.auto || item.kind !== "task") continue;
    seen.add(key);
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
    if (!raw.includes("ad-cont:")) continue;
    const hit = /^\s*(?:[-*+]|\d+[.)])\s+📎.*?\[\[([^|\]]+#\^([\w-]+))(?:\|([^\]]+))?\]\].*?<!--\s*ad-cont:([A-Za-z0-9_-]+):[a-f0-9]+\s*-->(?:\s+\^[\w-]+)?\s*$/u.exec(raw);
    if (!hit) continue;
    const [, target, blockId, alias, adKey] = hit;
    const entry = sessions.get(blockId);
    if (!entry || seen.has(blockId)) continue;
    const blockSuffix = /-([a-z0-9]{10})$/.exec(blockId)?.[1];
    if (blockSuffix && blockSuffix !== adKey) continue;
    seen.add(blockId);
    const label = (alias || "").trim() || entry.title || target.split("#")[0];
    rows.push({ line, label, segs: entry.segs, continuationSid: entry.sid, auto: true });
  }
  return rows;
}
