import { getHooks } from "./hooks.js";
import { normVaultPath } from "./path-utils.js";
import { DEFAULT_VISUAL_THEME } from "./visual-themes.js";
import { t } from "../i18n/index.js";

export const VIEW_TYPE = "nautilus-spiral";
export const REVIEW_VIEW_TYPE = "nautilus-spiral-review";

export const MAIN_MAX = Infinity;
export const AUTO_MARK = "🤖 ";
export const GAME_MARK = "🎮 ";

export const AI_IDLE = 5;
export const DSH_TOUCH = new Set(["user/message", "assistant/message", "tool/call", "tool/result", "turn/started", "turn/completed"]);
export const AI_FRESH_DAYS = 14;
export const AI_STORE_V = 5;
export const GAME_LOG_V = 2;

export const AI_AGENTS = {
  claude: "Claude",
  codex: "Codex",
  workbuddy: "WorkBuddy",
  dsh: "DeepSeek Harness",
  antigravity: "Antigravity",
};

export const AI_AGENT_COLORS = {
  claude: "#d97757",
  codex: "#525663",
  workbuddy: "#17a57f",
  dsh: "#4d6bfe",
  antigravity: "#1f9fb8",
};

export const SPIRAL_DEFAULT_JOURNAL_POLICY = {
  configured: false,
  mode: "auto",
  templateSource: "obsidian",
  templatePath: "",
  templateText: "",
  aiPlacement: "bottom",
  aiAnchorHeading: "",
  updatedAt: 0,
};

export const SPIRAL_AI_ANCHOR_COMMENT = "<!-- agent-deck:ai-anchor -->";

export const DEFAULT_SCHEDULE = Object.freeze({ id: "late", dayStart: 8, dayEnd: 28, dayCutoff: 4 });

export function normalizeSpiralJournalPolicy(raw, { legacyAutoCreate = true } = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const mode = src.mode === "auto" || src.mode === "manual" ? src.mode : (legacyAutoCreate === false ? "manual" : "auto");
  const templateSource = ["obsidian", "file", "custom", "none"].includes(src.templateSource) ? src.templateSource : "obsidian";
  const aiPlacement = ["bottom", "top", "after-heading", "placeholder"].includes(src.aiPlacement) ? src.aiPlacement : "bottom";
  return {
    configured: src.configured === true,
    mode,
    templateSource,
    templatePath: normVaultPath(src.templatePath),
    templateText: String(src.templateText ?? ""),
    aiPlacement,
    aiAnchorHeading: String(src.aiAnchorHeading || "").trim(),
    updatedAt: Number.isFinite(Number(src.updatedAt)) ? Number(src.updatedAt) : 0,
  };
}

export function isSameJournalPolicy(a, b) {
  return Boolean(a && b)
    && a.configured === b.configured
    && a.mode === b.mode
    && a.templateSource === b.templateSource
    && a.templatePath === b.templatePath
    && a.templateText === b.templateText
    && a.aiPlacement === b.aiPlacement
    && a.aiAnchorHeading === b.aiAnchorHeading
    && a.updatedAt === b.updatedAt;
}

