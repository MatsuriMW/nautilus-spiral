import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import {
  AGENT_DECK_COMMUNITY_URL,
  AGENT_DECK_MIN_REVIEW_VERSION,
  AGENT_DECK_OBSIDIAN_URI,
  AGENT_DECK_PLUGIN_ID,
  AGENT_DECK_RELEASES_URL,
  assessAgentDeckReviewReadiness,
} from "../../core/deck-projects.js";
import { defaultHost } from "../../host/desktop-adapter.js";

function formatCopy(status, projectName = "") {
  const minV = status?.minVersion || AGENT_DECK_MIN_REVIEW_VERSION;
  const verSuffix = status?.version ? ` v${status.version}` : "";
  if (status?.status === "disabled") {
    return {
      badge: t("deckPrompt.badge_disabled"),
      title: t("deckPrompt.title_disabled"),
      sub: t("deckPrompt.sub_disabled_tpl", { v0: verSuffix, v1: minV }),
      installHeading: t("deckPrompt.install_heading_enable"),
      installStep: t("deckPrompt.install_step_enable_tpl", { v0: minV }),
      primaryLabel: t("deckPrompt.btn_open_market_update"),
    };
  }
  if (status?.status === "outdated") {
    return {
      badge: status.version
        ? t("deckPrompt.badge_outdated_tpl", { v0: status.version, v1: minV })
        : t("deckPrompt.badge_outdated_generic_tpl", { v0: minV }),
      title: t("deckPrompt.title_outdated_tpl", { v0: minV }),
      sub: projectName
        ? t("deckPrompt.sub_outdated_proj_tpl", { v0: verSuffix, v1: minV, v2: projectName })
        : t("deckPrompt.sub_outdated_tpl", { v0: verSuffix, v1: minV }),
      installHeading: t("deckPrompt.install_heading_update"),
      installStep: t("deckPrompt.install_step_update_tpl", { v0: minV }),
      primaryLabel: t("deckPrompt.btn_open_market_update"),
    };
  }
  return {
    badge: t("deckPrompt.badge_not_installed"),
    title: t("deckPrompt.title_not_installed"),
    sub: projectName
      ? t("deckPrompt.sub_not_installed_proj_tpl", { v0: projectName })
      : t("deckPrompt.sub_not_installed"),
    installHeading: t("deckPrompt.install_heading_install"),
    installStep: t("deckPrompt.install_step_install"),
    primaryLabel: t("deckPrompt.btn_open_market_install"),
  };
}

const BaseModal = OB.Modal || class {};

/**
 * Modal prompting the user to install, enable, or update the companion Agent Deck plugin
 * when clicking Review features that depend on latest Agent Deck APIs.
 */
