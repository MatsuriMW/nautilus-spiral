import { MIRROR_EMBED_RE } from "../core/journal.js";
import { PRIO_TAG_RE } from "../core/tokens.js";
import { fmtDate } from "../core/time.js";

/**
 * Explicit cross-plugin and multi-client protocol schemas & contracts.
 * Zero Node/Obsidian/DOM dependencies so desktop plugins, mobile, web, and
 * native companion clients share the exact same contract definitions.
 */

export const CLIENT_BRIDGE_SCHEMA_VERSION = 1;
export const HOST_ADAPTER_CONTRACT_VERSION = 1;

export const HOST_CAPABILITY_KEYS = Object.freeze([
  "platform",
  "desktop",
  "macDesktop",
  "windows",
  "mobile",
  "hasNode",
  "hasFs",
  "hasChildProcess",
  "hasHttp",
  "hasCrypto",
  "hasZlib",
  "hasElectronShell",
  "macCalendar",
  "gameTracking",
  "terminalLaunch",
  "dshPortDiscovery",
  "localAiScan",
  "localAudioFile",
  "googleOAuthLoopback",
  "homedir",
]);

export const HOST_ADAPTER_METHODS = Object.freeze([
  "safeNode",
  "isDesktop",
  "isMacDesktop",
  "env",
  "platform",
  "homedir",
  "expandHome",
  "quoteShellPath",
  "isPidAlive",
  "systemBootTimeMs",
  "pathJoin",
  "pathDirname",
  "pathBasename",
  "appCacheDir",
  "appDataDir",
  "pathExists",
  "stat",
  "readdir",
  "mkdirp",
  "readFileBuffer",
  "readTextFile",
  "writeTextFile",
  "readFileTailBuffer",
  "unlink",
  "readJsonFile",
  "writeJsonFileAtomic",
  "readGzipJson",
  "writeGzipJsonAtomicSync",
  "writeGzipJsonAtomic",
  "readVaultJson",
  "writeVaultJson",
  "watchDirectory",
  "run",
  "openExternalUrl",
  "openUrlScheme",
  "writeClipboard",
  "writeClipboardImage",
  "openInMacTerminal",
  "openInTerminal",
  "openAppleCalendarApp",
  "activateObsidianApp",
  "playMacSound",
  "playSystemSound",
  "pollGames",
  "pollMacGames",
  "compileSwiftBinary",
  "ensureSignedSwiftApp",
  "listDshPorts",
  "httpGetLocalJson",
]);

/**
 * @typedef {Object} HostCapabilities
 * @property {string} platform
 * @property {boolean} desktop
 * @property {boolean} macDesktop
 * @property {boolean} windows
 * @property {boolean} mobile
 * @property {boolean} hasNode
 * @property {boolean} hasFs
 * @property {boolean} hasChildProcess
 * @property {boolean} hasHttp
 * @property {boolean} hasCrypto
 * @property {boolean} hasZlib
 * @property {boolean} hasElectronShell
 * @property {boolean} macCalendar
 * @property {boolean} gameTracking
 * @property {boolean} terminalLaunch
 * @property {boolean} dshPortDiscovery
 * @property {boolean} localAiScan
 * @property {boolean} localAudioFile
 * @property {boolean} googleOAuthLoopback
 * @property {boolean} homedir
 */

/**
 * @typedef {Object} HostAdapterValidationResult
 * @property {boolean} ok
 * @property {string[]} missingMethods
 * @property {string[]} missingCapabilities
 */

/** @typedef {{ start: number, end: number }} ClientBridgeBounds */
/** @typedef {{ label: string, state: string, goal: string, link: string }} ClientBridgeMainTask */
/** @typedef {{ label: string, main: boolean, start: number | null, link: string }} ClientBridgeDoingItem */
/** @typedef {{ label: string, note: string, ref: string, link: string }} ClientBridgeTodoRow */

/**
 * @typedef {Object} ClientBridgeSnapshot
 * @property {number} schemaVersion
 * @property {string} vault
 * @property {string} today
 * @property {number} dayCutoff
 * @property {ClientBridgeBounds} bounds
 * @property {string | null} [journal]
 * @property {{ done: number, total: number, link: string, tasks: ClientBridgeMainTask[], next: ClientBridgeMainTask | null, history: Array<{ date: string, done: number, total: number }> } | null} [main]
 * @property {ClientBridgeDoingItem[] | null} [doing]
 * @property {{ total: number, rows: ClientBridgeTodoRow[] }} todo
 * @property {number} [generatedAt]
 * @property {Record<string, any> | null} [capacity]
 */

/**
 * @typedef {Object} ClientSnapshotValidationResult
 * @property {boolean} ok
 * @property {string[]} missing
 */

/**
 * @typedef {Object} ClientBridgeCommand
 * @property {"main" | "doing" | "todo"} kind
 * @property {string} text
 * @property {boolean} done
 * @property {string} day
 * @property {string} ref
 * @property {string} vault
 */

/**
 * Validate that a custom HostAdapter implementation satisfies all required methods
 * and exposes every capability flag expected by Nautilus Spiral runtime modules.
 * @param {any} host
 * @returns {HostAdapterValidationResult}
 */
