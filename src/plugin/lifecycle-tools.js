import * as OB from "obsidian";
import { getLocale, isZh, t } from "../i18n/index.js";
import { VIEW_TYPE } from "../core/constants.js";
import {
  buildSanitizedDebugInfo,
  checkLatestRelease,
  shouldAutoCheckUpdate,
  shouldPromptUpdate,
} from "../core/update-check.js";
import {
  LEGACY_WELCOME_GUIDE_IMAGE_BASE,
  WELCOME_GUIDE_FLOOR,
  WELCOME_GUIDE_IMAGE_BASE,
  WELCOME_GUIDE_PATH,
  buildWelcomeGuideMarkdown,
  isDefaultLateSchedule,
  normalizeScheduleCheckin,
  shouldActivateScheduleCheckin,
  shouldAutoOpenWelcomeGuide,
} from "../core/welcome-guide.js";
import { hostManagesPluginUpdates } from "../host/capabilities.js";
import { hasEncryptedSecretStore, hasSecretStorage } from "../host/desktop-adapter.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { SETTINGS_SCHEMA_VERSION } from "../storage/settings-store.js";

const SECRET_KEY_PREFIX = "nautilus-spiral-";

/**
 * Read/write secret values through Obsidian `secretStorage`.
 * There is deliberately no `data.json` fallback: a host without SecretStorage cannot persist a secret,
 * so a token is never written in plaintext next to the plugin data.
 */
export function accessPluginSecret(plugin, id, value) {
  if (!hasSecretStorage(plugin.app)) return "";
  if ((id.startsWith("google-") || id === "ical-urls") && !hasEncryptedSecretStore(plugin.app)) return "";
  const key = `${SECRET_KEY_PREFIX}${id}`;
  const store = plugin.app.secretStorage;
  if (value === undefined) return store.getSecret(key) || "";
  if (value) store.setSecret(key, value);
  else if (typeof store.deleteSecret === "function") store.deleteSecret(key);
  else store.setSecret(key, "");
  return value;
}

/**
 * Move secrets that older builds left in `data.json` into SecretStorage once the host encrypts it at rest.
 * Hosts that cannot encrypt keep their values untouched, so nothing is destroyed before it can be stored safely.
 * @returns {boolean} whether anything moved and the settings need saving
 */
function migrateLegacySecrets(plugin) {
  if (!hasEncryptedSecretStore(plugin.app)) return false;
  const bag = plugin.settings?.secrets;
  if (!bag || typeof bag !== "object" || Array.isArray(bag)) return false;
  const store = plugin.app.secretStorage;
  let moved = false;
  for (const [key, value] of Object.entries(bag)) {
    if (!key.startsWith(SECRET_KEY_PREFIX) || !value) continue;
    if (!store.getSecret(key)) store.setSecret(key, String(value));
    delete bag[key];
    moved = true;
  }
  if (moved && !Object.keys(bag).length) delete plugin.settings.secrets;
  return moved;
}

/**
 * Apply the credential-storage policy on startup: migrate legacy plaintext where the host encrypts secrets,
 * and switch Google Calendar off where a token could only be written to `data.json` in plaintext.
 * @returns {boolean} whether settings changed and need saving
 */
export function applySecretStoragePolicy(plugin) {
  const migrated = migrateLegacySecrets(plugin);
  if (hasEncryptedSecretStore(plugin.app)) return migrated;
  const enabled = ["googleCal", "icalCal"].filter((key) => plugin.settings?.[key]);
  if (!enabled.length) return migrated;
  for (const key of enabled) plugin.settings[key] = false;
  try {
    const message = enabled.includes("googleCal")
      ? "settings.google_calendar_needs_encrypted_storage"
      : "settings.ical_needs_encrypted_storage";
    new OB.Notice(t(message), 10000);
  } catch { /* ignore in test harness */ }
  return true;
}

/**
 * Check whether the onboarding guide should open automatically for this Obsidian installation.
 */
