import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { buildAiPlannerSkillMarkdown, formatAiPlanningPrompt, summarizePlanningHistory } from "../core/ai-planner.js";
import { PRO_SCOPES } from "../core/license.js";
import { capacity, schedule } from "../core/schedule.js";
import { splitLines } from "../core/tokens.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import {
  loadCalendarForDate,
  mergeCalendarItems,
  useGoogleCalendar,
  useIcalCalendar,
  useMacCalendar,
} from "./calendar-service.js";
import { evaluateJournalDay } from "./journal-service.js";
import { requireProFeature } from "./license-service.js";
import { loadOverviewHistory, loadOverviewMeta } from "./overview-service.js";
import { computeEstimatedVsActualReview } from "./review-runner.js";

/**
 * Build a structured read-only planning context + self-contained prompt for today (`offset = 0`)
 * or a target offset day, hydrating external calendar events even when no daily note exists yet.
 */
export async function buildAiPlanningContextForDay(plugin, { offset = 0 } = {}) {
  plugin.checkProScope?.("ai-planner");
  const targetDate = plugin.today().clone().add(offset, "days").startOf("day");
  const dateStr = targetDate.format("YYYY-MM-DD");
  const hasCal = (typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin))
    || (typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin))
    || (typeof plugin.useIcalCal === "function" ? plugin.useIcalCal() : useIcalCalendar(plugin));
  if (hasCal && plugin.cal?.cache && !plugin.cal.cache.get(dateStr)) {
    try { await loadCalendarForDate(plugin, targetDate.clone(), dateStr); } catch { /* calendar optional */ }
  }

  const targetPath = plugin.journalPath(targetDate);
  const targetFile = plugin.app?.vault?.getAbstractFileByPath?.(targetPath) || null;
  const day = await evaluateJournalDay(plugin, {
    date: targetDate,
    file: isVaultFile(targetFile) ? targetFile : null,
    dayRel: offset,
    live: true,
    includeMirrors: true,
    includeCapacity: true,
  });

  let dayItems = day.items || [];
  let C = day.C;
  if (!day.file && hasCal) {
    dayItems = [...dayItems];
    mergeCalendarItems(plugin, dayItems, targetDate);
    if (dayItems.length) {
      const plan = schedule(dayItems, plugin.settings, day.now, offset, day.bounds);
      C = capacity(dayItems, plan, plugin.settings, day.now, offset, day.bounds);
    }
  }

  const reviewDays = Math.max(14, Math.min(45, Number(plugin.settings?.reviewDays) || 30));
  const reviewSummary = await computeEstimatedVsActualReview(plugin, reviewDays).catch(() => null);

  let history = null;
  try {
    const [ov, meta] = await Promise.all([
      loadOverviewHistory(plugin, { totalDays: 30, initialDays: 30 }),
      loadOverviewMeta(plugin),
    ]);
    if (ov?.model?.days) {
      history = summarizePlanningHistory(ov.model.days, plugin.settings, meta, { targetDateStr: dateStr });
    }
  } catch {
    history = null;
  }

  const deckProjects = (plugin.agentDeckBridge?.getProjectRegistry?.()?.projects || []).filter((p) => !p.hidden);
  const targetLabel = day.date.format(t("plugin.ddd_mmm_d_yyyy"));
  const prompt = formatAiPlanningPrompt({
    targetDateStr: dateStr,
    targetLabel,
    isToday: offset === 0,
    nowMin: offset === 0 ? day.now : null,
    S: day.S,
    E: day.E,
    cfg: plugin.settings,
    dayItems,
    C,
    autoKeys: typeof plugin.autoKeys === "function" ? plugin.autoKeys(day.dayKey) : null,
    history,
    reviewSummary,
    deckProjects,
  });

  let timezone = "";
  try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { timezone = ""; }

  return {
    generatedAt: new Date().toISOString(),
    timezone,
    targetDate: dateStr,
    targetLabel,
    isToday: offset === 0,
    now: offset === 0 ? day.now : null,
    window: { start: day.S, end: day.E },
    capacity: C,
    hasNote: Boolean(day.file),
    coverage: {
      windowDays: history?.windowDays || 0,
      recordedDays: history?.recordedDays || 0,
      humanTimedDays: history?.humanTimedDays || 0,
    },
    history,
    reviewSummary,
    prompt,
  };
}

