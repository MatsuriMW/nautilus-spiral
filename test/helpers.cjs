const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT_DIR = path.resolve(__dirname, "..");
const DEFAULT_SOURCE = process.argv[2] || path.join(ROOT_DIR, "main.js");

function makeMockEl(tag = "div", opts = {}) {
  const classSet = new Set(String(opts.cls || "").split(/\s+/).filter(Boolean));
  const syncCls = (el) => {
    el.cls = [...classSet].join(" ");
    el.className = el.cls;
  };
  const el = {
    tag,
    tagName: String(tag || "div").toUpperCase(),
    cls: [...classSet].join(" "),
    className: [...classSet].join(" "),
    text: opts.text ?? "",
    textContent: opts.text ?? "",
    children: [],
    attrs: { ...(opts.attr || {}) },
    style: {
      values: {},
      setProperty(k, v) { this.values[k] = v; },
      removeProperty(k) { delete this.values[k]; },
      getPropertyValue(k) { return this.values[k] || ""; },
    },
    classList: {
      add(...cs) { for (const c of cs) if (c) classSet.add(c); syncCls(el); },
      remove(...cs) { for (const c of cs) classSet.delete(c); syncCls(el); },
      toggle(c, force) {
        if (force === undefined) force = !classSet.has(c);
        if (force) classSet.add(c);
        else classSet.delete(c);
        syncCls(el);
      },
      contains(c) { return classSet.has(c); },
    },
    addClass(...cs) { for (const c of String(cs.join(" ")).split(/\s+/).filter(Boolean)) classSet.add(c); syncCls(el); },
    removeClass(...cs) { for (const c of cs) classSet.delete(c); syncCls(el); },
    toggleClass(c, force) { el.classList.toggle(c, force); },
    hasClass(c) { return classSet.has(c); },
    empty() { el.children = []; },
    setText(t) { el.text = String(t ?? ""); el.textContent = el.text; },
    appendText(t) { el.text += String(t ?? ""); el.textContent = el.text; },
    setAttribute(k, v) { el.attrs[k] = String(v); },
    setAttr(k, v) { el.attrs[k] = String(v); },
    appendChild(child) { el.children.push(child); return child; },
    insertBefore(child, ref) {
      const idx = el.children.indexOf(ref);
      if (idx < 0) el.children.push(child);
      else el.children.splice(idx, 0, child);
      return child;
    },
    createDiv(o = {}) { return el.createEl("div", o); },
    createSpan(o = {}) { return el.createEl("span", o); },
    createEl(t, o = {}) {
      const c = makeMockEl(t, o);
      el.children.push(c);
      return c;
    },
    closest() { return null; },
  };
  return el;
}

