import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { canonKw, kwLine, parseJournal, toKeyword } from "../core/journal.js";
import { pomoMinutes, pomoTimeRange } from "../core/pomodoro.js";
import { isAutoKey, isAutoTask, resolveTaskOwner } from "../core/task-semantics.js";
import { dur, normalize, unionSegs, workKey } from "../core/time.js";
import { findBlockIdLine, splitLines } from "../core/tokens.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { PomodoroDoneModal } from "../ui/modals/pomodoro-done-modal.js";

export function ensurePomodoroState(plugin) {
  const cfg = plugin.settings;
  if (!cfg.pomodoro || typeof cfg.pomodoro !== "object") cfg.pomodoro = { preset: "25", customMinutes: 45, active: null };
  if (!["15", "25", "custom"].includes(cfg.pomodoro.preset)) cfg.pomodoro.preset = "25";
  const cm = Number(cfg.pomodoro.customMinutes);
  cfg.pomodoro.customMinutes = Number.isFinite(cm) ? Math.min(240, Math.max(1, Math.round(cm))) : 45;
  if (!cfg.pomodoroHistory || typeof cfg.pomodoroHistory !== "object") cfg.pomodoroHistory = {};
  return cfg.pomodoro;
}

export async function setPomodoroPresetState(plugin, preset) {
  const p = ensurePomodoroState(plugin);
  p.preset = ["15", "25", "custom"].includes(preset) ? preset : "25";
  await plugin.saveData(plugin.settings);
  plugin.refresh();
}

export async function setPomodoroCustomMinutes(plugin, val) {
  const p = ensurePomodoroState(plugin);
  p.customMinutes = Math.min(240, Math.max(1, Math.round(Number(val) || p.customMinutes || 45)));
  await plugin.saveData(plugin.settings);
}

export async function findActiveDoingTaskRef(plugin, dayKey) {
  if (!plugin.app?.vault || typeof plugin.journalPath !== "function") return null;
  const file = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(plugin.today()));
  if (!isVaultFile(file)) return null;
  const content = await plugin.readLiveContent(file);
  const auto = plugin.autoKeys(dayKey);
  const work = (plugin.settings.workLog || {})[dayKey] || {};
  const seen = new Set(), candidates = [];
  for (const item of parseJournal(content, plugin.settings)) {
    if (item.kind !== "task" || item.state !== "open" || !item.doing || item.substep || isAutoTask(item, auto)) continue;
    const { label, key } = resolveTaskOwner(item);
    if (!key || seen.has(key) || isAutoKey(key, auto)) continue;
    seen.add(key);
    const openStart = ((work[key] || []).find((s) => s[1] == null) || [])[0];
    candidates.push({ path: file.path, key, label, openStart: openStart ?? -1 });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.openStart - a.openStart);
  const { path, key, label } = candidates[0];
  return { path, key, label };
}

export async function recordPomodoroWorkSpan(plugin, active, endMs) {
  if (!active?.task?.key || !Number.isFinite(active.start) || !Number.isFinite(endMs)) return false;
  if (endMs - active.start < 60e3) return false;
  if (active.task.auto || isAutoKey(active.task.key, plugin.autoKeys(active.dayKey))) return false;
  const r = pomoTimeRange({ start: active.start, end: endMs }, plugin.settings);
  if (!r) return false;
  const segStart = Math.round(r[0]);
  const segEnd = Math.max(segStart + 1, Math.round(r[1]));
  const log = (plugin.settings.workLog ||= {});
  const work = (log[active.dayKey] ||= {});
  const segs = (work[active.task.key] ||= []);
  const open = segs.find((s) => s[1] == null);
  if (open) open[1] = Math.max(open[0] + 1, segEnd);
  else segs.push([segStart, segEnd]);
  const closed = unionSegs(segs.filter((s) => s[1] != null));
  work[active.task.key] = closed;
  if (closed.length && active.task.path && plugin.app?.vault) {
    const file = plugin.app.vault.getAbstractFileByPath(active.task.path);
    if (isVaultFile(file)) {
      await plugin.editFile(file, (lines) => {
        const base = lines.join("\n");
        const next = plugin.autoClock(base, active.task.key, closed, { force: true });
        if (next === base) return 0;
        lines.splice(0, lines.length, ...splitLines(next));
        return 1;
      });
    }
  }
  return true;
}

