import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const LEAK_RULES = [
  { name: "@local marker", re: /@local(?:-begin|-end)?\b/ },
  { name: "REVIEW_RE / flashcard review", re: /\bREVIEW_RE\b|复习卡片|nautilus-spiral-local-review/ },
  { name: "Discord CLI fallback", re: /notify-discord|\bdiscordChannel\b|\bdiscordCmd\b/ },
  { name: "Swift notification helper", re: /\b(?:NOTIFY_SWIFT|NOTIFY_PLIST|notifyTool|askVia|notify-test)\b|spiral-notify|md\.obsidian\.nautilus-spiral\.notify|测试带按钮的系统通知/ },
  { name: "botTodo / pauseTodo", re: /\b(?:botTodo|pauseTodo)\b|块去向/ },
  { name: "Local audio samples", re: /dvkb-sound|done-applepay/ },
  { name: "Local journal-date seed", re: /journal-date:/ },
  {
    name: "Retired local-only modules",
    re: /长期项目|长期计划|long-projects|LP_SCRIPT|\b(?:showProjects|projFolded|projRef|projOf|renderProjects|scheduleProjects|recomputeProjects|_lp[A-Z]\w*)\b|\._lp\b|📸|\b(?:snapRun|takeSnapshot|restoreSnapshot|snapshotState|SnapModal|SNAP_PAGE|snapPageAdd|openSnapPage)\b|nautilus-snapshot|naut-shot|第二大脑|Hearthstone|上班计划|日记整理|任务提醒|写简历/,
  },
];

function scanText(text, relPath) {
  const hits = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    for (const rule of LEAK_RULES) {
      const m = rule.re.exec(lines[i]);
      if (m) {
        hits.push(`${relPath}:${i + 1} [${rule.name}] matched "${m[0]}": ${lines[i].trim().slice(0, 120)}`);
      }
    }
  }
  return hits;
}

const mainJs = path.join(ROOT, "main.js");
const stylesCss = path.join(ROOT, "styles.css");

if (!fs.existsSync(mainJs)) {
  console.error("✗ main.js not found. Run `npm run build` first.");
  process.exit(1);
}
if (!fs.existsSync(stylesCss)) {
  console.error("✗ styles.css not found. Run `npm run build` first.");
  process.exit(1);
}

execFileSync(process.execPath, ["--check", mainJs], { stdio: "inherit", windowsHide: true });

const targets = ["main.js", "styles.css"];
const coreBundleRel = ".build/core/nautilus-core.js";
if (fs.existsSync(path.join(ROOT, ".build", "core", "nautilus-core.js"))) {
  targets.push(coreBundleRel);
}
for (const name of fs.readdirSync(ROOT)) {
  if (/^README.*\.md$/.test(name)) targets.push(name);
}
const docsDir = path.join(ROOT, "docs");
if (fs.existsSync(docsDir)) {
  for (const name of fs.readdirSync(docsDir)) {
    if (name.endsWith(".md") || name.endsWith(".json")) targets.push(path.join("docs", name));
  }
}

const failures = [];
for (const rel of targets.sort()) {
  const abs = path.join(ROOT, rel);
  failures.push(...scanText(fs.readFileSync(abs, "utf8"), rel));
}

if (failures.length) {
  console.error("✗ Public build leak check failed:\n" + failures.join("\n"));
  process.exit(1);
}

console.log(`PASS check-public: zero local leakage across ${targets.join(", ")} + syntax valid`);
