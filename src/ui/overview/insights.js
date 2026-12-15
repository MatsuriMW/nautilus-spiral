import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { f1 } from "../../core/overview.js";
import {
  buildFindings,
  buildSuggestions,
  formatCorrSummary,
  formatOverviewSuggestionMarkdown,
} from "../../core/overview-analysis.js";
import { assessOverviewDefaultView } from "../../core/review-maturity.js";
import { svgEl } from "../dom-helpers.js";

/**
 * Obsidian Modal to rename (or clear back to auto-name) a detected rhythm phase.
 */
export function openPhaseRenameModal(app, phase, days, onSave) {
  if (!app || !phase) return;
  const modal = new OB.Modal(app);
  modal.titleEl.setText(t("overview.phase_modal_title"));
  modal.contentEl.createDiv({
    cls: "naut-ov-daymeta",
    text: `${days[phase.a]?.date || ""} → ${days[phase.b]?.date || ""} (${phase.b - phase.a + 1}${t("overview.days_suffix")})`,
  });
  const input = modal.contentEl.createEl("input", {
    cls: "naut-ov-modal-input",
    attr: { type: "text", value: phase.name || "", placeholder: t("overview.phase_modal_ph") },
  });
  const foot = modal.contentEl.createDiv({ cls: "naut-ov-modal-foot" });
  const resetBtn = foot.createEl("button", { text: t("overview.phase_modal_reset"), attr: { type: "button" } });
  const cancelBtn = foot.createEl("button", { text: t("modals.cancel"), attr: { type: "button" } });
  const okBtn = foot.createEl("button", { cls: "mod-cta", text: t("overview.save"), attr: { type: "button" } });

  const commit = (val) => {
    modal.close();
    onSave(String(val || "").trim());
  };
  resetBtn.onclick = () => commit("");
  cancelBtn.onclick = () => modal.close();
  okBtn.onclick = () => commit(input.value);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); commit(input.value); }
  });
  modal.open();
  input.focus();
  input.select();
}

