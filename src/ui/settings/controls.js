import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { formatChipList, mergeChipValues, parseChipTokens, splitList } from "../../core/path-utils.js";
import { createDisclosure } from "../dom-helpers.js";

/**
 * Render and wire scroll-tracking for the sticky per-tab settings table of contents.
 */
export function renderSettingsToc(containerEl, toc, header, headings, scrollTop) {
  if (!headings.length) {
    toc.style.display = "none";
    containerEl.scrollTop = scrollTop;
    return null;
  }
  toc.style.display = "";
  let active = -1;
  let lastJumpTop = null;
  const setActive = (index) => {
    if (index === active) return;
    buttons[active]?.removeAttribute("aria-current");
    buttons[index]?.setAttribute("aria-current", "location");
    active = index;
  };
  const buttons = headings.map((heading, index) => {
    const button = toc.createEl("button", { text: heading.textContent, attr: { type: "button" } });
    button.onclick = () => {
      const offset = containerEl.getBoundingClientRect().top + containerEl.clientTop + header.offsetHeight + 10;
      containerEl.scrollTop = index === 0 ? 0 : containerEl.scrollTop + heading.getBoundingClientRect().top - offset;
      lastJumpTop = containerEl.scrollTop;
      setActive(index);
    };
    return button;
  });
  const onScroll = () => {
    const top = containerEl.scrollTop;
    if (lastJumpTop !== null && Math.abs(top - lastJumpTop) < 1) return;
    lastJumpTop = null;
    if (top > 1 && top + containerEl.clientHeight >= containerEl.scrollHeight - 1) {
      setActive(headings.length - 1);
      return;
    }
    const threshold = header.getBoundingClientRect().bottom + 16;
    let index = 0;
    while (index + 1 < headings.length && headings[index + 1].getBoundingClientRect().top <= threshold) index++;
    setActive(index);
  };
  containerEl.scrollTop = scrollTop;
  onScroll();
  containerEl.addEventListener("scroll", onScroll, { passive: true });
  return () => containerEl.removeEventListener("scroll", onScroll);
}

/**
 * Create a collapsible `<details>` block for secondary/advanced settings.
 */
export function createAdvancedSection(containerEl, label) {
  return createDisclosure(containerEl, label, "naut-settings-advanced");
}

/**
 * Create an indented container grouping conditional child settings under their controlling toggle.
 */
export function createSettingSubgroup(containerEl) {
  return containerEl.createDiv({ cls: "naut-setting-sub" });
}

/**
 * Apply shared compact right-aligned tabular numeric styling to an `<input>` element.
 */
export function configureCompactNumericInput(el) {
  el?.addClass?.("naut-num-input");
  el?.setAttribute?.("inputmode", "decimal");
  el?.setAttribute?.("autocomplete", "off");
}

/**
 * Bind a trimmed text input setting to `plugin.settings[key]`.
 */
export function addTextSetting(plugin, containerEl, name, desc, key) {
  const s = plugin.settings;
  return new OB.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => inp
    .setValue(s[key])
    .onChange(async (v) => {
      s[key] = v.trim();
      await plugin.saveData(s);
      plugin.refresh();
    }));
}

/**
 * Bind a validated text setting with `naut-bad-input` feedback and blur-time value restoration.
 */
export function addValidatedTextSetting(containerEl, { name, desc, placeholder = "", format, parse, onValid, configureInput = null }) {
  return new OB.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => {
    if (placeholder) inp.setPlaceholder(placeholder);
    if (configureInput) configureInput(inp.inputEl);
    inp.setValue(format()).onChange(async (v) => {
      const parsed = parse(v);
      const ok = parsed != null;
      inp.inputEl.toggleClass("naut-bad-input", !ok);
      if (!ok) return;
      await onValid(parsed);
    });
    inp.inputEl.addEventListener("blur", () => {
      inp.inputEl.removeClass("naut-bad-input");
      inp.setValue(format());
    });
  });
}

/**
 * Bind a bounded numeric text input setting to `plugin.settings[key]`.
 */
export function addNumberSetting(plugin, containerEl, name, desc, key, min, max, { after = null } = {}) {
  const s = plugin.settings;
  return addValidatedTextSetting(containerEl, {
    name,
    desc,
    format: () => String(s[key]),
    parse: (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : null;
    },
    configureInput: configureCompactNumericInput,
    onValid: async (n) => {
      s[key] = n;
      await plugin.saveData(s);
      if (after) await after(n);
      plugin.refresh();
    },
  });
}

/**
 * Bind a boolean toggle setting to `tab.plugin.settings[key]`, with optional redraw/callback.
 */
export function addToggleSetting(tab, containerEl, name, desc, key, { defaultOn = false, redraw = false, after } = {}) {
  const s = tab.plugin.settings;
  return new OB.Setting(containerEl).setName(name).setDesc(desc).addToggle((tgl) => tgl
    .setValue(defaultOn ? s[key] !== false : !!s[key])
    .onChange(async (v) => {
      s[key] = v;
      await tab.plugin.saveData(s);
      if (after) await after(v);
      tab.plugin.refresh();
      if (redraw) tab.display();
    }));
}

