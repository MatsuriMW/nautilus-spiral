import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import {
  SPIRAL_DEFAULT_JOURNAL_POLICY,
  isSameJournalPolicy,
  normalizeSpiralJournalPolicy,
} from "../core/constants.js";
import { getHooks } from "../core/hooks.js";
import { detectJournal } from "../core/journal.js";
import { fmtDate, journalDayCutoff } from "../core/time.js";
import { joinFolder, trimSlash } from "../core/tokens.js";
import {
  detectObsidianDailyTemplatePath,
  expandSpiralTemplateVars,
  resolveSpiralTemplateFile,
} from "../core/welcome-guide.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { openStandaloneJournalSetupModal } from "../ui/modals/journal-setup-modal.js";

export function getTodayMoment(plugin) {
  const m = OB.moment();
  const cutoff = journalDayCutoff(plugin.settings);
  if (m.hours() * 60 + m.minutes() < cutoff * 60) m.subtract(1, "day");
  return m.startOf("day");
}

export function getJournalPath(plugin, m) {
  return joinFolder(plugin.settings.folder, `${m.format(plugin.settings.format)}.md`);
}

export function getJournalKey(plugin, file) {
  const folder = trimSlash(plugin.settings.folder);
  const p = trimSlash(file?.path);
  if (!/\.md$/i.test(p)) return "";
  const prefix = folder ? folder + "/" : "";
  if (prefix && !p.startsWith(prefix)) return "";
  return p.slice(prefix.length, -3);
}

export function detectAndSyncJournalConfig(plugin) {
  const cfg = plugin.settings;
  if (cfg.journalAuto === false) return { folder: cfg.folder, format: cfg.format, from: t("journal.set_manually") };
  const det = detectJournal(plugin.app, cfg);
  if (det.folder !== cfg.folder || det.format !== cfg.format) {
    cfg.folder = det.folder;
    cfg.format = det.format;
    plugin.saveSoon();
  }
  return det;
}

export function getJournalSeed(plugin, d) {
  return getHooks().journalSeedProvider?.(d) ?? `---\ndate: ${d.format("YYYY-MM-DD")}\n---\n`;
}

export function getOwnSpiralJournalPolicy(plugin) {
  return normalizeSpiralJournalPolicy(plugin.settings.journalPolicy, {
    legacyAutoCreate: plugin.settings.autoCreateJournal !== false,
  });
}

export function getEffectiveJournalPolicy(plugin) {
  const own = getOwnSpiralJournalPolicy(plugin);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  const peerRaw = typeof deck?.getOwnJournalPolicy === "function" ? deck.getOwnJournalPolicy() : null;
  if (!peerRaw) return own;
  const peer = normalizeSpiralJournalPolicy(peerRaw);
  const peerWins = (peer.configured && !own.configured)
    || (peer.updatedAt > own.updatedAt && (peer.configured || !own.configured));
  if (peerWins && !isSameJournalPolicy(own, peer)) {
    plugin.settings.journalPolicy = { ...peer };
    delete plugin.settings.autoCreateJournal;
    if (plugin.saveSoon) plugin.saveSoon();
    else plugin.saveData?.(plugin.settings)?.catch?.(() => {});
    return peer;
  }
  return peerWins ? peer : own;
}

export async function applySharedSpiralJournalPolicy(plugin, policy, { from = "" } = {}) {
  if (from === "nautilus-spiral" || !policy) return;
  const incoming = normalizeSpiralJournalPolicy(policy);
  const own = getOwnSpiralJournalPolicy(plugin);
  if (own.configured && incoming.updatedAt > 0 && own.updatedAt > incoming.updatedAt) return;
  if (isSameJournalPolicy(own, incoming)) return;
  plugin.settings.journalPolicy = { ...incoming };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  if (plugin.app.setting?.activeTab === plugin.settingTab && plugin.settingTab?.containerEl?.isConnected) {
    plugin.settingTab.display();
  }
}

export async function updateSpiralJournalPolicy(plugin, patch = {}) {
  const cur = getEffectiveJournalPolicy(plugin);
  const next = normalizeSpiralJournalPolicy({
    ...SPIRAL_DEFAULT_JOURNAL_POLICY,
    ...cur,
    ...patch,
    configured: patch.configured ?? true,
    updatedAt: Number(patch.updatedAt) || Date.now(),
  });
  plugin.settings.journalPolicy = { ...next };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  try { await deck?.applySharedJournalPolicy?.(next, { from: "nautilus-spiral" }); } catch { /* ignore */ }
  try { plugin.app?.workspace?.trigger?.("shared:journal-policy-changed", { from: "nautilus-spiral", policy: next }); } catch { /* ignore */ }
  return next;
}

