import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { normalizeSpiralJournalPolicy } from "../../core/constants.js";
import { trimSlash } from "../../core/tokens.js";
import {
  detectObsidianDailyTemplatePath,
  normalizeSpiralPromptDay,
  resolveSpiralTemplateFile,
  spiralExtractHeadings,
} from "../../core/welcome-guide.js";

const _fallbackJournalPromptState = {};

/**
 * Return cross-plugin shared state tracking dismissed daily-note setup prompts per vault.
 */
export function getSharedJournalPromptState(app) {
  const host = typeof window !== "undefined" ? window : _fallbackJournalPromptState;
  const store = (host.__obSharedJournalPromptState ||= {});
  const key = app?.vault?.getName?.() || "__default__";
  return (store[key] ||= { modalPromise: null, dismissedDay: "" });
}

/**
 * Fuzzy picker modal to select any vault markdown file as a daily note template.
 */
export class VaultTemplatePickerModal extends OB.FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder(t("modals.type_template_path_or_note"));
  }

  getItems() {
    const files = this.app?.vault?.getMarkdownFiles?.() || [];
    return [...files].sort((a, b) => a.path.localeCompare(b.path));
  }

  getItemText(file) { return file.path; }
  onChooseItem(file) { this.onChoose?.(file); }
}

/**
 * Shared daily-note creation and Agent Deck AI log placement setup wizard.
 */