export function validateHostAdapter(host) {
  const missingMethods = HOST_ADAPTER_METHODS.filter((m) => typeof host?.[m] !== "function");
  const caps = host?.capabilities;
  const missingCapabilities = HOST_CAPABILITY_KEYS.filter((k) => !caps || !(k in caps));
  return {
    ok: missingMethods.length === 0 && missingCapabilities.length === 0,
    missingMethods,
    missingCapabilities,
  };
}

/**
 * `plugin.today()` logical day boundary contract.
 * External plugins (e.g. Agent Deck) and companion clients consume `today()` as the
 * canonical logical date after applying `dayCutoff`.
 */
export const TODAY_API_CONTRACT = Object.freeze({
  version: 1,
  cutoffRangeHours: { minInclusive: 0, maxExclusive: 24 },
  workspaceEvent: "nautilus-spiral:day-cutoff-changed",
  method: "today()",
  cutoffMethod: "journalDayCutoff()",
});

/**
 * Compute canonical logical "today" Date adjusted by `dayCutoff` hours (without Obsidian moment).
 * @param {number} [nowMs]
 * @param {number} [dayCutoffHours]
 * @returns {Date}
 */
export function computeLogicalTodayDate(nowMs = Date.now(), dayCutoffHours = 0) {
  const cut = Number(dayCutoffHours) || 0;
  return new Date(nowMs - cut * 3600e3);
}

/**
 * Format logical "today" adjusted by `dayCutoff` hours.
 * @param {number} [nowMs]
 * @param {number} [dayCutoffHours]
 * @param {string} [format]
 * @returns {string}
 */
export function formatLogicalToday(nowMs = Date.now(), dayCutoffHours = 0, format = "YYYY-MM-DD") {
  return fmtDate(computeLogicalTodayDate(nowMs, dayCutoffHours), format);
}

/**
 * Markdown journal syntax markers shared across Obsidian, Agent Deck,
 * and native companion apps.
 */
export const JOURNAL_MARKERS = Object.freeze({
  clockLinePrefix: "⏱",
  autoTaskPrefix: "🤖",
  linkLinePrefix: "🔗",
  chatLinePrefix: "💬",
  stepLinePrefix: "📋",
  questionLinePrefix: "❓",
  goalLinePrefix: "🎯",
  adClockCommentRe: /<!--\s*ad-clock:([a-z0-9-]+)\s*-->/ig,
  adClockAnyRe: /<!--\s*ad-clock:[a-f0-9]+\s*-->/,
  blockIdSuffixRe: /\s*\^([A-Za-z0-9-]+)\s*$/,
  priorityTagRe: PRIO_TAG_RE,
  mirrorEmbedRe: MIRROR_EMBED_RE,
});

/**
 * Extract all `<!-- ad-clock:... -->` session/clock identifiers on a line.
 * @param {string} line
 * @returns {string[]}
 */
export function extractAdClockIds(line) {
  const out = [];
  const re = new RegExp(JOURNAL_MARKERS.adClockCommentRe.source, "ig");
  for (const m of String(line || "").matchAll(re)) out.push(m[1]);
  return out;
}

/**
 * Extract trailing `^blockId` suffix from a Markdown line, or `""` when absent.
 * @param {string} line
 * @returns {string}
 */
export function extractBlockId(line) {
  const m = JOURNAL_MARKERS.blockIdSuffixRe.exec(String(line || "").trimEnd());
  return m ? m[1] : "";
}

/**
 * `clientBridge.snapshot()` payload schema descriptor shared across companion clients.
 */
export const CLIENT_BRIDGE_SNAPSHOT_SCHEMA = Object.freeze({
  schemaVersion: CLIENT_BRIDGE_SCHEMA_VERSION,
  requiredFields: ["schemaVersion", "vault", "today", "dayCutoff", "bounds", "todo"],
  optionalFields: ["journal", "main", "doing", "generatedAt", "capacity"],
  commandKinds: ["main", "doing", "todo"],
  urlScheme: "obsidian://nautilus-open",
});

/**
 * Validate required fields of a `clientBridge.snapshot()` payload.
 * @param {any} snap
 * @returns {ClientSnapshotValidationResult}
 */
export function validateClientSnapshot(snap) {
  if (!snap || typeof snap !== "object") return { ok: false, missing: [...CLIENT_BRIDGE_SNAPSHOT_SCHEMA.requiredFields] };
  const missing = CLIENT_BRIDGE_SNAPSHOT_SCHEMA.requiredFields.filter((k) => snap[k] === undefined);
  return { ok: missing.length === 0, missing };
}

/**
 * Normalize an incoming `clientBridge.applyCommand()` payload, or return `null` if invalid.
 * @param {any} raw
 * @returns {ClientBridgeCommand | null}
 */
export function normalizeClientCommand(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(raw.kind || "").trim();
  if (!CLIENT_BRIDGE_SNAPSHOT_SCHEMA.commandKinds.includes(kind)) return null;
  return {
    kind: /** @type {ClientBridgeCommand["kind"]} */ (kind),
    text: String(raw.text || ""),
    done: Boolean(raw.done),
    day: String(raw.day || ""),
    ref: String(raw.ref || ""),
    vault: raw.vault != null ? String(raw.vault) : "",
  };
}

export {
  PLUGIN_API_METHODS,
  PLUGIN_API_VERSION,
  buildPomodoroSummary,
  createNautilusSpiralApi,
} from "./plugin-api.js";
