import { DEFAULT_SCHEDULE, REMOVED_SETTINGS, createDefaults, isSameJournalPolicy, normalizeSpiralJournalPolicy } from "../core/constants.js";
import { hasNonSteamPollingConfig } from "../core/game-core.js";
import { trimSlash } from "../core/tokens.js";
import { normalizeScheduleCheckin } from "../core/welcome-guide.js";

export const SETTINGS_SCHEMA_VERSION = 2;

export const STATE_KEYS = Object.freeze([
  "doneTimes",
  "autoOpened",
  "mainLog",
  "mainClosed",
  "mainNudged",
  "workLog",
  "dayBounds",
  "doingTouch",
  "pomodoro",
  "pomodoroHistory",
  "pomodoroInterrupted",
  "pinnedTasks",
  "reviewReasons",
  "welcomeGuideVersion",
  "scheduleCheckin",
  "updateCheckLastAt",
  "updateSkippedVersion",
]);

const STATE_KEY_SET = new Set(STATE_KEYS);

/**
 * Keys that external tools (Nautilus Spiral App Swift companion, Agent Deck,
 * and plugin migration tests) read/write at the top level of data.json.
 */
export const DISK_COMPAT_CONFIG_KEYS = Object.freeze([
  "dayStart",
  "dayEnd",
  "dayCutoff",
  "defaultDur",
  "minChunk",
  "parallelDoing",
  "priorityMarkers",
  "folder",
  "format",
  "journalAuto",
  "agentStatus",
  "customSchedulePresets",
]);

export const DISK_COMPAT_STATE_KEYS = Object.freeze([
  "dayBounds",
  "workLog",
  "welcomeGuideVersion",
]);

/**
 * Losslessly migrate raw `data.json` payload (v1 flat OR v2 `{ schemaVersion, config, state }`)
 * into separated `config` (preferences) and `state` (runtime logs/annotations/caches).
 */
