# Contributing to Nautilus Spiral

Thank you for your interest in contributing to **Nautilus Spiral**!

## Licensing & Contributor Agreement

The open-source codebase in this repository is licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** (see [LICENSE](LICENSE)).

To ensure the project can continue offering both the open-source Obsidian plugin and commercially distributed **Nautilus Spiral Pro** builds / the upcoming standalone **iOS** edition without licensing conflicts, **by submitting a pull request or patch to this repository, you agree to grant the project maintainer (`MatsuriMW`) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable license** to use, reproduce, modify, distribute, and sublicense your contribution under both `AGPL-3.0-or-later` and commercial/proprietary terms.

You retain full copyright to your own code. If a change only touches community docs, translations, or bug reports, the same lightweight rule keeps everything simple without separate CLA paperwork.

## Development Workflow

1. Edit source files under `src/` (never hand-edit generated `main.js` or `styles.css`; run `npm run build` to regenerate them).
2. Use a semantic lowercase `kebab-case` branch name (`<type>/[<issue>-]<verb-object>`, omitting `<issue>-` when there is no issue ID; `<type>` is `feat`/`fix`/`perf`/`refactor`/`docs`/`chore`) and organize each PR as a single-theme, structurally complete change—fix root causes and clean up superseded paths rather than splitting half-finished contracts or piling on workarounds just to keep diffs small. Open with `--draft` until local checks pass, describe scope, layers, and exact verification commands in the PR body, and address review feedback with follow-up commits on the same branch.
3. Register any new `test/*.test.cjs` file in `scripts/run-tests.mjs`.
4. Before opening or marking a PR ready, run the full validation gate:

```sh
npm run lint && npm run typecheck && npm run build && git diff --exit-code -- main.js styles.css && npm run check:release && npm run check:public && npm test
```

## Architecture & Review Redlines

- **Layer Boundaries**: Keep `src/core/`, `src/i18n/`, and `src/protocol/` free of Obsidian, DOM, and Node dependencies with zero circular imports. Restrict Node, Electron, and OS CLI access to `src/host/`. Keep `src/ui/` and `src/plugin/nautilus-spiral.js` focused on presentation and thin orchestration (no caller-side data re-cleaning, no magic `setTimeout` race masks — use `_renderSeq`, and use `observeStableWidth()` in `src/ui/dom-helpers.js` for `ResizeObserver`).
- **Ownership & Read-Only Boundaries**: Markdown daily notes remain the sole task and schedule source of truth. When coexisting with Agent Deck, AI-managed `autoKeys` / `🤖` items are read-only in Nautilus Spiral — never write manual timers or `- ⏱` onto them. External calendars (macOS Calendar, Google Calendar, and iCal subscriptions) are read-only pull only and never written back.
- **Cross-Platform, i18n, Styling & Hygiene**: Preserve original `\r\n`/`\n` line endings by recording the original delimiter before `splitLines()` (which strips CRLF) and reapplying it when joining, with `stripCr()` / `withLineCr()` for line-level helpers, normalize paths via `normPath()`, pass `windowsHide: true` on child processes, and never hardcode `.obsidian`. Keep `src/i18n/zh.js` and `src/i18n/en.js` key/placeholder parity 100% aligned. Style via `src/styles/` `--naut-*` tokens with zero `!important` and no `.theme-dark` overrides in view stylesheets. Never commit personal machine paths or private data.

## Review Focus

- **Cross-repo core contract**: Changes under `src/core/` or `src/protocol/` feed `npm run build:core` (`nautilus-core.js`) consumed by `nautilus-spiral-app` — check DTO/RPC backward compatibility, and keep `npm run check:public` clean of `@local` markers or retired local-only symbols (`check:public` scans `main.js`, `styles.css`, `README*.md`, `docs/*.md`, and `.build/core/nautilus-core.js` when built — run `npm run build:core` first locally; `verify:full` does this automatically).
- **Semantic ownership & round-trip safety**: Confirm Agent Deck `autoKeys` / `🤖` entries and external calendars remain strictly read-only, CRLF/LF delimiters survive `splitLines()` / `stripCr()` / `withLineCr()` edits, and paths pass through `normPath()`.
- **Async UI races**: Watch for stale async renders missing `_renderSeq` guards or replacing `observeStableWidth()` with fixed `setTimeout` delays.
- **Skip during review**: Generated `main.js`, `styles.css`, and `package-lock.json`.

---

# 贡献指南（中文简版）

欢迎向 **Nautilus Spiral** 提交 PR 与建议！

本仓库公开源码采用 `AGPL-3.0-or-later` 协议。为保证项目能够同时维护开源桌面插件与 **Nautilus Spiral Pro / 后续独立 iOS 版** 商业发行，向本仓库提交 Pull Request 即表示你同意授权维护者（`MatsuriMW`）以非独占、永久、全球免版税方式在 `AGPL-3.0-or-later` 及商业/闭源衍生版本中使用并分发该贡献内容（你仍保留自己代码的完整著作权）。提交前请使用语义化英文小写 `kebab-case` 分支并保持单一主题、结构完整的 PR（未全绿前加 `--draft`，不为凑小 diff 拆出半成品或外围补丁）、严禁手改 `main.js`/`styles.css`、遵守零宿主核心与只读边界（Agent Deck `autoKeys`/`🤖` 任务与外部日历只读）、保持 `zh`/`en` 对等与 `--naut-*` 样式令牌，并先跑通 `npm run lint && npm run typecheck && npm run build && git diff --exit-code -- main.js styles.css && npm run check:release && npm run check:public && npm test`。
