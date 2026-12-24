#!/usr/bin/env node
// Diff-routed verification runner for nautilus-spiral.
// Shared by developers and Antigravity's repository-level verify skill.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const BUNDLE_SUITES = new Set([
  "agents.test.cjs",
  "deck-linkage.test.cjs",
  "e2e-user-bugs.test.cjs",
  "enhanced.test.cjs",
  "pomodoro.test.cjs",
  "priority.test.cjs",
  "secrets.test.cjs",
  "review.test.cjs",
  "welcome-guide.test.cjs",
]);

export function normalizeRelPath(filePath) {
  return String(filePath || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/\/+/g, "/")
    .trim();
}

export function parseStatusPorcelain(stdout) {
  const lines = String(stdout || "").split(/\r?\n/);
  const changed = [];
  const untracked = [];
  let hasStaged = false;

  for (const rawLine of lines) {
    if (rawLine.length < 4) continue;
    const x = rawLine[0];
    const y = rawLine[1];
    let filePart = rawLine.slice(3);
    const arrowIdx = filePart.indexOf(" -> ");
    if (arrowIdx !== -1) {
      filePart = filePart.slice(arrowIdx + 4);
    }
    const rel = normalizeRelPath(filePart);
    if (!rel) continue;
    changed.push(rel);
    if (x !== " " && x !== "?") hasStaged = true;
    if (x === "?" && y === "?") untracked.push(rel);
  }

  return {
    hasChanges: changed.length > 0,
    hasStaged,
    changed: [...new Set(changed)].sort(),
    untracked: [...new Set(untracked)].sort(),
  };
}

export function readArtifactSummary(root = DEFAULT_ROOT) {
  const files = ["main.js", "styles.css", ".build/core/nautilus-core.js"];
  return files.map((file) => {
    const abs = path.join(root, ...file.split("/"));
    if (!fs.existsSync(abs)) {
      return { file, exists: false, bytes: 0 };
    }
    return { file, exists: true, bytes: fs.statSync(abs).size };
  });
}

function makeStep(id, label, cmd, args, { skipReason = null, stripGitEnv = false } = {}) {
  return { id, label, cmd, args, skipReason, stripGitEnv };
}

