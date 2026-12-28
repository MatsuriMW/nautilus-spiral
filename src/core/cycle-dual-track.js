import { clamp } from "./projection-25d.js";

/**
 * Single source of truth for Cycle Spiral (Month / Quarter / Year) dual-track geometry & frequency math.
 * Shared identically by 2D SVG (`ui/overview/cycle.js`) and 2.5D Canvas (`core/cycle-25d.js`).
 */

/** Outer sustained-duration arc radial bounds inside the 30px track (`[-15, +15]`). */
export const CYCLE_OUTER_ARC_RANGE = Object.freeze({
  offIn: -4,
  offOut: 12,
  centerOff: 4,
  width2d: 16,
});

/** Continuous AI duration shoulder tucked cleanly between outer arc (`-4`) and inner rim (`-15`). */
export const CYCLE_AI_SHOULDER_OFF = -8.5;

/**
 * Safe inner-rim corridor for log-scaled instantaneous event ticks.
 * Turn 1 to Turn 2 pitch is 68px; Turn 2 outer labels top out near `r1 - 32px`,
 * so inner ticks strictly stay inside `[-15, -27]` and never cross `safetyFloorOff (-28px)`.
 */
export const CYCLE_INNER_TICK_CORRIDOR = Object.freeze({
  rimOff: -15,
  minLen: 2.5,
  maxLen: 12.0,
  minOff: -15,
  maxOff: -27,
  safetyFloorOff: -28,
  turn2LabelTopOff: -32,
  logFloor: Math.log1p(5),
});

function spiralPt(center, r0, r1, f, off) {
  const r = r0 - f * (r0 - r1) + off;
  const a = f * 4 * Math.PI - Math.PI / 2;
  return [center + r * Math.cos(a), center + r * Math.sin(a)];
}

/**
 * Preserve historical cached Pomodoro count after 45-day retention pruning (`pruneStoredLogs`).
 * Today always reads live count; past days retain prior cached peak when current config entries were pruned.
 * @param {number} freshPomoN
 * @param {number} [prevCachedPomoN]
 * @param {boolean} [hasCurrentPomoEntry]
 * @param {boolean} [isToday]
 * @returns {number}
 */
export function mergePreservedPomoCount(freshPomoN, prevCachedPomoN = 0, hasCurrentPomoEntry = false, isToday = false) {
  const fresh = Math.max(0, Math.round(Number(freshPomoN) || 0));
  if (isToday) return fresh;
  const prev = Math.max(0, Math.round(Number(prevCachedPomoN) || 0));
  if (!hasCurrentPomoEntry) return Math.max(fresh, prev);
  return fresh;
}

/**
 * Compute cache snapshot key for Pomodoro count without triggering false invalidation when pruned after 45 days.
 * @param {number} freshPomoN
 * @param {string} [prevPomoSnap]
 * @param {boolean} [hasCurrentPomoEntry]
 * @returns {string}
 */
export function resolvePomoSnapshotKey(freshPomoN, prevPomoSnap = "", hasCurrentPomoEntry = false) {
  const fresh = Math.max(0, Math.round(Number(freshPomoN) || 0));
  if (fresh > 0) return String(fresh);
  if (!hasCurrentPomoEntry && prevPomoSnap) return String(prevPomoSnap);
  return "";
}

/**
 * Aggregate instantaneous daily event frequency (timestamped notes + vault notes + review note + AI sessions + Pomodoros).
 * @param {Record<string, any> | null | undefined} day
 * @param {Record<string, any> | null} [meta]
 * @returns {{ total: number, notes: number, aiSessions: number, pomos: number, logVal: number }}
 */
export function computeCycleDayEventFreq(day, meta = null) {
  if (!day) return { total: 0, notes: 0, aiSessions: 0, pomos: 0, logVal: 0 };
  const notes = Math.max(0, Number(day.logN) || 0)
    + Math.max(0, Number(day.vaultNotesN) || 0)
    + (meta?.notes?.[day.date] ? 1 : 0);
  const aiSessions = Math.max(0, Number(day.aiSessions) || 0);
  const pomos = Math.max(0, Number(day.pomoN) || 0);
  const total = notes + aiSessions + pomos;
  return { total, notes, aiSessions, pomos, logVal: Math.log1p(total) };
}