export async function startPomodoroSession(plugin, minutes = null, taskSpec = null) {
  const p = ensurePomodoroState(plugin);
  const mins = minutes != null ? Math.min(240, Math.max(1, Math.round(Number(minutes) || 25))) : pomoMinutes(p);
  const dayKey = plugin.today().format(plugin.settings.format);
  let nextKey = null;
  if (taskSpec?.ref) nextKey = taskSpec.ref.key;
  else if (taskSpec?.file && taskSpec?.item) nextKey = resolveTaskOwner(taskSpec.item).key;
  if (p.active) {
    const prevActive = p.active;
    await stopPomodoroSession(plugin, false, { ask: false, silent: true });
    if (prevActive.task?.key && prevActive.task.key !== nextKey) {
      const paused = await plugin.pausePomodoroTask(prevActive.task);
      if (!paused) plugin.refresh();
    }
  }
  let taskRef = null;
  let switchedDoing = false;
  let standaloneFallbackLabel = "";
  if (taskSpec?.ref) {
    taskRef = { ...taskSpec.ref };
  } else if (taskSpec?.file && taskSpec?.item) {
    const { file, item } = taskSpec;
    const owner = resolveTaskOwner(item);
    const mirror = item?.mirror?.path && item?.mirror?.blockId && item?.inheritedFrom == null ? item.mirror : null;
    const isAuto = Boolean(item.auto || isAutoTask(item, plugin.autoKeys(dayKey)));
    if (mirror) {
      const srcFile = plugin.app?.vault?.getAbstractFileByPath?.(mirror.path);
      if (!isVaultFile(srcFile)) {
        if (item.continuationSid) standaloneFallbackLabel = owner.label;
      } else {
        taskRef = {
          path: srcFile.path,
          key: owner.key,
          label: owner.label,
          blockId: mirror.blockId,
          auto: isAuto,
          ...(item.continuationSid ? { continuation: true } : {}),
        };
        if (canonKw(item.kw) !== "DOING") {
          const isTargetToday = srcFile.path === file.path;
          const nowClock = OB.moment().format("HH:mm");
          let nextRaw = null;
          let changed = false;
          const deck = plugin.agentDeck?.();
          if (deck && typeof deck.updateMirrorBlock === "function" && !plugin.journalView?.(srcFile)) {
            const res = await deck.updateMirrorBlock(mirror, (cur) => {
              const next = toKeyword(cur, "DOING", nowClock, { isToday: isTargetToday });
              if (next === cur) return cur;
              nextRaw = next;
              return next;
            });
            changed = Boolean(res?.changed);
          } else {
            const n = await plugin.editFile(srcFile, (lines) => {
              const ln = findBlockIdLine(lines, mirror.blockId);
              if (ln < 0 || ln >= lines.length) return 0;
              const cur = lines[ln];
              const next = toKeyword(cur, "DOING", nowClock, { isToday: isTargetToday });
              if (next === cur) return 0;
              lines[ln] = next;
              nextRaw = next;
              return 1;
            });
            changed = Boolean(n);
          }
          if (changed && nextRaw != null) {
            switchedDoing = true;
            const srcKey = plugin.journalKey?.(srcFile) || srcFile.basename;
            if (srcKey) plugin.pastDayCache?.delete(srcKey);
            const hit = kwLine(nextRaw);
            if (hit && plugin.kwFresh(srcFile.path, [hit]).length) plugin.kwSound("DOING");
          }
        }
      }
    } else {
      const targetLine = owner.line;
      taskRef = {
        path: file.path,
        key: owner.key,
        label: owner.label,
        ...(isAuto ? { auto: true } : {}),
      };
      if (targetLine != null && canonKw(item.kw) !== "DOING") {
        let nextRaw = null;
        const n = await plugin.editFile(file, (lines) => {
          let ln = targetLine;
          const parsed = parseJournal(lines.join("\n"), plugin.settings)
            .filter((tk) => tk.kind === "task" && tk.state !== "done" && resolveTaskOwner(tk).key === taskRef.key);
          if (parsed.length) {
            const exact = parsed.find((tk) => resolveTaskOwner(tk).line === ln);
            const pick = exact || parsed[0];
            ln = resolveTaskOwner(pick).line;
          }
          const cur = lines[ln];
          if (cur == null) return 0;
          const next = toKeyword(cur, "DOING", OB.moment().format("HH:mm"));
          if (next === cur) return 0;
          lines[ln] = next;
          nextRaw = next;
          return 1;
        });
        if (n && nextRaw != null) {
          switchedDoing = true;
          const hit = kwLine(nextRaw);
          if (hit && plugin.kwFresh(file.path, [hit]).length) plugin.kwSound("DOING");
        }
      }
    }
  } else if (taskSpec == null) {
    taskRef = await findActiveDoingTaskRef(plugin, dayKey);
  }
  const standaloneLabel = taskSpec?.independent ? String(taskSpec.label || "").trim() : standaloneFallbackLabel;
  const nowMs = Date.now();
  p.active = {
    id: nowMs,
    dayKey,
    start: nowMs,
    end: nowMs + mins * 60e3,
    minutes: mins,
    task: taskRef,
    ...(standaloneLabel ? { label: standaloneLabel } : {}),
  };
  await plugin.saveData(plugin.settings);
  if (!switchedDoing) plugin.sound("play");
  plugin.refresh();
  return p.active;
}

