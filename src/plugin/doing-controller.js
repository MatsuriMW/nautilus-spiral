import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { parseJournal, subtree, toPaused } from "../core/journal.js";
import { normPath } from "../core/path-utils.js";
import { isOwnDoingTask } from "../core/task-semantics.js";
import { clock, normalize, pad, workKey } from "../core/time.js";
import {
  extractLinkedNoteTargets,
  findBornHumanDoingTasks,
  isAiSubtreeTask,
  isAutoKey,
  isAutoTask,
  reconcileObservedTiming,
  reconcileStaleDoingTasks,
} from "../core/timing-rules.js";
import { inJournalDir, splitLines } from "../core/tokens.js";
import { clearHostTimeout, setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { resolveJournalDayKey } from "./journal-service.js";

const PAUSE_OVERRIDE_TTL_MS = 30_000;

function formatAlertClock(ms) {
  const d = new Date(Number(ms) || Date.now());
  return Number.isFinite(d.getTime()) ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : clock(0);
}

function formatIdleSpan(idleMinutes) {
  const total = Math.max(1, Math.round(Number(idleMinutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

function staleAlertsMap(plugin) {
  if (!(plugin._staleDoingAlerts instanceof Map)) plugin._staleDoingAlerts = new Map();
  return plugin._staleDoingAlerts;
}

function pauseOverridesMap(plugin) {
  if (!(plugin._pauseStopOverrides instanceof Map)) plugin._pauseStopOverrides = new Map();
  return plugin._pauseStopOverrides;
}

function staleAlertsSig(map) {
  if (!map || !map.size) return "";
  return [...map.values()]
    .sort((a, b) => (a.line ?? 0) - (b.line ?? 0))
    .map((a) => `${a.key}:${a.reason}:${a.lastActiveAt}:${a.idleMinutes}`)
    .join("|");
}

function rebuildDoingLinkIndex(plugin, items, lines, auto = new Set()) {
  const index = new Map();
  const ai = isAiSubtreeTask(lines, items, auto);
  for (const tk of items) {
    if (!isOwnDoingTask(tk) || isAutoTask(tk, auto) || ai(tk)) continue;
    const k = workKey(tk.label);
    const targets = extractLinkedNoteTargets(subtree(lines, tk.line));
    for (const target of targets) {
      let keys = index.get(target);
      if (!keys) {
        keys = new Set();
        index.set(target, keys);
      }
      keys.add(k);
    }
  }
  plugin._doingLinkTargets = index;
}

function buildActiveStopOverrides(plugin, nowMs = Date.now()) {
  const map = pauseOverridesMap(plugin);
  if (!map.size) return null;
  const active = new Map();
  for (const [k, entry] of map) {
    if (!entry || entry.expiresAt <= nowMs || !Number.isFinite(entry.stopMin)) {
      map.delete(k);
      continue;
    }
    active.set(k, entry.stopMin);
  }
  return active.size ? active : null;
}

/**
 * Record an interactive touch timestamp for a human DOING task key.
 */
export function touchDoingKey(plugin, key) {
  const all = (plugin.settings.doingTouch ||= {});
  all[key] = { sig: all[key]?.sig ?? null, at: Date.now() };
}

/**
 * Return active stale-DOING confirmation alerts sorted by journal line order.
 */
export function getStaleDoingAlerts(plugin) {
  return [...staleAlertsMap(plugin).values()].sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
}

/**
 * Dismiss a stale-DOING alert and mark the task as still actively worked on.
 */
export function keepStaleDoing(plugin, key) {
  touchDoingKey(plugin, key);
  const removed = staleAlertsMap(plugin).delete(key);
  plugin.saveSoon?.();
  if (removed) plugin.refresh?.();
}

/**
 * Pause a flagged stale-DOING task, optionally rolling back its end timestamp to `lastActiveAt`.
 */
export async function pauseStaleDoing(plugin, key, { mode = "rollback" } = {}) {
  const alerts = staleAlertsMap(plugin);
  const alert = alerts.get(key) || null;
  const file = plugin.todayFile?.();
  if (!file) {
    alerts.delete(key);
    plugin.refresh?.();
    return false;
  }
  const text = await plugin.readLiveContent(file);
  const items = parseJournal(text, plugin.settings);
  const task = items.find((tk) => isOwnDoingTask(tk) && workKey(tk.label) === key)
    || (alert ? { label: alert.label, line: alert.line, doing: true } : null);
  if (!task) {
    alerts.delete(key);
    plugin.refresh?.();
    return false;
  }
  const overrides = pauseOverridesMap(plugin);
  if (mode === "rollback" && alert?.lastActiveAt != null) {
    const m = OB.moment(alert.lastActiveAt);
    if (typeof m?.hours === "function" && typeof m?.minutes === "function") {
      const stopMin = normalize(m.hours() * 60 + m.minutes(), plugin.settings);
      overrides.set(key, { stopMin, expiresAt: Date.now() + PAUSE_OVERRIDE_TTL_MS });
    }
  } else {
    overrides.delete(key);
  }
  const paused = await plugin.pause(file, [task]);
  alerts.delete(key);
  if (!paused) {
    overrides.delete(key);
    plugin.refresh?.();
    return false;
  }
  plugin.saveSoon?.();
  plugin.refresh?.();
  return true;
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
 * Touch newly started human DOING tasks and run mainline goal checks without force-pausing overflow items.
 */
export async function enforceDoingRules(plugin, file, content, prev) {
  const cfg = plugin.settings;
  if (!prev || file.path !== plugin.todayFile()?.path) return;
  const dayKey = resolveJournalDayKey(plugin, file);
  const auto = plugin.autoKeys(dayKey);
  const items = parseJournal(content, cfg);
  const born = findBornHumanDoingTasks({ items, prev, auto });
  if (!born.length) return;
  const alerts = staleAlertsMap(plugin);
  let alertRemoved = false;
  for (const tk of born) {
    const k = workKey(tk.label);
    plugin.touch(k);
    if (alerts.delete(k)) alertRemoved = true;
  }
  plugin.goalCheck(file, content);
  if (alertRemoved) plugin.refresh?.();
}

/**
 * Periodically inspect human DOING tasks on today's journal and surface ask-before-pause alerts
 * with sleep-gap detection and rollback-to-last-active settlement (never silently mutating the note).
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
  const nowMs = Date.now();
  const lastTickMs = Number(plugin._lastStaleTickMs) || 0;
  const { candidates, changed } = reconcileStaleDoingTasks({ items, lines, touch, cfg, auto, activePomoKey, nowMs, lastTickMs });
  plugin._lastStaleTickMs = nowMs;
  rebuildDoingLinkIndex(plugin, items, lines, auto);
  if (changed) plugin.saveSoon();

  const alerts = staleAlertsMap(plugin);
  const prevSig = staleAlertsSig(alerts);
  const activeKeys = new Set(candidates.map((c) => c.key));
  const ai = isAiSubtreeTask(lines, items, auto);
  const staleHoursOn = Number(cfg?.staleHours) > 0;
  const liveEligibleByKey = new Map();
  if (staleHoursOn) {
    for (const tk of items) {
      if (!isOwnDoingTask(tk) || isAutoTask(tk, auto) || ai(tk)) continue;
      const k = workKey(tk.label);
      if (activePomoKey && k === activePomoKey) continue;
      if (!liveEligibleByKey.has(k)) liveEligibleByKey.set(k, tk);
    }
  }
  for (const [k, prevAlert] of [...alerts.entries()]) {
    if (activeKeys.has(k)) continue;
    const liveTask = prevAlert?.reason === "sleep" && staleHoursOn ? liveEligibleByKey.get(k) : null;
    const touchAt = Number(touch[k]?.at) || 0;
    if (liveTask && touchAt <= prevAlert.lastActiveAt) {
      alerts.set(k, {
        ...prevAlert,
        label: liveTask.label,
        line: liveTask.line,
        filePath: file.path,
        idleMinutes: Math.max(1, Math.round((nowMs - prevAlert.lastActiveAt) / 60e3)),
      });
      continue;
    }
    alerts.delete(k);
  }
  const newlyAdded = [];
  for (const c of candidates) {
    const prevAlert = alerts.get(c.key);
    const nextAlert = {
      key: c.key,
      label: c.task.label,
      line: c.task.line,
      filePath: file.path,
      lastActiveAt: c.lastActiveAt,
      idleMinutes: c.idleMinutes,
      reason: c.reason,
      notifiedAt: prevAlert?.notifiedAt || 0,
    };
    alerts.set(c.key, nextAlert);
    if (!prevAlert) newlyAdded.push(nextAlert);
  }
  const nextSig = staleAlertsSig(alerts);
  if (nextSig !== prevSig) plugin.refresh?.();

  for (const alert of newlyAdded) {
    alert.notifiedAt = nowMs;
    const atLabel = formatAlertClock(alert.lastActiveAt);
    const body = alert.reason === "sleep"
      ? t("plugin.stale_guard_sleep_tpl", { v0: alert.label, v1: atLabel })
      : t("plugin.stale_guard_idle_tpl", { v0: alert.label, v1: formatIdleSpan(alert.idleMinutes), v2: atLabel });
    plugin.notify(
      t("plugin.stale_guard_title"),
      body,
      file,
      alert.line,
      {
        [t("plugin.stale_guard_keep")]: () => keepStaleDoing(plugin, alert.key),
        [t("plugin.stale_guard_pause_at_tpl", { v0: atLabel })]: () => pauseStaleDoing(plugin, alert.key, { mode: "rollback" }),
      },
    );
  }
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
 * Handle vault `create` and `modify` events for journals, referenced mirror source files, and notes linked from active DOING tasks.
 */
export async function handleJournalFileChange(plugin, f) {
  if (!isVaultFile(f)) return;
  if (!inJournalDir(f.path, plugin.settings.folder, plugin.settings.format)) {
    const linkIndex = plugin._doingLinkTargets;
    const isMarkdownFile = f.extension ? String(f.extension).toLowerCase() === "md" : /\.md$/i.test(String(f.path || ""));
    if (isMarkdownFile && linkIndex && linkIndex.size > 0) {
      const normNoExt = normPath(f.path).replace(/\.md$/i, "").toLowerCase();
      const baseLower = String(f.basename || "").toLowerCase();
      const matched = new Set([
        ...(linkIndex.get(normNoExt) || []),
        ...(baseLower ? (linkIndex.get(baseLower) || []) : []),
      ]);
      if (matched.size > 0) {
        const alerts = staleAlertsMap(plugin);
        let dismissed = false;
        for (const k of matched) {
          touchDoingKey(plugin, k);
          if (alerts.delete(k)) dismissed = true;
        }
        plugin.saveSoon?.();
        if (dismissed) plugin.refresh?.();
      }
    }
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
 * Reconcile observed task timing, active Pomodoro renames/cancellations, stale-alert cleanup, and queued `⏱` writebacks.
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
  const auto = isToday ? plugin.autoKeys(dayKey) : new Set();
  const stopOverrides = isToday ? buildActiveStopOverrides(plugin) : null;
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
    auto,
    activePomo,
    liveItems,
    pomoModalTask: plugin._pomoModalTask,
    stopOverrides,
  });
  plugin.states.set(file.path, res.cur);
  if (isToday) {
    const items = parseJournal(content, plugin.settings);
    rebuildDoingLinkIndex(plugin, items, splitLines(content), auto);
    if (stopOverrides) {
      const overrides = pauseOverridesMap(plugin);
      for (const [label, c] of res.cur) {
        const k = workKey(label);
        if (!c.doing && overrides.has(k)) overrides.delete(k);
      }
    }
    const alerts = staleAlertsMap(plugin);
    if (alerts.size) {
      const activeDoingKeys = new Set([...res.cur].filter(([, c]) => c.doing).map(([l]) => workKey(l)));
      for (const k of [...alerts.keys()]) {
        if (!activeDoingKeys.has(k)) alerts.delete(k);
      }
    }
  }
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
