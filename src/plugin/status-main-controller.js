import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { goalUnder, insertGoalLine, mainNext, mainOf, mainPips, parseJournal, toTodo } from "../core/journal.js";
import { capSummary } from "../core/schedule.js";
import { isOwnDoingTask } from "../core/task-semantics.js";
import { truncText } from "../core/spiral-math.js";
import { elapsedText, normalize, normalizePersistedMinute, parseHourClock, workKey } from "../core/time.js";
import { splitLines } from "../core/tokens.js";
import { setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { GoalModal } from "../ui/modals/goal-modal.js";
import { evaluateJournalDay, resolveJournalDayKey } from "./journal-service.js";

/**
 * Initialize the Obsidian status bar item, refresh intervals, and initial widget/capacity boot tick.
 */
export function setupStatusBarItem(plugin) {
  const canStatusBar = plugin.host?.isDesktop?.() !== false && typeof plugin.addStatusBarItem === "function";
  if (canStatusBar) {
    const el = (plugin.statusEl = plugin.addStatusBarItem());
    if (el) {
      el.addClass("naut-status", "mod-clickable");
      const mac = plugin.host?.capabilities?.platform === "darwin";
      const tip = mac
        ? t("plugin.click_open_nautilus_spiral_click")
        : t("plugin.click_open_nautilus_spiral_click").replace(/⌥/g, "Alt").replace(/⇧/g, "Shift");
      el.setAttr("aria-label", tip);
      el.setAttr("data-tooltip-position", "top");
      el.addEventListener("click", (ev) => plugin.statusClick(ev).catch((e) => console.error("[螺旋日程] 状态栏", e)));
      plugin.registerInterval(window.setInterval(() => plugin.tickStatus(), 1000));
    }
  }
  plugin.registerInterval(window.setInterval(() => plugin.refreshCapacity(), 60 * 1000));
  plugin.app.workspace.onLayoutReady(() => {
    plugin.refreshCapacity({ deferWidget: true });
    if (plugin.host?.capabilities?.widgets) {
      plugin._widgetBootT = setHostTimeout(() => {
        plugin._widgetBootT = null;
        plugin.widgetTick().catch((e) => console.error("[螺旋日程] 小组件", e));
      }, 1500);
    }
  });
}

/**
 * Render the 1-second status bar ticker (active timer / forgotten warning / capacity / mainline).
 */
export function tickStatusBar(plugin) {
  const el = plugin.statusEl, cfg = plugin.settings;
  if (!el) return;
  el.toggle(cfg.statusBar !== false);
  if (cfg.statusBar === false) return;
  const dayKey = plugin.today().format(cfg.format);
  const base = OB.moment(dayKey, cfg.format).valueOf();
  const over = (ms, min) => min > 0 && ms >= min * 60e3;
  const open = Object.entries((cfg.workLog || {})[dayKey] || {})
    .map(([k, segs]) => [k, (segs.find((s) => s[1] == null) || [])[0]])
    .filter(([, a]) => a != null)
    .map(([k, a]) => [k, normalizePersistedMinute(a, cfg)])
    .sort((x, y) => y[1] - x[1]);
  let text, overdue = false, forgotten = false, warning = false;
  plugin._statusKey = open.length ? open[0][0] : null;
  if (open.length) {
    const ms = Date.now() - (base + open[0][1] * 60e3);
    overdue = over(ms, cfg.pomoMinutes ?? 45);
    forgotten = over(ms, cfg.forgottenMinutes ?? 120);
    const name = open[0][0].replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1");
    text = `${forgotten ? t("plugin.check_the_timer") : "▶ "}${elapsedText(ms)} · ${truncText(name, 17)}${open.length > 1 ? t("plugin.tasks_tpl", { v0: open.length }) : ""}`;
  } else {
    text = plugin._capText ? `🌀 ${plugin._capText}` : "🌀";
    warning = Boolean(plugin._capWarn);
  }
  const M = cfg.showMain !== false ? plugin._main : null;
  if (M && M.total) {
    const nx = mainNext(M);
    if (!open.length && nx) {
      text = `🎯 ${M.done}/${M.total} · ${nx.state === "doing" ? t("modals.doing") : t("spiral.next")} ${truncText(nx.label, 17)}`;
      warning = false;
    } else {
      text += ` · 🎯${M.done}/${M.total}`;
    }
  }
  if (plugin._statusText !== text) { plugin._statusText = text; el.setText(text); }
  el.toggleClass("is-overdue", overdue);
  el.toggleClass("is-forgotten", forgotten);
  el.toggleClass("is-warning", warning);
}

/**
 * Recompute today's capacity summary, mainline progress, and optional desktop widget snapshot.
 */
export async function refreshStatusCapacity(plugin, opts = {}) {
  try { plugin.journalDetect(); await plugin.ensureToday(); } catch (e) { console.error("[螺旋日程] 日记位置", e); }
  try { await plugin.mainTick(); } catch (e) { console.error("[螺旋日程] 主线", e); }
  if (!opts.deferWidget) {
    try { await plugin.widgetTick(); } catch (e) { console.error("[螺旋日程] 小组件", e); }
  }
  try {
    const cfg = plugin.settings;
    if (cfg.statusBar === false || plugin.host?.isDesktop?.() === false) { plugin._capText = ""; plugin._capWarn = false; return; }
    const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: true });
    if (!day.file || !day.C) { plugin._capText = ""; plugin._capWarn = false; return; }
    plugin._capText = capSummary(day.C);
    plugin._capWarn = day.C.tone === "warning";
  } catch (e) { console.error("[螺旋日程] 状态栏容量", e); }
}

