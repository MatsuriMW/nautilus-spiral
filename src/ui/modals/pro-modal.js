import * as OB from "obsidian";
import { PRO_BUILD_DATE, PRO_PURCHASE_URL } from "../../core/license.js";
import { t } from "../../i18n/index.js";
import { ONLINE_PRO_KEY } from "../../host/pro-activation.js";
import { OnlineProModal } from "./online-pro-modal.js";

/**
 * Format label, CSS class, and tooltip text for the Review header Pro status pill across all access modes.
 * @param {{ mode?: string, updatesUntil?: string, trialDaysLeft?: number, trialStarted?: boolean } | null | undefined} pro
 */
export function formatProPillMeta(pro) {
  const mode = pro?.mode || "preview";
  if (pro?.reason) {
    const title = t(pro.reason === "device_unbound" ? "pro.online_unbound" : "pro.online_unavailable");
    return { text: t("pro.online_pending"), cls: "naut-rev-pro-pill is-locked", title };
  }
  if (mode === "licensed") {
    return {
      text: t("pro.pill_active"),
      cls: "naut-rev-pro-pill is-active",
      title: t("pro.status_licensed_tpl", { v0: pro.updatesUntil || "", v1: PRO_BUILD_DATE }),
    };
  }
  if (mode === "update_expired") {
    return {
      text: t("pro.pill_expired"),
      cls: "naut-rev-pro-pill is-locked",
      title: t("pro.status_update_expired_tpl", { v0: pro.updatesUntil || "", v1: PRO_BUILD_DATE }),
    };
  }
  if (mode === "locked") {
    return {
      text: t("pro.pill_locked"),
      cls: "naut-rev-pro-pill is-locked",
      title: t("pro.status_locked"),
    };
  }
  if (mode === "trial") {
    if (!pro?.trialStarted) {
      return {
        text: t("pro.pill_trial_first"),
        cls: "naut-rev-pro-pill",
        title: t("pro.status_trial_first"),
      };
    }
    return {
      text: t("pro.pill_trial_tpl", { v0: pro.trialDaysLeft ?? 14 }),
      cls: "naut-rev-pro-pill",
      title: t("pro.status_trial_tpl", { v0: pro.trialDaysLeft ?? 14 }),
    };
  }
  return {
    text: t("reviewView.pro_preview_pill"),
    cls: "naut-rev-pro-pill",
    title: t("reviewView.pro_preview_tip"),
  };
}

/**
 * Format localized status description for the current Pro license / trial state.
 * @param {{ mode?: string, reason?: string, updatesUntil?: string, trialDaysLeft?: number, trialStarted?: boolean } | null | undefined} pro
 * @param {{ grant?: { status?: string } } | null | undefined} st
 * @returns {string}
 */
export function formatProStatusText(pro, st) {
  if (pro?.reason === "device_unbound") return t("pro.online_unbound");
  if (pro?.reason === "service_unavailable") return t("pro.online_unavailable");
  if (pro?.mode === "licensed") {
    return t("pro.status_licensed_tpl", { v0: pro.updatesUntil, v1: PRO_BUILD_DATE });
  }
  if (pro?.mode === "update_expired") {
    return t("pro.status_update_expired_tpl", { v0: pro.updatesUntil, v1: PRO_BUILD_DATE });
  }
  if (st?.grant?.status === "invalid") {
    return t(st.grant.reason === "crypto_unavailable" ? "pro.err_crypto_unavailable" : "pro.status_invalid");
  }
  if (pro?.mode === "locked") {
    return t("pro.status_locked");
  }
  if (pro?.mode === "trial") {
    return pro.trialStarted
      ? t("pro.status_trial_tpl", { v0: pro.trialDaysLeft })
      : t("pro.status_trial_first");
  }
  return t("pro.status_preview_tpl", { v0: pro?.trialDaysLeft });
}

/**
 * Format badge class and label for the current Pro license / trial state.
 * @param {{ mode?: string, reason?: string, trialDaysLeft?: number, trialStarted?: boolean } | null | undefined} pro
 * @returns {{ cls: string, text: string }}
 */
export function formatProBadgeMeta(pro) {
  if (pro?.reason) return { cls: "naut-pro-badge is-locked", text: t("pro.online_pending") };
  if (pro?.mode === "licensed") return { cls: "naut-pro-badge is-active", text: t("pro.badge_active") };
  if (pro?.mode === "update_expired") return { cls: "naut-pro-badge is-locked", text: t("pro.badge_expired") };
  if (pro?.mode === "locked") return { cls: "naut-pro-badge is-locked", text: t("pro.badge_locked") };
  if (pro?.mode === "trial") {
    return {
      cls: "naut-pro-badge",
      text: pro.trialStarted
        ? t("pro.badge_trial_tpl", { v0: pro.trialDaysLeft })
        : t("pro.badge_trial_first"),
    };
  }
  return { cls: "naut-pro-badge", text: t("pro.badge_preview") };
}

/**
 * Modal for inspecting Pro preview/license status, opening the purchase page, and activating an offline key.
 */
