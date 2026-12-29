import { isZh } from "../i18n/index.js";
import { normPath, normVaultPath } from "./path-utils.js";
import { fmtDate, pad } from "./time.js";
import { splitLines } from "./tokens.js";
import { DEFAULT_SCHEDULE, SPIRAL_AI_ANCHOR_COMMENT } from "./constants.js";

export const WELCOME_GUIDE_FLOOR = "2.8.3";
export const WELCOME_GUIDE_PATH = "Nautilus Spiral/螺旋日程示例 - Nautilus Spiral Guide.md";
export const WELCOME_GUIDE_IMAGE_BASE = "https://matsuri.site/images/nautilus-spiral-guide";
export const LEGACY_WELCOME_GUIDE_IMAGE_BASE = "https://cdn.jsdelivr.net/gh/MatsuriMW/images@main/nautilus-spiral-guide";
export const SCHEDULE_CHECKIN_MIN_DAY_DIFF = 2;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function normalizeScheduleCheckin(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const firstDay = typeof src.firstDay === "string" && YMD_RE.test(src.firstDay.trim()) ? src.firstDay.trim() : "";
  return {
    firstDay,
    shown: src.shown === true,
    dismissed: src.dismissed === true,
  };
}

export function isDefaultLateSchedule(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  const ds = Number(cfg.dayStart);
  const de = Number(cfg.dayEnd);
  const cut = Number(cfg.dayCutoff ?? DEFAULT_SCHEDULE.dayCutoff);
  return Math.abs(ds - DEFAULT_SCHEDULE.dayStart) < 1e-6
    && Math.abs(de - DEFAULT_SCHEDULE.dayEnd) < 1e-6
    && Math.abs(cut - DEFAULT_SCHEDULE.dayCutoff) < 1e-6;
}

export function calendarDayDiffYmd(startYmd, endYmd) {
  const m1 = YMD_RE.exec(String(startYmd || "").trim());
  const m2 = YMD_RE.exec(String(endYmd || "").trim());
  if (!m1 || !m2) return null;
  const t1 = Date.UTC(+m1[1], +m1[2] - 1, +m1[3]);
  const t2 = Date.UTC(+m2[1], +m2[2] - 1, +m2[3]);
  return Math.round((t2 - t1) / 86400000);
}

export function shouldActivateScheduleCheckin(cfg, todayYmd) {
  const st = normalizeScheduleCheckin(cfg?.scheduleCheckin);
  if (st.dismissed || st.shown || !st.firstDay) return false;
  if (!isDefaultLateSchedule(cfg)) return false;
  const diff = calendarDayDiffYmd(st.firstDay, todayYmd);
  return diff != null && diff >= SCHEDULE_CHECKIN_MIN_DAY_DIFF;
}