/**
 * Handle status bar click (plain click opens view; Alt/Shift jumps to current DOING or next mainline).
 */
export async function handleStatusBarClick(plugin, ev) {
  if (!ev.altKey && !ev.shiftKey) return plugin.activate();
  const file = plugin.todayFile();
  if (!file) { new OB.Notice(t("plugin.no_daily_note_for_today")); return; }
  let line = 0;
  if (plugin._statusKey) {
    const it = parseJournal(await plugin.app.vault.cachedRead(file), plugin.settings)
      .find((i) => i.kind === "task" && i.state === "open" && workKey(i.label) === plugin._statusKey);
    if (it) line = it.line;
  } else {
    const nx = plugin._main && mainNext(plugin._main);
    if (nx) line = nx.line;
  }
  if (ev.shiftKey) await plugin.app.workspace.getLeaf("split").openFile(file, { eState: { line } });
  else await plugin.openLine(file, line);
}

/**
 * Sync today's mainline stats (`mainLog`), settle yesterday's frontmatter, and run nudges/goal checks.
 */
export async function tickMainline(plugin) {
  const cfg = plugin.settings;
  if (cfg.showMain === false) { plugin._main = null; return; }
  const key = plugin.today().format(cfg.format);
  const log = (cfg.mainLog ||= {});
  if (cfg.mainClosed !== key) {
    cfg.mainClosed = key;
    try { await plugin.mainRecord(plugin.today().subtract(1, "day")); } catch (e) { console.error("[螺旋日程] 主线结算", e); }
    plugin.pruneLogs();
    plugin.saveSoon();
  }
  const file = plugin.todayFile();
  const content = file ? await plugin.readLiveContent(file) : "";
  const M = (plugin._main = file ? mainOf(content) : null);
  if (!M) return;
  plugin.goalCheck(file, content, M);
  const was = log[key];
  if (M.total && (!was || was.done !== M.done || was.total !== M.total)) { log[key] = { done: M.done, total: M.total }; plugin.saveSoon(); }
  else if (!M.total && was) { delete log[key]; plugin.saveSoon(); }
  plugin.mainNudge(file, M, key);
}

/**
 * Record mainline completion counts into settings and frontmatter (`mainline`, `mainline-rate`).
 */
export async function recordMainlineForDay(plugin, day) {
  const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(day));
  if (!isVaultFile(f)) return;
  const dayKey = day.format(plugin.settings.format);
  const M = mainOf(await plugin.app.vault.read(f));
  const log = (plugin.settings.mainLog ||= {});
  if (!M.total) { delete log[dayKey]; return; }
  log[dayKey] = { done: M.done, total: M.total };
  await plugin.app.fileManager.processFrontMatter(f, (fm) => {
    fm.mainline = `${M.done}/${M.total}`;
    fm["mainline-rate"] = Math.round((M.done / M.total) * 100);
  });
}

/**
 * Emit configured scheduled mainline reminders for today (`cfg.mainNudge`).
 */
