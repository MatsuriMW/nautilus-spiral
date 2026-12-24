import { getHooks } from "./hooks.js";
import { resolveGameRange } from "./game-core.js";
import { t } from "../i18n/index.js";
import {
  GAME_MARK,
  KW_STATUS,
} from "./constants.js";
import {
  canonKw,
  checkboxToKw,
  classifyTaskKw,
  findDirectChildIndent,
  isCarriedOverLabel,
  shouldInheritAncestorState,
  stepAnc,
} from "./task-semantics.js";
import { OPEN_TASK_RE } from "./journal-edits.js";

export {
  CANON_KW,
  isCountedDoneTask,
  isMainItem,
  isReviewItem,
  isScheduledTask,
  statusCls,
  taskStatus,
} from "./task-semantics.js";
export {
  KW_LINE_RE,
  OPEN_TASK_RE,
  advanceProgressLine,
  appendJournalEntryLine,
  appendSubstepLine,
  cycleUpNextStatus,
  formatSpiralEntryLine,
  kwChanges,
  kwCue,
  kwLine,
  kwLineChange,
  kwSnapshot,
  markDone,
  markUndone,
  planDone,
  reorderTaskSubtree,
  splitTask,
  stepProgressLine,
  stripProgressClean,
  toDoing,
  toDone,
  toKeyword,
  toPaused,
  toTodo,
  todoDone,
  updateTaskFields,
  withProgress,
} from "./journal-edits.js";
export {
  canonKw,
  checkboxToKw,
  classifyTaskKw,
  findDirectChildIndent,
  isCarriedOverLabel,
  shouldInheritAncestorState,
  stepAnc,
};
import {
  BLOCK_ID_RE,
  CHECKBOX_RE,
  GOAL_RE,
  KEYWORD_RE,
  LIST_RE,
  MAIN_KW_FULL_RE,
  MAIN_KW_RE,
  PRIO_TAG_RE,
  SHORT_KW_RE,
  STAMP_RE,
  inJournalDir,
  indW,
  isGoal,
  isSubMark,
  joinFolder,
  splitLines,
  stripCr,
  stripPriorityIgnored,
  trimSlash,
} from "./tokens.js";
import {
  compilePriorityMarkers,
  hasPriorityMarker,
  prioShort,
  stripFuzzyPrioLead,
  stripPriorityMarkers,
  withTodos,
} from "./priority.js";
import {
  SINGLE_RE,
  RANGE_RE,
  execRange,
  execSingle,
  addDaysYmd,
  cleanLabel,
  FMT_TOKEN_RE,
  dayCutoffMinutes,
  fmtDate,
  journalDayCutoff,
  matchSchedulePreset,
  normalize,
  parseDuration,
  parseEnglishRange,
  parseEnglishSingle,
  parseProgress,
  parseRangeMatch,
  parseSingleMatch,
  stripLinkUrls,
  stripProgress,
  tokenMinutes,
  unionMin,
  unionSegs,
  validToken,
} from "./time.js";

export const LINK_LINE_RE = /^\s*[-*+]\s+🔗/;
export const SID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
export const claudeLink = (sid) => `claude://resume?session=${sid}`;

export function linkLine(indent, agent, title, sid) {
  const name = String(title || "").replace(/[[\]()`\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) || t("journal.session");
  if (agent === "dsh") return `${indent}- 🔗 [DeepSeek Harness：${name}](dsh://open) \`${sid}\``;
  return agent === "claude"
    ? `${indent}- 🔗 [Claude：${name}](${claudeLink(sid)})`
    : `${indent}- 🔗 ${agent === "codex" ? "Codex" : agent === "workbuddy" ? "WorkBuddy" : agent === "antigravity" ? "Antigravity" : agent}：${name} \`${sid}\``;
}

function safeDecodeUri(raw) {
  try { return decodeURIComponent(raw); } catch { return raw; }
}

const OBSIDIAN_DECK_LINK_RE = /^\s*[-*+]\s+🔗\s*\[[^\]]*\]\(obsidian:\/\/agent-deck\?([^)\s]+)\)/i;
const SESSION_URI_LINK_RE = /^\s*[-*+]\s+🔗\s*(?:\[[^\]]*\])?\(?(claude|codex|workbuddy|dsh|antigravity):\/\/[^)\s]*?\bsession=([0-9a-f-]{36})/i;
const CODEX_THREAD_LINK_RE = /^\s*[-*+]\s+🔗\s*(?:\[[^\]]*\])?\(?codex:\/\/threads\/([0-9a-f-]{36})/i;
const WORKBUDDY_CHAT_LINK_RE = /^\s*[-*+]\s+🔗\s*(?:\[[^\]]*\])?\(?workbuddy:\/\/chat\/([^)\s]+)/i;
const BACKTICK_UUID_RE = /`((?:session-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})`/i;
const BACKTICK_TRAILING_SID_RE = /`([A-Za-z0-9_.:-]{4,})`\s*$/;

