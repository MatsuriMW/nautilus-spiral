import { t } from "../../i18n/index.js";
import { pad } from "../../core/time.js";

/**
 * Format an epoch millisecond timestamp as local `HH:mm`.
 */
function formatStaleTimeLabel(ms) {
  const d = new Date(Number(ms) || Date.now());
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatIdleLabel(idleMinutes) {
  const total = Math.max(1, Math.round(Number(idleMinutes) || 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

/**
 * Render the quiet ask-before-pause Stale DOING Guard banner below the SpiralView header.
 * Never mutates the journal automatically; each alert offers keep, rollback-pause, or pause-now.
 */
export function renderStaleDoingBanner({ root, plugin, realRel, playing }) {
  if (realRel !== 0 || playing) return false;
  const alerts = plugin?.getStaleDoingAlerts?.() || [];
  if (!alerts.length) return false;

  const box = root.createDiv({ cls: "naut-stale-guard" });
  const head = box.createDiv({ cls: "naut-stale-guard-head" });
  head.createSpan({ cls: "naut-stale-guard-dot", attr: { "aria-hidden": "true" } });
  head.createSpan({ cls: "naut-stale-guard-title", text: t("plugin.stale_guard_title") });

  for (const alert of alerts) {
    const row = box.createDiv({ cls: "naut-stale-guard-item" });
    const atLabel = formatStaleTimeLabel(alert.lastActiveAt);
    const msg = alert.reason === "sleep"
      ? t("plugin.stale_guard_sleep_tpl", { v0: alert.label, v1: atLabel })
      : t("plugin.stale_guard_idle_tpl", { v0: alert.label, v1: formatIdleLabel(alert.idleMinutes), v2: atLabel });
    row.createDiv({ cls: "naut-stale-guard-msg", text: msg });

    const actions = row.createDiv({ cls: "naut-stale-guard-actions" });
    const keepBtn = actions.createEl("button", {
      cls: "mod-cta",
      text: t("plugin.stale_guard_keep"),
      attr: { type: "button", "data-stale-action": "keep" },
    });
    keepBtn.onclick = () => plugin?.keepStaleDoing?.(alert.key);

    const rollbackBtn = actions.createEl("button", {
      text: t("plugin.stale_guard_pause_at_tpl", { v0: atLabel }),
      attr: { type: "button", "data-stale-action": "rollback" },
    });
    rollbackBtn.onclick = () => plugin?.pauseStaleDoing?.(alert.key, { mode: "rollback" });

    const nowBtn = actions.createEl("button", {
      cls: "naut-stale-guard-quiet",
      text: t("plugin.stale_guard_pause_now"),
      attr: { type: "button", "data-stale-action": "now" },
    });
    nowBtn.onclick = () => plugin?.pauseStaleDoing?.(alert.key, { mode: "now" });
  }

  return true;
}
