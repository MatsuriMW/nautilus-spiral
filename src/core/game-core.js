import { GAME_MARK } from "./constants.js";
import { splitList, stripOuterQuotes } from "./path-utils.js";
import {
  RANGE_RE,
  clock,
  dayCutoffMinutes,
  fmtDate,
  journalDayCutoff,
  parseRangeMatch,
} from "./time.js";
import { LIST_RE, splitLines } from "./tokens.js";

const STEAM_LOG_LINE_RE = /^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]\s+(.*)$/;
const CLIENT_VERSION_RE = /^Client version:\s*(\d+)/;
const ADD_PID_RE = /^AppID\s+(\d+)\s+adding PID\s+(\d+)\s+as a tracked process(?:\s+(.*))?$/;
const REMOVE_PID_RE = /^AppID\s+(\d+)\s+no longer tracking PID\s+(\d+)/;
const REMOVE_LIST_RE = /^Remove\s+(\d+)\s+from running list/;
const SSGL_APP_RE = /^SSGL:.*\[(\d+)\]/;

function unescapeVdf(raw) {
  return String(raw || "")
    .replace(/\\\\/g, "\\")
    .replace(/\\"/g, '"')
    .trim();
}

/**
 * Parse Steam `libraryfolders.vdf` text into deduplicated library root paths.
 * Supports both modern `"0" { "path" "..." }` blocks and legacy `"1" "D:\\SteamLibrary"` entries.
 */
export function parseSteamVdfLibraryPaths(vdfText) {
  const out = [];
  const seen = new Set();
  const pushPath = (raw) => {
    const val = unescapeVdf(raw);
    if (!val || seen.has(val)) return;
    seen.add(val);
    out.push(val);
  };

  for (const m of String(vdfText || "").matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/gi)) {
    pushPath(m[1]);
  }
  for (const m of String(vdfText || "").matchAll(/^\s*"\d+"\s+"((?:[^"\\]|\\.)*)"/gm)) {
    const val = unescapeVdf(m[1]);
    if (/[\\/]/.test(val)) pushPath(val);
  }
  return out;
}

/**
 * Parse a Steam `appmanifest_<appid>.acf` file and return `{ appId, name, installDir, lastPlayed }`, or null.
 */
export function parseSteamAppManifest(acfText) {
  const text = String(acfText || "");
  const readField = (key) => {
    const re = new RegExp(`"${key}"\\s+"((?:[^"\\\\]|\\\\.)*)"`, "i");
    const m = re.exec(text);
    return m ? unescapeVdf(m[1]) : "";
  };
  const appId = readField("appid");
  const name = readField("name");
  if (!appId || !name) return null;
  const installDir = readField("installdir");
  const lastPlayedRaw = Number(readField("LastPlayed") || 0);
  return {
    appId,
    name,
    installDir,
    lastPlayed: Number.isFinite(lastPlayedRaw) && lastPlayedRaw > 0 ? lastPlayedRaw : 0,
  };
}

/**
 * Extract the `<GameFolder>` segment immediately after `steamapps/common/` (cross-platform).
 */
export function extractSteamFolderName(exePath) {
  const m = /steamapps[\\/](?:common)[\\/]([^\\/]+)/i.exec(String(exePath || ""));
  return m && m[1] ? m[1].trim() : "";
}

/**
 * Parse `[YYYY-MM-DD HH:MM:SS]` timestamp string into local epoch ms, or null if invalid.
 */
export function parseSteamTimestamp(tsStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(tsStr || "").trim());
  if (!m) return null;
  const dt = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], 0);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Pure state-machine parser for Steam `gameprocess_log.txt` (and `.previous.txt`).
 * Handles multi-PID lifecycles, abnormal-exit truncation at `Client version:` restart headers
 * (or dead PIDs / pre-reboot orphans at EOF), adjacent-launch merging, and name resolution.
 */