async function enforceAiPlannerProAccess(plugin) {
  const { allowed } = await requireProFeature(plugin, PRO_SCOPES.AI_PLANNER, {
    notify: (key, ms) => new OB.Notice(t(key), ms),
  });
  return allowed;
}

/**
 * Generate and copy the AI daily planning prompt for today (`offset = 0`) or another day.
 */
export async function copyAiPlanningPrompt(plugin, { offset = 0 } = {}) {
  if (!(await enforceAiPlannerProAccess(plugin))) return null;
  try {
    const { prompt } = await buildAiPlanningContextForDay(plugin, { offset });
    if (!(await plugin.host.writeClipboard(prompt))) throw new Error("clipboard unavailable");
    new OB.Notice(t(offset === 1 ? "reviewView.copied_ai_plan_tomorrow" : "reviewView.copied_ai_plan_today"), 5000);
    return prompt;
  } catch (e) {
    console.error("[nautilus-spiral] copy AI planning prompt failed", e);
    return null;
  }
}

/**
 * Copy the canonical `nautilus-spiral-planner` local agent `SKILL.md` to the clipboard.
 */
export async function copyAiPlannerSkill(plugin) {
  try {
    const skill = buildAiPlannerSkillMarkdown();
    if (!(await plugin.host.writeClipboard(skill))) throw new Error("clipboard unavailable");
    new OB.Notice(t("reviewView.copied_ai_skill"), 4000);
    return skill;
  } catch (e) {
    console.error("[nautilus-spiral] copy AI planner skill failed", e);
    return null;
  }
}

/**
 * Delegate today's daily planning prompt directly to the primary Agent Deck agent (or fall back to clipboard).
 */
export async function delegateAiPlanningPrompt(plugin, { offset = 0 } = {}) {
  const deck = plugin.agentDeck?.();
  if (!deck || typeof deck.delegateDrop !== "function") {
    return copyAiPlanningPrompt(plugin, { offset });
  }
  if (!(await enforceAiPlannerProAccess(plugin))) return null;
  const { prompt, targetDate: dateStr } = await buildAiPlanningContextForDay(plugin, { offset });
  const file = typeof plugin.ensureTodayFile === "function"
    ? await plugin.ensureTodayFile({ manualTrigger: true, missingNoticeKey: "reviewView.today_s_daily_note_does" })
    : (() => {
      const p = plugin.journalPath(plugin.today());
      const f = plugin.app?.vault?.getAbstractFileByPath?.(p);
      return isVaultFile(f) ? f : null;
    })();
  if (!isVaultFile(file)) return null;
  const titleLine = `- TODO 📋 ${t("reviewView.ai_plan_task_tpl", { v0: dateStr })}`;
  let taskLine = 0;
  await plugin.editFile(file, (lines) => {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (lines.length) lines.push("");
    taskLine = lines.length;
    lines.push(titleLine);
    for (const pl of splitLines(prompt)) {
      lines.push(pl.trim() ? `\t- ${pl.trim()}` : "\t");
    }
    return 1;
  });
  await plugin.openLine(file, taskLine);
  await deck.delegateDrop(deck.defaultTarget(), { path: file.path, line: taskLine, lineText: titleLine }, null, { newSession: true });
  return prompt;
}

/**
 * Open a compact menu offering today/tomorrow planning prompts, Agent Deck handoff, and local Skill copy.
 */
export function openAiPlanMenu(plugin, event) {
  const menu = new OB.Menu();
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_today")).onClick(() => copyAiPlanningPrompt(plugin, { offset: 0 })));
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_tomorrow")).onClick(() => copyAiPlanningPrompt(plugin, { offset: 1 })));
  if (typeof plugin.agentDeck?.()?.delegateDrop === "function") {
    menu.addSeparator();
    menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_delegate")).onClick(() => delegateAiPlanningPrompt(plugin, { offset: 0 })));
  }
  menu.addSeparator();
  menu.addItem((mi) => mi.setTitle(t("reviewView.ai_plan_menu_skill")).onClick(() => copyAiPlannerSkill(plugin)));
  menu.showAtMouseEvent(event);
}
