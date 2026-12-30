import * as OB from "obsidian";
import { PRO_BUILD_DATE, PRO_CREEM_CHECKOUT_URL, PRO_PURCHASE_URL } from "../../core/license.js";
import { COMMUNITY_URL, ROADMAP_URL } from "../../core/update-check.js";
import { WELCOME_GUIDE_IMAGE_BASE } from "../../core/welcome-guide.js";
import { defaultHost } from "../../host/desktop-adapter.js";
import { ONLINE_PRO_KEY } from "../../host/pro-activation.js";
import { t } from "../../i18n/index.js";
import { OnlineProModal } from "../modals/online-pro-modal.js";
import { formatProBadgeMeta, formatProStatusText } from "../modals/pro-modal.js";

const PRO_WECHAT_QR_URL = "https://matsuri.site/portfolio/assets/wechat-pay-48.png";
const PRO_CONTACT_EMAIL = "klauschen2799@gmail.com";
const PRO_MAILTO_URL = "mailto:klauschen2799@gmail.com?subject=Nautilus%20Spiral%20Pro%20License%20Key";
const PRO_TERMS_URL = "https://matsuri.site/legal/terms/";
const PRO_PRIVACY_URL = "https://matsuri.site/legal/privacy/";
const PRO_REFUND_URL = "https://matsuri.site/legal/refund/";

const GALLERY_GROUPS = [
  {
    headingKey: "proPage.gallery_focus_h",
    items: [
      {
        titleKey: "proPage.gallery_focus_1_t",
        descKey: "proPage.gallery_focus_1_d",
        shots: [{ file: "guide-focus-now-25d.webp", altKey: "proPage.gallery_focus_1_alt" }],
      },
      {
        titleKey: "proPage.gallery_focus_2_t",
        descKey: "proPage.gallery_focus_2_d",
        shots: [{ file: "guide-focus-task-25d.webp", altKey: "proPage.gallery_focus_2_alt" }],
      },
    ],
  },
  {
    headingKey: "proPage.gallery_review_h",
    items: [
      {
        titleKey: "proPage.gallery_rev_1_t",
        descKey: "proPage.gallery_rev_1_d",
        shots: [{ file: "guide-review-entry.webp", altKey: "proPage.gallery_rev_1_alt" }],
      },
      {
        titleKey: "proPage.gallery_rev_2_t",
        descKey: "proPage.gallery_rev_2_d",
        shots: [{ file: "guide-review-period.webp", altKey: "proPage.gallery_rev_2_alt" }],
      },
      {
        titleKey: "proPage.gallery_rev_3_t",
        descKey: "proPage.gallery_rev_3_d",
        shots: [{ file: "guide-review-overview.webp", altKey: "proPage.gallery_rev_3_alt" }],
      },
      {
        titleKey: "proPage.gallery_rev_4_t",
        descKey: "proPage.gallery_rev_4_d",
        shots: [
          { file: "guide-spiral-25d.webp", altKey: "proPage.gallery_rev_4_alt1" },
          { file: "guide-overview-dial-25d.webp", altKey: "proPage.gallery_rev_4_alt2" },
          { file: "guide-overview-cycle-25d.webp", altKey: "proPage.gallery_rev_4_alt3" },
        ],
      },
      {
        titleKey: "proPage.gallery_rev_5_t",
        descKey: "proPage.gallery_rev_5_d",
        shots: [{ file: "guide-overview-stream-entry.webp", altKey: "proPage.gallery_rev_5_alt" }],
      },
      {
        titleKey: "proPage.gallery_rev_6_t",
        descKey: "proPage.gallery_rev_6_d",
        shots: [
          { file: "guide-overview-stream-projects.webp", altKey: "proPage.gallery_rev_6_alt1" },
          { file: "guide-overview-stream-models.webp", altKey: "proPage.gallery_rev_6_alt2" },
          { file: "guide-overview-stream-agents.webp", altKey: "proPage.gallery_rev_6_alt3" },
          { file: "guide-overview-stream-energy.webp", altKey: "proPage.gallery_rev_6_alt4" },
          { file: "guide-overview-stream-ink.webp", altKey: "proPage.gallery_rev_6_alt5" },
        ],
      },
    ],
  },
];