export function migrateSettingsPayload(raw, defaults = createDefaults()) {
  const src = raw && typeof raw === "object" ? raw : null;
  const fromSchema = src && Number.isFinite(Number(src.schemaVersion)) ? Number(src.schemaVersion) : 1;

  const mergedFlat = Object.assign({}, defaults);
  if (src) {
    if (src.config && typeof src.config === "object") Object.assign(mergedFlat, src.config);
    if (src.state && typeof src.state === "object") Object.assign(mergedFlat, src.state);
    // Apply top-level keys last so external disk writers (e.g. Agent Deck flipping
    // top-level `data.agentStatus` or tests injecting flat payloads) always win cleanly.
    for (const [k, v] of Object.entries(src)) {
      if (k === "schemaVersion" || k === "config" || k === "state") continue;
      mergedFlat[k] = v;
    }
  }

  const rawConfig = src?.config && typeof src.config === "object" ? src.config : src;
  if (rawConfig && !("dayCutoff" in rawConfig) && !("dayCutoff" in (src || {}))) {
    if (mergedFlat.dayEnd > 24) {
      mergedFlat.dayCutoff = Math.max(0, mergedFlat.dayEnd - 24);
    } else if ("dayEnd" in rawConfig || "dayEnd" in (src || {})) {
      mergedFlat.dayCutoff = 0;
    }
  }
  const rawState = src?.state && typeof src.state === "object" ? src.state : src;
  const hasSavedCheckin = Boolean((rawState && "scheduleCheckin" in rawState) || (src && "scheduleCheckin" in src));
  const hasSavedSchedule = Boolean(rawConfig && ("dayStart" in rawConfig || "dayEnd" in rawConfig || "dayCutoff" in rawConfig));
  if (!hasSavedCheckin && hasSavedSchedule) {
    mergedFlat.scheduleCheckin = { firstDay: "", shown: false, dismissed: true };
  } else {
    mergedFlat.scheduleCheckin = normalizeScheduleCheckin(mergedFlat.scheduleCheckin);
  }
  let migratedScheduleDefault = false;
  if (rawConfig && !("scheduleUserSet" in rawConfig) && !("scheduleUserSet" in (src || {})) && hasSavedSchedule) {
    const ds = Number(mergedFlat.dayStart);
    const de = Number(mergedFlat.dayEnd);
    const cut = Number(mergedFlat.dayCutoff);
    const hasCustomPresets = Array.isArray(mergedFlat.customSchedulePresets) && mergedFlat.customSchedulePresets.length > 0;
    const isLegacyRegular = Math.abs(ds - 7) < 1e-6 && Math.abs(de - 24) < 1e-6 && Math.abs(cut - 0) < 1e-6;
    const isCurrentDefault = Math.abs(ds - DEFAULT_SCHEDULE.dayStart) < 1e-6
      && Math.abs(de - DEFAULT_SCHEDULE.dayEnd) < 1e-6
      && Math.abs(cut - DEFAULT_SCHEDULE.dayCutoff) < 1e-6;
    if (isLegacyRegular && !hasCustomPresets) {
      mergedFlat.dayStart = DEFAULT_SCHEDULE.dayStart;
      mergedFlat.dayEnd = DEFAULT_SCHEDULE.dayEnd;
      mergedFlat.dayCutoff = DEFAULT_SCHEDULE.dayCutoff;
      mergedFlat.scheduleUserSet = false;
      migratedScheduleDefault = true;
    } else if (!isCurrentDefault || hasCustomPresets) {
      mergedFlat.scheduleUserSet = true;
      migratedScheduleDefault = true;
    }
  }
  if (rawConfig && !("journalAuto" in rawConfig) && !("journalAuto" in (src || {}))) {
    const f = trimSlash(mergedFlat.folder);
    mergedFlat.journalAuto = (f === "日记" || f === "Journal") && (mergedFlat.format === "YYYY_MM_DD" || mergedFlat.format === "YYYY-MM-DD");
  }
  if (rawConfig && !("trackNonSteamGames" in rawConfig) && !("trackNonSteamGames" in (src || {}))) {
    mergedFlat.trackNonSteamGames = hasNonSteamPollingConfig(mergedFlat.gameProcs, mergedFlat.gameFrontApps);
  }
  let migratedReviewDefault = false;
  if (rawConfig && !("reviewDefaultModeUserSet" in rawConfig) && !("reviewDefaultModeUserSet" in (src || {}))) {
    if (mergedFlat.reviewDefaultMode === "week") {
      mergedFlat.reviewDefaultMode = "30d";
      migratedReviewDefault = true;
    } else if (mergedFlat.reviewDefaultMode === "day" || mergedFlat.reviewDefaultMode === "month") {
      mergedFlat.reviewDefaultModeUserSet = true;
      migratedReviewDefault = true;
    }
  }

  const legacyAutoCreate = mergedFlat.autoCreateJournal !== false;
  const removedKeys = REMOVED_SETTINGS.filter((key) => key in mergedFlat);
  for (const key of removedKeys) delete mergedFlat[key];

  let legacyWebhook = null;
  let clearedLegacyWebhook = false;
  const legacyWebhookKey = "nautilus-spiral-discord-webhook";
  if (mergedFlat.secrets && typeof mergedFlat.secrets === "object" && legacyWebhookKey in mergedFlat.secrets) {
    legacyWebhook = String(mergedFlat.secrets[legacyWebhookKey] || "").trim();
    delete mergedFlat.secrets[legacyWebhookKey];
    if (!Object.keys(mergedFlat.secrets).length) delete mergedFlat.secrets;
    clearedLegacyWebhook = true;
  }

  mergedFlat.aiAgents = Object.assign({}, defaults.aiAgents, mergedFlat.aiAgents);
  if (!mergedFlat.colors || typeof mergedFlat.colors !== "object") mergedFlat.colors = {};
  mergedFlat.folder = trimSlash(mergedFlat.folder);
  mergedFlat.format = String(mergedFlat.format || "").trim().replace(/\\/g, "/") || "YYYY-MM-DD";
  mergedFlat.widgetPlan = trimSlash(mergedFlat.widgetPlan);

  const rawJournalPolicy = rawConfig?.journalPolicy && typeof rawConfig.journalPolicy === "object"
    ? rawConfig.journalPolicy
    : (src?.journalPolicy && typeof src.journalPolicy === "object" ? src.journalPolicy : null);
  const jp = normalizeSpiralJournalPolicy(rawJournalPolicy, {
    legacyAutoCreate,
  });
  mergedFlat.journalPolicy = isSameJournalPolicy(jp, mergedFlat.journalPolicy) ? jp : { ...jp };

  const config = {};
  const state = {};
  for (const [k, v] of Object.entries(mergedFlat)) {
    if (STATE_KEY_SET.has(k)) state[k] = v;
    else config[k] = v;
  }
  for (const k of STATE_KEYS) {
    if (!(k in state)) {
      state[k] = typeof defaults[k] === "object" && defaults[k] !== null ? JSON.parse(JSON.stringify(defaults[k])) : defaults[k];
    }
  }

  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    config,
    state,
    meta: {
      migratedFromSchema: fromSchema,
      removedKeys,
      legacyWebhook,
      clearedLegacyWebhook,
      needsSave: removedKeys.length > 0 || clearedLegacyWebhook || migratedReviewDefault || migratedScheduleDefault,
    },
  };
}

