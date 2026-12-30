import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { AI_AGENTS, DEFAULTS } from "../../core/constants.js";
import { aiOn, aiPrimary } from "../../core/ai-core.js";
import { codexHome } from "../../host/ai-usage.js";
import { defaultHost } from "../../host/desktop-adapter.js";
import { discoverSteamRootAsync, inspectSteamRoot } from "../../host/game-tracker.js";
import { configureCompactNumericInput } from "./controls.js";

/**
 * Render the "Agents & activity" settings tab.
 */
export function renderActivitySettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
  const desktop = host.isDesktop();
  const macOS = host.capabilities.platform === "darwin";

  containerEl.createEl("h3", { text: t("modals.agent_sessions") });
  tab.toggleSetting(containerEl, t("settings.show_agent_collaboration"), t("settings.draws_active_agent_segments_on"), "showAi", { defaultOn: true, redraw: true });

  if (s.showAi !== false) {
    const deckStore = tab.plugin.deckAiStore();
    let targetEl = containerEl;
    if (deckStore) {
      const count = Array.isArray(deckStore.enabledAgents) ? deckStore.enabledAgents.length : 0;
      const deckRow = new OB.Setting(containerEl)
        .setName(t("settings.active_data_source_agent_deck"))
        .setDesc(t("settings.automatically_reusing_agent_deck_s_tpl", { v0: count }));
      if (typeof tab.app?.setting?.openTabById === "function") {
        deckRow.addButton((b) => b.setButtonText(t("settings.open_agent_deck_settings")).onClick(() => tab.app.setting.openTabById("agent-deck")));
      }
      targetEl = tab.advancedSettings(containerEl, t("settings.standalone_fallback_used_only_when"));
    } else {
      containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.the_primary_agent_is_tracked") });
    }

    const reset = () => { tab.plugin._ai = null; tab.plugin._aiAt = 0; tab.plugin.refresh(); };
    new OB.Setting(targetEl)
      .setName(t("settings.primary_agent"))
      .setDesc(t("settings.the_one_you_mainly_work"))
      .addDropdown((d) => {
        for (const [k, n] of Object.entries(AI_AGENTS)) d.addOption(k, n);
        d.setValue(aiPrimary(s)).onChange(async (v) => {
          s.aiPrimary = v;
          await tab.plugin.saveData(s);
          reset();
          tab.display();
        });
      });

    const home = host.homedir();
    const where = {
      claude: [".claude/projects", t("settings.claude_code_and_code_sessions")],
      codex: [".codex/sessions", t("settings.codex_desktop_and_the_codex")],
      workbuddy: [".workbuddy/projects", t("settings.workbuddy_desktop")],
      dsh: [".dsh/sessions", t("settings.deepseek_harness_session_logs_dsh")],
      antigravity: [".gemini/antigravity/brain", t("settings.google_antigravity_session_logs")],
    };
    if (!desktop) {
      targetEl.createEl("p", { cls: "setting-item-description", text: t("settings.local_agent_session_log_scanning") });
    }
    for (const k of Object.keys(AI_AGENTS)) {
      const [dir, what] = where[k];
      const found = desktop && host.capabilities.localAiScan && home
        ? host.pathExists(host.pathJoin(k === "codex" ? codexHome(host) : home, k === "codex" ? "sessions" : dir))
        : null;
      const main = k === aiPrimary(s);
      const missingNote = found === false ? t("settings.this_folder_doesn_t_exist") : "";
      const desc = k === "dsh"
        ? t("settings.port_found_automatically_the_plugin_tpl", { v0: what })
        : t("settings.logs_in_tpl", { v0: what, v1: dir, v2: missingNote });
      new OB.Setting(targetEl)
        .setName(`${AI_AGENTS[k]}${main ? t("settings.primary_tracked_in_full") : t("settings.today_only")}`)
        .setDesc(desc)
        .addToggle((tgl) => tgl.setValue(aiOn(s).includes(k)).setDisabled(main).onChange(async (v) => {
          s.aiAgents = { ...Object.fromEntries(Object.keys(AI_AGENTS).map((a) => [a, aiOn(s).includes(a)])), [k]: v };
          await tab.plugin.saveData(s);
          reset();
          if (k === "dsh") tab.display();
        }));
    }
    if (aiOn(s).includes("dsh")) {
      const options = tab.advancedSettings(targetEl, t("settings.deepseek_harness_connection"));
      new OB.Setting(options)
        .setName(t("settings.deepseek_harness_api_port"))
        .setDesc(t("settings.0_find_the_port_dsh"))
        .addText((inp) => {
          configureCompactNumericInput(inp.inputEl);
          inp.setValue(String(s.dshApiPort || 0)).onChange(async (v) => {
            s.dshApiPort = Math.max(0, parseInt(v, 10) || 0);
            await tab.plugin.saveData(s);
            reset();
          });
        });
    }
  }

  if (host.capabilities.gameTracking) {
    containerEl.createEl("h3", { text: t("config.gaming") });
    tab.toggleSetting(containerEl, t("settings.track_gaming_time"), t("settings.optional_macos_only_checks_running"), "trackGames", {
      redraw: true,
      after: async (v) => {
        if (v) await tab.plugin.pollGames?.({ force: true });
        else tab.plugin.stopGameWatcher?.();
      },
    });
    if (s.trackGames) {
      const gameSub = tab.subGroup(containerEl);
      const steamStatusEl = gameSub.createDiv({ cls: "naut-setting-status" });
      let statusSeq = 0;
      const renderSteamInfo = (info) => {
        if (!steamStatusEl.isConnected) return;
        if (info?.root && info.hasLog) {
          steamStatusEl.setText(t("settings.steam_status_found_tpl", { v0: info.root }));
        } else if (info?.root) {
          steamStatusEl.setText(t("settings.steam_status_no_log_tpl", { v0: info.root }));
        } else {
          steamStatusEl.setText(t("settings.steam_status_not_found"));
        }
      };
      const updateSteamStatus = () => {
        const seq = ++statusSeq;
        renderSteamInfo(inspectSteamRoot(host, s.steamDir || ""));
        Promise.resolve(discoverSteamRootAsync(host, s.steamDir || ""))
          .then((info) => {
            if (seq === statusSeq) renderSteamInfo(info);
          })
          .catch(() => {});
      };
      updateSteamStatus();

      tab.toggleSetting(gameSub, t("settings.game_auto_log"), t("settings.game_auto_log_desc"), "gameAutoLog", {
        defaultOn: true,
        redraw: true,
        after: async (v) => {
          if (v) await tab.plugin.pollGames?.({ force: true });
        },
      });
      if (s.gameAutoLog !== false) {
        const logSub = tab.subGroup(gameSub);
        tab.numberSetting(logSub, t("settings.game_auto_log_min"), t("settings.game_auto_log_min_desc"), "gameAutoLogMinMinutes", 1, 240);
      }

      tab.toggleSetting(gameSub, t("settings.track_non_steam_games"), t("settings.track_non_steam_games_desc"), "trackNonSteamGames", {
        redraw: true,
        after: async (v) => {
          if (v) await tab.plugin.pollGames?.({ force: true });
        },
      });
      if (s.trackNonSteamGames) {
        const nonSteamSub = tab.subGroup(gameSub);
        tab.chipListSetting(nonSteamSub, t("settings.game_process_keywords"), t("settings.playing_counts_when_a_process"), "gameProcs", {
          defaultValue: DEFAULTS.gameProcs,
          placeholder: "Minecraft, Genshin",
        });
        if (macOS) {
          tab.chipListSetting(nonSteamSub, t("settings.apps_that_count_only_in"), t("settings.these_apps_stay_running_in"), "gameFrontApps", {
            placeholder: "Steam",
          });
        }
      }

      const options = tab.advancedSettings(gameSub, t("settings.customize_game_detection"));
      new OB.Setting(options)
        .setName(t("settings.steam_dir"))
        .setDesc(t("settings.steam_dir_desc"))
        .addText((inp) => {
          inp.setPlaceholder(macOS ? "~/Library/Application Support/Steam" : "C:\\Program Files (x86)\\Steam").setValue(s.steamDir || "").onChange(async (v) => {
            s.steamDir = String(v || "").trim();
            await tab.plugin.saveData(s);
            updateSteamStatus();
          });
          inp.inputEl.addEventListener("blur", async () => {
            await tab.plugin.pollGames?.({ force: true });
            updateSteamStatus();
          });
        });
      tab.chipListSetting(options, t("settings.steam_ignore_apps"), t("settings.steam_ignore_apps_desc"), "steamIgnoreApps", {
        defaultValue: DEFAULTS.steamIgnoreApps,
        placeholder: "Wallpaper Engine, 431960",
        after: async () => {
          await tab.plugin.pollGames?.({ force: true });
        },
      });
    }
  }
}
