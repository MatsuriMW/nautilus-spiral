// Non-intrusive GitHub Releases update checker & sanitized debug info builder.
// Zero-host pure module: no Obsidian, DOM, Node, or network globals.

export const GITHUB_REPO_URL = "https://github.com/MatsuriMW/nautilus-spiral";
export const GITHUB_WIKI_URL = "https://github.com/MatsuriMW/nautilus-spiral/wiki";
export const GITHUB_ISSUES_URL = "https://github.com/MatsuriMW/nautilus-spiral/issues";
export const SITE_WORKFLOW_URL = "https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=settings";
export const ROADMAP_URL = `${SITE_WORKFLOW_URL}#wishlist`;
export const VISION_URL = `${SITE_WORKFLOW_URL}#vision`;
export const COMMUNITY_URL = `${SITE_WORKFLOW_URL}#community`;
export const RELEASES_API_URL = "https://api.github.com/repos/MatsuriMW/nautilus-spiral/releases/latest";
export const RELEASES_PAGE_URL = "https://github.com/MatsuriMW/nautilus-spiral/releases/latest";
export const UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;

export function normalizeVersion(raw) {
  const clean = String(raw || "").trim().replace(/^v/i, "").split(/[-+]/)[0];
  return clean || "";
}

export function compareVersions(a, b) {
  const pa = normalizeVersion(a).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export function isNewerVersion(latest, current) {
  if (!normalizeVersion(latest) || !normalizeVersion(current)) return false;
  return compareVersions(latest, current) > 0;
}

export function shouldAutoCheckUpdate(settings, now = Date.now()) {
  if (settings?.updateCheck === false) return false;
  const last = Number(settings?.updateCheckLastAt || 0);
  return !last || (now - last >= UPDATE_CHECK_INTERVAL_MS);
}

export function shouldPromptUpdate(latest, current, settings, { manual = false } = {}) {
  if (!isNewerVersion(latest, current)) return false;
  if (!manual && settings?.updateSkippedVersion && compareVersions(latest, settings.updateSkippedVersion) === 0) {
    return false;
  }
  return true;
}

export async function checkLatestRelease({ currentVersion, fetchJson, url = RELEASES_API_URL } = {}) {
  if (typeof fetchJson !== "function") {
    throw new Error("fetchJson is required");
  }
  const data = await fetchJson(url);
  if (!data || typeof data !== "object") {
    throw new Error("Invalid release payload");
  }
  const latestVersion = normalizeVersion(data.tag_name || data.name || "");
  if (!latestVersion) {
    throw new Error("Missing release version");
  }
  const releaseUrl = String(data.html_url || "").trim() || RELEASES_PAGE_URL;
  const notes = String(data.body || "").trim().slice(0, 600);
  return {
    currentVersion: normalizeVersion(currentVersion),
    latestVersion,
    hasUpdate: isNewerVersion(latestVersion, currentVersion),
    url: releaseUrl,
    notes,
    publishedAt: String(data.published_at || ""),
  };
}

const SAFE_CONFIG_KEYS = [
  "dayStart",
  "dayEnd",
  "dayCutoff",
  "defaultDur",
  "minChunk",
  "splitTasks",
  "topLevelBudgetOnly",
  "parallelDoing",
  "respectEventOrder",
  "journalAuto",
  "format",
  "calendar",
  "googleCal",
  "icalCal",
  "showAi",
  "showMain",
  "requireMainGoal",
  "showPomodoro",
  "showReview",
  "showDayReview",
  "reviewDefaultMode",
  "reviewDisplayMode",
  "reviewShowTrend",
  "reviewShowRhythm",
  "reviewShowAiSynergy",
  "clockToNote",
  "statusBar",
  "uiSound",
  "trackGames",
  "trackNonSteamGames",
  "gameAutoLog",
  "gameAutoLogMinMinutes",
  "hideDoneOnSpiral",
  "spiralCollapsed",
  "spiralDepth25d",
  "spiral25dAngle",
  "showSpiralLabels",
  "progressStep",
  "updateCheck",
  "updateCheckLastAt",
  "updateSkippedVersion",
];

/**
 * Build a sanitized debug snapshot safe to paste into GitHub Issues (no vault paths,
 * homedir, secrets, client IDs, custom markers, or personal task/work logs).
 */
export function buildSanitizedDebugInfo({
  version = "",
  schemaVersion = 2,
  platform = "",
  locale = "",
  obsidianVersion = "",
  hasAgentDeck = false,
  capabilities = null,
  config = null,
  stats = null,
} = {}) {
  const safeCaps = capabilities && typeof capabilities === "object"
    ? Object.fromEntries(Object.entries(capabilities).filter(([k]) => k !== "homedir"))
    : null;

  const safeConfig = {};
  if (config && typeof config === "object") {
    for (const k of SAFE_CONFIG_KEYS) {
      if (k in config && config[k] !== undefined) safeConfig[k] = config[k];
    }
    if (config.journalPolicy && typeof config.journalPolicy === "object") {
      safeConfig.journalPolicy = {
        configured: Boolean(config.journalPolicy.configured),
        mode: config.journalPolicy.mode || "auto",
        templateSource: config.journalPolicy.templateSource || "obsidian",
        aiPlacement: config.journalPolicy.aiPlacement || "bottom",
      };
    }
  }

  return {
    plugin: "nautilus-spiral",
    version: String(version || ""),
    schemaVersion,
    platform: String(platform || ""),
    locale: String(locale || ""),
    obsidianVersion: String(obsidianVersion || ""),
    hasAgentDeck: Boolean(hasAgentDeck),
    capabilities: safeCaps,
    config: safeConfig,
    stats: stats && typeof stats === "object" ? { ...stats } : {},
  };
}
