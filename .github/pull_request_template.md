## Summary / Intent Contract

- 说明本次改动解决的问题、预期行为及落层（`src/core/` / `src/protocol/` / `src/host/` / `src/storage/` / `src/plugin/` / `src/ui/` / `src/styles/`）。
- 遵循语义化分支与单一主题、结构完整的 PR 规范：只修根因、收口旧路径，不混入无关改动，也不为凑小 diff 拆出半成品或外围补丁。

## Redline Checklist (`CONTRIBUTING.md`)

- [ ] 未手改生成的 `main.js` 或 `styles.css`（允许包含必要的测试、配套文件与构建重生成的产物）
- [ ] `src/core/`、`src/i18n/`、`src/protocol/` 零 Obsidian / DOM / Node 依赖，且零循环依赖
- [ ] `src/i18n/zh.js` 与 `src/i18n/en.js` 键名与占位符 100% 对等
- [ ] 与 Agent Deck 共存时对 `autoKeys` / `🤖` 任务保持只读（不写人工计时或 `- ⏱`）
- [ ] 外部日历（macOS / Google Calendar / iCal）仅只读拉取不反向写回
- [ ] 样式走 `src/styles/` `--naut-*` 令牌且零 `!important`，视图表零 `.theme-dark`；防抖走 `_renderSeq`
- [ ] 零个人路径、私人数据或本地私有信息泄露；新增 `test/*.test.cjs` 已登记到 `scripts/run-tests.mjs`

## Verification

- [ ] `npm run lint && npm run typecheck && npm run build && git diff --exit-code -- main.js styles.css && npm run check:release && npm run check:public && npm test`

## Uncovered / Manual Verification Notes

- 注明实测平台及未覆盖空白（如 Windows / Obsidian 真机或 Widget 实测）。
