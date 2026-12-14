# AI 日工作规划配套提示词与 Agent Skill

> [English version](./ai-planner-prompt.md)

让任意聊天 AI（ChatGPT / Claude / DeepSeek 等）或本地 Agent（Claude Code / Codex / OpenClaw 等）直接读懂 **Nautilus Spiral（螺旋日程）** 的时间消费数据，并基于你的真实作息、估时偏差与当日剩余容量规划可执行的工作安排。

---

## 一、聊天 AI 一键用法（最省事）

插件已内置**「一键复制 AI 规划上下文」**，会自动打包你近 30 天的时间消费画像（真实起止中位、高产 3 小时窗、分类估时倍率、连续顺延项、AI 并行均值）以及今日 / 明日固定事件与待办容量：

- **命令面板**：运行 **`复制给 AI 规划今日日程（含时间消费画像）`** 或 **`复制给 AI 规划明日日程（含时间消费画像）`**
- **螺旋复盘顶栏**：点击 **`🗓 复制 AI 规划提示词`**
- **长程纵览顶栏**：点击 **`🗓 AI 规划`**
- **插件设置**：**设置 → 复盘与计时 → AI 日工作规划提示词 & 本地 Agent Skill**

复制后直接粘贴进任意 AI 对话窗口，并在末尾第 5 节补一句今天必须完成的事或精力状态，AI 输出的代码块可直接贴回今日日记。

### 通用独立提示词模板（手动粘贴日记时使用）

如果你手头只有一篇日记或复盘摘录，也可以直接复制下面这段作为前置指令：

