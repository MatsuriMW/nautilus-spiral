import { t } from "../../i18n/index.js";
import { STREAM_BASELINES, STREAM_SKINS, resolveEffectiveStreamSmooth } from "../../core/overview-stream.js";

const SKIN_LABEL_KEYS = {
  galaxy: ["overview.stream_skin_galaxy", "overview.stream_skin_galaxy_tip"],
  ink: ["overview.stream_skin_ink", "overview.stream_skin_ink_tip"],
};

const BASELINE_LABEL_KEYS = {
  wiggle: ["overview.stream_base_wiggle", "overview.stream_base_wiggle_tip"],
  percent: ["overview.stream_base_percent", "overview.stream_base_percent_tip"],
  stacked: ["overview.stream_base_stacked", "overview.stream_base_stacked_tip"],
};

/**
 * Mount the compact "Display Settings ▾" button + popover for Overview Streamgraph.
 * Houses Skin, Baseline, Smoothing slider, and Stardust Drift toggle.
 */
export function mountStreamSettingsPopover({
  parent,
  doc,
  win,
  state,
  signal,
  getDaysLength,
  onSkinChange,
  onBaselineChange,
  onSmoothInput,
  onDriftToggle,
}) {
  const wrap = parent.createDiv({ cls: "naut-ov-stream-pop-wrap" });
  const triggerBtn = wrap.createEl("button", {
    cls: "naut-mini-btn naut-ov-stream-set-btn",
    text: t("overview.stream_settings_btn"),
    attr: { type: "button", "aria-expanded": "false" },
  });

  const pop = wrap.createDiv({ cls: "naut-popover naut-ov-stream-pop is-hidden" });
  let isOpen = false;
  let skinBtns = [];
  let baseBtns = [];
  let sliderEl = null;
  let smoothValEl = null;
  let smoothHintEl = null;
  let driftRow = null;
  let driftBtn = null;

  const setOpen = (next) => {
    isOpen = Boolean(next);
    pop.classList.toggle("is-hidden", !isOpen);
    triggerBtn.classList.toggle("is-on", isOpen);
    triggerBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  };

  const sync = () => {
    for (const { id, btn } of skinBtns) btn.classList.toggle("is-on", state.streamSkin === id);
    for (const { id, btn } of baseBtns) btn.classList.toggle("is-on", state.streamBaseline === id);
    const dLen = Number(getDaysLength?.()) || 0;
    const eff = resolveEffectiveStreamSmooth(dLen, state.streamSmooth);
    if (sliderEl) sliderEl.value = String(state.streamSmooth);
    if (smoothValEl) {
      smoothValEl.setText(eff < state.streamSmooth ? `${eff}d (${state.streamSmooth}d)` : `${state.streamSmooth}d`);
    }
    if (smoothHintEl) {
      smoothHintEl.classList.toggle("is-hidden", !(eff < state.streamSmooth));
    }
    if (driftRow && driftBtn) {
      driftRow.classList.toggle("is-hidden", state.streamSkin === "ink");
      driftBtn.classList.toggle("is-on", Boolean(state.streamDrift));
      driftBtn.setText(`${state.streamDrift ? "◉" : "○"} ${t("overview.stream_drift")}`);
    }
  };

  // Row 1: Style (Galaxy / Ink)
  const skinRow = pop.createDiv({ cls: "naut-ov-stream-pop-row" });
  skinRow.createSpan({ cls: "naut-ov-stream-pop-lbl", text: t("overview.stream_style_lbl") });
  const skinSeg = skinRow.createSpan({ cls: "naut-seg-ctrl" });
  skinBtns = STREAM_SKINS.map((sk) => {
    const [labelKey, tipKey] = SKIN_LABEL_KEYS[sk];
    const btn = skinSeg.createEl("button", {
      cls: state.streamSkin === sk ? "is-on" : "",
      text: t(labelKey),
      attr: { type: "button", title: t(tipKey) },
    });
    btn.onclick = () => {
      if (state.streamSkin === sk) return;
      onSkinChange?.(sk);
      sync();
    };
    return { id: sk, btn };
  });

  // Row 2: Baseline
  const baseRow = pop.createDiv({ cls: "naut-ov-stream-pop-row" });
  baseRow.createSpan({ cls: "naut-ov-stream-pop-lbl", text: t("overview.stream_baseline_lbl") });
  const baseSeg = baseRow.createSpan({ cls: "naut-seg-ctrl" });
  baseBtns = STREAM_BASELINES.map((bs) => {
    const [labelKey, tipKey] = BASELINE_LABEL_KEYS[bs];
    const btn = baseSeg.createEl("button", {
      cls: state.streamBaseline === bs ? "is-on" : "",
      text: t(labelKey),
      attr: { type: "button", title: t(tipKey) },
    });
    btn.onclick = () => {
      if (state.streamBaseline === bs) return;
      onBaselineChange?.(bs);
      sync();
    };
    return { id: bs, btn };
  });

  // Row 3: Smoothing slider
  const smoothRow = pop.createDiv({ cls: "naut-ov-stream-pop-row" });
  smoothRow.createSpan({ cls: "naut-ov-stream-pop-lbl", text: t("overview.stream_smooth") });
  const smoothCtrl = smoothRow.createSpan({ cls: "naut-ov-stream-smooth" });
  sliderEl = smoothCtrl.createEl("input", {
    attr: { type: "range", min: "1", max: "14", value: String(state.streamSmooth) },
  });
  smoothValEl = smoothCtrl.createSpan({ cls: "naut-ov-stream-smooth-val", text: `${state.streamSmooth}d` });
  sliderEl.oninput = () => {
    const val = Number(sliderEl.value) || 5;
    onSmoothInput?.(val);
    sync();
  };
  smoothHintEl = pop.createDiv({
    cls: "naut-ov-stream-pop-hint is-hidden",
    text: t("overview.stream_short_smooth_hint"),
  });

  // Row 4: Stardust drift toggle
  driftRow = pop.createDiv({ cls: "naut-ov-stream-pop-row" });
  driftRow.createSpan({ cls: "naut-ov-stream-pop-lbl", text: t("overview.stream_motion_lbl") });
  driftBtn = driftRow.createEl("button", {
    cls: `naut-ov-toggle${state.streamDrift ? " is-on" : ""}`,
    text: `${state.streamDrift ? "◉" : "○"} ${t("overview.stream_drift")}`,
    attr: { type: "button", title: t("overview.stream_drift_tip") },
  });
  driftBtn.onclick = () => {
    onDriftToggle?.();
    sync();
  };

  triggerBtn.onclick = (ev) => {
    ev?.stopPropagation?.();
    sync();
    setOpen(!isOpen);
  };

  if (typeof doc?.addEventListener === "function") {
    doc.addEventListener("pointerdown", (ev) => {
      if (isOpen && !wrap.contains?.(ev.target)) setOpen(false);
    }, { signal });
    doc.addEventListener("keydown", (ev) => {
      if (isOpen && ev.key === "Escape") setOpen(false);
    }, { signal });
  }
  void win;
  sync();

  return {
    wrap,
    triggerBtn,
    pop,
    sliderEl,
    sync,
    close: () => setOpen(false),
    isOpen: () => isOpen,
  };
}