export class AgentDeckCompanionModal extends BaseModal {
  constructor(app, plugin, { status = null, feature = "project_board", projectName = "", onFallbackOpen = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.deckStatus = status || resolveReviewDeckStatus(plugin, feature);
    this.feature = feature;
    this.projectName = String(projectName || "").trim();
    this.onFallbackOpen = typeof onFallbackOpen === "function" ? onFallbackOpen : null;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this.modalEl?.addClass?.("naut-deck-modal");

    const openUrl = (url) => (this.plugin?.host || defaultHost).openExternalUrl(url);
    const copy = formatCopy(this.deckStatus, this.projectName);
    const st = this.deckStatus?.status || "not_installed";

    contentEl.createSpan({ cls: "naut-pro-badge is-locked", text: copy.badge });
    contentEl.createDiv({ cls: "naut-fm-title", text: copy.title });
    contentEl.createDiv({ cls: "naut-fm-sub", text: copy.sub });

    const featCard = contentEl.createDiv({ cls: "naut-pro-card naut-deck-card" });
    featCard.createDiv({ cls: "naut-deck-sec-h", text: t("deckPrompt.features_heading") });
    const list = featCard.createEl("ul", { cls: "naut-deck-list" });
    for (const k of ["deckPrompt.feat_board", "deckPrompt.feat_snapshot", "deckPrompt.feat_tracking"]) {
      list.createEl("li", { text: t(k) });
    }

    const guide = contentEl.createDiv({ cls: "naut-deck-install" });
    guide.createDiv({ cls: "naut-deck-sec-h", text: copy.installHeading });
    guide.createDiv({ cls: "naut-deck-step", text: copy.installStep });

    const linkBox = guide.createDiv({ cls: "naut-deck-link-box" });
    linkBox.createDiv({ cls: "naut-deck-link-lbl", text: t("deckPrompt.community_link_label") });
    const linkRow = linkBox.createDiv({ cls: "naut-deck-link-row" });
    const commLink = linkRow.createEl("a", {
      cls: "naut-deck-link",
      text: AGENT_DECK_COMMUNITY_URL,
      attr: { href: AGENT_DECK_COMMUNITY_URL, target: "_blank", rel: "noopener" },
    });
    commLink.onclick = (e) => {
      e?.preventDefault?.();
      openUrl(AGENT_DECK_COMMUNITY_URL);
    };
    const ghLink = linkRow.createEl("a", {
      cls: "naut-deck-link is-sub",
      text: t("deckPrompt.github_releases_link"),
      attr: { href: AGENT_DECK_RELEASES_URL, target: "_blank", rel: "noopener" },
    });
    ghLink.onclick = (e) => {
      e?.preventDefault?.();
      openUrl(AGENT_DECK_RELEASES_URL);
    };

    const actions = contentEl.createDiv({ cls: "naut-pro-actions" });
    const hasSettingsTab = typeof this.app?.setting?.openTabById === "function";
    const openCommunitySettings = () => {
      this.app?.setting?.open?.();
      this.app?.setting?.openTabById?.("community-plugins");
      this.close();
    };

    if (st === "disabled" && hasSettingsTab) {
      const enBtn = actions.createEl("button", {
        cls: "mod-cta",
        text: t("deckPrompt.btn_open_community_settings"),
        attr: { type: "button" },
      });
      enBtn.onclick = openCommunitySettings;
    } else {
      const marketBtn = actions.createEl("button", {
        cls: "mod-cta",
        text: copy.primaryLabel,
        attr: { type: "button" },
      });
      marketBtn.onclick = () => openUrl(AGENT_DECK_OBSIDIAN_URI);
      if (hasSettingsTab) {
        const cfgBtn = actions.createEl("button", {
          text: t("deckPrompt.btn_open_community_settings"),
          attr: { type: "button" },
        });
        cfgBtn.onclick = openCommunitySettings;
      }
    }

    if (st === "outdated" && this.onFallbackOpen) {
      const fbBtn = actions.createEl("button", {
        text: t("deckPrompt.btn_open_anyway"),
        attr: { type: "button" },
      });
      fbBtn.onclick = () => {
        this.close();
        this.onFallbackOpen();
      };
    }

    const spacer = actions.createDiv({ cls: "naut-pro-spacer" });
    spacer.setAttr("aria-hidden", "true");
    const closeBtn = actions.createEl("button", { text: t("deckPrompt.btn_later"), attr: { type: "button" } });
    closeBtn.onclick = () => this.close();
  }
}

/**
 * Inspect whether live Agent Deck satisfies Review's required companion capability and version.
 */
export function resolveReviewDeckStatus(plugin, feature = "project_board") {
  if (typeof plugin?.agentDeckBridge?.getCompanionStatus === "function") {
    return plugin.agentDeckBridge.getCompanionStatus(feature);
  }
  const rawPlugin = plugin?.agentDeck?.() || null;
  const manifest = plugin?.app?.plugins?.manifests?.[AGENT_DECK_PLUGIN_ID] || null;
  return assessAgentDeckReviewReadiness({ rawPlugin, manifest, requiredFeature: feature });
}

/**
 * Open the Agent Deck Project Task Board when ready, or explain how to install/update Agent Deck.
 */
export function openAgentDeckBoardOrPrompt(plugin, opts = {}) {
  const status = resolveReviewDeckStatus(plugin, "project_board");
  const runOpen = () => {
    if (plugin?.agentDeckBridge?.openProjectTaskBoard?.(opts)) return true;
    const deck = plugin?.agentDeck?.();
    if (typeof deck?.openProjectTaskBoard !== "function") return false;
    try {
      const res = deck.openProjectTaskBoard(opts);
      if (res && typeof res.catch === "function") res.catch(() => {});
      return true;
    } catch {
      return false;
    }
  };
  if (status.ready) return Boolean(runOpen());
  new AgentDeckCompanionModal(plugin?.app, plugin, {
    status,
    feature: "project_board",
    projectName: opts?.project || "",
    onFallbackOpen: status.canFallbackOpen ? runOpen : null,
  }).open();
  return false;
}

/**
 * Open the Agent Deck Collaboration Dashboard when ready, or explain how to install/update Agent Deck.
 */
export function openAgentDeckDashboardOrPrompt(plugin) {
  const status = resolveReviewDeckStatus(plugin, "dashboard");
  const runOpen = () => {
    const deck = plugin?.agentDeck?.();
    const fn = deck?.activateDashboard;
    if (typeof fn !== "function") return false;
    try {
      const res = fn.call(deck);
      if (res && typeof res.catch === "function") res.catch(() => {});
      return true;
    } catch {
      return false;
    }
  };
  if (status.ready) return runOpen();
  new AgentDeckCompanionModal(plugin?.app, plugin, {
    status,
    feature: "dashboard",
    onFallbackOpen: status.canFallbackOpen ? runOpen : null,
  }).open();
  return false;
}