export function parseSteamGameProcessLog(
  text,
  {
    appNames = {},
    nowMs = null,
    bootMs = null,
    isPidAlive = null,
    mergeGapSec = 120,
    minDurationSec = 60,
  } = {},
) {
  const rawSessions = [];
  const open = new Map();

  const flushAsAbnormal = (entry) => {
    const endMs = Math.max(entry.startMs, entry.lastSeenMs);
    rawSessions.push({
      appId: entry.appId,
      startMs: entry.startMs,
      endMs,
      active: false,
      abnormal: true,
      exePath: entry.exePath,
    });
  };

  for (const rawLine of splitLines(text)) {
    const lineMatch = STEAM_LOG_LINE_RE.exec(rawLine);
    if (!lineMatch) continue;
    const ts = parseSteamTimestamp(lineMatch[1]);
    if (ts == null) continue;
    const body = lineMatch[2];

    if (CLIENT_VERSION_RE.test(body)) {
      for (const entry of open.values()) flushAsAbnormal(entry);
      open.clear();
      continue;
    }

    let m;
    if ((m = ADD_PID_RE.exec(body))) {
      const appId = m[1];
      const pid = Number(m[2]);
      const exePath = m[3] ? stripOuterQuotes(m[3]) : "";
      const existing = open.get(appId);
      if (existing) {
        if (pid > 0) existing.pids.add(pid);
        if (ts > existing.lastSeenMs) existing.lastSeenMs = ts;
        if (!existing.exePath && exePath) existing.exePath = exePath;
      } else {
        const pids = new Set();
        if (pid > 0) pids.add(pid);
        open.set(appId, {
          appId,
          startMs: ts,
          lastSeenMs: ts,
          pids,
          exePath,
        });
      }
      continue;
    }

    if ((m = REMOVE_PID_RE.exec(body))) {
      const entry = open.get(m[1]);
      if (entry) {
        entry.pids.delete(Number(m[2]));
        if (ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      }
      continue;
    }

    if ((m = REMOVE_LIST_RE.exec(body))) {
      const appId = m[1];
      const entry = open.get(appId);
      if (entry) {
        open.delete(appId);
        rawSessions.push({
          appId,
          startMs: entry.startMs,
          endMs: Math.max(entry.startMs, ts),
          active: false,
          abnormal: false,
          exePath: entry.exePath,
        });
      }
      continue;
    }

    if ((m = SSGL_APP_RE.exec(body))) {
      const entry = open.get(m[1]);
      if (entry && ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      continue;
    }

    if (body.startsWith("SSGL:") && open.size > 0) {
      for (const entry of open.values()) {
        if (ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      }
    }
  }

  for (const entry of open.values()) {
    if (bootMs != null && entry.startMs < bootMs - 60000) {
      flushAsAbnormal(entry);
      continue;
    }
    if (typeof isPidAlive === "function") {
      const alive = [...entry.pids].some((pid) => isPidAlive(pid));
      if (alive) {
        rawSessions.push({
          appId: entry.appId,
          startMs: entry.startMs,
          endMs: Math.max(entry.lastSeenMs, nowMs ?? entry.lastSeenMs),
          active: true,
          abnormal: false,
          exePath: entry.exePath,
        });
      } else {
        flushAsAbnormal(entry);
      }
      continue;
    }
    if (nowMs != null) {
      rawSessions.push({
        appId: entry.appId,
        startMs: entry.startMs,
        endMs: Math.max(entry.lastSeenMs, nowMs),
        active: true,
        abnormal: false,
        exePath: entry.exePath,
      });
    } else {
      flushAsAbnormal(entry);
    }
  }

  rawSessions.sort((a, b) => a.startMs - b.startMs || Number(a.appId) - Number(b.appId));

  const mergeGapMs = Math.max(0, Number(mergeGapSec) || 0) * 1000;
  const merged = [];
  for (const cur of rawSessions) {
    let prevIdx = -1;
    for (let i = merged.length - 1; i >= 0; i--) {
      if (merged[i].appId === cur.appId) {
        prevIdx = i;
        break;
      }
    }
    if (prevIdx >= 0 && cur.startMs - merged[prevIdx].endMs <= mergeGapMs) {
      const prev = merged[prevIdx];
      prev.endMs = Math.max(prev.endMs, cur.endMs);
      prev.active = prev.active || cur.active;
      prev.abnormal = cur.abnormal && !prev.active;
      if (!prev.exePath && cur.exePath) prev.exePath = cur.exePath;
    } else {
      merged.push({ ...cur });
    }
  }

  const minMs = Math.max(0, Number(minDurationSec) || 0) * 1000;
  return merged
    .filter((s) => s.active || s.endMs - s.startMs >= minMs)
    .map((s) => {
      const folder = extractSteamFolderName(s.exePath);
      const name = (appNames && appNames[s.appId]) || folder || `Steam #${s.appId}`;
      return {
        id: `steam:${s.appId}:${Math.floor(s.startMs / 1000)}`,
        appId: s.appId,
        name,
        source: "steam",
        startMs: s.startMs,
        endMs: s.endMs,
        active: s.active,
        abnormal: s.abnormal,
        exePath: s.exePath,
      };
    });
}

function logicalDayWindow(ms, cfg) {
  const cutoff = journalDayCutoff(cfg);
  const shifted = new Date(ms - cutoff * 3600e3);
  const midDate = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate(), 0, 0, 0, 0);
  const nextMidDate = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + 1, 0, 0, 0, 0);
  const midMs = midDate.getTime();
  return {
    dayKey: fmtDate(midDate, cfg?.format || "YYYY-MM-DD"),
    midMs,
    dayStartMs: midMs + cutoff * 3600e3,
    dayEndMs: nextMidDate.getTime() + cutoff * 3600e3,
  };
}

/**
 * Split game sessions into logical days honoring `dayCutoff` and `format`.
 * Produces `{ days: { [dayKey]: [[startMin, endMin, name]] }, daySessions: { [dayKey]: [...] } }`.
 */
export function splitGameSessionsByDay(sessions, cfg = {}) {
  const days = {};
  const daySessions = {};

  for (const s of sessions || []) {
    if (!s || !Number.isFinite(s.startMs) || !Number.isFinite(s.endMs)) continue;
    if (s.endMs <= s.startMs && !s.active) continue;

    let cursorMs = s.startMs;
    const endTarget = Math.max(s.startMs + (s.active ? 60000 : 0), s.endMs);
    const slices = [];

    while (cursorMs < endTarget) {
      const win = logicalDayWindow(cursorMs, cfg);
      const sliceEndMs = Math.min(endTarget, win.dayEndMs);
      const startMin = Math.round((cursorMs - win.midMs) / 60000);
      let endMin = Math.round((sliceEndMs - win.midMs) / 60000);
      if (endMin <= startMin && s.active && sliceEndMs === endTarget) {
        endMin = startMin + 1;
      }
      if (endMin > startMin) {
        slices.push({
          win,
          startMs: cursorMs,
          endMs: sliceEndMs,
          startMin,
          endMin,
        });
      }
      if (sliceEndMs >= endTarget) break;
      cursorMs = sliceEndMs;
    }

    const multiDay = slices.length > 1;
    for (const sl of slices) {
      const dk = sl.win.dayKey;
      const sliceId = multiDay ? `${s.id}:${dk}` : s.id;
      (daySessions[dk] ||= []).push({
        id: sliceId,
        appId: s.appId || "",
        name: s.name,
        source: s.source || "steam",
        startMin: sl.startMin,
        endMin: sl.endMin,
        startMs: sl.startMs,
        endMs: sl.endMs,
        active: Boolean(s.active && sl.endMs === endTarget),
        abnormal: Boolean(s.abnormal),
      });

      const list = (days[dk] ||= []);
      list.push([sl.startMin, sl.endMin, s.name]);
    }
  }

  for (const dk of Object.keys(days)) {
    const raw = days[dk].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const compact = [];
    for (const seg of raw) {
      const prev = [...compact].reverse().find((x) => x[2] === seg[2]);
      if (prev && seg[0] - prev[1] <= 2) prev[1] = Math.max(prev[1], seg[1]);
      else compact.push([...seg]);
    }
    days[dk] = compact;
    if (daySessions[dk]) {
      daySessions[dk].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
    }
  }

  return { days, daySessions };
}

/**
 * Extract process keywords beyond the default `steamapps/common` Steam rule.
 */
export function extractNonSteamKeywords(gameProcs) {
  return splitList(gameProcs).filter((kw) => !/^steamapps[\\/]common$/i.test(kw.trim()));
}

/**
 * True only when the user configured non-Steam process keywords or frontmost apps.
 */
export function hasNonSteamPollingConfig(gameProcs, gameFrontApps) {
  return extractNonSteamKeywords(gameProcs).length > 0 || splitList(gameFrontApps).length > 0;
}

const normGameName = (s) => {
  const clean = String(s || "").trim().toLowerCase();
  const alnum = clean.replace(/[^\p{L}\p{N}]+/gu, "");
  return alnum || clean.replace(/\s+/g, "");
};

/**
 * Merge Steam-derived day segments with process-polled segments.
 * Steam segments are authoritative; overlapping process segments for the same game
 * or covered >= 80% by a Steam segment are suppressed to prevent duplicate bands.
 */
export function mergeGameDays(steamDays = {}, procDays = {}) {
  const keys = new Set([...Object.keys(steamDays || {}), ...Object.keys(procDays || {})]);
  const out = {};

  for (const dk of keys) {
    const steamSegs = Array.isArray(steamDays?.[dk]) ? steamDays[dk].map((s) => [...s]) : [];
    const procSegs = Array.isArray(procDays?.[dk]) ? procDays[dk] : [];
    const merged = [...steamSegs];

    for (const p of procSegs) {
      if (!Array.isArray(p) || p.length < 3 || !(p[1] > p[0])) continue;
      const [pa, pb, pn] = p;
      const pNorm = normGameName(pn);
      const pLen = pb - pa;
      const covered = steamSegs.some(([sa, sb, sn]) => {
        const ov = Math.min(sb, pb) - Math.max(sa, pa);
        if (ov >= pLen * 0.8) return true;
        const looseOv = Math.min(sb + 2, pb) - Math.max(sa - 2, pa);
        if (looseOv <= 0) return false;
        const sNorm = normGameName(sn);
        return Boolean(pNorm && sNorm && (pNorm === sNorm || sNorm.includes(pNorm) || pNorm.includes(sNorm)));
      });
      if (!covered) merged.push([pa, pb, pn]);
    }

    if (merged.length) {
      merged.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      out[dk] = merged;
    }
  }
  return out;
}

function formatGameClock(min, allow24 = false) {
  const m = Math.round(min);
  if (allow24 && m === 1440) return "24:00";
  return clock(m);
}

export function resolveGameRange({ start, end, explicitNext = false }, cfg) {
  // Steam writes slices already assigned to a journal day. The display window can extend beyond its cutoff.
  const dayOffset = start < dayCutoffMinutes(cfg) ? 1440 : 0;
  const overnight = explicitNext || end <= start ? 1440 : 0;
  return [start + dayOffset, end + dayOffset + overnight];
}

/**
 * Format a finished game segment into a daily note Markdown bullet line.
 */
export function formatGameJournalLine(seg) {
  const start = formatGameClock(seg.startMin, false);
  const end = formatGameClock(seg.endMin, seg.startMin < 1440);
  const isFullDay = Math.round(seg.endMin) - Math.round(seg.startMin) >= 1440;
  const endTok = isFullDay && end !== "24:00" ? `次日 ${end}` : end;
  const name = String(seg.name || "").replace(/[\r\n]+/g, " ").trim();
  return `- DONE ${start}-${endTok} ${GAME_MARK}${name}`;
}

/**
 * Find whether a matching game session line already exists in `lines`.
 */
export function findExistingGameLine(lines, seg, cfg = {}) {
  const mark = GAME_MARK.trim();
  const targetNorm = normGameName(seg.name);
  let inCode = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const lm = LIST_RE.exec(raw);
    if (!lm || !lm[2].includes(mark)) continue;

    const rmRaw = RANGE_RE.exec(lm[2]);
    const rm = rmRaw ? parseRangeMatch(rmRaw) : null;
    if (!rm) continue;
    const [start, end] = resolveGameRange(rm, cfg);

    if (Math.min(end, seg.endMin) + 2 < Math.max(start, seg.startMin)) continue;
    const rawName = lm[2]
      .slice(lm[2].indexOf(mark) + mark.length)
      .replace(/\s*\^[A-Za-z0-9-]+\s*$/, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    const lineGameNorm = normGameName(rawName);
    if (lineGameNorm && targetNorm && lineGameNorm === targetNorm) return i;
  }
  return -1;
}

/**
 * Idempotently insert finished Steam game lines into `lines` in place.
 * Inserts before trailing empty lines (avoiding unclosed code fences and separating from frontmatter).
 */
export function upsertGameJournalLines(lines, segs, cfg = {}) {
  const sorted = [...(segs || [])].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  let added = 0;
  const addedIds = [];
  const skippedIds = [];

  for (const seg of sorted) {
    if (!seg || !(seg.endMin > seg.startMin) || !seg.name) continue;
    if (findExistingGameLine(lines, seg, cfg) >= 0) {
      if (seg.id) skippedIds.push(seg.id);
      continue;
    }

    let insertAt = lines.length;
    while (insertAt > 0 && !String(lines[insertAt - 1] || "").trim()) insertAt--;

    let inCode = false;
    for (let i = 0; i < insertAt; i++) {
      if (/^\s*```/.test(lines[i])) inCode = !inCode;
    }
    if (inCode) insertAt = lines.length;

    if (insertAt > 0 && String(lines[insertAt - 1] || "").trim() === "---") {
      lines.splice(insertAt, 0, "");
      insertAt++;
    }

    lines.splice(insertAt, 0, formatGameJournalLine(seg));
    added++;
    if (seg.id) addedIds.push(seg.id);
  }

  return { added, addedIds, skippedIds };
}