/**
 * Normalize either a separated store `{ config, state }` or a flat legacy settings object
 * into disk-ready v2 JSON while maintaining flat external compatibility fields.
 */
export function serializeSettingsPayload(input, defaults = createDefaults()) {
  let config, state;
  if (input && typeof input === "object" && input.config && input.state && !("dayStart" in input && !("schemaVersion" in input))) {
    config = { ...input.config };
    state = { ...input.state };
  } else {
    const mig = migrateSettingsPayload(input, defaults);
    config = mig.config;
    state = mig.state;
  }

  for (const key of REMOVED_SETTINGS) {
    delete config[key];
    delete state[key];
  }

  const out = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    config,
    state,
  };

  for (const k of DISK_COMPAT_CONFIG_KEYS) {
    if (k in config && config[k] !== undefined) out[k] = config[k];
  }
  for (const k of DISK_COMPAT_STATE_KEYS) {
    if (k in state && state[k] !== undefined) out[k] = state[k];
  }
  return out;
}

/**
 * Manages clean separation between user `config` and mutable runtime `state`
 * while providing a transparent reactive flat facade (`plugin.settings`).
 */
export class SettingsStore {
  constructor(defaults = createDefaults()) {
    this.defaults = defaults;
    this.schemaVersion = SETTINGS_SCHEMA_VERSION;
    const init = migrateSettingsPayload(null, defaults);
    this.config = init.config;
    this.state = init.state;
    this.lastMigrationMeta = init.meta;
    this.settings = this._createCompatProxy();
  }

  load(raw, defaults = createDefaults()) {
    this.defaults = defaults;
    const mig = migrateSettingsPayload(raw, defaults);
    this.config = mig.config;
    this.state = mig.state;
    this.lastMigrationMeta = mig.meta;
    return mig;
  }

  _bucketForKey(key) {
    return STATE_KEY_SET.has(key) ? this.state : this.config;
  }

  _createCompatProxy() {
    const store = this;
    return new Proxy({}, {
      get(_target, prop) {
        if (typeof prop !== "string") return undefined;
        if (prop === "__store") return store;
        if (prop === "config") return store.config;
        if (prop === "state") return store.state;
        const bucket = store._bucketForKey(prop);
        return bucket[prop];
      },
      set(_target, prop, value) {
        if (typeof prop !== "string") return true;
        if (prop === "config" || prop === "state") return false;
        const bucket = store._bucketForKey(prop);
        bucket[prop] = value;
        return true;
      },
      deleteProperty(_target, prop) {
        if (typeof prop !== "string") return true;
        delete store.config[prop];
        delete store.state[prop];
        return true;
      },
      has(_target, prop) {
        if (typeof prop !== "string") return false;
        return prop in store.config || prop in store.state;
      },
      ownKeys() {
        return [...new Set([...Object.keys(store.config), ...Object.keys(store.state)])];
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return undefined;
        const bucket = store._bucketForKey(prop);
        if (!(prop in bucket)) return undefined;
        return { enumerable: true, configurable: true, writable: true, value: bucket[prop] };
      },
    });
  }

  toJSON() {
    return serializeSettingsPayload({ config: this.config, state: this.state }, this.defaults);
  }
}
