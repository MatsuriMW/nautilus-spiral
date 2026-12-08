import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = process.cwd();

function readJson(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Missing required file: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(abs, "utf8"));
}

function sameTextFile(aPath, bPath) {
  const bufA = fs.readFileSync(aPath);
  const bufB = fs.readFileSync(bPath);
  if (bufA.equals(bufB)) return true;
  if (process.platform === "win32") {
    return bufA.toString("utf8").replace(/\r\n/g, "\n") === bufB.toString("utf8").replace(/\r\n/g, "\n");
  }
  return false;
}

const manifest = readJson("manifest.json");
const pkg = readJson("package.json");
const versions = readJson("versions.json");
const version = String(manifest.version || "").trim();
const minApp = String(manifest.minAppVersion || "").trim();

const errors = [];
if (!/^\d+\.\d+\.\d+(?:[-+][A-Za-z0-9.-]+)?$/.test(version)) {
  errors.push(`Invalid manifest.json version: "${version}"`);
}
if (pkg.version !== version) {
  errors.push(`Version mismatch: manifest.json (${version}) !== package.json (${pkg.version})`);
}
if (versions[version] !== minApp) {
  errors.push(`versions.json["${version}"]="${versions[version]}" !== manifest.minAppVersion="${minApp}"`);
}

const lockPath = path.join(ROOT, "package-lock.json");
if (fs.existsSync(lockPath)) {
  const lock = JSON.parse(fs.readFileSync(lockPath, "utf8"));
  if (lock.version !== version) {
    errors.push(`package-lock.json version (${lock.version}) !== manifest.json (${version})`);
  }
  const rootPkgVer = lock.packages?.[""]?.version;
  if (rootPkgVer != null && rootPkgVer !== version) {
    errors.push(`package-lock.json packages[""].version (${rootPkgVer}) !== manifest.json (${version})`);
  }
}

for (const art of ["main.js", "styles.css"]) {
  if (!fs.existsSync(path.join(ROOT, art))) {
    errors.push(`Missing built public artifact: ${art}`);
  }
}

const licenseSrc = fs.readFileSync(path.join(ROOT, "src/core/license.js"), "utf8");
const gateDate = /PRO_GATE_START_DATE\s*=\s*"(\d{4}-\d{2}-\d{2})"/.exec(licenseSrc)?.[1] || "";
const buildDate = /PRO_BUILD_DATE\s*=\s*"(\d{4}-\d{2}-\d{2})"/.exec(licenseSrc)?.[1] || "";
if (!gateDate || !buildDate) {
  errors.push("Missing valid PRO_GATE_START_DATE / PRO_BUILD_DATE in src/core/license.js");
} else if (buildDate < gateDate) {
  errors.push(`PRO_BUILD_DATE (${buildDate}) is earlier than PRO_GATE_START_DATE (${gateDate})`);
} else {
  try {
    const manifestCommitDate = execFileSync(
      "git",
      ["log", "-1", "--format=%cs", "--", "manifest.json"],
      { cwd: ROOT, encoding: "utf8", windowsHide: true },
    ).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(manifestCommitDate) && buildDate < manifestCommitDate) {
      errors.push(`PRO_BUILD_DATE (${buildDate}) is behind manifest.json commit date (${manifestCommitDate})`);
    }
  } catch { /* git unavailable */ }
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ns-release-check-"));
try {
  execFileSync(
    process.execPath,
    ["esbuild.config.mjs", "--target=public", `--outdir=${tmpDir}`],
    { cwd: ROOT, stdio: "pipe", windowsHide: true },
  );
  if (fs.existsSync(path.join(ROOT, "main.js")) && !sameTextFile(path.join(tmpDir, "main.js"), path.join(ROOT, "main.js"))) {
    errors.push("Committed main.js is stale relative to src/. Run `npm run build`.");
  }
  if (fs.existsSync(path.join(ROOT, "styles.css")) && !sameTextFile(path.join(tmpDir, "styles.css"), path.join(ROOT, "styles.css"))) {
    errors.push("Committed styles.css is stale relative to src/styles.css. Run `npm run build`.");
  }
  const mainHead = fs.existsSync(path.join(ROOT, "main.js")) ? fs.readFileSync(path.join(ROOT, "main.js"), "utf8").slice(0, 200) : "";
  if (mainHead && !mainHead.includes(`Nautilus Spiral ${version} (public)`)) {
    errors.push(`main.js banner does not match current version (${version}).`);
  }
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

if (fs.existsSync(path.join(ROOT, ".git"))) {
  try {
    const stagedAssets = execFileSync(
      "git",
      ["diff", "--cached", "--name-only", "--", "assets"],
      { cwd: ROOT, encoding: "utf8", windowsHide: true },
    ).trim();
    if (stagedAssets) {
      errors.push(`Staged files detected under assets/ (excluded media workspace): ${stagedAssets.replace(/\s+/g, ", ")}`);
    }
  } catch { /* git unavailable */ }
}

let apiMirrorsChecked = false;
const localSyncPath = path.join(ROOT, ".local-sync.json");
if (fs.existsSync(localSyncPath)) {
  let localSync = null;
  try {
    localSync = JSON.parse(fs.readFileSync(localSyncPath, "utf8"));
  } catch {
    errors.push("Invalid JSON in .local-sync.json");
  }
  const apiDir = typeof localSync?.proActivationApiDir === "string" ? localSync.proActivationApiDir.trim() : "";
  if (apiDir && fs.existsSync(apiDir)) {
    apiMirrorsChecked = true;
    const normEol = (s) => s.replace(/\r\n/g, "\n");
    const rewriteImport = (s) => s.replace('from "../service.mjs";', 'from "./_lib/nautilus-license-service.mjs";');
    const pairs = [
      ["services/pro-activation/service.mjs", path.join(apiDir, "_lib", "nautilus-license-service.mjs"), false],
      ["services/pro-activation/api/creem-webhook.mjs", path.join(apiDir, "creem-webhook.mjs"), true],
      ["services/pro-activation/api/nautilus-license.mjs", path.join(apiDir, "nautilus-license.mjs"), true],
    ];
    for (const [srcRel, dstPath, rewrite] of pairs) {
      if (!fs.existsSync(dstPath)) {
        errors.push(`Local proActivationApiDir mirror missing ${path.basename(dstPath)} for ${srcRel}`);
        continue;
      }
      const expected = normEol(rewrite ? rewriteImport(fs.readFileSync(path.join(ROOT, srcRel), "utf8")) : fs.readFileSync(path.join(ROOT, srcRel), "utf8"));
      const actual = normEol(fs.readFileSync(dstPath, "utf8"));
      if (expected !== actual) {
        errors.push(`Local proActivationApiDir mirror out of sync with ${srcRel} (${path.basename(dstPath)})`);
      }
    }
  }
}

if (errors.length) {
  console.error(`✗ check-release failed (${errors.length} issue(s)):\n- ${errors.join("\n- ")}`);
  process.exit(1);
}

console.log(`PASS check-release: v${version} aligned (manifest/package/lock/versions), main.js & styles.css fresh, assets/ unstaged${apiMirrorsChecked ? ", local API mirrors synced" : ""}`);
