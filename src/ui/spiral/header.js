import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { clockDay, formatScheduleDesc, matchSchedulePreset, resolveDayBounds } from "../../core/time.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { bindTouchContextMenu, showMenuAtEvent } from "../dom-helpers.js";
import { openSpiralExportMenu } from "../export/spiral-playback.js";

/**
 * Render the SpiralView top navigation and action bar.
 * Returns `{ missingFile: true }` when the target daily note does not exist.
 */
export function renderSpiralHeader({ root, view, plugin, file, date, dayKey, cfg, labelPolicy, playing, depth25dActive = !!cfg.spiralDepth25d, focusNowActive = false }) {
  const head = root.createDiv({ cls: "naut-head" });
  const prev = head.createEl("button", { text: "‹" });
  head.createSpan({ cls: "naut-date", text: date.format(t("spiral.ddd_mmm_d")) });
  const next = head.createEl("button", { text: "›" });
  const todayBtn = head.createEl("button", { text: t("modals.today") });
  prev.onclick = () => view.go(view.offset - 1);
  next.onclick = () => view.go(view.offset + 1);
  todayBtn.onclick = () => view.go(0);
  todayBtn.disabled = view.offset === 0;

  {
    const b = resolveDayBounds(cfg, date.format(cfg.format)).bounds;
    const set = b.start != null || b.end != null;
    const curPreset = matchSchedulePreset(cfg);
    const schedPrefix = `${curPreset ? curPreset.name : t("spiral.custom_schedule")}（${formatScheduleDesc(cfg)}）`;
    const schedSuffix = set
      ? t("spiral.today_tpl", {
        v0: b.start != null ? clockDay(b.start) : "--:--",
        v1: b.end != null ? clockDay(b.end) : "--:--",
      })
      : t("spiral.click_to_switch_preset_or");
    const schedBtn = head.createEl("button", {
      cls: "naut-playback naut-head-btn naut-schedule-btn" + (set ? " is-on" : ""),
      attr: { "aria-label": schedPrefix + schedSuffix },
    });
    if (OB.setIcon) {
      OB.setIcon(schedBtn, "sun-moon");
      if (!schedBtn.querySelector("svg")) OB.setIcon(schedBtn, "clock");
    } else {
      schedBtn.setText("☀");
    }
    schedBtn.onclick = (e) => view.openScheduleMenu(e, date, dayKey, schedBtn);
  }

  if (!isVaultFile(file)) {
    root.createDiv({ cls: "naut-empty", text: t("spiral.doesn_t_exist_yet_tpl", { v0: view.path() }) });
    return { missingFile: true };
  }

  const showLabelsNow = !playing && labelPolicy.show;
  const hideDoneBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (cfg.hideDoneOnSpiral ? " is-on" : ""),
    attr: {
      "aria-label": cfg.hideDoneOnSpiral
        ? t("spiral.show_completed_segments_on_spiral")
        : t("spiral.hide_completed_segments_on_spiral"),
    },
  });
  if (OB.setIcon) OB.setIcon(hideDoneBtn, cfg.hideDoneOnSpiral ? "eye-off" : "eye");
  else hideDoneBtn.setText(cfg.hideDoneOnSpiral ? "🙈" : "👁");
  hideDoneBtn.onclick = () => {
    cfg.hideDoneOnSpiral = !cfg.hideDoneOnSpiral;
    plugin.saveSoon();
    view.render({ force: true });
  };

  const modeNext = { auto: "active", active: "on", on: "off", off: "auto" };
  const modeTip = {
    auto: t("spiral.outer_labels_auto_all_on"),
    active: t("spiral.outer_labels_active_events_only"),
    on: t("spiral.outer_labels_all_including_done"),
    off: t("spiral.outer_labels_off_click_to"),
  };
  const curMode = ["auto", "active", "on", "off"].includes(cfg.showSpiralLabels) ? cfg.showSpiralLabels : "auto";
  const labelBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (showLabelsNow ? " is-on" : ""),
    attr: { "aria-label": modeTip[curMode] || modeTip.auto, "data-mode": curMode },
  });
  const shortNotice = {
    auto: t("spiral.outer_labels_auto"),
    active: t("spiral.outer_labels_active_events_only_1"),
    on: t("spiral.outer_labels_all_including_done_1"),
    off: t("spiral.outer_labels_off"),
  };
  if (OB.setIcon) OB.setIcon(labelBtn, "tag");
  else labelBtn.setText("🏷");
  labelBtn.onclick = () => {
    const nextMode = modeNext[curMode] || "auto";
    cfg.showSpiralLabels = nextMode;
    plugin.saveSoon();
    new OB.Notice(shortNotice[nextMode] || shortNotice.auto, 1600);
    view.render({ force: true });
  };
  const onLabelContext = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const menu = new OB.Menu();
    for (const [id, title] of [
      ["auto", t("spiral.auto_all_on_wide_active")],
      ["active", t("spiral.active_events_only_hide_done")],
      ["on", t("spiral.all_labels_including_done")],
      ["off", t("spiral.hide_outer_labels")],
    ]) {
      menu.addItem((mi) => {
        mi.setTitle(title);
        if (curMode === id && typeof mi.setChecked === "function") mi.setChecked(true);
        mi.onClick(() => {
          cfg.showSpiralLabels = id;
          plugin.saveSoon();
          view.render({ force: true });
        });
      });
    }
    showMenuAtEvent(menu, e);
  };
  labelBtn.oncontextmenu = onLabelContext;
  bindTouchContextMenu(labelBtn, onLabelContext);

  const depthBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (depth25dActive ? " is-on" : ""),
    attr: {
      "aria-label": depth25dActive
        ? t("spiral.depth_25d_on")
        : t("spiral.depth_25d_off"),
      "aria-pressed": depth25dActive ? "true" : "false",
    },
  });
  if (OB.setIcon) OB.setIcon(depthBtn, "layers");
  else depthBtn.setText("2.5D");
  depthBtn.onclick = () => view.toggleDepth25d();
  const onDepthContext = (e) => {
    e.preventDefault();
    cfg.spiral25dAngle = cfg.spiral25dAngle === "high" ? "iso" : "high";
    if (!depth25dActive) {
      return view.toggleDepth25d();
    }
    plugin.saveSoon();
    view.render({ force: true });
  };
  depthBtn.oncontextmenu = onDepthContext;
  bindTouchContextMenu(depthBtn, onDepthContext);

  const focusBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (focusNowActive ? " is-on" : ""),
    attr: {
      "aria-label": focusNowActive ? t("spiral.focus_now_on") : t("spiral.focus_now_off"),
      "aria-pressed": focusNowActive ? "true" : "false",
    },
  });
  if (OB.setIcon) {
    OB.setIcon(focusBtn, "crosshair");
    if (!focusBtn.querySelector("svg")) OB.setIcon(focusBtn, "target");
  } else {
    focusBtn.setText("◎");
  }
  focusBtn.onclick = () => view.toggleFocusNow();

  const collapseBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (cfg.spiralCollapsed ? " is-on" : ""),
    attr: {
      "aria-label": cfg.spiralCollapsed
        ? t("spiral.expand_spiral_chart")
        : t("spiral.collapse_spiral_chart_keeps_capacity"),
    },
  });
  if (OB.setIcon) OB.setIcon(collapseBtn, cfg.spiralCollapsed ? "chevron-right" : "chevron-down");
  else collapseBtn.setText(cfg.spiralCollapsed ? "▸" : "▾");
  collapseBtn.onclick = () => {
    cfg.spiralCollapsed = !cfg.spiralCollapsed;
    plugin.saveSoon();
    view.render({ force: true });
  };

  const exportBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn",
    attr: { "aria-label": t("spiral.export_image_menu") },
  });
  if (OB.setIcon) {
    OB.setIcon(exportBtn, "camera");
    if (!exportBtn.querySelector("svg")) OB.setIcon(exportBtn, "download");
  } else {
    exportBtn.setText("📷");
  }
  exportBtn.onclick = (e) => openSpiralExportMenu(view, e, exportBtn);

  const rvBtn = head.createEl("button", {
    cls: "naut-playback",
    attr: { "aria-label": t("spiral.open_full_review_day_week") },
  });
  if (OB.setIcon) OB.setIcon(rvBtn, "bar-chart-2");
  else rvBtn.setText("📊");
  rvBtn.onclick = () => plugin.openReviewView(view.offset ? { mode: "day", offset: view.offset } : { offset: 0 });

  const pb = head.createEl("button", {
    cls: "naut-playback" + (playing ? " is-playing" : ""),
    attr: {
      "aria-label": playing
        ? t("spiral.stop_playback")
        : t("spiral.play_back_the_whole_day"),
    },
  });
  if (OB.setIcon) OB.setIcon(pb, "play");
  else pb.setText("⏵");
  pb.onclick = () => view.play();

  return { missingFile: false };
}
