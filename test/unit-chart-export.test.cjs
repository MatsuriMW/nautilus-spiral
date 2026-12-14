const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

const builtMenus = [];
const notices = [];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "obsidian") {
      return { url: "obsidian-mock://chart-export", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "obsidian-mock://chart-export") {
      return {
        format: "module",
        source: `
          export const Platform = {};
          export class Notice { constructor(m) { this.m = m; globalThis.__chartTestNotices?.push(m); } }
          export class Menu {
            constructor() { this.items = []; globalThis.__chartTestMenus?.push(this); }
            addItem(fn) {
              const it = {
                title: "",
                icon: "",
                cb: null,
                setTitle(v) { this.title = v; return this; },
                setIcon(v) { this.icon = v; return this; },
                onClick(cb) { this.cb = cb; return this; },
              };
              fn(it);
              this.items.push(it);
            }
            showAtPosition() {}
            showAtMouseEvent() {}
          }
          export function setIcon(el, name) { el.setAttribute?.("data-icon", name); }
        `,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

function createFakeDom(docProps = {}) {
  const downloads = [];
  const createdCanvases = [];
  const makeNode = (tagName, opts = {}) => {
    const classSet = new Set();
    const attrs = {};
    let _text = "";
    const node = {
      tagName: String(tagName || "div").toUpperCase(),
      nodeType: opts.nodeType || 1,
      nodeValue: opts.nodeValue ?? null,
      children: [],
      childNodes: [],
      parentNode: null,
      style: {},
      classList: {
        add(...cs) { cs.forEach((c) => c && classSet.add(c)); attrs.class = [...classSet].join(" "); },
        remove(...cs) { cs.forEach((c) => classSet.delete(c)); attrs.class = [...classSet].join(" "); },
        contains(c) { return classSet.has(c); },
      },
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return k in attrs ? attrs[k] : null; },
      hasAttribute(k) { return k in attrs; },
      appendChild(ch) { ch.parentNode = node; node.childNodes.push(ch); if (ch.nodeType === 1) node.children.push(ch); return ch; },
      insertBefore(ch, ref) {
        ch.parentNode = node;
        const ci = node.childNodes.indexOf(ref);
        if (ci < 0) node.childNodes.push(ch);
        else node.childNodes.splice(ci, 0, ch);
        if (ch.nodeType === 1) node.children.push(ch);
        return ch;
      },
      removeChild(ch) {
        node.childNodes = node.childNodes.filter((c) => c !== ch);
        node.children = node.children.filter((c) => c !== ch);
        ch.parentNode = null;
        return ch;
      },
      remove() {
        if (!node.parentNode) return;
        node.parentNode.children = node.parentNode.children.filter((c) => c !== node);
        node.parentNode.childNodes = node.parentNode.childNodes.filter((c) => c !== node);
      },
      cloneNode(deep = false) {
        const cp = makeNode(tagName, { nodeType: node.nodeType, nodeValue: node.nodeValue });
        for (const [k, v] of Object.entries(attrs)) cp.setAttribute(k, v);
        if (node.getExtentOfChar) cp.getExtentOfChar = node.getExtentOfChar;
        if (node.getBBox) cp.getBBox = node.getBBox;
        if (deep) for (const ch of node.childNodes) cp.appendChild(ch.cloneNode(true));
        return cp;
      },
      matches(sel) {
        if (sel === "text") return node.tagName === "TEXT";
        return false;
      },
      get textContent() {
        if (node.nodeType === 3) return node.nodeValue || "";
        return _text || node.childNodes.map((c) => c.textContent).join("");
      },
      set textContent(v) {
        _text = String(v ?? "");
        node.childNodes = _text ? [makeNode("#text", { nodeType: 3, nodeValue: _text })] : [];
      },
    };
    if (tagName.toUpperCase() === "CANVAS") {
      node.width = 0;
      node.height = 0;
      node._ops = [];
      const ctx2d = {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "left",
        textBaseline: "middle",
        save() { node._ops.push(["save"]); },
        restore() { node._ops.push(["restore"]); },
        translate(x, y) { node._ops.push(["translate", x, y]); },
        scale(sx, sy) { node._ops.push(["scale", sx, sy]); },
        fillRect(x, y, w, h) { node._ops.push(["fillRect", x, y, w, h, ctx2d.fillStyle]); },
        strokeRect() {},
        beginPath() {},
        closePath() {},
        moveTo() {},
        lineTo() {},
        quadraticCurveTo() {},
        roundRect() {},
        rect() {},
        clip() {},
        fill() { node._ops.push(["fill", ctx2d.fillStyle]); },
        stroke() {},
        fillText(txt, x, y) { node._ops.push(["fillText", txt, x, y]); },
        drawImage(img, x, y, w, h) { node._ops.push(["drawImage", img?.width || 0, x, y, w, h]); },
        measureText(s) { return { width: String(s || "").length * 7 }; },
      };
      node.getContext = () => ctx2d;
      node.toBlob = (cb) => cb(new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4])], { type: "image/png" }));
      node.toDataURL = () => "data:image/png;base64,iVBORw0KGgo=";
      createdCanvases.push(node);
    }
    if (tagName.toUpperCase() === "A") {
      node.click = () => downloads.push({ href: node.href || "", download: node.download || "" });
    }
    node.ownerDocument = doc;
    return node;
  };

  const fakeWin = {
    getComputedStyle: () => ({
      fontFamily: "Inter",
      getPropertyValue: (k) => {
        if (k === "--naut-bg") return docProps.dark ? "#1e1e1e" : "#ffffff";
        if (k === "--naut-text") return docProps.dark ? "#eaeaea" : "#111111";
        return "";
      },
    }),
    URL: {
      createObjectURL: () => "blob:nautilus-test",
      revokeObjectURL: () => {},
    },
    XMLSerializer: class {
      serializeToString(node) {
        const walk = (n) => {
          if (n.nodeType === 3) return n.nodeValue || "";
          const cls = n.getAttribute?.("class");
          return `<${n.tagName.toLowerCase()}${cls ? ` class="${cls}"` : ""}>${n.childNodes.map(walk).join("")}</${n.tagName.toLowerCase()}>`;
        };
        return walk(node);
      }
    },
    Image: class {
      set src(v) {
        this._src = v;
        queueMicrotask(() => this.onload?.());
      }
    },
  };

  const doc = {
    defaultView: fakeWin,
    body: {
      classList: { contains: (c) => c === "theme-dark" && Boolean(docProps.dark) },
      appendChild() {},
    },
    createElement: (tag) => makeNode(tag),
    createElementNS: (_ns, tag) => makeNode(tag),
    createTextNode: (v) => makeNode("#text", { nodeType: 3, nodeValue: String(v ?? "") }),
  };
  fakeWin.document = doc;
  return { doc, win: fakeWin, downloads, createdCanvases, makeNode };
}

