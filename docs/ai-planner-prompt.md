# AI Daily Planning Prompt & Companion Agent Skill

> [简体中文版](./ai-planner-prompt.zh-CN.md)

Help any chat AI (ChatGPT, Claude, etc.) or local coding/knowledge agent (Claude Code, Codex, OpenClaw, etc.) understand **Nautilus Spiral** time-consumption data and generate realistic, syntax-ready daily work schedules.

---

## 1. One-Click Chat AI Workflow (Recommended)

Nautilus Spiral includes a built-in **one-click AI planning prompt** that packages your last 30 days of real time-consumption data (median wake/wrap-up, peak 3-hour window, category estimate multipliers, multi-day rollovers, and AI parallelism) alongside today's or tomorrow's fixed events, tasks, and remaining capacity:

- **Command Palette**: run **`Copy AI daily planning prompt for today (with time profile)`** or **`Copy AI daily planning prompt for tomorrow (with time profile)`**
- **Spiral Review header**: click **`🗓 Copy AI Plan Prompt`**
- **Long-Range Overview header**: click **`🗓 AI Plan`**
- **Settings**: **Settings → Review & timing → AI daily planning prompt & local Agent Skill**

Paste the copied prompt into any AI chat, fill in your optional constraints at the bottom (Section 5), and paste the resulting Markdown block directly back into today's daily note.

### Standalone Generic Prompt Template (for manual pasting)

If you prefer pasting a raw daily note or review digest manually, prepend these instructions:

```markdown
Act as a realistic daily work planner. Read the Obsidian Nautilus Spiral time data below and build an executable plan for my day:

[How to interpret the data]
1. Fixed events (`- HH:MM-HH:MM ...`) and calendar items are immovable; `[#A]` marks mainline tasks (keep 1–3); `🤖` marks AI-parallel subtasks that do not consume my continuous human focus capacity.
2. `- ⏱ HH:MM–HH:MM · total Xm` records actual duration; a category multiplier like `×1.5` means it historically takes 50% longer than estimated—scale or split accordingly.
3. Hours before the daily note cutoff belong to the previous day (`+1 HH:MM`).

[Planning rules]
1. Subtract fixed events and elapsed hours first, then leave a 15–20% buffer inside my remaining capacity; explicitly defer or trim tasks that overflow.
2. Put `[#A]` mainline tasks in my peak focus window and break multi-day rollovers into a concrete <=45m first step.
3. Separate uninterrupted human focus blocks from work I can delegate as `🤖` AI subtasks.
4. End with a copy-ready Markdown block strictly using Nautilus Spiral syntax (`- TODO [#A] ... 45m`, `- TODO HH:MM ... 30m`, indented `- [ ] sub-step`).

[My time data & current tasks]
(Paste your daily note, review summary, or recent history here)
```

---

## 2. Companion Skill for Local AI Agents (Claude Code / Codex / OpenClaw)

Install the repository's [skills/nautilus-spiral-planner/SKILL.md](../skills/nautilus-spiral-planner/SKILL.md), or click **Copy Skill (SKILL.md)** in **Settings → Review & timing** / the Command Palette and save it to `.claude/skills/nautilus-spiral-planner/SKILL.md` (or `.codex/skills/nautilus-spiral-planner/SKILL.md` / `CLAUDE.md` / `AGENTS.md`).

When Obsidian is running, the Skill uses `obsidian eval` to call `getAiPlanningContext({ offset })` in a single shot (cutting agent tokens & latency by 5–10x while staying 100% consistent with the UI); when offline, it falls back to reading daily notes and plugin caches directly:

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

## 3. Example Input & Output

### Sample Profile Summary
- Median real rhythm: `09:40 → 23:15` (configured `07:00–24:00`)
- Peak 3h window: `10:00–13:00`
- Category multipliers: `#writing ×1.55 (6)`, `[[API-Refactor]] ×1.25 (4)`
- 3-day rollover: `Draft quarterly review outline`
- Today's fixed events: `14:00-15:00 Product review`, `17:30-18:00 Sync`

### AI-Generated Plan (ready to paste into today's note)
```markdown
- TODO [#A] Finish landing page copy #writing 1h15m (45m ×1.55 calibrated)
	- [ ] Draft the 3 hero headlines and comparison table first
- TODO [#A] [[API-Refactor]] Extract auth middleware 1h
	- 🤖 Have Claude draft edge-case unit tests and migration checklist
- TODO Draft quarterly review outline 30m (first step: list 5 key facts only)
- TODO 16:30 Reply to partner email 20m
```