/**
 * Bind a wrapping chip-tag input backed by a comma-separated string setting `plugin.settings[key]`.
 */
export function addChipListSetting(plugin, containerEl, name, desc, key, {
  tone = "",
  placeholder = "",
  defaultValue,
  validate = null,
  normalize = null,
  after = null,
} = {}) {
  const s = plugin.settings;
  const setting = new OB.Setting(containerEl).setName(name).setDesc(desc);
  const settingEl = setting.settingEl || setting.el;
  const controlEl = setting.controlEl || settingEl;
  settingEl.addClass?.("naut-setting-chips");

  const box = controlEl.createDiv({ cls: "naut-chips-box" });
  const listEl = box.createSpan({ cls: "naut-chips-list" });
  const inputEl = box.createEl("input", {
    cls: "naut-chips-input",
    attr: { type: "text", placeholder: placeholder || t("settings.add_item_placeholder") },
  });

  const hasDefault = defaultValue !== undefined;
  const defaultNorm = hasDefault ? formatChipList(splitList(defaultValue)) : "";
  let resetBtn = null;
  if (hasDefault) {
    resetBtn = controlEl.createEl("button", {
      cls: "naut-chips-reset clickable-icon",
      attr: { type: "button", "aria-label": t("settings.restore_default"), title: t("settings.restore_default") },
    });
    if (typeof OB.setIcon === "function") OB.setIcon(resetBtn, "rotate-ccw");
    else resetBtn.textContent = "↺";
  }

  let items = splitList(s[key]);
  let composing = false;

  const setBad = (bad) => {
    if (typeof box.toggleClass === "function") box.toggleClass("naut-bad-input", bad);
    else box.classList?.toggle?.("naut-bad-input", bad);
  };

  const syncResetBtn = () => {
    if (!resetBtn) return;
    resetBtn.style.display = formatChipList(items) === defaultNorm ? "none" : "";
  };

  const persist = async (nextItems) => {
    items = nextItems;
    s[key] = formatChipList(items);
    renderChips();
    await plugin.saveData(s);
    if (after) await after(s[key]);
    plugin.refresh();
  };

  const renderChips = () => {
    listEl.empty();
    items.forEach((token, idx) => {
      const chip = listEl.createSpan({ cls: `naut-chip${tone ? ` is-${tone}` : ""}` });
      if (tone === "prio") chip.createSpan({ cls: "naut-chip-dot", attr: { "aria-hidden": "true" } });
      chip.createSpan({ cls: "naut-chip-text", text: token });
      const rm = chip.createEl("button", {
        cls: "naut-chip-x",
        text: "×",
        attr: { type: "button", "aria-label": t("settings.remove_item_tpl", { v0: token }) },
      });
      rm.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        persist(items.filter((_, j) => j !== idx));
      };
    });
    syncResetBtn();
  };

  const commitTokens = (raw) => {
    const tokens = parseChipTokens(raw);
    if (!tokens.length) {
      setBad(false);
      return true;
    }
    if (validate && tokens.some((tok) => !validate(tok))) {
      setBad(true);
      return false;
    }
    const normalized = normalize ? tokens.map((tok) => normalize(tok)) : tokens;
    setBad(false);
    const merged = mergeChipValues(items, normalized);
    inputEl.value = "";
    if (merged.changed) persist(merged.items);
    return true;
  };

  inputEl.addEventListener("compositionstart", () => { composing = true; });
  inputEl.addEventListener("compositionend", () => { composing = false; });
  inputEl.addEventListener("keydown", (e) => {
    if (composing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commitTokens(inputEl.value);
    } else if (e.key === "Backspace" && !inputEl.value && items.length) {
      e.preventDefault();
      persist(items.slice(0, -1));
    }
  });
  inputEl.addEventListener("input", () => {
    if (composing) return;
    const val = inputEl.value;
    setBad(false);
    const sepMatch = /^(.*)([,，\r\n])([^,，\r\n]*)$/.exec(val);
    if (!sepMatch) return;
    const head = sepMatch[1];
    const tail = sepMatch[3];
    const tokens = parseChipTokens(head);
    if (validate && tokens.some((tok) => !validate(tok))) {
      setBad(true);
      return;
    }
    const normalized = normalize ? tokens.map((tok) => normalize(tok)) : tokens;
    const merged = mergeChipValues(items, normalized);
    inputEl.value = tail;
    if (merged.changed) persist(merged.items);
  });
  inputEl.addEventListener("blur", () => {
    if (!inputEl.value.trim()) {
      inputEl.value = "";
      setBad(false);
      return;
    }
    if (!commitTokens(inputEl.value)) {
      inputEl.value = "";
      setBad(false);
    }
  });

  box.addEventListener?.("click", (e) => {
    if (e.target?.tagName !== "BUTTON") inputEl.focus?.();
  });
  if (resetBtn) {
    resetBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      inputEl.value = "";
      setBad(false);
      persist(splitList(defaultValue));
    };
  }

  renderChips();
  return setting;
}