export function createDefaults() {
  return {
    dayStart: DEFAULT_SCHEDULE.dayStart,
    dayEnd: DEFAULT_SCHEDULE.dayEnd,
    dayCutoff: DEFAULT_SCHEDULE.dayCutoff,
    scheduleUserSet: false,
    defaultDur: 15,
    journalAuto: true,
    folder: t("config.journal"),
    format: "YYYY-MM-DD",
    priorityMarkers: "⭐, ‼️",
    doneTimes: {},
    autoOpened: false,
    showAi: true,
    aiAgents: { claude: true, codex: true, workbuddy: false, dsh: false, antigravity: false },
    dshApiPort: 0,
    aiPrimary: "claude",
    googleCal: false,
    icalCal: false,
    googleClientId: "",
    showUnrecorded: true,
    showDayReview: true,
    dayReviewFolded: true,
    reviewFolded: false,
    foldedSections: {},
    statusBar: true,
    pomoMinutes: 45,
    forgottenMinutes: 120,
    clockToNote: true,
    showMain: true,
    mainNudge: "15:00, 20:00",
    mainLog: {},
    mainClosed: "",
    mainNudged: {},
    widgets: false,
    widgetPlan: t("config.plan_md"),
    uiSound: true,
    workLog: {},
    dayBounds: {},
    trackGames: false,
    trackNonSteamGames: false,
    gameProcs: "",
    gameFrontApps: "",
    gameAutoLog: true,
    gameAutoLogMinMinutes: 5,
    steamDir: "",
    steamIgnoreApps: "",
    openTodayOnStartup: true,
    journalPolicy: { ...SPIRAL_DEFAULT_JOURNAL_POLICY },
    revealOnStartup: true,
    minChunk: 25,
    calendar: false,
    calendarSkip: "",
    doingLimit: 3,
    staleHours: 3,
    doingTouch: {},
    parallelDoing: true,
    showReview: true,
    reviewDays: 30,
    notifySound: "Pop",
    colors: {},
    pomodoro: { preset: "25", customMinutes: 45, active: null },
    pomodoroHistory: {},
    pomodoroInterrupted: {},
    pinnedTasks: {},
    reviewReasons: {},
    reviewDefaultMode: "30d",
    reviewDefaultModeUserSet: false,
    reviewDisplayMode: "auto",
    reviewShowTrend: true,
    reviewShowRhythm: true,
    reviewShowAiSynergy: true,
    reviewCustomReasons: "",
    reviewAiPrompt: "",
    hideDoneOnSpiral: false,
    spiralCollapsed: false,
    spiralDepth25d: false,
    spiralFocusNow: false,
    spiral25dAngle: "iso",
    visualTheme: DEFAULT_VISUAL_THEME,
    showSpiralLabels: "auto",
    exportRedactPersonNames: true,
    exportRedactNames: "",
    progressStep: 25,
    respectEventOrder: false,
    splitTasks: true,
    topLevelBudgetOnly: false,
    showPomodoro: true,
    requireMainGoal: true,
    customSchedulePresets: [],
    welcomeGuideVersion: "",
    scheduleCheckin: { firstDay: "", shown: false, dismissed: false },
    updateCheck: true,
    updateCheckLastAt: 0,
    updateSkippedVersion: "",
    ...(getHooks().extraDefaults || {}),
  };
}

// Keep DEFAULTS live-synchronized with localized folder/widgetPlan/local hooks at import time,
// and allow refreshLocalizedConstants() when locale changes at runtime.
export const DEFAULTS = createDefaults();

export function applyDefaultHooks(extra = {}) {
  if (!extra || typeof extra !== "object") return;
  for (const [k, v] of Object.entries(extra)) DEFAULTS[k] = v;
}

// Historical settings retired when features moved to Agent Deck or were removed.
// Intentionally excludes `agentStatus` because Agent Deck's legacy hideNautilusAgentBar()
// checks `data.agentStatus !== false` on disk and creates backup files if missing.
export const REMOVED_SETTINGS = [
  "autoLog", "agentKw", "autoLogArchiveDone", "resultBack", "lineProgress", "agentAlert",
  "focus", "focusMinutes", "focusCategories", "focusMode", "focusAutoComplete", "focusAsk", "focusSession",
  "breakState", "breakWords", "spiralLabelMaxCols",
  "autoLogCli", "autoLogCodexModel", "autoLogEvery", "autoLogIdle", "autoLogModel", "autoLogNotify",
  "autoLogSince", "autoLogState", "breakApps", "breakMinAway", "claudePath", "codexPath",
  "dirLog", "focusDirs", "focusKey", "lastDir", "lastDirMinutes", "lastSnapshot",
  "progBind", "resultMax", "weeklyDirs", "weeklySent", "autoCreateJournal",
];

export function getSchedulePresets() {
  return [
    { id: "regular", name: t("config.regular"), desc: t("config.07_00_24_00_00"), dayStart: 7, dayEnd: 24, dayCutoff: 0 },
    { id: "late", name: t("config.late_night"), desc: t("config.08_00_1_04_00"), dayStart: 8, dayEnd: 28, dayCutoff: 4 },
    { id: "nightowl", name: t("config.night_owl"), desc: t("config.08_00_1_08_00"), dayStart: 8, dayEnd: 32, dayCutoff: 8 },
  ];
}
export const SCHEDULE_PRESETS = getSchedulePresets();

