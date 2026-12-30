import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import {
  COMMUNITY_URL,
  GITHUB_ISSUES_URL,
  GITHUB_REPO_URL,
  GITHUB_WIKI_URL,
  ROADMAP_URL,
  VISION_URL,
  isNewerVersion,
} from "../../core/update-check.js";
import { hostManagesPluginUpdates } from "../../host/capabilities.js";
import { defaultHost } from "../../host/desktop-adapter.js";
import xhsGroupQr from "./xhs-group-qr.png";

const AUTHOR_DOUYIN_URL = "https://v.douyin.com/jZEnPKH5etA/";
const AUTHOR_XHS_URL = "https://www.xiaohongshu.com/user/profile/622da76b00000000100083ac";
const GROUP_DOUYIN_URL = "https://v.douyin.com/group/730667959339";
const GROUP_DISCORD_URL = "https://discord.gg/hVPpAnChv7";
const SVG_NS = "http://www.w3.org/2000/svg";
const OTHER_WORKS = Object.freeze([
  {
    id: "agent-deck",
    nameKey: "settings.about_work_agent_deck_name",
    descKey: "settings.about_work_agent_deck_desc",
    source: "obsidian",
    url: "https://community.obsidian.md/plugins/agent-deck",
  },
  {
    id: "whiteboard-sidebar",
    nameKey: "settings.about_work_whiteboard_name",
    descKey: "settings.about_work_whiteboard_desc",
    source: "github",
    url: "https://github.com/MatsuriMW/whiteboard-sidebar",
  },
  {
    id: "notchpad",
    nameKey: "settings.about_work_notchpad_name",
    descKey: "settings.about_work_notchpad_desc",
    source: "github",
    url: "https://github.com/MatsuriMW/notchpad",
  },
  {
    id: "roam-backlinks",
    nameKey: "settings.about_work_roam_backlinks_name",
    descKey: "settings.about_work_roam_backlinks_desc",
    source: "obsidian",
    url: "https://community.obsidian.md/plugins/roam-backlinks",
  },
  {
    id: "logseq-style-tasks",
    nameKey: "settings.about_work_logseq_tasks_name",
    descKey: "settings.about_work_logseq_tasks_desc",
    source: "obsidian",
    url: "https://community.obsidian.md/plugins/logseq-style-tasks",
  },
  {
    id: "blog",
    nameKey: "settings.about_work_blog_name",
    descKey: "settings.about_work_blog_desc",
    source: "blog",
    url: "https://matsuri.site/",
  },
]);

const WORK_SOURCE_LABEL_KEY = Object.freeze({
  obsidian: "settings.about_work_src_obsidian",
  github: "settings.about_work_src_github",
  blog: "settings.about_work_src_blog",
});

