import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { fastHash } from "../core/cache-sig.js";
import { canFocusItem } from "../core/focus-now.js";
import { parseJournal } from "../core/journal.js";
import { isAutoTask, resolveTaskOwner } from "../core/task-semantics.js";
import { planJournalTidy } from "../core/tidy.js";
import { normalize, workKey } from "../core/time.js";
import { splitLines } from "../core/tokens.js";
import { applyTidyFolds, restoreTidyFolds } from "../editor/tidy-fold.js";
import { isVaultFile } from "../host/obsidian-guards.js";

const normHash = (s) => fastHash(splitLines(s).join("\n"));

function showTidyNotice(plugin, view, msg) {
  if (typeof document !== "undefined" && typeof document.createDocumentFragment === "function") {
    const frag = document.createDocumentFragment();
    const wrap = document.createElement("div");
    wrap.className = "naut-update-notice";
    const textEl = document.createElement("div");
    textEl.textContent = msg;
    wrap.appendChild(textEl);
    const actions = document.createElement("div");
    actions.className = "naut-update-notice-actions";
    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.textContent = t("spiral.tidy_undo");
    let notice = null;
    undoBtn.onclick = () => {
      notice?.hide?.();
      undoLastTidy(plugin, view);
    };
    actions.appendChild(undoBtn);
    wrap.appendChild(actions);
    frag.appendChild(wrap);
    notice = new OB.Notice(frag, 9000);
    return notice;
  }
  return new OB.Notice(msg, 4000);
}

/**
 * Tidy settled handwritten tasks & elapsed fixed events inside the active daily note,
 * fold newly settled multi-line blocks in CM6, and offer single-step lossless Undo.
 */
export async function runJournalTidy(plugin, view = null, { file = null, dayKey = "" } = {}) {
  const targetFile = isVaultFile(file) ? file : plugin.todayFile?.();
  if (!isVaultFile(targetFile)) return { changed: false };
  const resolvedDayKey = dayKey || plugin.journalKey?.(targetFile) || plugin.today().format(plugin.settings.format);
  const todayKey = plugin.today().format(plugin.settings.format);
  const dayRel = resolvedDayKey < todayKey ? -1 : resolvedDayKey > todayKey ? 1 : 0;

  const raw = await plugin.readLiveContent(targetFile);
  if (raw == null) return { changed: false };
  const items = parseJournal(raw, plugin.settings);
  const nowM = OB.moment();
  const now = normalize(nowM.hours() * 60 + nowM.minutes(), plugin.settings);
  const activePomo = plugin.settings.pomodoro?.active;
  const activePomoKey = activePomo && activePomo.dayKey === resolvedDayKey ? (activePomo.task?.key || "") : "";
  const auto = plugin.autoKeys?.(resolvedDayKey) || new Set();
  const activeDoingKeys = new Set();
  for (const tk of items) {
    if (tk.kind === "task" && tk.state === "open" && tk.doing && !isAutoTask(tk, auto)) {
      const k = resolveTaskOwner(tk).key;
      if (k) activeDoingKeys.add(k);
    }
  }

  const plan = planJournalTidy(raw, items, { now, dayRel, activeDoingKeys, activePomoKey });
  if (plan.orderChanged) {
    await plugin.editFile(targetFile, (lines) => {
      const next = splitLines(plan.nextContent);
      lines.splice(0, lines.length, ...next);
      return 1;
    });
  }
  const foldRes = applyTidyFolds(plugin, targetFile, plan.settledFoldLines);
  if (!plan.orderChanged && !foldRes.foldedLines.length) {
    new OB.Notice(t("spiral.tidy_already_clean"), 2200);
    return { changed: false };
  }

  plugin._lastTidy = {
    path: targetFile.path,
    dayKey: resolvedDayKey,
    beforeContent: raw,
    afterHash: normHash(plan.nextContent),
    foldedSpecs: foldRes.foldedSpecs,
    orderChanged: plan.orderChanged,
  };
  plugin.pastDayCache?.delete?.(resolvedDayKey);
  plugin.sound?.("tick");
  await (view?.render ? view.render({ force: true }) : plugin.refresh?.());

  const msg = plan.orderChanged && foldRes.foldedLines.length
    ? t("spiral.tidy_done_folded_tpl", { v0: plan.movedCount, v1: foldRes.foldedLines.length })
    : plan.orderChanged
      ? t("spiral.tidy_done_tpl", { v0: plan.movedCount })
      : t("spiral.tidy_folded_only_tpl", { v0: foldRes.foldedLines.length });
  showTidyNotice(plugin, view, msg);
  return { changed: true, movedCount: plan.movedCount, foldedCount: foldRes.foldedLines.length };
}

