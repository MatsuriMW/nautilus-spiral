const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { ROOT_DIR } = require("./helpers.cjs");

(async () => {
  const modPath = path.join(ROOT_DIR, "scripts", "verify-loop.mjs");
  const {
    normalizeRelPath,
    parseStatusPorcelain,
    planVerification,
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
    "git-diff-check",
    "git-diff-cached-check",
  ]) {
    assert.ok(fullIds.includes(required), `missing ${required}`);
  }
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

  console.log("PASS unit-verify-loop");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