```markdown
请作为我的务实日程规划助手，帮我阅读下面来自 Obsidian Nautilus Spiral（螺旋日程）的时间消费数据，并规划接下来的日工作安排：

【如何解读数据】
1. 固定事件（`- HH:MM-HH:MM ...`）和日历项不可移动；`[#A]` 是核心主线（每天最多 1–3 件）；`🤖` 为 AI 并行子任务，不占用我的连续专注容量。
2. `- ⏱ HH:MM–HH:MM · 共 Xm` 是实际耗时；若某类任务历史偏差倍率为 ×1.5，说明通常比预估多花 50% 时间，请按倍率校准或拆小。
3. 凌晨早于换日分界的时间属于前一天（标记为 `次日 HH:MM`）。

【规划准则】
1. 先扣除固定事件与已过去时段，按真实起止习惯在剩余容量里留出 15–20% 缓冲；排不下的任务明确建议推迟或缩范围。
2. 把 `[#A]` 主线放在高产时段；连续顺延多天的任务拆成 ≤45m 的具体第一步。
3. 区分需要我连续专注的块，以及适合交给 `🤖` AI 并行处理的部分。
4. 最后输出一段可直接粘贴进 Obsidian 日记的螺旋日程代码块（使用 `- TODO [#A] ... 45m`、`- TODO HH:MM ... 30m`、缩进 `- [ ] 子步骤`）。

【我的时间数据与当前待办】
（在此粘贴你的今日日记、复盘摘要或近期记录）
```

---

## 二、本地 AI Agent 配套 Skill（Claude Code / Codex / OpenClaw）

如果你平时用本地编程 / 知识库 Agent，可直接安装仓库自带的 [skills/nautilus-spiral-planner/SKILL.md](../skills/nautilus-spiral-planner/SKILL.md)，或在插件「设置 → 复盘与计时」/ 命令面板点击 **`复制 AI 日程规划 Skill（SKILL.md）`**，保存到 `.claude/skills/nautilus-spiral-planner/SKILL.md`（或 `.codex/skills/nautilus-spiral-planner/SKILL.md` / `CLAUDE.md` / `AGENTS.md`）。

当 Obsidian 正在运行时，Skill 会优先走 `obsidian eval` 调用 `getAiPlanningContext({ offset })` 一步拿取与界面同口径的结构化上下文（省去手啃 400 天缓存的 Token 消耗）；离线时自动回退直读日记与 JSON 缓存：

````markdown
---
name: nautilus-spiral-planner
description: Read Obsidian Nautilus Spiral daily notes and plugin JSON caches (`overview-cache.json`, `overview-meta.json`, `data.json`, `game-log.json`) or query the live plugin API to interpret historical time consumption and produce realistic daily work plans in Nautilus Spiral Markdown syntax.
---

# Nautilus Spiral Planner Skill

## 1. Fast Path (Preferred When Obsidian CLI Is Available)
When Obsidian is running and the `obsidian` CLI is available, prefer fetching the plugin's pre-computed, UI-identical planning context instead of scanning 400 days of JSON manually:
- Today (`offset: 0`):
  `obsidian vault=<vaultName> eval code="JSON.stringify(await app.plugins.plugins['nautilus-spiral']?.getAiPlanningContext?.({ offset: 0 }))"`
- Tomorrow (`offset: 1`, automatically hydrates external calendar events):
  `obsidian vault=<vaultName> eval code="JSON.stringify(await app.plugins.plugins['nautilus-spiral']?.getAiPlanningContext?.({ offset: 1 }))"`

The returned object contains `{ generatedAt, timezone, targetDate, targetLabel, isToday, now, window, capacity, hasNote, coverage, history, reviewSummary, prompt }` (`coverage` reports `{ windowDays, recordedDays, humanTimedDays }`). You can answer directly from `history`, `capacity`, and `prompt`, and read only the target day's Markdown note if extra line-level context is needed.
- **Fallback triggers**: If `obsidian eval` returns a non-zero exit code (e.g. exit `134` in sandboxed environments where Electron IPC is blocked), empty stdout / `undefined`, invalid JSON, or a mismatched `targetDate`, immediately fall back to Section 2 offline direct-file reading without retrying or erroring.
- **Read-only side-effect boundary**: `getAiPlanningContext` only populates in-memory calendar/overview caches when missing and **never** creates or modifies daily notes or `data.json`.

## 2. Offline / Direct File Fallback (Plugin JSONs Are READ-ONLY)
Inside the user's Obsidian vault (`<vault>`):
- **Plugin config & caches**: `<vault>/<configDir>/plugins/nautilus-spiral/` (usually `.obsidian/plugins/nautilus-spiral/`):
  - `data.json` (**READ-ONLY**, never modify):
    - `config.folder` (daily note folder), `config.format` (Moment date format, e.g. `YYYY-MM-DD` or `YYYY_MM_DD`), `config.dayStart`, `config.dayEnd` (**in hours** — `dayEnd = 32` is valid and means `+1 08:00` next morning), `config.dayCutoff` (hour `0..23`), `config.defaultDur`, `config.splitTasks`
    - `state.workLog` (`workLog[dayKey][taskKey] = [[startMin, endMin | null], ...]` in **minutes from 00:00**; `null` means an active/unclosed timer—never subtract `null` or assume uninterrupted focus since `startMin`), `state.pinnedTasks`
  - `overview-cache.json` (`v: 3`, caches **past** days only, up to 400 days — **today is never cached**, and entries may lag behind recent note edits; `mtime` is **epoch milliseconds**, and `line` across `segs`/`pts`/`open`/`est` is **0-based**, so add `1` for human line numbers; always check latest date, `has`, and `mtime`):
    - `entries["YYYY-MM-DD"].summary`:
      - `segs`: `[{ a, b, k, l, line }]` — `a`/`b` are **minutes from 00:00** (`>= 1440` occurs before `dayCutoff` or in explicit cross-midnight ranges such as `22:00-01:30`); `k` in `main | plan | unplan | event | game | ai` (**guard**: older cache rows under `unplan` may still carry `🤖` in `l`—exclude `l` containing `🤖` when summing human focus)
      - `pts`: `[{ t, k, l, line, hasSeg, isAi? }]` — completion timestamps in minutes (`k`: `mainDone | done`)
      - `ai`: `[[a, b]]` — deduplicated AI wall-clock spans (do **not** sum `summary.ai`, `segs[k=ai]`, and inline `- ⏱` spans together); `aiSessions`: raw logged session/segment counter (check for outlier values before interpreting)
      - `mainTotal`, `mainDone`, `main`: mainline items; `open`: unfinished items `{ l, line, p?, est? }`
      - `est`: `[{ l, est, act, line }]` — comparable estimate vs actual minutes for completed human tasks (may be `[]`)
  - `overview-meta.json` (`v: 1`):
    - `ratings[YYYY-MM-DD]` (`1..5`), `notes[YYYY-MM-DD]`, `phases`, `ctx` (special context spans), `exps` (rhythm experiments), `goals` (`start`, `end`, `mainFrom`, `mainTo`) (any field may be empty)
  - `game-log.json` (`v: 2`, optional): `days[dayKey] = [[startMin, endMin, name]]`
- **Daily notes**: `<vault>/<config.folder>/<formatted-date>.md`

## 3. Journal Markdown Semantics
- **Human keywords**: `TODO`/`LATER`/`[ ]` (open), `DOING`/`[/]` (active), `PAUSED` (paused, still occupies schedule), `WAITING`/`SUSPENDED` (parked, zero capacity), `DONE`/`[x]` (done), `CANCELLED`/`FAILED`/`[-]` (dropped). Note: `TODO` is case-insensitive.
- **Agent Deck workflow states**: `TOREVIEW` (awaiting human review), `NEEDOK` (awaiting human permission), `QUEUED`, `HITLIMIT`, `ERRORED`, `DELEGATED` — non-consuming for human focus capacity, though `TOREVIEW` / `NEEDOK` may warrant a short human review slot.
- **Fixed events**: `- 09:30-10:00 Standup` (immovable).
- **Time-pinned / scheduled to-dos**: `- TODO 15:00 Reply to client 20m` or `- TODO 15:00-15:30 Task`.
- **Mainline**: `[#A]` (top 1–3 priorities; `[#B]`/`[#C]` are secondary).
- **Actual spans**: `- ⏱ HH:MM–HH:MM · 共 Xm` / `total Xm` indented beneath a task. When paused/interrupted, wall-clock span can exceed active sum (`共 Xm` / `total Xm`)—use active `共 Xm` for effort duration and the interval union of spans for clock coverage, never double-counting; if a human line carries AI token tags or an indented `🤖` child, do not fold `🤖` machine time into human focus minutes.
- **AI parallel items**: lines containing `🤖` are AI-assisted/delegated work; do **not** add human estimates or manual `- ⏱` blocks to pure `🤖` entries.
- **Day cutoff & overnight**: times earlier than `dayCutoff` (or explicit cross-midnight ranges ending after 24:00) belong to that journal day (`a >= 1440` or `b > 1440` in `overview-cache.json`).

## 4. Planning Workflow & Guardrails
1. Try the **Fast Path** (`getAiPlanningContext`) first; fall back to `data.json` + `overview-cache.json` + `overview-meta.json` when offline, always checking cache freshness (`latest date`, `has`, `mtime`) and reading today's (plus missing/stale recent) daily notes directly.
2. Distinguish all-record `first`/`last` bounds (which include AI/events/points) from **human-only** segment bounds; never infer sleep schedule directly from `first`/`last`.
3. Find the busiest 3-hour human window from `segs` (`k` in `main/plan/unplan`, excluding any `l` containing `🤖`). If fewer than 5 days in the window have human timed records (`humanTimedDays < 5`, `peakConfidence === "low"`), downgrade the peak 3-hour window to a low-confidence reference rather than treating a single long day as an established habit.
4. Compute estimate calibration (`sum(act) / sum(est)`) from `est`; if `est` is empty, report insufficient calibration samples and use historical category actual medians (from `segs`) or explicit **temporary budgets**.
5. Identify recurring `open` tasks across recent days after stripping carry-over suffixes (`← YYYY-MM-DD`) and status prefixes; mark semantic/reworded matches as candidates rather than exact repeats.
6. Propose a realistic schedule:
   - Keep fixed events untouched and reserve a **15–20% capacity buffer**. When computing capacity offline without the Fast Path, merge overlapping fixed events via **interval union** before subtracting from `[max(now, dayStart), dayEnd]`, and count `PAUSED` tasks as still occupying schedulable demand (while `WAITING`/`SUSPENDED` and pure `🤖` entries consume zero human capacity).
   - Place **1–3 `[#A]` mainlines** inside the peak window; split chronic rollovers into a `<= 45m` first step.
   - Account for tasks already completed today (energy already spent) and active `meta.ctx` / `meta.exps` / recent notes.
   - Separate existing open-task advice (keep / wrap up / defer) from new items so pasting the Markdown block into today's note never duplicates capacity.
7. **Never** edit `data.json`, **never** rewrite past `- ⏱` records, and ask the user before modifying a daily note.
````

---

## 三、输出示例

### 输入摘要（自动生成或本地读取）
- 真实作息中位：`09:40 → 23:15`（默认设置 `07:00–24:00`）
- 高产 3 小时窗：`10:00–13:00`
- 分类偏差：`#写稿 ×1.55 (6)`、`[[接口重构]] ×1.25 (4)`
- 连续顺延 3 天：`整理季度复盘提纲`
- 今日固定事件：`14:00-15:00 产品评审`、`17:30-18:00 同步`

### AI 规划输出（可直接复制进今日日记）
```markdown
- TODO [#A] 完成首页文案终稿 #写稿 1h15m（原估 45m ×1.55 校准）
	- [ ] 先写出三屏核心标题与对照表
- TODO [#A] [[接口重构]] 拆分鉴权中间件 1h
	- 🤖 让 Claude 先生成边界单测与迁移清单
- TODO 整理季度复盘提纲 30m（拆出第一步：只列 5 条关键事实）
- TODO 16:30 回复外部合作邮件 20m
```
