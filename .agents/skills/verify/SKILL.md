---
name: verify
description: Nautilus Spiral 施工交付默认闭环（可修可复测）。凡修改源码、样式、协议、构建脚本、服务端函数或测试，向用户汇报完成或执行 `gh pr ready` 前必须加载并跑完本 Skill。
---

# Verify Closed Loop (`nautilus-spiral`)

本 Skill 是施工交付默认闭环（可修可复测），由 [scripts/verify-loop.mjs](../../../scripts/verify-loop.mjs) 驱动，与人类终端共用同一套确定性门禁。

## 1. 内循环：按改动自动路由快验

```sh
npm run verify:fast
```

调试路由命中可用干跑模式：

```sh
node scripts/verify-loop.mjs --mode fast --dry-run --json
```

完整输出只写入系统临时目录（`summary.json` 与分步日志，自动清理仅保留最近 10 份），终端仅打印精简 Scorecard、耗时、`topErrors`（剥离 ANSI 码并合并 stdout/stderr 保序）、产物摘要与日志路径。非默认分支默认汇总 `base...HEAD` 与工作区改动的并集（单步调试可加 `--worktree-only`）；默认分支存在未提交改动时输出 `WARN` 并置 `flags.dirtyOnDefaultBranch`。`fast` 命中 `bundle-*` 且改动涉及 `src/`/`esbuild.config.mjs` 或缺 `main.js` 时会自动前置 `build`。

## 2. 条件触发项

- **`flags.coreBundleChanged === true`**（涉及 `src/core/**`、`src/protocol/**`、`src/i18n/**`、`src/entry-core.js`）：发布核心变动时，提示在下游 `nautilus-spiral-app` 执行 `./scripts/sync-core.sh` 同步只读 `nautilus-core.js` 与黄金夹具。
- **`flags.contractGuardRequired === true`**（涉及 `src/protocol/**`、`src/storage/**`、`src/host/**`）：联动全局 `contract-guard` 核对 `plugin.api` v1、`clientBridge`、`HostAdapter` 与跨平台换行/路径守卫。
- **`flags.uiChanged === true`**：确认 `lint:design` 通过；若改动布局或主题，补充真实视图检查并注明未测平台（如未在 Windows 实机验证）。

## 3. 交卷前全量门禁

```sh
npm run verify:full
```

固定执行：`lint`（已内嵌 `lint:design`，不重复跑）→ `typecheck` → `build` → `build:local`（仅本机存在 `src/entry-local.js` 时执行，否则优雅 `SKIP`）→ `build:core` → `check:release` → `check:public` → `test` → `git diff --no-ext-diff --check`（有暂存则加 `--cached`）。

## 4. 自修与止损

- 任一步失败：读取对应 `.log` 与首个错误 → 定位根因 → 最小修复 → 重跑。
- 最多 **2 轮**自修；仍未通过立即停手并附日志路径汇报。
- **严禁**删除测试、放宽 lint 规则、手改 `main.js`/`styles.css`、添加无理由 suppress，或将本机忽略文件混入公开提交。
