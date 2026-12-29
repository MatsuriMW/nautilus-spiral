const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ESLint } = require("eslint");
const { ROOT_DIR } = require("./helpers.cjs");

async function lintText(eslint, code, relPath) {
  const results = await eslint.lintText(code, { filePath: path.join(ROOT_DIR, relPath) });
  return results.flatMap((r) => r.messages);
}

(async () => {
  const eslint = new ESLint({
    cwd: ROOT_DIR,
    overrideConfigFile: path.join(ROOT_DIR, "eslint.config.mjs"),
  });

  // 1. Adversarial ESLint AST probes on EVERY review rule (plus bypass variants!)
  // NOTE: Test in src/core/review.js, src/ui/spiral/view.js, src/plugin/notifier.js (where ALL 4 guards must stay active simultaneously!)
  const formatMsgs = await lintText(eslint, 'export const a = (d) => typeof d.format === "function";\n', "src/core/review.js");
  assert.ok(formatMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("fmtDate")), "must block typeof d.format in non-time.js");

  const formatOptMsgs = await lintText(eslint, 'export const a = (d) => "function" === typeof d?.format;\n', "src/ui/spiral/view.js");
  assert.ok(formatOptMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("fmtDate")), "must block optional-chained typeof d?.format in ui/");

  const formatAllowed = await lintText(eslint, 'export const a = (d) => typeof d.format === "function";\n', "src/core/time.js");
  assert.equal(formatAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "time.js is allowlisted for fmtDate wrapper");

  const autoHasMsgs = await lintText(eslint, "export const f = (auto, k) => auto.has(k);\n", "src/core/timing-rules.js");
  assert.ok(autoHasMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("isAutoKey")), "must block auto.has(...) outside schedule.js");

  const autoOptMsgs = await lintText(eslint, "export const f = (auto, k) => auto?.has(k);\n", "src/plugin/nautilus-spiral.js");
  assert.ok(autoOptMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("isAutoKey")), "must block auto?.has(...) in plugin/");

  const autoAllowed = await lintText(eslint, "export const f = (auto, k) => auto.has(k);\n", "src/core/schedule.js");
  assert.equal(autoAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "schedule.js owns isAutoKey/isAutoTask");

  const obMsgs = await lintText(eslint, "export const f = (OB, x) => x instanceof OB.TFile;\n", "src/plugin/journal-service.js");
  assert.ok(obMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("isVaultFile")), "must block instanceof OB.* outside obsidian-guards.js");

  const obAllowed = await lintText(eslint, "export const f = (OB, x) => x instanceof OB.TFile;\n", "src/host/obsidian-guards.js");
  assert.equal(obAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "obsidian-guards.js owns instanceof OB.*");

  const clipMsgs = await lintText(eslint, 'export const f = () => navigator?.clipboard?.writeText("x");\n', "src/ui/review/review-view.js");
  assert.ok(clipMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("writeClipboard")), "must block navigator?.clipboard outside src/host/");

  const winOpenMsgs = await lintText(eslint, 'export const f = () => window?.open("https://example.com");\n', "src/ui/modals/ai-sessions-modal.js");
  assert.ok(winOpenMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("openExternalUrl")), "must block window?.open outside src/host/");

  const innerHtmlMsgs = await lintText(eslint, 'export const f = (el) => { el.innerHTML = "<b>x</b>"; };\n', "src/ui/spiral/task-list.js");
  assert.ok(innerHtmlMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("innerHTML")), "must block innerHTML assignment in src/");

  const insertAdjMsgs = await lintText(eslint, 'export const f = (el) => el.insertAdjacentHTML("beforeend", "<b>x</b>");\n', "src/ui/spiral/task-list.js");
  assert.ok(insertAdjMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("insertAdjacentHTML")), "must block insertAdjacentHTML outside src/host/");

  const hostClipAllowed = await lintText(eslint, 'export const f = () => navigator?.clipboard?.writeText("x");\n', "src/host/desktop-adapter.js");
  assert.equal(hostClipAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "src/host/ is allowlisted for platform clipboard/open");

  // Verify no-restricted-imports also wasn't clobbered across layers!
  const coreFsMsgs = await lintText(eslint, 'import fs from "fs"; export const x = fs;\n', "src/core/review.js");
  assert.ok(coreFsMsgs.some((m) => m.ruleId === "no-restricted-imports"), "src/core must still reject Node fs imports");
  const coreLocalMsgs = await lintText(eslint, 'import x from "../local/boot.js"; export const y = x;\n', "src/core/review.js");
  assert.ok(coreLocalMsgs.some((m) => m.ruleId === "no-restricted-imports"), "src/core must still reject src/local/ imports");
  const uiNodeMsgs = await lintText(eslint, 'import fs from "node:fs"; export const x = fs;\n', "src/ui/spiral/view.js");
  assert.ok(uiNodeMsgs.some((m) => m.ruleId === "no-restricted-imports"), "src/ui must still reject node:* imports");

  // Plugin timer cleanup + cross-platform / Outline Journal ESLint guards
  const bareIntervalMsgs = await lintText(eslint, "export function f() { window.setInterval(() => {}, 1000); }\n", "src/plugin/notifier.js");
  assert.ok(bareIntervalMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("registerInterval")), "src/plugin must reject unregistered window.setInterval");
  const regIntervalAllowed = await lintText(eslint, "export function f(p) { p.registerInterval(window.setInterval(() => {}, 1000)); }\n", "src/plugin/notifier.js");
  assert.equal(regIntervalAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "registerInterval(window.setInterval(...)) is allowed");

  const obPlatMsgs = await lintText(eslint, "export const isMac = (OB) => OB.Platform.isMacOS;\n", "src/ui/spiral/view.js");
  assert.ok(obPlatMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("OB.Platform")), "non-host must reject bare OB.Platform");
  const obPlatHostAllowed = await lintText(eslint, "export const isMac = (OB) => OB.Platform.isMacOS;\n", "src/host/desktop-adapter.js");
  assert.equal(obPlatHostAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "src/host is allowed to inspect OB.Platform");

  const splitMsgs = await lintText(eslint, 'export const f = (s) => s.split("\\n");\n', "src/core/journal.js");
  assert.ok(splitMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("splitLines")), "must block bare .split('\\n') outside tokens.js");
  const splitAllowed = await lintText(eslint, 'export const f = (s) => s.split("\\n");\n', "src/core/tokens.js");
  assert.equal(splitAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "tokens.js owns splitLines");

  const dotObsidianMsgs = await lintText(eslint, 'export const p = ".obsidian/plugins/nautilus-spiral/data.json";\n', "src/plugin/nautilus-spiral.js");
  assert.ok(dotObsidianMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes(".obsidian")), "must reject hardcoded .obsidian path literals");

  const abortSignalAllowed = await lintText(eslint, "export const sig = AbortSignal.timeout(1000);\n", "scripts/issue-license.mjs");
  assert.equal(abortSignalAllowed.filter((m) => m.ruleId === "no-undef").length, 0, "scripts must allow Node global AbortSignal");

  // Bare new ResizeObserver guard + dom-helpers allowlist
  const roBareMsgs = await lintText(eslint, "export const r = () => new ResizeObserver(() => {});\n", "src/ui/spiral/view.js");
  assert.ok(roBareMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("observeStableWidth")), "must block bare new ResizeObserver in views");
  const roWinMsgs = await lintText(eslint, "export const r = (win) => new win.ResizeObserver(() => {});\n", "src/ui/overview/timeline.js");
  assert.ok(roWinMsgs.some((m) => m.ruleId === "no-restricted-syntax" && m.message.includes("observeStableWidth")), "must block win.ResizeObserver in views");
  const roAllowed = await lintText(eslint, "export const r = (win) => new win.ResizeObserver(() => {});\n", "src/ui/dom-helpers.js");
  assert.equal(roAllowed.filter((m) => m.ruleId === "no-restricted-syntax").length, 0, "dom-helpers.js owns ResizeObserver wrapper");

  // Pure canvas/export UI primitives must remain zero-Obsidian & zero-dom-helpers
  const pureObMsgs = await lintText(eslint, 'import * as OB from "obsidian"; export const x = OB;\n', "src/ui/canvas-25d-primitives.js");
  assert.ok(pureObMsgs.some((m) => m.ruleId === "no-restricted-imports" && m.message.includes("zero-Obsidian")), "canvas-25d-primitives must reject obsidian import");
  const pureDomMsgs = await lintText(eslint, 'import { svgEl } from "../dom-helpers.js"; export const x = svgEl;\n', "src/ui/focus/morph-25d.js");
  assert.ok(pureDomMsgs.some((m) => m.ruleId === "no-restricted-imports" && m.message.includes("dom-helpers")), "morph-25d must reject dom-helpers import");
  const pureFsMsgs = await lintText(eslint, 'import fs from "node:fs"; export const x = fs;\n', "src/ui/canvas-25d-primitives.js");
  assert.ok(pureFsMsgs.some((m) => m.ruleId === "no-restricted-imports"), "pure canvas primitives must still reject node:* imports");
  const pureLocalMsgs = await lintText(eslint, 'import x from "../local/boot.js"; export const y = x;\n', "src/ui/canvas-25d-primitives.js");
  assert.ok(pureLocalMsgs.some((m) => m.ruleId === "no-restricted-imports"), "pure canvas primitives must still reject src/local/ imports");

  console.log("PASS ESLint AST review guards (direct + optional-chaining + cross-platform + import barriers + timers + allowlists)");

  // 2. Adversarial unit tests on scripts/lint-arch.mjs helpers
  const arch = await import(pathToFileURL(path.join(ROOT_DIR, "scripts/lint-arch.mjs")).href);

  // Commented-out vs regex with quotes vs multiline vs export * vs nested dynamic import parsing
  const parsedImports = arch.parseStaticImports([
    '// import "../local/commented.js";',
    '/* import * as bad from "../plugin/block-comment.js"; */',
    'const trickyRe = /["\x27\\/]/;',
    'import {\n  alpha,\n  beta,\n} from "./journal.js";',
    'export * from "./time.js";',
    'export const lazy = () => { if (trickyRe) return import("../local/secret.js"); };',
  ].join("\n"));
  assert.deepEqual(parsedImports.sort(), ["../local/secret.js", "./journal.js", "./time.js"]);

  // Cycle detection
  const cycGraph = arch.buildImportGraph({
    "core/a.js": 'import "./b.js";',
    "core/b.js": 'import "./a.js";',
  });
  assert.equal(arch.findImportCycles(cycGraph).length, 1);

  // Layer boundary matrix
  const badLayerGraph = arch.buildImportGraph({
    "core/x.js": 'import "../plugin/y.js";',
    "ui/u.js": 'import "../storage/settings-store.js";',
    "plugin/p.js": 'import "../local/secret.js";',
  });
  const layerErrs = arch.checkLayerBoundaries(badLayerGraph);
  assert.equal(layerErrs.length, 3);

  // Transitive public closure leak into src/local/
  const leakGraph = arch.buildImportGraph({
    "entry-public.js": 'import "./plugin/mid.js";',
    "plugin/mid.js": 'import "../local/secret.js";',
    "local/secret.js": "export const s = 1;",
  });
  assert.equal(arch.checkPublicLocalIsolation(leakGraph).length, 1);

  // File size guardrail (tight breaker for orchestrators, generous layer breaker)
  const bigCode = Array(1150).fill("const x = 1;").join("\n");
  assert.equal(arch.checkFileSizes({ "core/huge.js": bigCode }).length, 1);

  // i18n parity + missing key static scan (including ternary)
  const i18nErrs = arch.checkI18nParity(
    { a: "你好 {v0} {v1}", onlyZh: "仅中文" },
    { a: "hello {v0}" },
  );
  assert.equal(i18nErrs.length, 2);
  const missingT = arch.checkMissingI18nKeys(
    {
      "ui/demo.js": 'export const f = (ok) => t("known.key") + t(ok ? "known.key" : "missing.ternary");',
      "i18n/zh.js": 'export const ZH = { "known.key": "ok" };',
    },
    { "known.key": "ok" },
  );
  assert.equal(missingT.length, 1);
  assert.match(missingT[0], /missing\.ternary/);

  // Windows subprocess guard (catches cp.execFile without windowsHide: true, ignores regex .exec(), checks cp.spawn boolean windowsHide)
  const winSubErrs = arch.checkHostSubprocessWindowsHide({
    "host/bad.js": 'cp.execFile("ps", ["-axo"], { timeout: 1000 }); cp.exec("dir"); cp.spawn("wt.exe", []);',
    "host/good.js": 'cp.execFile("ps", ["-axo"], { timeout: 1000, windowsHide: true }); cp.spawn("wt.exe", [], { windowsHide: false }); cp.spawn("cmd.exe", [], { windowsHide: true }); const m = /foo/.exec("foobar");',
  });
  assert.equal(winSubErrs.length, 3);

  // Test registry completeness check
  const regErrs = arch.checkTestRegistry(
    ["unit-a.test.cjs", "unit-unregistered.test.cjs"],
    'const unitTests = ["unit-a.test.cjs"]; const bundleSuites = ["missing-ghost.test.cjs"];',
  );
  assert.equal(regErrs.length, 2);

  // HostAdapter contract drift check
  const hostDriftErrs = arch.checkHostAdapterContract({
    hostAdapterMethods: ["alpha", "missingOnClass"],
    hostCapabilityKeys: ["desktop", "missingCap"],
    desktopAdapterSource: "export class HostAdapter { alpha() {} undocumentedBeta() {} _priv() {} }",
    createHostCapabilities: () => ({ desktop: true, extraCap: false }),
  });
  assert.equal(hostDriftErrs.length, 4);

  // Settings & protocol contracts
  const cfgErrs = arch.checkSettingsContracts({
    defaults: { clockToNote: false, trackNonSteamGames: true, autoLog: true },
    removedSettings: ["autoLog"],
    stateKeys: ["missingKey"],
  });
  assert.equal(cfgErrs.length, 4);

  const protoErrs = arch.checkProtocolContracts({
    pluginApiMethods: ["today", "missingMethod"],
    createNautilusSpiralApi: () => ({ version: 1, pluginId: "nautilus-spiral", schemaVersion: 2, today: () => null, rogueExtra: () => 1 }),
    diskCompatConfigKeys: ["rogueCompatKey"],
    diskCompatStateKeys: ["missingStateCompat"],
    defaults: { clockToNote: true, trackNonSteamGames: false },
    stateKeys: [],
    removedSettings: [],
  });
  assert.equal(protoErrs.length, 5);

  // Bidirectional Spec sync (missing module + ghost entry + version mismatch)
  const sampleSpec = [
    "### 0.2 树",
    "```text",
    "src/",
    "├── journal.js # ok",
    "└── ghost-deleted.js # stale",
    "```",
    "PLUGIN_API_VERSION(1) SETTINGS_SCHEMA_VERSION(2) game-log.json v2",
  ].join("\n");
  const specErrs = arch.checkSpecSync(sampleSpec, ["core/journal.js", "core/unindexed.js"], {
    pluginApiVersion: 2,
    settingsSchemaVersion: 2,
    gameLogVersion: 2,
  });
  assert.equal(specErrs.length, 3);

  // Asset hygiene & size bloat guardrails (unused asset, oversized new asset, broken link, CDN ignore, grandfathered demo.gif)
  const assetErrs = arch.checkAssetsHygiene(
    {
      "orphan.png": 50 * 1024,
      "too-big.png": 1500 * 1024,
      "demo.gif": 3.3 * 1024 * 1024,
    },
    [
      '<img src="./assets/too-big.png" />',
      '<img src="./assets/demo.gif" />',
      '<img src="assets/missing.png" />',
      'https://github.com/user-attachments/assets/abc-123-def',
    ],
  );
  assert.equal(assetErrs.length, 3, `expected unused + oversized + broken asset errors, got: ${assetErrs.join("; ")}`);
  assert.ok(assetErrs.some((e) => e.includes("Unused asset: assets/orphan.png")));
  assert.ok(assetErrs.some((e) => e.includes("Asset bloat guard: assets/too-big.png")));
  assert.ok(assetErrs.some((e) => e.includes("Broken asset link: docs reference assets/missing.png")));

  // Undescribed eslint-disable / @ts-nocheck / @ts-ignore / @ts-expect-error directive guard
  const dirErrs = arch.checkDirectiveComments({
    "core/bad.js": [
      "// eslint-disable-next-line no-control-regex",
      "const a = 1;",
      "/* eslint-disable */",
      "// @ts-ignore -- even with reason @ts-ignore is banned",
      "// @ts-expect-error",
      "/** @ts-ignore */",
      "/*",
      " * @ts-ignore",
      " */",
      "/** @ts-expect-error */",
      "// @ts-expect-error --nospace",
      "// @ts-nocheck",
      "/* @ts-nocheck */",
      "const b = 2;",
    ].join("\n"),
    "core/good.js": [
      "// eslint-disable-next-line no-control-regex -- NUL sentinel",
      "const a = 1;",
      "/* eslint-disable -- Vendored parser */",
      "// @ts-expect-error -- Obsidian internal property",
      "/** @ts-expect-error -- Obsidian internal property */",
      "const b = 2;",
    ].join("\n"),
    "core/string-safe.js": 'const s = "// eslint-disable-next-line foo // @ts-nocheck // @ts-ignore // @ts-expect-error";',
  });
  assert.equal(dirErrs.length, 10, `expected 10 directive errors, got: ${dirErrs.join("; ")}`);
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:1")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:3")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:4") && e.includes("Forbidden @ts-ignore")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:5") && e.includes("Undescribed @ts-expect-error")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:6") && e.includes("Forbidden @ts-ignore")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:8") && e.includes("Forbidden @ts-ignore")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:10") && e.includes("Undescribed @ts-expect-error")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:11") && e.includes("Undescribed @ts-expect-error")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:12") && e.includes("Forbidden @ts-nocheck")));
  assert.ok(dirErrs.some((e) => e.includes("src/core/bad.js:13") && e.includes("Forbidden @ts-nocheck")));

  // Doc bloat & single-line mega-paragraph guard (tables & code fences exempted)
  const longText = "x".repeat(arch.DOC_MAX_PROSE_LINE_CHARS + 20);
  const validDoc = `# Title\n| col | ${longText} |\n\`\`\`text\n${longText}\n\`\`\`\nShort prose line.\n`;
  assert.deepEqual(arch.checkDocBloat({ "AGENTS.md": validDoc }), []);
  const badDocErrs = arch.checkDocBloat({
    "AGENTS.md": "p".repeat(arch.DOC_MAX_PROSE_LINE_CHARS + 5),
    "specs/SPEC.md": "s".repeat(500),
  }, { caps: { "AGENTS.md": 100, "specs/SPEC.md": 100 } });
  assert.equal(badDocErrs.length, 3, `expected 3 doc bloat errors, got: ${badDocErrs.join("; ")}`);
  assert.ok(badDocErrs.some((e) => e.includes("Doc size bloat: AGENTS.md")));
  assert.ok(badDocErrs.some((e) => e.includes("Doc prose line bloat: AGENTS.md:1")));
  assert.ok(badDocErrs.some((e) => e.includes("Doc size bloat: specs/SPEC.md")));

  // 3-way status tone parity guard (constants KW_STATUS <-> tokens.css <-> tones.css <-> theme-tokens.js)
  const fsSync = require("node:fs");
  const { KW_STATUS } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/constants.js")).href);
  const realTokensCss = fsSync.readFileSync(path.join(ROOT_DIR, "src/styles/base/tokens.css"), "utf8");
  const realTonesCss = fsSync.readFileSync(path.join(ROOT_DIR, "src/styles/base/tones.css"), "utf8");
  const realThemeTokens = fsSync.readFileSync(path.join(ROOT_DIR, "src/ui/theme-tokens.js"), "utf8");
  assert.deepEqual(arch.checkToneParity({
    kwStatus: KW_STATUS,
    tokensCss: realTokensCss,
    tonesCss: realTonesCss,
    themeTokensSource: realThemeTokens,
  }), []);
  const badToneErrs = arch.checkToneParity({
    kwStatus: { ...KW_STATUS, NEWKW: "newkw" },
    tokensCss: realTokensCss,
    tonesCss: `${realTonesCss.replace('[data-naut-tone="kw-doing"]', '[data-naut-tone="kw-removed"]')}\n.naut-st-row.is-kw-doing { --naut-tone: var(--naut-kw-doing); }\n`,
    themeTokensSource: realThemeTokens.replaceAll('"is-kw-doing"', '"is-kw-removed"'),
  });
  assert.ok(badToneErrs.some((e) => e.includes("--naut-kw-newkw")), "must flag missing CSS token for new keyword");
  assert.ok(badToneErrs.some((e) => e.includes('[data-naut-tone="kw-doing"]')), "must flag missing [data-naut-tone=\"kw-doing\"] mapping");
  assert.ok(badToneErrs.some((e) => e.includes("Tone decoupling violation") && e.includes(".naut-st-row")), "must reject view-class coupling inside tones.css");
  assert.ok(badToneErrs.some((e) => e.includes('theme-tokens.js missing "is-kw-doing"')), "must flag missing tone in theme-tokens.js");

  // UI sub-layer boundary guard (positive + negative adversarial cases)
  const validUiGraph = new Map([
    ["ui/focus/view.js", new Set(["ui/item-interactions.js"])],
    ["ui/spiral/view.js", new Set(["ui/focus/view.js", "ui/dom-helpers.js"])],
    ["ui/overview/panel.js", new Set(["ui/export/chart-export.js"])],
    ["ui/review/review-view.js", new Set(["ui/overview/panel.js", "ui/modals/pro-modal.js"])],
    ["ui/agent-hover-card.js", new Set(["ui/modals/ai-sessions-modal.js"])],
    ["ui/modals/status-modal.js", new Set(["ui/task-row.js"])],
  ]);
  assert.deepEqual(arch.checkUiSublayerBoundaries(validUiGraph), []);

  const badUiGraph = new Map([
    ["ui/focus/view.js", new Set(["ui/spiral/menus.js"])],
    ["ui/dom-helpers.js", new Set(["ui/export/primitives.js"])],
    ["ui/overview/panel.js", new Set(["ui/spiral/view.js"])],
    ["ui/settings/tab.js", new Set(["ui/review/review-view.js"])],
    ["ui/unknown/x.js", new Set(["ui/dom-helpers.js"])],
  ]);
  const badUiErrs = arch.checkUiSublayerBoundaries(badUiGraph);
  assert.equal(badUiErrs.length, 5, `expected 5 UI sub-layer errors, got: ${badUiErrs.join("; ")}`);
  assert.ok(badUiErrs.some((e) => e.includes("ui/focus/view.js (focus) must not import src/ui/spiral/menus.js (spiral)")));
  assert.ok(badUiErrs.some((e) => e.includes("ui/dom-helpers.js (ui-shared) must not import src/ui/export/primitives.js (export)")));
  assert.ok(badUiErrs.some((e) => e.includes("ui/overview/panel.js (overview) must not import src/ui/spiral/view.js (spiral)")));
  assert.ok(badUiErrs.some((e) => e.includes("ui/settings/tab.js (settings) must not import src/ui/review/review-view.js (review)")));
  assert.ok(badUiErrs.some((e) => e.includes('unregistered sub-layer "unknown"')));

  // Cross-view CSS ownership guard (positive + negative adversarial cases)
  const cleanCssRes = arch.checkCssViewOwnership(
    {
      "base/primitives.css": ".naut-sec { color: var(--naut-text); }\n",
      "views/focus.css": "@media (hover: none) { .naut-focus-bar { opacity: 1; } }\n",
      "views/spiral.css": ".naut-gap { opacity: 0.4; }\n",
      "views/overview-shell.css": ".naut-ov-main { display: grid; }\n",
      "views/overview-dial.css": ".naut-ov-main.is-full .naut-ov-dial-svg { max-width: 920px; }\n",
    },
    {
      "ui/focus/view.js": 'export const cls = "naut-focus-bar naut-sec";\n',
      "ui/spiral/view.js": '// comment mentioning .naut-focus-bar must be ignored\nexport const x = "--naut-focus-bar naut-gap naut-sec";\n',
      "ui/overview/panel.js": 'export const g = "naut-ov-main";\n',
    },
  );
  assert.deepEqual(cleanCssRes, []);

  const badCssErrs = arch.checkCssViewOwnership(
    {
      "base/primitives.css": ".naut-sec { color: var(--naut-text); } .naut-ov-card { opacity: 1; } .naut-rev-badge { opacity: 1; }\n",
      "base/tones.css": '[data-naut-tone="kw-doing"] { --naut-tone: var(--naut-kw-doing); }\n',
      "base/tokens.css": ":where(.naut-root, .naut-focus-bar) { --naut-task: #3b82f6; }\n",
      "base/motion.css": "@media (prefers-reduced-motion: reduce) { .naut-focus-bar { animation: none; } }\n",
      "views/focus.css": ".naut-focus-bar { opacity: 1; } .naut-dup { opacity: 1; }\n",
      "views/spiral.css": ".naut-dup { opacity: 0.5; }\n",
      "views/modals.css": ".naut-st-shared { opacity: 1; }\n",
      "views/status-modal.css": ".naut-st-shared { opacity: 0.5; }\n",
      "views/extra.css": ".naut-extra { opacity: 1; }\n",
    },
    {
      "ui/spiral/view.js": 'export const a = "naut-focus-bar";\nexport const b = `item ${1} naut-focus-bar`;\n',
    },
  );
  assert.equal(badCssErrs.length, 6, `expected 6 CSS ownership errors, got: ${badCssErrs.join("; ")}`);
  assert.ok(badCssErrs.some((e) => e.includes("purity violation: .naut-ov-card")));
  assert.ok(badCssErrs.some((e) => e.includes("purity violation: .naut-rev-badge")));
  assert.ok(badCssErrs.some((e) => e.includes("views/extra.css is not registered in CSS_VIEW_OWNERS")));
  assert.ok(badCssErrs.some((e) => e.includes("ownership conflict: .naut-dup")));
  assert.ok(badCssErrs.some((e) => e.includes("ownership conflict: .naut-st-shared")));
  assert.ok(badCssErrs.some((e) => e.includes("Cross-view CSS leak: src/ui/spiral/view.js references view-private class .naut-focus-bar owned by views/focus.css")));

  // Cross-platform path primitive & test hygiene guards
  assert.equal(
    arch.checkPlatformPathPrimitives({
      "host/demo.js": 'export function f(p, platform = process.platform) { return platform === "win32" ? path.win32.resolve(p) : path.resolve(p); }',
    }).length,
    1,
  );
  assert.equal(
    arch.checkPlatformPathPrimitives({
      "host/demo.js": 'export function f(p, platform = process.platform) { return platform === "win32" ? path.win32.resolve(p) : path["resolve"](p); }',
    }).length,
    1,
  );
  assert.equal(
    arch.checkPlatformPathPrimitives({
      "host/demo.js": 'export const f = ({ platform = "darwin", p }) => platform === "win32" ? path.win32.join(p, "a") : path.join(p, "a");',
    }).length,
    1,
  );
  assert.deepEqual(
    arch.checkPlatformPathPrimitives({
      "host/demo.js": 'export function f(p, platform = process.platform) { return platform === "win32" ? path.win32.resolve(p) : path.posix.resolve(p); }',
    }),
    [],
  );
  assert.deepEqual(
    arch.checkPlatformPathPrimitives({
      "host/demo.js": 'export function f(p, platform = "darwin") { const h = (x, platform = "linux") => path.join(x, "a"); return platform === "win32" ? path.win32.join(p, "b") : h(p); }',
    }),
    [],
  );

  assert.equal(
    arch.checkTestHygiene({ "sample.test.cjs": 'normProjPath(path.join("/Users/example/work", "demo"));' }).length,
    1,
  );
  assert.equal(
    arch.checkTestHygiene({ "sample.test.cjs": 'normProjPath(path["join"]("/Users/a", "b"));' }).length,
    1,
  );
  assert.equal(
    arch.checkTestHygiene({ "sample.test.cjs": 'const root = "/Users/example/work";\npathCmpKey(path.join(root, "demo"));' }).length,
    1,
  );
  assert.equal(
    arch.checkTestHygiene({ "sample.test.cjs": 'const root = "/Users/example/work";\nconst dir = path.join(root, "demo");\nnormProjPath(dir);' }).length,
    1,
  );
  assert.deepEqual(
    arch.checkTestHygiene({ "sample.test.cjs": 'let root = os.tmpdir();\nroot += "/sub";\nnormProjPath(path.join(root, "b"));' }),
    [],
  );
  assert.deepEqual(
    arch.checkTestHygiene({ "sample.test.cjs": 'let root = "/Users/a";\nroot = os.tmpdir();\nnormProjPath(path.join(root, "b"));' }),
    [],
  );
  assert.deepEqual(
    arch.checkTestHygiene({ "sample.test.cjs": '{ const root = "/Users/a"; }\n{ const root = os.tmpdir(); normProjPath(path.join(root, "b")); }' }),
    [],
  );
  assert.deepEqual(
    arch.checkTestHygiene({ "sample.test.cjs": 'normProjPath(path.posix.join("/Users/example/work", "demo"));' }),
    [],
  );
  assert.deepEqual(
    arch.checkTestHygiene({ "sample.test.cjs": 'assert.equal(foo(), path.join("/Users/a", "Library"));' }),
    [],
  );

  // Regex lookbehind guard (iOS < 16.4) + ESLint Obsidian review rules
  assert.equal(arch.checkNoRegexLookbehind({ "a.js": "export const r = /(?<=a)b/;" }).length, 1);
  assert.equal(arch.checkNoRegexLookbehind({ "a.js": "export const r = /(?<!a)b/;" }).length, 1);
  assert.equal(arch.checkNoRegexLookbehind({ "a.js": 'export const r = new RegExp("(?<=a)b");' }).length, 1);
  assert.equal(arch.checkNoRegexLookbehind({ "a.js": "export const r = (x) => new RegExp(`(?<!a)${x}`);" }).length, 1);
  assert.deepEqual(arch.checkNoRegexLookbehind({ "a.js": "export const r = /(?=a)(?!b)(?<name>c)/;" }), []);
  assert.deepEqual(arch.checkNoRegexLookbehind({ "a.js": "export const r = /\\(\\?<=a\\)/;" }), []);
  assert.deepEqual(arch.checkNoRegexLookbehind({ "a.js": "export const r = /[(?<=]/;" }), []);

  const consoleMsgs = await lintText(eslint, 'export const f = () => console.log("hi");\n', "src/core/review.js");
  assert.ok(consoleMsgs.some((m) => m.ruleId === "no-console"));
  const emptyCatchMsgs = await lintText(eslint, "export const f = (g) => { try { return g(); } catch {} return 0; };\n", "src/core/review.js");
  assert.ok(emptyCatchMsgs.some((m) => m.ruleId === "no-empty"));
  const wsMsgs = await lintText(eslint, "export const f = () => `a\u3000b`;\n", "src/core/review.js");
  assert.ok(wsMsgs.some((m) => m.ruleId === "no-irregular-whitespace"));

  // Lookbehind-free time.js & name-redact.js behavioral edge-case parity
  const timeMod = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/time.js")).href);
  const redactMod = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/name-redact.js")).href);
  assert.equal(timeMod.execRange("123:45 开会 9:00-10:00")?.[0], "9:00-10:00");
  assert.equal(timeMod.parseDuration("v1.5h"), null);
  assert.equal(timeMod.parseDuration("读了半小时"), 30);
  assert.equal(timeMod.parseDuration("七个半小时"), null);
  assert.equal(timeMod.parseDuration("半小时候"), null);
  assert.equal(timeMod.parseEnglishRange("foo9am-10am 2pm-3pm")?.raw, "2pm-3pm");
  assert.equal(redactMod.redactPersonNames("Alice,Alice xAlice Alice2", { customNames: ["Alice"] }), "***,*** xAlice Alice2");
  assert.equal(redactMod.redactPersonNames("xab ab ab", { customNames: ["ab ab"] }), "xab ***");

  // Generic filename & exported-function cap ratchets (incl. bypass probes, stale checks, dir existence)
  for (const dir of arch.SEMANTIC_DIR_HINTS) {
    assert.equal(fsSync.existsSync(path.join(ROOT_DIR, dir)), true, `SEMANTIC_DIR_HINTS entry missing on disk: ${dir}`);
  }
  assert.equal(arch.LEGACY_GENERIC_FILES.size, 0, "src/ starts clean with zero legacy generic files");

  const genErrs = arch.checkGenericFilenameRatchet({
    "core/utils.js": "",
    "ui/common.js": "",
    "core/service.js": "",
    "./core/service.js": "",
    "core//service.js": "",
    "core/sub/manager.js": "",
    "core/date-helpers.js": "",
  }, new Set());
  assert.ok(genErrs.some((e) => e.includes("src/core/utils.js")), JSON.stringify(genErrs));
  assert.ok(genErrs.some((e) => e.includes("src/ui/common.js")), JSON.stringify(genErrs));
  assert.ok(genErrs.some((e) => e.includes("src/core/service.js")), JSON.stringify(genErrs));
  assert.equal(genErrs.filter((e) => e.includes("src/core/service.js")).length, 1, "bypass variants normalize to one canonical entry");
  assert.equal(genErrs.some((e) => e.includes("src/core/sub/manager.js")), false);
  assert.equal(genErrs.some((e) => e.includes("src/core/date-helpers.js")), false);
  assert.ok(genErrs.every((e) => arch.SEMANTIC_DIR_HINTS.every((dir) => e.includes(dir))));

  const genBypass = arch.checkGenericFilenameRatchet({
    "./core/service.js": "",
    "core//controller.js": "",
    "core\\./handler.js": "",
  }, new Set());
  assert.equal(genBypass.length, 3, JSON.stringify(genBypass));

  const genStale = arch.checkGenericFilenameRatchet(
    { "core/sub/service.js": "" },
    new Set(["core/ghost-utils.js", "core/sub/service.js"]),
  );
  assert.equal(genStale.length, 2, JSON.stringify(genStale));
  assert.ok(genStale.some((e) => e.includes("Stale LEGACY_GENERIC_FILES") && e.includes("core/ghost-utils.js")));
  assert.ok(genStale.some((e) => e.includes("Stale LEGACY_GENERIC_FILES") && e.includes("core/sub/service.js")));

  const makeEsm = (n) => Array.from({ length: n }, (_, i) => `export function fn${i}() { return ${i}; }`).join("\n");
  const capErrs = arch.checkExportedFunctionCap({
    "core/over.js": makeEsm(21),
    "core/at-cap.js": makeEsm(20),
    "core/index.js": makeEsm(25),
    "i18n/zh.js": makeEsm(25),
    "core/constants.js": makeEsm(25),
    "core/types.js": makeEsm(25),
    "protocol/api-contract.js": makeEsm(25),
  }, { maxExports: 20, legacySet: new Set(["core/at-cap.js", "core/gone.js", "core/index.js"]) });
  assert.equal(capErrs.length, 4, JSON.stringify(capErrs));
  assert.ok(capErrs.some((e) => e.includes("src/core/over.js") && e.includes("21")));
  assert.ok(capErrs.some((e) => e.includes("Stale LEGACY_HIGH_EXPORT_FILES") && e.includes("core/at-cap.js")));
  assert.ok(capErrs.some((e) => e.includes("Stale LEGACY_HIGH_EXPORT_FILES") && e.includes("core/gone.js")));
  assert.ok(capErrs.some((e) => e.includes("Stale LEGACY_HIGH_EXPORT_FILES") && e.includes("core/index.js")));

  // Real repo pass
  const realRes = await arch.runArchLint(ROOT_DIR);
  assert.equal(realRes.ok, true, `real arch lint must pass: ${realRes.errors.join("; ")}`);

  console.log("PASS lint-arch adversarial mutations & real-repo gate");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