export async function startPomodoroSessionAtCursor(plugin, editor, view) {
  const file = view?.file;
  const todayPath = plugin.journalPath(plugin.today());
  if (!isVaultFile(file) || file.path !== todayPath) {
    new OB.Notice(t("plugin.use_this_on_a_task"));
    return null;
  }
  const line = editor.getCursor().line;
  const dayKey = plugin.today().format(plugin.settings.format);
  const item = parseJournal(editor.getValue(), plugin.settings).find((i) => i.kind === "task" && i.line === line);
  if (!item || item.state === "done" || isAutoTask(item, plugin.autoKeys(dayKey))) {
    new OB.Notice(t("plugin.current_line_is_not_an"));
    return null;
  }
  return startPomodoroSession(plugin, null, { file, dayKey, item });
}

export async function resumePomodoroDoingState(plugin, taskRef, dayKey = plugin.today().format(plugin.settings.format)) {
  if (!taskRef?.key || taskRef.auto || isAutoKey(taskRef.key, plugin.autoKeys(dayKey))) return false;
  const work = ((plugin.settings.workLog ||= {})[dayKey] ||= {});
  const segs = (work[taskRef.key] ||= []);
  if (segs.some((s) => s[1] == null)) return false;
  const d = new Date();
  const nowMin = normalize(d.getHours() * 60 + d.getMinutes(), plugin.settings);
  segs.push([nowMin, null]);
  await plugin.saveData(plugin.settings);
  plugin.refresh();
  return true;
}

export async function stopPomodoroSession(plugin, completed = false, { ask = false, silent = false } = {}) {
  const p = ensurePomodoroState(plugin);
  const a = p.active;
  if (!a) return null;
  p.active = null;
  const endMs = completed ? a.end : Math.min(Date.now(), a.end);
  const elapsedMin = Math.max(0, Math.floor((endMs - a.start) / 60e3));
  if (completed) {
    const list = (plugin.settings.pomodoroHistory[a.dayKey] ||= []);
    list.push({ start: a.start, end: a.end, minutes: a.minutes, label: a.task?.label || a.label || "" });
  } else if (elapsedMin >= 1) {
    const ilist = ((plugin.settings.pomodoroInterrupted ||= {})[a.dayKey] ||= []);
    ilist.push({ start: a.start, end: endMs, planned: a.minutes, elapsed: elapsedMin, label: a.task?.label || a.label || "" });
  }
  const willAsk = (completed || ask) && Boolean(a.task) && Boolean(plugin.app);
  if (willAsk) plugin._pomoModalTask = { dayKey: a.dayKey, key: a.task.key };
  const logged = a.task ? await recordPomodoroWorkSpan(plugin, a, endMs) : false;
  a._logged = logged;
  await plugin.saveData(plugin.settings);
  if (!silent) plugin.sound(completed ? "DONE" : "stop");
  if (!silent) plugin.refresh();
  if (!completed && ask && a.task && plugin.app) {
    new PomodoroDoneModal(plugin.app, plugin, a, { early: true, elapsedMin, logged }).open();
  }
  return a;
}

