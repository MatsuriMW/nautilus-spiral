#!/usr/bin/env node
// Offline baseline ratchet for knip unused exports/files/types using local node_modules/knip only.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_BASELINE_PATH = path.join(DEFAULT_ROOT, "scripts", "knip-baseline.json");
const ISSUE_KINDS = ["exports", "types", "duplicates", "enumMembers", "namespaceMembers"];

function normalizeRel(filePath) {
  return String(filePath || "").replace(/\\/g, "/").replace(/^\.\//, "").trim();
}

export function extractKnipEntries(knipData) {
  const entries = [];
  const seen = new Set();

  const push = (file, kind, name, line = 0) => {
    const normFile = normalizeRel(file);
    const normName = String(name || "").trim();
    if (!normFile || !normName) return;
    const key = `${normFile}::${kind}::${normName}`;
    if (seen.has(key)) return;
    seen.add(key);
    entries.push({ key, file: normFile, kind, name: normName, line: Number(line) || 0 });
  };

  for (const file of Array.isArray(knipData?.files) ? knipData.files : []) {
    push(file, "file", "*", 0);
  }
  for (const issue of Array.isArray(knipData?.issues) ? knipData.issues : []) {
    const file = issue?.file;
    if (!file) continue;
    for (const fItem of Array.isArray(issue?.files) ? issue.files : []) {
      const fName = typeof fItem === "string" ? fItem : fItem?.name;
      push(fName || file, "file", "*", 0);
    }
    for (const kind of ISSUE_KINDS) {
      const list = Array.isArray(issue?.[kind]) ? issue[kind] : [];
      for (const item of list) {
        if (typeof item === "string") push(file, kind, item, 0);
        else if (item && typeof item === "object" && item.name) push(file, kind, item.name, item.line || 0);
      }
    }
  }

  entries.sort((a, b) => a.key.localeCompare(b.key));
  return entries;
}

export function evaluateKnipRatchet(knipData, baselineKeys) {
  const current = extractKnipEntries(knipData);
  const baseSet = new Set(Array.isArray(baselineKeys) ? baselineKeys : []);
  const currSet = new Set(current.map((e) => e.key));
  const added = current.filter((e) => !baseSet.has(e.key));
  const resolved = [...baseSet].filter((k) => !currSet.has(k)).sort();
  return { ok: added.length === 0, added, resolved, total: current.length };
}

export function resolveLocalKnipBin(root = DEFAULT_ROOT) {
  const pkgPath = path.join(root, "node_modules", "knip", "package.json");
  if (!fs.existsSync(pkgPath)) return null;
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  const binRel = typeof pkg.bin === "string" ? pkg.bin : (pkg.bin?.knip || "");
  if (!binRel) return null;
  const abs = path.resolve(path.dirname(pkgPath), binRel);
  return fs.existsSync(abs) ? abs : null;
}

function runKnipJson(root = DEFAULT_ROOT) {
  const knipBin = resolveLocalKnipBin(root);
  if (!knipBin) {
    throw new Error("Local node_modules/knip not found (offline mode refuses npx --yes). Run npm install first.");
  }
  const res = spawnSync(process.execPath, [knipBin, "--reporter", "json", "--no-exit-code"], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  if (res.error) throw new Error(`Failed to execute local knip: ${res.error.message}`);
  const raw = String(res.stdout || "");
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(`knip did not emit JSON output (status=${res.status}): ${String(res.stderr || raw).trim().slice(0, 400)}`);
  }
  return JSON.parse(raw.slice(start, end + 1));
}

function main() {
  const updateBaseline = process.argv.includes("--update-baseline");
  const knipData = runKnipJson(DEFAULT_ROOT);
  const entries = extractKnipEntries(knipData);

  if (updateBaseline) {
    const payload = { schemaVersion: 1, entries: entries.map((e) => e.key) };
    fs.writeFileSync(DEFAULT_BASELINE_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`Updated ${path.relative(DEFAULT_ROOT, DEFAULT_BASELINE_PATH)} (${payload.entries.length} entries).`);
    return;
  }

  if (!fs.existsSync(DEFAULT_BASELINE_PATH)) {
    throw new Error(`Missing baseline file: ${path.relative(DEFAULT_ROOT, DEFAULT_BASELINE_PATH)}. Run with --update-baseline first.`);
  }
  const baseline = JSON.parse(fs.readFileSync(DEFAULT_BASELINE_PATH, "utf8"));
  const result = evaluateKnipRatchet(knipData, baseline.entries);
  if (!result.ok) {
    console.error(`FAIL knip ratchet: ${result.added.length} new dead export(s)/item(s) (baseline=${baseline.entries.length}, current=${result.total}):`);
    for (const item of result.added) {
      const loc = item.line ? `${item.file}:${item.line}` : item.file;
      console.error(`  - ${loc} [${item.kind}] ${item.name}`);
    }
    process.exit(1);
  }
  console.log(`PASS knip ratchet: 0 new dead exports (current=${result.total}, baseline=${baseline.entries.length}).`);
  if (result.resolved.length > 0) {
    console.log(`NOTE: ${result.resolved.length} baseline entry/entries were resolved — tighten with: node scripts/check-dead-ratchet.mjs --update-baseline`);
  }
}

const normEntry = (p) => (process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p));
if (process.argv[1] && normEntry(process.argv[1]) === normEntry(fileURLToPath(import.meta.url))) {
  try {
    main();
  } catch (err) {
    console.error(`check-dead-ratchet failed: ${err?.message || err}`);
    process.exit(1);
  }
}
