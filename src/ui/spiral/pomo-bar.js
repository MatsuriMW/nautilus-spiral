import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { pomoFormatLeft, pomoMinutes, pomoTimeRange } from "../../core/pomodoro.js";
import { clock, dur } from "../../core/time.js";

/**
 * Render the active Pomodoro countdown or preset selector bar (shown on today's view).
 */
export function renderPomodoroBar({ root, view, plugin, dayKey, cfg }) {
  const pomo = plugin.ensurePomodoro();
  const hist = (cfg.pomodoroHistory && cfg.pomodoroHistory[dayKey]) || [];
  const barEl = root.createDiv({ cls: "naut-pomo" + (pomo.active ? " is-active" : "") });

  if (pomo.active) {
    const a = pomo.active;
    const range = pomoTimeRange(a, cfg);
    const top = barEl.createDiv({ cls: "naut-pomo-row" });
    top.createSpan({ cls: "naut-pomo-ico", text: "🍅" });
    const cd = top.createSpan({ cls: "naut-pomo-cd", text: pomoFormatLeft(a.end - Date.now()) });
    if (range) top.createSpan({ cls: "naut-pomo-end", text: `→ ${clock(range[1])}` });
    const pomoLabel = a.task?.label || a.label || "";
    if (pomoLabel) {
      const lbl = top.createSpan({ cls: "naut-pomo-task" + (a.task ? "" : " is-static"), text: pomoLabel, attr: { title: pomoLabel } });
      if (a.task) lbl.onclick = () => plugin.openPomodoroTask(a.task);
    }
    if (a.task) {
      const focusBtn = top.createEl("button", {
        cls: "naut-pomo-focus-btn",
        attr: { type: "button", title: t("spiral.focus_pomo_task"), "aria-label": t("spiral.focus_pomo_task") },
      });
      if (OB.setIcon) {
        OB.setIcon(focusBtn, "crosshair");
        if (!focusBtn.querySelector?.("svg")) OB.setIcon(focusBtn, "target");
      } else {
        focusBtn.setText("◎");
      }
      focusBtn.onclick = () => plugin.focusActiveTask?.(view);
    }
    const stopBtn = top.createEl("button", {
      cls: "naut-pomo-btn",
      text: t("spiral.stop"),
      attr: {
        title: a.task
          ? t("spiral.stop_pomodoro_logs_actual_time")
          : t("spiral.cancel_this_reservation_won_t"),
      },
    });
    stopBtn.onclick = () => plugin.stopPomodoro(false, { ask: true });
    const prog = barEl.createDiv({ cls: "naut-pomo-prog" });
    const fillEl = prog.createDiv({ cls: "naut-pomo-fill" });
    const paint = () => {
      const left = a.end - Date.now();
      cd.setText(pomoFormatLeft(left));
      const pct = Math.min(100, Math.max(0, ((Date.now() - a.start) / Math.max(1, a.end - a.start)) * 100));
      fillEl.style.width = `${pct.toFixed(1)}%`;
      if (left <= 0) plugin.tickPomodoro();
    };
    paint();
    view._pomoTimer = window.setInterval(paint, 1000);
    return;
  }

  const top = barEl.createDiv({ cls: "naut-pomo-row" });
  top.createSpan({ cls: "naut-pomo-ico", text: "🍅" });
  const segs = top.createDiv({ cls: "naut-pomo-presets" });
  for (const [id, label] of [["15", "15m"], ["25", "25m"], ["custom", t("spiral.custom")]]) {
    const b = segs.createEl("button", { cls: "naut-pomo-pill" + (pomo.preset === id ? " is-on" : ""), text: label });
    b.onclick = () => plugin.setPomodoroPreset(id);
  }
  if (pomo.preset === "custom") {
    const inp = top.createEl("input", {
      cls: "naut-pomo-custom",
      attr: {
        type: "number",
        min: "1",
        max: "240",
        value: String(pomo.customMinutes || 45),
        "aria-label": t("spiral.custom_minutes"),
      },
    });
    const commit = () => plugin.setPomodoroCustom(inp.value);
    inp.onchange = commit;
    inp.onkeydown = (e) => {
      if (e.key === "Enter") {
        commit();
        plugin.startPomodoro();
      }
    };
  }
  const go = top.createEl("button", {
    cls: "naut-pomo-btn is-start",
    attr: {
      title: t("spiral.start_pomodoro_reserve_the_next_tpl", { v0: dur(pomoMinutes(pomo)) }),
      "aria-label": t("spiral.start_pomodoro"),
    },
  });
  if (OB.setIcon) OB.setIcon(go, "play");
  else go.setText("▶");
  go.onclick = () => plugin.startPomodoro();
  if (hist.length) {
    const sum = hist.reduce((k, x) => k + (x.minutes || 0), 0);
    top.createSpan({
      cls: "naut-pomo-count",
      text: `×${hist.length}`,
      attr: { title: t("spiral.completed_today_total_tpl", { v0: hist.length, v1: dur(sum) }) },
    });
  }
}