export function tickPomodoroTimer(plugin) {
  const p = ensurePomodoroState(plugin);
  const a = p.active;
  if (!a || plugin._pomoCompleting === a.id) return;
  if (Date.now() >= a.end) {
    plugin._pomoCompleting = a.id;
    completePomodoroSession(plugin, a).finally(() => { if (plugin._pomoCompleting === a.id) plugin._pomoCompleting = null; });
  }
}

export async function completePomodoroSession(plugin) {
  const done = await stopPomodoroSession(plugin, true);
  if (!done) return;
  if (!done.task) plugin._pomoModalTask = null;
  const doneLabel = done.task?.label || done.label || "";
  new OB.Notice(
    t("plugin.pomodoro_done_tpl", {
      v0: dur(done.minutes),
      v1: doneLabel ? ` · ${doneLabel}` : "",
    }),
    8000,
  );
  new PomodoroDoneModal(plugin.app, plugin, done, { logged: done._logged }).open();
}

export async function setPomodoroTaskKeywordState(plugin, taskRef, kw) {
  if (!taskRef?.path || (!taskRef?.key && !taskRef?.blockId)) return false;
  const file = plugin.app?.vault?.getAbstractFileByPath(taskRef.path);
  if (!isVaultFile(file)) return false;
  const content = await plugin.readLiveContent(file);
  const parsedTasks = parseJournal(content, plugin.settings).filter((tk) => tk.kind === "task");
  const isTargetToday = !taskRef.continuation;
  const nowClock = OB.moment().format("HH:mm");
  let targetLine = -1;
  let hasClock = false;
  if (taskRef.blockId) {
    const lines = splitLines(content);
    targetLine = findBlockIdLine(lines, taskRef.blockId);
    if (targetLine < 0) return false;
    hasClock = Boolean(parsedTasks.find((tk) => tk.line === targetLine)?.clock);
  } else {
    const hit = parsedTasks.find((tk) => tk.state !== "done" && resolveTaskOwner(tk).key === taskRef.key);
    if (!hit || hit.line == null) return false;
    targetLine = resolveTaskOwner(hit).line;
    hasClock = Boolean(hit.clock);
  }
  let nextRaw = null;
  let changed = false;
  const deck = plugin.agentDeck?.();
  if (taskRef.blockId && deck && typeof deck.updateMirrorBlock === "function" && !plugin.journalView?.(file)) {
    const res = await deck.updateMirrorBlock({ path: file.path, blockId: taskRef.blockId }, (cur) => {
      const next = toKeyword(cur, kw, nowClock, { hasClock, isToday: isTargetToday });
      if (next === cur) return cur;
      nextRaw = next;
      return next;
    });
    changed = Boolean(res?.changed);
  } else {
    const n = await plugin.editFile(file, (lines) => {
      const ln = taskRef.blockId ? findBlockIdLine(lines, taskRef.blockId) : targetLine;
      if (ln < 0 || ln >= lines.length) return 0;
      const cur = lines[ln];
      if (cur == null) return 0;
      const next = toKeyword(cur, kw, nowClock, { hasClock, isToday: isTargetToday });
      if (next === cur) return 0;
      lines[ln] = next;
      nextRaw = next;
      return 1;
    });
    changed = Boolean(n);
  }
  if (changed && nextRaw != null) {
    const srcKey = plugin.journalKey?.(file) || file.basename;
    if (srcKey) plugin.pastDayCache?.delete(srcKey);
    const parsed = kwLine(nextRaw);
    if (parsed && plugin.kwFresh(file.path, [parsed]).length) plugin.kwSound(kw);
    plugin.refresh();
    return true;
  }
  return false;
}

export async function openPomodoroTaskLine(plugin, taskRef) {
  if (!taskRef?.path) return;
  const file = plugin.app.vault.getAbstractFileByPath(taskRef.path);
  if (!isVaultFile(file)) return;
  const content = await plugin.readLiveContent(file);
  if (taskRef.blockId) {
    const line = findBlockIdLine(splitLines(content), taskRef.blockId);
    if (line >= 0) {
      await plugin.openLine(file, line);
      return;
    }
  }
  const tasks = parseJournal(content, plugin.settings).filter((tk) => tk.kind === "task");
  const hit = tasks.find((tk) => resolveTaskOwner(tk).key === taskRef.key)
    || tasks.find((tk) => workKey(tk.label) === taskRef.key);
  await plugin.openLine(file, hit ? resolveTaskOwner(hit).line : 0);
}