function notify(msg) {
  if (typeof OB.Notice === "function") new OB.Notice(msg);
}

function addBoldLeadItem(listEl, boldKey, textKey) {
  const li = listEl.createEl("li");
  li.createEl("strong", { text: t(boldKey) });
  li.createSpan({ text: t(textKey) });
}

function addLinkButton(parent, label, onClick, { cta = false } = {}) {
  const btn = parent.createEl("button", {
    cls: cta ? "mod-cta" : undefined,
    text: label,
    attr: { type: "button" },
  });
  btn.onclick = onClick;
  return btn;
}

function renderStatusSection(tab, containerEl, host) {
  const plugin = tab.plugin;
  containerEl.createEl("h3", { text: t("proPage.sec_status") });

  const panel = containerEl.createDiv({ cls: "naut-pro-panel" });
  const card = panel.createDiv({ cls: "naut-pro-card" });
  const badgeEl = card.createSpan({ cls: "naut-pro-badge" });
  const statusEl = card.createDiv({ cls: "naut-pro-status" });
  card.createDiv({ cls: "naut-pro-terms", text: t("pro.terms_note") });

  const syncStatusCard = () => {
    const pro = plugin.checkProScope?.("review") || { mode: "preview", trialDaysLeft: 14, updatesUntil: "" };
    const st = plugin._proState || {};
    const badge = formatProBadgeMeta(pro);
    badgeEl.className = badge.cls;
    badgeEl.setText(badge.text);
    statusEl.setText(formatProStatusText(pro, st));
    return { pro, st };
  };
  const { pro: initialPro, st: initialSt } = syncStatusCard();

  if (initialPro?.mode !== "licensed" && plugin.refreshOnlinePro) {
    plugin.refreshOnlinePro().then(() => {
      if (statusEl.isConnected !== false) syncStatusCard();
    }).catch(() => {});
  }

  const msgEl = panel.createDiv({ cls: "naut-pro-msg", attr: { role: "status" } });
  panel.createDiv({ cls: "naut-pro-lbl", text: t("pro.input_label") });
  const input = panel.createEl("textarea", {
    cls: "naut-pro-input",
    attr: { rows: "2", spellcheck: "false", placeholder: "NSR-... / NSPRO-..." },
  });
  input.value = initialSt.key || "";

  const actions = panel.createDiv({ cls: "naut-pro-actions" });
  const openOnline = (code = "") => {
    if (typeof OnlineProModal !== "function" || !plugin.proActivation) return;
    new OnlineProModal(plugin, { code, onChanged: () => tab.display() }).open();
  };

  addLinkButton(actions, t("pro.buy_early_bird"), () => host.openExternalUrl(PRO_PURCHASE_URL));
  if (plugin.proActivation) {
    addLinkButton(actions, t("pro.online_title"), () => openOnline());
  }
  if (initialSt.key) {
    addLinkButton(actions, t("pro.remove_key"), async () => {
      if (!(await plugin.clearProLicense?.())) {
        msgEl.setText(t("pro.err_save"));
        return;
      }
      await plugin.refreshOnlinePro?.().catch(() => {});
      notify(t("pro.key_removed"));
      tab.display();
    });
  }
  if (plugin._onlinePro) {
    addLinkButton(actions, t("pro.online_clear_binding"), async () => {
      if (!(await plugin.clearOnlineProBinding?.())) {
        msgEl.setText(t("pro.err_save"));
        return;
      }
      notify(t("pro.online_binding_removed"));
      tab.display();
    });
  }

  const spacer = actions.createDiv({ cls: "naut-pro-spacer" });
  spacer.setAttribute("aria-hidden", "true");

  const activateBtn = addLinkButton(actions, t("pro.activate_btn"), () => runActivate(), { cta: true });
  const runActivate = async () => {
    const raw = input.value.trim();
    if (!raw) {
      input.addClass("naut-bad-input");
      msgEl.setText(t("pro.err_empty"));
      input.focus?.();
      return;
    }
    const compact = raw.replace(/\s+/g, "");
    if (ONLINE_PRO_KEY.test(compact) && plugin.proActivation) {
      openOnline(compact);
      return;
    }
    activateBtn.disabled = true;
    try {
      const res = await plugin.activateProLicense?.(raw);
      if (res?.status === "active") {
        notify(t("pro.activated_notice_tpl", { v0: res.updatesUntil }));
        tab.display();
      } else if (res?.status === "update_expired") {
        syncStatusCard();
        msgEl.setText(t("pro.err_update_expired_tpl", { v0: res.updatesUntil, v1: PRO_BUILD_DATE }));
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

function renderCompareSection(containerEl, host) {
  containerEl.createEl("h3", { text: t("proPage.sec_compare") });

  const hero = containerEl.createDiv({ cls: "naut-pro-page-card" });
  hero.createDiv({ cls: "naut-pro-page-eyebrow", text: t("proPage.hero_eyebrow") });
  hero.createDiv({ cls: "naut-pro-page-title", text: t("proPage.hero_title") });
  hero.createEl("p", { cls: "naut-pro-page-lead", text: t("proPage.hero_lead") });

  const grid = containerEl.createDiv({ cls: "naut-pro-tier-grid" });

  const coreCard = grid.createDiv({ cls: "naut-pro-tier" });
  const coreHead = coreCard.createDiv({ cls: "naut-pro-tier-head" });
  coreHead.createSpan({ text: t("proPage.tier_core_title") });
  coreHead.createSpan({ cls: "naut-pro-tier-tag", text: t("proPage.tier_core_tag") });
  const coreList = coreCard.createEl("ul", { cls: "naut-pro-pts" });
  for (const k of ["proPage.tier_core_1", "proPage.tier_core_2", "proPage.tier_core_3"]) {
    coreList.createEl("li", { text: t(k) });
  }

  const proCard = grid.createDiv({ cls: "naut-pro-tier is-pro" });
  const proHead = proCard.createDiv({ cls: "naut-pro-tier-head" });
  proHead.createSpan({ text: t("proPage.tier_pro_title") });
  proHead.createSpan({ cls: "naut-pro-tier-tag", text: t("proPage.tier_pro_tag") });
  const proList = proCard.createEl("ul", { cls: "naut-pro-pts" });
  for (let i = 1; i <= 7; i++) {
    addBoldLeadItem(proList, `proPage.tier_pro_${i}_b`, `proPage.tier_pro_${i}`);
  }

  const links = hero.createDiv({ cls: "naut-pro-link-row" });
  addLinkButton(links, t("proPage.btn_roadmap"), () => host.openExternalUrl(ROADMAP_URL));
  addLinkButton(links, t("proPage.btn_community"), () => host.openExternalUrl(COMMUNITY_URL));
}

function renderGallerySection(tab, containerEl, host) {
  containerEl.createEl("h3", { text: t("proPage.sec_gallery") });
  containerEl.createEl("p", { cls: "setting-item-description", text: t("proPage.gallery_hint") });

  for (const group of GALLERY_GROUPS) {
    const box = containerEl.createDiv({ cls: "naut-pro-gallery-group" });
    box.createEl("h4", { cls: "naut-pro-gallery-h", text: t(group.headingKey) });
    for (const item of group.items) {
      const entry = box.createDiv({ cls: "naut-pro-gallery-item" });
      entry.createDiv({ cls: "naut-pro-gallery-title", text: t(item.titleKey) });
      entry.createEl("p", { cls: "naut-pro-gallery-desc", text: t(item.descKey) });
      const gridCls = item.shots.length > 1 ? "naut-pro-shot-grid is-multi" : "naut-pro-shot-grid";
      const shotGrid = entry.createDiv({ cls: gridCls });
      for (const shot of item.shots) {
        const url = `${WELCOME_GUIDE_IMAGE_BASE}/${shot.file}`;
        const alt = t(shot.altKey);
        const btn = shotGrid.createEl("button", {
          cls: "naut-pro-shot",
          attr: { type: "button", title: alt, "aria-label": alt },
        });
        btn.createEl("img", {
          cls: "naut-pro-shot-img",
          attr: { src: url, alt, loading: "lazy" },
        });
        btn.createSpan({ cls: "naut-pro-shot-cap", text: alt });
        btn.onclick = () => host.openExternalUrl(url);
      }
    }
  }

  const foot = containerEl.createDiv({ cls: "naut-pro-link-row" });
  addLinkButton(foot, t("settings.open_guide_example"), () => tab.plugin.openWelcomeGuide?.());
}

function addQuietLink(parent, label, onClick) {
  const btn = parent.createEl("button", {
    cls: "naut-pro-link-btn",
    text: label,
    attr: { type: "button" },
  });
  btn.onclick = onClick;
  return btn;
}

function addQuietLinkRow(parent, items) {
  const row = parent.createDiv({ cls: "naut-pro-text-links" });
  items.forEach(([label, onClick], idx) => {
    if (idx > 0) row.createSpan({ cls: "naut-pro-link-sep", text: "·", attr: { "aria-hidden": "true" } });
    addQuietLink(row, label, onClick);
  });
  return row;
}

function renderPurchaseSection(containerEl, host) {
  containerEl.createEl("h3", { text: t("proPage.sec_purchase") });

  const buyCard = containerEl.createDiv({ cls: "naut-pro-page-card naut-pro-buy-card" });
  const head = buyCard.createDiv({ cls: "naut-pro-buy-head" });
  head.createSpan({ cls: "naut-pro-page-eyebrow", text: t("proPage.buy_eyebrow") });
  head.createSpan({ cls: "naut-pro-early-badge", text: t("proPage.buy_badge") });

  const priceRow = buyCard.createDiv({ cls: "naut-pro-price-row" });
  priceRow.createSpan({ cls: "naut-pro-price", text: t("proPage.buy_price") });
  priceRow.createSpan({ cls: "naut-pro-orig", text: t("proPage.buy_orig") });

  const perks = buyCard.createDiv({ cls: "naut-pro-perks" });
  for (const key of ["proPage.perk_plugin", "proPage.perk_ios", "proPage.perk_terms"]) {
    const perk = perks.createSpan({ cls: "naut-pro-perk" });
    perk.createSpan({ cls: "naut-pro-perk-mark", text: "✓", attr: { "aria-hidden": "true" } });
    perk.createSpan({ text: t(key) });
  }

  const payGrid = buyCard.createDiv({ cls: "naut-pro-pay-grid" });

  const onlineCol = payGrid.createDiv({ cls: "naut-pro-pay-online" });
  const onlineBody = onlineCol.createDiv({ cls: "naut-pro-pay-body" });
  onlineBody.createEl("h4", { text: t("proPage.intl_title") });
  onlineBody.createEl("p", { text: t("proPage.intl_desc") });
  const onlineCta = onlineCol.createDiv({ cls: "naut-pro-pay-cta" });
  addLinkButton(onlineCta, t("proPage.btn_buy_creem"), () => host.openExternalUrl(PRO_CREEM_CHECKOUT_URL), { cta: true });
  onlineCta.createSpan({ cls: "naut-pro-pay-methods", text: t("proPage.intl_methods") });

  const wechatCol = payGrid.createDiv({ cls: "naut-pro-pay-wechat" });
  const qrAlt = t("proPage.qr_alt");
  const qrOpenLabel = t("proPage.qr_open_img");
  const qrBtn = wechatCol.createEl("button", {
    cls: "naut-pro-qr-btn",
    attr: { type: "button", title: qrOpenLabel, "aria-label": qrOpenLabel },
  });
  qrBtn.createEl("img", {
    cls: "naut-pro-qr-img",
    attr: { src: PRO_WECHAT_QR_URL, alt: qrAlt, loading: "lazy" },
  });
  qrBtn.onclick = () => host.openExternalUrl(PRO_WECHAT_QR_URL);

  const qrInfo = wechatCol.createDiv({ cls: "naut-pro-qr-info" });
  qrInfo.createEl("h4", { text: t("proPage.qr_title") });
  qrInfo.createEl("p", { text: t("proPage.qr_desc") });
  addQuietLinkRow(qrInfo, [
    [t("proPage.btn_email_receipt"), () => host.openExternalUrl(PRO_MAILTO_URL)],
    [t("proPage.btn_copy_email"), async () => {
      await host.writeClipboard?.(PRO_CONTACT_EMAIL);
      notify(t("proPage.copied_email_tpl", { v0: PRO_CONTACT_EMAIL }));
    }],
  ]);

  const steps = buyCard.createEl("ol", { cls: "naut-pro-steps" });
  for (let i = 1; i <= 3; i++) {
    const li = steps.createEl("li", { cls: "naut-pro-step" });
    const stepHead = li.createDiv({ cls: "naut-pro-step-head" });
    stepHead.createSpan({ cls: "naut-pro-step-num", text: `0${i}` });
    stepHead.createEl("strong", { cls: "naut-pro-step-title", text: t(`proPage.step${i}_b`) });
    li.createEl("p", { cls: "naut-pro-step-desc", text: t(`proPage.step${i}`) });
  }

  const footer = buyCard.createDiv({ cls: "naut-pro-buy-footer" });
  addQuietLinkRow(footer, [
    [t("proPage.btn_open_web"), () => host.openExternalUrl(PRO_PURCHASE_URL)],
    [t("proPage.link_terms"), () => host.openExternalUrl(PRO_TERMS_URL)],
    [t("proPage.link_privacy"), () => host.openExternalUrl(PRO_PRIVACY_URL)],
    [t("proPage.link_refund"), () => host.openExternalUrl(PRO_REFUND_URL)],
    [t("proPage.link_contact"), () => host.openExternalUrl(PRO_MAILTO_URL)],
  ]);
}

function renderFaqSection(containerEl, host) {
  containerEl.createEl("h3", { text: t("proPage.sec_faq") });
  const grid = containerEl.createDiv({ cls: "naut-pro-faq-grid" });
  for (let i = 1; i <= 4; i++) {
    const item = grid.createDiv({ cls: "naut-pro-faq-item" });
    item.createEl("h4", { text: t(`proPage.faq_${i}_q`) });
    item.createEl("p", { text: t(`proPage.faq_${i}_a`) });
    if (i === 4) {
      const row = item.createDiv({ cls: "naut-pro-link-row" });
      addLinkButton(row, t("proPage.link_refund"), () => host.openExternalUrl(PRO_REFUND_URL));
    }
  }
}

/**
 * Render the dedicated "Pro" settings tab with live activation, tier comparison, feature gallery, purchase steps, and FAQ.
 */
export function renderProSettings(tab, containerEl) {
  const host = tab.plugin?.host || defaultHost;
  containerEl.addClass?.("naut-pro-page");
  renderStatusSection(tab, containerEl, host);
  renderCompareSection(containerEl, host);
  renderGallerySection(tab, containerEl, host);
  renderPurchaseSection(containerEl, host);
  renderFaqSection(containerEl, host);
}