export function shouldAutoOpenGuide(plugin) {
  if (plugin.app?.isDesktopHost) return false;
  return shouldAutoOpenWelcomeGuide(plugin.manifest?.version || WELCOME_GUIDE_FLOOR, plugin.settings?.welcomeGuideVersion);
}

/**
 * Create/refresh the bilingual welcome guide note outside the journal folder and focus it in Live Preview.
 */
export async function openWelcomeGuideNote(plugin, { refresh = false } = {}) {
  if (plugin._unloaded || !plugin.app?.vault?.getAbstractFileByPath) return null;
  if (plugin._openingGuide) return plugin._openingGuide;
  plugin._openingGuide = (async () => {
    const targetPath = WELCOME_GUIDE_PATH;
    const dir = targetPath.includes("/") ? targetPath.slice(0, targetPath.lastIndexOf("/")) : "";
    if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) {
      try { await plugin.app.vault.createFolder(dir); } catch { /* created concurrently */ }
    }
    const currentVersion = plugin.manifest?.version || WELCOME_GUIDE_FLOOR;
    const prevVersion = plugin.settings?.welcomeGuideVersion || "";
    const content = buildWelcomeGuideMarkdown({ zh: isZh(), version: currentVersion });

    let file = plugin.app.vault.getAbstractFileByPath(targetPath);
    if (!isVaultFile(file)) {
      file = await plugin.app.vault.create(targetPath, content);
    } else if (typeof plugin.app.vault.read === "function" && typeof plugin.app.vault.modify === "function") {
      const existing = await plugin.app.vault.read(file).catch(() => "");
      const fm = /^\s*---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(existing);
      if (fm && /^nautilus-spiral-guide\s*:/m.test(fm[1])) {
        if (refresh || prevVersion !== currentVersion) {
          await plugin.app.vault.modify(file, content);
        } else if (existing.includes(LEGACY_WELCOME_GUIDE_IMAGE_BASE)) {
          await plugin.app.vault.modify(file, existing.replaceAll(LEGACY_WELCOME_GUIDE_IMAGE_BASE, WELCOME_GUIDE_IMAGE_BASE));
        }
      }
    }

    if (plugin.settings && plugin.settings.welcomeGuideVersion !== currentVersion) {
      plugin.settings.welcomeGuideVersion = currentVersion;
      if (typeof plugin.saveData === "function") await plugin.saveData(plugin.settings);
    }

    let opened = null;
    plugin.app.workspace?.iterateAllLeaves?.((leaf) => {
      if (!opened && leaf?.view?.file?.path === targetPath) opened = leaf;
    });
    if (opened) {
      if (typeof opened.getViewState === "function" && typeof opened.setViewState === "function") {
        const vs = opened.getViewState();
        await opened.setViewState({ ...vs, state: { ...(vs?.state || {}), mode: "source", source: false } });
      }
      plugin.app.workspace?.revealLeaf?.(opened);
      plugin.app.workspace?.setActiveLeaf?.(opened, { focus: true });
    } else {
      const leaf = plugin.app.workspace?.getLeaf?.("tab") || plugin.app.workspace?.getLeaf?.(false);
      if (leaf?.openFile) {
        await leaf.openFile(file, { active: true, state: { mode: "source", source: false } });
      }
      if (leaf) plugin.app.workspace?.setActiveLeaf?.(leaf, { focus: true });
    }
    return targetPath;
  })();
  try {
    return await plugin._openingGuide;
  } finally {
    plugin._openingGuide = null;
  }
}

/**
 * Check GitHub Releases for newer versions, throttling automatic checks to once every 24h.
 */