export function nudgeMainline(plugin, file, M, key) {
  const cfg = plugin.settings;
  const times = String(cfg.mainNudge || "").split(/[,，、\s]+/).map((x) => parseHourClock(x)).filter((h) => h != null).map((h) => normalize(Math.round(h * 60), cfg));
  if (!times.length) return;
  const m = OB.moment(), now = normalize(m.hours() * 60 + m.minutes(), cfg);
  const nudged = (cfg.mainNudged ||= {});
  for (const k of Object.keys(nudged)) if (k !== key) delete nudged[k];
  const sent = (nudged[key] ||= []);
  for (const tm of times) {
    if (sent.includes(tm) || now < tm) continue;
    sent.push(tm);
    plugin.saveSoon();
    if (now - tm > 30) continue;
    const nx = mainNext(M);
    if (!M.blocks.length) plugin.say(t("plugin.no_mainline_today_yet"), t("plugin.mark_the_one_to_three"), file, 0);
    else if (nx && nx.state !== "doing") {
      plugin.say(
        t("plugin.mainline_to_go_tpl", { v0: M.total - M.done }),
        t("plugin.next_tpl", { v0: mainPips(M), v1: nx.label }),
        file,
        nx.line,
      );
    }
  }
}

/**
 * Prompt for a `🎯 目标:` child line whenever a human DOING mainline task lacks one.
 */
export function checkMainlineGoals(plugin, file, content, M = mainOf(content)) {
  if (plugin.settings.showMain === false || plugin.settings.requireMainGoal === false || !M.tasks.length) return;
  const lines = splitLines(content), items = parseJournal(content, plugin.settings), A = new Set(M.tasks.map((x) => x.line));
  const ai = plugin.aiWork(lines, items, plugin.autoKeys(resolveJournalDayKey(plugin, file)));
  const activePomoKey = plugin.settings.pomodoro?.active?.task?.key || "";
  for (const tk of items) {
    if (isOwnDoingTask(tk) && A.has(tk.line) && !ai(tk) && !(activePomoKey && workKey(tk.label) === activePomoKey) && !goalUnder(lines, tk.line)) {
      plugin.askGoal(file, tk.label, tk.line);
    }
  }
}

/**
 * Open the `GoalModal` for a mainline DOING task, writing back the goal or reverting to `TODO` on cancel.
 */
export function promptMainlineGoal(plugin, file, label, line = null) {
  const asking = (plugin._goalAsking ||= new Set()), key = workKey(label);
  if (asking.has(key)) return;
  asking.add(key);
  new GoalModal(plugin.app, label, async (goal) => {
    try {
      if (!goal) {
        await plugin.editTasks(file.path, [key], toTodo, { filter: (i) => i.doing && i.inheritedFrom == null, hint: line });
        new OB.Notice(t("plugin.mainline_task_has_no_goal_tpl", { v0: label.slice(0, 24) }));
        return;
      }
      await plugin.journalQueue.enqueue(file, async () => {
        for (let tries = 0; tries < 3; tries++) {
          const base = await plugin.readJournal(file), lines = splitLines(base), eol = base.includes("\r\n") ? "\r\n" : "\n";
          const matches = parseJournal(base, plugin.settings).filter((i) => i.kind === "task" && workKey(i.label) === key);
          const tk = (line != null ? matches.find((i) => i.line === line && i.state === "open") : null)
            || matches.find((i) => i.state === "open" && i.doing && !goalUnder(lines, i.line))
            || matches.find((i) => i.state === "open" && !goalUnder(lines, i.line))
            || matches[0];
          if (!tk || !insertGoalLine(lines, tk.line, goal)) return;
          if (await plugin._writeJournalUnlocked(file, base, lines.join(eol))) { plugin.sound("tick"); return; }
        }
      }, { tag: "ask-goal" });
    } finally {
      asking.delete(key);
    }
  }).open();
}

/**
 * Return up to 7 trailing days of mainline history entries ending on `date`.
 */
export function getMainlineHistory(plugin, date) {
  const cfg = plugin.settings, log = cfg.mainLog || {}, out = [];
  for (let i = 6; i >= 0; i--) {
    const d = date.clone().subtract(i, "days"), x = log[d.format(cfg.format)];
    if (x) out.push({ d, ...x });
  }
  return out;
}
