#!/usr/bin/env node
// Diff-routed verification runner for nautilus-spiral.
// Shared by developers and Antigravity's repository-level verify skill.

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleSuites } from "./run-tests.mjs";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BRANCHES = new Set(["main", "master"]);
const ANSI_ESC = String.fromCharCode(27);
const ANSI_BEL = String.fromCharCode(7);
const ANSI_OSC_RE = new RegExp(`${ANSI_ESC}\\]8;;.*?(?:${ANSI_ESC}\\\\|${ANSI_BEL})`, "g");
const ANSI_CSI_RE = new RegExp(`${ANSI_ESC}\\[[0-9;?]*[ -/]*[@-~]`, "g");
const NODE_WRAPPER_RE = /^(?:npm error\s+(?:Lifecycle script|code|path|command|errno|A complete log)|npm ERR!|ELIFECYCLE\b|Node\.js v\d)/i;

const ARTIFACT_BUDGET_SPECS = Object.freeze([
  { file: "main.js", maxBytes: Math.floor(3.0 * 1024 * 1024), warnRemainingBytes: 300 * 1024 },
  { file: "styles.css", maxBytes: 256 * 1024, warnRemainingBytes: 48 * 1024 },
  { file: ".build/core/nautilus-core.js", maxBytes: Math.floor(1.2 * 1024 * 1024), warnRemainingBytes: 160 * 1024 },
]);

const BUNDLE_SUITES = new Set(bundleSuites);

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
  return ARTIFACT_BUDGET_SPECS.map(({ file }) => {
    const abs = path.join(root, ...file.split("/"));
    if (!fs.existsSync(abs)) {
      return { file, exists: false, bytes: 0 };
    }
    return { file, exists: true, bytes: fs.statSync(abs).size };
  });
}

export function readArtifactBudget(root = DEFAULT_ROOT) {
  const artifacts = ARTIFACT_BUDGET_SPECS.map(({ file, maxBytes, warnRemainingBytes }) => {
    const abs = path.join(root, ...file.split("/"));
    if (!fs.existsSync(abs)) {
      return {
        file,
        exists: false,
        bytes: 0,
        maxBytes,
        remainingBytes: maxBytes,
        pct: 0,
        warn: false,
      };
    }
    const bytes = fs.statSync(abs).size;
    const remainingBytes = maxBytes - bytes;
    const pct = Number(((bytes / maxBytes) * 100).toFixed(1));
    const warn = remainingBytes < warnRemainingBytes;
    return { file, exists: true, bytes, maxBytes, remainingBytes, pct, warn };
  });
  return {
    artifacts,
    hasBudgetWarning: artifacts.some((a) => a.warn),
  };
}

function makeStep(id, label, cmd, args, { skipReason = null, stripGitEnv = false } = {}) {
  return { id, label, cmd, args, skipReason, stripGitEnv };
}

export function stripAnsi(text) {
  return String(text || "").replace(ANSI_OSC_RE, "").replace(ANSI_CSI_RE, "");
}

export function extractTopErrors(text, limit = 5) {
  const cleanedLines = stripAnsi(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const highSignal = [];
  const fallback = [];
  const seen = new Set();

  const push = (bucket, line) => {
    const snippet = line.slice(0, 240);
    if (!seen.has(snippet)) {
      seen.add(snippet);
      bucket.push(snippet);
    }
  };

  for (const line of cleanedLines) {
    if (NODE_WRAPPER_RE.test(line)) continue;
    if (/^(?:✗|✖|×)\s*failing tests:?$/i.test(line)) continue;
    if (
      /^(?:✗|✖|×|not ok\b|test at .+:\d+(?::\d+)?$|AssertionError\b|SyntaxError\b|TypeError\b|ReferenceError\b|error\[E\d+\])/i.test(line)
      || /\berror TS\d+:/i.test(line)
      || /\S+:\d+(?::\d+)?:\s*error:\s+/i.test(line)
    ) {
      push(highSignal, line);
      continue;
    }
    if (/^(?:error\b|err\b|fail\b|failed\b)/i.test(line) || /error:|failed|✗|✖|assertionerror/i.test(line)) {
      push(fallback, line);
    }
  }

  const results = [...highSignal, ...fallback].slice(0, limit);
  if (results.length === 0 && cleanedLines.length > 0) {
    return [cleanedLines[cleanedLines.length - 1].slice(0, 240)];
  }
  return results;
}

export function pruneOldVerifyDirs(baseDir, keep = 10, prefix = "nautilus-spiral-verify-") {
  let entries;
  try {
    entries = fs.readdirSync(baseDir, { withFileTypes: true });
  } catch {
    return 0;
  }
  const candidates = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
    const full = path.join(baseDir, entry.name);
    try {
      const mtimeNs = fs.statSync(full, { bigint: true }).mtimeNs;
      candidates.push({ full, mtimeNs });
    } catch {
      continue;
    }
  }
  candidates.sort((a, b) => (b.mtimeNs > a.mtimeNs ? 1 : b.mtimeNs < a.mtimeNs ? -1 : 0));
  let removed = 0;
  for (const item of candidates.slice(Math.max(keep, 0))) {
    try {
      fs.rmSync(item.full, { recursive: true, force: true });
      removed += 1;
    } catch {
      continue;
    }
  }
  return removed;
}

