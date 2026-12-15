import * as OB from "obsidian";
import { ganttOf, goalUnder, mainNext, mainOf, markDone, markUndone, openTasks, parseJournal, planDone, planTemplate, toKeyword, todoDone } from "../core/journal.js";
import { isAutoTask } from "../core/schedule.js";
import { isOwnDoingTask } from "../core/task-semantics.js";
import { normalizePersistedMinute, resolveDayBounds, workKey } from "../core/time.js";
import { splitLines, trimSlash } from "../core/tokens.js";
import { clearHostTimeout, setHostTimeout } from "../host/capabilities.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import { WIDGETS_JSON_SCHEMA, normalizeWidgetInboxCommand } from "../protocol/contracts.js";
import { evaluateJournalDay } from "./journal-service.js";

const wellFormed = (x) => { const s = String(x); return typeof s.toWellFormed === "function" ? s.toWellFormed() : s; };

export async function buildWidgetClientSnapshot(plugin, { writeIds = false, includeLive = false } = {}) {
  const cfg = plugin.settings;
  const vaultName = plugin.app.vault?.getName?.() || "";
  const vault = encodeURIComponent(vaultName);
  const today = plugin.today();
  const dayKey = today.format(cfg.format);
  const enc = (x) => encodeURIComponent(wellFormed(x));
  const scheme = plugin.host?.openUrlScheme?.() || WIDGETS_JSON_SCHEMA.urlScheme;
  const link = (path, kind, text, id, line) => `${scheme}?vault=${vault}&note=${enc(path)}`
    + (text ? `&kind=${kind}&text=${enc(text)}` : "")
    + (id ? `&id=${id}` : "")
    + (line != null ? `&line=${line}` : "");

  const day = plugin.journalPath(today);
  const jf = plugin.todayFile();
  const planPath = trimSlash(cfg.widgetPlan);
  let plan = planPath ? plugin.app.vault.getAbstractFileByPath(planPath) : null;
  if (writeIds && !plan && /\.md$/i.test(planPath) && plugin._planTried !== planPath) {
    plan = await plugin.createPlan(planPath);
  }
  const content = jf ? await plugin.readLiveContent(jf) : "";
  const lines = splitLines(content);
  const M = cfg.showMain === false ? null : (jf ? mainOf(content) : plugin._main || null);
  const items = jf ? parseJournal(content, cfg) : [];
  const doingItems = items.filter(isOwnDoingTask);
  const ids = jf && writeIds ? await assignWidgetIds(plugin, jf, content, [...(M ? M.tasks : []), ...doingItems], items, dayKey) : new Map();

  const task = (tk) => tk && {
    label: tk.label,
    state: tk.state,
    goal: (goalUnder(lines, tk.line) || {}).text || "",
    link: link(day, "main", tk.label, ids.get(tk.line)),
  };

  const base = OB.moment(dayKey, cfg.format).valueOf();
  const work = (cfg.workLog || {})[dayKey] || {};
  const A = new Set(M ? M.tasks.map((tk) => tk.line) : []);
  const doing = !jf ? null : doingItems.map((i) => {
    const seg = (work[workKey(i.label)] || []).find((x) => x[1] == null);
    const m = seg ? normalizePersistedMinute(seg[0], cfg) : i.startedAt;
    return { label: i.label, main: A.has(i.line), start: m != null ? base + m * 60e3 : null, link: link(day, "doing", i.label, ids.get(i.line)) };
  });

  const todos = (await (plugin.todoScan ? plugin.todoScan() : scanVaultTodos(plugin))).flatMap(([path, v]) => v.tasks.map((tk) => ({ path, ...tk })));
  const todo = {
    total: todos.length,
    rows: todos.slice(0, 30).map((tk) => ({
      label: tk.label,
      note: tk.path.replace(/^.*\//, "").replace(/\.md$/, ""),
      ref: `${tk.line}:${tk.path}`,
      link: link(tk.path, "todo", tk.label, null, tk.line),
    })),
  };

  const { start, end } = resolveDayBounds(cfg, dayKey);
  const bounds = { start, end };
  let liveCap = null;
  if (includeLive && jf) {
    const evalDay = await evaluateJournalDay(plugin, { file: jf, date: today, live: true, includeMirrors: true, includeCapacity: true });
    liveCap = evalDay.C;
  }

  return {
    schemaVersion: 1,
    vault: vaultName,
    today: today.format("YYYY-MM-DD"),
    dayCutoff: plugin.journalDayCutoff(),
    bounds,
    journal: jf ? link(day) : null,
    main: M && {
      done: M.done,
      total: M.total,
      link: link(day),
      tasks: M.tasks.map(task),
      next: task(mainNext(M)),
      history: plugin.mainHistory(today.clone().subtract(1, "day")).map((x) => ({ date: x.d.format("YYYY-MM-DD"), done: x.done, total: x.total })),
    },
    doing,
    todo,
    planPath,
    plan: isVaultFile(plan)
      ? {
        title: plan.basename,
        link: link(plan.path),
        rows: ganttOf(await plugin.readLiveContent(plan)).map(({ line: _line, ...r }) => ({ ...r, link: link(plan.path, "plan", r.label) })),
      }
      : null,
    ...(includeLive ? { generatedAt: Date.now(), capacity: liveCap } : {}),
  };
}

const WIDGET_STATE_FILE = "widget-state.json";
const WIDGET_ACTIVE_FRESH_MS = 14 * 86400e3;
const WIDGET_PROBE_CACHE_MS = 60e3;

export function markWidgetUsed(plugin, { kinds = null } = {}) {
  if (!plugin) return;
  plugin._widgetLastUsedAt = Date.now();
  if (Array.isArray(kinds)) plugin._widgetLastUsedKinds = kinds;
  plugin._widgetUsageCache = null;
}

export async function detectActiveWidgetUsage(plugin, { force = false } = {}) {
  const cfg = plugin?.settings;
  const host = plugin?.host;
  if (!cfg?.widgets || !host?.capabilities?.widgets) {
    return { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "disabled" };
  }
  if (!force && plugin._widgetUsageCache && Date.now() - plugin._widgetUsageCache.at < WIDGET_PROBE_CACHE_MS) {
    return plugin._widgetUsageCache.value;
  }

  const macOS = Boolean(host.isMacDesktop?.());
  const appInstalled = macOS
    ? Boolean(
      host.pathExists?.(host.expandHome?.("~/Applications/NautilusWidgets.app"))
      || host.pathExists?.("/Applications/NautilusWidgets.app"),
    )
    : false;
  const dir = plugin.widgetDir?.();
  const statePath = dir ? host.pathJoin?.(dir, WIDGET_STATE_FILE) : "";
  const state = statePath && typeof host.readJsonFile === "function"
    ? await host.readJsonFile(statePath, null).catch(() => null)
    : null;

  let value;
  if (state && typeof state === "object" && typeof state.active === "boolean") {
    const installed = macOS ? appInstalled : state.installed !== false;
    const kinds = Array.isArray(state.kinds) ? state.kinds.filter((k) => typeof k === "string" && k) : [];
    const updatedAt = Number(state.updatedAt) || 0;
    const fresh = !updatedAt || Date.now() - updatedAt <= WIDGET_ACTIVE_FRESH_MS;
    const active = Boolean(installed && state.active && fresh && (!Array.isArray(state.kinds) || kinds.length > 0));
    const needsBlockIds = active && (!Array.isArray(state.kinds) || kinds.some((k) => k === "main" || k === "doing"));
    value = { installed, active, needsBlockIds, kinds, source: "state" };
  } else if (macOS && !appInstalled) {
    value = { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "not-installed" };
  } else if (plugin._widgetLastUsedAt && Date.now() - plugin._widgetLastUsedAt <= WIDGET_ACTIVE_FRESH_MS) {
    const kinds = Array.isArray(plugin._widgetLastUsedKinds) ? plugin._widgetLastUsedKinds : [];
    const needsBlockIds = !kinds.length || kinds.some((k) => k === "main" || k === "doing");
    value = { installed: macOS ? appInstalled : true, active: true, needsBlockIds, kinds, source: "activity" };
  } else if (macOS && appInstalled) {
    let running = false;
    try {
      const res = await host.run?.("/usr/bin/pgrep", ["-x", "NautilusWidgetsExtension"], 2000);
      running = res?.code === 0;
    } catch {
      running = false;
    }
    value = { installed: true, active: running, needsBlockIds: running, kinds: [], source: running ? "process" : "idle" };
  } else {
    value = { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "no-client" };
  }

  plugin._widgetUsageCache = { at: Date.now(), value };
  return value;
}

export async function tickWidgetExport(plugin) {
  const cfg = plugin.settings;
  if (!cfg.widgets || !plugin.host.capabilities.widgets) return;
  const usage = await detectActiveWidgetUsage(plugin);
  if (!usage.active) {
    if (!usage.installed) {
      if (typeof plugin.stopWidgetInbox === "function") plugin.stopWidgetInbox();
      else stopWidgetInboxWatcher(plugin);
    } else {
      plugin.ensureWidgetInbox?.();
    }
    return;
  }
  plugin.ensureWidgetInbox?.();
  if (plugin.inboxSoon) plugin.inboxSoon();
  const dir = plugin.widgetDir();
  if (!dir) return;
  const data = await buildWidgetClientSnapshot(plugin, { writeIds: usage.needsBlockIds, includeLive: false });
  const text = JSON.stringify(data, (k, v) => (typeof v === "string" ? wellFormed(v) : v));
  const file = plugin.host.pathJoin(dir, "widgets.json");
  if (plugin._widgetText === undefined) {
    plugin._widgetText = await plugin.host.readTextFile(file).catch(() => "");
  }
  if (text === plugin._widgetText) return;
  plugin._widgetText = text;
  await plugin.host.writeTextFile(file, text);
  plugin.widgetReload();
}

export function triggerWidgetReload(plugin) {
  if (!plugin.host.isMacDesktop() || plugin._reloadT) return;
  const go = () => {
    plugin._reloadT = null;
    plugin._reloadAt = Date.now();
    plugin.host.triggerWidgetReload();
  };
  const wait = (plugin._reloadAt || 0) + 3000 - Date.now();
  if (wait <= 0) go();
  else plugin._reloadT = setHostTimeout(go, wait);
}

export async function createPlanNote(plugin, path) {
  const cleanPath = trimSlash(path);
  plugin._planTried = cleanPath;
  if (!cleanPath) return null;
  try {
    const dir = cleanPath.includes("/") ? cleanPath.slice(0, cleanPath.lastIndexOf("/")) : "";
    if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) await plugin.app.vault.createFolder(dir);
    return await plugin.app.vault.create(cleanPath, planTemplate(plugin.today()));
  } catch (e) {
    console.error("[螺旋日程] 新建计划笔记失败", e);
    return null;
  }
}