export function getExperiencePresets() {
  return [
    {
      id: "lightweight",
      name: t("settings.exp_lightweight"),
      desc: t("settings.exp_lightweight_desc"),
      values: {
        clockToNote: false,
        showPomodoro: false,
        showUnrecorded: false,
        showDayReview: false,
        showReview: false,
        requireMainGoal: false,
        doingLimit: 0,
        staleHours: 0,
      },
    },
    {
      id: "full",
      name: t("settings.exp_full"),
      desc: t("settings.exp_full_desc"),
      values: {
        clockToNote: true,
        showPomodoro: true,
        showUnrecorded: true,
        showDayReview: true,
        showReview: true,
        requireMainGoal: true,
        doingLimit: 3,
        staleHours: 3,
      },
    },
  ];
}
export const EXPERIENCE_PRESETS = getExperiencePresets();

/**
 * Match current atomic settings against stateless experience presets without introducing a persisted mode flag.
 */
export function matchExperiencePreset(cfg, presets = EXPERIENCE_PRESETS) {
  if (!cfg || typeof cfg !== "object") return null;
  for (const preset of presets) {
    const vals = preset?.values || {};
    const ok = Object.entries(vals).every(([k, expected]) => {
      if (typeof expected === "boolean") {
        const cur = k in cfg ? cfg[k] !== false : DEFAULTS[k] !== false;
        return cur === expected;
      }
      const cur = Number(cfg[k] ?? DEFAULTS[k]);
      return cur === expected;
    });
    if (ok) return preset;
  }
  return null;
}

export function getColors() {
  return {
    main: [t("config.mainline"), "#cf4d4a"],
    event: [t("config.fixed_events"), "#d9a441"],
    task: [t("config.to_dos"), "#5c86b4"],
    prio: [t("config.important_over"), "#c8635f"],
    ...(getHooks().extraColors || {}),
    game: [t("config.gaming"), "#9c6496"],
  };
}
export const COLORS = getColors();

export function getReviewReasons() {
  return [
    { id: "scope", label: t("review.scope_grew") },
    { id: "bug", label: t("review.hit_a_bug") },
    { id: "waiting", label: t("review.waiting_on_reply") },
    { id: "interrupt", label: t("review.interrupted") },
    { id: "loose", label: t("review.over_buffered") },
    { id: "ai-rework", label: t("review.ai_rework") },
  ];
}
export const REVIEW_REASONS = getReviewReasons();
export const REVIEW_REASON_MAP = Object.fromEntries(REVIEW_REASONS.map((r) => [r.id, r.label]));

// Accept any case for TODO even in parsers that require uppercase for other statuses.
export const KW_ALT = "[Tt][Oo][Dd][Oo]|DOING|LATER|NOW|PAUSED|TOREVIEW|HITLIMIT|NEEDOK|QUEUED|ERRORED|DELEGATED|WAITING|WAIT|SUSPENDED|IN-PROGRESS|DONE|CANCELED|CANCELLED|FAILED|YES|NO|MAYBE";
export const AGENT_KW_RE = /^(TOREVIEW|HITLIMIT|NEEDOK|QUEUED|ERRORED|DELEGATED)$/;

export const KW_STATUS = {
  TODO: "todo",
  LATER: "todo",
  DOING: "doing",
  NOW: "doing",
  "IN-PROGRESS": "doing",
  DONE: "done",
  YES: "done",
  PAUSED: "paused",
  WAITING: "waiting",
  WAIT: "waiting",
  MAYBE: "waiting",
  SUSPENDED: "suspended",
  TOREVIEW: "toreview",
  NEEDOK: "needok",
  ERRORED: "errored",
  HITLIMIT: "hitlimit",
  QUEUED: "queued",
  DELEGATED: "delegated",
};

export const DECK_STATE_STATUS = {
  run: "doing",
  running: "doing",
  starting: "doing",
  wait: "toreview",
  "needs-approval": "needok",
  error: "errored",
  limit: "hitlimit",
  queued: "queued",
};

export const KW_SOUND = {
  TODO: "TODO",
  LATER: "TODO",
  DOING: "DOING",
  NOW: "DOING",
  "IN-PROGRESS": "DOING",
  DONE: "DONE",
  PAUSED: "PAUSED",
  TOREVIEW: "WAITING",
  NEEDOK: "WAITING",
  ERRORED: "FAILED",
  HITLIMIT: "SUSPENDED",
  QUEUED: "SUSPENDED",
  DELEGATED: "DELEGATED",
  WAITING: "WAITING",
  WAIT: "WAITING",
  SUSPENDED: "SUSPENDED",
  CANCELED: "CANCELLED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
  YES: "DONE",
  NO: "CANCELLED",
  MAYBE: "WAITING",
};

