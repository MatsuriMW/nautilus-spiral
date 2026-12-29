import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
const testDir = path.join(ROOT, "test");

const unitTests = [
  "unit-core.test.cjs",
  "unit-architecture.test.cjs",
  "unit-game.test.cjs",
  "unit-timing.test.cjs",
  "unit-overview.test.cjs",
  "unit-25d-ui.test.cjs",
  "unit-ai-planner.test.cjs",
  "unit-license.test.cjs",
  "unit-pro-activation.test.cjs",
  "unit-lint.test.cjs",
  "unit-design-lint.test.cjs",
  "unit-protocol-golden.test.cjs",
  "unit-ical.test.cjs",
  "calendar-ical.test.cjs",
  "unit-secret-store.test.cjs",
  "unit-submenu-aim.test.cjs",
  "unit-export.test.cjs",
  "unit-focus-now.test.cjs",
  "unit-review-maturity.test.cjs",
  "unit-review-cache.test.cjs",
  "unit-chart-export.test.cjs",
  "unit-deck-projects.test.cjs",
  "unit-ios-state.test.cjs",
  "unit-tidy.test.cjs",
  "unit-property-invariants.test.cjs",
  "unit-ui-interaction-fuzz.test.cjs",
  "unit-verify-loop.test.cjs",
];

export const bundleSuites = [
  "agents.test.cjs",
  "deck-linkage.test.cjs",
  "e2e-user-bugs.test.cjs",
  "enhanced.test.cjs",
  "pomodoro.test.cjs",
  "priority.test.cjs",
  "secrets.test.cjs",
  "review.test.cjs",
  "welcome-guide.test.cjs",
];

const PUBLIC_ONLY_SUITES = new Set(["pomodoro.test.cjs", "priority.test.cjs", "welcome-guide.test.cjs"]);

function cleanGitEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_")) delete env[key];
  }
  return env;
}

function runTest(file, args = []) {
  const abs = path.join(testDir, file);
  execFileSync(process.execPath, [abs, ...args], { stdio: "inherit", cwd: ROOT, env: cleanGitEnv(), windowsHide: true });
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
const isCli = Boolean(process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url)));

if (isCli) {
  console.log("=== Module Unit Tests (src/) ===");
  for (const file of unitTests) {
    runTest(file);
  }

  const targets = ["main.js"];
  if (fs.existsSync(path.join(ROOT, ".build/local/main.js"))) {
    targets.push(".build/local/main.js");
  }

  let bundleRuns = 0;
  for (const target of targets) {
    console.log(`\n=== Bundle Regression Suite (${target}) ===`);
    for (const file of bundleSuites) {
      if (target !== "main.js" && PUBLIC_ONLY_SUITES.has(file)) continue;
      runTest(file, [target]);
      bundleRuns++;
    }
  }

  console.log(`\nALL PASSED: ${unitTests.length} module unit suites + ${bundleRuns} bundle runs across ${targets.length} build target(s).`);
}