/**
 * Undo the most recent Tidy action if the note text still matches Tidy's output hash.
 */
export async function undoLastTidy(plugin, view = null) {
  const snap = plugin._lastTidy;
  if (!snap) return false;
  const file = plugin.app?.vault?.getAbstractFileByPath?.(snap.path);
  if (!isVaultFile(file)) {
    plugin._lastTidy = null;
    return false;
  }
  const cur = await plugin.readLiveContent(file);
  if (normHash(cur) !== snap.afterHash) {
    plugin._lastTidy = null;
    new OB.Notice(t("spiral.tidy_undo_stale"), 3200);
    return false;
  }
  if (snap.orderChanged) {
    await plugin.editFile(file, (lines) => {
      const prev = splitLines(snap.beforeContent);
      lines.splice(0, lines.length, ...prev);
      return 1;
    });
  }
  restoreTidyFolds(plugin, file, snap.foldedSpecs);
  plugin._lastTidy = null;
  plugin.pastDayCache?.delete?.(snap.dayKey);
  plugin.sound?.("tick");
  await (view?.render ? view.render({ force: true }) : plugin.refresh?.());
  new OB.Notice(t("spiral.tidy_undone"), 2200);
  return true;
}

/**
 * Open `file` at `line` in a sibling right split leaf, reusing an existing split leaf showing `file`.
 */
export async function openLineInRightSplit(plugin, file, line) {
  const ws = plugin.app?.workspace;
  if (!ws) return;
  const rootLeaves = [];
  if (typeof ws.iterateRootLeaves === "function") {
    ws.iterateRootLeaves((lf) => { rootLeaves.push(lf); });
  }
  const primaryGroup = rootLeaves[0]?.parent ?? rootLeaves[0] ?? null;
  const existingRight = rootLeaves.find(
    (lf) => (lf.parent ?? lf) !== primaryGroup && lf?.view?.file?.path === file.path,
  );
  if (existingRight) {
    ws.setActiveLeaf?.(existingRight, { focus: true });
    await plugin.openLine(file, line, existingRight);
    return;
  }
  const splitLeaf = ws.getLeaf?.("split", "vertical") || ws.getLeaf?.(false);
  if (splitLeaf) await plugin.openLine(file, line, splitLeaf);
}

/**
 * Focus the currently running Pomodoro task or first open manual DOING task;
 * falls back to toggling 1-hour Focus Now when none is active.
 */
export async function focusActiveTask(plugin, view = null) {
  let targetView = view;
  if (!targetView) {
    await plugin.activate?.(false);
    targetView = plugin.views?.()[0] || null;
  }
  if (!targetView) return null;

  const file = plugin.todayFile?.();
  if (!isVaultFile(file)) return targetView.toggleFocusNow?.();

  const eff = typeof plugin.readEffectiveJournal === "function"
    ? await plugin.readEffectiveJournal(file, { live: true })
    : { content: await plugin.readLiveContent(file) };
  const items = parseJournal(eff?.content || "", plugin.settings);
  const todayKey = plugin.today().format(plugin.settings.format);
  const auto = plugin.autoKeys?.(todayKey) || new Set();
  const activePomo = plugin.settings.pomodoro?.active;
  const pomoTask = activePomo && activePomo.dayKey === todayKey ? activePomo.task : null;

  let hit = null;
  if (pomoTask) {
    hit = items.find((it) => (
      it.kind === "task"
      && ((pomoTask.blockId && it.mirror?.blockId === pomoTask.blockId) || (pomoTask.key && workKey(it.label) === pomoTask.key))
    )) || null;
  }
  if (!hit) {
    hit = items.find((it) => it.kind === "task" && it.state === "open" && it.doing && !it.container && !it.substep && !isAutoTask(it, auto)) || null;
  }
  if (hit && canFocusItem(hit)) {
    if (targetView.offset !== 0) targetView.offset = 0;
    return targetView.focusOnItem?.(hit, todayKey);
  }
  return targetView.toggleFocusNow?.();
}