function appendSparkline(parent, doc, vals, flags = []) {
  const ok = (vals || []).filter((v) => v != null);
  if (!ok.length) return;
  const W = 120, H = 28;
  const lo = Math.min(...ok), hi = Math.max(...ok);
  const sx = W / Math.max(1, vals.length - 1);
  const yOf = (v) => H - 3 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * (H - 6);
  const svg = svgEl("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: "naut-ov-spark" }, parent, doc);
  let d = "";
  let pen = false;
  vals.forEach((v, i) => {
    if (v == null) { pen = false; return; }
    d += `${pen ? "L" : "M"}${f1(i * sx)},${f1(yOf(v))}`;
    pen = true;
  });
  if (d) svgEl("path", { d, class: "naut-ov-spark-line" }, svg, doc);
  vals.forEach((v, i) => {
    if (flags[i] && v != null) {
      svgEl("circle", { cx: f1(i * sx), cy: f1(yOf(v)), r: "2.4", class: "naut-ov-spark-dot" }, svg, doc);
    }
  });
}

/**
 * Render the top "This Period's Findings" strip.
 */
export function renderFindingsSection(sectionEl, state, plugin, callbacks) {
  const doc = sectionEl.ownerDocument;
  sectionEl.empty();
  const days = state.model?.days || [];
  if (!days.length || assessOverviewDefaultView(days).stage === "seed") {
    sectionEl.classList?.add?.("is-hidden");
    return;
  }
  sectionEl.classList?.remove?.("is-hidden");

  const r0 = Math.max(0, state.end - state.N + 1);
  const rDays = days.slice(r0, state.end + 1);
  const list = buildFindings(
    rDays,
    days,
    state.phases || [],
    state.anomalies || new Map(),
    state.correlations || [],
    state.meta,
    plugin.settings,
  );
  const visible = state.allFind ? list : list.slice(0, 3);

  const head = sectionEl.createDiv({ cls: "naut-ov-find-h" });
  head.createEl("b", { text: t("overview.findings_title") });
  if (!state.findingsOpen) {
    head.createSpan({
      cls: "naut-ov-find-preview",
      text: list.length ? list[0].title : t("overview.findings_empty"),
    });
  } else {
    head.createSpan({ cls: "naut-ov-daymeta", text: `${rDays[0].date} → ${rDays[rDays.length - 1].date}` });
  }
  const headActs = head.createSpan({ cls: "naut-ov-find-acts" });
  if (list.length) {
    headActs.createSpan({ cls: "naut-ov-daymeta", text: t("overview.findings_summary_tpl", { v0: list.length }) });
    if (state.findingsOpen && list.length > 3) {
      const moreBtn = headActs.createEl("button", {
        cls: "naut-mini-btn",
        text: state.allFind ? t("overview.collapse") : t("overview.findings_more_tpl", { v0: list.length - 3 }),
        attr: { type: "button" },
      });
      moreBtn.onclick = () => callbacks.onToggleAllFind?.();
    }
    const toggleBtn = headActs.createEl("button", {
      cls: "naut-mini-btn",
      text: state.findingsOpen ? t("overview.collapse") : t("overview.expand"),
      attr: { type: "button" },
    });
    toggleBtn.onclick = () => callbacks.onToggleFindingsOpen?.();
  }

  if (!state.findingsOpen) return;

  const grid = sectionEl.createDiv({ cls: "naut-ov-find-grid" });
  if (!visible.length) {
    grid.createDiv({ cls: "naut-ov-daymeta", text: t("overview.findings_empty") });
    return;
  }

  for (const item of visible) {
    const card = grid.createDiv({ cls: "naut-ov-find" });
    card.createDiv({ cls: "naut-ov-find-t", text: item.title });
    card.createDiv({ cls: "naut-ov-find-d", text: item.desc });
    appendSparkline(card, doc, item.sparkVals, item.sparkFlags);
    if (item.btn && item.action) {
      const btn = card.createEl("button", { cls: "naut-mini-btn", text: item.btn, attr: { type: "button" } });
      btn.onclick = () => callbacks.onFindingAction?.(item.action);
    }
  }
}

/**
 * Render the "Things You Can Adjust" suggestions card with direct plugin actions.
 */
export function renderSuggestionsCard(cardEl, state, plugin, callbacks) {
  cardEl.empty();
  cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h", text: t("overview.suggs_title") });
  const days = state.model?.days || [];
  if (!days.length) return;
  const rDays = days.slice(Math.max(0, state.end - state.N + 1), state.end + 1);
  const list = buildSuggestions(rDays, state.model?.nudges || [], state.model?.dayStartMin ?? 420);

  if (!list.length) {
    cardEl.createDiv({ cls: "naut-ov-sugg", text: t("overview.suggs_too_few") });
    return;
  }

  for (const s of list) {
    const box = cardEl.createDiv({ cls: "naut-ov-sugg" + (s.mark ? " is-mark" : "") });
    box.createDiv({ cls: "naut-ov-sugg-t", text: s.title });
    box.createDiv({ cls: "naut-ov-sugg-why", text: s.why });
    if (s.warn) box.createDiv({ cls: "naut-ov-sugg-warn", text: `⚠ ${s.warn}` });

    const acts = box.createDiv({ cls: "naut-ov-sugg-actions" });
    if (s.win) {
      const b = acts.createEl("button", { text: t("overview.sugg_btn_win"), attr: { type: "button" } });
      b.onclick = () => callbacks.onShowWindow?.(s.win);
    }
    if (s.applyNudge) {
      const b = acts.createEl("button", { text: t("overview.sugg_btn_apply_nudge"), attr: { type: "button" } });
      b.onclick = () => callbacks.onApplyNudge?.(s.applyNudge);
    }
    if (s.expText) {
      const b = acts.createEl("button", { text: t("overview.sugg_btn_exp"), attr: { type: "button" } });
      b.onclick = () => callbacks.onAddExp?.(days[days.length - 1].date, s.expText);
    }
    if (s.filterAi) {
      const b = acts.createEl("button", { text: t("overview.sugg_btn_ai"), attr: { type: "button" } });
      b.onclick = () => callbacks.onFilterAi?.();
    }
    const writeBtn = acts.createEl("button", { text: t("overview.sugg_btn_write"), attr: { type: "button" } });
    writeBtn.onclick = () => {
      const md = formatOverviewSuggestionMarkdown(rDays, s);
      plugin.appendOverviewReviewNote?.(md);
    };
  }
}

/**
 * Render the "Behavior Correlations" advanced card.
 */
export function renderCorrCard(cardEl, state, callbacks) {
  cardEl.empty();
  const days = state.model?.days || [];
  if (assessOverviewDefaultView(days).stage === "seed") {
    cardEl.classList?.add?.("is-hidden");
    return;
  }
  cardEl.classList?.remove?.("is-hidden");
  cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h", text: t("overview.corr_title") });
  const cs = state.correlations || [];

  for (const c of cs) {
    const row = cardEl.createDiv({ cls: "naut-ov-corr" + (c.enough ? "" : " is-weak") });
    const top = row.createDiv();
    top.appendText(c.title);
    if (!c.enough) {
      top.appendText(" ");
      top.createSpan({ cls: "naut-pill naut-ov-tag", text: t("overview.corr_small_sample") });
    }
    row.createDiv({ cls: "naut-ov-daymeta", text: formatCorrSummary(c) });
    const btn = row.createEl("button", {
      cls: "naut-mini-btn",
      text: t("overview.corr_btn_hl_tpl", { v0: c.aName }),
      attr: { type: "button" },
    });
    btn.disabled = !c.days.length;
    btn.onclick = () => callbacks.onHighlight?.(c.days, c.aName);
  }
  cardEl.createDiv({ cls: "naut-ov-note", text: t("overview.corr_footer_tpl", { v0: days.length }) });
}

/**
 * Render the "Experiments / Changes" advanced card.
 */
export function renderExpCard(cardEl, state, callbacks) {
  cardEl.empty();
  cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h", text: t("overview.exp_title") });
  const days = state.model?.days || [];
  const fd = days[state.focus]?.date || "";
  const exps = state.meta?.exps || [];

  if (!exps.length) {
    cardEl.createDiv({ cls: "naut-ov-daymeta is-faint", text: t("overview.exp_empty") });
  } else {
    exps.forEach((e, j) => {
      const li = cardEl.createDiv({ cls: "naut-ov-li" });
      li.createSpan({ cls: "naut-ov-item-t", text: e.date });
      li.createSpan({ cls: "naut-ov-item-lbl", text: e.text, attr: { title: e.text } });
      const cmpBtn = li.createEl("button", { cls: "naut-mini-btn", text: t("overview.exp_cmp"), attr: { type: "button" } });
      cmpBtn.onclick = () => callbacks.onCompareExp?.(j);
      const delBtn = li.createEl("button", { cls: "naut-mini-btn", text: t("overview.del"), attr: { type: "button" } });
      delBtn.onclick = () => callbacks.onDeleteExp?.(j);
    });
  }

  const row = cardEl.createDiv({ cls: "naut-ov-addrow" });
  const dInp = row.createEl("input", { attr: { type: "date", value: fd } });
  const tInp = row.createEl("input", { cls: "is-grow", attr: { type: "text", placeholder: t("overview.exp_ph") } });
  const addBtn = row.createEl("button", { cls: "naut-mini-btn", text: t("overview.exp_add"), attr: { type: "button" } });
  addBtn.onclick = () => {
    const date = dInp.value, text = tInp.value.trim();
    if (!date || !text) { new OB.Notice(t("overview.exp_need_input")); return; }
    callbacks.onAddExp?.(date, text);
  };
}

/**
 * Render the "Context Spans" advanced card.
 */
export function renderCtxCard(cardEl, state, callbacks) {
  cardEl.empty();
  cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h", text: t("overview.ctx_title") });
  const days = state.model?.days || [];
  const fd = days[state.focus]?.date || "";
  const ctxs = state.meta?.ctx || [];

  if (!ctxs.length) {
    cardEl.createDiv({ cls: "naut-ov-daymeta is-faint", text: t("overview.ctx_empty") });
  } else {
    ctxs.forEach((c, j) => {
      const li = cardEl.createDiv({ cls: "naut-ov-li" });
      li.createSpan({ cls: "naut-ov-item-t", text: `${c.from.slice(5)}→${c.to.slice(5)}` });
      li.createSpan({ cls: "naut-ov-item-lbl", text: c.label, attr: { title: c.label } });
      const cmpBtn = li.createEl("button", { cls: "naut-mini-btn", text: t("overview.ctx_cmp"), attr: { type: "button" } });
      cmpBtn.onclick = () => callbacks.onCompareCtx?.(j);
      const delBtn = li.createEl("button", { cls: "naut-mini-btn", text: t("overview.del"), attr: { type: "button" } });
      delBtn.onclick = () => callbacks.onDeleteCtx?.(j);
    });
  }

  const row = cardEl.createDiv({ cls: "naut-ov-addrow" });
  const fromInp = row.createEl("input", { attr: { type: "date", value: fd } });
  const toInp = row.createEl("input", { attr: { type: "date", value: fd } });
  const lblInp = row.createEl("input", { cls: "is-grow", attr: { type: "text", placeholder: t("overview.ctx_ph") } });
  const addBtn = row.createEl("button", { cls: "naut-mini-btn", text: t("overview.ctx_add"), attr: { type: "button" } });
  addBtn.onclick = () => {
    let from = fromInp.value, to = toInp.value;
    const label = lblInp.value.trim();
    if (!from || !to || !label) { new OB.Notice(t("overview.ctx_need_input")); return; }
    if (to < from) [from, to] = [to, from];
    callbacks.onAddCtx?.(from, to, label);
  };
}

/**
 * Render the "My Goals" advanced card.
 */
export function renderGoalCard(cardEl, state, callbacks) {
  cardEl.empty();
  cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h", text: t("overview.goal_title") });
  const g = state.meta?.goals || {};
  const form = cardEl.createDiv({ cls: "naut-ov-goal-form" });

  const makeTimeInput = (parent, key, val) => {
    const inp = parent.createEl("input", { attr: { type: "time", value: val || "" } });
    inp.onchange = () => callbacks.onSetGoal?.(key, inp.value);
    return inp;
  };

  const lEnd = form.createEl("label", { text: `${t("overview.goal_end_lbl")} ` });
  makeTimeInput(lEnd, "end", g.end);

  const lStart = form.createEl("label", { text: `${t("overview.goal_start_lbl")} ` });
  makeTimeInput(lStart, "start", g.start);

  const lMain = form.createEl("label", { text: `${t("overview.goal_main_lbl")} ` });
  makeTimeInput(lMain, "mainFrom", g.mainFrom);
  lMain.appendText(" – ");
  makeTimeInput(lMain, "mainTo", g.mainTo);

  form.createDiv({ cls: "naut-ov-note", text: t("overview.goal_note") });
}