(async () => {
  globalThis.__chartTestMenus = builtMenus;
  globalThis.__chartTestNotices = notices;

  const [chartMod, revChartsMod, i18nMod] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/export/chart-export.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/review/review-charts.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/i18n/index.js")).href),
  ]);
  const {
    drawCanvasRedactedText,
    exportCanvasChart,
    exportSvgChart,
    openChartExportMenu,
    readChartThemePalette,
  } = chartMod;
  const { exportReviewSummaryCard } = revChartsMod;
  i18nMod.setLocale("zh");

  // 1. Canvas export copy + save + 2x dimensions + light/dark palette
  {
    const { doc, win, downloads, createdCanvases } = createFakeDom({ dark: false });
    const src = doc.createElement("canvas");
    src.width = 400;
    src.height = 200;
    let clipboardBytes = null;
    const plugin = {
      settings: { exportRedactPersonNames: true, exportRedactNames: "" },
      host: {
        writeClipboardImage: async (bytes) => {
          clipboardBytes = bytes;
          return true;
        },
      },
    };
    const resCopy = await exportCanvasChart({
      sourceCanvas: src,
      doc,
      win,
      plugin,
      title: "张伟 评审",
      subtitle: "2026-12-01",
      filename: "test-copy.png",
      mode: "copy",
    });
    assert.equal(resCopy.ok, true);
    assert.ok(clipboardBytes instanceof Uint8Array && clipboardBytes.length >= 4);
    assert.ok(resCopy.width >= 800, "small source canvas upscales at least 2x");

    const expCanvas = createdCanvases[createdCanvases.length - 1];
    assert.ok(expCanvas._ops.some((op) => op[0] === "fillRect" && op[3] > 6 && op[4] >= 8), "canvas header redacts person name with mosaic pill");
    assert.ok(expCanvas._ops.some((op) => op[0] === "fillText" && op[1] === "螺旋日程"), "canvas header draws Chinese brand mark");
    assert.ok(expCanvas._ops.some((op) => op[0] === "fillText" && op[1] === "Nautilus Spiral"), "canvas header draws English brand mark");
    assert.ok(expCanvas._ops.some((op) => op[0] === "fillText" && op[1] === "Pro"), "canvas header draws Pro pill");

    const resSave = await exportCanvasChart({
      sourceCanvas: src,
      doc,
      win,
      plugin,
      title: "项目周报",
      filename: "chart-2x.png",
      logicalWidth: 400,
      logicalHeight: 200,
      mode: "save",
    });
    assert.equal(resSave.ok, true);
    assert.equal(downloads.length, 1);
    assert.equal(downloads[0].download, "chart-2x.png");
    assert.ok(resSave.width > 800 && resSave.height > 400, "2x logical dimensions");

    const darkDom = createFakeDom({ dark: true });
    assert.equal(readChartThemePalette(darkDom.win, darkDom.doc.createElement("div")).isDark, true);
    assert.equal(readChartThemePalette(win, doc.createElement("div")).isDark, false);
  }

  // 2. Canvas drawCanvasRedactedText toggle (true vs false)
  {
    const { doc } = createFakeDom({ dark: false });
    const cRed = doc.createElement("canvas");
    drawCanvasRedactedText(cRed.getContext("2d"), "张伟 评审", { x: 10, y: 20, redactNames: true });
    assert.ok(cRed._ops.some((op) => op[0] === "fillRect"), "redacts detected name via mosaic pill");

    const cPlain = doc.createElement("canvas");
    drawCanvasRedactedText(cPlain.getContext("2d"), "张伟 评审", { x: 10, y: 20, redactNames: false });
    assert.equal(cPlain._ops.some((op) => op[0] === "fillRect"), false, "no mosaic when redactNames=false");
    assert.ok(cPlain._ops.some((op) => op[0] === "fillText" && op[1] === "张伟 评审"));
  }

  // 3. SVG export mosaic redaction (with getExtentOfChar + fallback without it + setting off)
  {
    const runSvgCase = async (withExtent, redactSetting) => {
      const { doc, win } = createFakeDom({ dark: false });
      const origSerialize = win.XMLSerializer.prototype.serializeToString;
      let capturedXml = "";
      win.XMLSerializer.prototype.serializeToString = function (node) {
        capturedXml = origSerialize.call(this, node);
        return capturedXml;
      };
      const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 320 120");
      const tx = doc.createElementNS("http://www.w3.org/2000/svg", "text");
      tx.setAttribute("x", "12");
      tx.setAttribute("y", "24");
      tx.textContent = "张伟 评审";
      tx.getBBox = () => ({ x: 12, y: 12, width: 64, height: 14 });
      if (withExtent) {
        tx.getExtentOfChar = (i) => ({ x: 12 + i * 10, y: 12, width: 10, height: 14 });
      }
      svg.appendChild(tx);

      const plugin = {
        settings: { exportRedactPersonNames: redactSetting, exportRedactNames: "" },
        host: { writeClipboardImage: async () => true },
      };
      await exportSvgChart({
        svg,
        doc,
        win,
        plugin,
        title: "项目对齐",
        filename: "proj.png",
        mode: "copy",
      });
      return capturedXml;
    };

    const xmlWithExtent = await runSvgCase(true, true);
    assert.equal(xmlWithExtent.includes("naut-redact-mosaic"), true, "SVG clone inserts mosaic rect with getExtentOfChar");

    const xmlFallback = await runSvgCase(false, true);
    assert.equal(xmlFallback.includes("张伟"), false, "fallback redacts person name when getExtentOfChar missing");
    assert.equal(xmlFallback.includes("某人 评审"), true, "fallback replaces person name with 某人");

    const xmlUnredacted = await runSvgCase(true, false);
    assert.equal(xmlUnredacted.includes("naut-redact-mosaic"), false, "setting off preserves plain text without mosaic");
    assert.equal(xmlUnredacted.includes("张伟"), true, "setting off keeps original person name");
  }

  // 4. Unified 2-item chart export menu (Copy image / Save PNG)
  {
    builtMenus.length = 0;
    let copied = 0;
    let saved = 0;
    openChartExportMenu({
      onCopy: () => { copied++; },
      onSave: () => { saved++; },
    });
    assert.equal(builtMenus.length, 1);
    const items = builtMenus[0].items;
    assert.equal(items.length, 2);
    assert.equal(items[0].title, "复制图片");
    assert.equal(items[1].title, "保存 PNG");
    items[0].cb();
    items[1].cb();
    assert.equal(copied, 1);
    assert.equal(saved, 1);
  }

  // 5. exportReviewSummaryCard renders HTML heroProjectSpec bars without heroImg
  {
    const { doc, win, createdCanvases } = createFakeDom({ dark: false });
    const plugin = {
      settings: { exportRedactPersonNames: false, exportRedactNames: "" },
      host: { writeClipboardImage: async () => true },
    };
    const hostEl = doc.createElement("div");
    const heroEl = {
      _heroProjectSpec: {
        isAiHero: true,
        hasManualPlan: false,
        totalProjMin: 120,
        maxMin: 80,
        rows: [
          { key: "alpha-proj", name: "alpha-proj", agentMin: 80, tokens: 40000, mainlineMin: 0, plannedMin: 0, journaledAiMin: 80, unlinkedMin: 0 },
          { key: "beta-proj", name: "beta-proj", agentMin: 40, tokens: 12000, mainlineMin: 0, plannedMin: 0, journaledAiMin: 30, unlinkedMin: 10 },
        ],
      },
    };
    const resCard = await exportReviewSummaryCard({
      data: { mode: "week", label: "2026-W50" },
      maturity: {
        headlineMetrics: [
          { id: "ai_projects", labelKey: "reviewView.kpi_ai_projects", valueText: "2", subText: "alpha-proj" },
        ],
        actionSignals: [],
      },
      heroEl,
      hostEl,
      doc,
      win,
      plugin,
      mode: "copy",
    });
    assert.equal(resCard.ok, true);
    const cardCanvas = createdCanvases[createdCanvases.length - 1];
    assert.ok(cardCanvas._ops.some((op) => op[0] === "fillText" && op[1] === "alpha-proj"), "summary card draws hero project names from _heroProjectSpec");
    assert.ok(cardCanvas._ops.some((op) => op[0] === "fillText" && String(op[1]).includes("67%")), "summary card draws share % instead of 0%");
  }

  console.log("PASS unit-chart-export: 2x PNG copy/save, SVG mosaic redaction, unredacted mode, and 2-item menu verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