function dominantChannelColor(freq) {
  const { notes, aiSessions, pomos } = freq;
  if (aiSessions >= notes && aiSessions >= pomos && aiSessions > 0) return "ai";
  if (pomos >= notes && pomos > 0) return "pomo";
  if (notes > 0) return "notes";
  return "neutral";
}

/**
 * Build log-scaled inner-rim radial ticks for non-week Cycle Spirals (`month` / `quarter` / `year`).
 * Pass `center = 320` for 2D SVG coordinates and `center = 0` for 2.5D turntable mesh coordinates.
 * @param {{ cycle?: string, len?: number, slots?: Array<{ k: number, d?: any }> } | null} period
 * @param {{ meta?: Record<string, any> | null, searchResult?: Record<string, any> | null, r0?: number, r1?: number, center?: number }} [opts]
 */
export function buildCycleDualTrackTicks(period, opts = {}) {
  const cycle = period?.cycle || "week";
  const slots = Array.isArray(period?.slots) ? period.slots : [];
  const len = Math.max(1, Number(period?.len) || slots.length || 1);
  const bySlotK = new Map();
  if (cycle === "week" || !slots.length) {
    return { ticks: [], maxLog: CYCLE_INNER_TICK_CORRIDOR.logFloor, bySlotK };
  }

  const { meta = null, searchResult = null, r0 = 248, r1 = 112, center = 0 } = opts || {};
  const { rimOff, minLen, maxLen, maxOff, logFloor } = CYCLE_INNER_TICK_CORRIDOR;

  let maxLog = logFloor;
  for (const sl of slots) {
    if (!sl?.d) continue;
    const freq = computeCycleDayEventFreq(sl.d, meta);
    bySlotK.set(sl.k, freq);
    if (freq.logVal > maxLog) maxLog = freq.logVal;
  }

  const tickLenFor = (count) => {
    if (!(count > 0)) return 0;
    const norm = clamp(Math.log1p(count) / maxLog, 0, 1);
    return clamp(minLen + norm * (maxLen - minLen), minLen, maxLen);
  };

  const srActive = Boolean(searchResult?.active);
  const ticks = [];
  const pushTick = (fFrac, count, slotK, dayIdx, colorKey, sw, dimmed) => {
    const tLen = tickLenFor(count);
    if (!(tLen > 0)) return;
    const f = clamp(fFrac, 0, 1);
    const off1 = rimOff;
    const off2 = Math.max(maxOff, rimOff - tLen);
    const [x1, y1] = spiralPt(center, r0, r1, f, off1);
    const [x2, y2] = spiralPt(center, r0, r1, f, off2);
    ticks.push({ x1, y1, x2, y2, off1, off2, f, slotK, dayIdx, colorKey, sw, dimmed });
  };

  for (const sl of slots) {
    const d = sl?.d;
    if (!d) continue;
    const freq = bySlotK.get(sl.k);
    if (!freq || !(freq.total > 0)) continue;
    const dimmed = Boolean(srActive && !searchResult.byDayIdx?.get?.(d.i)?.matched);

    if (cycle === "month") {
      const channels = [
        { count: freq.notes, colorKey: "notes", subOff: 0.30 },
        { count: freq.aiSessions, colorKey: "ai", subOff: 0.50 },
        { count: freq.pomos, colorKey: "pomo", subOff: 0.70 },
      ].filter((c) => c.count > 0);
      if (channels.length > 1) {
        for (const ch of channels) {
          pushTick((sl.k + ch.subOff) / len, ch.count, sl.k, d.i, ch.colorKey, 1.3, dimmed);
        }
      } else if (channels.length === 1) {
        pushTick((sl.k + 0.5) / len, channels[0].count, sl.k, d.i, channels[0].colorKey, 1.6, dimmed);
      }
    } else if (cycle === "quarter") {
      pushTick((sl.k + 0.5) / len, freq.total, sl.k, d.i, dominantChannelColor(freq), 1.2, dimmed);
    } else {
      pushTick((sl.k + 0.5) / len, freq.total, sl.k, d.i, dominantChannelColor(freq), 0.85, dimmed);
    }
  }

  return { ticks, maxLog, bySlotK };
}