export async function assignWidgetIds(plugin, file, content, rows, items, dayKey) {
  const eol = String(content || "").includes("\r\n") ? "\r\n" : "\n";
  const all = splitLines(content), ids = new Map();
  const v = plugin.journalView(file), cur = v ? v.editor.getCursor().line : -1;
  const auto = plugin.autoKeys(dayKey);
  const agent = new Set(items.filter((i) => isAutoTask(i, auto)).map((i) => i.line));
  let add = false;
  for (const { line } of rows) {
    const raw = all[line], m = raw != null && /\s\^([A-Za-z0-9-]+)\s*$/.exec(raw);
    if (m) { ids.set(line, m[1]); continue; }
    if (raw == null || line === cur || agent.has(line) || raw.includes("🤖")) continue;
    const id = "nw-" + Math.random().toString(36).slice(2, 8);
    all[line] = `${raw.replace(/\s+$/, "")} ^${id}`;
    ids.set(line, id);
    add = true;
  }
  if (add && !(await plugin.writeJournal(file, content, all.join(eol)))) return new Map();
  return ids;
}

export async function scanVaultTodos(plugin) {
  const cacheDir = plugin.localCacheDir();
  const cacheFile = plugin.host.capabilities.hasFs && cacheDir ? plugin.host.pathJoin(cacheDir, "todo-idx-v1.json") : "";
  if (!plugin._todoIdx) {
    plugin._todoIdx = new Map();
    if (cacheFile) {
      const raw = await plugin.host.readJsonFile(cacheFile);
      if (raw && raw.v === 1 && Array.isArray(raw.entries)) {
        for (const [p, mtime, tasks] of raw.entries) plugin._todoIdx.set(p, { mtime, tasks: tasks || [] });
      }
    }
  }
  const idx = plugin._todoIdx, seen = new Set();
  let dirty = false;
  for (const f of plugin.app.vault.getMarkdownFiles()) {
    seen.add(f.path);
    const c = idx.get(f.path);
    if (c && c.mtime === f.stat.mtime) continue;
    const meta = plugin.app.metadataCache?.getFileCache?.(f);
    if (!meta) continue;
    idx.set(f.path, { mtime: f.stat.mtime, tasks: meta.listItems ? openTasks(await plugin.app.vault.cachedRead(f)) : [] });
    dirty = true;
  }
  for (const k of [...idx.keys()]) if (!seen.has(k)) { idx.delete(k); dirty = true; }
  if (dirty && cacheFile && !plugin._todoSaving) {
    plugin._todoSaving = true;
    const payload = JSON.stringify({ v: 1, entries: [...idx].map(([p, v]) => [p, v.mtime, v.tasks]) });
    plugin.host.writeJsonFileAtomic(cacheFile, payload)
      .catch(() => {})
      .finally(() => { plugin._todoSaving = false; });
  }
  return [...idx].filter(([, v]) => v.tasks.length).sort((a, b) => b[1].mtime - a[1].mtime);
}