function makeMoment(input, fmt, { defaultDate = new Date(2026, 10, 27, 15, 0, 0), fixedHHmm = null } = {}) {
  let d;
  if (typeof input === "string") {
    const m = /^(\d{4})[-_](\d{2})[-_](\d{2})$/.exec(input);
    d = m ? new Date(+m[1], +m[2] - 1, +m[3], 12, 0, 0) : new Date(input);
  } else {
    d = input ? new Date(input) : new Date(defaultDate.getTime());
  }
  const pad2 = (n) => String(n).padStart(2, "0");
  const api = {
    format(f = "YYYY_MM_DD") {
      if (f === "HH:mm") return fixedHHmm || `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
      if (f === "YYYY-MM-DD") return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
      if (f === "YYYY/MM/DD") return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
      if (f === "YYYYMMDD") return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
      if (f === "M/D") return `${d.getMonth() + 1}/${d.getDate()}`;
      return `${d.getFullYear()}_${pad2(d.getMonth() + 1)}_${pad2(d.getDate())}`;
    },
    isoWeekYear() { return d.getFullYear(); },
    isoWeek() {
      const jan1 = new Date(d.getFullYear(), 0, 1);
      return Math.ceil((((d - jan1) / 86400000) + jan1.getDay() + 1) / 7);
    },
    day: () => d.getDay(),
    hours: () => d.getHours(),
    minutes: () => d.getMinutes(),
    year: () => d.getFullYear(),
    month: () => d.getMonth(),
    date: () => d.getDate(),
    valueOf: () => d.getTime(),
    isValid: () => !Number.isNaN(d.getTime()),
    isBefore: () => false,
    isAfter: () => false,
    clone() { return makeMoment(new Date(d.getTime()), fmt, { defaultDate, fixedHHmm }); },
    add(n) { return makeMoment(new Date(d.getTime() + n * 86400000), fmt, { defaultDate, fixedHHmm }); },
    subtract(n) { return makeMoment(new Date(d.getTime() - n * 86400000), fmt, { defaultDate, fixedHHmm }); },
    startOf() { return makeMoment(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0), fmt, { defaultDate, fixedHHmm }); },
    endOf() { return makeMoment(new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59), fmt, { defaultDate, fixedHHmm }); },
    diff(other) {
      const a = new Date(d.getFullYear(), d.getMonth(), d.getDate());
      const b = new Date(
        other?.year ? other.year() : d.getFullYear(),
        other?.month ? other.month() : d.getMonth(),
        other?.date ? other.date() : d.getDate(),
      );
      return Math.round((a - b) / 86400000);
    },
  };
  return api;
}

function createObsidianStub({ lang = "zh", defaultDate, fixedHHmm, onModalOpen, onMenuBuild, onNotice, obOverrides = {} } = {}) {
  class TFile {
    constructor(p) {
      this.path = p;
      this.basename = path.basename(p, ".md");
      this.extension = path.extname(p).slice(1);
      this.stat = { mtime: Date.now() };
    }
  }
  const OB = {
    Plugin: class Plugin {},
    ItemView: class ItemView {},
    PluginSettingTab: class PluginSettingTab {},
    Modal: class Modal {
      constructor() {
        this.modalEl = makeMockEl("div");
        this.contentEl = makeMockEl("div");
      }
      open() { onModalOpen?.(this); }
      close() {}
    },
    FuzzySuggestModal: class FuzzySuggestModal {},
    MarkdownView: class MarkdownView {},
    MarkdownRenderChild: class MarkdownRenderChild {},
    Menu: class Menu {
      constructor({ isSubmenu = false } = {}) {
        this.items = [];
        this._hideCbs = [];
        if (!isSubmenu) onMenuBuild?.(this);
      }
      addSeparator() { this.items.push({ sep: true }); }
      addItem(fn) {
        const it = {
          title: "",
          checked: false,
          disabled: false,
          submenu: null,
          setTitle(t) { this.title = t; return this; },
          setChecked(v) { this.checked = v; return this; },
          setDisabled(v) { this.disabled = v; return this; },
          setSubmenu() {
            const sub = new Menu({ isSubmenu: true });
            this.submenu = sub;
            return sub;
          },
          onClick(cb) { this.cb = cb; return this; },
        };
        fn(it);
        this.items.push(it);
      }
      onHide(cb) { this._hideCbs.push(cb); return this; }
      hide() { for (const cb of this._hideCbs.splice(0)) cb(); }
      showAtMouseEvent() {}
    },
    Notice: class Notice {
      constructor(msg) { this.msg = msg; onNotice?.(msg, this); }
      hide() {}
    },
    TFile,
    Platform: { isMacOS: true, isDesktopApp: true },
    getLanguage: () => lang,
    moment: (input, fmt) => makeMoment(input, fmt, { defaultDate, fixedHHmm }),
    debounce: (fn) => { const f = (...args) => fn(...args); f.cancel = () => {}; return f; },
    setIcon: () => {},
    ...obOverrides,
  };
  return OB;
}

function loadBuiltBundle(sourcePath = DEFAULT_SOURCE, {
  lang = "zh",
  defaultDate,
  fixedHHmm,
  onModalOpen,
  onMenuBuild,
  onNotice,
  obOverrides,
  extraGlobals = {},
  appendCode = "",
} = {}) {
  const code = fs.readFileSync(sourcePath, "utf8");
  const OB = createObsidianStub({ lang, defaultDate, fixedHHmm, onModalOpen, onMenuBuild, onNotice, obOverrides });
  const ctx = {
    require: (id) => (id === "obsidian" ? OB : require(id)),
    module: { exports: {} },
    console,
    process,
    Buffer,
    Date,
    URL,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    ...extraGlobals,
  };
  vm.runInNewContext(appendCode ? `${code}\n${appendCode}` : code, ctx, { filename: sourcePath });
  const Plugin = ctx.module.exports;
  return { Plugin, core: Plugin.core, OB, ctx, sourcePath, code };
}

module.exports = {
  ROOT_DIR,
  DEFAULT_SOURCE,
  makeMockEl,
  makeMoment,
  createObsidianStub,
  loadBuiltBundle,
};