export class ProModal extends OB.Modal {
  constructor(app, plugin, { scope = "review", onChanged = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.proScope = scope;
    this.onChanged = onChanged;
    this._draftKey = "";
    this._draftDirty = false;
  }

  _statusSig() {
    const pro = this.plugin.checkProScope?.(this.proScope);
    const st = this.plugin._proState;
    return JSON.stringify([pro?.mode, pro?.reason, pro?.updatesUntil, pro?.trialDaysLeft, pro?.trialStarted, Boolean(this.plugin._onlinePro), st?.key, st?.grant?.status]);
  }

  onOpen() {
    this._closed = false;
    this._draftKey = "";
    this._draftDirty = false;
    const beforeSig = this._statusSig();
    this._render();
    this.plugin.refreshOnlinePro?.().then(() => {
      if (!this._closed && this._statusSig() !== beforeSig) this._render();
    }).catch(() => {});
  }

  _statusText(pro, st) {
    return formatProStatusText(pro, st);
  }

  _badgeMeta(pro) {
    return formatProBadgeMeta(pro);
  }

  _render() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl.addClass("naut-pro-modal");

    const pro = this.plugin.checkProScope?.(this.proScope) || { mode: "preview", trialDaysLeft: 14, updatesUntil: "" };
    const st = this.plugin._proState || {};

    contentEl.createDiv({ cls: "naut-fm-title", text: t("pro.modal_title") });
    contentEl.createDiv({ cls: "naut-fm-sub", text: t("pro.modal_sub") });

    const card = contentEl.createDiv({ cls: "naut-pro-card" });
    const badge = this._badgeMeta(pro);
    card.createSpan({ cls: badge.cls, text: badge.text });
    card.createDiv({ cls: "naut-pro-status", text: this._statusText(pro, st) });
    card.createDiv({ cls: "naut-pro-terms", text: t("pro.terms_note") });

    const msgEl = (this._msgEl = contentEl.createDiv({ cls: "naut-pro-msg" }));

    contentEl.createDiv({ cls: "naut-pro-lbl", text: t("pro.input_label") });
    const input = contentEl.createEl("textarea", {
      cls: "naut-pro-input",
      attr: { rows: "3", spellcheck: "false", placeholder: "NSR-... / NSPRO-..." },
    });
    input.value = this._draftDirty ? this._draftKey : (st.key || "");

    const actions = contentEl.createDiv({ cls: "naut-pro-actions" });
    const buyBtn = actions.createEl("button", { text: t("pro.buy_early_bird"), attr: { type: "button" } });
    buyBtn.onclick = () => this.plugin.host?.openExternalUrl?.(PRO_PURCHASE_URL);
    if (typeof this.plugin.openProSettings === "function") {
      const settingsBtn = actions.createEl("button", { text: t("proPage.open_pro_settings_btn"), attr: { type: "button" } });
      settingsBtn.onclick = () => {
        this.close();
        this.plugin.openProSettings(this.proScope, this.onChanged);
      };
    }
    const openOnline = (code = "") => {
      this.close();
      new OnlineProModal(this.plugin, { code, onChanged: this.onChanged }).open();
    };
    if (this.plugin.proActivation) {
      const onlineBtn = actions.createEl("button", { text: t("pro.online_title"), attr: { type: "button" } });
      onlineBtn.onclick = () => openOnline();
    }

    if (st.key) {
      const clearBtn = actions.createEl("button", { text: t("pro.remove_key"), attr: { type: "button" } });
      clearBtn.onclick = async () => {
        if (!(await this.plugin.clearProLicense?.())) {
          msgEl.setText(t("pro.err_save"));
          return;
        }
        this._draftDirty = false;
        this._draftKey = "";
        await this.plugin.refreshOnlinePro?.().catch(() => {});
        this.onChanged?.();
        this._render();
        new OB.Notice(t("pro.key_removed"));
      };
    }
    if (this.plugin._onlinePro) {
      const clearOnlineBtn = actions.createEl("button", { text: t("pro.online_clear_binding"), attr: { type: "button" } });
      clearOnlineBtn.onclick = async () => {
        if (!(await this.plugin.clearOnlineProBinding?.())) {
          msgEl.setText(t("pro.err_save"));
          return;
        }
        this.onChanged?.();
        this._render();
        new OB.Notice(t("pro.online_binding_removed"));
      };
    }

    const spacer = actions.createDiv({ cls: "naut-pro-spacer" });
    spacer.setAttr("aria-hidden", "true");

    const activateBtn = actions.createEl("button", { cls: "mod-cta", text: t("pro.activate_btn"), attr: { type: "button" } });
    const runActivate = async () => {
      const raw = input.value.trim();
      if (!raw) {
        input.addClass("naut-bad-input");
        msgEl.setText(t("pro.err_empty"));
        input.focus();
        return;
      }
      const compact = raw.replace(/\s+/g, "");
      if (ONLINE_PRO_KEY.test(compact) && this.plugin.proActivation) {
        openOnline(compact);
        return;
      }
      activateBtn.disabled = true;
      try {
        const res = await this.plugin.activateProLicense?.(raw);
        if (res?.status === "active") {
          this._draftDirty = false;
          this._draftKey = "";
          this.onChanged?.();
          new OB.Notice(t("pro.activated_notice_tpl", { v0: res.updatesUntil }));
          this._render();
        } else if (res?.status === "update_expired") {
          this._draftDirty = false;
          this._draftKey = "";
          this.onChanged?.();
          this._render();
          this._msgEl?.setText(t("pro.err_update_expired_tpl", { v0: res.updatesUntil, v1: PRO_BUILD_DATE }));
        } else if (res?.status === "storage_error") {
          msgEl.setText(t("pro.err_save"));
        } else if (res?.reason === "crypto_unavailable") {
          msgEl.setText(t("pro.err_crypto_unavailable"));
        } else {
          input.addClass("naut-bad-input");
          msgEl.setText(t("pro.err_invalid_key"));
        }
      } finally {
        activateBtn.disabled = false;
      }
    };
    activateBtn.onclick = runActivate;
    input.addEventListener("input", () => {
      this._draftKey = input.value;
      this._draftDirty = true;
      input.removeClass("naut-bad-input");
      msgEl.setText("");
    });
    input.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        runActivate();
      }
    });
  }

  onClose() {
    this._closed = true;
    this.contentEl.empty();
  }
}