function renderAuthorSocialIcon(hostEl, kind) {
  const doc = hostEl?.ownerDocument;
  if (!doc || typeof doc.createElementNS !== "function") return;
  const svg = doc.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const addNode = (tag, attrs) => {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    svg.appendChild(node);
  };
  if (kind === "douyin") {
    addNode("path", {
      fill: "currentColor",
      d: "M16.6 5.82s.51.5 0 0A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 0 1-2.59 2.5c-1.42 0-2.6-1.16-2.6-2.6 0-1.72 1.66-3.01 3.37-2.48V9.66c-3.45-.46-6.47 2.22-6.47 5.64 0 3.33 2.76 5.7 5.69 5.7 3.14 0 5.69-2.55 5.69-5.7V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3s-1.88.09-3.24-1.48z",
    });
  } else if (kind === "discord") {
    addNode("path", {
      fill: "currentColor",
      d: "M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z",
    });
  } else {
    addNode("rect", { x: "2", y: "2", width: "20", height: "20", rx: "5.5", fill: "none", stroke: "currentColor", "stroke-width": "1.8" });
    addNode("path", { d: "M9.2 6.5 7 9.8h2.6l-2.4 3.4h2.5M6.8 16.5l3.1-.9", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round" });
    addNode("path", { d: "M12.2 8.2h5.2M14.8 8.2v7.6M11.6 15.8h6.4", fill: "none", stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round" });
  }
  hostEl.appendChild(svg);
}

/**
 * Render the "About" settings page (version, Pro summary, updates, support links, developer & community cards).
 */
export function renderAboutSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
  const version = tab.plugin.manifest?.version || "0.0.0";
  const stack = containerEl.createDiv({ cls: "naut-about-stack" });

  const intro = stack.createDiv({ cls: "naut-about-card naut-about-intro" });
  const introHead = intro.createDiv({ cls: "naut-about-card-head" });
  const brand = introHead.createDiv({ cls: "naut-about-brand" });
  brand.createDiv({ cls: "naut-about-card-title", text: "Nautilus Spiral" });
  brand.createSpan({ cls: "naut-about-version-pill", text: `v${version}` });
  const guideBtn = introHead.createEl("button", {
    cls: "naut-about-guide-btn",
    text: t("settings.open_guide_example"),
    attr: { type: "button" },
  });
  guideBtn.onclick = () => tab.plugin.openWelcomeGuide?.();
  intro.createDiv({ cls: "naut-about-sub", text: t("settings.about_tagline") });

  const metaRows = intro.createDiv({ cls: "naut-about-meta-rows" });
  const authorRow = metaRows.createDiv({ cls: "naut-about-meta-row naut-about-author" });
  authorRow.createSpan({ cls: "naut-about-meta-label", text: t("settings.about_developer_label") });
  const authorVal = authorRow.createDiv({ cls: "naut-about-meta-value" });
  authorVal.createSpan({ cls: "naut-about-dev-name", text: t("settings.about_developer_name") });
  const socialLinks = authorVal.createSpan({ cls: "naut-about-author-links" });
  for (const [kind, shortLabel, label, url] of [
    ["douyin", t("settings.about_social_douyin"), t("settings.about_social_douyin"), AUTHOR_DOUYIN_URL],
    ["xiaohongshu", t("settings.about_social_xhs"), t("settings.about_social_xhs"), AUTHOR_XHS_URL],
  ]) {
    const socialBtn = socialLinks.createEl("button", {
      cls: "naut-about-social-btn",
      attr: { type: "button", title: label, "aria-label": label, "data-social": kind },
    });
    renderAuthorSocialIcon(socialBtn, kind);
    socialBtn.createSpan({ cls: "naut-about-social-text", text: shortLabel });
    socialBtn.onclick = () => host.openExternalUrl(url);
  }

  const groupRow = metaRows.createDiv({ cls: "naut-about-meta-row naut-about-community" });
  groupRow.createSpan({ cls: "naut-about-meta-label", text: t("settings.about_community_label") });
  const groupVal = groupRow.createDiv({ cls: "naut-about-meta-value" });
  const groupLinks = groupVal.createSpan({ cls: "naut-about-author-links" });
  for (const [kind, shortLabel, label, url] of [
    ["douyin", t("settings.about_group_douyin_short"), t("settings.about_group_douyin"), GROUP_DOUYIN_URL],
    ["xiaohongshu", t("settings.about_group_xhs_short"), t("settings.about_group_xhs"), COMMUNITY_URL],
    ["discord", t("settings.about_group_discord_short"), t("settings.about_group_discord"), GROUP_DISCORD_URL],
  ]) {
    const btnHost = kind === "xiaohongshu" ? groupLinks.createSpan({ cls: "naut-about-qr-wrap" }) : groupLinks;
    const communityBtn = btnHost.createEl("button", {
      cls: "naut-about-social-btn",
      attr: { type: "button", title: label, "aria-label": label, "data-community": kind },
    });
    renderAuthorSocialIcon(communityBtn, kind);
    communityBtn.createSpan({ cls: "naut-about-social-text", text: shortLabel });
    communityBtn.onclick = () => host.openExternalUrl(url);
    if (kind === "xiaohongshu") {
      const pop = btnHost.createDiv({ cls: "naut-about-qr-pop", attr: { role: "tooltip" } });
      pop.createEl("img", {
        cls: "naut-about-qr-pop-img",
        attr: { src: xhsGroupQr, alt: t("settings.about_group_xhs_qr_alt") },
      });
      pop.createDiv({ cls: "naut-about-qr-pop-cap", text: t("settings.about_group_xhs_qr_cap") });
    }
  }

  const worksCard = stack.createDiv({ cls: "naut-about-card naut-about-works" });
  const worksHead = worksCard.createDiv({ cls: "naut-about-card-head" });
  worksHead.createDiv({ cls: "naut-about-card-title", text: t("settings.about_other_works") });
  worksCard.createDiv({ cls: "naut-about-works-sub", text: t("settings.about_other_works_sub") });
  const worksList = worksCard.createDiv({ cls: "naut-about-works-list" });
  for (const work of OTHER_WORKS) {
    const srcLabel = t(WORK_SOURCE_LABEL_KEY[work.source] || "settings.about_work_src_github");
    const itemBtn = worksList.createEl("button", {
      cls: "naut-about-work-item",
      attr: { type: "button", "data-work": work.id, title: work.url },
    });
    const main = itemBtn.createDiv({ cls: "naut-about-work-main" });
    main.createDiv({ cls: "naut-about-work-name", text: t(work.nameKey) });
    main.createDiv({ cls: "naut-about-work-desc", text: t(work.descKey) });
    itemBtn.createSpan({
      cls: "naut-about-work-src",
      text: `${srcLabel} ↗`,
      attr: { "data-source": work.source },
    });
    itemBtn.onclick = () => host.openExternalUrl(work.url);
  }

  const support = stack.createDiv({ cls: "naut-about-card naut-about-support" });
  const supportHead = support.createDiv({ cls: "naut-about-card-head" });
  supportHead.createDiv({ cls: "naut-about-card-title", text: t("settings.version_and_support") });
  const meta = support.createDiv({ cls: "naut-about-meta" });
  meta.createDiv({ text: t("settings.version_license_tpl", { v0: version }) });
  meta.createDiv({ text: t("settings.about_support_desc") });
  const proNoteEl = meta.createDiv({ cls: "naut-about-pro-note" });
  const renderProNote = () => {
    const pro = tab.plugin.checkProScope?.("review");
    let proNote = t("settings.about_pro_preview");
    let proNoteCls = "naut-about-pro-note";
    if (pro?.reason === "device_unbound") {
      proNote = t("pro.online_unbound");
      proNoteCls += " is-locked";
    } else if (pro?.reason === "service_unavailable") {
      proNote = t("pro.online_unavailable");
      proNoteCls += " is-locked";
    } else if (pro?.mode === "licensed") {
      proNote = t("pro.about_licensed_tpl", { v0: pro.updatesUntil });
      proNoteCls += " is-active";
    } else if (pro?.mode === "update_expired") {
      proNote = t("pro.about_update_expired_tpl", { v0: pro.updatesUntil });
      proNoteCls += " is-locked";
    } else if (pro?.mode === "locked") {
      proNote = t("pro.about_locked");
      proNoteCls += " is-locked";
    } else if (pro?.mode === "trial") {
      proNote = pro.trialStarted
        ? t("pro.about_trial_tpl", { v0: pro.trialDaysLeft })
        : t("pro.about_trial_first");
    }
    proNoteEl.className = proNoteCls;
    proNoteEl.setText(proNote);
    return pro;
  };
  const initialPro = renderProNote();
  if (initialPro?.mode !== "licensed" && tab.plugin.refreshOnlinePro) {
    tab.plugin.refreshOnlinePro().then(() => {
      if (proNoteEl.isConnected) renderProNote();
    }).catch(() => {});
  }

  const standaloneUpdates = !hostManagesPluginUpdates(tab.app);
  const latestInfo = standaloneUpdates ? tab.plugin._latestReleaseInfo : null;
  if (latestInfo && isNewerVersion(latestInfo.latestVersion, version)) {
    const banner = support.createDiv({ cls: "naut-about-update-banner" });
    banner.createSpan({ text: t("settings.update_available_banner_tpl", { v0: latestInfo.latestVersion }) });
    const updBtn = banner.createEl("button", { cls: "mod-cta", text: t("plugin.go_update"), attr: { type: "button" } });
    updBtn.onclick = () => host.openExternalUrl(latestInfo.url);
  }

  if (standaloneUpdates) {
    new OB.Setting(support)
      .setName(t("settings.auto_check_updates"))
      .setDesc(t("settings.auto_check_updates_desc"))
      .addToggle((tgl) => tgl
        .setValue(s.updateCheck !== false)
        .onChange(async (v) => {
          s.updateCheck = v;
          await tab.plugin.saveData(s);
        }));
  }

  support.createDiv({ cls: "naut-about-divider" });
  const btns = support.createDiv({ cls: "naut-about-actions" });
  const wikiBtn = btns.createEl("button", { cls: "mod-cta", text: t("settings.open_wiki"), attr: { type: "button" } });
  wikiBtn.onclick = () => host.openExternalUrl(GITHUB_WIKI_URL);
  if (standaloneUpdates) {
    const checkBtn = btns.createEl("button", { text: t("settings.check_for_updates"), attr: { type: "button" } });
    checkBtn.onclick = async () => {
      if (checkBtn.disabled) return;
      checkBtn.disabled = true;
      try {
        const res = await tab.plugin.checkForUpdates?.({ manual: true });
        if (res && isNewerVersion(res.latestVersion, version)) tab.display();
      } finally {
        checkBtn.disabled = false;
      }
    };
  }
  const proBtn = btns.createEl("button", { text: t("pro.manage_key_btn"), attr: { type: "button" } });
  proBtn.onclick = () => {
    if (tab.containerEl?.isConnected) {
      tab.openProPage();
      return;
    }
    if (typeof tab.plugin.openProSettings === "function") {
      tab.plugin.openProSettings("review", () => tab.display());
    } else {
      tab.plugin.openProModal?.("review", () => tab.display());
    }
  };
  const copyBtn = btns.createEl("button", { text: t("settings.copy_debug_info"), attr: { type: "button" } });
  copyBtn.onclick = () => tab.plugin.copyDebugInfo?.();

  const linksRow = support.createDiv({ cls: "naut-about-links" });
  const supportLinks = [
    ["settings.open_github_repo", GITHUB_REPO_URL],
    ["settings.report_issue", GITHUB_ISSUES_URL],
    ["settings.view_roadmap", ROADMAP_URL],
    ["settings.our_vision", VISION_URL],
  ];
  supportLinks.forEach(([key, url], idx) => {
    if (idx > 0) linksRow.createSpan({ cls: "naut-about-link-sep", text: "·", attr: { "aria-hidden": "true" } });
    const linkBtn = linksRow.createEl("button", {
      cls: "naut-about-link-btn",
      text: t(key),
      attr: { type: "button" },
    });
    linkBtn.onclick = () => host.openExternalUrl(url);
  });
}
