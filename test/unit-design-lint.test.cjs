const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const scriptPath = path.join(ROOT_DIR, "scripts", "lint-design.mjs");
  const {
    NAUTILUS_SPIRAL_DESIGN_CONFIG,
    checkCssDesignRules,
    checkJsInlineDesignSlop,
    checkVisualThemeContracts,
    runDesignLint,
  } = await import(pathToFileURL(scriptPath).href);

  // 1. Real codebase passes cleanly
  const res = runDesignLint(ROOT_DIR);
  assert.equal(res.ok, true, res.errors.join("\n"));
  assert.equal(res.cssCount, 22);
  assert.ok(res.jsCount >= 50);

  // Guard unified dark tokens & [data-naut-tone] view decoupling in modular CSS
  const tokensCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "base", "tokens.css"), "utf8");
  const tonesCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "base", "tones.css"), "utf8");
  const stageCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "base", "stage-timeline.css"), "utf8");
  const spiralCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", "spiral.css"), "utf8");
  const overviewDialCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", "overview-dial.css"), "utf8");
  assert.match(tokensCss, /body:not\(\.theme-light\)\s+:where\(/, "dark prefers-color-scheme must guard Obsidian light theme");
  assert.equal(/\.theme-dark|prefers-color-scheme:\s*dark/.test(spiralCss), false, "spiral.css delegates dark tokens to tokens.css");
  for (const part of ["overview-shell.css", "overview-dial.css", "overview-stream.css", "overview-inspector.css"]) {
    const css = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", part), "utf8");
    assert.equal(/\.theme-dark|prefers-color-scheme:\s*dark/.test(css), false, `${part} delegates dark tokens to tokens.css`);
  }
  assert.ok(tonesCss.includes('[data-naut-tone="kw-doing"]'), 'tones.css maps kw-doing via [data-naut-tone]');
  assert.equal(tonesCss.includes(".naut-st-row"), false, "tones.css has zero view class coupling");
  assert.match(tokensCss, /\.naut-settings[^{]*\{[^}]*--naut-task:/, "tokens.css exposes semantic --naut-task to .naut-settings");
  assert.deepEqual(NAUTILUS_SPIRAL_DESIGN_CONFIG.chromaticColorCaps, {}, "chromaticColorCaps tightened to empty after .naut-bad-input tokenized");
  const settingsCss = fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", "settings.css"), "utf8");
  assert.match(settingsCss, /\.vertical-tab-content\.naut-settings\s+:is\(h1,\s*h2,\s*h3,\s*h4\)\s*\{[^}]*padding-inline:\s*0;/, "settings.css resets Obsidian default heading inline padding");

  // 2. Direct AI-slop & dark-mode architectural lint rules are blocked on clean fixtures
  const zeroCapCfg = {
    ...NAUTILUS_SPIRAL_DESIGN_CONFIG,
    uppercaseCaps: {},
    gradientCaps: {},
    chromaticColorCaps: {},
  };

  const darkBad = checkCssDesignRules({
    "styles/views/focus.css": ".theme-dark .naut-focus-card { opacity: 1; }\n",
    "styles/views/review.css": "@media (prefers-color-scheme: dark) {\n  .naut-rev-card { opacity: 0.9; }\n}\n",
    "styles/base/tokens.css": "@media (prefers-color-scheme: dark) {\n  :where(.naut-root) { --naut-3d-shade: #000000; }\n}\n",
  }, zeroCapCfg);
  assert.ok(darkBad.some((e) => e.includes("styles/views/focus.css:1 [no-view-dark-override]")));
  assert.ok(darkBad.some((e) => e.includes("styles/views/review.css:1 [no-view-dark-override]")));
  assert.ok(darkBad.some((e) => e.includes("styles/base/tokens.css:1 [require-light-theme-guard]")));

  const darkOk = checkCssDesignRules({
    "styles/base/tokens.css": "@media (prefers-color-scheme: dark) {\n  body:not(.theme-light) :where(.naut-root) { --naut-3d-shade: #000000; }\n}\n",
  }, zeroCapCfg);
  assert.equal(darkOk.length, 0, `guarded dark token media block should pass: ${darkOk.join("; ")}`);
  const badErrs = checkCssDesignRules({
    "styles.css": `
      .x-card {
        font-family: "Inter", sans-serif;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
        border: 1px solid rgba(255, 255, 255, 0.12);
        text-transform: uppercase;
        letter-spacing: 0.12em;
        backdrop-filter: blur(12px);
        -webkit-background-clip: text;
        background: linear-gradient(135deg, #8b5cf6, #3b82f6);
        color: #8b5cf6;
        display: flex !important;
      }
      .x-glow {
        box-shadow: 0 0 24px rgba(139, 92, 246, 0.35);
      }
    `,
  }, zeroCapCfg);

  assert.ok(badErrs.some((e) => e.includes("[no-literal-font-family]")));
  assert.ok(badErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("inset")));
  assert.ok(badErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("specular border")));
  assert.ok(badErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("24px neon/ambient glow")));
  assert.ok(badErrs.some((e) => e.includes("[no-uppercase-slop]") && e.includes("text-transform")));
  assert.ok(badErrs.some((e) => e.includes("[no-uppercase-slop]") && e.includes("letter-spacing")));
  assert.ok(badErrs.some((e) => e.includes("[no-backdrop-filter]")));
  assert.ok(badErrs.some((e) => e.includes("[no-gradient-text]")));
  assert.ok(badErrs.some((e) => e.includes("[no-decorative-gradient]")));
  assert.ok(badErrs.some((e) => e.includes("[no-hardcoded-color]")));
  assert.ok(badErrs.some((e) => e.includes("[no-important-slop]")));

  // 3. Spiral palette tokens, dark bottom bevels, var() fallbacks, emoji fallbacks, directional drop-shadow, 1px tracking, and @media reduced-motion/print are allowed
  const okErrs = checkCssDesignRules({
    "styles.css": `
      .naut-root {
        --naut-ai-claude: #d97757;
        --naut-ai-antigravity-grad: linear-gradient(90deg, #558ce6 0%, #4bb5a2 54%);
        font-family: var(--naut-font-sm), 'Apple Color Emoji';
        font: 12.5px/1.65 var(--naut-font-mono);
        letter-spacing: 1px;
        color: var(--naut-text, #222222);
        box-shadow: inset 0 -1px 0 rgba(0, 0, 0, .12);
        filter: drop-shadow(0 3px 10px rgba(0, 0, 0, .08));
      }
      .naut-root:focus-visible {
        box-shadow: 0 0 0 2px var(--naut-interactive);
      }
      @media (prefers-reduced-motion: reduce) {
        .naut-root { transition: none !important; }
      }
      @media print {
        .naut-root { background: #ffffff !important; }
      }
    `,
  }, zeroCapCfg);
  assert.deepEqual(okErrs, []);

  // 4. Suppression requires explicit '-- <reason>'
  const missingReason = checkCssDesignRules({
    "styles.css": `
      .x-a {
        /* design-lint-disable-next-line no-backdrop-filter */
        backdrop-filter: blur(8px);
      }
    `,
  }, zeroCapCfg);
  assert.ok(missingReason.some((e) => e.includes("[suppression-reason]")));
  assert.ok(missingReason.some((e) => e.includes("[no-backdrop-filter]")));

  const validReason = checkCssDesignRules({
    "styles.css": `
      .x-a {
        /* design-lint-disable-next-line no-backdrop-filter -- canvas overlay */
        backdrop-filter: blur(8px);
      }
    `,
  }, zeroCapCfg);
  assert.deepEqual(validReason, []);

  // 5. CSS bypass resistance (multiline, comment injection, rem/text/filter glow, rem/px tracking, logical borders, font shorthand)
  const bypassErrs = checkCssDesignRules({
    "styles.css": `
      .x-bypass {
        FONT-FAMILY: "Inter" /* var(--naut-font-sm) */;
        font: 600 12px "Inter", sans-serif;
        TEXT-TRANSFORM: /* hide */ UPPERCASE;
        letter-spacing: 0.12rem;
        letter-spacing: 2px;
        box-shadow:
          0 2px 4px rgba(0, 0, 0, 0.1),
          0 0 18px rgba(99, 102, 241, 0.35);
        text-shadow: 0 0 14px var(--naut-accent);
        filter: drop-shadow(0 0 12px var(--naut-accent));
        border: 1px solid rgb(255 255 255 / 12%);
        border-block-start: 1px solid rgba(255, 255, 255, 0.1);
        outline: 1px solid rgba(255, 255, 255, 0.12);
        color: oklch(0.7 0.2 280);
      }
      .x-rem-glow {
        box-shadow: 0 0 1rem var(--naut-accent);
      }
      .x-multiline-inset {
        box-shadow:
          inset
          0 1px 0 rgb(255 255 255 / 14%);
      }
    `,
  }, zeroCapCfg);
  assert.equal(bypassErrs.filter((e) => e.includes("[no-literal-font-family]")).length, 2);
  assert.equal(bypassErrs.filter((e) => e.includes("[no-uppercase-slop]")).length, 3);
  assert.ok(bypassErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("18px neon/ambient glow")));
  assert.ok(bypassErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("14px neon/ambient glow in text-shadow")));
  assert.ok(bypassErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("12px neon/ambient glow in drop-shadow()")));
  assert.ok(bypassErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("1rem neon/ambient glow")));
  assert.equal(bypassErrs.filter((e) => e.includes("specular border")).length, 3);
  assert.ok(bypassErrs.some((e) => e.includes("[no-edge-highlight-or-glow]") && e.includes("inset")));
  assert.ok(bypassErrs.some((e) => e.includes("[no-hardcoded-color]")));

  // 6. JS inline style guard (all bypass forms + comment/regex/dynamic exemptions)
  const jsErrs = checkJsInlineDesignSlop({
    "ui/bad.js": `
      // el.style.fontFamily = "Inter";
      const r = /https:\\/\\//;
      export const f = (el) => {
        el.style.fontFamily = "Inter";
        el.style["textTransform"] = "uppercase";
        el.style.color = "#8b5cf6";
        el.style.borderBlockStart = "1px solid rgba(255, 255, 255, 0.1)";
        el?.style?.setProperty("backdrop-filter", "blur(8px)");
        el.style["setProperty"]("color", "var(--naut-text)", "important");
        el.style.cssText = "background: linear-gradient(90deg, #a855f7, #3b82f6)";
        el.setAttribute("style", "text-transform: uppercase");
        Object.assign(el.style, { fontFamily: "Inter", textTransform: "uppercase" });
        el.setCssStyles({ backdropFilter: "blur(8px)" });
        el.setCssProps({ "font-family": "Inter" });
      };
    `,
    "ui/good.js": 'export const f = (el, c) => { el.style.background = c.color; el.style.fontFamily = "var(--naut-font-mono)"; el.style.setProperty("--naut-c-task", c.color); };',
  });
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:5") && e.includes("[no-literal-font-family]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:6") && e.includes("[no-uppercase-slop]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:7") && e.includes("[no-hardcoded-color]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:8") && e.includes("[no-edge-highlight-or-glow]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:9") && e.includes("[no-backdrop-filter]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:10") && e.includes("[no-important-slop]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:11") && e.includes("[no-decorative-gradient]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:12") && e.includes("[no-uppercase-slop]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:13") && e.includes("[no-literal-font-family]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:14") && e.includes("[no-backdrop-filter]")));
  assert.ok(jsErrs.some((e) => e.includes("src/ui/bad.js:15") && e.includes("[no-literal-font-family]")));
  assert.equal(jsErrs.some((e) => e.includes("src/ui/bad.js:2")), false);
  assert.equal(jsErrs.some((e) => e.includes("src/ui/good.js")), false);

  // 6b. Entry imports-only guard
  const entryOk = checkCssDesignRules({ "styles/index.css": '@import "./base/tokens.css";\n' }, zeroCapCfg);
  assert.deepEqual(entryOk, []);
  const entryBad = checkCssDesignRules({ "styles/index.css": '@import "./base/tokens.css";\n.naut-bad { color: var(--naut-text); }\n' }, zeroCapCfg);
  assert.ok(entryBad.some((e) => e.includes("[css-entry-imports-only]")));

  // 6c. Visual theme & 2D/2.5D continuity contract rules (direct + bypass + regression probes)
  {
    const mixBad = checkCssDesignRules({
      "styles/base/stage-timeline.css": `
        .naut-seg.naut-worked { stroke: color-mix(in srgb, var(--naut-tone) 84%, var(--naut-bg)); opacity: 0.45; }
        .naut-3d-top { fill: color-mix(in srgb, var(--naut-seg-face) 62%, var(--naut-bg)); }
      `,
    }, zeroCapCfg);
    assert.ok(mixBad.some((e) => e.includes("[no-raw-surface-mix]")), "rejects bare percentage regression on 2D segment");
    assert.ok(mixBad.some((e) => e.includes("[no-bg-as-3d-highlight]")), "rejects mixing 3D highlight toward --naut-bg instead of --naut-3d-light");

    const mixOk = checkCssDesignRules({
      "styles/base/stage-timeline.css": `
        .naut-seg.naut-worked { stroke: color-mix(in srgb, var(--naut-tone, var(--naut-task)) var(--naut-3d-worked-mix, 52%), var(--naut-bg)); }
        .naut-3d-top { fill: color-mix(in srgb, var(--naut-seg-face) calc(96% - var(--naut-3d-lift, 0) * 10%), var(--naut-3d-light, var(--naut-bg))); }
        .naut-seg-3d.is-occluding { --naut-seg-face: color-mix(in srgb, var(--naut-tone, var(--naut-task)) 26%, var(--naut-bg)); }
      `,
    }, zeroCapCfg);
    assert.deepEqual(mixOk, []);

    const realContracts = checkVisualThemeContracts({
      cssFiles: {
        "styles/base/tokens.css": tokensCss,
        "styles/base/primitives.css": fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "base", "primitives.css"), "utf8"),
        "styles/base/stage-timeline.css": stageCss,
        "styles/views/spiral.css": spiralCss,
        "styles/views/overview-dial.css": overviewDialCss,
        "styles/views/focus.css": fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", "focus.css"), "utf8"),
      },
      jsFiles: {
        "core/visual-themes.js": fs.readFileSync(path.join(ROOT_DIR, "src", "core", "visual-themes.js"), "utf8"),
        "ui/overview/dial-3d-render.js": fs.readFileSync(path.join(ROOT_DIR, "src", "ui", "overview", "dial-3d-render.js"), "utf8"),
        "ui/spiral/canvas-25d.js": fs.readFileSync(path.join(ROOT_DIR, "src", "ui", "spiral", "canvas-25d.js"), "utf8"),
        "ui/export/primitives.js": fs.readFileSync(path.join(ROOT_DIR, "src", "ui", "export", "primitives.js"), "utf8"),
      },
    });
    assert.deepEqual(realContracts, [], `real codebase contracts pass cleanly: ${realContracts.join("; ")}`);

    // Simulated regressions: heavy 84% workedMix + auto-dark drift + stage-only scope + 2D muddy opacity + token drift
    const badTokens = tokensCss
      .replace("--naut-3d-worked-mix: 52%;", "--naut-3d-worked-mix: 84%;")
      .replace('.workspace-leaf-content[data-type="nautilus-spiral"], .workspace-leaf-content[data-type="nautilus-spiral-review"], .naut-root, .naut-rev-root', ".naut-svg-stage");
    const badThemesJs = fs.readFileSync(path.join(ROOT_DIR, "src", "core", "visual-themes.js"), "utf8")
      .replace("workedMix: 0.52,", "workedMix: 0.84,")
      .replace("dark: INK_DARK_MATERIAL,", "dark: { ...INK_DARK_MATERIAL, workedMix: 0.64 },");
    const badStage = stageCss.replace(
      ".naut-done-event { opacity: 0.42; }",
      ".naut-seg.naut-worked { opacity: 0.45; } .naut-done-event { opacity: 0.42; }",
    );
    const badContracts = checkVisualThemeContracts({
      cssFiles: {
        "styles/base/tokens.css": badTokens,
        "styles/base/primitives.css": ".naut-root { color: var(--naut-text); }",
        "styles/base/stage-timeline.css": badStage,
        "styles/views/spiral.css": spiralCss,
        "styles/views/overview-dial.css": overviewDialCss.replace("var(--naut-3d-done-mix, 66%)", "72%"),
        "styles/views/focus.css": fs.readFileSync(path.join(ROOT_DIR, "src", "styles", "views", "focus.css"), "utf8"),
      },
      jsFiles: {
        "core/visual-themes.js": badThemesJs,
        "ui/overview/dial-3d-render.js": "// detached",
        "ui/spiral/canvas-25d.js": fs.readFileSync(path.join(ROOT_DIR, "src", "ui", "spiral", "canvas-25d.js"), "utf8"),
        "ui/export/primitives.js": "export const SVG_INLINE_PROPS = [];",
      },
    });
    for (const tag of ["[airy-paper-bounds]", "[auto-dark-parity]", "[full-panel-theme-scope]", "[theme-token-sync]", "[2d-25d-continuity]", "[shared-25d-material-source]"]) {
      assert.ok(badContracts.some((e) => e.includes(tag)), `contract check flags ${tag}`);
    }
  }

  // 7. True Black-Box CLI E2E against real repo + clean/mutated temp workspaces (both legacy styles.css and modular src/styles/)
  const realCli = spawnSync(process.execPath, [scriptPath], { cwd: ROOT_DIR, encoding: "utf8" });
  assert.equal(realCli.status, 0, realCli.stderr);
  assert.match(realCli.stdout, /PASS lint-design:/);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "naut-design-e2e-"));
  try {
    fs.mkdirSync(path.join(tmp, "src", "ui"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "src", "styles.css"), ".naut-root { --naut-ai-claude: #d97757; font-family: var(--naut-font-sm); }\n");
    fs.writeFileSync(path.join(tmp, "src", "ui", "view.js"), 'export const ok = (el, c) => { el.style.background = c; };\n');

    const cleanCli = spawnSync(process.execPath, [scriptPath, "--root", tmp], { encoding: "utf8" });
    assert.equal(cleanCli.status, 0, cleanCli.stderr);
    assert.match(cleanCli.stdout, /PASS lint-design: 1 CSS \+ 1 JS files/);

    fs.appendFileSync(path.join(tmp, "src", "styles.css"), ".naut-bad { text-shadow: 0 0 14px var(--naut-accent); }\n");
    fs.appendFileSync(path.join(tmp, "src", "ui", "view.js"), 'export const bad = (el) => { el.setCssStyles({ fontFamily: "Inter" }); };\n');

    const badCli = spawnSync(process.execPath, [scriptPath, "--root", tmp], { encoding: "utf8" });
    assert.equal(badCli.status, 1);
    assert.match(badCli.stderr, /src\/styles\.css:2 \[no-edge-highlight-or-glow\]/);
    assert.match(badCli.stderr, /src\/ui\/view\.js:2 \[no-literal-font-family\]/);

    fs.rmSync(path.join(tmp, "src", "styles.css"));
    fs.writeFileSync(path.join(tmp, "src", "ui", "view.js"), 'export const ok = (el, c) => { el.style.background = c; };\n');
    fs.mkdirSync(path.join(tmp, "src", "styles", "base"), { recursive: true });
    fs.mkdirSync(path.join(tmp, "src", "styles", "views"), { recursive: true });
    fs.writeFileSync(path.join(tmp, "src", "styles", "index.css"), '@import "./base/tokens.css";\n@import "./views/review.css";\n');
    fs.writeFileSync(path.join(tmp, "src", "styles", "base", "tokens.css"), ".naut-root { --naut-ai-claude: #d97757; }\n");
    fs.writeFileSync(path.join(tmp, "src", "styles", "views", "review.css"), ".naut-rev-card { color: var(--naut-text); }\n");

    const modClean = spawnSync(process.execPath, [scriptPath, "--root", tmp], { encoding: "utf8" });
    assert.equal(modClean.status, 0, modClean.stderr);
    assert.match(modClean.stdout, /PASS lint-design: 3 CSS \+ 1 JS files/);

    fs.appendFileSync(path.join(tmp, "src", "styles", "views", "review.css"), ".naut-rev-bad { color: #8b5cf6; }\n");
    const modBad = spawnSync(process.execPath, [scriptPath, "--root", tmp], { encoding: "utf8" });
    assert.equal(modBad.status, 1);
    assert.match(modBad.stderr, /src\/styles\/views\/review\.css:2 \[no-hardcoded-color\]/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  console.log("PASS design lint rules + red-team bypasses + CLI E2E (nautilus-spiral)");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
