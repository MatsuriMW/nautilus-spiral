import { unionSegs, unionMin } from "./time.js";

// The continuation's printed time ranges are compacted and sometimes truncated.
// Join by the stable Agent Deck block suffix, never by title or display time.
export function projectDeckWork(items, lines, day) {
  if (!day?._fromDeck || !day.deckBlockKeys || !day.list?.length) return [];
  const sessions = new Map();
  for (const row of day.list) {
    const key = day.deckBlockKeys[row.sid];
    if (!key || !row.segs?.length) continue;
    if (sessions.has(key) && sessions.get(key)?.sid !== row.sid) {
      sessions.set(key, null);
      continue;
    }
    const segs = unionSegs([...(sessions.get(key)?.segs || []), ...row.segs.filter(([a, b]) =>
      Number.isFinite(a) && Number.isFinite(b) && b > a)]);
    if (segs.length) sessions.set(key, { sid: row.sid, segs, tokens: (row.out || 0) + (row.fresh || 0) });
  }
  if (!sessions.size) return [];
  const seen = new Set();
  for (const item of items) {
    const key = /\^[\w-]+-([a-z0-9]{10})\s*$/.exec(lines[item.line] || "")?.[1];
    const entry = sessions.get(key);
    if (!entry || !item.auto || item.kind !== "task") continue;
    seen.add(key);
    // Replace only the generated agent clock on this in-memory task copy.
    if (!item.clock?.isAgent || item.clock.humanSegs?.length || item.hasManualClock) continue;
    const { segs, tokens } = entry;
    const total = unionMin(segs);
    item.clock = { ...item.clock, segs, aiSegs: segs, aiMin: total, total, tok: tokens, partial: false };
  }
  const rows = [];
  let fence = null;
  for (const [line, raw] of lines.entries()) {
    const mark = /^\s*(`{3,}|~{3,})/.exec(raw)?.[1];
    if (mark) {
      if (!fence) fence = mark;
      else if (mark.startsWith(fence)) fence = null;
      continue;
    }
    if (fence || !raw.includes("ad-cont:")) continue;
    const hit = /^\s*[-*+]\s+📎.*?\[\[([^|\]]+#\^[\w-]+)\|([^\]]+)\]\].*?<!--\s*ad-cont:([a-z0-9]{10}):[a-f0-9]+\s*-->\s*$/.exec(raw);
    if (!hit) continue;
    const [, target, label, key] = hit;
    const entry = sessions.get(key);
    if (!entry || seen.has(key) || !target.endsWith("-" + key)) continue;
    seen.add(key);
    rows.push({ line, label, segs: entry.segs, continuationSid: entry.sid, auto: true });
  }
  return rows;
}
