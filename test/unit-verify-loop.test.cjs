const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const modPath = path.join(ROOT_DIR, "scripts", "verify-loop.mjs");
  const {
    collectGitChanges,
    extractTopErrors,
    normalizeRelPath,
    parseRenderBenchMetrics,
    parseStatusPorcelain,
    planVerification,
    pruneOldVerifyDirs,
    readArtifactBudget,
    readArtifactSummary,
  } = await import(pathToFileURL(modPath).href);

  // 1. Path normalization & porcelain status parsing
  assert.equal(normalizeRelPath("./src\\styles\\base\\tokens.css"), "src/styles/base/tokens.css");
  const parsed = parseStatusPorcelain([
    " M src/styles/base/tokens.css",
    "M  package.json",
    "R  src/old.js -> src/new.js",
    "?? scripts/verify-loop.mjs",
  ].join("\n"));
  assert.equal(parsed.hasChanges, true);
  assert.equal(parsed.hasStaged, true);
  assert.deepEqual(parsed.untracked, ["scripts/verify-loop.mjs"]);
  assert.deepEqual(parsed.changed, [
    "package.json",
    "scripts/verify-loop.mjs",
    "src/new.js",
    "src/styles/base/tokens.css",
  ]);

  // 2. Style changes route to lint:design, design lint test, and uiChanged
  const stylePlan = planVerification({
    changedFiles: ["src/styles/base/tokens.css"],
    mode: "fast",
  });
  assert.equal(stylePlan.flags.uiChanged, true);
  assert.equal(stylePlan.flags.fallbackUsed, false);
  assert.ok(stylePlan.steps.some((s) => s.id === "lint-design"));
  assert.ok(stylePlan.steps.some((s) => s.args.includes("test/unit-design-lint.test.cjs")));

  // 3. Core changes route to typecheck, targeted core tests, and coreBundleChanged
  const corePlan = planVerification({
    changedFiles: ["src/core/schedule.js", "src/core/license.js", "src/core/game.js", "src/core/ical.js", "src/core/ai-planner.js", "src/core/ios-state.js"],
    mode: "fast",
  });
  assert.equal(corePlan.flags.coreBundleChanged, true);
  assert.ok(corePlan.steps.some((s) => s.id === "typecheck"));
  for (const expected of [
    "test/unit-core.test.cjs",
    "test/unit-license.test.cjs",
    "test/unit-game.test.cjs",
    "test/unit-ical.test.cjs",
    "test/unit-ai-planner.test.cjs",
    "test/unit-ios-state.test.cjs",
  ]) {
    assert.ok(corePlan.steps.some((s) => s.args.includes(expected)), `missing ${expected}`);
  }

  // 4. Protocol changes trigger contractGuardRequired, coreBundleChanged, and golden test
  const protocolPlan = planVerification({
    changedFiles: ["src/protocol/plugin-api.js"],
    mode: "fast",
  });
  assert.equal(protocolPlan.flags.contractGuardRequired, true);
  assert.equal(protocolPlan.flags.coreBundleChanged, true);
  assert.ok(protocolPlan.steps.some((s) => s.id === "typecheck"));
  assert.ok(protocolPlan.steps.some((s) => s.args.includes("test/unit-protocol-golden.test.cjs")));

  // 5. Pro activation serverless handlers route to eslint and pro-activation unit test
  const proPlan = planVerification({
    changedFiles: ["services/pro-activation/service.mjs"],
    mode: "fast",
  });
  assert.ok(proPlan.steps.some((s) => s.id === "lint-eslint"));
  assert.ok(proPlan.steps.some((s) => s.args.includes("test/unit-pro-activation.test.cjs")));

  // 5b. bench-spiral-render.mjs routes to eslint, ui-interaction-fuzz unit test, and bench-render
  const benchPlan = planVerification({
    changedFiles: ["scripts/bench-spiral-render.mjs"],
    mode: "fast",
  });
  assert.ok(benchPlan.steps.some((s) => s.id === "lint-eslint"));
  assert.ok(benchPlan.steps.some((s) => s.args.includes("test/unit-ui-interaction-fuzz.test.cjs")));
  assert.ok(benchPlan.steps.some((s) => s.id === "bench-render" && s.args.includes("--runs=3") && s.args.includes("--warmup=1")));

  // 5c. 2.5D/spiral core & UI files route to unit-ui-interaction-fuzz in fast mode; --bench forces bench-render
  for (const target of [
    "src/core/projection-25d.js",
    "src/core/spiral-25d.js",
    "src/core/spiral-2d.js",
    "src/core/spiral-scene.js",
    "src/core/spiral-math.js",
    "src/core/overview-3d.js",
    "src/core/overview-range-hysteresis.js",
    "src/core/cycle-25d.js",
    "src/core/cycle-dual-track.js",
    "src/ui/camera-25d.js",
    "src/ui/overview/dial-3d.js",
    "src/ui/overview/dial-3d-render.js",
    "src/ui/overview/dial-3d-help.js",
    "src/ui/spiral/slot-menus.js",
  ]) {
    const p25 = planVerification({ changedFiles: [target], mode: "fast" });
    assert.ok(
      p25.steps.some((s) => s.args.includes("test/unit-ui-interaction-fuzz.test.cjs")),
      `expected ${target} to route to test/unit-ui-interaction-fuzz.test.cjs`,
    );
    assert.ok(!p25.steps.some((s) => s.id === "bench-render"), `${target} should not force bench-render without --bench`);
  }

  // 5c-bis. PR #26 overview/cycle/dial-3d/stream/theme-tokens/entry-core/i18n-overview precise fast routes
  {
    const cycDual = planVerification({ changedFiles: ["src/core/cycle-dual-track.js"], mode: "fast" });
    assert.equal(cycDual.flags.coreBundleChanged, true);
    assert.equal(cycDual.flags.fallbackUsed, false);
    for (const expected of ["test/unit-overview.test.cjs", "test/unit-25d-ui.test.cjs", "test/unit-ui-interaction-fuzz.test.cjs"]) {
      assert.ok(cycDual.steps.some((s) => s.args.includes(expected)), `cycle-dual-track missing ${expected}`);
    }

    for (const target of ["src/core/overview-search-query.js", "src/core/overview-search-distribution.js"]) {
      const sp = planVerification({ changedFiles: [target], mode: "fast" });
      assert.ok(sp.steps.some((s) => s.args.includes("test/unit-overview.test.cjs")), `${target} missing unit-overview`);
      assert.ok(sp.steps.some((s) => s.args.includes("test/unit-25d-ui.test.cjs")), `${target} missing unit-25d-ui`);
    }

    for (const target of ["src/ui/overview/dial-3d.js", "src/ui/overview/dial-3d-render.js", "src/ui/overview/dial-3d-help.js"]) {
      const dp = planVerification({ changedFiles: [target], mode: "fast" });
      assert.equal(dp.flags.uiChanged, true);
      for (const expected of ["test/unit-overview.test.cjs", "test/unit-25d-ui.test.cjs", "test/unit-ui-interaction-fuzz.test.cjs"]) {
        assert.ok(dp.steps.some((s) => s.args.includes(expected)), `${target} missing ${expected}`);
      }
    }

    for (const target of ["src/ui/overview/stream.js", "src/ui/overview/stream-render.js"]) {
      const st = planVerification({ changedFiles: [target], mode: "fast" });
      assert.ok(st.steps.some((s) => s.args.includes("test/unit-25d-ui.test.cjs")), `${target} missing unit-25d-ui`);
    }

    const themePlan = planVerification({ changedFiles: ["src/ui/theme-tokens.js"], mode: "fast" });
    assert.equal(themePlan.flags.fallbackUsed, false);
    assert.equal(themePlan.flags.uiChanged, true);
    assert.ok(themePlan.steps.some((s) => s.id === "lint"));
    assert.ok(themePlan.steps.some((s) => s.id === "typecheck"));
    for (const expected of [
      "test/unit-25d-ui.test.cjs",
      "test/unit-design-lint.test.cjs",
      "test/unit-lint.test.cjs",
      "test/unit-property-invariants.test.cjs",
    ]) {
      assert.ok(themePlan.steps.some((s) => s.args.includes(expected)), `theme-tokens missing ${expected}`);
    }

    const entryCorePlan = planVerification({ changedFiles: ["src/entry-core.js"], mode: "fast" });
    assert.equal(entryCorePlan.flags.coreBundleChanged, true);
    assert.ok(entryCorePlan.steps.some((s) => s.args.includes("test/unit-overview.test.cjs")));

    const i18nOvPlan = planVerification({ changedFiles: ["src/i18n/overview.js"], mode: "fast" });
    assert.ok(i18nOvPlan.steps.some((s) => s.id === "lint-arch"));
    assert.ok(i18nOvPlan.steps.some((s) => s.args.includes("test/unit-overview.test.cjs")));
  }
  const fastBenchFlag = planVerification({ changedFiles: ["src/core/schedule.js"], mode: "fast", runBench: true });
  assert.ok(fastBenchFlag.steps.some((s) => s.id === "bench-render"));
  const fastBenchSkipped = planVerification({ changedFiles: ["src/core/schedule.js"], mode: "fast", runBench: true, skipBench: true });
  assert.ok(!fastBenchSkipped.steps.some((s) => s.id === "bench-render"), "--skip-bench must win over --bench in fast mode");

  const hostPlan = planVerification({ changedFiles: ["src/host/calendar-ical.js"], mode: "fast" });
  assert.ok(hostPlan.steps.some((s) => s.args.includes("test/unit-ical.test.cjs")));
  assert.ok(hostPlan.steps.some((s) => s.args.includes("test/calendar-ical.test.cjs")));

  // 5d. bundleSuites stays single-sourced from scripts/run-tests.mjs
  const { bundleSuites } = await import(pathToFileURL(path.join(ROOT_DIR, "scripts", "run-tests.mjs")).href);
  assert.ok(Array.isArray(bundleSuites) && bundleSuites.length >= 9);
  for (const suite of bundleSuites) {
    const bp = planVerification({ changedFiles: [`test/${suite}`], mode: "fast", hasMainBundle: true });
    assert.ok(
      bp.steps.some((s) => s.args.includes(`test/${suite}`) && s.args.includes("main.js")),
      `expected bundleSuite ${suite} to run with main.js`,
    );
  }
  const runTestsPlan = planVerification({ changedFiles: ["scripts/run-tests.mjs"], mode: "fast" });
  assert.ok(runTestsPlan.steps.some((s) => s.id === "lint-arch"));
  assert.ok(runTestsPlan.steps.some((s) => s.args.includes("test/unit-verify-loop.test.cjs")));
  const checkPublicPlan = planVerification({ changedFiles: ["scripts/check-public.mjs"], mode: "fast" });
  assert.ok(checkPublicPlan.steps.some((s) => s.args.includes("test/unit-verify-loop.test.cjs")));

  // 6. Layer C fallback for unmapped src/ files
  const fallbackPlan = planVerification({
    changedFiles: ["src/plugin/unmapped-helper.js"],
    mode: "fast",
    hasOxlint: true,
  });
  assert.equal(fallbackPlan.flags.fallbackUsed, true);
  assert.deepEqual(fallbackPlan.unmappedSrcFiles, ["src/plugin/unmapped-helper.js"]);
  const fallbackIds = fallbackPlan.steps.map((s) => s.id);
  assert.ok(fallbackIds.includes("lint-fast"));
  assert.ok(fallbackIds.includes("lint"));
  assert.ok(fallbackIds.includes("typecheck"));
  assert.ok(fallbackPlan.steps.some((s) => s.args.includes("test/unit-architecture.test.cjs")));
  assert.ok(fallbackPlan.steps.some((s) => s.args.includes("test/unit-lint.test.cjs")));

  // 7. Full mode excludes duplicate lint:design and gracefully SKIPs build-local when entry-local is absent
  const fullNoLocal = planVerification({
    changedFiles: ["src/styles/base/tokens.css"],
    mode: "full",
    hasEntryLocal: false,
    hasStaged: true,
  });
  const fullIds = fullNoLocal.steps.map((s) => s.id);
  assert.ok(!fullIds.includes("lint-design"), "full mode must not duplicate lint:design");
  for (const required of [
    "lint",
    "typecheck",
    "build",
    "build-local",
    "build-core",
    "check-release",
    "check-public",
    "test",
    "bench-render",
    "git-diff-check",
    "git-diff-cached-check",
  ]) {
    assert.ok(fullIds.includes(required), `missing ${required}`);
  }
  assert.ok(fullIds.indexOf("test") < fullIds.indexOf("bench-render"), "bench-render must run after test");
  const fullSkipBench = planVerification({
    changedFiles: ["src/styles/base/tokens.css"],
    mode: "full",
    skipBench: true,
  });
  assert.ok(!fullSkipBench.steps.some((s) => s.id === "bench-render"), "--skip-bench must skip bench-render in full mode");
  const fullJsDead = planVerification({
    changedFiles: ["src/core/schedule.js"],
    mode: "full",
  });
  assert.equal(fullJsDead.steps.find((s) => s.id === "dead-exports")?.cmd, "node");
  const fullDocDead = planVerification({
    changedFiles: ["README.md"],
    mode: "full",
  });
  assert.ok(fullDocDead.steps.find((s) => s.id === "dead-exports")?.skipReason);
  const fullSkipDead = planVerification({
    changedFiles: ["src/core/schedule.js"],
    mode: "full",
    skipDead: true,
  });
  assert.ok(!fullSkipDead.steps.some((s) => s.id === "dead-exports"));
  const testChangePlan = planVerification({
    changedFiles: ["test/unit-core.test.cjs"],
    mode: "fast",
  });
  assert.ok(testChangePlan.steps.some((s) => s.id === "lint-arch"), "test changes must trigger lint-arch registry check");
  const buildLocalSkip = fullNoLocal.steps.find((s) => s.id === "build-local");
  assert.ok(buildLocalSkip?.skipReason?.includes("src/entry-local.js not present"));

  // 8. readArtifactSummary reports existing and missing files safely
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-verify-summary-"));
  try {
    fs.writeFileSync(path.join(tmpDir, "main.js"), "console.log(1);\n", "utf8");
    const summary = readArtifactSummary(tmpDir);
    assert.equal(summary.find((a) => a.file === "main.js").exists, true);
    assert.equal(summary.find((a) => a.file === "styles.css").exists, false);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // 9. Mixed commit Layer C fallback & dirtyOnDefaultBranch
  const mixedFallback = planVerification({
    changedFiles: ["src/core/schedule.js", "src/plugin/unmapped-helper.js"],
    mode: "fast",
    branch: "chore/harden-verify-loop-v2",
    hasWorktreeChanges: true,
  });
  assert.equal(mixedFallback.flags.dirtyOnDefaultBranch, false);
  assert.equal(mixedFallback.flags.fallbackUsed, true);
  assert.deepEqual(mixedFallback.unmappedSrcFiles, ["src/plugin/unmapped-helper.js"]);
  assert.ok(mixedFallback.steps.some((s) => s.id === "lint"));

  const dirtyMain = planVerification({
    changedFiles: ["src/core/schedule.js"],
    mode: "fast",
    branch: "main",
    hasWorktreeChanges: true,
  });
  assert.equal(dirtyMain.flags.dirtyOnDefaultBranch, true);

  // 10. bundleTests auto-insert build before bundle-* when src/ changed or main.js is missing
  const bundleWithSrc = planVerification({
    changedFiles: ["src/core/schedule.js", "test/pomodoro.test.cjs"],
    mode: "fast",
    hasMainBundle: true,
  });
  const bwIds = bundleWithSrc.steps.map((s) => s.id);
  assert.ok(bwIds.includes("build"), `expected build step: ${bwIds.join(",")}`);
  assert.ok(bwIds.indexOf("build") < bwIds.indexOf("bundle-pomodoro"));

  const bundleMissingMain = planVerification({
    changedFiles: ["test/pomodoro.test.cjs"],
    mode: "fast",
    hasMainBundle: false,
  });
  const bmIds = bundleMissingMain.steps.map((s) => s.id);
  assert.ok(bmIds.includes("build"), `expected build step when main.js missing: ${bmIds.join(",")}`);
  assert.ok(bmIds.indexOf("build") < bmIds.indexOf("bundle-pomodoro"));

  const bundleCleanOnly = planVerification({
    changedFiles: ["test/pomodoro.test.cjs"],
    mode: "fast",
    hasMainBundle: true,
  });
  assert.ok(!bundleCleanOnly.steps.some((s) => s.id === "build"));

  // 11. extractTopErrors strips ANSI and filters npm wrapper noise
  const esc = String.fromCharCode(27);
  const errors = extractTopErrors([
    "npm error code 1",
    "npm error Lifecycle script `test` failed",
    "ELIFECYCLE Command failed with exit code 1.",
    `${esc}[31m✖${esc}[0m failing test bar`,
    "src/core/a.js:8:2: error: unexpected token",
  ].join("\n"));
  assert.equal(errors.length, 2);
  assert.ok(errors[0].includes("failing test bar"));
  assert.ok(!errors[0].includes(esc));
  assert.ok(errors[1].includes("src/core/a.js:8:2: error: unexpected token"));

  // 12. pruneOldVerifyDirs keeps only the newest directories
  const pruneRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ns-prune-test-"));
  try {
    for (let i = 0; i < 5; i += 1) {
      const dir = path.join(pruneRoot, `nautilus-spiral-verify-run-${i}`);
      fs.mkdirSync(dir);
      const t = 1_700_000_000 + i * 10;
      fs.utimesSync(dir, t, t);
    }
    const removed = pruneOldVerifyDirs(pruneRoot, 2);
    assert.equal(removed, 3);
    assert.deepEqual(
      fs.readdirSync(pruneRoot).sort(),
      ["nautilus-spiral-verify-run-3", "nautilus-spiral-verify-run-4"],
    );
  } finally {
    fs.rmSync(pruneRoot, { recursive: true, force: true });
  }

  // 13. collectGitChanges unions branch diff and dirty worktree on feature branches
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), "ns-git-union-"));
  try {
    const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const git = (...args) => {
      const res = spawnSync("git", args, { cwd: repo, env: gitEnv, encoding: "utf8", windowsHide: true });
      assert.equal(res.status, 0, `git ${args.join(" ")} failed: ${res.stderr || res.stdout}`);
    };
    git("init", "-b", "main");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(repo, "README.md"), "base\n", "utf8");
    git("add", "README.md");
    git("commit", "-m", "base");

    git("checkout", "-b", "feat/x");
    fs.mkdirSync(path.join(repo, "src", "core"), { recursive: true });
    fs.writeFileSync(path.join(repo, "src", "core", "a.js"), "export const a = 1;\n", "utf8");
    git("add", "src/core/a.js");
    git("commit", "-m", "add a");

    fs.writeFileSync(path.join(repo, "README.md"), "dirty\n", "utf8");

    const unionInfo = collectGitChanges(repo, null);
    assert.equal(unionInfo.diffBase, "main...HEAD+worktree");
    assert.equal(unionInfo.hasWorktreeChanges, true);
    assert.deepEqual(unionInfo.changedFiles, ["README.md", "src/core/a.js"]);

    const wtInfo = collectGitChanges(repo, null, { worktreeOnly: true });
    assert.equal(wtInfo.diffBase, "HEAD+worktree");
    assert.deepEqual(wtInfo.changedFiles, ["README.md"]);

    assert.throws(
      () => collectGitChanges(repo, "nonexistent-ref"),
      /git diff nonexistent-ref\.\.\.HEAD failed/,
    );

    git("checkout", "--", "README.md");
    git("checkout", "main");
    const cleanDefault = collectGitChanges(repo, null);
    assert.equal(cleanDefault.diffBase, "HEAD");
    assert.deepEqual(cleanDefault.changedFiles, []);
  } finally {
    fs.rmSync(repo, { recursive: true, force: true });
  }

  // 14. readArtifactBudget reports healthy state and triggers warnings per artifact
  const budgetDir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-budget-test-"));
  try {
    fs.mkdirSync(path.join(budgetDir, ".build", "core"), { recursive: true });
    const mainMax = Math.floor(3.0 * 1024 * 1024);
    const cssMax = 256 * 1024;
    const coreMax = Math.floor(1.2 * 1024 * 1024);

    fs.writeFileSync(path.join(budgetDir, "main.js"), Buffer.alloc(mainMax - 512 * 1024));
    fs.writeFileSync(path.join(budgetDir, "styles.css"), Buffer.alloc(cssMax - 96 * 1024));
    fs.writeFileSync(path.join(budgetDir, ".build", "core", "nautilus-core.js"), Buffer.alloc(coreMax - 256 * 1024));
    assert.equal(readArtifactBudget(budgetDir).hasBudgetWarning, false);

    fs.writeFileSync(path.join(budgetDir, "main.js"), Buffer.alloc(mainMax - 100 * 1024));
    const mainWarn = readArtifactBudget(budgetDir);
    assert.equal(mainWarn.hasBudgetWarning, true);
    assert.equal(mainWarn.artifacts.find((a) => a.file === "main.js").warn, true);

    fs.writeFileSync(path.join(budgetDir, "main.js"), Buffer.alloc(mainMax - 512 * 1024));
    fs.writeFileSync(path.join(budgetDir, "styles.css"), Buffer.alloc(cssMax - 16 * 1024));
    const cssWarn = readArtifactBudget(budgetDir);
    assert.equal(cssWarn.hasBudgetWarning, true);
    assert.equal(cssWarn.artifacts.find((a) => a.file === "styles.css").warn, true);

    fs.writeFileSync(path.join(budgetDir, "styles.css"), Buffer.alloc(cssMax - 96 * 1024));
    fs.writeFileSync(path.join(budgetDir, ".build", "core", "nautilus-core.js"), Buffer.alloc(coreMax - 64 * 1024));
    const coreWarn = readArtifactBudget(budgetDir);
    assert.equal(coreWarn.hasBudgetWarning, true);
    assert.equal(coreWarn.artifacts.find((a) => a.file === ".build/core/nautilus-core.js").warn, true);
  } finally {
    fs.rmSync(budgetDir, { recursive: true, force: true });
  }

  // 15. CI verify job npm commands stay covered by verify-loop full mode
  const ci = fs.readFileSync(path.join(ROOT_DIR, ".github", "workflows", "ci.yml"), "utf8").replace(/\r\n/g, "\n");
  const verifySection = ci.split(/\n  verify:\n/)[1]?.split(/\n  [a-z0-9_-]+:\n/)[0] || "";
  assert.ok(verifySection.length > 0, "missing verify job in .github/workflows/ci.yml");
  const ciCommands = [...verifySection.matchAll(/run:\s*(npm (?:run [\w:-]+|test))\b/g)].map((m) => m[1]);
  assert.ok(ciCommands.length >= 5, `unexpected CI npm commands: ${ciCommands.join(", ")}`);

  const ciParityPlan = planVerification({ changedFiles: ["README.md"], mode: "full", hasEntryLocal: false });
  const planNpmCommands = new Set(
    ciParityPlan.steps
      .filter((s) => s.cmd === "npm" || s.cmd === "npm.cmd")
      .map((s) => `npm ${s.args.join(" ")}`),
  );
  for (const cmd of ciCommands) {
    assert.ok(planNpmCommands.has(cmd), `verify-loop full mode missing CI command: ${cmd}`);
  }

  // 16. Targeted core/plugin routing for deck-projects, overview, cycle-25d, review, cache-sig
  const deckPlan = planVerification({
    changedFiles: ["src/core/deck-projects.js", "src/core/overview.js", "src/core/cycle-25d.js", "src/core/review-day-fact.js", "src/core/cache-sig.js"],
    mode: "fast",
  });
  assert.ok(deckPlan.steps.some((s) => s.id === "lint"));
  for (const expected of [
    "test/unit-deck-projects.test.cjs",
    "test/unit-overview.test.cjs",
    "test/unit-review-cache.test.cjs",
    "test/unit-review-maturity.test.cjs",
  ]) {
    assert.ok(deckPlan.steps.some((s) => s.args.includes(expected)), `missing ${expected}`);
  }

  const ovSvcPlan = planVerification({ changedFiles: ["src/plugin/overview-service.js"], mode: "fast" });
  assert.equal(ovSvcPlan.flags.fallbackUsed, false);
  assert.ok(ovSvcPlan.steps.some((s) => s.id === "lint"));
  assert.ok(ovSvcPlan.steps.some((s) => s.id === "typecheck"));
  for (const expected of ["test/unit-overview.test.cjs", "test/unit-review-cache.test.cjs", "test/unit-deck-projects.test.cjs"]) {
    assert.ok(ovSvcPlan.steps.some((s) => s.args.includes(expected)), `missing ${expected}`);
  }

  const revRunPlan = planVerification({ changedFiles: ["src/plugin/review-runner.js"], mode: "fast" });
  assert.equal(revRunPlan.flags.fallbackUsed, false);
  assert.ok(revRunPlan.steps.some((s) => s.id === "lint"));
  assert.ok(revRunPlan.steps.some((s) => s.id === "typecheck"));
  for (const expected of ["test/unit-review-cache.test.cjs", "test/unit-review-maturity.test.cjs", "test/unit-deck-projects.test.cjs"]) {
    assert.ok(revRunPlan.steps.some((s) => s.args.includes(expected)), `missing ${expected}`);
  }

  // 17. extractTopErrors filters empty failing-tests header and promotes test-at lines (including spaces)
  const nodeTestErrors = extractTopErrors([
    "✖ failing tests:",
    "test at test/unit-deck-projects.test.cjs:570:3",
    "test at /Users/with space/nautilus-spiral/test/sample.test.cjs:12:3",
    "AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal",
  ].join("\n"));
  assert.equal(nodeTestErrors.some((e) => /^✖ failing tests:?$/i.test(e)), false);
  assert.ok(nodeTestErrors.some((e) => e.includes("test at test/unit-deck-projects.test.cjs:570:3")));
  assert.ok(nodeTestErrors.some((e) => e.includes("test at /Users/with space/nautilus-spiral/test/sample.test.cjs:12:3")));
  assert.ok(nodeTestErrors.some((e) => e.includes("AssertionError")));

  // 18. parseRenderBenchMetrics extracts t120-cam-25d-mesh, worstCold, and allPassed
  const benchOk = parseRenderBenchMetrics([
    "=== Nautilus Spiral Render Benchmark (runs=3, warmup=1, budget=16.67ms/frame) ===",
    "t30-cold-2d-scene            cold              1.529    1.719    0.281        28  COLD",
    "t120-cold-25d-scene          cold              8.010    9.445    0.904      1638  COLD",
    "t120-cam-25d-mesh            camera-only       4.620    5.907    0.737      1638  OK",
    "[PASS] 5. 防空算/等价校验 (Equivalence): ok",
  ].join("\n"));
  assert.deepEqual(benchOk, {
    t120Cam25dMesh: { medianMs: 4.62, p95Ms: 5.907, budget: "OK" },
    worstCold: { id: "t120-cold-25d-scene", p95Ms: 9.445 },
    allPassed: true,
  });
  const benchFail = parseRenderBenchMetrics([
    "t120-cold-25d-scene          cold              8.010    12.340   0.904      1638  COLD",
    "t120-cam-25d-mesh            camera-only       14.200   19.500   1.200      1638  OVER",
    "[FAIL] 5. 防空算/等价校验 (Equivalence): bad",
  ].join("\n"));
  assert.equal(benchFail.allPassed, false);
  assert.equal(benchFail.t120Cam25dMesh.budget, "OVER");
  assert.equal(benchFail.worstCold.p95Ms, 12.34);
  assert.equal(parseRenderBenchMetrics("unrelated output"), null);

  // 19. check-staged-files blocks >1024KB staged blobs (including CJK renames) while allowlisting main.js
  const { validateStagedFiles } = await import(pathToFileURL(path.join(ROOT_DIR, "scripts", "check-staged-files.mjs")).href);
  const { evaluateKnipRatchet } = await import(pathToFileURL(path.join(ROOT_DIR, "scripts", "check-dead-ratchet.mjs")).href);
  const stagedRepo = fs.mkdtempSync(path.join(os.tmpdir(), "ns-staged-size-"));
  try {
    const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    const git = (...args) => {
      const r = spawnSync("git", args, { cwd: stagedRepo, env: gitEnv, encoding: "utf8", windowsHide: true });
      assert.equal(r.status, 0, r.stderr || r.stdout);
    };
    git("init", "-q");
    git("config", "user.email", "test@example.com");
    git("config", "user.name", "Test");
    fs.writeFileSync(path.join(stagedRepo, "seed.txt"), "seed\n", "utf8");
    git("add", "seed.txt");
    git("commit", "-qm", "seed");

    fs.writeFileSync(path.join(stagedRepo, "大截图.png"), Buffer.alloc(1100 * 1024));
    fs.writeFileSync(path.join(stagedRepo, "main.js"), Buffer.alloc(1200 * 1024));
    git("add", "大截图.png", "main.js");
    fs.writeFileSync(path.join(stagedRepo, "大截图.png"), "small");

    const blocked = validateStagedFiles({ root: stagedRepo, allowLarge: false });
    assert.equal(blocked.ok, false);
    assert.ok(blocked.errors.some((e) => e.includes("大截图.png")));
    assert.ok(!blocked.errors.some((e) => e.includes("main.js")));

    const bypassed = validateStagedFiles({ root: stagedRepo, allowLarge: true });
    assert.equal(bypassed.ok, true);
    assert.ok(bypassed.warnings.length >= 1);
  } finally {
    fs.rmSync(stagedRepo, { recursive: true, force: true });
  }

  // 20. knip ratchet handles v6 per-issue files and catches newly added dead exports
  const ratchetSame = evaluateKnipRatchet(
    { issues: [{ file: "src/old.js", files: [{ name: "src/old.js" }], exports: [{ name: "legacyFn", line: 1 }] }] },
    ["src/old.js::file::*", "src/old.js::exports::legacyFn"],
  );
  assert.equal(ratchetSame.ok, true);
  const ratchetFail = evaluateKnipRatchet(
    { issues: [{ file: "src/new.js", exports: [{ name: "deadFn", line: 5 }] }] },
    ["src/old.js::file::*"],
  );
  assert.equal(ratchetFail.ok, false);
  assert.deepEqual(ratchetFail.added.map((e) => e.name), ["deadFn"]);

  // 21. check-public.mjs scans .build/core/nautilus-core.js when present and ignores when absent
  const checkPublicScript = path.join(ROOT_DIR, "scripts", "check-public.mjs");
  const pubDir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-check-public-"));
  try {
    fs.writeFileSync(path.join(pubDir, "main.js"), "export const ok = 1;\n", "utf8");
    fs.writeFileSync(path.join(pubDir, "styles.css"), ".ok { color: inherit; }\n", "utf8");
    const noCore = spawnSync(process.execPath, [checkPublicScript], { cwd: pubDir, encoding: "utf8", windowsHide: true });
    assert.equal(noCore.status, 0, noCore.stderr || noCore.stdout);
    assert.ok(!noCore.stdout.includes("nautilus-core.js"));

    fs.mkdirSync(path.join(pubDir, ".build", "core"), { recursive: true });
    fs.writeFileSync(path.join(pubDir, ".build", "core", "nautilus-core.js"), "export const ok = 1;\n", "utf8");
    const cleanCore = spawnSync(process.execPath, [checkPublicScript], { cwd: pubDir, encoding: "utf8", windowsHide: true });
    assert.equal(cleanCore.status, 0, cleanCore.stderr || cleanCore.stdout);
    assert.ok(cleanCore.stdout.includes(".build/core/nautilus-core.js"));

    fs.writeFileSync(path.join(pubDir, ".build", "core", "nautilus-core.js"), "// @local marker leak\n", "utf8");
    const leakCore = spawnSync(process.execPath, [checkPublicScript], { cwd: pubDir, encoding: "utf8", windowsHide: true });
    assert.equal(leakCore.status, 1, "check-public must fail on @local leak in nautilus-core.js");
    assert.ok((leakCore.stderr || "").includes(".build/core/nautilus-core.js"));
  } finally {
    fs.rmSync(pubDir, { recursive: true, force: true });
  }

  // 22. Precise fast-mode routes for settings, modals, dom-helpers, welcome-guide/update-check, client-bridge/todo-index, pro-activation
  {
    const settingsPlan = planVerification({
      changedFiles: ["src/ui/settings/pro-section.js"],
      mode: "fast",
    });
    assert.equal(settingsPlan.flags.fallbackUsed, false);
    assert.equal(settingsPlan.flags.uiChanged, true);
    const sIds = settingsPlan.steps.map((s) => s.id);
    assert.ok(sIds.includes("lint"));
    assert.ok(sIds.includes("typecheck"));
    assert.ok(settingsPlan.steps.some((s) => s.args.includes("test/unit-design-lint.test.cjs")));
    assert.ok(sIds.includes("build"));
    assert.ok(sIds.indexOf("build") < sIds.indexOf("bundle-welcome-guide"));

    for (const target of ["src/ui/modals/modal-form.js", "src/ui/dom-helpers.js"]) {
      const mp = planVerification({ changedFiles: [target], mode: "fast" });
      assert.equal(mp.flags.fallbackUsed, false, `${target} should not hit fallback`);
      assert.equal(mp.flags.uiChanged, true, `${target} should set uiChanged`);
      assert.ok(mp.steps.some((s) => s.args.includes("test/unit-architecture.test.cjs")), `${target} missing unit-architecture`);
      assert.ok(mp.steps.some((s) => s.args.includes("test/unit-design-lint.test.cjs")), `${target} missing unit-design-lint`);
    }

    for (const target of ["src/core/welcome-guide.js", "src/core/update-check.js"]) {
      const wp = planVerification({ changedFiles: [target], mode: "fast" });
      const wIds = wp.steps.map((s) => s.id);
      assert.ok(wIds.includes("build"), `${target} missing build`);
      assert.ok(wIds.indexOf("build") < wIds.indexOf("bundle-welcome-guide"), `${target} build must precede bundle-welcome-guide`);
    }

    for (const target of ["src/plugin/client-bridge.js", "src/plugin/todo-index.js"]) {
      const cp = planVerification({ changedFiles: [target], mode: "fast" });
      assert.equal(cp.flags.fallbackUsed, false, `${target} should not hit fallback`);
      assert.equal(cp.flags.contractGuardRequired, true, `${target} should set contractGuardRequired`);
      assert.ok(cp.steps.some((s) => s.args.includes("test/unit-protocol-golden.test.cjs")), `${target} missing unit-protocol-golden`);
      assert.ok(cp.steps.some((s) => s.args.includes("test/unit-architecture.test.cjs")), `${target} missing unit-architecture`);
    }

    const hostProPlan = planVerification({ changedFiles: ["src/host/pro-activation.js"], mode: "fast" });
    assert.ok(hostProPlan.steps.some((s) => s.args.includes("test/unit-license.test.cjs")));
    assert.ok(hostProPlan.steps.some((s) => s.args.includes("test/unit-pro-activation.test.cjs")));
  }

  console.log("PASS unit-verify-loop");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