export function isScheduleCheckinVisible(cfg) {
  const st = normalizeScheduleCheckin(cfg?.scheduleCheckin);
  return Boolean(st.shown && !st.dismissed && isDefaultLateSchedule(cfg));
}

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
  const p = normVaultPath(tplPath);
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
  const cleanPath = normPath(path);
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
    "### 🎉🎉🎉 推出 Nautilus Spiral Pro（买断制 · 含半年免费更新 · 插件版 + 后续 iOS 版）",
    "",
    "> [!tip] 想体验或支持 Nautilus Spiral Pro？",
    "> 日常 2D 螺旋排程**永久免费**；把碎片日志炼成长期节律洞察的深度复盘、聚焦视图与 2.5D 立体视图，纳入 **Nautilus Spiral Pro**（从第 2 次开启复盘面板、聚焦视图或主螺旋 2.5D 视图起享 **14 天全功能免费试用**）。",
    "> - **永久免费**：",
    ">   - 日常 2D 螺旋排程",
    ">   - 日记解析",
    ">   - 外沿番茄钟",
    ">   - 日历只读同步与侧栏「今日复盘」",
    ">   - ……",
    "> - **Pro 专属能力**：",
    ">   - **聚焦视图图览（此刻 1h · 单任务聚焦）**",
    ">   - **主螺旋 2.5D 工作量立体视图**（等轴 / 高俯视、360° 旋转、1×–3× 并发负荷高度与平滑出入过渡）",
    ">   - 7–400 天长程纵览（含 **多日钟盘 2.5D**、**周期螺旋 2.5D** 与 **流向图 Streamgraph**）",
    ">   - 六维螺旋复盘",
    ">   - 一键 AI 日规划画像",
    ">   - 完整清晰的长期日记复盘",
    ">   - 对作息节律、精力高峰的洞察",
    ">   - ……",
    "> - **买断制早鸟权益**：**¥48（国内）/$9（国外）** 一次买断永久可用，含购买后半年内全部版本免费更新（到期后已购版本永久可用、不强制续费）；从第 2 次开启复盘面板、聚焦视图或主螺旋 2.5D 视图起享 14 天全功能免费试用，支持离线激活码或在线两台设备激活（不上传任何日记数据），**可同时解锁桌面插件版与后续推出的独立 iOS 版**。",
    "> - **我们重视付费用户的意见**：付费用户有任何建议或新功能想法，欢迎写在 [功能路线图](https://matsuri.site/portfolio/journal-workflow/#wishlist) 上，我们会优先考虑；希望更直接沟通也欢迎加入 [用户群](https://matsuri.site/portfolio/journal-workflow/#community)。",
    "> 👉 **[前往购买 Nautilus Spiral Pro 早鸟激活码（¥48（国内）/$9（国外））](https://matsuri.site/portfolio/journal-workflow/#pro)**",
    "",
    "### 🎯 聚焦视图图览（此刻 1h · 单任务聚焦）",
    "",
    "1. **聚焦此刻 1h**：点主螺旋顶栏的准星图标（或命令面板运行 `切换聚焦此时此刻视图`），螺旋展开成「此刻前 15 分钟 → 后 45 分钟」的水平卷轴，顶部一句话告诉你正在做什么、离下一项还有多久；开着 2.5D 时进出聚焦会播放立体展开动画：",
    `![聚焦此刻 1h（2.5D）：水平卷轴、顶部状态提示与窗口内任务卡片](${WELCOME_GUIDE_IMAGE_BASE}/guide-focus-now-25d.webp)`,
    "2. **单任务聚焦**：在任意任务或日程的螺旋弧段 / 外圈标签上右键，选第一项 **「◎ 聚焦此任务」**，时间轴缩放到这件事的完整跨度，拆出已投入 / 计划片段、实际与预估用时、关联 AI 会话和并行事项；点左上角「← 螺旋」返回：",
    `![单任务聚焦（2.5D）：任务完整跨度、已投入与计划片段、关联 AI 会话](${WELCOME_GUIDE_IMAGE_BASE}/guide-focus-task-25d.webp)`,
    "",
    "### 🌀 螺旋复盘功能图览（入口 · 周期复盘 · 长程纵览）",
    "",
    "1. **入口在哪**：点击左侧螺旋顶栏右上角的统计图标（或在命令面板运行 `预估 vs 实际（复盘）` / `打开长程历史纵览`），即可打开全屏复盘工作台：",
    `![螺旋复盘入口：点击左侧螺旋顶栏右上角统计图标](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-entry.webp)`,
    "2. **周期复盘（日 / 周 / 月六维复盘）**：一屏看清时间账单分布、预估准确度、主线与计划兑现、人机并行杠杆与 24 小时节律热力分布：",
    `![螺旋复盘 · 周期复盘面板](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-period.webp)`,
    "3. **长程纵览（7–400 天多日钟盘 & 中心节奏重心环）**：一环一天鸟瞰近月作息漂移、中心节奏重心偏心圆、周期螺旋与多维对比：",
    `![螺旋复盘 · 长程纵览多日钟盘与中心节奏重心环](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-overview.webp)`,
    "4. **2.5D 工作量立体视图（主螺旋 2.5D + 长程纵览多日钟盘 / 周期螺旋 2.5D）**：点主螺旋顶栏叠层图标（右键切等轴 / 高俯视）或纵览页 **`2.5D`** 按钮，把并发工作量与多日投入拔高成 360° 可旋转立体浮雕：",
    `![主螺旋 2.5D 工作量立体视图](${WELCOME_GUIDE_IMAGE_BASE}/guide-spiral-25d.webp)`,
    `![长程纵览多日钟盘 2.5D 视图](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-dial-25d.webp)`,
    `![长程纵览周期螺旋 2.5D 视图](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-cycle-25d.webp)`,
    "5. **原地搜索即分布 & 周期螺旋双轨短刺（v2.14.0）**：在长程纵览顶栏独立查询行输入任务标题、`#标签`、`proj:` 或 `agent:`/`@`，立即在 400 天时间线、2D/2.5D 钟盘、周期螺旋、流向图与选中日检查器 **7 面同步高亮**，单行读数展示命中天数、累计时长与峰值周；月 / 季 / 年周期螺旋升级为**外弧持续时长 × 内沿对数短刺（笔记 / AI 会话 / 番茄钟频次）**双轨编码：",
    `![长程纵览原地搜索即分布与 2.5D 周期螺旋双轨短刺](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-search-cycle.webp)`,
    "6. **流向图入口在哪**：先打开「螺旋复盘」（点左侧螺旋顶栏右上角统计图标，或命令面板运行 `打开长程历史纵览`），切到顶栏 **「长程纵览」** 标签页，再点击工具栏中的 **`流向图`** 按钮即可进入；也可以在「周期复盘」的「🎯 项目投入 vs 主线计划对齐」卡片右上角点 **`流向图 →`** 直达：",
    `![流向图入口：在「螺旋复盘 → 长程纵览」顶部工具栏点击「流向图」](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-entry.webp)`,
    "7. **流向图 Streamgraph（投入时间 · Token · 精力演变，默认「星流」/ 可切「壳纹」）**：随着时间发展，直观呈现你在各项目上投入的时间、不同 AI 模型的 Token 消耗、各 AI 助手协作时长，以及主线 / 计划 / 事件 / 游戏 / AI 精力结构的变化与重心迁徙：",
    `![长程纵览流向图 · AI 项目（星流 Galaxy）](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-projects.webp)`,
    `![长程纵览流向图 · AI 模型（Tokens 演变）](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-models.webp)`,
    `![长程纵览流向图 · AI 助手（协作时长）](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-agents.webp)`,
    `![长程纵览流向图 · 精力结构（人机配比）](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-energy.webp)`,
    `![长程纵览流向图 · 壳纹 Ink 皮肤](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-ink.webp)`,
    "8. **时间线滞后拖拽 × 流向图实时响应演示（v2.14.0 · 30 秒，无声，国内直连）**：拖动 400 天时间线窗口或焦点指针（死区内稳住不抖动，贴边平滑推进窗口），流向图实时流畅重排：",
    `<video controls playsinline preload="metadata" poster="${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream-poster.webp" src="${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream.mp4" style="width:100%;border-radius:10px"></video>`,
    `[▶ 在浏览器打开高清演示视频（国内直连）](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream.mp4)`,
    "",
    "### 👇 1. 最近更新的功能（v2.6.8 – v2.14.0）",
    "",
    "0. **🔎 v2.14.0 & v2.13.x 重点升级**",
    "\t- **长程纵览原地搜索即分布（v2.14.0）**：独立查询行支持任务标题、`#标签`、`proj:`、`agent:`/`@`，7 面视图同步投影高亮并给出命中天数 / 累计时长 / 峰值周。",
    "\t- **周期螺旋双轨编码 & 时间线滞后拖拽（v2.14.0）**：月 / 季 / 年周期螺旋叠加外弧持续时长与内沿对数短刺；时间线焦点拖拽加入死区滞后联动与 rAF 分层渲染。",
    "\t- **视觉主题、侧栏折叠与 Agent Deck 对齐（v2.13.4–v2.13.13）**：新增 4 套视觉主题、侧栏分区折叠与稳态 Tidy 单次撤销、任务多选批量操作、跨天续聊完整菜单，AI 项目统计与 worktree 归并严格对齐 Agent Deck。",
    "",
    "1. **🧭 长程纵览与节律重心偏心圆（v2.8.x 核心升级）**",
    "\t- 切换到顶栏 **「长程纵览」** 或运行 **「打开长程历史纵览（多日钟盘 / 周期螺旋）」**，一屏统合近 90–400 天日记、番茄钟、Agent 协作与游戏记录（内置 `overview-cache.json`，90 天秒开、后台分片补齐 400 天）。",
    "\t- **节奏重心偏心圆（v2.8.2）**：30 天钟盘中心新增偏心环、集中度牵引指针与 AI 作息叠加环，悬停或点击外圈单日/周环即柔和压暗其余环，联动内圈 48 槽半小时频次花瓣对比。",
    "\t- **五重分析视图**：节律阶段时间线（`上轴：人类记录、下轴：AI 记录`，默认 7 天，支持 `7 / 30 / 60 天` 及自定义天数、点击月份、拖拽选日与阶段重命名）+ 多日钟盘（可拖拉旋转「时段窗」与起止中位曲线）+ 周期螺旋 + **流向图**（星流 / 壳纹双皮肤，追踪项目投入时间、模型 Token、AI 助手与精力结构随时间演变）+ 5 种对比视图与 48 槽雷达。",
    "\t- **洞察与日记沉淀**：选中日支持 1–5 分自评与批注追加写入当日日记，关键发现、进阶洞见与行动建议持久化保存在 `overview-meta.json`。",
    "2. **📏 六维螺旋复盘：看清时间去哪了、为什么总估不准**",
    "\t- **全周期体检**：支持 **日 / 周 / 月** 切换与翻页，一屏看清时间账单、近 8 周预估校准趋势、主线兑现与跨天顺延清单。",
    "\t- **节律与偏差诊断**：24 小时节律热力带、人机并行杠杆、双侧高低估榜单与可持久化原因归因。",
    "\t- **一键沉淀闭环**：支持 **`📝 写入今日日记`**、**`📋 复制 Markdown`** 或 **`🤖 交给主力 Agent 复盘`**。",
    "3. **🗓 一键复制 AI 日工作规划提示词 & 本地 Agent Skill**",
    "\t- 运行 **`复制给 AI 规划今日日程（含时间消费画像）`**（或明日），或在「螺旋复盘 / 长程纵览 / 设置→复盘与计时」点击 **`🗓 AI 规划`**。",
    "\t- 自动打包真实作息中位、高产 3 小时窗、分类估时倍率、连续顺延项与今日固定事件/余量，粘贴给任意 AI 即可生成直接可写回日记的螺旋排程（配套 Claude Code / Codex Skill 见 `docs/ai-planner-prompt.zh-CN.md`）。",
    "4. **🖱 盘面右键随手建项、二级菜单、任务置顶与补录实际用时**",
    "\t- **空白/未记录块**右键直建：在螺旋未着色的未来空档或过去未记录区间右键，按点击时刻快速新建预定任务、固定事件、灵活待办、补记已完成项、填满当前空档开番茄钟，或设今日起床/收工时刻。",
    "\t- **防误触二级菜单 & 按日`📌 置顶`**：任务右键菜单内置带安全三角悬停保护的「任务状态」「重要程度」二级菜单；**`📌 置顶`** 不改写日记原文，在列表顶部集中展示并支持一键清空。",
    "\t- **补录实际用时**：忘记开启计时的已完成任务，右键即可补录真实耗时段并纳入复盘。",
    "5. **🍅 轻量化番茄钟、快捷推进进度与优先级彩色小方块**",
    "\t- **外沿无感番茄钟**：容量区切换 `15m` / `25m` / `自定义`（或右键任务行 / 螺旋色块、在固定事件上开 **独立番茄钟**）；外沿实线显示已专注、虚线显示预订且不挤占后续排程，满 1 分钟自动写回 `- ⏱ HH:MM–HH:MM · 共 Xm`。",
    "\t- **高效交互与镜像同步**：未完成人工任务支持 `Shift+Click`（`Alt+Shift+Click` 回退）按 25%/10% 步进直到 `DONE`；`![[源笔记#^块号]]` 镜像任务修改状态/优先级/进度会直接回写源笔记。",
    "\t- **彩色优先级与简写规范**：`[#A]` / `[#B]` / `[#C]` 与 `todo a` / `todoa` / `[ ] b` 等简写离行自动规范并渲染红 `A` / 琥珀 `B` / 蓝 `C` 方块（`todo a book` 等英文冠词不误触发）。",
    "6. **🌀 视觉与嵌入升级：外圈 2D 避让标签、回放字幕与日记内嵌螺旋**",
    "\t- **外圈可读性打磨**：宽屏下沿轮廓 2D 避让排布双行详情卡片或紧凑标签（底部弧段自动向下引出）；悬停任意弧段或斜纹未记录区同步高亮引导线与顶部详情；回放全天时顶部实时显示当前时刻字幕，顶栏提供 **`👁 隐藏已完成`**、**`🏷 外圈标签`** 与 **`▾ 折叠螺旋`** 快捷开关。",
    "\t- **日记内嵌只读螺旋**：运行 **「在日记里插入螺旋图」** 或写入空 `nautilus-spiral` 代码块，即可在阅读视图与实时预览中交互预览当天螺旋、一键跳回原任务行。",
    "7. **⚖️ 精细预算与灵活作息：双笔预算、整块排程与自动扩框**",
    "\t- **预算更清晰**：容量区实时拆分 **`可排 / 事件`** 双笔预算与「排不下」总账；支持整块排程（不拆段）、父任务下无时长子步骤自动折叠预算，以及不区分大小写的 `todo` / `Todo` / `TODO` 识别。",
    "\t- **作息随动不卡死**：顶栏右侧「⋯」更多选项 →「自定义作息」一键切换内置作息（默认 **晚睡 `08–次日04`** / `常规 07–24` / `夜猫 08–次日08`）或自定义预设；早起、熬夜或记录超出预设时圆盘自动外扩，支持 `早上 / 下午 / 次日` 与 AM/PM 跨午夜区间。",
    "8. **⚙️ 七页设置导航、轻量预设与缺日记智能引导**",
    "\t- **七页设置导航**：重构为 **「作息与日记」「日历与提醒」「显示与外观」「复盘与计时」「Agent 与活动」「Pro」「关于」** 七页配固定「本页目录」，支持一键切换**「预估优先（轻量）」**与**「完整执行与复盘」**预设及 24h 自动/手动检查更新。",
    "\t- **缺日记智能引导**：当日记尚未创建时可任选 **「自动新建」**（支持 `{{title}}`、`{{date}}`、`{{time}}`、`{{ai}}` 模板）或 **「手动新建」**，启用 Agent Deck 时双方自动共享配置。",
    "",
    "### 🚀 2. 基础使用教程（3 分钟上手）",
    "",
    "> [!info] 安全练习说明（不影响你的真实日程、小组件与统计）",
    `> - 这份笔记放在 \`${WELCOME_GUIDE_PATH}\`，位于日记目录之外，**不会污染真实日记统计、小组件待办列表或复盘数据**。`,
    "> - 下面所有示例日程都放在**代码块**里，可直接点右上角复制按钮粘贴到「今天的日记」里试跑，左侧螺旋会立刻实时画出排程。",
    "> - 以后随时可以在命令面板搜索 **「打开螺旋日程示例与使用指南」**（`Open Nautilus Spiral guide & example note`）重新打开本页。",
    "",
    "#### 1）确认日记目录与作息",
    "- 螺旋日程首次启用时会在 **左侧栏** 打开，并自动读取 Obsidian 核心「日记」或 Periodic Notes 的目录与日期格式（可在 **设置 → 作息与日记** 中手动覆盖）。",
    "- 默认预设为 **🌙 晚睡**（`08:00–次日04:00 · 04:00换日`）；如果你的日常作息不同，点击螺旋顶栏右侧 **「⋯」更多选项 →「自定义作息」** 选择合适作息或保存自定义预设。",
    "",
    "#### 2）把下面这段练手日程复制到「今天的日记」试试看",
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
    "#### 3）每天怎么看、怎么点",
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
    "### 📏 3. 螺旋复盘示例展示（六维周复盘 + 长程纵览）",
    "",
    "在复盘视图点击 **`📝 写入今日日记`** 或 **`📋 复制 Markdown`** 后，会按以下六维结构输出完整复盘摘要（以下示例放在代码块中，不会写入你的真实统计）：",
    "",
    "```markdown",
    "## 📏 周复盘 · 2026-11-23 – 2026-11-29",
    "",
    "- **时间账单**：主线 14h20m · 任务 6h15m · 事件 8h30m · AI 协作 9h40m · 未记录 3h10m",
    "- **预估校准**：12 件已对比（预计 18h30m → 实际 19h55m，×1.08，±20% 命中 9 件）",
    "- **计划兑现**：主线 5/6（83%） · 计划内 11/14（79%） · 计划外完成 3 · 连续顺延 1 件",
    "- **人机协同**：纯人工 10h55m · 任务挂 AI 9h40m · 全局墙钟 / Agent 合计 9h40m / 24h15m（×2.5 并行 · 1.84M tok）",
    "- **专注与碎片**：平均连贯段长 42m · 番茄钟完成/中断 18/2 · 日均事件 2.1 · 日间最大空闲均长 1h50m",
    "- **计划对齐与漂移**：日记内 88%（主线 62% · 其余计划 26% · AI 记入 91%）· 未关联 12%",
    "- **估时对照（AI 辅助 vs 纯人工）**：AI 辅助 5 件（×0.92） · 纯人工 7 件（×1.19）",
    "- **并发节律**：人机同屏 6h20m · AI 后台 3h20m · 并行 5h45m（峰值 4 路）",
    "- **估短最多的 3 项**：重构多日钟盘绘制（2h→3h10m · 边界用例多）；排查跨日番茄钟写回（30m→55m）",
    "- **连续顺延清单**：整理周报模板（顺延 4 天）",
    "- **偏差归因统计**：技术调研未知 3 次 · 外部打断 2 次 · 临时插单 1 次",
    "",
    "### 复盘小结",
    "- 这周做得好：主线上午连贯段稳定保持 40m+，AI 并行杠杆稳定在 ×2.5",
    "- 下周调整 1 件事：跨模块重构类任务初始预估统一 ×1.3 留余量",
    "```",
    "",
    "> [!tip] 怎么打开螺旋复盘与长程纵览",
    "> - 点击侧栏螺旋顶部 `📏` 按钮（或运行命令 **`预估 vs 实际（复盘）`**）进入 **周期复盘（日 / 周 / 月）**；点右上角 `Pro` 胶囊可查看权益或激活 License Key。",
    "> - 切换到顶栏 **「长程纵览」**（或运行 **`打开长程历史纵览（多日钟盘 / 周期螺旋）`**），即可查看 7–400 天同心钟盘、**中心节奏重心偏心圆**、周期螺旋、5 种对比雷达及一键 `🗓 AI 规划` 提示词。",
    "",
    "---",
    "",
    "### 🤝 4. 与 Agent Deck 联动使用",
    "",
    "同时安装 **Nautilus Spiral（螺旋日程）** 与 **Agent Deck** 后，你负责写计划与把关，Agent Deck 负责把 AI 会话写进日记，螺旋日程负责排程、计时与全局复盘——**两款插件各司其职、零冲突协作**：",
    "",
    "1. **清晰分工、不重复扫盘**",
    "\t- Agent Deck 独占日记中的 AI 写入（支持 21+ 本地助手与自定义 ACP CLI）；螺旋日程直接复用其全量会话数据源，自动收起面板与弹窗里重叠的汇总信息。",
    "\t- 螺旋内圈按不同颜色绘制各个 Agent 的活跃时段，悬停或双击即可定位日记或在 Agent Deck 打开。",
    "2. **实时状态色、悬停详卡与会话直达**",
    "\t- 关联会话处于运行、待检视（`TOREVIEW`）、等你允许（`NEEDOK`）、排队（`QUEUED`）、撞限额（`HITLIMIT`）或报错（`ERRORED`）时，螺旋块与「接下来」同步变色，但不覆盖手动 `PAUSED`/`DONE`。",
    "\t- 悬停或双击内圈弧线可钉住顶部 **Agent 详情浮卡**（直达原对话或原客户端，按 `Esc` 收起），无缝兼容跨天续聊引用标记。",
    "3. **同一套日界与模板策略**",
    "\t- Agent Deck 自动跟随螺旋日程的 **「日记日期分界」**（深夜会话准确归入当天），双方共享缺日记引导配置与 `{{ai}}` AI 记录落点。",
    "4. **拖拽挂子块 & 交叉协同复盘**",
    "\t- 在 Agent Deck 把会话卡片拖到你的手写任务下挂为缩进 `🤖` 子块并记录 `- ⏱` 时段后，AI 用时自动上卷进人机拆账，同时保护 `🤖` 任务不被人工 `DOING` 上限、超时暂停或番茄钟误绑定。",
    "\t- 螺旋复盘中可直接查看主线对齐与漂移、AI 辅助 vs 纯人工预估准确度、高拉扯返工与多路并行节律。",
    "5. **镜像任务互通 & 一键让主力 Agent 复盘**",
    "\t- Agent Deck 原地看板与日记中使用的 `![[笔记#^块号]]` 镜像任务同样会展开进螺旋排程。",
    "\t- 在 **六维螺旋复盘** 点击 **「🤖 交给主力 Agent 复盘」**，可直接把统计摘要写入日记并派发给主力 Agent 给出改进建议。",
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
    "### ⌨️ 5. 常用命令速查（Command Palette）",
    "",
    "| 命令名称 | 用途 |",
    "|---|---|",
    "| `打开螺旋日程` | 在左侧栏打开并聚焦螺旋日程视图 |",
    "| `切换聚焦此时此刻视图` | 在全天螺旋与「聚焦此刻 1h」水平卷轴之间切换 |",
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
    "### 🎉🎉🎉 Introducing Nautilus Spiral Pro (One-Time Purchase · 6 Months Free Updates · Plugin + Upcoming iOS)",
    "",
    "> [!tip] Want to Try or Support Nautilus Spiral Pro?",
    "> Daily 2D spiral scheduling stays **free forever**; deep multi-day analytics, Focus View, and 2.5D workload relief views belong to **Nautilus Spiral Pro** (**14-day full free trial** starting on your 2nd open of Review, Focus View, or Main Spiral 2.5D).",
    "> - **Free Forever**:",
    ">   - Daily 2D spiral scheduling",
    ">   - Journal parsing",
    ">   - Outer-rail Pomodoro",
    ">   - Read-only calendar sync & sidebar **Day review**",
    ">   - ...",
    "> - **Pro Capabilities**:",
    ">   - **Focus View (1h Focus Now · Single-Task Focus)**",
    ">   - **2.5D Main Spiral workload relief view** (Isometric / High-Angle, 360° turntable rotation, 1×–3× concurrency relief, smooth transitions)",
    ">   - 7–400d Long-Range Overview (with **2.5D Multi-Day Dial & Cycle Spiral** relief views and **Streamgraph**)",
    ">   - 6-dimensional Spiral Review",
    ">   - One-click AI daily planning profile",
    ">   - Clear, complete long-term journal review",
    ">   - Insights into daily rhythm & peak energy windows",
    ">   - ...",
    "> - **One-Time Perpetual License**: Pay **$9** once, own forever with 6 months of free version updates (owned versions remain usable forever with no forced renewal). Includes a 14-day full free trial starting on your 2nd open of Review, Focus View, or 2.5D Spiral, unlocks offline with your License Key or online across 2 devices (zero journal data leaves your device), and **unlocks both the desktop plugin edition and the upcoming standalone iOS edition**.",
    "> - **Feedback priority**: Because **we value paid users' feedback**, any feature requests or ideas posted on the [Feature Roadmap](https://matsuri.site/portfolio/journal-workflow/#wishlist) will be prioritized—or join the [User Group](https://matsuri.site/portfolio/journal-workflow/#community) for direct discussion.",
    "> 👉 **[Get Nautilus Spiral Pro Early-Bird Key ($9)](https://matsuri.site/portfolio/journal-workflow/#pro)**",
    "",
    "### 🎯 Focus View Visual Guide (1h Focus Now · Single-Task Focus)",
    "",
    "1. **Focus Now (1h)**: Click the crosshair icon in the Main Spiral header (or run `Toggle Focus Now view`) to unroll the spiral into a horizontal timeline from 15 minutes before now to 45 minutes after, with a headline telling you what's running and how long until the next item; with 2.5D on, entering and leaving focus plays a 3D unfold:",
    `![Focus Now 1h (2.5D): horizontal timeline, headline, and task cards for the window](${WELCOME_GUIDE_IMAGE_BASE}/guide-focus-now-25d.webp)`,
    "2. **Single-task focus**: Right-click any task or event arc / outer label and pick the first item, **◎ Focus this task**. The timeline zooms to that item's full span, split into worked / planned sessions with actual vs. estimated time, linked AI sessions, and overlapping items; click **← Spiral** to return:",
    `![Single-task focus (2.5D): full task span, worked and planned sessions, linked AI session](${WELCOME_GUIDE_IMAGE_BASE}/guide-focus-task-25d.webp)`,
    "",
    "### 🌀 Spiral Review Visual Guide (Entry · Period Review · Long-Range Overview)",
    "",
    "1. **Where to open**: Click the bar-chart review icon at the top-right of the left Spiral header (or run `Estimate vs actual (review)` / `Open long-term history overview`):",
    `![Spiral Review entry: click the top-right review icon in the Spiral sidebar](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-entry.webp)`,
    "2. **Period Review (Day / Week / Month 6D Dashboard)**: Inspect your time budget, estimate calibration, mainline fulfillment, human-AI parallel leverage, and 24-hour rhythm heatmap at a glance:",
    `![Spiral Review Period Dashboard](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-period.webp)`,
    "3. **Long-Range Overview (7–400d Concentric Dial & Rhythm Gravity Ring)**: Zoom out across weeks or months with one-ring-per-day spirals, the centered Rhythm Gravity Ring, Cycle Spiral, and multi-mode Compare views:",
    `![Spiral Review Long-Range Overview Concentric Dial and Rhythm Gravity Ring](${WELCOME_GUIDE_IMAGE_BASE}/guide-review-overview.webp)`,
    "4. **2.5D Workload Relief Views (Main Spiral 2.5D + Overview Dial & Cycle 2.5D)**: Click the layers toggle in the Main Spiral header (right-click switches Isometric / High-Angle) or **`2.5D`** in Overview to extrude concurrent human + AI effort into a 360° turntable relief:",
    `![Main Spiral 2.5D Workload Relief View](${WELCOME_GUIDE_IMAGE_BASE}/guide-spiral-25d.webp)`,
    `![Long-Range Overview Concentric Dial 2.5D View](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-dial-25d.webp)`,
    `![Long-Range Overview Cycle Spiral 2.5D View](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-cycle-25d.webp)`,
    "5. **Live Search-as-Distribution & Dual-Track Cycle Ticks (v2.14.0)**: Type a task title, `#tag`, `proj:`, or `agent:`/`@` in Overview's dedicated query row to highlight matches in place across **all 7 surfaces** (400-day timeline, 2D/2.5D dial, Cycle Spiral, Streamgraph, and Selected Day inspector) with matched days, total duration, and peak week. Month / Quarter / Year Cycle Spirals pair **outer duration arcs with inner-rim log-scaled event ticks** (notes, AI sessions, Pomodoros):",
    `![Long-Range Overview live search-as-distribution and 2.5D Cycle Spiral dual-track ticks](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-search-cycle.webp)`,
    "6. **Where to open Streamgraph**: Open **Spiral Review** (click the top-right bar-chart icon in the Spiral sidebar, or run `Open long-term history overview`), switch to the **Overview** tab in the header, then click **`Stream`** in the Overview toolbar; or click **`Streamgraph →`** at the top right of the **🎯 Project investment vs plan alignment** card in Period Review to jump straight there:",
    `![Streamgraph entry: open Spiral Review → Overview tab and click Stream in the toolbar](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-entry.webp)`,
    "7. **Streamgraph (Time, Tokens & Energy Over Time · Galaxy default / Ink toggle)**: Visualize how your time across projects, AI model token consumption, AI assistant collaboration hours, and overall energy mix evolve and shift over time:",
    `![Long-Range Overview Streamgraph · AI Projects (Galaxy)](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-projects.webp)`,
    `![Long-Range Overview Streamgraph · AI Models (Tokens)](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-models.webp)`,
    `![Long-Range Overview Streamgraph · AI Agents (Hours)](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-agents.webp)`,
    `![Long-Range Overview Streamgraph · Energy Mix](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-energy.webp)`,
    `![Long-Range Overview Streamgraph · Ink Skin](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-stream-ink.webp)`,
    "8. **Hysteresis Timeline Drag × Live Streamgraph Demo (v2.14.0 · 30s, silent)**: Scrub the 400-day timeline window or focus cursor (deadband prevents jitter; pushing an edge gently advances the window) as the Streamgraph responds smoothly:",
    `<video controls playsinline preload="metadata" poster="${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream-poster.webp" src="${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream.mp4" style="width:100%;border-radius:10px"></video>`,
    `[▶ Open HD demo video in browser](${WELCOME_GUIDE_IMAGE_BASE}/guide-overview-timeline-stream.mp4)`,
    "",
    "### 👇 1. What's New (v2.6.8 – v2.14.0)",
    "",
    "0. **🔎 v2.14.0 & v2.13.x Highlights**",
    "\t- **Overview Search-as-Distribution (v2.14.0)**: Dedicated query row (`title`, `#tag`, `proj:`, `agent:`/`@`) projects highlights across all 7 surfaces with matched days, duration, and peak week.",
    "\t- **Cycle Dual-Track Ticks & Hysteresis Timeline (v2.14.0)**: Month / Quarter / Year Cycle Spirals pair outer duration arcs with inner-rim log-scaled ticks; timeline dragging adds deadband hysteresis and rAF live/commit layering.",
    "\t- **Themes, Sidebar Folding & Agent Deck Parity (v2.13.4–v2.13.13)**: Adds 4 visual themes, collapsible sidebar sections with stable Tidy + single undo, multi-select batch actions, full context menus for continued sessions, and AI project/worktree parity with Agent Deck.",
    "",
    "1. **🧭 Long-Range Overview & Rhythm Gravity Ring (v2.8.x Flagship)**",
    "\t- Switch to **Overview** in the header or run **Open long-term history overview (dial / cycle spiral)** to unify 90–400 days of daily notes, Pomodoros, AI collaboration, and games in one workspace (backed by incremental `overview-cache.json`—instant 90-day open with background backfill to 400 days).",
    "\t- **Center Rhythm Gravity Ring (v2.8.2)**: Added the centered gravity ring (`r=35`) with concentration needle and AI dashed overlay; hovering or clicking any outer day/week ring smoothly dims other rings while highlighting the inner 48-slot half-hour petals.",
    "\t- **Five Analytical Lenses**: Rhythm-Phase Timeline (`Upper axis: Human records · Lower axis: AI records`; default 7d, `7 / 30 / 60 days` or custom days, month jump, drag selection, phase renaming), Multi-Day Concentric Dial (draggable time window + median start/end curves), Cycle Spiral (2 turns = Week/Month/Quarter/Year), **Streamgraph** (Galaxy / Ink skins tracking project time, model tokens, AI assistants, and energy mix over time), and 5-mode Compare View + 48-slot radar.",
    "\t- **Actionable Memory**: Rate selected days (1–5), append notes straight to that day's journal, and persist Key Findings, Advanced Insights & Action Suggestions in `overview-meta.json`.",
    "2. **📏 6-Dimensional Spiral Review: See Where Time Goes & Calibrate Estimates**",
    "\t- **Full-Period Dashboard**: Switch between **Day / Week / Month** for time bills, an 8-week estimation calibration trend, mainline fulfillment & cross-day rollovers.",
    "\t- **Deep Diagnostics**: 24-hour rhythm heatmap, human-AI parallel leverage, top under/over-estimates, and persistent deviation reason tags.",
    "\t- **Instant Handoff**: One-click **Append to today's note**, **Copy Markdown**, or **Hand over to primary Agent**.",
    "3. **🗓 One-Click AI Daily Planning Prompt & Companion Agent Skill**",
    "\t- Run **Copy AI daily planning prompt for today (with time profile)** (or tomorrow), or click **🗓 AI Plan** in Spiral Review / Long-Range Overview / Settings → Review & timing.",
    "\t- Bundles real wake/end medians, peak 3h window, category estimate multipliers, rollovers, and today's fixed events/capacity—paste into any AI for copy-ready Nautilus Spiral Markdown (companion Claude Code / Codex Skill in `docs/ai-planner-prompt.md`).",
    "4. **🖱 Empty-Slot Right-Click Entry, Submenus, Daily Pinning & Time Backfill**",
    "\t- **Empty-slot right-click** creation: Right-click any uncolored future gap or past unrecorded stretch to create a scheduled task, fixed event, flexible to-do, retroactive completed item, gap-filling Pomodoro, or set today's bounds.",
    "\t- **Aim-Safe Submenus & 📌 Pin**: Task menus add **Task status** and **Priority** submenus (safe-triangle hover protection) plus daily **📌 Pin** (pinned group at top of the list without altering your note).",
    "\t- **Retroactive time entry**: Right-click untimed completed tasks for **manual actual-time backfill**.",
    "5. **🍅 Lightweight Pomodoro, Quick Progress Stepping & A/B/C Badges**",
    "\t- **Zero-Disruption Pomodoro**: Pick `15m` / `25m` / `Custom` under capacity—or right-click any task row / spiral segment (fixed events support a **Standalone Pomodoro**)—rendering a solid elapsed arc + dashed reservation on the outer rail and writing `- ⏱ HH:MM–HH:MM · total Xm` automatically after ≥1 minute.",
    "\t- **Fast Progression & Mirror Sync**: `Shift+Click` (`Alt+Shift+Click` to step back) advances progress in 25%/10% steps up to `DONE`; `![[Source Note#^block-id]]` mirror embeds sync status, priority, and progress changes back to the source note.",
    "\t- **Color Priority Badges & Auto-Normalization**: `[#A]` / `[#B]` / `[#C]` and shorthands (`todo a`, `todoa`, `[ ] b`, `DOING 14:05 a`, or `- a` under `todos:`) auto-normalize on line blur into compact red `A` / amber `B` / blue `C` badges without touching English phrases like `todo a book`.",
    "6. **🌀 Visual Polish & Embedded Spirals: 2D Outer Callouts, Inspection & Captions**",
    "\t- **Outer Callout Labels & Inspection**: Wide panels arrange two-line detail cards or contour-aligned labels around the spiral rim with 2D collision avoidance (dropping below for lower arcs); hovering arcs or hatched unrecorded stretches highlights leader lines, full-day playback shows live time captions, and the right header adds **Hide done**, **Outer labels**, and **Collapse spiral** toggles.",
    "\t- **Embedded Daily Spirals**: Run **Insert spiral chart into daily note** (or write an empty `nautilus-spiral` fence) to embed a read-only interactive spiral inside Live Preview & Reading View with click-to-jump line navigation.",
    "7. **⚖️ Granular Budgets & Adaptive Schedule Dial**",
    "\t- **Live Budget Breakdown**: Capacity bar splits **Schedulable / Events** and overflow totals; optional whole-block scheduling, automatic budget folding for untimed checklist children, and case-insensitive `TODO` / `todo` / `Todo` parsing.",
    "\t- **Adaptive Bounds & Presets**: Click top-right **⋯ (More options) → Custom schedule** in the header to pick built-in presets (default **Late night** `08–+1 04`, **Regular** `07–24`, **Night owl** `08–+1 08`) or save custom presets; earlier wakes and late entries expand the spiral automatically across overnight spans and 12-hour AM/PM ranges.",
    "8. **⚙️ 7-Tab Settings, Lightweight Preset & Shared Missing-Note Wizard**",
    "\t- **7-tab settings**: Reorganized into **Schedule & daily notes**, **Calendars & reminders**, **Display & appearance**, **Review & timing**, **Agents & activity**, **Pro**, and **About** with a sticky **On this page** TOC, one-click **Estimate-first (lightweight)** vs **Full execution & review** presets, and 24h update checks.",
    "\t- **Shared Daily Note Setup**: Missing today's note triggers a clean **Auto-create** (`{{title}}`, `{{date}}`, `{{time}}`, `{{ai}}` templates) or **Create manually** choice—synced automatically with Agent Deck.",
    "",
    "### 🚀 2. Getting Started (3-Minute Quickstart)",
    "",
    "> [!info] Safe Practice Note (Zero Impact on Real Stats, Widgets, or Reviews)",
    `> - This note lives at \`${WELCOME_GUIDE_PATH}\` outside your daily notes folder, so it **never pollutes your real schedule, widgets, or reviews**.`,
    "> - All sample schedules below are placed inside **fenced code blocks**—copy any block into today's daily note to watch the spiral update live.",
    "> - Reopen this note anytime from the Command Palette via **Open Nautilus Spiral guide & example note** (`打开螺旋日程示例与使用指南`).",
    "",
    "#### Step 1: Check your daily notes folder & schedule preset",
    "- On first enable, Nautilus Spiral opens in the **left sidebar** and auto-detects your Obsidian **Daily Notes** or **Periodic Notes** folder and date format (override anytime in **Settings → Schedule & daily notes**).",
    "- The default preset is **🌙 Late night** (`08:00–+1 04:00 · 04:00 cutoff`). Click **⋯ (More options) → Custom schedule** in the spiral header to pick or customize your default wake/end hours and daily note cutoff.",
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
    "### 📏 3. Spiral Review Example Showcase (6D Weekly Review + Long-Range Overview)",
    "",
    "Clicking **Append to today's note** or **Copy Markdown** in Spiral Review exports a structured 6-dimensional digest like the fenced example below (kept inside a code block so it never affects your real stats):",
    "",
    "```markdown",
    "## 📏 Weekly review · 2026-11-23 – 2026-11-29",
    "",
    "- **Time budget**: Mainline 14h20m · Tasks 6h15m · Events 8h30m · Agents 9h40m · Unrecorded 3h10m",
    "- **Estimate accuracy**: 12 compared (Est 18h30m → Actual 19h55m, ×1.08, ±20% within 9 items)",
    "- **Plan fulfillment**: Mainline 5/6 (83%) · Planned 11/14 (79%) · Unplanned done 3 · Stalled 3d+ 1 item",
    "- **Human vs AI**: Human 10h55m · Task AI 9h40m · Global wall / Agent total 9h40m / 24h15m (×2.5 parallel · 1.84M tok)",
    "- **Rhythm & fragmentation**: Avg block 42m · Pomodoro done/int 18/2 · Events/day 2.1 · Avg free block 1h50m",
    "- **Plan alignment**: In-journal 88% (Mainline 62% · Other planned 26% · AI-logged 91%) · Unlinked 12%",
    "- **AI vs human estimates**: AI-assisted 5 (×0.92) · Human-only 7 (×1.19)",
    "- **Concurrency rhythm**: Co-active 6h20m · Background AI 3h20m · Concurrent 5h45m (Peak 4)",
    "- **Most underestimated**: Refactor multi-day dial arcs (2h→3h10m · Edge cases); Debug cross-day Pomodoro writeback (30m→55m)",
    "- **Rollovers**: Tidy weekly report template (4d)",
    "- **Deviation reasons**: Unknown scope ×3 · Interruptions ×2 · Unplanned request ×1",
    "",
    "### Notes & reflection",
    "- What worked well: Kept morning mainline blocks above 40m with steady ×2.5 AI parallel leverage",
    "- One adjustment for next period: Apply a ×1.3 buffer to cross-module refactors upfront",
    "```",
    "",
    "> [!tip] Opening Spiral Review & Long-Range Overview",
    "> - Click the header `📏` button (or run **Estimate vs actual (review)**) to open **Period review (Day / Week / Month)**, and click the top-right `Pro` pill to view benefits or activate your License Key.",
    "> - Switch to the **Overview** tab (or run **Open long-term history overview (dial / cycle spiral)**) to explore the 7–400 day concentric dial, center **Rhythm Gravity Ring**, Cycle Spiral, 5 Compare views, and one-click `🗓 AI Plan` prompt.",
    "",
    "---",
    "",
    "### 🤝 4. Working Together with Agent Deck",
    "",
    "When you run **Nautilus Spiral** alongside **[Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck)**, you plan and review while Agent Deck writes AI session logs into your note—cleanly separated with zero duplicate scans:",
    "",
    "1. **Clear division of labor**",
    "\t- Agent Deck owns AI session tracking and journal write-backs across 21+ local agents and custom ACP CLIs; Nautilus Spiral reuses its session store directly and automatically hides overlapping summary widgets.",
    "\t- Color-coded inner rings visualize each agent's active spans on the spiral—double-click to jump to the note or open in Agent Deck.",
    "2. **Live status sync, hover detail card & session jump-back**",
    "\t- Active states (`DOING`, `TOREVIEW`, `NEEDOK`, `QUEUED`, `HITLIMIT`, `ERRORED`) sync onto spiral arcs and \"Up next\" rows without overriding your manual `PAUSED` or `DONE`.",
    "\t- Hover or double-click an inner-ring arc or linked task to pin the top **Agent hover detail card** (jump straight to the original conversation or client; press `Esc` to dismiss), supporting cross-day resumed session markers.",
    "3. **Shared day cutoff & note creation policy**",
    "\t- Agent Deck follows Nautilus Spiral's **Daily note cutoff** so late-night coding sessions stay on the right business day, and both plugins share one setup wizard and `{{ai}}` anchor policy.",
    "4. **Drag-bound `🤖` child blocks & deepened cross-review**",
    "\t- Dragging a session card onto a manual task in Agent Deck nests it as an indented `🤖` child with `- ⏱`; Spiral rolls those spans into human-vs-AI analytics while shielding `🤖` tasks from manual `DOING` limits, auto-pause timeouts, and Pomodoro binding.",
    "\t- **Nautilus Review** diagnoses mainline alignment vs drift, AI-assisted vs human-only estimates, high-turn rework, and parallel rhythm with one-click jump back to Agent Deck.",
    "5. **Cross-plugin mirrors & AI review handoff**",
    "\t- `![[Note#^block-id]]` mirror tasks stay in sync across Agent Deck boards and Spiral schedules; **Hand over to primary Agent** writes your review digest and dispatches it straight to your primary agent.",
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
    "### ⌨️ 5. Command Palette Quick Reference",
    "",
    "| Command | Action |",
    "|---|---|",
    "| `Open Nautilus Spiral` | Open and focus Nautilus Spiral in the left sidebar |",
    "| `Toggle Focus Now view` | Switch between the full-day spiral and the 1h Focus Now timeline |",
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
    zh
      ? "> 简体中文在前 · [Jump to English Guide](#english-guide)"
      : "> English first · [跳转到中文指南](#中文指南)",
    "",
    zh
      ? `![螺旋日程核心视图一览：新版 2D 侧栏全景、主螺旋 2.5D 工作量立体视图与 30 天多日钟盘 2.5D 浮雕视图](${WELCOME_GUIDE_IMAGE_BASE}/guide-hero-showcase.webp)`
      : `![Nautilus Spiral showcase: refreshed 2D sidebar with Pomodoro and Up next list, Main Spiral 2.5D workload relief view, and 30-day Multi-Day Concentric Dial 2.5D relief](${WELCOME_GUIDE_IMAGE_BASE}/guide-hero-showcase.webp)`,
    zh
      ? "*核心视图一览 — 新版 2D 侧栏全景（左）、主螺旋 2.5D 工作量立体视图（中）与 30 天多日钟盘 2.5D 浮雕视图（右）。*"
      : "*At a glance — Refreshed 2D sidebar (left), Main Spiral 2.5D workload relief (center), and 30-day Multi-Day Concentric Dial 2.5D relief (right).*",
    "",
  ];

  const body = zh
    ? [...zhSection, "", "---", "", ...enSection]
    : [...enSection, "", "---", "", ...zhSection];
  return [...header, ...body, ""].join("\n");
}