export function parseRenderBenchMetrics(output) {
  const lines = stripAnsi(output).split(/\r?\n/);
  const rows = [];
  for (const raw of lines) {
    const line = raw.trim();
    const m = /^(\S+)\s+(cold|camera-only)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+(\d+)\s+(\S+)$/.exec(line);
    if (!m) continue;
    rows.push({
      id: m[1],
      phase: m[2],
      medianMs: Number(m[3]),
      p95Ms: Number(m[4]),
      iqrMs: Number(m[5]),
      elements: Number(m[6]),
      budget: m[7],
    });
  }
  if (!rows.length) return null;
  const meshRow = rows.find((r) => r.id === "t120-cam-25d-mesh") || null;
  const coldRows = rows.filter((r) => r.phase === "cold");
  const worstCold = coldRows.reduce((acc, cur) => (!acc || cur.p95Ms > acc.p95Ms ? cur : acc), null);
  const hasFailCheck = lines.some((l) => /^\[FAIL\]\s+\d+\./.test(l.trim()));
  const hasOverBudget = rows.some((r) => r.phase === "camera-only" && r.budget !== "OK");
  return {
    t120Cam25dMesh: meshRow
      ? { medianMs: meshRow.medianMs, p95Ms: meshRow.p95Ms, budget: meshRow.budget }
      : null,
    worstCold: worstCold
      ? { id: worstCold.id, p95Ms: worstCold.p95Ms }
      : null,
    allPassed: !hasFailCheck && !hasOverBudget,
  };
}

