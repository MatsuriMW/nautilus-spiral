import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { getHooks } from "../../core/hooks.js";
import { isValidDiscordWebhook } from "../../core/validation.js";
import { defaultHost, hasEncryptedSecretStore } from "../../host/desktop-adapter.js";
import { feedLinesFromSecret, normalizeFeedUrl } from "../../host/calendar-ical.js";

/**
 * Render the "Calendars & reminders" settings tab.
 */
export function renderCalendarsSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
  const macOS = host.isMacDesktop();

  if (macOS) {
    containerEl.createEl("h3", { text: t("settings.macos_calendar") });
    new OB.Setting(containerEl)
      .setName(t("settings.read_macos_calendar"))
      .setDesc(t("settings.place_events_from_the_calendar"))
      .addToggle((tgl) => tgl.setValue(!!s.calendar).onChange(async (v) => {
        s.calendar = v;
        tab.plugin.cal.resetCache();
        await tab.plugin.saveData(s);
        tab.plugin.refresh();
        tab.display();
      }));
    if (s.calendar) {
      const macSub = tab.subGroup(containerEl);
      const names = new OB.Setting(macSub)
        .setName(t("settings.calendars_on_this_mac"))
        .setDesc(t("settings.click_list_to_see_which"));
      names.addButton((b) => b.setButtonText(t("settings.list")).onClick(async () => {
        try {
          const cals = await tab.plugin.cal.call(["--calendars"]);
          names.setDesc(
            cals.map((c) => t("settings.msg_tpl", { v0: c.title, v1: c.source })).join(t("spiral.msg_1"))
            || t("settings.no_calendars_at_all"),
          );
        } catch (e) {
          names.setDesc(String(e.message || e));
        }
      }));
    }
  }

  containerEl.createEl("h3", { text: t("settings.google_calendar") });
  const secureStore = hasEncryptedSecretStore(tab.plugin.app);
  const canOAuth = Boolean(host.capabilities.googleOAuthLoopback);
  const g = tab.plugin.gcal;
  const gConnected = Boolean(g?.connected?.());
  containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.place_events_from_google_calendar") });
  if (!secureStore) {
    new OB.Setting(containerEl)
      .setName(t("settings.read_google_calendar"))
      .setDesc(t("settings.google_calendar_needs_encrypted_storage"))
      .setDisabled(true);
  } else if (!canOAuth && !gConnected) {
    new OB.Setting(containerEl)
      .setName(t("settings.read_google_calendar"))
      .setDesc(t("settings.google_calendar_desktop_oauth_only"))
      .setDisabled(true);
  } else {
    new OB.Setting(containerEl)
      .setName(t("settings.read_google_calendar"))
      .setDesc(t("settings.reads_the_calendars_checked_in"))
      .addToggle((tgl) => tgl.setValue(!!s.googleCal).onChange(async (v) => {
        s.googleCal = v;
        tab.plugin.cal.resetCache();
        await tab.plugin.saveData(s);
        tab.plugin.refresh();
        tab.display();
      }));
  }

  if (secureStore && s.googleCal && (canOAuth || gConnected)) {
    const gSub = tab.subGroup(containerEl);
    new OB.Setting(gSub)
      .setName(t("settings.client_id"))
      .setDesc(t("settings.looks_like_1234567890_xxxx_apps"))
      .addText((inp) => inp.setValue(s.googleClientId || "").onChange(async (v) => {
        s.googleClientId = v.trim();
        await tab.plugin.saveData(s);
      }));
    new OB.Setting(gSub)
      .setName(t("settings.client_secret"))
      .setDesc(tab.plugin.secret("google-secret") ? t("settings.already_saved_enter_it_again") : t("settings.once_entered_it_is_stored"))
      .addText((inp) => {
        inp.inputEl.type = "password";
        inp.setPlaceholder(tab.plugin.secret("google-secret") ? "••••••••" : "GOCSPX-…").onChange((v) => {
          if (v.trim()) tab.plugin.secret("google-secret", v.trim());
        });
      });
    const conn = new OB.Setting(gSub)
      .setName(g.connected() ? t("settings.connected") : t("settings.not_connected"))
      .setDesc(g.connected()
        ? t("settings.the_authorization_is_kept_in")
        : (canOAuth ? t("settings.click_connect_to_open_the") : t("settings.google_calendar_desktop_oauth_only")));
    if (g.connected()) {
      (conn.settingEl || conn.el)?.addClass?.("naut-setting-stack");
      conn.addButton((b) => b.setButtonText(t("settings.list_calendars")).onClick(async () => {
        try {
          conn.setDesc(
            (await g.calendars()).map((c) => `${c.title}${c.shown ? "" : t("settings.not_checked_in_google_calendar")}`).join(t("spiral.msg_1"))
            || t("settings.no_calendars_at_all"),
          );
        } catch (e) {
          conn.setDesc(String(e.message || e));
        }
      }));
      conn.addButton((b) => b.setButtonText(t("settings.disconnect")).onClick(() => {
        g.disconnect();
        tab.plugin.cal.resetCache();
        tab.plugin.refresh();
        tab.display();
      }));
    } else if (canOAuth) {
      conn.addButton((b) => b.setCta().setButtonText(t("settings.connect")).onClick(async () => {
        b.setDisabled(true).setButtonText(t("settings.waiting_for_authorization_in_the"));
        try {
          await g.connect();
          new OB.Notice(t("settings.google_calendar_connected"));
          tab.plugin.cal.resetCache();
          tab.plugin.refresh();
        } catch (e) {
          new OB.Notice(t("settings.not_connected_1") + String(e.message || e), 8000);
        }
        tab.display();
      }));
    }
  }

  containerEl.createEl("h3", { text: t("settings.ical_feeds") });
  if (!secureStore) {
    new OB.Setting(containerEl)
      .setName(t("settings.read_ical_feeds"))
      .setDesc(t("settings.ical_needs_encrypted_storage"))
      .setDisabled(true);
  } else {
    new OB.Setting(containerEl)
      .setName(t("settings.read_ical_feeds"))
      .setDesc(t("settings.read_ical_feeds_desc"))
      .addToggle((tgl) => tgl.setValue(!!s.icalCal).onChange(async (v) => {
        s.icalCal = v;
        tab.plugin.cal.resetCache();
        await tab.plugin.saveData(s);
        tab.plugin.refresh();
        tab.display();
      }));
    if (s.icalCal) renderIcalFeeds(tab, tab.subGroup(containerEl));
  }

  if ((macOS && s.calendar) || s.googleCal || s.icalCal) {
    containerEl.createEl("h3", { text: t("settings.calendar_filters") });
    tab.chipListSetting(containerEl, t("settings.skip_these_calendars"), t("settings.calendar_names_comma_separated_e"), "calendarSkip", {
      placeholder: t("settings.add_item_placeholder"),
    });
  }

  containerEl.createEl("h3", { text: t("settings.reminders_notifications") });
  if (host.capabilities.localAudioFile) {
    if (macOS) {
      tab.textSetting(containerEl, t("settings.reminder_sound_on_this_mac"), t("settings.a_system_sound_name_pop"), "notifySound");
    } else {
      tab.textSetting(containerEl, t("settings.reminder_sound_windows"), t("settings.reminder_sound_windows_desc"), "notifySound");
    }
  }
  const options = tab.advancedSettings(containerEl, t("settings.advanced_reminder_options"));
  getHooks().renderLocalReminderOptions?.(options, tab);

  const hasKeychain = typeof tab.app?.secretStorage?.getSecret === "function";
  const savedWebhook = hasKeychain ? String(tab.plugin.secret("discord-webhook") || "").trim() : "";
  const webhookDesc = (saved) => (!hasKeychain
    ? t("settings.requires_obsidian_1_11_4")
    : saved ? t("settings.saved_in_system_keychain_not") : t("settings.optional_paste_a_discord_channel"));
  let webhookText = null, clearBtn = null;
  const webhookSetting = new OB.Setting(options)
    .setName(t("settings.discord_webhook_reminders"))
    .setDesc(webhookDesc(Boolean(savedWebhook)));
  (webhookSetting.settingEl || webhookSetting.el)?.addClass?.("naut-setting-stack");
  const syncWebhookUi = (saved) => {
    webhookSetting.setDesc(webhookDesc(saved));
    webhookText?.setPlaceholder(saved ? "••••••••" : "https://discord.com/api/webhooks/…");
    if (clearBtn?.buttonEl) clearBtn.buttonEl.style.display = hasKeychain && saved ? "" : "none";
  };
  webhookSetting
    .addText((inp) => {
      webhookText = inp;
      inp.inputEl.type = "password";
      inp.setPlaceholder(savedWebhook ? "••••••••" : "https://discord.com/api/webhooks/…");
      inp.setDisabled(!hasKeychain);
      inp.onChange((v) => {
        if (!hasKeychain) return;
        const next = v.trim();
        if (!next) {
          inp.inputEl.removeClass("naut-bad-input");
          tab.plugin.secret("discord-webhook", "");
          syncWebhookUi(false);
          return;
        }
        const ok = isValidDiscordWebhook(next);
        inp.inputEl.toggleClass("naut-bad-input", !ok);
        if (ok) {
          tab.plugin.secret("discord-webhook", next);
          syncWebhookUi(true);
        }
      });
    })
    .addButton((b) => {
      b.setButtonText(t("settings.test")).setDisabled(!hasKeychain).onClick(async () => {
        if (!hasKeychain || !isValidDiscordWebhook(tab.plugin.secret("discord-webhook"))) {
          new OB.Notice(t("settings.enter_a_valid_discord_webhook"));
          return;
        }
        const ok = await tab.plugin.toDiscord(t("settings.nautilus_spiral_test_reminder_discord"));
        new OB.Notice(ok ? t("settings.sent_test_message_to_discord") : t("settings.send_failed_check_your_webhook"));
      });
    })
    .addButton((b) => {
      clearBtn = b;
      b.setButtonText(t("settings.clear")).onClick(() => {
        tab.plugin.secret("discord-webhook", "");
        if (webhookText) {
          webhookText.setValue("");
          webhookText.inputEl.removeClass("naut-bad-input");
        }
        syncWebhookUi(false);
      });
    });
  syncWebhookUi(Boolean(savedWebhook));
  getHooks().renderLocalDiscordOption?.(options, tab);
}

