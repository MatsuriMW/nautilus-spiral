#!/bin/zsh
# 维护者用：仓库 src/ 为唯一源码正本（SSOT）。
# 执行双目标构建：
#   1) eslint 静态检查
#   2) build 公开版 (src/entry-public.js -> ./main.js + ./styles.css) + check:public 防泄漏校验
#   3) build:local 本机版 (src/entry-local.js -> .build/local/) + 同步到主库插件目录并热重载 Obsidian
#   4) 跑全量单测与集成测试
#   5) 若公开版 main.js / styles.css 有改动则升级版本号、复跑全量测试、红线脱敏检查、安全暂存并推送（触发 GitHub Actions 发 Release）
# 用法：./sync.sh "改了什么 MAT-xx"      说明里某一行的末尾写 #minor / #major 升大版本（1.0.3 → 1.1.0 / 2.0.0）
set -e
R="${0:A:h}"
MSG="${1:-同步}"
cd "$R"

eval "$(python3 - "$R" <<'PY'
import json, os, shlex, sys
root = sys.argv[1]
cfg = {}
p = os.path.join(root, ".local-sync.json")
if os.path.exists(p):
    try:
        cfg = json.load(open(p, encoding="utf-8")) or {}
    except Exception:
        cfg = {}
src = os.environ.get("NAUTILUS_SPIRAL_SRC") or cfg.get("vaultPluginDir") or os.path.expanduser(
    "~/Library/Mobile Documents/iCloud~md~obsidian/Documents/马自立/.obsidian/plugins/nautilus-spiral"
)
vault = os.environ.get("NAUTILUS_VAULT_NAME") or cfg.get("vaultName") or "马自立"
print(f"SRC={shlex.quote(src)}")
print(f"VAULT_NAME={shlex.quote(vault)}")
PY
)"

sync_vault_and_reload() {
  mkdir -p "$SRC"
  cp .build/local/main.js "$SRC/main.js"
  cp .build/local/styles.css "$SRC/styles.css"
  cp manifest.json "$SRC/manifest.json"
  if [ -n "$VAULT_NAME" ]; then
    obsidian "vault=$VAULT_NAME" plugin:reload id=nautilus-spiral || true
  fi
}

npm run lint
npm run build
npm run build:local
npm run check:public
npm test
sync_vault_and_reload

if ! git diff --quiet HEAD -- main.js styles.css 2>/dev/null || [ -n "$(git status --porcelain main.js styles.css)" ]; then
  python3 - "$MSG" "$SRC/manifest.json" <<'PY'
import json, os, re, sys
msg, vault_manifest = sys.argv[1], sys.argv[2]
m = json.load(open("manifest.json", encoding="utf-8"))
major, minor, patch = (int(x) for x in m["version"].split("."))
if re.search(r"#major\s*$", msg, re.M): major, minor, patch = major + 1, 0, 0
elif re.search(r"#minor\s*$", msg, re.M): minor, patch = minor + 1, 0
else: patch += 1
new_ver = f"{major}.{minor}.{patch}"
m["version"] = new_ver
text = json.dumps(m, indent=2, ensure_ascii=False) + "\n"
open("manifest.json", "w", encoding="utf-8").write(text)
open(vault_manifest, "w", encoding="utf-8").write(text)

v = json.load(open("versions.json", encoding="utf-8"))
v[new_ver] = m["minAppVersion"]
open("versions.json", "w", encoding="utf-8").write(json.dumps(v, indent=2) + "\n")

pkg = json.load(open("package.json", encoding="utf-8"))
pkg["version"] = new_ver
open("package.json", "w", encoding="utf-8").write(json.dumps(pkg, indent=2, ensure_ascii=False) + "\n")

if os.path.exists("package-lock.json"):
    lock = json.load(open("package-lock.json", encoding="utf-8"))
    lock["version"] = new_ver
    if isinstance(lock.get("packages"), dict) and "" in lock["packages"]:
        lock["packages"][""]["version"] = new_ver
    open("package-lock.json", "w", encoding="utf-8").write(json.dumps(lock, indent=2, ensure_ascii=False) + "\n")

lic_path = "src/core/license.js"
if os.path.exists(lic_path):
    today = __import__("datetime").date.today().isoformat()
    lic_txt = open(lic_path, encoding="utf-8").read()
    lic_txt2 = re.sub(r'(export const PRO_BUILD_DATE = ")[^"]*(")', rf'\g<1>{today}\g<2>', lic_txt)
    if lic_txt2 != lic_txt:
        open(lic_path, "w", encoding="utf-8").write(lic_txt2)

print("版本号 →", new_ver)
PY
  # 用新版本号重新打双目标、发布前校验、防泄漏检查、复跑全量测试并同步主库
  npm run build && npm run build:local && npm run check:release && npm run check:public && npm test
  sync_vault_and_reload
else
  npm run check:release
fi

python3 "$HOME/claude/obsidian-plugins/redact.py" "$R" --check

if [ -n "$(git status --porcelain -- assets)" ]; then
  echo "⚠ 注意：检测到未暂存的 assets/ 改动，已跳过暂存以保护历史素材工作区。"
fi
git add -- . ':!assets'
git diff --cached --quiet && { echo "没有改动"; exit 0; }
git commit -q -m "$MSG"
git push -q
echo "已推送：$(git log -1 --format='%h %s')"
