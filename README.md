> **This project is still in an early stage and iterating rapidly, so there may be bugs or rough edges in the experience. Feedback and contributions are very welcome — feel free to open an [Issue](https://github.com/MatsuriMW/nautilus-spiral/issues) or [PR](https://github.com/MatsuriMW/nautilus-spiral/pulls), share feedback in the [Community](#community), or email me at [matsuriismywaifu@gmail.com](mailto:matsuriismywaifu@gmail.com).**

<div align="center">

<img src="assets/hero-banner.en.svg" width="100%" alt="Nautilus Spiral — Daily-note-driven spiral day planner for Obsidian" />

<br />

**English** · [简体中文](README.zh-CN.md)

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-3b82f6.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MatsuriMW/nautilus-spiral?color=ef5b5b&label=release)](https://github.com/MatsuriMW/nautilus-spiral/releases)

[**Install**](#quick-start-install--use) · [What's New](#whats-new) · [Nautilus Spiral for iOS](#nautilus-spiral-for-ios) · [Nautilus Spiral Pro](#nautilus-spiral-pro) · [Documentation (Wiki)](https://github.com/MatsuriMW/nautilus-spiral/wiki/Home.en) · [Works with Agent Deck](#works-with-agent-deck) · [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist) · [Community](#community) · [X (@Matsurimywaifu)](https://x.com/Matsurimywaifu)

</div>

<p align="center">
  <img src="./assets/hero-showcase.png" width="840" alt="Nautilus Spiral showcase: refreshed 2D sidebar with Pomodoro and Up next list, Main Spiral 2.5D workload relief view, and 30-day Multi-Day Concentric Dial 2.5D relief" />
</p>
<p align="center"><sub><b>At a glance</b> — Refreshed 2D sidebar (left), Main Spiral 2.5D workload relief (center), and 30-day Multi-Day Concentric Dial 2.5D relief (right).</sub></p>

Turn today's daily note into a spiral timeline: fixed events stay pinned to their times, and to-dos flow automatically from "now" into the free gaps by list order and estimated duration. As the day moves on, unfinished tasks shift forward and the capacity bar tells you at a glance whether today still fits.

The interface switches automatically between English and Chinese based on Obsidian's language setting.

<p align="center">
  <img src="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-search-cycle.webp" width="840" alt="Long-Range Overview live search-as-distribution across the 400-day timeline and 2.5D Cycle Spiral dual-track ticks" />
</p>
<p align="center"><sub><b>v2.14 Overview Interactions</b> — live search-as-distribution projected across all 7 surfaces alongside the 2.5D Cycle Spiral dual-track encoding (outer duration arcs × inner-rim log-scaled ticks).</sub></p>

<p align="center">
  <a href="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.mp4"><img src="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.gif" width="840" alt="Long-Range Overview hysteresis timeline drag and live Streamgraph demo (30s, silent)" /></a>
</p>
<p align="center"><sub>30s demo (silent): scrub the 400-day timeline window and focus cursor with real-time Streamgraph updates · click for the <a href="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.mp4">HD MP4 (fast global / CN mirror)</a></sub></p>

## Contents

- [What's New](#whats-new)
- [Nautilus Spiral for iOS](#nautilus-spiral-for-ios)
- [Nautilus Spiral Pro](#nautilus-spiral-pro)
- [What It Does](#what-it-does)
- [Quick Start: Install & Use](#quick-start-install--use)
- [Works with Agent Deck](#works-with-agent-deck)
- [Community](#community)
- [Feedback & Updates](#feedback--updates)

---

## What's New

Recent updates (including **v2.14**) introduce **Overview live search-as-distribution, Cycle Spiral dual-track ticks, and hysteresis timeline dragging**, **4 visual themes & cross-device support**, the **Focus view** (1-hour Focus Now / single-task focus, with a 2.5D unfold), **2.5D Workload Relief Views** (Main Spiral 2.5D terrain + Long-Range Overview Multi-Day Concentric Dial & Cycle Spiral 2.5D), the **Long-Range Overview Streamgraph** (Galaxy & Ink skins tracking how your project time, model tokens, AI assistants, and energy mix evolve over time), the **Long-Range Overview (multi-day history review workspace)**, **outer spiral callout labels**, **interactive segment & unrecorded-gap inspection**, a **compact schedule & label toolbar**, **embedded daily spirals** (`nautilus-spiral` code blocks), a **7-tab settings panel** (with a dedicated **Pro** tab, an estimate-first lightweight preset, and a dedicated **Review & timing** tab), a **bilingual interactive example & guide note**, and a **6-dimensional Spiral Review dashboard** (Day / Week / Month).

- **Long-Range Overview interactions (v2.14)**: Search inline by task title, `#tag`, `proj:`, or `agent:`/`@` to highlight distributions in place across all 7 surfaces (with a single-line matched-days / total duration / peak-week readout); Month/Quarter/Year Cycle Spirals combine outer duration arcs with inner-rim log-scaled ticks (notes, AI sessions, Pomodoros); the 400-day timeline supports rigid window dragging and hysteresis focus-cursor scrubbing.
- **4 visual themes, sidebar workflow & cross-device support**: Built-in **Paper / Parchment / Ink Dark / Vivid** visual themes; collapsible sidebar sections, multi-select task batch actions, hover-focus & `Alt+Click` right-split navigation, stable handwritten-journal Tidy with single undo, and a Day-3 schedule check-in card; tablet/mobile touch support (long-press menus, 2.5D pinch-zoom, zero-lookbehind iOS < 16.4 Safari compatibility) plus read-only merging of `.nautilus-spiral/ios-state` LWW sidecars from the companion iOS app.

- **Focus view (1h Focus Now · single-task focus)**: Click the crosshair icon in the Main Spiral header (or run **Toggle Focus Now view**) to unroll the spiral into a horizontal timeline from 15 minutes before now to 45 minutes after, with a one-line headline telling you what's running and how long until the next item. Right-click any task or event arc / outer label and pick **◎ Focus this task** to zoom the timeline to that item's full span, split into worked / planned sessions alongside linked AI sessions and overlapping items. With 2.5D on, entering and leaving focus plays a 3D unfold from spiral to timeline; the focus view can also be copied or exported as PNG.
- **2.5D Workload Relief Views**: Click the **2.5D** toggle in the Main Spiral header (right-click to switch Isometric / High-Angle camera) or inside **Long-Range Overview** (`Dial` / `Cycle`) to extrude human effort, concurrent AI sessions, Pomodoros, and daily note pulses into an interactive 3D relief with `1×–3×` / daily-total rulers, 360° turntable rotation, zoom/pan, double-click reset, and a `?` reading guide.
- [**Long-Range Overview (Multi-Day History Review)**](#long-range-overview-multi-day-history--rhythm-insights): Switch to **Overview** in the Spiral Review header or run **Open long-term history overview (dial / cycle spiral)** to unify up to 400 days of journals across integrated modules: **Toolbar & Timeline**, **Multi-Day Concentric Dial (2D / 2.5D)**, **Cycle Spiral (Week/Month/Quarter/Year · 2D / 2.5D)**, **Streamgraph (Galaxy / Ink)**, **Compare View**, **Selected Day & Time-Window Cards**, and **Findings, Insights & Persistence**.
- **Outer spiral callout labels**: Two-line detail cards and compact contour-aligned labels automatically stack along the spiral rim—or drop below the dial for lower-arc blocks—to stay collision-free even on dense multi-agent days.
- **Hover-linked inspection**: Hovering any task arc or hatched unrecorded gap highlights its leader line and reveals the exact time span, duration, and project summary in the top bar.
- **Unified sidebar & 6-dimensional review**: Toggle outer labels or switch custom schedule presets from the header toolbar, track combined human + AI collaboration time and tokens, and review estimation accuracy, time bills, 8-week calibration trends, 24-hour rhythms, and multi-day rollovers—or hand the review straight to your primary AI agent.

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/whats-new-labels-cards.png" width="420" alt="Two-line outer spiral label cards with color-coded bars, AI icons, time spans, and durations" />
      <br />
      <sub><b>Two-line outer label cards</b> — time span, duration, and status color at a glance</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/whats-new-hover-highlight.png" width="420" alt="Hovering a spiral segment highlights the arc and solid leader line while showing full details in the top bar" />
      <br />
      <sub><b>Hover-linked highlighting</b> — active arc, solid leader line, and top inspection bar</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/whats-new-contour-labels.png" width="420" alt="Compact contour-aligned outer spiral labels stacked cleanly alongside multi-ring AI activity arcs" />
      <br />
      <sub><b>Contour-aligned compact labels</b> — collision-free stacking on busy multi-session days</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/whats-new-unrecorded-bottom-label.png" width="420" alt="Hovering a hatched unrecorded stretch shows its span at the top, while lower-arc blocks place their callout below the spiral" />
      <br />
      <sub><b>Unrecorded-gap inspection &amp; bottom callouts</b> — adaptive label placement below the dial</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/whats-new-full-panel.png" width="420" alt="Full Nautilus Spiral sidebar showing compact schedule and label toggles, AI collaboration metrics, Pomodoro presets, outer spiral labels, and Up Next task list" />
</p>
<p align="center"><b>Refreshed sidebar view</b> — compact schedule &amp; label controls, live AI collaboration totals, Pomodoro bar, and unified "Up next" list.</p>

<p align="center">
  <img src="./assets/spiral-25d.png" width="420" alt="Main Spiral 2.5D workload relief view showing isometric/high-angle camera, 1×–3× intensity ruler, and extruded human + AI concurrency blocks" />
</p>
<p align="center"><b>Main Spiral 2.5D Workload Relief</b> — extrudes concurrent human + AI workload and Pomodoros into an interactive turntable relief with isometric/high-angle toggle, 360° rotation, zoom/pan, and a <code>?</code> reading guide.</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/focus-now-25d.png" width="420" alt="Focus Now 1h in 2.5D: the spiral unrolled into a horizontal timeline from 15 minutes before now to 45 minutes after, with a headline and task cards for the window" />
      <br />
      <sub><b>Focus Now (1h)</b> — just the hour in front of you: what's running and how long until the next item</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/focus-task-25d.png" width="420" alt="Single-task focus in 2.5D: timeline zoomed to the task's full span with worked and planned sessions and a linked AI session card" />
      <br />
      <sub><b>Single-task focus</b> — right-click ◎ Focus this task to see one item's sessions, actual time, and linked AI sessions</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/whats-new-review-dashboard.png" width="840" alt="6-dimensional Spiral Review dashboard with Day/Week/Month switcher, estimation accuracy, mainline fulfillment, human-AI parallel leverage, time bill breakdown, 8-week trend, 24-hour rhythm heatmap, and rollover list" />
</p>
<p align="center"><b>6-dimensional Spiral Review</b> — Day / Week / Month analytics for time distribution, 8-week estimate calibration, 24-hour rhythm, human-AI leverage, and one-click journal writeback or AI agent review.</p>

---

## What It Does

### Spiral Day Planner & Capacity at a Glance
- **12-hour spiral dial**: The outer ring starts your day and spirals inward to the end. Fixed events, scheduled to-dos, completed blocks, and the "now" pointer live on one view—hover any segment for instant details.
- **Automatic scheduling & transparent time budget**: Write events and to-dos in your daily note and let Nautilus Spiral place them into free gaps (supporting either split-chunk filling or whole-task placement), displaying planned time, spare/overload, a live `Available / Events` budget line, and total won't-fit overflow; untimed sub-checklists under a budgeted parent automatically feed parent progress without double-counting.
- **Estimate-first lightweight preset**: Switch between **Estimate-first (light)** and **Full execution & review** presets at the top of Display & appearance, and independently toggle the Pomodoro bar or mainline goal prompt; configure full-review default period, visible cards, custom deviation reason chips, and AI review prompt in the dedicated **Review & timing** settings tab.
- **Mainline tasks (`[#A]`) & priority badges**: Mark top-priority blocks as mainline to schedule them first and track progress at the top; `[#A]` / `[#B]` / `[#C]` (and fuzzy shortcuts like `todo a`, `todoa`, `[ ] b`, `DOING 14:05 a`, or `- a` under `todos:`) auto-normalize on line leave and render as red `A` / amber `B` / blue `C` square badges in both the editor and the spiral sidebar.
- **Unrecorded time & day playback**: Past stretches with no records appear hatched; click Play in the header to replay the whole day in 6 seconds without touching your note.
- **Automatic timing & reviews**: Switching a task to `DOING` starts timing automatically, feeding today's plan-vs-actual review, a 30-day estimate calibration, and a status bar indicator.
- **Read-only calendar sync**: Optionally pull events from macOS Calendar, Google Calendar, or iCal feeds into the spiral as fixed blocks. Google Calendar and iCal subscriptions require Obsidian 1.11.5 or later for encrypted credential storage.
- **Subtle motion & sound cues**: Gentle synthesized feedback on clicks and task status changes (can be muted in settings).

<p align="center">
  <img src="./assets/demo.gif" width="380" alt="Nautilus Spiral live demo: spiral day dial, Pomodoro timer, and Up next task list">
</p>

### Lightweight Pomodoro & Up Next Quick Actions
- **Three-preset Pomodoro (`15m` / `25m` / `Custom`)**: Right under capacity on today's view, pick a preset and click play to reserve an upcoming focus block—independently, auto-bound to your current manual `DOING` task, or linked to a specific task via right-click on a list row or spiral task segment (`🍅 Start Pomodoro` / `🍅 Start with estimate` / quick `25m` & `15m` at the top of the menu, switching to `⏹ Stop current Pomodoro` when that task is already running, plus the editor command for the task at cursor); right-clicking a fixed event row or segment offers a standalone Pomodoro without editing the note. When a round finishes (or stops early after ≥1 min), actual time is automatically written back under the task as `- ⏱ HH:MM–HH:MM · total Xm` for day review and AI planning; switching tasks settles and pauses the previous task cleanly.
- **Reserved time on the spiral**: An active Pomodoro renders on the spiral's outer rail as a **solid arc for elapsed time + dashed arc with a hollow end dot for the unrealized reservation**, without pushing scheduled tasks back, and clicking/right-clicking the outer rail jumps to the bound task or stops it; completed rounds stay as subtle arcs.
- **Fast status, priority & empty-slot actions**: Click a task's status dot in "Up next" to cycle `DONE → SUSPENDED → original state`; right-click tasks in "Up next", "Mainline", "Won't fit", "Parked", or directly on open task segments on the spiral to start/stop a Pomodoro, pick a human status (`TODO` / `DOING` / `DONE` / `PAUSED` / `WAITING` / `SUSPENDED` / `CANCELLED`), or set priority (`[#A]` / `[#B]` / `[#C]` / clear) via safe-triangle cascading submenus. Right-clicking **uncolored free slots or unrecorded gaps on the spiral** lets you create scheduled tasks, fixed events, or flexible to-dos at the clicked time, backfill completed tasks, start/fill a Pomodoro on the current free slot, or set day start/end bounds.

A walkthrough of Pomodoro timing, multi-segment actual-time logging, and daily review (English captions):

https://github.com/user-attachments/assets/253781c1-fbfe-43d4-9c41-cc9446c6a369

### Long-Range Overview: Multi-Day History & Rhythm Insights
Switch to the **Overview** tab in the Spiral Review view, or run **Open long-term history overview (dial / cycle spiral)** from the Command Palette to inspect multi-day patterns across your journals, Pomodoro logs, AI sessions, and optional game logs:

- **Toolbar, Live Search-as-Distribution & Hysteresis Timeline**: Opens to the last 7 days by default; switch presets (`7 / 30 / 60` days) or enter a **Custom** day count (`1–400` days), click any month tick to view the whole month, or search inline by title, `#tag`, `proj:`, or `agent:`/`@` to highlight distributions in place across the 400-day timeline, 2D/2.5D dials, Cycle Spiral, Streamgraph, and Selected Day inspector with a single-line matched-days / duration / peak-week readout; drag the active window body to slide rigidly, or scrub the focus cursor with hysteresis (anchoring the dial inside the deadband and gently advancing the window near edges with rAF live/commit splitting); the top strip segments rhythm phases automatically (left-click to scope, double-click or right-click to rename), overlays special context bands plus outlier/note/rating/experiment markers, and loads the last 90 days instantly from an incremental cache (`overview-cache.json`) while backfilling up to 400 days in the background.
- **Multi-Day Concentric Dial (2D / 2.5D Workload Relief)**: Toggle between **1 day** and **1 week** per ring and switch seamlessly between **2D** and **2.5D** (stacking human base effort with concurrent AI elevation, `1×–3×` workload ruler, Isometric/High angle, 360° drag rotation, per-project AI color chips, and a `?` reading popover); zoom and pan with wheel, buttons, `+` / `-` / `0` keys, double-click, or full-width toggle; drag and resize the radial **Time window**, read smoothed start/end median curves, inspect inner 48-bin half-hour frequency petals, filter categories, and overlay calm rhythm goal guides.
- **Cycle Spiral (2D / 2.5D Daily-Total Relief & Dual-Track Encoding)**: Wraps **Week / Month / Quarter / Year** into a continuous two-turn spiral matching the daily dial grammar with **2.5D** daily-total height extrusion, scaled total ruler, and `‹` / `›` period stepping—showing full task arcs and completion dots in Week mode, **dual-track outer duration arcs × inner-rim log-scaled event ticks (notes, AI sessions, Pomodoros)** in Month/Quarter/Year modes, and hatched patterns for missing journal days.
- **Streamgraph View (`Galaxy` default / `Ink` toggle)**: Visualizes **how your time invested per project, token usage per AI model, collaboration hours per AI assistant, and overall energy mix (mainline / planned / unplanned / events / games / AI) evolve over time**; supports Stream (Wiggle), 100% Share, and Stacked baselines, `1d–14d` Gaussian smoothing, single-line daily readout bar, double-clicking a ribbon or clicking a legend chip to solo, click-to-inspect day sync, full-width expand (`⤢`), optional particle drift, and PNG export.
- **Compare View**: Compare **Current vs Previous**, **Weekdays vs Weekends**, **Two Rhythm Phases** (with arbitrary dropdown selectors), **Before vs After Change**, or **Context vs Normal** side by side with two mini concentric dials, a 48-bin polar time-of-day delta chart, and a multi-metric table with signed `Δ` columns.
- **Selected Day & Time-Window Cards**: Displays the focused day's mini spiral (layered over a subtle recent-typical baseline), itemized timeline list, plan fulfillment & rollover streak, focus fragmentation, 1–5 self-rating, and local review note with one-click jump to journal/line, sidebar spiral sync, or journal append; toggling **Time window** adds a 6-metric card with period-over-period delta arrows.
- **Findings, Insights & Persistence**: The top **Key Findings** strip surfaces prioritized shifts with inline sparklines and one-click focus, phase comparison, or highlight actions (including **Restore range**); **Show advanced** reveals **Habit Correlations**, **Rhythm Experiments**, **Special Contexts**, and **Rhythm Goals**, while **Action Suggestions** can select peak windows on the dial, apply updated mainline nudges directly, log an experiment, or append markdown summaries to today's review. All annotations and goals persist in `overview-meta.json` inside the plugin folder.
- **One-Click AI Daily Planning Prompt & Agent Skill**: Run **Copy AI daily planning prompt for today (with time profile)** (or tomorrow), or click **🗓 AI Plan** in Review / Overview to copy your real median rhythm, peak 3h window, category estimate multipliers, rollovers, and target-day capacity for any chat AI; local agent users can use the companion Skill spec in [AI Daily Planning Prompt & Agent Skill](./docs/ai-planner-prompt.md).

<p align="center">
  <img src="./assets/overview-dial.png" width="840" alt="Long-Range Overview workspace showing multi-day phase timeline, Key Findings sparklines, 30-day concentric dial with median curves and inner frequency petals, and the Selected Day inspector card" />
</p>
<p align="center"><b>Multi-Day Concentric Dial &amp; Selected Day Inspector</b> — rhythm phase timeline, key findings with sparklines, 30-day concentric dial, and per-day breakdown.</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-dial-25d.png" width="420" alt="Multi-Day Concentric Dial 2.5D view showing 30-day concurrent workload relief, inner frequency petals, and per-project AI breakdown chips" />
      <br />
      <sub><b>Multi-Day Concentric Dial · 2.5D Relief</b> — human base + concurrent AI height, <code>1×–3×</code> scale &amp; AI project colors</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-cycle-25d.png" width="420" alt="Cycle Spiral 2.5D view in Quarter mode showing extruded daily human + AI totals across two turns" />
      <br />
      <sub><b>Cycle Spiral · 2.5D Relief</b> — two-turn Week / Month / Quarter / Year volume extrusion</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-cycle.png" width="420" alt="Cycle Spiral in Week mode wrapping seven days into a continuous two-turn spiral with task arcs, completion dots, and focus highlight" />
      <br />
      <sub><b>Cycle Spiral (2D Week)</b> — continuous two-turn period spiral matching the daily dial grammar</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-compare.png" width="420" alt="Compare View showing dual 30-day concentric dials, a 48-bin polar time-of-day delta chart, and a multi-metric delta table" />
      <br />
      <sub><b>Compare View</b> — side-by-side concentric dials, 48-bin hourly delta radar, and signed <code>Δ</code> metric table</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-stream-projects.png" width="420" alt="Long-Range Overview Streamgraph (Galaxy skin · AI projects) showing 30-day shifts in time invested per project" />
      <br />
      <sub><b>Streamgraph · Galaxy Skin (Default)</b> — track AI projects, model tokens, AI assistants, and energy mix over time (hover readout · double-click to solo · click to inspect day)</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-stream-ink.png" width="420" alt="Streamgraph Ink skin (AI projects) showing low-saturation paper-ink ribbons and Nautilus shell growth lines" />
      <br />
      <sub><b>Streamgraph · Ink Skin</b> — switch anytime to low-saturation paper ink with Nautilus shell striations for light and dark themes</sub>
    </td>
  </tr>
</table>

---

## Nautilus Spiral for iOS

We are actively developing the **native iOS edition of Nautilus Spiral** (SwiftUI + Metal 2.5D). It shares the same scheduling domain core as the Obsidian plugin, runs either with a standalone local/iCloud vault or linked to an existing Obsidian / Outline Journal folder, and brings **Paper / Parchment / Ink Dark** themes, the **1-hour Focus timeline**, **6-dimensional Review**, and the **Galaxy Streamgraph Overview** to iPhone and iPad.

Below are preview screenshots captured from the current iOS Simulator build:

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/ios-today-paper.png" width="240" alt="Nautilus Spiral iOS Today 2.5D view in Paper light theme" />
      <br />
      <sub><b>Today 2.5D · Paper Light</b> — extruded workload relief, soft feathered shadows & quick controls</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-today-parchment.png" width="240" alt="Nautilus Spiral iOS Today 2.5D view in Parchment light theme" />
      <br />
      <sub><b>Today 2.5D · Parchment</b> — warm paper palette with clear outer tick placement</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-today-ink-dark.png" width="240" alt="Nautilus Spiral iOS Today 2.5D view in Ink Dark theme" />
      <br />
      <sub><b>Today 2.5D · Ink Dark</b> — high-contrast dark relief with crisp haloed hour labels</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/ios-focus-25d.png" width="240" alt="Nautilus Spiral iOS Focus 1h timeline with 2.5D prism and task cards" />
      <br />
      <sub><b>Focus 1h Timeline</b> — 2.5D prism bar, unclipped edge ticks & active task cards</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-review.png" width="240" alt="Nautilus Spiral iOS Review dashboard" />
      <br />
      <sub><b>Review Dashboard</b> — KPI grid and actionable daily signals</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-overview-stream.png" width="240" alt="Nautilus Spiral iOS Overview Galaxy Streamgraph" />
      <br />
      <sub><b>Overview Streamgraph</b> — mobile Galaxy view for long-range rhythm tracking</sub>
    </td>
  </tr>
</table>

> The iOS app is currently in active development as we refine interaction feel and visual polish. Follow progress or share feedback in the [Community](#community) or on the [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#ios).

---

## Nautilus Spiral Pro

Core 2D spiral scheduling, journal parsing, Pomodoro, and sidebar Day review stay **free forever and open-source (AGPL-3.0-or-later)**. Focus View, 2.5D workload relief, multi-day analytics, and AI daily planning belong to **Nautilus Spiral Pro**, including a **14-day full-feature free trial** starting on your 2nd open of Review, Focus View, or Main Spiral 2.5D.

- **Free Forever (Core)**: 12-hour spiral scheduling, auto-flow to-dos, schedule presets & auto-expanding bounds, outer-rail Pomodoro with multi-segment `⏱` writeback, `A/B/C` priorities, read-only calendar sync, Agent Deck inner rings, and sidebar Day review.
- **Pro Capabilities**:
  - **Focus View (1h Focus Now · Single-Task Focus)**: Horizontal timeline from 15m before now to 45m after, or right-click **◎ Focus this task** to inspect worked vs. planned spans and linked AI sessions (with 2.5D unfold & PNG export).
  - **2.5D Main Spiral Workload Relief**: Isometric / High-Angle camera, 360° turntable rotation, `1×–3×` concurrency height, and smooth 2D ↔ 2.5D transitions.
  - **Long-Range Overview (7–400d)**: Multi-day concentric dial (2D / 2.5D), Rhythm Gravity Ring, dual-track Cycle Spiral (2D / 2.5D), **Galaxy / Ink** Streamgraph (project time, model tokens, AI assistants, energy mix), live search-as-distribution across all 7 surfaces, 5 Compare modes, and Key Findings.
  - **6-Dimensional Spiral Review (Day / Week / Month)**: Estimate vs. actual calibration, over/under-estimate tags, rollover streaks, human–AI friction diagnostics, and long-term rhythm insights.
  - **One-Click AI Daily Planning Profile**: Export your real median rhythm, peak windows, and category multipliers for any chat AI or local agent.
- **Early-Bird One-Time Purchase · Both Editions Included**: **$9 USD (tax included, Reg. $12)** one-time perpetual purchase with **no subscription** — one license unlocks **both the Obsidian plugin Pro edition and the upcoming standalone iOS edition**.
- **License Terms & Privacy**: Includes **6 months (183 days)** of free version updates (owned versions remain usable forever), up to **2 active devices** simultaneously (multiple vaults on one machine share 1 slot, with email-verified self-service unlinking), a **14-day free trial**, and a **14-day full refund** window. Pro only verifies device authorization online—**zero journal or note data leaves your device**.
- **Instant Checkout**: Pay via **Creem** with **Card, Apple Pay, Google Pay, or Alipay** — your unique `NSR-...` redemption code is emailed automatically within seconds.
- **We Value Paid Users' Feedback**: Post ideas on the [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist) for priority consideration or join the [Community](#community) for direct discussion.

👉 **[Early-Bird Instant Checkout ($9 · Card / Apple Pay / Google Pay / Alipay)](https://www.creem.io/payment/prod_32sTauJcSojrghSoAxtBb6)**
📄 **[Full Pricing, FAQ & Activation Guide →](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#pro)**

---

## Quick Start: Install & Use

### 1. Install
- **Community Plugins / BRAT**: Search for **Nautilus Spiral** in Obsidian Community Plugins, or install via BRAT using `MatsuriMW/nautilus-spiral`.
- **Manual**: Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/MatsuriMW/nautilus-spiral/releases/latest) into `.obsidian/plugins/nautilus-spiral/` and enable it in Settings.

### 2. Ready Out of the Box
- On first enable (and on major/feature upgrades), Nautilus Spiral opens in the **left sidebar** and automatically creates & opens a bilingual example and guide note (`Nautilus Spiral/螺旋日程示例 - Nautilus Spiral Guide.md`) with copyable templates, Agent Deck pairing tips, and a summary of new features. Reopen it anytime via **Open Nautilus Spiral guide & example note** in the Command Palette.
- It automatically detects your Obsidian Daily Notes folder and date format (you can override them in settings anytime).
- If today's daily note doesn't exist yet, opening the spiral prompts or creates it according to your chosen policy.

### 3. Write in Today's Daily Note
Use regular bullet items and the spiral updates live:

```markdown
- 14:00-15:00 Team sync
- TODO [#A] Draft proposal 45m
- TODO Reply to emails 15m
- DOING Organize spec notes 30m
```

- **Fixed events**: Include a time range (e.g. `14:00-15:00`) to pin it to the spiral.
- **To-dos & estimates**: Use `TODO` / `DOING` / `DONE` (or checkboxes `[ ]` / `[/]` / `[x]`) with an estimate (`15m`, `1.5h`); tasks without one use the default duration.
- **Mainline**: Tag 1–3 key items with `[#A]` (or shorthand `todo a`), or right-click any item in "Up next" to set its priority.
- **Adjust today's hours**: Drag the hollow start/end handles on the spiral—or click top-right `⋯` (More options) → **Custom schedule** to set today's start/end, switch presets, or customize your own. Presets act only as defaults (default: **Late night** `08:00–+1 04:00`); earlier or later entries automatically expand the spiral.

> No global hotkeys are bound by default; assign any command you want in Obsidian Settings → Hotkeys. See the [Wiki documentation](https://github.com/MatsuriMW/nautilus-spiral/wiki/Home.en) for more details.

---

## Works with Agent Deck

On its own, Nautilus Spiral is a focused personal planner and Pomodoro tool. Pair it with [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) and your daily note becomes a live dashboard for all your AI agents:

<p align="center">
  <img src="./assets/spiral-agent-outline.png" width="820" alt="Nautilus Spiral side by side with the daily note outline showing Agent Deck statuses, rounds, and token usage">
</p>

- **Automatic AI session logging**: Agent Deck covers 22 built-in clients (Claude Code, Codex, WorkBuddy, DeepSeek Harness, Antigravity, and more) plus custom tracking sources with `/btw` side-question isolation, writing sessions into your daily note with live status, rounds, summaries, and completion.
- **Inner-ring visualization**: Nautilus Spiral draws each agent's active spans on color-coded inner rings and summarizes collaboration time and token usage under the capacity bar.
- **Live status sync & project alignment**: Spiral blocks and "Up next" rows reflect each agent's live state (running, to review, needs approval, queued, hit limit, errored), and clicking a task's AI badge opens the linked session details. Spiral Review and Long-Range Overview align strictly with Agent Deck's visible projects and fold git worktrees back into their main project automatically.
- **Cross-day continuation tracking**: Continued Agent Deck sessions (`📎` / `ad-cont:`) appear in a dedicated **Continued sessions** group as today's worked intervals with live round and activity status, full right-click menu, pinning, multi-select, single-task focus, and safe jump-to-source-note navigation—without rescheduling them as open human to-dos or counting them toward human capacity—while normalizing cross-day clocks cleanly across Overview and Review.
- **Shared day cutoff**: Both plugins share the same day boundary so late-night sessions stay grouped under the right day.

---

## Community

Three groups — join whichever you like:

- **Douyin (抖音)**: https://v.douyin.com/group/730667959339
- **Discord** (permanent invite; never expires, unlimited uses): https://discord.gg/hVPpAnChv7
- **Xiaohongshu (小红书) group "agent deck 螺旋日程用户群"** (Chinese): hover the Xiaohongshu icon under **Settings → About → Community** to scan its QR code, or open https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#community for the latest invite.

You can also ask in [GitHub Issues](https://github.com/MatsuriMW/nautilus-spiral/issues).

---

## Feedback & Updates

Planned features and requests live on the [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist)—feel free to suggest ideas or vote. You can also follow updates and share feedback on Twitter: [@Matsurimywaifu](https://x.com/Matsurimywaifu).

Licensed under [GNU AGPL v3.0 or later](LICENSE) (`AGPL-3.0-or-later`). Contributions are governed by [CONTRIBUTING.md](CONTRIBUTING.md).