/**
 * Paste-and-save UI for iCal feed addresses. The addresses are bearer credentials, so they live in
 * SecretStorage only and are never echoed back into the settings UI.
 */
function renderIcalFeeds(tab, containerEl) {
  const plugin = tab.plugin;
  const saved = feedLinesFromSecret(plugin.secret("ical-urls"));
  const skipped = Number(plugin.ical?.unsupported || 0);
  let area = null;
  const setting = new OB.Setting(containerEl)
    .setName(t("settings.ical_addresses"))
    .setDesc(saved.length
      ? t("settings.ical_saved_count", { v0: saved.length }) + (skipped ? t("settings.ical_unsupported", { v0: skipped }) : "")
      : t("settings.ical_no_addresses"));
  (setting.settingEl || setting.el)?.addClass?.("naut-setting-stack");
  setting.addTextArea((ta) => {
    area = ta;
    ta.setPlaceholder(t("settings.ical_paste_placeholder"));
    if (ta.inputEl) ta.inputEl.rows = 3;
  });
  setting.addButton((b) => b.setButtonText(t("settings.ical_save")).setCta().onClick(async () => {
    const lines = feedLinesFromSecret(area?.inputEl?.value ?? area?.value ?? "");
    const urls = [];
    let rejected = false;
    for (const line of lines) {
      const url = normalizeFeedUrl(line);
      if (!url) rejected = true;
      else if (urls.length < 10 && !urls.includes(url)) urls.push(url);
    }
    if (rejected) { new OB.Notice(t("settings.ical_invalid"), 6000); return; }
    plugin.secret("ical-urls", urls.join("\n"));
    plugin.ical?.reset();
    plugin.settings.icalCal = urls.length > 0;
    plugin.cal.resetCache();
    await plugin.saveData(plugin.settings);
    plugin.refresh();
    if (lines.length > 10) new OB.Notice(t("settings.ical_too_many"), 6000);
    tab.display();
  }));
  if (saved.length) {
    setting.addButton((b) => b.setButtonText(t("settings.ical_clear")).onClick(async () => {
      plugin.secret("ical-urls", "");
      plugin.ical?.reset();
      plugin.settings.icalCal = false;
      plugin.cal.resetCache();
      await plugin.saveData(plugin.settings);
      plugin.refresh();
      tab.display();
    }));
  }
}
