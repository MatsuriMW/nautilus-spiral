import * as OB from "obsidian";
import { PRO_BUILD_DATE, PRO_PURCHASE_URL } from "../../core/license.js";
import { t } from "../../i18n/index.js";

/**
 * Modal for inspecting Pro preview/license status, opening the purchase page, and activating an offline key.
 */
export class ProModal extends OB.Modal {
  constructor(app, plugin, { scope = "review", onChanged = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.proScope = scope;
    this.onChanged = onChanged;
  }

  onOpen() {
    this._render();
  }

  _statusText(pro, st) {
    if (pro.mode === "licensed") {
      return t("pro.status_licensed_tpl", { v0: pro.updatesUntil, v1: PRO_BUILD_DATE });
    }
    if (pro.mode === "update_expired") {
      return t("pro.status_update_expired_tpl", { v0: pro.updatesUntil, v1: PRO_BUILD_DATE });
    }
    if (st?.grant?.status === "invalid") {
      return t("pro.status_invalid");
    }
    return t("pro.status_preview_tpl", { v0: pro.trialDaysLeft });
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
    const badgeCls = pro.mode === "licensed" ? "naut-pro-badge is-active" : "naut-pro-badge";
    const badgeKey = pro.mode === "licensed"
      ? "pro.badge_active"
      : pro.mode === "update_expired"
        ? "pro.badge_expired"
        : "pro.badge_preview";
    card.createSpan({ cls: badgeCls, text: t(badgeKey) });
    card.createDiv({ cls: "naut-pro-status", text: this._statusText(pro, st) });
    card.createDiv({ cls: "naut-pro-terms", text: t("pro.terms_note") });

    const msgEl = contentEl.createDiv({ cls: "naut-pro-msg" });

    contentEl.createDiv({ cls: "naut-pro-lbl", text: t("pro.input_label") });
    const input = contentEl.createEl("textarea", {
      cls: "naut-pro-input",
      attr: { rows: "3", spellcheck: "false", placeholder: "NSPRO-..." },
    });
    if (st.key) input.value = st.key;

    const actions = contentEl.createDiv({ cls: "naut-pro-actions" });
    const buyBtn = actions.createEl("button", { text: t("pro.buy_early_bird"), attr: { type: "button" } });
    buyBtn.onclick = () => this.plugin.host?.openExternalUrl?.(PRO_PURCHASE_URL);

    if (st.key) {
      const clearBtn = actions.createEl("button", { text: t("pro.remove_key"), attr: { type: "button" } });
      clearBtn.onclick = async () => {
        await this.plugin.clearProLicense?.();
        this.onChanged?.();
        this._render();
        new OB.Notice(t("pro.key_removed"));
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
      activateBtn.disabled = true;
      try {
        const res = await this.plugin.activateProLicense?.(raw);
        if (res?.status === "active") {
          this.onChanged?.();
          new OB.Notice(t("pro.activated_notice_tpl", { v0: res.updatesUntil }));
          this._render();
        } else if (res?.status === "update_expired") {
          this.onChanged?.();
          msgEl.setText(t("pro.err_update_expired_tpl", { v0: res.updatesUntil, v1: PRO_BUILD_DATE }));
          this._render();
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
    this.contentEl.empty();
  }
}
