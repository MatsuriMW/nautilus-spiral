#!/usr/bin/env node
// Cross-platform pre-commit guard blocking oversized staged blobs (> 1024 KB).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

export const DEFAULT_MAX_BYTES = 1024 * 1024;
export const STAGED_ALLOWLIST = new Set([
  "main.js",
  "assets/demo.gif",
]);

export function parseRawStagedEntries(rawStdout) {
  const tokens = String(rawStdout || "").split("\0");
  const entries = [];
  let i = 0;
  while (i < tokens.length) {
    const meta = tokens[i++];
    if (!meta) continue;
    if (!meta.startsWith(":")) break;
    const parts = meta.slice(1).split(/\s+/);
    if (parts.length < 5) break;
    const [, newMode, , newSha, status] = parts;
    let relPath = "";
    if (status.startsWith("R") || status.startsWith("C")) {
      if (i + 1 >= tokens.length) break;
      relPath = tokens[i + 1];
      i += 2;
    } else {
      if (i >= tokens.length) break;
      relPath = tokens[i];
      i += 1;
    }
    if ((newMode !== "100644" && newMode !== "100755") || !relPath) continue;
    entries.push({ path: relPath, sha: newSha });
  }
  return entries;
}

function runGit(root, args, input = undefined) {
  // Keep GIT_INDEX_FILE intact so partial commits inspect the real staged index.
  return spawnSync("git", ["-c", "core.quotepath=false", ...args], {
    cwd: root,
    input,
    encoding: "utf8",
    windowsHide: true,
    timeout: 30_000,
    maxBuffer: 32 * 1024 * 1024,
  });
}

export function validateStagedFiles({
  root = process.cwd(),
  maxBytes = DEFAULT_MAX_BYTES,
  allowlist = STAGED_ALLOWLIST,
  allowLarge = process.env.ALLOW_LARGE_ASSET === "1",
} = {}) {
  const rawRes = runGit(root, ["diff", "--cached", "--raw", "--no-abbrev", "-z", "--diff-filter=ACMRT"]);
  if (rawRes.status !== 0) {
    return {
      ok: false,
      errors: [`git diff --cached failed: ${(rawRes.stderr || rawRes.stdout || "").trim()}`],
      warnings: [],
      checked: 0,
    };
  }
  const entries = parseRawStagedEntries(rawRes.stdout);
  if (!entries.length) return { ok: true, errors: [], warnings: [], checked: 0 };

  const uniqueShas = [...new Set(entries.map((e) => e.sha))];
  const catRes = runGit(root, ["cat-file", "--batch-check"], `${uniqueShas.join("\n")}\n`);
  if (catRes.status !== 0) {
    return {
      ok: false,
      errors: [`git cat-file failed: ${(catRes.stderr || catRes.stdout || "").trim()}`],
      warnings: [],
      checked: entries.length,
    };
  }

  const sizes = new Map();
  for (const line of String(catRes.stdout || "").split(/\r?\n/)) {
    const parts = line.split(" ");
    if (parts.length === 3 && parts[1] === "blob" && /^\d+$/.test(parts[2])) {
      sizes.set(parts[0], Number(parts[2]));
    }
  }

  const errors = [];
  const warnings = [];
  for (const entry of entries) {
    if (allowlist.has(entry.path)) continue;
    const size = sizes.get(entry.sha);
    if (size === undefined || size <= maxBytes) continue;
    const kb = (size / 1024).toFixed(1);
    const limKb = (maxBytes / 1024).toFixed(0);
    const msg = `${entry.path} is ${kb}KB (limit ${limKb}KB); avoid committing large files/DBs/artifacts. Set ALLOW_LARGE_ASSET=1 if intentional.`;
    if (allowLarge) warnings.push(`ALLOW_LARGE_ASSET=1: ${msg}`);
    else errors.push(`Staged oversized file blocked: ${msg}`);
  }
  return { ok: errors.length === 0, errors, warnings, checked: entries.length };
}

const entry = process.argv[1];
const isCli = entry && fs.existsSync(entry) && fs.realpathSync(entry) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isCli) {
  const res = validateStagedFiles();
  for (const warning of res.warnings) console.warn(`WARN: ${warning}`);
  if (!res.ok) {
    console.error(`✗ staged file guard failed:\n- ${res.errors.join("\n- ")}`);
    process.exit(1);
  }
}