export function planVerification({
  changedFiles = [],
  mode = "fast",
  hasStaged = false,
  hasOxlint = false,
  hasEntryLocal = false,
  hasMainBundle = true,
  branch = null,
  hasWorktreeChanges = false,
  runBench = false,
  skipBench = false,
  skipDead = false,
} = {}) {
  const normalizedFiles = [...new Set(changedFiles.map(normalizeRelPath).filter(Boolean))].sort();
  const unitTests = new Set();
  const bundleTests = new Set();
  const flags = {
    uiChanged: false,
    coreBundleChanged: false,
    contractGuardRequired: false,
    fallbackUsed: false,
    dirtyOnDefaultBranch: Boolean(DEFAULT_BRANCHES.has(branch) && hasWorktreeChanges),
  };

  let needsLint = false;
  let needsEslint = false;
  let needsArch = false;
  let needsDesign = false;
  let needsTypecheck = false;
  let needsCheckPublic = false;
  let needsOxlint = false;
  let needsBench = Boolean(runBench);
  const matchedSrcFiles = new Set();

  for (const file of normalizedFiles) {
    if (file.startsWith("src/styles/")) {
      needsDesign = true;
      unitTests.add("test/unit-design-lint.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/core/")) {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-core.test.cjs");
      unitTests.add("test/unit-timing.test.cjs");
      unitTests.add("test/unit-property-invariants.test.cjs");
      unitTests.add("test/unit-tidy.test.cjs");
      flags.coreBundleChanged = true;
      matchedSrcFiles.add(file);

      const base = path.posix.basename(file);
      if (base === "license.js") unitTests.add("test/unit-license.test.cjs");
      if (base === "welcome-guide.js" || base === "update-check.js") bundleTests.add("test/welcome-guide.test.cjs");
      if (base.startsWith("game")) unitTests.add("test/unit-game.test.cjs");
      if (base.startsWith("ical")) unitTests.add("test/unit-ical.test.cjs");
      if (base.startsWith("ai-")) unitTests.add("test/unit-ai-planner.test.cjs");
      if (base.startsWith("ios-")) unitTests.add("test/unit-ios-state.test.cjs");
      if (base.startsWith("deck-")) unitTests.add("test/unit-deck-projects.test.cjs");
      if (base.startsWith("overview") || base.startsWith("cycle-")) unitTests.add("test/unit-overview.test.cjs");
      if (base === "overview-3d.js" || base.startsWith("overview-search-") || base.startsWith("cycle-")) {
        unitTests.add("test/unit-25d-ui.test.cjs");
      }
      if (
        base === "projection-25d.js"
        || base === "spiral-25d.js"
        || base === "spiral-2d.js"
        || base === "spiral-scene.js"
        || base === "spiral-math.js"
        || base === "overview-3d.js"
        || base === "overview-range-hysteresis.js"
        || base.startsWith("cycle-")
        || base.includes("25d")
      ) {
        unitTests.add("test/unit-ui-interaction-fuzz.test.cjs");
      }
      if (base.startsWith("review") || base === "cache-sig.js") {
        unitTests.add("test/unit-review-cache.test.cjs");
        unitTests.add("test/unit-review-maturity.test.cjs");
        unitTests.add("test/unit-deck-projects.test.cjs");
      }
    }

    if (file === "src/plugin/overview-service.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-overview.test.cjs");
      unitTests.add("test/unit-review-cache.test.cjs");
      unitTests.add("test/unit-deck-projects.test.cjs");
      matchedSrcFiles.add(file);
    }

    if (file === "src/plugin/review-runner.js" || file === "src/plugin/ai-planner-service.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-review-cache.test.cjs");
      unitTests.add("test/unit-review-maturity.test.cjs");
      unitTests.add("test/unit-deck-projects.test.cjs");
      if (file === "src/plugin/ai-planner-service.js") unitTests.add("test/unit-ai-planner.test.cjs");
      matchedSrcFiles.add(file);
    }

    if (file === "src/plugin/journal-policy-service.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-architecture.test.cjs");
      matchedSrcFiles.add(file);
    }

    if (file === "src/plugin/client-bridge.js" || file === "src/plugin/todo-index.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-protocol-golden.test.cjs");
      unitTests.add("test/unit-architecture.test.cjs");
      flags.contractGuardRequired = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/protocol/") || file === "src/entry-core.js" || file.startsWith("src/storage/")) {
      needsTypecheck = true;
      unitTests.add("test/unit-protocol-golden.test.cjs");
      unitTests.add("test/unit-architecture.test.cjs");
      if (file === "src/entry-core.js") {
        unitTests.add("test/unit-overview.test.cjs");
      }
      flags.contractGuardRequired = true;
      if (file.startsWith("src/protocol/") || file === "src/entry-core.js") {
        flags.coreBundleChanged = true;
      }
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/i18n/")) {
      needsArch = true;
      unitTests.add("test/unit-core.test.cjs");
      if (file === "src/i18n/overview.js") unitTests.add("test/unit-overview.test.cjs");
      flags.coreBundleChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file === "src/ui/theme-tokens.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-25d-ui.test.cjs");
      unitTests.add("test/unit-design-lint.test.cjs");
      unitTests.add("test/unit-lint.test.cjs");
      unitTests.add("test/unit-property-invariants.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/review/") || file.startsWith("src/ui/overview/")) {
      unitTests.add("test/unit-overview.test.cjs");
      unitTests.add("test/unit-review-maturity.test.cjs");
      unitTests.add("test/unit-review-cache.test.cjs");
      unitTests.add("test/unit-chart-export.test.cjs");
      unitTests.add("test/unit-export.test.cjs");
      if (file.startsWith("src/ui/overview/stream")) {
        unitTests.add("test/unit-25d-ui.test.cjs");
      }
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/focus/")) {
      unitTests.add("test/unit-focus-now.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/settings/")) {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-design-lint.test.cjs");
      bundleTests.add("test/welcome-guide.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (file.startsWith("src/ui/modals/") || file === "src/ui/dom-helpers.js") {
      needsLint = true;
      needsTypecheck = true;
      unitTests.add("test/unit-architecture.test.cjs");
      unitTests.add("test/unit-design-lint.test.cjs");
      flags.uiChanged = true;
      matchedSrcFiles.add(file);
    }

    if (
      file.startsWith("src/ui/")
      && (file.includes("25d") || file.startsWith("src/ui/spiral/") || file.startsWith("src/ui/overview/dial-3d"))
    ) {
      unitTests.add("test/unit-25d-ui.test.cjs");
      unitTests.add("test/unit-ui-interaction-fuzz.test.cjs");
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
      unitTests.add("test/calendar-ical.test.cjs");
      if (path.posix.basename(file) === "pro-activation.js") {
        unitTests.add("test/unit-license.test.cjs");
        unitTests.add("test/unit-pro-activation.test.cjs");
      }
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

    if (file === "scripts/bench-spiral-render.mjs") {
      needsEslint = true;
      needsBench = true;
      unitTests.add("test/unit-ui-interaction-fuzz.test.cjs");
    }

    if (
      file === "scripts/run-tests.mjs"
      || file === "package.json"
      || file === "manifest.json"
      || file === "versions.json"
    ) {
      needsArch = true;
    }

    if (file === "scripts/run-tests.mjs" || file === "scripts/check-public.mjs") {
      unitTests.add("test/unit-verify-loop.test.cjs");
    }

    if (/^test\/[^/]+\.test\.cjs$/.test(file)) {
      needsArch = true;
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

  // Layer C: fallback whenever any src/** file is unmapped in fast mode (including mixed commits)
  if (mode === "fast" && unmappedSrcFiles.length > 0) {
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
      ...(skipDead
        ? []
        : [
          normalizedFiles.some((f) => /^(?:src\/.+\.js|scripts\/.+\.mjs)$/.test(f) || f === "knip.json" || f === "scripts/knip-baseline.json")
            ? makeStep("dead-exports", "node scripts/check-dead-ratchet.mjs", "node", ["scripts/check-dead-ratchet.mjs"])
            : makeStep("dead-exports", "knip dead-export ratchet", "noop", [], {
              skipReason: "no changed JS/knip files to audit with knip",
            }),
        ]),
      ...(skipBench
        ? []
        : [makeStep("bench-render", "npm run bench:render -- --runs=3 --warmup=1", "npm", ["run", "bench:render", "--", "--runs=3", "--warmup=1"])]),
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
    if (
      bundleTests.size > 0
      && (!hasMainBundle || normalizedFiles.some((f) => f.startsWith("src/") || f === "esbuild.config.mjs"))
    ) {
      steps.push(makeStep("build", "npm run build", "npm", ["run", "build"]));
    }
    for (const testFile of [...bundleTests].sort()) {
      const id = `bundle-${path.posix.basename(testFile, ".test.cjs")}`;
      steps.push(makeStep(id, `node ${testFile} main.js`, "node", [testFile, "main.js"], { stripGitEnv: true }));
    }
    if (needsCheckPublic) {
      steps.push(makeStep("check-public", "npm run check:public", "npm", ["run", "check:public"]));
    }
    if (needsBench && !skipBench) {
      steps.push(makeStep("bench-render", "npm run bench:render -- --runs=3 --warmup=1", "npm", ["run", "bench:render", "--", "--runs=3", "--warmup=1"]));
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

function cleanGitEnv() {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_")) delete env[key];
  }
  return env;
}

export function collectGitChanges(root, baseOverride, { worktreeOnly = false } = {}) {
  const gitEnv = cleanGitEnv();
  const branchRes = spawnSync(
    "git",
    ["-c", "core.quotepath=false", "rev-parse", "--abbrev-ref", "HEAD"],
    { cwd: root, env: gitEnv, encoding: "utf8", windowsHide: true },
  );
  const branch = branchRes.status === 0 ? String(branchRes.stdout || "").trim() || "unknown" : "unknown";

  const statusRes = spawnSync(
    "git",
    ["-c", "core.quotepath=false", "status", "--porcelain=v1", "-uall"],
    { cwd: root, env: gitEnv, encoding: "utf8", windowsHide: true },
  );
  if (statusRes.status !== 0) {
    throw new Error(`git status failed: ${(statusRes.stderr || statusRes.stdout || "").trim()}`);
  }
  const status = parseStatusPorcelain(statusRes.stdout);
  let worktreeFiles = [];
  if (status.hasChanges) {
    const diffRes = spawnSync(
      "git",
      ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--name-only", "HEAD"],
      { cwd: root, env: gitEnv, encoding: "utf8", windowsHide: true },
    );
    const diffFiles = diffRes.status === 0
      ? String(diffRes.stdout || "").split(/\r?\n/).map(normalizeRelPath).filter(Boolean)
      : [];
    worktreeFiles = [...new Set([...diffFiles, ...status.untracked, ...status.changed])].sort();
  }

  const base = baseOverride || "main";
  const includeBranchDiff = !worktreeOnly && (Boolean(baseOverride) || !DEFAULT_BRANCHES.has(branch));
  let branchFiles = [];
  let branchDiffUsed = false;
  if (includeBranchDiff) {
    const diffRes = spawnSync(
      "git",
      ["-c", "core.quotepath=false", "diff", "--no-ext-diff", "--name-only", `${base}...HEAD`],
      { cwd: root, env: gitEnv, encoding: "utf8", windowsHide: true },
    );
    if (diffRes.status === 0) {
      branchFiles = [...new Set(String(diffRes.stdout || "").split(/\r?\n/).map(normalizeRelPath).filter(Boolean))].sort();
      branchDiffUsed = true;
    } else if (baseOverride || !status.hasChanges) {
      throw new Error(`git diff ${base}...HEAD failed: ${(diffRes.stderr || diffRes.stdout || "").trim()}`);
    }
  }

  const changedFiles = [...new Set([...branchFiles, ...worktreeFiles])].sort();
  let diffBase;
  if (branchDiffUsed && status.hasChanges) diffBase = `${base}...HEAD+worktree`;
  else if (branchDiffUsed) diffBase = `${base}...HEAD`;
  else if (status.hasChanges) diffBase = "HEAD+worktree";
  else if (worktreeOnly) diffBase = "worktree-only";
  else diffBase = "HEAD";

  return {
    branch,
    diffBase,
    hasWorktreeChanges: status.hasChanges,
    hasStaged: status.hasStaged,
    changedFiles,
  };
}

function runCommandCapture(bin, args, { cwd, env, timeoutMs = 600_000, maxBytes = 64 * 1024 * 1024 } = {}) {
  return new Promise((resolve) => {
    const chunks = [];
    let totalBytes = 0;
    let truncated = false;
    let timedOut = false;
    let settled = false;
    let killTimer = null;

    const finish = (status, err = null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killTimer) clearTimeout(killTimer);
      const output = Buffer.concat(chunks).toString("utf8")
        + (truncated ? "\n[output truncated at 64 MiB]\n" : "")
        + (timedOut ? `\nTimed out after ${Math.round(timeoutMs / 1000)}s\n` : "")
        + (err ? `\n${String(err)}\n` : "");
      resolve({ status, output, error: err, timedOut });
    };

    const child = spawn(bin, args, {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    const appendChunk = (buf) => {
      if (truncated) return;
      const remaining = maxBytes - totalBytes;
      if (remaining <= 0) {
        truncated = true;
        return;
      }
      if (buf.length > remaining) {
        chunks.push(buf.subarray(0, remaining));
        totalBytes += remaining;
        truncated = true;
      } else {
        chunks.push(buf);
        totalBytes += buf.length;
      }
    };

    child.stdout?.on("data", appendChunk);
    child.stderr?.on("data", appendChunk);
    child.on("error", (err) => finish(127, err));
    child.on("close", (code) => finish(timedOut ? 124 : (code ?? 1)));

    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill("SIGTERM");
      } catch {
        // Ignore kill failures on already-exited processes.
      }
      killTimer = setTimeout(() => {
        if (settled) return;
        try {
          child.kill("SIGKILL");
        } catch {
          // Ignore kill failures on already-exited processes.
        }
      }, 2000);
      killTimer.unref();
    }, timeoutMs);
  });
}

function parseArgs(argv) {
  let mode = "fast";
  let base = null;
  let json = false;
  let dryRun = false;
  let worktreeOnly = false;
  let bench = false;
  let skipBench = false;
  let skipDead = false;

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
    } else if (arg === "--worktree-only") {
      worktreeOnly = true;
    } else if (arg === "--bench") {
      bench = true;
    } else if (arg === "--skip-bench") {
      skipBench = true;
    } else if (arg === "--skip-dead") {
      skipDead = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (mode !== "fast" && mode !== "full") {
    throw new Error(`Invalid --mode "${mode}" (expected "fast" or "full")`);
  }
  return { mode, base, json, dryRun, worktreeOnly, bench, skipBench, skipDead };
}

function formatDuration(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

function formatKiB(bytes) {
  return `${(bytes / 1024).toFixed(1)} KiB`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const gitInfo = collectGitChanges(DEFAULT_ROOT, opts.base, { worktreeOnly: opts.worktreeOnly });
  const hasOxlint = opts.mode === "fast" ? commandAvailable("oxlint") : false;
  const hasEntryLocal = fs.existsSync(path.join(DEFAULT_ROOT, "src", "entry-local.js"));
  const hasMainBundle = fs.existsSync(path.join(DEFAULT_ROOT, "main.js"));
  const plan = planVerification({
    changedFiles: gitInfo.changedFiles,
    mode: opts.mode,
    hasStaged: gitInfo.hasStaged,
    hasOxlint,
    hasEntryLocal,
    hasMainBundle,
    branch: gitInfo.branch,
    hasWorktreeChanges: gitInfo.hasWorktreeChanges,
    runBench: opts.bench,
    skipBench: opts.skipBench,
    skipDead: opts.skipDead,
  });

  if (opts.dryRun) {
    const payload = {
      repo: "nautilus-spiral",
      dryRun: true,
      branch: gitInfo.branch,
      diffBase: gitInfo.diffBase,
      changedFiles: gitInfo.changedFiles,
      artifacts: readArtifactSummary(DEFAULT_ROOT),
      artifactBudget: readArtifactBudget(DEFAULT_ROOT),
      ...plan,
    };
    if (opts.json) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`DRY-RUN nautilus-spiral (${opts.mode}) branch=${gitInfo.branch} diffBase=${gitInfo.diffBase} files=${gitInfo.changedFiles.length}`);
      if (plan.flags.dirtyOnDefaultBranch) {
        console.log(`WARN: working tree has uncommitted changes on '${gitInfo.branch}' — switch to a feature branch before committing.`);
      }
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

  const runStartedAt = Date.now();
  const tmpRoot = os.tmpdir();
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const logDir = path.join(tmpRoot, `nautilus-spiral-verify-${stamp}-${process.pid}`);
  fs.mkdirSync(logDir, { recursive: true });
  pruneOldVerifyDirs(tmpRoot, 10);

  const stepResults = [];
  let renderBench = null;
  let failed = false;

  for (let i = 0; i < plan.steps.length; i += 1) {
    const step = plan.steps[i];
    if (step.skipReason) {
      stepResults.push({ id: step.id, label: step.label, status: "SKIP", durationMs: 0, exitCode: 0, reason: step.skipReason, logPath: null, topErrors: [], firstError: null });
      continue;
    }
    if (failed) {
      stepResults.push({ id: step.id, label: step.label, status: "SKIP", durationMs: 0, exitCode: null, reason: "previous step failed", logPath: null, topErrors: [], firstError: null });
      continue;
    }

    const logPath = path.join(logDir, `${String(i + 1).padStart(2, "0")}-${step.id}.log`);
    const resolved = resolveExecutable(step.cmd, step.args);
    const env = step.stripGitEnv ? stripGitEnvVars(process.env) : process.env;
    const started = Date.now();
    const res = await runCommandCapture(resolved.bin, resolved.args, { cwd: DEFAULT_ROOT, env });
    const durationMs = Date.now() - started;
    fs.writeFileSync(logPath, res.output, "utf8");

    let ok = !res.error && !res.timedOut && res.status === 0;
    let topErrors = [];
    if (step.id === "bench-render") {
      renderBench = parseRenderBenchMetrics(res.output);
      if (ok && (!renderBench || !renderBench.allPassed)) {
        ok = false;
        topErrors = ["bench-render exited 0 without valid passing render benchmark output"];
      }
    }
    if (!ok && topErrors.length === 0) {
      topErrors = extractTopErrors(res.output, 5);
    }
    stepResults.push({
      id: step.id,
      label: step.label,
      status: ok ? "PASS" : "FAIL",
      durationMs,
      exitCode: res.status ?? (res.error ? 1 : 0),
      logPath,
      topErrors,
      firstError: topErrors[0] || null,
    });
    if (!ok) failed = true;
  }

  const totalDurationMs = Date.now() - runStartedAt;
  const artifacts = readArtifactSummary(DEFAULT_ROOT);
  const artifactBudget = readArtifactBudget(DEFAULT_ROOT);
  const metrics = {
    totalDurationMs,
    artifactBudget: Object.fromEntries(
      artifactBudget.artifacts.map((a) => [
        a.file,
        { bytes: a.bytes, maxBytes: a.maxBytes, remainingBytes: a.remainingBytes, pct: a.pct, warn: a.warn },
      ]),
    ),
    ...(renderBench ? { renderBench } : {}),
  };
  const summary = {
    repo: "nautilus-spiral",
    ok: !failed,
    mode: opts.mode,
    platform: process.platform,
    branch: gitInfo.branch,
    diffBase: gitInfo.diffBase,
    changedFiles: gitInfo.changedFiles,
    flags: plan.flags,
    unmappedSrcFiles: plan.unmappedSrcFiles,
    artifacts,
    artifactBudget,
    metrics,
    logDir,
    steps: stepResults,
  };
  const summaryPath = path.join(logDir, "summary.json");
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2) + "\n", "utf8");

  if (opts.json) {
    console.log(JSON.stringify({ ...summary, summaryPath }, null, 2));
  } else {
    console.log(`\n=== nautilus-spiral verify (${opts.mode}) [${summary.ok ? "PASS" : "FAIL"}] ===`);
    console.log(`Branch: ${gitInfo.branch} | Diff base: ${gitInfo.diffBase} (${gitInfo.changedFiles.length} file(s))`);
    if (plan.flags.dirtyOnDefaultBranch) {
      console.log(`WARN: uncommitted changes on '${gitInfo.branch}' — create/checkout a feature branch before committing.`);
    }
    if (plan.flags.fallbackUsed) {
      console.log(`FALLBACK: unmapped src files triggered lint + typecheck + arch/lint tests (${plan.unmappedSrcFiles.join(", ")})`);
    }
    for (const s of stepResults) {
      const extra = s.status === "SKIP"
        ? `(${s.reason})`
        : `${formatDuration(s.durationMs)} -> ${s.logPath}`;
      console.log(`  [${s.status}] ${s.id.padEnd(24)} ${s.label}  ${extra}`);
      for (const err of (s.topErrors || []).slice(0, 3)) {
        console.log(`         error: ${err}`);
      }
    }
    console.log("Artifact budget:");
    for (const a of artifactBudget.artifacts) {
      if (!a.exists) {
        console.log(`  - ${a.file}: missing`);
        continue;
      }
      const warnTag = a.warn ? "  [BUDGET WARN]" : "";
      console.log(`  - ${a.file}: ${formatKiB(a.bytes)} / ${formatKiB(a.maxBytes)} (${a.pct}%, remaining ${formatKiB(a.remainingBytes)})${warnTag}`);
    }
    if (renderBench) {
      const meshPart = renderBench.t120Cam25dMesh
        ? `t120-cam-25d-mesh median=${renderBench.t120Cam25dMesh.medianMs.toFixed(2)}ms p95=${renderBench.t120Cam25dMesh.p95Ms.toFixed(2)}ms`
        : "t120-cam-25d-mesh=n/a";
      const coldPart = renderBench.worstCold
        ? `worstCold=${renderBench.worstCold.id} p95=${renderBench.worstCold.p95Ms.toFixed(2)}ms`
        : "worstCold=n/a";
      console.log(`Metrics: total=${formatDuration(totalDurationMs)} | ${meshPart} | ${coldPart} | allPassed=${renderBench.allPassed}`);
    } else {
      console.log(`Metrics: total=${formatDuration(totalDurationMs)}`);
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
  main().catch((err) => {
    console.error(`verify-loop failed: ${err?.message || err}`);
    process.exit(1);
  });
}
