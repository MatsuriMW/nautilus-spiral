import { t } from "../../i18n/index.js";
import { VISUAL_THEMES, normalizeVisualTheme } from "../../core/visual-themes.js";
import { setVisualTheme } from "../theme-tokens.js";

/**
 * Render the 2×2 visual theme card picker with miniature surface/dual-arc previews.
 */
export function renderVisualThemePicker(tab, containerEl) {
  const themeBox = containerEl.createDiv({ cls: "naut-theme-setting" });
  const head = themeBox.createDiv({ cls: "naut-theme-setting-head" });
  head.createDiv({ cls: "naut-theme-setting-title", text: t("settings.visual_theme") });
  head.createDiv({ cls: "naut-theme-setting-desc", text: t("settings.visual_theme_desc") });
  const grid = themeBox.createDiv({ cls: "naut-theme-grid" });
  const curTheme = normalizeVisualTheme(tab.plugin.settings.visualTheme);
  const cards = [];
  for (const preset of VISUAL_THEMES) {
    const isOn = curTheme === preset.id;
    const card = grid.createEl("button", {
      cls: `naut-theme-card is-theme-${preset.id}${isOn ? " is-on" : ""}`,
      attr: { type: "button", "aria-pressed": isOn ? "true" : "false" },
    });
    const preview = card.createSpan({ cls: "naut-theme-preview", attr: { "aria-hidden": "true" } });
    preview.createSpan({ cls: "naut-theme-preview-track" });
    const bars = preview.createSpan({ cls: "naut-theme-preview-bars" });
    bars.createSpan({ cls: "naut-theme-preview-bar is-a" });
    bars.createSpan({ cls: "naut-theme-preview-bar is-b" });
    const meta = card.createDiv({ cls: "naut-theme-meta" });
    meta.createDiv({ cls: "naut-theme-name", text: t(preset.nameKey) });
    meta.createDiv({ cls: "naut-theme-desc", text: t(preset.descKey) });
    card.createSpan({ cls: "naut-theme-check", text: "✓", attr: { "aria-hidden": "true" } });
    cards.push({ id: preset.id, card });
    card.onclick = () => {
      setVisualTheme(tab.plugin, preset.id, containerEl.ownerDocument);
      for (const item of cards) {
        const on = item.id === preset.id;
        item.card.classList.toggle("is-on", on);
        item.card.setAttribute("aria-pressed", on ? "true" : "false");
      }
    };
  }
}
