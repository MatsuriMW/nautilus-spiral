# Contributing to Nautilus Spiral

Thank you for your interest in contributing to **Nautilus Spiral**!

## Licensing & Contributor Agreement

The open-source codebase in this repository is licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** (see [LICENSE](LICENSE)).

To ensure the project can continue offering both the open-source Obsidian plugin and commercially distributed **Nautilus Spiral Pro** builds / the upcoming standalone **iOS** edition without licensing conflicts, **by submitting a pull request or patch to this repository, you agree to grant the project maintainer (`MatsuriMW`) a perpetual, worldwide, non-exclusive, royalty-free, irrevocable license** to use, reproduce, modify, distribute, and sublicense your contribution under both `AGPL-3.0-or-later` and commercial/proprietary terms.

You retain full copyright to your own code. If a change only touches community docs, translations, or bug reports, the same lightweight rule keeps everything simple without separate CLA paperwork.

## Development Workflow

1. Edit source files under `src/` (never hand-edit generated `main.js` or `styles.css`).
2. Keep `src/core/`, `src/i18n/`, and `src/protocol/` free of Obsidian, DOM, and Node dependencies.
3. Keep `src/i18n/zh.js` and `src/i18n/en.js` key/placeholder parity 100% aligned.
4. Before opening a PR, run the full validation gate:

```sh
npm run lint && npm run typecheck && npm run build && npm test
```

---

# 贡献指南（中文简版）

欢迎向 **Nautilus Spiral** 提交 PR 与建议！

本仓库公开源码采用 `AGPL-3.0-or-later` 协议。为保证项目能够同时维护开源桌面插件与 **Nautilus Spiral Pro / 后续独立 iOS 版** 商业发行，向本仓库提交 Pull Request 即表示你同意授权维护者（`MatsuriMW`）以非独占、永久、全球免版税方式在 `AGPL-3.0-or-later` 及商业/闭源衍生版本中使用并分发该贡献内容（你仍保留自己代码的完整著作权）。提交前请先跑通 `npm run lint && npm run typecheck && npm run build && npm test`。