export function ensureWidgetInboxWatcher(plugin) {
  if (!plugin.host.capabilities.widgets || !plugin.settings?.widgets || plugin._stopInboxWatch) return;
  const root = plugin.widgetDir();
  if (!root) return;
  const dir = plugin.host.pathJoin(root, "inbox");
  plugin.host.mkdirp(dir)
    .then(() => {
      if (!plugin.settings?.widgets || plugin._unloaded || plugin._stopInboxWatch) return;
      plugin._stopInboxWatch = plugin.host.watchDirectory(dir, () => plugin.inboxSoon?.());
    })
    .catch((e) => console.error("[螺旋日程] 看不了小组件的收件箱", e));
}

export function stopWidgetInboxWatcher(plugin) {
  if (!plugin._stopInboxWatch) return;
  try { plugin._stopInboxWatch(); } catch { /* ignore */ }
  plugin._stopInboxWatch = null;
}

export async function processWidgetInbox(plugin) {
  if (!plugin.settings.widgets || !plugin.host.capabilities.widgets || plugin._inboxBusy) return;
  const root = plugin.widgetDir();
  if (!root) return;
  const dir = plugin.host.pathJoin(root, "inbox");
  let names = [];
  try {
    names = (await plugin.host.readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return;
  }
  if (!names.length) return;
  plugin._inboxBusy = true;
  const curVault = plugin.app.vault?.getName?.() || "";
  let handled = false;
  let refreshRequested = false;
  try {
    for (const n of names) {
      const p = plugin.host.pathJoin(dir, n);
      const cmd = await plugin.host.readJsonFile(p, null);
      if (!cmd) continue;
      if (cmd?.vault && curVault && cmd.vault !== curVault) continue;
      await plugin.host.unlink(p);
      handled = true;
      if (cmd?.kind === "refresh") refreshRequested = true;
      try { await plugin.widgetApply(cmd); } catch (e) { console.error("[螺旋日程] 小组件上点的没改成", cmd, e); }
    }
  } finally {
    plugin._inboxBusy = false;
    if (plugin._inboxAgain) { plugin._inboxAgain = false; plugin.inboxSoon?.(); }
  }
  if (!handled) return;
  markWidgetUsed(plugin);
  plugin._widgetText = "";
  if (refreshRequested) await plugin.widgetTick?.();
  plugin.refreshCapacity();
  clearHostTimeout(plugin._inboxRefreshT);
  plugin._inboxRefreshT = setHostTimeout(() => {
    plugin._inboxRefreshT = null;
    if (!plugin._unloaded) plugin.refreshCapacity();
  }, 2500);
}

export async function applyWidgetCommand(plugin, rawCmd) {
  if (!rawCmd || typeof rawCmd !== "object") return false;
  const curVault = plugin.app.vault?.getName?.() || "";
  if (rawCmd.vault && curVault && rawCmd.vault !== curVault) return false;
  if (rawCmd.kind === "refresh") return true;
  const cmd = normalizeWidgetInboxCommand(rawCmd);
  if (!cmd) return false;

  const cfg = plugin.settings, now = plugin.today().format("YYYY-MM-DD");
  if (cmd.kind === "todo") {
    const i = cmd.ref.indexOf(":");
    const f = i >= 0 ? plugin.app.vault.getAbstractFileByPath(trimSlash(cmd.ref.slice(i + 1))) : null;
    if (i < 0 || !isVaultFile(f) || !cmd.done) return false;
    await plugin.editFile(f, (lines) => {
      const base = lines.join("\n"), list = openTasks(base);
      const same = (tk) => wellFormed(tk.label) === cmd.text;
      const hit = list.find((tk) => tk.line === +cmd.ref.slice(0, i) && same(tk)) || list.find(same);
      if (!hit) return 0;
      lines[hit.line] = todoDone(lines[hit.line]);
      return 1;
    });
    return true;
  }
  if (cmd.kind === "plan") {
    const planPath = trimSlash(cfg.widgetPlan);
    const f = planPath ? plugin.app.vault.getAbstractFileByPath(planPath) : null;
    if (!isVaultFile(f)) return false;
    await plugin.editFile(f, (lines) => {
      const r = ganttOf(lines.join("\n")).find((x) => x.label === cmd.text);
      if (!r) return 0;
      lines[r.line] = planDone(lines[r.line], !!cmd.done, now);
      return 1;
    });
    return true;
  }
  const file = plugin.todayFile();
  if (!file || cmd.day !== now) return false;
  await plugin.editFile(file, (lines) => {
    const base = lines.join("\n");
    const parsed = parseJournal(base, cfg);
    let hit = null;
    if (cmd.kind === "main") {
      const mHit = mainOf(base).tasks.find((tk) => tk.label === cmd.text);
      if (mHit) hit = parsed.find((i) => i.line === mHit.line) || mHit;
    } else {
      const targetKey = workKey(cmd.text);
      hit = parsed.find((i) => isOwnDoingTask(i) && workKey(i.label) === targetKey)
        || parsed.find((i) => i.kind === "task" && i.state === "open" && workKey(i.label) === targetKey);
    }
    if (!hit) return 0;
    const nowStr = OB.moment().format("HH:mm");
    const next = cmd.done
      ? (hit.clock ? toKeyword(lines[hit.line], "DONE", nowStr, { hasClock: true }) : markDone(lines[hit.line], nowStr))
      : markUndone(lines[hit.line]);
    if (next === lines[hit.line]) return 0;
    lines[hit.line] = next;
    return 1;
  });
  return true;
}
