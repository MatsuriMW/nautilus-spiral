import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { getHooks } from "../core/hooks.js";
import { parseJournal, toDoing, toPaused } from "../core/journal.js";
import { normalize, workKey } from "../core/time.js";
import {
  isAutoKey,
  reconcileObservedTiming,
  reconcileStaleDoingTasks,
  selectDoingOverflowVictims,
} from "../core/timing-rules.js";
import { inJournalDir, splitLines } from "../core/tokens.js";
import { clearHostTimeout, setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { resolveJournalDayKey } from "./journal-service.js";

/**
 * Record an interactive touch timestamp for a human DOING task key.
 */
export function touchDoingKey(plugin, key) {
  const all = (plugin.settings.doingTouch ||= {});
  all[key] = { sig: all[key]?.sig ?? null, at: Date.now() };
}

/**
 * Pause the given tasks back to `PAUSED` while preserving matching line preferences.
 */
export async function pauseTasks(plugin, file, tasks) {
  const keys = tasks.map((tk) => workKey(tk.label));
  const lineByKey = new Map();
  for (const tk of tasks) {
    const k = workKey(tk.label);
    if (k && tk.line != null && !lineByKey.has(k)) lineByKey.set(k, tk.line);
  }
  return plugin.editTasks(file.path, keys, toPaused, { filter: (i) => i.doing, lineByKey });
}

/**
 * Enforce concurrent DOING task limits on today's note and run goal checks on born DOING items.
 */
export async function enforceDoingLimit(plugin, file, content, prev) {
  const cfg = plugin.settings;
  if (!prev || file.path !== plugin.todayFile()?.path) return;
  const lines = splitLines(content);
  const dayKey = resolveJournalDayKey(plugin, file);
  const auto = plugin.autoKeys(dayKey);
  const items = parseJournal(content, cfg);
  const work = (cfg.workLog || {})[dayKey] || {};
  const activePomoKey = cfg.pomodoro?.active?.task?.key || "";
  const { born, victims } = selectDoingOverflowVictims({ items, lines, prev, work, cfg, auto, activePomoKey });
  if (!born.length) return;
  for (const tk of born) plugin.touch(workKey(tk.label));
  if (!victims.length) {
    plugin.goalCheck(file, content);
    return;
  }
  const paused = await plugin.pause(file, victims);
  const { content: postContent } = await plugin.readEffectiveJournal(file, { live: true });
  plugin.goalCheck(file, postContent);
  if (!paused) return;

  const pauseHook = getHooks().autoPauseInterceptor;
  if (pauseHook) {
    const vl = victims.map((tk) => `「${tk.label}」`).join("");
    const handled = await pauseHook(
      plugin,
      `同时在做超过 ${cfg.doingLimit} 件，自动暂停了${vl}：换成暂停别的，还是就这样`,
      `⏸ 同时在做超过 ${cfg.doingLimit} 件`,
      `已暂停最早开始的：${vl}`,
      file,
      victims[0].line,
    );
    if (handled) return;
  }

  plugin.notify(
    t("plugin.more_than_tasks_in_progress_tpl", { v0: cfg.doingLimit }),
    t("plugin.paused_the_earliest_started_tpl", { v0: victims.map((tk) => tk.label).join(t("modals.list_sep")) }),
    file,
    victims[0].line,
    victims.length === 1 ? { [t("plugin.pause_a_different_one")]: () => plugin.openLine(file, victims[0].line) } : {},
  );
}

/**
 * Periodically inspect human DOING tasks on today's journal and pause stale ones past `staleHours`.
 */
export async function checkStaleDoing(plugin) {
  const cfg = plugin.settings;
  const file = plugin.todayFile();
  if (!file) return;
  const text = await plugin.readLiveContent(file);
  const lines = splitLines(text);
  const touch = (cfg.doingTouch ||= {});
  const auto = plugin.autoKeys(resolveJournalDayKey(plugin, file));
  const items = parseJournal(text, cfg);
  const activePomoKey = cfg.pomodoro?.active?.task?.key || "";
  const { stale, changed } = reconcileStaleDoingTasks({ items, lines, touch, cfg, auto, activePomoKey });
  if (changed) plugin.saveSoon();
  if (!stale.length) return;
  const paused = await plugin.pause(file, stale);
  if (!paused) return;
  const keys = stale.map((tk) => workKey(tk.label));

  const pauseHook = getHooks().autoPauseInterceptor;
  if (pauseHook) {
    const sl = stale.map((tk) => `「${tk.label}」`).join("");
    const handled = await pauseHook(
      plugin,
      `${sl}超过 ${cfg.staleHours} 小时没动，自动暂停了：接着做还是搁置`,
      `⏸ 超过 ${cfg.staleHours} 小时没动`,
      `已暂停：${sl}`,
      file,
      stale[0].line,
    );
    if (handled) return;
  }

  plugin.notify(
    t("plugin.untouched_for_over_hours_tpl", { v0: cfg.staleHours }),
    t("plugin.paused_tpl", { v0: stale.map((tk) => tk.label).join(t("modals.list_sep")) }),
    file,
    stale[0].line,
    {
      [t("plugin.still_working_back_to_doing")]: async () => {
        for (const k of keys) plugin.touch(k);
        const nowStr = OB.moment().format("HH:mm");
        await plugin.editTasks(file.path, keys, (line) => toDoing(line, nowStr));
      },
    },
  );
}

/**
 * Batch observed `⏱` clock line updates for a journal file and flush asynchronously.
 */
export function queueClockWriteback(plugin, file, keys, hints = null) {
  plugin._clockKeys = new Set([...(plugin._clockKeys || []), ...keys]);
  if (hints && typeof hints === "object") {
    plugin._clockHints = { ...(plugin._clockHints || {}), ...hints };
  }
  clearHostTimeout(plugin._clockTimer);
  plugin._clockTimer = setHostTimeout(() => plugin.flushClock(file).catch((e) => console.error("[螺旋日程] 写回实际时段失败", e)), 1500);
}

/**
 * Flush queued `⏱` clock writebacks inside the per-file write queue with bounded retries.
 */
export async function flushClockWriteback(plugin, file, tries = 0) {
  const keys = [...(plugin._clockKeys || [])];
  const hints = plugin._clockHints || {};
  if (!keys.length) return;
  plugin._clockKeys = new Set();
  plugin._clockHints = {};
  const wrote = await plugin.journalQueue.enqueue(file, async () => {
    const dayKey = resolveJournalDayKey(plugin, file);
    const work = (plugin.settings.workLog || {})[dayKey] || {};
    const auto = plugin.autoKeys(dayKey);
    const base = await plugin.readJournal(file);
    let text = base;
    for (const k of keys) {
      const segs = isAutoKey(k, auto) ? [] : (work[k] || []).filter((s) => s[1] != null);
      if (segs.length) text = plugin.autoClock(text, k, segs, hints[k] || {});
    }
    return plugin._writeJournalUnlocked(file, base, text);
  }, { tag: "flush-clock" });

  if (!wrote) {
    const pendingKeys = plugin._clockKeys || (plugin._clockKeys = new Set());
    for (const k of keys) pendingKeys.add(k);
    const pendingHints = plugin._clockHints || (plugin._clockHints = {});
    for (const [k, v] of Object.entries(hints)) {
      if (!(k in pendingHints)) pendingHints[k] = v;
    }
    if (tries < 3) plugin._clockTimer = setHostTimeout(() => plugin.flushClock(file, tries + 1).catch(() => {}), 2000);
  }
}

/**
 * Handle vault `create` and `modify` events for journals and referenced mirror source files.
 */
export async function handleJournalFileChange(plugin, f) {
  if (!isVaultFile(f)) return;
  if (!inJournalDir(f.path, plugin.settings.folder, plugin.settings.format)) {
    if (plugin._mirrorSources?.has(f.path)) {
      plugin.pastDayCache?.clear?.();
      const tf = plugin.todayFile();
      if (tf) {
        const { content } = await plugin.readEffectiveJournal(tf, { live: true });
        const prev = plugin.states.get(tf.path);
        plugin.observe(tf, content, true);
        plugin.enforce(tf, content, prev).catch((e) => console.error("[螺旋日程] 规则执行失败", e));
      }
      if (plugin.statusEl) plugin.refreshCapacity();
      plugin.refresh();
    }
    return;
  }
  const { content } = await plugin.readEffectiveJournal(f, { live: false });
  const prev = plugin.states.get(f.path);
  plugin.observe(f, content, true);
  plugin.enforce(f, content, prev).catch((e) => console.error("[螺旋日程] 规则执行失败", e));
  if (plugin.statusEl && f.path === plugin.journalPath(plugin.today())) plugin.refreshCapacity();
  const isContinuationSource = Boolean(plugin._continuationSources?.has(f.path));
  if (isContinuationSource) plugin.pastDayCache?.clear?.();
  if (isContinuationSource || plugin.views().some((v) => v.path() === f.path) || [...(plugin.spiralEmbeds || [])].some((embed) => embed.sourcePath === f.path)) {
    plugin.refresh();
  }
}

/**
 * Reconcile observed task timing, active Pomodoro renames/cancellations, and queued `⏱` writebacks.
 */
export function observeJournalTiming(plugin, file, content, record) {
  const prev = plugin.states.get(file.path);
  const nowM = OB.moment();
  const now = normalize(nowM.hours() * 60 + nowM.minutes(), plugin.settings);
  const dayKey = resolveJournalDayKey(plugin, file);
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const activePomo = plugin.settings.pomodoro?.active;
  const liveView = isToday && activePomo && activePomo.dayKey === dayKey && activePomo.task?.key && typeof plugin.journalView === "function"
    ? plugin.journalView(file)
    : null;
  const liveItems = liveView?.editor ? parseJournal(liveView.editor.getValue(), plugin.settings) : null;
  const res = reconcileObservedTiming({
    content,
    cfg: plugin.settings,
    prev,
    workLog: (plugin.settings.workLog ||= {}),
    doneTimes: (plugin.settings.doneTimes ||= {}),
    dayKey,
    isToday,
    record,
    now,
    nowMs: Date.now(),
    auto: isToday ? plugin.autoKeys(dayKey) : new Set(),
    activePomo,
    liveItems,
    pomoModalTask: plugin._pomoModalTask,
  });
  plugin.states.set(file.path, res.cur);
  if (res.renamedPomo && plugin.settings.pomodoro?.active?.task) {
    plugin.settings.pomodoro.active.task.key = res.renamedPomo[1];
    plugin.settings.pomodoro.active.task.label = res.renamedPomo[1];
  }
  if (res.clearActivePomo && plugin.settings.pomodoro) {
    plugin.settings.pomodoro.active = null;
  }
  if (res.clockKeys.length) plugin.queueClock(file, res.clockKeys, res.clockHints);
  if (res.changed) plugin.saveSoon();
}