export class SpiralJournalSetupModal extends OB.Modal {
  constructor(app, plugin, { day = "", targetPath = "", initialPolicy = null, onResolve = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.day = normalizeSpiralPromptDay(day);
    this.targetPath = targetPath;
    this.onResolve = onResolve;
    this._settled = false;
    this._userPickedPlacement = false;
    this._headings = [];
    this._hasAiToken = false;
    this._headingsReq = 0;
    const base = initialPolicy || plugin?.getJournalPolicy?.() || {};
    this.state = normalizeSpiralJournalPolicy(base, { legacyAutoCreate: plugin?.settings?.autoCreateJournal !== false });
    if (this.state.configured && base?.aiPlacement) this._userPickedPlacement = true;
  }

  noteExists() {
    return Boolean(this.targetPath && this.app?.vault?.getAbstractFileByPath?.(this.targetPath));
  }

  onOpen() {
    this.modalEl?.addClass?.("naut-jsetup");
    this.render();
    this.refreshHints();
  }

  onClose() {
    this.contentEl.empty();
    if (!this._settled) {
      this._settled = true;
      const shared = getSharedJournalPromptState(this.app);
      if (this.day && !this.noteExists()) shared.dismissedDay = this.day;
      this.onResolve?.({ saved: false, dismissed: true });
    }
  }

  settle(res) {
    if (this._settled) return;
    this._settled = true;
    this.onResolve?.(res);
    this.close();
  }

  async refreshHints({ autoSuggestPlaceholder = true } = {}) {
    const req = ++this._headingsReq;
    let raw = "";
    if (this.state.templateSource === "custom") {
      raw = this.state.templateText || "";
    } else if (this.state.templateSource === "file" || this.state.templateSource === "obsidian") {
      const p = this.state.templateSource === "file" ? this.state.templatePath : detectObsidianDailyTemplatePath(this.app);
      const f = p ? resolveSpiralTemplateFile(this.app, p) : null;
      if (f) { try { raw = await this.app.vault.read(f); } catch { raw = ""; } }
    }
    if (req !== this._headingsReq) return;
    this._headings = spiralExtractHeadings(raw);
    this._hasAiToken = /\{\{\s*ai\s*\}\}|<!--\s*agent-deck:ai-anchor\s*-->/i.test(raw);
    if (autoSuggestPlaceholder && !this._userPickedPlacement && this.state.mode === "auto") {
      if (this._hasAiToken) this.state.aiPlacement = "placeholder";
      else if (this.state.aiPlacement === "placeholder") this.state.aiPlacement = "bottom";
    }
    this.renderPlacement();
  }

  render() {
    const el = this.contentEl;
    el.empty();
    const hasDeck = !!this.plugin?.agentDeck?.();
    const obsTpl = detectObsidianDailyTemplatePath(this.app);
    const exists = this.noteExists();

    const head = el.createDiv({ cls: "naut-jsetup-head" });
    head.createEl("h3", { text: exists ? t("modals.configure_daily_note_creation") : t("modals.today_s_daily_note_doesn") });
    head.createEl("p", {
      cls: "naut-jsetup-why",
      text: hasDeck
        ? t("modals.nautilus_spiral_uses_today_s")
        : t("modals.nautilus_spiral_needs_today_s"),
    });
    if (this.targetPath) head.createDiv({ cls: "naut-jsetup-path", text: t("modals.today_s_note_path_tpl", { v0: this.targetPath }) });

    const s1 = el.createDiv({ cls: "naut-jsetup-sec" });
    s1.createDiv({ cls: "naut-jsetup-lbl", text: t("modals.1_when_today_s_note") });
    const grid = s1.createDiv({ cls: "naut-jsetup-choices" });
    const addChoice = (mode, title, desc) => {
      const b = grid.createEl("button", { cls: "naut-jsetup-choice" + (this.state.mode === mode ? " is-on" : ""), attr: { type: "button" } });
      b.createDiv({ cls: "naut-jsetup-choice-t", text: title });
      b.createDiv({ cls: "naut-jsetup-choice-d", text: desc });
      b.onclick = () => { if (this.state.mode !== mode) { this.state.mode = mode; this.render(); this.refreshHints(); } };
    };
    addChoice("auto", t("modals.create_automatically"), t("modals.create_today_s_note_using"));
    addChoice("manual", t("modals.i_ll_create_it_manually"), t("modals.don_t_pre_create_a"));

    if (this.state.mode === "auto") {
      const s2 = el.createDiv({ cls: "naut-jsetup-sec" });
      s2.createDiv({ cls: "naut-jsetup-lbl", text: t("modals.2_template_for_auto_created") });
      const seg = s2.createDiv({ cls: "naut-jsetup-seg" });
      const opts = [
        ["obsidian", obsTpl ? t("modals.obsidian_template_tpl", { v0: obsTpl }) : t("modals.obsidian_template_none")],
        ["file", t("modals.pick_vault_file")],
        ["custom", t("modals.custom_text")],
        ["none", t("modals.blank_default")],
      ];
      for (const [id, lbl] of opts) {
        const b = seg.createEl("button", { cls: "naut-jsetup-segbtn" + (this.state.templateSource === id ? " is-on" : ""), text: lbl, attr: { type: "button" } });
        b.onclick = () => { this.state.templateSource = id; this.render(); this.refreshHints(); };
      }
      if (this.state.templateSource === "obsidian") {
        s2.createDiv({ cls: "naut-jsetup-hint", text: obsTpl ? t("modals.reads_and_expands_tpl", { v0: obsTpl }) : t("modals.no_daily_notes_or_periodic") });
      } else if (this.state.templateSource === "file") {
        const row = s2.createDiv({ cls: "naut-jsetup-filerow" });
        const inp = row.createEl("input", { type: "text", value: this.state.templatePath, attr: { placeholder: t("modals.template_path_e_g_templates") } });
        inp.oninput = () => { this.state.templatePath = trimSlash(inp.value); this.refreshHints(); };
        const pick = row.createEl("button", { text: t("modals.choose_file"), attr: { type: "button" } });
        pick.onclick = () => new VaultTemplatePickerModal(this.app, (f) => { this.state.templatePath = f.path; this.render(); this.refreshHints(); }).open();
      } else if (this.state.templateSource === "custom") {
        const ta = s2.createEl("textarea", { cls: "naut-jsetup-ta", attr: { rows: "5", placeholder: t("modals.date_date_yyyy_mm_dd") } });
        ta.value = this.state.templateText || "";
        ta.oninput = () => { this.state.templateText = ta.value; this.refreshHints(); };
        s2.createDiv({ cls: "naut-jsetup-hint", text: t("modals.supports_title_date_date_yyyy") });
      }
    }

    this._placeSec = el.createDiv({ cls: "naut-jsetup-sec" });
    this.renderPlacement();

    const foot = el.createDiv({ cls: "naut-jsetup-foot" });
    const later = foot.createEl("button", { text: exists ? t("modals.cancel") : t("modals.not_today"), attr: { type: "button" } });
    later.onclick = () => {
      const shared = getSharedJournalPromptState(this.app);
      if (this.day && !exists) shared.dismissedDay = this.day;
      this.settle({ saved: false, dismissed: true });
    };
    const ok = foot.createEl("button", {
      cls: "mod-cta",
      text: this.state.mode === "auto"
        ? (exists ? t("modals.save_settings") : t("modals.save_create_today_s_note"))
        : t("modals.remember_choice"),
      attr: { type: "button" },
    });
    ok.onclick = async () => {
      if (this.state.mode === "auto" && this.state.templateSource === "file" && !this.state.templatePath.trim()) this.state.templateSource = "none";
      const shared = getSharedJournalPromptState(this.app);
      shared.dismissedDay = "";
      const saved = await this.plugin?.updateJournalPolicy?.({ ...this.state, configured: true });
      this.settle({ saved: true, policy: saved || { ...this.state, configured: true } });
    };
  }

  renderPlacement() {
    const sec = this._placeSec;
    if (!sec) return;
    sec.empty();
    const hasDeck = !!this.plugin?.agentDeck?.();
    if (!hasDeck) { sec.style.display = "none"; return; }
    sec.style.display = "";
    const step = this.state.mode === "auto" ? "3" : "2";
    sec.createDiv({
      cls: "naut-jsetup-lbl",
      text: this.state.mode === "auto"
        ? t("modals.where_should_agent_deck_s_tpl", { v0: step })
        : t("modals.where_should_ai_logs_go_tpl", { v0: step }),
    });
    const seg = sec.createDiv({ cls: "naut-jsetup-seg" });
    for (const [id, lbl] of [
      ["bottom", t("modals.bottom")],
      ["top", t("modals.top")],
      ["after-heading", t("modals.under_heading")],
      ["placeholder", this._hasAiToken ? t("modals.at_ai_detected") : t("modals.at_ai")],
    ]) {
      const b = seg.createEl("button", { cls: "naut-jsetup-segbtn" + (this.state.aiPlacement === id ? " is-on" : ""), text: lbl, attr: { type: "button" } });
      b.onclick = () => { this._userPickedPlacement = true; this.state.aiPlacement = id; this.renderPlacement(); };
    }
    if (this.state.aiPlacement === "after-heading") {
      if (this._headings.length) {
        const sel = sec.createEl("select", { cls: "naut-jsetup-select" });
        if (!this.state.aiAnchorHeading) this.state.aiAnchorHeading = this._headings[0].raw;
        for (const h of this._headings) {
          const opt = sel.createEl("option", { value: h.raw, text: h.raw });
          if (h.raw === this.state.aiAnchorHeading || h.text === this.state.aiAnchorHeading) opt.selected = true;
        }
        sel.onchange = () => { this.state.aiAnchorHeading = sel.value; };
      } else {
        const inp = sec.createEl("input", { cls: "naut-jsetup-input", type: "text", value: this.state.aiAnchorHeading || "", attr: { placeholder: t("modals.heading_name_e_g_ai") } });
        inp.oninput = () => { this.state.aiAnchorHeading = inp.value.trim(); };
      }
      sec.createDiv({ cls: "naut-jsetup-hint", text: t("modals.falls_back_to_the_bottom") });
    }
  }
}

/**
 * Open the daily-note setup wizard once across plugins and return its resolution promise.
 */
export async function openStandaloneJournalSetupModal(plugin, { day = "", targetPath = "", manualTrigger = false } = {}) {
  const app = plugin?.app;
  if (!app) return { saved: false, dismissed: false };
  const shared = getSharedJournalPromptState(app);
  if (shared.modalPromise) return shared.modalPromise;
  const dayKey = normalizeSpiralPromptDay(day);
  if (!manualTrigger && dayKey && normalizeSpiralPromptDay(shared.dismissedDay) === dayKey) return { saved: false, dismissed: true };
  const initialPolicy = plugin.getJournalPolicy?.();
  shared.modalPromise = new Promise((resolve) => {
    new SpiralJournalSetupModal(app, plugin, { day: dayKey, targetPath, initialPolicy, onResolve: resolve }).open();
  }).finally(() => { shared.modalPromise = null; });
  return shared.modalPromise;
}