export const KW_RANK = ["DONE", "FAILED", "CANCELLED", "DELEGATED", "DOING", "SUSPENDED", "WAITING", "PAUSED", "TODO", "CLEAR"];

export function getUpNextMenuGroups() {
  return [[
    ["DONE", t("ai.done_done")],
    ["CANCELLED", t("ai.cancelled_cancelled")],
    ["FAILED", t("ai.failed_failed")],
    ["SUSPENDED", t("ai.suspended_suspended")],
    ["TODO", t("ai.todo_to_do")],
    ["DOING", t("ai.doing_doing")],
    ["PAUSED", t("ai.paused_paused")],
    ["WAITING", t("ai.waiting_waiting")],
  ]];
}
export const UP_NEXT_MENU_GROUPS = getUpNextMenuGroups();

export function getUpNextPriorityItems() {
  return [
    ["A", t("ai.a_high_mainline")],
    ["B", t("ai.b_medium")],
    ["C", t("ai.c_low")],
    ["", t("ai.clear_priority")],
  ];
}
export const UP_NEXT_PRIORITY_ITEMS = getUpNextPriorityItems();

export const SOUNDS = {
  TODO: { type: "triangle", notes: [[523, 0.09]] },
  DOING: { type: "sine", notes: [[523, 0.08], [784, 0.13]] },
  DONE: { type: "sine", notes: [[392, 0.09], [523, 0.22]], vol: 0.85, attack: 0.03 },
  PAUSED: { type: "sine", notes: [[587, 0.08], [494, 0.14]], vol: 0.8 },
  WAITING: { type: "sine", notes: [[494, 0.09], [494, 0.12]], vol: 0.8 },
  SUSPENDED: { type: "sine", notes: [[392, 0.10], [294, 0.18]], vol: 0.8 },
  CANCELLED: { type: "square", notes: [[330, 0.08], [247, 0.16]], vol: 0.45 },
  FAILED: { type: "sawtooth", notes: [[196, 0.10], [147, 0.22]], vol: 0.5 },
  CLEAR: { type: "triangle", notes: [[440, 0.06]], vol: 0.6 },
  tick: { type: "triangle", notes: [[880, 0.045]], vol: 0.5 },
  play: { type: "sine", notes: [[392, 0.07], [523, 0.07], [784, 0.16]] },
  stop: { type: "sine", notes: [[784, 0.08], [523, 0.20]] },
  log: { type: "sine", notes: [[523, 0.06], [659, 0.06], [784, 0.14]], vol: 0.8 },
  moved: { type: "triangle", notes: [[440, 0.05], [349, 0.10]], vol: 0.5, attack: 0.02 },
  DELEGATED: { type: "sine", notes: [[392, 0.05], [587, 0.12]], vol: 0.6, attack: 0.02 },
};

export const SOUND_VOLUME = 0.10;

export function refreshLocalizedConstants() {
  DEFAULTS.folder = t("config.journal");
  DEFAULTS.widgetPlan = t("config.plan_md");
  SCHEDULE_PRESETS.splice(0, SCHEDULE_PRESETS.length, ...getSchedulePresets());
  EXPERIENCE_PRESETS.splice(0, EXPERIENCE_PRESETS.length, ...getExperiencePresets());
  const nextColors = getColors();
  for (const k of Object.keys(COLORS)) delete COLORS[k];
  for (const [k, v] of Object.entries(nextColors || {})) COLORS[k] = v;
  const nextReasons = getReviewReasons();
  REVIEW_REASONS.splice(0, REVIEW_REASONS.length, ...nextReasons);
  for (const k of Object.keys(REVIEW_REASON_MAP)) delete REVIEW_REASON_MAP[k];
  for (const r of REVIEW_REASONS) REVIEW_REASON_MAP[r.id] = r.label;
  UP_NEXT_MENU_GROUPS.splice(0, UP_NEXT_MENU_GROUPS.length, ...getUpNextMenuGroups());
  UP_NEXT_PRIORITY_ITEMS.splice(0, UP_NEXT_PRIORITY_ITEMS.length, ...getUpNextPriorityItems());
}
