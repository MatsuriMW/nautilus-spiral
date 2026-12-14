const assert = require("node:assert/strict");
const { registerHooks } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "obsidian") {
      return { url: "obsidian-mock://stub", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "obsidian-mock://stub") {
      return {
        format: "module",
        source: "export const Platform = {}; export class Notice { constructor(m) { this.m = m; } } export class Menu {}",
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

function makeSvgMockNode(tag, { attrs = {}, classes = [], text = null, nodeType = 1, computed = {} } = {}) {
  const classSet = new Set(classes);
  const attrMap = { ...attrs };
  if (classes.length && !attrMap.class) attrMap.class = classes.join(" ");
  const node = {
    nodeType,
    tagName: nodeType === 1 ? tag : undefined,
    nodeValue: nodeType === 3 ? text : null,
    children: [],
    childNodes: [],
    parentNode: null,
    _computed: computed,
    classList: {
      add(...cs) {
        for (const c of cs) classSet.add(c);
        attrMap.class = [...classSet].join(" ");
      },
      remove(...cs) {
        for (const c of cs) classSet.delete(c);
        attrMap.class = [...classSet].join(" ");
      },
      contains(c) { return classSet.has(c); },
    },
    setAttribute(k, v) {
      attrMap[k] = String(v);
      if (k === "class") {
        classSet.clear();
        for (const c of String(v).split(/\s+/).filter(Boolean)) classSet.add(c);
      }
    },
    getAttribute(k) { return k in attrMap ? attrMap[k] : null; },
    hasAttribute(k) { return k in attrMap; },
    appendChild(child) {
      child.parentNode = node;
      node.childNodes.push(child);
      if (child.nodeType === 1) node.children.push(child);
      return child;
    },
    remove() {
      if (!node.parentNode) return;
      node.parentNode.childNodes = node.parentNode.childNodes.filter((c) => c !== node);
      node.parentNode.children = node.parentNode.children.filter((c) => c !== node);
      node.parentNode = null;
    },
    cloneNode(deep = false) {
      const copy = makeSvgMockNode(tag, {
        attrs: { ...attrMap },
        classes: [...classSet],
        text: node.nodeValue,
        nodeType: node.nodeType,
        computed: { ...node._computed },
      });
      if (deep) {
        for (const ch of node.childNodes) copy.appendChild(ch.cloneNode(true));
      }
      return copy;
    },
  };
  return node;
}

(async () => {
  const [nameMod, gifMod, exportMod, playbackMod, hostMod] = await Promise.all([
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/name-redact.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/core/gif-encoder.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/export-image.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/ui/spiral/export-playback.js")).href),
    import(pathToFileURL(path.join(ROOT_DIR, "src/host/desktop-adapter.js")).href),
  ]);

  const { findPersonNameSpans, redactPersonNames } = nameMod;
  const { encodeGif } = gifMod;
  const {
    drawCanvasMosaicPill,
    parseSvgViewBox,
    normalizeSvgPaintUrl,
    prepareExportSvgClone,
    resolveExportRedactSetting,
  } = exportMod;
  const { pickPlaybackVideoMime } = playbackMod;
  const { HostAdapter } = hostMod;

  // 1. Positive person-name redaction cases
  const positives = [
    ["和张三开会", "和某人开会"],
    ["和张明远沟通", "和某人沟通"],
    ["和诸葛亮讨论", "和某人讨论"],
    ["联系欧阳修确认", "联系某人确认"],
    ["约见司马迁", "约见某人"],
    ["和张三、李四开会", "和某人、某人开会"],
    ["通知王五、赵六和孙七", "通知某人、某人和某人"],
    ["✓ 陪赵敏复诊", "✓ 陪某人复诊"],
    ["↗ 和刘备同步", "↗ 和某人同步"],
    ["下午见张…", "下午见某人…"],
    ["联系李...", "联系某人..."],
    ["找陈总确认", "找某总确认"],
    ["和王老师讨论", "和某老师讨论"],
    ["回复张姐微信", "回复某姐微信"],
    ["李经理面试", "某经理面试"],
    ["约小王喝咖啡", "约某人喝咖啡"],
    ["找老李聊一下", "找某人聊一下"],
    ["张伟 1:1", "某人 1:1"],
    ["刘洋同步进度", "某人同步进度"],
    ["和刘洋同步进度", "和某人同步进度"],
    ["@张三 确认方案", "@某人 确认方案"],
    ["Ping @alice on PR", "Ping @*** on PR"],
    ["1:1 with Sarah Chen", "1:1 with ***"],
    ["Lunch with Emily & David", "Lunch with *** & ***"],
    ["Sync with Dr. Smith", "Sync with Dr. ***"],
    ["和 Alice 吃饭", "和 *** 吃饭"],
    ["Alice 1:1", "*** 1:1"],
    ["Bob sync", "*** sync"],
  ];
  for (const [input, expected] of positives) {
    assert.equal(redactPersonNames(input), expected, `positive redaction failed for "${input}"`);
  }

  assert.equal(
    redactPersonNames("和阿柴讨论 Momo 方案", { customNames: "阿柴, Momo" }),
    "和某人讨论 *** 方案",
  );
  assert.equal(
    redactPersonNames("Momo and Alex review", { customNames: ["Momo", "Alex"] }),
    "*** and *** review",
  );
  console.log("PASS person-name positive redaction cases verified");

  // 2. Negative / false-positive regression cases (including real user screenshot labels)
  const negatives = [
    "完善 Card Walk 游…",
    "重载插件并制定形…",
    "核对买家记录并待…",
    "改写认知债务管理…",
    "掌握古德哈特定律",
    "评估源码清理空间",
    "生成个性化中文历…",
    "检查历史对话并生…",
    "审查跨 Agent 接力…",
    "定稿刷卡游戏化设…",
    "整理文档和代码",
    "整理周报和项目进度",
    "同步进度",
    "周总结",
    "陈总共用了 2 小时",
    "和团队开会",
    "和客户沟通",
    "小红书发布",
    "小程序调试",
    "老问题排查",
    "找方法解决",
    "给文章配图",
    "联系客服退款",
    "和表哥吃饭",
    "foo@example.com",
    "Review PR with Claude",
    "Sync with Codex",
    "Meeting on Monday",
    "Sync with Product Team",
    "Ping @claude for review",
  ];
  for (const input of negatives) {
    assert.equal(redactPersonNames(input), input, `false-positive redaction for "${input}"`);
  }
  console.log("PASS person-name negative / false-positive regression cases verified");

  // 3. SVG viewBox parsing, URL normalization, and prepareExportSvgClone
  assert.deepEqual(parseSvgViewBox({ getAttribute: () => " -135 -40 590 400 " }), { x: -135, y: -40, w: 590, h: 400 });
  assert.deepEqual(parseSvgViewBox({ getAttribute: () => "" }), { x: 0, y: 0, w: 320, h: 320 });
  assert.equal(normalizeSvgPaintUrl('url("app://obsidian.md/#naut-hatch-1")'), "url(#naut-hatch-1)");
  assert.equal(normalizeSvgPaintUrl("url('#naut-ag-2')"), "url(#naut-ag-2)");

  const liveSvg = makeSvgMockNode("svg", {
    attrs: { viewBox: "-135 -40 590 400" },
    classes: ["naut-svg", "is-25d", "is-25d-moving"],
    computed: { filter: "drop-shadow(0 4px 12px rgba(0,0,0,0.28))" },
  });
  const shadowPath = makeSvgMockNode("path", {
    classes: ["naut-25d-shadow"],
    computed: { stroke: "#e0e2e6", fill: "none", transform: "matrix(1, 0, 0, 1, 0, 6)" },
  });
  const zoomG = makeSvgMockNode("g", {
    attrs: { transform: "translate(160 160) scale(1.2)" },
    classes: ["naut-25d-zoom-g"],
    computed: { transform: "matrix(1.2, 0, 0, 1.2, -32, -32)" },
  });
  const gapPath = makeSvgMockNode("path", {
    classes: ["naut-gap"],
    computed: { stroke: 'url("app://obsidian.md/#naut-hatch-1")', fill: "none" },
  });
  const hotSeg = makeSvgMockNode("g", {
    classes: ["naut-seg-3d", "is-hot", "is-occluding"],
    computed: { opacity: "1" },
  });
  const titleEl = makeSvgMockNode("title");
  const hitEl = makeSvgMockNode("path", { classes: ["naut-hit"] });
  const hiddenProbe = makeSvgMockNode("g", { attrs: { visibility: "hidden" } });
  const haloEl = makeSvgMockNode("circle", { classes: ["naut-now-halo"] });
  const flowEl = makeSvgMockNode("path", { classes: ["naut-ai-flow"] });
  const labelBox = makeSvgMockNode("rect", { classes: ["naut-label-box"] });

  const labelText = makeSvgMockNode("text", {
    classes: ["naut-label-text"],
    computed: { "font-size": "10.5px", "font-family": '"PingFang SC", sans-serif', fill: "#222222" },
  });
  labelText.appendChild(makeSvgMockNode(null, { nodeType: 3, text: "和张三开会" }));
  const durSpan = makeSvgMockNode("tspan", {
    classes: ["naut-label-dur"],
    computed: { "font-size": "9px", fill: "#5c6370" },
  });
  durSpan.appendChild(makeSvgMockNode(null, { nodeType: 3, text: "\u00a0\u00a030m" }));
  labelText.appendChild(durSpan);

  liveSvg.appendChild(shadowPath);
  zoomG.appendChild(gapPath);
  zoomG.appendChild(hotSeg);
  zoomG.appendChild(titleEl);
  zoomG.appendChild(hitEl);
  zoomG.appendChild(hiddenProbe);
  zoomG.appendChild(haloEl);
  zoomG.appendChild(flowEl);
  zoomG.appendChild(labelBox);
  zoomG.appendChild(labelText);
  liveSvg.appendChild(zoomG);

  const mockWin = {
    getComputedStyle(el) {
      const map = el._computed || {};
      return {
        getPropertyValue(k) {
          return map[k] || "";
        },
      };
    },
  };

  const clone = prepareExportSvgClone(liveSvg, { win: mockWin, redactNames: true });
  assert.equal(liveSvg.classList.contains("is-25d-moving"), true, "live svg transient class restored");
  assert.equal(hotSeg.classList.contains("is-hot"), true, "live seg is-hot restored");
  assert.equal(hotSeg.classList.contains("is-occluding"), true, "live seg is-occluding restored");
  assert.equal(labelText.childNodes[0].nodeValue, "和张三开会", "live DOM text never mutated");

  assert.equal(clone.getAttribute("xmlns"), "http://www.w3.org/2000/svg");
  assert.equal((clone.getAttribute("style") || "").includes("filter:"), false, "root filter stripped");

  const collect = (n, out = []) => {
    out.push(n);
    for (const c of n.children || []) collect(c, out);
    return out;
  };
  const cloneNodes = collect(clone);
  assert.equal(cloneNodes.some((n) => n.tagName === "title"), false, "<title> removed");
  assert.equal(cloneNodes.some((n) => n.getAttribute("visibility") === "hidden"), false, "hidden probe removed");
  assert.equal(cloneNodes.some((n) => n.classList.contains("naut-hit")), false, ".naut-hit removed");
  assert.equal(cloneNodes.some((n) => n.classList.contains("naut-now-halo")), false, ".naut-now-halo removed");
  assert.equal(cloneNodes.some((n) => n.classList.contains("naut-ai-flow")), false, ".naut-ai-flow removed");
  assert.equal(cloneNodes.some((n) => n.classList.contains("naut-label-box")), false, ".naut-label-box removed");

  const clonedShadow = cloneNodes.find((n) => n.classList.contains("naut-25d-shadow"));
  assert.ok((clonedShadow.getAttribute("style") || "").includes("transform:matrix(1, 0, 0, 1, 0, 6)"));

  const clonedZoom = cloneNodes.find((n) => n.classList.contains("naut-25d-zoom-g"));
  assert.equal((clonedZoom.getAttribute("style") || "").includes("transform:"), false, "no double-transform on transform-attr group");

  const clonedGap = cloneNodes.find((n) => n.classList.contains("naut-gap"));
  assert.ok((clonedGap.getAttribute("style") || "").includes("stroke:url(#naut-hatch-1)"));

  const clonedLbl = cloneNodes.find((n) => n.classList.contains("naut-label-text"));
  assert.equal(clonedLbl.childNodes[0].nodeValue, "和某人开会");
  assert.equal(clonedLbl.childNodes[1].childNodes[0].nodeValue, "\u00a0\u00a030m", "tspan duration preserved");

  const cloneUnredacted = prepareExportSvgClone(liveSvg, { win: mockWin, redactNames: false });
  const unredactedLbl = collect(cloneUnredacted).find((n) => n.classList.contains("naut-label-text"));
  assert.equal(unredactedLbl.childNodes[0].nodeValue, "和张三开会");
  console.log("PASS prepareExportSvgClone preserves live DOM, normalizes URLs, strips overlays, and redacts safely");

  // 4. HostAdapter.writeClipboardImage
  let writtenImage = null;
  const electronHost = new HostAdapter({
    platform: { isDesktopApp: true, isMacOS: true },
    nodeRequire: (id) => {
      if (id === "electron") {
        return {
          nativeImage: {
            createFromBuffer: (buf) => ({ buf, isEmpty: () => !buf.length }),
          },
          clipboard: {
            writeImage: (img) => { writtenImage = img; },
          },
        };
      }
      return null;
    },
  });
  const samplePng = new Uint8Array([137, 80, 78, 71]);
  assert.equal(await electronHost.writeClipboardImage(samplePng), true);
  assert.equal(Buffer.isBuffer(writtenImage?.buf), true);
  assert.deepEqual([...writtenImage.buf], [137, 80, 78, 71]);

  assert.equal(await electronHost.writeClipboardImage(new Uint8Array(0)), false);
  assert.equal(await electronHost.writeClipboardImage(null), false);

  const unavailableHost = new HostAdapter({
    platform: { isDesktopApp: false, isMacOS: false },
    nodeRequire: null,
  });
  assert.equal(await unavailableHost.writeClipboardImage(samplePng), false);
  console.log("PASS HostAdapter.writeClipboardImage verified");

  // 5. GIF89a encoder (header, dimensions, NETSCAPE2.0 loop, GCE delays, trailer, >256-color median-cut)
  assert.equal(encodeGif([], 10, 10).length, 0);
  const w = 18;
  const h = 16;
  const makeSolidFrame = (r, g, b, delayCs) => {
    const rgba = new Uint8Array(w * h * 4);
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = r;
      rgba[i * 4 + 1] = g;
      rgba[i * 4 + 2] = b;
      rgba[i * 4 + 3] = 255;
    }
    return { rgba, delayCs };
  };
  const gifBytes = encodeGif([
    makeSolidFrame(255, 255, 255, 6),
    makeSolidFrame(92, 134, 180, 6),
    makeSolidFrame(207, 77, 74, 120),
  ], w, h, { loop: 0 });
  assert.equal(Buffer.from(gifBytes.slice(0, 6)).toString("ascii"), "GIF89a");
  assert.equal(gifBytes[6] | (gifBytes[7] << 8), w);
  assert.equal(gifBytes[8] | (gifBytes[9] << 8), h);
  assert.equal(gifBytes[gifBytes.length - 1], 0x3b, "GIF trailer byte present");
  assert.ok(Buffer.from(gifBytes).includes(Buffer.from("NETSCAPE2.0", "ascii")), "looping extension present");

  const gceDelays = [];
  for (let i = 0; i + 7 < gifBytes.length; i++) {
    if (gifBytes[i] === 0x21 && gifBytes[i + 1] === 0xf9 && gifBytes[i + 2] === 0x04) {
      gceDelays.push(gifBytes[i + 4] | (gifBytes[i + 5] << 8));
    }
  }
  assert.deepEqual(gceDelays, [6, 6, 120]);

  // >256 unique colors triggers median-cut quantization without error
  const richRgba = new Uint8Array(32 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const idx = (y * 32 + x) * 4;
      richRgba[idx] = x * 8;
      richRgba[idx + 1] = y * 8;
      richRgba[idx + 2] = ((x + y) * 4) & 0xff;
      richRgba[idx + 3] = 255;
    }
  }
  const richGif = encodeGif([{ rgba: richRgba, delayCs: 6 }], 32, 32);
  assert.equal(Buffer.from(richGif.slice(0, 6)).toString("ascii"), "GIF89a");
  assert.equal(richGif[richGif.length - 1], 0x3b);
  console.log("PASS GIF89a encoder verified (header, dimensions, loop, delays, median-cut)");

  // 6. Playback video MIME selection & default redaction config resolution
  assert.deepEqual(
    pickPlaybackVideoMime({ isTypeSupported: (m) => m === "video/mp4" || m === "video/webm" }),
    { mime: "video/mp4", ext: "mp4" },
  );
  assert.deepEqual(
    pickPlaybackVideoMime({ isTypeSupported: (m) => m === "video/webm;codecs=vp9" }),
    { mime: "video/webm;codecs=vp9", ext: "webm" },
  );
  assert.equal(pickPlaybackVideoMime({ isTypeSupported: () => false }), null);
  assert.equal(pickPlaybackVideoMime(null), null);

  assert.equal(resolveExportRedactSetting({}), true);
  assert.equal(resolveExportRedactSetting({ exportRedactPersonNames: true }), true);
  assert.equal(resolveExportRedactSetting({ exportRedactPersonNames: false }), false);
  console.log("PASS pickPlaybackVideoMime & resolveExportRedactSetting verified");

  // 7. Span offsets + SVG in-place mosaic masking + Canvas mosaic pill
  assert.deepEqual(
    findPersonNameSpans("找陈总确认").map(({ start, end }) => [start, end]),
    [[1, 2]],
  );
  assert.deepEqual(
    findPersonNameSpans("@张三 确认方案").map(({ start, end }) => [start, end]),
    [[1, 3]],
  );
  assert.deepEqual(
    findPersonNameSpans("和张三、李四开会").map(({ start, end }) => [start, end]),
    [[1, 3], [4, 6]],
  );
  assert.deepEqual(
    findPersonNameSpans("Lunch with Emily & David").map(({ start, end }) => [start, end]),
    [[11, 16], [19, 24]],
  );
  assert.deepEqual(
    findPersonNameSpans("Sync with Dr. Smith").map(({ start, end }) => [start, end]),
    [[14, 19]],
  );
  assert.deepEqual(findPersonNameSpans("完善 Card Walk 游…"), []);

  const mockDoc = {
    createElementNS(_ns, tag) { return makeSvgMockNode(tag); },
    createTextNode(txt) { return makeSvgMockNode(null, { nodeType: 3, text: txt }); },
  };
  const mosaicSvg = makeSvgMockNode("svg", { attrs: { viewBox: "0 0 320 320" }, classes: ["naut-svg"] });
  mosaicSvg.ownerDocument = mockDoc;
  const labelBody = makeSvgMockNode("g", { classes: ["naut-label-body"] });
  const liveLbl = makeSvgMockNode("text", {
    classes: ["naut-label-text"],
    computed: { fill: "#222222", "font-size": "10.5px" },
  });
  liveLbl.getExtentOfChar = (idx) => ({ x: 100 + idx * 10, y: 40, width: 10, height: 12 });
  liveLbl.appendChild(makeSvgMockNode(null, { nodeType: 3, text: "和张三开会" }));
  const durChild = makeSvgMockNode("tspan", { classes: ["naut-label-dur"], computed: { fill: "#5c6370" } });
  durChild.appendChild(makeSvgMockNode(null, { nodeType: 3, text: "\u00a0\u00a030m" }));
  liveLbl.appendChild(durChild);
  labelBody.appendChild(liveLbl);
  mosaicSvg.appendChild(labelBody);

  // Enhance cloneNode children with insertBefore / removeChild support
  const attachDomOps = (n) => {
    n.insertBefore = (child, ref) => {
      child.parentNode = n;
      const idx = n.childNodes.indexOf(ref);
      if (idx < 0) n.childNodes.push(child);
      else n.childNodes.splice(idx, 0, child);
      if (child.nodeType === 1 && !n.children.includes(child)) n.children.push(child);
      return child;
    };
    n.removeChild = (child) => {
      n.childNodes = n.childNodes.filter((c) => c !== child);
      n.children = n.children.filter((c) => c !== child);
      child.parentNode = null;
      return child;
    };
    for (const ch of n.childNodes) attachDomOps(ch);
  };
  const origClone = mosaicSvg.cloneNode.bind(mosaicSvg);
  mosaicSvg.cloneNode = (deep) => {
    const c = origClone(deep);
    attachDomOps(c);
    return c;
  };

  const mosaicClone = prepareExportSvgClone(mosaicSvg, { win: mockWin, redactNames: true, bgColor: "#ffffff" });
  const mNodes = collect(mosaicClone);
  const mLbl = mNodes.find((n) => n.classList.contains("naut-label-text"));
  const gatherAllText = (n) => {
    let s = "";
    for (const c of n.childNodes || []) {
      if (c.nodeType === 3) s += c.nodeValue || "";
      else s += gatherAllText(c);
    }
    return s;
  };
  const clonedFullText = gatherAllText(mLbl);
  assert.equal(clonedFullText.includes("张三"), false, "zero original person-name chars remain in SVG");
  assert.ok(clonedFullText.includes("30m"), "duration tspan preserved");
  const spacerTspan = mLbl.childNodes.find((c) => c.tagName === "tspan" && c.hasAttribute("textLength"));
  assert.ok(spacerTspan, "equal-width spacer tspan inserted");
  assert.ok((spacerTspan.getAttribute("style") || "").includes("opacity:0"));

  const mosaicGroup = mNodes.find((n) => n.classList.contains("naut-redact-mosaic"));
  assert.ok(mosaicGroup, "<g class='naut-redact-mosaic'> created");
  assert.ok(mosaicGroup.children.length >= 4, "mosaic backing + tiles + border rects rendered");
  assert.equal(liveLbl.childNodes[0].nodeValue, "和张三开会", "live DOM text remains untouched");

  // Canvas mosaic pill draw check
  let saves = 0, restores = 0, fills = 0, fillRects = 0, strokes = 0;
  const mockCtx = {
    save() { saves++; },
    restore() { restores++; },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    clip() {},
    fill() { fills++; },
    stroke() { strokes++; },
    fillRect() { fillRects++; },
  };
  drawCanvasMosaicPill(mockCtx, { x: 10, y: 20, w: 36, h: 16, bg: "#ffffff", ink: "#222222", radius: 3 });
  assert.equal(saves, 2);
  assert.equal(restores, 2);
  assert.equal(fills, 1);
  assert.equal(strokes, 1);
  assert.ok(fillRects >= 6, "2-row mosaic tiles drawn on canvas");
  console.log("PASS findPersonNameSpans, SVG in-place mosaic, and Canvas mosaic pill verified");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
