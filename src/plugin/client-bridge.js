import * as OB from "obsidian";
import { goalUnder, mainNext, mainOf, markDone, markUndone, openTasks, parseJournal, toKeyword, todoDone } from "../core/journal.js";
import { isOwnDoingTask } from "../core/task-semantics.js";
import { normalizePersistedMinute, resolveDayBounds, workKey } from "../core/time.js";
import { splitLines, trimSlash } from "../core/tokens.js";
import { isVaultFile } from "../host/obsidian-guards.js";
import {
  CLIENT_BRIDGE_SCHEMA_VERSION,
  CLIENT_BRIDGE_SNAPSHOT_SCHEMA,
  normalizeClientCommand,
} from "../protocol/contracts.js";
import { evaluateJournalDay } from "./journal-service.js";
import { scanVaultTodos } from "./todo-index.js";

const wellFormed = (x) => { const s = String(x); return typeof s.toWellFormed === "function" ? s.toWellFormed() : s; };

/**
 * Build a cross-client read snapshot (`clientBridge.snapshot()`) without mutating notes.
 */
export async function buildClientSnapshot(plugin, { includeLive = false } = {}) {
  const cfg = plugin.settings;
  const vaultName = plugin.app.vault?.getName?.() || "";
  const vault = encodeURIComponent(vaultName);
  const today = plugin.today();
  const dayKey = today.format(cfg.format);
  const enc = (x) => encodeURIComponent(wellFormed(x));
  const scheme = plugin.host?.openUrlScheme?.() || CLIENT_BRIDGE_SNAPSHOT_SCHEMA.urlScheme;
  const link = (path, kind, text, id, line) => `${scheme}?vault=${vault}&note=${enc(path)}`
    + (text ? `&kind=${kind}&text=${enc(text)}` : "")
    + (id ? `&id=${id}` : "")
    + (line != null ? `&line=${line}` : "");

  const day = plugin.journalPath(today);
  const jf = plugin.todayFile();
  const content = jf ? await plugin.readLiveContent(jf) : "";
  const lines = splitLines(content);
  const M = cfg.showMain === false ? null : (jf ? mainOf(content) : plugin._main || null);
  const items = jf ? parseJournal(content, cfg) : [];
  const doingItems = items.filter(isOwnDoingTask);

  const task = (tk) => tk && {
    label: tk.label,
    state: tk.state,
    goal: (goalUnder(lines, tk.line) || {}).text || "",
    link: link(day, "main", tk.label),
  };

  const base = OB.moment(dayKey, cfg.format).valueOf();
  const work = (cfg.workLog || {})[dayKey] || {};
  const A = new Set(M ? M.tasks.map((tk) => tk.line) : []);
  const doing = !jf ? null : doingItems.map((i) => {
    const seg = (work[workKey(i.label)] || []).find((x) => x[1] == null);
    const m = seg ? normalizePersistedMinute(seg[0], cfg) : i.startedAt;
    return { label: i.label, main: A.has(i.line), start: m != null ? base + m * 60e3 : null, link: link(day, "doing", i.label) };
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
    schemaVersion: CLIENT_BRIDGE_SCHEMA_VERSION,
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
    ...(includeLive ? { generatedAt: Date.now(), capacity: liveCap } : {}),
  };
}

/**
 * Apply a validated cross-client command (`main` | `doing` | `todo`) to the active vault.
 */
export async function applyClientCommand(plugin, rawCmd) {
  if (!rawCmd || typeof rawCmd !== "object") return false;
  const curVault = plugin.app.vault?.getName?.() || "";
  if (rawCmd.vault && curVault && rawCmd.vault !== curVault) return false;
  const cmd = normalizeClientCommand(rawCmd);
  if (!cmd) return false;

  const cfg = plugin.settings;
  const now = plugin.today().format("YYYY-MM-DD");
  if (cmd.kind === "todo") {
    const i = cmd.ref.indexOf(":");
    const f = i >= 0 ? plugin.app.vault.getAbstractFileByPath(trimSlash(cmd.ref.slice(i + 1))) : null;
    if (i < 0 || !isVaultFile(f) || !cmd.done) return false;
    await plugin.editFile(f, (lines) => {
      const base = lines.join("\n");
      const list = openTasks(base);
      const same = (tk) => wellFormed(tk.label) === cmd.text;
      const hit = list.find((tk) => tk.line === +cmd.ref.slice(0, i) && same(tk)) || list.find(same);
      if (!hit) return 0;
      lines[hit.line] = todoDone(lines[hit.line]);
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