export function planVerification({
  changedFiles = [],
  mode = "fast",
  hasStaged = false,
  hasOxlint = false,
  hasEntryLocal = false,
} = {}) {
  const normalizedFiles = [...new Set(changedFiles.map(normalizeRelPath).filter(Boolean))].sort();
  const unitTests = new Set();
  const bundleTests = new Set();
  const flags = {
    uiChanged: false,
    coreBundleChanged: false,
    contractGuardRequired: false,
    fallbackUsed: false,
  };

  let needsLint = false;
  let needsEslint = false;
  let needsArch = false;
  let needsDesign = false;
  let needsTypecheck = false;
  let needsCheckPublic = false;
  let needsOxlint = false;
  const matchedSrcFiles = new Set();

  for (const file of normalizedFiles) {
    if (file.startsWith("src/styles/")) {
      needsDesign = true;
      unitTests.add("test/unit-design-lint.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/core/")) {
      needsTypecheck = true;
      unitTests.add("test/unit-core.test.cjs");
      unitTests.add("test/unit-timing.test.cjs");
      unitTests.add("test/unit-property-invariants.test.cjs");
      unitTests.add("test/unit-tidy.test.cjs");
      flags.coreBundleChanged = true;
      matchedSrcFiles.add(file);

      const base = path.posix.basename(file);
      if (base === "license.js") unitTests.add("test/unit-license.test.cjs");
      if (base.startsWith("game")) unitTests.add("test/unit-game.test.cjs");
      if (base.startsWith("ical")) unitTests.add("test/unit-ical.test.cjs");
      if (base.startsWith("ai-")) unitTests.add("test/unit-ai-planner.test.cjs");
      if (base.startsWith("ios-")) unitTests.add("test/unit-ios-state.test.cjs");
    }

    if (file.startsWith("src/protocol/") || file === "src/entry-core.js" || file.startsWith("src/storage/")) {
      needsTypecheck = true;
      unitTests.add("test/unit-protocol-golden.test.cjs");
      unitTests.add("test/unit-architecture.test.cjs");
      flags.contractGuardRequired = true;
      if (file.startsWith("src/protocol/") || file === "src/entry-core.js") {
        flags.coreBundleChanged = true;
      }
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/i18n/")) {
      needsArch = true;
      unitTests.add("test/unit-core.test.cjs");
      flags.coreBundleChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/review/") || file.startsWith("src/ui/overview/")) {
      unitTests.add("test/unit-overview.test.cjs");
      unitTests.add("test/unit-review-maturity.test.cjs");
      unitTests.add("test/unit-review-cache.test.cjs");
      unitTests.add("test/unit-chart-export.test.cjs");
      unitTests.add("test/unit-export.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/focus/")) {
      unitTests.add("test/unit-focus-now.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/") && (file.includes("25d") || file.startsWith("src/ui/spiral/"))) {
      unitTests.add("test/unit-25d-ui.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/")) {
      flags.uiChanged = true;
    }

    if (file.startsWith("src/host/")) {
      unitTests.add("test/unit-architecture.test.cjs");
      unitTests.add("test/unit-secret-store.test.cjs");
      unitTests.add("test/unit-deck-projects.test.cjs");
      unitTests.add("test/unit-ical.test.cjs");
      flags.contractGuardRequired = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("services/pro-activation/")) {
      needsEslint = true;
      unitTests.add("test/unit-pro-activation.test.cjs");
    }

    if (/^scripts\/lint-[^/]+\.mjs$/.test(file) || file === "eslint.config.mjs") {
      needsLint = true;
      unitTests.add("test/unit-lint.test.cjs");
      unitTests.add("test/unit-design-lint.test.cjs");
    }

    if (file === "scripts/verify-loop.mjs") {
      needsEslint = true;
      needsArch = true;
      unitTests.add("test/unit-verify-loop.test.cjs");
    }

    if (
      file === "scripts/run-tests.mjs"
      || file === "package.json"
      || file === "manifest.json"
      || file === "versions.json"
    ) {
      needsArch = true;
    }

    if (/^test\/[^/]+\.test\.cjs$/.test(file)) {
      const base = path.posix.basename(file);
      if (BUNDLE_SUITES.has(base)) {
        bundleTests.add(file);
      } else {
        unitTests.add(file);
      }
    }

    if (/^README[^/]*\.md$/.test(file) || file.startsWith("docs/") || file.startsWith(".agents/")) {
      needsArch = true;
      needsCheckPublic = true;
    }
  }

  const unmappedSrcFiles = normalizedFiles.filter(
    (file) => file.startsWith("src/") && !matchedSrcFiles.has(file),
  );

  // Layer C: fallback when src/** changed but no unit or bundle tests were matched
  if (mode === "fast" && unmappedSrcFiles.length > 0 && unitTests.size === 0 && bundleTests.size === 0) {
    flags.fallbackUsed = true;
    if (hasOxlint) needsOxlint = true;
    needsLint = true;
    needsTypecheck = true;
    unitTests.add("test/unit-architecture.test.cjs");
    unitTests.add("test/unit-lint.test.cjs");
  }

  const steps = [];
  if (mode === "full") {
    // lint:arch already executes runDesignLint(), so do not run standalone lint:design here.
    steps.push(
      makeStep("lint", "npm run lint", "npm", ["run", "lint"]),
      makeStep("typecheck", "npm run typecheck", "npm", ["run", "typecheck"]),
      makeStep("build", "npm run build", "npm", ["run", "build"]),
      hasEntryLocal
        ? makeStep("build-local", "npm run build:local", "npm", ["run", "build:local"])
        : makeStep("build-local", "npm run build:local", "noop", [], {
          skipReason: "src/entry-local.js not present",
        }),
      makeStep("build-core", "npm run build:core", "npm", ["run", "build:core"]),
      makeStep("check-release", "npm run check:release", "npm", ["run", "check:release"]),
      makeStep("check-public", "npm run check:public", "npm", ["run", "check:public"]),
      makeStep("test", "npm test", "npm", ["test"], { stripGitEnv: true }),
      makeStep("git-diff-check", "git diff --check", "git", ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--check"]),
    );
    if (hasStaged) {
      steps.push(
        makeStep(
          "git-diff-cached-check",
          "git diff --cached --check",
          "git",
          ["-c", "core.quotepath=false", "diff", "--cached", "--no-ext-diff", "--check"],
        ),
      );
    }
  } else {
    if (needsOxlint) {
      steps.push(makeStep("lint-fast", "npm run lint:fast", "npm", ["run", "lint:fast"]));
    }
    if (needsLint) {
      steps.push(makeStep("lint", "npm run lint", "npm", ["run", "lint"]));
    } else {
      if (needsEslint) steps.push(makeStep("lint-eslint", "npm run lint:eslint", "npm", ["run", "lint:eslint"]));
      if (needsArch) steps.push(makeStep("lint-arch", "npm run lint:arch", "npm", ["run", "lint:arch"]));
      if (needsDesign) steps.push(makeStep("lint-design", "npm run lint:design", "npm", ["run", "lint:design"]));
    }
    if (needsTypecheck) {
      steps.push(makeStep("typecheck", "npm run typecheck", "npm", ["run", "typecheck"]));
    }
    for (const testFile of [...unitTests].sort()) {
      const id = `unit-${path.posix.basename(testFile, ".test.cjs")}`;
      steps.push(makeStep(id, `node ${testFile}`, "node", [testFile], { stripGitEnv: true }));
    }
    for (const testFile of [...bundleTests].sort()) {
      const id = `bundle-${path.posix.basename(testFile, ".test.cjs")}`;
      steps.push(makeStep(id, `node ${testFile} main.js`, "node", [testFile, "main.js"], { stripGitEnv: true }));
    }
    if (needsCheckPublic) {
      steps.push(makeStep("check-public", "npm run check:public", "npm", ["run", "check:public"]));
    }
    if (steps.length === 0) {
      steps.push(
        makeStep("no-changes", "no verification steps required", "noop", [], {
          skipReason: normalizedFiles.length === 0 ? "no changed files detected" : "no matching verification rules",
        }),
      );
    }
  }

  return {
    mode,
    steps,
    flags,
    unmappedSrcFiles,
  };
}

function stripGitEnvVars(env) {
  const clean = {};
  for (const [key, val] of Object.entries(env)) {
    if (!key.startsWith("GIT_")) clean[key] = val;
  }
  return clean;
}

function resolveExecutable(cmd, args) {
  if (cmd === "node") {
    return { bin: process.execPath, args };
  }
  if (cmd === "npm") {
    const npmExecPath = process.env.npm_execpath;
    if (npmExecPath && /\.(?:js|cjs|mjs)$/i.test(npmExecPath) && fs.existsSync(npmExecPath)) {
      return { bin: process.execPath, args: [npmExecPath, ...args] };
    }
    if (process.platform === "win32") {
      const bundledCli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js");
      if (fs.existsSync(bundledCli)) {
        return { bin: process.execPath, args: [bundledCli, ...args] };
      }
      return { bin: "cmd.exe", args: ["/d", "/s", "/c", "npm", ...args] };
    }
    return { bin: "npm", args };
  }
  return { bin: cmd, args };
}

function commandAvailable(bin, probeArgs = ["--version"]) {
  const res = spawnSync(bin, probeArgs, {
    encoding: "utf8",
    windowsHide: true,
    stdio: "ignore",
  });
  return !res.error && res.status === 0;
}

function collectGitChanges(root, baseOverride) {
  const statusRes = spawnSync(
    "git",
    ["-c", "core.quotepath=false", "status", "--porcelain=v1", "-uall"],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  if (statusRes.status !== 0) {
    throw new Error(`git status failed: ${(statusRes.stderr || statusRes.stdout || "").trim()}`);
  }
  const status = parseStatusPorcelain(statusRes.stdout);
  if (status.hasChanges) {
    const diffRes = spawnSync(
      "git",
      ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--name-only", "HEAD"],
      { cwd: root, encoding: "utf8", windowsHide: true },
    );
    const diffFiles = diffRes.status === 0
      ? String(diffRes.stdout || "").split(/\r?\n/).map(normalizeRelPath).filter(Boolean)
      : [];
    return {
      diffBase: "HEAD+worktree",
      hasStaged: status.hasStaged,
      changedFiles: [...new Set([...diffFiles, ...status.untracked, ...status.changed])].sort(),
    };
  }
  const base = baseOverride || "main";
  const diffRes = spawnSync(
    "git",
    ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--name-only", `${base}...HEAD`],
    { cwd: root, encoding: "utf8", windowsHide: true },
  );
  if (diffRes.status !== 0) {
    throw new Error(`git diff ${base}...HEAD failed: ${(diffRes.stderr || diffRes.stdout || "").trim()}`);
  }
  const changedFiles = [...new Set(String(diffRes.stdout || "").split(/\r?\n/).map(normalizeRelPath).filter(Boolean))].sort();
  return { diffBase: `${base}...HEAD`, hasStaged: false, changedFiles };
}

function extractFirstError(text) {
  const lines = String(text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hit = lines.find((l) => /^(?:✗|✖|×|error\b|err\b|fail\b|failed\b|syntaxerror\b|typeerror\b|assertionerror\b)/i.test(l)
    || /error:|failed|✗|✖|assertionerror/i.test(l));
  return hit ? hit.slice(0, 220) : (lines[lines.length - 1] || "").slice(0, 220);
}

function parseArgs(argv) {
  let mode = "fast";
  let base = null;
  let json = false;
  let dryRun = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mode" && argv[i + 1]) {
      mode = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length);
    } else if (arg === "--base" && argv[i + 1]) {
      base = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--base=")) {
      base = arg.slice("--base=".length);
    } else if (arg === "--json") {
      json = true;
    } else if (arg === "--dry-run") {
      dryRun = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (mode !== "fast" && mode !== "full") {
    throw new Error(`Invalid --mode "${mode}" (expected "fast" or "full")`);
  }
  return { mode, base, json, dryRun };
}

function formatDuration(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const gitInfo = collectGitChanges(DEFAULT_ROOT, opts.base);
  const hasOxlint = opts.mode === "fast" ? commandAvailable("oxlint") : false;
  const hasEntryLocal = fs.existsSync(path.join(DEFAULT_ROOT, "src", "entry-local.js"));
  const plan = planVerification({
    changedFiles: gitInfo.changedFiles,
    mode: opts.mode,
    hasStaged: gitInfo.hasStaged,
    hasOxlint,
    hasEntryLocal,
  });

  if (opts.dryRun) {
    const payload = {
      repo: "nautilus-spiral",
      dryRun: true,
      diffBase: gitInfo.diffBase,
      changedFiles: gitInfo.changedFiles,
      artifacts: readArtifactSummary(DEFAULT_ROOT),
      ...plan,
    };
    if (opts.json) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`DRY-RUN nautilus-spiral (${opts.mode}) diffBase=${gitInfo.diffBase} files=${gitInfo.changedFiles.length}`);
      if (plan.flags.fallbackUsed) {
        console.log(`FALLBACK: unmapped src files triggered default lint + typecheck + arch/lint tests: ${plan.unmappedSrcFiles.join(", ")}`);
      }
      for (const step of plan.steps) {
        const tag = step.skipReason ? `SKIP (${step.skipReason})` : "PLAN";
        console.log(`  [${tag}] ${step.id}: ${step.label}`);
      }
    }
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const logDir = path.join(os.tmpdir(), `nautilus-spiral-verify-${stamp}-${process.pid}`);
  fs.mkdirSync(logDir, { recursive: true });

  const stepResults = [];
  let failed = false;

  for (let i = 0; i < plan.steps.length; i += 1) {
    const step = plan.steps[i];
    if (step.skipReason) {
      stepResults.push({ id: step.id, label: step.label, status: "SKIP", durationMs: 0, exitCode: 0, reason: step.skipReason, logPath: null });
      continue;
    }
    if (failed) {
      stepResults.push({ id: step.id, label: step.label, status: "SKIP", durationMs: 0, exitCode: null, reason: "previous step failed", logPath: null });
      continue;
    }

    const logPath = path.join(logDir, `${String(i + 1).padStart(2, "0")}-${step.id}.log`);
    const resolved = resolveExecutable(step.cmd, step.args);
    const env = step.stripGitEnv ? stripGitEnvVars(process.env) : process.env;
    const started = Date.now();
    const res = spawnSync(resolved.bin, resolved.args, {
      cwd: DEFAULT_ROOT,
      env,
      encoding: "utf8",
      windowsHide: true,
      maxBuffer: 64 * 1024 * 1024,
    });
    const durationMs = Date.now() - started;
    const combined = [res.stdout || "", res.stderr || "", res.error ? String(res.error) : ""].filter(Boolean).join("\n");
    fs.writeFileSync(logPath, combined, "utf8");

    const ok = !res.error && res.status === 0;
    stepResults.push({
      id: step.id,
      label: step.label,
      status: ok ? "PASS" : "FAIL",
      durationMs,
      exitCode: res.status ?? (res.error ? 1 : 0),
      logPath,
      firstError: ok ? null : extractFirstError(combined),
    });
    if (!ok) failed = true;
  }

  const artifacts = readArtifactSummary(DEFAULT_ROOT);
  const summary = {
    repo: "nautilus-spiral",
    ok: !failed,
    mode: opts.mode,
    platform: process.platform,
    diffBase: gitInfo.diffBase,
    changedFiles: gitInfo.changedFiles,
    flags: plan.flags,
    unmappedSrcFiles: plan.unmappedSrcFiles,
    artifacts,
    logDir,
    steps: stepResults,
  };
  const summaryPath = path.join(logDir, "summary.json");
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  if (opts.json) {
    console.log(JSON.stringify({ ...summary, summaryPath }, null, 2));
  } else {
    console.log(`\n=== nautilus-spiral verify (${opts.mode}) [${summary.ok ? "PASS" : "FAIL"}] ===`);
    console.log(`Diff base: ${gitInfo.diffBase} (${gitInfo.changedFiles.length} file(s))`);
    if (plan.flags.fallbackUsed) {
      console.log(`FALLBACK: unmapped src files triggered lint + typecheck + arch/lint tests (${plan.unmappedSrcFiles.join(", ")})`);
    }
    for (const s of stepResults) {
      const extra = s.status === "SKIP"
        ? `(${s.reason})`
        : `${formatDuration(s.durationMs)} -> ${s.logPath}`;
      console.log(`  [${s.status}] ${s.id.padEnd(24)} ${s.label}  ${extra}`);
      if (s.firstError) console.log(`         first error: ${s.firstError}`);
    }
    console.log("Artifacts:");
    for (const a of artifacts) {
      console.log(`  - ${a.file}: ${a.exists ? formatKiB(a.bytes) : "missing"}`);
    }
    if (plan.flags.coreBundleChanged) {
      console.log("HINT: coreBundleChanged=true -> sync downstream nautilus-spiral-app via scripts/sync-core.sh when publishing core changes.");
    }
    if (plan.flags.contractGuardRequired) {
      console.log("HINT: contractGuardRequired=true -> check plugin.api / clientBridge / HostAdapter parity.");
    }
    if (plan.flags.uiChanged) {
      console.log("HINT: uiChanged=true -> confirm lint:design passed and inspect rendered views if layout/theme changed.");
    }
    console.log(`Summary: ${summaryPath}`);
  }

  if (failed) process.exit(1);
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
const isCli = Boolean(process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url)));
if (isCli) {
  try {
    main();
  } catch (err) {
    console.error(`verify-loop failed: ${err?.message || err}`);
    process.exit(1);
  }
}