export async function checkPluginUpdates(plugin, { manual = false } = {}) {
  if (plugin._unloaded || hostManagesPluginUpdates(plugin.app)) return null;
  if (!manual && !shouldAutoCheckUpdate(plugin.settings)) return null;
  if (plugin._updateCheckPromise) return plugin._updateCheckPromise;

  const run = (async () => {
    const fetchJson = async (url) => {
      if (typeof OB.requestUrl === "function") {
        const res = await OB.requestUrl({
          url,
          headers: { Accept: "application/vnd.github+json", "User-Agent": "nautilus-spiral" },
        });
        return res.json ?? JSON.parse(res.text || "{}");
      }
      const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    };

    try {
      const info = await checkLatestRelease({
        currentVersion: plugin.manifest?.version || "0.0.0",
        fetchJson,
      });
      if (plugin._unloaded) return null;
      plugin._latestReleaseInfo = info;
      plugin.settings.updateCheckLastAt = Date.now();
      plugin.saveData(plugin.settings).catch(() => {});
      if (shouldPromptUpdate(info.latestVersion, info.currentVersion, plugin.settings, { manual })) {
        plugin.promptUpdate(info);
      } else if (manual) {
        new OB.Notice(t("plugin.already_latest_version_tpl", { v0: info.currentVersion || plugin.manifest?.version || "" }), 4000);
      }
      return info;
    } catch (e) {
      if (manual && !plugin._unloaded) {
        new OB.Notice(t("plugin.update_check_failed_tpl", { v0: String(e?.message || e) }), 6000);
      }
      return null;
    }
  })();

  plugin._updateCheckPromise = run;
  try {
    return await run;
  } finally {
    if (plugin._updateCheckPromise === run) plugin._updateCheckPromise = null;
  }
}

/**
 * Show an interactive Obsidian Notice prompting the user to inspect or skip an available release.
 */
export function showUpdatePrompt(plugin, info) {
  if (typeof document === "undefined") return;
  const frag = document.createDocumentFragment();
  const wrap = document.createElement("div");
  wrap.className = "naut-update-notice";
  const msg = document.createElement("div");
  msg.textContent = t("plugin.new_version_available_tpl", {
    v0: info.latestVersion,
    v1: info.currentVersion,
  });
  wrap.appendChild(msg);
  const bar = document.createElement("div");
  bar.className = "naut-update-notice-actions";
  let noticeEl = null;
  const mkBtn = (label, primary, onClick) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    if (primary) btn.className = "mod-cta";
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
      noticeEl?.hide?.();
    };
    bar.appendChild(btn);
  };
  mkBtn(t("plugin.go_update"), true, () => plugin.host.openExternalUrl(info.url));
  if (!plugin.app?.isDesktopHost && typeof plugin.app?.setting?.open === "function" && typeof plugin.app?.setting?.openTabById === "function") {
    mkBtn(t("plugin.community_plugins"), false, () => {
      plugin.app.setting.open();
      plugin.app.setting.openTabById("community-plugins");
    });
  }
  mkBtn(t("plugin.skip_this_version"), false, () => {
    plugin.settings.updateSkippedVersion = info.latestVersion;
    plugin.saveData(plugin.settings).catch(() => {});
  });
  wrap.appendChild(bar);
  frag.appendChild(wrap);
  noticeEl = new OB.Notice(frag, 20000);
}

/**
 * Build a sanitized diagnostic JSON payload with no secrets or private file contents.
 */
export function buildPluginDebugInfo(plugin) {
  return buildSanitizedDebugInfo({
    version: plugin.manifest?.version || "",
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    platform: plugin.host.platform(),
    locale: getLocale(),
    obsidianVersion: OB.apiVersion || "",
    hasAgentDeck: Boolean(plugin.agentDeck?.()),
    capabilities: plugin.host.capabilities,
    config: plugin.store.config,
    stats: {
      pastDayCacheSize: plugin.pastDayCache?.size || 0,
      openViews: plugin.views?.().length || 0,
      hasActivePomodoro: Boolean(plugin.settings?.pomodoro?.active),
    },
  });
}

/**
 * Copy formatted diagnostic JSON to the host clipboard and notify the user.
 */