function inferLinkAgent(line) {
  if (/🔗\s*\[?\s*Codex|codex:\/\//i.test(line)) return "codex";
  if (/🔗\s*\[?\s*WorkBuddy|workbuddy:\/\//i.test(line)) return "workbuddy";
  if (/🔗\s*\[?\s*(?:DeepSeek Harness|DSH)|dsh:\/\//i.test(line)) return "dsh";
  if (/🔗\s*\[?\s*Antigravity|antigravity:\/\//i.test(line)) return "antigravity";
  const gm = /🔗\s*([a-z][a-z0-9_-]{1,31})\s*[：:]/i.exec(line);
  if (gm) {
    const id = gm[1].toLowerCase();
    if (id !== "claude") return id;
  }
  return "claude";
}

export function parseLink(line) {
  if (!LINK_LINE_RE.test(line)) return null;
  const dm = OBSIDIAN_DECK_LINK_RE.exec(line);
  if (dm) {
    let agent = "";
    let sid = "";
    for (const part of dm[1].split("&")) {
      const eq = part.indexOf("=");
      if (eq < 0) continue;
      const k = part.slice(0, eq).toLowerCase();
      const v = part.slice(eq + 1);
      if (k === "agent" && /^[a-z][a-z0-9_-]{1,31}$/i.test(v)) agent = v.toLowerCase();
      else if (k === "sid" && v) sid = safeDecodeUri(v);
    }
    if (agent && sid) return { sid, agent };
  }
  const sm = SESSION_URI_LINK_RE.exec(line);
  if (sm) return { sid: sm[2], agent: sm[1].toLowerCase() };
  const cm = CODEX_THREAD_LINK_RE.exec(line);
  if (cm) return { sid: cm[1], agent: "codex" };
  const wm = WORKBUDDY_CHAT_LINK_RE.exec(line);
  if (wm) {
    const sid = safeDecodeUri(wm[1]);
    if (sid) return { sid, agent: "workbuddy" };
  }
  const bm = BACKTICK_UUID_RE.exec(line) || BACKTICK_TRAILING_SID_RE.exec(line);
  if (bm) return { sid: bm[1], agent: inferLinkAgent(line) };
  const m = SID_RE.exec(line);
  if (!m) return null;
  return { sid: m[0], agent: inferLinkAgent(line) };
}

export function childMark(lines, n, pick) {
  const base = indW(lines[n]);
  let child = -1;
  for (let i = n + 1; i < lines.length && i <= n + 40; i++) {
    if (!lines[i].trim()) continue;
    const w = indW(lines[i]);
    if (w <= base) break;
    if (child < 0) child = w;
    if (w !== child) continue;
    const l = pick(lines[i]);
    if (l) return { line: i, ...l };
  }
  return null;
}

export function linkUnder(lines, n) {
  return childMark(lines, n, parseLink);
}

export function markOwner(lines, i) {
  const ind = indW(lines[i]);
  for (let j = i - 1; j >= 0; j--) if (lines[j].trim() && LIST_RE.test(lines[j]) && indW(lines[j]) < ind) return j;
  return -1;
}

export function parseClock(s, cfg) {
  const raw = String(s || "");
  const hasAdMarker = /<!--\s*ad-(?:clock:[a-f0-9]+|child-detail:[^>]+)\s*-->/i.test(raw);
  const clean = raw.replace(/\s*<!--[\s\S]*?-->\s*/g, " ").replace(/\s+\^[\w-]+\s*$/, "").trim();
  const segs = [];
  let prevEnd = null;
  const dayWindowEnd = dayCutoffMinutes(cfg) + 1440;
  for (const m of clean.matchAll(/(\d{1,2})[:：](\d{2})\s*(?:[–—~～-]|到|至)\s*(\d{1,2})[:：](\d{2})/g)) {
    if (!validToken(m[1], m[2]) || !validToken(m[3], m[4])) continue;
    const rawA = +m[1] * 60 + +m[2];
    const rawB = +m[3] * 60 + +m[4];
    const span = rawB > rawA ? rawB - rawA : rawB < rawA ? rawB + 1440 - rawA : 0;
    if (!(span > 0 && span <= 1440)) continue;
    let a = normalize(rawA, cfg);
    if (prevEnd != null && prevEnd > dayWindowEnd && a < prevEnd && a + 1440 >= prevEnd && (a + 1440) - prevEnd <= 120) {
      a += 1440;
    }
    const b = a + span;
    segs.push([a, b]);
    prevEnd = b;
  }
  const tm = /(?:共|\btotal)\s*(?:(\d+)\s*(?:h|小时))?\s*(?:(\d+)\s*(?:m|min|分钟?))?/i.exec(clean);
  let total = tm && (tm[1] || tm[2]) ? (+tm[1] || 0) * 60 + (+tm[2] || 0) : null;
  if (!segs.length && total == null && !/\d{1,2}[:：]\d{2}/.test(clean)) {
    const dm = /^⏱\uFE0F?\s*(?:共|\btotal)?\s*(.+)$/i.exec(clean);
    const parsedDur = dm ? parseDuration(dm[1]) : null;
    if (parsedDur > 0) total = parsedDur;
  }
  if (!segs.length && !(total > 0)) return null;
  const sm = /\]\([^)]*?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})[^)]*\)/.exec(clean);
  const tail = clean.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").split(/\s[·•]\s/).pop().trim();
  const who = /\d/.test(tail) || tail.startsWith("⏱") ? "" : tail;
  const km = /([\d.]+)\s*([kKmM]?)\s*tok\b/.exec(clean);
  const tok = km ? Math.round(+km[1] * ({ k: 1e3, m: 1e6 }[km[2].toLowerCase()] || 1)) : null;
  const parsedSegs = unionSegs(segs);
  const isAgent = hasAdMarker || Boolean(who);
  const clockMin = total != null ? total : Math.round(unionMin(parsedSegs));
  return {
    segs: parsedSegs, total, who, tok, sid: sm ? sm[1] : "", partial: /^⏱\uFE0F?\s*…/.test(clean), isAgent,
    humanSegs: isAgent ? [] : parsedSegs,
    aiSegs: isAgent ? parsedSegs : [],
    humanMin: isAgent ? 0 : clockMin,
    aiMin: isAgent ? clockMin : 0,
  };
}

export function mergeClockEntries(a, b) {
  const segs = unionSegs([...(a.segs || []), ...(b.segs || [])]);
  const overlaps = (a.segs || []).some(([x1, x2]) => (b.segs || []).some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  let total = null;
  if (a.total != null || b.total != null) {
    if (!overlaps) total = (a.total != null ? a.total : Math.round(unionMin(a.segs || []))) + (b.total != null ? b.total : Math.round(unionMin(b.segs || [])));
    else total = Math.round(unionMin(segs));
  }
  const whos = [];
  for (const raw of [a.who, b.who]) {
    for (const part of String(raw || "").split(/\s*\/\s*/)) {
      const trimmed = part.trim();
      if (trimmed && !whos.includes(trimmed)) whos.push(trimmed);
    }
  }
  const tok = a.tok != null || b.tok != null ? (a.tok || 0) + (b.tok || 0) : null;
  const humanA = a.humanSegs || (a.isAgent ? [] : (a.segs || []));
  const humanB = b.humanSegs || (b.isAgent ? [] : (b.segs || []));
  const aiA = a.aiSegs || (a.isAgent ? (a.segs || []) : []);
  const aiB = b.aiSegs || (b.isAgent ? (b.segs || []) : []);
  const humanSegs = unionSegs([...humanA, ...humanB]);
  const aiSegs = unionSegs([...aiA, ...aiB]);
  const hOverlap = humanA.some(([x1, x2]) => humanB.some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  const aOverlap = aiA.some(([x1, x2]) => aiB.some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  const humanMin = hOverlap ? Math.round(unionMin(humanSegs)) : ((a.humanMin ?? (!a.isAgent ? (a.total ?? Math.round(unionMin(humanA))) : 0)) + (b.humanMin ?? (!b.isAgent ? (b.total ?? Math.round(unionMin(humanB))) : 0)));
  const aiMin = aOverlap ? Math.round(unionMin(aiSegs)) : ((a.aiMin ?? (a.isAgent ? (a.total ?? Math.round(unionMin(aiA))) : 0)) + (b.aiMin ?? (b.isAgent ? (b.total ?? Math.round(unionMin(aiB))) : 0)));
  return { segs, total, who: whos.join(" / "), tok, sid: a.sid || b.sid || "", partial: Boolean(a.partial || b.partial), isAgent: Boolean(a.isAgent && b.isAgent), humanSegs, aiSegs, humanMin, aiMin };
}

export function parseStatusPrefix(s, kwRe = KEYWORD_RE, shortRe = SHORT_KW_RE) {
  let stamp = null, cb = null, kw = null, prio = null;
  for (let i = 0; i < 3; i++) {
    let m;
    if (!stamp && (m = STAMP_RE.exec(s))) { stamp = m; s = s.slice(m[0].length); continue; }
    if (!cb && (m = CHECKBOX_RE.exec(s))) { cb = m; s = s.slice(m[0].length); continue; }
    if (!kw) {
      const ps = prioShort(s, shortRe);
      if (ps) { prio = ps.prio; s = `${ps.kw} [#${ps.prio}] ${ps.rest}`; }
    }
    if (!kw && (m = kwRe.exec(s))) { kw = m; s = s.slice(m[0].length); continue; }
    break;
  }
  const kwName = kw ? kw[1].toUpperCase() : (cb ? checkboxToKw(cb[1]) : null);
  if (kwName && !prio) {
    const tm = PRIO_TAG_RE.exec(stripPriorityIgnored(s));
    if (tm) prio = tm[1].toUpperCase();
    else {
      const fp = stripFuzzyPrioLead(s);
      if (fp) { prio = fp.prio; s = fp.rest; }
    }
  }
  return { rest: s, stamp, cb, kw, kwName, prio };
}

const GUESS_FORMATS = ["YYYY-MM-DD", "YYYY_MM_DD", "YYYYMMDD", "YYYY.MM.DD", "YYYY年MM月DD日", "YYYY年M月D日", "YYYY/MM/YYYY-MM-DD", "YYYY/YYYY-MM-DD", "YYYY-MM/YYYY-MM-DD", "YYYY/MM/DD"];

export function formatRegex(fmt) {
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let out = "", last = 0;
  for (const mt of fmt.matchAll(FMT_TOKEN_RE)) {
    out += esc(fmt.slice(last, mt.index));
    const tk = mt[0];
    out += tk[0] === "[" ? esc(tk.slice(1, -1)) : tk === "YYYY" ? "\\d{4}" : tk === "M" || tk === "D" ? "\\d{1,2}" : "\\d{2}";
    last = mt.index + tk.length;
  }
  return new RegExp("^" + out + esc(fmt.slice(last)) + "$");
}

let _jdet = null;
export function detectJournal(app, cfg) {
  const auto = cfg.journalAuto !== false;
  const key = `${auto}|${cfg.folder}|${cfg.format}`;
  if (_jdet && _jdet.app === app && _jdet.key === key && Date.now() - _jdet.at < 60e3) return _jdet;
  const normFmt = (v) => String(v || "").trim().replace(/\\/g, "/");
  let hit = null;
  if (auto) {
    try {
      const dn = app?.internalPlugins?.getPluginById?.("daily-notes");
      if (dn?.enabled) hit = { folder: trimSlash(dn.instance?.options?.folder), format: normFmt(dn.instance?.options?.format) || "YYYY-MM-DD", from: t("journal.obsidian_daily_notes") };
    } catch { /* ignore */ }
    if (!hit) {
      try {
        const pn = app?.plugins?.plugins?.["periodic-notes"]?.settings?.daily;
        if (pn?.enabled) hit = { folder: trimSlash(pn.folder), format: normFmt(pn.format) || "YYYY-MM-DD", from: "Periodic Notes" };
      } catch { /* ignore */ }
    }
    if (!hit) {
      let files = [];
      try { files = (app?.vault?.getFiles?.() || []).map((f) => trimSlash(f.path).replace(/\.md$/i, "")); } catch { files = []; }
      if (files.length) {
        const set = new Set(files), cands = [];
        for (const fmt of GUESS_FORMATS) {
          const re = formatRegex(fmt), byDir = new Map();
          for (const p of files) {
            const cut = p.lastIndexOf("/");
            const name = cut < 0 ? p : p.slice(cut + 1);
            if (!re.test(name)) continue;
            const dir = cut < 0 ? "" : p.slice(0, cut);
            byDir.set(dir, (byDir.get(dir) || 0) + 1);
          }
          for (const [dir, n] of byDir) cands.push({ fmt, dir, n });
        }
        const now = new Date();
        for (const c of cands) c.recent = [0, 1, 2].filter((i) => set.has(joinFolder(c.dir, fmtDate(new Date(now.getTime() - i * 864e5), c.fmt)))).length;
        cands.sort((a, b) => b.recent - a.recent || b.n - a.n);
        const best = cands[0];
        if (best && (best.recent > 0 || best.n >= 3)) {
          hit = {
            folder: best.dir,
            format: best.fmt,
            from: t("journal.date_named_notes_in_tpl", {
              v0: best.dir || t("journal.vault_root"),
              v1: best.n,
            }),
          };
        }
      }
    }
  }
  const fallbackFolder = trimSlash(cfg.folder);
  const out = {
    folder: hit ? hit.folder : fallbackFolder,
    format: hit ? hit.format : normFmt(cfg.format) || "YYYY-MM-DD",
    from: hit ? hit.from : auto ? t("journal.default") : t("journal.set_manually"),
  };
  _jdet = { ...out, key, app, at: Date.now() };
  return _jdet;
}

export { inJournalDir };

const SLEEP_EVENT_LABEL = /^(?:[😴🛏🛌]\uFE0F?\s*)?(?:睡觉|睡眠|sleep)(?:$|\s*[（(：:])/iu;
const AD_RECORD_RE = /<!--\s*ad-(?:turn|summary(?:-pending)?|cont|btw|child(?:-group|-detail)?):[^>]*-->/i;

const isAbsorbableSubstep = (child, strictTopLevel, ownMeta = null) => {
  if (!child || child.kind !== "task" || child.auto) return false;
  const own = ownMeta?.get(child.line);
  const childOwnDoing = own ? own.doing : Boolean(child.doing);
  return Boolean(
    !childOwnDoing
    && !child.actual
    && !child.clock
    && child.priority !== "A"
    && (strictTopLevel || !child.explicitDur),
  );
};

function applyParentSubsteps(parent, absorbed, ownMeta = null) {
  if (!absorbed.length) return;
  const done = absorbed.filter((c) => (ownMeta?.get(c.line)?.state ?? c.state) === "done").length;
  const total = absorbed.length;
  parent.substeps = { done, total };
  if (parent.state === "open" && parent.progress == null && done > 0) {
    parent.derivedProgress = done / total;
    parent.progress = Math.min(0.95, parent.derivedProgress);
  }
}

function annotateTaskHierarchy(items, cfg, ownMeta = null) {
  const topLevelOnly = cfg?.topLevelBudgetOnly === true;
  if (topLevelOnly) {
    for (let i = 0; i < items.length; i++) {
      const t = items[i];
      if (t.indent !== 0 || t.kind !== "task" || t.auto || (t.state !== "open" && t.state !== "done")) continue;
      const absorbed = [];
      let skipIndent = null;
      for (let j = i + 1; j < items.length && items[j].indent > t.indent; j++) {
        const ch = items[j];
        if (skipIndent != null && ch.indent <= skipIndent) skipIndent = null;
        if (skipIndent != null) continue;
        if (ch.auto) { skipIndent = ch.indent; continue; }
        if (isAbsorbableSubstep(ch, true, ownMeta)) {
          ch.substep = true;
          ch.substepOf = t.line;
          absorbed.push(ch);
        }
      }
      applyParentSubsteps(t, absorbed, ownMeta);
    }
    return;
  }

  items.forEach((tItem, i) => {
    if (tItem.kind !== "task" || tItem.state !== "open" || tItem.explicitDur === true || tItem.startedAt != null) return;
    for (let j = i + 1; j < items.length && items[j].indent > tItem.indent; j++) {
      if (items[j].kind === "task" && !items[j].auto) { tItem.container = true; break; }
    }
  });

  for (let i = items.length - 1; i >= 0; i--) {
    const t = items[i];
    const budgetedParent = t.explicitDur === true || (t.state === "done" && (Boolean(t.actual) || Boolean(t.clock)));
    if (t.kind !== "task" || (t.state !== "open" && t.state !== "done") || t.auto || t.container || t.substep || !budgetedParent) continue;
    const absorbed = [];
    let skipIndent = null;
    for (let j = i + 1; j < items.length && items[j].indent > t.indent; j++) {
      const ch = items[j];
      if (skipIndent != null && ch.indent <= skipIndent) skipIndent = null;
      if (skipIndent != null) continue;
      if (ch.auto) { skipIndent = ch.indent; continue; }
      if (ch.substep) continue;
      if (isAbsorbableSubstep(ch, false, ownMeta)) {
        ch.substep = true;
        ch.substepOf = t.line;
        absorbed.push(ch);
      } else if (ch.kind === "task") {
        skipIndent = ch.indent;
      }
    }
    applyParentSubsteps(t, absorbed, ownMeta);
  }
}

/**
 * @typedef {Object} JournalClockEntry
 * @property {Array<[number, number]>} segs
 * @property {number | null} [total]
 * @property {boolean} [isAgent]
 * @property {Record<string, any>} [by]
 * @property {Array<[number, number]>} [manualSegs]
 */

/**
 * @typedef {Object} JournalItemBase
 * @property {number} line
 * @property {string} raw
 * @property {number} indent
 * @property {string} label
 * @property {"none" | "open" | "done" | "drop"} state
 * @property {string | null} [kw]
 * @property {boolean} doing
 * @property {boolean} suspended
 * @property {boolean} paused
 * @property {string | null} [agentKw]
 * @property {boolean} auto
 * @property {boolean} game
 * @property {number | null} inheritedFrom
 * @property {string | null} inheritedLabel
 * @property {number} [priority]
 * @property {JournalClockEntry} [clock]
 * @property {boolean} [hasManualClock]
 * @property {string} [blockId]
 */

/**
 * Fixed or scheduled calendar event parsed from a journal line.
 * `morningSleep` is `true` only on early-morning sleep events before `sleepCutoff`
 * under the `late` schedule preset, and omitted otherwise.
 * @typedef {JournalItemBase & { kind: "event", start: number, end: number, pinned?: boolean, morningSleep?: true }} JournalEventItem
 */

/**
 * @typedef {JournalItemBase & { kind: "task", dur: number, explicitDur: boolean, est?: number | null, doneAt?: number, actual?: [number, number], startedAt?: number, aiSpan?: [number, number], segments?: Array<[number, number]>, _fullSegments?: Array<[number, number]>, worked?: Array<[number, number]>, substep?: boolean, substepOf?: number }} JournalTaskItem
 */

/**
 * @typedef {JournalItemBase & { kind: "log", start: number }} JournalLogItem
 */

/** @typedef {JournalEventItem | JournalTaskItem | JournalLogItem} JournalItem */

/**
 * Parse a markdown journal into structured events, tasks, and timestamped logs.
 * @param {string} content
 * @param {Record<string, any>} cfg
 * @returns {JournalItem[]}
 */
export function parseJournal(content, cfg) {
  const prioMatchers = compilePriorityMarkers(cfg.priorityMarkers);
  const sleepCutoff = matchSchedulePreset(cfg)?.id === "late" ? journalDayCutoff(cfg) * 60 : 0;
  const items = [];
  const ownMeta = new Map();
  const lines = withTodos(splitLines(content));
  const anc = [];
  const nodeAnc = [];
  let droppedIndent = null;
  let inCode = false;
  const lineFilters = (getHooks().journalLineSkip || []).map((fn) => fn());
  lines.forEach((raw, line) => {
    if (/^\s*```/.test(raw)) { inCode = !inCode; return; }
    if (inCode) return;
    const lm = LIST_RE.exec(raw);
    if (!lm) { if (raw.trim() && !BLOCK_ID_RE.test(raw)) { anc.length = 0; nodeAnc.length = 0; droppedIndent = null; } return; }
    let s = lm[2];
    const indent = lm[1].replace(/\t/g, "    ").length;
    while (nodeAnc.length && nodeAnc[nodeAnc.length - 1].indent >= indent) nodeAnc.pop();
    const underItem = nodeAnc.some((a) => a.kind === "task" || a.kind === "event");
    if (droppedIndent != null && indent <= droppedIndent) droppedIndent = null;
    for (const shouldSkip of lineFilters) {
      if (shouldSkip(s, indent)) return;
    }
    if (s.startsWith("🔗") || s.startsWith("💬") || s.startsWith("📋") || s.startsWith("❓") || isSubMark(s) || isGoal(s) || AD_RECORD_RE.test(s)) return;
    if (s.startsWith("⏱")) {
      if (droppedIndent != null && indent > droppedIndent) return;
      const c = parseClock(s, cfg);
      if (c) for (let j = items.length - 1; j >= 0; j--) if (items[j].indent < indent) {
        const owner = items[j];
        if (owner.kind === "task" || owner.kind === "event") {
          owner.clock = owner.clock ? mergeClockEntries(owner.clock, c) : c;
          if (!c.isAgent) owner.hasManualClock = true;
          if (owner.kind === "task" && owner.state === "done" && !owner.auto && owner.est == null && owner.explicitDur && !owner.actual) owner.est = owner.dur;
          if (owner.kind === "task" && owner.clock?.segs?.length && (owner.auto || !isCarriedOverLabel(owner.label))) {
            const clockMin = Math.max(1, owner.clock.total != null ? owner.clock.total : Math.round(unionMin(owner.clock.segs)));
            if (owner.actual || owner._clockOverrodeActual) {
              delete owner.actual;
              owner._clockOverrodeActual = true;
              owner.explicitDur = false;
              owner.dur = clockMin;
              owner.doneAt = owner.clock.segs.at(-1)[1];
            }
            if (owner.aiSpan || owner._clockOverrodeAiSpan) {
              delete owner.aiSpan;
              owner._clockOverrodeAiSpan = true;
              if (!owner.explicitDur) owner.dur = clockMin;
            }
          }
        }
        break;
      }
      return;
    }
    const p = parseStatusPrefix(s);
    s = p.rest;
    const stamp = p.stamp && validToken(p.stamp[1], p.stamp[2]) ? normalize(tokenMinutes(p.stamp[1], p.stamp[2]), cfg) : null;
    let kwName = p.kwName;
    let { state, doing, suspended, paused, agentKw } = classifyTaskKw(kwName);
    if (p.kwName) s = s.replace(/^\[#[ABC]\]\s*/i, "");
    const ps = stripLinkUrls(s);
    let labelPreview = state === "none" ? s : stripProgress(s);
    labelPreview = stripPriorityMarkers(labelPreview, prioMatchers);
    labelPreview = cleanLabel(labelPreview) || s.trim();
    const auto = state !== "none" && /^(?:\[#[ABC]\]\s*)*🤖/i.test(s);
    const game = state !== "none" && labelPreview.startsWith(GAME_MARK.trim());
    const selfOverride = state !== "none" && KW_STATUS[kwName] !== "todo"
      ? { line, label: labelPreview, state, kw: kwName, doing, suspended, paused, agentKw }
      : null;
    if (state !== "none") ownMeta.set(line, { state, doing: !!doing });
    const inherited = stepAnc(anc, indent, selfOverride);
    let inheritedFrom = null, inheritedLabel = null;
    if (shouldInheritAncestorState({ inherited, state, auto })) {
      state = inherited.state;
      kwName = inherited.kw;
      doing = inherited.doing;
      suspended = inherited.suspended;
      paused = inherited.paused;
      agentKw = inherited.agentKw;
      inheritedFrom = inherited.line;
      inheritedLabel = inherited.label;
    }
    if (state === "drop") { if (droppedIndent == null || indent < droppedIndent) droppedIndent = indent; return; }
    const progress = state === "open" ? parseProgress(ps) : null;
    const label = labelPreview;
    const base = { line, indent, label, state, kw: kwName, doing: !!doing, suspended, paused, agentKw, progress, prio: hasPriorityMarker(ps, prioMatchers), ...(p.prio ? { priority: p.prio } : {}), stamp, ...(auto ? { auto: true } : {}), ...(game ? { game: true } : {}), ...(inheritedFrom != null ? { inheritedFrom, inheritedLabel } : {}) };

    if (state !== "none") {
      const ts = stripLinkUrls(s.replace(/^(?:🤖\s*|\[#[ABC]\]\s*)+/i, ""));
      const erHead = parseEnglishRange(ts);
      const ler = erHead && ts.startsWith(erHead.raw) ? erHead : null;
      const lrRaw = !ler && new RegExp("^" + RANGE_RE.source).exec(ts);
      const lr = lrRaw ? parseRangeMatch(lrRaw) : null;
      const esHead = !ler && !lr ? parseEnglishSingle(ts) : null;
      const les = esHead && ts.startsWith(esHead.raw) ? esHead : null;
      const lsRaw = !ler && !lr && !les && new RegExp("^" + SINGLE_RE.source).exec(ts);
      const ls = lsRaw ? parseSingleMatch(lsRaw) : null;
      const range = ler || lr;
      if (state === "done" && range) {
        let start, end;
        if (game) [start, end] = resolveGameRange(range, cfg);
        else {
          start = normalize(range.start, cfg);
          end = normalize(range.end, cfg);
          if (end <= start || (range.explicitNext && end < 1440)) end += 1440;
        }
        const est = (game || auto) ? null : parseDuration(ts.slice((ler?.raw ?? lrRaw[0]).length));
        items.push({ ...base, kind: "task", dur: end - start, explicitDur: true, doneAt: end, actual: [start, end], est });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      const br = !ler && !lr && state === "done" && /^(\d{1,2})\s*(?:-|–|~|～|到|至)\s*(\d{1,2})(?![\d:：点a-zA-Z]|个?小时|分钟?)/.exec(ts);
      if (br && +br[1] <= 24 && +br[2] <= 24 && +br[1] !== +br[2]) {
        const start = normalize(+br[1] * 60, cfg);
        let end = normalize(+br[2] * 60, cfg);
        if (end <= start) end += 1440;
        items.push({ ...base, kind: "task", dur: end - start, explicitDur: true, doneAt: end, actual: [start, end], est: (game || auto) ? null : parseDuration(ts.slice(br[0].length)) });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      if (state === "done" && (les || ls != null)) {
        const at = normalize(les ? les.at : ls, cfg);
        const tail = ts.slice(les ? les.raw.length : lsRaw[0].length);
        const parsedDur = auto ? null : parseDuration(tail);
        items.push({ ...base, kind: "task", dur: parsedDur ?? cfg.defaultDur, explicitDur: parsedDur != null, doneAt: at, ...(auto ? { est: null } : {}) });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      if (state === "open" && (doing || suspended || paused) && (ler || lr || les || ls != null)) {
        const tailLen = ler ? ler.raw.length : (lr ? lrRaw[0].length : (les ? les.raw.length : lsRaw[0].length));
        const d = parseDuration(ts.slice(tailLen));
        let span = null;
        if (auto && (ler || lr)) {
          const rStart = ler ? ler.start : lr.start;
          const rEnd = ler ? ler.end : lr.end;
          const spanMin = rEnd > rStart ? rEnd - rStart : rEnd < rStart ? rEnd + 1440 - rStart : 0;
          if (spanMin > 0 && spanMin <= 1440) {
            const a = normalize(rStart, cfg);
            span = [a, a + spanMin];
          }
        }
        const startedAt = doing ? normalize(ler ? ler.start : (lr ? lr.start : (les ? les.at : ls)), cfg) : undefined;
        items.push({ ...base, kind: "task", dur: d ?? (span ? span[1] - span[0] : cfg.defaultDur), explicitDur: d != null, ...(startedAt !== undefined ? { startedAt } : {}), ...(span ? { aiSpan: span } : {}) });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
    }

    if (!(state === "none" && underItem)) {
      const erm = parseEnglishRange(ps);
      const rm = erm ? null : parseRangeMatch(execRange(ps));
      const eventRange = erm || rm;
      if (eventRange) {
        const morningSleep = eventRange.start < sleepCutoff && eventRange.end >= sleepCutoff && eventRange.end < 1440
          && !rm?.explicitNext && SLEEP_EVENT_LABEL.test(label);
        const start = morningSleep ? eventRange.start : normalize(eventRange.start, cfg);
        let end = morningSleep ? eventRange.end : normalize(eventRange.end, cfg);
        if (end <= start || (rm?.explicitNext && end < 1440)) end += 1440;
        items.push({ ...base, kind: "event", start, end, ...(morningSleep ? { morningSleep: true } : {}) });
        nodeAnc.push({ indent, kind: "event" });
        return;
      }
    }
    if (state === "none") {
      if (stamp !== null) items.push({ ...base, kind: "log", start: stamp });
      nodeAnc.push({ indent, kind: "plain" });
      return;
    }
    const parsedFallbackDur = state === "done" && auto ? null : parseDuration(ps);
    const durVal = parsedFallbackDur ?? cfg.defaultDur;
    const es = parseEnglishSingle(ps);
    if (es) {
      const start = normalize(es.at, cfg);
      items.push({ ...base, kind: "event", start, end: start + durVal, pinned: true });
      nodeAnc.push({ indent, kind: "event" });
      return;
    }
    const singleRaw = execSingle(ps);
    const single = singleRaw ? parseSingleMatch(singleRaw) : null;
    if (single != null) {
      const start = normalize(single, cfg);
      items.push({ ...base, kind: "event", start, end: start + durVal, pinned: true });
      nodeAnc.push({ indent, kind: "event" });
      return;
    }
    items.push({ ...base, kind: "task", dur: durVal, explicitDur: parsedFallbackDur != null, est: state === "done" ? parsedFallbackDur : null });
    nodeAnc.push({ indent, kind: "task" });
  });
  annotateTaskHierarchy(items, cfg, ownMeta);
  return items;
}

const mainStateOf = (kwName) => classifyTaskKw(kwName).mainState;

export function mainTask(raw) {
  const lm = LIST_RE.exec(stripCr(raw));
  if (!lm) return null;
  const p = parseStatusPrefix(lm[2], MAIN_KW_FULL_RE, MAIN_KW_RE);
  if (!p.kwName || p.prio !== "A") return null;
  const auto = /^(?:\[#[ABC]\]\s*)*🤖/i.test(p.rest);
  return { state: mainStateOf(p.kwName), auto, label: cleanLabel(stripProgress(p.rest.replace(/\[#[ABC]\]\s*/gi, ""))) || p.rest.trim() };
}

export function mainOf(content) {
  const lines = withTodos(splitLines(content)), blocks = [], over = [];
  const anc = [];
  let cur = null, inCode = false;
  const close = () => {
    if (!cur) return;
    if (cur.tasks.length) blocks.push(cur);
    cur = null;
  };
  lines.forEach((raw, i) => {
    if (/^\s*```/.test(raw)) inCode = !inCode;
    let inherited = null;
    if (!inCode) {
      const lm = LIST_RE.exec(raw);
      if (lm) {
        const ind = lm[1].replace(/\t/g, "    ").length;
        const p = parseStatusPrefix(lm[2], MAIN_KW_FULL_RE, MAIN_KW_RE);
        const selfOverride = p.kwName && KW_STATUS[p.kwName] !== "todo" && !/^TODO(?:FOR|4|2|TO)AI$/.test(p.kwName) ? mainStateOf(p.kwName) : null;
        inherited = stepAnc(anc, ind, selfOverride);
      } else if (raw.trim() && !BLOCK_ID_RE.test(raw)) {
        anc.length = 0;
      }
    }
    let tk = !inCode && mainTask(raw);
    if (tk && shouldInheritAncestorState({ inherited, state: tk.state, auto: tk.auto, isMain: true })) tk = { ...tk, state: inherited };
    if (!inCode && raw.trim() && !/^\s/.test(raw) && !BLOCK_ID_RE.test(raw)) {
      close();
      const lm = LIST_RE.exec(raw);
      if (!lm || /^[-*+]\s+-{3,}\s*$/.test(raw)) return;
      cur = { line: i, tasks: [], label: tk ? tk.label : cleanLabel(stripProgress(lm[2].replace(STAMP_RE, "").replace(/^(?:TODO|DOING|LATER|NOW|PAUSED|WAITING|WAIT|SUSPENDED|DONE)\s+/i, "").replace(CHECKBOX_RE, ""))) || lm[2].trim() };
    }
    if (!cur) return;
    cur.end = i + 1;
    if (tk && tk.state !== "drop") cur.tasks.push({ line: i, ...tk });
  });
  close();
  const done = (ts) => ts.filter((tk) => tk.state === "done").length, tasks = blocks.flatMap((b) => b.tasks);
  for (const b of blocks) { b.done = done(b.tasks); b.total = b.tasks.length; }
  return { blocks, over, tasks, done: done(tasks), total: tasks.length };
}

export function markMain(items, M) {
  const a = new Set(M.tasks.map((tk) => tk.line));
  for (const it of items) {
    if (it.kind !== "task" && it.kind !== "event") continue;
    const selfA = a.has(it.line);
    if (selfA) it.mainA = true;
    if (selfA || (!(it.auto && it.indent > 0) && M.blocks.some((b) => it.line >= b.line && it.line < b.end))) it.main = true;
  }
  return items;
}

export function mainNext(M) {
  const open = M.tasks.filter((tk) => tk.state !== "done" && tk.state !== "failed");
  return open.find((tk) => tk.state === "doing") || open[0] || null;
}

export const mainPips = (M) => M.tasks.map((tk) => (tk.state === "done" ? "●" : tk.state === "doing" ? "◐" : tk.state === "failed" ? "✕" : "○")).join("");

export function goalUnder(lines, n) {
  if (!Array.isArray(lines) || n == null || n < 0 || n >= lines.length) return null;
  const base = indW(lines[n]);
  let childTaskIndent = null;
  for (let i = n + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    if (BLOCK_ID_RE.test(raw.trim())) continue;
    const w = indW(raw);
    if (w <= base) break;
    if (childTaskIndent != null && w <= childTaskIndent) childTaskIndent = null;
    if (childTaskIndent != null) continue;
    const m = LIST_RE.exec(raw);
    if (m) {
      const g = GOAL_RE.exec(m[2]);
      if (g) return { line: i, text: g[1].replace(/\s+\^[A-Za-z0-9-]+\s*$/, "").trim() };
      const p = parseStatusPrefix(m[2]);
      if (p.kwName) { childTaskIndent = w; continue; }
    }
  }
  return null;
}

/**
 * Insert a `🎯 目标:` child line directly under `targetLine` (after any immediate `^block-id`),
 * matching the existing child indentation or defaulting to `<parentIndent>\t`.
 */
export function insertGoalLine(lines, targetLine, goal) {
  if (!Array.isArray(lines) || targetLine == null || targetLine < 0 || targetLine >= lines.length || !goal) return false;
  if (goalUnder(lines, targetLine)) return false;
  const childIndent = findDirectChildIndent(lines, targetLine);
  let insertAt = targetLine + 1;
  while (insertAt < lines.length && BLOCK_ID_RE.test(lines[insertAt].trim())) insertAt += 1;
  const goalLine = t("plugin.goal_tpl", { v0: "", v1: goal }).replace(/^\t/, childIndent);
  lines.splice(insertAt, 0, goalLine);
  return true;
}

export const MIRROR_EMBED_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)(!\[\[([^\]|#]+)#\^([A-Za-z0-9-]+)(?:\|([^\]]+))?\]\])\s*$/;

export function parseMirrorEmbed(line) {
  const m = MIRROR_EMBED_RE.exec(stripCr(line));
  if (!m) return null;
  return {
    prefix: m[1],
    rawEmbed: m[2],
    target: String(m[3] || "").trim(),
    blockId: String(m[4] || "").trim(),
    alias: String(m[5] || "").trim(),
  };
}

export function applyMirrorLines(content, resolvedByLine) {
  const rawContent = String(content || "");
  const eol = rawContent.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(rawContent);
  const mirrorMap = new Map();
  if (!resolvedByLine || typeof resolvedByLine.get !== "function" || !resolvedByLine.size) return { content: rawContent, mirrorMap };
  let inCode = false;
  const out = lines.map((raw, i) => {
    if (/^\s*```/.test(raw)) { inCode = !inCode; return raw; }
    if (inCode || !resolvedByLine.has(i)) return raw;
    const m = parseMirrorEmbed(raw);
    const r = resolvedByLine.get(i);
    if (!m || !r || typeof r.rawLine !== "string" || !r.rawLine.trim()) return raw;
    const cleanRawLine = stripCr(r.rawLine);
    const srcBody = cleanRawLine.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/^\s+/, "");
    if (!srcBody) return raw;
    mirrorMap.set(i, {
      path: r.path,
      line: r.line,
      blockId: r.blockId,
      rawLine: cleanRawLine,
      target: m.target,
      alias: m.alias,
    });
    return `${m.prefix}${srcBody}`;
  });
  return { content: out.join(eol), mirrorMap };
}

export function openTasks(content) {
  const out = [];
  let inCode = false;
  splitLines(content).forEach((raw, line) => {
    if (/^\s*```/.test(raw)) { inCode = !inCode; return; }
    const m = !inCode && OPEN_TASK_RE.exec(raw);
    const rest = m && m[3].replace(/[🛫⏳📅✅➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, "").replace(/[⏫🔼🔽🔺⏬🔁]\uFE0F?/gu, "").trim();
    if (rest) out.push({ line, label: cleanLabel(stripProgress(rest)) || rest });
  });
  return out;
}

export function planTemplate(today) {
  const todayStr = fmtDate(today || new Date(), "YYYY-MM-DD");
  const d4 = addDaysYmd(todayStr, 4);
  const d7 = addDaysYmd(todayStr, 7);
  return [
    t("journal.about_the_plan_gantt_widget"),
    t("journal.how_to_write_it_give"),
    t("journal.next_few_days"),
    t("journal.first_thing_tpl", { v0: todayStr, v1: d4 }),
    t("journal.a_milestone_tpl", { v0: d7 }),
    "",
  ].join("\n");
}

export const GANTT_DATE_RE = /([🛫⏳📅✅])\uFE0F?\s*(\d{4}-\d{2}-\d{2})/gu;
const ganttLabel = (s) => s.replace(GANTT_DATE_RE, "").replace(KEYWORD_RE, "").replace(CHECKBOX_RE, "")
  .replace(/[⏫🔼🔽🔺⏬🔁]\uFE0F?/gu, "").replace(/(^|\s)#[^\s#]+/g, "$1")
  .replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/==|\*\*|~~|`/g, "")
  .replace(/\s+\^[A-Za-z0-9-]+\s*$/, "")
  .replace(/\s+/g, " ").trim();

export function ganttOf(content) {
  const rows = [];
  let group = "";
  splitLines(content).forEach((raw, line) => {
    const h = /^#{1,6}\s+(.*)$/.exec(raw);
    if (h) { group = ganttLabel(h[1]); return; }
    const lm = LIST_RE.exec(raw);
    if (!lm) return;
    const d = {};
    for (const m of lm[2].matchAll(GANTT_DATE_RE)) d[m[1]] = m[2];
    const label = ganttLabel(lm[2]);
    const a = d["🛫"] || d["⏳"] || d["📅"], b = d["📅"] || d["⏳"] || a;
    if (!a) { if (!lm[1]) group = label; return; }
    rows.push({ group, label, start: a < b ? a : b, end: a < b ? b : a, done: !!d["✅"] || /^(?:DONE\s|\[[xX]\])/.test(lm[2]), line });
  });
  return rows;
}

export function subtree(lines, n) {
  const base = indW(lines[n]), out = [lines[n]];
  for (let i = n + 1; i < lines.length; i++) {
    if (lines[i].trim() && indW(lines[i]) <= base) break;
    out.push(lines[i]);
  }
  return out.join("\n");
}

export function diffLines(before, after) {
  const a = splitLines(before), b = splitLines(after);
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  if (s === ea && s === eb) return null;
  const mid = b.slice(s, eb);
  if (ea < a.length) return { from: { line: s, ch: 0 }, to: { line: ea, ch: 0 }, text: mid.map((l) => l + "\n").join("") };
  const end = { line: a.length - 1, ch: a[a.length - 1].length };
  if (s > 0) return { from: { line: s - 1, ch: a[s - 1].length }, to: end, text: mid.map((l) => "\n" + l).join("") };
  return { from: { line: 0, ch: 0 }, to: end, text: mid.join("\n") };
}
