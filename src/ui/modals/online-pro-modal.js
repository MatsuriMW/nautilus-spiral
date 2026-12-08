import * as OB from "obsidian";
import { PRO_BUILD_DATE } from "../../core/license.js";
import { t } from "../../i18n/index.js";
import { ONLINE_PRO_KEY } from "../../host/pro-activation.js";

const EMAIL_STRICT_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const ERROR_MESSAGES = {
  license_not_found: "pro.online_err_owner",
  invalid_email: "pro.online_err_input",
  invalid_redemption_code: "pro.online_err_input",
  invalid_verification_code: "pro.online_err_code",
  resend_wait: "pro.online_err_wait",
  rate_limited: "pro.online_err_wait",
  device_limit: "pro.online_err_limit",
  email_verification_required: "pro.online_err_expired",
  storage_error: "pro.err_save",
};

export class OnlineProModal extends OB.Modal {
  constructor(plugin, { code = "", onChanged = null } = {}) {
    super(plugin.app);
    this.plugin = plugin;
    this.client = plugin.proActivation;
    this.code = code;
    this.onChanged = onChanged;
    this.email = "";
    this.challenge = "";
    this.otp = "";
    this.token = "";
    this.devices = [];
    this.closed = false;
  }

  async onOpen() {
    const binding = await this.client.read();
    this.email = binding?.email || "";
    this.code ||= binding?.code || "";
    this.currentDevice = binding?.device || (await this.client.deviceId?.()) || "";
    if (!this.closed) this.render();
  }

  onClose() {
    this.closed = true;
    this.contentEl.empty();
  }

  field(label, field, attrs = {}) {
    const row = this.contentEl.createEl("label", { cls: "naut-pro-lbl", text: t(label) });
    const input = row.createEl("input", { cls: "naut-pro-input", attr: attrs });
    input.value = this[field];
    input.addEventListener("input", () => { this[field] = input.value; });
    return input;
  }

  action(parent, key, action, cta = false) {
    const button = parent.createEl("button", { cls: cta ? "mod-cta" : undefined, text: t(key), attr: { type: "button" } });
    button.onclick = async () => {
      if (this.busy) return;
      this.busy = true;
      button.disabled = true;
      this.message.setText("");
      try { await action(); }
      catch (error) {
        if (error?.code === "email_verification_required") {
          this.token = "";
          this.challenge = "";
          this.otp = "";
          if (!this.closed) this.render();
        }
        this.message?.setText(t(ERROR_MESSAGES[error.code] || "pro.online_unavailable"));
      } finally {
        this.busy = false;
        button.disabled = false;
      }
    };
  }

  async updateDevices() {
    const result = await this.client.devices(this.token);
    this.devices = Array.isArray(result?.devices) ? result.devices : [];
    if (!this.closed) this.render();
  }

  async changed() {
    const access = await this.plugin.refreshOnlinePro();
    this.plugin.refreshReviewViews?.();
    this.onChanged?.();
    return access;
  }

  render() {
    this.contentEl.empty();
    this.modalEl.addClass("naut-pro-modal");
    this.contentEl.createDiv({ cls: "naut-fm-title", text: t("pro.online_title") });
    this.message = this.contentEl.createDiv({ cls: "naut-pro-msg", attr: { role: "status" } });
    if (this.token) {
      const list = this.contentEl.createDiv({ cls: "naut-pro-card" });
      list.createDiv({ text: t("pro.online_devices") });
      for (const device of this.devices) {
        const row = list.createDiv({ cls: "naut-pro-actions" });
        const name = device.name || t("pro.online_device");
        row.createSpan({ text: device.id === this.currentDevice ? t("pro.online_current_device_tpl", { v0: name }) : name });
        this.action(row, "pro.online_unbind", async () => {
          await this.client.unbind(this.token, device.id);
          if (device.id === this.currentDevice) await this.client.clear?.();
          await this.updateDevices();
          await this.changed();
        });
      }
      const actions = this.contentEl.createDiv({ cls: "naut-pro-actions" });
      this.action(actions, "pro.online_bind", async () => {
        const binding = await this.client.bind(this.token, this.code, this.email);
        this.currentDevice = binding?.device || this.currentDevice;
        const access = await this.changed();
        const resolved = access || (binding?.updatesUntil
          ? { mode: PRO_BUILD_DATE <= binding.updatesUntil ? "licensed" : "update_expired", updatesUntil: binding.updatesUntil }
          : null);
        if (resolved?.mode === "update_expired") {
          new OB.Notice(t("pro.status_update_expired_tpl", { v0: resolved.updatesUntil, v1: PRO_BUILD_DATE }));
        } else if (resolved?.mode === "licensed") {
          new OB.Notice(t("pro.activated_notice_tpl", { v0: resolved.updatesUntil }));
        }
        this.close();
      }, true);
      return;
    }
    const codeInput = this.field("pro.online_key", "code", { spellcheck: "false", autocomplete: "off" });
    const emailInput = this.field("pro.online_email", "email", { type: "email", autocomplete: "email" });
    if (this.challenge) {
      codeInput.readOnly = true;
      emailInput.readOnly = true;
      this.field("pro.online_otp", "otp", { autocomplete: "one-time-code", inputmode: "numeric", maxlength: "6" });
    }
    const actions = this.contentEl.createDiv({ cls: "naut-pro-actions" });
    if (this.challenge) {
      const editBtn = actions.createEl("button", { text: t("pro.online_edit_input"), attr: { type: "button" } });
      editBtn.onclick = () => {
        this.challenge = "";
        this.otp = "";
        this.render();
      };
    }
    this.action(actions, this.challenge ? "pro.online_resend" : "pro.online_send", async () => {
      this.code = this.code.replace(/\s+/g, "");
      this.email = this.email.trim();
      if (!ONLINE_PRO_KEY.test(this.code) || !EMAIL_STRICT_RE.test(this.email) || !emailInput.validity.valid) {
        this.message.setText(t("pro.online_err_input"));
        return;
      }
      const result = await this.client.request(this.code, this.email);
      this.challenge = result.challenge;
      this.otp = "";
      this.render();
      this.message.setText(t("pro.online_sent"));
    }, !this.challenge);
    if (this.challenge) this.action(actions, "pro.online_verify", async () => {
      const otp = this.otp.trim();
      if (!/^\d{6}$/.test(otp)) {
        this.message.setText(t("pro.online_err_code"));
        return;
      }
      const result = await this.client.verify(this.challenge, otp);
      this.token = result.token;
      await this.updateDevices();
    }, true);
  }
}