export async function copyPluginDebugInfo(plugin) {
  const info = typeof plugin.getDebugInfo === "function" ? plugin.getDebugInfo() : buildPluginDebugInfo(plugin);
  const text = JSON.stringify(info, null, 2);
  const ok = await plugin.host.writeClipboard(text);
  new OB.Notice(t(ok ? "settings.debug_info_copied" : "settings.debug_info_copy_failed"));
  return ok;
}

/**
 * Prune expired historical entries across persisted runtime state logs.
 */
export function pruneStoredLogs(plugin) {
  const cfg = plugin.settings;
  for (const [store, days] of [
    [cfg.doneTimes, 45],
    [(cfg.workLog ||= {}), 45],
    [(cfg.pomodoroHistory ||= {}), 45],
    [(cfg.pomodoroInterrupted ||= {}), 45],
    [(cfg.pinnedTasks ||= {}), 45],
    [(cfg.mainLog ||= {}), 90],
  ]) {
    const cutoff = OB.moment().subtract(days, "days");
    for (const k of Object.keys(store)) {
      const d = OB.moment(k, cfg.format, true);
      if (!d.isValid() || d.isBefore(cutoff) || !store[k] || !Object.keys(store[k]).length) delete store[k];
    }
  }
  const reasonCutoff = OB.moment().subtract(180, "days");
  for (const rk of Object.keys((cfg.reviewReasons ||= {}))) {
    const dayPart = rk.split("|")[0] || "";
    const d = OB.moment(dayPart, [cfg.format, "YYYY-MM-DD", "YYYY_MM_DD"], true);
    if (d.isValid() && d.isBefore(reasonCutoff, "day")) delete cfg.reviewReasons[rk];
  }
}

/**
 * Open Obsidian Settings directly on this plugin's Pro tab, falling back to `ProModal` when settings UI is unavailable.
 */
export function openProSettings(plugin, { scope = "review", onChanged = null } = {}) {
  const setting = plugin?.app?.setting;
  const tabId = plugin?.manifest?.id || "nautilus-spiral";
  if (!setting || typeof setting.open !== "function" || typeof setting.openTabById !== "function") {
    plugin?.openProModal?.(scope, onChanged);
    return false;
  }
  const tab = plugin.settingTab;
  const proIdx = tab?.proPageIndex ?? 5;
  const alreadyActive = setting.activeTab === tab && Boolean(tab?.containerEl?.isConnected);
  if (tab) tab.page = proIdx;
  setting.open();
  setting.openTabById(tabId);
  if (alreadyActive) tab.openProPage?.();
  return true;
}

/**
 * Refresh live timers/views when returning from mobile/desktop sleep and flush pending `saveSoon`
 * settings before the WebView or OS suspends the page.
 */
export function registerVisibilityLifecycle(plugin, onWake, {
  doc = typeof document !== "undefined" ? document : null,
  win = typeof window !== "undefined" ? window : null,
} = {}) {
  if (!plugin) return () => {};
  let dirty = false;
  const origSaveSoon = typeof plugin.saveSoon === "function" ? plugin.saveSoon : null;
  if (origSaveSoon) {
    const wrapped = () => {
      dirty = true;
      return origSaveSoon();
    };
    wrapped.cancel = () => origSaveSoon.cancel?.();
    plugin.saveSoon = wrapped;
  }
  const origSaveData = typeof plugin.saveData === "function" ? plugin.saveData.bind(plugin) : null;
  if (origSaveData) {
    plugin.saveData = (data) => {
      dirty = false;
      return origSaveData(data);
    };
  }
  const flushIfDirty = () => {
    if (!dirty || plugin._unloaded) return;
    dirty = false;
    plugin.saveSoon?.cancel?.();
    try {
      Promise.resolve(plugin.saveData?.(plugin.settings)).catch(() => {});
    } catch { /* ignore unload save error */ }
  };
  const onVis = () => {
    if (plugin._unloaded) return;
    if (doc?.visibilityState === "visible") onWake?.();
    else if (doc?.visibilityState === "hidden") flushIfDirty();
  };
  const listen = (target, type, fn) => {
    if (!target || typeof target.addEventListener !== "function") return null;
    if (typeof plugin.registerDomEvent === "function") {
      plugin.registerDomEvent(target, type, fn);
      return null;
    }
    target.addEventListener(type, fn);
    return () => target.removeEventListener?.(type, fn);
  };
  const cleanVis = listen(doc, "visibilitychange", onVis);
  const cleanHide = listen(win, "pagehide", flushIfDirty);
  const cleanup = () => { cleanVis?.(); cleanHide?.(); };
  if (typeof plugin.register === "function") plugin.register(cleanup);
  return cleanup;
}

