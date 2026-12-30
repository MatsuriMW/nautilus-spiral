> **目前此项目还比较早期，正在快速迭代中，可能 bug 较多或体验上略粗糙。欢迎提 [Issue](https://github.com/MatsuriMW/nautilus-spiral/issues)、[PR](https://github.com/MatsuriMW/nautilus-spiral/pulls)，去[用户群](#用户群)反馈，或者给我发邮件（[matsuriismywaifu@gmail.com](mailto:matsuriismywaifu@gmail.com)）。**

<div align="center">

<img src="assets/hero-banner.svg" width="100%" alt="螺旋日程 Nautilus Spiral — 由日记驱动的 Obsidian 螺旋日计划" />

<br />

[English](README.md) · **简体中文**

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/license-AGPL--3.0--or--later-3b82f6.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/MatsuriMW/nautilus-spiral?color=ef5b5b&label=release)](https://github.com/MatsuriMW/nautilus-spiral/releases)

[**安装插件**](#快速开始安装与使用) · [What's New](#whats-new) · [螺旋日程 iOS](#螺旋日程-ios) · [Nautilus Spiral Pro](#nautilus-spiral-pro) · [功能文档 (Wiki)](https://github.com/MatsuriMW/nautilus-spiral/wiki) · [与 Agent Deck 联动](#与-agent-deck-联动) · [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist) · [用户群](#用户群) · [X (@Matsurimywaifu)](https://x.com/Matsurimywaifu)

</div>

<p align="center">
  <img src="./assets/hero-showcase.png" width="840" alt="螺旋日程核心视图一览：新版 2D 侧栏全景、主螺旋 2.5D 工作量立体视图与 30 天多日钟盘 2.5D 浮雕视图" />
</p>
<p align="center"><sub><b>核心视图一览</b> — 新版 2D 侧栏全景（左）、主螺旋 2.5D 工作量立体视图（中）与 30 天多日钟盘 2.5D 浮雕视图（右）。</sub></p>

把今天日记里的事件和待办画成一圈螺旋：固定事件钉在它的时刻上，待办按顺序和预计时长，从「现在」开始自动填进空档。时间往前走，没做完的任务跟着往后流；排不下的，当场告诉你缺多少。

界面跟着 Obsidian 的语言自动切换中文或英文。

<p align="center">
  <img src="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-search-cycle.webp" width="840" alt="长程纵览原地搜索即分布（400 天时间线同步高亮）与 2.5D 周期螺旋双轨短刺编码" />
</p>
<p align="center"><sub><b>v2.14 长程纵览新交互</b> — 原地搜索即分布（7 面同步联动）与 2.5D 周期螺旋双轨编码（外弧时长 × 内沿对数短刺）。</sub></p>

<p align="center">
  <a href="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.mp4"><img src="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.gif" width="840" alt="长程纵览时间线滞后拖拽与流向图实时响应演示（30 秒，无声）" /></a>
</p>
<p align="center"><sub>30 秒演示（无声）：拖动 400 天时间线窗口与焦点指针，流向图实时流畅重排 · 点击动图观看 <a href="https://matsuri.site/images/nautilus-spiral-guide/guide-overview-timeline-stream.mp4">高清 MP4（国内直连）</a></sub></p>

## 目录

- [What's New](#whats-new)
- [螺旋日程 iOS](#螺旋日程-ios)
- [Nautilus Spiral Pro](#nautilus-spiral-pro)
- [它有什么功能](#它有什么功能)
- [快速开始：安装与使用](#快速开始安装与使用)
- [与 Agent Deck 联动](#与-agent-deck-联动)
- [用户群](#用户群)
- [反馈与后续](#反馈与后续)

---

## What's New

近期版本（含 **v2.14**）新增了 **长程纵览原地搜索即分布、周期螺旋双轨编码与时间线滞后联动拖拽**、**4 套视觉主题与跨端兼容**、**聚焦视图**（此刻 1h / 单任务聚焦，支持 2.5D 立体展开）、**2.5D 工作量立体视图**（主螺旋 2.5D 工作量浮雕 + 长程纵览多日钟盘 & 周期螺旋 2.5D）、**长程纵览「流向图（Streamgraph）」**（星流 Galaxy / 壳纹 Ink 双皮肤，追踪各项目时间、模型 Token、AI 助手与精力结构随时间的演变）、**长程纵览（多日历史复盘工作台）**、**螺旋外圈引导标签**、**悬停联动高亮与未记录时段查看**、**紧凑顶栏作息与标签开关**、**日记内嵌只读螺旋图**（`nautilus-spiral` 代码块）、**七页设置导航**（含「Pro」专页、预估优先轻量预设与独立「复盘与计时」页）、**中英双语示例与使用指南**，以及**六维螺旋复盘面板**（支持日 / 周 / 月视角）。

- **长程纵览新交互（v2.14）**：支持在顶栏按任务标题、`#标签`、`proj:`、`agent:`/`@` 进行原地「搜索即分布」（同步点亮 7 个视图面，单行显示命中天数、累计时长与峰值周）；周期螺旋月 / 季 / 年视角新增外弧持续时长 × 内沿对数短刺（笔记 / AI 会话 / 番茄钟频次）双轨编码；400 天时间线支持窗口刚性平移与焦点指针滞后联动拖拽。
- **4 套视觉主题、侧栏效率与跨端兼容**：内置 **Paper / Parchment / Ink Dark / Vivid** 四套视觉主题；支持侧栏分区折叠、任务多选批量操作、任务行悬停聚焦与 `Alt+Click` 右分栏跳转、手写日记稳态整理（支持单次撤销）及第 3 天作息自检卡；补齐平板与移动端触控适配（长按菜单、2.5D 双指捏合缩放、兼容 iOS < 16.4 Safari 零正则后行断言），并支持只读合并来自伴生 iOS 版的 `.nautilus-spiral/ios-state` LWW 边车状态。

- **聚焦视图（此刻 1h · 单任务聚焦）**：点主螺旋顶栏准星图标（或运行「切换聚焦此时此刻视图」），螺旋展开成「此刻前 15 分钟 → 后 45 分钟」的水平卷轴，顶部一句话告诉你正在做什么、下一项还有多久；在任意任务或日程弧段 / 外圈标签上右键选 **「◎ 聚焦此任务」**，时间轴自动缩放到这件事的完整跨度，拆出已投入 / 计划片段、关联 AI 会话与并行事项。开着 2.5D 时，进出聚焦是一段从螺旋到卷轴的立体展开动画；聚焦画面同样可以复制或导出 PNG。
- **2.5D 工作量立体视图**：在主螺旋顶栏或「长程纵览」点击 **`2.5D`**（主螺旋支持右键切换等轴 / 高俯视视角），将人工投入、AI 并发、番茄钟与当日笔记脉冲抬升为可交互立体地形，配 `1×–3×` / 当日总量标尺、360° 拖拽旋转、滚轮缩放平移、双击复位与 `?` 读图浮卡。
- [**长程纵览（多日历史复盘）**](#长程纵览多日历史复盘与节律洞察)：在「螺旋复盘」顶栏切到「长程纵览」或运行命令「打开长程历史纵览（多日钟盘 / 周期螺旋）」，整合近 90–400 天日记历史，包含**顶部工具栏与时间线**、**多日钟盘（2D / 2.5D）**、**周期螺旋（周/月/季/年 · 2D / 2.5D）**、**流向图（Streamgraph · 星流 / 壳纹）**、**对比视图**、**选中日与时段窗卡**，以及**发现、洞见与持久化**。
- **外圈引导标签与自适应避让**：支持双行详情卡片与沿轮廓排布的紧凑单行标签，密集日程下自动错开防遮挡；底部时段自动向下引出标注，避免拥挤。
- **悬停联动与顶部详情条**：鼠标移到任意任务弧段或未记录斜纹区时，同步高亮弧段与实线引导线，并在顶部直接展示完整时段、用时与项目标题。
- **一体化侧栏与六维螺旋复盘**：顶栏集成作息预设菜单与标签显隐切换，容量区汇总人机协作时长与 Token 消耗；复盘面板覆盖预估准确度、主线兑现、人机并行杠杆、时间账单、近 8 周预估趋势、24 小时节律热力图与跨天卡壳清单，支持一键写入日记或交给主力 Agent 复盘。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/whats-new-labels-cards.png" width="420" alt="双行外圈标签卡片：带颜色竖条、AI 图标、起止时段与总用时" />
      <br />
      <sub><b>双行外圈标签卡片</b> — 一眼看清起止时段、总用时与状态色</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/whats-new-hover-highlight.png" width="420" alt="悬停螺旋弧段联动高亮弧段与实线引导线，顶部展示完整时段与项目摘要" />
      <br />
      <sub><b>悬停联动高亮</b> — 高亮当前弧段与实线引线，顶部同步显示详情</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/whats-new-contour-labels.png" width="420" alt="沿螺旋轮廓紧凑排布的多条外圈标签与内圈多 Agent 活跃弧线" />
      <br />
      <sub><b>沿轮廓紧凑排布</b> — 多会话密集日也能整齐错开、不重叠</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/whats-new-unrecorded-bottom-label.png" width="420" alt="悬停未记录斜纹时段显示未记录时长，底部时段标签自适应放置在螺旋下方" />
      <br />
      <sub><b>未记录时段查看与底部自适应标注</b> — 底部弧段自动向下引出标签</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/whats-new-full-panel.png" width="420" alt="完整螺旋侧栏界面：紧凑顶栏、容量与 AI 协作汇总、番茄钟、外圈标签与「接下来」任务列表" />
</p>
<p align="center"><b>新版侧栏全景</b> — 紧凑作息与标签开关、AI 协作时长与 Token 汇总、番茄钟与「接下来」任务列表。</p>

<p align="center">
  <img src="./assets/spiral-25d.png" width="420" alt="主螺旋 2.5D 工作量立体视图：等轴/俯视视角、1×–3× 强度标尺、人机并发与番茄钟立体起伏" />
</p>
<p align="center"><b>主螺旋 2.5D 工作量立体视图</b> — 一键切换 2.5D 立体工作量浮雕，直观分辨高压并发区段与平稳节奏，支持等轴/俯视、360° 旋转、缩放平移与 `?` 读图说明。</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/focus-now-25d.png" width="420" alt="聚焦此刻 1h（2.5D）：螺旋展开为此刻前 15 分钟到后 45 分钟的水平卷轴，顶部提示下一段空档，下方列出窗口内的任务卡片" />
      <br />
      <sub><b>聚焦此刻 1h</b> — 只看眼前这一小时：正在做什么、离下一项还有多久</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/focus-task-25d.png" width="420" alt="单任务聚焦（2.5D）：时间轴缩放到任务完整跨度，展示已投入与计划片段、关联 AI 会话卡片" />
      <br />
      <sub><b>单任务聚焦</b> — 右键「◎ 聚焦此任务」，拆开一件事的片段、实际用时与关联 AI 会话</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="./assets/whats-new-review-dashboard.png" width="840" alt="六维螺旋复盘面板：日/周/月切换、预估准确度、主线兑现、人机并行杠杆、时间账单分布、近 8 周预估趋势、24 小时节律与跨天卡壳清单" />
</p>
<p align="center"><b>六维螺旋复盘</b> — 日 / 周 / 月维度统计时间账单、近 8 周预估校准趋势、24 小时节律与人机并行杠杆，支持一键写入日记或交给主力 Agent 复盘。</p>

---

## 它有什么功能

### 螺旋日计划与容量一眼看清
- **12 小时螺旋表盘**：最外圈是一天的开始，最里圈是结束。固定事件、排进去的待办、已完成的任务和「现在」指针都在上面，鼠标划过即看详情。
- **自动排程与容量预算**：在日记里写时间和待办，插件自动把待办填进事件之间的空档（支持允许拆段填档或「整块排程不拆段」），并在顶部直接亮出已计划、余量 / 超载、可排 / 事件两笔实时预算与「排不下」总账；带预估的父任务下写无时长子步骤时自动折叠预算并汇总清单进度。
- **轻量预估与渐进执行**：可在设置「显示与外观」顶部一键切换「预估优先（轻量）」或「完整执行与复盘」体验预设，并支持独立开关顶部番茄钟栏与主线开始目标询问；在独立的「复盘与计时」设置页可配置完整复盘默认周期、展示模块、自定义偏差原因标签与 AI 复盘提示词模板。
- **主线任务（`[#A]`）与优先级小方块**：将最要紧的任务标为主线，优先排程、独立着色，并在顶部一眼看清完成进度；任务里的 `[#A]` / `[#B]` / `[#C]`（以及 `todo a`、`todoa`、`[ ] b`、`DOING 14:05 a`、`todos:` 下 `- a` 等模糊简写）会在离开该行时自动规范化，并在编辑器与螺旋面板渲染为红 `A` / 黄 `B` / 蓝 `C` 彩色小方块。
- **未记录时间与一键回放**：已经过去但没留下记录的时段以斜纹标出；点顶部播放按钮可在 6 秒内回放一整天的推进过程。
- **自动计时与复盘**：任务切到 `DOING` 自动计时，支持当日复盘（预计 vs 实际）与近 30 天预估校准，右下角状态栏常驻显示当前计时或容量。
- **只读日历同步**：可选接入 macOS 日历、Google 日历，或订阅 iCal 私密地址，将日程作为固定事件自动排入螺旋。Google 日历和 iCal 订阅需要 Obsidian 1.11.5 或更高版本的加密存储。
- **柔和动效与状态音效**：点击交互与任务状态切换配有轻柔合成音效（可在设置中关闭）。

<p align="center">
  <img src="./assets/demo.gif" width="380" alt="螺旋日程动态演示：螺旋时间盘、番茄钟与「接下来」任务列表">
</p>

### 番茄钟与「接下来」快捷操作
- **轻量化番茄钟（`15m` / `25m` / `自定义`）**：在「今天」的容量区下方切换三档时长，点击播放图标即可开启——支持独立预订、自动绑定当前进行中的人工 `DOING` 任务，或在列表 / 螺旋任务色块右键（番茄钟入口位于菜单顶部，可选默认档位、「按预估开始」或快速 `25m`/`15m`，进行中任务支持直接结束）与编辑器光标命令绑定任务；右键固定事件行或色块还可启动不改写日记的独立番茄钟；到点或中途满 1 分钟结束会自动将实际起止时段和总用时写回任务子块 `- ⏱ HH:MM–HH:MM · 共 Xm`，切换任务或手动改状态也会自动结算，直接参与每日复盘与比对。
- **螺旋外沿可视化预订**：进行中的番茄钟画在主轨外沿，**已兑现部分画实线、尚未实现的预订部分画虚线并在预计结束处标空心圆点**，不挤占原有排程，左键或右键外沿弧线可直接定位或结束任务；完成的轮次以淡色细弧留痕。
- **「接下来」快速切状态、重要程度与空白块建项**：左键点状态圆点可在 `DONE → SUSPENDED → 原状态` 间一键循环；在「接下来 / 主线 / 排不下 / 搁置」中右键任务行，或在螺旋上右键未完成任务色块，均可直接用番茄钟开始 / 结束，并通过二级菜单（带安全三角悬停保护）切换人工状态（`TODO` / `DOING` / `DONE` / `PAUSED` / `WAITING` / `SUSPENDED` / `CANCELLED`）或设置重要程度（`[#A]` / `[#B]` / `[#C]` / 清除）；在螺旋上右键**未着色的未来空档 / 过去未记录区间**，可直接按点击时刻新建预定时间任务、固定事件、灵活待办、补记已完成任务、填满当前空档开番茄钟，或设为当日起床 / 收工时刻。

番茄钟计时、分段实际用时写回与每日复盘演示（中文字幕）：

https://github.com/user-attachments/assets/5d0b1f2a-335b-49c9-8504-fa37d5e4a60c

### 长程纵览：多日历史复盘与节律洞察
在「螺旋复盘」顶栏切换到「长程纵览」，或直接在命令面板运行「**打开长程历史纵览（多日钟盘 / 周期螺旋）**」，即可把多天日记、番茄钟、Agent 协作与游戏记录统合在一屏做深度复盘：

- **顶部工具栏、原地搜索与滞后联动时间线**：默认展示近 7 天，支持 `7 / 30 / 60 天` 及**自定义天数**（1–400 天）、点击月份标签看整月；支持在顶栏按任务标题、`#标签`、`proj:`、`agent:`/`@` 实时原地「搜索即分布」（附命中天数、累计时长与峰值周读数，同步点亮全部 400 天时间线、2D/2.5D 钟盘与周期螺旋、流向图及选中日检查器）；时间线支持拖拽窗口主体刚性平移、拖拽焦点指针在死区内不抖动且贴边平滑推进窗口（滞后联动），并按 rAF 实时/提交分层渲染；顶条自动切分节律阶段（左键单击切到该阶段范围查看，双击或右键重命名），叠加特殊时段色带与异常 / 批注 / 自评 / 实验微标；内置增量缓存（`overview-cache.json`），近 90 天秒开并在后台分片补齐 400 天历史。
- **多日钟盘（支持 2D / 2.5D 工作量浮雕）**：支持「一环 = 一天 / 一周」切换与 **2.5D 立体视图**（叠加底层人工投入与顶层 AI 并发高度、`1×–3×` 瞬时负荷标尺、等轴 / 俯视切换、360° 旋转、焦点缩放平移与 `?` 读图浮卡），滚轮 / 按钮 / 键盘（`+` / `-` / `0`）/ 双击缩放与占满宽度；提供可拖拽旋转与双端拉伸的「时段窗」、起止中位曲线与推测虚线刻度、内圈 48 槽半小时频次花瓣、按 AI 项目分色（Top 6 + 其他）与类型过滤、节律目标参照线。
- **周期螺旋（支持 2D / 2.5D 每日总量浮雕与双轨编码）**：以「两圈 = 周 / 月 / 季 / 年」把整段周期卷成与日螺旋一致的视觉语法，支持 **2.5D 立体视图**按每日人工 + AI 总量抬高（配总量标尺）与上一周期 / 下一周期翻页；周视图绘制明细弧段与完成点，月 / 季 / 年视图采用**外弧持续时长 × 内沿对数短刺（笔记 / AI 会话 / 番茄钟频次）双轨编码**，缺失日记自动用斜纹标出。
- **流向图（Streamgraph · 默认「星流 Galaxy」/ 可切「壳纹 Ink」）**：用于看清**随着时间发展，你在不同项目上投入的时间、不同 AI 模型的 Token 消耗、各个 AI 助手的协作时长，以及主线 / 计划 / 事件 / 游戏 / AI 精力结构的变化与重心迁徙**；支持「居中流图 / 100% 占比 / 绝对堆叠」、`1d–14d` 高斯平滑、单行实时读数条、双击流带或点击图例单选聚焦、点击画布联动右侧单日详情、占满宽度（`⤢`）、可选「星流微动」与一键导出 PNG。
- **对比视图**：支持「本期 vs 上期 / 工作日 vs 周末 / 两段节律（支持下拉任意互选）/ 某次变更前后 / 特殊时段 vs 常态」5 种对比模式，同屏呈现双迷你钟盘、48 槽分时差值极坐标雷达与含 `Δ` 差值列的多维指标对比表。
- **选中日与时段窗卡**：右侧联动展示选中日小螺旋（叠近期常态淡底环）、记录明细、计划 vs 实际与顺延天数、专注断续度、1–5 分自评与当日批注，支持一键打开日记 / 定位到行 / 在侧栏螺旋打开，或将批注直接追加写入当日日记；开启「时段窗」时同步显示 6 项窗口统计与上一周期环比箭头。
- **发现、洞见与持久化**：顶部「近期关键发现」附带迷你趋势折线并支持一键聚焦 / 阶段对比 / 高亮（含「一键恢复之前范围」）；点击「展开进阶 / 收起进阶」可按需展开「生活习惯关联」「节律调整实验」「特殊时段标注」「节律目标参照」，底部「行动建议」支持在钟盘框选高产窗口、直接更新主线提示时间、记为实验或写入今日复盘；全部批注、自评、阶段名、实验、特殊时段与目标统一持久化在插件目录 `overview-meta.json`。
- **一键复制 AI 日工作规划提示词 & 本地 Agent Skill**：运行命令「`复制给 AI 规划今日日程（含时间消费画像）`」（或明日），或在复盘 / 长程纵览顶栏点击 **`🗓 AI 规划`**，自动打包真实作息中位、高产窗口、分类估时倍率、连续顺延与今日固定事件/容量供任意聊天 AI 排程；本地编程 Agent 配套 Skill 见 [AI 日工作规划提示词与 Agent Skill](./docs/ai-planner-prompt.zh-CN.md)。

<p align="center">
  <img src="./assets/overview-dial.png" width="840" alt="长程纵览工作台：多日节律阶段时间线、近期关键发现折线卡、30 天多日钟盘（起止中位曲线与中心频次花瓣）及右侧选中日详情卡" />
</p>
<p align="center"><b>多日钟盘与选中日详情</b> — 节律阶段时间线、近期关键发现折线卡、30 天同心钟盘与单日时间线明细。</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-dial-25d.png" width="420" alt="长程纵览多日钟盘 2.5D 视图：30 天并发工作量立体浮雕、中心频次花瓣与 AI 项目分色" />
      <br />
      <sub><b>多日钟盘 · 2.5D 浮雕视图</b> — 人工打底、AI 并发叠层、<code>1×–3×</code> 负荷标尺与按项目分色</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-cycle-25d.png" width="420" alt="周期螺旋 2.5D 视图（季视角）：按每日总量抬高的两圈连续立体螺旋" />
      <br />
      <sub><b>周期螺旋 · 2.5D 浮雕视图</b> — 周 / 月 / 季 / 年两圈连续螺旋叠加每日总投入高度</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-cycle.png" width="420" alt="周期螺旋（周视角）：将连续七天卷成与日螺旋一致的两圈连续螺旋，呈现每段任务弧与完成点" />
      <br />
      <sub><b>周期螺旋（2D 周视角）</b> — 与日螺旋一致的两圈连续周期视角</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-compare.png" width="420" alt="对比视图：双 30 天迷你钟盘、48 槽分时差值极坐标雷达与含 Δ 差值列的多维指标对比表" />
      <br />
      <sub><b>对比视图</b> — 双同心钟盘、48 槽分时差值雷达与带 <code>Δ</code> 列的多维指标表</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./assets/overview-stream-projects.png" width="420" alt="长程纵览流向图（星流 Galaxy · AI 项目）：展示近 30 天各项目投入时间随日期变化的流动与重心迁徙" />
      <br />
      <sub><b>流向图 · 星流 Galaxy（默认）</b> — 追踪 AI 项目投入、模型 Token、AI 助手协作与精力结构的演变（悬停读数条 · 双击单选 · 点击跳当日）</sub>
    </td>
    <td align="center" width="50%">
      <img src="./assets/overview-stream-ink.png" width="420" alt="流向图壳纹 Ink 皮肤（AI 项目）：适配 Obsidian 浅/深主题的低饱和纸面墨水与鹦鹉螺生长纹" />
      <br />
      <sub><b>流向图 · 壳纹 Ink 皮肤</b> — 一键切回低饱和纸面墨水与鹦鹉螺生长纹，适配 Obsidian 浅 / 深主题</sub>
    </td>
  </tr>
</table>

---

## 螺旋日程 iOS

我们目前**正在开发螺旋日程的原生 iOS 版本**（SwiftUI + Metal 2.5D），复用 Obsidian 插件端的领域核心与排程规则，支持独立新建本地/iCloud 库或挂载现有 Obsidian / Outline Journal 日记目录，完整覆盖 **Paper / Parchment / Ink Dark** 等视觉主题、**此刻 1h 聚焦视图**、**六维螺旋复盘**以及 **长程纵览星流图（Galaxy）**。

以下为当前开发阶段的模拟器实测预览截图：

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/ios-today-paper.png" width="240" alt="螺旋日程 iOS 今日 2.5D 视图（Paper 浅色主题）" />
      <br />
      <sub><b>今日 2.5D · Paper 浅色</b> — 主螺旋工作量浮雕、羽化阴影与快捷操作栏</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-today-parchment.png" width="240" alt="螺旋日程 iOS 今日 2.5D 视图（Parchment 暖纸主题）" />
      <br />
      <sub><b>今日 2.5D · Parchment 暖纸</b> — 纸感暖调渲染与高墙外圈刻度避让</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-today-ink-dark.png" width="240" alt="螺旋日程 iOS 今日 2.5D 视图（Ink Dark 墨夜主题）" />
      <br />
      <sub><b>今日 2.5D · Ink Dark 墨夜</b> — 深色主题对比度与纸色刻口晕边</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/ios-focus-25d.png" width="240" alt="螺旋日程 iOS Focus 1h 时间轴（2.5D 棱柱与任务卡片）" />
      <br />
      <sub><b>Focus 1h 时间轴</b> — 2.5D 立体棱柱、完整首尾刻度与当前任务卡片</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-review.png" width="240" alt="螺旋日程 iOS Review 六维复盘面板" />
      <br />
      <sub><b>Review 复盘面板</b> — 关键指标网格与当日行动信号</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/ios-overview-stream.png" width="240" alt="螺旋日程 iOS Overview 长程纵览星流图" />
      <br />
      <sub><b>Overview 长程纵览</b> — 移动端 Galaxy 流向图与项目节奏追踪</sub>
    </td>
  </tr>
</table>

> 当前 iOS 版仍在持续打磨交互手感与视觉细节，欢迎在 [用户群](#用户群) 或 [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#ios) 关注进展与反馈建议。

---

## Nautilus Spiral Pro

日常 2D 螺旋排程、日记解析、番茄钟与侧栏「今日复盘」**永久免费且开源（AGPL-3.0-or-later）**；聚焦视图、主螺旋 2.5D、深度多日复盘与 AI 日规划纳入 **Nautilus Spiral Pro**，从第 2 次开启复盘面板、聚焦视图或主螺旋 2.5D 视图起享 **14 天全功能免费试用**。

- **永久免费（Core）**：12 小时时间螺旋排程、待办自动填缝、作息预设与自动边界、外沿番茄钟与多段 `⏱` 实际用时回写、`A/B/C` 优先级、日历只读同步、Agent Deck 内圈联动与侧栏「今日复盘」。
- **Pro 专属能力**：
  - **聚焦视图（此刻 1h · 单任务聚焦）**：此刻前 15 分钟 → 后 45 分钟水平卷轴，或右键「◎ 聚焦此任务」拆出已投入 / 计划片段与关联 AI 会话（支持 2.5D 展开动画与导出 PNG）。
  - **主螺旋 2.5D 工作量立体视图**：等轴 / 高俯视视角、360° 旋转、`1×–3×` 并发负荷高度与平滑 2D ↔ 2.5D 出入过渡。
  - **长程纵览（7–400 天）**：多日同心钟盘（2D / 2.5D）、中心节奏重心环、周期螺旋双轨短刺（2D / 2.5D）、流向图 Streamgraph（星流 Galaxy / 壳纹 Ink 双皮肤：追踪项目时间、模型 Token、AI 助手与精力演变）、原地实时搜索即分布、5 种对比视图与关键发现。
  - **六维螺旋复盘（日 / 周 / 月）**：预计 vs 实际偏差榜单、原因归因统计、跨天顺延追踪、人机协同诊断与长期作息节律洞察。
  - **一键 AI 日规划画像**：打包真实作息中位、高产窗口与分类校准倍率，直接喂给聊天 AI 或本地 Agent 排程。
- **早鸟一次买断 · 双端同码解锁**：早鸟价 **$9（含税，原价 $12）** 或国内微信扫码 **¥48（原价 ¥68）**，**无订阅续费**，一次购买**同时解锁 Obsidian 插件 Pro 版 + 后续独立 iOS 版**。
- **授权与保障**：含购买后 **6 个月（183 天）**全部版本免费更新（到期后已获取版本永久可用）；单码同时支持 **2 台设备**（同机多库共用 1 个名额，换机可通过购买邮箱自助解绑）；支持 **14 天免费试用** + **14 天无忧全额退款**；打开 Pro 仅联网校验设备授权，**零日记数据上传**。
- **购买方式**：推荐使用 **Creem 在线直付（$9 含税）**，支持 **支付宝 / 国际银行卡 / Apple Pay / Google Pay**，付款后唯一 `NSR-...` 兑换码自动秒发至邮箱；国内用户也可前往官网购买页通过微信扫码直付固定金额 **¥48**（人工核对发码）。
- **付费用户反馈优先**：欢迎在 [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist) 提建议享优先考虑，或加入 [用户群](#用户群) 直接沟通。

👉 **[早鸟价在线直付 · 秒发码（$9 · 支付宝 / 国际卡 / Apple Pay / Google Pay）](https://www.creem.io/payment/prod_32sTauJcSojrghSoAxtBb6)**
💳 **[国内微信扫码 ¥48 与完整购买 / 激活说明 →](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#pro)**

---

## 快速开始：安装与使用

### 1. 安装
- **社区市场 / BRAT**：在 Obsidian 插件市场搜索 **Nautilus Spiral**，或通过 BRAT 添加仓库 `MatsuriMW/nautilus-spiral` 安装并启用。
- **手动安装**：从 [Releases](https://github.com/MatsuriMW/nautilus-spiral/releases/latest) 下载 `main.js`、`manifest.json`、`styles.css`，放入库的 `.obsidian/plugins/nautilus-spiral/` 目录并在 Obsidian 设置中启用。

### 2. 开箱即用
- 首次启用（以及升级到新版）时，插件会自动在**左侧栏**打开螺旋视图，并创建且打开一份中英双语示例与使用指南笔记（`Nautilus Spiral/螺旋日程示例 - Nautilus Spiral Guide.md`），内含可复制练习日程、与 Agent Deck 联动用法及近期新功能速览；之后随时可在命令面板运行「打开螺旋日程示例与使用指南」重开。
- 插件会自动识别 Obsidian 的「日记」目录与日期格式（如需自定义，可在插件设置里手动修改）。
- 如果今天还没有日记，打开螺旋面板时会按你的设置引导或自动为你建好。

### 3. 在今天的日记里这样写
直接用普通列表记录事件和待办，螺旋会实时跟着更新：

```markdown
- 14:00-15:00 团队周会
- TODO [#A] 完成方案初稿 45m
- TODO 回复邮件 15m
- DOING 整理需求文档 30m
```

- **固定事件**：写上时间段（如 `14:00-15:00` 或 `下午3点到4点`）就会钉在对应位置。
- **待办与时长**：用 `TODO` / `DOING` / `DONE`（或复选框 `[ ]` / `[/]` / `[x]`），写上预计时长（`15m`、`半小时`、`1.5h`）；没写时按默认时长估算。
- **标记主线**：给最要紧的 1–3 件事加上 `[#A]`（或简写 `todo a`），也可以在「接下来」列表里右键设置重要程度。
- **随时微调当天作息**：拖动螺旋两端的空心圆把手，或点击顶栏右侧 `⋯` 更多选项 → **自定义作息** 调整这天的起床与收工、切换作息或自定义预设；预设只是默认值（默认 **晚睡 `08:00–次日04:00`**），更早或更晚的记录会自动扩展螺旋。

> 所有命令均不预设全局快捷键，需要时可在 Obsidian「设置 → 快捷键」中搜索「螺旋日程」自行绑定。更多细节请参阅 [Wiki 功能文档](https://github.com/MatsuriMW/nautilus-spiral/wiki)。

---

## 与 Agent Deck 联动

只装螺旋日程就是一套完整的个人日程与番茄钟工具；再装上 [Agent Deck](https://github.com/MatsuriMW/obsidian-agent-deck) 后，你的日记大纲会变成所有 AI Agent 的统一工作台：

<p align="center">
  <img src="./assets/spiral-agent-outline.png" width="820" alt="左侧螺旋日程与右侧日记大纲联动展示 Agent 任务状态、轮次与消耗">
</p>

- **自动记录 AI 工作轨迹**：Agent Deck 覆盖 22 家内置客户端（Claude Code、Codex、WorkBuddy、DeepSeek Harness、Antigravity 等）与自定义追踪源，并隔离 `/btw` 旁问；会自动把会话写进日记，更新运行状态、对话轮次、结论摘要和归档完成。
- **螺旋内圈可视化呈现**：螺旋日程把各个 Agent 的活跃时段按不同颜色画在螺旋内圈，在容量区汇总人机协作时长与 token 消耗。
- **状态色实时同步与项目对齐**：螺旋块与「接下来」列表会自动同步 Agent 的实时状态（运行中、待检视、等你允许、排队、限额、出错），点开任务旁的 AI 徽章可直接查看关联会话并跳转回去；螺旋复盘与长程纵览严格对齐 Agent Deck 可见项目，并自动将 git worktree 归并回主项目。
- **跨天续聊按日追踪**：Agent Deck 的跨天续聊条目（`📎` / `ad-cont:`）按原块 ID 归入独立的 **跨天续聊** 分组，展示当日实际活跃区间与实时轮次状态，并补齐右键菜单、置顶、多选、单任务聚焦与安全跳回源笔记——不重新排入人类待办也不计入人工容量，并在复盘与长程纵览中准确折算当日时段。
- **同一套日界标准**：两者共用螺旋日程的每日分界时间，深夜加班的会话也能准确归入当天。

---

## 用户群

三个群，喜欢哪个加哪个：

- **抖音用户群**：https://v.douyin.com/group/730667959339
- **Discord**（永久邀请，不过期、不限次数）：https://discord.gg/hVPpAnChv7
- **小红书「agent deck 螺旋日程用户群」**：请在插件「设置 → 关于 → 用户群」悬停小红书图标扫码，或打开 https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#community 获取最新入群入口。

也可以继续在 [GitHub Issues](https://github.com/MatsuriMW/nautilus-spiral/issues) 提问。

---

## 反馈与后续

后续规划与功能需求整理在 [Roadmap](https://matsuri.site/portfolio/journal-workflow/?utm_source=nautilus-spiral&utm_medium=readme#wishlist)，欢迎提出建议或为你想要的功能投票。也可以在 Twitter 上关注进展与反馈问题：[@Matsurimywaifu](https://x.com/Matsurimywaifu)。

采用 [GNU AGPL v3.0 或更高版本](LICENSE)（`AGPL-3.0-or-later`）开源许可；代码贡献约定见 [CONTRIBUTING.md](CONTRIBUTING.md)。
