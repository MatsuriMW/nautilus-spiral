import { isZh } from "../i18n/index.js";
import { fmtDate, pad } from "./time.js";
import { splitLines } from "./tokens.js";
import { SPIRAL_AI_ANCHOR_COMMENT } from "./constants.js";

export const WELCOME_GUIDE_FLOOR = "2.6.19";
export const WELCOME_GUIDE_PATH = "Nautilus Spiral/螺旋日程示例 - Nautilus Spiral Guide.md";

export const normalizeSpiralPromptDay = (d) => String(d || "").trim().replace(/\D+/g, "");

export function parseVersionTuple(version) {
  const clean = String(version || "").trim().replace(/^v/i, "").split(/[-+]/)[0];
  if (!clean) return null;
  const parts = clean.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return [parts[0], parts[1], parts[2] || 0];
}

export function compareVersionTuple(a, b) {
  const pa = parseVersionTuple(a);
  const pb = parseVersionTuple(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}

export function shouldAutoOpenWelcomeGuide(currentVersion, seenVersion, { floor = WELCOME_GUIDE_FLOOR } = {}) {
  if (!parseVersionTuple(currentVersion)) return false;
  if (!seenVersion || !parseVersionTuple(seenVersion)) return true;
  if (floor && compareVersionTuple(currentVersion, floor) >= 0 && compareVersionTuple(seenVersion, floor) < 0) return true;
  return false;
}

export function spiralExtractHeadings(md) {
  const lines = splitLines(md);
  let start = 0;
  if ((lines[0] || "").trim() === "---") {
    for (let i = 1; i < lines.length; i++) {
      if (lines[i].trim() !== "---") continue;
      if (lines.slice(1, i).some((l) => /^[^\s:#-][^\n:]*\s*:/.test(l))) start = i + 1;
      break;
    }
  }
  const out = [];
  let inFence = false;
  for (let i = start; i < lines.length; i++) {
    if (/^\s*(?:```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(lines[i]);
    if (m) out.push({ level: m[1].length, raw: `${m[1]} ${m[2]}`, text: m[2].trim() });
  }
  return out;
}

export function detectObsidianDailyTemplatePath(app) {
  let tplPath = "";
  try {
    const dn = app?.internalPlugins?.getPluginById?.("daily-notes");
    if (dn?.enabled) tplPath = String(dn.instance?.options?.template || "").trim();
  } catch { /* ignore */ }
  if (!tplPath) {
    try {
      const pn = app?.plugins?.plugins?.["periodic-notes"]?.settings?.daily;
      if (pn?.enabled) tplPath = String(pn.template || "").trim();
    } catch { /* ignore */ }
  }
  return tplPath;
}

export function resolveSpiralTemplateFile(app, tplPath) {
  const p = String(tplPath || "").trim();
  if (!p || !app?.vault) return null;
  const f = app.vault.getAbstractFileByPath?.(p)
    || (/\.md$/i.test(p) ? null : app.vault.getAbstractFileByPath?.(`${p}.md`))
    || app.metadataCache?.getFirstLinkpathDest?.(p, "");
  return f && typeof f.extension === "string" ? f : null;
}

export function expandSpiralTemplateVars(raw, app, d, path = "", keepAiAnchor = false) {
  let tplOpts = {};
  try { tplOpts = app?.internalPlugins?.getPluginById?.("templates")?.instance?.options || {}; } catch { /* ignore */ }
  const dateFmt = String(tplOpts.dateFormat || "YYYY-MM-DD").trim() || "YYYY-MM-DD";
  const timeFmt = String(tplOpts.timeFormat || "HH:mm").trim() || "HH:mm";
  const cleanPath = String(path || "");
  const title = cleanPath.slice(cleanPath.lastIndexOf("/") + 1).replace(/\.md$/i, "");
  const now = new Date();
  const tMap = { HH: pad(now.getHours()), H: now.getHours(), mm: pad(now.getMinutes()), m: now.getMinutes(), ss: pad(now.getSeconds()), s: now.getSeconds() };
  const expanded = String(raw).replace(/\{\{\s*(date|time|title)\s*(?::([^{}]*))?\s*\}\}/g, (_, name, fmt) => {
    if (name === "title") return title;
    const format = String(fmt || "").trim() || (name === "date" ? dateFmt : timeFmt);
    if (name === "date") {
      return fmtDate(d || now, format);
    }
    return format.replace(/\[[^\]]*\]|HH|H|mm|m|ss|s/g, (tk) => (tk[0] === "[" ? tk.slice(1, -1) : tMap[tk]));
  });
  let inFence = false;
  return splitLines(expanded).map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) { inFence = !inFence; return line; }
    if (inFence || !/\{\{\s*ai\s*\}\}/i.test(line)) return line;
    return line.replace(/\{\{\s*ai\s*\}\}/gi, keepAiAnchor ? SPIRAL_AI_ANCHOR_COMMENT : "");
  }).join("\n");
}

export function buildWelcomeGuideMarkdown({ zh = isZh(), version = WELCOME_GUIDE_FLOOR } = {}) {
  const zhSection = [
    "## 中文指南",
    "",
    "> [!info] 安全练习说明（不影响你的真实日程、小组件与统计）",
    `> - 这份笔记放在 \`${WELCOME_GUIDE_PATH}\`，位于日记目录之外，**不会污染真实日记统计、小组件待办列表或复盘数据**。`,
    "> - 下面所有示例日程都放在**代码块**里，可直接点右上角复制按钮粘贴到「今天的日记」里试跑，左侧螺旋会立刻实时画出排程。",
    "> - 以后随时可以在命令面板搜索 **「打开螺旋日程示例与使用指南」**（`Open Nautilus Spiral guide & example note`）重新打开本页。",
    "",
    "### 1. 最近更新的功能（v2.6.8 – v2.8.0）",
    "",
    "- **长程纵览（多日历史复盘工作台）**：在「螺旋复盘」顶栏切换到 **「长程纵览」**，或运行命令 **「打开长程历史纵览（多日钟盘 / 周期螺旋）」**，即可把近 90–400 天日记、番茄钟、Agent 协作与游戏记录统合在一屏做深度复盘（内置增量缓存 `overview-cache.json`，近 90 天秒开并在后台分片补齐 400 天）：包含**顶部工具栏与节律阶段时间线**（上轴：人类记录、下轴：AI 记录；支持 `7 / 30 / 60 / 90 天`、点击月份看整月、拖拽与 `←` / `→` 选日及阶段重命名）、**多日钟盘**（一环一天/一周、缩放平移、可拖拉旋转的「时段窗」、起止中位曲线与内圈半小时频次花瓣）、**周期螺旋**（两圈 = 周/月/季/年）、**对比视图**（5 种对比模式 + 48 槽分时差值雷达与含 `Δ` 列的指标对比表）、**选中日与时段窗卡**（支持 1–5 分自评、批注并追加写入当日日记），以及持久化在 `overview-meta.json` 的**关键发现、进阶洞见与行动建议**。",
    "- **一键复制 AI 日工作规划提示词 & 本地 Agent Skill**：运行 **`复制给 AI 规划今日日程（含时间消费画像）`**（或明日）或在「螺旋复盘 / 长程纵览 / 设置→复盘与计时」点击 **`🗓 AI 规划`**，自动打包真实作息中位、高产 3 小时窗、分类估时倍率、连续顺延项与当日固定事件/余量到剪贴板，粘贴给任意 AI 即可输出可直接写回日记的螺旋排程；配套独立提示词与 Claude Code / Codex Skill 规范见仓库 `docs/ai-planner-prompt.zh-CN.md`。",
    "- **螺旋空白/未记录块右键建项、二级菜单、任务置顶与补录实际用时**：在螺旋上右键**未着色的未来空档或过去未记录区间**，可直接按点击时刻新建预定时间任务、固定事件、灵活待办、补记已完成任务、填满当前空档开启独立番茄钟，或设为当日起床/收工时刻；任务右键菜单提供带安全三角悬停保护的**「任务状态」**与**「重要程度」**二级菜单、不改写日记原文的按日**`📌 置顶`**（在列表顶部集中展示并支持一键清空），以及对未计时的已完成任务**补录实际用时**。",
    "- **六页设置导航、轻量体验预设与自动检查更新**：设置页重构为 **「作息与日记」「日历与提醒」「显示与外观」「复盘与计时」「Agent 与活动」「关于」** 六页（顶部带固定页签与实时高亮的 **「本页目录」**）；可在「显示与外观」顶部一键切换**「预估优先（轻量）」**或**「完整执行与复盘」**预设，在独立「复盘与计时」页配置完整复盘周期、展示模块、自定义偏差原因与 AI 复盘提示词模板，在「关于」页查看学习手册（Wiki）、24 小时自动/手动检查更新及复制脱敏调试信息。",
    "- **排程预算细化、整块排程与父子清单折叠**：容量区新增实时 **`可排 / 事件`** 双笔预算与「排不下」总账；支持关闭拆段改为**整块排程**；带预估时长或已完成实做的父任务下，无时长子步骤会自动折叠预算并汇总清单进度；`TODO` 关键词解析现已不区分大小写（`todo` / `Todo` / `TODO` 均可识别）。",
    "- **日记内嵌只读螺旋图**：在任意日记里运行 **「在日记里插入螺旋图」**，或写入空的 `nautilus-spiral` 代码块，即可在阅读视图与实时预览中直接显示当天螺旋，右上角悬浮按钮可快捷切换隐显已完成或打开侧栏螺旋；点击色块或按 `Tab` + `Enter` 可直接跳转到对应任务行。",
    "- **缺日记智能引导与共享模板**：打开插件或复盘时若当天日记不存在，会弹出引导窗选择 **「自动新建」**（支持 Obsidian 日记模板 / 指定库内文件 / 自定义模板含 `{{title}}`、`{{date}}`、`{{time}}`、`{{ai}}` 占位符 / 默认种子）或 **「手动新建」**（静默等待你或 Templater 建好）；若同时启用了 **Agent Deck**，双方自动同步同一套日记策略。",
    "- **顶栏紧凑作息菜单、自定义预设与自动扩框**：点击顶栏日夜小图标即可调整今日实际起床/收工、一键切换内置作息（`常规 07–24` / `晚睡 08–次日04` / `夜猫 08–次日08`）或自定义并保存个人预设；起得更早、睡得更晚或记录超出预设时，螺旋圆盘会自动向外扩圈容纳；新增 `早上 / 下午 / 次日`、跨午夜与英文 AM/PM 区间解析。",
    "- **外圈引导标签 2D 避让、悬停联动高亮与回放字幕**：宽屏下自动在螺旋外圈展示双行详情卡片或沿轮廓 2D 避让排布的紧凑标签（底部弧段自动向下引出）；鼠标悬停任意弧段或斜纹未记录区时同步高亮引导线并在顶部显示详情；回放全天过程时顶部实时显示当前时刻字幕；顶栏右侧提供 **`👁 隐藏已完成`**、**`🏷 外圈标签`** 与 **`▾ 折叠螺旋`** 快捷开关。",
    "- **六维螺旋复盘面板**：支持 **日 / 周 / 月** 切换与周期翻页，一站查看时间账单（主线 / 任务 / 事件 / AI / 未记录）、近 8 周预估校准趋势、主线兑现与跨天顺延清单、人机并行杠杆、24 小时节律热力带、双侧偏差榜单与可持久化原因归因，并支持一键 **`📝 写入今日日记`**、**`📋 复制 Markdown`** 或 **`🤖 交给主力 Agent 复盘`**。",
    "- **轻量化番茄钟与色块右键**：容量区下方直接切换 `15m` / `25m` / `自定义` 并启动，可自动绑定当前进行中的人工 `DOING` 任务，或在列表 / **螺旋盘面色块** 右键直接开启（固定事件支持不改日记的 **独立番茄钟**）；外沿以实线展示已兑现、虚线展示预订且不挤占排程，满 1 分钟自动把 `- ⏱ HH:MM–HH:MM · 共 Xm` 写回任务下方。",
    "- **优先级彩色小方块与简写自动规范**：写 `[#A]` / `[#B]` / `[#C]` 或模糊简写（`todo a`、`todoa`、`[ ] b`、`DOING 14:05 a`、`todos:` 下 `- a`），光标离开该行即自动规范并在编辑器与列表渲染为红 `A` / 琥珀 `B` / 蓝 `C` 小方块（`todo a book` 等英文冠词不会误触发）。",
    "- **快捷推进进度 & 镜像任务同步**：对未完成人工任务按 `Shift+Click`（`Alt+Shift+Click` 回退）或右键菜单按步进（25% / 10%）推进进度直至 `DONE`；用 `![[源笔记#^块号]]` 嵌入日记的镜像任务会自动展开进排程，修改状态/优先级/进度会直接回写源笔记。",
    "",
    "### 2. 基础使用教程（单独使用螺旋日程）",
    "",
    "#### 第一步：确认日记目录与作息",
    "- 螺旋日程首次启用时会在 **左侧栏** 打开，并自动读取 Obsidian 核心「日记」或 Periodic Notes 的目录与日期格式（可在 **设置 → 作息与日记** 中手动覆盖）。",
    "- 如果你的日常作息不是默认的 `07:00–24:00`（`00:00` 换日），点击螺旋顶栏的 **日夜图标** 选择合适作息或保存自定义预设。",
    "",
    "#### 第二步：把下面这段练手日程复制到「今天的日记」试试看",
    "",
    "```markdown",
    "- 09:30-10:00 晨会同步",
    "- 12:30-13:30 午饭与散步",
    "- DONE 08:15-08:45 晨跑与拉伸",
    "- **09:05** 决定先收口最核心的交付物",
    "- DOING 09:10 [#A] 完成方案核心章节 2h 40%",
    "\t- 🎯 目标：发出可审阅初稿并附上关键数据表",
    "- TODO [#A] 复核发布清单 45m",
    "- todos:",
    "\t1. 回复重要邮件 20m",
    "\t2. 整理会议纪要",
    "- PAUSED [#B] 整理下周演示素材 1h",
    "\t- ⏱ 08:50–09:05 · 共 15m",
    "- TODO 17:30 给客户发确认信息 15m",
    "- WAITING 等设计终稿回传 30m",
    "```",
    "",
    "想把当天螺旋直接嵌进日记正文，还可以在日记中追加下面这段空代码块：",
    "",
    "````markdown",
    "```nautilus-spiral",
    "```",
    "````",
    "",
    "#### 第三步：每天怎么看、怎么点",
    "| 写法或操作 | 效果说明 |",
    "|---|---|",
    "| `- 09:30-10:00 事件` / `- TODO 17:30 事项 15m` | **固定事件 / 钉住的待办**：钉在指定时刻，先占位 |",
    "| `TODO` / `todo` / `LATER` / `[ ]` + 时长（`20m`、`1.5h`、`半小时`） | **待办**（不区分 `TODO` 大小写）：从「现在」自动流进事件之间的空档；不写时长按默认 15m，带预估父任务下的无时长子项会自动折叠预算 |",
    "| `[#A]`（简写 `todo a`） | **主线任务**：优先排程并在顶部与状态栏追踪 |",
    "| `DOING` / `[/]` · `PAUSED` · `WAITING` / `SUSPENDED` · `DONE` / `[x]` | 分别表示：进行中（自动计时）、暂停（仍占位）、搁置（不占容量）、完成 |",
    "| 点击「接下来」左侧圆点 | 一键循环状态：`DONE → SUSPENDED → 原状态`（不跳转日记） |",
    "| 右键任务行、螺旋色块或空白时段 | 启动/结束番茄钟、二级菜单改状态与 `A/B/C` 重要程度、`📌 置顶`、补录已完成用时，或在空白/未记录时段直接建项与设起止时间 |",
    "| 拖动螺旋两端空心圆点 / 点 `▷` | 微调今日实际起床与收工（5 分钟一格）/ 6 秒回放全天推进过程 |",
    "| 顶部 `📏` / 长程纵览 | 查看 6 维日/周/月复盘与「长程纵览」多日历史洞察；可按需开启 macOS / Google 日历只读同步与 macOS 桌面小组件 |",
    "",
    "> [!tip] 快捷键提示",
    "> 插件默认**不占用任何全局快捷键**；可在 Obsidian **「设置 → 快捷键」** 搜索 **「螺旋日程」** 按需绑定（如快捷面板、用番茄钟开始光标所在任务等）。",
    "",
    "---",
    "",
    "### 3. 与 Agent Deck 联动使用",
    "",
    "同时安装 **Nautilus Spiral（螺旋日程）** 与 **Agent Deck** 后，你负责写计划与把关，Agent Deck 负责把 AI 会话写进日记，螺旋日程负责排程、计时与全局复盘——**两款插件各司其职、零冲突协作**：",
    "",
    "- **清晰分工、不重复扫盘**：Agent Deck 独占日记中的 AI 写入（支持 21+ 本地助手与自定义 ACP CLI）；螺旋日程直接复用 Agent Deck 提供的全量会话数据源，在内圈按不同颜色绘制各个 Agent 的活跃时段（悬停可定位日记或在 Agent Deck 打开），自动收起面板与弹窗里重叠的汇总信息。",
    "- **实时状态色、悬停详卡与会话直达**：当关联会话处于运行、待检视（`TOREVIEW`）、等你允许（`NEEDOK`）、排队（`QUEUED`）、撞限额（`HITLIMIT`）或报错（`ERRORED`）时，螺旋块和「接下来」同步变色（不会覆盖你手动标的 `PAUSED`/`DONE`）；悬停或双击螺旋内圈弧线及关联任务块，可在顶部钉住 **Agent 详情浮卡**（直达原对话或原客户端，按 `Esc` 收起），并无缝兼容 Agent Deck 跨天续聊引用标记。",
    "- **同一套日界与模板策略**：Agent Deck 自动跟随螺旋日程的 **「日记日期分界」**（深夜会话准确归入当天）；两款插件共享缺日记引导配置与 `{{ai}}` AI 记录落点。",
    "- **拖拽挂子块 & 交叉协同复盘**：在 Agent Deck 中把会话卡片拖到你的手写任务下挂为缩进 `🤖` 子块并记录 `- ⏱` 时段后：螺旋日程既会把子块 AI 用时上卷进人机拆账与预估复盘，又会自动保护 `🤖` 任务不被人工 `DOING` 上限、超时自动暂停或番茄钟误绑定；在 **螺旋复盘** 中还能直接看到主线对齐与漂移、AI 辅助 vs 纯人工预估准确度、高拉扯返工与多路并行节律，并一键打开 Agent Deck 回顾。",
    "- **镜像任务互通 & 一键让主力 Agent 复盘**：在 Agent Deck 原地看板与日记中使用的 `![[笔记#^块号]]` 镜像任务同样会展开进螺旋排程；在 **六维螺旋复盘** 面板点 **「🤖 交给主力 Agent 复盘」**，可直接把统计摘要写入日记并一键派发给你的主力 Agent 给出改进建议。",
    "",
    "#### 可复制的人机协作日记示例",
    "",
    "```markdown",
    "- DOING 10:00 [#A] 推进新功能开发与文档收口 2h",
    "\t- DOING 🤖 实现螺旋外圈标签避让与测试 @claude",
    "\t\t- ⏱ 10:05–10:42 · 共 37m · 128k tok",
    "\t\t- 💬 第1轮：已完成碰撞避让逻辑并通过本地回归测试。",
    "\t\t- 🔗 [Claude](claude://resume?session=example-session-id)",
    "\t- DONE 🤖 整理中英文更新说明",
    "\t\t- ⏱ 10:45–11:02 · 共 17m · 42k tok",
    "- ![[示例项目笔记#^demo-mirror-task]]",
    "```",
    "",
    "### 4. 常用命令速查（Command Palette）",
    "",
    "| 命令名称 | 用途 |",
    "|---|---|",
    "| `打开螺旋日程` | 在左侧栏打开并聚焦螺旋日程视图 |",
    "| `打开螺旋日程示例与使用指南` | 随时重开这份双语示例与使用指南 |",
    "| `在日记里插入螺旋图` | 在当前日记光标处插入 `nautilus-spiral` 内嵌螺旋代码块 |",
    "| `预估 vs 实际（复盘）` | 打开螺旋复盘并跳转到统计与校准区 |",
    "| `打开长程历史纵览（多日钟盘 / 周期螺旋）` | 直接切入「长程纵览」多日历史复盘工作台 |",
    "| `复制给 AI 规划今日日程（含时间消费画像）` | 复制含历史时间消费画像与今日待办/容量的 AI 规划提示词 |",
    "| `检查螺旋日程更新` | 手动向 GitHub Releases 检查最新版本 |",
    "| `现在怎样：在做的、容量、接下来` | 弹窗速览当前进行中任务、剩余容量与接下来排程 |",
    "| `设置今天的起床 / 收工时间` | 手动输入今日实际起止时刻（如 `10:30`、`次日02:30`） |",
    "| `开始番茄钟` / `用番茄钟开始光标所在任务` | 预订独立番茄钟，或直接绑定编辑器光标所在的任务行 |",
    "| `打开今天的日记` | 按日期分界规则打开（或按策略创建）今天的日记 |",
  ];

  const enSection = [
    "## English Guide",
    "",
    "> [!info] Safe Practice Note (Zero Impact on Real Stats, Widgets, or Reviews)",
    `> - This note lives at \`${WELCOME_GUIDE_PATH}\` outside your daily notes folder, so it **never pollutes your real schedule, widgets, or reviews**.`,
    "> - All sample schedules below are placed inside **fenced code blocks**—copy any block into today's daily note to watch the spiral update live.",
    "> - Reopen this note anytime from the Command Palette via **Open Nautilus Spiral guide & example note** (`打开螺旋日程示例与使用指南`).",
    "",
    "### 1. What's New (v2.6.8 – v2.8.0)",
    "",
    "- **Long-Range Overview (multi-day history review workspace)**: Switch to **Overview** in the Spiral Review header or run **Open long-term history overview (dial / cycle spiral)** to unify 90–400 days of daily notes, Pomodoros, AI collaboration, and games in one workspace (backed by incremental `overview-cache.json`—instant open for the last 90 days with background backfill to 400 days): includes **Toolbar & Rhythm-Phase Timeline** (Upper axis: Human records · Lower axis: AI records; `7 / 30 / 60 / 90 days`, month click, drag & `←` / `→` day selection, phase renaming), **Multi-Day Concentric Dial** (1 ring = 1 day or 1 week, zoom/pan, draggable time window, median start/end curves & 30-min frequency petals), **Cycle Spiral** (2 turns = Week/Month/Quarter/Year), **Compare View** (5 comparison modes + 48-slot time-of-day radar + Δ table), **Selected Day & Time-Window Cards** (1–5 rating, notes with append-to-daily-note), and **Key Findings, Advanced Insights & Action Suggestions** persisted in `overview-meta.json`.",
    "- **One-click AI daily planning prompt & companion Agent Skill**: Run **Copy AI daily planning prompt for today (with time profile)** (or tomorrow), or click **🗓 AI Plan** in Spiral Review / Long-Range Overview / Settings → Review & timing to copy a self-contained prompt combining real wake/end medians, peak 3h window, category estimate multipliers, multi-day rollovers, and target-day fixed events/capacity—paste into any AI to get copy-ready Nautilus Spiral Markdown, or use the companion Claude Code / Codex Skill spec in `docs/ai-planner-prompt.md`.",
    "- **Empty-slot right-click entry, submenus, daily task pinning & manual actual time**: Right-click any **uncolored future gap or past unrecorded stretch** on the spiral to create a scheduled task, fixed event, flexible to-do, retroactive completed item, gap-filling Pomodoro, or set today's start/end; task right-click menus add **Task status** and **Priority** submenus (with safe-triangle hover protection), **📌 Pin** (daily pinned group at top of the list without editing your note), and **manual actual-time backfill** on untimed completed tasks.",
    "- **6-tab settings, lightweight preset & update checks**: Settings are organized into **6 tabs** (**Schedule & daily notes**, **Calendars & reminders**, **Display & appearance**, **Review & timing**, **Agents & activity**, and **About**) with a sticky **On this page** TOC; switch one-click between **Estimate-first (lightweight)** and **Full execution & review** presets, customize review periods/modules/reason tags/AI prompts under **Review & timing**, and access the Wiki, 24h update checks, and sanitized debug info under **About**.",
    "- **Scheduling budget breakdown, whole-block mode & checklist sub-step folding**: Capacity bar shows live **Schedulable / Events** budgets and overflow totals; optional whole-block scheduling (no splitting); untimed sub-steps under an estimated or timed parent task fold into the parent's budget and roll up progress automatically; `TODO` keyword parsing is case-insensitive (`todo` / `Todo` / `TODO`).",
    "- **Embedded daily spirals**: Run **Insert spiral chart into daily note** (or add an empty `nautilus-spiral` code block) inside any daily note to render a read-only interactive spiral in both Live Preview and Reading View with top-right floating buttons (toggle hide-done / open sidebar); click any arc or press `Tab` + `Enter` to jump to its source line.",
    "- **Shared missing-daily-note setup wizard**: Opening the spiral or review when today's note is missing offers a clean choice between **Auto-create** (Obsidian Daily Notes template, chosen vault file, custom template supporting `{{title}}`, `{{date}}`, `{{time}}`, `{{ai}}`, or default seed) and **Create manually**—synced automatically with **Agent Deck** when both plugins are active.",
    "- **Compact schedule menu, custom presets & auto-expanding dial**: Click the header sun/moon icon to set today's actual start/end, switch built-in presets (**Regular** `07–24`, **Late night** `08–+1 04`, **Night owl** `08–+1 08`), or save your own custom presets; earlier starts or late-night entries expand the spiral automatically. Improved parsing also handles overnight spans, 12-hour AM/PM ranges, and Chinese time phrases.",
    "- **Outer callout labels (2D layout), hover-linked inspection & playback captions**: Wide panels display two-line detail cards or compact contour-aligned labels around the spiral rim (dropping below the dial for lower arcs) with 2D collision avoidance. Hovering any task arc or hatched unrecorded stretch highlights its leader line and shows full details at the top; full-day playback shows live time captions; the right header offers quick toggles for **Hide done**, **Outer labels**, and **Collapse spiral**.",
    "- **6-dimensional Spiral Review dashboard**: Switch between **Day / Week / Month** views for time bills, an 8-week estimation calibration trend, mainline fulfillment & cross-day rollover tracking, human-AI parallel leverage, a 24-hour rhythm heatmap, top under/over-estimates with persistent reason tags, plus one-click **Append to today's note**, **Copy Markdown**, or **Hand over to primary Agent**.",
    "- **Lightweight Pomodoro & spiral-segment right-click**: Pick `15m` / `25m` / `Custom` under the capacity bar to auto-bind your manual `DOING` task, or right-click any task row or **spiral segment** directly (fixed events support a **Standalone Pomodoro** that won't edit your note). Active Pomodoros render as a solid elapsed arc + dashed reservation on the outer rail without pushing tasks back, and ≥1-minute sessions automatically write `- ⏱ HH:MM–HH:MM · total Xm` under the task.",
    "- **A/B/C square badges & fuzzy shorthand normalization**: Write `[#A]` / `[#B]` / `[#C]` or fuzzy shorthands (`todo a`, `todoa`, `[ ] b`, `DOING 14:05 a`, or `- a` under `todos:`); leaving the line auto-normalizes valid shortcuts (without touching phrases like `todo a book`) and renders compact red `A` / amber `B` / blue `C` badges.",
    "- **Quick progress stepping & mirror block sync**: `Shift+Click` (`Alt+Shift+Click` to step back) or right-click an open manual task to advance progress in 25%/10% increments up to `DONE`. Mirror embeds (`![[Source Note#^block-id]]`) expand into today's schedule and write status, priority, and progress changes back to the source note.",
    "",
    "### 2. Getting Started (Standalone Usage)",
    "",
    "#### Step 1: Check your daily notes folder & schedule preset",
    "- On first enable, Nautilus Spiral opens in the **left sidebar** and auto-detects your Obsidian **Daily Notes** or **Periodic Notes** folder and date format (override anytime in **Settings → Schedule & daily notes**).",
    "- Click the **sun/moon icon** in the spiral header to pick or customize your default wake/end hours and daily note cutoff.",
    "",
    "#### Step 2: Copy this practice schedule into today's daily note",
    "",
    "```markdown",
    "- 09:30-10:00 Morning standup",
    "- 12:30-13:30 Lunch & walk",
    "- DONE 08:15-08:45 Morning run",
    "- **09:05** Decided to finish the core deliverable first",
    "- DOING 09:10 [#A] Draft core proposal sections 2h 40%",
    "\t- 🎯 Goal: Share reviewable first draft with data table attached",
    "- TODO [#A] Verify release checklist 45m",
    "- todos:",
    "\t1. Reply to key emails 20m",
    "\t2. Tidy meeting notes",
    "- PAUSED [#B] Collect demo screenshots for next week 1h",
    "\t- ⏱ 08:50–09:05 · total 15m",
    "- TODO 17:30 Send confirmation to client 15m",
    "- WAITING Wait for final design assets 30m",
    "```",
    "",
    "To embed the spiral directly inside today's daily note body, add this empty code fence:",
    "",
    "````markdown",
    "```nautilus-spiral",
    "```",
    "````",
    "",
    "#### Step 3: Everyday syntax & interactions",
    "| Syntax or action | What it does |",
    "|---|---|",
    "| `- 09:30-10:00 Event` / `- TODO 17:30 Call 15m` | **Fixed event / Pinned to-do**: stays locked to its clock slot |",
    "| `TODO` / `todo` / `LATER` / `[ ]` + estimate (`20m`, `1.5h`) | **To-do** (case-insensitive `TODO`): flows from \"now\" into free gaps (defaults to 15m; untimed sub-steps fold under an estimated parent) |",
    "| `[#A]` (or shorthand `todo a`) | **Mainline**: scheduled first and tracked at the top |",
    "| `DOING` / `[/]` · `PAUSED` · `WAITING` / `SUSPENDED` · `DONE` / `[x]` | In progress (auto-timed), paused (still scheduled), parked (no capacity), done |",
    "| Click status dot in **Up next** | Cycles `DONE → SUSPENDED → original state` without leaving the note |",
    "| Right-click task, spiral arc, or empty slot | Start/stop Pomodoro, status/priority submenus, `📌 Pin`, backfill actual time on done items, or create items / set bounds from empty slots |",
    "| Drag hollow start/end handles / click `▷` | Adjust today's start/end in 5-min steps / replay the full day in 6 seconds |",
    "| Header `📏` / Long-Range Overview | Open 6-dim Day/Week/Month review & multi-day Long-Range Overview; optionally enable macOS/Google Calendar & macOS widgets |",
    "",
    "> [!tip] Hotkeys",
    "> No global hotkeys are bound by default. Open **Obsidian Settings → Hotkeys** and search **Nautilus Spiral** to bind any command you like.",
    "",
    "---",
    "",
    "### 3. Working Together with Agent Deck",
    "",
    "When you run **Nautilus Spiral** alongside **[Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck)**, you plan and review while Agent Deck writes AI session logs into your note—cleanly separated with zero duplicate scans:",
    "",
    "- **Clear division of labor**: Agent Deck owns AI session tracking and journal write-backs across 21+ local agents and custom ACP CLIs; Nautilus Spiral reuses Agent Deck's store directly, draws color-coded inner rings for each agent (double-click to jump to the note or open in Agent Deck), and automatically hides overlapping summary widgets.",
    "- **Live status sync, hover detail card & session jump-back**: Active agent states (`DOING`, `TOREVIEW`, `NEEDOK`, `QUEUED`, `HITLIMIT`, `ERRORED`) sync onto spiral arcs and \"Up next\" rows without overriding your manual `PAUSED` or `DONE`. Hover or double-click an inner-ring arc or linked task to pin the top **Agent hover detail card** (jump straight to the original conversation or client; press `Esc` to dismiss), with full support for Agent Deck cross-day resumed session markers.",
    "- **Shared day cutoff & note creation policy**: Agent Deck follows Nautilus Spiral's **Daily note cutoff** so late-night coding sessions stay on the right business day, and both plugins share one setup wizard and `{{ai}}` anchor policy.",
    "- **Drag-bound `🤖` child blocks & deepened cross-review**: Dragging a session card onto a manual task in Agent Deck nests it as an indented `🤖` child with `- ⏱`. Spiral rolls those spans into human-vs-AI analytics, diagnoses mainline alignment vs drift, AI-assisted vs human-only estimates, high-turn rework, and parallel rhythm in **Nautilus Review**, and links straight to the Agent Deck Dashboard.",
    "- **Cross-plugin mirrors & AI review handoff**: `![[Note#^block-id]]` mirror tasks stay in sync across Agent Deck boards and Spiral schedules, and **Hand over to primary Agent** in the Spiral Review dashboard writes your review digest and dispatches it straight to your primary agent.",
    "",
    "#### Copyable Human + AI Collaboration Example",
    "",
    "```markdown",
    "- DOING 10:00 [#A] Ship new feature and update docs 2h",
    "\t- DOING 🤖 Implement outer label collision avoidance & tests @claude",
    "\t\t- ⏱ 10:05–10:42 · total 37m · 128k tok",
    "\t\t- 💬 Round 1: Collision avoidance implemented and regression tests pass.",
    "\t\t- 🔗 [Claude](claude://resume?session=example-session-id)",
    "\t- DONE 🤖 Draft bilingual release notes",
    "\t\t- ⏱ 10:45–11:02 · total 17m · 42k tok",
    "- ![[Example Project Note#^demo-mirror-task]]",
    "```",
    "",
    "### 4. Command Palette Quick Reference",
    "",
    "| Command | Action |",
    "|---|---|",
    "| `Open Nautilus Spiral` | Open and focus Nautilus Spiral in the left sidebar |",
    "| `Open Nautilus Spiral guide & example note` | Reopen this bilingual guide & example note anytime |",
    "| `Insert spiral chart into daily note` | Insert a `nautilus-spiral` embedded chart block at cursor |",
    "| `Estimate vs actual (review)` | Open Spiral and jump to the review section |",
    "| `Open long-term history overview (dial / cycle spiral)` | Jump straight into the Long-Range Overview multi-day review workspace |",
    "| `Copy AI daily planning prompt for today (with time profile)` | Copy an AI planning prompt with recent time profile & today's capacity |",
    "| `Check Nautilus Spiral for updates` | Manually check GitHub Releases for a newer version |",
    "| `Status now: doing, capacity, up next` | Pop up a quick summary modal of current work and capacity |",
    "| `Set today's start / end of day` | Enter today's actual wake/end hours (e.g. `10:30`, `+1 02:30`) |",
    "| `Start Pomodoro` / `Start Pomodoro on task at cursor` | Start a standalone Pomodoro or bind the task line at cursor |",
    "| `Open today's daily note` | Open (or create per policy) today's daily note using the day cutoff |",
  ];

  const header = [
    "---",
    `nautilus-spiral-guide: "${version}"`,
    "tags:",
    "  - nautilus-spiral",
    "  - guide",
    "---",
    "",
    `# 螺旋日程示例与使用指南 · Nautilus Spiral Guide & Examples (v${version})`,
    "",
    zh
      ? "> 简体中文在前 · [Jump to English Guide](#english-guide)"
      : "> English first · [跳转到中文指南](#中文指南)",
    "",
  ];

  const body = zh
    ? [...zhSection, "", "---", "", ...enSection]
    : [...enSection, "", "---", "", ...zhSection];
  return [...header, ...body, ""].join("\n");
}