export function isLeftSpiralLeaf(plugin, leaf) {
  if (!leaf?.view || leaf.view.getViewType?.() !== VIEW_TYPE) return false;
  const leftSplit = plugin?.app?.workspace?.leftSplit;
  return !leftSplit || !leaf.getRoot || leaf.getRoot() === leftSplit;
}

export function recordScheduleCheckinFirstDay(plugin) {
  const cfg = plugin?.settings;
  if (!cfg || plugin._unloaded || typeof plugin.today !== "function") return null;
  const st = normalizeScheduleCheckin(cfg.scheduleCheckin);
  if (st.dismissed || st.firstDay) {
    cfg.scheduleCheckin = st;
    return st;
  }
  if (!isDefaultLateSchedule(cfg)) {
    cfg.scheduleCheckin = { ...st, dismissed: true };
    plugin.saveSoon?.();
    return cfg.scheduleCheckin;
  }
  const todayYmd = plugin.today()?.format?.("YYYY-MM-DD") || "";
  if (!todayYmd) return st;
  cfg.scheduleCheckin = { ...st, firstDay: todayYmd };
  plugin.saveSoon?.();
  return cfg.scheduleCheckin;
}

export function dismissScheduleCheckin(plugin, { save = true, refresh = true } = {}) {
  const cfg = plugin?.settings;
  if (!cfg) return false;
  const st = normalizeScheduleCheckin(cfg.scheduleCheckin);
  if (st.dismissed) return false;
  cfg.scheduleCheckin = { ...st, dismissed: true };
  if (save) plugin.saveSoon?.();
  for (const v of plugin.views?.() || []) {
    v._lastRenderKey = null;
    v._lastPastRenderKey = null;
    if (refresh) v.render?.({ force: true });
  }
  return true;
}

export function handleLeftSpiralPanelVisit(plugin, leaf = null) {
  const cfg = plugin?.settings;
  if (!cfg || plugin._unloaded || plugin._suppressVisitCheckin || typeof plugin.today !== "function") return false;
  const targetLeaf = leaf || plugin.views?.()?.[0]?.leaf || null;
  if (!isLeftSpiralLeaf(plugin, targetLeaf)) return false;
  const st = recordScheduleCheckinFirstDay(plugin);
  if (!st) return false;
  const todayYmd = plugin.today()?.format?.("YYYY-MM-DD") || "";
  if (!shouldActivateScheduleCheckin(cfg, todayYmd)) return false;
  cfg.scheduleCheckin = { ...st, shown: true };
  plugin.saveSoon?.();
  for (const v of plugin.views?.() || []) {
    v._lastRenderKey = null;
    v._lastPastRenderKey = null;
    v.render?.({ force: true });
  }
  return true;
}

export function registerScheduleCheckinLifecycle(plugin) {
  if (!plugin?.app?.workspace?.on || typeof plugin.registerEvent !== "function") return;
  plugin.registerEvent(plugin.app.workspace.on("active-leaf-change", (leaf) => {
    if (!plugin._layoutReady || plugin._unloaded) return;
    if (isLeftSpiralLeaf(plugin, leaf)) handleLeftSpiralPanelVisit(plugin, leaf);
  }));
}