export async function promptSpiralJournalPolicyIfNeeded(plugin, { day = "", targetPath = "", manualTrigger = false } = {}) {
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.configured && !manualTrigger) return { saved: true, policy };
  const todayM = plugin.today();
  const dayStr = day || fmtDate(todayM, "YYYY-MM-DD");
  const pathStr = targetPath || plugin.journalPath(todayM);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  if (typeof deck?.promptJournalPolicyIfNeeded === "function") {
    return deck.promptJournalPolicyIfNeeded({
      day: dayStr,
      targetPath: pathStr,
      caller: "nautilus-spiral",
      manualTrigger,
    });
  }
  return openStandaloneJournalSetupModal(plugin, {
    day: dayStr,
    targetPath: pathStr,
    manualTrigger,
  });
}

export async function buildJournalInitialContent(plugin, d, path = "") {
  const app = plugin.app;
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.templateSource === "none") return getJournalSeed(plugin, d);
  const cleanPath = String(path || plugin.journalPath(d) || "");
  const keepAiAnchor = !!(typeof plugin.agentDeck === "function" && plugin.agentDeck());
  if (policy.templateSource === "custom") {
    return expandSpiralTemplateVars(policy.templateText || "", app, d, cleanPath, keepAiAnchor);
  }
  const tplPath = policy.templateSource === "file"
    ? policy.templatePath
    : detectObsidianDailyTemplatePath(app);
  if (tplPath) {
    const tplFile = resolveSpiralTemplateFile(app, tplPath);
    if (tplFile) {
      try {
        const raw = await app.vault.read(tplFile);
        return expandSpiralTemplateVars(raw, app, d, cleanPath, keepAiAnchor);
      } catch { /* fallback to default seed */ }
    }
  }
  return getJournalSeed(plugin, d);
}

/**
 * Shared today-note lookup, policy prompt, folder creation, and idempotent creation flow
 * used by startup (`ensureToday`), manual command/button (`openToday`), and Review View exports.
 */
export async function ensureOrCreateTodayJournal(plugin, {
  manualTrigger = false,
  missingNoticeKey = "",
  requireView = false,
  guardReentry = false,
} = {}) {
  if (requireView && !plugin.views().length) return null;
  if (guardReentry && plugin._ensuringToday) return null;
  const d = plugin.today();
  const path = plugin.journalPath(d);
  let file = plugin.app.vault.getAbstractFileByPath(path);
  if (isVaultFile(file)) return file;
  if (guardReentry) plugin._ensuringToday = true;
  try {
    let policy = getEffectiveJournalPolicy(plugin);
    if (!policy.configured) {
      const res = await promptSpiralJournalPolicyIfNeeded(plugin, {
        day: fmtDate(d, "YYYY-MM-DD"),
        targetPath: path,
        manualTrigger,
      });
      file = plugin.app.vault.getAbstractFileByPath(path);
      policy = res?.policy || getEffectiveJournalPolicy(plugin);
    }
    if (!isVaultFile(file)) {
      if (!policy.configured || policy.mode !== "auto") {
        if (missingNoticeKey) new OB.Notice(t(missingNoticeKey));
        return null;
      }
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) await plugin.app.vault.createFolder(dir);
      file = plugin.app.vault.getAbstractFileByPath(path);
      if (!isVaultFile(file)) file = await plugin.app.vault.create(path, await buildJournalInitialContent(plugin, d, path));
    }
    return isVaultFile(file) ? file : null;
  } finally {
    if (guardReentry) plugin._ensuringToday = false;
  }
}

export async function ensureTodayJournal(plugin) {
  try {
    await ensureOrCreateTodayJournal(plugin, {
      manualTrigger: false,
      requireView: true,
      guardReentry: true,
    });
  } catch (e) { console.error("[螺旋日程] 新建今天的日记失败", e); }
}

export async function openTodayJournal(plugin, reuse = false) {
  const file = await ensureOrCreateTodayJournal(plugin, {
    manualTrigger: !reuse,
    missingNoticeKey: reuse ? "" : "plugin.today_s_daily_note_does",
  });
  if (!isVaultFile(file)) return;
  const path = file.path;
  let open = null;
  if (reuse) plugin.app.workspace.iterateRootLeaves((l) => { if (!open && l.view?.file?.path === path) open = l; });
  const cur = plugin.app.workspace.getMostRecentLeaf(plugin.app.workspace.rootSplit);
  const target = open || (cur && !cur.getViewState().pinned ? cur : plugin.app.workspace.getLeaf("tab"));
  if (target.view?.file?.path !== path) await target.openFile(file);
  plugin.app.workspace.setActiveLeaf(target, { focus: true });
}
