/* Nautilus Spiral 2.7.12 (public) — built from src/ by `npm run build` */
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/entry-public.js
var entry_public_exports = {};
__export(entry_public_exports, {
  core: () => core,
  default: () => entry_public_default
});
module.exports = __toCommonJS(entry_public_exports);

// src/host/init-obsidian-locale.js
var OB = __toESM(require("obsidian"), 1);

// src/i18n/zh.js
var ZH_MESSAGES = {
  "ai.a_file": "文件",
  "ai.a_high_mainline": "[#A] 重要 · 主线",
  "ai.authorization_does_not_match": "授权信息对不上",
  "ai.authorization_does_not_match_1": "授权信息对不上：",
  "ai.b_medium": "[#B] 较重要",
  "ai.c_low": "[#C] 一般",
  "ai.cancelled_cancelled": "CANCELLED · 取消",
  "ai.claude_desktop": "Claude 桌面版",
  "ai.clear_priority": "清除重要程度",
  "ai.codex_desktop": "Codex 桌面版",
  "ai.codex_terminal": "Codex 终端",
  "ai.connected_you_can_close_this": "连上了，可以关掉这个页面，回到 Obsidian。",
  "ai.could_not_compile_the_helper": "编译小助手失败（需要 Xcode 命令行工具：xcode-select --install）\n",
  "ai.could_not_exchange_the_token": "换令牌失败：",
  "ai.could_not_refresh_the_google": "刷新 Google 令牌失败：",
  "ai.delegating_tpl": "派出去：{v0}",
  "ai.doing_doing": "DOING · 进行中",
  "ai.done_done": "DONE · 已完成",
  "ai.editing_tpl": "改 {v0}",
  "ai.fill_in_the_client_id": "先填客户端 ID 和客户端密钥",
  "ai.go_back_to_obsidian_and": "。回到 Obsidian 再试一次。",
  "ai.google_authorization_has_expired_reconnect": "Google 的授权失效了，到设置里重新连接",
  "ai.google_calendar": "Google 日历：",
  "ai.google_says_the_token_is": "Google 说令牌无效，下一次会重新取",
  "ai.nautilus_spiral": "螺旋日程",
  "ai.no_calendar_access_in_system": "没有日历权限：到「系统设置 → 隐私与安全性 → 日历」里给 Obsidian 打开「完全访问」",
  "ai.no_google_account_connected_yet": "还没连接 Google 账号",
  "ai.not_connected": "没有连上：",
  "ai.paused_paused": "PAUSED · 暂停",
  "ai.reading_a_web_page": "读网页",
  "ai.reading_tpl": "读 {v0}",
  "ai.running_a_command": "跑命令",
  "ai.searching_the_web_for_tpl": "搜 {v0}",
  "ai.searching_tpl": "找 {v0}",
  "ai.state_mismatch": "state 不一致",
  "ai.steps_tpl": "{v0}/{v1} 步{v2}",
  "ai.suspended_suspended": "SUSPENDED · 搁置",
  "ai.terminal": "终端",
  "ai.the_calendar_helper_returned_nothing": "日历小助手没有输出",
  "ai.thinking": "思考中",
  "ai.todo_to_do": "TODO · 待办",
  "ai.turn_tpl": "第 {v0} 轮",
  "ai.updating_to_dos": "整理待办",
  "ai.using_skill_tpl": "用技能 {v0}",
  "ai.waited_too_long_without_receiving": "等了太久，没有收到授权",
  "ai.waiting_for_your_answer": "等你回答",
  "ai.waiting_waiting": "WAITING · 等待",
  "ai.writing_tpl": "写 {v0}",
  "ai.you_declined_authorization_in_the": "你在浏览器里拒绝了授权",
  "config.07_00_24_00_00": "07:00–24:00 · 00:00换日",
  "config.08_00_1_04_00": "08:00–次日04:00 · 04:00换日",
  "config.08_00_1_08_00": "08:00–次日08:00 · 08:00换日",
  "config.1_tpl": "次日{v0}",
  "config.cutoff_is_after_midnight_times_tpl": "当前日界为 {v0}（凌晨时刻会归到次日 24:00+），但默认结束仅到 {v1}；{v2}–{v3} 的默认排程容量需手动扩写，或把「一天到几点结束」设为 {v4} / 日界改回 00:00（已记录的事项在螺旋上仍会自动扩框显示）。",
  "config.cutoff_tpl": "{v0}换日",
  "config.day_end_must_be_later": "结束时间必须大于开始时间，否则螺旋无法排程。",
  "config.fixed_events": "固定事件",
  "config.gaming": "游戏时间",
  "config.important_over": "重要 / 超出",
  "config.journal": "日记",
  "config.late_night": "🌙 晚睡",
  "config.mainline": "主线",
  "config.night_owl": "🦉 夜猫",
  "config.plan_md": "计划.md",
  "config.regular": "☀️ 常规",
  "config.to_dos": "待办",
  "journal.a_milestone_tpl": "	- [ ] 一个节点 📅 {v0}",
  "journal.about_the_plan_gantt_widget": "- 说明：这一篇是螺旋日程「计划甘特图」小组件画的计划，改这里，桌面上的甘特图跟着变",
  "journal.date_named_notes_in_tpl": "「{v0}」里 {v1} 篇按日期命名的日记",
  "journal.default": "默认",
  "journal.first_thing_tpl": "	- [ ] 第一件事 🛫 {v0} 📅 {v1}",
  "journal.how_to_write_it_give": "	- 写法：任务行写短标题加 🛫 开始、📅 截止，只写一个日期的是那一天的节点；做完勾上（或写 ✅ 日期）；细节写在下一级，小组件不画；顶格那一行是分组",
  "journal.next_few_days": "- 这几天",
  "journal.obsidian_daily_notes": "Obsidian 的「日记」插件",
  "journal.priority_tpl": "优先级 {v0}",
  "journal.session": "会话",
  "journal.set_manually": "手动设置",
  "journal.vault_root": "库根目录",
  "modals.1_when_today_s_note": "1. 今天没有日记时怎么做？",
  "modals.24_00_1_04_00": "24:00 / 次日04:00 / 28",
  "modals.2_template_for_auto_created": "2. 新建日记时套用什么模板？",
  "modals.a_schedule_sets_defaults_and": "作息只是每天的默认起点 / 终点与换日参考；实际某天起早、熬夜或记了区间外的事情时，螺旋和列表会自动展开，不会卡死你。",
  "modals.agent_sessions": "Agent 会话",
  "modals.agents_tok_tpl": "🤖 协作 {v0} · 🗄 {v1} tok",
  "modals.another_round": "再来一轮",
  "modals.applied_tpl": "已应用 {v0}",
  "modals.apply_now": "应用当前",
  "modals.at_ai": "模板 {{ai}} 处",
  "modals.at_ai_detected": "模板 {{ai}} 处（已检测到）",
  "modals.backfill_gap_entry_title": "补记未记录时段",
  "modals.blank_default": "空白日记",
  "modals.bottom": "日记末尾",
  "modals.can_t_read_write_it_tpl": "看不懂「{v0}」，写成 10:30、10点半 或 次日02:30",
  "modals.cancel": "取消",
  "modals.choose_file": "选择文件",
  "modals.client_terminal_and_copy_options": "可用客户端、终端和复制选项由会话来源决定。",
  "modals.close": "收工",
  "modals.configure_daily_note_creation": "配置今日日记创建规则",
  "modals.continue_in_terminal": "在终端里继续",
  "modals.copied": "已复制：",
  "modals.copy_command": "复制命令",
  "modals.copy_session_id": "复制会话号",
  "modals.create_automatically": "帮我自动新建",
  "modals.create_today_s_note_using": "按下方选定的模板创建今日日记",
  "modals.custom_schedule_presets": "⚙️ 自定义作息与预设",
  "modals.custom_text": "手动输入模板",
  "modals.cutoff": "📆 换日",
  "modals.date_date_yyyy_mm_dd": "---\n日期: {{date:YYYY-MM-DD}}\n---\n\n## 今日计划\n\n## 复盘",
  "modals.day_cutoff_must_be_00": "换日分界需为 00:00–23:59（如 0、04:00、08:00）",
  "modals.dddd_mmm_d": "M月D日 dddd",
  "modals.default_tpl": "默认 {v0}",
  "modals.delete": "删除",
  "modals.doing": "在做",
  "modals.don_t_pre_create_a": "不抢先建文件，等你手动或用 Templater 建好后再读取/写入",
  "modals.done_open_tpl": "✅ 做完 {v0} · 还有 {v1}",
  "modals.e_g_finish_the_first": "比如：完成方案初稿并整理出 3 个待确认问题",
  "modals.end": "🌙 收工",
  "modals.end_1": "🌙 结束",
  "modals.end_cannot_exceed_1_12_tpl": "收工「{v0}」最晚支持到次日 12:00（36:00）",
  "modals.end_must_be_after_start": "结束时间需大于开始时间，支持 24:00–次日12:00（如 24、28、次日04:00）",
  "modals.end_must_be_at_least_tpl": "收工 {v0} 得比起床 {v1} 晚至少半小时",
  "modals.enough_time_in_total_but": "总时间够，但没有一段连续的空档放得下",
  "modals.enter_a_preset_name_to": "存为预设时请先写个名称（不存可直接点「应用当前」）",
  "modals.entry_content_label": "内容",
  "modals.entry_content_placeholder": "写方案 / 开会 / 午休…",
  "modals.entry_content_required": "先写一下内容标题",
  "modals.entry_duration_label": "预估",
  "modals.entry_duration_placeholder": "可选，如 30m / 1h",
  "modals.entry_mode_done": "已完成任务",
  "modals.entry_mode_event": "固定事件",
  "modals.entry_mode_scheduled": "预定时间任务",
  "modals.entry_mode_todo": "灵活待办",
  "modals.entry_priority_label": "重要",
  "modals.entry_priority_none": "普通",
  "modals.entry_range_label": "时段",
  "modals.entry_range_placeholder": "如 15:30-16:30 或 30m",
  "modals.entry_range_required": "请输入起止时段（如 15:30-16:30）或时长（如 30m）",
  "modals.entry_whole_slot_tpl": "整段（{v0}）",
  "modals.falls_back_to_the_bottom": "当天日记里若找不到该标题，将自动落到日记末尾。",
  "modals.free": "剩余",
  "modals.fresh_input_sub": " · 读入 {v0}",
  "modals.gone_tpl": "{v0} → {v1}{v2} · 已过 {v3}%",
  "modals.heading_name_e_g_ai": "输入标题名，如：## AI 记录",
  "modals.how_far_planned_work_exceeds": "已计划的比可安排的时间多出这么多",
  "modals.i_ll_create_it_manually": "我自己手动新建",
  "modals.in_progress": "进行中",
  "modals.in_this_session_that_day_tpl": "{v0} · {v1} · {v2} · 这个会话当天 {v3} · 消耗 🗄 {v4} tok（产出 {v5}{v6}）",
  "modals.keep_doing": "保持进行中",
  "modals.last_active_tpl": "最后在 {v0}",
  "modals.leave_empty_until_you_stop": "还没收工就空着",
  "modals.left_tpl": "剩 {v0}",
  "modals.list_sep": "、",
  "modals.logged_for_to_the_note_tpl": "刚才在「{v0}」上做了 {v1}，已写入实际用时。要标为 DONE、先停下还是保持进行中？",
  "modals.actual_time_hint": "填时段（如 14:00-14:25）会同步画到螺旋；只填时长（如 25m）仅记录实际用时，不伪造起止时刻",
  "modals.actual_time_invalid_tpl": "没看懂「{v0}」，请写成 25m、1h10m 或 14:00-14:25",
  "modals.actual_time_label": "实际用时",
  "modals.actual_time_placeholder": "例如 25m / 1h10m / 14:00-14:25",
  "modals.actual_time_required": "请输入实际用时或起止时段",
  "modals.mark_done": "标为 DONE",
  "modals.name": "预设名称",
  "modals.nautilus_spiral_needs_today_s": "螺旋日程需要今日日记来读取任务、日程块并记录实际耗时。设好一次后后续将自动沿用，以后随时可在设置里修改。",
  "modals.nautilus_spiral_uses_today_s": "螺旋日程用今日日记规划时间轴，Agent Deck 用它自动记录 AI 会话与结论。设好一次后，两款插件会共用这套规则，以后随时可在设置里修改。",
  "modals.nautilus_spiral_what_to_do": "螺旋日程：要做什么？",
  "modals.new_slot_entry_title": "新建任务 / 日程",
  "modals.next_day_space": "次日 ",
  "modals.no_agent_sessions_in_this": "这段时间里没有 Agent 会话",
  "modals.no_daily_note_for_today_tpl": "今天（{v0}）还没有日记",
  "modals.no_daily_notes_or_periodic": "未检测到核心「日记」或 Periodic Notes 模板，将使用默认属性头。",
  "modals.no_session_looks_related_no": "没有看起来相关的会话（标题和你发的话里都没有任务名里的词）",
  "modals.not_today": "今天先不建",
  "modals.not_yet": "先不开始",
  "modals.nothing_else_scheduled_today": "今天没有排着的事了",
  "modals.now": "进行中",
  "modals.now_1": "现在",
  "modals.obsidian_template_none": "Obsidian 模板（未配置）",
  "modals.obsidian_template_tpl": "Obsidian 模板（{v0}）",
  "modals.off_by_tpl": "📋 偏差 {v0}",
  "modals.open_deepseek_harness": "打开 DeepSeek Harness",
  "modals.open_in_claude": "在 Claude 里打开",
  "modals.open_session": "打开会话",
  "modals.open_spiral": "打开螺旋",
  "modals.other_sessions_in_the_same_tpl": "同一时段的其它会话（{v0}）",
  "modals.overlaps_this_task_by_tpl": "和这件重叠 {v0}",
  "modals.parked_tpl": "搁置 {v0} 件：{v1}{v2}",
  "modals.pause": "先停下",
  "modals.pick_vault_file": "选库内文件",
  "modals.planned": "已计划",
  "modals.pomodoro_done_tpl": "🍅 番茄钟完成（{v0}）",
  "modals.pomodoro_stopped": "🍅 番茄钟已结束",
  "modals.pomodoro_stopped_tpl": "🍅 番茄钟已结束（已做 {v0}）",
  "modals.reads_and_expands_tpl": "将读取模板「{v0}」并展开 {{date}}、{{time}}、{{title}}。",
  "modals.record_actual_time": "填入实际用时",
  "modals.remember_choice": "记住设定",
  "modals.required_when_saving_e_g": "保存预设时填，如：早鸟 / 工作日",
  "modals.save": "保存",
  "modals.save_as_preset_apply": "存为预设并应用",
  "modals.save_create_today_s_note": "保存并新建今日日记",
  "modals.save_settings": "保存设定",
  "modals.saved_applied_tpl": "已保存并应用「{v0}」",
  "modals.saved_custom_presets": "已保存的自定义预设",
  "modals.schedulable_events_tpl": "{v0}可安排 {v1} / {v2} · {v3}事件 {v4} / {v5}",
  "modals.schedule_presets_are_only_defaults": "作息预设只是默认值，不会卡死今天的起止：今天起得更早或睡得更晚可以直接填，螺旋会自动扩开。两项都可留空（按当前作息默认）；写法：10:30、1030、10点半、次日02:30。",
  "modals.set_a_goal_first": "🎯 先定目标",
  "modals.set_it_and_start": "定下来，开始",
  "modals.spare_schedulable_time_for_the": "余量 ÷ 全天可安排的时间",
  "modals.start": "☀️ 起床",
  "modals.start_1": "☀️ 开始",
  "modals.start_and_end_of_day_tpl": "{v0} · 起床和收工",
  "modals.start_must_be_between_00": "开始时间需在 00:00–23:59 之间（如 7、07:30）",
  "modals.still_active_at_tpl": "{v0} 还在动",
  "modals.supports_title_date_date_yyyy": "支持 {{title}}、{{date}}、{{date:YYYY-MM-DD}}、{{time}}。",
  "modals.template_path_e_g_templates": "输入库内模板路径，如：Templates/Daily.md",
  "modals.time_still_free_after_everything": "排完已计划的以后还空着这么多",
  "modals.time_still_needed_for_unfinished": "没做完的待办一共还要多久",
  "modals.today": "今天",
  "modals.today_s_daily_note_doesn": "今日日记还未创建",
  "modals.today_s_note_path_tpl": "今日日记路径：{v0}",
  "modals.top": "日记开头",
  "modals.type_template_path_or_note": "输入模板笔记路径或文件名…",
  "modals.under_1_minute_for_not_tpl": "刚才「{v0}」未满 1 分钟，未记入用时。要标为 DONE、先停下还是保持进行中？",
  "modals.under_heading": "指定标题下",
  "modals.untitled": "（没有标题）",
  "modals.up_next": "接下来",
  "modals.use": "应用",
  "modals.when_is_the_mainline_task_tpl": "主线「{v0}」做到什么程度算完成？写一句能验收的话，开始以后就照着它做。",
  "modals.where_should_agent_deck_s_tpl": "{v0}. AI 自动记录区域放到模板的哪里？",
  "modals.where_should_ai_logs_go_tpl": "{v0}. 等你建好日记后，AI 自动记录默认放哪里？",
  "modals.won_t_fit_tpl": "排不下 {v0} 件：{v1}{v2}",
  "modals.worked_on_tracked_via_session_tpl": "刚才在「{v0}」上做了 {v1}（由会话自动统计，不重复写入 ⏱）。要标为 DONE、先停下还是保持进行中？",
  "modals.your_block_for_is_complete_1_tpl": "刚才预订给「{v0}」的 {v1} 已经走完。要标为 DONE、先停下还是再来一轮？",
  "modals.your_block_for_is_complete_2_tpl": "刚才预订给「{v0}」的 {v1} 已经兑现，已记入今天的番茄轨迹。",
  "modals.your_block_for_is_complete_tpl": "刚才预订给「{v0}」的 {v1} 已经走完，已写入实际用时。要标为 DONE、先停下还是再来一轮？",
  "modals.your_block_is_complete_and_tpl": "预订的 {v0} 已经兑现，已记入今天的番茄轨迹。",
  "plugin.agent_sessions_for_what_you": "正在做的事的 Agent 会话",
  "plugin.agents_agent_hours_output_tok_tpl": "🤖 协作 {v0} · Agent 工时 {v1} · 产出 {v2} tok",
  "plugin.and_more_tpl": "▫️ …还有 {v0} 件",
  "plugin.b_b_free_tpl": "{v0} {v1} <b>{v2}</b> · 剩余 {v3}%",
  "plugin.b_b_tpl": "🌀 <b>{v0}</b> · {v1} 周{v2} · {v3}",
  "plugin.b_doing_b": "⭐ <b>正在做</b>",
  "plugin.b_fixed_events_b": "📅 <b>固定安排</b>",
  "plugin.b_up_next_b": "⏭ <b>接下来</b>",
  "plugin.b_won_t_fit_b_tpl": "🚫 <b>排不下</b>（{v0} 件）",
  "plugin.can_t_open_the_claude": "打不开 Claude 会话：",
  "plugin.already_latest_version_tpl": "螺旋日程已是最新版本 v{v0}",
  "plugin.check_for_updates": "检查螺旋日程更新",
  "plugin.community_plugins": "社区插件页",
  "plugin.check_the_timer": "⚠ 检查计时 · ",
  "plugin.click_open_nautilus_spiral_click": "单击：打开螺旋日程 · ⌥ 单击：到日记里正在做的那一行 · ⇧ 单击：在旁边分栏打开今天的日记",
  "plugin.clock_duration_only_tpl": "{v0}- ⏱ 共 {v1}",
  "plugin.compared_estimated_actual_off_by_tpl": "📋 已对比 {v0} 件：预计 {v1} · 实际 {v2} · 偏差 {v3}",
  "plugin.could_not_draw_the_spiral": "螺旋图画不出来",
  "plugin.could_not_read_the_daily": "读取日记失败。",
  "plugin.current_line_is_not_an": "当前行不是可计时的手动未完成任务",
  "plugin.ddd_mmm_d_yyyy": "YYYY年M月D日 ddd",
  "plugin.done": "✓ 做完了",
  "plugin.done_b_b_open_b_tpl": "✅ 做完 <b>{v0}</b> · ⬜ 还剩 <b>{v1}</b>  {v2}  {v3}",
  "plugin.done_for_the_day_at_tpl": "🌙 {v0} 收工 · 今天 {v1}–{v2}",
  "plugin.done_unfinished_tpl": "✅ 做完 {v0} 件 · 还有 {v1} 件没做完",
  "plugin.estimate_vs_actual_review": "预估 vs 实际（复盘）",
  "plugin.goal_tpl": "{v0}	- 🎯 目标：{v1}",
  "plugin.go_update": "去更新",
  "plugin.i_send_now_anytime_to": "<i>💬 回「?」随时看 · 「睡了」「起了」记作息</i>",
  "plugin.insert_spiral_chart_into_daily": "在日记里插入螺旋图",
  "plugin.just_finished_tpl": "🎉 刚做完：{v0}",
  "plugin.left_tpl": "      {v0} {v1}剩 {v2}",
  "plugin.legacy_discord_webhook_in_data": "Discord Webhook 无法保留明文配置，请升级到 Obsidian 1.11.4+ 后重新填写。",
  "plugin.mainline_is_at_most_blocks_tpl": "🎯 主线最多 {v0} 块，现在多了 {v1} 块：「{v2}」不计入主线。",
  "plugin.mainline_task_has_no_goal_tpl": "🎯 主线「{v0}」还没定目标，先改回 TODO 了",
  "plugin.mainline_to_go_tpl": "🎯 主线还差 {v0} 件",
  "plugin.mainline_tpl": "🎯 主线 {v0}/{v1}（{v2}%）{v3}",
  "plugin.mark_the_one_to_three": "给最要紧一到三件写上 todo a，螺旋会先排它们",
  "plugin.mmmm_yyyy": "YYYY年M月",
  "plugin.more_than_tasks_in_progress_tpl": "⏸ 同时在做超过 {v0} 件",
  "plugin.msg": "；",
  "plugin.msg_tpl": "{v0}  {v1}（{v2}）",
  "plugin.new_version_available_tpl": "螺旋日程发布新版本 v{v0}（当前 v{v1}），要不要更新？",
  "plugin.next_tpl": "{v0} 下一件：{v1}",
  "plugin.no_daily_note_for_today": "今天还没有日记",
  "plugin.no_daily_note_for_today_tpl": "{v0}\n\n📭 今天还没有日记",
  "plugin.no_mainline_today_yet": "🎯 今天还没定主线",
  "plugin.nothing_in_progress_and_no": "现在没有在做的事，也没有在跑的 Agent 会话",
  "plugin.of_today_gone_tpl": "🕰 {v0} → {v1}{v2}  {v3}  今天已过 {v4}",
  "plugin.on_hold": "⏸ 挂起：",
  "plugin.open_a_daily_note_first": "请先打开一篇日记。",
  "plugin.open_nautilus_spiral": "打开螺旋日程",
  "plugin.open_nautilus_spiral_guide_example": "打开螺旋日程示例与使用指南",
  "plugin.open_today_s_daily_note": "打开今天的日记（凌晨按日界算前一天）",
  "plugin.parked_tpl": "💤 搁置 {v0} 件：{v1}{v2}",
  "plugin.pause_a_different_one": "换成暂停别的",
  "plugin.paused_1_tpl": "已暂停：{v0}",
  "plugin.paused_the_earliest_started_tpl": "已暂停最早开始的：{v0}",
  "plugin.paused_tpl": "⏸ 暂停：{v0}",
  "plugin.pomodoro_done_tpl": "🍅 番茄钟完成（{v0}）{v1}",
  "plugin.progress_of_tpl": "「{v0}」的进度",
  "plugin.quick_panel_every_nautilus_spiral": "快捷面板（螺旋日程的所有操作）",
  "plugin.reload_calendars_macos_calendar_google": "重新读取日历（macOS 日历 / Google 日历）",
  "plugin.schedulable_b_b_planned_b_tpl": "⏳ 可安排 <b>{v0}</b> · 📋 已计划 <b>{v1}</b> · ",
  "plugin.schedulable_events_tpl": "可安排 {v0} / {v1} · 事件 {v2} / {v3}",
  "plugin.schedule_switched_tpl": "作息已切换：{v0}",
  "plugin.sessions_running_now_that_match": "🟢 现在还在跑、没对上哪件的会话",
  "plugin.skip_this_version": "跳过此版",
  "plugin.set_today_s_start_end": "设置今天的起床 / 收工时间",
  "plugin.slept_up_of_sleep_tpl": "😴 {v0} 睡 → {v1} 起，睡了 {v2}{v3}\n",
  "plugin.start_pomodoro_on_task_at": "用番茄钟开始光标所在任务",
  "plugin.start_pomodoro_reserve_an_upcoming": "开始番茄钟（预订接下来一段专注时间）",
  "plugin.started_at_tpl": "☀️ {v0} 开始\n{v1}\n",
  "plugin.status_now_doing_capacity_up": "现在怎样：在做的、容量、接下来",
  "plugin.still_working_back_to_doing": "还在做，切回 DOING",
  "plugin.stop_current_pomodoro": "结束当前番茄钟",
  "plugin.tasks_tpl": " · {v0} 件",
  "plugin.today_s_daily_note_does": "今天的日记还没创建（当前设为手动新建）",
  "plugin.today_tpl": "今天做了 {v0}",
  "plugin.toggle_spiral_label_bounds": "切换外圈标签的碰撞框",
  "plugin.total_tpl": "{v0}- ⏱ {v1}{v2} · 共 {v3}",
  "plugin.untitled": "（无标题）",
  "plugin.untouched_for_over_hours_tpl": "⏸ 超过 {v0} 小时没动",
  "plugin.update_check_failed_tpl": "检查更新失败：{v0}",
  "plugin.up_next": "接下来：",
  "plugin.use_this_on_a_task": "请在今天的日记任务行上使用",
  "plugin.use_this_spiral_chart_in": "请在日记中使用螺旋图。",
  "plugin.what_you_re_doing_agent": "正在做的事 · Agent 会话",
  "plugin.won_t_fit": "排不下：",
  "plugin.tg_date_fmt": "M月D日",
  "plugin.tg_done_part_tpl": "已做 {v0} · ",
  "plugin.tg_unfinished_part_tpl": " · 没做完：{v0}",
  "plugin.tg_all_done_part": " · 全部做完",
  "plugin.sleep_short": "，有点少",
  "plugin.sleep_good": "，睡得挺足 👍",
  "plugin.game_tpl": "🎮 游戏 {v0}",
  "review.1_1_tpl": "次日 {v0}–{v1}",
  "review.1_2_tpl": "{v0}–次日{v1}",
  "review.1_identify_which_task_categories": "1) 指出我哪类任务/标签预估系统性偏低或偏高，对比 AI 辅助与纯人工任务的估算偏差；",
  "review.1_tpl": "次日 {v0}",
  "review.2_diagnose_mainline_plan_alignment": "2) 诊断主线与计划对齐率 vs 计划外 AI 漂移、高轮次返工任务、以及多路并行是否切碎了人类专注；",
  "review.3_suggest_3_concrete_scheduling": "3) 给出下周期 3 条可直接执行的排程、估时或人机委派调整建议（每条 ≤ 2 句话）。",
  "review.actual": "实际",
  "review.agents": "AI 协作",
  "review.ai_assisted_tpl": "AI 辅助 {v0} 件（×{v1}）",
  "review.ai_logged": "AI 记入",
  "review.ai_rework": "AI 返工",
  "review.ai_vs_human_estimates": "AI 辅助 vs 纯人工",
  "review.avg_block": "平均连贯段长",
  "review.avg_free_block": "日间最大空闲均长",
  "review.background_ai": "AI 后台",
  "review.co_active": "人机同屏",
  "review.compared": "件已对比",
  "review.concurrency_rhythm": "人机并行与节律",
  "review.concurrent_2": "≥2 路并行",
  "review.d_tpl": "跨 {v0} 天",
  "review.daily_review": "日复盘",
  "review.deviation_reasons": "偏差原因分布",
  "review.done_compared_estimated_actual_off_tpl": "已完成 {v0}/{v1} · 已对比 {v2} 件：预计 {v3} · 实际 {v4} · 偏差 {v5}",
  "review.done_tpl": "已做 {v0}",
  "review.drift_tpl": "（漂移去向：{v0}）",
  "review.est": "预估",
  "review.estimate_accuracy": "预估准确度",
  "review.estimate_before_sub": "，之前 {v0}",
  "review.estimate_done_sub": " · 已做 {v0}（今天 {v1}{v2}）",
  "review.estimate_prog_sub": " · 进度是你写的 {v0}%",
  "review.estimate_tpl": "预估 {v0}{v1}{v2}",
  "review.events": "固定事件",
  "review.events_day": "日均事件",
  "review.fulfillment": "主线与计划兑现",
  "review.gaming": "游戏",
  "review.global_wall_agent": "全局协作/工时",
  "review.high_friction_rework": "高拉扯 / 返工",
  "review.high_parallel_block_vs_low_tpl": " · 高并行日均段长 {v0} vs 低并行 {v1}",
  "review.hit_a_bug": "卡 Bug",
  "review.human": "任务人工",
  "review.human_only_tpl": "纯人工 {v0} 件（×{v1}）",
  "review.human_vs_ai": "人机拆分与杠杆",
  "review.in_journal": "已入日记",
  "review.interrupted": "临时打断",
  "review.left_tpl": "{v0}% · 剩 {v1}",
  "review.main": "主线",
  "review.monthly_review": "月复盘",
  "review.most_overestimated": "高估最多",
  "review.most_underestimated": "低估最多",
  "review.msg": "件",
  "review.no_gap_fits": "空档不足",
  "review.notes_reflection": "手写反思",
  "review.one_adjustment_for_next_period": "下阶段要微调的一件事：",
  "review.over_buffered": "估太松",
  "review.overload": "超载",
  "review.parallel": "并行",
  "review.peak": "峰值",
  "review.plan_alignment": "主线与计划对齐",
  "review.planned": "计划内",
  "review.planned_1": "手动计划",
  "review.planned_free_tpl": "已计划 {v0} · {v1} {v2} · 剩余 {v3}%",
  "review.please_review_these_real_time": "请基于下面这段真实时间账单与预估偏差数据，帮我做简明犀利的复盘诊断：",
  "review.pomodoro_done_int": "番茄完成/中断",
  "review.review": "复习",
  "review.rhythm_fragmentation": "节奏与碎片化",
  "review.rollovers": "顺延关注",
  "review.s_tpl": "{v0}会话",
  "review.scope_grew": "范围扩大",
  "review.spare": "余量",
  "review.stalled_3d": "卡壳顺延 ≥3 天",
  "review.substeps_tpl": "子项完成 {v0}/{v1}",
  "review.t_tpl": "{v0}轮",
  "review.task_ai": "任务 AI",
  "review.tasks": "普通任务",
  "review.time_budget": "时间账单",
  "review.unlinked": "未入日记",
  "review.unplanned_done": "临时插单完成",
  "review.unrecorded": "未记录",
  "review.waiting_on_reply": "等回复",
  "review.weekly_review": "周复盘",
  "review.what_worked_well": "这阶段做对的节奏：",
  "review.within": "命中",
  "review.x": "次",
  "reviewView.1h_est_budget_tpl": "下次写 1h 建议按 {v0} 留余量",
  "reviewView.24h_rhythm_fragmentation": "🕰 24 小时节律与碎片化诊断",
  "reviewView.8_week_estimate_ratio_trend": "📈 近 8 周预估倍率趋势（1.0 = 完美命中）",
  "reviewView.add_estimates_e_g_30m": "任务行加上预估（如 30m / 1h）后可自动对比预估倍率。",
  "reviewView.add_session_logs_or_journal": "当存在会话明细与日记关联后，这里会拆分主线对齐与计划外漂移",
  "reviewView.add_tags_or_links_to": "在任务行附上 #标签 或 [[项目]] 并完成计时后，这里会自动统计每类任务的预估倍率与人机用时",
  "reviewView.agent_deck_dashboard": "📊 Agent Deck 回顾 ↗",
  "reviewView.agent_deck_delegation_unavailable_copied": "未检测到 Agent Deck 委派接口，已复制复盘提示词到剪贴板",
  "reviewView.agent_deck_synergy_alignment_efficiency": "🤖 Agent Deck 协同诊断（对齐 · 效率 · 返工）",
  "reviewView.ai": "AI",
  "reviewView.ai_assisted": "🤖 AI 辅助",
  "reviewView.ai_assisted_tasks_overran_estimates": "AI 辅助任务明显比纯人工更不超时。",
  "reviewView.ai_assisted_tasks_ran_longer": "AI 辅助任务实际膨胀更高，建议给调试和返工多留余量。",
  "reviewView.ai_assisted_vs_human_only": "⚡ AI 辅助 vs 纯人工预估",
  "reviewView.ai_logged": "AI 记入日记",
  "reviewView.ai_tasks": "🤖 AI 任务",
  "reviewView.append_to_journal": "📝 写入今日日记",
  "reviewView.appended_review_card_to_today": "已写入今日日记末尾",
  "reviewView.ask_primary_agent_to_review": "🤖 交给主力 Agent 复盘",
  "reviewView.avg_block_pomo_events_d_tpl": "单段均长 · 番茄 {v0} 成/{v1} 断 · 事件 {v2}/天",
  "reviewView.avg_block_segs_task_pomodoro_tpl": "平均每段专注 {v0} · 平均每任务切换 {v1} 段 · 番茄完成 {v2} / 中断 {v3}（{v4}%） · 日均事件 {v5} 个 · 空闲整块均长 {v6}",
  "reviewView.avg_tpl": "{v0} 件 · ×{v1} · 均耗 {v2}",
  "reviewView.both_cohorts_track_estimates_at": "两类任务预估倍率接近。",
  "reviewView.calibration": "建议校准",
  "reviewView.category": "分类",
  "reviewView.co_active_background_ai_concurrent_tpl": "⚡ 人机同屏 {v0} · AI 后台 {v1} · ≥2 路并行 {v2}（峰值 {v3} 并发）{v4}",
  "reviewView.concurrent_peak_tpl": " · 并行 {v0}（峰值 {v1} 路）",
  "reviewView.copied_markdown_review": "已复制复盘卡片",
  "reviewView.copy_markdown": "📋 复制 Markdown",
  "reviewView.cross_day_rollovers_stalled_tasks": "🔁 跨天顺延与卡壳清单",
  "reviewView.d_tpl": "{v0}天",
  "reviewView.day": "日",
  "reviewView.done": "✓ 最终完成",
  "reviewView.drift_dirs_tpl": "漂移去向：{v0}",
  "reviewView.focus": "推进",
  "reviewView.focus_integrity": "专注完整度",
  "reviewView.gap": "未记录",
  "reviewView.high_friction_rework": "🌀 高拉扯 / 返工预警",
  "reviewView.high_parallel_avg_block_vs_tpl": " · 高并行日均专注段 {v0} vs 低并行 {v1}",
  "reviewView.human": "人工",
  "reviewView.human_ai_split_category_calibration": "🤖 人机拆分与分类校准（#标签 / [[双链]]）",
  "reviewView.human_only": "🧑 纯人工",
  "reviewView.human_task_ai_agents_tok_tpl": "人工 {v0} · 任务 AI {v1} · 全局协作 {v2} / {v3} tok",
  "reviewView.human_tasks": "🧑 人工任务",
  "reviewView.human_vs_ai_leverage": "人机拆分与并行杠杆",
  "reviewView.journaled_main_manual_ai_log_tpl": "已入日记 {v0}%（主线 {v1}% {v2} · 手动 {v3}% {v4} · AI记入 {v5}% {v6}）· 未入日记 {v7}% {v8}",
  "reviewView.main": "主线",
  "reviewView.main_planned_stalled_3d_tpl": "主线 {v0}/{v1} · 计划内 {v2}/{v3} · 卡壳 ≥3天 {v4} 件",
  "reviewView.mainline_fulfillment": "主线与计划兑现",
  "reviewView.mainline_plan_alignment": "🎯 主线与计划对齐",
  "reviewView.month": "月",
  "reviewView.n": "样本",
  "reviewView.nautilus_review": "螺旋复盘",
  "reviewView.nautilus_review_1": "📏 螺旋复盘",
  "reviewView.needs_at_least_2_weeks": "至少需要 2 周已完成并计时的样本，才会画出趋势折线",
  "reviewView.no_compared_tasks_yet": "暂无已对比任务",
  "reviewView.no_high_friction_rework_flagged": "本周期未发现高拉扯或反复返工的任务 👍",
  "reviewView.no_recurring_rollover_tasks_found": "本周期未发现跨天反复顺延的任务 👍",
  "reviewView.no_samples": "暂无样本",
  "reviewView.none": "暂无记录",
  "reviewView.none_1": "暂无条目",
  "reviewView.over_under_estimates_reason_tagging": "⚖️ 双侧偏差榜单与原因归因",
  "reviewView.peak_hours_unrecorded_peaks_tpl": "🔥 高效时段：{v0}    🕳 未记录集中：{v1}",
  "reviewView.ratio": "实际/预估",
  "reviewView.reason_stat_tpl": "{v0} {v1} 次（净偏差 {v2}）",
  "reviewView.reasons": "原因统计：",
  "reviewView.refresh": "↻ 刷新",
  "reviewView.sessions_turns_prompts_tpl": "{v0} 会话 · {v1} 轮对话 · {v2} 次指令",
  "reviewView.spiral_review_checkup_tpl": "螺旋复盘诊断（{v0}）",
  "reviewView.still_open": "仍未收口",
  "reviewView.t_tpl": "{v0}轮 · {v1}",
  "reviewView.tasks_close_med_tpl": "{v0} 件 · 命中 {v1} 件（±20%）· 中位 ×{v2}",
  "reviewView.this_mo": "本月",
  "reviewView.this_wk": "本周",
  "reviewView.time_budget_breakdown": "⏱ 时间账单分布（小时）",
  "reviewView.timed_avg_tpl": "{v0} 件已计时 · 均耗 {v1}",
  "reviewView.today_s_daily_note_does": "今天的日记还没创建，请先新建后再写入复盘",
  "reviewView.top_5_overestimated": "估长最多的 5 件",
  "reviewView.top_5_underestimated": "估短最多的 5 件",
  "reviewView.week": "周",
  "reviewView.week_trend_tip_tpl": "{v0}: ×{v1} ({v2} 件 · {v3}→{v4})",
  "reviewView.well_calibrated": "保持当前估法",
  "settings.0_find_the_port_dsh": "0 = 自动从 lsof 找 DSH 正在监听的端口；也可以填固定端口。DSH 里要启用 dsh-token-usage-stats 插件",
  "settings.10_10_steps": "10%（十档）",
  "settings.25_4_steps": "25%（四档）",
  "settings.a_permanent_item_at_the": "右下角常驻一格：在做事时显示最近开始的那件做了多久，没在做时显示今天的容量。单击打开螺旋日程，⌥ 单击到日记里那一行，⇧ 单击在旁边分栏打开今天的日记",
  "settings.a_system_sound_name_pop": "系统声音的名字（Pop、Glass、Ping、Tink、Submarine…）或者一个声音文件的路径；空着不响",
  "settings.a_very_soft_synthesized_sound": "开始做、做完、停下、回放起止各一声很轻的合成音。Obsidian 不在最前面时不响；提醒用的提示音在「日历与提醒」页单独设",
  "settings.about": "关于",
  "settings.about_support_desc": "先看学习手册（Wiki）系统上手；欢迎在 GitHub Issues 反馈 bug，或在 Roadmap 提交建议并为你期待的方向投票。",
  "settings.about_tagline": "把今天画成一条螺旋：固定事件钉在时刻上，待办从现在起填入空档，串联番茄钟、AI 协作与周期复盘。",
  "settings.active_data_source_agent_deck": "当前数据源：Agent Deck",
  "settings.add_item_placeholder": "输入后按回车或逗号添加…",
  "settings.add_marker_placeholder": "添加标记，回车或逗号确认…",
  "settings.add_time_placeholder": "添加时刻，如 15:00…",
  "settings.advanced_reminder_options": "提醒的高级选项",
  "settings.after_a_timer_has_run": "计时开了这么久，状态栏提醒「检查计时」。不会替你停。0 = 不提醒",
  "settings.after_working_on_one_thing": "一件事连着做了这么久，状态栏的计时变红。只是提示，不会打断。0 = 不提示",
  "settings.agents_activity": "Agent 与活动",
  "settings.ai_auto_log_placement": "AI 自动记录区域位置",
  "settings.ai_log": "## AI 记录",
  "settings.all_other_to_dos": "其余待办",
  "settings.already_saved_enter_it_again": "已经存好了。要换就重新填",
  "settings.apps_that_count_only_in": "在最前面才算的 App",
  "settings.at_template_ai_placeholder": "模板里的 {{ai}} 位置",
  "settings.at_the_bottom_of_the": "列表底部显示近一段时间预估准不准（按标签 / 链接分），容量条上按这个比例给一个「按以往约多久」",
  "settings.at_these_times_if_the": "到这几个时刻主线还没做完、手上也没在做主线，发一条提醒（和别的提醒一样：配了 Discord 发 Discord，没配在本机弹）。24 小时制（如 15:00），空着 = 不提醒",
  "settings.auto_create": "自动新建",
  "settings.auto_check_updates": "启动时自动检查新版本",
  "settings.auto_check_updates_desc": "每天最多检查一次 GitHub Releases，有新版时提示并提供一键跳转更新",
  "settings.automatically_reusing_agent_deck_s_tpl": "已自动复用 Agent Deck 的统一会话与 Token 统计（当前启用 {v0} 个客户端）；螺旋日程自身扫盘与 ai-usage.json 写入已暂停。",
  "settings.before_this_time_it_still": "这个时刻之前还算前一天的日记。按 24 小时制写：00:00、04:00、23:30 都行，只写一个数也行（4 = 04:00）。Agent Deck 等配套插件算「今天是哪一篇日记」时都跟着这一项",
  "settings.blank_default_frontmatter": "空白 / 默认属性头",
  "settings.bottom_of_note_default": "日记末尾（默认）",
  "settings.calendar_filters": "日历筛选",
  "settings.calendar_names_comma_separated_e": "要跳过的日历名称，例如：中国大陆节假日、生日",
  "settings.check_for_updates": "检查更新",
  "settings.calendars_on_this_mac": "本机的日历",
  "settings.calendars_reminders": "日历与提醒",
  "settings.choose_a_markdown_file_in": "选择库内 Markdown 文件作为新建日记模板",
  "settings.claude_code_and_code_sessions": "Claude Code 和 Claude 桌面版里的 Code 会话",
  "settings.clear": "清除",
  "settings.click_connect_to_open_the": "点「连接」会打开浏览器，登录 Google 并同意读日历，然后自动回到这里",
  "settings.click_list_to_see_which": "点「列出」看看有哪些日历",
  "settings.client_id": "客户端 ID",
  "settings.client_secret": "客户端密钥",
  "settings.codex_desktop_and_the_codex": "Codex 桌面版和 codex 命令行，时长和 token 都读",
  "settings.colors": "🎨 颜色",
  "settings.colors_of_each_kind_of": "螺旋、列表和进度条上各类条目的颜色。Agent 会话的颜色跟着各家自己的界面走（Claude 橙、Codex 黑……），不在这里改",
  "settings.connect": "连接",
  "settings.connected": "已连接",
  "settings.copy_debug_info": "复制调试信息",
  "settings.debug_info_copied": "调试信息已复制",
  "settings.debug_info_copy_failed": "无法复制到剪贴板",
  "settings.create_manually": "手动新建",
  "settings.custom": "+ 自定义…",
  "settings.custom_schedule_manage_presets": "自定义作息 / 管理预设",
  "settings.custom_template_text": "手动输入模板",
  "settings.customize_game_detection": "自定义游戏识别",
  "settings.daily_note_creation": "今日日记创建方式",
  "settings.daily_note_cutoff": "日记日期分界",
  "settings.daily_note_file_name_format": "日记文件名格式",
  "settings.daily_note_folder": "日记文件夹",
  "settings.daily_note_template": "新建日记模板",
  "settings.daily_notes": "日记与模板",
  "settings.date_date_yyyy_mm_dd": "---\n日期: {{date:YYYY-MM-DD}}\n---\n\n## 今日计划\n\n## AI 记录\n{{ai}}",
  "settings.day_ends_at": "一天到几点结束",
  "settings.day_review": "当日复盘",
  "settings.day_starts_at": "一天从几点开始",
  "settings.deepseek_harness_api_port": "DeepSeek Harness API 端口",
  "settings.deepseek_harness_connection": "DeepSeek Harness 接入",
  "settings.deepseek_harness_session_logs_dsh": "DeepSeek Harness 会话日志（~/.dsh/sessions），并支持 dsh-token-usage-stats API 兜底",
  "settings.default_spiral_end_supports_24": "默认到几点为止，支持 24 / 28 / 次日04:00（>24 表示次日凌晨，晚于它时螺旋也会自动扩开）",
  "settings.default_spiral_start_0_23": "螺旋的默认起点（0–23，支持 7 / 07:30；需小于结束时间，起得更早时螺旋会自动扩开）",
  "settings.default_task_length_minutes": "默认任务时长（分钟）",
  "settings.disconnect": "断开",
  "settings.discord_webhook_reminders": "Discord Webhook 提醒",
  "settings.display_appearance": "显示与外观",
  "settings.draws_active_agent_segments_on": "在螺旋内圈画出各 Agent 干活时段并纳入复盘统计。检测到 Agent Deck 时自动复用其全部 21+ Agent 唯一数据源、收起与 Agent Deck 重叠的重复统计卡片，螺旋自身不再重复扫盘写 ai-usage.json",
  "settings.enter_a_valid_discord_webhook": "请先输入有效的 Discord Webhook URL",
  "settings.enter_template_body_supports_title": "输入模板正文（支持 {{title}}、{{date}}、{{date:YYYY-MM-DD}}、{{time}}、{{ai}}）",
  "settings.estimate_calibration_range": "预估校准范围",
  "settings.estimate_vs_actual": "预估 vs 实际",
  "settings.events_with_a_time_written": "日记里写了时刻的事件（日历里读来的事件用日历自己的颜色）",
  "settings.exp_full": "完整执行与复盘",
  "settings.exp_full_desc": "开启实际用时写回、番茄钟、未记录斜纹、复盘面板、主线目标询问与 DOING 防超载/久置暂停",
  "settings.exp_lightweight": "预估优先（轻量）",
  "settings.exp_lightweight_desc": "只看螺旋排程与时间预算，关闭自动计时写回、番茄钟栏、未记录斜纹、复盘与硬性暂停弹窗（可随时单独改回）",
  "settings.experience_preset": "体验预设",
  "settings.experience_preset_desc": "一键批量切换下方各独立开关；改动任意单项后自动解除匹配",
  "settings.expands_the_left_sidebar_and": "展开左侧栏并切到螺旋日程标签（文件列表等标签仍在，点图标切换）",
  "settings.export_data_for_widgets_external": "导出外部客户端与小组件数据",
  "settings.exports_widgets_json_and_watches": "仅在已安装且实际使用 NautilusWidgets.app 或跨平台配套客户端时才导出 widgets.json、监听 inbox/ 并追踪块定位（写入的 ^nw-* 在编辑器与阅读视图中保持视觉隐藏）",
  "settings.exports_widgets_json_and_watches_1": "仅在检测到跨平台外部配套客户端已启用并活跃读写时导出 widgets.json 并监听 inbox/（写入的 ^nw-* 保持视觉隐藏）",
  "settings.external_client_data_bridge": "🗓 外部客户端数据桥接",
  "settings.filled_in_stop_auto_detecting": "填了就不再自动认；空着 = 库根目录",
  "settings.find_today_s_daily_note": "自动找今天的日记",
  "settings.follow_obsidian_template_none": "跟随 Obsidian 模板（未配置）",
  "settings.follow_obsidian_template_tpl": "跟随 Obsidian 模板（{v0}）",
  "settings.follows_obsidian_s_daily_notes_tpl": "按 Obsidian 的「日记」插件（或 Periodic Notes）的设置找；都没装就翻一遍库，认出日期命名的文件最多、最近还在写的那一处。现在认到：{v0}、{v1}（{v2}）",
  "settings.forgotten_timer_reminder_minutes": "忘了关计时的提醒（分钟）",
  "settings.game_auto_log": "自动写入日记",
  "settings.game_auto_log_desc": "游戏结束后自动在当天日记追加一条「DONE 起止时间 🎮 游戏名」（仅写入今天/昨天且日记已存在，不回写历史日记，也不重复计入任务统计）",
  "settings.game_auto_log_min": "最短写入时长（分钟）",
  "settings.game_auto_log_min_desc": "短于此时长的启动或闪退不会写入日记，默认 5 分钟",
  "settings.game_process_keywords": "非 Steam 游戏进程关键词",
  "settings.gaming_time_on_the_innermost": "螺旋最里面一圈的游戏时间",
  "settings.google_antigravity_session_logs": "Google Antigravity 会话日志",
  "settings.google_calendar": "Google 日历",
  "settings.google_calendar_connected": "Google 日历连上了",
  "settings.hard_rules_today_s_note": "硬规则（只管今天的日记）",
  "settings.heading_from_your_template_e": "输入模板中的标题（如 ## AI 记录），找不到时自动落到日记末尾",
  "settings.highlight_continuous_work_after_minutes": "持续工作高亮（分钟）",
  "settings.if_neither_the_line_nor": "这一行和它下面的子项都没改过，超过这么久就改成 PAUSED，并发系统通知。0 = 不管",
  "settings.important_markers": "重要标记",
  "settings.list": "列出",
  "settings.list_calendars": "列出日历",
  "settings.list_sep": "、",
  "settings.local_agent_session_log_scanning": "本地 Agent 会话日志扫描仅支持桌面端（macOS / Windows / Linux）。",
  "settings.logs_in_tpl": "{v0}。日志在 ~/{v1}{v2}",
  "settings.looks_like_1234567890_xxxx_apps": "形如 1234567890-xxxx.apps.googleusercontent.com",
  "settings.macos_calendar": "macOS 日历",
  "settings.macos_widgets_client_bridge": "🗓 macOS 小组件 / 外部客户端",
  "settings.mainline": "🎯 主线",
  "settings.mainline_reminder_times": "主线提醒时刻",
  "settings.max_doing_at_once": "同时最多几件 DOING",
  "settings.moment_js_format_e_g": "moment.js 格式，例如 YYYY-MM-DD；固定文字用方括号，如 YYYYMMDD[ - 日笔记]。填了就不再自动认",
  "settings.msg_tpl": "{v0}（{v1}）",
  "settings.nautilus_spiral_test_reminder_discord": "🌀 螺旋日程 · 测试提醒：Discord Webhook 已连通。",
  "settings.no_calendars_at_all": "一个日历也没有",
  "settings.not_checked_in_google_calendar": "（界面里没勾，不读）",
  "settings.not_connected": "还没连接",
  "settings.not_connected_1": "没连上：",
  "settings.on_this_page": "本页目录",
  "settings.once_entered_it_is_stored": "填了以后存进系统钥匙串，这里不再显示",
  "settings.open_agent_deck_settings": "前往 Agent Deck 设置",
  "settings.open_github_repo": "打开 GitHub 仓库",
  "settings.open_guide_example": "打开示例与使用指南",
  "settings.open_setup_wizard": "打开引导弹窗",
  "settings.open_today_s_note_on": "启动时打开今天的日记",
  "settings.open_wiki": "学习手册（Wiki）",
  "settings.optional_macos_only_checks_running": "可选（macOS / Windows 桌面端）：默认仅监听并读取 Steam 本地日志（gameprocess_log.txt，无进程轮询开销）并自动写入日记；非 Steam 游戏可在下方按需单独开启；记录保存在插件目录的 game-log.json",
  "settings.optional_paste_a_discord_channel": "可选：填入频道 Webhook 地址，把不用你回答的提醒（自动暂停、主线提醒）发到 Discord；地址存系统钥匙串，不进 data.json。留空 = 仅本机提醒",
  "settings.past_time_with_no_event": "已经过去、既没有事件和任务记录、也没有 Agent 会话的时间，在螺旋上画成斜纹，容量条第一行的悬停提示里写「有记录 / 没记录」各多少",
  "settings.pause_doing_after_idle_hours": "DOING 多久没动就暂停（小时）",
  "settings.percentage_step_for_shift_click": "螺旋色块 Shift + 单击或右键「推进 / 回退进度」每次变化的百分比（Alt + Shift + 单击为回退）",
  "settings.place_events_from_google_calendar": "把 Google 日历里的事件当固定事件排进螺旋（只读，不改日历），和 macOS 日历可以同时开，同一件事只留一份。要用你自己在 Google Cloud 里建的 OAuth 客户端：新建项目 → 启用 Google Calendar API → 「凭据」里新建 OAuth 客户端 ID，应用类型选「桌面应用」→ 把客户端 ID 和密钥填到下面 → 点「连接」。申请的权限只有读日历；密钥和令牌存在系统钥匙串里，不写进插件的 data.json。",
  "settings.place_events_from_the_calendar": "把「日历」App 里的事件当固定事件排进螺旋（只读，不改日历）。第一次打开会在本机编译一个读日历的小助手（要有 Xcode 命令行工具），并弹出日历权限请求，选「允许」",
  "settings.plan_note": "计划笔记",
  "settings.playing_counts_when_a_process": "进程名或路径包含以下任一关键词即计为在玩（Windows 优先走轻量 tasklist，仅关键词含路径分隔符时才查完整路径）",
  "settings.port_found_automatically_the_plugin_tpl": "{v0}（端口自动找；插件要在 DSH 里启用）",
  "settings.presets_only_set_your_default": "作息预设只是每天的默认起点、终点与换日分界；若当天实际起床/收工、事件、任务、番茄钟或 Agent / 游戏记录超出预设范围，螺旋圆盘会自动向外扩展整点以完整容纳，无需先改预设。点「+ 自定义…」可保存和管理个人预设，已有老配置不会被覆盖",
  "settings.primary_agent": "主力 Agent",
  "settings.primary_tracked_in_full": "（主力，全量追踪）",
  "settings.progress_quick_step": "快捷进度步进",
  "settings.progress_shortcuts": "进度快捷操作",
  "settings.read_google_calendar": "读 Google 日历",
  "settings.read_macos_calendar": "读 macOS 日历",
  "settings.reads_the_calendars_checked_in": "只读取 Google 日历中勾选显示的日历",
  "settings.reminder_sound_on_this_mac": "本机提醒的提示音",
  "settings.reminder_sound_windows": "本机提醒的提示音（Windows）",
  "settings.reminder_sound_windows_desc": "留空仅弹窗不发声；填入任意非空名称使用 Windows 默认系统通知声；也可填写 .wav 音频文件路径（不支持 macOS 的 .aiff 名称）",
  "settings.remove_item_tpl": "移除 {v0}",
  "settings.report_issue": "反馈 Issue",
  "settings.reminders_notifications": "🔔 提醒与通知",
  "settings.require_main_goal": "开始主线前询问完成目标",
  "settings.require_main_goal_desc": "[#A] 主线切到 DOING 且下面还没有 🎯 目标行时弹出目标设置框；关闭后直接开始，不再弹窗打断",
  "settings.requires_obsidian_1_11_4": "需要 Obsidian 1.11.4+ 的系统钥匙串（SecretStorage）才能安全保存 Webhook，当前版本不会写入 data.json。",
  "settings.respect_journal_event_order": "按日记事件顺序排程",
  "settings.restore_default": "恢复默认",
  "settings.review_ai_prompt": "AI 复盘提示词模板",
  "settings.review_ai_prompt_desc": "点击完整复盘视图中的「交给主力 Agent 复盘」时附加在数据摘要前方的指令头；留空则使用内置三段式诊断提示词",
  "settings.review_custom_reasons": "自定义偏差原因标签",
  "settings.review_custom_reasons_desc_tpl": "补充在内置原因（{v0}）之后的归因胶囊标签；移除自定义标签后，历史已归因任务的原标签文字仍会保留显示",
  "settings.review_custom_reasons_placeholder": "添加原因标签（如：需求变更、环境问题）",
  "settings.review_default_mode": "完整复盘默认打开周期",
  "settings.review_default_mode_desc": "从命令面板、今日复盘底部按钮或今日螺旋顶栏打开完整复盘视图时的默认周期（在历史日点顶栏统计图标仍打开该日）",
  "settings.review_full_view": "📊 完整复盘视图",
  "settings.review_mode_day": "日",
  "settings.review_mode_month": "月",
  "settings.review_mode_week": "周",
  "settings.review_open_full": "完整螺旋复盘",
  "settings.review_open_full_btn": "打开完整螺旋复盘",
  "settings.review_open_full_desc": "在新标签页打开日 / 周 / 月六维螺旋复盘工作台",
  "settings.review_reasons_ai": "🏷 偏差归因与 AI 复盘",
  "settings.review_show_ai_synergy": "显示 Agent 协同与漂移",
  "settings.review_show_ai_synergy_desc": "在完整复盘视图中展示「主线对齐与漂移」「AI 辅助 vs 纯人工校准」及「高拉扯返工」（需已有会话数据）",
  "settings.review_show_rhythm": "显示 24h 节律与碎片度",
  "settings.review_show_rhythm_desc": "在完整复盘视图中展示 24 小时高效专注 / AI / 未记录热力带与切片碎片化统计",
  "settings.review_show_trend": "显示近 8 周预估准确度趋势",
  "settings.review_show_trend_desc": "在完整复盘视图中展示近 8 周偏差倍率折线图；关闭后上方时间账单自动占满整行",
  "settings.review_sidebar_timing": "侧栏与计时",
  "settings.review_the_last_n_days": "复盘看最近几天",
  "settings.review_timing": "复盘与计时",
  "settings.run_doing_tasks_in_parallel": "DOING 并行排",
  "settings.saved_in_system_keychain_not": "已保存至系统钥匙串（不进 data.json）。不用你回答的提醒会发到该频道；需要点按钮的仍在本机弹窗。清空或点「清除」可停用",
  "settings.schedule": "作息",
  "settings.schedule_daily_notes": "作息与日记",
  "settings.schedule_preset": "作息预设",
  "settings.send_failed_check_your_webhook": "发送失败，请检查 Webhook URL 或网络",
  "settings.sent_test_message_to_discord": "已发送测试消息到 Discord",
  "settings.settings_pages": "设置页面",
  "settings.several_doing_tasks_all_start": "几件 DOING 一起从现在开始，重叠在同一段时间里，只占最长那件的时间；关掉就首尾相接",
  "settings.shared_with_agent_deck_manual": "与 Agent Deck 共用同一套设定；选「手动新建」时两款插件都会等你建好后再读写",
  "settings.shortest_chunk_minutes": "最短一段（分钟）",
  "settings.show_agent_collaboration": "显示人机协作",
  "settings.show_nautilus_spiral_in_the": "启动时左侧栏显示螺旋日程",
  "settings.show_pomodoro_bar": "显示顶部番茄钟栏",
  "settings.show_pomodoro_bar_desc": "在「今天」容量区下方显示轻量化番茄钟条；关闭可省出纵向空间，通过命令或右键主动开启一轮时仍会临时显示",
  "settings.show_unrecorded_time": "显示没记录的时间",
  "settings.skip_these_calendars": "不读这些日历",
  "settings.spiral_display": "螺旋显示",
  "settings.split_tasks_across_events": "允许把长任务拆段填进空档",
  "settings.split_tasks_across_events_desc": "开启后，任务遇固定事件可拆成多段填满空档；关闭则整块排程——放不下整个跳到下个足够大的空档，让短任务自动前补位（进行中的 DOING 仍立即开始）",
  "settings.standalone_fallback_used_only_when": "独立运行回退选项（仅停用 Agent Deck 时生效）",
  "settings.status_bar": "状态栏",
  "settings.status_bar_timer_alerts": "状态栏计时提醒",
  "settings.status_sound_startup": "状态栏、音效与启动",
  "settings.steam_dir": "自定义 Steam 目录",
  "settings.steam_dir_desc": "留空则自动探测系统默认 Steam 路径；若装在其它盘或非默认位置，可填 Steam 根目录",
  "settings.steam_status_found_tpl": "已检测到 Steam 日志：{v0}",
  "settings.steam_status_not_found": "未自动检测到 Steam 目录；如需追踪 Steam 游戏，可在下方高级选项中手动填写路径",
  "settings.target_heading": "目标标题名称",
  "settings.task_scheduling": "任务排程",
  "settings.tasks_containing_any_of_these": "任务含以下任一文字时，按上方「重要 / 超出」颜色高亮；建议用 emoji、#标签或 [[双链]]，避免过短的普通词误匹配正文",
  "settings.tasks_whose_block_carries_a": "块里带 [#A] 的任务，还有编辑器里主线块下面的进度条",
  "settings.tasks_whose_block_carries_a_1": "块里带 [#A]（简写 todo a）的任务是这一天的主线，按日记里的先后排在面板最上面，排程时排在 DOING 后面、别的待办前面，螺旋上单独上色（默认大红，在上面「🎨 颜色」里改）；状态栏没在计时时显示下一件主线；过了日期分界，把前一天的完成率写进那篇日记的属性 mainline / mainline-rate",
  "settings.tasks_with_an_important_marker": "带重要标记的任务，也用在排不下、超时的提示上",
  "settings.template_content": "模板内容",
  "settings.template_file_path": "模板文件路径",
  "settings.template_used_when_auto_creating": "指定自动新建日记时套用的模板；支持 {{title}}、{{date}}、{{date:YYYY-MM-DD}}、{{time}} 与 {{ai}}",
  "settings.test": "测试",
  "settings.the_authorization_is_kept_in": "授权存在系统钥匙串里。想换账号或者不用了，点「断开」",
  "settings.the_one_you_mainly_work": "平时干活主要用哪一个。它总是开着",
  "settings.the_plugin_keeps_its_own": "插件自己的计时记录留 45 天；再往前的日子，靠日记里任务下面那一行 ⏱ 算实际用时",
  "settings.the_primary_agent_is_tracked": "主力 Agent 全量追踪：读它全部的会话历史。其余开着的只追踪今天有动静的会话：今天的时长和 token 照常，以前的会话不翻。关掉的不再读，已经汇总进来的历史留着但不显示，重新打开就回来。",
  "settings.these_apps_stay_running_in": "这些 App 常驻后台，只有切到最前面时才算游戏时间，比如 Steam 客户端",
  "settings.this_folder_doesn_t_exist": "（这台机器上还没有这个目录）",
  "settings.timing_review": "计时与复盘",
  "settings.today_follows_the_daily_note": "按「作息与日记」页的「日记日期分界」算今天：已经开着就切过去，没开就开一个新标签，还没有这篇就新建",
  "settings.today_only": "（只追踪今天的）",
  "settings.today_s_review_in_the": "列表里的「📋 今日复盘」：这一天每件任务的预计和实际，逐件对照。只有做完、也记到了实际用时的才算进偏差",
  "settings.top_level_budget_only": "仅排程表层人工任务",
  "settings.top_level_budget_only_desc": "开启后，只有顶层人工任务参与螺旋排程与容量预算，缩进子任务仅作为步骤清单与上下文日志（已记实做时段、DOING、[#A] 与 🤖 AI 子块仍保留显示）",
  "settings.top_of_note_below_frontmatter": "日记开头（属性头下方）",
  "settings.track_gaming_time": "记录游戏时间",
  "settings.track_non_steam_games": "追踪非 Steam 游戏",
  "settings.track_non_steam_games_desc": "可选（默认关闭）：用于 Minecraft、独立启动器等非 Steam 游戏；开启后会定时扫描本机进程（闲时每 3 分钟、游戏中每 1 分钟）",
  "settings.ui_sounds": "界面音效",
  "settings.under_a_heading": "指定标题下方",
  "settings.update_available_banner_tpl": "发现新版本 v{v0}",
  "settings.version_and_support": "版本与支持",
  "settings.version_license_tpl": "版本 {v0} · AGPL-3.0-or-later",
  "settings.view_roadmap": "查看 Roadmap",
  "settings.used_for_tasks_without_a": "没写时长的任务按这个算",
  "settings.vault_root": "库根目录",
  "settings.vault_template_file": "指定库内文件",
  "settings.waiting_for_authorization_in_the": "等浏览器里授权…",
  "settings.what_to_do_when_today": "今天日记不存在时的处理方式；选「手动新建」时会等你建好后再读取/写入",
  "settings.when_a_task_you_did": "你手动做的任务切到 DONE、PAUSED、SUSPENDED、FAILED 或 CANCELLED 时，在它下面自动写一行「⏱ 14:05–14:40、15:10–15:32 · 共 57m」（若 DONE 行本身已含完整单段起止时间则不重复写）。切回 TODO / WAITING 只在后台累计不打扰正文，实际用时长期留在日记里",
  "settings.when_events_split_a_task": "任务被事件隔开时每段至少这么长；不够切成两段的任务整块排，放不下就跳到下一个空档，后面的小任务往前补位。0 = 照旧切开填满",
  "settings.when_on_open_to_dos": "开启后，写在日记某条固定事件下方的未开始待办，不会排到该事件结束之前（默认关闭，适合把固定事件与待办分区写的习惯）",
  "settings.when_one_more_starts_the": "再开始一件时，把最早开始的那件改成 PAUSED，并发系统通知。交给 Agent 在做的不算：Agent Deck 记下的、下面挂着 🔗 的、自动对上了会话的任务，连同它所在的整块。0 = 不限",
  "settings.where_agent_deck_inserts_its": "决定 Agent Deck 首次写入或整理时，AI 区块插在日记哪个位置（与 Agent Deck 共用）",
  "settings.which_note_the_gantt_chart": "甘特图画哪一篇（库里的路径）。列表项里写了 🛫 开始、⏳ 计划、📅 截止日期的各画一条（Tasks 插件的写法），只写一个日期的画成那一天的一个点；上面最近的标题、或者没写日期的顶格列表项是分组；做完的（DONE、[x]、✅ 日期）画淡一点",
  "settings.workbuddy_desktop": "WorkBuddy 桌面版",
  "settings.write_actual_time_into_the": "实际时段写回日记",
  "spiral.about_by_tag_link_history_tpl": "按同类历史约 {v0}（已有 {v1} 件按 #标签/[[链接]] 历史倍率校准）",
  "spiral.about_going_by_your_history_tpl": "按以往约 {v0}：近 {v1} 天做完的 {v2} 件里，实际用时是预估的 {v3} 倍",
  "spiral.about_right": "基本准",
  "spiral.active_events_only_hide_done": "仅未完成与事件（隐藏已完成）",
  "spiral.actual_edit_tpl": "☀️ 这天实际 {v0}–{v1}（修改…）",
  "spiral.actual_of_this_day_drag_tpl": "这天实际{v0} {v1}{v2}\n拖动调整，双击恢复默认",
  "spiral.actual_tpl": "实际 {v0}",
  "spiral.advance_progress_done": "⏩ 推进进度 → DONE",
  "spiral.advance_progress_tpl": "⏩ 推进进度（{v0}% → {v1}%）",
  "spiral.agent_sessions_during_tpl": "「{v0}」期间的 Agent 会话",
  "spiral.agent_sessions_for_this_day_tpl": "「{v0}」这天的 Agent 会话",
  "spiral.agents": "🤖 人机协作",
  "spiral.agents_during_this_task_click_tpl": "这件做的时候 Agent 在：\n{v0}\n点开看详情、接着那个会话做",
  "spiral.agents_hours_output_prompts_tpl": "{v0}  协作 {v1} · 工时 {v2} · 产出 {v3} · {v4} 条指令",
  "spiral.all_done": " · 全部做完 ✓",
  "spiral.all_labels_including_done": "全部显示（含已完成）",
  "spiral.auto_all_on_wide_active": "自动（宽屏全显 / 窄栏仅未完成）",
  "spiral.backfill_done_task": "✓ 补记已完成任务…",
  "spiral.backfill_fixed_event": "📅 补记固定事件 / 休息…",
  "spiral.budget_avail_tpl": "可排 {v0} / {v1}",
  "spiral.budget_events_tpl": "事件 {v0} / {v1}",
  "spiral.by_tag_link": "按标签 / 链接分：",
  "spiral.calendar_tpl": "日历：{v0}{v1}",
  "spiral.cancel_this_reservation_won_t": "取消本次预订（不计入已完成）",
  "spiral.cards_reviewed_this_day_tpl": "🃏 这天复习了 {v0} 张卡片",
  "spiral.clear_progress_marker": "⏪ 清除进度标记",
  "spiral.click_done_suspended_original_right": "点击切换：DONE → SUSPENDED → 原状态\n右键任务行：选择更多状态",
  "spiral.click_restore_original_state_right": "点击恢复原状态\n右键任务行：选择更多状态",
  "spiral.click_suspended_click_again_to": "点击切换：SUSPENDED（再点恢复原状态）\n右键任务行：选择更多状态",
  "spiral.click_to_jump_to_the": "点一下跳到下一件主线",
  "spiral.click_to_switch_preset_or": " · 点此切换预设或设今天起床/收工",
  "spiral.collapse_spiral_chart_keeps_capacity": "折叠螺旋图（保留容量与列表）",
  "spiral.compared": "已对比",
  "spiral.compared_estimated_actual_off_by_tpl": "已对比 {v0} 件：预计 {v1} · 实际 {v2} · 偏差 {v3}",
  "spiral.completed_pomodoro": "🍅 已完成番茄钟",
  "spiral.completed_today_total_tpl": "今天已完成 {v0} 个番茄钟，共 {v1}",
  "spiral.controlled_by_parent_tpl": "随母块「{v0}」状态\n",
  "spiral.controlled_by_tpl": "随母块「{v0}」",
  "spiral.custom": "自定义",
  "spiral.custom_minutes": "自定义分钟数",
  "spiral.custom_schedule": "自定义作息",
  "spiral.custom_schedule_presets": "⚙️ 自定义作息 / 管理预设…",
  "spiral.custom_tpl": "⚙️ 自定义（{v0}）…",
  "spiral.daily_session_output_fresh_input_tpl": "本日会话：产出 {v0}，读入 {v1}，缓存命中 {v2}",
  "spiral.ddd_mmm_d": "M月D日 ddd",
  "spiral.default_paren": "（默认）",
  "spiral.details": "详情",
  "spiral.doesn_t_exist_yet_tpl": "还没有 {v0}",
  "spiral.doing": "进行中",
  "spiral.done_tpl": "已完成 {v0}",
  "spiral.edit_actual_time": "⏱ 修改实际用时…",
  "spiral.empty_block_header_tpl": "{v0} · {v1}（{v2}）",
  "spiral.end": "结束",
  "spiral.error": "出错",
  "spiral.est_actual_tpl": "预估 {v0} · 实际 {v1} · {v2}",
  "spiral.est_tpl": "预计 {v0}",
  "spiral.estimate_vs_actual_last_days_tpl": "{v0} 📏 预估 vs 实际 · 近 {v1} 天",
  "spiral.estimated_actual_tpl": "{v0} · 预估 {v1}，实际 {v2}",
  "spiral.event_time_is_slipping_away": "🔥 事件时间正在流逝",
  "spiral.events_event_time_not_yet_tpl": "事件 {v0} / {v1}：还没过去的事件时间 / 全天的事件时间（重叠的只算一次）",
  "spiral.expand_spiral_chart": "展开螺旋图",
  "spiral.extra_block_s_don_t_tpl": "⚠ 多了 {v0} 块，不算主线：{v1}",
  "spiral.extra_tpl": " · 多了 {v0} 块",
  "spiral.failed": "没做成",
  "spiral.fill_current_slot_pomo_tpl": "🍅 填满当前空档（{v0}）",
  "spiral.free": "剩 ",
  "spiral.free_now": "当前可用",
  "spiral.free_slot": "可用空档",
  "spiral.free_spare_schedulable_time_for": "剩余：余量 ÷ 全天可安排的时间",
  "spiral.free_tpl": " · 剩余 {v0}%",
  "spiral.gaming_tpl": "🎮 游戏 {v0}",
  "spiral.gap": "缺 ",
  "spiral.gone_recorded_unrecorded_by_you_tpl": "📝 已过去 {v0} · 有记录 {v1}（{v2}%）· 没记录 {v3}：你记的 {v4}，只有机器记的 {v5}；没记录的画成斜纹",
  "spiral.handed_to_ai": "交给 AI",
  "spiral.hide_completed_segments_on_spiral": "隐藏螺旋上的已完成色块（不改日记与复盘）",
  "spiral.hide_details": "收起详情",
  "spiral.hide_outer_labels": "关闭外圈标签",
  "spiral.historical_period_current_live_state": "历史时段 · 不显示今天的实时状态",
  "spiral.history_for_tpl": "历史「{v0}」约 {v1}（×{v2}）",
  "spiral.in_steps": "分步",
  "spiral.in_this_segment_tpl": "本段 {v0}",
  "spiral.last_7_days": "近 7 天：",
  "spiral.last_7_days_used_on_tpl": "近 7 天：{v0} 天在用 · 协作 {v1} · 产出 🗄 {v2} tok · 日均 {v3}",
  "spiral.latest_reply_tpl": "最近回复：{v0}",
  "spiral.left_reserved_tpl": "还剩 {v0}（预订中，未实现）",
  "spiral.left_tpl": "还剩 {v0}",
  "spiral.limit_reached": "达到限额",
  "spiral.live_session_state_tokens_are": "实时会话状态 · token 为本日会话合计",
  "spiral.m_d_ddd": "M/D ddd",
  "spiral.mainline_1_tpl": "🎯 主线 {v0}/{v1} · {v2}%",
  "spiral.mainline_tasks_whose_block_carries_tpl": "主线：块里带 [#A]（简写 todo a）的任务，按日记里的先后排程，排在 DOING 后面、别的待办前面",
  "spiral.mainline_tpl": " 主线 {v0}/{v1}",
  "spiral.mirrored_from_click_to_open_tpl": "镜像自 {v0}（点击打开源笔记）",
  "spiral.most_overestimated": "估得最长的几件：",
  "spiral.most_underestimated": "估得最短的几件：",
  "spiral.msg": "：",
  "spiral.msg_1": "、",
  "spiral.msg_tpl": "（{v0}/{v1}）",
  "spiral.needs_approval": "等待允许",
  "spiral.new_fixed_event": "📅 新建固定事件 / 休息…",
  "spiral.new_flexible_todo": "📝 新建灵活待办（不锁时刻）…",
  "spiral.new_scheduled_task": "📌 新建预定时间任务…",
  "spiral.next": "下一件",
  "spiral.no_agent_sessions_in_the": "近 7 天还没有 Agent 会话记录",
  "spiral.no_agents_tpl": "{v0}  没用 Agent",
  "spiral.no_estimate": "未预估",
  "spiral.no_gap_fits_enough_time": "空档不足：总时间够，但没有一段连续的空档放得下，这么多分钟没排进去",
  "spiral.no_mainline_yet_mark_the": "还没定主线：给最要紧一到三件写上 todo a",
  "spiral.off_by_prefix_tpl": " · 偏差 {v0}",
  "spiral.no_session_details_were_recorded": "这段记录没有会话明细",
  "spiral.not_recorded": "没有记录",
  "spiral.not_started": "未开始",
  "spiral.not_timed": "未计时",
  "spiral.nothing_to_compare_yet_only": "还没有能对比的：做完了、也记到了实际用时的才算",
  "spiral.off_by_actual_estimate_counting": "偏差 = 实际 − 预计，只算做完了、也记到了实际用时的任务，两边是同一批。在做的、停着的照样列在下面，但不影响偏差。预计没写的按默认任务时长",
  "spiral.on": " 起",
  "spiral.only_tasks_that_are_done": "只算做完的、写了预估时长、也记到了实际用时（DONE 开始-结束，或者 DOING 时的计时）的任务",
  "spiral.open_full_day_week_month": "📏 打开日 / 周 / 月完整复盘 ↗",
  "spiral.open_full_review_day_week": "打开日/周/月完整复盘视图",
  "spiral.open_in_agent_deck": "在 Agent Deck 打开",
  "spiral.open_in_agent_client": "↗ 打开原客户端",
  "spiral.open_in_calendar": "打开日历",
  "spiral.open_in_sidebar": "在侧栏中打开螺旋日程",
  "spiral.open_original_dialog": "↗ 打开原对话",
  "spiral.outer_labels_active_events_only": "外圈标签：仅未完成与事件\n左键切换 · 右键直选",
  "spiral.outer_labels_active_events_only_1": "外圈标签：仅未完成与事件",
  "spiral.outer_labels_all_including_done": "外圈标签：全部显示（含已完成）\n左键切换 · 右键直选",
  "spiral.outer_labels_all_including_done_1": "外圈标签：全部显示（含已完成）",
  "spiral.outer_labels_auto": "外圈标签：自动（宽屏全显 / 窄栏仅未完成）",
  "spiral.outer_labels_auto_all_on": "外圈标签：自动（宽屏全显 / 窄栏仅未完成）\n左键切换 · 右键直选",
  "spiral.outer_labels_off": "外圈标签：已关闭",
  "spiral.outer_labels_off_click_to": "外圈标签：关闭\n左键切换 · 右键直选",
  "spiral.over": "超 ",
  "spiral.over_1": "多用",
  "spiral.overlaps_tpl": "与「{v0}」重叠",
  "spiral.overload_how_far_planned_work": "超载：已计划的比可安排的时间多出这么多",
  "spiral.parent_tpl": " · 随母块「{v0}」",
  "spiral.parked": "💤 搁置",
  "spiral.paused": "已暂停",
  "spiral.pin_task": "📌 置顶到上方",
  "spiral.pinned_tpl": "📌 置顶 · {v0}",
  "spiral.planned_tpl": "已计划 {v0} · ",
  "spiral.play_back_the_whole_day": "回放一整天（只是重画，不改日记）",
  "spiral.pomodoro_reservation": "🍅 番茄钟预订",
  "spiral.pomodoro_reservation_1": "番茄钟预订",
  "spiral.queued": "排队中",
  "spiral.quick_tpl": "🍅 快速 {v0}",
  "spiral.quiet": "暂时安静",
  "spiral.record_actual_time": "⏱ 填入实际用时…",
  "spiral.reset_this_day_to_schedule": "↺ 恢复这天为默认作息",
  "spiral.review_done_tpl": "{v0} 📋 {v1}复盘 · 已完成 {v2}/{v3}{v4}",
  "spiral.review_scope_day": "当日",
  "spiral.review_scope_live": "今日",
  "spiral.right_click_to_record_actual": "右键填入实际用时",
  "spiral.rounds_tpl": "{v0} 轮",
  "spiral.running": "在跑",
  "spiral.schedulable_time_is_slipping_away": "🔥 可安排的时间正在流逝",
  "spiral.schedulable_time_you_can_still_tpl": "可安排 {v0} / {v1}：从现在到收工还能安排的时间 / 全天扣掉事件以后能安排的时间",
  "spiral.session_actions": "会话操作…",
  "spiral.sessions_tpl": "{v0} 个会话",
  "spiral.sessions_view_details": "个会话，查看详情",
  "spiral.set_day_end_at_tpl": "🌙 将 {v0} 设为这天收工",
  "spiral.set_day_start_at_tpl": "☀️ 将 {v0} 设为这天起床",
  "spiral.set_this_day_s_start": "☀️ 设置这天起床 / 收工…",
  "spiral.short_tpl": "缺 {v0}",
  "spiral.show_completed_segments_on_spiral": "显示螺旋上的已完成色块",
  "spiral.show_in_journal": "定位日记",
  "spiral.show_in_journal_1": "定位到日记",
  "spiral.show_in_source_note": "定位到源笔记",
  "spiral.spare_time_still_free_after": "余量：排完已计划的以后还空着这么多",
  "spiral.spiral_collapsed_click_to_expand": "▸ 螺旋图已折叠（点击展开）",
  "spiral.standalone_pomodoro_won_t_edit_tpl": "🍅 独立番茄钟（{v0}，不改日记）",
  "spiral.standalone_won_t_edit_note_tpl": "🍅 独立 {v0}（不改日记）",
  "spiral.start": "开始",
  "spiral.start_pomodoro": "开始番茄钟",
  "spiral.start_pomodoro_reserve_the_next_tpl": "开始番茄钟：预订接下来 {v0}",
  "spiral.start_pomodoro_tpl": "🍅 用番茄钟开始（{v0}）",
  "spiral.start_with_estimate_tpl": "🍅 按预估开始（{v0}）",
  "spiral.step_back_progress_tpl": "⏪ 回退进度（{v0}% → {v1}%）",
  "spiral.stop": "结束",
  "spiral.stop_current_pomodoro": "⏹ 结束当前番茄钟",
  "spiral.stop_playback": "停止回放",
  "spiral.stop_pomodoro_logs_actual_time": "结束本次番茄钟（满 1 分钟会写入实际用时）",
  "spiral.task_priority": "重要程度",
  "spiral.task_priority_tpl": "重要程度（[#{v0}]）",
  "spiral.task_status": "任务状态",
  "spiral.task_status_tpl": "任务状态（{v0}）",
  "spiral.tasks_estimated_actual_overall_tpl": "{v0} 件：预估 {v1} · 实际 {v2} · 整体{v3}",
  "spiral.tasks_tpl": "{v0} 件",
  "spiral.thin_lines_on_the_inner": "（螺旋内圈的细线）",
  "spiral.to_go_tpl": " · 差 {v0} 件",
  "spiral.today_1_tpl": "本日 {v0}",
  "spiral.today_tpl": " · 今日实际 {v0}–{v1}",
  "spiral.token_usage_unavailable": "未记录 token",
  "spiral.tokens_today_tpl": "本日 {v0} tok",
  "spiral.under": "少用",
  "spiral.underestimated_overestimated_close_within_20_tpl": "估短 {v0} 件 · 估长 {v1} 件 · 差不多 {v2} 件（±20% 以内）· 一件一般是预估的 {v3} 倍",
  "spiral.unfinished": "没做完",
  "spiral.unfinished_summary_tpl": "没做完 · {v0} 项",
  "spiral.unpin": "取消固定",
  "spiral.unpin_all": "清空",
  "spiral.unpin_all_tip": "取消本天全部置顶",
  "spiral.unpin_task": "📌 取消置顶",
  "spiral.untitled_session": "未命名会话",
  "spiral.view_all_sessions_in_agent_tpl": "在 Agent Deck 查看全部 {v0} 个会话 ↗",
  "spiral.view_all_sessions_tpl": "查看全部 {v0} 个会话",
  "spiral.view_original_conversation": "💬 查看原对话",
  "spiral.waiting_for_reply": "等你回复",
  "spiral.won_t_fit": "排不下",
  "spiral.won_t_fit_summary_tpl": "排不下 · {v0} · {v1} 项",
  "spiral.worked_on_moved_away": "做过 · 已挪走"
};

// src/i18n/en.js
var EN_MESSAGES = {
  "ai.a_file": "a file",
  "ai.a_high_mainline": "[#A] High · Mainline",
  "ai.authorization_does_not_match": "authorization does not match",
  "ai.authorization_does_not_match_1": "Authorization does not match: ",
  "ai.b_medium": "[#B] Medium",
  "ai.c_low": "[#C] Low",
  "ai.cancelled_cancelled": "CANCELLED · Cancelled",
  "ai.claude_desktop": "Claude desktop",
  "ai.clear_priority": "Clear priority",
  "ai.codex_desktop": "Codex desktop",
  "ai.codex_terminal": "Codex terminal",
  "ai.connected_you_can_close_this": "Connected. You can close this page and go back to Obsidian.",
  "ai.could_not_compile_the_helper": "Could not compile the helper (it needs the Xcode command line tools: xcode-select --install)\n",
  "ai.could_not_exchange_the_token": "Could not exchange the token: ",
  "ai.could_not_refresh_the_google": "Could not refresh the Google token: ",
  "ai.delegating_tpl": "Delegating: {v0}",
  "ai.doing_doing": "DOING · Doing",
  "ai.done_done": "DONE · Done",
  "ai.editing_tpl": "Editing {v0}",
  "ai.fill_in_the_client_id": "Fill in the client ID and client secret first",
  "ai.go_back_to_obsidian_and": ". Go back to Obsidian and try again.",
  "ai.google_authorization_has_expired_reconnect": "Google authorization has expired; reconnect in settings",
  "ai.google_calendar": "Google Calendar: ",
  "ai.google_says_the_token_is": "Google says the token is invalid; a new one will be fetched next time",
  "ai.nautilus_spiral": "Nautilus Spiral",
  "ai.no_calendar_access_in_system": "No calendar access: in System Settings → Privacy & Security → Calendars, give Obsidian Full Access",
  "ai.no_google_account_connected_yet": "No Google account connected yet",
  "ai.not_connected": "Not connected: ",
  "ai.paused_paused": "PAUSED · Paused",
  "ai.reading_a_web_page": "Reading a web page",
  "ai.reading_tpl": "Reading {v0}",
  "ai.running_a_command": "Running a command",
  "ai.searching_the_web_for_tpl": "Searching the web for {v0}",
  "ai.searching_tpl": "Searching {v0}",
  "ai.state_mismatch": "state mismatch",
  "ai.steps_tpl": "{v0}/{v1} steps{v2}",
  "ai.suspended_suspended": "SUSPENDED · Suspended",
  "ai.terminal": "Terminal",
  "ai.the_calendar_helper_returned_nothing": "The calendar helper returned nothing",
  "ai.thinking": "Thinking",
  "ai.todo_to_do": "TODO · To-do",
  "ai.turn_tpl": "Turn {v0}",
  "ai.updating_to_dos": "Updating to-dos",
  "ai.using_skill_tpl": "Using skill {v0}",
  "ai.waited_too_long_without_receiving": "Waited too long without receiving authorization",
  "ai.waiting_for_your_answer": "Waiting for your answer",
  "ai.waiting_waiting": "WAITING · Waiting",
  "ai.writing_tpl": "Writing {v0}",
  "ai.you_declined_authorization_in_the": "You declined authorization in the browser",
  "config.07_00_24_00_00": "07:00–24:00 · 00:00 cutoff",
  "config.08_00_1_04_00": "08:00–+1 04:00 · 04:00 cutoff",
  "config.08_00_1_08_00": "08:00–+1 08:00 · 08:00 cutoff",
  "config.1_tpl": "+1 {v0}",
  "config.cutoff_is_after_midnight_times_tpl": 'Cutoff is {v0} (after-midnight times shift to 24:00+), while default day end is {v1}; default capacity excludes {v2}–{v3} unless expanded, so consider setting "Day ends at" to {v4} or cutoff to 00:00 (recorded items still expand the spiral automatically).',
  "config.cutoff_tpl": "{v0} cutoff",
  "config.day_end_must_be_later": "Day end must be later than day start for the spiral to schedule.",
  "config.fixed_events": "Fixed events",
  "config.gaming": "Gaming",
  "config.important_over": "Important / over",
  "config.journal": "Journal",
  "config.late_night": "🌙 Late night",
  "config.mainline": "Mainline",
  "config.night_owl": "🦉 Night owl",
  "config.plan_md": "Plan.md",
  "config.regular": "☀️ Regular",
  "config.to_dos": "To-dos",
  "journal.a_milestone_tpl": "	- [ ] A milestone 📅 {v0}",
  "journal.about_the_plan_gantt_widget": '- About: the "Plan Gantt" widget of Nautilus Spiral draws the plan in this note. Edit it here and the Gantt chart on your desktop follows',
  "journal.date_named_notes_in_tpl": "{v1} date-named notes in {v0}",
  "journal.default": "Default",
  "journal.first_thing_tpl": "	- [ ] First thing 🛫 {v0} 📅 {v1}",
  "journal.how_to_write_it_give": "	- How to write it: give each task line a short title plus 🛫 start and 📅 due; a line with only one date is a milestone on that day; check it off when done (or write ✅ date); details go one level down and are not drawn; top-level lines are groups",
  "journal.next_few_days": "- Next few days",
  "journal.obsidian_daily_notes": "Obsidian Daily notes",
  "journal.priority_tpl": "Priority {v0}",
  "journal.session": "Session",
  "journal.set_manually": "Set manually",
  "journal.vault_root": "the vault root",
  "modals.1_when_today_s_note": "1. When today's note is missing:",
  "modals.24_00_1_04_00": "24:00 / +1 04:00 / 28",
  "modals.2_template_for_auto_created": "2. Template for auto-created notes:",
  "modals.a_schedule_sets_defaults_and": "A schedule sets defaults and the day-cutoff only; earlier starts, late nights, or items outside these hours automatically expand the spiral instead of boxing you in.",
  "modals.agent_sessions": "Agent sessions",
  "modals.agents_tok_tpl": "🤖 Agents {v0} · 🗄 {v1} tok",
  "modals.another_round": "Another round",
  "modals.applied_tpl": "Applied {v0}",
  "modals.apply_now": "Apply now",
  "modals.at_ai": "At {{ai}}",
  "modals.at_ai_detected": "At {{ai}} (detected)",
  "modals.backfill_gap_entry_title": "Log unrecorded time",
  "modals.blank_default": "Blank / default",
  "modals.bottom": "Bottom",
  "modals.can_t_read_write_it_tpl": `Can't read "{v0}"; write it as 10:30, 1030, or +1 02:30`,
  "modals.cancel": "Cancel",
  "modals.choose_file": "Choose file",
  "modals.client_terminal_and_copy_options": "Client, terminal, and copy options depend on the session source.",
  "modals.close": "Close",
  "modals.configure_daily_note_creation": "Configure daily note creation",
  "modals.continue_in_terminal": "Continue in terminal",
  "modals.copied": "Copied: ",
  "modals.copy_command": "Copy command",
  "modals.copy_session_id": "Copy session ID",
  "modals.create_automatically": "Create automatically",
  "modals.create_today_s_note_using": "Create today's note using the template chosen below",
  "modals.custom_schedule_presets": "⚙️ Custom schedule & presets",
  "modals.custom_text": "Custom text",
  "modals.cutoff": "📆 Cutoff",
  "modals.date_date_yyyy_mm_dd": "---\ndate: {{date:YYYY-MM-DD}}\n---\n\n## Today\n\n## Review",
  "modals.day_cutoff_must_be_00": "Day cutoff must be 00:00–23:59 (e.g. 0, 04:00, 08:00)",
  "modals.dddd_mmm_d": "dddd, MMM D",
  "modals.default_tpl": "Default {v0}",
  "modals.delete": "Delete",
  "modals.doing": "Doing",
  "modals.don_t_pre_create_a": "Don't pre-create a file; wait until you create it manually or with Templater",
  "modals.done_open_tpl": "✅ {v0} done · {v1} open",
  "modals.e_g_finish_the_first": "e.g. Finish the first draft and list 3 open questions for review",
  "modals.end": "🌙 End",
  "modals.end_1": "🌙 End",
  "modals.end_cannot_exceed_1_12_tpl": 'End "{v0}" cannot exceed +1 12:00 (36:00)',
  "modals.end_must_be_after_start": "End must be after start, up to +1 12:00 (e.g. 24, 28, +1 04:00)",
  "modals.end_must_be_at_least_tpl": "End {v0} must be at least half an hour after start {v1}",
  "modals.enough_time_in_total_but": "Enough time in total, but no single free gap is long enough",
  "modals.enter_a_preset_name_to": 'Enter a preset name to save it (or click "Apply now" without saving)',
  "modals.entry_content_label": "Title",
  "modals.entry_content_placeholder": "Write spec / Meeting / Break…",
  "modals.entry_content_required": "Enter a title first",
  "modals.entry_duration_label": "Estimate",
  "modals.entry_duration_placeholder": "Optional, e.g. 30m / 1h",
  "modals.entry_mode_done": "Completed task",
  "modals.entry_mode_event": "Fixed event",
  "modals.entry_mode_scheduled": "Scheduled task",
  "modals.entry_mode_todo": "Flexible to-do",
  "modals.entry_priority_label": "Priority",
  "modals.entry_priority_none": "None",
  "modals.entry_range_label": "Time",
  "modals.entry_range_placeholder": "e.g. 15:30-16:30 or 30m",
  "modals.entry_range_required": "Enter a time range (e.g. 15:30-16:30) or duration (e.g. 30m)",
  "modals.entry_whole_slot_tpl": "Full ({v0})",
  "modals.falls_back_to_the_bottom": "Falls back to the bottom if that heading isn't found.",
  "modals.free": "Free",
  "modals.fresh_input_sub": " · input {v0}",
  "modals.gone_tpl": "{v0} → {v1}{v2} · {v3}% gone",
  "modals.heading_name_e_g_ai": "Heading name, e.g. ## AI Log",
  "modals.how_far_planned_work_exceeds": "How far planned work exceeds the time you can schedule",
  "modals.i_ll_create_it_manually": "I'll create it manually",
  "modals.in_progress": "In progress",
  "modals.in_this_session_that_day_tpl": "{v0} · {v1} · {v2} · {v3} in this session that day · used 🗄 {v4} tok (output {v5}{v6})",
  "modals.keep_doing": "Keep DOING",
  "modals.last_active_tpl": "Last active {v0}",
  "modals.leave_empty_until_you_stop": "Leave empty until you stop for the day",
  "modals.left_tpl": "{v0} left",
  "modals.list_sep": ", ",
  "modals.logged_for_to_the_note_tpl": 'Logged {v1} for "{v0}" to the note. Mark DONE, pause, or keep DOING?',
  "modals.actual_time_hint": "Enter a time range (e.g. 14:00-14:25) to also show on the spiral; enter a duration (e.g. 25m) to log actual time without fabricating timestamps",
  "modals.actual_time_invalid_tpl": `Can't read "{v0}" — try 25m, 1h10m, or 14:00-14:25`,
  "modals.actual_time_label": "Actual",
  "modals.actual_time_placeholder": "e.g. 25m / 1h10m / 14:00-14:25",
  "modals.actual_time_required": "Enter an actual duration or time range",
  "modals.mark_done": "Mark DONE",
  "modals.name": "Name",
  "modals.nautilus_spiral_needs_today_s": "Nautilus Spiral needs today's daily note to read your tasks and events and log time. Set this once to apply going forward; editable anytime in Settings.",
  "modals.nautilus_spiral_uses_today_s": "Nautilus Spiral uses today's note for your timeline, and Agent Deck logs AI sessions there. Configure once—both plugins share the rule, editable anytime in Settings.",
  "modals.nautilus_spiral_what_to_do": "Nautilus Spiral: what to do?",
  "modals.new_slot_entry_title": "New task or event",
  "modals.next_day_space": "next day ",
  "modals.no_agent_sessions_in_this": "No agent sessions in this period",
  "modals.no_daily_note_for_today_tpl": "No daily note for today ({v0}) yet",
  "modals.no_daily_notes_or_periodic": "No Daily notes or Periodic Notes template found; uses default frontmatter.",
  "modals.no_session_looks_related_no": "No session looks related (no word from the task name appears in a title or in what you sent)",
  "modals.not_today": "Not today",
  "modals.not_yet": "Not yet",
  "modals.nothing_else_scheduled_today": "Nothing else scheduled today",
  "modals.now": "Now",
  "modals.now_1": "Now",
  "modals.obsidian_template_none": "Obsidian template (none)",
  "modals.obsidian_template_tpl": "Obsidian template ({v0})",
  "modals.off_by_tpl": "📋 Off by {v0}",
  "modals.open_deepseek_harness": "Open DeepSeek Harness",
  "modals.open_in_claude": "Open in Claude",
  "modals.open_session": "Open session",
  "modals.open_spiral": "Open spiral",
  "modals.other_sessions_in_the_same_tpl": "Other sessions in the same period ({v0})",
  "modals.overlaps_this_task_by_tpl": "Overlaps this task by {v0}",
  "modals.parked_tpl": "{v0} parked: {v1}{v2}",
  "modals.pause": "Pause",
  "modals.pick_vault_file": "Pick vault file",
  "modals.planned": "Planned",
  "modals.pomodoro_done_tpl": "🍅 Pomodoro done ({v0})",
  "modals.pomodoro_stopped": "🍅 Pomodoro stopped",
  "modals.pomodoro_stopped_tpl": "🍅 Pomodoro stopped ({v0})",
  "modals.reads_and_expands_tpl": "Reads “{v0}” and expands {{date}}, {{time}}, {{title}}.",
  "modals.record_actual_time": "Record actual time",
  "modals.remember_choice": "Remember choice",
  "modals.required_when_saving_e_g": "Required when saving, e.g. Early bird / Workday",
  "modals.save": "Save",
  "modals.save_as_preset_apply": "Save as preset & apply",
  "modals.save_create_today_s_note": "Save & create today's note",
  "modals.save_settings": "Save settings",
  "modals.saved_applied_tpl": 'Saved & applied "{v0}"',
  "modals.saved_custom_presets": "Saved custom presets",
  "modals.schedulable_events_tpl": "{v0}Schedulable {v1} / {v2} · {v3}Events {v4} / {v5}",
  "modals.schedule_presets_are_only_defaults": "Schedule presets are only defaults and won't restrict your actual day: enter an earlier wake or later end and the spiral expands automatically. Leave either empty for the default. Formats: 10:30, 1030, +1 02:30.",
  "modals.set_a_goal_first": "🎯 Set a goal first",
  "modals.set_it_and_start": "Set it and start",
  "modals.spare_schedulable_time_for_the": "Spare ÷ schedulable time for the whole day",
  "modals.start": "☀️ Start",
  "modals.start_1": "☀️ Start",
  "modals.start_and_end_of_day_tpl": "{v0} · Start and end of day",
  "modals.start_must_be_between_00": "Start must be between 00:00 and 23:59 (e.g. 7 or 07:30)",
  "modals.still_active_at_tpl": "Still active at {v0}",
  "modals.supports_title_date_date_yyyy": "Supports {{title}}, {{date}}, {{date:YYYY-MM-DD}}, {{time}}.",
  "modals.template_path_e_g_templates": "Template path, e.g. Templates/Daily.md",
  "modals.time_still_free_after_everything": "Time still free after everything planned is placed",
  "modals.time_still_needed_for_unfinished": "Time still needed for unfinished to-dos",
  "modals.today": "Today",
  "modals.today_s_daily_note_doesn": "Today's daily note doesn't exist yet",
  "modals.today_s_note_path_tpl": "Today's note path: {v0}",
  "modals.top": "Top",
  "modals.type_template_path_or_note": "Type template path or note name…",
  "modals.under_1_minute_for_not_tpl": 'Under 1 minute for "{v0}", not logged. Mark DONE, pause, or keep DOING?',
  "modals.under_heading": "Under heading",
  "modals.untitled": "(untitled)",
  "modals.up_next": "Up next",
  "modals.use": "Use",
  "modals.when_is_the_mainline_task_tpl": 'When is the mainline task "{v0}" done? Write one sentence you can check against, and work toward it once you start.',
  "modals.where_should_agent_deck_s_tpl": "{v0}. Where should Agent Deck's AI log region go?",
  "modals.where_should_ai_logs_go_tpl": "{v0}. Where should AI logs go once your note exists?",
  "modals.won_t_fit_tpl": "{v0} won't fit: {v1}{v2}",
  "modals.worked_on_tracked_via_session_tpl": 'Worked {v1} on "{v0}" (tracked via session; ⏱ not duplicated). Mark DONE, pause, or keep DOING?',
  "modals.your_block_for_is_complete_1_tpl": 'Your {v1} block for "{v0}" is complete. Mark DONE, pause, or start another round?',
  "modals.your_block_for_is_complete_2_tpl": `Your {v1} block for "{v0}" is complete and recorded on today's spiral.`,
  "modals.your_block_for_is_complete_tpl": 'Your {v1} block for "{v0}" is complete and logged to the note. Mark DONE, pause, or start another round?',
  "modals.your_block_is_complete_and_tpl": "Your {v0} block is complete and recorded on today's spiral.",
  "plugin.agent_sessions_for_what_you": "Agent sessions for what you're doing",
  "plugin.agents_agent_hours_output_tok_tpl": "🤖 Agents {v0} · agent hours {v1} · output {v2} tok",
  "plugin.and_more_tpl": "▫️ …and {v0} more",
  "plugin.b_b_free_tpl": "{v0} {v1} <b>{v2}</b> · {v3}% free",
  "plugin.b_b_tpl": "🌀 <b>{v0}</b> · {v1} · {v3}",
  "plugin.b_doing_b": "⭐ <b>Doing</b>",
  "plugin.b_fixed_events_b": "📅 <b>Fixed events</b>",
  "plugin.b_up_next_b": "⏭ <b>Up next</b>",
  "plugin.b_won_t_fit_b_tpl": "🚫 <b>Won't fit</b> ({v0})",
  "plugin.already_latest_version_tpl": "Nautilus Spiral is up to date (v{v0})",
  "plugin.can_t_open_the_claude": "Can't open the Claude session: ",
  "plugin.check_for_updates": "Check Nautilus Spiral for updates",
  "plugin.community_plugins": "Community plugins",
  "plugin.check_the_timer": "⚠ Check the timer · ",
  "plugin.click_open_nautilus_spiral_click": "Click: open Nautilus Spiral · ⌥-click: go to the task in progress in the daily note · ⇧-click: open today's daily note in a split",
  "plugin.clock_duration_only_tpl": "{v0}- ⏱ total {v1}",
  "plugin.compared_estimated_actual_off_by_tpl": "📋 Compared {v0}: estimated {v1} · actual {v2} · off by {v3}",
  "plugin.could_not_draw_the_spiral": "Could not draw the spiral",
  "plugin.could_not_read_the_daily": "Could not read the daily note.",
  "plugin.current_line_is_not_an": "Current line is not an open manual task",
  "plugin.ddd_mmm_d_yyyy": "ddd, MMM D, YYYY",
  "plugin.done": "✓ Done",
  "plugin.done_b_b_open_b_tpl": "✅ Done <b>{v0}</b> · ⬜ Open <b>{v1}</b>  {v2}  {v3}",
  "plugin.done_for_the_day_at_tpl": "🌙 Done for the day at {v0} · today {v1}–{v2}",
  "plugin.done_unfinished_tpl": "✅ {v0} done · {v1} unfinished",
  "plugin.estimate_vs_actual_review": "Estimate vs actual (review)",
  "plugin.goal_tpl": "{v0}	- 🎯 Goal: {v1}",
  "plugin.go_update": "Update",
  "plugin.i_send_now_anytime_to": "<i>💬 Send /now anytime to check</i>",
  "plugin.insert_spiral_chart_into_daily": "Insert spiral chart into daily note",
  "plugin.just_finished_tpl": "🎉 Just finished: {v0}",
  "plugin.left_tpl": "      {v0} {v1}{v2} left",
  "plugin.legacy_discord_webhook_in_data": "Legacy Discord webhook in data.json was removed; upgrade to Obsidian 1.11.4+ and re-enter it.",
  "plugin.mainline_is_at_most_blocks_tpl": `🎯 Mainline is at most {v0} blocks; {v1} extra block(s) won't count as mainline: "{v2}".`,
  "plugin.mainline_task_has_no_goal_tpl": '🎯 Mainline task "{v0}" has no goal yet, so it went back to TODO',
  "plugin.mainline_to_go_tpl": "🎯 Mainline: {v0} to go",
  "plugin.mainline_tpl": "🎯 Mainline {v0}/{v1} ({v2}%){v3}",
  "plugin.mark_the_one_to_three": "Mark the one to three most important things with todo a and the spiral schedules them first",
  "plugin.mmmm_yyyy": "MMMM YYYY",
  "plugin.more_than_tasks_in_progress_tpl": "⏸ More than {v0} tasks in progress",
  "plugin.msg": "; ",
  "plugin.msg_tpl": "{v0}  {v1} ({v2})",
  "plugin.new_version_available_tpl": "Nautilus Spiral v{v0} is available (current: v{v1}). Update now?",
  "plugin.next_tpl": "{v0} Next: {v1}",
  "plugin.no_daily_note_for_today": "No daily note for today yet",
  "plugin.no_daily_note_for_today_tpl": "{v0}\n\n📭 No daily note for today yet",
  "plugin.no_mainline_today_yet": "🎯 No mainline today yet",
  "plugin.nothing_in_progress_and_no": "Nothing in progress and no agent session running",
  "plugin.of_today_gone_tpl": "🕰 {v0} → {v1}{v2}  {v3}  {v4} of today gone",
  "plugin.on_hold": "⏸ On hold: ",
  "plugin.open_a_daily_note_first": "Open a daily note first.",
  "plugin.open_nautilus_spiral": "Open Nautilus Spiral",
  "plugin.open_nautilus_spiral_guide_example": "Open Nautilus Spiral guide & example note",
  "plugin.open_today_s_daily_note": "Open today's daily note (before the day cutoff it's still yesterday)",
  "plugin.parked_tpl": "💤 {v0} parked: {v1}{v2}",
  "plugin.pause_a_different_one": "Pause a different one",
  "plugin.paused_1_tpl": "Paused: {v0}",
  "plugin.paused_the_earliest_started_tpl": "Paused the earliest started: {v0}",
  "plugin.paused_tpl": "⏸ Paused: {v0}",
  "plugin.pomodoro_done_tpl": "🍅 Pomodoro done ({v0}){v1}",
  "plugin.progress_of_tpl": 'Progress of "{v0}"',
  "plugin.quick_panel_every_nautilus_spiral": "Quick panel (every Nautilus Spiral action)",
  "plugin.reload_calendars_macos_calendar_google": "Reload calendars (macOS Calendar / Google Calendar)",
  "plugin.schedulable_b_b_planned_b_tpl": "⏳ Schedulable <b>{v0}</b> · 📋 Planned <b>{v1}</b> · ",
  "plugin.schedulable_events_tpl": "Schedulable {v0} / {v1} · Events {v2} / {v3}",
  "plugin.schedule_switched_tpl": "Schedule switched: {v0}",
  "plugin.sessions_running_now_that_match": "🟢 Sessions running now that match no task",
  "plugin.skip_this_version": "Skip this version",
  "plugin.set_today_s_start_end": "Set today's start / end of day",
  "plugin.slept_up_of_sleep_tpl": "😴 Slept {v0} → up {v1}, {v2} of sleep{v3}\n",
  "plugin.start_pomodoro_on_task_at": "Start Pomodoro on task at cursor",
  "plugin.start_pomodoro_reserve_an_upcoming": "Start Pomodoro (reserve an upcoming focus block)",
  "plugin.started_at_tpl": "☀️ Started at {v0}\n{v1}\n",
  "plugin.status_now_doing_capacity_up": "Status now: doing, capacity, up next",
  "plugin.still_working_back_to_doing": "Still working — back to DOING",
  "plugin.stop_current_pomodoro": "Stop current Pomodoro",
  "plugin.tasks_tpl": " · {v0} tasks",
  "plugin.today_s_daily_note_does": "Today's daily note does not exist yet (manual creation mode)",
  "plugin.today_tpl": "{v0} today",
  "plugin.toggle_spiral_label_bounds": "Toggle spiral label bounds",
  "plugin.total_tpl": "{v0}- ⏱ {v1}{v2} · total {v3}",
  "plugin.untitled": "(untitled)",
  "plugin.untouched_for_over_hours_tpl": "⏸ Untouched for over {v0} hours",
  "plugin.update_check_failed_tpl": "Update check failed: {v0}",
  "plugin.up_next": "Up next:",
  "plugin.use_this_on_a_task": "Use this on a task line in today's daily note",
  "plugin.use_this_spiral_chart_in": "Use this spiral chart in a daily note.",
  "plugin.what_you_re_doing_agent": "What you're doing · agent sessions",
  "plugin.won_t_fit": "Won't fit:",
  "plugin.tg_date_fmt": "ddd, MMM D",
  "plugin.tg_done_part_tpl": "{v0} done · ",
  "plugin.tg_unfinished_part_tpl": " · unfinished: {v0}",
  "plugin.tg_all_done_part": " · all done",
  "plugin.sleep_short": ", a bit short",
  "plugin.sleep_good": ", well rested 👍",
  "plugin.game_tpl": "🎮 Gaming {v0}",
  "review.1_1_tpl": "+1 {v0}–{v1}",
  "review.1_2_tpl": "{v0}–+1 {v1}",
  "review.1_identify_which_task_categories": "1) Identify which task categories systematically over/under-run estimates, comparing AI-assisted vs human-only work;",
  "review.1_tpl": "+1 {v0}",
  "review.2_diagnose_mainline_plan_alignment": "2) Diagnose mainline/plan alignment vs off-plan AI drift, high-turn rework tasks, and whether multi-agent concurrency fragments human focus;",
  "review.3_suggest_3_concrete_scheduling": "3) Suggest 3 concrete scheduling, estimation, or AI-delegation adjustments for the next period (<= 2 sentences each).",
  "review.actual": "Actual",
  "review.agents": "Agents",
  "review.ai_assisted_tpl": "AI-assisted {v0} (×{v1})",
  "review.ai_logged": "AI-logged",
  "review.ai_rework": "AI rework",
  "review.ai_vs_human_estimates": "AI vs human estimates",
  "review.avg_block": "Avg block",
  "review.avg_free_block": "Avg free block",
  "review.background_ai": "Background AI",
  "review.co_active": "Co-active",
  "review.compared": "compared",
  "review.concurrency_rhythm": "Concurrency & rhythm",
  "review.concurrent_2": "Concurrent ≥2",
  "review.d_tpl": "{v0}d",
  "review.daily_review": "Daily Review",
  "review.deviation_reasons": "Deviation reasons",
  "review.done_compared_estimated_actual_off_tpl": "Done {v0}/{v1} · compared {v2}: estimated {v3} · actual {v4} · off by {v5}",
  "review.done_tpl": "{v0} done",
  "review.drift_tpl": " (drift: {v0})",
  "review.est": "Est.",
  "review.estimate_accuracy": "Estimate accuracy",
  "review.estimate_before_sub": ", {v0} before",
  "review.estimate_done_sub": " · {v0} done ({v1} today{v2})",
  "review.estimate_prog_sub": " · progress {v0}% as you wrote it",
  "review.estimate_tpl": "Estimate {v0}{v1}{v2}",
  "review.events": "Events",
  "review.events_day": "Events/day",
  "review.fulfillment": "Fulfillment",
  "review.gaming": "Gaming",
  "review.global_wall_agent": "Global wall/agent",
  "review.high_friction_rework": "High-friction / rework",
  "review.high_parallel_block_vs_low_tpl": " · high-parallel block {v0} vs low {v1}",
  "review.hit_a_bug": "Hit a bug",
  "review.human": "Human",
  "review.human_only_tpl": "Human-only {v0} (×{v1})",
  "review.human_vs_ai": "Human vs AI",
  "review.in_journal": "In journal",
  "review.interrupted": "Interrupted",
  "review.left_tpl": "{v0}% · {v1} left",
  "review.main": "Main",
  "review.monthly_review": "Monthly Review",
  "review.most_overestimated": "Most overestimated",
  "review.most_underestimated": "Most underestimated",
  "review.msg": "",
  "review.no_gap_fits": "No gap fits",
  "review.notes_reflection": "Notes & reflection",
  "review.one_adjustment_for_next_period": "One adjustment for next period:",
  "review.over_buffered": "Over-buffered",
  "review.overload": "Overload",
  "review.parallel": "parallel",
  "review.peak": "peak",
  "review.plan_alignment": "Plan alignment",
  "review.planned": "Planned",
  "review.planned_1": "Planned",
  "review.planned_free_tpl": "Planned {v0} · {v1} {v2} · {v3}% free",
  "review.please_review_these_real_time": "Please review these real time-budget and estimate-vs-actual metrics concisely:",
  "review.pomodoro_done_int": "Pomodoro done/int.",
  "review.review": "Review",
  "review.rhythm_fragmentation": "Rhythm & fragmentation",
  "review.rollovers": "Rollovers",
  "review.s_tpl": "{v0}s",
  "review.scope_grew": "Scope grew",
  "review.spare": "Spare",
  "review.stalled_3d": "Stalled ≥3d",
  "review.substeps_tpl": "Substeps {v0}/{v1}",
  "review.t_tpl": "{v0}t",
  "review.task_ai": "Task AI",
  "review.tasks": "Tasks",
  "review.time_budget": "Time budget",
  "review.unlinked": "Unlinked",
  "review.unplanned_done": "Unplanned done",
  "review.unrecorded": "Unrecorded",
  "review.waiting_on_reply": "Waiting on reply",
  "review.weekly_review": "Weekly Review",
  "review.what_worked_well": "What worked well:",
  "review.within": "within",
  "review.x": "x",
  "reviewView.1h_est_budget_tpl": "1h est → budget ~{v0}",
  "reviewView.24h_rhythm_fragmentation": "🕰 24h rhythm & fragmentation",
  "reviewView.8_week_estimate_ratio_trend": "📈 8-week estimate ratio trend (1.0 = exact)",
  "reviewView.add_estimates_e_g_30m": "Add estimates (e.g. 30m, 1h) on tasks to unlock estimate accuracy comparison.",
  "reviewView.add_session_logs_or_journal": "Add session logs or journal bindings to measure mainline alignment vs drift",
  "reviewView.add_tags_or_links_to": "Add #tags or [[links]] to timed tasks to unlock per-category calibration & Human/AI breakdown",
  "reviewView.agent_deck_dashboard": "📊 Agent Deck Dashboard ↗",
  "reviewView.agent_deck_delegation_unavailable_copied": "Agent Deck delegation unavailable; copied review prompt to clipboard",
  "reviewView.agent_deck_synergy_alignment_efficiency": "🤖 Agent Deck synergy (alignment · efficiency · friction)",
  "reviewView.ai": "AI",
  "reviewView.ai_assisted": "🤖 AI-assisted",
  "reviewView.ai_assisted_tasks_overran_estimates": "AI-assisted tasks overran estimates less than human-only.",
  "reviewView.ai_assisted_tasks_ran_longer": "AI-assisted tasks ran longer vs estimates; leave more buffer for iteration.",
  "reviewView.ai_assisted_vs_human_only": "⚡ AI-assisted vs human-only",
  "reviewView.ai_logged": "AI-logged",
  "reviewView.ai_tasks": "🤖 AI tasks",
  "reviewView.append_to_journal": "📝 Append to journal",
  "reviewView.appended_review_card_to_today": "Appended review card to today's note",
  "reviewView.ask_primary_agent_to_review": "🤖 Ask primary agent to review",
  "reviewView.avg_block_pomo_events_d_tpl": "Avg block · pomo {v0}/{v1} · events {v2}/d",
  "reviewView.avg_block_segs_task_pomodoro_tpl": "Avg block {v0} · {v1} segs/task · Pomodoro {v2} done / {v3} int ({v4}%) · {v5} events/d · Avg free block {v6}",
  "reviewView.avg_tpl": "{v0} · ×{v1} · avg {v2}",
  "reviewView.both_cohorts_track_estimates_at": "Both cohorts track estimates at a similar ratio.",
  "reviewView.calibration": "Calibration",
  "reviewView.category": "Category",
  "reviewView.co_active_background_ai_concurrent_tpl": "⚡ Co-active {v0} · Background AI {v1} · Concurrent ≥2 {v2} (peak {v3}){v4}",
  "reviewView.concurrent_peak_tpl": " · concurrent {v0} (peak {v1})",
  "reviewView.copied_markdown_review": "Copied Markdown review",
  "reviewView.copy_markdown": "📋 Copy Markdown",
  "reviewView.cross_day_rollovers_stalled_tasks": "🔁 Cross-day rollovers & stalled tasks",
  "reviewView.d_tpl": "{v0}d",
  "reviewView.day": "Day",
  "reviewView.done": "✓ Done",
  "reviewView.drift_dirs_tpl": "Drift dirs: {v0}",
  "reviewView.focus": "Focus",
  "reviewView.focus_integrity": "Focus integrity",
  "reviewView.gap": "Gap",
  "reviewView.high_friction_rework": "🌀 High-friction / rework",
  "reviewView.high_parallel_avg_block_vs_tpl": " · high-parallel avg block {v0} vs low {v1}",
  "reviewView.human": "Human",
  "reviewView.human_ai_split_category_calibration": "🤖 Human/AI split & category calibration",
  "reviewView.human_only": "🧑 Human-only",
  "reviewView.human_task_ai_agents_tok_tpl": "Human {v0} · task AI {v1} · agents {v2} / {v3} tok",
  "reviewView.human_tasks": "🧑 Human tasks",
  "reviewView.human_vs_ai_leverage": "Human vs AI leverage",
  "reviewView.journaled_main_manual_ai_log_tpl": "Journaled {v0}% (main {v1}% {v2} · manual {v3}% {v4} · AI-log {v5}% {v6}) · Unlinked {v7}% {v8}",
  "reviewView.main": "Main",
  "reviewView.main_planned_stalled_3d_tpl": "Main {v0}/{v1} · planned {v2}/{v3} · stalled ≥3d: {v4}",
  "reviewView.mainline_fulfillment": "Mainline & fulfillment",
  "reviewView.mainline_plan_alignment": "🎯 Mainline & plan alignment",
  "reviewView.month": "Month",
  "reviewView.n": "N",
  "reviewView.nautilus_review": "Nautilus Review",
  "reviewView.nautilus_review_1": "📏 Nautilus Review",
  "reviewView.needs_at_least_2_weeks": "Needs at least 2 weeks of completed timed samples",
  "reviewView.no_compared_tasks_yet": "No compared tasks yet",
  "reviewView.no_high_friction_rework_flagged": "No high-friction rework flagged this period 👍",
  "reviewView.no_recurring_rollover_tasks_found": "No recurring rollover tasks found in this period 👍",
  "reviewView.no_samples": "No samples",
  "reviewView.none": "None",
  "reviewView.none_1": "None",
  "reviewView.over_under_estimates_reason_tagging": "⚖️ Over & under-estimates + reason tagging",
  "reviewView.peak_hours_unrecorded_peaks_tpl": "🔥 Peak hours: {v0}    🕳 Unrecorded peaks: {v1}",
  "reviewView.ratio": "Ratio",
  "reviewView.reason_stat_tpl": "{v0} ×{v1} (net {v2})",
  "reviewView.reasons": "Reasons: ",
  "reviewView.refresh": "↻ Refresh",
  "reviewView.sessions_turns_prompts_tpl": "{v0} sessions · {v1} turns · {v2} prompts",
  "reviewView.spiral_review_checkup_tpl": "Spiral review checkup ({v0})",
  "reviewView.still_open": "Still open",
  "reviewView.t_tpl": "{v0}t · {v1}",
  "reviewView.tasks_close_med_tpl": "{v0} tasks · {v1} close · med ×{v2}",
  "reviewView.this_mo": "This mo",
  "reviewView.this_wk": "This wk",
  "reviewView.time_budget_breakdown": "⏱ Time budget breakdown",
  "reviewView.timed_avg_tpl": "{v0} timed · avg {v1}",
  "reviewView.today_s_daily_note_does": "Today's daily note does not exist yet; please create it before saving the review",
  "reviewView.top_5_overestimated": "Top 5 overestimated",
  "reviewView.top_5_underestimated": "Top 5 underestimated",
  "reviewView.week": "Week",
  "reviewView.week_trend_tip_tpl": "{v0}: ×{v1} ({v2} tasks · {v3}→{v4})",
  "reviewView.well_calibrated": "Well calibrated",
  "settings.0_find_the_port_dsh": "0 = find the port DSH listens on automatically via lsof; or enter a fixed port. The dsh-token-usage-stats plugin must be enabled in DSH",
  "settings.10_10_steps": "10% (10 steps)",
  "settings.25_4_steps": "25% (4 steps)",
  "settings.a_permanent_item_at_the": "A permanent item at the bottom right: while you're working it shows how long the most recently started task has run; otherwise today's capacity. Click to open Nautilus Spiral, ⌥-click to go to that line in the note, ⇧-click to open today's note in a split",
  "settings.a_system_sound_name_pop": "A system sound name (Pop, Glass, Ping, Tink, Submarine…) or the path to a sound file; empty = silent",
  "settings.a_very_soft_synthesized_sound": "A very soft synthesized sound for start, done, stop, and the start and end of playback. Silent when Obsidian isn't in front; the reminder sound is set separately under Calendars & reminders",
  "settings.about": "About",
  "settings.about_support_desc": "Start with the Learning handbook (Wiki); report bugs on GitHub Issues, or suggest and vote on upcoming features on the Roadmap.",
  "settings.about_tagline": "See your day as a spiral: fixed events stay pinned while to-dos flow from now into free gaps, with Pomodoro, AI collaboration, and period reviews.",
  "settings.active_data_source_agent_deck": "Active data source: Agent Deck",
  "settings.add_item_placeholder": "Type and press Enter or comma…",
  "settings.add_marker_placeholder": "Add marker, Enter or comma…",
  "settings.add_time_placeholder": "Add time, e.g. 15:00…",
  "settings.advanced_reminder_options": "Advanced reminder options",
  "settings.after_a_timer_has_run": `After a timer has run this long, the status bar says "Check the timer". It won't stop it for you. 0 = off`,
  "settings.after_working_on_one_thing": "After working on one thing this long without a break, the status bar timer turns red. Just a hint, no interruption. 0 = off",
  "settings.agents_activity": "Agents & activity",
  "settings.ai_auto_log_placement": "AI auto-log placement",
  "settings.ai_log": "## AI Log",
  "settings.all_other_to_dos": "All other to-dos",
  "settings.already_saved_enter_it_again": "Already saved. Enter it again to replace it",
  "settings.apps_that_count_only_in": "Apps that count only in front",
  "settings.at_template_ai_placeholder": "At template {{ai}} placeholder",
  "settings.at_the_bottom_of_the": 'At the bottom of the list, shows how accurate your recent estimates were (by tag / link); the capacity bar adds an "about … going by your history" based on that ratio',
  "settings.at_these_times_if_the": "At these times, if the mainline isn't finished and you're not working on it, send a reminder (like other reminders: to Discord if configured, otherwise locally). 24-hour time (e.g. 15:00); empty = no reminders",
  "settings.auto_create": "Auto-create",
  "settings.auto_check_updates": "Check for updates on startup",
  "settings.auto_check_updates_desc": "Checks GitHub Releases at most once a day and prompts with a one-click update link when a new version is available",
  "settings.automatically_reusing_agent_deck_s_tpl": "Automatically reusing Agent Deck's unified session & token store ({v0} active clients); Nautilus Spiral's own disk scanner and ai-usage.json writes are paused.",
  "settings.before_this_time_it_still": "Before this time it still counts as the previous day's note. Use 24-hour time: 00:00, 04:00 and 23:30 all work, or just a number (4 = 04:00). Companion plugins such as Agent Deck follow this setting when working out which note is today's",
  "settings.blank_default_frontmatter": "Blank / default frontmatter",
  "settings.bottom_of_note_default": "Bottom of note (default)",
  "settings.calendar_filters": "Calendar filters",
  "settings.calendar_names_comma_separated_e": "Calendar names to skip, e.g. US Holidays, Birthdays",
  "settings.check_for_updates": "Check for updates",
  "settings.calendars_on_this_mac": "Calendars on this Mac",
  "settings.calendars_reminders": "Calendars & reminders",
  "settings.choose_a_markdown_file_in": "Choose a Markdown file in this vault as your template",
  "settings.claude_code_and_code_sessions": "Claude Code, and Code sessions in the Claude desktop app",
  "settings.clear": "Clear",
  "settings.click_connect_to_open_the": "Click Connect to open the browser, sign in to Google and allow reading calendars; you'll be brought back here automatically",
  "settings.click_list_to_see_which": "Click List to see which calendars there are",
  "settings.client_id": "Client ID",
  "settings.client_secret": "Client secret",
  "settings.codex_desktop_and_the_codex": "Codex desktop and the codex CLI; both time and tokens are read",
  "settings.colors": "🎨 Colors",
  "settings.colors_of_each_kind_of": "Colors of each kind of item on the spiral, the list and the progress bars. Agent sessions use each tool's own colors (Claude orange, Codex black…) and can't be changed here",
  "settings.connect": "Connect",
  "settings.connected": "Connected",
  "settings.copy_debug_info": "Copy debug info",
  "settings.debug_info_copied": "Debug info copied",
  "settings.debug_info_copy_failed": "Could not copy to clipboard",
  "settings.create_manually": "Create manually",
  "settings.custom": "+ Custom…",
  "settings.custom_schedule_manage_presets": "Custom schedule / manage presets",
  "settings.custom_template_text": "Custom template text",
  "settings.customize_game_detection": "Customize game detection",
  "settings.daily_note_creation": "Daily note creation",
  "settings.daily_note_cutoff": "Daily note cutoff",
  "settings.daily_note_file_name_format": "Daily note file name format",
  "settings.daily_note_folder": "Daily note folder",
  "settings.daily_note_template": "Daily note template",
  "settings.daily_notes": "Daily notes & templates",
  "settings.date_date_yyyy_mm_dd": "---\ndate: {{date:YYYY-MM-DD}}\n---\n\n## Today\n\n## AI Log\n{{ai}}",
  "settings.day_ends_at": "Day ends at",
  "settings.day_review": "Day review",
  "settings.day_starts_at": "Day starts at",
  "settings.deepseek_harness_api_port": "DeepSeek Harness API port",
  "settings.deepseek_harness_connection": "DeepSeek Harness connection",
  "settings.deepseek_harness_session_logs_dsh": "DeepSeek Harness session logs (~/.dsh/sessions), with fallback to the dsh-token-usage-stats local API",
  "settings.default_spiral_end_supports_24": "Default spiral end; supports 24, 28, or +1 04:00 (over 24 means after midnight; later activity expands automatically)",
  "settings.default_spiral_start_0_23": "Default spiral start (0–23, supports 7 or 07:30; must be earlier than Day ends at; earlier days expand automatically)",
  "settings.default_task_length_minutes": "Default task length (minutes)",
  "settings.disconnect": "Disconnect",
  "settings.discord_webhook_reminders": "Discord webhook reminders",
  "settings.display_appearance": "Display & appearance",
  "settings.draws_active_agent_segments_on": "Draws active agent segments on the inner rings and feeds review analytics. When Agent Deck is enabled, reuses its unified 21+ agent store automatically, hides duplicate summary panels, and pauses local disk scanning.",
  "settings.enter_a_valid_discord_webhook": "Enter a valid Discord Webhook URL first",
  "settings.enter_template_body_supports_title": "Enter template body (supports {{title}}, {{date}}, {{date:YYYY-MM-DD}}, {{time}}, {{ai}})",
  "settings.estimate_calibration_range": "Estimate calibration range",
  "settings.estimate_vs_actual": "Estimate vs actual",
  "settings.events_with_a_time_written": "Events with a time written in the daily note (calendar events use their calendar's color)",
  "settings.exp_full": "Full execution & review",
  "settings.exp_full_desc": "Enable actual time write-back, Pomodoro, unrecorded hatching, reviews, mainline goal prompts, and DOING limits",
  "settings.exp_lightweight": "Estimate-first (light)",
  "settings.exp_lightweight_desc": "Focus on spiral planning & budget; turn off auto clock write-back, Pomodoro bar, unrecorded hatch, reviews, and limit prompts",
  "settings.experience_preset": "Experience preset",
  "settings.experience_preset_desc": "Batch-apply the toggles below; customizing any individual option clears the highlight",
  "settings.expands_the_left_sidebar_and": "Expands the left sidebar and switches to the Nautilus Spiral tab (other tabs like the file list stay; click their icons to switch)",
  "settings.export_data_for_widgets_external": "Export data for widgets & external clients",
  "settings.exports_widgets_json_and_watches": "Exports widgets.json, watches inbox/, and tracks line locators only when NautilusWidgets.app or a companion client is installed and actively in use (^nw-* locators stay visually hidden everywhere)",
  "settings.exports_widgets_json_and_watches_1": "Exports widgets.json and watches inbox/ only when a cross-platform companion client is actively in use (^nw-* locators stay visually hidden everywhere)",
  "settings.external_client_data_bridge": "🗓 External client data bridge",
  "settings.filled_in_stop_auto_detecting": "Filled in = stop auto-detecting; empty = vault root",
  "settings.find_today_s_daily_note": "Find today's daily note automatically",
  "settings.follow_obsidian_template_none": "Follow Obsidian template (none)",
  "settings.follow_obsidian_template_tpl": "Follow Obsidian template ({v0})",
  "settings.follows_obsidian_s_daily_notes_tpl": "Follows Obsidian's Daily notes (or Periodic Notes) settings; if neither is installed it scans the vault for the commonest date-named pattern that is still being written. Now: {v0}, {v1} ({v2})",
  "settings.forgotten_timer_reminder_minutes": "Forgotten timer reminder (minutes)",
  "settings.game_auto_log": "Auto-log Steam sessions to daily note",
  "settings.game_auto_log_desc": "Appends a 'DONE start-end 🎮 Game' line to the daily note after a Steam session ends (today/yesterday only, only when the note already exists, never double-counted as tasks)",
  "settings.game_auto_log_min": "Minimum duration to log (minutes)",
  "settings.game_auto_log_min_desc": "Short launches or crashes shorter than this won't be written to the daily note (default 5 min)",
  "settings.game_process_keywords": "Non-Steam process keywords",
  "settings.gaming_time_on_the_innermost": "Gaming time on the innermost ring of the spiral",
  "settings.google_antigravity_session_logs": "Google Antigravity session logs",
  "settings.google_calendar": "Google Calendar",
  "settings.google_calendar_connected": "Google Calendar connected",
  "settings.hard_rules_today_s_note": "Hard rules (today's note only)",
  "settings.heading_from_your_template_e": "Heading from your template (e.g. ## AI Log); falls back to bottom if missing",
  "settings.highlight_continuous_work_after_minutes": "Highlight continuous work after (minutes)",
  "settings.if_neither_the_line_nor": "If neither the line nor its children have changed for this long, it becomes PAUSED and you get a system notification. 0 = never",
  "settings.important_markers": "Important markers",
  "settings.list": "List",
  "settings.list_calendars": "List calendars",
  "settings.list_sep": ", ",
  "settings.local_agent_session_log_scanning": "Local agent session log scanning is only available on desktop (macOS / Windows / Linux).",
  "settings.logs_in_tpl": "{v0}. Logs in ~/{v1}{v2}",
  "settings.looks_like_1234567890_xxxx_apps": "Looks like 1234567890-xxxx.apps.googleusercontent.com",
  "settings.macos_calendar": "macOS Calendar",
  "settings.macos_widgets_client_bridge": "🗓 macOS widgets & client bridge",
  "settings.mainline": "🎯 Mainline",
  "settings.mainline_reminder_times": "Mainline reminder times",
  "settings.max_doing_at_once": "Max DOING at once",
  "settings.moment_js_format_e_g": "moment.js format, e.g. YYYY-MM-DD; wrap literal text in brackets, e.g. YYYYMMDD[ - Daily]. Filling it in turns auto-detect off",
  "settings.msg_tpl": "{v0} ({v1})",
  "settings.nautilus_spiral_test_reminder_discord": "🌀 Nautilus Spiral · test reminder: Discord webhook connected.",
  "settings.no_calendars_at_all": "No calendars at all",
  "settings.not_checked_in_google_calendar": " (not checked in Google Calendar, skipped)",
  "settings.not_connected": "Not connected",
  "settings.not_connected_1": "Not connected: ",
  "settings.on_this_page": "On this page",
  "settings.once_entered_it_is_stored": "Once entered, it is stored in the system keychain and not shown here again",
  "settings.open_agent_deck_settings": "Open Agent Deck settings",
  "settings.open_github_repo": "Open GitHub repo",
  "settings.open_guide_example": "Open guide & example note",
  "settings.open_setup_wizard": "Open setup wizard",
  "settings.open_today_s_note_on": "Open today's note on startup",
  "settings.open_wiki": "Learning handbook (Wiki)",
  "settings.optional_macos_only_checks_running": "Optional (macOS / Windows desktop): watches and reads Steam local logs (gameprocess_log.txt, zero process polling overhead by default) and auto-logs to your daily note; non-Steam tracking can be enabled below; saved to game-log.json in the plugin folder",
  "settings.optional_paste_a_discord_channel": "Optional: paste a Discord channel webhook URL to receive non-interactive reminders (auto-pause, mainline nudges); stored in your system keychain, never in data.json. Leave empty for local notifications only.",
  "settings.past_time_with_no_event": "Past time with no event, no task record and no agent session is hatched on the spiral, and the tooltip on the first capacity line says how much is recorded / unrecorded",
  "settings.pause_doing_after_idle_hours": "Pause DOING after idle (hours)",
  "settings.percentage_step_for_shift_click": "Percentage step for Shift+Click or menu advance/step-back on spiral segments (Alt+Shift+Click steps back)",
  "settings.place_events_from_google_calendar": "Place events from Google Calendar on the spiral as fixed events (read-only; your calendars are not changed). It can be on together with macOS Calendar; the same event is kept once. It uses an OAuth client you create yourself in Google Cloud: create a project → enable the Google Calendar API → under Credentials, create an OAuth client ID with application type Desktop app → enter the client ID and secret below → click Connect. The only permission requested is reading calendars; the secret and tokens are kept in the system keychain, not in the plugin's data.json.",
  "settings.place_events_from_the_calendar": "Place events from the Calendar app on the spiral as fixed events (read-only; your calendars are not changed). The first time, a small calendar helper is compiled on this Mac (needs the Xcode command line tools) and macOS asks for calendar access; choose Allow",
  "settings.plan_note": "Plan note",
  "settings.playing_counts_when_a_process": "Counts as playing when a process name or path contains any keyword (uses lightweight tasklist on Windows unless a keyword includes a path separator)",
  "settings.port_found_automatically_the_plugin_tpl": "{v0} (port found automatically; the plugin must be enabled in DSH)",
  "settings.presets_only_set_your_default": `Presets only set your default start, end, and day cutoff. If a day's actual start/end, events, tasks, Pomodoros, or Agent/gaming logs go beyond the preset range, the spiral automatically expands to full hours to fit them without needing to change your preset first. Click "+ Custom…" to save or manage your own presets (existing configs are never overwritten).`,
  "settings.primary_agent": "Primary agent",
  "settings.primary_tracked_in_full": " (primary, tracked in full)",
  "settings.progress_quick_step": "Progress quick-step",
  "settings.progress_shortcuts": "Progress shortcuts",
  "settings.read_google_calendar": "Read Google Calendar",
  "settings.read_macos_calendar": "Read macOS Calendar",
  "settings.reads_the_calendars_checked_in": "Reads the calendars checked in Google Calendar",
  "settings.reminder_sound_on_this_mac": "Reminder sound on this Mac",
  "settings.reminder_sound_windows": "Reminder sound on Windows",
  "settings.reminder_sound_windows_desc": "Empty = silent; any non-empty name plays the Windows notification chime; or enter a path to a .wav file",
  "settings.remove_item_tpl": "Remove {v0}",
  "settings.report_issue": "Report Issue",
  "settings.reminders_notifications": "🔔 Reminders & notifications",
  "settings.require_main_goal": "Ask for goal when starting mainline",
  "settings.require_main_goal_desc": "Prompt for a 🎯 goal when an [#A] mainline starts without one; turn off to start without modal interruption",
  "settings.requires_obsidian_1_11_4": "Requires Obsidian 1.11.4+ SecretStorage so the webhook URL is never stored in data.json.",
  "settings.respect_journal_event_order": "Respect journal event order",
  "settings.restore_default": "Restore default",
  "settings.review_ai_prompt": "AI review prompt template",
  "settings.review_ai_prompt_desc": 'Instruction header prepended to the Markdown summary when clicking "Send to primary agent"; leave blank to use the built-in 3-point diagnostic prompt',
  "settings.review_custom_reasons": "Custom deviation reason tags",
  "settings.review_custom_reasons_desc_tpl": "Extra reason chips appended after the built-in set ({v0}); removing a tag later still preserves the label on previously tagged tasks",
  "settings.review_custom_reasons_placeholder": "Add reason tag (e.g. Spec drift, Env issue)",
  "settings.review_default_mode": "Default full-review period",
  "settings.review_default_mode_desc": "Default period when opening the full Spiral Review from the command palette, today's review footer, or today's spiral header (inspecting a past day still opens that day)",
  "settings.review_full_view": "📊 Full review view",
  "settings.review_mode_day": "Day",
  "settings.review_mode_month": "Month",
  "settings.review_mode_week": "Week",
  "settings.review_open_full": "Full Spiral Review",
  "settings.review_open_full_btn": "Open full Spiral Review",
  "settings.review_open_full_desc": "Open the Day / Week / Month six-dimensional review dashboard in a tab",
  "settings.review_reasons_ai": "🏷 Deviation reasons & AI export",
  "settings.review_show_ai_synergy": "Show Agent synergy & drift",
  "settings.review_show_ai_synergy_desc": "Show mainline plan alignment, AI vs human calibration, and high-friction rework cards (when session data exists)",
  "settings.review_show_rhythm": "Show 24h rhythm & fragmentation",
  "settings.review_show_rhythm_desc": "Show the 24-hour focus / AI / unrecorded heatmap and segment fragmentation metrics",
  "settings.review_show_trend": "Show 8-week estimate trend",
  "settings.review_show_trend_desc": "Show the 8-week actual/estimate trend chart; hiding it lets the Time budget card span the full row",
  "settings.review_sidebar_timing": "Sidebar & timing",
  "settings.review_the_last_n_days": "Review the last N days",
  "settings.review_timing": "Review & timing",
  "settings.run_doing_tasks_in_parallel": "Run DOING tasks in parallel",
  "settings.saved_in_system_keychain_not": "Saved in system keychain (not in data.json). Non-interactive reminders post to this webhook; interactive ones still pop up locally. Clear to disable.",
  "settings.schedule": "Schedule",
  "settings.schedule_daily_notes": "Schedule & daily notes",
  "settings.schedule_preset": "Schedule preset",
  "settings.send_failed_check_your_webhook": "Send failed; check your webhook URL or network",
  "settings.sent_test_message_to_discord": "Sent test message to Discord",
  "settings.settings_pages": "Settings pages",
  "settings.several_doing_tasks_all_start": "Several DOING tasks all start now and overlap, taking only as long as the longest one; turn off to place them back to back",
  "settings.shared_with_agent_deck_manual": "Shared with Agent Deck; Manual waits until you create today's note",
  "settings.shortest_chunk_minutes": "Shortest chunk (minutes)",
  "settings.show_agent_collaboration": "Show agent collaboration",
  "settings.show_nautilus_spiral_in_the": "Show Nautilus Spiral in the left sidebar on startup",
  "settings.show_pomodoro_bar": "Show Pomodoro bar",
  "settings.show_pomodoro_bar_desc": "Show the lightweight Pomodoro bar below capacity today; turn off to save vertical space (still appears while an active timer runs)",
  "settings.show_unrecorded_time": "Show unrecorded time",
  "settings.skip_these_calendars": "Skip these calendars",
  "settings.spiral_display": "Spiral display",
  "settings.split_tasks_across_events": "Split long tasks across gaps",
  "settings.split_tasks_across_events_desc": "When on, tasks split around fixed events; when off, tasks stay whole and skip tight gaps so shorter tasks move up (active DOING still starts now)",
  "settings.standalone_fallback_used_only_when": "Standalone fallback (used only when Agent Deck is off)",
  "settings.status_bar": "Status bar",
  "settings.status_bar_timer_alerts": "Status bar timer alerts",
  "settings.status_sound_startup": "Status, sound & startup",
  "settings.steam_dir": "Custom Steam directory",
  "settings.steam_dir_desc": "Leave blank to auto-detect Steam; enter your Steam root folder if installed in a custom location",
  "settings.steam_status_found_tpl": "Steam log detected: {v0}",
  "settings.steam_status_not_found": "Steam directory not detected automatically; set a custom path below if Steam is installed elsewhere",
  "settings.target_heading": "Target heading",
  "settings.task_scheduling": "Task scheduling",
  "settings.tasks_containing_any_of_these": "Tasks containing any of these use the Important / overflow color above; prefer emoji, #tags, or [[links]] so short words don't match normal text",
  "settings.tasks_whose_block_carries_a": "Tasks whose block carries [#A], and the progress bar under mainline blocks in the editor",
  "settings.tasks_whose_block_carries_a_1": "Tasks whose block carries [#A] (short form: todo a) are the day's mainline, listed at the top of the panel in note order, scheduled after DOING and before other to-dos, and given their own color on the spiral (red by default; change it under 🎨 Colors above). When no timer is running, the status bar shows the next mainline task. After the day cutoff, the previous day's completion rate is written into that note's properties mainline / mainline-rate",
  "settings.tasks_with_an_important_marker": "Tasks with an important marker; also used for won't-fit and overtime warnings",
  "settings.template_content": "Template content",
  "settings.template_file_path": "Template file path",
  "settings.template_used_when_auto_creating": "Template used when auto-creating today's note; supports {{title}}, {{date}}, {{date:YYYY-MM-DD}}, {{time}}, and {{ai}}",
  "settings.test": "Test",
  "settings.the_authorization_is_kept_in": "The authorization is kept in the system keychain. To switch accounts or stop using it, click Disconnect",
  "settings.the_one_you_mainly_work": "The one you mainly work with. It's always on",
  "settings.the_plugin_keeps_its_own": "The plugin keeps its own timing records for 45 days; for earlier days, actual time comes from the ⏱ line under each task in the daily note",
  "settings.the_primary_agent_is_tracked": "The primary agent is tracked in full: all of its session history is read. The others that are on are tracked only for sessions active today: today's time and tokens as usual, older sessions are not read. Turned-off agents are no longer read; their history already summed up is kept but hidden, and comes back when turned on again.",
  "settings.these_apps_stay_running_in": "These apps stay running in the background and count as gaming only when in front, e.g. the Steam client",
  "settings.this_folder_doesn_t_exist": " (this folder doesn't exist on this computer yet)",
  "settings.timing_review": "Timing & review",
  "settings.today_follows_the_daily_note": `"Today" follows the daily note cutoff under Schedule & daily notes: switch to it if it's open, otherwise open it in a new tab, creating it if needed`,
  "settings.today_only": " (today only)",
  "settings.today_s_review_in_the": `"📋 Today's review" in the list: estimate and actual for every task of the day, side by side. Only tasks that are done and have actual time recorded count toward the difference`,
  "settings.top_level_budget_only": "Schedule top-level manual tasks only",
  "settings.top_level_budget_only_desc": "When on, only top-level manual tasks enter spiral capacity; indented subtasks act as checklist/context logs (except recorded actuals, DOING, [#A], and 🤖 AI items)",
  "settings.top_of_note_below_frontmatter": "Top of note (below frontmatter)",
  "settings.track_gaming_time": "Track gaming time",
  "settings.track_non_steam_games": "Track non-Steam games",
  "settings.track_non_steam_games_desc": "Optional (off by default): for Minecraft or standalone launchers; polls local processes when enabled (every 3 min idle, every 1 min while playing)",
  "settings.ui_sounds": "UI sounds",
  "settings.under_a_heading": "Under a heading",
  "settings.update_available_banner_tpl": "New version v{v0} available",
  "settings.version_and_support": "Version & support",
  "settings.version_license_tpl": "Version {v0} · AGPL-3.0-or-later",
  "settings.view_roadmap": "View Roadmap",
  "settings.used_for_tasks_without_a": "Used for tasks without a duration",
  "settings.vault_root": "vault root",
  "settings.vault_template_file": "Vault template file",
  "settings.waiting_for_authorization_in_the": "Waiting for authorization in the browser…",
  "settings.what_to_do_when_today": "What to do when today's daily note is missing; Manual waits until you create it",
  "settings.when_a_task_you_did": 'When a manual task moves to DONE, PAUSED, SUSPENDED, FAILED, or CANCELLED, write a line under it such as "⏱ 14:05–14:40, 15:10–15:32 · total 57m" (skipped if a DONE line already has the same single range). Returning to TODO/WAITING accumulates quietly without cluttering the note, so actual time lives permanently in Markdown',
  "settings.when_events_split_a_task": "When events split a task, each piece is at least this long. A task too short to split is placed whole; if it doesn't fit, it moves to the next gap and smaller tasks after it move up. 0 = split and fill as before",
  "settings.when_on_open_to_dos": "When on, open to-dos written below a fixed journal event won't be scheduled before that event ends (off by default, safe when events and to-dos live in separate sections)",
  "settings.when_one_more_starts_the": "When one more starts, the earliest started becomes PAUSED and you get a system notification. Work handed to agents doesn't count: tasks logged by Agent Deck, with a 🔗 under them, or auto-matched to a session, together with their whole block. 0 = no limit",
  "settings.where_agent_deck_inserts_its": "Where Agent Deck inserts its AI block on first write or organize (shared with Agent Deck)",
  "settings.which_note_the_gantt_chart": "Which note the Gantt chart draws (vault path). Each list item with 🛫 start, ⏳ scheduled or 📅 due dates becomes a bar (the Tasks plugin's syntax); one with a single date becomes a dot on that day. The nearest heading above, or a top-level list item without dates, is a group; finished ones (DONE, [x], ✅ date) are drawn faded",
  "settings.workbuddy_desktop": "WorkBuddy desktop",
  "settings.write_actual_time_into_the": "Write actual time into the note",
  "spiral.about_by_tag_link_history_tpl": "About {v0} by tag/link history ({v1} item(s) calibrated)",
  "spiral.about_going_by_your_history_tpl": "About {v0} going by your history: over the last {v1} days, {v2} finished tasks took {v3}× their estimates",
  "spiral.about_right": "about right",
  "spiral.active_events_only_hide_done": "Active & events only (hide done)",
  "spiral.actual_edit_tpl": "☀️ Actual {v0}–{v1} (edit…)",
  "spiral.actual_of_this_day_drag_tpl": "Actual {v0} of this day {v1}{v2}\nDrag to adjust, double-click to restore the default",
  "spiral.actual_tpl": "Actual {v0}",
  "spiral.advance_progress_done": "⏩ Advance progress → DONE",
  "spiral.advance_progress_tpl": "⏩ Advance progress ({v0}% → {v1}%)",
  "spiral.agent_sessions_during_tpl": 'Agent sessions during "{v0}"',
  "spiral.agent_sessions_for_this_day_tpl": 'Agent sessions for "{v0}" this day',
  "spiral.agents": "🤖 Agents",
  "spiral.agents_during_this_task_click_tpl": "Agents during this task:\n{v0}\nClick for details or to continue that session",
  "spiral.agents_hours_output_prompts_tpl": "{v0}  agents {v1} · hours {v2} · output {v3} · {v4} prompts",
  "spiral.all_done": " · all done ✓",
  "spiral.all_labels_including_done": "All labels (including done)",
  "spiral.auto_all_on_wide_active": "Auto (all on wide / active on narrow)",
  "spiral.backfill_done_task": "✓ Log completed task…",
  "spiral.backfill_fixed_event": "📅 Log fixed event / break…",
  "spiral.budget_avail_tpl": "Available {v0} / {v1}",
  "spiral.budget_events_tpl": "Events {v0} / {v1}",
  "spiral.by_tag_link": "By tag / link:",
  "spiral.calendar_tpl": "Calendar: {v0}{v1}",
  "spiral.cancel_this_reservation_won_t": "Cancel this reservation (won't be logged as completed)",
  "spiral.cards_reviewed_this_day_tpl": "🃏 {v0} cards reviewed this day",
  "spiral.clear_progress_marker": "⏪ Clear progress marker",
  "spiral.click_done_suspended_original_right": "Click: DONE → SUSPENDED → original\nRight-click row: more states",
  "spiral.click_restore_original_state_right": "Click: restore original state\nRight-click row: more states",
  "spiral.click_suspended_click_again_to": "Click: SUSPENDED (click again to restore)\nRight-click row: more states",
  "spiral.click_to_jump_to_the": "Click to jump to the next mainline task",
  "spiral.click_to_switch_preset_or": " · click to switch preset or set today's start/end",
  "spiral.collapse_spiral_chart_keeps_capacity": "Collapse spiral chart (keeps capacity & lists)",
  "spiral.compared": "Compared",
  "spiral.compared_estimated_actual_off_by_tpl": "Compared {v0}: estimated {v1} · actual {v2} · off by {v3}",
  "spiral.completed_pomodoro": "🍅 Completed pomodoro",
  "spiral.completed_today_total_tpl": "{v0} completed today ({v1} total)",
  "spiral.controlled_by_parent_tpl": 'Controlled by parent "{v0}"\n',
  "spiral.controlled_by_tpl": 'Controlled by "{v0}"',
  "spiral.custom": "Custom",
  "spiral.custom_minutes": "Custom minutes",
  "spiral.custom_schedule": "Custom schedule",
  "spiral.custom_schedule_presets": "⚙️ Custom schedule / presets…",
  "spiral.custom_tpl": "⚙️ Custom ({v0})…",
  "spiral.daily_session_output_fresh_input_tpl": "Daily session: output {v0}, fresh input {v1}, cache reads {v2}",
  "spiral.ddd_mmm_d": "ddd, MMM D",
  "spiral.default_paren": " (default)",
  "spiral.details": "Details",
  "spiral.doesn_t_exist_yet_tpl": "{v0} doesn't exist yet",
  "spiral.doing": "Doing",
  "spiral.done_tpl": "Done {v0}",
  "spiral.edit_actual_time": "⏱ Edit actual time…",
  "spiral.empty_block_header_tpl": "{v0} · {v1} ({v2})",
  "spiral.end": "end",
  "spiral.error": "Error",
  "spiral.est_actual_tpl": "Est. {v0} · actual {v1} · {v2}",
  "spiral.est_tpl": "Est. {v0}",
  "spiral.estimate_vs_actual_last_days_tpl": "{v0} 📏 Estimate vs actual · last {v1} days",
  "spiral.estimated_actual_tpl": "{v0} · estimated {v1}, actual {v2}",
  "spiral.event_time_is_slipping_away": "🔥 Event time is slipping away",
  "spiral.events_event_time_not_yet_tpl": "Events {v0} / {v1}: event time not yet past / event time for the whole day (overlaps count once)",
  "spiral.expand_spiral_chart": "Expand spiral chart",
  "spiral.extra_block_s_don_t_tpl": "⚠ {v0} extra block(s) don't count as mainline: {v1}",
  "spiral.extra_tpl": " · {v0} extra",
  "spiral.failed": "Failed",
  "spiral.fill_current_slot_pomo_tpl": "🍅 Fill current slot ({v0})",
  "spiral.free": "free ",
  "spiral.free_now": "Free now",
  "spiral.free_slot": "Free slot",
  "spiral.free_spare_schedulable_time_for": "Free: spare ÷ schedulable time for the whole day",
  "spiral.free_tpl": " · {v0}% free",
  "spiral.gaming_tpl": "🎮 Gaming {v0}",
  "spiral.gap": "gap ",
  "spiral.gone_recorded_unrecorded_by_you_tpl": "📝 {v0} gone · {v1} recorded ({v2}%) · {v3} unrecorded: {v4} by you, {v5} only by the machine; unrecorded time is hatched",
  "spiral.handed_to_ai": "Handed to AI",
  "spiral.hide_completed_segments_on_spiral": "Hide completed segments on spiral (keeps journal & review)",
  "spiral.hide_details": "Hide details",
  "spiral.hide_outer_labels": "Hide outer labels",
  "spiral.historical_period_current_live_state": "Historical period · current live state is not shown",
  "spiral.history_for_tpl": "History for {v0}: ~{v1} (×{v2})",
  "spiral.in_steps": "In steps",
  "spiral.in_this_segment_tpl": "{v0} in this segment",
  "spiral.last_7_days": "Last 7 days: ",
  "spiral.last_7_days_used_on_tpl": "Last 7 days: used on {v0} days · agents {v1} · output 🗄 {v2} tok · {v3} a day",
  "spiral.latest_reply_tpl": "Latest reply: {v0}",
  "spiral.left_reserved_tpl": "{v0} left (reserved)",
  "spiral.left_tpl": "{v0} left",
  "spiral.limit_reached": "Limit reached",
  "spiral.live_session_state_tokens_are": "Live session state · tokens are daily session totals",
  "spiral.m_d_ddd": "ddd M/D",
  "spiral.mainline_1_tpl": "🎯 Mainline {v0}/{v1} · {v2}%",
  "spiral.mainline_tasks_whose_block_carries_tpl": "Mainline: tasks whose block carries [#A] (short form: todo a), scheduled in note order after DOING and before other to-dos",
  "spiral.mainline_tpl": " Mainline {v0}/{v1}",
  "spiral.mirrored_from_click_to_open_tpl": "Mirrored from {v0} (click to open source note)",
  "spiral.most_overestimated": "Most overestimated:",
  "spiral.most_underestimated": "Most underestimated:",
  "spiral.msg": ": ",
  "spiral.msg_1": ", ",
  "spiral.msg_tpl": " ({v0}/{v1})",
  "spiral.needs_approval": "Needs approval",
  "spiral.new_fixed_event": "📅 New fixed event / break…",
  "spiral.new_flexible_todo": "📝 New flexible to-do (auto-scheduled)…",
  "spiral.new_scheduled_task": "📌 New scheduled task…",
  "spiral.next": "Next",
  "spiral.no_agent_sessions_in_the": "No agent sessions in the last 7 days",
  "spiral.no_agents_tpl": "{v0}  no agents",
  "spiral.no_estimate": "No estimate",
  "spiral.no_gap_fits_enough_time": "No gap fits: enough time in total, but no single free gap is long enough; this many minutes could not be placed",
  "spiral.no_mainline_yet_mark_the": "No mainline yet: mark the one to three most important things with todo a",
  "spiral.off_by_prefix_tpl": " · off by {v0}",
  "spiral.no_session_details_were_recorded": "No session details were recorded for this segment",
  "spiral.not_recorded": "Not recorded",
  "spiral.not_started": "Not started",
  "spiral.not_timed": "Not timed",
  "spiral.nothing_to_compare_yet_only": "Nothing to compare yet: only tasks that are done and have actual time recorded count",
  "spiral.off_by_actual_estimate_counting": "Off by = actual − estimate, counting only tasks that are done and have actual time recorded, the same set on both sides. Tasks in progress or paused are still listed below but don't affect it. Tasks without an estimate use the default task length",
  "spiral.on": " on",
  "spiral.only_tasks_that_are_done": "Only tasks that are done, have an estimate, and have actual time recorded (DONE start-end, or timing while DOING)",
  "spiral.open_full_day_week_month": "📏 Open full day / week / month review ↗",
  "spiral.open_full_review_day_week": "Open full review (day/week/month)",
  "spiral.open_in_agent_deck": "Open in Agent Deck",
  "spiral.open_in_agent_client": "↗ Open in Agent client",
  "spiral.open_in_calendar": "Open in calendar",
  "spiral.open_in_sidebar": "Open in Nautilus Spiral sidebar",
  "spiral.open_original_dialog": "↗ Open original dialog",
  "spiral.outer_labels_active_events_only": "Outer labels: Active & events only\nClick to cycle · right-click to choose",
  "spiral.outer_labels_active_events_only_1": "Outer labels: Active & events only",
  "spiral.outer_labels_all_including_done": "Outer labels: All (including done)\nClick to cycle · right-click to choose",
  "spiral.outer_labels_all_including_done_1": "Outer labels: All (including done)",
  "spiral.outer_labels_auto": "Outer labels: Auto",
  "spiral.outer_labels_auto_all_on": "Outer labels: Auto (all on wide / active on narrow)\nClick to cycle · right-click to choose",
  "spiral.outer_labels_off": "Outer labels: Off",
  "spiral.outer_labels_off_click_to": "Outer labels: Off\nClick to cycle · right-click to choose",
  "spiral.over": "over ",
  "spiral.over_1": "over",
  "spiral.overlaps_tpl": 'overlaps "{v0}"',
  "spiral.overload_how_far_planned_work": "Overload: how far planned work exceeds the time you can schedule",
  "spiral.parent_tpl": ' · parent "{v0}"',
  "spiral.parked": "💤 Parked",
  "spiral.paused": "Paused",
  "spiral.pin_task": "📌 Pin to top",
  "spiral.pinned_tpl": "📌 Pinned · {v0}",
  "spiral.planned_tpl": "Planned {v0} · ",
  "spiral.play_back_the_whole_day": "Play back the whole day (just redraws; the note is not changed)",
  "spiral.pomodoro_reservation": "🍅 Pomodoro reservation",
  "spiral.pomodoro_reservation_1": "Pomodoro reservation",
  "spiral.queued": "Queued",
  "spiral.quick_tpl": "🍅 Quick {v0}",
  "spiral.quiet": "Quiet",
  "spiral.record_actual_time": "⏱ Record actual time…",
  "spiral.reset_this_day_to_schedule": "↺ Reset this day to schedule default",
  "spiral.review_done_tpl": "{v0} 📋 {v1} review · done {v2}/{v3}{v4}",
  "spiral.review_scope_day": "Day",
  "spiral.review_scope_live": "Today's",
  "spiral.right_click_to_record_actual": "Right-click to record actual time",
  "spiral.rounds_tpl": "{v0} rounds",
  "spiral.running": "Running",
  "spiral.schedulable_time_is_slipping_away": "🔥 Schedulable time is slipping away",
  "spiral.schedulable_time_you_can_still_tpl": "Schedulable {v0} / {v1}: time you can still schedule from now until the end of day / schedulable time for the whole day after events",
  "spiral.session_actions": "Session actions…",
  "spiral.sessions_tpl": "{v0} sessions",
  "spiral.sessions_view_details": "sessions, view details",
  "spiral.set_day_end_at_tpl": "🌙 Set {v0} as end of day",
  "spiral.set_day_start_at_tpl": "☀️ Set {v0} as start of day",
  "spiral.set_this_day_s_start": "☀️ Set this day's start / end…",
  "spiral.short_tpl": "{v0} short",
  "spiral.show_completed_segments_on_spiral": "Show completed segments on spiral",
  "spiral.show_in_journal": "Show in journal",
  "spiral.show_in_journal_1": "Show in journal",
  "spiral.show_in_source_note": "Show in source note",
  "spiral.spare_time_still_free_after": "Spare: time still free after everything planned is placed",
  "spiral.spiral_collapsed_click_to_expand": "▸ Spiral collapsed (click to expand)",
  "spiral.standalone_pomodoro_won_t_edit_tpl": "🍅 Standalone Pomodoro ({v0}, won't edit note)",
  "spiral.standalone_won_t_edit_note_tpl": "🍅 Standalone {v0} (won't edit note)",
  "spiral.start": "start",
  "spiral.start_pomodoro": "Start Pomodoro",
  "spiral.start_pomodoro_reserve_the_next_tpl": "Start Pomodoro: reserve the next {v0}",
  "spiral.start_pomodoro_tpl": "🍅 Start Pomodoro ({v0})",
  "spiral.start_with_estimate_tpl": "🍅 Start with estimate ({v0})",
  "spiral.step_back_progress_tpl": "⏪ Step back progress ({v0}% → {v1}%)",
  "spiral.stop": "Stop",
  "spiral.stop_current_pomodoro": "⏹ Stop current Pomodoro",
  "spiral.stop_playback": "Stop playback",
  "spiral.stop_pomodoro_logs_actual_time": "Stop Pomodoro (logs actual time if >= 1m)",
  "spiral.task_priority": "Priority",
  "spiral.task_priority_tpl": "Priority ([#{v0}])",
  "spiral.task_status": "Task status",
  "spiral.task_status_tpl": "Task status ({v0})",
  "spiral.tasks_estimated_actual_overall_tpl": "{v0} tasks: estimated {v1} · actual {v2} · overall {v3}",
  "spiral.tasks_tpl": "{v0} tasks",
  "spiral.thin_lines_on_the_inner": " (thin lines on the inner rings)",
  "spiral.to_go_tpl": " · {v0} to go",
  "spiral.today_1_tpl": "{v0} today",
  "spiral.today_tpl": " · today {v0}–{v1}",
  "spiral.token_usage_unavailable": "Token usage unavailable",
  "spiral.tokens_today_tpl": "{v0} tokens today",
  "spiral.under": "under",
  "spiral.underestimated_overestimated_close_within_20_tpl": "Underestimated {v0} · overestimated {v1} · close {v2} (within ±20%) · a task typically takes {v3}× its estimate",
  "spiral.unfinished": "Unfinished",
  "spiral.unfinished_summary_tpl": "Unfinished · {v0}",
  "spiral.unpin": "Unpin",
  "spiral.unpin_all": "Clear",
  "spiral.unpin_all_tip": "Unpin all tasks for this day",
  "spiral.unpin_task": "📌 Unpin from top",
  "spiral.untitled_session": "Untitled session",
  "spiral.view_all_sessions_in_agent_tpl": "View all {v0} sessions in Agent Deck ↗",
  "spiral.view_all_sessions_tpl": "View all {v0} sessions",
  "spiral.view_original_conversation": "💬 View original conversation",
  "spiral.waiting_for_reply": "Waiting for reply",
  "spiral.won_t_fit": "Won't fit",
  "spiral.won_t_fit_summary_tpl": "Won't fit · {v0} · {v1}",
  "spiral.worked_on_moved_away": "Worked on · moved away"
};

// src/i18n/index.js
var PACKS = {
  zh: { ...ZH_MESSAGES },
  en: { ...EN_MESSAGES }
};
var currentLocale = "en";
function normalizeLocale(lang) {
  const s = String(lang || "").trim().toLowerCase();
  if (s.startsWith("zh")) return "zh";
  if (PACKS[s]) return s;
  const base = s.split(/[-_]/)[0];
  if (PACKS[base]) return base;
  return "en";
}
function setLocale(lang) {
  currentLocale = normalizeLocale(lang);
  return currentLocale;
}
function getLocale() {
  return currentLocale;
}
function isZh() {
  return currentLocale === "zh";
}
function registerMessages(locale, messages) {
  const code = normalizeLocale(locale) === "zh" ? "zh" : String(locale || "").trim().toLowerCase() || "en";
  PACKS[code] = { ...PACKS[code] || {}, ...messages || {} };
}
function getMessages(locale = currentLocale) {
  return PACKS[normalizeLocale(locale)] || {};
}
function T(zh, en) {
  return isZh() ? zh : en;
}
function t(key, params) {
  const pack = PACKS[currentLocale] || PACKS.en;
  let tpl = pack[key];
  if (tpl == null) tpl = PACKS.en[key];
  if (tpl == null) tpl = PACKS.zh[key];
  if (tpl == null) return String(key);
  if (typeof tpl === "function") return tpl(params || {});
  if (!params) return tpl;
  return String(tpl).replace(/\{([A-Za-z0-9_]+)\}/g, (_, k) => params[k] == null ? "" : String(params[k]));
}

// src/host/init-obsidian-locale.js
function initObsidianLocale(ob = OB) {
  const lang = String(ob?.getLanguage?.() || ob?.moment?.locale?.() || "en");
  return setLocale(lang);
}
initObsidianLocale(OB);

// src/plugin/nautilus-spiral.js
var OB39 = __toESM(require("obsidian"), 1);

// src/core/hooks.js
function createHookRegistry() {
  return {
    extraDefaults: {},
    extraColors: {},
    extraColorDescriptions: {},
    journalLineSkip: [],
    shouldSkipKwLine: null,
    soundSamplePlayer: null,
    soundSamplesLoader: null,
    shouldMuteSound: null,
    extraReviewParser: null,
    buildSpiralReviewTrack: null,
    buildDayReviewNote: null,
    extraReviewBudgetRows: null,
    interactiveNotifyPrompter: null,
    discordFallbackSender: null,
    autoPauseInterceptor: null,
    commandNameFormatter: null,
    journalSeedProvider: null,
    renderLocalReminderOptions: null,
    renderLocalDiscordOption: null,
    getExtraActions: null
  };
}
var activeHooks = createHookRegistry();
function getHooks() {
  return activeHooks;
}

// src/core/constants.js
var VIEW_TYPE = "nautilus-spiral";
var REVIEW_VIEW_TYPE = "nautilus-spiral-review";
var MAIN_MAX = Infinity;
var AUTO_MARK = "🤖 ";
var GAME_MARK = "🎮 ";
var AI_IDLE = 5;
var DSH_TOUCH = /* @__PURE__ */ new Set(["user/message", "assistant/message", "tool/call", "tool/result", "turn/started", "turn/completed"]);
var AI_FRESH_DAYS = 14;
var AI_STORE_V = 5;
var GAME_LOG_V = 2;
var AI_AGENTS = {
  claude: "Claude",
  codex: "Codex",
  workbuddy: "WorkBuddy",
  dsh: "DeepSeek Harness",
  antigravity: "Antigravity"
};
var AI_AGENT_COLORS = {
  claude: "#d97757",
  codex: "#525663",
  workbuddy: "#17a57f",
  dsh: "#4d6bfe",
  antigravity: "#1f9fb8"
};
var SPIRAL_DEFAULT_JOURNAL_POLICY = {
  configured: false,
  mode: "auto",
  templateSource: "obsidian",
  templatePath: "",
  templateText: "",
  aiPlacement: "bottom",
  aiAnchorHeading: "",
  updatedAt: 0
};
var SPIRAL_AI_ANCHOR_COMMENT = "<!-- agent-deck:ai-anchor -->";
function normalizeSpiralJournalPolicy(raw, { legacyAutoCreate = true } = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const mode = src.mode === "auto" || src.mode === "manual" ? src.mode : legacyAutoCreate === false ? "manual" : "auto";
  const templateSource = ["obsidian", "file", "custom", "none"].includes(src.templateSource) ? src.templateSource : "obsidian";
  const aiPlacement = ["bottom", "top", "after-heading", "placeholder"].includes(src.aiPlacement) ? src.aiPlacement : "bottom";
  return {
    configured: src.configured === true,
    mode,
    templateSource,
    templatePath: String(src.templatePath || "").trim(),
    templateText: String(src.templateText ?? ""),
    aiPlacement,
    aiAnchorHeading: String(src.aiAnchorHeading || "").trim(),
    updatedAt: Number.isFinite(Number(src.updatedAt)) ? Number(src.updatedAt) : 0
  };
}
function isSameJournalPolicy(a, b) {
  return Boolean(a && b) && a.configured === b.configured && a.mode === b.mode && a.templateSource === b.templateSource && a.templatePath === b.templatePath && a.templateText === b.templateText && a.aiPlacement === b.aiPlacement && a.aiAnchorHeading === b.aiAnchorHeading && a.updatedAt === b.updatedAt;
}
function createDefaults() {
  return {
    dayStart: 7,
    dayEnd: 24,
    dayCutoff: 0,
    defaultDur: 15,
    journalAuto: true,
    folder: t("config.journal"),
    format: "YYYY-MM-DD",
    priorityMarkers: "⭐, ‼️",
    doneTimes: {},
    autoOpened: false,
    showAi: true,
    aiAgents: { claude: true, codex: true, workbuddy: false, dsh: false, antigravity: false },
    dshApiPort: 0,
    aiPrimary: "claude",
    googleCal: false,
    googleClientId: "",
    showUnrecorded: true,
    showDayReview: true,
    dayReviewFolded: true,
    reviewFolded: false,
    statusBar: true,
    pomoMinutes: 45,
    forgottenMinutes: 120,
    clockToNote: true,
    showMain: true,
    mainNudge: "15:00, 20:00",
    mainLog: {},
    mainClosed: "",
    mainNudged: {},
    widgets: false,
    widgetPlan: t("config.plan_md"),
    uiSound: true,
    workLog: {},
    dayBounds: {},
    trackGames: false,
    trackNonSteamGames: false,
    gameProcs: "",
    gameFrontApps: "",
    gameAutoLog: true,
    gameAutoLogMinMinutes: 5,
    steamDir: "",
    openTodayOnStartup: true,
    journalPolicy: { ...SPIRAL_DEFAULT_JOURNAL_POLICY },
    revealOnStartup: true,
    minChunk: 25,
    calendar: false,
    calendarSkip: "",
    doingLimit: 3,
    staleHours: 3,
    doingTouch: {},
    parallelDoing: true,
    showReview: true,
    reviewDays: 30,
    notifySound: "Pop",
    colors: {},
    pomodoro: { preset: "25", customMinutes: 45, active: null },
    pomodoroHistory: {},
    pomodoroInterrupted: {},
    pinnedTasks: {},
    reviewReasons: {},
    reviewDefaultMode: "week",
    reviewShowTrend: true,
    reviewShowRhythm: true,
    reviewShowAiSynergy: true,
    reviewCustomReasons: "",
    reviewAiPrompt: "",
    hideDoneOnSpiral: false,
    spiralCollapsed: false,
    showSpiralLabels: "auto",
    progressStep: 25,
    respectEventOrder: false,
    splitTasks: true,
    topLevelBudgetOnly: false,
    showPomodoro: true,
    requireMainGoal: true,
    customSchedulePresets: [],
    welcomeGuideVersion: "",
    updateCheck: true,
    updateCheckLastAt: 0,
    updateSkippedVersion: "",
    ...getHooks().extraDefaults || {}
  };
}
var DEFAULTS = createDefaults();
var REMOVED_SETTINGS = [
  "autoLog",
  "agentKw",
  "autoLogArchiveDone",
  "resultBack",
  "lineProgress",
  "agentAlert",
  "focus",
  "focusMinutes",
  "focusCategories",
  "focusMode",
  "focusAutoComplete",
  "focusAsk",
  "focusSession",
  "breakState",
  "breakWords",
  "spiralLabelMaxCols",
  "autoLogCli",
  "autoLogCodexModel",
  "autoLogEvery",
  "autoLogIdle",
  "autoLogModel",
  "autoLogNotify",
  "autoLogSince",
  "autoLogState",
  "breakApps",
  "breakMinAway",
  "claudePath",
  "codexPath",
  "dirLog",
  "focusDirs",
  "focusKey",
  "lastDir",
  "lastDirMinutes",
  "lastSnapshot",
  "progBind",
  "resultMax",
  "weeklyDirs",
  "weeklySent",
  "autoCreateJournal"
];
function getSchedulePresets() {
  return [
    { id: "regular", name: t("config.regular"), desc: t("config.07_00_24_00_00"), dayStart: 7, dayEnd: 24, dayCutoff: 0 },
    { id: "late", name: t("config.late_night"), desc: t("config.08_00_1_04_00"), dayStart: 8, dayEnd: 28, dayCutoff: 4 },
    { id: "nightowl", name: t("config.night_owl"), desc: t("config.08_00_1_08_00"), dayStart: 8, dayEnd: 32, dayCutoff: 8 }
  ];
}
var SCHEDULE_PRESETS = getSchedulePresets();
function getExperiencePresets() {
  return [
    {
      id: "lightweight",
      name: t("settings.exp_lightweight"),
      desc: t("settings.exp_lightweight_desc"),
      values: {
        clockToNote: false,
        showPomodoro: false,
        showUnrecorded: false,
        showDayReview: false,
        showReview: false,
        requireMainGoal: false,
        doingLimit: 0,
        staleHours: 0
      }
    },
    {
      id: "full",
      name: t("settings.exp_full"),
      desc: t("settings.exp_full_desc"),
      values: {
        clockToNote: true,
        showPomodoro: true,
        showUnrecorded: true,
        showDayReview: true,
        showReview: true,
        requireMainGoal: true,
        doingLimit: 3,
        staleHours: 3
      }
    }
  ];
}
var EXPERIENCE_PRESETS = getExperiencePresets();
function matchExperiencePreset(cfg, presets = EXPERIENCE_PRESETS) {
  if (!cfg || typeof cfg !== "object") return null;
  for (const preset of presets) {
    const vals = preset?.values || {};
    const ok = Object.entries(vals).every(([k, expected]) => {
      if (typeof expected === "boolean") {
        const cur2 = k in cfg ? cfg[k] !== false : DEFAULTS[k] !== false;
        return cur2 === expected;
      }
      const cur = Number(cfg[k] ?? DEFAULTS[k]);
      return cur === expected;
    });
    if (ok) return preset;
  }
  return null;
}
function getColors() {
  return {
    main: [t("config.mainline"), "#cf4d4a"],
    event: [t("config.fixed_events"), "#d9a441"],
    task: [t("config.to_dos"), "#5c86b4"],
    prio: [t("config.important_over"), "#c8635f"],
    ...getHooks().extraColors || {},
    game: [t("config.gaming"), "#9c6496"]
  };
}
var COLORS = getColors();
function getReviewReasons() {
  return [
    { id: "scope", label: t("review.scope_grew") },
    { id: "bug", label: t("review.hit_a_bug") },
    { id: "waiting", label: t("review.waiting_on_reply") },
    { id: "interrupt", label: t("review.interrupted") },
    { id: "loose", label: t("review.over_buffered") },
    { id: "ai-rework", label: t("review.ai_rework") }
  ];
}
var REVIEW_REASONS = getReviewReasons();
var REVIEW_REASON_MAP = Object.fromEntries(REVIEW_REASONS.map((r) => [r.id, r.label]));
var KW_ALT = "[Tt][Oo][Dd][Oo]|DOING|LATER|NOW|PAUSED|TOREVIEW|HITLIMIT|NEEDOK|QUEUED|ERRORED|DELEGATED|WAITING|WAIT|SUSPENDED|IN-PROGRESS|DONE|CANCELED|CANCELLED|FAILED|YES|NO|MAYBE";
var AGENT_KW_RE = /^(TOREVIEW|HITLIMIT|NEEDOK|QUEUED|ERRORED|DELEGATED)$/;
var KW_STATUS = {
  TODO: "todo",
  LATER: "todo",
  DOING: "doing",
  NOW: "doing",
  "IN-PROGRESS": "doing",
  DONE: "done",
  YES: "done",
  PAUSED: "paused",
  WAITING: "waiting",
  WAIT: "waiting",
  MAYBE: "waiting",
  SUSPENDED: "suspended",
  TOREVIEW: "toreview",
  NEEDOK: "needok",
  ERRORED: "errored",
  HITLIMIT: "hitlimit",
  QUEUED: "queued",
  DELEGATED: "delegated"
};
var DECK_STATE_STATUS = {
  run: "doing",
  wait: "toreview",
  "needs-approval": "needok",
  error: "errored",
  limit: "hitlimit",
  queued: "queued"
};
var KW_SOUND = {
  TODO: "TODO",
  LATER: "TODO",
  DOING: "DOING",
  NOW: "DOING",
  "IN-PROGRESS": "DOING",
  DONE: "DONE",
  PAUSED: "PAUSED",
  TOREVIEW: "WAITING",
  NEEDOK: "WAITING",
  ERRORED: "FAILED",
  HITLIMIT: "SUSPENDED",
  QUEUED: "SUSPENDED",
  DELEGATED: "DELEGATED",
  WAITING: "WAITING",
  WAIT: "WAITING",
  SUSPENDED: "SUSPENDED",
  CANCELED: "CANCELLED",
  CANCELLED: "CANCELLED",
  FAILED: "FAILED",
  YES: "DONE",
  NO: "CANCELLED",
  MAYBE: "WAITING"
};
var KW_RANK = ["DONE", "FAILED", "CANCELLED", "DELEGATED", "DOING", "SUSPENDED", "WAITING", "PAUSED", "TODO", "CLEAR"];
function getUpNextMenuGroups() {
  return [[
    ["TODO", t("ai.todo_to_do")],
    ["DOING", t("ai.doing_doing")],
    ["DONE", t("ai.done_done")],
    ["PAUSED", t("ai.paused_paused")],
    ["WAITING", t("ai.waiting_waiting")],
    ["SUSPENDED", t("ai.suspended_suspended")],
    ["CANCELLED", t("ai.cancelled_cancelled")]
  ]];
}
var UP_NEXT_MENU_GROUPS = getUpNextMenuGroups();
function getUpNextPriorityItems() {
  return [
    ["A", t("ai.a_high_mainline")],
    ["B", t("ai.b_medium")],
    ["C", t("ai.c_low")],
    ["", t("ai.clear_priority")]
  ];
}
var UP_NEXT_PRIORITY_ITEMS = getUpNextPriorityItems();
var SOUNDS = {
  TODO: { type: "triangle", notes: [[523, 0.09]] },
  DOING: { type: "sine", notes: [[523, 0.08], [784, 0.13]] },
  DONE: { type: "sine", notes: [[392, 0.09], [523, 0.22]], vol: 0.85, attack: 0.03 },
  PAUSED: { type: "sine", notes: [[587, 0.08], [494, 0.14]], vol: 0.8 },
  WAITING: { type: "sine", notes: [[494, 0.09], [494, 0.12]], vol: 0.8 },
  SUSPENDED: { type: "sine", notes: [[392, 0.1], [294, 0.18]], vol: 0.8 },
  CANCELLED: { type: "square", notes: [[330, 0.08], [247, 0.16]], vol: 0.45 },
  FAILED: { type: "sawtooth", notes: [[196, 0.1], [147, 0.22]], vol: 0.5 },
  CLEAR: { type: "triangle", notes: [[440, 0.06]], vol: 0.6 },
  tick: { type: "triangle", notes: [[880, 0.045]], vol: 0.5 },
  play: { type: "sine", notes: [[392, 0.07], [523, 0.07], [784, 0.16]] },
  stop: { type: "sine", notes: [[784, 0.08], [523, 0.2]] },
  log: { type: "sine", notes: [[523, 0.06], [659, 0.06], [784, 0.14]], vol: 0.8 },
  moved: { type: "triangle", notes: [[440, 0.05], [349, 0.1]], vol: 0.5, attack: 0.02 },
  DELEGATED: { type: "sine", notes: [[392, 0.05], [587, 0.12]], vol: 0.6, attack: 0.02 }
};
var SOUND_VOLUME = 0.1;

// src/core/path-utils.js
var normPath = (p) => String(p || "").replace(/\\/g, "/");
var pathBase = (p) => normPath(p).replace(/\/+$/, "").split("/").pop() || "";
var isAbsPath = (p) => /^(?:\/|[a-zA-Z]:[\\/]|\\\\)/.test(String(p || ""));
var splitList = (s) => (s || "").split(/[,，]/).map((x) => x.trim()).filter(Boolean);
var parseChipTokens = (raw) => String(raw || "").split(/[,，\r\n]+/).map((x) => x.trim()).filter(Boolean);
function mergeChipValues(existing, incoming) {
  const next = [];
  const seen = /* @__PURE__ */ new Set();
  for (const item of existing || []) {
    const t2 = String(item || "").trim();
    if (!t2 || seen.has(t2)) continue;
    seen.add(t2);
    next.push(t2);
  }
  let changed = false;
  for (const item of incoming || []) {
    const t2 = String(item || "").trim();
    if (!t2 || seen.has(t2)) continue;
    seen.add(t2);
    next.push(t2);
    changed = true;
  }
  return { items: next, changed };
}
var formatChipList = (items) => (items || []).map((x) => String(x || "").trim()).filter(Boolean).join(", ");

// src/core/time.js
var pad = (n) => String(n).padStart(2, "0");
function currentClockHHMM(nowDate = /* @__PURE__ */ new Date()) {
  return `${pad(nowDate.getHours())}:${pad(nowDate.getMinutes())}`;
}
var clock = (tMin) => {
  const m = (Math.round(tMin) % 1440 + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
};
var clockDay = (tMin) => tMin >= 1440 ? t("review.1_tpl", { v0: clock(tMin) }) : clock(tMin);
var clockRange = (a, b) => a >= 1440 ? t("review.1_1_tpl", { v0: clock(a), v1: clock(b) }) : b > 1440 ? t("review.1_2_tpl", { v0: clock(a), v1: clock(b) }) : `${clock(a)}–${clock(b)}`;
function dur(m) {
  m = Math.round(m);
  if (m < 0) return `-${dur(-m)}`;
  const h = Math.floor(m / 60), r = m % 60;
  return h ? r ? `${h}h${r}m` : `${h}h` : `${r}m`;
}
var durTag = (m) => m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? m % 60 + "m" : ""}` : `${Math.max(1, Math.round(m))}m`;
var signed = (m) => m > 0 ? `+${dur(m)}` : m < 0 ? `−${dur(-m)}` : "±0";
var elapsedText = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1e3)), h = Math.floor(s / 3600);
  return h ? `${h}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
};
var FMT_TOKEN_RE = /\[[^\]]*\]|YYYY|YY|MM|M|DD|D/g;
function fmtDate(d, fmt) {
  if (d && !(d instanceof Date) && typeof d.format === "function") return d.format(fmt);
  const dt = d instanceof Date ? d : new Date(d);
  const map = {
    YYYY: dt.getFullYear(),
    YY: pad(dt.getFullYear() % 100),
    MM: pad(dt.getMonth() + 1),
    M: dt.getMonth() + 1,
    DD: pad(dt.getDate()),
    D: dt.getDate()
  };
  return String(fmt || "YYYY-MM-DD").replace(FMT_TOKEN_RE, (tk) => tk[0] === "[" ? tk.slice(1, -1) : map[tk]);
}
function addDaysYmd(ymd, deltaDays) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ""));
  if (!m) return String(ymd || "");
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + deltaDays));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
function isoWeekFromDayStr(raw, cfgFormat = "YYYY_MM_DD") {
  const s = String(raw || "").trim();
  let m = /^(\d{4})[-_/.](\d{1,2})[-_/.](\d{1,2})$/.exec(s);
  if (!m) {
    const clean = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (clean) m = clean;
  }
  if (!m && cfgFormat) {
    const dig = s.match(/\d+/g);
    if (dig && dig.length >= 3 && dig[0].length === 4) {
      m = [s, dig[0], dig[1], dig[2]];
    }
  }
  if (!m) return "—";
  const y = +m[1], mo = +m[2], d = +m[3];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return "—";
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((dt.getTime() - yearStart.getTime()) / 864e5 + 1) / 7);
  return `${dt.getUTCFullYear()}-W${pad(weekNo)}`;
}
function parseHourClock(v) {
  const s = String(v ?? "").trim().replace(/：/g, ":");
  let m, h = null;
  if (m = /^(\d{1,2}):(\d{1,2})$/.exec(s)) {
    if (+m[2] < 60) h = +m[1] + +m[2] / 60;
  } else if (/^\d{1,2}(\.\d+)?$/.test(s)) h = +s;
  return h != null && h >= 0 && h < 24 ? Math.round(h * 60) / 60 : null;
}
var fmtHourClock = (h) => clock(Math.round((+h || 0) * 60));
function parseScheduleHour(v, { min = 0, max = 36 } = {}) {
  let s = String(v ?? "").trim().replace(/：/g, ":");
  if (!s) return null;
  let explicitNext = false;
  const nm = /^(?:次日|第二天|明日|\+1)\s*(.+)$/.exec(s);
  if (nm) {
    explicitNext = true;
    s = nm[1].trim();
  }
  let m, h = null;
  if (m = /^(\d{1,2}):(\d{1,2})$/.exec(s)) {
    if (+m[2] < 60) h = +m[1] + +m[2] / 60;
  } else if (/^\d{1,2}(?:\.\d+)?$/.test(s)) {
    h = +s;
  }
  if (h == null || !Number.isFinite(h)) return null;
  if (explicitNext && h < 24 && max > 24) h += 24;
  h = Math.round(h * 60) / 60;
  return h >= min && h <= max ? h : null;
}
function fmtScheduleHour(h) {
  const m = Math.round((+h || 0) * 60);
  if (m === 1440) return "24:00";
  return m > 1440 ? t("config.1_tpl", { v0: clock(m) }) : clock(m);
}
function formatScheduleDesc(p) {
  return `${fmtScheduleHour(p.dayStart)}–${fmtScheduleHour(p.dayEnd)} · ${t("config.cutoff_tpl", { v0: fmtHourClock(p.dayCutoff ?? 0) })}`;
}
function sanitizeCustomPresets(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(SCHEDULE_PRESETS.map((p) => p.id));
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== "object") continue;
    const name = String(raw.name || "").trim();
    const dayStart = Number(raw.dayStart), dayEnd = Number(raw.dayEnd), dayCutoff = Number(raw.dayCutoff ?? 0);
    if (!name || !Number.isFinite(dayStart) || !Number.isFinite(dayEnd) || !Number.isFinite(dayCutoff)) continue;
    if (dayStart < 0 || dayStart >= 24 || dayEnd <= dayStart || dayEnd > 36 || dayCutoff < 0 || dayCutoff >= 24) continue;
    let id = String(raw.id || `custom-${i + 1}`).trim() || `custom-${i + 1}`;
    while (seen.has(id)) id = `${id}-${out.length + 1}`;
    seen.add(id);
    out.push({ id, name, dayStart, dayEnd, dayCutoff, custom: true, desc: formatScheduleDesc({ dayStart, dayEnd, dayCutoff }) });
  }
  return out;
}
var allSchedulePresets = (cfg) => [...SCHEDULE_PRESETS, ...sanitizeCustomPresets(cfg?.customSchedulePresets)];
function matchSchedulePreset(cfg) {
  const ds = Number(cfg?.dayStart), de = Number(cfg?.dayEnd), cut = Number(cfg?.dayCutoff ?? 4);
  const eq = (a, b) => Math.abs(a - b) < 1e-6;
  return allSchedulePresets(cfg).find((p) => eq(p.dayStart, ds) && eq(p.dayEnd, de) && eq(p.dayCutoff, cut)) || null;
}
function resolveDayBounds(cfg = {}, dayKey = "") {
  const bounds = cfg?.dayBounds && dayKey && cfg.dayBounds[dayKey] || {};
  const start = bounds.start ?? (cfg?.dayStart ?? 7) * 60;
  const end = bounds.end ?? (cfg?.dayEnd ?? 24) * 60;
  return { bounds, start, end };
}
function computeSpiralBounds(cfg, bounds = {}, spans = []) {
  const S0 = Math.max(0, Math.round((Number(cfg?.dayStart) || 0) * 60));
  const E0 = Math.min(36 * 60, Math.max(S0 + 60, Math.round((Number(cfg?.dayEnd) || 28) * 60)));
  const S1 = bounds && Number.isFinite(bounds.start) ? bounds.start : S0;
  const E1 = bounds && Number.isFinite(bounds.end) ? bounds.end : E0;
  let S = S0, E = E0;
  const expand = (a, b) => {
    if (!Number.isFinite(a) || !Number.isFinite(b) || b < a || a < 0 || b > 36 * 60) return;
    if (a < S) S = Math.floor(a / 60) * 60;
    if (b > E) E = Math.ceil(b / 60) * 60;
  };
  expand(S1, E1);
  for (const sp of spans || []) if (Array.isArray(sp) && sp.length >= 2) expand(sp[0], sp[1]);
  S = Math.max(0, Math.min(S, S1));
  E = Math.min(36 * 60, Math.max(S + 60, E, E1));
  return { S, E, S1, E1, S0, E0, expanded: S < S0 || E > E0 };
}
function scheduleConflictHint(cfg) {
  const ds = Number(cfg?.dayStart), de = Number(cfg?.dayEnd), cut = Number(cfg?.dayCutoff ?? 0);
  if (!Number.isFinite(ds) || !Number.isFinite(de) || de <= ds) {
    return t("config.day_end_must_be_later");
  }
  if (cut > 0 && de < 24 + cut) {
    const endClk = clock(de * 60), cutClk = fmtHourClock(cut);
    return t("config.cutoff_is_after_midnight_times_tpl", {
      v0: cutClk,
      v1: endClk,
      v2: endClk,
      v3: cutClk,
      v4: Math.ceil(24 + cut)
    });
  }
  return "";
}
var CN_PERIOD = String.raw`(?:(凌晨|早上|早晨|清晨|上午|中午|下午|傍晚|晚上|夜里)\s*)?`;
var CN_NEXT = String.raw`(?:(次日|第二天|明日)\s*)?`;
var TIME = String.raw`(\d{1,2})(?:[:：](\d{2})|点(?:(半)|(\d{1,2})分?)?)`;
var RANGE_RE = new RegExp(String.raw`${CN_PERIOD}(?<![\d:：])${TIME}\s*(?:-|–|—|~|～|到|至)\s*${CN_NEXT}(?:${CN_PERIOD}${TIME}|${CN_PERIOD}(\d{1,2})(?![\d:：点]))`);
var SINGLE_RE = new RegExp(String.raw`${CN_PERIOD}(?<![\d:：])${TIME}(?![\d])`);
var CN_POINT_NOUN_RE = /^(?:心得|反馈|建议|意见|想法|思考|问题|总结|要求|注意|结论|理由|原因|改进|说明|优化|收获|体会|启发|感悟|经验|教训|要点|重点|难点|痛点|亮点|区别|变化|内容|思路|方法|技巧|原则|标准|目标|事项|补充)/;
var CN_NUM = { 一: 1, 两: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
function tokenMinutes(h, mm, half, cnMin) {
  const m = mm !== void 0 ? +mm : half ? 30 : cnMin !== void 0 ? +cnMin : 0;
  return +h * 60 + m;
}
function validToken(h, mm, half, cnMin) {
  const hh = +h, m = mm !== void 0 ? +mm : half ? 30 : cnMin !== void 0 ? +cnMin : 0;
  return hh >= 0 && hh <= 24 && m >= 0 && m < 60 && (hh < 24 || m === 0);
}
function applyCnPeriod(h, p) {
  if (!p) return h;
  if (p === "下午" || p === "傍晚") return h >= 1 && h <= 11 ? h + 12 : h;
  if (p === "晚上" || p === "夜里") return h >= 1 && h <= 11 ? h + 12 : h === 12 ? 0 : h;
  if (p === "中午") return h >= 1 && h <= 6 ? h + 12 : h;
  if (p === "凌晨" && h === 12) return 0;
  return h;
}
function parseSingleMatch(m) {
  if (!m || !validToken(m[2], m[3], m[4], m[5])) return null;
  if (!m[1] && m[3] === void 0 && !m[4] && m[5] === void 0) {
    if (m.index > 0 && m.input[m.index - 1] === "第") return null;
    if (CN_POINT_NOUN_RE.test(m.input.slice(m.index + m[0].length))) return null;
  }
  const h = applyCnPeriod(+m[2], m[1]);
  const min = m[3] !== void 0 ? +m[3] : m[4] ? 30 : m[5] !== void 0 ? +m[5] : 0;
  if (h > 24 || h === 24 && min > 0) return null;
  return h * 60 + min;
}
function parseRangeMatch(m) {
  if (!m || !validToken(m[2], m[3], m[4], m[5])) return null;
  if (!m[1] && m.index > 0 && m.input[m.index - 1] === "第") return null;
  const hasEndTime = m[8] !== void 0;
  if (hasEndTime) {
    if (!validToken(m[8], m[9], m[10], m[11])) return null;
  } else if (!(+m[13] >= 0 && +m[13] <= 24)) {
    return null;
  }
  const explicitNext = Boolean(m[6]);
  const p1 = m[1], p2 = hasEndTime ? m[7] : m[12];
  if (!p1 && !p2 && !explicitNext && m[3] === void 0 && !m[4] && m[5] === void 0 && (!hasEndTime || m[9] === void 0 && !m[10] && m[11] === void 0) && CN_POINT_NOUN_RE.test(m.input.slice(m.index + m[0].length))) return null;
  const rawH1 = +m[2], rawH2 = hasEndTime ? +m[8] : +m[13];
  const min1 = m[3] !== void 0 ? +m[3] : m[4] ? 30 : m[5] !== void 0 ? +m[5] : 0;
  const min2 = hasEndTime ? m[9] !== void 0 ? +m[9] : m[10] ? 30 : m[11] !== void 0 ? +m[11] : 0 : 0;
  const h1 = applyCnPeriod(rawH1, p1);
  let h2;
  if (p2) {
    h2 = applyCnPeriod(rawH2, p2);
  } else if (p1 && !explicitNext && rawH2 >= 1 && rawH2 <= 12) {
    const m1 = rawH1 * 60 + min1, m2 = rawH2 * 60 + min2;
    if (p1 === "下午" || p1 === "傍晚") h2 = rawH2 < 12 && (rawH1 === 12 || m1 <= m2) ? rawH2 + 12 : rawH2;
    else if (p1 === "晚上" || p1 === "夜里") h2 = rawH2 < 12 && m1 <= m2 ? rawH2 + 12 : rawH2 === 12 && (rawH1 === 12 || rawH1 >= 6 && rawH1 < 12) ? 0 : rawH2;
    else if (p1 === "中午") h2 = rawH2 <= 6 && (rawH1 >= 11 || m1 <= m2) ? rawH2 + 12 : rawH2;
    else h2 = rawH2;
  } else {
    h2 = rawH2;
  }
  if (h1 > 24 || h1 === 24 && min1 > 0 || h2 > 24 || h2 === 24 && min2 > 0) return null;
  const start = h1 * 60 + min1, end = h2 * 60 + min2;
  if (start === end && !explicitNext) return null;
  return { start, end, explicitNext };
}
var journalDayCutoff = (cfg) => cfg.dayCutoff ?? Math.max(0, cfg.dayEnd - 24);
function normalize(tMin, cfg) {
  const cutoff = Math.min(journalDayCutoff(cfg), cfg.dayStart) * 60;
  if (tMin < cutoff) return tMin + 1440;
  if (tMin < cfg.dayStart * 60 && tMin + 1440 <= cfg.dayEnd * 60) return tMin + 1440;
  return tMin;
}
function parseDuration(text) {
  let m;
  if (m = /(\d+(?:\.\d+)?)\s*(?:h|小时)\s*(\d+)\s*(?:m|min|分钟)(?![a-zA-Z])/.exec(text)) return Math.round(+m[1] * 60 + +m[2]);
  if (m = /(\d+(?:\.\d+)?)\s*(?:[~～\-–到至]\s*(\d+(?:\.\d+)?)\s*)?(hrs|hr|h|个小时|小时|mins|min|m|分钟)(?![a-zA-Z])/.exec(text)) {
    const v = m[2] ? +m[2] : +m[1];
    return Math.round(/h|小时/.test(m[3]) ? v * 60 : v);
  }
  if (m = /([一两二三四五六])个?(半)?小时/.exec(text)) return CN_NUM[m[1]] * 60 + (m[2] ? 30 : 0);
  if (/(?<![\d一两二三四五六七八九十]个?)半个?小时(?!候)/.test(text)) return 30;
  return null;
}
var PROG_END = String.raw`(?=$|[\s，,。；;)）])`;
var PROG_PCT_RE = new RegExp(String.raw`(?:^|\s)(\d{1,3})\s*[%％]` + PROG_END);
var PROG_FRAC_RE = new RegExp(String.raw`(?:^|\s)(\d{1,2})\s*\/\s*(\d{1,2})` + PROG_END);
var PROG_CN_RE = /([一二两三四五六七八九十\d]+)分之([一二两三四五六七八九十\d]+)/;
var PROG_HALF_RE = new RegExp(String.raw`(?:^|\s)(?:做了|完成了?)?一半` + PROG_END);
var CN_DIGIT = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
function progMatch(text) {
  let m;
  if ((m = PROG_PCT_RE.exec(text)) && +m[1] <= 100) return { re: PROG_PCT_RE, v: +m[1] / 100 };
  if ((m = PROG_FRAC_RE.exec(text)) && +m[2] > 0 && +m[2] <= 10 && +m[1] <= +m[2]) return { re: PROG_FRAC_RE, v: +m[1] / +m[2] };
  if (m = PROG_CN_RE.exec(text)) {
    const b = CN_DIGIT[m[1]] ?? +m[1], a = CN_DIGIT[m[2]] ?? +m[2];
    if (b > 0 && a <= b) return { re: PROG_CN_RE, v: a / b, cn: true };
  }
  if (PROG_HALF_RE.test(text)) return { re: PROG_HALF_RE, v: 0.5 };
  return null;
}
function parseProgress(text) {
  const h = progMatch(text);
  return h ? h.v : null;
}
var stripProgress = (s) => parseProgress(s) == null ? s : s.replace(PROG_PCT_RE, " ").replace(PROG_FRAC_RE, " ").replace(PROG_CN_RE, "").replace(PROG_HALF_RE, " ");
var CARRY_TAIL_RE = /\s*←\s*\S+\s*$/;
var isCarriedOverLabel = (label) => CARRY_TAIL_RE.test(String(label || ""));
var workKey = (label) => String(label || "").replace(CARRY_TAIL_RE, "").trim();
var stripDuration = (s) => s.replace(/(?:\bfor\s+|做了|用了|花了)?\d+(?:\.\d+)?\s*(?:h|小时)\s*\d+\s*(?:m|min|分钟)(?![a-zA-Z])/g, "").replace(/(?:\bfor\s+|做了|用了|花了)?\d+(?:\.\d+)?\s*(?:[~～\-–到至]\s*\d+(?:\.\d+)?\s*)?(?:hrs|hr|h|个小时|小时|mins|min|m|分钟)(?![a-zA-Z])/g, "").replace(/(?:[一两二三四五六]个?半?|(?<![\d一两二三四五六七八九十]个?)半)个?小时(?!候)/g, "").replace(/\s+/g, " ").trim();
function stripLinkUrls(s) {
  const spans = [];
  const masked = String(s || "").replace(/(`+)([\s\S]*?)\1/g, (m) => `\0${spans.push(m) - 1}\0`);
  return masked.replace(/!?\[\[[^\]|#]+(?:#[^\]|]+)?\|([^\]]*)\]\]/g, "$1").replace(/!?\[\[([^\]#]+)(?:#[^\]]+)?\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/https?:\/\/\S+/gi, " ").replace(/\u0000(\d+)\u0000/g, (_, n) => spans[Number(n)] ?? "");
}
var ENG_RANGE_RE = /(?<![\d:：A-Za-z])(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|—|~|～|\bto\b)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?![\d:：A-Za-z])/i;
function parseEnglishRange(text) {
  const clean = stripLinkUrls(text);
  const m = ENG_RANGE_RE.exec(clean);
  if (!m) return null;
  const hasTo = /\bto\b/i.test(m[0]);
  const a1 = m[3] ? m[3].toLowerCase() : "";
  const a2 = m[6] ? m[6].toLowerCase() : "";
  if (!a1 && !a2 && !(hasTo && (m[2] != null || m[5] != null))) return null;
  const h1 = +m[1], min1 = m[2] != null ? +m[2] : 0;
  const h2 = +m[4], min2 = m[5] != null ? +m[5] : 0;
  if (min1 > 59 || min2 > 59 || h1 > 23 || h2 > 23) return null;
  if (a1 && (h1 < 1 || h1 > 12) || a2 && (h2 < 1 || h2 > 12)) return null;
  const flip = (ap) => ap === "pm" ? "am" : "pm";
  const c1 = h1 % 12 * 60 + min1, c2 = h2 % 12 * 60 + min2;
  const effA1 = a1 || (a2 && h1 >= 1 && h1 <= 12 ? c1 <= c2 ? a2 : flip(a2) : "");
  const effA2 = a2 || (a1 && h2 >= 1 && h2 <= 12 ? c1 <= c2 ? a1 : flip(a1) : "");
  const to24 = (h, ap) => ap === "pm" ? h < 12 ? h + 12 : h : ap === "am" ? h === 12 ? 0 : h : h;
  const start = to24(h1, effA1) * 60 + min1;
  let end = to24(h2, effA2) * 60 + min2;
  if (end === start) return null;
  if (end < start) end += 1440;
  return { start, end, raw: m[0], explicitAp: Boolean(a1 || a2) };
}
var ENG_SINGLE_RE = /(?<![\d:：A-Za-z])(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?![A-Za-z])/i;
function parseEnglishSingle(text) {
  const clean = stripLinkUrls(text);
  const m = ENG_SINGLE_RE.exec(clean);
  if (!m) return null;
  const h = +m[1], min = m[2] != null ? +m[2] : 0;
  if (h < 1 || h > 12 || min > 59) return null;
  const ap = m[3].toLowerCase();
  const h24 = ap === "pm" ? h < 12 ? h + 12 : h : h === 12 ? 0 : h;
  return { at: h24 * 60 + min, raw: m[0] };
}
function cleanLabel(s) {
  let base = String(s || "").replace(/%%\s*(←[^%]*?)\s*%%/g, "$1");
  const er = parseEnglishRange(base);
  if (er) base = base.replace(er.raw, " ");
  else {
    const rm = RANGE_RE.exec(base);
    if (rm && parseRangeMatch(rm)) base = base.replace(rm[0], "");
    else {
      const es = parseEnglishSingle(base);
      if (es) base = base.replace(es.raw, " ");
      else {
        const sm = SINGLE_RE.exec(base);
        if (sm && parseSingleMatch(sm) != null) base = base.replace(sm[0], "");
      }
    }
  }
  return base.replace(/(?:\bfor\s+|做了|用了|花了)?\d+(?:\.\d+)?\s*(?:h|小时)\s*\d+\s*(?:m|min|分钟)(?![a-zA-Z])/g, "").replace(/(?:\bfor\s+|做了|用了|花了)?\d+(?:\.\d+)?\s*(?:[~～\-–到至]\s*\d+(?:\.\d+)?\s*)?(?:hrs|hr|h|个小时|小时|mins|min|m|分钟)(?![a-zA-Z])/g, "").replace(/(?:[一两二三四五六]个?半?|(?<![\d一两二三四五六七八九十]个?)半)个?小时(?!候)/g, "").replace(/\s+([，,。；;])/g, "$1").replace(/[，,]\s*$|^\s*[，,]/g, "").replace(/!?\[\[[^\]|]*\|([^\]]*)\]\]/g, "$1").replace(/!?\[\[([^\]]*)\]\]/g, (m, p) => p.split("#")[0]).replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[[^[\]]+::[^\]]*\]/g, "").replace(/\s\^[A-Za-z0-9-]+\s*$/, "").replace(/\[#[ABC]\]\s*/gi, "").replace(/==|\*\*|~~|`/g, "").replace(/[📅🛫✅⭐⏳]\s*\d{4}-\d{2}-\d{2}/gu, "").replace(/\s+/g, " ").trim();
}
function unionSegs(segs) {
  const out = [];
  for (const [a, b] of [...segs].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
function unionMin(segs) {
  let min = 0, end = -Infinity;
  for (const [a, b] of [...segs].sort((x, y) => x[0] - y[0])) {
    if (b > end) {
      min += b - Math.max(a, end);
      end = b;
    }
  }
  return min;
}
function subtract(intervals, busy) {
  let out = intervals;
  for (const [b0, b1] of busy) {
    const next = [];
    for (const [a0, a1] of out) {
      if (b1 <= a0 || b0 >= a1) {
        next.push([a0, a1]);
        continue;
      }
      if (b0 > a0) next.push([a0, b0]);
      if (b1 < a1) next.push([b1, a1]);
    }
    out = next;
  }
  return out;
}
function parseClockInput(s) {
  let raw = String(s || "").trim().replace(/：/g, ":");
  if (!raw) return null;
  let explicitNext = false;
  const nm = /^(?:次日|第二天|明日|\+1)\s*(.+)$/.exec(raw);
  if (nm) {
    explicitNext = true;
    raw = nm[1].trim();
  }
  raw = raw.replace(/\s+/g, "");
  let m;
  if (!(m = new RegExp(`^${TIME}$`).exec(raw)) && !(m = /^(\d{1,2})(?:[.](\d{2}))?$/.exec(raw)) && !(m = /^(\d{1,2})(\d{2})$/.exec(raw))) return null;
  const h = +m[1];
  const min = m[2] !== void 0 ? +m[2] : m[4] !== void 0 ? +m[4] : 0;
  if (h > 36 || min >= 60 || h === 36 && min > 0) return null;
  let mins = tokenMinutes(m[1], m[2], m[3], m[4]);
  if (explicitNext && mins < 1440) mins += 1440;
  return mins <= 36 * 60 ? mins : null;
}
function resolveBoundInput(kind, rawValue, s1, cfg) {
  const s = String(rawValue ?? "").trim();
  if (!s) return { t: null };
  const p = parseClockInput(s);
  if (p == null) return { bad: t("modals.can_t_read_write_it_tpl", { v0: s }) };
  if (kind === "start") return { t: p };
  let tVal = p < 1440 ? normalize(p, cfg) : p;
  if (p < 1440 && tVal <= s1 && p < 8 * 60) tVal = p + 1440;
  if (tVal > 36 * 60) return { bad: t("modals.end_cannot_exceed_1_12_tpl", { v0: s }) };
  return { t: tVal };
}
function parseActualTimeInput(rawValue, cfg = {}) {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) return { empty: true };
  let start = null, end = null;
  const er = parseEnglishRange(trimmed);
  if (er && er.raw.trim() === trimmed) {
    start = normalize(er.start, cfg);
    end = er.end >= 1440 ? er.end : normalize(er.end, cfg);
    if (end <= start) end += 1440;
  } else {
    const rmRaw = new RegExp(`^${RANGE_RE.source}$`).exec(trimmed);
    const rm = rmRaw ? parseRangeMatch(rmRaw) : null;
    if (rm) {
      start = normalize(rm.start, cfg);
      end = normalize(rm.end, cfg);
      if (end <= start) end += 1440;
    } else {
      const br = /^(\d{1,2})\s*(?:-|–|—|~|～|到|至)\s*(\d{1,2})$/.exec(trimmed);
      if (br && +br[1] <= 24 && +br[2] <= 24 && +br[1] !== +br[2]) {
        start = normalize(+br[1] * 60, cfg);
        end = normalize(+br[2] * 60, cfg);
        if (end <= start) end += 1440;
      }
    }
  }
  if (start != null && end != null) {
    const minutes2 = Math.round(end - start);
    if (minutes2 >= 1 && minutes2 <= 1440) {
      return { kind: "range", start, end, minutes: minutes2 };
    }
    return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
  }
  if (/[:：\-–—~～到至]/.test(trimmed)) {
    return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
  }
  let minutes = null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    minutes = Math.round(Number(trimmed));
  } else {
    const d = parseDuration(trimmed);
    if (d != null && stripDuration(trimmed) === "") minutes = d;
  }
  if (minutes != null && minutes >= 1 && minutes <= 1440) {
    return { kind: "duration", minutes };
  }
  return { bad: t("modals.actual_time_invalid_tpl", { v0: trimmed }) };
}

// src/core/tokens.js
var LIST_RE = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
var STAMP_RE = /^\*\*(\d{1,2})[:：](\d{2})\*\*\s*/;
var CHECKBOX_RE = /^\[([ xX/-])\]\s*/;
var BLOCK_ID_RE = /^\^[\w-]+\s*$/;
var WIDGET_BLOCK_ID_RE = /^nw-[a-z0-9]{4,}$/i;
var isWidgetBlockId = (id) => WIDGET_BLOCK_ID_RE.test(String(id || "").trim());
function widgetBlockIdRanges(text) {
  if (!text || !/\^nw-/i.test(text)) return [];
  const out = [];
  let offset = 0;
  let fence = "";
  let fenceLen = 0;
  for (const rawLine of String(text).split("\n")) {
    const line = stripCr(rawLine);
    const fm = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (fm) {
      if (!fence) {
        if (!(fm[1][0] === "`" && fm[2].includes("`"))) {
          fence = fm[1][0];
          fenceLen = fm[1].length;
        }
      } else if (fm[1][0] === fence && fm[1].length >= fenceLen && !fm[2].trim()) {
        fence = "";
      }
    } else if (!fence) {
      const m = /(?:[ \t]+|^)\^(nw-[a-z0-9]{4,})[ \t]*$/i.exec(line);
      if (m) out.push({ from: offset + m.index, to: offset + line.length, id: m[1] });
    }
    offset += rawLine.length + 1;
  }
  return out;
}
function redirectHiddenWidgetIdTransaction(text, { change = null, prevHead = -1, nextHead = -1, selectionEmpty = true } = {}) {
  const ranges = widgetBlockIdRanges(text);
  if (!ranges.length) return null;
  if (change && change.from === change.to && change.insert) {
    for (const r of ranges) {
      if (change.insert.startsWith("\n") && change.from === r.from) {
        return { change: { from: r.to, to: r.to, insert: change.insert }, head: r.to + change.insert.length };
      }
      if (!change.insert.includes("\n") && change.from > r.from && change.from <= r.to) {
        return { change: { from: r.from, to: r.from, insert: change.insert }, head: r.from + change.insert.length };
      }
    }
    return null;
  }
  if (!change && selectionEmpty && nextHead >= 0) {
    for (const r of ranges) {
      if (nextHead > r.from && nextHead <= r.to) {
        if (prevHead === r.from && nextHead === r.to) {
          return { head: r.to < text.length ? r.to + 1 : r.from };
        }
        return { head: r.from };
      }
    }
  }
  return null;
}
var KEYWORD_RE = new RegExp(`^(${KW_ALT})\\s+`);
var SHORT_KW_RE = new RegExp(`^(${KW_ALT})`, "i");
var MAIN_KW_RE_SRC = `TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT}`;
var MAIN_KW_RE = new RegExp(`^(TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT})`, "i");
var MAIN_KW_FULL_RE = new RegExp(`^(TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|${KW_ALT})\\s+`);
var MAIN_KW_SPACE_I_RE = new RegExp(`^(${MAIN_KW_RE_SRC})[ \\t]+`, "i");
var TODOS_HEAD_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\*\*)?todos(?:\*\*)?\s*(?:[:：]|$)/i;
var TODOS_KID_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/;
var TODOS_KW_RE = new RegExp(`^(?:${KW_ALT}|TODOFORAI|TODO4AI|TODO2AI|TODOTOAI)(?=\\s|$)`, "i");
var PRIO_TAG_RE = /\[#([ABC])\](?!\s*[[(])/i;
var PRIO_TAG_G_RE = /\[#([ABC])\](?!\s*[[(])/gi;
var ATTACHED_PRIO_RE = /^([abcABC])(?=$|[\s:：]|[^\x00-\x7f])/;
var FUZZY_PRIO_RE = /^(?:([aA])(?=$|[:：]|[^\x00-\x7f]|[ \t]+(?![ \tA-Za-z]))|([bBcC])(?=$|[\s:：]|[^\x00-\x7f]))/;
var PRIO_LEAD_PART_RE = /^(?:\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?|🤖)[ \t]+/;
var GOAL_RE = /^🎯\s*(?:目标|Goal)\s*[:：]\s*(.*)$/iu;
var isGoal = (s) => GOAL_RE.test(s);
var isSubMark = (s) => /^🤖\s*(?:子代理|side chat)/.test(s);
var isMarkText = (s) => /^(?:⏱|🔗|💬)/.test(s) || isSubMark(s) || isGoal(s);
var indW = (l) => /^\s*/.exec(l)[0].replace(/\t/g, "    ").length;
function inlineCodeRanges(line) {
  const ranges = [];
  const re = /(`+)([\s\S]*?)\1/g;
  let m;
  while (m = re.exec(line)) ranges.push([m.index, m.index + m[0].length]);
  return ranges;
}
function inRanges(pos, end, ranges) {
  for (const [a, b] of ranges) if (pos < b && end > a) return true;
  return false;
}
var stripInlineCode = (s) => String(s || "").replace(/(`+)[\s\S]*?\1/g, (m) => " ".repeat(m.length));
var trimSlash = (s) => String(s || "").trim().replace(/^\/+|\/+$/g, "");
var inJournalDir = (path, folder, format = "") => {
  if (folder) return path.startsWith(folder + "/");
  const depth = (String(format || "").match(/\//g) || []).length;
  return (String(path || "").match(/\//g) || []).length === depth;
};
var joinFolder = (folder, name) => folder ? `${folder}/${name}` : name;
var splitLines = (text) => String(text ?? "").split(/\r?\n/);
var stripCr = (line) => String(line ?? "").replace(/\r$/, "");
function withLineCr(raw, fn) {
  const s = String(raw ?? "");
  const hasCr = s.endsWith("\r");
  const out = fn(hasCr ? s.slice(0, -1) : s);
  return hasCr && typeof out === "string" && !out.endsWith("\r") ? out + "\r" : out;
}
function findBlockIdLine(lines, blockId) {
  const id = String(blockId || "").trim();
  if (!Array.isArray(lines) || !id) return -1;
  const idRe = new RegExp(`\\^${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      inCode = !inCode;
      continue;
    }
    if (!inCode && idRe.test(stripCr(lines[i]).trimEnd())) return i;
  }
  return -1;
}

// src/core/game-core.js
var STEAM_LOG_LINE_RE = /^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]\s+(.*)$/;
var CLIENT_VERSION_RE = /^Client version:\s*(\d+)/;
var ADD_PID_RE = /^AppID\s+(\d+)\s+adding PID\s+(\d+)\s+as a tracked process(?:\s+(.*))?$/;
var REMOVE_PID_RE = /^AppID\s+(\d+)\s+no longer tracking PID\s+(\d+)/;
var REMOVE_LIST_RE = /^Remove\s+(\d+)\s+from running list/;
var SSGL_APP_RE = /^SSGL:.*\[(\d+)\]/;
function stripOuterQuotes(raw) {
  let s = String(raw || "").trim();
  while (s.length >= 2 && (s.startsWith('"') && s.endsWith('"') || s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1).trim();
  }
  return s;
}
function unescapeVdf(raw) {
  return String(raw || "").replace(/\\\\/g, "\\").replace(/\\"/g, '"').trim();
}
function parseSteamVdfLibraryPaths(vdfText) {
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  const pushPath = (raw) => {
    const val = unescapeVdf(raw);
    if (!val || seen.has(val)) return;
    seen.add(val);
    out.push(val);
  };
  for (const m of String(vdfText || "").matchAll(/"path"\s+"((?:[^"\\]|\\.)*)"/gi)) {
    pushPath(m[1]);
  }
  for (const m of String(vdfText || "").matchAll(/^\s*"\d+"\s+"((?:[^"\\]|\\.)*)"/gm)) {
    const val = unescapeVdf(m[1]);
    if (/[\\/]/.test(val)) pushPath(val);
  }
  return out;
}
function parseSteamAppManifest(acfText) {
  const text = String(acfText || "");
  const readField = (key) => {
    const re = new RegExp(`"${key}"\\s+"((?:[^"\\\\]|\\\\.)*)"`, "i");
    const m = re.exec(text);
    return m ? unescapeVdf(m[1]) : "";
  };
  const appId = readField("appid");
  const name = readField("name");
  if (!appId || !name) return null;
  const installDir = readField("installdir");
  const lastPlayedRaw = Number(readField("LastPlayed") || 0);
  return {
    appId,
    name,
    installDir,
    lastPlayed: Number.isFinite(lastPlayedRaw) && lastPlayedRaw > 0 ? lastPlayedRaw : 0
  };
}
function extractSteamFolderName(exePath) {
  const m = /steamapps[\\/](?:common)[\\/]([^\\/]+)/i.exec(String(exePath || ""));
  return m && m[1] ? m[1].trim() : "";
}
function parseSteamTimestamp(tsStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(String(tsStr || "").trim());
  if (!m) return null;
  const dt = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], 0);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? ms : null;
}
function parseSteamGameProcessLog(text, {
  appNames = {},
  nowMs = null,
  bootMs = null,
  isPidAlive = null,
  mergeGapSec = 120,
  minDurationSec = 60
} = {}) {
  const rawSessions = [];
  const open = /* @__PURE__ */ new Map();
  const flushAsAbnormal = (entry) => {
    const endMs = Math.max(entry.startMs, entry.lastSeenMs);
    rawSessions.push({
      appId: entry.appId,
      startMs: entry.startMs,
      endMs,
      active: false,
      abnormal: true,
      exePath: entry.exePath
    });
  };
  for (const rawLine of splitLines(text)) {
    const lineMatch = STEAM_LOG_LINE_RE.exec(rawLine);
    if (!lineMatch) continue;
    const ts = parseSteamTimestamp(lineMatch[1]);
    if (ts == null) continue;
    const body = lineMatch[2];
    if (CLIENT_VERSION_RE.test(body)) {
      for (const entry of open.values()) flushAsAbnormal(entry);
      open.clear();
      continue;
    }
    let m;
    if (m = ADD_PID_RE.exec(body)) {
      const appId = m[1];
      const pid = Number(m[2]);
      const exePath = m[3] ? stripOuterQuotes(m[3]) : "";
      const existing = open.get(appId);
      if (existing) {
        if (pid > 0) existing.pids.add(pid);
        if (ts > existing.lastSeenMs) existing.lastSeenMs = ts;
        if (!existing.exePath && exePath) existing.exePath = exePath;
      } else {
        const pids = /* @__PURE__ */ new Set();
        if (pid > 0) pids.add(pid);
        open.set(appId, {
          appId,
          startMs: ts,
          lastSeenMs: ts,
          pids,
          exePath
        });
      }
      continue;
    }
    if (m = REMOVE_PID_RE.exec(body)) {
      const entry = open.get(m[1]);
      if (entry) {
        entry.pids.delete(Number(m[2]));
        if (ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      }
      continue;
    }
    if (m = REMOVE_LIST_RE.exec(body)) {
      const appId = m[1];
      const entry = open.get(appId);
      if (entry) {
        open.delete(appId);
        rawSessions.push({
          appId,
          startMs: entry.startMs,
          endMs: Math.max(entry.startMs, ts),
          active: false,
          abnormal: false,
          exePath: entry.exePath
        });
      }
      continue;
    }
    if (m = SSGL_APP_RE.exec(body)) {
      const entry = open.get(m[1]);
      if (entry && ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      continue;
    }
    if (body.startsWith("SSGL:") && open.size > 0) {
      for (const entry of open.values()) {
        if (ts > entry.lastSeenMs) entry.lastSeenMs = ts;
      }
    }
  }
  for (const entry of open.values()) {
    if (bootMs != null && entry.startMs < bootMs - 6e4) {
      flushAsAbnormal(entry);
      continue;
    }
    if (typeof isPidAlive === "function") {
      const alive = [...entry.pids].some((pid) => isPidAlive(pid));
      if (alive) {
        rawSessions.push({
          appId: entry.appId,
          startMs: entry.startMs,
          endMs: Math.max(entry.lastSeenMs, nowMs ?? entry.lastSeenMs),
          active: true,
          abnormal: false,
          exePath: entry.exePath
        });
      } else {
        flushAsAbnormal(entry);
      }
      continue;
    }
    if (nowMs != null) {
      rawSessions.push({
        appId: entry.appId,
        startMs: entry.startMs,
        endMs: Math.max(entry.lastSeenMs, nowMs),
        active: true,
        abnormal: false,
        exePath: entry.exePath
      });
    } else {
      flushAsAbnormal(entry);
    }
  }
  rawSessions.sort((a, b) => a.startMs - b.startMs || Number(a.appId) - Number(b.appId));
  const mergeGapMs = Math.max(0, Number(mergeGapSec) || 0) * 1e3;
  const merged = [];
  for (const cur of rawSessions) {
    let prevIdx = -1;
    for (let i = merged.length - 1; i >= 0; i--) {
      if (merged[i].appId === cur.appId) {
        prevIdx = i;
        break;
      }
    }
    if (prevIdx >= 0 && cur.startMs - merged[prevIdx].endMs <= mergeGapMs) {
      const prev = merged[prevIdx];
      prev.endMs = Math.max(prev.endMs, cur.endMs);
      prev.active = prev.active || cur.active;
      prev.abnormal = cur.abnormal && !prev.active;
      if (!prev.exePath && cur.exePath) prev.exePath = cur.exePath;
    } else {
      merged.push({ ...cur });
    }
  }
  const minMs = Math.max(0, Number(minDurationSec) || 0) * 1e3;
  return merged.filter((s) => s.active || s.endMs - s.startMs >= minMs).map((s) => {
    const folder = extractSteamFolderName(s.exePath);
    const name = appNames && appNames[s.appId] || folder || `Steam #${s.appId}`;
    return {
      id: `steam:${s.appId}:${Math.floor(s.startMs / 1e3)}`,
      appId: s.appId,
      name,
      source: "steam",
      startMs: s.startMs,
      endMs: s.endMs,
      active: s.active,
      abnormal: s.abnormal,
      exePath: s.exePath
    };
  });
}
function logicalDayWindow(ms, cfg) {
  const cutoff = journalDayCutoff(cfg);
  const shifted = new Date(ms - cutoff * 36e5);
  const midDate = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate(), 0, 0, 0, 0);
  const nextMidDate = new Date(shifted.getFullYear(), shifted.getMonth(), shifted.getDate() + 1, 0, 0, 0, 0);
  const midMs = midDate.getTime();
  return {
    dayKey: fmtDate(midDate, cfg?.format || "YYYY-MM-DD"),
    midMs,
    dayStartMs: midMs + cutoff * 36e5,
    dayEndMs: nextMidDate.getTime() + cutoff * 36e5
  };
}
function splitGameSessionsByDay(sessions, cfg = {}) {
  const days = {};
  const daySessions = {};
  for (const s of sessions || []) {
    if (!s || !Number.isFinite(s.startMs) || !Number.isFinite(s.endMs)) continue;
    if (s.endMs <= s.startMs && !s.active) continue;
    let cursorMs = s.startMs;
    const endTarget = Math.max(s.startMs + (s.active ? 6e4 : 0), s.endMs);
    const slices = [];
    while (cursorMs < endTarget) {
      const win = logicalDayWindow(cursorMs, cfg);
      const sliceEndMs = Math.min(endTarget, win.dayEndMs);
      const startMin = Math.round((cursorMs - win.midMs) / 6e4);
      let endMin = Math.round((sliceEndMs - win.midMs) / 6e4);
      if (endMin <= startMin && s.active && sliceEndMs === endTarget) {
        endMin = startMin + 1;
      }
      if (endMin > startMin) {
        slices.push({
          win,
          startMs: cursorMs,
          endMs: sliceEndMs,
          startMin,
          endMin
        });
      }
      if (sliceEndMs >= endTarget) break;
      cursorMs = sliceEndMs;
    }
    const multiDay = slices.length > 1;
    for (const sl of slices) {
      const dk = sl.win.dayKey;
      const sliceId = multiDay ? `${s.id}:${dk}` : s.id;
      (daySessions[dk] || (daySessions[dk] = [])).push({
        id: sliceId,
        appId: s.appId || "",
        name: s.name,
        source: s.source || "steam",
        startMin: sl.startMin,
        endMin: sl.endMin,
        startMs: sl.startMs,
        endMs: sl.endMs,
        active: Boolean(s.active && sl.endMs === endTarget),
        abnormal: Boolean(s.abnormal)
      });
      const list = days[dk] || (days[dk] = []);
      list.push([sl.startMin, sl.endMin, s.name]);
    }
  }
  for (const dk of Object.keys(days)) {
    const raw = days[dk].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const compact = [];
    for (const seg of raw) {
      const prev = [...compact].reverse().find((x) => x[2] === seg[2]);
      if (prev && seg[0] - prev[1] <= 2) prev[1] = Math.max(prev[1], seg[1]);
      else compact.push([...seg]);
    }
    days[dk] = compact;
    if (daySessions[dk]) {
      daySessions[dk].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
    }
  }
  return { days, daySessions };
}
function extractNonSteamKeywords(gameProcs) {
  return splitList(gameProcs).filter((kw) => !/^steamapps[\\/]common$/i.test(kw.trim()));
}
function hasNonSteamPollingConfig(gameProcs, gameFrontApps) {
  return extractNonSteamKeywords(gameProcs).length > 0 || splitList(gameFrontApps).length > 0;
}
var normGameName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, "");
function mergeGameDays(steamDays = {}, procDays = {}) {
  const keys = /* @__PURE__ */ new Set([...Object.keys(steamDays || {}), ...Object.keys(procDays || {})]);
  const out = {};
  for (const dk of keys) {
    const steamSegs = Array.isArray(steamDays?.[dk]) ? steamDays[dk].map((s) => [...s]) : [];
    const procSegs = Array.isArray(procDays?.[dk]) ? procDays[dk] : [];
    const merged = [...steamSegs];
    for (const p of procSegs) {
      if (!Array.isArray(p) || p.length < 3 || !(p[1] > p[0])) continue;
      const [pa, pb, pn] = p;
      const pNorm = normGameName(pn);
      const pLen = pb - pa;
      const covered = steamSegs.some(([sa, sb, sn]) => {
        const ov = Math.min(sb, pb) - Math.max(sa, pa);
        if (ov >= pLen * 0.8) return true;
        const looseOv = Math.min(sb + 2, pb) - Math.max(sa - 2, pa);
        if (looseOv <= 0) return false;
        const sNorm = normGameName(sn);
        return Boolean(pNorm && sNorm && (pNorm === sNorm || sNorm.includes(pNorm) || pNorm.includes(sNorm)));
      });
      if (!covered) merged.push([pa, pb, pn]);
    }
    if (merged.length) {
      merged.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      out[dk] = merged;
    }
  }
  return out;
}
function formatGameClock(min, allow24 = false) {
  const m = Math.round(min);
  if (allow24 && m === 1440) return "24:00";
  return clock(m);
}
function resolveGameRange({ start, end, explicitNext = false }, cfg) {
  const dayOffset = start < journalDayCutoff(cfg) * 60 ? 1440 : 0;
  const overnight = explicitNext || end <= start ? 1440 : 0;
  return [start + dayOffset, end + dayOffset + overnight];
}
function formatGameJournalLine(seg) {
  const start = formatGameClock(seg.startMin, false);
  const end = formatGameClock(seg.endMin, seg.startMin < 1440);
  const name = String(seg.name || "").replace(/[\r\n]+/g, " ").trim();
  return `- DONE ${start}-${end} ${GAME_MARK}${name}`;
}
function findExistingGameLine(lines, seg, cfg = {}) {
  const mark = GAME_MARK.trim();
  const targetNorm = normGameName(seg.name);
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const lm = LIST_RE.exec(raw);
    if (!lm || !lm[2].includes(mark)) continue;
    const rmRaw = RANGE_RE.exec(lm[2]);
    const rm = rmRaw ? parseRangeMatch(rmRaw) : null;
    if (!rm) continue;
    const [start, end] = resolveGameRange(rm, cfg);
    if (Math.min(end, seg.endMin) + 2 < Math.max(start, seg.startMin)) continue;
    const rawName = lm[2].slice(lm[2].indexOf(mark) + mark.length).replace(/\s*\^[A-Za-z0-9-]+\s*$/, "").replace(/<!--[\s\S]*?-->/g, "");
    const lineGameNorm = normGameName(rawName);
    if (lineGameNorm && targetNorm && lineGameNorm === targetNorm) return i;
  }
  return -1;
}
function upsertGameJournalLines(lines, segs, cfg = {}) {
  const sorted = [...segs || []].sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  let added = 0;
  const addedIds = [];
  const skippedIds = [];
  for (const seg of sorted) {
    if (!seg || !(seg.endMin > seg.startMin) || !seg.name) continue;
    if (findExistingGameLine(lines, seg, cfg) >= 0) {
      if (seg.id) skippedIds.push(seg.id);
      continue;
    }
    let insertAt = lines.length;
    while (insertAt > 0 && !String(lines[insertAt - 1] || "").trim()) insertAt--;
    let inCode = false;
    for (let i = 0; i < insertAt; i++) {
      if (/^\s*```/.test(lines[i])) inCode = !inCode;
    }
    if (inCode) insertAt = lines.length;
    if (insertAt > 0 && String(lines[insertAt - 1] || "").trim() === "---") {
      lines.splice(insertAt, 0, "");
      insertAt++;
    }
    lines.splice(insertAt, 0, formatGameJournalLine(seg));
    added++;
    if (seg.id) addedIds.push(seg.id);
  }
  return { added, addedIds, skippedIds };
}

// src/core/task-semantics.js
var CANON_KW = {
  LATER: "TODO",
  NOW: "DOING",
  "IN-PROGRESS": "DOING",
  WAIT: "WAITING",
  MAYBE: "WAITING",
  YES: "DONE",
  CANCELED: "CANCELLED",
  NO: "CANCELLED"
};
var canonKw = (kw) => {
  const u = String(kw || "").toUpperCase();
  return CANON_KW[u] || u;
};
function checkboxToKw(ch) {
  if (ch === "/") return "DOING";
  if (ch === " ") return "TODO";
  if (ch === "-") return "CANCELLED";
  if (ch === "x" || ch === "X") return "DONE";
  return null;
}
function classifyTaskKw(kwName) {
  if (!kwName) {
    return {
      kw: null,
      canon: "",
      state: "none",
      mainState: "none",
      doing: false,
      suspended: false,
      paused: false,
      agentKw: null,
      isDrop: false,
      isTerminal: false
    };
  }
  const kw = String(kwName).toUpperCase();
  const canon = canonKw(kw);
  const isDone = /DONE|^YES$/.test(kw);
  const isFailed = /FAILED/.test(kw);
  const isCancel = /CANCEL|^NO$/.test(kw);
  const isDrop = isCancel || isFailed;
  const state = isDone ? "done" : isDrop ? "drop" : "open";
  const doing = /DOING|NOW|IN-PROGRESS/.test(kw);
  const suspended = /^(WAIT|SUSPENDED|MAYBE)/.test(kw);
  const agentKw = AGENT_KW_RE.test(kw) ? kw : null;
  const paused = kw === "PAUSED" || Boolean(agentKw);
  const mainState = isDone ? "done" : isCancel ? "drop" : isFailed ? "failed" : doing ? "doing" : "open";
  const isTerminal = isDone || isDrop;
  return { kw, canon, state, mainState, doing, suspended, paused, agentKw, isDrop, isTerminal };
}
var isScheduledTask = (item) => Boolean(item && item.kind === "task" && !item.container && !item.substep);
var isCountedDoneTask = (item) => Boolean(item && item.kind === "task" && item.state === "done" && !item.substep);
var isActiveDoingTask = (item) => Boolean(isScheduledTask(item) && item.state === "open" && item.doing);
var isOwnDoingTask = (item) => Boolean(
  item && item.kind === "task" && item.state === "open" && item.doing && !item.substep && item.inheritedFrom == null
);
function resolveTaskOwner(item) {
  const inherited = item?.inheritedFrom != null;
  const line = inherited ? item.inheritedFrom : item?.line ?? null;
  const rawLabel = inherited ? item.inheritedLabel || item.label || "" : item?.label || "";
  const key = workKey(rawLabel);
  return { line, label: key, key };
}
function formatDoneTaskTime(tk) {
  if (!tk) return "—";
  if (tk.actual) return clockRange(tk.actual[0], tk.actual[1]);
  const worked = tk.worked ?? resolveEffectiveClock(tk)?.segs;
  if (worked?.length === 1) return clockRange(worked[0][0], worked[0][1]);
  return tk.doneAt != null ? clockDay(tk.doneAt) : "—";
}
var isReviewItem = (item) => getHooks().extraReviewParser?.(item) || false;
function taskStatus(item, deckState = null) {
  if (!item) return null;
  if (item.cal && item.cal.color) return null;
  if (item.kind === "task" && item.state === "done" && (isReviewItem(item) || item.game)) return null;
  const kw = item.kw ? KW_STATUS[String(item.kw).toUpperCase()] || null : null;
  const live = deckState ? DECK_STATE_STATUS[deckState] || null : null;
  if (live && item.state === "open" && (!kw || kw === "doing" || kw === "delegated" || kw === "todo")) return live;
  return kw;
}
function statusCls(item, prefix, deckState = null) {
  const st = taskStatus(item, deckState);
  if (!st) return "";
  if (st === "todo" && (item.main || item.mainA || item.prio || item.kind === "event")) return "";
  return ` ${prefix}${st}`;
}
function isAutoKey(key, autoKeys = null) {
  const k = workKey(key);
  return Boolean(k && k.startsWith(AUTO_MARK.trim()) || autoKeys && autoKeys.has(k));
}
function isAutoTask(tk, autoKeys = null) {
  if (!tk || tk.kind && tk.kind !== "task") return false;
  return Boolean(tk.auto || isAutoKey(tk.label, autoKeys));
}
function stepAnc(anc, indent, selfOverride) {
  while (anc.length && anc[anc.length - 1].indent >= indent) anc.pop();
  const inherited = anc.length ? anc[anc.length - 1].override : null;
  const isTerminalDrop = selfOverride === "drop" || selfOverride === "failed" || selfOverride?.state === "drop";
  anc.push({ indent, override: isTerminalDrop ? selfOverride : inherited || selfOverride });
  return inherited;
}
function shouldInheritAncestorState({ inherited, state, auto = false, isMain = false }) {
  if (!inherited || !state || state === "none" || state === "drop" || isMain && state === "failed") {
    return false;
  }
  const inheritedDone = isMain ? inherited === "done" : inherited.state === "done";
  return !auto || inheritedDone && state !== "done";
}
function resolveEffectiveClock(tk, wlSegs = tk?._workLogSegs || []) {
  if (!tk?.clock || isCarriedOverLabel(tk.label)) return null;
  if (tk.clock.partial && wlSegs.length) return null;
  if (tk.doing && tk.state === "open" && (tk.aiSpan || wlSegs.length)) return null;
  return tk.clock;
}
var useClockTotal = (tk) => {
  const eff = !tk?._hasChildAiWork && !tk?.aiSpan ? resolveEffectiveClock(tk) : null;
  return Boolean(eff && eff.total != null);
};
function resolveTaskWorkSegments(tk) {
  if (!tk) return [];
  const worked = tk.worked || [];
  return tk.kind === "task" && tk.state === "done" && tk.actual ? [...worked, tk.actual] : [...worked];
}
var resolveTaskSpentMinutes = (tk) => (tk?.spentToday || 0) + (tk?.spentBefore || 0);
var hasRecordedTaskWork = (tk) => Boolean(resolveTaskWorkSegments(tk).length || useClockTotal(tk));
function resolveTaskActualMinutes(tk, { includeBefore = true, floor = false } = {}) {
  if (!tk) return 0;
  const roundFn = floor ? Math.floor : Math.round;
  const before = includeBefore ? tk.spentBefore || 0 : 0;
  if (tk.kind === "event") {
    const base2 = useClockTotal(tk) ? tk.clock.total : tk.spentToday || unionMin(tk.worked || []);
    return roundFn(base2 + before);
  }
  const segs = resolveTaskWorkSegments(tk);
  const clockTot = useClockTotal(tk);
  if (!segs.length && !clockTot) return before > 0 ? roundFn(before) : 0;
  const base = clockTot ? tk.clock.total : tk._hasChildAiWork ? Math.max(tk.spentToday || 0, unionMin(segs)) : unionMin(segs);
  return roundFn(base + before);
}
function resolveDoneTaskActualMinutes(tk, autoKeys = null, { includeBefore = true, floor = false } = {}) {
  if (!tk || tk.kind !== "task" || tk.state !== "done") return 0;
  let actual = resolveTaskActualMinutes(tk, { includeBefore, floor });
  if (!actual && tk.explicitDur === true && !tk.actual && !(tk.est > 0) && !isAutoTask(tk, autoKeys)) {
    actual = Math.round(tk.dur || 0);
  }
  return actual;
}
function isUntimedDoneTask(tk, autoKeys = null) {
  if (!tk || tk.kind !== "task" || tk.state !== "done") return false;
  if (getHooks().extraReviewParser?.(tk)) return false;
  return resolveDoneTaskActualMinutes(tk, autoKeys, { includeBefore: true, floor: false }) <= 0;
}
function findDirectChildIndent(lines, ownerLine) {
  if (!Array.isArray(lines) || ownerLine == null || ownerLine < 0 || ownerLine >= lines.length) return "	";
  const baseRaw = (/^\s*/.exec(lines[ownerLine]) || [""])[0];
  const base = indW(lines[ownerLine]);
  let minW = null;
  let bestRaw = null;
  for (let i = ownerLine + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    if (BLOCK_ID_RE.test(raw.trim())) continue;
    const rawWs = (/^\s*/.exec(raw) || [""])[0];
    const w = indW(raw);
    if (w <= base) break;
    if (minW == null || w < minW) {
      minW = w;
      bestRaw = rawWs;
    }
  }
  return bestRaw ?? `${baseRaw}	`;
}

// src/core/priority.js
var isShortKwAllowed = (rawKw) => rawKw.length > 2 || rawKw === rawKw.toUpperCase();
function prioShort(s, re) {
  if (PRIO_TAG_RE.test(stripInlineCode(s))) return null;
  const k = re.exec(s);
  if (!k || !isShortKwAllowed(k[1])) return null;
  const r = s.slice(k[0].length);
  if (k[1].length > 2) {
    const am = ATTACHED_PRIO_RE.exec(r);
    if (am) return { kw: k[1].toUpperCase(), prio: am[1].toUpperCase(), rest: r.slice(am[0].length).replace(/^[\s:：]+/, ""), prioOffset: k[0].length, attached: true };
  }
  const sp = /^[ \t]+/.exec(r);
  if (!sp) return null;
  const fm = FUZZY_PRIO_RE.exec(r.slice(sp[0].length));
  if (!fm) return null;
  return { kw: k[1].toUpperCase(), prio: (fm[1] || fm[2]).toUpperCase(), rest: r.slice(sp[0].length + fm[0].length).replace(/^[\s:：]+/, ""), prioOffset: k[0].length + sp[0].length, attached: false };
}
function stripFuzzyPrioLead(s) {
  if (PRIO_TAG_RE.test(stripInlineCode(s))) return null;
  let lead = "", leadLen = 0;
  for (let i = 0; i < 3; i++) {
    const lm = PRIO_LEAD_PART_RE.exec(s.slice(leadLen));
    if (!lm) break;
    lead += lm[0];
    leadLen += lm[0].length;
  }
  const m = FUZZY_PRIO_RE.exec(s.slice(leadLen));
  if (!m) return null;
  const prio = (m[1] || m[2]).toUpperCase();
  const body = s.slice(leadLen + m[0].length).replace(/^[\s:：]+/, "");
  return { prio, lead, body, rest: `${lead}[#${prio}]${body ? " " + body : ""}`, prioOffset: leadLen };
}
function placePrioAfterLead(prio, rest) {
  let lead = "", off = 0;
  for (let i = 0; i < 3; i++) {
    const lm = PRIO_LEAD_PART_RE.exec(rest.slice(off));
    if (!lm) break;
    lead += lm[0];
    off += lm[0].length;
  }
  const body = rest.slice(off).replace(/^\s+/, "");
  return `${lead}[#${prio}]${body ? " " + body : ""}`;
}
function todosKidRest(rest) {
  const s = rest.replace(STAMP_RE, "");
  return !!s.trim() && !CHECKBOX_RE.test(s) && !TODOS_KW_RE.test(s) && !prioShort(s, MAIN_KW_RE) && !/^-{3,}\s*$/.test(s) && !isMarkText(s);
}
var withTodo = (l) => l.replace(/^(\s*(?:[-*+]|\d+[.)])\s+(?:\*\*\d{1,2}[:：]\d{2}\*\*\s*)?)/, "$1TODO ");
function withTodos(lines) {
  if (!lines.some((l) => TODOS_HEAD_RE.test(l))) return lines;
  const out = lines.slice(), stack = [];
  let inCode = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !l.trim()) continue;
    const m = TODOS_KID_RE.exec(l);
    if (!m) continue;
    const w = indW(l);
    while (stack.length && stack[stack.length - 1].w >= w) stack.pop();
    if (stack.length && stack[stack.length - 1].head && todosKidRest(m[2])) out[i] = withTodo(l);
    stack.push({ w, head: TODOS_HEAD_RE.test(l) });
  }
  return out;
}
function analyzePriorityLine(raw, inTodos = false) {
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(\*\*\d{1,2}[:：]\d{2}\*\*\s*)?(.*)$/.exec(stripCr(raw));
  if (!m) return null;
  const [, listPrefix, stamp = "", rest] = m;
  if (/^-{3,}\s*$/.test(rest) || isMarkText(rest)) return null;
  if (PRIO_TAG_RE.test(stripInlineCode(rest))) return null;
  const head = `${listPrefix}${stamp}`, headLen = head.length;
  const cb = CHECKBOX_RE.exec(rest);
  if (cb) {
    const afterCb = rest.slice(cb[0].length), cbBase = headLen + cb[0].length;
    const ps2 = prioShort(afterCb, MAIN_KW_RE);
    if (ps2) return { prio: ps2.prio, start: cbBase + ps2.prioOffset, end: cbBase + ps2.prioOffset + 1, attached: ps2.attached, expanded: `${head}${cb[0]}${ps2.kw} ${placePrioAfterLead(ps2.prio, ps2.rest)}` };
    const kw2 = MAIN_KW_SPACE_I_RE.exec(afterCb);
    if (kw2 && isShortKwAllowed(kw2[1])) {
      const fp2 = stripFuzzyPrioLead(afterCb.slice(kw2[0].length));
      if (fp2) {
        const start = cbBase + kw2[0].length + fp2.prioOffset;
        return { prio: fp2.prio, start, end: start + 1, attached: false, expanded: `${head}${cb[0]}${kw2[1].toUpperCase()} ${fp2.rest}` };
      }
    }
    const fp = stripFuzzyPrioLead(afterCb);
    if (fp) {
      const start = cbBase + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${cb[0]}${fp.rest}` };
    }
    return null;
  }
  const ps = prioShort(rest, MAIN_KW_RE);
  if (ps) return { prio: ps.prio, start: headLen + ps.prioOffset, end: headLen + ps.prioOffset + 1, attached: ps.attached, expanded: `${head}${ps.kw} ${placePrioAfterLead(ps.prio, ps.rest)}` };
  const kw = MAIN_KW_SPACE_I_RE.exec(rest);
  if (kw && isShortKwAllowed(kw[1])) {
    const fp = stripFuzzyPrioLead(rest.slice(kw[0].length));
    if (fp && fp.lead) {
      const start = headLen + kw[0].length + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${kw[1].toUpperCase()} ${fp.rest}` };
    }
  }
  if (inTodos && todosKidRest(rest)) {
    const fp = stripFuzzyPrioLead(rest);
    if (fp) {
      const start = headLen + fp.prioOffset;
      return { prio: fp.prio, start, end: start + 1, attached: false, expanded: `${head}${fp.rest}` };
    }
  }
  return null;
}
function findFuzzyPrioInLine(lineText, inTodos = false) {
  const a = analyzePriorityLine(lineText, inTodos);
  return a ? { start: a.start, end: a.end, prio: a.prio, attached: a.attached } : null;
}
function expandPriorityLine(raw, inTodos = false) {
  return withLineCr(raw, (s) => {
    const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(\*\*\d{1,2}[:：]\d{2}\*\*\s*)?(.*)$/.exec(s);
    if (!m) return null;
    const rest = m[3];
    if (/^-{3,}\s*$/.test(rest) || isMarkText(rest)) return null;
    if (PRIO_TAG_RE.test(stripInlineCode(rest))) {
      const codeRanges = inlineCodeRanges(s);
      const next = s.replace(PRIO_TAG_G_RE, (tag, p, off) => inRanges(off, off + tag.length, codeRanges) ? tag : `[#${p.toUpperCase()}]`);
      return next !== s ? next : null;
    }
    const a = analyzePriorityLine(s, inTodos);
    return a && a.expanded !== s ? a.expanded : null;
  });
}
function findPriorityTokens(text) {
  const tokens = [];
  const str = String(text || "");
  const len = str.length;
  let pos = 0, lineNo = 0;
  let inFrontmatter = false, fenceChar = "", fenceLen = 0;
  const todoStack = [];
  while (pos <= len) {
    let nl = str.indexOf("\n", pos);
    if (nl === -1) nl = len;
    const rawEnd = nl > pos && str.charCodeAt(nl - 1) === 13 ? nl - 1 : nl;
    const line = str.slice(pos, rawEnd);
    if (lineNo === 0 && /^---\s*$/.test(line) && nl < len && /^(?:---|\.\.\.)\s*$/m.test(str.slice(nl + 1))) {
      inFrontmatter = true;
    } else if (inFrontmatter) {
      if (/^(?:---|\.\.\.)\s*$/.test(line)) inFrontmatter = false;
    } else {
      const fm = /^\s*(`{3,}|~{3,})/.exec(line);
      if (!fenceChar && fm && !(fm[1][0] === "`" && line.slice(fm[0].length).includes("`"))) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
      } else if (fenceChar) {
        if (new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`).test(line)) {
          fenceChar = "";
          fenceLen = 0;
        }
      } else {
        let inTodos = false;
        const lm = TODOS_KID_RE.exec(line);
        if (lm) {
          const w = indW(line);
          while (todoStack.length && todoStack[todoStack.length - 1].w >= w) todoStack.pop();
          inTodos = !!(todoStack.length && todoStack[todoStack.length - 1].head);
          todoStack.push({ w, head: TODOS_HEAD_RE.test(line) });
        } else if (line.trim() && !BLOCK_ID_RE.test(line)) {
          todoStack.length = 0;
        }
        const codeRanges = inlineCodeRanges(line);
        let lineHasExplicit = false;
        PRIO_TAG_G_RE.lastIndex = 0;
        let tm;
        while (tm = PRIO_TAG_G_RE.exec(line)) {
          const s = tm.index, e = s + tm[0].length;
          if (inRanges(s, e, codeRanges)) continue;
          lineHasExplicit = true;
          tokens.push({ line: lineNo, from: pos + s, to: pos + e, prio: tm[1].toUpperCase(), raw: tm[0], fuzzy: false, attached: false });
        }
        if (!lineHasExplicit) {
          const fz = findFuzzyPrioInLine(line, inTodos);
          if (fz && !inRanges(fz.start, fz.end, codeRanges)) {
            tokens.push({ line: lineNo, from: pos + fz.start, to: pos + fz.end, prio: fz.prio, raw: line.slice(fz.start, fz.end), fuzzy: true, attached: !!fz.attached });
          }
        }
      }
    }
    if (nl === len) break;
    pos = nl + 1;
    lineNo++;
  }
  return tokens;
}
function taskPriority(raw, inTodos = false) {
  const clean = stripCr(raw);
  const a = analyzePriorityLine(clean, inTodos);
  if (a) return a.prio;
  const m = PRIO_TAG_RE.exec(stripInlineCode(clean));
  return m ? m[1].toUpperCase() : "";
}
function toPriority(raw, prio, bareTask = false) {
  return withLineCr(raw, (clean) => {
    const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(clean);
    if (!m) return clean;
    let [, head, rest] = m;
    const st = STAMP_RE.exec(rest);
    if (st) {
      head += st[0];
      rest = rest.slice(st[0].length);
    }
    const cb = CHECKBOX_RE.exec(rest);
    if (cb) {
      head += cb[0];
      rest = rest.slice(cb[0].length);
    }
    const ps = prioShort(rest, MAIN_KW_RE);
    if (ps) rest = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
    const kw = MAIN_KW_FULL_RE.exec(rest);
    if (kw) {
      head += kw[0];
      rest = rest.slice(kw[0].length);
    }
    if (kw || cb || bareTask) {
      for (let i = 0; i < 3; i++) {
        const lm = PRIO_LEAD_PART_RE.exec(rest);
        if (!lm) break;
        head += lm[0];
        rest = rest.slice(lm[0].length);
      }
      if (!PRIO_TAG_RE.test(stripInlineCode(rest))) {
        const fp = stripFuzzyPrioLead(rest);
        if (fp) rest = fp.rest;
      }
    }
    const codeRanges = inlineCodeRanges(rest);
    rest = rest.replace(PRIO_TAG_G_RE, (tag, _p, off) => inRanges(off, off + tag.length, codeRanges) ? tag : "").replace(/\s{2,}/g, " ").trimStart();
    const target = ["A", "B", "C"].includes(String(prio || "").toUpperCase()) ? String(prio).toUpperCase() : "";
    return target ? `${head}[#${target}]${rest ? " " + rest : ""}` : `${head}${rest}`;
  });
}
var PRIO_MARKER_CACHE = /* @__PURE__ */ new Map();
var escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function compilePriorityMarkers(markersInput) {
  const tokens = Array.isArray(markersInput) ? markersInput.map((x) => String(x || "").trim()).filter(Boolean) : splitList(markersInput);
  const key = tokens.join("\0");
  if (PRIO_MARKER_CACHE.has(key)) return PRIO_MARKER_CACHE.get(key);
  const compiled = tokens.map((token) => {
    const esc = escapeRegex(token);
    const needsBoundary = /^[\x21-\x7e]+$/.test(token) || token.startsWith("#");
    return needsBoundary ? {
      token,
      needsBoundary: true,
      testRe: new RegExp(`(?:^|\\s)${esc}(?=$|\\s)`),
      stripRe: new RegExp(`(^|\\s)${esc}(?=$|\\s)`, "g")
    } : {
      token,
      needsBoundary: false,
      testRe: null,
      stripRe: new RegExp(esc, "g")
    };
  });
  if (PRIO_MARKER_CACHE.size >= 32) {
    const oldest = PRIO_MARKER_CACHE.keys().next().value;
    if (oldest !== void 0) PRIO_MARKER_CACHE.delete(oldest);
  }
  PRIO_MARKER_CACHE.set(key, compiled);
  return compiled;
}
function hasPriorityMarker(text, compiledMarkers) {
  const s = String(text || "");
  if (!s || !compiledMarkers?.length) return false;
  return compiledMarkers.some((m) => m.testRe ? m.testRe.test(s) : s.includes(m.token));
}
function stripPriorityMarkers(text, compiledMarkers) {
  let out = String(text || "");
  if (!out || !compiledMarkers?.length) return out;
  for (const m of compiledMarkers) {
    out = m.needsBoundary ? out.replace(m.stripRe, "$1") : out.replace(m.stripRe, "");
  }
  return out.replace(/\s+/g, " ").trim();
}

// src/core/journal-edits.js
function withProgress(raw, pct) {
  return withLineCr(raw, (s) => {
    const p = `${Math.max(0, Math.min(100, Math.round(pct)))}%`, swap = (re) => s.replace(re, (x) => x.replace(/\S[\s\S]*$/, p));
    const h = progMatch(s);
    if (h) return h.cn ? s.replace(h.re, p) : swap(h.re);
    const tail = /(?:\s+(?:\^[\w-]+|%%[^%]*%%|←\s*\S+))+\s*$/.exec(s);
    return tail ? `${s.slice(0, tail.index)} ${p}${s.slice(tail.index)}` : `${s.replace(/\s+$/, "")} ${p}`;
  });
}
function stripProgressClean(raw) {
  return withLineCr(raw, (s) => {
    const lead = (/^\s*/.exec(s) || [""])[0];
    const tail = s.slice(lead.length);
    return lead + stripProgress(tail).replace(/ {2,}/g, " ").trimEnd();
  });
}
function splitTask(raw) {
  const s = String(raw ?? "");
  const cr = s.endsWith("\r") ? "\r" : "";
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(cr ? s.slice(0, -1) : s);
  if (!m) return null;
  let [, prefix, rest] = m;
  const st = STAMP_RE.exec(rest);
  if (st) {
    prefix += st[0];
    rest = rest.slice(st[0].length);
  }
  const cb = CHECKBOX_RE.exec(rest);
  if (cb) rest = rest.slice(cb[0].length);
  const ps = prioShort(rest, SHORT_KW_RE);
  if (ps) rest = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
  const kw = KEYWORD_RE.exec(rest);
  if (kw) rest = rest.slice(kw[0].length);
  const kwUpper = kw ? kw[1].toUpperCase() : null;
  const kwCanon = kwUpper ? canonKw(kwUpper) : null;
  if ((kw || cb) && !PRIO_TAG_RE.test(stripInlineCode(rest))) {
    const fp = stripFuzzyPrioLead(rest);
    if (fp) rest = fp.rest;
  }
  const leads = [];
  if (kw || cb) {
    let lm;
    while (lm = /^(🤖|\[#[ABC]\])\s*/i.exec(rest)) {
      leads.push(lm[1].startsWith("[#") ? lm[1].toUpperCase() : lm[1]);
      rest = rest.slice(lm[0].length);
    }
  }
  let since = null, range = null;
  if (kw && kwCanon !== "TODO") {
    const rg = /^(\d{1,2}[:：]\d{2}\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})\s*/.exec(rest);
    if (rg) {
      range = rg[1];
      rest = rest.slice(rg[0].length);
    } else {
      const tm = /^(\d{1,2})[:：](\d{2})(?![\d:：]|\s*[-–~～到至])\s*/.exec(rest);
      if (tm) {
        if (kwCanon !== "DONE") since = `${pad(+tm[1])}:${tm[2]}`;
        rest = rest.slice(tm[0].length);
      }
    }
  }
  if (leads.length) rest = `${leads.join(" ")} ${rest}`;
  return { prefix, rest, since, range, kw: kwUpper, cb: cb ? cb[1] : null, cr };
}
function toDoing(raw, nowStr = currentClockHHMM()) {
  const p = splitTask(raw);
  return p ? `${p.prefix}DOING ${nowStr} ${p.rest}${p.cr}` : raw;
}
function toDone(raw, since, end) {
  const p = splitTask(stripProgressClean(raw));
  return p ? `${p.prefix}DONE ${p.since ?? since}-${end} ${p.rest}${p.cr}` : raw;
}
function toTodo(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}TODO ${p.rest}${p.cr}` : raw;
}
function toPaused(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}PAUSED ${p.rest}${p.cr}` : raw;
}
function toKeyword(raw, kw, nowStr = currentClockHHMM(), { hasClock = false, since = "", isToday = true } = {}) {
  const p0 = splitTask(raw);
  if (!p0) return raw;
  const target = String(kw || "TODO").toUpperCase();
  if (p0.kw && canonKw(p0.kw) === canonKw(target)) return raw;
  if (target === "DOING") return isToday ? `${p0.prefix}DOING ${nowStr} ${p0.rest}${p0.cr}` : `${p0.prefix}DOING ${p0.rest}${p0.cr}`;
  if (target === "DONE") {
    const p = splitTask(stripProgressClean(raw)) || p0;
    if (!hasClock && p.range) return `${p.prefix}DONE ${p.range} ${p.rest}${p.cr}`;
    if (!isToday) return `${p.prefix}DONE ${p.rest}${p.cr}`;
    const wasDoing = canonKw(p.kw || checkboxToKw(p.cb) || "") === "DOING";
    const startStamp = p.since || (wasDoing ? since : "");
    const stamp = !hasClock && startStamp && startStamp !== nowStr ? `${startStamp}-${nowStr}` : nowStr;
    return `${p.prefix}DONE ${stamp} ${p.rest}${p.cr}`;
  }
  return `${p0.prefix}${target} ${p0.rest}${p0.cr}`;
}
function cycleUpNextStatus(raw, origRaw = null, nowStr = currentClockHHMM(), opts = {}) {
  const p = splitTask(raw);
  if (!p) return { nextRaw: raw, nextKw: null, origRaw };
  const cur = canonKw(p.kw || checkboxToKw(p.cb) || "TODO");
  if (cur === "DONE") {
    return { nextRaw: toKeyword(raw, "SUSPENDED", nowStr), nextKw: "SUSPENDED", origRaw: origRaw ?? raw };
  }
  if (cur === "SUSPENDED") {
    if (origRaw != null) {
      const op = splitTask(origRaw);
      const okw = canonKw(op?.kw || checkboxToKw(op?.cb) || "TODO");
      return { nextRaw: origRaw, nextKw: okw, origRaw: null };
    }
    return { nextRaw: toKeyword(raw, "TODO", nowStr), nextKw: "TODO", origRaw: null };
  }
  return { nextRaw: toKeyword(raw, "DONE", nowStr, opts), nextKw: "DONE", origRaw: raw };
}
var KW_LINE_RE = new RegExp(`^(${KW_ALT})(?=\\s|$)\\s*`);
function kwLine(raw) {
  let s = stripCr(raw).replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/^\s+/, "").replace(STAMP_RE, "");
  if (getHooks().shouldSkipKwLine?.(s)) return null;
  let kw = "";
  const cb = CHECKBOX_RE.exec(s);
  if (cb) {
    kw = checkboxToKw(cb[1]) || "";
    s = s.slice(cb[0].length);
  }
  const ps = prioShort(s, SHORT_KW_RE);
  if (ps) s = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
  const m = KW_LINE_RE.exec(s);
  if (m) {
    kw = m[1].toUpperCase();
    s = s.slice(m[0].length);
  }
  if ((cb || m) && !PRIO_TAG_RE.test(stripInlineCode(s))) {
    const fp = stripFuzzyPrioLead(s);
    if (fp) s = fp.rest;
  }
  s = s.replace(/^\[#[ABC]\]\s*/i, "").replace(/^\d{1,2}[:：]\d{2}(?:\s*[-–~～]\s*\d{1,2}[:：]\d{2})?\s*/, "").replace(/^\[#[ABC]\]\s*/i, "").trim();
  if (!s || isMarkText(s)) return null;
  return { kw, body: s };
}
function kwSnapshot(content) {
  const out = /* @__PURE__ */ new Map();
  let inCode = false, count = 0;
  for (const raw of splitLines(content)) {
    if (/^\s*(```|~~~)/.test(raw)) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !raw.trim() || ++count > 6e3) continue;
    const r = kwLine(raw);
    if (r) out.set(r.body, out.has(r.body) ? null : r.kw);
  }
  return out;
}
function kwLineChange(oldRaw, newRaw) {
  const a = kwLine(oldRaw), b = kwLine(newRaw);
  if (!a || !b || a.kw === b.kw) return null;
  if (a.body === b.body) return { body: b.body, from: a.kw, to: b.kw };
  if (!a.kw && b.kw && a.body.endsWith(b.body)) {
    const typed = a.body.slice(0, a.body.length - b.body.length).trim();
    if (typed && b.kw.startsWith(b.kw === "TODO" ? typed.toUpperCase() : typed)) return { body: b.body, from: "", to: b.kw };
  }
  return null;
}
function kwChanges(prev, cur) {
  const out = [];
  for (const [body, kw] of cur) {
    const was = prev.get(body);
    if (kw !== null && was !== void 0 && was !== null && was !== kw) out.push({ body, from: was, to: kw });
  }
  return out;
}
var kwCue = (changes) => changes.map((c) => c.to ? KW_SOUND[c.to] || "CLEAR" : "CLEAR").sort((a, b) => KW_RANK.indexOf(a) - KW_RANK.indexOf(b))[0] || "";
function stepProgressLine(raw, delta = 25, nowStr = void 0, opts = {}) {
  const k = kwLine(raw);
  const p0 = splitTask(raw);
  const kwUp = String(k?.kw || p0?.kw || "").toUpperCase();
  const isDone = classifyTaskKw(kwUp || checkboxToKw(p0?.cb)).isTerminal;
  const cur = parseProgress(raw);
  const curPct = cur != null ? Math.round(cur * 100) : 0;
  if (isDone) return { nextRaw: raw, nextPct: 100, done: true, changed: false };
  const d = Math.round(Number(delta) || 0);
  if (d === 0) return { nextRaw: raw, nextPct: curPct, done: false, changed: false };
  const s = Math.max(1, Math.min(100, Math.abs(d)));
  if (d < 0) {
    if (cur == null || curPct <= 0) return { nextRaw: raw, nextPct: 0, done: false, changed: false };
    const prevPct = Math.max(0, (Math.ceil(curPct / s) - 1) * s);
    const nextRaw2 = prevPct <= 0 ? stripProgressClean(raw) : withProgress(raw, prevPct);
    return { nextRaw: nextRaw2, nextPct: prevPct, done: false, changed: nextRaw2 !== raw };
  }
  const nextPct = Math.min(100, (Math.floor(curPct / s) + 1) * s);
  if (nextPct >= 100) {
    const now = nowStr || currentClockHHMM();
    const nextRaw2 = toKeyword(raw, "DONE", now, opts);
    return { nextRaw: nextRaw2, nextPct: 100, done: true, changed: nextRaw2 !== raw };
  }
  const nextRaw = withProgress(raw, nextPct);
  return { nextRaw, nextPct, done: false, changed: nextRaw !== raw };
}
function advanceProgressLine(raw, step = 25, nowStr = void 0) {
  return stepProgressLine(raw, Math.abs(Number(step) || 25), nowStr);
}
function markDone(raw, now) {
  const p = splitTask(stripProgressClean(raw));
  return !p ? raw : p.since ? `${p.prefix}DONE ${p.since}-${now} ${p.rest}${p.cr}` : `${p.prefix}DONE ${now} ${p.rest}${p.cr}`;
}
function markUndone(raw) {
  const p = splitTask(raw);
  return p ? `${p.prefix}TODO ${p.rest.replace(/^\d{1,2}[:：]\d{2}(?:\s*[-–~～]\s*\d{1,2}[:：]\d{2})?\s*/, "")}${p.cr}` : raw;
}
function planDone(raw, done, day) {
  return withLineCr(raw, (clean) => {
    let s = clean.replace(/\s*✅\uFE0F?\s*\d{4}-\d{2}-\d{2}/u, "");
    s = s.replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[[ xX]\]/, (x, a) => `${a}[${done ? "x" : " "}]`).replace(/^(\s*(?:[-*+]|\d+[.)])\s+)(?:[Tt][Oo][Dd][Oo]|DOING|DONE)\s+/, (x, a) => `${a}${done ? "DONE" : "TODO"} `);
    return done ? `${s.replace(/\s+$/, "")} ✅ ${day}` : s;
  });
}
var OPEN_TASK_RE = /^(\s*(?:[-*+]|\d+[.)])\s+(?:\*\*\d{1,2}[:：]\d{2}\*\*\s*)?)([Tt][Oo][Dd][Oo]|LATER|\[ \])\s+(.*)$/;
var todoDone = (raw) => withLineCr(raw, (s) => s.replace(OPEN_TASK_RE, (x, a, k, rest) => `${a}${k === "[ ]" ? "[x]" : "DONE"} ${rest}`));
function formatEntryRange(start, end) {
  const s = Math.round(start);
  const e = Math.round(end);
  const startStr = clock(s);
  const endStr = s < 1440 && e === 1440 ? "24:00" : clock(e);
  return `${startStr}-${endStr}`;
}
function formatSpiralEntryLine({ mode = "scheduled", title = "", start = null, end = null, duration = null, priority = "" } = {}) {
  const clean = String(title || "").replace(/[\r\n]+/g, " ").trim();
  if (!clean) return "";
  const pUp = String(priority || "").trim().toUpperCase();
  const prio = pUp === "A" || pUp === "B" || pUp === "C" ? `[#${pUp}] ` : "";
  if (mode === "todo") {
    const d = Number(duration);
    const suffix = Number.isFinite(d) && d > 0 && parseDuration(clean) == null ? ` ${durTag(d)}` : "";
    return `- TODO ${prio}${clean}${suffix}`;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || !(end > start)) return "";
  const rangeStr = formatEntryRange(start, end);
  if (mode === "event") return `- ${rangeStr} ${clean}`;
  if (mode === "done") return `- DONE ${prio}${rangeStr} ${clean}`;
  return `- TODO ${prio}${rangeStr} ${clean}`;
}
function appendJournalEntryLine(lines, line) {
  if (!Array.isArray(lines) || !String(line || "").trim()) return 0;
  if (lines.length === 1 && !String(lines[0] || "").trim()) {
    lines[0] = line;
    return 1;
  }
  let insertAt = lines.length;
  while (insertAt > 0 && !String(lines[insertAt - 1] || "").trim()) insertAt--;
  let inCode = false;
  for (let i = 0; i < insertAt; i++) {
    if (/^\s*(?:```|~~~)/.test(lines[i])) inCode = !inCode;
  }
  if (inCode) insertAt = lines.length;
  if (insertAt > 0 && String(lines[insertAt - 1] || "").trim() === "---") {
    lines.splice(insertAt, 0, "");
    insertAt++;
  }
  lines.splice(insertAt, 0, line);
  return 1;
}

// src/core/journal.js
var LINK_LINE_RE = /^\s*[-*+]\s+🔗/;
var SID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
var claudeLink = (sid) => `claude://resume?session=${sid}`;
function linkLine(indent, agent, title, sid) {
  const name = String(title || "").replace(/[[\]()`\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40) || t("journal.session");
  if (agent === "dsh") return `${indent}- 🔗 [DeepSeek Harness：${name}](dsh://open) \`${sid}\``;
  return agent === "claude" ? `${indent}- 🔗 [Claude：${name}](${claudeLink(sid)})` : `${indent}- 🔗 ${agent === "codex" ? "Codex" : agent === "workbuddy" ? "WorkBuddy" : agent === "antigravity" ? "Antigravity" : agent}：${name} \`${sid}\``;
}
function parseLink(line) {
  if (!LINK_LINE_RE.test(line)) return null;
  const m = SID_RE.exec(line);
  if (!m) return null;
  const agent = /🔗\s*\[?\s*Codex/i.test(line) ? "codex" : /🔗\s*\[?\s*WorkBuddy/i.test(line) ? "workbuddy" : /🔗\s*\[?\s*(DeepSeek Harness|DSH)/i.test(line) ? "dsh" : /🔗\s*\[?\s*Antigravity/i.test(line) ? "antigravity" : "claude";
  return { sid: m[0], agent };
}
function childMark(lines, n, pick) {
  const base = indW(lines[n]);
  let child = -1;
  for (let i = n + 1; i < lines.length && i <= n + 40; i++) {
    if (!lines[i].trim()) continue;
    const w = indW(lines[i]);
    if (w <= base) break;
    if (child < 0) child = w;
    if (w !== child) continue;
    const l = pick(lines[i]);
    if (l) return { line: i, ...l };
  }
  return null;
}
function linkUnder(lines, n) {
  return childMark(lines, n, parseLink);
}
function markOwner(lines, i) {
  const ind = indW(lines[i]);
  for (let j = i - 1; j >= 0; j--) if (lines[j].trim() && LIST_RE.test(lines[j]) && indW(lines[j]) < ind) return j;
  return -1;
}
function parseClock(s, cfg) {
  const raw = String(s || "");
  const hasAdMarker = /<!--\s*ad-clock:[a-f0-9]+\s*-->/.test(raw);
  const clean = raw.replace(/\s*<!--[\s\S]*?-->\s*/g, " ").replace(/\s+\^[\w-]+\s*$/, "").trim();
  const segs = [];
  for (const m of clean.matchAll(/(\d{1,2})[:：](\d{2})\s*(?:[–—~～-]|到|至)\s*(\d{1,2})[:：](\d{2})/g)) {
    if (!validToken(m[1], m[2]) || !validToken(m[3], m[4])) continue;
    const a = normalize(+m[1] * 60 + +m[2], cfg);
    let b = normalize(+m[3] * 60 + +m[4], cfg);
    if (b < a) b += 1440;
    if (b > a) segs.push([a, b]);
  }
  const tm = /(?:共|\btotal)\s*(?:(\d+)\s*(?:h|小时))?\s*(?:(\d+)\s*(?:m|min|分钟?))?/i.exec(clean);
  let total = tm && (tm[1] || tm[2]) ? (+tm[1] || 0) * 60 + (+tm[2] || 0) : null;
  if (!segs.length && total == null && !/\d{1,2}[:：]\d{2}/.test(clean)) {
    const dm = /^⏱\uFE0F?\s*(?:共|\btotal)?\s*(.+)$/i.exec(clean);
    const parsedDur = dm ? parseDuration(dm[1]) : null;
    if (parsedDur > 0) total = parsedDur;
  }
  if (!segs.length && !(total > 0)) return null;
  const sm = /\]\([^)]*?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})[^)]*\)/.exec(clean);
  const tail = clean.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").split(/\s[·•]\s/).pop().trim();
  const who = /\d/.test(tail) || tail.startsWith("⏱") ? "" : tail;
  const km = /([\d.]+)\s*([kKmM]?)\s*tok\b/.exec(clean);
  const tok = km ? Math.round(+km[1] * ({ k: 1e3, m: 1e6 }[km[2].toLowerCase()] || 1)) : null;
  const parsedSegs = unionSegs(segs);
  const isAgent = hasAdMarker || Boolean(who);
  const clockMin = total != null ? total : Math.round(unionMin(parsedSegs));
  return {
    segs: parsedSegs,
    total,
    who,
    tok,
    sid: sm ? sm[1] : "",
    partial: /^⏱\uFE0F?\s*…/.test(clean),
    isAgent,
    humanSegs: isAgent ? [] : parsedSegs,
    aiSegs: isAgent ? parsedSegs : [],
    humanMin: isAgent ? 0 : clockMin,
    aiMin: isAgent ? clockMin : 0
  };
}
function mergeClockEntries(a, b) {
  const segs = unionSegs([...a.segs || [], ...b.segs || []]);
  const overlaps = (a.segs || []).some(([x1, x2]) => (b.segs || []).some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  let total = null;
  if (a.total != null || b.total != null) {
    if (!overlaps) total = (a.total != null ? a.total : Math.round(unionMin(a.segs || []))) + (b.total != null ? b.total : Math.round(unionMin(b.segs || [])));
    else total = Math.round(unionMin(segs));
  }
  const whos = [];
  for (const raw of [a.who, b.who]) {
    for (const part of String(raw || "").split(/\s*\/\s*/)) {
      const trimmed = part.trim();
      if (trimmed && !whos.includes(trimmed)) whos.push(trimmed);
    }
  }
  const tok = a.tok != null || b.tok != null ? (a.tok || 0) + (b.tok || 0) : null;
  const humanA = a.humanSegs || (a.isAgent ? [] : a.segs || []);
  const humanB = b.humanSegs || (b.isAgent ? [] : b.segs || []);
  const aiA = a.aiSegs || (a.isAgent ? a.segs || [] : []);
  const aiB = b.aiSegs || (b.isAgent ? b.segs || [] : []);
  const humanSegs = unionSegs([...humanA, ...humanB]);
  const aiSegs = unionSegs([...aiA, ...aiB]);
  const hOverlap = humanA.some(([x1, x2]) => humanB.some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  const aOverlap = aiA.some(([x1, x2]) => aiB.some(([y1, y2]) => Math.min(x2, y2) > Math.max(x1, y1)));
  const humanMin = hOverlap ? Math.round(unionMin(humanSegs)) : (a.humanMin ?? (!a.isAgent ? a.total ?? Math.round(unionMin(humanA)) : 0)) + (b.humanMin ?? (!b.isAgent ? b.total ?? Math.round(unionMin(humanB)) : 0));
  const aiMin = aOverlap ? Math.round(unionMin(aiSegs)) : (a.aiMin ?? (a.isAgent ? a.total ?? Math.round(unionMin(aiA)) : 0)) + (b.aiMin ?? (b.isAgent ? b.total ?? Math.round(unionMin(aiB)) : 0));
  return { segs, total, who: whos.join(" / "), tok, sid: a.sid || b.sid || "", partial: Boolean(a.partial || b.partial), isAgent: Boolean(a.isAgent && b.isAgent), humanSegs, aiSegs, humanMin, aiMin };
}
function parseStatusPrefix(s, kwRe = KEYWORD_RE, shortRe = SHORT_KW_RE) {
  let stamp = null, cb = null, kw = null, prio = null;
  for (let i = 0; i < 3; i++) {
    let m;
    if (!stamp && (m = STAMP_RE.exec(s))) {
      stamp = m;
      s = s.slice(m[0].length);
      continue;
    }
    if (!cb && (m = CHECKBOX_RE.exec(s))) {
      cb = m;
      s = s.slice(m[0].length);
      continue;
    }
    if (!kw) {
      const ps = prioShort(s, shortRe);
      if (ps) {
        prio = ps.prio;
        s = `${ps.kw} [#${ps.prio}] ${ps.rest}`;
      }
    }
    if (!kw && (m = kwRe.exec(s))) {
      kw = m;
      s = s.slice(m[0].length);
      continue;
    }
    break;
  }
  const kwName = kw ? kw[1].toUpperCase() : cb ? checkboxToKw(cb[1]) : null;
  if (kwName && !prio) {
    const tm = PRIO_TAG_RE.exec(stripInlineCode(s));
    if (tm) prio = tm[1].toUpperCase();
    else {
      const fp = stripFuzzyPrioLead(s);
      if (fp) {
        prio = fp.prio;
        s = fp.rest;
      }
    }
  }
  return { rest: s, stamp, cb, kw, kwName, prio };
}
var GUESS_FORMATS = ["YYYY-MM-DD", "YYYY_MM_DD", "YYYYMMDD", "YYYY.MM.DD", "YYYY年MM月DD日", "YYYY年M月D日", "YYYY/MM/YYYY-MM-DD", "YYYY/YYYY-MM-DD", "YYYY-MM/YYYY-MM-DD", "YYYY/MM/DD"];
function formatRegex(fmt) {
  const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let out = "", last = 0;
  for (const mt of fmt.matchAll(FMT_TOKEN_RE)) {
    out += esc(fmt.slice(last, mt.index));
    const tk = mt[0];
    out += tk[0] === "[" ? esc(tk.slice(1, -1)) : tk === "YYYY" ? "\\d{4}" : tk === "M" || tk === "D" ? "\\d{1,2}" : "\\d{2}";
    last = mt.index + tk.length;
  }
  return new RegExp("^" + out + esc(fmt.slice(last)) + "$");
}
var _jdet = null;
function detectJournal(app, cfg) {
  const auto = cfg.journalAuto !== false;
  const key = `${auto}|${cfg.folder}|${cfg.format}`;
  if (_jdet && _jdet.app === app && _jdet.key === key && Date.now() - _jdet.at < 6e4) return _jdet;
  let hit = null;
  if (auto) {
    try {
      const dn = app?.internalPlugins?.getPluginById?.("daily-notes");
      if (dn?.enabled) hit = { folder: trimSlash(dn.instance?.options?.folder), format: String(dn.instance?.options?.format || "YYYY-MM-DD"), from: t("journal.obsidian_daily_notes") };
    } catch {
    }
    if (!hit) {
      try {
        const pn = app?.plugins?.plugins?.["periodic-notes"]?.settings?.daily;
        if (pn?.enabled) hit = { folder: trimSlash(pn.folder), format: String(pn.format || "YYYY-MM-DD"), from: "Periodic Notes" };
      } catch {
      }
    }
    if (!hit) {
      let files = [];
      try {
        files = (app?.vault?.getFiles?.() || []).map((f) => f.path.replace(/\.md$/, ""));
      } catch {
        files = [];
      }
      if (files.length) {
        const set = new Set(files), cands = [];
        for (const fmt of GUESS_FORMATS) {
          const re = formatRegex(fmt), byDir = /* @__PURE__ */ new Map();
          for (const p of files) {
            const cut = p.lastIndexOf("/");
            const name = cut < 0 ? p : p.slice(cut + 1);
            if (!re.test(name)) continue;
            const dir = cut < 0 ? "" : p.slice(0, cut);
            byDir.set(dir, (byDir.get(dir) || 0) + 1);
          }
          for (const [dir, n] of byDir) cands.push({ fmt, dir, n });
        }
        const now = /* @__PURE__ */ new Date();
        for (const c of cands) c.recent = [0, 1, 2].filter((i) => set.has(joinFolder(c.dir, fmtDate(new Date(now.getTime() - i * 864e5), c.fmt)))).length;
        cands.sort((a, b) => b.recent - a.recent || b.n - a.n);
        const best = cands[0];
        if (best && (best.recent > 0 || best.n >= 3)) {
          hit = {
            folder: best.dir,
            format: best.fmt,
            from: t("journal.date_named_notes_in_tpl", {
              v0: best.dir || t("journal.vault_root"),
              v1: best.n
            })
          };
        }
      }
    }
  }
  const fallbackFolder = trimSlash(cfg.folder);
  const out = {
    folder: hit ? hit.folder : fallbackFolder,
    format: hit ? hit.format : String(cfg.format || "").trim() || "YYYY-MM-DD",
    from: hit ? hit.from : auto ? t("journal.default") : t("journal.set_manually")
  };
  _jdet = { ...out, key, app, at: Date.now() };
  return _jdet;
}
var SLEEP_EVENT_LABEL = /^(?:[😴🛏🛌]\uFE0F?\s*)?(?:睡觉|睡眠|sleep)(?:$|\s*[（(：:])/iu;
var AD_RECORD_RE = /<!--\s*ad-(?:turn|summary(?:-pending)?|cont):[^>]*-->/i;
var isAbsorbableSubstep = (child, strictTopLevel, ownMeta = null) => {
  if (!child || child.kind !== "task" || child.auto) return false;
  const own = ownMeta?.get(child.line);
  const childOwnDoing = own ? own.doing : Boolean(child.doing);
  return Boolean(
    !childOwnDoing && !child.actual && !child.clock && child.priority !== "A" && (strictTopLevel || !child.explicitDur)
  );
};
function applyParentSubsteps(parent, absorbed, ownMeta = null) {
  if (!absorbed.length) return;
  const done = absorbed.filter((c) => (ownMeta?.get(c.line)?.state ?? c.state) === "done").length;
  const total = absorbed.length;
  parent.substeps = { done, total };
  if (parent.state === "open" && parent.progress == null && done > 0) {
    parent.derivedProgress = done / total;
    parent.progress = Math.min(0.95, parent.derivedProgress);
  }
}
function annotateTaskHierarchy(items, cfg, ownMeta = null) {
  const topLevelOnly = cfg?.topLevelBudgetOnly === true;
  if (topLevelOnly) {
    for (let i = 0; i < items.length; i++) {
      const t2 = items[i];
      if (t2.indent !== 0 || t2.kind !== "task" || t2.auto || t2.state !== "open" && t2.state !== "done") continue;
      const absorbed = [];
      let skipIndent = null;
      for (let j = i + 1; j < items.length && items[j].indent > t2.indent; j++) {
        const ch = items[j];
        if (skipIndent != null && ch.indent <= skipIndent) skipIndent = null;
        if (skipIndent != null) continue;
        if (ch.auto) {
          skipIndent = ch.indent;
          continue;
        }
        if (isAbsorbableSubstep(ch, true, ownMeta)) {
          ch.substep = true;
          ch.substepOf = t2.line;
          absorbed.push(ch);
        }
      }
      applyParentSubsteps(t2, absorbed, ownMeta);
    }
    return;
  }
  items.forEach((tItem, i) => {
    if (tItem.kind !== "task" || tItem.state !== "open" || tItem.explicitDur === true || tItem.startedAt != null) return;
    for (let j = i + 1; j < items.length && items[j].indent > tItem.indent; j++) {
      if (items[j].kind === "task" && !items[j].auto) {
        tItem.container = true;
        break;
      }
    }
  });
  for (let i = items.length - 1; i >= 0; i--) {
    const t2 = items[i];
    const budgetedParent = t2.explicitDur === true || t2.state === "done" && (Boolean(t2.actual) || Boolean(t2.clock));
    if (t2.kind !== "task" || t2.state !== "open" && t2.state !== "done" || t2.auto || t2.container || t2.substep || !budgetedParent) continue;
    const absorbed = [];
    let skipIndent = null;
    for (let j = i + 1; j < items.length && items[j].indent > t2.indent; j++) {
      const ch = items[j];
      if (skipIndent != null && ch.indent <= skipIndent) skipIndent = null;
      if (skipIndent != null) continue;
      if (ch.auto) {
        skipIndent = ch.indent;
        continue;
      }
      if (ch.substep) continue;
      if (isAbsorbableSubstep(ch, false, ownMeta)) {
        ch.substep = true;
        ch.substepOf = t2.line;
        absorbed.push(ch);
      } else if (ch.kind === "task") {
        skipIndent = ch.indent;
      }
    }
    applyParentSubsteps(t2, absorbed, ownMeta);
  }
}
function parseJournal(content, cfg) {
  const prioMatchers = compilePriorityMarkers(cfg.priorityMarkers);
  const sleepCutoff = matchSchedulePreset(cfg)?.id === "late" ? journalDayCutoff(cfg) * 60 : 0;
  const items = [];
  const ownMeta = /* @__PURE__ */ new Map();
  const lines = withTodos(splitLines(content));
  const anc = [];
  const nodeAnc = [];
  let droppedIndent = null;
  let inCode = false;
  const lineFilters = (getHooks().journalLineSkip || []).map((fn) => fn());
  lines.forEach((raw, line) => {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    const lm = LIST_RE.exec(raw);
    if (!lm) {
      if (raw.trim() && !BLOCK_ID_RE.test(raw)) {
        anc.length = 0;
        nodeAnc.length = 0;
        droppedIndent = null;
      }
      return;
    }
    let s = lm[2];
    const indent = lm[1].replace(/\t/g, "    ").length;
    while (nodeAnc.length && nodeAnc[nodeAnc.length - 1].indent >= indent) nodeAnc.pop();
    const underItem = nodeAnc.some((a) => a.kind === "task" || a.kind === "event");
    if (droppedIndent != null && indent <= droppedIndent) droppedIndent = null;
    for (const shouldSkip of lineFilters) {
      if (shouldSkip(s, indent)) return;
    }
    if (s.startsWith("🔗") || s.startsWith("💬") || s.startsWith("📋") || s.startsWith("❓") || isSubMark(s) || isGoal(s) || AD_RECORD_RE.test(s)) return;
    if (s.startsWith("⏱")) {
      if (droppedIndent != null && indent > droppedIndent) return;
      const c = parseClock(s, cfg);
      if (c) {
        for (let j = items.length - 1; j >= 0; j--) if (items[j].indent < indent) {
          const owner = items[j];
          if (owner.kind === "task" || owner.kind === "event") {
            owner.clock = owner.clock ? mergeClockEntries(owner.clock, c) : c;
            if (!c.isAgent) owner.hasManualClock = true;
            if (owner.kind === "task" && owner.state === "done" && !owner.auto && owner.est == null && owner.explicitDur && !owner.actual) owner.est = owner.dur;
            if (owner.kind === "task" && owner.clock?.segs?.length && (owner.auto || !isCarriedOverLabel(owner.label))) {
              const clockMin = Math.max(1, owner.clock.total != null ? owner.clock.total : Math.round(unionMin(owner.clock.segs)));
              if (owner.actual || owner._clockOverrodeActual) {
                delete owner.actual;
                owner._clockOverrodeActual = true;
                owner.explicitDur = false;
                owner.dur = clockMin;
                owner.doneAt = owner.clock.segs.at(-1)[1];
              }
              if (owner.aiSpan || owner._clockOverrodeAiSpan) {
                delete owner.aiSpan;
                owner._clockOverrodeAiSpan = true;
                if (!owner.explicitDur) owner.dur = clockMin;
              }
            }
          }
          break;
        }
      }
      return;
    }
    const p = parseStatusPrefix(s);
    s = p.rest;
    const stamp = p.stamp && validToken(p.stamp[1], p.stamp[2]) ? normalize(tokenMinutes(p.stamp[1], p.stamp[2]), cfg) : null;
    let kwName = p.kwName;
    let { state, doing, suspended, paused, agentKw } = classifyTaskKw(kwName);
    if (p.kwName) s = s.replace(/^\[#[ABC]\]\s*/i, "");
    const ps = stripLinkUrls(s);
    let labelPreview = state === "none" ? s : stripProgress(s);
    labelPreview = stripPriorityMarkers(labelPreview, prioMatchers);
    labelPreview = cleanLabel(labelPreview) || s.trim();
    const auto = state !== "none" && /^(?:\[#[ABC]\]\s*)*🤖/i.test(s);
    const game = state !== "none" && labelPreview.startsWith(GAME_MARK.trim());
    const selfOverride = state !== "none" && KW_STATUS[kwName] !== "todo" ? { line, label: labelPreview, state, kw: kwName, doing, suspended, paused, agentKw } : null;
    if (state !== "none") ownMeta.set(line, { state, doing: !!doing });
    const inherited = stepAnc(anc, indent, selfOverride);
    let inheritedFrom = null, inheritedLabel = null;
    if (shouldInheritAncestorState({ inherited, state, auto })) {
      state = inherited.state;
      kwName = inherited.kw;
      doing = inherited.doing;
      suspended = inherited.suspended;
      paused = inherited.paused;
      agentKw = inherited.agentKw;
      inheritedFrom = inherited.line;
      inheritedLabel = inherited.label;
    }
    if (state === "drop") {
      if (droppedIndent == null || indent < droppedIndent) droppedIndent = indent;
      return;
    }
    const progress = state === "open" ? parseProgress(ps) : null;
    const label = labelPreview;
    const base = { line, indent, label, state, kw: kwName, doing: !!doing, suspended, paused, agentKw, progress, prio: hasPriorityMarker(ps, prioMatchers), ...p.prio ? { priority: p.prio } : {}, stamp, ...auto ? { auto: true } : {}, ...game ? { game: true } : {}, ...inheritedFrom != null ? { inheritedFrom, inheritedLabel } : {} };
    if (state !== "none") {
      const ts = stripLinkUrls(s.replace(/^(?:🤖\s*|\[#[ABC]\]\s*)+/i, ""));
      const erHead = parseEnglishRange(ts);
      const ler = erHead && ts.startsWith(erHead.raw) ? erHead : null;
      const lrRaw = !ler && new RegExp("^" + RANGE_RE.source).exec(ts);
      const lr = lrRaw ? parseRangeMatch(lrRaw) : null;
      const esHead = !ler && !lr ? parseEnglishSingle(ts) : null;
      const les = esHead && ts.startsWith(esHead.raw) ? esHead : null;
      const lsRaw = !ler && !lr && !les && new RegExp("^" + SINGLE_RE.source).exec(ts);
      const ls = lsRaw ? parseSingleMatch(lsRaw) : null;
      const range = ler || lr;
      if (state === "done" && range) {
        let start, end;
        if (game) [start, end] = resolveGameRange(range, cfg);
        else {
          start = normalize(range.start, cfg);
          end = normalize(range.end, cfg);
          if (end <= start) end += 1440;
        }
        const est = game || auto ? null : parseDuration(ts.slice((ler?.raw ?? lrRaw[0]).length));
        items.push({ ...base, kind: "task", dur: end - start, explicitDur: true, doneAt: end, actual: [start, end], est });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      const br = !ler && !lr && state === "done" && /^(\d{1,2})\s*(?:-|–|~|～|到|至)\s*(\d{1,2})(?![\d:：点a-zA-Z]|个?小时|分钟?)/.exec(ts);
      if (br && +br[1] <= 24 && +br[2] <= 24 && +br[1] !== +br[2]) {
        const start = normalize(+br[1] * 60, cfg);
        let end = normalize(+br[2] * 60, cfg);
        if (end <= start) end += 1440;
        items.push({ ...base, kind: "task", dur: end - start, explicitDur: true, doneAt: end, actual: [start, end], est: game || auto ? null : parseDuration(ts.slice(br[0].length)) });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      if (state === "done" && (les || ls != null)) {
        const at = normalize(les ? les.at : ls, cfg);
        const tail = ts.slice(les ? les.raw.length : lsRaw[0].length);
        const parsedDur = auto ? null : parseDuration(tail);
        items.push({ ...base, kind: "task", dur: parsedDur ?? cfg.defaultDur, explicitDur: parsedDur != null, doneAt: at, ...auto ? { est: null } : {} });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
      if (state === "open" && (doing || suspended || paused) && (ler || lr || les || ls != null)) {
        const tailLen = ler ? ler.raw.length : lr ? lrRaw[0].length : les ? les.raw.length : lsRaw[0].length;
        const d = parseDuration(ts.slice(tailLen));
        let span = null;
        if (auto && (ler || lr)) {
          const a = ler ? normalize(ler.start, cfg) : normalize(lr.start, cfg);
          let b = ler ? ler.end >= 1440 ? ler.end : normalize(ler.end, cfg) : normalize(lr.end, cfg);
          if (b < a) b += 1440;
          span = b > a ? [a, b] : null;
        }
        const startedAt = doing ? normalize(ler ? ler.start : lr ? lr.start : les ? les.at : ls, cfg) : void 0;
        items.push({ ...base, kind: "task", dur: d ?? (span ? span[1] - span[0] : cfg.defaultDur), explicitDur: d != null, ...startedAt !== void 0 ? { startedAt } : {}, ...span ? { aiSpan: span } : {} });
        nodeAnc.push({ indent, kind: "task" });
        return;
      }
    }
    if (!(state === "none" && underItem)) {
      const erm = parseEnglishRange(ps);
      const rm = erm ? null : parseRangeMatch(RANGE_RE.exec(ps));
      const eventRange = erm || rm;
      if (eventRange) {
        const morningSleep = eventRange.start < sleepCutoff && eventRange.end >= sleepCutoff && eventRange.end < 1440 && !rm?.explicitNext && SLEEP_EVENT_LABEL.test(label);
        const start = morningSleep ? eventRange.start : normalize(eventRange.start, cfg);
        let end = morningSleep ? eventRange.end : normalize(eventRange.end, cfg);
        if (end <= start) end += 1440;
        items.push({ ...base, kind: "event", start, end, ...morningSleep ? { morningSleep: true } : {} });
        nodeAnc.push({ indent, kind: "event" });
        return;
      }
    }
    if (state === "none") {
      if (stamp !== null) items.push({ ...base, kind: "log", start: stamp });
      nodeAnc.push({ indent, kind: "plain" });
      return;
    }
    const parsedFallbackDur = state === "done" && auto ? null : parseDuration(ps);
    const durVal = parsedFallbackDur ?? cfg.defaultDur;
    const es = parseEnglishSingle(ps);
    if (es) {
      const start = normalize(es.at, cfg);
      items.push({ ...base, kind: "event", start, end: start + durVal, pinned: true });
      nodeAnc.push({ indent, kind: "event" });
      return;
    }
    const singleRaw = SINGLE_RE.exec(ps);
    const single = singleRaw ? parseSingleMatch(singleRaw) : null;
    if (single != null) {
      const start = normalize(single, cfg);
      items.push({ ...base, kind: "event", start, end: start + durVal, pinned: true });
      nodeAnc.push({ indent, kind: "event" });
      return;
    }
    items.push({ ...base, kind: "task", dur: durVal, explicitDur: parsedFallbackDur != null, est: state === "done" ? parsedFallbackDur : null });
    nodeAnc.push({ indent, kind: "task" });
  });
  annotateTaskHierarchy(items, cfg, ownMeta);
  return items;
}
var mainStateOf = (kwName) => classifyTaskKw(kwName).mainState;
function mainTask(raw) {
  const lm = LIST_RE.exec(stripCr(raw));
  if (!lm) return null;
  const p = parseStatusPrefix(lm[2], MAIN_KW_FULL_RE, MAIN_KW_RE);
  if (!p.kwName || p.prio !== "A") return null;
  const auto = /^(?:\[#[ABC]\]\s*)*🤖/i.test(p.rest);
  return { state: mainStateOf(p.kwName), auto, label: cleanLabel(stripProgress(p.rest.replace(/\[#[ABC]\]\s*/gi, ""))) || p.rest.trim() };
}
function mainOf(content) {
  const lines = withTodos(splitLines(content)), blocks = [], over = [];
  const anc = [];
  let cur = null, inCode = false;
  const close = () => {
    if (!cur) return;
    if (cur.tasks.length) blocks.push(cur);
    cur = null;
  };
  lines.forEach((raw, i) => {
    if (/^\s*```/.test(raw)) inCode = !inCode;
    let inherited = null;
    if (!inCode) {
      const lm = LIST_RE.exec(raw);
      if (lm) {
        const ind = lm[1].replace(/\t/g, "    ").length;
        const p = parseStatusPrefix(lm[2], MAIN_KW_FULL_RE, MAIN_KW_RE);
        const selfOverride = p.kwName && KW_STATUS[p.kwName] !== "todo" && !/^TODO(?:FOR|4|2|TO)AI$/.test(p.kwName) ? mainStateOf(p.kwName) : null;
        inherited = stepAnc(anc, ind, selfOverride);
      } else if (raw.trim() && !BLOCK_ID_RE.test(raw)) {
        anc.length = 0;
      }
    }
    let tk = !inCode && mainTask(raw);
    if (tk && shouldInheritAncestorState({ inherited, state: tk.state, auto: tk.auto, isMain: true })) tk = { ...tk, state: inherited };
    if (!inCode && raw.trim() && !/^\s/.test(raw) && !BLOCK_ID_RE.test(raw)) {
      close();
      const lm = LIST_RE.exec(raw);
      if (!lm || /^[-*+]\s+-{3,}\s*$/.test(raw)) return;
      cur = { line: i, tasks: [], label: tk ? tk.label : cleanLabel(stripProgress(lm[2].replace(STAMP_RE, "").replace(/^(?:TODO|DOING|LATER|NOW|PAUSED|WAITING|WAIT|SUSPENDED|DONE)\s+/i, "").replace(CHECKBOX_RE, ""))) || lm[2].trim() };
    }
    if (!cur) return;
    cur.end = i + 1;
    if (tk && tk.state !== "drop") cur.tasks.push({ line: i, ...tk });
  });
  close();
  const done = (ts) => ts.filter((tk) => tk.state === "done").length, tasks = blocks.flatMap((b) => b.tasks);
  for (const b of blocks) {
    b.done = done(b.tasks);
    b.total = b.tasks.length;
  }
  return { blocks, over, tasks, done: done(tasks), total: tasks.length };
}
function markMain(items, M) {
  const a = new Set(M.tasks.map((tk) => tk.line));
  for (const it of items) {
    if (it.kind !== "task" && it.kind !== "event") continue;
    const selfA = a.has(it.line);
    if (selfA) it.mainA = true;
    if (selfA || !(it.auto && it.indent > 0) && M.blocks.some((b) => it.line >= b.line && it.line < b.end)) it.main = true;
  }
  return items;
}
function mainNext(M) {
  const open = M.tasks.filter((tk) => tk.state !== "done" && tk.state !== "failed");
  return open.find((tk) => tk.state === "doing") || open[0] || null;
}
var mainPips = (M) => M.tasks.map((tk) => tk.state === "done" ? "●" : tk.state === "doing" ? "◐" : tk.state === "failed" ? "✕" : "○").join("");
function goalUnder(lines, n) {
  if (!Array.isArray(lines) || n == null || n < 0 || n >= lines.length) return null;
  const base = indW(lines[n]);
  let childTaskIndent = null;
  for (let i = n + 1; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) continue;
    if (BLOCK_ID_RE.test(raw.trim())) continue;
    const w = indW(raw);
    if (w <= base) break;
    if (childTaskIndent != null && w <= childTaskIndent) childTaskIndent = null;
    if (childTaskIndent != null) continue;
    const m = LIST_RE.exec(raw);
    if (m) {
      const g = GOAL_RE.exec(m[2]);
      if (g) return { line: i, text: g[1].replace(/\s+\^[A-Za-z0-9-]+\s*$/, "").trim() };
      const p = parseStatusPrefix(m[2]);
      if (p.kwName) {
        childTaskIndent = w;
        continue;
      }
    }
  }
  return null;
}
function insertGoalLine(lines, targetLine, goal) {
  if (!Array.isArray(lines) || targetLine == null || targetLine < 0 || targetLine >= lines.length || !goal) return false;
  if (goalUnder(lines, targetLine)) return false;
  const childIndent = findDirectChildIndent(lines, targetLine);
  let insertAt = targetLine + 1;
  while (insertAt < lines.length && BLOCK_ID_RE.test(lines[insertAt].trim())) insertAt += 1;
  const goalLine = t("plugin.goal_tpl", { v0: "", v1: goal }).replace(/^\t/, childIndent);
  lines.splice(insertAt, 0, goalLine);
  return true;
}
var MIRROR_EMBED_RE = /^(\s*(?:[-*+]|\d+[.)])\s+)(!\[\[([^\]|#]+)#\^([A-Za-z0-9-]+)(?:\|([^\]]+))?\]\])\s*$/;
function parseMirrorEmbed(line) {
  const m = MIRROR_EMBED_RE.exec(stripCr(line));
  if (!m) return null;
  return {
    prefix: m[1],
    rawEmbed: m[2],
    target: String(m[3] || "").trim(),
    blockId: String(m[4] || "").trim(),
    alias: String(m[5] || "").trim()
  };
}
function applyMirrorLines(content, resolvedByLine) {
  const rawContent = String(content || "");
  const eol = rawContent.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(rawContent);
  const mirrorMap = /* @__PURE__ */ new Map();
  if (!resolvedByLine || typeof resolvedByLine.get !== "function" || !resolvedByLine.size) return { content: rawContent, mirrorMap };
  let inCode = false;
  const out = lines.map((raw, i) => {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      return raw;
    }
    if (inCode || !resolvedByLine.has(i)) return raw;
    const m = parseMirrorEmbed(raw);
    const r = resolvedByLine.get(i);
    if (!m || !r || typeof r.rawLine !== "string" || !r.rawLine.trim()) return raw;
    const cleanRawLine = stripCr(r.rawLine);
    const srcBody = cleanRawLine.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "").replace(/^\s+/, "");
    if (!srcBody) return raw;
    mirrorMap.set(i, {
      path: r.path,
      line: r.line,
      blockId: r.blockId,
      rawLine: cleanRawLine,
      target: m.target,
      alias: m.alias
    });
    return `${m.prefix}${srcBody}`;
  });
  return { content: out.join(eol), mirrorMap };
}
function openTasks(content) {
  const out = [];
  let inCode = false;
  splitLines(content).forEach((raw, line) => {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      return;
    }
    const m = !inCode && OPEN_TASK_RE.exec(raw);
    const rest = m && m[3].replace(/[🛫⏳📅✅➕❌]\uFE0F?\s*\d{4}-\d{2}-\d{2}/gu, "").replace(/[⏫🔼🔽🔺⏬🔁]\uFE0F?/gu, "").trim();
    if (rest) out.push({ line, label: cleanLabel(stripProgress(rest)) || rest });
  });
  return out;
}
function planTemplate(today) {
  const todayStr = fmtDate(today || /* @__PURE__ */ new Date(), "YYYY-MM-DD");
  const d4 = addDaysYmd(todayStr, 4);
  const d7 = addDaysYmd(todayStr, 7);
  return [
    t("journal.about_the_plan_gantt_widget"),
    t("journal.how_to_write_it_give"),
    t("journal.next_few_days"),
    t("journal.first_thing_tpl", { v0: todayStr, v1: d4 }),
    t("journal.a_milestone_tpl", { v0: d7 }),
    ""
  ].join("\n");
}
var GANTT_DATE_RE = /([🛫⏳📅✅])\uFE0F?\s*(\d{4}-\d{2}-\d{2})/gu;
var ganttLabel = (s) => s.replace(GANTT_DATE_RE, "").replace(KEYWORD_RE, "").replace(CHECKBOX_RE, "").replace(/[⏫🔼🔽🔺⏬🔁]\uFE0F?/gu, "").replace(/(^|\s)#[^\s#]+/g, "$1").replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/==|\*\*|~~|`/g, "").replace(/\s+\^[A-Za-z0-9-]+\s*$/, "").replace(/\s+/g, " ").trim();
function ganttOf(content) {
  const rows = [];
  let group = "";
  splitLines(content).forEach((raw, line) => {
    const h = /^#{1,6}\s+(.*)$/.exec(raw);
    if (h) {
      group = ganttLabel(h[1]);
      return;
    }
    const lm = LIST_RE.exec(raw);
    if (!lm) return;
    const d = {};
    for (const m of lm[2].matchAll(GANTT_DATE_RE)) d[m[1]] = m[2];
    const label = ganttLabel(lm[2]);
    const a = d["🛫"] || d["⏳"] || d["📅"], b = d["📅"] || d["⏳"] || a;
    if (!a) {
      if (!lm[1]) group = label;
      return;
    }
    rows.push({ group, label, start: a < b ? a : b, end: a < b ? b : a, done: !!d["✅"] || /^(?:DONE\s|\[[xX]\])/.test(lm[2]), line });
  });
  return rows;
}
function subtree(lines, n) {
  const base = indW(lines[n]), out = [lines[n]];
  for (let i = n + 1; i < lines.length; i++) {
    if (lines[i].trim() && indW(lines[i]) <= base) break;
    out.push(lines[i]);
  }
  return out.join("\n");
}
function diffLines(before, after) {
  const a = splitLines(before), b = splitLines(after);
  let s = 0;
  while (s < a.length && s < b.length && a[s] === b[s]) s++;
  let ea = a.length, eb = b.length;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) {
    ea--;
    eb--;
  }
  if (s === ea && s === eb) return null;
  const mid = b.slice(s, eb);
  if (ea < a.length) return { from: { line: s, ch: 0 }, to: { line: ea, ch: 0 }, text: mid.map((l) => l + "\n").join("") };
  const end = { line: a.length - 1, ch: a[a.length - 1].length };
  if (s > 0) return { from: { line: s - 1, ch: a[s - 1].length }, to: end, text: mid.map((l) => "\n" + l).join("") };
  return { from: { line: 0, ch: 0 }, to: end, text: mid.join("\n") };
}

// src/core/pomodoro.js
function pomoMinutes(pomo) {
  const p = pomo || {};
  if (p.preset === "15") return 15;
  if (p.preset === "custom") return Math.min(240, Math.max(1, Math.round(Number(p.customMinutes) || 45)));
  return 25;
}
function pomoTimeRange(rec, cfg) {
  if (!rec || !Number.isFinite(rec.start) || !Number.isFinite(rec.end) || rec.end <= rec.start) return null;
  const d = new Date(rec.start);
  const startMin = normalize(d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60, cfg);
  const spanMin = Math.max(0.5, (rec.end - rec.start) / 6e4);
  return [startMin, startMin + spanMin];
}
function pomoSplit(startMin, endMin, nowMin) {
  if (endMin <= startMin) return { elapsed: null, reserved: null };
  if (nowMin <= startMin) return { elapsed: null, reserved: [startMin, endMin] };
  if (nowMin >= endMin) return { elapsed: [startMin, endMin], reserved: null };
  return { elapsed: [startMin, nowMin], reserved: [nowMin, endMin] };
}
function pomoFormatLeft(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1e3));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${pad(m)}:${pad(s)}`;
}

// src/core/timing-rules.js
var CLOCK_WRITE_STATUSES = Object.freeze(
  /* @__PURE__ */ new Set(["DONE", "YES", "PAUSED", "SUSPENDED", "FAILED", "CANCELLED", "CANCELED", "NO"])
);
var TERMINAL_DROP_KW_RE = /^(?:CANCELLED|CANCELED|FAILED|NO)$/i;
function shouldWriteClockOnKeyword(kw) {
  return Boolean(kw && CLOCK_WRITE_STATUSES.has(String(kw).toUpperCase()));
}
function isStaleStartStamp({ prev, cur, openSeg, now }) {
  if (!cur || cur.state !== "done" || cur.doneAt == null || cur.actual) return false;
  if (prev?.startedAt != null && cur.doneAt === prev.startedAt) return true;
  return Boolean(openSeg && cur.doneAt <= openSeg[0] && now > openSeg[0]);
}
function resolveStopMinute({ prev, cur, openSeg, now }) {
  return cur?.state === "done" && cur.doneAt != null && !isStaleStartStamp({ prev, cur, openSeg, now }) ? cur.doneAt : now;
}
function findDroppedTerminalTasks(content, cfg = {}) {
  const prioMatchers = compilePriorityMarkers(cfg.priorityMarkers);
  const out = [];
  let inCode = false;
  splitLines(content).forEach((raw, line) => {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      return;
    }
    if (inCode) return;
    const lm = LIST_RE.exec(raw);
    if (!lm) return;
    const indent = lm[1].replace(/\t/g, "    ").length;
    const s = lm[2];
    if (s.startsWith("🔗") || s.startsWith("💬") || s.startsWith("📋") || s.startsWith("❓") || isSubMark(s) || isGoal(s) || s.startsWith("⏱")) {
      return;
    }
    const p = parseStatusPrefix(s);
    if (!p.kwName || !classifyTaskKw(p.kwName).isDrop) return;
    let body = p.rest.replace(/^\[#[ABC]\]\s*/i, "");
    body = stripProgress(body);
    body = stripPriorityMarkers(body, prioMatchers);
    const label = cleanLabel(body) || body.trim();
    if (!label || isMarkText(stripInlineCode(body))) return;
    out.push({
      line,
      indent,
      kw: p.kwName,
      label,
      key: workKey(label)
    });
  });
  return out;
}
function reconcileObservedTiming({
  content,
  cfg,
  prev = null,
  workLog = {},
  doneTimes = {},
  dayKey,
  isToday = false,
  record = false,
  now = 0,
  nowMs = Date.now(),
  auto = /* @__PURE__ */ new Set(),
  activePomo = null,
  liveItems = null,
  pomoModalTask = null
}) {
  const items = parseJournal(content, cfg);
  const cur = /* @__PURE__ */ new Map();
  for (const i of items) {
    if (i.kind === "task" && !i.substep) {
      const next = {
        state: i.state,
        kw: i.kw,
        doing: i.doing && i.state === "open",
        auto: Boolean(i.auto),
        agentKw: i.agentKw,
        startedAt: i.startedAt,
        doneAt: i.doneAt,
        actual: i.actual,
        dur: i.dur,
        line: i.line,
        stamp: i.stamp ?? null
      };
      const existing = cur.get(i.label);
      if (!existing || !existing.doing || next.doing) {
        cur.set(i.label, next);
      }
    }
  }
  const droppedList = isToday ? findDroppedTerminalTasks(content, cfg) : [];
  const droppedByKey = /* @__PURE__ */ new Map();
  for (const d of droppedList) {
    if (d.key && !droppedByKey.has(d.key)) droppedByKey.set(d.key, d);
  }
  let changed = false;
  let clearActivePomo = false;
  let renamedPomo = null;
  const clockKeys = /* @__PURE__ */ new Set();
  const clockHints = {};
  const recordHint = (k, item) => {
    if (!k || !item) return;
    clockHints[k] = {
      ...item.line != null ? { targetLine: item.line } : {},
      ...item.stamp != null ? { targetStamp: item.stamp } : {}
    };
  };
  if (isToday) {
    const work = workLog[dayKey] || (workLog[dayKey] = {});
    const isAuto = (k, item = null) => item ? isAutoTask({ auto: item.auto, label: k }, auto) : isAutoKey(k, auto);
    const openSeg = (k) => (work[k] || []).find((x) => x[1] == null);
    const hasClockKeys = /* @__PURE__ */ new Set();
    for (const i of items) {
      if (i.kind === "task" && i.hasManualClock && !isCarriedOverLabel(i.label)) {
        hasClockKeys.add(workKey(i.label));
      }
    }
    const closed = /* @__PURE__ */ new Set();
    const closedKw = /* @__PURE__ */ new Map();
    const terminalSettled = /* @__PURE__ */ new Set();
    const forceClock = /* @__PURE__ */ new Set();
    const stop = (k, at) => {
      const seg = openSeg(k);
      if (!seg) return;
      seg[1] = Math.max(seg[0], at);
      if (seg[1] - seg[0] < 1) work[k].splice(work[k].indexOf(seg), 1);
      if (!work[k].length) delete work[k];
      changed = true;
      closed.add(k);
    };
    if (!record || !prev) {
      const doingKeys = new Set([...cur].filter(([, c]) => c.doing).map(([l]) => workKey(l)));
      const doneByKey = /* @__PURE__ */ new Map();
      for (const [l, c] of cur) if (c.state === "done") doneByKey.set(workKey(l), c);
      for (const k of Object.keys(work)) {
        const seg = openSeg(k);
        if (!seg || doingKeys.has(k)) continue;
        const dc = doneByKey.get(k);
        const stopAt = dc?.doneAt != null && dc.doneAt > seg[0] ? Math.min(now, dc.doneAt) : Math.min(now, seg[0] + 30);
        stop(k, stopAt);
      }
      for (const [label, c] of cur) {
        const k = workKey(label);
        const modalHold = pomoModalTask && pomoModalTask.dayKey === dayKey && pomoModalTask.key === k;
        if (c.doing && !modalHold && !openSeg(k) && !isAuto(k, c)) {
          (work[k] || (work[k] = [])).push([c.startedAt ?? now, null]);
          changed = true;
        }
      }
    } else {
      const gone = [...prev].filter(([l, p]) => p.doing && !cur.has(l) && !isAuto(workKey(l), p)).map(([l]) => l);
      const born = [...cur].filter(([l, c]) => c.doing && !prev.has(l) && !isAuto(workKey(l), c)).map(([l]) => l);
      const renamed = gone.length === 1 && born.length === 1 ? [workKey(gone[0]), workKey(born[0])] : null;
      if (renamed && renamed[0] !== renamed[1] && work[renamed[0]]) {
        work[renamed[1]] = [...work[renamed[1]] || [], ...work[renamed[0]]];
        delete work[renamed[0]];
        changed = true;
      }
      if (renamed && activePomo?.dayKey === dayKey && activePomo.task?.key === renamed[0]) {
        renamedPomo = renamed;
        changed = true;
      }
      for (const [label, c] of cur) {
        const k = workKey(label);
        const p = prev.get(label);
        const modalHold = pomoModalTask && pomoModalTask.dayKey === dayKey && pomoModalTask.key === k;
        if (c.doing && !modalHold && !openSeg(k) && !isAuto(k, c) && !(renamed && renamed[1] === k && work[k])) {
          (work[k] || (work[k] = [])).push([c.startedAt ?? now, null]);
          changed = true;
        }
        if (c.doing && c.startedAt != null && openSeg(k) && openSeg(k)[0] !== c.startedAt && (!p || p.startedAt !== c.startedAt)) {
          openSeg(k)[0] = c.startedAt;
          changed = true;
        }
        const cEffKw = c.kw || (c.state === "done" ? "DONE" : "");
        const pEffKw = p ? p.kw || (p.state === "done" ? "DONE" : "") : "";
        if (!c.doing && p && p.doing) {
          const seg = openSeg(k);
          const stopAt = resolveStopMinute({ prev: p, cur: c, openSeg: seg, now });
          closedKw.set(k, cEffKw);
          recordHint(k, c);
          if (seg) stop(k, stopAt);
          else if (p.startedAt != null && !c.actual && !isAuto(k, c) && stopAt - p.startedAt >= 1) {
            (work[k] || (work[k] = [])).push([p.startedAt, stopAt]);
            changed = true;
            closed.add(k);
          }
        } else if (p && shouldWriteClockOnKeyword(cEffKw) && !shouldWriteClockOnKeyword(pEffKw) && !closed.has(k) && !isAuto(k, c) && (work[k] || []).some((s) => s[1] != null)) {
          terminalSettled.add(k);
          recordHint(k, c);
        }
      }
      if (!renamed) {
        for (const l of gone) {
          const k = workKey(l);
          const seg = openSeg(k);
          const dropped = droppedByKey.get(k);
          if (dropped) {
            closedKw.set(k, dropped.kw);
            recordHint(k, dropped);
          }
          if (seg) stop(k, now - seg[0] > 360 ? seg[0] + prev.get(l).dur : now);
        }
      }
      for (const [label, p] of prev) {
        if (cur.has(label)) continue;
        const k = workKey(label);
        const pEffKw = p.kw || (p.state === "done" ? "DONE" : "");
        if (!shouldWriteClockOnKeyword(pEffKw) && droppedByKey.has(k) && !closed.has(k) && !isAuto(k, p) && (work[k] || []).some((s) => s[1] != null)) {
          terminalSettled.add(k);
          recordHint(k, droppedByKey.get(k));
        }
      }
    }
    if (activePomo && activePomo.dayKey === dayKey && activePomo.task?.key) {
      const targetPomoKey = renamedPomo ? renamedPomo[1] : activePomo.task.key;
      const stillDoing = [...cur].some(([l, c]) => c.doing && workKey(l) === targetPomoKey) || (liveItems ? liveItems.some((i) => i.kind === "task" && i.state === "open" && i.doing && workKey(i.label) === targetPomoKey) : false);
      if (!stillDoing) {
        clearActivePomo = true;
        changed = true;
        const pk = targetPomoKey;
        const endMs = Math.min(nowMs, activePomo.end);
        if (endMs - activePomo.start >= 6e4 && !isAuto(pk)) {
          const r = pomoTimeRange({ start: activePomo.start, end: endMs }, cfg);
          if (r) {
            const segStart = Math.round(r[0]);
            const segEnd = Math.max(segStart + 1, Math.round(r[1]));
            const segs = work[pk] || (work[pk] = []);
            const open = segs.find((s) => s[1] == null);
            if (open) open[1] = Math.max(open[0] + 1, segEnd);
            else segs.push([segStart, segEnd]);
            work[pk] = unionSegs(segs.filter((s) => s[1] != null));
            if (work[pk].length) {
              forceClock.add(pk);
              const targetEntry = [...cur].find(([l]) => workKey(l) === pk)?.[1] || droppedByKey.get(pk);
              if (targetEntry) recordHint(pk, targetEntry);
            }
          }
        }
      }
    }
    if (record) {
      for (const k of closed) {
        if (hasClockKeys.has(k) || cfg.clockToNote !== false && shouldWriteClockOnKeyword(closedKw.get(k))) {
          clockKeys.add(k);
        }
      }
      for (const k of terminalSettled) {
        if (cfg.clockToNote !== false || hasClockKeys.has(k)) clockKeys.add(k);
      }
      for (const k of forceClock) clockKeys.add(k);
    }
    if (!Object.keys(work).length) delete workLog[dayKey];
  }
  if (record && prev) {
    const day = doneTimes[dayKey] || (doneTimes[dayKey] = {});
    for (const [label, c] of cur) {
      const p = prev.get(label);
      if (c.state === "done" && p?.state === "open" && day[label] == null) {
        day[label] = c.doneAt != null && !isStaleStartStamp({ prev: p, cur: c, now }) ? c.doneAt : now;
        changed = true;
      }
      if (c.state === "open" && day[label] != null) {
        delete day[label];
        changed = true;
      }
    }
  }
  const finalHints = {};
  for (const k of clockKeys) {
    if (clockHints[k]) finalHints[k] = clockHints[k];
  }
  return {
    cur,
    changed,
    clockKeys: [...clockKeys],
    clockHints: finalHints,
    clearActivePomo,
    renamedPomo
  };
}
function upsertAutoClockLine(text, key, segs, cfg = {}, { force = false, targetLine = null, targetStamp = null } = {}) {
  let merged = unionSegs(segs || []);
  if (!merged.length) return text;
  const parsedHits = parseJournal(text, cfg).filter((i) => i.kind === "task" && workKey(i.label) === key);
  const droppedHits = findDroppedTerminalTasks(text, cfg).filter((d) => d.key === key).map((d) => ({ line: d.line, label: d.label, state: "done", doing: false, actual: null, stamp: null, doneAt: null }));
  const hits = [...parsedHits, ...droppedHits].sort((a, b) => a.line - b.line);
  if (!hits.length) return text;
  let it = null;
  if (targetLine != null) it = hits.find((h) => h.line === targetLine) || null;
  if (!it && targetStamp != null) {
    const matches = hits.filter((h) => h.stamp != null && h.stamp === targetStamp);
    if (matches.length) it = matches[matches.length - 1];
  }
  if (!it) {
    const doingHits = hits.filter((h) => h.doing && h.state === "open");
    if (doingHits.length) it = doingHits[doingHits.length - 1];
  }
  if (!it) {
    const openHits = hits.filter((h) => h.state === "open");
    if (openHits.length) it = openHits[openHits.length - 1];
  }
  if (!it && hits.length > 1) {
    const targetMin = merged[merged.length - 1][0];
    let bestScore = Infinity;
    for (const h of hits) {
      const anchor = h.stamp ?? h.doneAt ?? h.actual?.[0] ?? null;
      if (anchor == null) continue;
      const dist = Math.abs(anchor - targetMin);
      if (dist <= bestScore) {
        bestScore = dist;
        it = h;
      }
    }
  }
  if (!it) it = hits[hits.length - 1];
  const eol = String(text || "").includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(text);
  const extractManualClockSegs = (ownerLine) => {
    const bWidth = indW(lines[ownerLine]);
    let childW = null;
    const out = [];
    for (let i = ownerLine + 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const w = indW(lines[i]);
      if (w <= bWidth) break;
      if (childW == null || w < childW) childW = w;
      if (w === childW && /^\s*[-*+]\s+⏱/.test(lines[i]) && !isAgentClockLine(lines[i], cfg)) {
        const parsed = parseClock(lines[i].replace(/^\s*[-*+]\s+/, ""), cfg);
        if (parsed?.segs?.length) out.push(...parsed.segs);
      }
    }
    return out;
  };
  if (hits.length > 1) {
    const siblingSegs = [];
    for (const h of hits) {
      if (h !== it) siblingSegs.push(...extractManualClockSegs(h.line));
    }
    if (siblingSegs.length) {
      const exclusive = merged.filter(([a, b]) => !siblingSegs.some(([sa, sb]) => sa <= a + 1 && sb >= b - 1));
      if (exclusive.length) merged = exclusive;
    }
  }
  const at = it.line;
  const { insertAfter, directChildIndent, existingClockIdx } = findManualClockSlot(lines, at, cfg);
  let hasManualClock = false;
  const incomingDur = merged.reduce((n, [a, b]) => n + b - a, 0);
  let preservedExtraTotal = null;
  if (existingClockIdx >= 0) {
    hasManualClock = true;
    const mc = parseClock(lines[existingClockIdx].replace(/^\s*[-*+]\s+/, ""), cfg);
    if (mc && !mc.partial && !isCarriedOverLabel(it.label)) {
      if (!(mc.segs || []).length && mc.total > 0) {
        preservedExtraTotal = mc.total;
      } else {
        const extra = (mc.segs || []).filter(([ea, eb]) => merged.every(([a, b]) => eb <= a || ea >= b));
        if (extra.length) {
          if (mc.total != null && extra.length === (mc.segs || []).length) {
            preservedExtraTotal = mc.total;
          }
          merged = unionSegs([...merged, ...extra]);
        }
      }
    }
  }
  if (!force && !hasManualClock && it.state === "done" && Array.isArray(it.actual) && merged.length === 1 && Math.abs(it.actual[0] - merged[0][0]) <= 1 && Math.abs(it.actual[1] - merged[0][1]) <= 1) {
    return text;
  }
  const shown = [];
  for (const [a, b] of merged) {
    const last = shown[shown.length - 1];
    if (last && a - last[1] <= 10) last[1] = Math.max(last[1], b);
    else shown.push([a, b]);
  }
  const total = Math.round(preservedExtraTotal != null ? preservedExtraTotal + incomingDur : merged.reduce((n, [a, b]) => n + b - a, 0));
  const indent = directChildIndent ?? /^\s*/.exec(lines[at])[0] + "	";
  const line = t("plugin.total_tpl", {
    v0: indent,
    v1: shown.length > 8 ? "… " : "",
    v2: shown.slice(-8).map(([a, b]) => `${clock(a)}–${clock(b)}`).join(isZh() ? "、" : ", "),
    v3: durTag(total)
  });
  if (existingClockIdx >= 0) {
    if (lines[existingClockIdx] === line) return text;
    lines[existingClockIdx] = line;
    return lines.join(eol);
  }
  lines.splice(insertAfter + 1, 0, line);
  return lines.join(eol);
}
function isAgentClockLine(raw, cfg = {}) {
  if (!/^\s*[-*+]\s+⏱/.test(raw)) return false;
  if (/<!--\s*ad-clock:[a-f0-9]+\s*-->/.test(raw)) return true;
  const parsed = parseClock(raw.replace(/^\s*[-*+]\s+/, ""), cfg);
  return Boolean(parsed?.isAgent);
}
function findManualClockSlot(lines, ownerLine, cfg = {}) {
  const base = indW(lines[ownerLine]);
  let directChildIndentWidth = null;
  let directChildIndent = null;
  let insertAfter = ownerLine;
  for (let i = ownerLine + 1; i < lines.length; i++) {
    if (!lines[i].trim() || BLOCK_ID_RE.test(lines[i].trim())) continue;
    const rawWs = /^\s*/.exec(lines[i])[0];
    const w = rawWs.replace(/\t/g, "    ").length;
    if (w <= base) break;
    if (directChildIndentWidth == null || w < directChildIndentWidth) {
      directChildIndentWidth = w;
      directChildIndent = rawWs;
    }
    insertAfter = i;
  }
  let existingClockIdx = -1;
  for (let i = ownerLine + 1; i <= insertAfter; i++) {
    if (!lines[i].trim()) continue;
    if (indW(lines[i]) !== directChildIndentWidth) continue;
    if (!/^\s*[-*+]\s+⏱/.test(lines[i]) || isAgentClockLine(lines[i], cfg)) continue;
    existingClockIdx = i;
    break;
  }
  return { insertAfter, directChildIndent, existingClockIdx };
}
function upsertManualActualTimeLines(lines, targetLine, parsed, cfg = {}) {
  if (!Array.isArray(lines) || targetLine == null || targetLine < 0 || targetLine >= lines.length || !parsed) return 0;
  const { insertAfter, directChildIndent, existingClockIdx } = findManualClockSlot(lines, targetLine, cfg);
  const indent = directChildIndent ?? /^\s*/.exec(lines[targetLine])[0] + "	";
  const line = parsed.kind === "range" ? t("plugin.total_tpl", {
    v0: indent,
    v1: "",
    v2: `${clock(parsed.start)}–${clock(parsed.end)}`,
    v3: durTag(parsed.minutes)
  }) : t("plugin.clock_duration_only_tpl", {
    v0: indent,
    v1: durTag(parsed.minutes)
  });
  if (existingClockIdx >= 0) {
    if (lines[existingClockIdx] === line) return 0;
    lines[existingClockIdx] = line;
    return 1;
  }
  lines.splice(insertAfter + 1, 0, line);
  return 1;
}
function upsertManualActualTimeLine(text, targetLine, parsed, cfg = {}) {
  const raw = String(text || "");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const lines = splitLines(raw);
  return upsertManualActualTimeLines(lines, targetLine, parsed, cfg) ? lines.join(eol) : raw;
}
function settleDoneTasks(items, doneTimesForDay = {}, { playing = false } = {}) {
  for (const tk of items) {
    if (isCountedDoneTask(tk)) {
      const explicitAt = tk.doneAt;
      const fallbackAt = tk.stamp ?? doneTimesForDay[tk.label];
      const spent = resolveTaskSpentMinutes(tk);
      if (!tk.explicitDur && !tk.actual && spent >= 1) tk.dur = Math.round(spent);
      const workedEnd = tk.worked.length ? tk.worked.at(-1)[1] : null;
      const effClock = resolveEffectiveClock(tk);
      const clockEnd = effClock?.segs?.length ? effClock.segs.at(-1)[1] : null;
      const staleExplicit = Boolean(!tk.actual && tk.worked.length && explicitAt != null && explicitAt <= tk.worked[0][0]);
      tk.doneAt = clockEnd ?? (!staleExplicit ? explicitAt : null) ?? workedEnd ?? fallbackAt ?? null;
      const hasDurationOnlyClock = Boolean(!tk.actual && !tk.worked.length && tk.clock && !tk.clock.segs?.length && tk.clock.total > 0);
      if (tk.actual && tk.worked.length) {
        const all = [...tk.worked, tk.actual].sort((a, b) => a[0] - b[0]);
        tk.segments = [];
        for (const [a, b] of all) {
          const last = tk.segments.at(-1);
          if (last && a <= last[1]) last[1] = Math.max(last[1], b);
          else tk.segments.push([a, b]);
        }
        tk.dur = Math.round(unionMin(tk.segments) + tk.spentBefore);
      } else {
        tk.segments = tk.actual ? [tk.actual] : tk.worked.length ? tk.worked : !hasDurationOnlyClock && tk.doneAt != null ? [[Math.max(0, tk.doneAt - tk.dur), tk.doneAt]] : [];
      }
      if (playing) tk._fullSegments = (tk.segments || []).map(([a, b]) => [a, b]);
    } else if (playing && tk.worked) {
      tk._fullWorked = tk.worked.map(([a, b]) => [a, b]);
    }
  }
}
function isAiSubtreeTask(lines, items, auto = /* @__PURE__ */ new Set()) {
  const root = (n) => {
    let cur = n;
    while (cur > 0 && /^(\s|$)/.test(lines[cur])) cur -= 1;
    return cur;
  };
  const roots = new Set(
    items.filter((tk) => tk.kind === "task" && tk.state === "open" && (isAutoTask(tk, auto) || linkUnder(lines, tk.line) || tk.agentKw || /\((claude|codex|workbuddy|dsh|antigravity):[0-9a-f]{6,36}\)/i.test(lines[tk.line] || ""))).map((tk) => root(tk.line))
  );
  return (tk) => roots.has(root(tk.line));
}
function selectDoingOverflowVictims({ items, lines, prev, work = {}, cfg, auto = /* @__PURE__ */ new Set(), activePomoKey = "" }) {
  const doing = items.filter((i) => isOwnDoingTask(i) && !isAutoTask(i, auto));
  const born = doing.filter((i) => !prev?.get(i.label)?.doing && !prev?.get(i.label)?.agentKw);
  if (!born.length) return { born: [], victims: [] };
  const ai = isAiSubtreeTask(lines, items, auto);
  const mine = doing.filter((tk) => !ai(tk));
  if (!(cfg.doingLimit > 0) || mine.length <= cfg.doingLimit) return { born, victims: [] };
  const since = (tk) => (work[workKey(tk.label)] || []).find((x) => x[1] == null)?.[0] ?? tk.startedAt ?? 1e6 + tk.line;
  const victims = mine.filter((tk) => !born.includes(tk) && !(activePomoKey && workKey(tk.label) === activePomoKey)).sort((a, b) => since(a) - since(b)).slice(0, mine.length - cfg.doingLimit);
  return { born, victims };
}
function reconcileStaleDoingTasks({ items, lines, touch = {}, cfg, auto = /* @__PURE__ */ new Set(), activePomoKey = "", nowMs = Date.now() }) {
  const seen = /* @__PURE__ */ new Set();
  const stale = [];
  let changed = false;
  for (const tk of items) {
    if (!isOwnDoingTask(tk) || isAutoTask(tk, auto)) continue;
    const k = workKey(tk.label);
    const sig = subtree(lines, tk.line);
    seen.add(k);
    if (!touch[k] || touch[k].sig !== sig) {
      touch[k] = { sig, at: touch[k] && touch[k].sig == null ? touch[k].at : nowMs };
      changed = true;
    }
    if (activePomoKey && k === activePomoKey) continue;
    if (cfg.staleHours > 0 && nowMs - touch[k].at > cfg.staleHours * 36e5) {
      stale.push(tk);
    }
  }
  for (const k of Object.keys(touch)) {
    if (!seen.has(k)) {
      delete touch[k];
      changed = true;
    }
  }
  return { stale, changed };
}

// src/core/schedule.js
function applyWork(items, cfg, dayKey, now, dayRel, bounds = {}) {
  const log = cfg.workLog || {};
  const today = log[dayKey] || {};
  const E = bounds.end ?? cfg.dayEnd * 60;
  const sum = (segs) => segs.reduce((n, [a, b]) => n + b - a, 0);
  const close = (segs, est) => segs.map(([a, b]) => [a, b ?? (dayRel === 0 ? now : Math.min(E, a + est))]).filter(([a, b]) => b > a);
  const seen = /* @__PURE__ */ new Set();
  for (const tk of items) {
    if (tk.kind === "event") {
      if (tk.clock) {
        tk.worked = tk.clock.segs.map(([a, b]) => [a, b]);
        tk.spentToday = tk.clock.total != null ? tk.clock.total : sum(tk.worked);
        tk._humanSegs = tk.clock.humanSegs || (tk.clock.isAgent ? [] : tk.worked);
        tk._aiSegs = tk.clock.aiSegs || (tk.clock.isAgent ? tk.worked : []);
        tk._humanMin = tk.clock.humanMin != null ? tk.clock.humanMin : tk.clock.isAgent ? 0 : tk.spentToday;
        tk._aiMin = tk.clock.aiMin != null ? tk.clock.aiMin : tk.clock.isAgent ? tk.spentToday : 0;
        tk._aiTok = tk.clock.tok || 0;
      } else {
        tk._humanSegs = [];
        tk._aiSegs = [];
        tk._humanMin = 0;
        tk._aiMin = 0;
        tk._aiTok = 0;
      }
      continue;
    }
    if (tk.kind !== "task" || tk.substep) continue;
    const k = workKey(tk.label);
    seen.add(k);
    const wlSegs = close(today[k] || [], tk.dur);
    tk._workLogSegs = wlSegs;
    let segs = wlSegs;
    if (!segs.length && tk.startedAt != null && tk.state === "open") segs = close([[tk.startedAt, null]], tk.dur);
    const noted = resolveEffectiveClock(tk, wlSegs);
    if (noted && noted.segs.length) segs = noted.segs.map(([a, b]) => [a, b]);
    if (tk.aiSpan) segs = [tk.aiSpan];
    tk.worked = segs;
    tk.spentToday = tk.aiSpan ? sum(segs) : noted && noted.total != null ? noted.total : sum(segs);
    if (tk.auto || tk.aiSpan) {
      tk._humanSegs = [];
      tk._humanMin = 0;
      tk._aiSegs = segs;
      tk._aiMin = tk.spentToday;
      tk._aiTok = tk.clock?.tok || 0;
    } else if (noted) {
      const nHuman = noted.humanSegs || (noted.isAgent ? [] : noted.segs);
      const nAi = noted.aiSegs || (noted.isAgent ? noted.segs : []);
      tk._humanSegs = wlSegs.length ? unionSegs([...wlSegs, ...nHuman]) : nHuman;
      tk._humanMin = wlSegs.length ? Math.round(sum(tk._humanSegs)) : noted.humanMin != null ? noted.humanMin : !noted.isAgent ? noted.total ?? Math.round(sum(nHuman)) : 0;
      tk._aiSegs = nAi;
      tk._aiMin = noted.aiMin != null ? noted.aiMin : noted.isAgent ? noted.total ?? Math.round(sum(nAi)) : 0;
      tk._aiTok = noted.tok || 0;
    } else {
      tk._humanSegs = segs;
      tk._humanMin = tk.spentToday;
      tk._aiSegs = [];
      tk._aiMin = 0;
      tk._aiTok = 0;
    }
    tk.spentBefore = 0;
    for (const d in log) if (d < dayKey && log[d][k]) tk.spentBefore += sum(log[d][k].filter(([, b]) => b != null));
  }
  for (let idx = 0; idx < items.length; idx++) {
    const p = items[idx];
    if (!(p.kind === "task" && !p.auto && !p.container || p.kind === "event")) continue;
    const childWork = [];
    let anyChildDoing = false;
    for (let j = idx + 1; j < items.length && items[j].indent > p.indent; j++) {
      const ch = items[j];
      if (ch.kind !== "task" || !ch.auto) continue;
      if (ch.doing && ch.state === "open") anyChildDoing = true;
      const cSegs = ch.worked && ch.worked.length ? ch.worked : ch.clock?.segs || [];
      const cMin = ch.spentToday > 0 ? ch.spentToday : ch.clock?.total != null ? ch.clock.total : sum(cSegs);
      const cTok = ch._aiTok || ch.clock?.tok || 0;
      if (cSegs.length || cMin > 0) childWork.push({ item: ch, segs: cSegs, min: cMin, tok: cTok });
    }
    if (!childWork.length) continue;
    p._hasChildAiWork = true;
    p._childAiDoing = anyChildDoing;
    const childSegs = unionSegs(childWork.flatMap((c) => c.segs));
    let childOverlap = false;
    outer: for (let a = 0; a < childWork.length; a++) {
      for (let b = a + 1; b < childWork.length; b++) {
        for (const [s1, e1] of childWork[a].segs) {
          for (const [s2, e2] of childWork[b].segs) {
            if (Math.min(e1, e2) > Math.max(s1, s2)) {
              childOverlap = true;
              break outer;
            }
          }
        }
      }
    }
    const childMinutes = !childOverlap && childWork.every((c) => c.min > 0) ? childWork.reduce((acc, c) => acc + c.min, 0) : unionMin(childSegs);
    const childTokens = childWork.reduce((acc, c) => acc + (c.tok || 0), 0);
    const ownAiOverlap = (p._aiSegs || []).some(([s1, e1]) => childSegs.some(([s2, e2]) => Math.min(e1, e2) > Math.max(s1, s2)));
    p._aiSegs = unionSegs([...p._aiSegs || [], ...childSegs]);
    p._aiMin = !ownAiOverlap ? (p._aiMin || 0) + Math.round(childMinutes) : Math.round(sum(p._aiSegs));
    p._aiTok = (p._aiTok || 0) + childTokens;
    const ownSegs = p.worked || [];
    const ownMin = p.spentToday || 0;
    const ownOverlapsChild = ownSegs.some(([s1, e1]) => childSegs.some(([s2, e2]) => Math.min(e1, e2) > Math.max(s1, s2)));
    p.worked = unionSegs([...ownSegs, ...childSegs]);
    p.spentToday = !ownOverlapsChild ? ownMin + childMinutes : unionMin(p.worked);
  }
  return Object.entries(today).filter(([k]) => !seen.has(k)).map(([k, segs]) => ({ label: k, line: 0, segs: close(segs, 30) })).filter((o) => o.segs.length);
}
function fill(free, need, min, segs) {
  if (min === Infinity) {
    for (let i = 0; i < free.length && need > 0; i++) {
      const [a, b] = free[i];
      if (b - a < need) continue;
      segs.push([a, a + need]);
      if (a + need >= b) free.splice(i, 1);
      else free[i] = [a + need, b];
      return 0;
    }
    return need;
  }
  for (let i = 0; i < free.length && need > 0; ) {
    const [a, b] = free[i];
    let take = Math.min(need, b - a);
    if (min > 0 && take < need) {
      if (need - take < min) take = need - min;
      if (take < min) {
        i++;
        continue;
      }
    }
    segs.push([a, a + take]);
    need -= take;
    if (a + take >= b) free.splice(i, 1);
    else {
      free[i] = [a + take, b];
      i++;
    }
  }
  return need;
}
function fillAfter(free, startAfter, need, min, segs) {
  if (startAfter == null) return fill(free, need, min, segs);
  const before = [], after = [];
  for (const [a, b] of free) {
    if (b <= startAfter) before.push([a, b]);
    else if (a >= startAfter) after.push([a, b]);
    else {
      if (startAfter > a) before.push([a, startAfter]);
      if (b > startAfter) after.push([startAfter, b]);
    }
  }
  const rem = fill(after, need, min, segs);
  const combined = [...before, ...after].sort((u, v) => u[0] - v[0]);
  const merged = [];
  for (const iv of combined) {
    if (iv[1] <= iv[0]) continue;
    const last = merged[merged.length - 1];
    if (last && Math.abs(last[1] - iv[0]) < 1e-6) last[1] = iv[1];
    else merged.push(iv);
  }
  free.splice(0, free.length, ...merged);
  return rem;
}
function schedule(items, cfg, now, dayRel, bounds = {}) {
  const S = bounds.start ?? cfg.dayStart * 60, E = bounds.end ?? cfg.dayEnd * 60;
  const from = dayRel === 0 ? Math.min(Math.max(now, S), E) : dayRel < 0 ? E : S;
  const events = items.filter((i) => i.kind === "event");
  const busy = events.map((e) => [Math.max(e.start, from), Math.min(e.end, E)]).filter(([a, b]) => b > a);
  const free = subtract([[from, E]], busy);
  const available = free.reduce((s, [a, b]) => s + b - a, 0);
  const open = items.filter((i) => isScheduledTask(i) && i.state === "open" && !i.suspended);
  for (const tk of open) tk.startAfter = null;
  if (cfg.respectEventOrder === true) {
    let lastEventEnd = null;
    for (const it of items.filter((i) => i.line != null && i.line >= 0).sort((a, b) => a.line - b.line)) {
      if (it.kind === "event") {
        lastEventEnd = lastEventEnd == null ? it.end : Math.max(lastEventEnd, it.end);
      } else if (isScheduledTask(it) && it.state === "open" && !it.doing && !it.suspended && lastEventEnd != null) {
        it.startAfter = lastEventEnd;
      }
    }
  }
  const isNestedAuto = (tk) => Boolean(tk.auto && tk.indent > 0);
  const queue = [
    ...open.filter((tk) => tk.doing && !isNestedAuto(tk)),
    ...open.filter((tk) => tk.doing && isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && tk.main && !isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && !tk.main && !isNestedAuto(tk)),
    ...open.filter((tk) => !tk.doing && isNestedAuto(tk))
  ];
  let demand = 0;
  for (const tk of queue) {
    tk.segments = [];
    let need = tk.dur;
    if (tk.worked) {
      for (const [a, b] of tk.worked) if (b > a) tk.segments.push([a, b]);
      const spent = resolveTaskSpentMinutes(tk);
      if (tk.progress == null && spent > 0) need = Math.max(5, tk.dur - spent);
    } else if (tk.startedAt != null && dayRel === 0 && tk.startedAt < now) {
      tk.segments.push([tk.startedAt, now]);
      if (tk.progress == null) need = Math.max(5, tk.dur - (now - tk.startedAt));
    }
    if (tk.progress != null) {
      need = tk.dur * (1 - tk.progress);
      if (tk.derivedProgress != null) need = Math.max(Math.min(5, tk.dur), need);
    }
    tk.workedN = tk.segments.length;
    tk.remaining = need;
  }
  const doing = queue.filter((tk) => tk.doing);
  const parallel = cfg.parallelDoing !== false && doing.length > 1;
  if (parallel) {
    const span = Math.max(...doing.map((tk) => tk.remaining));
    const win = [];
    fill(free, span, 0, win);
    demand += span;
    doing.forEach((tk, lane) => {
      tk.lane = lane;
      let need = tk.remaining;
      for (const [a, b] of win) {
        if (need <= 0) break;
        const take = Math.min(need, b - a);
        tk.segments.push([a, a + take]);
        need -= take;
      }
      tk.overflow = need;
    });
  }
  for (const tk of queue) {
    if (parallel && tk.doing) continue;
    demand += tk.remaining;
    const chunkMin = tk.doing ? 0 : cfg.splitTasks === false ? Infinity : cfg.minChunk ?? 0;
    tk.overflow = fillAfter(free, !tk.doing && cfg.respectEventOrder === true ? tk.startAfter : null, tk.remaining, chunkMin, tk.segments);
  }
  const eventLeft = unionSegs(busy).reduce((s, [a, b]) => s + b - a, 0);
  const unplaced = (parallel ? Math.max(...doing.map((tk) => tk.overflow)) : 0) + queue.filter((tk) => !(parallel && tk.doing)).reduce((n, tk) => n + tk.overflow, 0);
  const suspended = items.filter((i) => isScheduledTask(i) && i.state === "open" && i.suspended);
  for (const tk of suspended) {
    tk.remaining = tk.progress != null ? tk.dur * (1 - tk.progress) : Math.max(5, tk.dur - resolveTaskSpentMinutes(tk));
    if (tk.derivedProgress != null) tk.remaining = Math.max(Math.min(5, tk.dur), tk.remaining);
  }
  return { from, available, demand, overflow: Math.max(0, demand - available), unplaced, free: free.map(([a, b]) => [a, b]), eventLeft, queue, suspended };
}
function capacity(items, plan, cfg, now, dayRel, bounds = {}) {
  const S = bounds.start ?? cfg.dayStart * 60, E = bounds.end ?? cfg.dayEnd * 60;
  const events = items.filter((i) => i.kind === "event");
  const totalFixed = unionSegs(events.map((e) => [Math.max(e.start, S), Math.min(e.end, E)]).filter(([a, b]) => b > a)).reduce((n, [a, b]) => n + b - a, 0);
  const totalAvailable = Math.max(0, E - S - totalFixed);
  const available = plan.available, demand = plan.demand;
  const overload = Math.max(0, demand - available), free = Math.max(0, available - demand);
  const unplaced = Math.round(plan.unplaced || 0);
  const whole = totalAvailable > 0 ? totalAvailable : available;
  const left = Math.min(100, free > 0 ? Math.max(1, whole > 0 ? Math.round(free / whole * 100) : 0) : 0);
  const status = overload > 0 ? { key: "overload", label: t("review.overload"), value: overload } : unplaced > 0 ? { key: "fragmented", label: t("review.no_gap_fits"), value: unplaced } : { key: "remaining", label: t("review.spare"), value: free };
  const tone = overload > 0 || unplaced > 0 ? "warning" : free > 0 ? "positive" : "neutral";
  const burning = dayRel === 0 && now >= S && now < E ? events.some((e) => e.state !== "done" && now >= e.start && now < e.end) ? "events" : "available" : null;
  return { available, totalAvailable, fixed: plan.eventLeft, totalFixed, demand, overload, free, unplaced, left, status, tone, burning };
}
var capSummary = (c) => t("review.planned_free_tpl", {
  v0: dur(c.demand),
  v1: c.status.label,
  v2: dur(c.status.value),
  v3: c.left
});
function pastGaps(S, E, upto, occupied) {
  const end = Math.min(E, upto);
  if (!(end > S)) return [];
  return subtract([[S, end]], unionSegs(occupied.map(([a, b]) => [Math.max(a, S), Math.min(b, end)]).filter(([a, b]) => b > a)));
}
function formatTaskDur(tk, autoKeys = null) {
  if (!tk) return "";
  const spent = resolveTaskSpentMinutes(tk);
  if (isAutoTask(tk, autoKeys) && tk.state === "open" && !tk.explicitDur && tk.progress == null) {
    return spent >= 1 ? t("review.done_tpl", { v0: dur(Math.max(1, Math.round(spent))) }) : "";
  }
  const pct = tk.progress != null ? Math.round(tk.progress * 100) : spent >= 1 ? Math.min(99, Math.round(spent / (spent + tk.remaining) * 100)) : null;
  return pct == null ? dur(tk.dur) : t("review.left_tpl", { v0: pct, v1: dur(tk.remaining) });
}
function formatTaskTip(tk, autoKeys = null) {
  if (!tk || isAutoTask(tk, autoKeys) && !tk.explicitDur && tk.progress == null) return "";
  const spent = resolveTaskSpentMinutes(tk);
  const pct = tk.progress != null ? Math.round(tk.progress * 100) : spent >= 1 ? Math.min(99, Math.round(spent / (spent + tk.remaining) * 100)) : null;
  const subPart = tk.substeps?.total > 0 ? t("review.substeps_tpl", { v0: tk.substeps.done, v1: tk.substeps.total }) : "";
  if (pct == null) return subPart;
  const beforePart = tk.spentBefore >= 1 ? t("review.estimate_before_sub", { v0: dur(tk.spentBefore) }) : "";
  const donePart = spent >= 1 ? t("review.estimate_done_sub", { v0: dur(spent), v1: dur(tk.spentToday), v2: beforePart }) : "";
  const progPart = tk.progress != null ? t("review.estimate_prog_sub", { v0: pct }) : "";
  const base = t("review.estimate_tpl", { v0: dur(tk.dur), v1: donePart, v2: progPart });
  return subPart ? `${base}
${subPart}` : base;
}
function dayReview(items, cfg, { live = false, auto = /* @__PURE__ */ new Set() } = {}) {
  const isRev = (item) => getHooks().extraReviewParser?.(item) || false;
  const rows = [];
  for (const tk of items) {
    if (tk.kind === "event") {
      if (!tk.clock && !tk._hasChildAiWork) continue;
      const planned2 = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
      const actual2 = resolveTaskActualMinutes(tk, { includeBefore: false, floor: true });
      if (!(actual2 > 0)) continue;
      const done2 = tk.state === "done" || !live;
      const state2 = done2 ? "compared" : tk._childAiDoing ? "live" : "paused";
      rows.push({ item: tk, label: tk.label, done: done2, state: state2, plannedMinutes: planned2, actualMinutes: actual2, varianceMinutes: state2 === "compared" ? actual2 - planned2 : null });
      continue;
    }
    if (!isScheduledTask(tk) || isRev(tk)) continue;
    if (tk.game && !(tk.est > 0)) continue;
    if (isAutoTask(tk, auto)) continue;
    const done = tk.state === "done";
    const noPlan = done && !(tk.est > 0) && tk.explicitDur === true && !tk.actual;
    const planned = noPlan ? null : done ? tk.est > 0 ? tk.est : cfg.defaultDur : tk.dur;
    const actual = done ? resolveDoneTaskActualMinutes(tk, auto, { includeBefore: false, floor: true }) : resolveTaskActualMinutes(tk, { includeBefore: false, floor: true });
    const state = done ? actual > 0 ? planned == null ? "no-estimate" : "compared" : "not-tracked" : live && (tk.doing || tk._childAiDoing) && actual > 0 ? "live" : actual > 0 ? "paused" : "not-started";
    rows.push({ item: tk, label: tk.label, done, state, plannedMinutes: planned, actualMinutes: actual, varianceMinutes: state === "compared" ? actual - planned : null });
  }
  const compared = rows.filter((r) => r.state === "compared");
  const plannedMinutes = compared.reduce((n, r) => n + r.plannedMinutes, 0), actualMinutes = compared.reduce((n, r) => n + r.actualMinutes, 0);
  return { rows, summary: { totalCount: rows.length, completedCount: rows.filter((r) => r.done).length, comparedCount: compared.length, plannedMinutes, actualMinutes, varianceMinutes: actualMinutes - plannedMinutes } };
}
function clipWorkedToMinute(items, orphans, upto) {
  for (const tk of items || []) if (tk._fullWorked) {
    tk.worked = tk._fullWorked.map(([a, b]) => [a, Math.min(b, upto)]).filter(([a, b]) => b > a);
    tk.spentToday = tk.worked.reduce((k, [a, b]) => k + b - a, 0);
  }
  for (const o of orphans || []) if (o._fullSegs) {
    o.segs = o._fullSegs.map(([a, b]) => [a, Math.min(b, upto)]).filter(([a, b]) => b > a);
  }
}

// src/core/spiral-math.js
function truncText(s, maxLen = 20) {
  const str = String(s || "");
  const chars = [...str];
  return chars.length > maxLen ? chars.slice(0, Math.max(1, maxLen - 1)).join("") + "…" : str;
}
function displayWidth(s) {
  let w = 0;
  for (const ch of String(s || "")) w += (ch.codePointAt(0) || 0) > 255 ? 2 : 1;
  return w;
}
function truncDisplay(s, maxCols = 20) {
  if (maxCols === Infinity) return String(s || "");
  let out = "", w = 0;
  for (const ch of String(s || "")) {
    const cw = (ch.codePointAt(0) || 0) > 255 ? 2 : 1;
    if (w + cw > maxCols) return out + "…";
    out += ch;
    w += cw;
  }
  return out;
}
var spiralGraphemes = new Intl.Segmenter(void 0, { granularity: "grapheme" });
var fallbackSpiralMeasure = (text, kind) => displayWidth(text) * (kind === "title" ? 5.88 : 4.68);
function truncateSpiralText(text, width, measure) {
  if (measure(text) <= width) return text;
  if (measure("…") > width) return "";
  const parts = [...spiralGraphemes.segment(text)];
  let lo = 0, hi = parts.length - 1;
  while (lo < hi) {
    const n = Math.ceil((lo + hi) / 2);
    if (measure(text.slice(0, parts[n].index) + "…") <= width) lo = n;
    else hi = n - 1;
  }
  return text.slice(0, parts[lo].index) + "…";
}
function resolveSpiralLabelPolicy(mode = "auto", containerW = 0, { dayRel = 0, debug = false } = {}) {
  const m = ["auto", "active", "on", "off"].includes(mode) ? mode : "auto";
  const w = Number(containerW) || 0;
  const narrow = w > 0 && w < 540;
  if (debug) return { mode: m, show: true, includeDone: true, narrow };
  if (m === "off") return { mode: m, show: false, includeDone: false, narrow: false };
  if (m === "on") return { mode: m, show: true, includeDone: true, narrow };
  if (m === "active") return { mode: m, show: true, includeDone: false, narrow };
  if (w < 360) return { mode: m, show: false, includeDone: false, narrow: true };
  if (w >= 540) return { mode: m, show: true, includeDone: true, narrow: false };
  return { mode: m, show: true, includeDone: dayRel < 0, narrow: true };
}
function computeSpiralLabelScale(containerW, vbWidth, { targetTitlePx = 10.8, baseTitlePx = 10.5, maxScale = 1.34 } = {}) {
  if (!(containerW > 0) || !(vbWidth > 0) || containerW >= vbWidth) return 1;
  const renderScale = containerW / vbWidth;
  const needed = targetTitlePx / (baseTitlePx * renderScale);
  return Math.round(Math.min(maxScale, Math.max(1, needed)) * 100) / 100;
}
function msToNextMinute(nowMs = Date.now()) {
  return Math.max(250, 6e4 - nowMs % 6e4 + 50);
}
function formatSpiralLabel(entry, maxCols = 18, compact = false) {
  const rawLabel = String(entry?.label || "").trim();
  const hadBot = /^🤖\s*/.test(rawLabel);
  let body = rawLabel.replace(/^🤖\s*/, "").trim();
  const pm = /^([^\s].{0,48}?)\s*->\s*(.+)$/.exec(body);
  if (pm && pm[2].trim()) body = pm[2].trim();
  const isDone = !!entry?.done;
  const isMirror = !!entry?.isMirror;
  const isAi = !!entry?.isAi || hadBot;
  const pfx = isDone ? "✓ " : isMirror ? "↗ " : "";
  const title = truncDisplay(body, Math.max(8, (Number(maxCols) || 18) - (pfx ? 2 : 0)));
  const text = `${pfx}${title}`;
  const hasSpan = entry?.start != null && entry?.end != null && Number.isFinite(entry.start) && Number.isFinite(entry.end);
  const spanMin = hasSpan ? Math.max(1, Math.round(entry.end - entry.start)) : 0;
  const showMin = entry?.totalDur > 0 ? Math.round(entry.totalDur) : spanMin;
  const durText = showMin > 0 ? dur(showMin) : "";
  const pctText = !isDone && entry?.progress > 0 && entry.progress < 1 ? `${Math.round(entry.progress * 100)}%` : "";
  let meta = "";
  if (!compact) {
    if (hasSpan) {
      meta = `${isAi ? "🤖 " : ""}${clockRange(entry.start, entry.end)}${durText ? ` · ${durText}` : ""}${pctText ? ` · ${pctText}` : ""}`;
    } else if (isAi || durText || pctText) {
      meta = [isAi ? "🤖" : "", durText, pctText].filter(Boolean).join(" · ");
    }
  }
  const inlineDur = compact ? [pctText, durText].filter(Boolean).join(" ") : "";
  return { text, meta, durText: inlineDur, isAi, isMirror };
}
function layoutSpiralLabels(entries, opts = {}) {
  const { cx = 160, cy = 160, maxLabels = 10, containerW = 0, fontScale = 1, includeDone = true } = opts;
  const fs = Math.max(1, Number(fontScale) || 1);
  const measure = opts.measure || ((text, kind) => fallbackSpiralMeasure(text, kind) * fs);
  const source = includeDone === false ? (entries || []).filter((e) => e && !e.done) : entries || [];
  if (!Array.isArray(source) || !source.length) return [];
  const bestByItem = /* @__PURE__ */ new Map();
  for (const e of source) {
    if (!e || !e.label) continue;
    const span = Math.max(0, (e.end ?? 0) - (e.start ?? 0));
    const key = e.item ?? `${e.label}|${e.start}`;
    const prev = bestByItem.get(key);
    if (!prev || span > prev._span) bestByItem.set(key, { ...e, _span: span });
  }
  const picked = [...bestByItem.values()].sort((a, b) => (b.prioWeight || 0) - (a.prioWeight || 0) || b._span - a._span).slice(0, maxLabels).sort((a, b) => (a.midAngle ?? 0) - (b.midAngle ?? 0));
  const narrow = containerW > 0 && containerW < 540;
  const veryNarrow = containerW > 0 && containerW < 440;
  const vertexCos = opts.vertexCos ?? (narrow ? 0.52 : 0.22);
  const padY = opts.padY ?? (narrow ? Math.round(58 * fs) : 48);
  const counts = { left: 0, right: 0, vertex: 0 };
  for (const e of picked) {
    const cosA = Math.cos(e.midAngle ?? 0);
    if (Math.abs(cosA) < vertexCos) counts.vertex++;
    else if (cosA < 0) counts.left++;
    else counts.right++;
  }
  const bothSides = counts.left > 0 && counts.right > 0;
  const hideInlineDur = narrow && bothSides;
  const maxBoxW = opts.maxBoxW ?? (narrow ? bothSides ? Math.round((veryNarrow ? 104 : 114) * fs) : Math.round(130 * fs) : bothSides ? 116 : 148);
  const padX = opts.padX ?? (narrow ? maxBoxW + 10 : bothSides ? 124 : 148);
  const ringClearR = narrow ? 158 : 166;
  const ringClearPad = narrow ? 6 : 9;
  const ringHitR = narrow ? 156 : 163;
  const minY = cy - 160 - padY + 4, maxY = cy + 160 + padY - 4;
  const placed = [];
  const hitsRing = (cand) => {
    const nx = Math.max(cand.x, Math.min(cx, cand.x + cand.w));
    const ny = Math.max(cand.y, Math.min(cy, cand.y + cand.h));
    return Math.hypot(nx - cx, ny - cy) < ringHitR;
  };
  const collides = (cand, gapY) => hitsRing(cand) || placed.some((p) => cand.x < p.x + p.w + 4 && cand.x + cand.w + 4 > p.x && cand.y < p.y + p.h + Math.max(gapY, p.gapY || 3) && cand.y + cand.h + Math.max(gapY, p.gapY || 3) > p.y);
  const ordered = [
    ...picked.filter((e) => Math.abs(Math.cos(e.midAngle ?? 0)) < vertexCos),
    ...picked.filter((e) => Math.abs(Math.cos(e.midAngle ?? 0)) >= vertexCos)
  ];
  for (const e of ordered) {
    const a = e.midAngle ?? 0;
    const cosA = Math.cos(a), sinA = Math.sin(a);
    const atVertex = Math.abs(cosA) < vertexCos;
    const onLeft = !atVertex && cosA < 0;
    const side = atVertex ? "vertex" : onLeft ? "left" : "right";
    const hasRichMeta = e.start != null && e.end != null || e.totalDur > 0 || e.isAi || e.progress > 0 && e.progress < 1;
    const wantCompact = narrow || counts[side] > 5 || !hasRichMeta;
    const fmt = formatSpiralLabel(e, Infinity, wantCompact);
    if (hideInlineDur) fmt.durText = "";
    const compact = wantCompact || !fmt.meta;
    const h = Math.round((compact ? 16 : 27) * fs);
    const gapY = Math.max(3, Math.round((compact ? 3 : 5) * fs));
    const padInner = Math.round(14 * Math.min(1.15, fs));
    const textWidth = maxBoxW - padInner;
    const durWidth = fmt.durText ? measure(`  ${fmt.durText}`, "duration") : 0;
    fmt.text = truncateSpiralText(fmt.text, textWidth - durWidth, (s) => measure(s, "title"));
    fmt.meta = truncateSpiralText(fmt.meta, textWidth, (s) => measure(s, "meta"));
    const w = Math.max(Math.round(52 * fs), Math.max(measure(fmt.text, "title") + durWidth, measure(fmt.meta, "meta")) + padInner);
    const rIdeal = Math.max(168, (e.segR ?? 141) + 28);
    const xForY = (yPos, extraOut = 0, clampToPad = true) => {
      const yc = yPos + h / 2;
      const dyC = yc - cy;
      const ringClearX = Math.abs(dyC) < ringClearR ? Math.sqrt(Math.max(0, ringClearR * ringClearR - dyC * dyC)) : 0;
      const offX = Math.max(58, ringClearX + ringClearPad) + extraOut;
      const limitPad = clampToPad ? padX : padX + maxBoxW + 24;
      return onLeft ? Math.max(cx - 160 - limitPad + 4, cx - offX - w) : Math.min(cx + 160 + limitPad - 4 - w, cx + offX);
    };
    let chosenY = null, chosenX = null;
    if (atVertex) {
      const baseY = sinA < 0 ? Math.max(minY, cy - 172 - h) : Math.min(maxY - h, cy + 172);
      const baseX = Math.min(cx + 160 + padX - w - 4, Math.max(cx - 160 - padX + 4, cx + rIdeal * cosA - w / 2));
      const vStep = narrow || fs > 1 ? Math.max(14, Math.round((h + gapY) * 1.05)) : 14;
      const vSteps = sinA < 0 ? [0, -vStep, -vStep * 2] : [0, vStep, vStep * 2];
      const hSteps = narrow || fs > 1 ? [0, -64, 64, -120, 120] : [0, -44, 44, -96, 96, -132, 132];
      for (const dy of vSteps) {
        const y = Math.min(maxY - h, Math.max(minY, baseY + dy));
        for (const dx of hSteps) {
          const x = Math.min(cx + 160 + padX - w - 4, Math.max(cx - 160 - padX + 4, baseX + dx));
          if (!collides({ x, y, w, h }, gapY)) {
            chosenY = y;
            chosenX = x;
            break;
          }
        }
        if (chosenY != null) break;
      }
    } else {
      const sideMinY = cy - (narrow ? 156 : 154), sideMaxY = cy + (narrow ? 156 : 154) - h;
      const idealY = Math.min(sideMaxY, Math.max(sideMinY, cy + rIdeal * sinA - h / 2));
      const sideStep = narrow || fs > 1 ? Math.max(18, Math.round((h + gapY) * 1.05)) : 18;
      const sideOffsets = [0];
      for (let k = 1; k <= 7; k++) sideOffsets.push(k * sideStep, -k * sideStep);
      for (const dy of sideOffsets) {
        const y = Math.min(sideMaxY, Math.max(sideMinY, idealY + dy));
        const x = xForY(y);
        if (!collides({ x, y, w, h }, gapY)) {
          chosenY = y;
          chosenX = x;
          break;
        }
      }
      if (chosenY == null && !narrow) {
        const extraOut = Math.round(maxBoxW * 0.8 + 14);
        for (const dy of sideOffsets) {
          const y = Math.min(sideMaxY, Math.max(sideMinY, idealY + dy));
          const x = xForY(y, extraOut, false);
          if (!collides({ x, y, w, h }, gapY)) {
            chosenY = y;
            chosenX = x;
            break;
          }
        }
      }
    }
    if (chosenY == null) continue;
    const ax = e.anchorX ?? cx + (e.segR ?? 141) * cosA;
    const ay = e.anchorY ?? cy + (e.segR ?? 141) * sinA;
    let endX, endY, pathD;
    if (atVertex) {
      endX = chosenX + w / 2;
      endY = sinA < 0 ? chosenY + h + 4 : chosenY - 4;
      const ctrlX = ax, ctrlY = (ay + endY) / 2;
      pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} Q ${ctrlX.toFixed(1)},${ctrlY.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;
    } else {
      endX = onLeft ? chosenX + w + 5 : chosenX - 5;
      const dyRel = Math.max(-1, Math.min(1, (ay - (chosenY + h / 2)) / 90));
      endY = chosenY + h / 2 + dyRel * Math.min(4.5, h * 0.25);
      const kx = onLeft ? Math.min(ax - 6, endX + 12) : Math.max(ax + 6, endX - 12);
      const ky = endY;
      const distA = Math.hypot(kx - ax, ky - ay);
      const distB = Math.abs(endX - kx);
      if (distA >= 10 && distB >= 6) {
        const cr = Math.min(5, distA * 0.4, distB * 0.5);
        const p1x = kx - (kx - ax) / distA * cr;
        const p1y = ky - (ky - ay) / distA * cr;
        const p2x = kx + Math.sign(endX - kx) * cr;
        const p2y = ky;
        pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} L ${p1x.toFixed(1)},${p1y.toFixed(1)} Q ${kx.toFixed(1)},${ky.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} L ${endX.toFixed(1)},${endY.toFixed(1)}`;
      } else {
        pathD = `M ${ax.toFixed(1)},${ay.toFixed(1)} Q ${kx.toFixed(1)},${ky.toFixed(1)} ${endX.toFixed(1)},${endY.toFixed(1)}`;
      }
    }
    placed.push({
      item: e.item,
      text: fmt.text,
      meta: fmt.meta,
      durText: fmt.durText,
      compact,
      gapY,
      fontScale: fs,
      x: chosenX,
      y: chosenY,
      w,
      h,
      onLeft,
      atVertex,
      sinA,
      anchorX: ax,
      anchorY: ay,
      endX,
      endY,
      pathD,
      toneCls: e.toneCls || "",
      done: !!e.done,
      color: e.color || ""
    });
  }
  return placed;
}
function computeSpiralViewBox(placedLabels, opts = {}) {
  const padX = opts.padX ?? 8, padY = opts.padY ?? 6;
  let minX = -10, maxX = 330, minY = -10, maxY = 330;
  for (const lb of placedLabels || []) {
    minX = Math.min(minX, Math.floor(lb.x - padX));
    maxX = Math.max(maxX, Math.ceil(lb.x + lb.w + padX));
    minY = Math.min(minY, Math.floor(lb.y - padY));
    maxY = Math.max(maxY, Math.ceil(lb.y + lb.h + padY));
  }
  const w = Math.max(320, maxX - minX);
  const h = Math.max(320, maxY - minY);
  return { x: minX, y: minY, w, h, viewBox: `${minX} ${minY} ${w} ${h}`, maxWidth: Math.min(680, Math.max(340, Math.ceil(w))) };
}
function spiralGeometry(S, E) {
  const size = 320, c = size / 2, R0 = 141, R1 = 41;
  const ang = (t2) => t2 / 60 % 12 / 12 * Math.PI * 2 - Math.PI / 2;
  const rad = (t2) => R0 - (R0 - R1) * (Math.min(Math.max(t2, S), E) - S) / (E - S);
  const pt = (t2, dr = 0) => [c + (rad(t2) + dr) * Math.cos(ang(t2)), c + (rad(t2) + dr) * Math.sin(ang(t2))];
  const arc = (a, b, dr = 0) => {
    a = Math.max(a, S);
    b = Math.min(b, E);
    if (b <= a) return null;
    const n = Math.max(1, Math.ceil((b - a) / 2));
    let d = "";
    for (let i = 0; i <= n; i++) d += (i ? " L " : "M ") + pt(a + (b - a) * i / n, dr).map((v) => v.toFixed(2)).join(" ");
    return d;
  };
  return { size, c, ang, rad, pt, arc };
}
function nearestSpiralMinute(x, y, { pt = null, min = 0, max = 0, step = 5, fallback = min } = {}) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || typeof pt !== "function" || !(max >= min)) {
    return fallback;
  }
  const s = Math.max(1, Math.round(step) || 5);
  let best = fallback;
  let bestDist = Infinity;
  const testCandidate = (tm) => {
    const [px, py] = pt(tm);
    const d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = tm;
    }
  };
  testCandidate(min);
  const firstStep = Math.ceil(min / s) * s;
  const lastStep = Math.floor(max / s) * s;
  for (let tm = firstStep; tm <= lastStep; tm += s) {
    testCandidate(tm);
  }
  if (max !== min) testCandidate(max);
  return best;
}
function suggestSlotRange(slotStart, slotEnd, clickedMin, { defaultDur = 30, snap = 5, preferFullMax = 60 } = {}) {
  const s = Math.round(slotStart);
  const e = Math.round(slotEnd);
  const wantFallback = Math.max(5, Math.round(defaultDur) || 30);
  if (!(e > s)) return { start: s, end: s + wantFallback };
  const span = e - s;
  if (span <= preferFullMax) return { start: s, end: e };
  const want = Math.min(span, wantFallback);
  const snapUnit = Math.max(1, Math.round(snap) || 5);
  const baseStart = Number.isFinite(clickedMin) ? Math.round(clickedMin / snapUnit) * snapUnit : s;
  const start = Math.max(s, Math.min(e - want, baseStart));
  const end = Math.min(e, start + want);
  return { start, end };
}
var SPIRAL_LANES = [0, 4, -4, 7.5, -7.5, 10.5];
function spiralSegmentPath(a, b, laneOffset, rad, arc) {
  const k = 2 * Math.PI * rad((a + b) / 2) / 720;
  const gap = (b - a) * k > 6 ? 0.8 / k : 0;
  return arc(a + gap, b - gap, laneOffset);
}
function spiralTaskSpans(items, plan, orphans, playing = false) {
  return [
    ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
    ...items.filter((i) => isCountedDoneTask(i)).flatMap((t2) => playing ? t2._fullSegments || t2.segments || [] : t2.segments || []),
    ...plan.queue.flatMap((t2) => t2.segments || []),
    ...plan.suspended.flatMap((t2) => t2.worked || []),
    ...orphans.flatMap((o) => o.segs || []),
    ...items.filter((i) => i.kind === "log").map((l) => [l.start, l.start])
  ];
}
function forEachSpiralSegment(items, plan, orphans, { hideDone, playing, now, dayRel }, drawSeg) {
  const isRev = (item) => getHooks().extraReviewParser?.(item) || false;
  const shallowTop = (arr) => [...arr].sort((a, b) => (b.indent || 0) - (a.indent || 0));
  const altTasks = new Set(plan.queue.filter((t2) => t2.segments.length > t2.workedN).sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]).filter((_, idx) => idx % 2 === 1));
  const altEvents = new Set(items.filter((i) => i.kind === "event" && i.state !== "done" && !i.cal).sort((a, b) => a.start - b.start).filter((_, idx) => idx % 2 === 1));
  for (const o of orphans) for (const [a, b] of o.segs) drawSeg(a, b, "naut-task naut-worked", o);
  for (const t2 of shallowTop(plan.suspended)) for (const [a, b] of t2.worked || []) drawSeg(a, b, "naut-task naut-worked", t2);
  if (!hideDone) {
    for (const t2 of shallowTop(items.filter((i) => isCountedDoneTask(i)))) {
      const segs = playing ? t2._fullSegments || t2.segments || [] : t2.segments || [];
      for (const [a, b] of segs) {
        const b1 = playing ? Math.min(b, now) : b;
        if (b1 > a) drawSeg(a, b1, isRev(t2) ? "naut-done naut-review" : t2.game ? "naut-done naut-game-seg" : t2.mainA ? "naut-done naut-main-done" : "naut-done", t2);
      }
    }
  }
  for (const t2 of shallowTop(plan.queue)) t2.segments.forEach(([a, b], i) => {
    if (i < t2.workedN) drawSeg(a, b, (t2.main ? "naut-main" : t2.prio ? "naut-prio" : "naut-task") + " naut-worked", t2);
  });
  const evs = shallowTop(items.filter((i) => i.kind === "event"));
  if (!hideDone) {
    for (const e of evs) if (e.state === "done") drawSeg(e.start, e.end, "naut-event naut-done-event", e);
  }
  for (const e of evs) if (e.state !== "done") {
    const expCls = dayRel === 0 && e.end <= now ? " naut-expired-event" : "";
    const altCls = altEvents.has(e) ? " naut-alt" : "";
    drawSeg(e.start, e.end, (e.prio ? "naut-prio" : "naut-event") + expCls + altCls, e);
  }
  for (const t2 of shallowTop(plan.queue)) t2.segments.forEach(([a, b], i) => {
    if (i >= t2.workedN) drawSeg(a, b, (t2.main ? "naut-main" : t2.prio ? "naut-prio" : "naut-task") + (t2.doing && dayRel === 0 ? " naut-live" : "") + (altTasks.has(t2) ? " naut-alt" : ""), t2);
  });
}

// src/core/validation.js
var DISCORD_WEBHOOK_RE = /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+(?:\?.*)?$/i;
function isValidDiscordWebhook(url) {
  return DISCORD_WEBHOOK_RE.test(String(url || "").trim());
}

// src/protocol/agent-deck.js
var AgentDeckAdapter = class {
  isAvailable() {
    return false;
  }
  getMode() {
    return "none";
  }
  getRawPlugin() {
    return null;
  }
  getCatalog() {
    return {};
  }
  /** @returns {AgentDeckUsageSnapshot | null} */
  getAiUsageSnapshot(_format) {
    return null;
  }
  /** @returns {Record<string, AgentDeckTaskBinding>} */
  getDayState(_dayKey, _format) {
    return {};
  }
  /** @returns {Record<string, AgentDeckTaskBinding>} */
  getTaskBindings() {
    return {};
  }
  /** @returns {Map<string, AgentDeckTaskBinding>} */
  getJournalBindings(_dayKey, _filePath, _format) {
    return /* @__PURE__ */ new Map();
  }
  getSessionMeta(_sid) {
    return null;
  }
  getSessionState(_sid) {
    return null;
  }
  listMetaKeys() {
    return [];
  }
  canOpenConversation() {
    return false;
  }
  openConversation(_session) {
    return false;
  }
  sessionsAtTask(_filePath, _line, _lines) {
    return [];
  }
  openSession(_sid, _agent) {
    return false;
  }
  getOwnJournalPolicy() {
    return null;
  }
  async applySharedJournalPolicy(_policy, _meta) {
    return false;
  }
};
var ObsidianAgentDeckBridge = class extends AgentDeckAdapter {
  constructor(getPluginFn, parseFormattedDayFn = null) {
    super();
    this._getPlugin = getPluginFn;
    this._parseDay = parseFormattedDayFn;
  }
  getRawPlugin() {
    return this._getPlugin?.() || null;
  }
  isAvailable() {
    return Boolean(this.getRawPlugin());
  }
  getMode() {
    return this.isAvailable() ? "obsidian-live" : "none";
  }
  getCatalog() {
    const deck = this.getRawPlugin();
    return deck?.catalog || deck?.agents || {};
  }
  getAiUsageSnapshot(format) {
    const deck = this.getRawPlugin();
    if (!deck || typeof deck.spiralUsageSnapshot !== "function") return null;
    const snap = deck.spiralUsageSnapshot(format);
    if (!snap || !snap.days) return null;
    const days = {};
    for (const [k, d] of Object.entries(snap.days)) {
      if (d) days[k] = { ...d, _fromDeck: true };
    }
    return {
      days,
      _fromDeck: true,
      agents: snap.agents || {},
      enabledAgents: snap.enabledAgents || []
    };
  }
  getDayState(dayKey, format) {
    const states = this.getRawPlugin()?.settings?.autoLogState;
    if (!states || !dayKey) return {};
    if (/^\d{4}_\d{2}_\d{2}$/.test(dayKey)) return states[dayKey] || {};
    if (this._parseDay) {
      const under = this._parseDay(dayKey, format);
      if (under) return states[under] || {};
    }
    const norm = String(dayKey).replace(/-/g, "_");
    return states[norm] || {};
  }
  getTaskBindings() {
    return this.getRawPlugin()?.settings?.taskBindings || {};
  }
  getJournalBindings(dayKey, filePath, format) {
    const deck = this.getRawPlugin();
    const valid = (rec) => rec && !rec.skip && !rec.gone && (!rec.path || rec.path === filePath);
    const bindings = new Map(Object.entries(this.getDayState(dayKey, format)).filter(([, rec]) => valid(rec)));
    for (const [key, rec] of Object.entries(this.getTaskBindings())) {
      if (!valid(rec) || !rec.blockId) continue;
      let sid = rec.sid || key;
      if (!rec.sid && key.includes(":")) {
        const prefix = key.split(":")[1];
        if (!prefix) continue;
        const matches = [...deck?.usage?.meta?.keys() || []].filter((id) => id.startsWith(prefix));
        if (matches.length !== 1) continue;
        sid = matches[0];
      }
      if (!bindings.has(sid)) bindings.set(sid, rec);
    }
    return bindings;
  }
  getSessionMeta(sid) {
    const deck = this.getRawPlugin();
    return sid && deck?.usage?.meta?.get(sid) || null;
  }
  getSessionState(sid) {
    const deck = this.getRawPlugin();
    const meta = this.getSessionMeta(sid);
    if (!meta) return null;
    return (deck.applyExternalState?.(meta) || meta).state || null;
  }
  canOpenConversation() {
    return typeof this.getRawPlugin()?.openConversation === "function";
  }
  openConversation(session) {
    const deck = this.getRawPlugin();
    const sid = session?.sid || session?.sessionId;
    if (!deck || typeof deck.openConversation !== "function" || !sid) return false;
    const meta = this.getSessionMeta(sid);
    deck.openConversation({
      ...meta || {},
      ...session || {},
      sid,
      agent: session?.agent || meta?.agent || "claude"
    });
    return true;
  }
  sessionsAtTask(filePath, line, lines) {
    const deck = this.getRawPlugin();
    if (!deck || typeof deck.sessionsAtTask !== "function" || !filePath || line == null) return [];
    try {
      const list = deck.sessionsAtTask(filePath, line, lines);
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }
  openSession(sid, agent = "claude") {
    const deck = this.getRawPlugin();
    if (!deck) return false;
    if (typeof deck.openSessionBySid === "function") {
      deck.openSessionBySid(sid, agent);
      return true;
    }
    if (typeof deck.openSession === "function") {
      deck.openSession(sid, agent);
      return true;
    }
    if (typeof deck.openDashboard === "function") {
      deck.openDashboard();
      return true;
    }
    return false;
  }
  getOwnJournalPolicy() {
    const deck = this.getRawPlugin();
    return typeof deck?.getOwnJournalPolicy === "function" ? deck.getOwnJournalPolicy() : null;
  }
  async applySharedJournalPolicy(policy, meta) {
    const deck = this.getRawPlugin();
    if (typeof deck?.applySharedJournalPolicy === "function") {
      await deck.applySharedJournalPolicy(policy, meta);
      return true;
    }
    return false;
  }
};
var ReadOnlySnapshotAgentDeckAdapter = class extends AgentDeckAdapter {
  /** @param {Partial<AgentDeckReadOnlySnapshot>} [snapshot] */
  constructor(snapshot = {}) {
    super();
    this._snap = snapshot && typeof snapshot === "object" ? snapshot : {};
    this._meta = new Map(Object.entries(this._snap.sessionMeta || {}));
  }
  isAvailable() {
    return Boolean(this._snap && (this._snap.days || this._snap.autoLogState || this._meta.size));
  }
  getMode() {
    return "readonly-snapshot";
  }
  getCatalog() {
    return this._snap.agents || {};
  }
  getAiUsageSnapshot(_format) {
    if (!this._snap.days) return null;
    const days = {};
    for (const [k, d] of Object.entries(this._snap.days)) {
      if (d) days[k] = { ...d, _fromDeck: true };
    }
    return {
      days,
      _fromDeck: true,
      agents: this._snap.agents || {},
      enabledAgents: this._snap.enabledAgents || []
    };
  }
  getDayState(dayKey) {
    const states = this._snap.autoLogState || {};
    if (!dayKey) return {};
    if (states[dayKey]) return states[dayKey];
    const norm = String(dayKey).replace(/-/g, "_");
    return states[norm] || {};
  }
  getTaskBindings() {
    return this._snap.taskBindings || {};
  }
  getJournalBindings(dayKey, filePath) {
    const valid = (rec) => rec && !rec.skip && !rec.gone && (!rec.path || rec.path === filePath);
    const bindings = new Map(Object.entries(this.getDayState(dayKey)).filter(([, rec]) => valid(rec)));
    for (const [key, rec] of Object.entries(this.getTaskBindings())) {
      if (!valid(rec) || !rec.blockId) continue;
      let sid = rec.sid || key;
      if (!rec.sid && key.includes(":")) {
        const prefix = key.split(":")[1];
        if (!prefix) continue;
        const matches = [...this._meta.keys()].filter((id) => id.startsWith(prefix));
        if (matches.length !== 1) continue;
        sid = matches[0];
      }
      if (!bindings.has(sid)) bindings.set(sid, rec);
    }
    return bindings;
  }
  getSessionMeta(sid) {
    return this._meta.get(sid) || null;
  }
  getSessionState(sid) {
    return this.getSessionMeta(sid)?.state || null;
  }
  getOwnJournalPolicy() {
    return this._snap.journalPolicy || null;
  }
};
function extractAutoKeysFromState(dayStateObj = {}) {
  const out = /* @__PURE__ */ new Set();
  for (const r of Object.values(dayStateObj || {})) {
    if (!r?.key || r.skip || r.gone) continue;
    out.add(r.key);
    const cleaned = workKey(cleanLabel(r.key));
    if (cleaned) out.add(cleaned);
  }
  return out;
}
function buildAgentDeckReadOnlySnapshot({ usageStore, autoLogState, taskBindings, sessionMeta, journalPolicy, dateNow = /* @__PURE__ */ new Date() } = {}) {
  return {
    schemaVersion: 1,
    generatedAt: dateNow.getTime(),
    todayKey: fmtDate(dateNow, "YYYY_MM_DD"),
    days: usageStore?.days || {},
    agents: usageStore?.agents || {},
    enabledAgents: usageStore?.enabledAgents || [],
    autoLogState: autoLogState || {},
    taskBindings: taskBindings || {},
    sessionMeta: sessionMeta instanceof Map ? Object.fromEntries(sessionMeta.entries()) : sessionMeta || {},
    journalPolicy: journalPolicy || null
  };
}

// src/core/ai-core.js
function aiDay(ms, cfg) {
  const cutoff = journalDayCutoff(cfg);
  const d = new Date(ms - cutoff * 36e5);
  const mid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return { key: fmtDate(d, cfg.format), t: (ms - mid) / 6e4 };
}
var aiAgent = (x) => x && x.agent ? x.agent : "claude";
var aiAgentName = (id, catalog = null) => AI_AGENTS[id] || catalog?.[id]?.short || catalog?.[id]?.name || String(id || "Claude");
var aiAgentColor = (id, catalog = null) => AI_AGENT_COLORS[id] || catalog?.[id]?.color || "#6f86a8";
var dayAgentKeys = (day) => {
  if (!day) return [];
  if (!day.by) return day.segs?.length ? ["claude"] : [];
  const base = Object.keys(AI_AGENTS).filter((k) => day.by[k]);
  const extra = Object.keys(day.by).filter((k) => !AI_AGENTS[k]).sort();
  return [...base, ...extra];
};
var aiPrimary = (cfg) => cfg && AI_AGENTS[cfg.aiPrimary] ? cfg.aiPrimary : "claude";
var aiOn = (cfg) => Object.keys(AI_AGENTS).filter((k) => !(cfg && cfg.aiAgents) || cfg.aiAgents[k] !== false || k === aiPrimary(cfg));
var aiWhere = (x, catalog = null) => {
  const a = aiAgent(x), app = x.app || "";
  if (a === "claude") return app === "cli" ? t("ai.terminal") : t("ai.claude_desktop");
  if (a === "codex") return /desktop/i.test(app) ? t("ai.codex_desktop") : /tui|cli|exec/i.test(app) ? t("ai.codex_terminal") : "Codex";
  if (a === "dsh") return "DeepSeek Harness";
  if (a === "antigravity") return "Antigravity";
  return aiAgentName(a, catalog);
};
function aiPick(day, cfg) {
  if (!day) return null;
  if (day._fromDeck) return day;
  const on = new Set(aiOn(cfg));
  const by = day.by || { claude: { wall: day.wall, agent: day.agent, out: day.out, segs: day.segs } };
  const keep = Object.keys(by).filter((k) => on.has(k));
  if (keep.length === Object.keys(by).length) return day;
  if (!keep.length) return null;
  const list = (day.list || []).filter((x) => on.has(aiAgent(x)));
  const segs = unionSegs(keep.flatMap((k) => by[k].segs.map(([a, b]) => [a, b])));
  const sum = (f) => keep.every((k) => by[k][f] != null) ? keep.reduce((n, k) => n + by[k][f], 0) : day[f];
  const proj = {};
  for (const [name, p] of Object.entries(day.proj || {})) {
    const agents = Object.fromEntries(Object.entries(p.agents || {}).filter(([k]) => on.has(k)));
    const min = Object.values(agents).reduce((n, m) => n + m, 0), out = list.filter((x) => x.dir === name).reduce((n, x) => n + x.out, 0);
    if (min || out) proj[name] = { min, out, agents };
  }
  const models = {};
  if (keep.every((k) => by[k].models)) for (const k of keep) for (const [m, v] of Object.entries(by[k].models)) models[m] = (models[m] || 0) + v;
  return {
    ...day,
    by: Object.fromEntries(keep.map((k) => [k, by[k]])),
    list,
    segs,
    proj,
    sessions: list.length,
    wall: Math.round(segs.reduce((n, [a, b]) => n + b - a, 0)),
    agent: sum("agent"),
    out: sum("out"),
    calls: sum("calls"),
    fresh: sum("fresh"),
    cached: sum("cached"),
    prompts: sum("prompts"),
    models: keep.every((k) => by[k].models) ? models : day.models
  };
}
function projectAiDay(raw, cfg) {
  const day = aiPick(raw, cfg);
  if (!day) return null;
  const start = cfg.dayStart * 60;
  const project = (segs) => (segs || []).flatMap(([a, b]) => {
    const shifted = normalize(a, cfg);
    if (shifted === a) return [[a, b]];
    const split = Math.min(b, start);
    return [...split < b ? [[split, b]] : [], [shifted, split + shifted - a]];
  });
  const entry = (row) => ({ ...row, segs: project(row.segs) });
  return {
    ...entry(day),
    by: day.by && Object.fromEntries(Object.entries(day.by).map(([agent, row]) => [agent, entry(row)])),
    list: (day.list || []).map(entry)
  };
}
function aiJoin(a, b) {
  if (!a || !b) return a || b || null;
  const segs = unionSegs([...a.segs || [], ...b.segs || []].map(([x, y]) => [x, y]));
  const proj = JSON.parse(JSON.stringify(a.proj || {}));
  for (const [n, p] of Object.entries(b.proj || {})) {
    const q = proj[n] || (proj[n] = { min: 0, out: 0 });
    q.min += p.min || 0;
    q.out += p.out || 0;
    for (const [k, m] of Object.entries(p.agents || {})) (q.agents || (q.agents = {}))[k] = (q.agents[k] || 0) + m;
  }
  const models = { ...a.models || {} };
  for (const [m, v] of Object.entries(b.models || {})) models[m] = (models[m] || 0) + v;
  const add = (f) => (a[f] || 0) + (b[f] || 0), list = [...a.list || [], ...b.list || []];
  return {
    ...a,
    by: { ...a.by || {}, ...b.by || {} },
    list,
    sessions: list.length,
    segs,
    wall: Math.round(segs.reduce((n, [x, y]) => n + y - x, 0)),
    proj,
    models,
    agent: add("agent"),
    out: add("out"),
    fresh: add("fresh"),
    cached: add("cached"),
    calls: add("calls"),
    prompts: add("prompts")
  };
}
function aiProject(cwd, homeDir = "") {
  if (!cwd) return "?";
  const norm = normPath(cwd);
  if (/\/WorkBuddy\/\d{4}-\d\d-\d\d/.test(norm)) return "WorkBuddy";
  const p = norm.split("/.claude/worktrees/")[0].replace(/\/+$/, "");
  const resolvedHome = homeDir || getHooks().getHomeDir?.() || "";
  const home = normPath(resolvedHome).replace(/\/+$/, "");
  return home && p === home ? "~" : pathBase(p) || p;
}
function aiIsPrompt(d) {
  if (d.isMeta || d.isSidechain) return false;
  const c = d.message && d.message.content;
  const text = typeof c === "string" ? c : Array.isArray(c) && !c.some((b) => b.type === "tool_result") ? c.filter((b) => b.type === "text").map((b) => b.text).join("") : "";
  return text.trim() && !/^\s*(<(command-|local-command|system-reminder|task-notification|ci-monitor)|\[Request interrupted)/.test(text) ? text.trim() : "";
}
function aiStep(name, input) {
  const i = input || {}, n = String(name || "");
  const cut = (x) => {
    x = String(x || "").replace(/\s+/g, " ").trim();
    return x.length > 36 ? x.slice(0, 35) + "…" : x;
  };
  if (/^(Bash|shell|local_shell_call|exec_command|shell_command)$/i.test(n)) return cut(i.description || (Array.isArray(i.command) ? i.command[i.command.length - 1] : i.command || i.cmd) || t("ai.running_a_command"));
  if (/^(Edit|MultiEdit|NotebookEdit|apply_patch|str_replace_editor)$/i.test(n)) return cut(t("ai.editing_tpl", { v0: pathBase(i.file_path || i.notebook_path || i.path) || t("ai.a_file") }));
  if (/^(Write|create_file)$/i.test(n)) return cut(t("ai.writing_tpl", { v0: pathBase(i.file_path || i.path) }));
  if (/^(Read|view)$/i.test(n)) return cut(t("ai.reading_tpl", { v0: pathBase(i.file_path || i.path) }));
  if (/^(Grep|Glob|search)$/i.test(n)) return cut(t("ai.searching_tpl", { v0: i.pattern || i.query || "" }));
  if (/^(Agent|Task|subagent)$/i.test(n)) return cut(t("ai.delegating_tpl", { v0: i.description || "" }));
  if (/^(WebSearch|web_search)$/i.test(n)) return cut(t("ai.searching_the_web_for_tpl", { v0: i.query || "" }));
  if (/^(WebFetch|web_fetch)$/i.test(n)) return t("ai.reading_a_web_page");
  if (n === "Skill") return cut(t("ai.using_skill_tpl", { v0: i.skill || "" }));
  if (/^todo/i.test(n)) return t("ai.updating_to_dos");
  return cut(n.startsWith("mcp__") ? n.split("__").pop() : n);
}
var todoOf = (pairs) => {
  if (!pairs.length) return null;
  const cur = (pairs.find(([st]) => st === "in_progress") || [])[1] || "";
  return { done: pairs.filter(([st]) => st === "completed").length, total: pairs.length, cur: String(cur).replace(/\s+/g, " ").slice(0, 36) };
};
var fmtTok = (n) => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(n);
var tokUsed = (x) => x ? (x.out || 0) + (x.fresh || 0) : 0;
function aiFor(segs, list, label = "") {
  const words = /* @__PURE__ */ new Set([...label.toLowerCase().match(/[a-z0-9][a-z0-9.+-]{2,}/g) || []]);
  for (const run2 of label.match(/\p{Script=Han}+/gu) || []) for (let i = 0; i + 1 < run2.length; i++) words.add(run2.slice(i, i + 2));
  const out = [];
  for (const x of list || []) {
    let ov = 0;
    for (const [a, b] of segs || []) for (const [c, d] of x.segs || []) ov += Math.max(0, Math.min(b, d) - Math.max(a, c));
    if (ov < 2) continue;
    const hay = `${x.title || ""} ${x.text || ""}`.toLowerCase();
    let hit = 0;
    for (const w of words) if (hay.includes(w)) hit++;
    out.push({ ...x, overlap: Math.round(ov), related: words.size > 0 && hit >= Math.min(2, words.size) });
  }
  return out.sort((a, b) => b.related - a.related || b.overlap - a.overlap);
}
function aiSegmentSessions(list, agent, start, end) {
  return (list || []).filter((x) => aiAgent(x) === agent).map((x) => ({
    ...x,
    overlap: unionMin((x.segs || []).map(([a, b]) => [Math.max(start, a), Math.min(end, b)]).filter(([a, b]) => b > a))
  })).filter((x) => x.overlap > 0).sort((a, b) => b.overlap - a.overlap || (b.min || 0) - (a.min || 0));
}
function aiHoverSession(x, meta = {}, current = true) {
  const clean = (v, max = 160) => String(v || "").replace(/```[\s\S]*?(?:```|$)/g, " ").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^\s*[-*+]\s+/gm, "").replace(/\s*\^[a-z0-9-]+\s*$/i, "").replace(/\s+/g, " ").trim().slice(0, max);
  const m = current ? meta : {};
  const rounds = Array.isArray(m.rounds) ? m.rounds : [];
  const done = rounds.filter((r) => r.summary || r.doneAt && r.said).slice(-1)[0];
  const todo = aiAgent(x) === "claude" && m.todo;
  return {
    title: clean(m.title || x.title || (x.text || "").split(" / ")[0] || x.dir, 400),
    state: m.state || null,
    progress: todo?.total ? t("ai.steps_tpl", { v0: todo.done, v1: todo.total, v2: todo.cur ? ` · ${clean(todo.cur, 70)}` : "" }) : m.turns > 0 ? t("ai.turn_tpl", { v0: m.turns }) : "",
    step: clean(m.step, 100),
    model: clean(m.model || x.model, 100),
    cwd: m.cwd || x.cwd || "",
    reply: current ? clean(done?.summary || done?.said || m.lastText, 100) : ""
  };
}
var stripAutoPrefix = (v) => workKey(cleanLabel(String(v || "")).replace(/^🤖\s*/, ""));
function resolveTaskAgentSessions({
  item = null,
  journalLines = null,
  linkInfo = null,
  deckSessions = null,
  deckBindings = null,
  aiList = null,
  sessionMeta = null,
  fallbackSessions = null,
  isAuto = false
} = {}) {
  if (!item || item.kind !== "task") return [];
  const aiBySid = /* @__PURE__ */ new Map();
  for (const entry of aiList || []) {
    if (entry?.sid && !aiBySid.has(entry.sid)) aiBySid.set(entry.sid, entry);
  }
  const bySid = /* @__PURE__ */ new Map();
  const add = (raw) => {
    const sid = raw?.sid || raw?.sessionId;
    if (!sid || bySid.has(sid)) return;
    const aiRec = aiBySid.get(sid) || null;
    const meta = typeof sessionMeta === "function" ? sessionMeta(sid) : null;
    const merged = {
      ...aiRec || {},
      ...meta || {},
      ...raw,
      sid,
      agent: raw?.agent || meta?.agent || aiRec?.agent || "claude",
      title: raw?.title || meta?.title || aiRec?.title || "",
      cwd: raw?.cwd || meta?.cwd || aiRec?.cwd || "",
      dir: raw?.dir || aiRec?.dir || (meta?.cwd ? pathBase(meta.cwd) : ""),
      app: raw?.app || meta?.app || aiRec?.app || "",
      min: raw?.min ?? aiRec?.min ?? 0,
      out: raw?.out ?? aiRec?.out ?? 0,
      fresh: raw?.fresh ?? aiRec?.fresh ?? 0,
      cached: raw?.cached ?? aiRec?.cached ?? 0,
      segs: raw?.segs || aiRec?.segs || [],
      related: raw?.related !== false
    };
    bySid.set(sid, merged);
  };
  for (const s of deckSessions || []) add(s);
  if (linkInfo?.sid) add(linkInfo);
  if (deckBindings && typeof deckBindings[Symbol.iterator] === "function") {
    const rawLine = Array.isArray(journalLines) && item.line != null ? journalLines[item.line] || "" : "";
    const bm = /\^([a-z0-9-]+)\s*$/i.exec(rawLine.trimEnd());
    const blockId = bm ? bm[1] : "";
    const itemNorm = stripAutoPrefix(item.label);
    for (const [sidKey, rec] of deckBindings) {
      if (!rec) continue;
      const sid = rec.sid || sidKey;
      if (!sid) continue;
      const matchBlock = blockId && rec.blockId === blockId;
      const matchKey = itemNorm && rec.key && stripAutoPrefix(rec.key) === itemNorm;
      if (matchBlock || matchKey) {
        add({ sid, agent: rec.agent || "claude", key: rec.key });
      }
    }
  }
  if (!bySid.size && Array.isArray(fallbackSessions) && fallbackSessions.length) {
    const rel = fallbackSessions.filter((s) => s?.related);
    const chosen = rel.length ? rel : isAuto ? [fallbackSessions[0]] : [];
    for (const s of chosen) add(s);
  }
  return [...bySid.values()];
}

// src/core/spiral-scene.js
var truncText2 = (s, n) => {
  const str = String(s || "");
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
};
var POMO_RING_OFFSET = 11.5;
function resolveToneClass(item, deckState = null) {
  if (item.kind === "event") return item.prio ? "is-prio" : "is-event";
  if (isReviewItem(item) && item.state === "done") return "is-review";
  if (item.game && item.state === "done") return "is-game";
  if (item.main || item.mainA) return "is-main";
  if (item.prio) return "is-prio";
  const st = taskStatus(item, deckState);
  return st ? `is-kw-${st}` : "is-task";
}
function describePlaybackMoment(simNow, { items = [], plan = null, orphans = [], hideDone = false } = {}) {
  if (!Number.isFinite(simNow)) return null;
  const byShallow = (a, b) => (a.indent || 0) - (b.indent || 0);
  const hitSeg = (segs) => (segs || []).find(([a, b]) => a <= simNow && simNow < b) || null;
  const evs = items.filter((i) => i.kind === "event" && (!hideDone || i.state !== "done")).sort(byShallow);
  for (const e of evs) {
    if (e.start <= simNow && simNow < e.end) {
      return {
        time: clockRange(e.start, e.end),
        text: workKey(e.label),
        sub: e.cal ? `📅 ${e.cal.calendar}` : dur(e.end - e.start)
      };
    }
  }
  if (!hideDone) {
    const dones = items.filter((i) => isCountedDoneTask(i)).sort(byShallow);
    for (const tk of dones) {
      const seg = hitSeg(tk._fullSegments || tk.segments || (tk.actual ? [tk.actual] : tk.worked));
      if (seg) {
        return {
          time: clockRange(seg[0], seg[1]),
          text: `✓ ${workKey(tk.label)}`,
          sub: dur(seg[1] - seg[0])
        };
      }
    }
  }
  const q = [...plan?.queue || []].sort(
    (a, b) => (a.doing ? 0 : 1) - (b.doing ? 0 : 1) || (a.main ? 0 : 1) - (b.main ? 0 : 1) || byShallow(a, b)
  );
  for (const tk of q) {
    const seg = hitSeg(tk.segments);
    if (seg) {
      return {
        time: clockRange(seg[0], seg[1]),
        text: workKey(tk.label),
        sub: dur(seg[1] - seg[0])
      };
    }
  }
  for (const o of orphans) {
    const seg = hitSeg(o.segs);
    if (seg) return { time: clockRange(seg[0], seg[1]), text: workKey(o.label), sub: dur(seg[1] - seg[0]) };
  }
  for (const tk of [...plan?.suspended || []].sort(byShallow)) {
    const seg = hitSeg(tk.worked);
    if (seg) return { time: clockRange(seg[0], seg[1]), text: workKey(tk.label), sub: dur(seg[1] - seg[0]) };
  }
  const freeSeg = hitSeg(plan?.free);
  if (freeSeg) {
    return {
      time: clockRange(freeSeg[0], freeSeg[1]),
      text: t("spiral.free_slot"),
      sub: dur(freeSeg[1] - freeSeg[0])
    };
  }
  return null;
}
function buildSpiralScene({
  dayKey,
  dateShortLabel = "",
  weekdayLabel = "",
  items = [],
  orphans = [],
  plan,
  cfg,
  bounds = {},
  now = 0,
  nowMs = Date.now(),
  dayRel = 0,
  playing = false,
  aiDay: aiDay2 = null,
  agentCatalog = null,
  gameDay = [],
  deckStateOf = () => null,
  aiOf = () => [],
  containerW = 0,
  debugSpiralLabels = false,
  measureLabels = null
} = {}) {
  const S0 = cfg.dayStart * 60, E0 = cfg.dayEnd * 60;
  const S1 = bounds.start ?? S0, E1 = bounds.end ?? E0;
  const pomoHistItems = (cfg.pomodoroHistory && cfg.pomodoroHistory[dayKey] || []).map((h) => ({ h, r: pomoTimeRange(h, cfg) })).filter((x) => !!x.r);
  const activePomo = dayRel === 0 && !playing && cfg.pomodoro?.active && cfg.pomodoro.active.dayKey === dayKey ? cfg.pomodoro.active : null;
  const activePomoRange = activePomo ? pomoTimeRange(activePomo, cfg) : null;
  const games = Array.isArray(gameDay) ? gameDay : [];
  const agents = !aiDay2 ? [] : aiDay2.by ? dayAgentKeys(aiDay2).filter((k) => aiDay2.by[k] && aiDay2.by[k].segs?.length).map((k) => [k, aiDay2.by[k]]) : [["claude", { segs: aiDay2.segs || [], wall: aiDay2.wall || 0, out: aiDay2.out || 0 }]];
  const daySpans = [
    ...spiralTaskSpans(items, plan, orphans, playing),
    ...pomoHistItems.map((x) => x.r),
    ...activePomoRange ? [activePomoRange] : [],
    ...aiDay2 ? aiDay2.segs || [] : [],
    ...games.map(([a, b]) => [a, b])
  ];
  const spiralBounds = computeSpiralBounds(cfg, bounds, daySpans);
  const { S, E } = spiralBounds;
  const geom = spiralGeometry(S, E);
  const { size, c, ang, rad, pt, arc } = geom;
  const delayMs = (at) => Math.round(20 + 260 * (Math.min(Math.max(at, S), E) - S) / (E - S));
  const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, {
    dayRel,
    debug: debugSpiralLabels
  });
  const showLabels = !playing && labelPolicy.show;
  const defaultViewBox = showLabels ? "-135 -40 590 400" : `0 0 ${size} ${size}`;
  const tracks = {
    mainPath: arc(S1, E1),
    offBeforePath: S1 > S ? arc(S, S1) : null,
    offAfterPath: E1 < E ? arc(E1, E) : null
  };
  const ticks = [];
  for (let h = Math.ceil(S / 60); h <= E / 60; h++) {
    const minute = h * 60;
    const [x, y] = pt(minute, 16);
    let notch = null;
    if (minute > S1 && minute < E1) {
      const [x1, y1] = pt(minute, -8.5);
      const [x2, y2] = pt(minute, 8.5);
      notch = { x1: +x1.toFixed(2), y1: +y1.toFixed(2), x2: +x2.toFixed(2), y2: +y2.toFixed(2) };
    }
    ticks.push({ hour: h, displayHour: h % 24, minute, x, y, notch, delayMs: delayMs(minute) });
  }
  const computeGapsAndSlots = (curPlan, simNow, precomputedGaps = null) => {
    const upto = dayRel === 0 ? Math.min(Math.max(simNow, S1), E1) : dayRel < 0 ? E1 : S1;
    const gList = precomputedGaps ?? (cfg.showUnrecorded !== false ? pastGaps(S1, E1, upto, [
      ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
      ...items.filter((i) => isCountedDoneTask(i)).flatMap((tk) => playing ? (tk._fullSegments || tk.segments || []).map(([a, b]) => [a, Math.min(b, simNow)]).filter(([a, b]) => b > a) : tk.segments || []),
      ...curPlan.queue.flatMap((tk) => tk.segments.slice(0, tk.workedN)),
      ...curPlan.suspended.flatMap((tk) => tk.worked || []),
      ...orphans.flatMap((o) => o.segs || []),
      ...aiDay2 ? aiDay2.segs || [] : [],
      ...games.map(([a, b]) => [a, b])
    ]) : []);
    const gapEls = [];
    for (const [a, b] of gList) {
      const d = arc(a, b);
      if (!d) continue;
      gapEls.push({
        start: a,
        end: b,
        d,
        hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
        hoverText: t("spiral.not_recorded")
      });
    }
    const slotEls = [];
    if (dayRel >= 0) {
      for (const [a, b] of curPlan.free || []) {
        const d = b - a >= 1 ? arc(a, b) : null;
        if (!d) continue;
        const isNow = dayRel === 0 && a <= simNow && simNow < b;
        slotEls.push({
          start: a,
          end: b,
          d,
          isNow,
          hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
          hoverText: isNow ? t("spiral.free_now") : t("spiral.free_slot")
        });
      }
    }
    return { gaps: gapEls, slots: slotEls, rawGaps: gList };
  };
  const initialGapsSlots = computeGapsAndSlots(plan, now);
  const laneStep = agents.length > 5 ? Math.max(2.6, 20 / agents.length) : 4.2;
  const laneOffset = -11.5 - laneStep * Math.max(1, agents.length);
  const agentArcs = [];
  agents.forEach(([k, g], lane) => {
    const aColor = aiAgentColor(k, agentCatalog);
    const aName = aiAgentName(k, agentCatalog);
    for (const [a, b] of g.segs || []) {
      const endMin = Math.max(b, a + 3);
      const d = arc(a, endMin, -11.5 - laneStep * lane);
      if (!d) continue;
      const sessions = aiSegmentSessions(aiDay2?.list || [], k, a, b);
      agentArcs.push({
        agentKey: k,
        agentName: aName,
        agentColor: aColor,
        knownAgent: Boolean(AI_AGENTS[k]),
        useAntigravityGradient: k === "antigravity",
        lane,
        start: a,
        end: endMin,
        rawEnd: b,
        d,
        delayMs: delayMs(a),
        sessions
      });
    }
  });
  const agentTrack = {
    agents,
    laneStep,
    laneOffset,
    hasAntigravity: agents.some(([k]) => k === "antigravity"),
    arcs: agentArcs
  };
  const gameTrack = [];
  for (const [a, b, name] of games) {
    const endMin = Math.max(b, a + 3);
    const d = arc(a, endMin, laneOffset - 1.5);
    if (!d) continue;
    gameTrack.push({
      start: a,
      end: endMin,
      rawEnd: b,
      name,
      d,
      delayMs: delayMs(a),
      hoverTime: `${clock(a)}–${clock(b)} · ${dur(b - a)}`,
      hoverText: `🎮 ${name}`
    });
  }
  const reviewTrackData = getHooks().buildSpiralReviewTrack?.({
    items,
    arc,
    laneOffset,
    delayMs
  }) || { items: [], arcs: [], totalCards: 0, rounds: 0 };
  const aiName = (x) => x.title || (x.text || "").split(" / ")[0].slice(0, 40) || x.dir;
  const computeSegments = (curPlan, simNow) => {
    const segments = [];
    const labelSegsByItem = /* @__PURE__ */ new Map();
    forEachSpiralSegment(items, curPlan, orphans, {
      hideDone: cfg.hideDoneOnSpiral,
      playing,
      now: simNow,
      dayRel
    }, (a, b, cls, item) => {
      const laneOff = SPIRAL_LANES[item.lane] ?? 0;
      const d = spiralSegmentPath(a, b, laneOff, rad, arc);
      if (!d) return;
      const deckSt = deckStateOf(item);
      const kwCls = statusCls(item, "naut-kw-", deckSt);
      const rel = !playing ? aiOf(item).filter((x) => x.related) : [];
      const hoverSub = [
        item.cal ? `📅 ${item.cal.calendar}` : "",
        rel.length ? `🤖 ${rel.map(aiName).slice(0, 2).join(t("spiral.msg_1"))}` : item.clock && item.clock.who ? `🤖 ${item.clock.who}` : ""
      ].filter(Boolean).join(" · ");
      const parentHint = item.inheritedFrom != null && item.inheritedLabel ? t("spiral.parent_tpl", { v0: truncText2(item.inheritedLabel, 14) }) : "";
      const segLabel = workKey(item.label);
      segments.push({
        start: a,
        end: b,
        cls,
        kwCls,
        fullClass: `naut-seg ${cls}${kwCls}`,
        toneCls: resolveToneClass(item, deckSt),
        calColor: item.cal?.color || "",
        hasProgressDots: item.kind === "task" && item.state === "open" && item.progress > 0 && item.progress < 1 && !cls.includes("naut-worked"),
        delayMs: delayMs(a),
        laneOffset: laneOff,
        d,
        item,
        hoverTime: `${clockRange(a, b)} · ${dur(b - a)}`,
        hoverText: segLabel,
        hoverSub,
        menuHeader: `${truncText2(segLabel, 24)} · ${clockRange(a, b)}${parentHint}`
      });
      if (showLabels && (item.kind === "task" || item.kind === "event") && item.label) {
        let recs = labelSegsByItem.get(item);
        if (!recs) labelSegsByItem.set(item, recs = []);
        recs.push({ a, b, laneOff });
      }
    });
    const labelCandidates = [];
    if (showLabels) {
      for (const [item, rawRecs] of labelSegsByItem) {
        const sorted = [...rawRecs].sort((x, y) => x.a - y.a);
        const merged = [];
        for (const r of sorted) {
          const prev = merged[merged.length - 1];
          if (prev && r.a - prev.b <= 15) prev.b = Math.max(prev.b, r.b);
          else merged.push({ a: r.a, b: r.b, laneOff: r.laneOff });
        }
        let best = merged[0], spanSum = 0;
        for (const m of merged) {
          spanSum += Math.max(1, m.b - m.a);
          if (m.b - m.a > best.b - best.a) best = m;
        }
        const visA = Math.max(best.a, S), visB = Math.min(best.b, E);
        const mid = visB > visA ? (visA + visB) / 2 : (best.a + best.b) / 2;
        const [ax, ay] = pt(mid, best.laneOff + 8.5);
        const deckSt = deckStateOf(item);
        const relLbl = aiOf(item).filter((x) => x.related);
        labelCandidates.push({
          item,
          start: best.a,
          end: best.b,
          totalDur: item.clock?.total > 0 ? item.clock.total : Math.max(1, Math.round(spanSum)),
          label: workKey(item.label),
          isAi: !!item.auto || /^🤖\s*/.test(item.label || ""),
          isMirror: !!item.mirror,
          progress: item.progress,
          doing: !!item.doing && dayRel === 0,
          midAngle: ang(mid),
          segR: rad(mid) + best.laneOff,
          anchorX: ax,
          anchorY: ay,
          toneCls: resolveToneClass(item, deckSt),
          done: item.state === "done" || item.kind === "event" && dayRel === 0 && item.end <= now,
          color: item.cal?.color || "",
          prioWeight: item.doing ? 4 : item.main ? 3 : item.kind === "event" ? 2 : item.state === "open" ? 1 : 0,
          hoverTime: `${clockRange(best.a, best.b)} · ${dur(item.clock?.total > 0 ? item.clock.total : Math.max(1, Math.round(spanSum)))}`,
          hoverText: workKey(item.label),
          hoverSub: [
            item.cal ? `📅 ${item.cal.calendar}` : "",
            relLbl.length ? `🤖 ${relLbl.map(aiName).slice(0, 2).join(t("spiral.msg_1"))}` : item.clock && item.clock.who ? `🤖 ${item.clock.who}` : ""
          ].filter(Boolean).join(" · "),
          parentHint: item.inheritedFrom != null && item.inheritedLabel ? t("spiral.parent_tpl", { v0: truncText2(item.inheritedLabel, 14) }) : ""
        });
      }
    }
    let labelsLayout = null;
    if (showLabels) {
      const estVbW = labelPolicy.narrow ? 470 : 540;
      const svgAvailW = containerW > 24 ? containerW - 24 : containerW;
      let fontScale = computeSpiralLabelScale(svgAvailW, estVbW);
      let measure = measureLabels ? measureLabels(fontScale) : ((txt, kind) => fallbackSpiralMeasure(txt, kind) * fontScale);
      let placed = layoutSpiralLabels(labelCandidates, {
        cx: c,
        cy: c,
        measure,
        containerW,
        fontScale,
        includeDone: labelPolicy.includeDone
      });
      let viewBox = computeSpiralViewBox(placed);
      const refinedScale = computeSpiralLabelScale(svgAvailW, viewBox.w);
      if (Math.abs(refinedScale - fontScale) >= 0.05) {
        fontScale = refinedScale;
        measure = measureLabels ? measureLabels(fontScale) : ((txt, kind) => fallbackSpiralMeasure(txt, kind) * fontScale);
        placed = layoutSpiralLabels(labelCandidates, {
          cx: c,
          cy: c,
          measure,
          containerW,
          fontScale,
          includeDone: labelPolicy.includeDone
        });
        viewBox = computeSpiralViewBox(placed);
      }
      labelsLayout = { fontScale, placed, viewBox };
    }
    return { segments, labelCandidates, labelsLayout };
  };
  const initialSegments = computeSegments(plan, now);
  const logs = [];
  for (const l of items.filter((i) => i.kind === "log")) {
    if (l.start < S || l.start > E) continue;
    const [x, y] = pt(l.start);
    logs.push({
      start: l.start,
      x,
      y,
      delayMs: delayMs(l.start),
      hoverTime: clockDay(l.start),
      hoverText: l.label,
      item: l
    });
  }
  const pomoHistory = [];
  for (const { h, r } of pomoHistItems) {
    const a = Math.max(S, r[0]), b = Math.min(E, r[1]);
    if (b - a < 0.5) continue;
    const d = arc(a, b, POMO_RING_OFFSET);
    if (!d) continue;
    pomoHistory.push({
      start: a,
      end: b,
      rawStart: r[0],
      rawEnd: r[1],
      minutes: h.minutes || Math.round(r[1] - r[0]),
      label: h.label || "",
      d,
      delayMs: delayMs(a),
      hoverTime: `${clock(r[0])}–${clock(r[1])} · ${dur(h.minutes || Math.round(r[1] - r[0]))}`,
      hoverText: h.label ? `🍅 ${h.label}` : t("spiral.completed_pomodoro")
    });
  }
  let pomoActiveScene = null;
  if (activePomo && activePomoRange) {
    const r = activePomoRange;
    const a0 = Math.max(S, r[0]), b0 = Math.min(E, r[1]);
    const sp = pomoSplit(a0, b0, now);
    const evOverlap = items.filter((i) => i.kind === "event" && i.start < r[1] && i.end > Math.max(now, r[0])).map((i) => i.label);
    const leftMin = Math.max(0, Math.ceil((activePomo.end - nowMs) / 6e4));
    const sub = [
      t("spiral.left_reserved_tpl", { v0: dur(leftMin) }),
      evOverlap.length ? t("spiral.overlaps_tpl", { v0: evOverlap[0] }) : ""
    ].filter(Boolean).join(" · ");
    const pomoTitle = activePomo.task?.label || activePomo.label || "";
    const title = pomoTitle ? `🍅 ${pomoTitle}` : t("spiral.pomodoro_reservation");
    const elapsedD = sp.elapsed && sp.elapsed[1] - sp.elapsed[0] >= 0.3 ? arc(sp.elapsed[0], sp.elapsed[1], POMO_RING_OFFSET) : null;
    const reservedD = sp.reserved && sp.reserved[1] - sp.reserved[0] >= 0.3 ? arc(sp.reserved[0], sp.reserved[1], POMO_RING_OFFSET) : null;
    const endDotPt = b0 >= S && b0 <= E ? pt(b0, POMO_RING_OFFSET) : null;
    pomoActiveScene = {
      range: r,
      minutes: activePomo.minutes,
      hoverTime: `${clock(r[0])}–${clock(r[1])} · ${dur(activePomo.minutes)}`,
      title,
      sub,
      elapsedD,
      reservedD,
      endDot: endDotPt ? { cx: endDotPt[0], cy: endDotPt[1] } : null,
      task: activePomo.task || null
    };
  }
  const computeNowHand = (simNow) => {
    if (!(dayRel === 0 && simNow >= S && simNow <= E)) return null;
    const nr = rad(simNow), ca = Math.cos(ang(simNow)), sa = Math.sin(ang(simNow));
    const [px, py] = pt(simNow);
    const trailD = playing && simNow > S1 + 0.5 ? arc(Math.max(S1, simNow - 48), simNow) : "";
    return {
      x1: +(c + 27 * ca).toFixed(2),
      y1: +(c + 27 * sa).toFixed(2),
      x2: +(c + (nr + 11.5) * ca).toFixed(2),
      y2: +(c + (nr + 9) * sa).toFixed(2),
      px: +px.toFixed(2),
      py: +py.toFixed(2),
      trailD: trailD || ""
    };
  };
  const handles = ["start", "end"].map((kind) => {
    const t0 = kind === "start" ? S1 : E1;
    const [x, y] = pt(t0);
    const kindName = kind === "start" ? t("spiral.start") : t("spiral.end");
    return {
      kind,
      t0,
      x,
      y,
      isDefault: bounds[kind] == null,
      title: t("spiral.actual_of_this_day_drag_tpl", {
        v0: kindName,
        v1: clockDay(t0),
        v2: bounds[kind] == null ? t("spiral.default_paren") : ""
      })
    };
  });
  const cap = capacity(items, plan, cfg, now, dayRel, bounds);
  const total = Math.max(plan.available, plan.demand) || 1;
  const fit = Math.min(plan.demand, plan.available);
  const capModel = {
    ...cap,
    fit,
    total,
    taskPct: fit / total * 100,
    freePct: (plan.available - fit) / total * 100,
    overPct: plan.overflow ? plan.overflow / total * 100 : 0
  };
  const fmtCenterCap = (capObj) => {
    const k = capObj.status.key;
    const pfx = k === "overload" ? t("spiral.over") : k === "fragmented" ? t("spiral.gap") : t("spiral.free");
    return pfx + dur(capObj.status.value);
  };
  const revTotal = reviewTrackData.totalCards || 0;
  const revRounds = reviewTrackData.rounds || 0;
  const subLabel = revTotal ? `🃏 ${revTotal}` : dayRel === 0 ? fmtCenterCap(capModel) : weekdayLabel;
  const centerOver = !revTotal && dayRel === 0 && (capModel.status.key === "overload" || capModel.status.key === "fragmented");
  const center = {
    x: c,
    y: subLabel ? c - 3 : c + 4,
    text: dayRel === 0 ? clock(now) : dateShortLabel,
    subText: subLabel,
    subY: c + 14,
    subOver: centerOver,
    isReview: revTotal > 0,
    reviewRounds: revRounds,
    reviewTotal: revTotal,
    reviewHoverTime: revRounds ? t("spiral.rounds_tpl", { v0: revRounds }) : "",
    reviewHoverText: revTotal ? t("spiral.cards_reviewed_this_day_tpl", { v0: revTotal }) : ""
  };
  const palette = Object.fromEntries(Object.entries(COLORS).map(([k, [label, hex]]) => [k, { label, color: cfg.colors && cfg.colors[k] || hex }]));
  return {
    dayKey,
    bounds: spiralBounds,
    geometry: geom,
    labelPolicy,
    showLabels,
    defaultViewBox,
    tracks,
    ticks,
    gaps: initialGapsSlots.gaps,
    slots: initialGapsSlots.slots,
    rawGaps: initialGapsSlots.rawGaps,
    agentTrack,
    gameTrack,
    reviewTrack: reviewTrackData,
    segments: initialSegments.segments,
    labelCandidates: initialSegments.labelCandidates,
    labelsLayout: initialSegments.labelsLayout,
    logs,
    pomodoro: {
      history: pomoHistory,
      active: pomoActiveScene
    },
    nowHand: computeNowHand(now),
    handles,
    center,
    capacity: capModel,
    palette,
    delayMs,
    computeGapsAndSlots,
    computeSegments,
    computeNowHand,
    describeMoment: (simNow, curPlan = plan) => describePlaybackMoment(simNow, {
      items,
      plan: curPlan,
      orphans,
      hideDone: cfg.hideDoneOnSpiral
    }),
    fmtCenterCap
  };
}

// src/protocol/plugin-api.js
var PLUGIN_API_VERSION = 1;
var PLUGIN_API_METHODS = Object.freeze([
  "today",
  "dayCutoff",
  "journalPath",
  "todayPath",
  "journalDetect",
  "journalInitialContent",
  "getJournalPolicy",
  "updateJournalPolicy",
  "ensureToday",
  "openToday",
  "getPomodoroSummary",
  "startPomodoro",
  "stopPomodoro",
  "isPomodoroModalOpen",
  "activate",
  "snapshot",
  "applyCommand",
  "buildSpiralScene",
  "parseJournal",
  "computeSpiralBounds",
  "getConfig",
  "getState",
  "getCapabilities"
]);
function buildPomodoroSummary(pomodoroState, nowMs = Date.now(), fallbackLabel = "Pomodoro") {
  const active = pomodoroState?.active;
  if (!active || !Number.isFinite(Number(active.end))) return null;
  const end = Number(active.end);
  const remainingMs = end - nowMs;
  if (remainingMs <= 0) return null;
  return {
    label: active.task?.label || active.label || fallbackLabel,
    minutes: Number(active.minutes) || 25,
    remainingMin: Math.max(1, Math.ceil(remainingMs / 6e4)),
    start: Number(active.start) || 0,
    end,
    taskKey: active.task?.key || "",
    isIndependent: !active.task
  };
}
function createNautilusSpiralApi(plugin, { schemaVersion = 2 } = {}) {
  return Object.freeze({
    version: PLUGIN_API_VERSION,
    pluginId: "nautilus-spiral",
    schemaVersion,
    today: () => plugin.today(),
    dayCutoff: () => journalDayCutoff(plugin.settings),
    journalPath: (date) => plugin.journalPath(date),
    todayPath: () => plugin.journalPath(plugin.today()),
    journalDetect: () => plugin.journalDetect(),
    journalInitialContent: (date, targetPath) => plugin.journalInitialContent(date, targetPath),
    getJournalPolicy: () => plugin.getJournalPolicy(),
    updateJournalPolicy: (patch) => plugin.updateJournalPolicy(patch),
    ensureToday: () => plugin.ensureToday(),
    openToday: (reuse = false) => plugin.openToday(reuse),
    getPomodoroSummary: (nowMs = Date.now()) => buildPomodoroSummary(plugin.settings?.pomodoro, nowMs),
    startPomodoro: (minutes = null, taskSpec = null) => plugin.startPomodoro(minutes, taskSpec),
    stopPomodoro: (completed = false, opts = {}) => plugin.stopPomodoro(completed, opts),
    isPomodoroModalOpen: () => Boolean(plugin._pomoModalTask),
    activate: (focus = true, forceLeft = false) => plugin.activate(focus, forceLeft),
    snapshot: (opts = {}) => plugin.clientBridge.snapshot(opts),
    applyCommand: (cmd) => plugin.clientBridge.applyCommand(cmd),
    buildSpiralScene: (opts = {}) => buildSpiralScene(opts),
    parseJournal: (content, cfg = null) => parseJournal(content, cfg || plugin.settings),
    computeSpiralBounds: (cfg = null, bounds = null, spans = []) => computeSpiralBounds(cfg || plugin.settings, bounds, spans),
    getConfig: () => plugin.store.config,
    getState: () => plugin.store.state,
    getCapabilities: () => plugin.host.capabilities
  });
}

// src/protocol/contracts.js
var CLIENT_BRIDGE_SCHEMA_VERSION = 1;
var WIDGETS_SCHEMA_VERSION = 1;
var HOST_CAPABILITY_KEYS = Object.freeze([
  "platform",
  "desktop",
  "macDesktop",
  "windows",
  "mobile",
  "hasNode",
  "hasFs",
  "hasChildProcess",
  "hasHttp",
  "hasCrypto",
  "hasZlib",
  "hasElectronShell",
  "macCalendar",
  "gameTracking",
  "terminalLaunch",
  "dshPortDiscovery",
  "widgets",
  "localAiScan",
  "localAudioFile",
  "googleOAuthLoopback",
  "homedir"
]);
var HOST_ADAPTER_METHODS = Object.freeze([
  "safeNode",
  "isDesktop",
  "isMacDesktop",
  "env",
  "platform",
  "homedir",
  "expandHome",
  "quoteShellPath",
  "isPidAlive",
  "systemBootTimeMs",
  "pathJoin",
  "pathDirname",
  "pathBasename",
  "appCacheDir",
  "appDataDir",
  "pathExists",
  "stat",
  "readdir",
  "mkdirp",
  "readFileBuffer",
  "readTextFile",
  "writeTextFile",
  "readFileTailBuffer",
  "unlink",
  "readJsonFile",
  "writeJsonFileAtomic",
  "readGzipJson",
  "writeGzipJsonAtomicSync",
  "writeGzipJsonAtomic",
  "readVaultJson",
  "writeVaultJson",
  "watchDirectory",
  "run",
  "openExternalUrl",
  "openUrlScheme",
  "writeClipboard",
  "openInMacTerminal",
  "openInTerminal",
  "openAppleCalendarApp",
  "activateObsidianApp",
  "triggerWidgetReload",
  "playMacSound",
  "playSystemSound",
  "pollGames",
  "pollMacGames",
  "compileSwiftBinary",
  "ensureSignedSwiftApp",
  "listDshPorts",
  "httpGetLocalJson"
]);
var TODAY_API_CONTRACT = Object.freeze({
  version: 1,
  cutoffRangeHours: { minInclusive: 0, maxExclusive: 24 },
  workspaceEvent: "nautilus-spiral:day-cutoff-changed",
  method: "today()",
  cutoffMethod: "journalDayCutoff()"
});
function computeLogicalTodayDate(nowMs = Date.now(), dayCutoffHours = 0) {
  const cut = Number(dayCutoffHours) || 0;
  return new Date(nowMs - cut * 36e5);
}
function formatLogicalToday(nowMs = Date.now(), dayCutoffHours = 0, format = "YYYY-MM-DD") {
  return fmtDate(computeLogicalTodayDate(nowMs, dayCutoffHours), format);
}
var JOURNAL_MARKERS = Object.freeze({
  clockLinePrefix: "⏱",
  autoTaskPrefix: "🤖",
  linkLinePrefix: "🔗",
  chatLinePrefix: "💬",
  stepLinePrefix: "📋",
  questionLinePrefix: "❓",
  goalLinePrefix: "🎯",
  adClockCommentRe: /<!--\s*ad-clock:([a-z0-9-]+)\s*-->/ig,
  adClockAnyRe: /<!--\s*ad-clock:[a-f0-9]+\s*-->/,
  blockIdSuffixRe: /\s*\^([A-Za-z0-9-]+)\s*$/,
  priorityTagRe: PRIO_TAG_RE,
  mirrorEmbedRe: MIRROR_EMBED_RE,
  ganttDateRe: GANTT_DATE_RE
});
function extractAdClockIds(line) {
  const out = [];
  const re = new RegExp(JOURNAL_MARKERS.adClockCommentRe.source, "ig");
  for (const m of String(line || "").matchAll(re)) out.push(m[1]);
  return out;
}
function extractBlockId(line) {
  const m = JOURNAL_MARKERS.blockIdSuffixRe.exec(String(line || "").trimEnd());
  return m ? m[1] : "";
}
var WIDGETS_JSON_SCHEMA = Object.freeze({
  schemaVersion: WIDGETS_SCHEMA_VERSION,
  requiredFields: ["schemaVersion", "vault", "today", "dayCutoff", "bounds", "todo", "planPath"],
  optionalFields: ["journal", "main", "doing", "plan", "generatedAt", "capacity"],
  inboxKinds: ["main", "doing", "todo", "plan"],
  urlScheme: "obsidian://nautilus-open",
  reloadScheme: "nautilus-widgets://reload"
});
function validateWidgetSnapshot(snap) {
  if (!snap || typeof snap !== "object") return { ok: false, missing: [...WIDGETS_JSON_SCHEMA.requiredFields] };
  const missing = WIDGETS_JSON_SCHEMA.requiredFields.filter((k) => snap[k] === void 0);
  return { ok: missing.length === 0, missing };
}
function normalizeWidgetInboxCommand(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(raw.kind || "").trim();
  if (!WIDGETS_JSON_SCHEMA.inboxKinds.includes(kind)) return null;
  return {
    kind: (
      /** @type {WidgetInboxCommand["kind"]} */
      kind
    ),
    text: String(raw.text || ""),
    done: Boolean(raw.done),
    day: String(raw.day || ""),
    ref: String(raw.ref || ""),
    vault: raw.vault != null ? String(raw.vault) : ""
  };
}

// src/storage/journal-queue.js
var JournalWriteQueue = class {
  constructor() {
    this._chains = /* @__PURE__ */ new Map();
    this._inFlight = /* @__PURE__ */ new Map();
    this._pending = /* @__PURE__ */ new Map();
  }
  normalizeKey(fileOrPath) {
    if (!fileOrPath) return "__global__";
    if (typeof fileOrPath === "string") return fileOrPath;
    return String(fileOrPath.path || fileOrPath.name || "__global__");
  }
  /**
   * Queue an async read-modify-write callback sequentially per target file.
   */
  enqueue(fileOrPath, taskFn, { tag = "" } = {}) {
    const key = this.normalizeKey(fileOrPath);
    const prev = this._chains.get(key) || Promise.resolve();
    this._pending.set(key, (this._pending.get(key) || 0) + 1);
    const run2 = async () => {
      this._inFlight.set(key, tag || "write");
      try {
        return await taskFn();
      } finally {
        this._inFlight.delete(key);
        const rem = (this._pending.get(key) || 1) - 1;
        if (rem <= 0) this._pending.delete(key);
        else this._pending.set(key, rem);
      }
    };
    const next = prev.then(run2, run2);
    const settledTail = next.catch(() => {
    });
    this._chains.set(key, settledTail);
    settledTail.then(() => {
      if (this._chains.get(key) === settledTail) this._chains.delete(key);
    });
    return next;
  }
  isLocked(fileOrPath) {
    const key = this.normalizeKey(fileOrPath);
    return (this._pending.get(key) || 0) > 0;
  }
  pendingCount(fileOrPath) {
    if (!fileOrPath) {
      let total = 0;
      for (const n of this._pending.values()) total += n;
      return total;
    }
    return this._pending.get(this.normalizeKey(fileOrPath)) || 0;
  }
  async flush(fileOrPath) {
    const chain = this._chains.get(this.normalizeKey(fileOrPath));
    if (chain) await chain;
  }
  async flushAll() {
    while (this._chains.size > 0) {
      await Promise.all([...this._chains.values()]);
    }
  }
};

// src/storage/settings-store.js
var SETTINGS_SCHEMA_VERSION = 2;
var STATE_KEYS = Object.freeze([
  "doneTimes",
  "autoOpened",
  "mainLog",
  "mainClosed",
  "mainNudged",
  "workLog",
  "dayBounds",
  "doingTouch",
  "pomodoro",
  "pomodoroHistory",
  "pomodoroInterrupted",
  "pinnedTasks",
  "reviewReasons",
  "welcomeGuideVersion",
  "updateCheckLastAt",
  "updateSkippedVersion"
]);
var STATE_KEY_SET = new Set(STATE_KEYS);
var DISK_COMPAT_CONFIG_KEYS = Object.freeze([
  "dayStart",
  "dayEnd",
  "dayCutoff",
  "defaultDur",
  "minChunk",
  "parallelDoing",
  "priorityMarkers",
  "folder",
  "format",
  "journalAuto",
  "agentStatus",
  "customSchedulePresets"
]);
var DISK_COMPAT_STATE_KEYS = Object.freeze([
  "dayBounds",
  "workLog",
  "welcomeGuideVersion"
]);
function migrateSettingsPayload(raw, defaults = createDefaults()) {
  const src = raw && typeof raw === "object" ? raw : null;
  const fromSchema = src && Number.isFinite(Number(src.schemaVersion)) ? Number(src.schemaVersion) : 1;
  const mergedFlat = Object.assign({}, defaults);
  if (src) {
    if (src.config && typeof src.config === "object") Object.assign(mergedFlat, src.config);
    if (src.state && typeof src.state === "object") Object.assign(mergedFlat, src.state);
    for (const [k, v] of Object.entries(src)) {
      if (k === "schemaVersion" || k === "config" || k === "state") continue;
      mergedFlat[k] = v;
    }
  }
  const rawConfig = src?.config && typeof src.config === "object" ? src.config : src;
  if (rawConfig && !("dayCutoff" in rawConfig) && !("dayCutoff" in (src || {})) && mergedFlat.dayEnd > 24) {
    mergedFlat.dayCutoff = Math.max(0, mergedFlat.dayEnd - 24);
  }
  if (rawConfig && !("journalAuto" in rawConfig) && !("journalAuto" in (src || {}))) {
    const f = trimSlash(mergedFlat.folder);
    mergedFlat.journalAuto = (f === "日记" || f === "Journal") && (mergedFlat.format === "YYYY_MM_DD" || mergedFlat.format === "YYYY-MM-DD");
  }
  if (rawConfig && !("trackNonSteamGames" in rawConfig) && !("trackNonSteamGames" in (src || {}))) {
    mergedFlat.trackNonSteamGames = hasNonSteamPollingConfig(mergedFlat.gameProcs, mergedFlat.gameFrontApps);
  }
  const legacyAutoCreate = mergedFlat.autoCreateJournal !== false;
  const removedKeys = REMOVED_SETTINGS.filter((key) => key in mergedFlat);
  for (const key of removedKeys) delete mergedFlat[key];
  let legacyWebhook = null;
  let clearedLegacyWebhook = false;
  const legacyWebhookKey = "nautilus-spiral-discord-webhook";
  if (mergedFlat.secrets && typeof mergedFlat.secrets === "object" && legacyWebhookKey in mergedFlat.secrets) {
    legacyWebhook = String(mergedFlat.secrets[legacyWebhookKey] || "").trim();
    delete mergedFlat.secrets[legacyWebhookKey];
    if (!Object.keys(mergedFlat.secrets).length) delete mergedFlat.secrets;
    clearedLegacyWebhook = true;
  }
  mergedFlat.aiAgents = Object.assign({}, defaults.aiAgents, mergedFlat.aiAgents);
  if (!mergedFlat.colors || typeof mergedFlat.colors !== "object") mergedFlat.colors = {};
  const rawJournalPolicy = rawConfig?.journalPolicy && typeof rawConfig.journalPolicy === "object" ? rawConfig.journalPolicy : src?.journalPolicy && typeof src.journalPolicy === "object" ? src.journalPolicy : null;
  const jp = normalizeSpiralJournalPolicy(rawJournalPolicy, {
    legacyAutoCreate
  });
  mergedFlat.journalPolicy = isSameJournalPolicy(jp, mergedFlat.journalPolicy) ? jp : { ...jp };
  const config = {};
  const state = {};
  for (const [k, v] of Object.entries(mergedFlat)) {
    if (STATE_KEY_SET.has(k)) state[k] = v;
    else config[k] = v;
  }
  for (const k of STATE_KEYS) {
    if (!(k in state)) {
      state[k] = typeof defaults[k] === "object" && defaults[k] !== null ? JSON.parse(JSON.stringify(defaults[k])) : defaults[k];
    }
  }
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    config,
    state,
    meta: {
      migratedFromSchema: fromSchema,
      removedKeys,
      legacyWebhook,
      clearedLegacyWebhook,
      needsSave: removedKeys.length > 0 || clearedLegacyWebhook
    }
  };
}
function serializeSettingsPayload(input, defaults = createDefaults()) {
  let config, state;
  if (input && typeof input === "object" && input.config && input.state && !("dayStart" in input && !("schemaVersion" in input))) {
    config = { ...input.config };
    state = { ...input.state };
  } else {
    const mig = migrateSettingsPayload(input, defaults);
    config = mig.config;
    state = mig.state;
  }
  for (const key of REMOVED_SETTINGS) {
    delete config[key];
    delete state[key];
  }
  const out = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    config,
    state
  };
  for (const k of DISK_COMPAT_CONFIG_KEYS) {
    if (k in config && config[k] !== void 0) out[k] = config[k];
  }
  for (const k of DISK_COMPAT_STATE_KEYS) {
    if (k in state && state[k] !== void 0) out[k] = state[k];
  }
  return out;
}
var SettingsStore = class {
  constructor(defaults = createDefaults()) {
    this.defaults = defaults;
    this.schemaVersion = SETTINGS_SCHEMA_VERSION;
    const init = migrateSettingsPayload(null, defaults);
    this.config = init.config;
    this.state = init.state;
    this.lastMigrationMeta = init.meta;
    this.settings = this._createCompatProxy();
  }
  load(raw, defaults = createDefaults()) {
    this.defaults = defaults;
    const mig = migrateSettingsPayload(raw, defaults);
    this.config = mig.config;
    this.state = mig.state;
    this.lastMigrationMeta = mig.meta;
    return mig;
  }
  _bucketForKey(key) {
    return STATE_KEY_SET.has(key) ? this.state : this.config;
  }
  _createCompatProxy() {
    const store = this;
    return new Proxy({}, {
      get(_target, prop) {
        if (typeof prop !== "string") return void 0;
        if (prop === "__store") return store;
        if (prop === "config") return store.config;
        if (prop === "state") return store.state;
        const bucket = store._bucketForKey(prop);
        return bucket[prop];
      },
      set(_target, prop, value) {
        if (typeof prop !== "string") return true;
        if (prop === "config" || prop === "state") return false;
        const bucket = store._bucketForKey(prop);
        bucket[prop] = value;
        return true;
      },
      deleteProperty(_target, prop) {
        if (typeof prop !== "string") return true;
        delete store.config[prop];
        delete store.state[prop];
        return true;
      },
      has(_target, prop) {
        if (typeof prop !== "string") return false;
        return prop in store.config || prop in store.state;
      },
      ownKeys() {
        return [.../* @__PURE__ */ new Set([...Object.keys(store.config), ...Object.keys(store.state)])];
      },
      getOwnPropertyDescriptor(_target, prop) {
        if (typeof prop !== "string") return void 0;
        const bucket = store._bucketForKey(prop);
        if (!(prop in bucket)) return void 0;
        return { enumerable: true, configurable: true, writable: true, value: bucket[prop] };
      }
    });
  }
  toJSON() {
    return serializeSettingsPayload({ config: this.config, state: this.state }, this.defaults);
  }
};

// src/host/desktop-adapter.js
var OB2 = __toESM(require("obsidian"), 1);

// src/host/capabilities.js
function hostManagesPluginUpdates(app) {
  return app?.hostBridge?.managesPluginUpdates === true;
}
function setHostTimeout(fn, ms) {
  return typeof window !== "undefined" && typeof window.setTimeout === "function" ? window.setTimeout(fn, ms) : setTimeout(fn, ms);
}
function clearHostTimeout(id) {
  return typeof window !== "undefined" && typeof window.clearTimeout === "function" ? window.clearTimeout(id) : clearTimeout(id);
}
function resolvePlatformName(platform = null, fallback = typeof process !== "undefined" ? process.platform : "web") {
  if (platform?.isWin) return "win32";
  if (platform?.isMacOS) return "darwin";
  if (platform?.isLinux) return "linux";
  if (platform && platform.isMacOS === false && fallback === "darwin") return "linux";
  return fallback;
}
function createHostCapabilities({
  platform = null,
  nodeRequire = null,
  env = null,
  osModule = null,
  electronShell = null,
  platformStr = null
} = {}) {
  const plat = platformStr || resolvePlatformName(platform);
  const desktop = !!platform?.isDesktopApp;
  const macOS = !!(platform?.isMacOS || !platform && plat === "darwin");
  const windows = !!(platform?.isWin || plat === "win32");
  const hasNode = Boolean(nodeRequire);
  const hasFs = Boolean(nodeRequire && (() => {
    try {
      return !!nodeRequire("fs");
    } catch {
      return false;
    }
  })());
  const hasChildProcess = Boolean(nodeRequire && (() => {
    try {
      return !!nodeRequire("child_process");
    } catch {
      return false;
    }
  })());
  const hasHttp = Boolean(nodeRequire && (() => {
    try {
      return !!nodeRequire("http");
    } catch {
      return false;
    }
  })());
  const hasCrypto = Boolean(nodeRequire && (() => {
    try {
      return !!nodeRequire("crypto");
    } catch {
      return false;
    }
  })());
  const hasZlib = Boolean(nodeRequire && (() => {
    try {
      return !!nodeRequire("zlib");
    } catch {
      return false;
    }
  })());
  const hasElectronShell = Boolean(electronShell && typeof electronShell.openExternal === "function");
  return Object.freeze({
    platform: plat,
    desktop,
    macDesktop: desktop && macOS,
    windows,
    mobile: !desktop,
    hasNode,
    hasFs,
    hasChildProcess,
    hasHttp,
    hasCrypto,
    hasZlib,
    hasElectronShell,
    macCalendar: desktop && macOS && hasChildProcess && hasFs,
    gameTracking: desktop && hasChildProcess && (macOS || windows),
    terminalLaunch: desktop && hasChildProcess && (macOS || windows),
    dshPortDiscovery: desktop && hasChildProcess && (macOS || windows || plat === "linux"),
    widgets: desktop && hasFs,
    localAiScan: desktop && hasFs,
    localAudioFile: desktop && hasChildProcess && hasFs && (macOS || windows),
    googleOAuthLoopback: desktop && hasHttp && hasCrypto,
    homedir: String(osModule?.homedir?.() || env?.HOME || env?.USERPROFILE || "")
  });
}
function quoteShellPath(p, platformStr = typeof process !== "undefined" ? process.platform : "darwin") {
  if (platformStr === "win32") return `"${String(p).replace(/"/g, '\\"')}"`;
  return `'${String(p).replace(/'/g, `'\\''`)}'`;
}
function buildTerminalResumeCommand(agent, sid, cwd = "", platformStr = typeof process !== "undefined" ? process.platform : "darwin") {
  const resumeCmd = agent === "codex" ? `codex resume ${sid}` : `claude --resume ${sid}`;
  if (!cwd) return resumeCmd;
  const cdCmd = platformStr === "win32" ? `cd /d ${quoteShellPath(cwd, "win32")}` : `cd ${quoteShellPath(cwd, platformStr)}`;
  return `${cdCmd} && ${resumeCmd}`;
}
function buildWindowsTerminalArgs(cmd, cwd = "") {
  const cleanCwd = String(cwd || "").trim();
  const wtArgs = cleanCwd ? ["-d", cleanCwd, "cmd", "/k", cmd] : ["cmd", "/k", cmd];
  const cmdArgs = cleanCwd ? ["/c", "start", "", "/D", cleanCwd, "cmd", "/k", cmd] : ["/c", "start", "", "cmd", "/k", cmd];
  return { wtArgs, cmdArgs };
}
function needsWindowsFullProcessPaths(gameProcs) {
  return splitList(gameProcs).some((kw) => /[\\/]/.test(kw));
}
function parseWindowsTasklistCsv(stdout) {
  const out = [];
  for (const raw of splitLines(stdout)) {
    const line = raw.trim();
    if (!line.startsWith('"')) continue;
    const endQuote = line.indexOf('","');
    const col = endQuote > 0 ? line.slice(1, endQuote) : /^"((?:[^"]|"")*)"/.exec(line)?.[1] || "";
    const name = col.replace(/""/g, '"').trim();
    if (name && !/^Image Name$/i.test(name)) out.push(name);
  }
  return out;
}
function matchGameProcesses(procLines, gameProcs) {
  const names = /* @__PURE__ */ new Set();
  const terms = splitList(gameProcs);
  if (!terms.length) return names;
  const normalizedProcs = (procLines || []).map((p) => ({
    raw: String(p || ""),
    low: normPath(p).toLowerCase()
  }));
  for (const term of terms) {
    const lowTerm = normPath(term).toLowerCase();
    for (const { raw, low } of normalizedProcs) {
      if (!low.includes(lowTerm)) continue;
      const steam = /steamapps[\\/]common[\\/]([^\\/]+)/i.exec(raw);
      names.add(steam ? steam[1] : term);
    }
  }
  return names;
}
function parseDshPortLines(stdout, platformStr = "darwin") {
  const ports = [];
  for (const line of splitLines(stdout)) {
    if (platformStr === "win32") {
      const m2 = /^\s*(\d{2,5})\s*$/.exec(line);
      const p2 = m2 ? +m2[1] : 0;
      if (p2 >= 1 && p2 <= 65535 && !ports.includes(p2)) ports.push(p2);
      continue;
    }
    if (!/^DeepSeek\s/.test(line) || !/\(LISTEN\)/.test(line)) continue;
    const m = /:(\d+)\s+\(LISTEN\)/.exec(line);
    const p = m ? +m[1] : 0;
    if (p >= 1 && p <= 65535 && !ports.includes(p)) ports.push(p);
  }
  return ports;
}
function expandHomeWith(p, home) {
  return home ? String(p || "").replace(/^~(?=[\\/]|$)/, home) : String(p || "");
}
function resolveAppCacheDir({ pathMod, home, platformStr = typeof process !== "undefined" ? process.platform : "darwin", env = typeof process !== "undefined" ? process.env : {} }) {
  if (!pathMod || !home) return "";
  if (platformStr === "darwin") return pathMod.join(home, "Library/Caches/nautilus-spiral");
  if (platformStr === "win32") return pathMod.join(env.LOCALAPPDATA || pathMod.join(home, "AppData", "Local"), "nautilus-spiral", "cache");
  return pathMod.join(env.XDG_CACHE_HOME || pathMod.join(home, ".cache"), "nautilus-spiral");
}
function resolveAppDataDir({ pathMod, home, platformStr = typeof process !== "undefined" ? process.platform : "darwin", env = typeof process !== "undefined" ? process.env : {} }) {
  if (!pathMod || !home) return "";
  if (platformStr === "darwin") return pathMod.join(home, "Library/Application Support/Nautilus Spiral");
  if (platformStr === "win32") return pathMod.join(env.APPDATA || pathMod.join(home, "AppData", "Roaming"), "Nautilus Spiral");
  return pathMod.join(env.XDG_DATA_HOME || pathMod.join(home, ".local", "share"), "nautilus-spiral");
}

// src/host/desktop-adapter.js
var safeNode = (id) => {
  try {
    return typeof require === "function" ? require(id) : null;
  } catch {
    return null;
  }
};
var isDesktop = () => !!OB2.Platform?.isDesktopApp;
var isMacDesktop = () => !!(OB2.Platform?.isMacOS && OB2.Platform?.isDesktopApp);
var homedir = () => safeNode("os")?.homedir?.() || "";
var appCacheDir = () => {
  const path = safeNode("path"), home = homedir();
  return resolveAppCacheDir({ pathMod: path, home });
};
var appDataDir = () => {
  const path = safeNode("path"), home = homedir();
  return resolveAppDataDir({ pathMod: path, home });
};
var asAppleScriptStr = (x) => `"${String(x).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`;
function run(cmd, args, timeout = 2e4, opts = {}) {
  const cp = safeNode("child_process");
  if (!cp) return Promise.resolve({ code: 1, stdout: "", stderr: "unavailable" });
  return new Promise((res) => cp.execFile(
    cmd,
    args,
    { timeout, maxBuffer: 16e6, windowsHide: true, ...opts },
    (e, stdout, stderr) => res({ code: e ? e.code ?? 1 : 0, stdout: String(stdout || ""), stderr: String(stderr || e && e.message || "") })
  ));
}
function openExternalUrl(url, onError) {
  const target = String(url || "").trim();
  if (!target) return;
  try {
    const el = safeNode("electron");
    if (el?.shell && typeof el.shell.openExternal === "function") {
      Promise.resolve(el.shell.openExternal(target)).catch((e) => onError?.(e));
      return;
    }
  } catch {
  }
  if (isMacDesktop()) {
    run("/usr/bin/open", [target]).then((r) => {
      if (r.code !== 0) onError?.(new Error(r.stderr || `exit ${r.code}`));
    });
    return;
  }
  try {
    window.open?.(target);
  } catch (e) {
    onError?.(e);
  }
}
function openInTerminal(cmd, cwd = "") {
  return defaultHost.openInTerminal(cmd, cwd);
}
var HostAdapter = class {
  constructor({ platform = OB2.Platform, nodeRequire = typeof require === "function" ? require : null, platformStr = null, urlScheme = "" } = {}) {
    this._require = nodeRequire;
    this._platform = platform;
    this._explicitPlatformStr = platformStr || null;
    this._platformStr = this._explicitPlatformStr || resolvePlatformName(platform);
    this._urlScheme = String(urlScheme || "").trim();
    this.capabilities = createHostCapabilities({
      platform,
      platformStr: this._platformStr,
      nodeRequire: (id) => this.safeNode(id),
      env: typeof process !== "undefined" ? process.env : null,
      osModule: this.safeNode("os"),
      electronShell: this.safeNode("electron")?.shell
    });
    this._swiftBins = /* @__PURE__ */ new Map();
    this._signedApps = /* @__PURE__ */ new Map();
  }
  safeNode(id) {
    if (!this._require) return null;
    try {
      return this._require(id);
    } catch {
      return null;
    }
  }
  isDesktop() {
    return !!this._platform?.isDesktopApp;
  }
  isMacDesktop() {
    return !!(this._platform?.isMacOS && this._platform?.isDesktopApp);
  }
  env(name, fallback = "") {
    return typeof process !== "undefined" && process.env?.[name] || fallback;
  }
  platform() {
    return this._explicitPlatformStr || resolvePlatformName(this._platform);
  }
  homedir() {
    return this.safeNode("os")?.homedir?.() || this.capabilities.homedir || "";
  }
  expandHome(p) {
    return expandHomeWith(p, this.homedir());
  }
  quoteShellPath(p) {
    return quoteShellPath(p, this.platform());
  }
  isPidAlive(pid) {
    if (!Number.isInteger(pid) || pid <= 0 || typeof process === "undefined" || typeof process.kill !== "function") return false;
    try {
      process.kill(pid, 0);
      return true;
    } catch (e) {
      return e?.code === "EPERM";
    }
  }
  systemBootTimeMs(nowMs = Date.now()) {
    const os = this.safeNode("os");
    if (!os || typeof os.uptime !== "function") return null;
    const up = os.uptime();
    return Number.isFinite(up) && up >= 0 ? nowMs - Math.floor(up * 1e3) : null;
  }
  pathJoin(...parts) {
    const p = this.safeNode("path");
    if (p) return p.join(...parts);
    return parts.filter(Boolean).join("/").replace(/\/+/g, "/");
  }
  pathDirname(p) {
    const mod = this.safeNode("path");
    if (mod) return mod.dirname(p);
    const n = normPath(p).replace(/\/+$/, "");
    const idx = n.lastIndexOf("/");
    return idx >= 0 ? n.slice(0, idx) || "/" : ".";
  }
  pathBasename(p, ext = "") {
    const mod = this.safeNode("path");
    if (mod) return mod.basename(p, ext);
    const base = pathBase(p);
    return ext && base.endsWith(ext) ? base.slice(0, -ext.length) : base;
  }
  appCacheDir() {
    return resolveAppCacheDir({
      pathMod: this.safeNode("path"),
      home: this.homedir(),
      platformStr: this.platform(),
      env: typeof process !== "undefined" ? process.env : {}
    });
  }
  appDataDir() {
    return resolveAppDataDir({
      pathMod: this.safeNode("path"),
      home: this.homedir(),
      platformStr: this.platform(),
      env: typeof process !== "undefined" ? process.env : {}
    });
  }
  pathExists(p) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return false;
    try {
      return fs.existsSync(p);
    } catch {
      return false;
    }
  }
  async stat(p) {
    const fs = this.safeNode("fs");
    if (!fs) return null;
    return fs.promises.stat(p);
  }
  async readdir(p, opts) {
    const fs = this.safeNode("fs");
    if (!fs) return [];
    return fs.promises.readdir(p, opts);
  }
  async mkdirp(p) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return;
    await fs.promises.mkdir(p, { recursive: true });
  }
  async readFileBuffer(p) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    return fs.promises.readFile(p);
  }
  async readTextFile(p) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    return fs.promises.readFile(p, "utf8");
  }
  async writeTextFile(p, content) {
    const fs = this.safeNode("fs");
    if (!fs) throw new Error("fs unavailable");
    await this.mkdirp(this.pathDirname(p));
    await fs.promises.writeFile(p, content, "utf8");
  }
  async readFileTailBuffer(p, startOffset, length) {
    const fs = this.safeNode("fs");
    if (!fs) return Buffer.alloc(0);
    const fh = await fs.promises.open(p, "r");
    try {
      const buf = Buffer.alloc(length);
      await fh.read(buf, 0, length, startOffset);
      return buf;
    } finally {
      await fh.close();
    }
  }
  async unlink(p) {
    const fs = this.safeNode("fs");
    if (!fs) return;
    try {
      await fs.promises.unlink(p);
    } catch {
    }
  }
  async readJsonFile(p, fallback = null) {
    try {
      const txt = await this.readTextFile(p);
      return JSON.parse(txt);
    } catch {
      return fallback;
    }
  }
  async _renameAtomic(fs, tmp, p) {
    const retryable = (e) => this.platform() === "win32" && (e?.code === "EPERM" || e?.code === "EBUSY" || e?.code === "EACCES");
    for (let i = 0; ; i++) {
      try {
        await fs.promises.rename(tmp, p);
        return;
      } catch (e) {
        if (!retryable(e) || i >= 4) throw e;
        await new Promise((r) => setTimeout(r, 25 * (i + 1)));
      }
    }
  }
  _renameAtomicSync(fs, tmp, p) {
    try {
      fs.renameSync(tmp, p);
    } catch (e) {
      if (this.platform() !== "win32" || e?.code !== "EPERM" && e?.code !== "EBUSY" && e?.code !== "EACCES") throw e;
      try {
        fs.unlinkSync(p);
      } catch {
      }
      fs.renameSync(tmp, p);
    }
  }
  async writeJsonFileAtomic(p, data) {
    const fs = this.safeNode("fs");
    if (!fs || !p) return false;
    const tmp = `${p}.tmp`;
    await this.mkdirp(this.pathDirname(p));
    await fs.promises.writeFile(tmp, typeof data === "string" ? data : JSON.stringify(data), "utf8");
    await this._renameAtomic(fs, tmp, p);
    return true;
  }
  async readGzipJson(p) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return null;
    const raw = await fs.promises.readFile(p);
    const buf = await new Promise((res, rej) => zlib.gunzip(raw, (e, out) => e ? rej(e) : res(out)));
    return JSON.parse(buf.toString("utf8"));
  }
  writeGzipJsonAtomicSync(p, payloadStr) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return false;
    const tmp = `${p}.tmp`;
    fs.mkdirSync(this.pathDirname(p), { recursive: true });
    fs.writeFileSync(tmp, zlib.gzipSync(payloadStr));
    this._renameAtomicSync(fs, tmp, p);
    return true;
  }
  async writeGzipJsonAtomic(p, payloadStr) {
    const fs = this.safeNode("fs"), zlib = this.safeNode("zlib");
    if (!fs || !zlib || !p) return false;
    const tmp = `${p}.tmp`;
    await fs.promises.mkdir(this.pathDirname(p), { recursive: true });
    const gz = await new Promise((res, rej) => zlib.gzip(payloadStr, (e, out) => e ? rej(e) : res(out)));
    await fs.promises.writeFile(tmp, gz);
    await this._renameAtomic(fs, tmp, p);
    return true;
  }
  async readVaultJson(vaultAdapter, filePath, fallback = null) {
    if (!vaultAdapter) return fallback;
    try {
      return JSON.parse(await vaultAdapter.read(filePath));
    } catch {
      return fallback;
    }
  }
  async writeVaultJson(vaultAdapter, filePath, data) {
    if (!vaultAdapter || !filePath) return false;
    await vaultAdapter.write(filePath, typeof data === "string" ? data : JSON.stringify(data));
    return true;
  }
  watchDirectory(dir, onChange) {
    const fs = this.safeNode("fs");
    if (!fs || !this.capabilities.hasFs || !dir || !this.pathExists(dir)) return null;
    try {
      const watcher = fs.watch(dir, { persistent: false }, (eventType, filename) => {
        try {
          onChange?.(eventType, filename ? String(filename) : "");
        } catch {
        }
      });
      watcher.on?.("error", () => {
      });
      return () => {
        try {
          watcher.close();
        } catch {
        }
      };
    } catch {
      return null;
    }
  }
  run(cmd, args, timeout = 2e4, opts = {}) {
    const cp = this.safeNode("child_process");
    if (!cp) return Promise.resolve({ code: 1, stdout: "", stderr: "unavailable" });
    return new Promise((res) => cp.execFile(
      cmd,
      args,
      { timeout, maxBuffer: 16e6, windowsHide: true, ...opts },
      (e, stdout, stderr) => res({ code: e ? e.code ?? 1 : 0, stdout: String(stdout || ""), stderr: String(stderr || e && e.message || "") })
    ));
  }
  openExternalUrl(url, onError) {
    const target = String(url || "").trim();
    if (!target) return;
    const shell = this.safeNode("electron")?.shell;
    if (shell && typeof shell.openExternal === "function") {
      Promise.resolve(shell.openExternal(target)).catch((e) => onError?.(e));
      return;
    }
    if (this.isMacDesktop()) {
      this.run("/usr/bin/open", [target]).then((r) => {
        if (r.code !== 0) onError?.(new Error(r.stderr || `exit ${r.code}`));
      });
      return;
    }
    try {
      window.open?.(target);
    } catch (e) {
      onError?.(e);
    }
  }
  openUrlScheme(fallback = WIDGETS_JSON_SCHEMA.urlScheme) {
    return this._urlScheme || fallback;
  }
  async writeClipboard(text) {
    const value = String(text ?? "");
    try {
      const clipboard = this.safeNode("electron")?.clipboard;
      if (clipboard && typeof clipboard.writeText === "function") {
        clipboard.writeText(value);
        return true;
      }
    } catch {
    }
    try {
      if (typeof navigator !== "undefined" && navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        return true;
      }
    } catch {
    }
    return false;
  }
  openInMacTerminal(cmd) {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/osascript", ["-e", `tell application "Terminal"
activate
do script ${asAppleScriptStr(cmd)}
end tell`]);
    return true;
  }
  openInTerminal(cmd, cwd = "") {
    if (this.isMacDesktop()) return this.openInMacTerminal(cmd);
    if (this.capabilities.windows && this.capabilities.terminalLaunch) {
      const cp = this.safeNode("child_process");
      if (!cp || typeof cp.spawn !== "function") return false;
      const { wtArgs, cmdArgs } = buildWindowsTerminalArgs(cmd, cwd);
      const child = cp.spawn("wt.exe", wtArgs, { detached: true, stdio: "ignore", windowsHide: false });
      child.on("error", () => {
        const fb = cp.spawn("cmd.exe", cmdArgs, { detached: true, stdio: "ignore", windowsHide: false });
        fb.on("error", () => {
        });
        fb.unref?.();
      });
      child.unref?.();
      return true;
    }
    return false;
  }
  openAppleCalendarApp() {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/open", ["-b", "com.apple.iCal"]);
    return true;
  }
  activateObsidianApp() {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/open", ["-a", "Obsidian"]);
    return true;
  }
  triggerWidgetReload() {
    if (!this.isMacDesktop()) return false;
    this.run("/usr/bin/open", ["-g", "nautilus-widgets://reload"]);
    return true;
  }
  playMacSound(soundSetting) {
    if (!this.isMacDesktop()) return false;
    const s = String(soundSetting || "").trim();
    if (!s) return false;
    this.run("/usr/bin/afplay", [s.includes("/") ? this.expandHome(s) : `/System/Library/Sounds/${s}.aiff`]);
    return true;
  }
  playSystemSound(soundSetting) {
    if (this.isMacDesktop()) return this.playMacSound(soundSetting);
    if (this.capabilities.windows && this.capabilities.localAudioFile) {
      const s = String(soundSetting || "").trim();
      if (!s) return false;
      if (/\.wav$/i.test(s) && (s.includes("/") || s.includes("\\") || isAbsPath(s))) {
        const full = this.expandHome(s);
        if (!this.pathExists(full)) return false;
        const baseEnv = typeof process !== "undefined" ? process.env : {};
        this.run(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", "(New-Object Media.SoundPlayer $env:NAUT_SOUND_PATH).PlaySync()"],
          1e4,
          { env: { ...baseEnv, NAUT_SOUND_PATH: full }, windowsHide: true }
        );
        return true;
      }
      return false;
    }
    return false;
  }
  async pollGames(gameProcs, gameFrontApps = "") {
    if (!this.capabilities.gameTracking) return /* @__PURE__ */ new Set();
    const procTerms = splitList(gameProcs);
    if (this.isMacDesktop()) {
      const procs = procTerms.length ? splitLines((await this.run("/bin/ps", ["-axo", "comm="])).stdout) : [];
      const names = procTerms.length ? matchGameProcesses(procs, gameProcs) : /* @__PURE__ */ new Set();
      const fronts = splitList(gameFrontApps);
      if (fronts.length) {
        const frontRes = await this.run("/usr/bin/lsappinfo", ["front"], 5e3);
        const asn = frontRes.code === 0 ? String(frontRes.stdout || "").trim() : "";
        if (asn) {
          const infoRes = await this.run("/usr/bin/lsappinfo", ["info", "-only", "name", asn], 5e3);
          const m = /"LSDisplayName"="([^"]*)"/.exec(infoRes.stdout);
          const f = m && fronts.find((x) => x.toLowerCase() === m[1].toLowerCase());
          if (f) names.add(f);
        }
      }
      return names;
    }
    if (this.capabilities.windows) {
      if (!procTerms.length) return /* @__PURE__ */ new Set();
      if (!needsWindowsFullProcessPaths(gameProcs)) {
        const csv = await this.run("tasklist.exe", ["/FO", "CSV", "/NH"], 5e3);
        if (csv.code === 0) return matchGameProcesses(parseWindowsTasklistCsv(csv.stdout), gameProcs);
      }
      const r = await this.run(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-Command", "[System.Diagnostics.Process]::GetProcesses() | ForEach-Object { try { $_.MainModule.FileName } catch { $_.ProcessName } }"],
        5e3
      );
      return r.code === 0 ? matchGameProcesses(splitLines(r.stdout), gameProcs) : /* @__PURE__ */ new Set();
    }
    return /* @__PURE__ */ new Set();
  }
  async pollMacGames(gameProcs, gameFrontApps) {
    if (!this.isMacDesktop()) return /* @__PURE__ */ new Set();
    return this.pollGames(gameProcs, gameFrontApps);
  }
  async compileSwiftBinary(name, src, errorMsgPrefix = "Could not compile helper\n") {
    if (!this.capabilities.macCalendar) throw new Error("macOS desktop required");
    if (!this._swiftBins.has(name)) {
      this._swiftBins.set(name, (async () => {
        const fs = this.safeNode("fs"), path = this.safeNode("path"), crypto = this.safeNode("crypto");
        const home = this.homedir();
        if (!fs || !path || !crypto || !home) throw new Error("Desktop Node runtime required");
        const hash = crypto.createHash("md5").update(src).digest("hex").slice(0, 10);
        const dir = path.join(home, "Library/Caches/nautilus-spiral");
        const bin = path.join(dir, `${name}-${hash}`);
        if (fs.existsSync(bin)) return bin;
        await fs.promises.mkdir(dir, { recursive: true });
        await fs.promises.writeFile(`${bin}.swift`, src);
        const r = await this.run("/usr/bin/swiftc", ["-O", "-o", bin, `${bin}.swift`], 3e5);
        if (r.code !== 0 || !fs.existsSync(bin)) throw new Error(errorMsgPrefix + r.stderr.slice(0, 500));
        return bin;
      })().catch((e) => {
        this._swiftBins.delete(name);
        throw e;
      }));
    }
    return this._swiftBins.get(name);
  }
  async ensureSignedSwiftApp({ cacheKey, appDirName, exeName, swiftSrc, infoPlistXml }) {
    if (!this.capabilities.macCalendar) return null;
    if (!this._signedApps.has(cacheKey)) {
      this._signedApps.set(cacheKey, (async () => {
        const fs = this.safeNode("fs"), path = this.safeNode("path");
        const home = this.homedir();
        if (!fs || !path || !home) return null;
        const app = path.join(home, "Library/Caches/nautilus-spiral", appDirName);
        const bin = path.join(app, "Contents/MacOS", exeName);
        const plist = path.join(app, "Contents/Info.plist");
        if (fs.existsSync(bin) && fs.existsSync(plist)) return app;
        await fs.promises.mkdir(path.dirname(bin), { recursive: true });
        await fs.promises.writeFile(plist, infoPlistXml);
        await fs.promises.writeFile(`${bin}.swift`, swiftSrc);
        if ((await this.run("/usr/bin/swiftc", ["-O", "-o", bin, `${bin}.swift`], 3e5)).code !== 0) return null;
        const rc = await this.run("/usr/bin/codesign", ["--force", "--sign", "-", app], 6e4);
        if (rc.code !== 0) return null;
        return app;
      })().catch(() => {
        this._signedApps.delete(cacheKey);
        return null;
      }));
    }
    return this._signedApps.get(cacheKey);
  }
  listDshPorts(cfg) {
    return new Promise((resolve) => {
      const ports = [];
      if (cfg && +cfg.dshApiPort > 0) ports.push(+cfg.dshApiPort);
      const cp = this.safeNode("child_process");
      if (!cp) return resolve(ports);
      const plat = this.platform();
      if (plat === "win32") {
        cp.execFile(
          "powershell.exe",
          ["-NoProfile", "-NonInteractive", "-Command", "Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -like 'DeepSeek*') { $_.LocalPort } }"],
          { timeout: 5e3, maxBuffer: 4 << 20, windowsHide: true },
          (err, out) => {
            if (!err && out) {
              for (const p of parseDshPortLines(out, "win32")) {
                if (!ports.includes(p)) ports.push(p);
              }
            }
            resolve(ports);
          }
        );
        return;
      }
      const bin = plat === "darwin" ? "/usr/sbin/lsof" : "lsof";
      cp.execFile(bin, ["-nP", "-iTCP", "-sTCP:LISTEN"], { timeout: 5e3, maxBuffer: 4 << 20, windowsHide: true }, (err, out) => {
        if (!err && out) {
          for (const p of parseDshPortLines(out, plat)) {
            if (!ports.includes(p)) ports.push(p);
          }
        }
        resolve(ports);
      });
    });
  }
  httpGetLocalJson(port, urlPath, timeout = 8e3) {
    return new Promise((resolve, reject) => {
      const http = this.safeNode("http");
      if (!http) return reject(new Error("http unavailable"));
      const req = http.get({ host: "127.0.0.1", port, path: urlPath, timeout, headers: { accept: "application/json" } }, (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (c) => {
          body += c;
        });
        res.on("end", () => {
          if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
          try {
            resolve(JSON.parse(body));
          } catch (e) {
            reject(e);
          }
        });
      });
      req.on("timeout", () => req.destroy(new Error("timeout")));
      req.on("error", reject);
    });
  }
};
var defaultHost = new HostAdapter();
var writeClipboard = (text) => defaultHost.writeClipboard(text);

// src/host/calendar-google.js
var GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";
var GoogleCalendar = class _GoogleCalendar {
  constructor(host, runtimeHost = defaultHost) {
    this.host = host;
    this.runtimeHost = runtimeHost;
    this.access = null;
    this.cals = null;
  }
  connected() {
    return !!this.host.get("refresh");
  }
  authUrl(redirect, challenge, state) {
    const q = new URLSearchParams({
      client_id: this.host.clientId(),
      redirect_uri: redirect,
      response_type: "code",
      scope: GOOGLE_SCOPE,
      code_challenge: challenge,
      code_challenge_method: "S256",
      access_type: "offline",
      prompt: "consent",
      state
    });
    return "https://accounts.google.com/o/oauth2/v2/auth?" + q.toString();
  }
  async connect(timeout = 300) {
    if (!this.host.clientId() || !this.host.get("secret")) throw new Error(t("ai.fill_in_the_client_id"));
    const crypto = this.runtimeHost.safeNode("crypto"), http = this.runtimeHost.safeNode("http");
    if (!crypto || !http) throw new Error("Desktop OAuth requires Node crypto and http");
    const b64 = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(16));
    const challenge = b64(crypto.createHash("sha256").update(verifier).digest());
    const server = http.createServer();
    await new Promise((ok, bad) => {
      server.once("error", bad);
      server.listen(0, "127.0.0.1", ok);
    });
    const redirect = `http://127.0.0.1:${server.address().port}`;
    try {
      const code = await new Promise((ok, bad) => {
        const timer = setTimeout(() => bad(new Error(t("ai.waited_too_long_without_receiving"))), timeout * 1e3);
        server.on("request", (req, res) => {
          const u = new URL(req.url, redirect);
          if (!u.searchParams.has("code") && !u.searchParams.has("error")) {
            res.writeHead(404);
            res.end();
            return;
          }
          const good = u.searchParams.get("state") === state && u.searchParams.has("code");
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(`<!doctype html><meta charset="utf-8"><title>${t("ai.nautilus_spiral")}</title><body style="font:16px/1.6 -apple-system,sans-serif;text-align:center;padding-top:18vh">${good ? t("ai.connected_you_can_close_this") : t("ai.not_connected") + (u.searchParams.get("error") || t("ai.authorization_does_not_match")) + t("ai.go_back_to_obsidian_and")}</body>`);
          clearTimeout(timer);
          if (good) ok(u.searchParams.get("code"));
          else bad(new Error(u.searchParams.get("error") === "access_denied" ? t("ai.you_declined_authorization_in_the") : t("ai.authorization_does_not_match_1") + (u.searchParams.get("error") || t("ai.state_mismatch"))));
        });
        this.host.open(this.authUrl(redirect, challenge, state));
      });
      const r = await this.host.http({
        url: "https://oauth2.googleapis.com/token",
        method: "POST",
        contentType: "application/x-www-form-urlencoded",
        body: new URLSearchParams({
          client_id: this.host.clientId(),
          client_secret: this.host.get("secret"),
          code,
          code_verifier: verifier,
          grant_type: "authorization_code",
          redirect_uri: redirect
        }).toString()
      });
      if (r.status !== 200 || !r.json.refresh_token) throw new Error(t("ai.could_not_exchange_the_token") + (r.json && (r.json.error_description || r.json.error) || r.status));
      this.host.set("refresh", r.json.refresh_token);
      this.access = { token: r.json.access_token, until: Date.now() + (r.json.expires_in - 60) * 1e3 };
      this.cals = null;
    } finally {
      server.close();
    }
  }
  disconnect() {
    this.host.set("refresh", "");
    this.access = null;
    this.cals = null;
  }
  async token() {
    if (this.access && Date.now() < this.access.until) return this.access.token;
    const refresh = this.host.get("refresh");
    if (!refresh) throw new Error(t("ai.no_google_account_connected_yet"));
    const r = await this.host.http({
      url: "https://oauth2.googleapis.com/token",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: new URLSearchParams({
        client_id: this.host.clientId(),
        client_secret: this.host.get("secret"),
        refresh_token: refresh,
        grant_type: "refresh_token"
      }).toString()
    });
    if (r.status !== 200 || !r.json.access_token) {
      if (r.json && r.json.error === "invalid_grant") {
        this.host.set("refresh", "");
        throw new Error(t("ai.google_authorization_has_expired_reconnect"));
      }
      throw new Error(t("ai.could_not_refresh_the_google") + (r.json && (r.json.error_description || r.json.error) || r.status));
    }
    this.access = { token: r.json.access_token, until: Date.now() + (r.json.expires_in - 60) * 1e3 };
    return this.access.token;
  }
  async api(apiPath, params = {}) {
    const r = await this.host.http({
      url: `https://www.googleapis.com/calendar/v3${apiPath}?${new URLSearchParams(params).toString()}`,
      method: "GET",
      headers: { Authorization: "Bearer " + await this.token() }
    });
    if (r.status === 401) {
      this.access = null;
      throw new Error(t("ai.google_says_the_token_is"));
    }
    if (r.status !== 200) throw new Error(t("ai.google_calendar") + (r.json && r.json.error && r.json.error.message || r.status));
    return r.json;
  }
  async calendars() {
    if (this.cals && Date.now() - this.cals.at < 6e5) return this.cals.list;
    const list = [];
    let pageToken = "";
    do {
      const d = await this.api("/users/me/calendarList", { maxResults: "250", ...pageToken ? { pageToken } : {} });
      for (const c of d.items || []) list.push({ id: c.id, title: c.summaryOverride || c.summary || c.id, color: c.backgroundColor || "", primary: !!c.primary, shown: c.selected !== false && !c.hidden });
      pageToken = d.nextPageToken || "";
    } while (pageToken);
    this.cals = { at: Date.now(), list };
    return list;
  }
  async events(from, to, skip = /* @__PURE__ */ new Set()) {
    const out = [];
    for (const cal of await this.calendars()) {
      if (!cal.shown || skip.has(cal.title)) continue;
      let pageToken = "";
      do {
        const d = await this.api(`/calendars/${encodeURIComponent(cal.id)}/events`, {
          timeMin: new Date(from).toISOString(),
          timeMax: new Date(to).toISOString(),
          singleEvents: "true",
          orderBy: "startTime",
          maxResults: "250",
          ...pageToken ? { pageToken } : {}
        });
        for (const e of d.items || []) {
          const x = _GoogleCalendar.event(e, cal);
          if (x) out.push(x);
        }
        pageToken = d.nextPageToken || "";
      } while (pageToken);
    }
    return out;
  }
  static event(e, cal) {
    if (!e || e.status === "cancelled" || !e.start || !e.end) return null;
    if ((e.attendees || []).some((a) => a.self && a.responseStatus === "declined")) return null;
    const allDay = !!e.start.date;
    const at = (x) => x.date ? (/* @__PURE__ */ new Date(x.date + "T00:00:00")).getTime() : Date.parse(x.dateTime);
    const start = at(e.start), end = at(e.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return {
      id: e.id || "",
      title: e.summary || "",
      start,
      end,
      allDay,
      calendar: cal.title,
      color: cal.color,
      location: e.location || "",
      url: e.htmlLink || "",
      source: "google"
    };
  }
};

// src/host/calendar-mac.js
var CAL_SWIFT = String.raw`import EventKit
import Foundation

func out(_ obj: Any) {
  let data = (try? JSONSerialization.data(withJSONObject: obj, options: [])) ?? Data("[]".utf8)
  FileHandle.standardOutput.write(data)
}
func hex(_ c: CGColor?) -> String {
  guard let c = c, let space = CGColorSpace(name: CGColorSpace.sRGB),
        let rgb = c.converted(to: space, intent: .defaultIntent, options: nil),
        let p = rgb.components, p.count >= 3 else { return "" }
  return String(format: "#%02x%02x%02x", Int(p[0] * 255), Int(p[1] * 255), Int(p[2] * 255))
}

var status = EKEventStore.authorizationStatus(for: .event)
if status == .notDetermined {
  let sem = DispatchSemaphore(value: 0)
  EKEventStore().requestFullAccessToEvents { _, _ in sem.signal() }
  sem.wait()
  status = EKEventStore.authorizationStatus(for: .event)
}
if status != .fullAccess {
  out(["error": "denied", "status": status.rawValue])
  exit(2)
}
let store = EKEventStore()
let args = CommandLine.arguments
if args.count > 1 && args[1] == "--calendars" {
  out(store.calendars(for: .event).map { ["title": $0.title, "source": $0.source.title, "color": hex($0.cgColor)] })
  exit(0)
}
guard args.count >= 3, let a = Double(args[1]), let b = Double(args[2]) else {
  out(["error": "usage"])
  exit(1)
}
let pred = store.predicateForEvents(withStart: Date(timeIntervalSince1970: a / 1000), end: Date(timeIntervalSince1970: b / 1000), calendars: nil)
var list: [[String: Any]] = []
for e in store.events(matching: pred) {
  if e.status == .canceled { continue }
  if let me = e.attendees?.first(where: { $0.isCurrentUser }), me.participantStatus == .declined { continue }
  list.append([
    "id": e.eventIdentifier ?? "",
    "title": e.title ?? "",
    "start": e.startDate.timeIntervalSince1970 * 1000,
    "end": e.endDate.timeIntervalSince1970 * 1000,
    "allDay": e.isAllDay,
    "calendar": e.calendar.title,
    "color": hex(e.calendar.cgColor),
    "location": e.location ?? "",
  ])
}
out(list)
`;
function swiftTool(name, src, host = defaultHost) {
  return host.compileSwiftBinary(name, src, t("ai.could_not_compile_the_helper"));
}
var MacCalendar = class {
  constructor(host = defaultHost) {
    this.host = host;
    this.cache = /* @__PURE__ */ new Map();
    this.busy = /* @__PURE__ */ new Set();
  }
  async call(args) {
    if (!this.host.capabilities.macCalendar) throw new Error(t("ai.the_calendar_helper_returned_nothing"));
    const bin = await swiftTool("calendar", CAL_SWIFT, this.host);
    const r = await this.host.run(bin, args.map(String));
    let data;
    try {
      data = JSON.parse(r.stdout);
    } catch {
      throw new Error(r.stderr || t("ai.the_calendar_helper_returned_nothing"));
    }
    if (data && data.error === "denied") throw new Error(t("ai.no_calendar_access_in_system"));
    if (data && data.error) throw new Error(data.error);
    return data;
  }
};

// src/host/obsidian-guards.js
var OB3 = __toESM(require("obsidian"), 1);
function isVaultFile(file) {
  if (!file || typeof file !== "object") return false;
  if (OB3.TFile && file instanceof OB3.TFile) return true;
  if (OB3.TFolder && file instanceof OB3.TFolder) return false;
  if (Array.isArray(file.children)) return false;
  return typeof file.path === "string" && file.path.length > 0 && typeof file.extension === "string";
}
function isMarkdownView(view) {
  if (!view || typeof view !== "object") return false;
  if (OB3.MarkdownView && view instanceof OB3.MarkdownView) return true;
  return typeof view.getMode === "function" && view.editor != null && isVaultFile(view.file);
}

// src/host/sound.js
var audioCtx = null;
function blip(name, volume = SOUND_VOLUME, doc = typeof document !== "undefined" ? document : null) {
  const spec = SOUNDS[name];
  if (!spec) return;
  try {
    if (getHooks().shouldMuteSound?.()) return;
  } catch {
  }
  try {
    if (doc && typeof doc.hasFocus === "function" && !doc.hasFocus()) return;
    const AC = typeof window !== "undefined" ? window.AudioContext || window.webkitAudioContext : null;
    if (!AC) return;
    audioCtx || (audioCtx = new AC());
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (getHooks().soundSamplePlayer?.(name, audioCtx)) return;
    let tNow = audioCtx.currentTime;
    const vol = volume * (spec.vol ?? 1);
    for (const [freq, len] of spec.notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = spec.type;
      osc.frequency.setValueAtTime(freq, tNow);
      gain.gain.setValueAtTime(1e-4, tNow);
      gain.gain.linearRampToValueAtTime(vol, tNow + (spec.attack ?? 0.012));
      gain.gain.exponentialRampToValueAtTime(1e-4, tNow + len);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(tNow);
      osc.stop(tNow + len + 0.02);
      tNow += len * 0.85;
    }
  } catch {
  }
}

// src/editor/embed-spiral.js
var OB5 = __toESM(require("obsidian"), 1);

// src/core/cache-sig.js
function fastHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
function isPastDate(date, today) {
  if (!date || !today) return false;
  return date.format("YYYY-MM-DD") < today.format("YYYY-MM-DD");
}
function calendarSig(cal) {
  if (!cal) return "";
  return JSON.stringify([
    (cal.items || []).map((i) => [i.label, i.start, i.end, i.cal?.color || ""]),
    (cal.allDay || []).map((e) => e.title),
    cal.error || ""
  ]);
}
function pastDayComputeSig({ dayKey, content, cfg, cal, mirrorSig = "" }) {
  return JSON.stringify([
    dayKey,
    content.length,
    fastHash(content),
    cfg.dayStart,
    cfg.dayEnd,
    cfg.dayCutoff,
    cfg.defaultDur,
    cfg.priorityMarkers,
    cfg.showMain !== false,
    !!cfg.respectEventOrder,
    cfg.splitTasks !== false,
    !!cfg.topLevelBudgetOnly,
    mirrorSig || "",
    (cfg.dayBounds || {})[dayKey] || null,
    (cfg.doneTimes || {})[dayKey] || null,
    (cfg.workLog || {})[dayKey] || null,
    calendarSig(cal)
  ]);
}
function pastDayRenderSig({ computeSig, cfg, aiDay: aiDay2, gameDay, deckCount, wideLabels = false, labelWidthBucket = 0, pinnedKeys = null }) {
  return JSON.stringify([
    computeSig,
    cfg.showAi !== false,
    Boolean(cfg.trackGames),
    cfg.showUnrecorded !== false,
    !!cfg.dayReviewFolded,
    !!cfg.reviewFolded,
    !!cfg.hideDoneOnSpiral,
    !!cfg.spiralCollapsed,
    cfg.showSpiralLabels || "auto",
    cfg.progressStep || 25,
    !!wideLabels,
    cfg.customSchedulePresets || null,
    cfg.aiPrimary || "",
    cfg.aiAgents || null,
    aiDay2 ? [aiDay2.wall, aiDay2.out, aiDay2.fresh, aiDay2.cached, aiDay2.calls, aiDay2.sessions] : null,
    gameDay ? gameDay.map((g) => `${g[0]}-${g[1]}:${g[2] || ""}`) : null,
    deckCount || 0,
    ...labelWidthBucket ? [labelWidthBucket] : [],
    ...pinnedKeys && pinnedKeys.length ? [pinnedKeys] : []
  ]);
}

// src/ui/dom-helpers.js
var OB4 = __toESM(require("obsidian"), 1);
var svgEl = (tag, attrs, parent) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
};
var LUCIDE = {
  "🔗": "link",
  "⏱": "timer",
  "🤖": "bot",
  "💬": "message-square",
  "🎯": "target",
  "⏸": "pause",
  "📋": "clipboard-list",
  "🧭": "compass",
  "✅": "circle-check",
  "📅": "calendar",
  "🔥": "flame",
  "⭐": "star",
  "💤": "moon-star",
  "🎮": "gamepad-2",
  "📏": "ruler",
  "☀": "sun",
  "🌙": "moon",
  "✓": "check",
  "⚠": "triangle-alert",
  "🌀": "shell",
  "🧩": "puzzle",
  "⏳": "hourglass",
  "🍚": "utensils",
  "😴": "bed",
  "📝": "notebook-pen",
  "👍": "thumbs-up",
  "🔴": "circle",
  "🟢": "circle",
  "🟠": "circle",
  "🎬": "clapperboard",
  "💼": "briefcase",
  "🛫": "send",
  "🏃": "footprints",
  "☕": "coffee",
  "⏵": "play",
  "📭": "inbox",
  "🕐": "clock",
  "🕛": "clock",
  "🕜": "clock",
  "🕧": "clock",
  "🕰": "clock",
  "🔔": "bell",
  "🚫": "ban",
  "🎉": "party-popper",
  "➕": "plus",
  "✋": "hand",
  "📦": "package",
  "📌": "pin",
  "💡": "lightbulb",
  "🗄": "database",
  "➡": "arrow-right"
};
var LUCIDE_TONE = { "🔴": "red", "🟢": "green", "🟠": "orange" };
var LUCIDE_RE = new RegExp(`(${Object.keys(LUCIDE).sort((a, b) => b.length - a.length).join("|")})\\uFE0F?`, "gu");
var LUCIDE_ANY = new RegExp(LUCIDE_RE.source, "u");
var LUCIDE_SCOPE = '[class*="naut-"]';
var lucideIcon = (doc, emoji) => {
  const span = doc.createElement("span");
  span.className = "naut-ico";
  span.dataset.emoji = emoji;
  if (LUCIDE_TONE[emoji]) span.dataset.tone = LUCIDE_TONE[emoji];
  OB4.setIcon(span, LUCIDE[emoji]);
  return span;
};
var lucidifyText = (node) => {
  const s = node.nodeValue;
  if (!s || !LUCIDE_ANY.test(s)) return;
  const p = node.parentElement;
  if (!p || p.namespaceURI !== "http://www.w3.org/1999/xhtml" || p.closest("textarea, input, [contenteditable='true'], svg, .naut-ico")) return;
  if (p.closest(".cm-content") && !p.closest("[contenteditable='false']")) return;
  const doc = node.ownerDocument, frag = doc.createDocumentFragment();
  let last = 0;
  for (const m of s.matchAll(LUCIDE_RE)) {
    if (m.index > last) frag.appendChild(doc.createTextNode(s.slice(last, m.index)));
    frag.appendChild(lucideIcon(doc, m[1]));
    last = m.index + m[0].length;
  }
  if (last < s.length) frag.appendChild(doc.createTextNode(s.slice(last)));
  node.replaceWith(frag);
};
var lucidify = (root) => {
  if (!root) return;
  if (root.nodeType === 3) return lucidifyText(root);
  if (root.nodeType !== 1) return;
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (LUCIDE_ANY.test(n.nodeValue)) hits.push(n);
  hits.forEach(lucidifyText);
};
function lucideWatch(plugin, win) {
  if (!OB4.setIcon || !win || win.__nautLucide) return;
  const obs = new win.MutationObserver((recs) => {
    const added = /* @__PURE__ */ new Set(), scope = /* @__PURE__ */ new Map();
    const inScope = (el) => {
      if (!el) return false;
      let v = scope.get(el);
      if (v === void 0) scope.set(el, v = !!el.closest(LUCIDE_SCOPE));
      return v;
    };
    for (const r of recs) {
      if (r.type === "characterData") {
        if (!r.target.nodeValue || !LUCIDE_ANY.test(r.target.nodeValue)) continue;
        if (inScope(r.target.parentElement)) lucidifyText(r.target);
        continue;
      }
      if (!r.addedNodes.length) continue;
      const trg = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (inScope(trg)) r.addedNodes.forEach((n) => added.add(n));
      else {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1 && (typeof n.className === "string" && n.className.includes("naut-") || n.querySelector?.(LUCIDE_SCOPE))) added.add(n);
        }
      }
    }
    for (const n of added) {
      let p = n.parentNode;
      while (p && !added.has(p)) p = p.parentNode;
      if (!p && n.isConnected) lucidify(n);
    }
  });
  obs.observe(win.document.body, { childList: true, subtree: true, characterData: true });
  win.__nautLucide = obs;
  win.document.body.querySelectorAll(LUCIDE_SCOPE).forEach(lucidify);
  plugin.register(() => {
    obs.disconnect();
    delete win.__nautLucide;
  });
}

// src/editor/embed-spiral.js
var embedSeq = 0;
function addEmbedIconBtn(parent, icon, fallbackText, label, active, onClick) {
  const btn = parent.createEl("button", {
    cls: "naut-embed-btn" + (active ? " is-on" : ""),
    attr: { type: "button", "aria-label": label, title: label }
  });
  if (OB5.setIcon) OB5.setIcon(btn, icon);
  else btn.setText(fallbackText);
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  };
  return btn;
}
function drawEmbeddedSpiral(host, plugin, file, date, data, {
  now,
  dayRel,
  bounds,
  hideDone = plugin.settings.hideDoneOnSpiral,
  onToggleDone = null,
  onOpenSidebar = null
}) {
  const cfg = plugin.settings;
  const dayKey = date.format(cfg.format);
  const scene = buildSpiralScene({
    dayKey,
    dateShortLabel: date.format("M/D"),
    weekdayLabel: date.format("ddd"),
    items: data.items,
    orphans: data.orphans,
    plan: data.plan,
    cfg: { ...cfg, showSpiralLabels: "off", hideDoneOnSpiral: Boolean(hideDone) },
    bounds,
    now,
    dayRel,
    playing: false
  });
  host.empty();
  const wrap = host.createDiv({ cls: "naut-embed-wrap" });
  if (onToggleDone || onOpenSidebar) {
    const controls = wrap.createDiv({ cls: "naut-embed-controls" });
    if (onToggleDone) {
      addEmbedIconBtn(
        controls,
        hideDone ? "eye-off" : "eye",
        hideDone ? "🙈" : "👁",
        hideDone ? t("spiral.show_completed_segments_on_spiral") : t("spiral.hide_completed_segments_on_spiral"),
        Boolean(hideDone),
        onToggleDone
      );
    }
    if (onOpenSidebar) {
      addEmbedIconBtn(
        controls,
        "orbit",
        "🌀",
        t("spiral.open_in_sidebar"),
        false,
        onOpenSidebar
      );
    }
  }
  const svg = svgEl("svg", {
    class: "naut-svg",
    viewBox: scene.defaultViewBox,
    role: "group",
    "aria-label": t("ai.nautilus_spiral")
  }, wrap);
  if (scene.tracks.mainPath) svgEl("path", { d: scene.tracks.mainPath, class: "naut-track" }, svg);
  if (scene.tracks.offBeforePath) svgEl("path", { d: scene.tracks.offBeforePath, class: "naut-off" }, svg);
  if (scene.tracks.offAfterPath) svgEl("path", { d: scene.tracks.offAfterPath, class: "naut-off" }, svg);
  for (const tk of scene.ticks) {
    if (tk.notch) {
      svgEl("line", {
        x1: tk.notch.x1,
        y1: tk.notch.y1,
        x2: tk.notch.x2,
        y2: tk.notch.y2,
        class: "naut-hour-tick"
      }, svg);
    }
  }
  let defsEl = null;
  const ensureDefs = () => defsEl || (defsEl = svgEl("defs", {}, svg));
  let hatchId = null;
  if (cfg.showUnrecorded !== false && scene.gaps.length) {
    hatchId = `naut-embed-hatch-${++embedSeq}`;
    const pat = svgEl("pattern", { id: hatchId, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, ensureDefs());
    svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 7, class: "naut-hatch-stripe" }, pat);
  }
  const hasDots = scene.segments.some((seg) => seg.hasProgressDots);
  let dotPatId = null;
  if (hasDots) {
    dotPatId = `naut-embed-dot-${++embedSeq}`;
    const dotPat = svgEl("pattern", { id: dotPatId, width: 6, height: 6, patternUnits: "userSpaceOnUse" }, ensureDefs());
    svgEl("circle", { cx: 3, cy: 3, r: 1.35, class: "naut-prog-dot" }, dotPat);
  }
  if (hatchId) {
    for (const g of scene.gaps) {
      const el = svgEl("path", { d: g.d, class: "naut-gap", stroke: `url(#${hatchId})` }, svg);
      svgEl("title", {}, el).textContent = `${g.hoverTime} · ${g.hoverText}`;
    }
  }
  for (const sl of scene.slots) {
    const el = svgEl("path", { d: sl.d, class: "naut-slot" + (sl.isNow ? " is-now" : "") }, svg);
    svgEl("title", {}, el).textContent = `${sl.hoverTime} · ${sl.hoverText}`;
  }
  for (const tk of scene.ticks) {
    svgEl("text", { x: tk.x, y: tk.y, class: "naut-hour" }, svg).textContent = String(tk.displayHour);
  }
  for (const seg of scene.segments) {
    const label = `${seg.hoverTime} · ${seg.hoverText}`;
    const segment = svgEl("path", { d: seg.d, class: seg.fullClass }, svg);
    svgEl("title", {}, segment).textContent = label;
    if (seg.calColor) segment.style.stroke = seg.calColor;
    if (seg.hasProgressDots && dotPatId) {
      svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, svg);
    }
    const item = seg.item;
    if (!item?.kind || (item.line == null || item.line < 0) && !item.cal) continue;
    segment.setAttribute("role", "link");
    segment.setAttribute("tabindex", "0");
    segment.setAttribute("aria-label", label);
    const open = (e) => {
      e.preventDefault();
      e.stopPropagation();
      let leaf;
      plugin.app.workspace.iterateAllLeaves((candidate) => {
        if (candidate.view?.containerEl?.contains(host)) leaf = candidate;
      });
      plugin.openItem(file, item, leaf);
    };
    segment.onclick = open;
    segment.onkeydown = (e) => {
      if (e.key === "Enter") open(e);
    };
  }
  for (const l of scene.logs) {
    const cir = svgEl("circle", { cx: l.x, cy: l.y, r: 2.6, class: "naut-log" }, svg);
    svgEl("title", {}, cir).textContent = `${l.hoverTime} · ${l.hoverText}`;
  }
  for (const ph of scene.pomodoro.history) {
    const el = svgEl("path", { d: ph.d, class: "naut-pomo-hist" }, svg);
    svgEl("title", {}, el).textContent = `${ph.hoverTime} · ${ph.hoverText}`;
  }
  const pa = scene.pomodoro.active;
  if (pa) {
    if (pa.elapsedD) svgEl("path", { d: pa.elapsedD, class: "naut-pomo-elapsed" }, svg);
    if (pa.reservedD) svgEl("path", { d: pa.reservedD, class: "naut-pomo-plan" }, svg);
    if (pa.endDot) svgEl("circle", { cx: pa.endDot.cx, cy: pa.endDot.cy, r: 2.8, class: "naut-pomo-end-dot" }, svg);
  }
  if (scene.nowHand) {
    const h = scene.nowHand;
    svgEl("line", { x1: h.x1, y1: h.y1, x2: h.x2, y2: h.y2, class: "naut-now" }, svg);
    svgEl("circle", { cx: h.px, cy: h.py, r: 3.5, class: "naut-now-halo" }, svg);
    svgEl("circle", { cx: h.px, cy: h.py, r: 3.5, class: "naut-now-dot" }, svg);
  }
  const ct = scene.center;
  svgEl("text", { x: ct.x, y: ct.y, class: "naut-center" }, svg).textContent = ct.text;
  if (ct.subText) {
    svgEl("text", {
      x: ct.x,
      y: ct.subY,
      class: ct.isReview ? "naut-center-rev" : "naut-center-sub" + (ct.subOver ? " is-over" : "")
    }, svg).textContent = ct.subText;
  }
}
function registerSpiralEmbedsPlugin(plugin) {
  plugin.spiralEmbeds = /* @__PURE__ */ new Set();
  class SpiralEmbed extends OB5.MarkdownRenderChild {
    constructor(container, sourcePath) {
      super(container);
      this.sourcePath = sourcePath;
      this.seq = 0;
      this.hideDone = null;
    }
    onload() {
      this.containerEl.addClass("naut-embed");
      plugin.spiralEmbeds.add(this);
      this.render();
    }
    onunload() {
      this.seq++;
      plugin.spiralEmbeds.delete(this);
      this.containerEl.empty();
    }
    async render() {
      const seq = ++this.seq;
      try {
        const cfg = plugin.settings;
        const file = plugin.app.vault.getAbstractFileByPath(this.sourcePath);
        const date = plugin.spiralEmbedDate(file);
        if (!date) {
          this.key = null;
          this.containerEl.setText(t("plugin.use_this_spiral_chart_in"));
          return;
        }
        const eff = typeof plugin.readEffectiveJournal === "function" ? await plugin.readEffectiveJournal(file, { live: true }) : await plugin.resolveJournalMirrors(await plugin.readLiveContent(file), file.path);
        const { content, mirrorMap, sig } = eff;
        if (seq !== this.seq || plugin._unloaded) return;
        const today = plugin.today();
        const dayRel = Math.sign(date.diff(today, "days"));
        const clockNow = OB5.moment();
        const now = normalize(clockNow.hours() * 60 + clockNow.minutes(), cfg);
        const dayKey = date.format(cfg.format);
        const cal = plugin.calendarFor(date);
        const effectiveHideDone = this.hideDone ?? cfg.hideDoneOnSpiral;
        const pomoSig = dayRel === 0 && cfg.pomodoro?.active?.dayKey === dayKey ? [cfg.pomodoro.active.id, cfg.pomodoro.active.start] : null;
        const key = JSON.stringify([
          pastDayComputeSig({ dayKey, content, cfg, cal, mirrorSig: sig }),
          dayRel,
          dayRel === 0 ? now : null,
          cfg.parallelDoing,
          cfg.splitTasks !== false,
          cfg.minChunk,
          !!cfg.topLevelBudgetOnly,
          effectiveHideDone,
          cfg.showUnrecorded !== false,
          pomoSig
        ]);
        if (key === this.key) return;
        const bounds = resolveDayBounds(cfg, dayKey).bounds;
        const data = plugin.prepareSpiralDay(file, date, { content, mirrorMap, dayKey, bounds, now, dayRel, realNow: now, realRel: dayRel });
        drawEmbeddedSpiral(this.containerEl, plugin, file, date, data, {
          now,
          dayRel,
          bounds,
          hideDone: effectiveHideDone,
          onToggleDone: () => {
            this.hideDone = !effectiveHideDone;
            this.render();
          },
          onOpenSidebar: async () => {
            const leaf = await plugin.activate(true);
            const offset = Math.round(date.diff(plugin.today().startOf("day"), "days"));
            if (leaf?.view && typeof leaf.view.go === "function" && leaf.view.offset !== offset) {
              await leaf.view.go(offset);
            }
          }
        });
        this.key = key;
      } catch (e) {
        if (seq !== this.seq || plugin._unloaded) return;
        this.key = null;
        this.containerEl.setText(t("plugin.could_not_read_the_daily"));
        console.error("[Nautilus Spiral] Embed render failed", e);
      }
    }
  }
  plugin.registerMarkdownCodeBlockProcessor(VIEW_TYPE, (_source, el, ctx) => ctx.addChild(new SpiralEmbed(el, ctx.sourcePath)));
}

// src/editor/kw-live.js
var OB6 = __toESM(require("obsidian"), 1);
function createKwLiveExtension(plugin) {
  const cmView = (plugin?.host || defaultHost).safeNode("@codemirror/view");
  if (!cmView?.EditorView) return [];
  const { EditorView } = cmView;
  return EditorView.updateListener.of((u) => {
    if (!u.docChanged || plugin.settings.uiSound === false) return;
    if (u.transactions.length && u.transactions.every((tr) => tr.isUserEvent("input.naut-priority"))) return;
    const a = u.startState.doc, b = u.state.doc, changes = [];
    let lines = 0;
    u.changes.iterChangedRanges((fa, ta, fb, tb) => {
      if (++lines > 3) return;
      const la = a.lineAt(fa), lb = b.lineAt(fb);
      if (ta > la.to || tb > lb.to) {
        lines = 99;
        return;
      }
      const c = kwLineChange(la.text, lb.text);
      if (c) changes.push(c);
    });
    if (!changes.length || lines > 3) return;
    const info = u.state.field(OB6.editorInfoField, false);
    const fresh = plugin.kwFresh(info && info.file ? info.file.path : "", changes);
    if (fresh.length) plugin.kwSound(kwCue(fresh));
  });
}

// src/editor/main-slider.js
var OB7 = __toESM(require("obsidian"), 1);
function createMainSliderExtension(plugin) {
  const host = plugin?.host || defaultHost;
  const cmView = host.safeNode("@codemirror/view");
  const cmState = host.safeNode("@codemirror/state");
  if (!cmView?.ViewPlugin || !cmState?.RangeSetBuilder) return [];
  const { Decoration, ViewPlugin, WidgetType } = cmView;
  const { RangeSetBuilder } = cmState;
  const isJournal = (view) => {
    const info = view.state.field(OB7.editorInfoField, false), f = info && info.file, cfg = plugin.settings;
    const key = f ? plugin.journalKey?.(f) || f.basename : "";
    return !!f && inJournalDir(f.path, cfg.folder, cfg.format) && OB7.moment(key, cfg.format, true).isValid();
  };
  const commit = (view, label, pct) => {
    const doc = view.state.doc, tk = mainOf(doc.toString()).tasks.find((x) => x.label === label);
    if (!tk) return;
    const line = doc.line(tk.line + 1), next = withProgress(line.text, pct);
    if (next === line.text) return;
    view.dispatch({ changes: { from: line.from, to: line.to, insert: next } });
    plugin.sound("tick");
  };
  class SliderWidget extends WidgetType {
    constructor(rows) {
      super();
      this.rows = rows;
      this.sig = JSON.stringify(rows);
    }
    eq(other) {
      return other.sig === this.sig;
    }
    toDOM(view) {
      const doc = view.dom.ownerDocument, el = doc.createElement("div");
      el.className = "naut-main-slider";
      for (const r of this.rows) {
        const row = el.appendChild(doc.createElement("div"));
        row.className = "naut-ms-row" + (r.done ? " is-done" : "");
        if (this.rows.length > 1) {
          const n = row.appendChild(doc.createElement("span"));
          n.className = "naut-ms-name";
          n.textContent = r.label;
        }
        if (r.done) {
          const d = row.appendChild(doc.createElement("span"));
          d.className = "naut-ms-done";
          d.textContent = t("plugin.done");
          continue;
        }
        const input = row.appendChild(doc.createElement("input"));
        Object.assign(input, { type: "range", min: "0", max: "100", step: "5", value: String(r.pct), className: "naut-ms-range" });
        input.setAttribute("aria-label", t("plugin.progress_of_tpl", { v0: r.label }));
        const out = row.appendChild(doc.createElement("span"));
        out.className = "naut-ms-val";
        const show = () => {
          out.textContent = `${input.value}%`;
          input.style.setProperty("--v", `${input.value}%`);
        };
        show();
        input.addEventListener("input", show);
        input.addEventListener("change", () => commit(view, r.label, +input.value));
      }
      return el;
    }
    ignoreEvent() {
      return true;
    }
  }
  const mainDocCache = /* @__PURE__ */ new WeakMap();
  const build = (view) => {
    const b = new RangeSetBuilder();
    if (plugin.settings.showMain === false || !isJournal(view)) return b.finish();
    const doc = view.state.doc;
    let parsed = mainDocCache.get(doc);
    if (!parsed) {
      const text = doc.toString();
      parsed = /\[#[aA]\]/.test(text) || /(?:^|\n)\s*(?:[-*+]|\d+[.)])\s+[^\n]*(?:\b(?:TODO|DOING|DONE|LATER|NOW|WAITING|WAIT|SUSPENDED|PAUSED|TODOFORAI|TODO4AI|TODO2AI|TODOTOAI|\[ \]|\[\/\]|\[[xX]\])\s*(?:\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\s+|🤖\s+)*a\b|\b(?:TODO|DOING|DONE|LATER|NOW|WAITING|WAIT|SUSPENDED|PAUSED|TODOFORAI|TODO4AI|TODO2AI|TODOTOAI)a|\btodos?\s*[:：])/i.test(text) ? mainOf(text) : { blocks: [] };
      mainDocCache.set(doc, parsed);
    }
    for (const blk of parsed.blocks) {
      const rows = blk.tasks.map((tk) => ({ label: tk.label, done: tk.state === "done", pct: Math.round((parseProgress(doc.line(tk.line + 1).text) ?? 0) * 20) * 5 }));
      const top = doc.line(blk.line + 1);
      b.add(top.to, top.to, Decoration.widget({ widget: new SliderWidget(rows), side: 1 }));
    }
    return b.finish();
  };
  return ViewPlugin.fromClass(class {
    constructor(view) {
      this.decorations = build(view);
    }
    update(u) {
      if (u.docChanged) this.decorations = build(u.view);
    }
  }, { decorations: (v) => v.decorations });
}

// src/editor/priority-dom.js
var OB8 = __toESM(require("obsidian"), 1);
function createPriorityBadgeEl(doc, prio, attached = false) {
  const p = String(prio || "").toUpperCase();
  const el = doc.createElement("span");
  el.className = `naut-prio-badge is-prio-${p.toLowerCase()}${attached ? " is-attached" : ""}`;
  el.setAttribute("data-priority", p);
  el.setAttribute("aria-label", t("journal.priority_tpl", { v0: p }));
  el.textContent = p;
  return el;
}
function appendPriorityBadge(parent, prio) {
  if (!prio || !parent) return;
  parent.appendChild(createPriorityBadgeEl(parent.ownerDocument || document, prio, false));
}
function createPriorityAutoExtension(plugin = null) {
  const cmView = (plugin?.host || defaultHost).safeNode("@codemirror/view");
  if (!cmView?.EditorView) return [];
  const { EditorView } = cmView;
  return EditorView.updateListener.of((u) => {
    if (!u.selectionSet && !u.docChanged) return;
    if (u.view.composing) return;
    if (u.transactions.some((tr) => tr.isUserEvent("undo") || tr.isUserEvent("redo") || tr.isUserEvent("input.paste") || tr.isUserEvent("input.naut-priority"))) return;
    const doc = u.state.doc;
    const curLine = doc.lineAt(u.state.selection.main.head);
    const prevHead = u.docChanged ? u.changes.mapPos(u.startState.selection.main.head, -1) : u.startState.selection.main.head;
    if (prevHead < 0 || prevHead > doc.length) return;
    const prevLine = doc.lineAt(prevHead);
    if (prevLine.number === curLine.number) return;
    if (!TODOS_KID_RE.test(prevLine.text) || expandPriorityLine(prevLine.text, true) == null) return;
    let inFrontmatter = false, fenceChar = "", fenceLen = 0, inTodos = false;
    const todoStack = [];
    for (let ln = 1; ln <= prevLine.number; ln++) {
      const lineText = doc.line(ln).text;
      if (ln === 1 && /^---\s*$/.test(lineText)) {
        let hasClose = false;
        for (let k = 2; k <= doc.lines; k++) {
          if (/^(?:---|\.\.\.)\s*$/.test(doc.line(k).text)) {
            hasClose = true;
            break;
          }
        }
        if (hasClose) {
          inFrontmatter = true;
          continue;
        }
      }
      if (inFrontmatter) {
        if (/^(?:---|\.\.\.)\s*$/.test(lineText)) inFrontmatter = false;
        if (ln === prevLine.number) return;
        continue;
      }
      const fm = /^\s*(`{3,}|~{3,})/.exec(lineText);
      if (!fenceChar && fm && !(fm[1][0] === "`" && lineText.slice(fm[0].length).includes("`"))) {
        fenceChar = fm[1][0];
        fenceLen = fm[1].length;
        if (ln === prevLine.number) return;
        continue;
      }
      if (fenceChar) {
        if (new RegExp(`^\\s*${fenceChar}{${fenceLen},}\\s*$`).test(lineText)) {
          fenceChar = "";
          fenceLen = 0;
        }
        if (ln === prevLine.number) return;
        continue;
      }
      const lm = TODOS_KID_RE.exec(lineText);
      if (lm) {
        const w = indW(lineText);
        while (todoStack.length && todoStack[todoStack.length - 1].w >= w) todoStack.pop();
        inTodos = !!(todoStack.length && todoStack[todoStack.length - 1].head);
        todoStack.push({ w, head: TODOS_HEAD_RE.test(lineText) });
      } else if (lineText.trim() && !BLOCK_ID_RE.test(lineText)) {
        todoStack.length = 0;
        inTodos = false;
      }
    }
    const next = expandPriorityLine(prevLine.text, inTodos);
    if (!next || next === prevLine.text) return;
    const { from, text } = prevLine, view = u.view;
    window.setTimeout(() => {
      if (from + text.length > view.state.doc.length) return;
      if (view.state.doc.sliceString(from, from + text.length) !== text) return;
      view.dispatch({ changes: { from, to: from + text.length, insert: next }, userEvent: "input.naut-priority" });
    }, 0);
  });
}
function createPriorityBadgeExtension(plugin) {
  const host = plugin?.host || defaultHost;
  const cmView = host.safeNode("@codemirror/view");
  const cmState = host.safeNode("@codemirror/state");
  if (!cmView?.ViewPlugin || !cmState?.RangeSetBuilder) return [];
  const { Decoration, ViewPlugin, WidgetType } = cmView;
  const { RangeSetBuilder } = cmState;
  class PriorityBadgeWidget extends WidgetType {
    constructor(prio, attached = false) {
      super();
      this.prio = prio;
      this.attached = attached;
    }
    eq(other) {
      return other.prio === this.prio && other.attached === this.attached;
    }
    toDOM(view) {
      return createPriorityBadgeEl(view.dom.ownerDocument, this.prio, this.attached);
    }
    ignoreEvent() {
      return false;
    }
  }
  const tokenDocCache = /* @__PURE__ */ new WeakMap();
  const isLiveMode = (view) => {
    if (OB8.editorLivePreviewField) {
      const v = view.state.field(OB8.editorLivePreviewField, false);
      if (typeof v === "boolean") return v;
    }
    return !!view.dom.parentElement?.classList.contains("is-live-preview");
  };
  const build = (view) => {
    if (plugin.hasExternalPriorityRender()) return Decoration.none;
    const b = new RangeSetBuilder();
    const doc = view.state.doc;
    let tokens = tokenDocCache.get(doc);
    if (!tokens) {
      tokens = findPriorityTokens(doc.toString());
      tokenDocCache.set(doc, tokens);
    }
    if (!tokens.length) return b.finish();
    const live = isLiveMode(view);
    const ranges = view.state.selection.ranges;
    const curLines = /* @__PURE__ */ new Set();
    for (const r of ranges) {
      const l1 = doc.lineAt(r.from).number - 1, l2 = doc.lineAt(r.to).number - 1;
      for (let ln = l1; ln <= l2; ln++) curLines.add(ln);
    }
    const vis = view.visibleRanges;
    let vi = 0;
    for (const tk of tokens) {
      while (vi < vis.length && vis[vi].to < tk.from) vi++;
      if (vi >= vis.length) break;
      if (tk.to < vis[vi].from) continue;
      if (!live) {
        if (!tk.fuzzy) b.add(tk.from, tk.to, Decoration.mark({ class: `naut-prio-raw is-prio-${tk.prio.toLowerCase()}` }));
        continue;
      }
      if (tk.fuzzy) {
        if (!curLines.has(tk.line)) b.add(tk.from, tk.to, Decoration.replace({ widget: new PriorityBadgeWidget(tk.prio, tk.attached) }));
        continue;
      }
      const touched = ranges.some((r) => r.from <= tk.to && r.to >= tk.from);
      if (touched) b.add(tk.from, tk.to, Decoration.mark({ class: `naut-prio-raw is-prio-${tk.prio.toLowerCase()}` }));
      else b.add(tk.from, tk.to, Decoration.replace({ widget: new PriorityBadgeWidget(tk.prio, false) }));
    }
    return b.finish();
  };
  return ViewPlugin.fromClass(class {
    constructor(view) {
      this.wasLive = isLiveMode(view);
      this.wasExt = plugin.hasExternalPriorityRender();
      this.decorations = build(view);
    }
    update(u) {
      const live = isLiveMode(u.view), ext = plugin.hasExternalPriorityRender();
      const modeChanged = live !== this.wasLive || ext !== this.wasExt;
      if (modeChanged) {
        this.wasLive = live;
        this.wasExt = ext;
      }
      if (u.docChanged || u.selectionSet || u.viewportChanged || modeChanged) this.decorations = build(u.view);
    }
  }, { decorations: (v) => v.decorations });
}
function registerPriorityMarkdownPostProcessor(plugin) {
  plugin.registerMarkdownPostProcessor((el) => {
    if (plugin.hasExternalPriorityRender()) return;
    const doc = el.ownerDocument;
    const walk = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const textNodes = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.nodeValue || !PRIO_TAG_RE.test(n.nodeValue)) continue;
      const p = n.parentElement;
      if (!p || p.closest("code, pre, script, style, textarea, input, .naut-prio-badge, .todoseq-priority-badge")) continue;
      textNodes.push(n);
    }
    for (const node of textNodes) {
      const val = node.nodeValue;
      const frag = doc.createDocumentFragment();
      let last = 0, m;
      PRIO_TAG_G_RE.lastIndex = 0;
      while (m = PRIO_TAG_G_RE.exec(val)) {
        if (m.index > last) frag.appendChild(doc.createTextNode(val.slice(last, m.index)));
        frag.appendChild(createPriorityBadgeEl(doc, m[1].toUpperCase(), false));
        last = m.index + m[0].length;
      }
      if (last) {
        if (last < val.length) frag.appendChild(doc.createTextNode(val.slice(last)));
        node.replaceWith(frag);
      }
    }
    for (const li of el.querySelectorAll("li")) {
      const ownHasBadge = [...li.querySelectorAll(".naut-prio-badge, .todoseq-priority-badge")].some((b) => b.closest("li") === li);
      if (ownHasBadge) continue;
      const parentLi = li.parentElement?.closest("li");
      let inTodos = false;
      if (parentLi) {
        let headTxt = "";
        for (const ch of parentLi.childNodes) {
          if (ch.nodeType === 1 && (ch.tagName === "UL" || ch.tagName === "OL")) break;
          headTxt += ch.textContent || "";
        }
        inTodos = /^(?:\*\*)?todos(?:\*\*)?\s*(?:[:：]|$)/i.test(headTxt.trim());
      }
      const container = li.firstElementChild?.tagName === "P" ? li.firstElementChild : li;
      let hasCb = li.classList.contains("task-list-item") || !!container.querySelector(":scope > input.task-list-item-checkbox");
      let firstText = null;
      for (const ch of container.childNodes) {
        if (ch.nodeType === 1) {
          if (ch.tagName === "UL" || ch.tagName === "OL") break;
          if (ch.tagName === "INPUT" && ch.type === "checkbox") {
            hasCb = true;
            continue;
          }
          if (ch.tagName === "STRONG" && /^\d{1,2}[:：]\d{2}$/.test(ch.textContent.trim())) continue;
          break;
        }
        if (ch.nodeType === 3) {
          if (!ch.nodeValue.trim()) continue;
          firstText = ch;
          break;
        }
      }
      if (!firstText) continue;
      const val = firstText.nodeValue;
      const leadWs = /^\s*/.exec(val)[0];
      const trimmed = val.slice(leadWs.length);
      const synth = (hasCb ? "- [ ] " : "- ") + trimmed;
      const fz = findFuzzyPrioInLine(synth, inTodos);
      if (!fz) continue;
      const off = leadWs.length + fz.start - (hasCb ? 6 : 2);
      if (off < 0 || off >= val.length) continue;
      const frag = doc.createDocumentFragment();
      if (off > 0) frag.appendChild(doc.createTextNode(val.slice(0, off)));
      frag.appendChild(createPriorityBadgeEl(doc, fz.prio, !!fz.attached));
      if (off + 1 < val.length) frag.appendChild(doc.createTextNode(val.slice(off + 1)));
      firstText.replaceWith(frag);
    }
  });
}

// src/editor/widget-id-dom.js
function createWidgetIdHideExtension(plugin = null) {
  const host = plugin?.host || defaultHost;
  const cmView = host.safeNode("@codemirror/view");
  const cmState = host.safeNode("@codemirror/state");
  if (!cmView?.Decoration || !cmView?.EditorView || !cmState?.EditorState || !cmState?.StateField) return [];
  const { Decoration, EditorView } = cmView;
  const { EditorState, StateField } = cmState;
  const build = (doc) => {
    const ranges = widgetBlockIdRanges(doc.toString()).map(
      (r) => Decoration.replace({ inclusive: false }).range(r.from, r.to)
    );
    return Decoration.set(ranges, true);
  };
  const field = StateField.define({
    create(state) {
      return build(state.doc);
    },
    update(deco, tr) {
      return tr.docChanged ? build(tr.state.doc) : deco;
    },
    provide: (f) => [
      EditorView.decorations.from(f),
      EditorView.atomicRanges.of((view) => view.state.field(f))
    ]
  });
  const guardHiddenTail = EditorState.transactionFilter.of((tr) => {
    const startDoc = tr.startState.doc;
    const prevSel = tr.startState.selection.main;
    const redirectAt = (pos, options) => {
      const line = startDoc.lineAt(pos);
      const text = line.text + (line.to < startDoc.length ? "\n" : "");
      const local = options.change ? { change: { ...options.change, from: options.change.from - line.from, to: options.change.to - line.from } } : { ...options, prevHead: options.prevHead - line.from, nextHead: options.nextHead - line.from };
      const result = redirectHiddenWidgetIdTransaction(text, local);
      if (!result) return null;
      return {
        ...result,
        head: result.head + line.from,
        ...result.change ? { change: { ...result.change, from: result.change.from + line.from, to: result.change.to + line.from } } : {}
      };
    };
    if (tr.docChanged) {
      if (typeof tr.isUserEvent === "function" && (tr.isUserEvent("undo") || tr.isUserEvent("redo") || tr.isUserEvent("delete"))) {
        return tr;
      }
      let count = 0;
      let single = null;
      tr.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
        count++;
        single = { from: fromA, to: toA, insert: inserted.toString() };
      });
      if (count !== 1 || !single || single.from !== single.to || !single.insert) return tr;
      const redirected = redirectAt(single.from, { change: single });
      if (!redirected?.change) return tr;
      return [{ changes: redirected.change, selection: { anchor: redirected.head } }];
    }
    if (tr.selection && tr.newSelection.ranges.length === 1 && tr.newSelection.main.empty) {
      const redirected = redirectAt(tr.newSelection.main.head, {
        prevHead: prevSel.empty ? prevSel.head : -1,
        nextHead: tr.newSelection.main.head,
        selectionEmpty: true
      });
      if (redirected?.head != null) return [tr, { selection: { anchor: redirected.head } }];
    }
    return tr;
  });
  return [field, guardHiddenTail];
}
function registerWidgetIdMarkdownPostProcessor(plugin) {
  plugin.registerMarkdownPostProcessor((el) => {
    const doc = el.ownerDocument;
    if (!doc) return;
    for (const span of el.querySelectorAll(".cm-blockid")) {
      if (/^\s*\^nw-[a-z0-9]{4,}\s*$/i.test(span.textContent || "")) {
        span.classList.add("naut-block-id-hidden");
      }
    }
    const walk = doc.createTreeWalker(el, 4);
    const nodes = [];
    for (let n = walk.nextNode(); n; n = walk.nextNode()) nodes.push(n);
    for (const node of nodes) {
      if (node.parentElement?.closest("pre, code, script, style, textarea, input, .naut-block-id-hidden")) continue;
      const m = /(?:[ \t]+|^)\^nw-[a-z0-9]{4,}[ \t]*$/i.exec(node.nodeValue || "");
      if (!m) continue;
      const tail = node.splitText(m.index);
      const hidden = doc.createElement("span");
      hidden.className = "naut-block-id-hidden";
      tail.replaceWith(hidden);
      hidden.appendChild(tail);
    }
  });
}

// src/ui/modals/bounds-modal.js
var OB9 = __toESM(require("obsidian"), 1);
var BoundsModal = class extends OB9.Modal {
  constructor(app, plugin, date) {
    super(app);
    this.plugin = plugin;
    this.date = date;
  }
  onOpen() {
    const { contentEl } = this;
    const cfg = this.plugin.settings;
    const dayKey = this.date.format(cfg.format);
    const { bounds: b, start: S, end: E } = resolveDayBounds(cfg, dayKey);
    const isToday = this.date.isSame(this.plugin.today(), "day");
    contentEl.addClass("naut-bounds-modal");
    contentEl.createEl("h3", { text: t("modals.start_and_end_of_day_tpl", { v0: this.date.format(t("spiral.ddd_mmm_d")) }) });
    const inputs = {};
    const fmtVal = (tm) => tm === 1440 ? "24:00" : clockDay(tm);
    const save = async () => {
      const st = resolveBoundInput("start", inputs.start.value, S, cfg);
      if (st.bad) {
        err.setText(st.bad);
        return;
      }
      const s1 = st.t ?? S;
      const en = resolveBoundInput("end", inputs.end.value, s1, cfg);
      if (en.bad) {
        err.setText(en.bad);
        return;
      }
      const e1 = en.t ?? E;
      if (e1 - s1 < 30) {
        err.setText(t("modals.end_must_be_at_least_tpl", { v0: clockDay(e1), v1: clockDay(s1) }));
        return;
      }
      const all = cfg.dayBounds || (cfg.dayBounds = {});
      const nb = {};
      if (st.t != null) nb.start = st.t;
      if (en.t != null) nb.end = en.t;
      if (Object.keys(nb).length) all[dayKey] = nb;
      else delete all[dayKey];
      await this.plugin.saveData(cfg);
      this.plugin.refresh();
      new OB9.Notice(`${this.date.format("M/D")} ☀️ ${clockDay(s1)} → 🌙 ${clockDay(e1)}`);
      this.close();
    };
    const row = (kind, name, def) => {
      const r = contentEl.createDiv({ cls: "naut-bounds-row" });
      r.createSpan({ cls: "naut-bounds-name", text: name });
      const inp = r.createEl("input", { type: "text", placeholder: kind === "end" ? t("modals.leave_empty_until_you_stop") : t("modals.default_tpl", { v0: fmtVal(def) }) });
      inp.value = b[kind] != null ? fmtVal(b[kind]) : "";
      inputs[kind] = inp;
      if (isToday) r.createEl("button", { text: t("modals.now_1") }).onclick = () => {
        inp.value = OB9.moment().format("HH:mm");
        inp.focus();
      };
      r.createEl("button", { text: t("journal.default") }).onclick = () => {
        inp.value = "";
        inp.focus();
      };
      inp.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.isComposing) {
          ev.preventDefault();
          save();
        }
      });
    };
    row("start", t("modals.start"), S);
    row("end", t("modals.end"), E);
    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.schedule_presets_are_only_defaults") });
    const err = contentEl.createDiv({ cls: "naut-bounds-err" });
    const bar = contentEl.createDiv({ cls: "naut-ai-sess-btns" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    setTimeout(() => inputs.start.focus(), 0);
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/quick-panel.js
var OB10 = __toESM(require("obsidian"), 1);
var QuickPanel = class extends OB10.FuzzySuggestModal {
  constructor(app, plugin) {
    super(app);
    this.plugin = plugin;
    this.setPlaceholder(t("modals.nautilus_spiral_what_to_do"));
    this.view = app.workspace.getActiveViewOfType(OB10.MarkdownView);
  }
  getItems() {
    return this.plugin.actions().filter((a) => !a.hidden && (!a.when || a.when()) && (!a.editor || this.view));
  }
  getItemText(a) {
    return a.name;
  }
  renderSuggestion(m, el) {
    el.addClass("naut-quick-item");
    el.createSpan({ text: m.item.name });
    const k = this.plugin.hotkeyText(m.item.id);
    if (k) el.createEl("kbd", { cls: "naut-kbd", text: k });
  }
  onChooseItem(a) {
    if (a.editor) a.run(this.view.editor, this.view);
    else a.run();
  }
};

// src/ui/modals/status-modal.js
var OB11 = __toESM(require("obsidian"), 1);
var StatusModal = class extends OB11.Modal {
  constructor(app, plugin, data) {
    super(app);
    this.plugin = plugin;
    this.d = data;
  }
  onOpen() {
    const { contentEl, d, plugin } = this;
    this.modalEl.addClass("naut-status-modal");
    contentEl.empty();
    let i = 0;
    const rise = (el) => {
      el.style.setProperty("--naut-i", String(i++));
      return el;
    };
    const go = (item) => {
      plugin.sound("tick");
      this.close();
      if (d.file) plugin.openItem(d.file, item);
    };
    const short = (label) => label.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1").replace(/\s*←\s*\S+\s*$/, "");
    const head = rise(contentEl.createDiv({ cls: "naut-st-head" }));
    this.clockEl = head.createDiv({ cls: "naut-st-clock", text: OB11.moment().format("HH:mm") });
    const hr = head.createDiv({ cls: "naut-st-headright" });
    hr.createDiv({ cls: "naut-st-date", text: d.date.format(t("modals.dddd_mmm_d")) });
    const frac = Math.max(0, Math.min(1, (d.now - d.S) / (d.E - d.S)));
    hr.createDiv({
      cls: "naut-st-sub",
      text: t("modals.gone_tpl", {
        v0: clock(d.S),
        v1: d.E >= 1440 ? t("modals.next_day_space") : "",
        v2: clock(d.E),
        v3: Math.round(frac * 100)
      })
    });
    const day = rise(contentEl.createDiv({ cls: "naut-st-day" }));
    day.createDiv({ cls: "naut-st-day-fill", attr: { style: `width:${(frac * 100).toFixed(1)}%` } });
    day.createDiv({ cls: "naut-st-day-now", attr: { style: `left:${(frac * 100).toFixed(1)}%` } });
    if (!d.file) {
      rise(contentEl.createDiv({ cls: "naut-st-empty", text: t("modals.no_daily_note_for_today_tpl", { v0: d.dayKey }) }));
    } else {
      const C = d.C;
      const tiles = rise(contentEl.createDiv({ cls: "naut-st-tiles" }));
      const tile = (label, value, tone, tip) => {
        const tl = tiles.createDiv({ cls: `naut-st-tile is-${tone}`, attr: tip ? { "aria-label": tip } : {} });
        tl.createDiv({ cls: "naut-st-tile-v", text: value });
        tl.createDiv({ cls: "naut-st-tile-l", text: label });
      };
      tile(t("modals.planned"), dur(C.demand), "neutral", t("modals.time_still_needed_for_unfinished"));
      tile(
        C.status.label,
        dur(C.status.value),
        C.status.key === "remaining" ? C.free > 0 ? "positive" : "neutral" : "warning",
        C.status.key === "overload" ? t("modals.how_far_planned_work_exceeds") : C.status.key === "fragmented" ? t("modals.enough_time_in_total_but") : t("modals.time_still_free_after_everything")
      );
      tile(t("modals.free"), `${C.left}%`, C.tone, t("modals.spare_schedulable_time_for_the"));
      rise(contentEl.createDiv({
        cls: "naut-st-budget",
        text: t("modals.schedulable_events_tpl", {
          v0: C.burning === "available" ? "🔥 " : "",
          v1: dur(C.available),
          v2: dur(C.totalAvailable),
          v3: C.burning === "events" ? "🔥 " : "",
          v4: dur(C.fixed),
          v5: dur(C.totalFixed)
        })
      }));
      const sec = (title, n) => rise(contentEl.createDiv({ cls: "naut-st-sec" })).createSpan({ text: n != null ? `${title} ${n}` : title });
      const row = (cls, left, label, right, item, prio = null) => {
        const r = rise(contentEl.createDiv({ cls: `naut-st-row ${cls}` }));
        r.createSpan({ cls: "naut-st-left", text: left });
        const lb = r.createSpan({ cls: "naut-st-label" });
        if (prio) appendPriorityBadge(lb, prio);
        lb.appendText(label);
        const rt = r.createSpan({ cls: "naut-st-right", text: right });
        if (item) r.onclick = () => go(item);
        return rt;
      };
      this.timers = [];
      if (d.doing.length) sec(t("modals.doing"), d.doing.length);
      for (const x of d.doing) {
        const el = row("is-doing" + (x.auto ? " is-auto" : ""), "", short(x.item.label), "", x.item, x.item.priority);
        if (x.since) this.timers.push(() => el.setText(elapsedText(Date.now() - x.since)));
        else el.setText(x.spent >= 1 ? t("review.done_tpl", { v0: dur(x.spent) }) : t("modals.in_progress"));
      }
      const upcoming = [
        ...d.events.map((e) => ({ at: Math.max(e.start, d.now), kind: "event", item: e, right: clockRange(e.start, e.end) })),
        ...d.next.map((tk) => ({ at: tk.segments[tk.workedN][0], kind: tk.prio ? "prio" : "task", item: tk, right: tk.remaining < tk.dur - 1 ? t("modals.left_tpl", { v0: dur(tk.remaining) }) : dur(tk.dur) }))
      ].sort((a, b) => a.at - b.at).slice(0, 6);
      if (upcoming.length) sec(t("modals.up_next"));
      for (const u of upcoming) row(`is-${u.kind}`, u.kind === "event" && u.item.start <= d.now ? t("modals.now") : clockDay(u.kind === "event" ? u.item.start : u.at), (u.item.paused ? "⏸ " : "") + short(u.item.label), u.right, u.item, u.item.priority);
      if (d.over.length) row("is-over", "—", t("modals.won_t_fit_tpl", { v0: d.over.length, v1: d.over.slice(0, 3).map((tk) => short(tk.label)).join(t("modals.list_sep")), v2: d.over.length > 3 ? "…" : "" }), "", d.over[0]);
      if (d.suspended.length) row("is-paused", "💤", t("modals.parked_tpl", { v0: d.suspended.length, v1: d.suspended.slice(0, 3).map((tk) => short(tk.label)).join(t("modals.list_sep")), v2: d.suspended.length > 3 ? "…" : "" }), "", d.suspended[0]);
      if (!d.doing.length && !upcoming.length && !d.over.length) rise(contentEl.createDiv({ cls: "naut-st-empty", text: t("modals.nothing_else_scheduled_today") }));
      sec(t("modals.today"));
      const chips = rise(contentEl.createDiv({ cls: "naut-st-chips" }));
      const chip = (text, cls = "") => chips.createSpan({ cls: `naut-st-chip ${cls}`, text });
      chip(t("modals.done_open_tpl", { v0: d.done, v1: d.open }));
      const hasDeck = Boolean(plugin.agentDeck?.());
      if (d.review && d.review.comparedCount) chip(t("modals.off_by_tpl", { v0: signed(d.review.varianceMinutes) }), d.review.varianceMinutes > 0 ? "is-over" : "");
      if (d.ai && !hasDeck) {
        const c = chip(""), catalog = plugin._deckAgentCatalog || null;
        for (const k of dayAgentKeys(d.ai)) if (d.ai.by?.[k]?.wall || !d.ai.by) {
          const sw = c.createSpan({ cls: `naut-sw ${AI_AGENTS[k] ? `naut-bg-${k}` : ""}` });
          if (!AI_AGENTS[k]) sw.style.background = aiAgentColor(k, catalog);
        }
        c.appendText(t("modals.agents_tok_tpl", { v0: dur(d.ai.wall), v1: fmtTok(d.ai.out) }));
      }
      if (d.games) chip(`🎮 ${dur(d.games)}`);
    }
    const bar = rise(contentEl.createDiv({ cls: "naut-st-btns" }));
    const btn = (text, key, fn, cta) => {
      const b = bar.createEl("button", { cls: cta ? "mod-cta" : "", text });
      if (key) b.createSpan({ cls: "naut-kbd", text: key });
      b.onclick = () => {
        plugin.sound("tick");
        this.close();
        fn();
      };
    };
    btn(t("modals.open_spiral"), plugin.hotkeyText("open"), () => plugin.activate(), true);
    if (!plugin.agentDeck?.()) btn(t("modals.agent_sessions"), plugin.hotkeyText("doing-ai"), () => plugin.showDoingAi());
    const tick = () => {
      this.clockEl.setText(OB11.moment().format("HH:mm"));
      for (const f of this.timers || []) f();
    };
    tick();
    this.timer = window.setInterval(tick, 1e3);
  }
  onClose() {
    window.clearInterval(this.timer);
    this.contentEl.empty();
  }
};

// src/ui/review/review-view.js
var OB12 = __toESM(require("obsidian"), 1);

// src/core/review.js
function resolveReviewReasons(cfg = DEFAULTS) {
  const list = getReviewReasons().map((r) => ({ ...r, custom: false }));
  const seen = /* @__PURE__ */ new Set();
  for (const r of list) {
    seen.add(String(r.id).toLowerCase());
    seen.add(String(r.label).toLowerCase());
  }
  for (const raw of splitList(cfg?.reviewCustomReasons)) {
    const tok = String(raw || "").trim();
    const low = tok.toLowerCase();
    if (!tok || seen.has(low)) continue;
    seen.add(low);
    list.push({ id: tok, label: tok, custom: true });
  }
  return list;
}
function resolveReviewReasonLabel(reasonId, cfg = DEFAULTS) {
  const id = String(reasonId || "").trim();
  if (!id) return "";
  if (REVIEW_REASON_MAP[id]) return REVIEW_REASON_MAP[id];
  const hit = resolveReviewReasons(cfg).find((r) => r.id === id);
  return hit ? hit.label : id;
}
function defaultReviewAiPrompt() {
  return [
    t("review.please_review_these_real_time"),
    t("review.1_identify_which_task_categories"),
    t("review.2_diagnose_mainline_plan_alignment"),
    t("review.3_suggest_3_concrete_scheduling")
  ].join("\n");
}
function extractCats(rawLine) {
  const raw = String(rawLine || "");
  const tags = [...raw.matchAll(/#([^\s#[\],，。;；:：]+)/gu)].map((m) => "#" + m[1]);
  const links = [...raw.matchAll(/\[\[([^\]|#]+)/g)].map((m) => m[1].trim()).filter((x) => !/^\d{4}[-_]\d{2}[-_]\d{2}$/.test(x));
  return [.../* @__PURE__ */ new Set([...tags, ...links])];
}
function calibratedEstimate(rawLine, estMin, catMap) {
  if (!rawLine || !(estMin > 0) || !catMap) return null;
  let best = null;
  for (const cat of extractCats(rawLine)) {
    const stat = catMap[cat];
    if (!stat || !(stat.n >= 2) || !(stat.ratio > 0) || Math.abs(stat.ratio - 1) < 0.15) continue;
    if (!best || stat.n > best.n || stat.n === best.n && Math.abs(Math.log(stat.ratio)) > Math.abs(Math.log(best.ratio))) {
      best = { cat, ratio: stat.ratio, n: stat.n, calibratedMin: Math.max(1, Math.round(estMin * stat.ratio)) };
    }
  }
  return best;
}
function correlateDayAgentSessions(items = [], lines = [], aiDay2 = null, deckBindings = null, autoSet = null) {
  const bindings = typeof deckBindings?.entries === "function" ? new Map(deckBindings.entries()) : new Map(deckBindings && typeof deckBindings === "object" ? Object.entries(deckBindings) : []);
  const sessions = Array.isArray(aiDay2?.list) ? aiDay2.list.filter((s) => s && s.sid) : [];
  const sessBySid = new Map(sessions.map((s) => [s.sid, s]));
  const bindingsByBlock = /* @__PURE__ */ new Map();
  const bindingsByKey = /* @__PURE__ */ new Map();
  const normTaskKey = (v) => workKey(cleanLabel(String(v || "")).replace(/^🤖\s*/, ""));
  for (const [sid, rec] of bindings) {
    if (!rec || rec.skip || rec.gone) continue;
    if (rec.blockId) {
      let arr = bindingsByBlock.get(rec.blockId);
      if (!arr) bindingsByBlock.set(rec.blockId, arr = []);
      arr.push([sid, rec]);
    }
    const bk = normTaskKey(rec.key || rec.label);
    if (bk) {
      let arr = bindingsByKey.get(bk);
      if (!arr) bindingsByKey.set(bk, arr = []);
      arr.push([sid, rec]);
    }
  }
  const resolvePrefix = (pref) => {
    if (!pref) return [];
    const out = /* @__PURE__ */ new Set();
    for (const sid of sessBySid.keys()) if (sid === pref || sid.startsWith(pref)) out.add(sid);
    for (const sid of bindings.keys()) if (sid === pref || sid.startsWith(pref)) out.add(sid);
    return [...out];
  };
  const targets = items.filter((tk) => isScheduledTask(tk) && !isReviewItem(tk) || tk.kind === "event");
  const explicitSidsByTask = /* @__PURE__ */ new Map();
  const explicitClaimed = /* @__PURE__ */ new Set();
  for (const tk of targets) {
    const sids = /* @__PURE__ */ new Set();
    const raw = tk.line != null ? lines[tk.line] || "" : "";
    const bm = /\^([a-z0-9-]+)\s*$/i.exec(raw.trimEnd());
    if (bm && bindingsByBlock.has(bm[1])) {
      for (const [sid] of bindingsByBlock.get(bm[1])) sids.add(sid);
    }
    const tkKey = normTaskKey(tk.label);
    if (tkKey && bindingsByKey.has(tkKey)) {
      for (const [sid] of bindingsByKey.get(tkKey)) sids.add(sid);
    }
    if (tk.line != null && tk.line < lines.length) {
      const sub = subtree(lines, tk.line);
      for (const subLine of splitLines(sub)) {
        const lnk = parseLink(subLine);
        if (lnk?.sid) sids.add(lnk.sid);
        for (const am of subLine.matchAll(/<!--\s*ad-clock:([a-z0-9-]+)\s*-->/ig)) {
          for (const sid of resolvePrefix(am[1])) sids.add(sid);
        }
      }
    }
    for (const sid of sids) explicitClaimed.add(sid);
    explicitSidsByTask.set(tk, sids);
  }
  const taskAiMap = /* @__PURE__ */ new Map();
  const sessionTasks = /* @__PURE__ */ new Map();
  for (const tk of targets) {
    const sids = new Set(explicitSidsByTask.get(tk) || []);
    const segs = unionSegs([...tk.worked || [], ...tk.state === "done" && tk.actual ? [tk.actual] : []]);
    if (segs.length && sessions.length) {
      for (const x of aiFor(segs, sessions, tk.label)) {
        if (x.related && !explicitClaimed.has(x.sid)) sids.add(x.sid);
      }
    }
    let turns = 0, tokens = 0, fallbackMin = 0;
    const matchedSegs = [];
    const agentSet = /* @__PURE__ */ new Set();
    for (const sid of sids) {
      const s = sessBySid.get(sid);
      const rec = bindings.get(sid);
      const aId = s ? aiAgent(s) : rec?.agent;
      if (aId) agentSet.add(aId);
      turns += Number(s?.turns) || Number(rec?.lastRounds) || 0;
      if (s) tokens += tokUsed(s);
      if (Array.isArray(s?.segs) && s.segs.length) matchedSegs.push(...s.segs);
      else fallbackMin += Number(s?.min) || Number(rec?.min) || 0;
      let list = sessionTasks.get(sid);
      if (!list) sessionTasks.set(sid, list = []);
      list.push(tk);
    }
    const min = matchedSegs.length ? Math.round(unionMin(matchedSegs)) : Math.round(fallbackMin);
    const aiAssisted = Boolean((tk._aiMin || 0) > 0 || (tk._aiTok || 0) > 0 || tk._hasChildAiWork || tk.auto || sids.size > 0);
    taskAiMap.set(tk, { sids, sessions: sids.size, turns, tokens, min, agents: [...agentSet], aiAssisted });
  }
  const isPlannedTask = (tk) => {
    if (!tk || tk.kind !== "task" && tk.kind !== "event") return false;
    return !isAutoTask(tk, autoSet);
  };
  const sessionAlignments = sessions.map((s) => {
    const linked = sessionTasks.get(s.sid) || [];
    let bucket = "unlinked";
    if (linked.some((tk) => tk.main || tk.mainA)) bucket = "mainline";
    else if (linked.some(isPlannedTask)) bucket = "planned";
    else if (linked.length) bucket = "unplannedTask";
    return {
      session: s,
      bucket,
      agentMin: Number(s.min) > 0 ? Number(s.min) : Math.round(unionMin(s.segs || [])),
      tokens: tokUsed(s),
      turns: Number(s.turns) || 0,
      dir: s.dir || (s.cwd ? pathBase(s.cwd) : "") || "?"
    };
  });
  return { taskAiMap, sessionAlignments };
}
function computeHourlyConcurrency(sessions = [], lo = 0, hi = 1440) {
  const clipped = [];
  for (const s of sessions || []) {
    for (const [ra, rb] of s?.segs || []) {
      const a = Math.max(lo, ra), b = Math.min(hi, rb);
      if (b > a) clipped.push([a, b]);
    }
  }
  const byHour = /* @__PURE__ */ new Map();
  if (!clipped.length) return { concurrentMin: 0, maxConcurrent: 0, byHour };
  const sweep = (events) => {
    events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    let active = 0, prev = events[0][0], conc = 0, peak = 0;
    for (const [pos, delta] of events) {
      if (pos > prev && active >= 2) conc += pos - prev;
      active += delta;
      if (active > peak) peak = active;
      prev = pos;
    }
    return { concurrentMin: Math.round(conc), maxConcurrent: peak };
  };
  const dayEvents = [];
  const hourEvents = /* @__PURE__ */ new Map();
  for (const [a, b] of clipped) {
    dayEvents.push([a, 1], [b, -1]);
    let cur = a;
    while (cur < b) {
      const hAbs = Math.floor(cur / 60);
      const nextBound = Math.min(b, (hAbs + 1) * 60);
      const h = (hAbs % 24 + 24) % 24;
      let ev = hourEvents.get(h);
      if (!ev) hourEvents.set(h, ev = []);
      ev.push([cur, 1], [nextBound, -1]);
      cur = nextBound;
    }
  }
  const dayRes = sweep(dayEvents);
  for (const [h, ev] of hourEvents) byHour.set(h, sweep(ev));
  return { ...dayRes, byHour };
}
function buildPeriodReview(daySnapshots = [], cfg = DEFAULTS, opts = {}) {
  const mode = opts.mode || "week";
  const reasons = opts.reasons || {};
  const autoKeysByDay = opts.autoKeysByDay || {};
  const rows = [];
  const taskWorkRows = [];
  const dailyBudget = [];
  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, workMin: 0, mainMin: 0, aiMin: 0, aiConcurrentMin: 0, maxConcurrent: 0, unrecordedMin: 0 }));
  const rolloverMap = /* @__PURE__ */ new Map();
  let plannedTotal = 0, plannedDone = 0, unplannedDone = 0, totalDoneTasks = 0;
  let mainDays = 0, mainDone = 0, mainTotal = 0;
  let activeDays = 0;
  let totalSegs = 0, totalSegMin = 0, taskWithSegCount = 0;
  let pomoDoneCount = 0, pomoInterruptedCount = 0;
  let eventCount = 0, freeBlockSum = 0, freeBlockCount = 0;
  let totalAiTokensFromDays = 0;
  let totalPrompts = 0, totalCalls = 0, totalCached = 0;
  let aiSessionsTotal = 0, aiSessMinTotal = 0, aiSessTokTotal = 0, aiSessTurnsTotal = 0;
  const alignBuckets = {
    mainline: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    planned: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    journaledAi: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 },
    unlinked: { sessions: 0, agentMin: 0, tokens: 0, turns: 0 }
  };
  const journaledAiDirs = /* @__PURE__ */ new Map();
  const driftDirs = /* @__PURE__ */ new Map();
  const unlinkedHighTurns = [];
  let aiConcurrentMin = 0, aiMaxConcurrent = 0, coActiveMin = 0, bgAiMin = 0;
  const highParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };
  const lowParStats = { days: 0, segs: 0, segMin: 0, pomoDone: 0, pomoInt: 0 };
  const clipSegs = (segs, lo, hi) => (segs || []).map(([a, b]) => [Math.max(lo, a), Math.min(hi, b)]).filter(([a, b]) => b > a);
  const addHourly = (segs, field, lo, hi) => {
    for (const [ra, rb] of clipSegs(segs, lo, hi)) {
      let cur = ra;
      while (cur < rb) {
        const hIdxAbs = Math.floor(cur / 60);
        const hEnd = Math.min(rb, (hIdxAbs + 1) * 60);
        const h = (hIdxAbs % 24 + 24) % 24;
        hourly[h][field] += hEnd - cur;
        cur = hEnd;
      }
    }
  };
  const resolveHumanAiAttribution = (tk, ta, totalMin, preferAiWhenUnassigned = false) => {
    let hMin = Math.round(tk._humanMin || 0);
    let aMin = Math.round(tk._aiMin || 0);
    const aTok = Math.max(tk._aiTok || 0, ta.tokens || 0);
    if (aMin === 0 && ta.min > 0) aMin = ta.min;
    if (totalMin > 0 && hMin + aMin === 0) {
      if (preferAiWhenUnassigned && tk.auto) aMin = totalMin;
      else hMin = totalMin;
    }
    return { hMin, aMin, aTok, aiAssisted: Boolean(ta.aiAssisted || aMin > 0 || aTok > 0) };
  };
  const isoWeekOf = (snap) => isoWeekFromDayStr(snap.dateStr || snap.dayKey || "", cfg.format || "YYYY_MM_DD");
  for (const snap of daySnapshots) {
    const dayKey = snap.dayKey;
    const dateStr = snap.dateStr || dayKey;
    const content = snap.content || "";
    const bounds = snap.bounds || {};
    const { start: S1, end: E1 } = resolveDayBounds({
      dayStart: cfg.dayStart ?? 8,
      dayEnd: cfg.dayEnd ?? 32,
      dayBounds: { [dayKey]: bounds }
    }, dayKey);
    const upto = snap.isToday && snap.now != null ? Math.min(Math.max(snap.now, S1), E1) : E1;
    const lines = content ? splitLines(content) : [];
    const items = content ? parseJournal(content, cfg) : [];
    const M = mainOf(cfg.showMain !== false ? content : "");
    markMain(items, M);
    for (const e of snap.calItems || []) {
      const dup = items.some((i) => i.kind === "event" && Math.abs(i.start - e.start) <= 5 && (i.label.includes(e.label) || e.label.includes(i.label)));
      if (!dup) items.push({ ...e });
    }
    const dayCfg = { ...cfg, workLog: opts.fullWorkLog || { [dayKey]: snap.workLog || {} } };
    applyWork(items, dayCfg, dayKey, snap.isToday && snap.now != null ? snap.now : E1, snap.isToday ? 0 : -1, bounds);
    const autoSet = new Set(autoKeysByDay[dayKey] || []);
    const dayAi = snap.aiDay || null;
    const dayAiTok = dayAi ? tokUsed(dayAi) : 0;
    totalAiTokensFromDays += dayAiTok;
    totalPrompts += Number(dayAi?.prompts) || 0;
    totalCalls += Number(dayAi?.calls) || 0;
    totalCached += Number(dayAi?.cached) || 0;
    const { taskAiMap, sessionAlignments } = correlateDayAgentSessions(items, lines, dayAi, snap.deckBindings, autoSet);
    for (const sa of sessionAlignments) {
      aiSessionsTotal++;
      aiSessMinTotal += sa.agentMin;
      aiSessTokTotal += sa.tokens;
      aiSessTurnsTotal += sa.turns;
      const bKey = sa.bucket === "mainline" ? "mainline" : sa.bucket === "planned" ? "planned" : sa.bucket === "unplannedTask" ? "journaledAi" : "unlinked";
      const bk = alignBuckets[bKey];
      bk.sessions++;
      bk.agentMin += sa.agentMin;
      bk.tokens += sa.tokens;
      bk.turns += sa.turns;
      if (bKey === "journaledAi" || bKey === "unlinked") {
        const dirMap = bKey === "unlinked" ? driftDirs : journaledAiDirs;
        const dRec = dirMap.get(sa.dir) || { dir: sa.dir, sessions: 0, agentMin: 0, tokens: 0 };
        dRec.sessions++;
        dRec.agentMin += sa.agentMin;
        dRec.tokens += sa.tokens;
        dirMap.set(sa.dir, dRec);
        if (sa.turns >= 10) {
          unlinkedHighTurns.push({
            sid: sa.session.sid,
            agent: sa.session.agent || "claude",
            title: sa.session.title || (sa.session.text || "").split(" / ")[0] || sa.dir,
            dir: sa.dir,
            day: dayKey,
            turns: sa.turns,
            agentMin: sa.agentMin,
            tokens: sa.tokens
          });
        }
      }
    }
    const gameSegs = (snap.gameSegs || []).map(([a, b]) => [a, b]).filter(([a, b]) => b > a);
    const pomoDone = snap.pomoDone || [];
    const pomoInt = snap.pomoInterrupted || [];
    pomoDoneCount += pomoDone.length;
    pomoInterruptedCount += pomoInt.length;
    const prevTotalSegs = totalSegs, prevTotalSegMin = totalSegMin;
    const mainSegs = [], taskSegs = [], eventSegs = [], reviewSegs = [];
    for (const tk of items) {
      const ta = taskAiMap.get(tk) || { sids: /* @__PURE__ */ new Set(), sessions: 0, turns: 0, tokens: 0, min: 0, agents: [], aiAssisted: false };
      if (tk.kind === "event") {
        eventCount++;
        const eSegs = [[tk.start, tk.end]].filter(([a, b]) => b > a);
        eventSegs.push(...eSegs);
        const actual = resolveTaskActualMinutes(tk);
        if ((tk.clock || tk._hasChildAiWork) && actual >= 1) {
          const est = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
          const cats2 = extractCats(lines[tk.line] || "");
          const { hMin: hMin2, aMin: aMin2, aTok: aTok2, aiAssisted: aiAssisted2 } = resolveHumanAiAttribution(tk, ta, actual, false);
          const rk2 = `${dayKey}|${tk.label}`;
          const row = {
            day: dayKey,
            dateStr,
            path: snap.path || "",
            line: tk.line ?? 0,
            label: tk.label,
            key: workKey(tk.label),
            kind: "event",
            est,
            actual,
            humanMin: hMin2,
            aiMin: aMin2,
            aiTok: aTok2,
            aiAssisted: aiAssisted2,
            aiSessions: ta.sessions,
            aiTurns: ta.turns,
            aiAgents: ta.agents,
            variance: actual - est,
            ratio: actual / est,
            cats: cats2,
            reasonKey: rk2,
            reason: reasons[rk2] || "",
            weekLabel: isoWeekOf(snap)
          };
          rows.push(row);
          taskWorkRows.push(row);
        }
        continue;
      }
      if (tk.kind !== "task") continue;
      if (tk.substep) continue;
      if (isReviewItem(tk) && tk.state === "done") {
        const rSegs = tk.actual ? [tk.actual] : tk.worked || [];
        reviewSegs.push(...rSegs);
        continue;
      }
      if (tk.game && tk.state === "done" && !(tk.est > 0)) {
        const gSegs = tk.actual ? [tk.actual] : tk.worked || [];
        gameSegs.push(...gSegs);
        continue;
      }
      const isAuto = isAutoTask(tk, autoSet);
      if (!tk.container && !isReviewItem(tk)) {
        const isPlanned = !isAuto && (tk.explicitDur || tk.est > 0 || tk.main || tk.mainA || tk.prio);
        if (tk.state === "done") {
          totalDoneTasks++;
          if (isPlanned) {
            plannedTotal++;
            plannedDone++;
          } else unplannedDone++;
        } else if (isPlanned) {
          plannedTotal++;
        }
        if (!isAuto && tk.label) {
          const carried = isCarriedOverLabel(tk.label);
          const baseKey = workKey(cleanLabel(tk.label));
          if (baseKey) {
            let entry = rolloverMap.get(baseKey);
            if (!entry) {
              entry = { key: baseKey, label: baseKey, days: /* @__PURE__ */ new Set(), explicitCarries: 0, done: false, latestDay: dayKey, latestDateStr: dateStr, path: snap.path || "", line: tk.line ?? 0 };
              rolloverMap.set(baseKey, entry);
            }
            entry.days.add(dayKey);
            if (carried) entry.explicitCarries++;
            if (dayKey >= entry.latestDay) {
              entry.latestDay = dayKey;
              entry.latestDateStr = dateStr;
              entry.done = tk.state === "done";
              entry.path = snap.path || entry.path;
              entry.line = tk.line ?? entry.line;
            }
          }
        }
      }
      const workSegs = unionSegs(resolveTaskWorkSegments(tk));
      if (workSegs.length) {
        totalSegs += workSegs.length;
        totalSegMin += unionMin(workSegs);
        taskWithSegCount++;
      }
      if (!tk.auto && workSegs.length) {
        if (tk.main || tk.mainA) mainSegs.push(...workSegs);
        else taskSegs.push(...workSegs);
      }
      const spentAny = resolveTaskActualMinutes(tk);
      const cats = extractCats(lines[tk.line] || "");
      const { hMin, aMin, aTok, aiAssisted } = resolveHumanAiAttribution(tk, ta, spentAny, true);
      const rk = `${dayKey}|${tk.label}`;
      if (!isAuto && isCountedDoneTask(tk) && tk.est > 0 && hasRecordedTaskWork(tk) && spentAny >= 1) {
        const row = {
          day: dayKey,
          dateStr,
          path: snap.path || "",
          line: tk.line ?? 0,
          label: tk.label,
          key: workKey(tk.label),
          kind: "task",
          est: tk.est,
          actual: spentAny,
          humanMin: hMin,
          aiMin: aMin,
          aiTok: aTok,
          aiAssisted,
          aiSessions: ta.sessions,
          aiTurns: ta.turns,
          aiAgents: ta.agents,
          variance: spentAny - tk.est,
          ratio: spentAny / tk.est,
          cats,
          reasonKey: rk,
          reason: reasons[rk] || "",
          weekLabel: isoWeekOf(snap)
        };
        rows.push(row);
        taskWorkRows.push(row);
      } else if (spentAny >= 1 || ta.sessions > 0) {
        taskWorkRows.push({
          day: dayKey,
          dateStr,
          path: snap.path || "",
          line: tk.line ?? 0,
          label: tk.label,
          key: workKey(tk.label),
          kind: "task",
          est: isAuto ? null : tk.est || null,
          actual: spentAny,
          humanMin: hMin,
          aiMin: aMin,
          aiTok: aTok,
          aiAssisted,
          aiSessions: ta.sessions,
          aiTurns: ta.turns,
          aiAgents: ta.agents,
          variance: null,
          ratio: null,
          cats,
          reasonKey: rk,
          reason: reasons[rk] || "",
          weekLabel: isoWeekOf(snap)
        });
      }
    }
    const mLog = snap.mainLog;
    if (M.total > 0) {
      mainDays++;
      mainTotal += M.total;
      mainDone += M.done;
    } else if (mLog && mLog.total > 0) {
      mainDays++;
      mainTotal += mLog.total;
      mainDone += mLog.done || 0;
    }
    const evFree = E1 > S1 ? subtract([[S1, E1]], unionSegs(eventSegs)) : [];
    for (const [fa, fb] of evFree) {
      if (fb - fa >= 5) {
        freeBlockSum += fb - fa;
        freeBlockCount++;
      }
    }
    const dayMainSegs = clipSegs(unionSegs(mainSegs), S1, upto);
    const dayTaskSegs = clipSegs(subtract(unionSegs(taskSegs), dayMainSegs), S1, upto);
    const dayEventSegs = clipSegs(subtract(unionSegs(eventSegs), unionSegs([...dayMainSegs, ...dayTaskSegs])), S1, upto);
    const dayRevSegs = clipSegs(unionSegs(reviewSegs), S1, upto);
    const dayAiSegs = clipSegs(unionSegs(dayAi?.segs || []), S1, upto);
    const dayGameSegs = clipSegs(unionSegs(gameSegs), S1, upto);
    const allRecorded = unionSegs([...dayMainSegs, ...dayTaskSegs, ...dayEventSegs, ...dayRevSegs, ...dayAiSegs, ...dayGameSegs]);
    const gapSegs = upto > S1 ? pastGaps(S1, E1, upto, allRecorded) : [];
    const humanFocusSegs = unionSegs([...dayMainSegs, ...dayTaskSegs]);
    const coActiveSegs = subtract(dayAiSegs, subtract(dayAiSegs, humanFocusSegs));
    coActiveMin += Math.round(unionMin(coActiveSegs));
    bgAiMin += Math.round(unionMin(subtract(dayAiSegs, humanFocusSegs)));
    const dayConc = computeHourlyConcurrency(dayAi?.list || [], S1, upto);
    aiConcurrentMin += dayConc.concurrentMin;
    if (dayConc.maxConcurrent > aiMaxConcurrent) aiMaxConcurrent = dayConc.maxConcurrent;
    for (const [h, hc] of dayConc.byHour) {
      hourly[h].aiConcurrentMin += hc.concurrentMin;
      if (hc.maxConcurrent > hourly[h].maxConcurrent) hourly[h].maxConcurrent = hc.maxConcurrent;
    }
    const daySegsCount = totalSegs - prevTotalSegs;
    const daySegsMin = totalSegMin - prevTotalSegMin;
    if (dayConc.concurrentMin >= 15) {
      highParStats.days++;
      highParStats.segs += daySegsCount;
      highParStats.segMin += daySegsMin;
      highParStats.pomoDone += pomoDone.length;
      highParStats.pomoInt += pomoInt.length;
    } else if ((dayAi?.wall || 0) > 0 || daySegsCount > 0) {
      lowParStats.days++;
      lowParStats.segs += daySegsCount;
      lowParStats.segMin += daySegsMin;
      lowParStats.pomoDone += pomoDone.length;
      lowParStats.pomoInt += pomoInt.length;
    }
    const dMain = Math.round(unionMin(dayMainSegs));
    const dTasks = Math.round(unionMin(dayTaskSegs));
    const dEvents = Math.round(unionMin(dayEventSegs));
    const dAiWall = Math.round(dayAi?.wall ?? unionMin(dayAiSegs));
    const dAiAgent = Math.round(dayAi?.agent ?? dAiWall);
    const dRev = Math.round(unionMin(dayRevSegs));
    const dGames = Math.round(unionMin(dayGameSegs));
    const dUnrec = Math.round(unionMin(gapSegs));
    const dRecorded = dMain + dTasks + dEvents + dAiWall + dRev + dGames;
    if (dRecorded > 0 || items.length > 0) activeDays++;
    dailyBudget.push({ dayKey, dateStr, mainline: dMain, tasks: dTasks, events: dEvents, aiWall: dAiWall, aiAgent: dAiAgent, reviewCards: dRev, games: dGames, unrecorded: dUnrec });
    addHourly(dayMainSegs, "mainMin", S1, upto);
    addHourly(humanFocusSegs, "workMin", S1, upto);
    addHourly(dayAiSegs, "aiMin", S1, upto);
    addHourly(gapSegs, "unrecordedMin", S1, upto);
  }
  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.ratio).sort((a, b) => a - b);
  const byCatMap = /* @__PURE__ */ new Map();
  for (const r of rows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c) || { n: 0, e: 0, a: 0, humanMin: 0, aiMin: 0, aiTok: 0 };
      v.n++;
      v.e += r.est;
      v.a += r.actual;
      byCatMap.set(c, v);
    }
  }
  for (const r of taskWorkRows) {
    for (const c of r.cats) {
      const v = byCatMap.get(c);
      if (!v) continue;
      v.humanMin += r.humanMin || 0;
      v.aiMin += r.aiMin || 0;
      v.aiTok += r.aiTok || 0;
    }
  }
  const catMap = {};
  const byCat = [...byCatMap].map(([cat, v]) => {
    const ratio = v.e > 0 ? v.a / v.e : 1;
    const rec = { cat, n: v.n, e: v.e, a: v.a, ratio, humanMin: v.humanMin, aiMin: v.aiMin, aiTok: v.aiTok };
    catMap[cat] = rec;
    return rec;
  }).sort((x, y) => y.n - x.n || Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio)));
  const overRows = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => y.actual - y.est - (x.actual - x.est));
  const underRows = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => x.actual - x.est - (y.actual - y.est));
  const timeBudget = {
    mainline: dailyBudget.reduce((n, d) => n + d.mainline, 0),
    tasks: dailyBudget.reduce((n, d) => n + d.tasks, 0),
    events: dailyBudget.reduce((n, d) => n + d.events, 0),
    aiWall: dailyBudget.reduce((n, d) => n + d.aiWall, 0),
    aiAgent: dailyBudget.reduce((n, d) => n + d.aiAgent, 0),
    reviewCards: dailyBudget.reduce((n, d) => n + d.reviewCards, 0),
    games: dailyBudget.reduce((n, d) => n + d.games, 0),
    unrecorded: dailyBudget.reduce((n, d) => n + d.unrecorded, 0),
    daily: dailyBudget
  };
  timeBudget.recordedTotal = timeBudget.mainline + timeBudget.tasks + timeBudget.events + timeBudget.aiWall + timeBudget.reviewCards + timeBudget.games;
  timeBudget.spanTotal = timeBudget.recordedTotal + timeBudget.unrecorded;
  const rollovers = [...rolloverMap.values()].map((x) => ({
    key: x.key,
    label: x.label,
    daysSeen: x.days.size,
    carryCount: Math.max(x.days.size - 1, x.explicitCarries),
    done: x.done,
    latestDay: x.latestDay,
    latestDateStr: x.latestDateStr,
    path: x.path,
    line: x.line
  })).filter((x) => x.carryCount >= 1).sort((a, b) => Number(a.done) - Number(b.done) || b.carryCount - a.carryCount || b.daysSeen - a.daysSeen);
  const taskHumanMin = taskWorkRows.reduce((n, r) => n + (r.humanMin || 0), 0);
  const taskAiMin = taskWorkRows.reduce((n, r) => n + (r.aiMin || 0), 0);
  const taskAiTok = taskWorkRows.reduce((n, r) => n + (r.aiTok || 0), 0);
  const reasonCounts = /* @__PURE__ */ new Map();
  for (const r of rows) {
    const label = resolveReviewReasonLabel(r.reason, cfg);
    if (!r.reason || !label) continue;
    const prev = reasonCounts.get(r.reason) || { id: r.reason, label, count: 0, totalVariance: 0 };
    prev.count++;
    prev.totalVariance += r.variance;
    reasonCounts.set(r.reason, prev);
  }
  const weekMap = /* @__PURE__ */ new Map();
  const trendSource = Array.isArray(opts.weeklyRows) ? opts.weeklyRows : rows;
  for (const r of trendSource) {
    const wk = r.weekLabel || "—";
    const cur = weekMap.get(wk) || { weekLabel: wk, n: 0, sumE: 0, sumA: 0 };
    cur.n++;
    cur.sumE += r.est;
    cur.sumA += r.actual;
    weekMap.set(wk, cur);
  }
  const weeklyTrend = [...weekMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(-8).map(([, v]) => ({ ...v, ratio: v.sumE > 0 ? v.sumA / v.sumE : 1 }));
  const peakHours = [...hourly].filter((h) => h.workMin > 0).sort((a, b) => b.workMin - a.workMin).slice(0, 3);
  const gapHours = [...hourly].filter((h) => h.unrecordedMin > 0).sort((a, b) => b.unrecordedMin - a.unrecordedMin).slice(0, 3);
  const pomoTotal = pomoDoneCount + pomoInterruptedCount;
  const alignedMin = alignBuckets.mainline.agentMin + alignBuckets.planned.agentMin;
  const journaledMin = alignedMin + alignBuckets.journaledAi.agentMin;
  const adHocBucket = {
    sessions: alignBuckets.journaledAi.sessions + alignBuckets.unlinked.sessions,
    agentMin: alignBuckets.journaledAi.agentMin + alignBuckets.unlinked.agentMin,
    tokens: alignBuckets.journaledAi.tokens + alignBuckets.unlinked.tokens,
    turns: alignBuckets.journaledAi.turns + alignBuckets.unlinked.turns
  };
  const driftSource = driftDirs.size ? driftDirs : journaledAiDirs;
  const alignmentDenom = aiSessMinTotal || 1;
  const summarizeCohort = (list) => {
    const eSum = list.reduce((n, r) => n + r.est, 0);
    const aSum = list.reduce((n, r) => n + r.actual, 0);
    const cRatios = list.map((r) => r.ratio).sort((a, b) => a - b);
    const overC = list.filter((r) => r.actual > r.est * 1.2).length;
    const underC = list.filter((r) => r.actual < r.est * 0.8).length;
    return {
      n: list.length,
      sumE: eSum,
      sumA: aSum,
      ratio: eSum > 0 ? aSum / eSum : 1,
      median: cRatios.length ? cRatios[Math.floor(cRatios.length / 2)] : 1,
      over: overC,
      under: underC,
      close: list.length - overC - underC,
      avgActual: list.length ? Math.round(aSum / list.length) : 0,
      avgTurns: list.length ? list.reduce((n, r) => n + (r.aiTurns || 0), 0) / list.length : 0,
      totalTokens: list.reduce((n, r) => n + (r.aiTok || 0), 0)
    };
  };
  const rolloverByKey = new Map(rollovers.map((r) => [r.key, r]));
  const frictionByKey = /* @__PURE__ */ new Map();
  for (const r of taskWorkRows) {
    if (!r.aiAssisted) continue;
    const normK = workKey(cleanLabel(r.label));
    const ro = rolloverByKey.get(normK);
    const carryCount = ro ? ro.carryCount : 0;
    const turns = r.aiTurns || 0;
    const sessionsN = r.aiSessions || 0;
    const overEst = Boolean(r.est && r.est > 0 && r.ratio >= 1.5 && turns >= 5);
    const stalledAi = Boolean(ro && !ro.done && carryCount >= 2 && sessionsN >= 1);
    if (!(turns >= 8 || sessionsN >= 2 || overEst || stalledAi)) continue;
    const fk = `${r.day}|${r.label}`;
    const score = turns + Math.max(0, sessionsN - 1) * 6 + (r.ratio && r.ratio > 1.2 ? Math.round((r.ratio - 1) * 10) : 0) + carryCount * 4;
    const prev = frictionByKey.get(fk);
    if (!prev || score > prev.score) {
      frictionByKey.set(fk, {
        day: r.day,
        path: r.path,
        line: r.line,
        label: r.label,
        est: r.est,
        actual: r.actual,
        ratio: r.ratio,
        aiSessions: sessionsN,
        aiTurns: turns,
        aiTok: r.aiTok || 0,
        carryCount,
        stalled: Boolean(ro && !ro.done),
        score
      });
    }
  }
  const parBucket = (b) => {
    const pt = b.pomoDone + b.pomoInt;
    return { days: b.days, avgSegMin: b.segs > 0 ? Math.round(b.segMin / b.segs) : 0, pomoDone: b.pomoDone, pomoInterrupted: b.pomoInt, pomoInterruptRate: pt > 0 ? b.pomoInt / pt : 0 };
  };
  const trackedAiRows = taskWorkRows.filter((r) => r.aiAssisted && (r.actual || 0) >= 1);
  const trackedHumRows = taskWorkRows.filter((r) => !r.aiAssisted && (r.actual || 0) >= 1);
  const agentInsights = {
    hasData: Boolean(aiSessionsTotal > 0 || timeBudget.aiWall > 0 || taskWorkRows.some((r) => r.aiAssisted)),
    hasDeck: Boolean(opts.hasDeck),
    alignment: {
      totalSessions: aiSessionsTotal,
      totalAgentMin: aiSessMinTotal,
      totalTokens: aiSessTokTotal,
      totalTurns: aiSessTurnsTotal,
      totalPrompts,
      totalCalls,
      totalCached,
      mainline: alignBuckets.mainline,
      planned: alignBuckets.planned,
      journaledAi: alignBuckets.journaledAi,
      unlinked: alignBuckets.unlinked,
      adHoc: adHocBucket,
      alignedMin,
      journaledMin,
      alignedRate: aiSessMinTotal > 0 ? alignedMin / alignmentDenom : 0,
      mainlineRate: aiSessMinTotal > 0 ? alignBuckets.mainline.agentMin / alignmentDenom : 0,
      journaledRate: aiSessMinTotal > 0 ? journaledMin / alignmentDenom : 0,
      unlinkedRate: aiSessMinTotal > 0 ? alignBuckets.unlinked.agentMin / alignmentDenom : 0,
      driftRate: aiSessMinTotal > 0 ? adHocBucket.agentMin / alignmentDenom : 0,
      topDriftDirs: [...driftSource.values()].sort((a, b) => b.agentMin - a.agentMin || b.tokens - a.tokens).slice(0, 3)
    },
    assistCompare: {
      aiAssisted: summarizeCohort(rows.filter((r) => r.aiAssisted)),
      humanOnly: summarizeCohort(rows.filter((r) => !r.aiAssisted)),
      aiTrackedCount: trackedAiRows.length,
      aiTrackedAvgMin: trackedAiRows.length ? Math.round(trackedAiRows.reduce((n, r) => n + r.actual, 0) / trackedAiRows.length) : 0,
      humanTrackedCount: trackedHumRows.length,
      humanTrackedAvgMin: trackedHumRows.length ? Math.round(trackedHumRows.reduce((n, r) => n + r.actual, 0) / trackedHumRows.length) : 0
    },
    friction: {
      tasks: [...frictionByKey.values()].sort((a, b) => b.score - a.score || b.aiTurns - a.aiTurns).slice(0, 5),
      highTurnUnlinked: unlinkedHighTurns.sort((a, b) => b.turns - a.turns || b.agentMin - a.agentMin).slice(0, 3)
    },
    concurrency: {
      concurrentMin: aiConcurrentMin,
      maxConcurrent: aiMaxConcurrent,
      concurrentShare: timeBudget.aiWall > 0 ? Math.min(1, aiConcurrentMin / timeBudget.aiWall) : 0,
      coActiveMin,
      bgAiMin,
      highParallelDays: parBucket(highParStats),
      lowParallelDays: parBucket(lowParStats)
    }
  };
  return {
    mode,
    label: opts.label || "",
    daysCount: daySnapshots.length,
    activeDays,
    estimate: {
      n: rows.length,
      sumE,
      sumA,
      ratio: sumE > 0 ? sumA / sumE : 1,
      median: ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1,
      over: overRows.length,
      under: underRows.length,
      close: rows.length - overRows.length - underRows.length,
      rows,
      byCat,
      catMap,
      worstOver: overRows.slice(0, 5),
      worstUnder: underRows.slice(0, 5)
    },
    timeBudget,
    fulfillment: {
      plannedTotal,
      plannedDone,
      plannedRate: plannedTotal > 0 ? plannedDone / plannedTotal : 0,
      unplannedDone,
      unplannedShare: totalDoneTasks > 0 ? unplannedDone / totalDoneTasks : 0,
      mainDays,
      mainDone,
      mainTotal,
      mainRate: mainTotal > 0 ? mainDone / mainTotal : 0,
      rollovers,
      avgRollover: rollovers.length ? rollovers.reduce((n, r) => n + r.carryCount, 0) / rollovers.length : 0,
      stalledCount: rollovers.filter((r) => !r.done && r.daysSeen >= 3).length
    },
    humanAi: {
      humanMin: taskHumanMin,
      aiTaskMin: taskAiMin,
      wallTaskMin: taskWorkRows.reduce((n, r) => n + (r.actual || 0), 0),
      aiWallTotal: timeBudget.aiWall,
      aiAgentTotal: timeBudget.aiAgent,
      leverageRatio: timeBudget.aiWall > 0 ? timeBudget.aiAgent / timeBudget.aiWall : 0,
      aiTokensTotal: Math.max(totalAiTokensFromDays, taskAiTok),
      byCat: byCat.filter((c) => c.humanMin > 0 || c.aiMin > 0 || c.aiTok > 0)
    },
    agentInsights,
    rhythm: {
      hourly,
      peakHours,
      gapHours,
      fragmentation: {
        totalSegs,
        avgSegMin: totalSegs > 0 ? Math.round(totalSegMin / totalSegs) : 0,
        avgSegsPerTask: taskWithSegCount > 0 ? totalSegs / taskWithSegCount : 0,
        pomoDoneCount,
        pomoInterruptedCount,
        pomoInterruptRate: pomoTotal > 0 ? pomoInterruptedCount / pomoTotal : 0,
        eventCount,
        avgEventsPerDay: daySnapshots.length > 0 ? eventCount / daySnapshots.length : 0,
        avgFreeBlockMin: freeBlockCount > 0 ? Math.round(freeBlockSum / freeBlockCount) : 0
      }
    },
    reasons: {
      totalTagged: [...reasonCounts.values()].reduce((n, x) => n + x.count, 0),
      items: [...reasonCounts.values()].sort((a, b) => b.count - a.count)
    },
    weeklyTrend
  };
}
function formatReviewMarkdown(review, cfg = DEFAULTS) {
  if (!review) return "";
  const e = review.estimate || {}, tb = review.timeBudget || {}, f = review.fulfillment || {}, ha = review.humanAi || {}, fr = review.rhythm?.fragmentation || {}, ai = review.agentInsights || {};
  const modeTitle = review.mode === "day" ? t("review.daily_review") : review.mode === "month" ? t("review.monthly_review") : t("review.weekly_review");
  const lines = [];
  lines.push(`## 📏 ${modeTitle} · ${review.label || ""}`.trim());
  lines.push("");
  lines.push(`- **${t("review.time_budget")}**：${t("config.mainline")} ${dur(tb.mainline || 0)} · ${t("review.tasks")} ${dur(tb.tasks || 0)} · ${t("review.events")} ${dur(tb.events || 0)} · ${t("review.agents")} ${dur(tb.aiWall || 0)}${tb.reviewCards ? ` · ${t("review.review")} ${dur(tb.reviewCards)}` : ""}${tb.games ? ` · ${t("review.gaming")} ${dur(tb.games)}` : ""} · ${t("review.unrecorded")} ${dur(tb.unrecorded || 0)}`);
  lines.push(`- **${t("review.estimate_accuracy")}**：${e.n || 0} ${t("review.compared")}（${t("review.est")} ${dur(e.sumE || 0)} → ${t("review.actual")} ${dur(e.sumA || 0)}，×${(e.ratio || 1).toFixed(2)}，±20% ${t("review.within")} ${e.close || 0} ${t("review.msg")}）`);
  lines.push(`- **${t("review.fulfillment")}**：${t("config.mainline")} ${f.mainDone || 0}/${f.mainTotal || 0}（${Math.round((f.mainRate || 0) * 100)}%） · ${t("review.planned")} ${f.plannedDone || 0}/${f.plannedTotal || 0}（${Math.round((f.plannedRate || 0) * 100)}%） · ${t("review.unplanned_done")} ${f.unplannedDone || 0} · ${t("review.stalled_3d")} ${f.stalledCount || 0} ${t("review.msg")}`);
  lines.push(`- **${t("review.human_vs_ai")}**：${t("review.human")} ${dur(ha.humanMin || 0)} · ${t("review.task_ai")} ${dur(ha.aiTaskMin || 0)} · ${t("review.global_wall_agent")} ${dur(ha.aiWallTotal || 0)} / ${dur(ha.aiAgentTotal || 0)}（×${(ha.leverageRatio || 0).toFixed(1)} ${t("review.parallel")} · ${fmtTok(ha.aiTokensTotal || 0)} tok）`);
  lines.push(`- **${t("review.rhythm_fragmentation")}**：${t("review.avg_block")} ${dur(fr.avgSegMin || 0)} · ${t("review.pomodoro_done_int")} ${fr.pomoDoneCount || 0}/${fr.pomoInterruptedCount || 0} · ${t("review.events_day")} ${(fr.avgEventsPerDay || 0).toFixed(1)} · ${t("review.avg_free_block")} ${dur(fr.avgFreeBlockMin || 0)}`);
  if (ai.hasData) {
    const al = ai.alignment || {}, ac = ai.assistCompare || {}, fx = ai.friction || {}, conc = ai.concurrency || {};
    if (al.totalSessions > 0) {
      const driftStr = al.topDriftDirs?.length ? t("review.drift_tpl", { v0: al.topDriftDirs.map((d) => `${d.dir} ${dur(d.agentMin)}`).join(" / ") }) : "";
      const jAiPct = Math.round(al.totalAgentMin > 0 ? (al.journaledAi?.agentMin || 0) / al.totalAgentMin * 100 : 0);
      const uPct = Math.round((al.unlinkedRate ?? al.driftRate ?? 0) * 100);
      lines.push(`- **${t("review.plan_alignment")}**：${t("review.in_journal")} ${Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100)}%（${t("review.main")} ${Math.round((al.mainlineRate || 0) * 100)}% · ${t("review.planned_1")} ${Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100)}% · ${t("review.ai_logged")} ${jAiPct}%）· ${t("review.unlinked")} ${uPct}%${driftStr}`);
    }
    if ((ac.aiAssisted?.n || 0) > 0 || (ac.humanOnly?.n || 0) > 0) {
      const parts = [];
      if (ac.aiAssisted?.n) parts.push(t("review.ai_assisted_tpl", { v0: ac.aiAssisted.n, v1: ac.aiAssisted.ratio.toFixed(2) }));
      if (ac.humanOnly?.n) parts.push(t("review.human_only_tpl", { v0: ac.humanOnly.n, v1: ac.humanOnly.ratio.toFixed(2) }));
      lines.push(`- **${t("review.ai_vs_human_estimates")}**：${parts.join(" · ")}`);
    }
    if (fx.tasks?.length) {
      lines.push(`- **${t("review.high_friction_rework")}**：` + fx.tasks.slice(0, 3).map((x) => `${x.label}（${[x.aiTurns ? t("review.t_tpl", { v0: x.aiTurns }) : "", x.aiSessions ? t("review.s_tpl", { v0: x.aiSessions }) : "", x.est ? `${dur(x.est)}→${dur(x.actual)}` : dur(x.actual)].filter(Boolean).join(" · ")}）`).join("；"));
    }
    if ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0) {
      const parCmp = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0 ? t("review.high_parallel_block_vs_low_tpl", { v0: dur(conc.highParallelDays.avgSegMin), v1: dur(conc.lowParallelDays.avgSegMin) }) : "";
      lines.push(`- **${t("review.concurrency_rhythm")}**：${t("review.co_active")} ${dur(conc.coActiveMin || 0)} · ${t("review.background_ai")} ${dur(conc.bgAiMin || 0)} · ${t("review.concurrent_2")} ${dur(conc.concurrentMin || 0)}（${t("review.peak")} ${conc.maxConcurrent || 0}）${parCmp}`);
    }
  }
  if (e.worstOver?.length) {
    lines.push(`- **${t("review.most_underestimated")}**：` + e.worstOver.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}${w.reason ? ` · ${resolveReviewReasonLabel(w.reason, cfg)}` : ""}）`).join("；"));
  }
  if (e.worstUnder?.length) {
    lines.push(`- **${t("review.most_overestimated")}**：` + e.worstUnder.slice(0, 3).map((w) => `${w.label}（${dur(w.est)}→${dur(w.actual)}）`).join("；"));
  }
  if (f.rollovers?.length) {
    lines.push(`- **${t("review.rollovers")}**：` + f.rollovers.slice(0, 4).map((r) => `${r.label}（${t("review.d_tpl", { v0: r.daysSeen })}${r.done ? " ✓" : ""}）`).join("；"));
  }
  if (review.reasons?.items?.length) {
    lines.push(`- **${t("review.deviation_reasons")}**：` + review.reasons.items.map((it) => `${it.label} ${it.count} ${t("review.x")}`).join(" · "));
  }
  lines.push("");
  lines.push(`### ${t("review.notes_reflection")}`);
  lines.push(`- ${t("review.what_worked_well")} `);
  lines.push(`- ${t("review.one_adjustment_for_next_period")} `);
  return lines.join("\n");
}
function extractEstimateRows(items = [], lines = [], { dayKey = "", path = "", auto = null } = {}) {
  const fileRows = [];
  for (const tk of items) {
    if (tk.kind === "event") {
      if (!tk.clock && !tk._hasChildAiWork) continue;
      const est = Math.max(1, Math.round((tk.end || 0) - (tk.start || 0)));
      const actual2 = resolveTaskActualMinutes(tk);
      if (actual2 < 1) continue;
      fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est, actual: actual2, cats: extractCats(lines[tk.line] || "") });
      continue;
    }
    if (!isCountedDoneTask(tk) || !(tk.est > 0) || isAutoTask(tk, auto)) continue;
    if (!hasRecordedTaskWork(tk)) continue;
    const actual = resolveTaskActualMinutes(tk);
    if (actual < 1) continue;
    fileRows.push({ day: dayKey, path, line: tk.line, label: tk.label, est: tk.est, actual, cats: extractCats(lines[tk.line] || "") });
  }
  return fileRows;
}
function summarizeEstimateRows(rows = [], days = 0) {
  if (!rows.length) return { n: 0, days, catMap: {}, worstUnder: [], worst: [], cats: [] };
  const sumE = rows.reduce((n, r) => n + r.est, 0);
  const sumA = rows.reduce((n, r) => n + r.actual, 0);
  const ratios = rows.map((r) => r.actual / r.est).sort((a, b) => a - b);
  const byCat = /* @__PURE__ */ new Map();
  for (const r of rows) {
    for (const c of r.cats || []) {
      const v = byCat.get(c) || { n: 0, e: 0, a: 0 };
      v.n++;
      v.e += r.est;
      v.a += r.actual;
      byCat.set(c, v);
    }
  }
  const catMap = {};
  for (const [cat, v] of byCat) if (v.e > 0) catMap[cat] = { cat, ...v, ratio: v.a / v.e };
  const cats = [...byCat].filter(([, v]) => v.n >= 2).map(([cat, v]) => ({ cat, ...v, ratio: v.a / v.e })).sort((x, y) => Math.abs(Math.log(y.ratio)) - Math.abs(Math.log(x.ratio))).slice(0, 5);
  const worst = rows.filter((r) => r.actual > r.est * 1.2).sort((x, y) => y.actual - y.est - (x.actual - x.est)).slice(0, 3);
  const worstUnder = rows.filter((r) => r.actual < r.est * 0.8).sort((x, y) => x.actual - x.est - (y.actual - y.est)).slice(0, 3);
  return {
    n: rows.length,
    days,
    sumE,
    sumA,
    ratio: sumA / sumE,
    median: ratios[Math.floor(ratios.length / 2)],
    over: rows.filter((r) => r.actual > r.est * 1.2).length,
    under: rows.filter((r) => r.actual < r.est * 0.8).length,
    cats,
    catMap,
    worst,
    worstUnder
  };
}
function formatReviewAiPrompt(review, cfg = DEFAULTS) {
  const md = formatReviewMarkdown(review, cfg);
  const header = String(cfg?.reviewAiPrompt || "").trim() || defaultReviewAiPrompt();
  return `${header}

${md}`;
}

// src/ui/review/review-view.js
var SpiralReviewView = class extends OB12.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    const dm = plugin?.settings?.reviewDefaultMode;
    this.mode = dm === "day" || dm === "week" || dm === "month" ? dm : "week";
    this.offset = 0;
  }
  getViewType() {
    return REVIEW_VIEW_TYPE;
  }
  getDisplayText() {
    return t("reviewView.nautilus_review");
  }
  getIcon() {
    return "bar-chart-2";
  }
  async onOpen() {
    await this.render();
  }
  async onClose() {
    this.contentEl.empty();
  }
  async _ensureTodayNote() {
    if (typeof this.plugin.ensureTodayFile === "function") {
      return this.plugin.ensureTodayFile({ manualTrigger: true, missingNoticeKey: "reviewView.today_s_daily_note_does" });
    }
    const d = this.plugin.today();
    const path = this.plugin.journalPath(d);
    const file = this.app.vault.getAbstractFileByPath(path);
    return isVaultFile(file) ? file : null;
  }
  async _writeToTodayJournal(data) {
    const file = await this._ensureTodayNote();
    if (!isVaultFile(file)) return;
    const md = formatReviewMarkdown(data, this.plugin.settings);
    let targetLine = 0;
    await this.plugin.editFile(file, (lines) => {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (lines.length) lines.push("");
      targetLine = lines.length;
      lines.push(...splitLines(md));
      return 1;
    });
    await this.plugin.openLine(file, targetLine);
    new OB12.Notice(t("reviewView.appended_review_card_to_today"));
  }
  async _delegateToAgent(data) {
    const promptText = formatReviewAiPrompt(data, this.plugin.settings);
    const deck = this.plugin.agentDeck();
    if (!deck || typeof deck.delegateDrop !== "function") {
      try {
        if (!await this.plugin.host.writeClipboard(promptText)) throw new Error("clipboard unavailable");
        new OB12.Notice(t("reviewView.agent_deck_delegation_unavailable_copied"));
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
      return;
    }
    const file = await this._ensureTodayNote();
    if (!isVaultFile(file)) return;
    const titleLine = `- TODO 📋 ${t("reviewView.spiral_review_checkup_tpl", { v0: data.label })}`;
    let taskLine = 0;
    await this.plugin.editFile(file, (lines) => {
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      if (lines.length) lines.push("");
      taskLine = lines.length;
      lines.push(titleLine);
      for (const pl of splitLines(promptText)) {
        lines.push(pl.trim() ? `	- ${pl.trim()}` : "	");
      }
      return 1;
    });
    await this.plugin.openLine(file, taskLine);
    await deck.delegateDrop(deck.defaultTarget(), { path: file.path, line: taskLine, lineText: titleLine }, null, { newSession: true });
  }
  async render({ keepScroll = false } = {}) {
    const seq = this._renderSeq = (this._renderSeq || 0) + 1;
    const root = this.contentEl;
    const prevScroll = keepScroll ? root.scrollTop : 0;
    const data = await this.plugin.computePeriodReview(this.mode, this.offset);
    if (seq !== this._renderSeq) return;
    const cfg = this.plugin.settings;
    root.empty();
    root.addClass("naut-rev-root");
    const head = root.createDiv({ cls: "naut-rev-head" });
    head.createDiv({ cls: "naut-rev-title", text: t("reviewView.nautilus_review_1") });
    const seg = head.createDiv({ cls: "naut-rev-seg" });
    for (const [m, name] of [["day", t("reviewView.day")], ["week", t("reviewView.week")], ["month", t("reviewView.month")]]) {
      const b = seg.createEl("button", { cls: this.mode === m ? "is-on" : "", text: name });
      b.onclick = () => {
        this.mode = m;
        this.offset = 0;
        this.render();
      };
    }
    const nav = head.createDiv({ cls: "naut-rev-nav" });
    const prevBtn = nav.createEl("button", { text: "‹" });
    const curBtn = nav.createEl("button", {
      text: this.mode === "day" ? t("modals.today") : this.mode === "month" ? t("reviewView.this_mo") : t("reviewView.this_wk")
    });
    const nextBtn = nav.createEl("button", { text: "›" });
    curBtn.disabled = this.offset === 0;
    nextBtn.disabled = this.offset >= 0;
    prevBtn.onclick = () => {
      this.offset -= 1;
      this.render();
    };
    curBtn.onclick = () => {
      this.offset = 0;
      this.render();
    };
    nextBtn.onclick = () => {
      if (this.offset < 0) {
        this.offset += 1;
        this.render();
      }
    };
    head.createDiv({ cls: "naut-rev-range", text: data.label });
    const actions = head.createDiv({ cls: "naut-rev-actions" });
    const deck = this.plugin.agentDeck();
    const refreshBtn = actions.createEl("button", { text: t("reviewView.refresh") });
    refreshBtn.onclick = () => this.render({ keepScroll: true });
    const writeBtn = actions.createEl("button", { text: t("reviewView.append_to_journal") });
    writeBtn.onclick = () => this._writeToTodayJournal(data);
    const copyBtn = actions.createEl("button", { text: t("reviewView.copy_markdown") });
    copyBtn.onclick = async () => {
      try {
        if (!await this.plugin.host.writeClipboard(formatReviewMarkdown(data, cfg))) throw new Error("clipboard unavailable");
        new OB12.Notice(t("reviewView.copied_markdown_review"));
      } catch (e2) {
        console.error("[nautilus-spiral] clipboard copy failed", e2);
      }
    };
    if (typeof deck?.activateDashboard === "function" && deck.settings?.experimentalDashboard !== false) {
      const deckDashBtn = actions.createEl("button", { text: t("reviewView.agent_deck_dashboard") });
      deckDashBtn.onclick = () => deck.activateDashboard();
    }
    const aiBtn = actions.createEl("button", { cls: "mod-cta", text: t("reviewView.ask_primary_agent_to_review") });
    aiBtn.onclick = () => this._delegateToAgent(data);
    const e = data.estimate, tb = data.timeBudget, f = data.fulfillment, ha = data.humanAi, fr = data.rhythm.fragmentation;
    const kpis = root.createDiv({ cls: "naut-rev-kpis" });
    const kpiCard = (title, mainVal, subText, tone = "") => {
      const c = kpis.createDiv({ cls: `naut-rev-kpi ${tone}` });
      c.createDiv({ cls: "naut-rev-kpi-k", text: title });
      c.createDiv({ cls: "naut-rev-kpi-v", text: mainVal });
      c.createDiv({ cls: "naut-rev-kpi-s", text: subText });
    };
    kpiCard(
      t("review.estimate_accuracy"),
      e.n ? `×${e.ratio.toFixed(2)}` : "—",
      e.n ? t("reviewView.tasks_close_med_tpl", { v0: e.n, v1: e.close, v2: e.median.toFixed(1) }) : t("reviewView.no_compared_tasks_yet"),
      e.n && e.ratio > 1.2 ? "is-warn" : e.n && e.ratio <= 1.1 ? "is-ok" : ""
    );
    kpiCard(
      t("reviewView.mainline_fulfillment"),
      f.mainTotal ? `${Math.round(f.mainRate * 100)}%` : f.plannedTotal ? `${Math.round(f.plannedRate * 100)}%` : "—",
      t("reviewView.main_planned_stalled_3d_tpl", {
        v0: f.mainDone,
        v1: f.mainTotal,
        v2: f.plannedDone,
        v3: f.plannedTotal,
        v4: f.stalledCount
      }),
      f.stalledCount > 0 ? "is-warn" : ""
    );
    kpiCard(
      t("reviewView.human_vs_ai_leverage"),
      ha.aiWallTotal ? `×${ha.leverageRatio.toFixed(1)}` : dur(ha.humanMin),
      t("reviewView.human_task_ai_agents_tok_tpl", {
        v0: dur(ha.humanMin),
        v1: dur(ha.aiTaskMin),
        v2: dur(ha.aiWallTotal),
        v3: fmtTok(ha.aiTokensTotal)
      })
    );
    kpiCard(
      t("reviewView.focus_integrity"),
      fr.avgSegMin ? dur(fr.avgSegMin) : "—",
      t("reviewView.avg_block_pomo_events_d_tpl", {
        v0: fr.pomoDoneCount,
        v1: fr.pomoInterruptedCount,
        v2: fr.avgEventsPerDay.toFixed(1)
      }),
      fr.pomoInterruptRate > 0.35 ? "is-warn" : ""
    );
    const showTrend = cfg.reviewShowTrend !== false;
    const showRhythm = cfg.reviewShowRhythm !== false;
    const showAiSynergy = cfg.reviewShowAiSynergy !== false;
    const grid = root.createDiv({ cls: "naut-rev-grid" });
    const card = (title, span2 = false) => {
      const c = grid.createDiv({ cls: "naut-rev-card" + (span2 ? " is-wide" : "") });
      c.createDiv({ cls: "naut-rev-card-h", text: title });
      return c;
    };
    const extraRowsHook = getHooks().extraReviewBudgetRows;
    const extraBudget = typeof extraRowsHook === "function" ? extraRowsHook() : [];
    const budgetParts = [
      { key: "mainline", label: t("config.mainline"), color: "var(--naut-main)" },
      { key: "tasks", label: t("review.tasks"), color: "var(--naut-task)" },
      { key: "events", label: t("review.events"), color: "var(--naut-event)" },
      { key: "aiWall", label: t("review.agents"), color: "var(--naut-ai-claude)" },
      ...extraBudget,
      ...cfg.trackGames || tb.games > 0 ? [{ key: "games", label: t("review.gaming"), color: "var(--naut-game)" }] : [],
      { key: "unrecorded", label: t("review.unrecorded"), color: "var(--background-modifier-border)" }
    ];
    const cBudget = card(t("reviewView.time_budget_breakdown"), !showTrend);
    const tbSum = tb.spanTotal || 1;
    const svgBar = svgEl("svg", { viewBox: "0 0 600 28", class: "naut-rev-svg-bar" }, cBudget);
    let bx = 0;
    for (const bp of budgetParts) {
      const val = tb[bp.key] || 0;
      if (val <= 0) continue;
      const w = Math.max(2, val / tbSum * 600);
      const r = svgEl("rect", {
        x: bx.toFixed(1),
        y: 2,
        width: w.toFixed(1),
        height: 22,
        rx: 3,
        fill: bp.color,
        opacity: bp.key === "unrecorded" ? "0.55" : "0.9"
      }, svgBar);
      svgEl("title", {}, r).textContent = `${bp.label}: ${dur(val)} (${Math.round(val / tbSum * 100)}%)`;
      bx += w;
    }
    const leg = cBudget.createDiv({ cls: "naut-rev-legend" });
    for (const bp of budgetParts) {
      const val = tb[bp.key] || 0;
      const item = leg.createSpan({ cls: "naut-rev-leg-item" });
      item.createSpan({ cls: "naut-rev-dot", attr: { style: `background:${bp.color}` } });
      item.appendText(`${bp.label} ${dur(val)}`);
    }
    if (tb.daily.length > 1) {
      const maxD = Math.max(60, ...tb.daily.map((d) => d.mainline + d.tasks + d.events + d.aiWall + (d.reviewCards || 0) + d.games + d.unrecorded));
      const dCols = cBudget.createDiv({ cls: "naut-rev-daily" });
      for (const d of tb.daily) {
        const col = dCols.createDiv({
          cls: "naut-rev-dcol",
          attr: { title: `${d.dateStr}
` + budgetParts.map((bp) => `${bp.label} ${dur(d[bp.key] || 0)}`).join(" · ") }
        });
        const stack = col.createDiv({ cls: "naut-rev-dstack" });
        for (const bp of budgetParts) {
          const val = d[bp.key] || 0;
          if (val <= 0) continue;
          stack.createDiv({
            cls: "naut-rev-dseg",
            attr: { style: `height:${(val / maxD * 100).toFixed(1)}%;background:${bp.color};opacity:${bp.key === "unrecorded" ? 0.45 : 0.9}` }
          });
        }
        col.createDiv({ cls: "naut-rev-dlbl", text: d.dateStr.slice(-2) });
      }
    }
    if (showTrend) {
      const cTrend = card(t("reviewView.8_week_estimate_ratio_trend"));
      if (data.weeklyTrend.length < 2) {
        cTrend.createDiv({ cls: "naut-muted", text: t("reviewView.needs_at_least_2_weeks") });
      } else {
        const tw = 420, th = 120, padX = 28, padY = 16;
        const svgT = svgEl("svg", { viewBox: `0 0 ${tw} ${th}`, class: "naut-rev-svg-trend" }, cTrend);
        const yFor = (ratio) => {
          const clamped = Math.max(0.3, Math.min(2.4, ratio));
          return padY + (1 - (clamped - 0.3) / (2.4 - 0.3)) * (th - padY * 2 - 14);
        };
        const y1 = yFor(1);
        svgEl("line", { x1: padX, y1, x2: tw - 12, y2: y1, stroke: "var(--text-faint)", "stroke-dasharray": "4 3", "stroke-width": 1 }, svgT);
        svgEl("text", { x: 4, y: y1 + 3, fill: "var(--text-faint)", "font-size": 9 }, svgT).textContent = "1.0×";
        const stepX = (tw - padX - 18) / Math.max(1, data.weeklyTrend.length - 1);
        const pts = data.weeklyTrend.map((w, idx) => `${(padX + idx * stepX).toFixed(1)},${yFor(w.ratio).toFixed(1)}`).join(" ");
        svgEl("polyline", { points: pts, fill: "none", stroke: "var(--naut-main)", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }, svgT);
        data.weeklyTrend.forEach((w, idx) => {
          const cx = padX + idx * stepX, cy = yFor(w.ratio);
          const dot = svgEl("circle", {
            cx,
            cy,
            r: 4,
            fill: "var(--background-primary)",
            stroke: w.ratio > 1.2 ? "var(--naut-main)" : "var(--naut-task)",
            "stroke-width": 2
          }, svgT);
          svgEl("title", {}, dot).textContent = t("reviewView.week_trend_tip_tpl", {
            v0: w.weekLabel,
            v1: w.ratio.toFixed(2),
            v2: w.n,
            v3: dur(w.sumE),
            v4: dur(w.sumA)
          });
          svgEl("text", { x: cx, y: th - 2, "text-anchor": "middle", fill: "var(--text-faint)", "font-size": 9 }, svgT).textContent = w.weekLabel.slice(-3);
        });
      }
    }
    if (showRhythm) {
      const cRhythm = card(t("reviewView.24h_rhythm_fragmentation"), true);
      const maxWorkH = Math.max(15, ...data.rhythm.hourly.map((h) => h.workMin));
      const maxAiH = Math.max(15, ...data.rhythm.hourly.map((h) => h.aiMin || 0));
      const maxGapH = Math.max(15, ...data.rhythm.hourly.map((h) => h.unrecordedMin));
      const strip = cRhythm.createDiv({ cls: "naut-rev-heat" });
      for (const h of data.rhythm.hourly) {
        const concNote = h.aiConcurrentMin > 0 ? t("reviewView.concurrent_peak_tpl", { v0: dur(h.aiConcurrentMin), v1: h.maxConcurrent }) : "";
        const cell = strip.createDiv({
          cls: "naut-rev-hcell",
          attr: {
            title: `${pad(h.hour)}:00 · ${t("reviewView.focus")} ${dur(h.workMin)}（${t("reviewView.main")} ${dur(h.mainMin)}） · AI ${dur(h.aiMin)}${concNote} · ${t("reviewView.gap")} ${dur(h.unrecordedMin)}`
          }
        });
        const topFill = cell.createDiv({ cls: "naut-rev-hwork" });
        topFill.style.opacity = h.workMin > 0 ? String((0.18 + 0.82 * (h.workMin / maxWorkH)).toFixed(2)) : "0.04";
        const aiFill = cell.createDiv({ cls: "naut-rev-hai" + (h.aiConcurrentMin > 0 ? " is-conc" : "") });
        aiFill.style.opacity = (h.aiMin || 0) > 0 ? String((0.18 + 0.82 * (h.aiMin / maxAiH)).toFixed(2)) : "0.04";
        const gapFill = cell.createDiv({ cls: "naut-rev-hgap" });
        gapFill.style.opacity = h.unrecordedMin > 0 ? String((0.16 + 0.7 * (h.unrecordedMin / maxGapH)).toFixed(2)) : "0.04";
        cell.createDiv({ cls: "naut-rev-hlbl", text: pad(h.hour) });
      }
      const peakStr = data.rhythm.peakHours.map((h) => `${pad(h.hour)}:00 (${dur(h.workMin)})`).join(" · ") || "—";
      const gapStr = data.rhythm.gapHours.map((h) => `${pad(h.hour)}:00 (${dur(h.unrecordedMin)})`).join(" · ") || "—";
      cRhythm.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.peak_hours_unrecorded_peaks_tpl", { v0: peakStr, v1: gapStr }) });
      cRhythm.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.avg_block_segs_task_pomodoro_tpl", {
          v0: dur(fr.avgSegMin),
          v1: fr.avgSegsPerTask.toFixed(1),
          v2: fr.pomoDoneCount,
          v3: fr.pomoInterruptedCount,
          v4: Math.round(fr.pomoInterruptRate * 100),
          v5: fr.avgEventsPerDay.toFixed(1),
          v6: dur(fr.avgFreeBlockMin)
        })
      });
      const conc = data.agentInsights?.concurrency;
      if (conc && ((conc.concurrentMin || 0) > 0 || (conc.coActiveMin || 0) > 0 || (conc.bgAiMin || 0) > 0)) {
        const parCompare = conc.highParallelDays?.avgSegMin > 0 && conc.lowParallelDays?.avgSegMin > 0 ? t("reviewView.high_parallel_avg_block_vs_tpl", {
          v0: dur(conc.highParallelDays.avgSegMin),
          v1: dur(conc.lowParallelDays.avgSegMin)
        }) : "";
        cRhythm.createDiv({
          cls: "naut-rev-meta-row",
          text: t("reviewView.co_active_background_ai_concurrent_tpl", {
            v0: dur(conc.coActiveMin || 0),
            v1: dur(conc.bgAiMin || 0),
            v2: dur(conc.concurrentMin || 0),
            v3: conc.maxConcurrent || 0,
            v4: parCompare
          })
        });
      }
    }
    const aiIns = data.agentInsights;
    if (showAiSynergy && aiIns?.hasData) {
      const cAi = card(t("reviewView.agent_deck_synergy_alignment_efficiency"), true);
      const aiGrid = cAi.createDiv({ cls: "naut-rev-ai-grid" });
      const colAlign = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
      colAlign.createDiv({ cls: "naut-rev-subh", text: t("reviewView.mainline_plan_alignment") });
      const al = aiIns.alignment;
      if (al.totalSessions > 0 && al.totalAgentMin > 0) {
        const jAiMin = al.journaledAi?.agentMin || 0;
        const uMin = al.unlinked?.agentMin ?? al.adHoc?.agentMin ?? 0;
        const barEl = colAlign.createDiv({ cls: "naut-rev-align-bar" });
        const segSpec = [
          [al.mainline.agentMin, "var(--naut-main)", t("config.mainline")],
          [al.planned.agentMin, "var(--naut-task)", t("review.planned_1")],
          [jAiMin, "var(--naut-ai-claude)", t("reviewView.ai_logged")],
          [uMin, "var(--text-faint)", t("review.unlinked")]
        ];
        for (const [m, bg, lbl] of segSpec) {
          if (m <= 0) continue;
          const pct = m / al.totalAgentMin * 100;
          barEl.createDiv({ attr: { style: `width:${pct.toFixed(1)}%;background:${bg}`, title: `${lbl}: ${dur(m)} (${Math.round(pct)}%)` } });
        }
        const mPct = Math.round((al.mainlineRate || 0) * 100);
        const pPct = Math.round(Math.max(0, (al.alignedRate || 0) - (al.mainlineRate || 0)) * 100);
        const jPct = Math.round(jAiMin / al.totalAgentMin * 100);
        const uPct = Math.round(uMin / al.totalAgentMin * 100);
        colAlign.createDiv({
          cls: "naut-rev-meta-row",
          text: t("reviewView.journaled_main_manual_ai_log_tpl", {
            v0: Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100),
            v1: mPct,
            v2: dur(al.mainline.agentMin),
            v3: pPct,
            v4: dur(al.planned.agentMin),
            v5: jPct,
            v6: dur(jAiMin),
            v7: uPct,
            v8: dur(uMin)
          })
        });
        colAlign.createDiv({
          cls: "naut-rev-meta-row",
          text: t("reviewView.sessions_turns_prompts_tpl", { v0: al.totalSessions, v1: al.totalTurns, v2: al.totalPrompts })
        });
        if (al.topDriftDirs?.length) {
          colAlign.createDiv({
            cls: "naut-rev-meta-row",
            text: t("reviewView.drift_dirs_tpl", { v0: al.topDriftDirs.map((d) => `${d.dir} ${dur(d.agentMin)}`).join(" · ") })
          });
        }
      } else {
        colAlign.createDiv({ cls: "naut-muted", text: t("reviewView.add_session_logs_or_journal") });
      }
      const colEff = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
      colEff.createDiv({ cls: "naut-rev-subh", text: t("reviewView.ai_assisted_vs_human_only") });
      const { aiAssisted, humanOnly, aiTrackedCount = 0, aiTrackedAvgMin = 0, humanTrackedCount = 0, humanTrackedAvgMin = 0 } = aiIns.assistCompare;
      if (aiAssisted.n === 0 && humanOnly.n === 0 && (aiTrackedCount > 0 || humanTrackedCount > 0)) {
        const trkRow = (label, count, avgMin) => {
          const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
          it.createSpan({ text: label });
          it.createSpan({
            cls: "naut-muted",
            text: count ? t("reviewView.timed_avg_tpl", { v0: count, v1: dur(avgMin) }) : t("reviewView.none")
          });
        };
        trkRow(t("reviewView.ai_tasks"), aiTrackedCount, aiTrackedAvgMin);
        trkRow(t("reviewView.human_tasks"), humanTrackedCount, humanTrackedAvgMin);
        colEff.createDiv({ cls: "naut-rev-meta-row", text: t("reviewView.add_estimates_e_g_30m") });
      } else {
        const effRow = (label, co) => {
          const it = colEff.createDiv({ cls: "naut-rev-ai-item" });
          it.createSpan({ text: label });
          it.createSpan({
            cls: co.n && co.ratio > 1.2 ? "naut-over-text" : "naut-muted",
            text: co.n ? t("reviewView.avg_tpl", { v0: co.n, v1: co.ratio.toFixed(2), v2: dur(co.avgActual) }) : t("reviewView.no_samples")
          });
        };
        effRow(t("reviewView.ai_assisted"), aiAssisted);
        effRow(t("reviewView.human_only"), humanOnly);
        if (aiAssisted.n > 0 && humanOnly.n > 0) {
          const diffNote = aiAssisted.ratio < humanOnly.ratio - 0.1 ? t("reviewView.ai_assisted_tasks_overran_estimates") : aiAssisted.ratio > humanOnly.ratio + 0.1 ? t("reviewView.ai_assisted_tasks_ran_longer") : t("reviewView.both_cohorts_track_estimates_at");
          colEff.createDiv({ cls: "naut-rev-meta-row", text: diffNote });
        }
      }
      const colFric = aiGrid.createDiv({ cls: "naut-rev-ai-col" });
      colFric.createDiv({ cls: "naut-rev-subh", text: t("reviewView.high_friction_rework") });
      const fxTasks = aiIns.friction?.tasks || [];
      const fxUnlinked = aiIns.friction?.highTurnUnlinked || [];
      if (fxTasks.length) {
        for (const tk of fxTasks.slice(0, 4)) {
          const it = colFric.createDiv({ cls: "naut-rev-ai-item" });
          const cleanName = cleanLabel(tk.label).replace(/^🤖\s*/, "") || tk.label;
          const lbl = it.createSpan({ cls: "naut-rev-dev-lbl", text: cleanName, attr: { title: tk.label } });
          lbl.onclick = () => {
            const fl = this.app.vault.getAbstractFileByPath(tk.path);
            if (isVaultFile(fl)) this.plugin.openLine(fl, tk.line);
          };
          const stats = [
            tk.aiTurns ? t("review.t_tpl", { v0: tk.aiTurns }) : "",
            tk.aiSessions ? t("review.s_tpl", { v0: tk.aiSessions }) : "",
            tk.est ? `${dur(tk.est)}→${dur(tk.actual)}` : dur(tk.actual)
          ].filter(Boolean).join(" · ");
          it.createSpan({ cls: "naut-rev-badge is-over", text: stats });
        }
      } else if (fxUnlinked.length) {
        for (const s of fxUnlinked.slice(0, 3)) {
          const it = colFric.createDiv({ cls: "naut-rev-ai-item" });
          const lbl = it.createSpan({
            cls: typeof deck?.openSessionBySid === "function" ? "naut-rev-dev-lbl" : "",
            text: s.title || s.dir,
            attr: { title: s.title || s.dir }
          });
          if (typeof deck?.openSessionBySid === "function") lbl.onclick = () => this.plugin.openAgentSession(s.sid, s.agent);
          it.createSpan({ cls: "naut-rev-badge", text: t("reviewView.t_tpl", { v0: s.turns, v1: dur(s.agentMin) }) });
        }
      } else {
        colFric.createDiv({ cls: "naut-muted", text: t("reviewView.no_high_friction_rework_flagged") });
      }
    }
    const cCat = card(t("reviewView.human_ai_split_category_calibration"), true);
    if (!e.byCat.length) {
      cCat.createDiv({ cls: "naut-muted", text: t("reviewView.add_tags_or_links_to") });
    } else {
      const tbl = cCat.createEl("table", { cls: "naut-rev-table" });
      const thr = tbl.createEl("thead").createEl("tr");
      for (const h of [
        t("reviewView.category"),
        t("reviewView.n"),
        t("reviewView.human"),
        t("reviewView.ai"),
        "Token",
        t("reviewView.ratio"),
        t("reviewView.calibration")
      ]) thr.createEl("th", { text: h });
      const tbody = tbl.createEl("tbody");
      for (const c of e.byCat.slice(0, 12)) {
        const tr = tbody.createEl("tr");
        tr.createEl("td", { text: c.cat });
        tr.createEl("td", { text: String(c.n) });
        tr.createEl("td", { text: dur(c.humanMin) });
        tr.createEl("td", { text: dur(c.aiMin) });
        tr.createEl("td", { text: c.aiTok ? fmtTok(c.aiTok) : "—" });
        tr.createEl("td", { text: `×${c.ratio.toFixed(2)}`, cls: c.ratio > 1.2 ? "is-over" : c.ratio < 0.8 ? "is-under" : "" });
        const calHint = c.n >= 2 && Math.abs(c.ratio - 1) >= 0.15 ? t("reviewView.1h_est_budget_tpl", { v0: dur(60 * c.ratio) }) : t("reviewView.well_calibrated");
        tr.createEl("td", { text: calHint, cls: "naut-muted" });
      }
    }
    const baseReasons = resolveReviewReasons(cfg);
    const cDev = card(t("reviewView.over_under_estimates_reason_tagging"));
    const renderDevList = (title, itemsList) => {
      cDev.createDiv({ cls: "naut-rev-subh", text: title });
      if (!itemsList.length) {
        cDev.createDiv({ cls: "naut-muted", text: t("reviewView.none_1") });
        return;
      }
      for (const r of itemsList) {
        const box = cDev.createDiv({ cls: "naut-rev-dev" });
        const top = box.createDiv({ cls: "naut-rev-dev-top" });
        top.createSpan({ cls: `naut-rev-badge ${r.variance > 0 ? "is-over" : "is-under"}`, text: `×${r.ratio.toFixed(1)}` });
        const linkEl = top.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
        linkEl.onclick = () => {
          const fl = this.app.vault.getAbstractFileByPath(r.path);
          if (isVaultFile(fl)) this.plugin.openLine(fl, r.line);
        };
        top.createSpan({ cls: "naut-muted", text: `${r.day} · ${dur(r.est)}→${dur(r.actual)} (${signed(r.variance)})` });
        if (r.aiSessions > 0 || r.aiTurns > 0) {
          top.createSpan({
            cls: "naut-rev-badge",
            text: `🤖 ${[
              r.aiSessions ? t("review.s_tpl", { v0: r.aiSessions }) : "",
              r.aiTurns ? t("review.t_tpl", { v0: r.aiTurns }) : ""
            ].filter(Boolean).join(" · ")}`
          });
        }
        const activeId = cfg.reviewReasons?.[r.reasonKey];
        const rowReasons = activeId && !baseReasons.some((rs) => rs.id === activeId) ? [...baseReasons, { id: activeId, label: resolveReviewReasonLabel(activeId, cfg) }] : baseReasons;
        const pills = box.createDiv({ cls: "naut-rev-pills" });
        for (const rs of rowReasons) {
          const active = activeId === rs.id;
          const p = pills.createEl("button", { cls: "naut-rev-pill" + (active ? " is-on" : ""), text: rs.label });
          p.onclick = () => {
            cfg.reviewReasons || (cfg.reviewReasons = {});
            if (active) delete cfg.reviewReasons[r.reasonKey];
            else cfg.reviewReasons[r.reasonKey] = rs.id;
            this.plugin.saveSoon();
            this.plugin._review = null;
            this.render({ keepScroll: true });
          };
        }
      }
    };
    renderDevList(t("reviewView.top_5_underestimated"), e.worstOver);
    renderDevList(t("reviewView.top_5_overestimated"), e.worstUnder);
    if (data.reasons.items.length) {
      cDev.createDiv({
        cls: "naut-rev-meta-row",
        text: t("reviewView.reasons") + data.reasons.items.map((x) => t("reviewView.reason_stat_tpl", {
          v0: x.label,
          v1: x.count,
          v2: signed(x.totalVariance)
        })).join(" · ")
      });
    }
    const cRoll = card(t("reviewView.cross_day_rollovers_stalled_tasks"));
    if (!f.rollovers.length) {
      cRoll.createDiv({ cls: "naut-muted", text: t("reviewView.no_recurring_rollover_tasks_found") });
    } else {
      for (const r of f.rollovers.slice(0, 10)) {
        const row = cRoll.createDiv({ cls: "naut-rev-roll" + (!r.done && r.daysSeen >= 3 ? " is-stalled" : "") });
        row.createSpan({ cls: "naut-rev-badge", text: t("reviewView.d_tpl", { v0: r.daysSeen }) });
        const lbl = row.createSpan({ cls: "naut-rev-dev-lbl", text: r.label });
        lbl.onclick = () => {
          const fl = this.app.vault.getAbstractFileByPath(r.path);
          if (isVaultFile(fl)) this.plugin.openLine(fl, r.line);
        };
        row.createSpan({ cls: "naut-muted", text: (r.done ? t("reviewView.done") : t("reviewView.still_open")) + ` · ${r.latestDay}` });
      }
    }
    if (keepScroll) root.scrollTop = prevScroll;
  }
};

// src/ui/settings/settings-tab.js
var OB20 = __toESM(require("obsidian"), 1);

// src/core/update-check.js
var GITHUB_REPO_URL = "https://github.com/MatsuriMW/nautilus-spiral";
var GITHUB_WIKI_URL = "https://github.com/MatsuriMW/nautilus-spiral/wiki";
var GITHUB_ISSUES_URL = "https://github.com/MatsuriMW/nautilus-spiral/issues";
var ROADMAP_URL = "https://matsuri.site/portfolio/journal-workflow/#wishlist";
var RELEASES_API_URL = "https://api.github.com/repos/MatsuriMW/nautilus-spiral/releases/latest";
var RELEASES_PAGE_URL = "https://github.com/MatsuriMW/nautilus-spiral/releases/latest";
var UPDATE_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1e3;
function normalizeVersion(raw) {
  const clean = String(raw || "").trim().replace(/^v/i, "").split(/[-+]/)[0];
  return clean || "";
}
function compareVersions(a, b) {
  const pa = normalizeVersion(a).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}
function isNewerVersion(latest, current) {
  if (!normalizeVersion(latest) || !normalizeVersion(current)) return false;
  return compareVersions(latest, current) > 0;
}
function shouldAutoCheckUpdate(settings, now = Date.now()) {
  if (settings?.updateCheck === false) return false;
  const last = Number(settings?.updateCheckLastAt || 0);
  return !last || now - last >= UPDATE_CHECK_INTERVAL_MS;
}
function shouldPromptUpdate(latest, current, settings, { manual = false } = {}) {
  if (!isNewerVersion(latest, current)) return false;
  if (!manual && settings?.updateSkippedVersion && compareVersions(latest, settings.updateSkippedVersion) === 0) {
    return false;
  }
  return true;
}
async function checkLatestRelease({ currentVersion, fetchJson, url = RELEASES_API_URL } = {}) {
  if (typeof fetchJson !== "function") {
    throw new Error("fetchJson is required");
  }
  const data = await fetchJson(url);
  if (!data || typeof data !== "object") {
    throw new Error("Invalid release payload");
  }
  const latestVersion = normalizeVersion(data.tag_name || data.name || "");
  if (!latestVersion) {
    throw new Error("Missing release version");
  }
  const releaseUrl = String(data.html_url || "").trim() || RELEASES_PAGE_URL;
  const notes = String(data.body || "").trim().slice(0, 600);
  return {
    currentVersion: normalizeVersion(currentVersion),
    latestVersion,
    hasUpdate: isNewerVersion(latestVersion, currentVersion),
    url: releaseUrl,
    notes,
    publishedAt: String(data.published_at || "")
  };
}
var SAFE_CONFIG_KEYS = [
  "dayStart",
  "dayEnd",
  "dayCutoff",
  "defaultDur",
  "minChunk",
  "splitTasks",
  "topLevelBudgetOnly",
  "parallelDoing",
  "respectEventOrder",
  "journalAuto",
  "format",
  "calendar",
  "googleCal",
  "showAi",
  "showMain",
  "requireMainGoal",
  "showPomodoro",
  "showReview",
  "showDayReview",
  "reviewDefaultMode",
  "reviewShowTrend",
  "reviewShowRhythm",
  "reviewShowAiSynergy",
  "clockToNote",
  "statusBar",
  "uiSound",
  "widgets",
  "trackGames",
  "trackNonSteamGames",
  "gameAutoLog",
  "gameAutoLogMinMinutes",
  "hideDoneOnSpiral",
  "spiralCollapsed",
  "showSpiralLabels",
  "progressStep",
  "updateCheck",
  "updateCheckLastAt",
  "updateSkippedVersion"
];
function buildSanitizedDebugInfo({
  version = "",
  schemaVersion = 2,
  platform = "",
  locale = "",
  obsidianVersion = "",
  hasAgentDeck = false,
  capabilities = null,
  config = null,
  stats = null
} = {}) {
  const safeCaps = capabilities && typeof capabilities === "object" ? Object.fromEntries(Object.entries(capabilities).filter(([k]) => k !== "homedir")) : null;
  const safeConfig = {};
  if (config && typeof config === "object") {
    for (const k of SAFE_CONFIG_KEYS) {
      if (k in config && config[k] !== void 0) safeConfig[k] = config[k];
    }
    if (config.journalPolicy && typeof config.journalPolicy === "object") {
      safeConfig.journalPolicy = {
        configured: Boolean(config.journalPolicy.configured),
        mode: config.journalPolicy.mode || "auto",
        templateSource: config.journalPolicy.templateSource || "obsidian",
        aiPlacement: config.journalPolicy.aiPlacement || "bottom"
      };
    }
  }
  return {
    plugin: "nautilus-spiral",
    version: String(version || ""),
    schemaVersion,
    platform: String(platform || ""),
    locale: String(locale || ""),
    obsidianVersion: String(obsidianVersion || ""),
    hasAgentDeck: Boolean(hasAgentDeck),
    capabilities: safeCaps,
    config: safeConfig,
    stats: stats && typeof stats === "object" ? { ...stats } : {}
  };
}

// src/ui/modals/journal-setup-modal.js
var OB13 = __toESM(require("obsidian"), 1);

// src/core/welcome-guide.js
var WELCOME_GUIDE_FLOOR = "2.6.19";
var WELCOME_GUIDE_PATH = "Nautilus Spiral/螺旋日程示例 - Nautilus Spiral Guide.md";
var normalizeSpiralPromptDay = (d) => String(d || "").trim().replace(/\D+/g, "");
function parseVersionTuple(version) {
  const clean = String(version || "").trim().replace(/^v/i, "").split(/[-+]/)[0];
  if (!clean) return null;
  const parts = clean.split(".").map((part) => Number.parseInt(part, 10));
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  return [parts[0], parts[1], parts[2] || 0];
}
function compareVersionTuple(a, b) {
  const pa = parseVersionTuple(a);
  const pb = parseVersionTuple(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1;
    if (pa[i] < pb[i]) return -1;
  }
  return 0;
}
function shouldAutoOpenWelcomeGuide(currentVersion, seenVersion, { floor = WELCOME_GUIDE_FLOOR } = {}) {
  if (!parseVersionTuple(currentVersion)) return false;
  if (!seenVersion || !parseVersionTuple(seenVersion)) return true;
  if (floor && compareVersionTuple(currentVersion, floor) >= 0 && compareVersionTuple(seenVersion, floor) < 0) return true;
  return false;
}
function spiralExtractHeadings(md) {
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
    if (/^\s*(?:```|~~~)/.test(lines[i])) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(lines[i]);
    if (m) out.push({ level: m[1].length, raw: `${m[1]} ${m[2]}`, text: m[2].trim() });
  }
  return out;
}
function detectObsidianDailyTemplatePath(app) {
  let tplPath = "";
  try {
    const dn = app?.internalPlugins?.getPluginById?.("daily-notes");
    if (dn?.enabled) tplPath = String(dn.instance?.options?.template || "").trim();
  } catch {
  }
  if (!tplPath) {
    try {
      const pn = app?.plugins?.plugins?.["periodic-notes"]?.settings?.daily;
      if (pn?.enabled) tplPath = String(pn.template || "").trim();
    } catch {
    }
  }
  return tplPath;
}
function resolveSpiralTemplateFile(app, tplPath) {
  const p = String(tplPath || "").trim();
  if (!p || !app?.vault) return null;
  const f = app.vault.getAbstractFileByPath?.(p) || (/\.md$/i.test(p) ? null : app.vault.getAbstractFileByPath?.(`${p}.md`)) || app.metadataCache?.getFirstLinkpathDest?.(p, "");
  return f && typeof f.extension === "string" ? f : null;
}
function expandSpiralTemplateVars(raw, app, d, path = "", keepAiAnchor = false) {
  let tplOpts = {};
  try {
    tplOpts = app?.internalPlugins?.getPluginById?.("templates")?.instance?.options || {};
  } catch {
  }
  const dateFmt = String(tplOpts.dateFormat || "YYYY-MM-DD").trim() || "YYYY-MM-DD";
  const timeFmt = String(tplOpts.timeFormat || "HH:mm").trim() || "HH:mm";
  const cleanPath = String(path || "");
  const title = cleanPath.slice(cleanPath.lastIndexOf("/") + 1).replace(/\.md$/i, "");
  const now = /* @__PURE__ */ new Date();
  const tMap = { HH: pad(now.getHours()), H: now.getHours(), mm: pad(now.getMinutes()), m: now.getMinutes(), ss: pad(now.getSeconds()), s: now.getSeconds() };
  const expanded = String(raw).replace(/\{\{\s*(date|time|title)\s*(?::([^{}]*))?\s*\}\}/g, (_, name, fmt) => {
    if (name === "title") return title;
    const format = String(fmt || "").trim() || (name === "date" ? dateFmt : timeFmt);
    if (name === "date") {
      return fmtDate(d || now, format);
    }
    return format.replace(/\[[^\]]*\]|HH|H|mm|m|ss|s/g, (tk) => tk[0] === "[" ? tk.slice(1, -1) : tMap[tk]);
  });
  let inFence = false;
  return splitLines(expanded).map((line) => {
    if (/^\s*(?:```|~~~)/.test(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence || !/\{\{\s*ai\s*\}\}/i.test(line)) return line;
    return line.replace(/\{\{\s*ai\s*\}\}/gi, keepAiAnchor ? SPIRAL_AI_ANCHOR_COMMENT : "");
  }).join("\n");
}
function buildWelcomeGuideMarkdown({ zh = isZh(), version = WELCOME_GUIDE_FLOOR } = {}) {
  const zhSection = [
    "## 中文指南",
    "",
    "> [!info] 安全练习说明（不影响你的真实日程、小组件与统计）",
    `> - 这份笔记放在 \`${WELCOME_GUIDE_PATH}\`，位于日记目录之外，**不会污染真实日记统计、小组件待办列表或复盘数据**。`,
    "> - 下面所有示例日程都放在**代码块**里，可直接点右上角复制按钮粘贴到「今天的日记」里试跑，左侧螺旋会立刻实时画出排程。",
    "> - 以后随时可以在命令面板搜索 **「打开螺旋日程示例与使用指南」**（`Open Nautilus Spiral guide & example note`）重新打开本页。",
    "",
    "### 1. 最近更新的功能（v2.6.8 – v2.6.19）",
    "",
    "- **日记内嵌只读螺旋图**：在任意日记里运行 **「在日记里插入螺旋图」**，或写入空的 `nautilus-spiral` 代码块，即可在阅读视图与实时预览中直接显示当天螺旋；点击色块或按 `Tab` + `Enter` 可直接跳转到对应任务行。",
    "- **四页重组设置与本页目录**：设置页拆分为 **「作息与日记」「日历与提醒」「显示与计时」「Agent 与活动」** 四页，顶部带固定页签和实时高亮的 **「本页目录」**，低频微调收进可折叠高级分组。",
    "- **缺日记智能引导与共享模板**：打开插件或复盘时若当天日记不存在，会弹出引导窗选择 **「自动新建」**（支持 Obsidian 日记模板 / 指定库内文件 / 自定义模板含 `{{title}}`、`{{date}}`、`{{time}}`、`{{ai}}` 占位符 / 默认种子）或 **「手动新建」**（静默等待你或 Templater 建好）；若同时启用了 **Agent Deck**，双方自动同步同一套日记策略。",
    "- **顶栏紧凑作息菜单、自定义预设与自动扩框**：点击顶栏日夜小图标即可调整今日实际起床/收工、一键切换内置作息（`常规 07–24` / `晚睡 08–次日04` / `夜猫 08–次日08`）或自定义并保存个人预设；起得更早、睡得更晚或记录超出预设时，螺旋圆盘会自动向外扩圈容纳；新增 `早上 / 下午 / 次日`、跨午夜与英文 AM/PM 区间解析。",
    "- **外圈引导标签、悬停联动高亮与视觉开关**：宽屏下自动在螺旋外圈展示双行详情卡片或沿轮廓紧凑排布的标签（底部弧段自动向下引出）；鼠标悬停任意弧段或斜纹未记录区时同步高亮引导线并在顶部显示详情；顶栏右侧提供 **`👁 隐藏已完成`**、**`🏷 外圈标签`** 与 **`▾ 折叠螺旋`** 快捷开关。",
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
    "	- 🎯 目标：发出可审阅初稿并附上关键数据表",
    "- TODO [#A] 复核发布清单 45m",
    "- todos:",
    "	1. 回复重要邮件 20m",
    "	2. 整理会议纪要",
    "- PAUSED [#B] 整理下周演示素材 1h",
    "	- ⏱ 08:50–09:05 · 共 15m",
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
    "| `TODO` / `LATER` / `[ ]` + 时长（`20m`、`1.5h`、`半小时`） | **待办**：从「现在」自动流进事件之间的空档；不写时长按默认 15m |",
    "| `[#A]`（简写 `todo a`） | **主线任务**：优先排程并在顶部与状态栏追踪 |",
    "| `DOING` / `[/]` · `PAUSED` · `WAITING` / `SUSPENDED` · `DONE` / `[x]` | 分别表示：进行中（自动计时）、暂停（仍占位）、搁置（不占容量）、完成 |",
    "| 点击「接下来」左侧圆点 | 一键循环状态：`DONE → SUSPENDED → 原状态`（不跳转日记） |",
    "| 右键任务行或螺旋色块 | 启动/结束番茄钟、推进进度、切换状态、设置 `A/B/C` 重要程度 |",
    "| 拖动螺旋两端空心圆点 / 点 `▷` | 微调今日实际起床与收工（5 分钟一格）/ 6 秒回放全天推进过程 |",
    "| 顶部 `📏` / 列表底部复盘 | 查看「当日预计 vs 实际」与 6 维度日/周/月复盘；可按需开启 macOS / Google 日历只读同步与 macOS 桌面小组件 |",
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
    "- **实时状态色与会话直达**：当关联会话处于运行、待检视（`TOREVIEW`）、等你允许（`NEEDOK`）、排队（`QUEUED`）、撞限额（`HITLIMIT`）或报错（`ERRORED`）时，螺旋块和「接下来」同步变色（不会覆盖你手动标的 `PAUSED`/`DONE`）；点击左侧工作流图标或双击螺旋内圈即可跳转对应任务与 Agent Deck 原生会话。",
    "- **同一套日界与模板策略**：Agent Deck 自动跟随螺旋日程的 **「日记日期分界」**（深夜会话准确归入当天）；两款插件共享缺日记引导配置与 `{{ai}}` AI 记录落点。",
    "- **拖拽挂子块 & 交叉协同复盘**：在 Agent Deck 中把会话卡片拖到你的手写任务下挂为缩进 `🤖` 子块并记录 `- ⏱` 时段后：螺旋日程既会把子块 AI 用时上卷进人机拆账与预估复盘，又会自动保护 `🤖` 任务不被人工 `DOING` 上限、超时自动暂停或番茄钟误绑定；在 **螺旋复盘** 中还能直接看到主线对齐与漂移、AI 辅助 vs 纯人工预估准确度、高拉扯返工与多路并行节律，并一键打开 Agent Deck 回顾。",
    "- **镜像任务互通 & 一键让主力 Agent 复盘**：在 Agent Deck 原地看板与日记中使用的 `![[笔记#^块号]]` 镜像任务同样会展开进螺旋排程；在 **六维螺旋复盘** 面板点 **「🤖 交给主力 Agent 复盘」**，可直接把统计摘要写入日记并一键派发给你的主力 Agent 给出改进建议。",
    "",
    "#### 可复制的人机协作日记示例",
    "",
    "```markdown",
    "- DOING 10:00 [#A] 推进新功能开发与文档收口 2h",
    "	- DOING 🤖 实现螺旋外圈标签避让与测试 @claude",
    "		- ⏱ 10:05–10:42 · 共 37m · 128k tok",
    "		- 💬 第1轮：已完成碰撞避让逻辑并通过本地回归测试。",
    "		- 🔗 [Claude](claude://resume?session=example-session-id)",
    "	- DONE 🤖 整理中英文更新说明",
    "		- ⏱ 10:45–11:02 · 共 17m · 42k tok",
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
    "| `现在怎样：在做的、容量、接下来` | 弹窗速览当前进行中任务、剩余容量与接下来排程 |",
    "| `设置今天的起床 / 收工时间` | 手动输入今日实际起止时刻（如 `10:30`、`次日02:30`） |",
    "| `开始番茄钟` / `用番茄钟开始光标所在任务` | 预订独立番茄钟，或直接绑定编辑器光标所在的任务行 |",
    "| `打开今天的日记` | 按日期分界规则打开（或按策略创建）今天的日记 |"
  ];
  const enSection = [
    "## English Guide",
    "",
    "> [!info] Safe Practice Note (Zero Impact on Real Stats, Widgets, or Reviews)",
    `> - This note lives at \`${WELCOME_GUIDE_PATH}\` outside your daily notes folder, so it **never pollutes your real schedule, widgets, or reviews**.`,
    "> - All sample schedules below are placed inside **fenced code blocks**—copy any block into today's daily note to watch the spiral update live.",
    "> - Reopen this note anytime from the Command Palette via **Open Nautilus Spiral guide & example note** (`打开螺旋日程示例与使用指南`).",
    "",
    "### 1. What's New (v2.6.8 – v2.6.19)",
    "",
    "- **Embedded daily spirals**: Run **Insert spiral chart into daily note** (or add an empty `nautilus-spiral` code block) inside any daily note to render a read-only interactive spiral in both Live Preview and Reading View; click any arc or press `Tab` + `Enter` to jump to its source line.",
    "- **Reorganized 4-tab settings & sticky TOC**: Settings are cleanly grouped into **Schedule & daily notes**, **Calendars & reminders**, **Display & timing**, and **Agents & activity**, with a sticky **On this page** table of contents and collapsible advanced sections.",
    "- **Shared missing-daily-note setup wizard**: Opening the spiral or review when today's note is missing offers a clean choice between **Auto-create** (Obsidian Daily Notes template, chosen vault file, custom template supporting `{{title}}`, `{{date}}`, `{{time}}`, `{{ai}}`, or default seed) and **Create manually**—synced automatically with **Agent Deck** when both plugins are active.",
    "- **Compact schedule menu, custom presets & auto-expanding dial**: Click the header sun/moon icon to set today's actual start/end, switch built-in presets (**Regular** `07–24`, **Late night** `08–+1 04`, **Night owl** `08–+1 08`), or save your own custom presets; earlier starts or late-night entries expand the spiral automatically. Improved parsing also handles overnight spans, 12-hour AM/PM ranges, and Chinese time phrases.",
    "- **Outer callout labels, hover-linked inspection & quick toolbar toggles**: Wide panels display two-line detail cards or compact contour-aligned labels around the spiral rim (dropping below the dial for lower arcs). Hovering any task arc or hatched unrecorded stretch highlights its leader line and shows full details at the top; the right header offers quick toggles for **Hide done**, **Outer labels**, and **Collapse spiral**.",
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
    "	- 🎯 Goal: Share reviewable first draft with data table attached",
    "- TODO [#A] Verify release checklist 45m",
    "- todos:",
    "	1. Reply to key emails 20m",
    "	2. Tidy meeting notes",
    "- PAUSED [#B] Collect demo screenshots for next week 1h",
    "	- ⏱ 08:50–09:05 · total 15m",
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
    '| `TODO` / `LATER` / `[ ]` + estimate (`20m`, `1.5h`) | **To-do**: flows from "now" into free gaps (defaults to 15m if omitted) |',
    "| `[#A]` (or shorthand `todo a`) | **Mainline**: scheduled first and tracked at the top |",
    "| `DOING` / `[/]` · `PAUSED` · `WAITING` / `SUSPENDED` · `DONE` / `[x]` | In progress (auto-timed), paused (still scheduled), parked (no capacity), done |",
    "| Click status dot in **Up next** | Cycles `DONE → SUSPENDED → original state` without leaving the note |",
    "| Right-click any task row or spiral arc | Start/stop Pomodoro, step progress, change state, or set `A/B/C` priority |",
    "| Drag hollow start/end handles / click `▷` | Adjust today's start/end in 5-min steps / replay the full day in 6 seconds |",
    "| Header `📏` / bottom review | Open 6-dim Day/Week/Month review; optionally enable macOS/Google Calendar & macOS widgets |",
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
    '- **Live status sync & session jump-back**: Active agent states (`DOING`, `TOREVIEW`, `NEEDOK`, `QUEUED`, `HITLIMIT`, `ERRORED`) sync onto spiral arcs and "Up next" rows without overriding your manual `PAUSED` or `DONE`. Double-click an inner-ring arc to jump to its note line or open the session in Agent Deck.',
    "- **Shared day cutoff & note creation policy**: Agent Deck follows Nautilus Spiral's **Daily note cutoff** so late-night coding sessions stay on the right business day, and both plugins share one setup wizard and `{{ai}}` anchor policy.",
    "- **Drag-bound `🤖` child blocks & deepened cross-review**: Dragging a session card onto a manual task in Agent Deck nests it as an indented `🤖` child with `- ⏱`. Spiral rolls those spans into human-vs-AI analytics, diagnoses mainline alignment vs drift, AI-assisted vs human-only estimates, high-turn rework, and parallel rhythm in **Nautilus Review**, and links straight to the Agent Deck Dashboard.",
    "- **Cross-plugin mirrors & AI review handoff**: `![[Note#^block-id]]` mirror tasks stay in sync across Agent Deck boards and Spiral schedules, and **Hand over to primary Agent** in the Spiral Review dashboard writes your review digest and dispatches it straight to your primary agent.",
    "",
    "#### Copyable Human + AI Collaboration Example",
    "",
    "```markdown",
    "- DOING 10:00 [#A] Ship new feature and update docs 2h",
    "	- DOING 🤖 Implement outer label collision avoidance & tests @claude",
    "		- ⏱ 10:05–10:42 · total 37m · 128k tok",
    "		- 💬 Round 1: Collision avoidance implemented and regression tests pass.",
    "		- 🔗 [Claude](claude://resume?session=example-session-id)",
    "	- DONE 🤖 Draft bilingual release notes",
    "		- ⏱ 10:45–11:02 · total 17m · 42k tok",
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
    "| `Status now: doing, capacity, up next` | Pop up a quick summary modal of current work and capacity |",
    "| `Set today's start / end of day` | Enter today's actual wake/end hours (e.g. `10:30`, `+1 02:30`) |",
    "| `Start Pomodoro` / `Start Pomodoro on task at cursor` | Start a standalone Pomodoro or bind the task line at cursor |",
    "| `Open today's daily note` | Open (or create per policy) today's daily note using the day cutoff |"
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
    zh ? "> 简体中文在前 · [Jump to English Guide](#english-guide)" : "> English first · [跳转到中文指南](#中文指南)",
    ""
  ];
  const body = zh ? [...zhSection, "", "---", "", ...enSection] : [...enSection, "", "---", "", ...zhSection];
  return [...header, ...body, ""].join("\n");
}

// src/ui/modals/journal-setup-modal.js
var _fallbackJournalPromptState = {};
function getSharedJournalPromptState(app) {
  const host = typeof window !== "undefined" ? window : _fallbackJournalPromptState;
  const store = host.__obSharedJournalPromptState || (host.__obSharedJournalPromptState = {});
  const key = app?.vault?.getName?.() || "__default__";
  return store[key] || (store[key] = { modalPromise: null, dismissedDay: "" });
}
var VaultTemplatePickerModal = class extends OB13.FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder(t("modals.type_template_path_or_note"));
  }
  getItems() {
    const files = this.app?.vault?.getMarkdownFiles?.() || [];
    return [...files].sort((a, b) => a.path.localeCompare(b.path));
  }
  getItemText(file) {
    return file.path;
  }
  onChooseItem(file) {
    this.onChoose?.(file);
  }
};
var SpiralJournalSetupModal = class extends OB13.Modal {
  constructor(app, plugin, { day = "", targetPath = "", initialPolicy = null, onResolve = null } = {}) {
    super(app);
    this.plugin = plugin;
    this.day = normalizeSpiralPromptDay(day);
    this.targetPath = targetPath;
    this.onResolve = onResolve;
    this._settled = false;
    this._userPickedPlacement = false;
    this._headings = [];
    this._hasAiToken = false;
    this._headingsReq = 0;
    const base = initialPolicy || plugin?.getJournalPolicy?.() || {};
    this.state = normalizeSpiralJournalPolicy(base, { legacyAutoCreate: plugin?.settings?.autoCreateJournal !== false });
    if (this.state.configured && base?.aiPlacement) this._userPickedPlacement = true;
  }
  noteExists() {
    return Boolean(this.targetPath && this.app?.vault?.getAbstractFileByPath?.(this.targetPath));
  }
  onOpen() {
    this.modalEl?.addClass?.("naut-jsetup");
    this.render();
    this.refreshHints();
  }
  onClose() {
    this.contentEl.empty();
    if (!this._settled) {
      this._settled = true;
      const shared = getSharedJournalPromptState(this.app);
      if (this.day && !this.noteExists()) shared.dismissedDay = this.day;
      this.onResolve?.({ saved: false, dismissed: true });
    }
  }
  settle(res) {
    if (this._settled) return;
    this._settled = true;
    this.onResolve?.(res);
    this.close();
  }
  async refreshHints({ autoSuggestPlaceholder = true } = {}) {
    const req = ++this._headingsReq;
    let raw = "";
    if (this.state.templateSource === "custom") {
      raw = this.state.templateText || "";
    } else if (this.state.templateSource === "file" || this.state.templateSource === "obsidian") {
      const p = this.state.templateSource === "file" ? this.state.templatePath : detectObsidianDailyTemplatePath(this.app);
      const f = p ? resolveSpiralTemplateFile(this.app, p) : null;
      if (f) {
        try {
          raw = await this.app.vault.read(f);
        } catch {
          raw = "";
        }
      }
    }
    if (req !== this._headingsReq) return;
    this._headings = spiralExtractHeadings(raw);
    this._hasAiToken = /\{\{\s*ai\s*\}\}|<!--\s*agent-deck:ai-anchor\s*-->/i.test(raw);
    if (autoSuggestPlaceholder && !this._userPickedPlacement && this.state.mode === "auto") {
      if (this._hasAiToken) this.state.aiPlacement = "placeholder";
      else if (this.state.aiPlacement === "placeholder") this.state.aiPlacement = "bottom";
    }
    this.renderPlacement();
  }
  render() {
    const el = this.contentEl;
    el.empty();
    const hasDeck = !!this.plugin?.agentDeck?.();
    const obsTpl = detectObsidianDailyTemplatePath(this.app);
    const exists = this.noteExists();
    const head = el.createDiv({ cls: "naut-jsetup-head" });
    head.createEl("h3", { text: exists ? t("modals.configure_daily_note_creation") : t("modals.today_s_daily_note_doesn") });
    head.createEl("p", {
      cls: "naut-jsetup-why",
      text: hasDeck ? t("modals.nautilus_spiral_uses_today_s") : t("modals.nautilus_spiral_needs_today_s")
    });
    if (this.targetPath) head.createDiv({ cls: "naut-jsetup-path", text: t("modals.today_s_note_path_tpl", { v0: this.targetPath }) });
    const s1 = el.createDiv({ cls: "naut-jsetup-sec" });
    s1.createDiv({ cls: "naut-jsetup-lbl", text: t("modals.1_when_today_s_note") });
    const grid = s1.createDiv({ cls: "naut-jsetup-choices" });
    const addChoice = (mode, title, desc) => {
      const b = grid.createEl("button", { cls: "naut-jsetup-choice" + (this.state.mode === mode ? " is-on" : ""), attr: { type: "button" } });
      b.createDiv({ cls: "naut-jsetup-choice-t", text: title });
      b.createDiv({ cls: "naut-jsetup-choice-d", text: desc });
      b.onclick = () => {
        if (this.state.mode !== mode) {
          this.state.mode = mode;
          this.render();
          this.refreshHints();
        }
      };
    };
    addChoice("auto", t("modals.create_automatically"), t("modals.create_today_s_note_using"));
    addChoice("manual", t("modals.i_ll_create_it_manually"), t("modals.don_t_pre_create_a"));
    if (this.state.mode === "auto") {
      const s2 = el.createDiv({ cls: "naut-jsetup-sec" });
      s2.createDiv({ cls: "naut-jsetup-lbl", text: t("modals.2_template_for_auto_created") });
      const seg = s2.createDiv({ cls: "naut-jsetup-seg" });
      const opts = [
        ["obsidian", obsTpl ? t("modals.obsidian_template_tpl", { v0: obsTpl }) : t("modals.obsidian_template_none")],
        ["file", t("modals.pick_vault_file")],
        ["custom", t("modals.custom_text")],
        ["none", t("modals.blank_default")]
      ];
      for (const [id, lbl] of opts) {
        const b = seg.createEl("button", { cls: "naut-jsetup-segbtn" + (this.state.templateSource === id ? " is-on" : ""), text: lbl, attr: { type: "button" } });
        b.onclick = () => {
          this.state.templateSource = id;
          this.render();
          this.refreshHints();
        };
      }
      if (this.state.templateSource === "obsidian") {
        s2.createDiv({ cls: "naut-jsetup-hint", text: obsTpl ? t("modals.reads_and_expands_tpl", { v0: obsTpl }) : t("modals.no_daily_notes_or_periodic") });
      } else if (this.state.templateSource === "file") {
        const row = s2.createDiv({ cls: "naut-jsetup-filerow" });
        const inp = row.createEl("input", { type: "text", value: this.state.templatePath, attr: { placeholder: t("modals.template_path_e_g_templates") } });
        inp.oninput = () => {
          this.state.templatePath = inp.value.trim();
          this.refreshHints();
        };
        const pick = row.createEl("button", { text: t("modals.choose_file"), attr: { type: "button" } });
        pick.onclick = () => new VaultTemplatePickerModal(this.app, (f) => {
          this.state.templatePath = f.path;
          this.render();
          this.refreshHints();
        }).open();
      } else if (this.state.templateSource === "custom") {
        const ta = s2.createEl("textarea", { cls: "naut-jsetup-ta", attr: { rows: "5", placeholder: t("modals.date_date_yyyy_mm_dd") } });
        ta.value = this.state.templateText || "";
        ta.oninput = () => {
          this.state.templateText = ta.value;
          this.refreshHints();
        };
        s2.createDiv({ cls: "naut-jsetup-hint", text: t("modals.supports_title_date_date_yyyy") });
      }
    }
    this._placeSec = el.createDiv({ cls: "naut-jsetup-sec" });
    this.renderPlacement();
    const foot = el.createDiv({ cls: "naut-jsetup-foot" });
    const later = foot.createEl("button", { text: exists ? t("modals.cancel") : t("modals.not_today"), attr: { type: "button" } });
    later.onclick = () => {
      const shared = getSharedJournalPromptState(this.app);
      if (this.day && !exists) shared.dismissedDay = this.day;
      this.settle({ saved: false, dismissed: true });
    };
    const ok = foot.createEl("button", {
      cls: "mod-cta",
      text: this.state.mode === "auto" ? exists ? t("modals.save_settings") : t("modals.save_create_today_s_note") : t("modals.remember_choice"),
      attr: { type: "button" }
    });
    ok.onclick = async () => {
      if (this.state.mode === "auto" && this.state.templateSource === "file" && !this.state.templatePath.trim()) this.state.templateSource = "none";
      const shared = getSharedJournalPromptState(this.app);
      shared.dismissedDay = "";
      const saved = await this.plugin?.updateJournalPolicy?.({ ...this.state, configured: true });
      this.settle({ saved: true, policy: saved || { ...this.state, configured: true } });
    };
  }
  renderPlacement() {
    const sec = this._placeSec;
    if (!sec) return;
    sec.empty();
    const hasDeck = !!this.plugin?.agentDeck?.();
    if (!hasDeck) {
      sec.style.display = "none";
      return;
    }
    sec.style.display = "";
    const step = this.state.mode === "auto" ? "3" : "2";
    sec.createDiv({
      cls: "naut-jsetup-lbl",
      text: this.state.mode === "auto" ? t("modals.where_should_agent_deck_s_tpl", { v0: step }) : t("modals.where_should_ai_logs_go_tpl", { v0: step })
    });
    const seg = sec.createDiv({ cls: "naut-jsetup-seg" });
    for (const [id, lbl] of [
      ["bottom", t("modals.bottom")],
      ["top", t("modals.top")],
      ["after-heading", t("modals.under_heading")],
      ["placeholder", this._hasAiToken ? t("modals.at_ai_detected") : t("modals.at_ai")]
    ]) {
      const b = seg.createEl("button", { cls: "naut-jsetup-segbtn" + (this.state.aiPlacement === id ? " is-on" : ""), text: lbl, attr: { type: "button" } });
      b.onclick = () => {
        this._userPickedPlacement = true;
        this.state.aiPlacement = id;
        this.renderPlacement();
      };
    }
    if (this.state.aiPlacement === "after-heading") {
      if (this._headings.length) {
        const sel = sec.createEl("select", { cls: "naut-jsetup-select" });
        if (!this.state.aiAnchorHeading) this.state.aiAnchorHeading = this._headings[0].raw;
        for (const h of this._headings) {
          const opt = sel.createEl("option", { value: h.raw, text: h.raw });
          if (h.raw === this.state.aiAnchorHeading || h.text === this.state.aiAnchorHeading) opt.selected = true;
        }
        sel.onchange = () => {
          this.state.aiAnchorHeading = sel.value;
        };
      } else {
        const inp = sec.createEl("input", { cls: "naut-jsetup-input", type: "text", value: this.state.aiAnchorHeading || "", attr: { placeholder: t("modals.heading_name_e_g_ai") } });
        inp.oninput = () => {
          this.state.aiAnchorHeading = inp.value.trim();
        };
      }
      sec.createDiv({ cls: "naut-jsetup-hint", text: t("modals.falls_back_to_the_bottom") });
    }
  }
};
async function openStandaloneJournalSetupModal(plugin, { day = "", targetPath = "", manualTrigger = false } = {}) {
  const app = plugin?.app;
  if (!app) return { saved: false, dismissed: false };
  const shared = getSharedJournalPromptState(app);
  if (shared.modalPromise) return shared.modalPromise;
  const dayKey = normalizeSpiralPromptDay(day);
  if (!manualTrigger && dayKey && normalizeSpiralPromptDay(shared.dismissedDay) === dayKey) return { saved: false, dismissed: true };
  const initialPolicy = plugin.getJournalPolicy?.();
  shared.modalPromise = new Promise((resolve) => {
    new SpiralJournalSetupModal(app, plugin, { day: dayKey, targetPath, initialPolicy, onResolve: resolve }).open();
  }).finally(() => {
    shared.modalPromise = null;
  });
  return shared.modalPromise;
}

// src/ui/settings/activity-section.js
var OB14 = __toESM(require("obsidian"), 1);

// src/host/unzstd.js
var dshUnzstd = (() => {
  var ab = ArrayBuffer;
  var u8 = Uint8Array;
  var u16 = Uint16Array;
  var i16 = Int16Array;
  var i32 = Int32Array;
  var slc = function(v, s, e) {
    if (u8.prototype.slice)
      return u8.prototype.slice.call(v, s, e);
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v.length)
      e = v.length;
    var n = new u8(e - s);
    n.set(v.subarray(s, e));
    return n;
  };
  var fill2 = function(v, n, s, e) {
    if (u8.prototype.fill)
      return u8.prototype.fill.call(v, n, s, e);
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v.length)
      e = v.length;
    for (; s < e; ++s)
      v[s] = n;
    return v;
  };
  var cpw = function(v, t2, s, e) {
    if (u8.prototype.copyWithin)
      return u8.prototype.copyWithin.call(v, t2, s, e);
    if (s == null || s < 0)
      s = 0;
    if (e == null || e > v.length)
      e = v.length;
    while (s < e) {
      v[t2++] = v[s++];
    }
  };
  var ec = [
    "invalid zstd data",
    "window size too large (>2046MB)",
    "invalid block type",
    "FSE accuracy too high",
    "match distance too far back",
    "unexpected EOF"
  ];
  var err = function(ind, msg, nt) {
    var e = new Error(msg || ec[ind]);
    e.code = ind;
    if (Error.captureStackTrace)
      Error.captureStackTrace(e, err);
    if (!nt)
      throw e;
    return e;
  };
  var rb = function(d, b, n) {
    var i = 0, o = 0;
    for (; i < n; ++i)
      o |= d[b++] << (i << 3);
    return o;
  };
  var b4 = function(d, b) {
    return (d[b] | d[b + 1] << 8 | d[b + 2] << 16 | d[b + 3] << 24) >>> 0;
  };
  var rzfh = function(dat, w) {
    var n3 = dat[0] | dat[1] << 8 | dat[2] << 16;
    if (n3 == 3126568 && dat[3] == 253) {
      var flg = dat[4];
      var ss = flg >> 5 & 1, cc = flg >> 2 & 1, df = flg & 3, fcf = flg >> 6;
      if (flg & 8)
        err(0);
      var bt = 6 - ss;
      var db = df == 3 ? 4 : df;
      var di = rb(dat, bt, db);
      bt += db;
      var fsb = fcf ? 1 << fcf : ss;
      var fss = rb(dat, bt, fsb) + (fcf == 1 && 256);
      var ws = fss;
      if (!ss) {
        var wb = 1 << 10 + (dat[5] >> 3);
        ws = wb + (wb >> 3) * (dat[5] & 7);
      }
      if (ws > 2145386496)
        err(1);
      var buf = new u8((w == 1 ? fss || ws : w ? 0 : ws) + 12);
      buf[0] = 1, buf[4] = 4, buf[8] = 8;
      return {
        b: bt + fsb,
        y: 0,
        l: 0,
        d: di,
        w: w && w != 1 ? w : buf.subarray(12),
        e: ws,
        o: new i32(buf.buffer, 0, 3),
        u: fss,
        c: cc,
        m: Math.min(131072, ws)
      };
    } else if ((n3 >> 4 | dat[3] << 20) == 25481893) {
      return b4(dat, 4) + 8;
    }
    err(0);
  };
  var msb = function(val) {
    var bits = 0;
    for (; 1 << bits <= val; ++bits)
      ;
    return bits - 1;
  };
  var rfse = function(dat, bt, mal) {
    var tpos = (bt << 3) + 4;
    var al = (dat[bt] & 15) + 5;
    if (al > mal)
      err(3);
    var sz = 1 << al;
    var probs = sz, sym = -1, re = -1, i = -1, ht = sz;
    var buf = new ab(512 + (sz << 2));
    var freq = new i16(buf, 0, 256);
    var dstate = new u16(buf, 0, 256);
    var nstate = new u16(buf, 512, sz);
    var bb1 = 512 + (sz << 1);
    var syms = new u8(buf, bb1, sz);
    var nbits = new u8(buf, bb1 + sz);
    while (sym < 255 && probs > 0) {
      var bits = msb(probs + 1);
      var cbt = tpos >> 3;
      var msk = (1 << bits + 1) - 1;
      var val = (dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (tpos & 7) & msk;
      var msk1fb = (1 << bits) - 1;
      var msv = msk - probs - 1;
      var sval = val & msk1fb;
      if (sval < msv)
        tpos += bits, val = sval;
      else {
        tpos += bits + 1;
        if (val > msk1fb)
          val -= msv;
      }
      freq[++sym] = --val;
      if (val == -1) {
        probs += val;
        syms[--ht] = sym;
      } else
        probs -= val;
      if (!val) {
        do {
          var rbt = tpos >> 3;
          re = (dat[rbt] | dat[rbt + 1] << 8) >> (tpos & 7) & 3;
          tpos += 2;
          sym += re;
        } while (re == 3);
      }
    }
    if (sym > 255 || probs)
      err(0);
    var sympos = 0;
    var sstep = (sz >> 1) + (sz >> 3) + 3;
    var smask = sz - 1;
    for (var s = 0; s <= sym; ++s) {
      var sf = freq[s];
      if (sf < 1) {
        dstate[s] = -sf;
        continue;
      }
      for (i = 0; i < sf; ++i) {
        syms[sympos] = s;
        do {
          sympos = sympos + sstep & smask;
        } while (sympos >= ht);
      }
    }
    if (sympos)
      err(0);
    for (i = 0; i < sz; ++i) {
      var ns = dstate[syms[i]]++;
      var nb = nbits[i] = al - msb(ns);
      nstate[i] = (ns << nb) - sz;
    }
    return [tpos + 7 >> 3, {
      b: al,
      s: syms,
      n: nbits,
      t: nstate
    }];
  };
  var rhu = function(dat, bt) {
    var i = 0, wc = -1;
    var buf = new u8(292), hb = dat[bt];
    var hw = buf.subarray(0, 256);
    var rc = buf.subarray(256, 268);
    var ri = new u16(buf.buffer, 268);
    if (hb < 128) {
      var _a = rfse(dat, bt + 1, 6), ebt = _a[0], fdt = _a[1];
      bt += hb;
      var epos = ebt << 3;
      var lb = dat[bt];
      if (!lb)
        err(0);
      var st1 = 0, st2 = 0, btr1 = fdt.b, btr2 = btr1;
      var fpos = (++bt << 3) - 8 + msb(lb);
      for (; ; ) {
        fpos -= btr1;
        if (fpos < epos)
          break;
        var cbt = fpos >> 3;
        st1 += (dat[cbt] | dat[cbt + 1] << 8) >> (fpos & 7) & (1 << btr1) - 1;
        hw[++wc] = fdt.s[st1];
        fpos -= btr2;
        if (fpos < epos)
          break;
        cbt = fpos >> 3;
        st2 += (dat[cbt] | dat[cbt + 1] << 8) >> (fpos & 7) & (1 << btr2) - 1;
        hw[++wc] = fdt.s[st2];
        btr1 = fdt.n[st1];
        st1 = fdt.t[st1];
        btr2 = fdt.n[st2];
        st2 = fdt.t[st2];
      }
      if (++wc > 255)
        err(0);
    } else {
      wc = hb - 127;
      for (; i < wc; i += 2) {
        var byte = dat[++bt];
        hw[i] = byte >> 4;
        hw[i + 1] = byte & 15;
      }
      ++bt;
    }
    var wes = 0;
    for (i = 0; i < wc; ++i) {
      var wt = hw[i];
      if (wt > 11)
        err(0);
      wes += wt && 1 << wt - 1;
    }
    var mb = msb(wes) + 1;
    var ts = 1 << mb;
    var rem = ts - wes;
    if (rem & rem - 1)
      err(0);
    hw[wc++] = msb(rem) + 1;
    for (i = 0; i < wc; ++i) {
      var wt = hw[i];
      ++rc[hw[i] = wt && mb + 1 - wt];
    }
    var hbuf = new u8(ts << 1);
    var syms = hbuf.subarray(0, ts), nb = hbuf.subarray(ts);
    ri[mb] = 0;
    for (i = mb; i > 0; --i) {
      var pv = ri[i];
      fill2(nb, i, pv, ri[i - 1] = pv + rc[i] * (1 << mb - i));
    }
    if (ri[0] != ts)
      err(0);
    for (i = 0; i < wc; ++i) {
      var bits = hw[i];
      if (bits) {
        var code = ri[bits];
        fill2(syms, i, code, ri[bits] = code + (1 << mb - bits));
      }
    }
    return [bt, {
      n: nb,
      b: mb,
      s: syms
    }];
  };
  var dllt = rfse(/* @__PURE__ */ new u8([
    81,
    16,
    99,
    140,
    49,
    198,
    24,
    99,
    12,
    33,
    196,
    24,
    99,
    102,
    102,
    134,
    70,
    146,
    4
  ]), 0, 6)[1];
  var dmlt = rfse(/* @__PURE__ */ new u8([
    33,
    20,
    196,
    24,
    99,
    140,
    33,
    132,
    16,
    66,
    8,
    33,
    132,
    16,
    66,
    8,
    33,
    68,
    68,
    68,
    68,
    68,
    68,
    68,
    68,
    36,
    9
  ]), 0, 6)[1];
  var doct = rfse(/* @__PURE__ */ new u8([
    32,
    132,
    16,
    66,
    102,
    70,
    68,
    68,
    68,
    68,
    36,
    73,
    2
  ]), 0, 5)[1];
  var b2bl = function(b, s) {
    var len = b.length, bl = new i32(len);
    for (var i = 0; i < len; ++i) {
      bl[i] = s;
      s += 1 << b[i];
    }
    return bl;
  };
  var llb = /* @__PURE__ */ new u8((/* @__PURE__ */ new i32([
    0,
    0,
    0,
    0,
    16843009,
    50528770,
    134678020,
    202050057,
    269422093
  ])).buffer, 0, 36);
  var llbl = /* @__PURE__ */ b2bl(llb, 0);
  var mlb = /* @__PURE__ */ new u8((/* @__PURE__ */ new i32([
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    16843009,
    50528770,
    117769220,
    185207048,
    252579084,
    16
  ])).buffer, 0, 53);
  var mlbl = /* @__PURE__ */ b2bl(mlb, 3);
  var dhu = function(dat, out, hu) {
    var len = dat.length, ss = out.length, lb = dat[len - 1], msk = (1 << hu.b) - 1, eb = -hu.b;
    if (!lb)
      err(0);
    var st = 0, btr = hu.b, pos = (len << 3) - 8 + msb(lb) - btr, i = -1;
    for (; pos > eb && i < ss; ) {
      var cbt = pos >> 3;
      var val = (dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (pos & 7);
      st = (st << btr | val) & msk;
      out[++i] = hu.s[st];
      pos -= btr = hu.n[st];
    }
    if (pos != eb || i + 1 != ss)
      err(0);
  };
  var dhu4 = function(dat, out, hu) {
    var bt = 6;
    var ss = out.length, sz1 = ss + 3 >> 2, sz2 = sz1 << 1, sz3 = sz1 + sz2;
    dhu(dat.subarray(bt, bt += dat[0] | dat[1] << 8), out.subarray(0, sz1), hu);
    dhu(dat.subarray(bt, bt += dat[2] | dat[3] << 8), out.subarray(sz1, sz2), hu);
    dhu(dat.subarray(bt, bt += dat[4] | dat[5] << 8), out.subarray(sz2, sz3), hu);
    dhu(dat.subarray(bt), out.subarray(sz3), hu);
  };
  var rzb = function(dat, st, out) {
    var _a;
    var bt = st.b;
    var b0 = dat[bt], btype = b0 >> 1 & 3;
    st.l = b0 & 1;
    var sz = b0 >> 3 | dat[bt + 1] << 5 | dat[bt + 2] << 13;
    var ebt = (bt += 3) + sz;
    if (btype == 1) {
      if (bt >= dat.length)
        return;
      st.b = bt + 1;
      if (out) {
        fill2(out, dat[bt], st.y, st.y += sz);
        return out;
      }
      return fill2(new u8(sz), dat[bt]);
    }
    if (ebt > dat.length)
      return;
    if (btype == 0) {
      st.b = ebt;
      if (out) {
        out.set(dat.subarray(bt, ebt), st.y);
        st.y += sz;
        return out;
      }
      return slc(dat, bt, ebt);
    }
    if (btype == 2) {
      var b3 = dat[bt], lbt = b3 & 3, sf = b3 >> 2 & 3;
      var lss = b3 >> 4, lcs = 0, s4 = 0;
      if (lbt < 2) {
        if (sf & 1)
          lss |= dat[++bt] << 4 | (sf & 2 && dat[++bt] << 12);
        else
          lss = b3 >> 3;
      } else {
        s4 = sf;
        if (sf < 2)
          lss |= (dat[++bt] & 63) << 4, lcs = dat[bt] >> 6 | dat[++bt] << 2;
        else if (sf == 2)
          lss |= dat[++bt] << 4 | (dat[++bt] & 3) << 12, lcs = dat[bt] >> 2 | dat[++bt] << 6;
        else
          lss |= dat[++bt] << 4 | (dat[++bt] & 63) << 12, lcs = dat[bt] >> 6 | dat[++bt] << 2 | dat[++bt] << 10;
      }
      ++bt;
      var buf = out ? out.subarray(st.y, st.y + st.m) : new u8(st.m);
      var spl = buf.length - lss;
      if (lbt == 0)
        buf.set(dat.subarray(bt, bt += lss), spl);
      else if (lbt == 1)
        fill2(buf, dat[bt++], spl);
      else {
        var hu = st.h;
        if (lbt == 2) {
          var hud = rhu(dat, bt);
          lcs += bt - (bt = hud[0]);
          st.h = hu = hud[1];
        } else if (!hu)
          err(0);
        (s4 ? dhu4 : dhu)(dat.subarray(bt, bt += lcs), buf.subarray(spl), hu);
      }
      var ns = dat[bt++];
      if (ns) {
        if (ns == 255)
          ns = (dat[bt++] | dat[bt++] << 8) + 32512;
        else if (ns > 127)
          ns = ns - 128 << 8 | dat[bt++];
        var scm = dat[bt++];
        if (scm & 3)
          err(0);
        var dts = [dmlt, doct, dllt];
        for (var i = 2; i > -1; --i) {
          var md = scm >> (i << 1) + 2 & 3;
          if (md == 1) {
            var rbuf = new u8([0, 0, dat[bt++]]);
            dts[i] = {
              s: rbuf.subarray(2, 3),
              n: rbuf.subarray(0, 1),
              t: new u16(rbuf.buffer, 0, 1),
              b: 0
            };
          } else if (md == 2) {
            _a = rfse(dat, bt, 9 - (i & 1)), bt = _a[0], dts[i] = _a[1];
          } else if (md == 3) {
            if (!st.t)
              err(0);
            dts[i] = st.t[i];
          }
        }
        var _b = st.t = dts, mlt = _b[0], oct = _b[1], llt = _b[2];
        var lb = dat[ebt - 1];
        if (!lb)
          err(0);
        var spos = (ebt << 3) - 8 + msb(lb) - llt.b, cbt = spos >> 3, oubt = 0;
        var lst = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << llt.b) - 1;
        cbt = (spos -= oct.b) >> 3;
        var ost = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << oct.b) - 1;
        cbt = (spos -= mlt.b) >> 3;
        var mst = (dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << mlt.b) - 1;
        for (++ns; --ns; ) {
          var llc = llt.s[lst];
          var lbtr = llt.n[lst];
          var mlc = mlt.s[mst];
          var mbtr = mlt.n[mst];
          var ofc = oct.s[ost];
          var obtr = oct.n[ost];
          cbt = (spos -= ofc) >> 3;
          var ofp = 1 << ofc;
          var off = ofp + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16 | dat[cbt + 3] << 24) >>> (spos & 7) & ofp - 1);
          cbt = (spos -= mlb[mlc]) >> 3;
          var ml = mlbl[mlc] + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (spos & 7) & (1 << mlb[mlc]) - 1);
          cbt = (spos -= llb[llc]) >> 3;
          var ll = llbl[llc] + ((dat[cbt] | dat[cbt + 1] << 8 | dat[cbt + 2] << 16) >> (spos & 7) & (1 << llb[llc]) - 1);
          cbt = (spos -= lbtr) >> 3;
          lst = llt.t[lst] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << lbtr) - 1);
          cbt = (spos -= mbtr) >> 3;
          mst = mlt.t[mst] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << mbtr) - 1);
          cbt = (spos -= obtr) >> 3;
          ost = oct.t[ost] + ((dat[cbt] | dat[cbt + 1] << 8) >> (spos & 7) & (1 << obtr) - 1);
          if (off > 3) {
            st.o[2] = st.o[1];
            st.o[1] = st.o[0];
            st.o[0] = off -= 3;
          } else {
            var idx = off - (ll != 0);
            if (idx) {
              off = idx == 3 ? st.o[0] - 1 : st.o[idx];
              if (idx > 1)
                st.o[2] = st.o[1];
              st.o[1] = st.o[0];
              st.o[0] = off;
            } else
              off = st.o[0];
          }
          for (var i = 0; i < ll; ++i) {
            buf[oubt + i] = buf[spl + i];
          }
          oubt += ll, spl += ll;
          var stin = oubt - off;
          if (stin < 0) {
            var len = -stin;
            var bs = st.e + stin;
            if (len > ml)
              len = ml;
            for (var i = 0; i < len; ++i) {
              buf[oubt + i] = st.w[bs + i];
            }
            oubt += len, ml -= len, stin = 0;
          }
          for (var i = 0; i < ml; ++i) {
            buf[oubt + i] = buf[stin + i];
          }
          oubt += ml;
        }
        if (oubt != spl) {
          while (spl < buf.length) {
            buf[oubt++] = buf[spl++];
          }
        } else
          oubt = buf.length;
        if (out)
          st.y += oubt;
        else
          buf = slc(buf, 0, oubt);
      } else if (out) {
        st.y += lss;
        if (spl) {
          for (var i = 0; i < lss; ++i) {
            buf[i] = buf[spl + i];
          }
        }
      } else if (spl)
        buf = slc(buf, spl);
      st.b = ebt;
      return buf;
    }
    err(2);
  };
  var cct = function(bufs, ol) {
    if (bufs.length == 1)
      return bufs[0];
    var buf = new u8(ol);
    for (var i = 0, b = 0; i < bufs.length; ++i) {
      var chk = bufs[i];
      buf.set(chk, b);
      b += chk.length;
    }
    return buf;
  };
  function decompress(dat, buf) {
    var bufs = [], nb = +!buf;
    var bt = 0, ol = 0;
    for (; dat.length; ) {
      var st = rzfh(dat, nb || buf);
      if (typeof st == "object") {
        if (nb) {
          buf = null;
          if (st.w.length == st.u) {
            bufs.push(buf = st.w);
            ol += st.u;
          }
        } else {
          bufs.push(buf);
          st.e = 0;
        }
        for (; !st.l; ) {
          var blk = rzb(dat, st, buf);
          if (!blk)
            err(5);
          if (buf)
            st.e = st.y;
          else {
            bufs.push(blk);
            ol += blk.length;
            cpw(st.w, 0, blk.length);
            st.w.set(blk, st.w.length - blk.length);
          }
        }
        bt = st.b + st.c * 4;
      } else
        bt = st;
      dat = dat.subarray(bt);
    }
    return cct(bufs, ol);
  }
  return decompress;
})();

// src/host/ai-usage.js
function codexHome(host = defaultHost) {
  const home = host.homedir();
  return host.env("CODEX_HOME") || (home ? host.pathJoin(home, ".codex") : "");
}
function resetFromText(text, at) {
  const m = /resets\s+(?:([A-Z][a-z]{2})\s+(\d{1,2}),?\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(String(text || ""));
  if (!m) return 0;
  const h = +m[3] % 12 + (/pm/i.test(m[5]) ? 12 : 0);
  const dt = new Date(at);
  dt.setHours(h, +(m[4] || 0), 0, 0);
  const mon = m[1] ? "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[1].toLowerCase()) / 3 : -1;
  if (mon >= 0 && Number.isInteger(mon)) {
    dt.setMonth(mon, +m[2]);
    if (dt.getTime() < at) dt.setFullYear(dt.getFullYear() + 1);
  } else if (!m[1] && dt.getTime() <= at) {
    dt.setDate(dt.getDate() + 1);
  }
  return dt.getTime();
}
function dshApiPorts(cfg, host = defaultHost) {
  return host.listDshPorts(cfg);
}
function dshApiGet(port, urlPath, timeout = 8e3, host = defaultHost) {
  return host.httpGetLocalJson(port, urlPath, timeout);
}
async function dshApiDay(port, cfg, key, host = defaultHost) {
  const m = /^(\d{4})[_-](\d{2})[_-](\d{2})$/.exec(key);
  if (!m) return null;
  const cutoff = Number.isFinite(cfg.dayCutoff) ? cfg.dayCutoff : 8;
  const from = new Date(+m[1], +m[2] - 1, +m[3], Math.floor(cutoff), Math.round(cutoff % 1 * 60)).getTime();
  const to = from + 864e5 - 1;
  const snap = await dshApiGet(port, `/api/token-usage-stats?from=${from}&to=${to}&granularity=hour`, 8e3, host);
  const totals = snap.totals || {};
  const out = totals.outputTokens || 0;
  const fresh = (totals.uncachedInputTokens || 0) + (totals.cacheWriteTokens || 0);
  const cached = totals.cacheReadTokens || 0;
  if (!(out || fresh || cached || totals.requestCount)) return null;
  const mid = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  const segs = [];
  for (const b of snap.series || []) {
    const u = b.totals || {};
    if (!((u.outputTokens || 0) + (u.uncachedInputTokens || 0) + (u.cacheReadTokens || 0))) continue;
    const at = Math.max(cutoff * 60, Math.min(cutoff * 60 + 1439, (b.startTime + 18e5 - mid) / 6e4));
    segs.push([at, at + 1]);
  }
  const wall = segs.length;
  const models = {};
  for (const x of snap.models || []) models[x.model] = (models[x.model] || 0) + (x.totals && x.totals.outputTokens || 0);
  const list = (snap.topSessions || []).map((x) => {
    const u = x.totals || {};
    const at = aiDay(x.lastTime || from, cfg).t;
    return {
      sid: x.id,
      agent: "dsh",
      dir: "DeepSeek Harness",
      cwd: "",
      app: "dsh",
      title: x.title || "",
      text: "",
      min: 0,
      out: u.outputTokens || 0,
      fresh: (u.uncachedInputTokens || 0) + (u.cacheWriteTokens || 0),
      cached: u.cacheReadTokens || 0,
      segs: [[at, at + 1]]
    };
  });
  const ds = {
    wall,
    agent: wall,
    out,
    fresh,
    cached,
    segs: segs.map(([a, b]) => [Math.round(a), Math.round(b)]),
    calls: totals.requestCount || 0,
    prompts: 0,
    models
  };
  return {
    wall,
    agent: wall,
    sessions: list.length,
    prompts: 0,
    calls: totals.requestCount || 0,
    out,
    fresh,
    cached,
    segs: ds.segs,
    proj: { "DeepSeek Harness": { min: wall, out, agents: { dsh: wall } } },
    models,
    list,
    by: { dsh: ds }
  };
}
var AiUsage = class _AiUsage {
  constructor(cfg, host = defaultHost) {
    this.cfg = cfg;
    this.host = host;
    this.live = /* @__PURE__ */ new Map();
    this.subs = /* @__PURE__ */ new Map();
    this.files = /* @__PURE__ */ new Map();
    this.titles = /* @__PURE__ */ new Map();
    this.dshApi = /* @__PURE__ */ new Map();
    this._dshApiKeys = /* @__PURE__ */ new Set();
    this._dshPort = 0;
  }
  async fetchDshApi(days) {
    if (!days.length || !this.host.capabilities.hasHttp) return /* @__PURE__ */ new Set();
    const ports = await dshApiPorts(this.cfg, this.host);
    if (this._dshPort && !ports.includes(this._dshPort)) ports.unshift(this._dshPort);
    let port = 0;
    for (const p of ports) {
      try {
        await dshApiGet(p, `/api/token-usage-stats?from=${Date.now() - 36e5}&to=${Date.now()}&granularity=hour`, 5e3, this.host);
        port = p;
        break;
      } catch {
      }
    }
    if (!port) {
      this._dshPort = 0;
      return /* @__PURE__ */ new Set();
    }
    this._dshPort = port;
    const touched = /* @__PURE__ */ new Set();
    for (const key of days) {
      try {
        const day = await dshApiDay(port, this.cfg, key, this.host);
        if (day) {
          this.dshApi.set(key, day);
          this._dshApiKeys.add(key);
          touched.add(key);
        }
      } catch {
      }
    }
    return touched;
  }
  dshDays(n) {
    const today = aiDay(Date.now(), this.cfg).key, out = [];
    for (let i = 0; i < n; i++) {
      const key = aiDay(Date.now() - i * 864e5, this.cfg).key;
      if (key === today || !this._dshApiKeys.has(key)) out.push(key);
    }
    return out;
  }
  stale(agent, ms) {
    if (agent === aiPrimary(this.cfg)) return false;
    const now = Date.now();
    if (!this._todayAt || now - this._todayAt > 6e4) {
      this._todayKey = aiDay(now, this.cfg).key;
      this._freshKey = aiDay(now - AI_FRESH_DAYS * 864e5, this.cfg).key;
      this._todayAt = now;
    }
    return aiDay(ms, this.cfg).key < this._freshKey;
  }
  static roots(cfg, host = defaultHost) {
    if (!host.capabilities.localAiScan) return [];
    const home = host.homedir();
    if (!home) return [];
    const dshHome = host.env("DSH_HOME") || host.pathJoin(home, ".dsh");
    const r = [
      [host.pathJoin(home, ".claude/projects"), "claude"],
      [host.pathJoin(home, ".config/claude/projects"), "claude"]
    ];
    for (const d of host.env("CLAUDE_CONFIG_DIR").split(",").filter(Boolean)) r.push([host.pathJoin(d, "projects"), "claude"]);
    const cHome = codexHome(host);
    r.push(
      [host.pathJoin(cHome, "sessions"), "codex"],
      [host.pathJoin(cHome, "archived_sessions"), "codex"],
      [host.pathJoin(home, ".workbuddy/projects"), "workbuddy"],
      [host.pathJoin(dshHome, "sessions"), "dsh"],
      [host.pathJoin(home, ".gemini/antigravity/brain"), "antigravity"]
    );
    const on = new Set(aiOn(cfg)), seen = /* @__PURE__ */ new Set();
    return r.filter(([d, a]) => on.has(a) && !seen.has(d) && seen.add(d));
  }
  static async codexArchived(host = defaultHost) {
    const out = /* @__PURE__ */ new Set();
    if (!host.capabilities.localAiScan) return out;
    let names = [];
    try {
      names = await host.readdir(host.pathJoin(codexHome(host), "archived_sessions"));
    } catch {
    }
    for (const f of names) {
      const m = /([0-9a-f]{8}-[0-9a-f-]{27})\.jsonl$/.exec(f);
      if (m) out.add(m[1]);
    }
    return out;
  }
  async codexTitles() {
    if (!this.host.capabilities.localAiScan) return;
    const p = this.host.pathJoin(codexHome(this.host), "session_index.jsonl");
    try {
      const st = await this.host.stat(p);
      if (!st || st.mtimeMs === this._idxAt) return;
      this._idxAt = st.mtimeMs;
      for (const line of splitLines(await this.host.readTextFile(p))) {
        if (!line) continue;
        try {
          const d = JSON.parse(line);
          if (d.id && d.thread_name) this.titles.set(d.id, String(d.thread_name));
        } catch {
        }
      }
    } catch {
    }
  }
  liveOf(sid, agent, ms) {
    let v = this.live.get(sid);
    if (!v) this.live.set(sid, v = { agent, at: 0, state: "run", step: "", todo: null, turns: 0, _waitReply: false });
    if (ms < v.at) return null;
    v.at = ms;
    return v;
  }
  bumpTurn(v) {
    if (!v) return;
    if (!v.turns || v._waitReply !== true) {
      v.turns = (v.turns || 0) + 1;
      v._waitReply = true;
    }
  }
  endTurn(v) {
    if (v) v._waitReply = false;
  }
  liveClaude(d, sid, ms) {
    const v = this.liveOf(sid, "claude", ms);
    if (!v) return;
    if (d.isApiErrorMessage && d.error === "rate_limit") {
      const q = d.quotaLimits || (d.apiErrorParams || {}).rate_limit_info || {};
      const text = (Array.isArray(d.message && d.message.content) ? d.message.content : []).map((b) => b.text || "").join("");
      v.state = "limit";
      v.resets = q.resetsAt ? q.resetsAt < 1e12 ? q.resetsAt * 1e3 : q.resetsAt : resetFromText(text, ms);
      v.week = q.rateLimitType ? /seven_day|week/.test(q.rateLimitType) : /weekly/i.test(text);
      return;
    }
    if (d.isApiErrorMessage) {
      const text = (Array.isArray(d.message && d.message.content) ? d.message.content : []).map((b) => b.text || "").join("");
      v.state = "error";
      v.err = text.replace(/\s+/g, " ").replace(/^API Error:\s*/, "").trim().slice(0, 80) || d.error || "";
      return;
    }
    const c = d.message && d.message.content;
    if (d.type === "user") {
      const stopped = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("") : "";
      v.state = /^\s*\[Request interrupted/.test(stopped) ? "wait" : "run";
      if (aiIsPrompt(d)) this.bumpTurn(v);
      return;
    }
    this.endTurn(v);
    const stop = d.message && d.message.stop_reason;
    v.state = stop === "end_turn" || stop === "stop_sequence" ? "wait" : "run";
    for (const b of Array.isArray(c) ? c : []) {
      if (b.type !== "tool_use") continue;
      const i = b.input || {};
      if (b.name === "TodoWrite" && Array.isArray(i.todos)) v.todo = todoOf(i.todos.map((tk) => [tk.status, tk.activeForm || tk.content]));
      else if (b.name === "TaskCreate") {
        const tk = v.tasks || (v.tasks = { seq: 0, list: [] });
        const id = String(i.id || i.taskId || ++tk.seq);
        const label = String(i.activeForm || i.subject || i.title || i.content || i.description || "").replace(/\s+/g, " ").trim().slice(0, 36);
        tk.list.push({ id, status: String(i.status || "pending"), label });
        v.todo = this.taskTodo(tk);
      } else if (b.name === "TaskUpdate" && (i.taskId != null || i.id != null)) {
        const tk = v.tasks || (v.tasks = { seq: 0, list: [] });
        const rawId = String(i.taskId ?? i.id);
        let item = tk.list.find((x) => x.id === rawId);
        if (!item && /^\d+$/.test(rawId)) item = tk.list[+rawId - 1];
        if (!item) {
          item = { id: rawId, status: "pending", label: "" };
          tk.list.push(item);
        }
        if (i.status) item.status = String(i.status);
        const label = String(i.activeForm || i.subject || i.title || i.content || "").replace(/\s+/g, " ").trim().slice(0, 36);
        if (label) item.label = label;
        v.todo = this.taskTodo(tk);
      } else v.step = aiStep(b.name, i);
    }
  }
  taskTodo(tk) {
    const alive = (tk.list || []).filter((x) => x.status !== "deleted" && x.status !== "cancelled");
    if (!alive.length) return null;
    const done = alive.filter((x) => x.status === "completed" || x.status === "done").length;
    const curItem = alive.find((x) => x.status === "in_progress") || alive.find((x) => x.status !== "completed" && x.status !== "done");
    return { done, total: alive.length, cur: curItem ? curItem.label || "" : "" };
  }
  liveCodex(d, p, sid, ms) {
    const v = this.liveOf(sid, "codex", ms);
    if (!v) return;
    if (d.type === "event_msg") {
      if (p.type === "task_complete" || p.type === "turn_aborted") {
        v.state = "wait";
        this.endTurn(v);
      } else if (p.type === "error") {
        v.state = "error";
        v.err = String(p.message || "").replace(/\s+/g, " ").trim().slice(0, 80);
      } else if (p.type === "task_started" || p.type === "user_message") v.state = "run";
      return;
    }
    if (p.type === "message" && p.role === "assistant") {
      this.endTurn(v);
      return;
    }
    if (p.type !== "function_call" && p.type !== "custom_tool_call" && p.type !== "local_shell_call") return;
    v.state = "run";
    this.endTurn(v);
    let a = {};
    try {
      a = typeof p.arguments === "string" ? JSON.parse(p.arguments) : p.arguments || p.action || {};
    } catch {
    }
    v.step = aiStep(p.name || p.type, a);
  }
  async readNew(p, agent, st, touched) {
    if (agent === "dsh") return this.readDsh(p, st, touched);
    let fc = this.files.get(p);
    if (!fc || st.size < fc.size) {
      this.files.set(p, fc = {
        size: 0,
        offset: 0,
        days: /* @__PURE__ */ new Map(),
        msgs: /* @__PURE__ */ new Map(),
        titles: /* @__PURE__ */ new Map(),
        agent,
        sid: (/([0-9a-f]{8}-[0-9a-f-]{27})/i.exec(p) || [])[1] || this.host.pathBasename(p, ".jsonl")
      });
      fc.id = fc.sid;
      const sm = agent === "claude" && /([0-9a-f]{8}-[0-9a-f-]{27})[\\/]subagents[\\/]agent-([^\\/]+)\.jsonl$/.exec(p);
      if (sm) {
        fc.sid = fc.id = sm[1];
        fc.sub = sm[2];
      }
      if (agent === "codex") {
        for (const [q, o] of this.files) if (q !== p && o.agent === "codex" && o.id === fc.id) this.files.delete(q);
      }
    }
    const buf = await this.host.readFileTailBuffer(p, fc.offset, st.size - fc.offset);
    fc.size = st.size;
    const end = buf.lastIndexOf(10);
    if (end < 0) return;
    fc.offset += end + 1;
    const lines = splitLines(buf.toString("utf8", 0, end));
    for (let i = 0; i < lines.length; i++) {
      this.ingest(lines[i], fc, touched);
      if (i % 3e3 === 2999) await new Promise((r) => setTimeout(r, 0));
    }
  }
  async scan(since = 0) {
    if (!this.host.capabilities.localAiScan) return /* @__PURE__ */ new Set();
    const touched = /* @__PURE__ */ new Set();
    const walk = async (dir, depth, agent) => {
      let ents;
      try {
        ents = await this.host.readdir(dir, { withFileTypes: true });
      } catch {
        return [];
      }
      const out = [];
      for (const e of ents) {
        if (agent === "antigravity" && e.isDirectory() && /^(steps|chunks|browser_sandbox|scratch|media)$/.test(e.name)) continue;
        const p = this.host.pathJoin(dir, e.name);
        if (e.isDirectory() && depth < 4) out.push(...await walk(p, depth + 1, agent));
        else if (e.isFile() && (agent === "antigravity" ? e.name === "transcript.jsonl" : /\.jsonl(\.zstd|\.zst)?$/.test(e.name))) out.push(p);
      }
      return out;
    };
    if (aiOn(this.cfg).includes("codex")) await this.codexTitles();
    for (const [root, agent] of _AiUsage.roots(this.cfg, this.host)) {
      for (const p of await walk(root, 0, agent)) {
        let st;
        try {
          st = await this.host.stat(p);
        } catch {
          continue;
        }
        if (!st) continue;
        const fc = this.files.get(p);
        if (!fc && (st.mtimeMs < since || this.stale(agent, st.mtimeMs))) continue;
        if (fc && st.size === fc.size) continue;
        await this.readNew(p, agent, st, touched);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    return touched;
  }
  touchSess(fc, touched, ms, sid, cwd, app) {
    const { key, t: tMin } = aiDay(ms, this.cfg);
    touched.add(key);
    let day = fc.days.get(key);
    if (!day) fc.days.set(key, day = { sess: /* @__PURE__ */ new Map(), prompts: 0 });
    let s = day.sess.get(sid);
    if (!s) day.sess.set(sid, s = { proj: aiProject(cwd, this.host.homedir()), cwd: cwd || "", app: app || "", agent: fc.agent, ts: [], text: "" });
    s.ts.push(tMin);
    return { key, day, s };
  }
  addPrompt(day, s, text) {
    day.prompts++;
    if (s.text.length < 300) s.text += (s.text ? " / " : "") + text.replace(/\s+/g, " ").slice(0, 300 - s.text.length);
  }
  ingestWorkbuddy(line, fc, touched) {
    if (!line) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    if (d.type === "ai-title") {
      if (d.aiTitle) fc.titles.set(fc.sid, d.aiTitle);
      return;
    }
    if (!["message", "reasoning", "function_call", "function_call_result"].includes(d.type) || !+d.timestamp || this.stale("workbuddy", +d.timestamp)) return;
    const { key, day, s } = this.touchSess(fc, touched, +d.timestamp, fc.sid, d.cwd, "workbuddy");
    const lv = this.liveOf(fc.sid, "workbuddy", +d.timestamp);
    if (lv) lv.state = d.type === "message" && d.role === "assistant" ? "wait" : "run";
    if (d.type === "message" && d.role === "user") {
      const text = (Array.isArray(d.content) ? d.content : []).filter((b) => b && b.type === "input_text").map((b) => b.text || "").join("").replace(/<system-reminder[\s\S]*?<\/system-reminder>/g, "").trim();
      if (text) {
        this.addPrompt(day, s, text);
        this.bumpTurn(lv);
      }
    } else if (d.type === "message" && d.role === "assistant") {
      this.endTurn(lv);
    } else if (d.type === "function_call" && lv) {
      this.endTurn(lv);
      lv.step = aiStep(d.name, d.arguments || d.input || {});
    }
    const pd = d.providerData || {}, u = pd.usage;
    if (u && pd.messageId) {
      const cached = (u.inputTokensDetails || []).reduce((k, x) => k + (x && x.cached_tokens || 0), 0);
      fc.msgs.set("wb:" + pd.messageId, {
        key,
        sid: fc.sid,
        proj: s.proj,
        model: pd.requestModelName || pd.model,
        out: u.outputTokens || 0,
        fresh: Math.max(0, (u.inputTokens || 0) - cached),
        cached
      });
    }
  }
  async readDsh(p, st, touched) {
    let fc = this.files.get(p);
    if (!fc || st.size < fc.size) {
      const dir = this.host.pathBasename(this.host.pathDirname(p));
      const base = this.host.pathBasename(p).replace(/\.jsonl(\.zstd|\.zst)?$/, "");
      const sid = /^session-/.test(dir) ? dir : (/([0-9a-f]{8}-[0-9a-f-]{27})/.exec(base) || [])[1] || base;
      this.files.set(p, fc = { size: 0, offset: 0, days: /* @__PURE__ */ new Map(), msgs: /* @__PURE__ */ new Map(), titles: /* @__PURE__ */ new Map(), agent: "dsh", sid, id: sid, cwd: "", app: "dsh" });
    }
    let text;
    try {
      const rawBuf = await this.host.readFileBuffer(p);
      text = /\.(?:zst|zstd)$/i.test(p) ? Buffer.from(dshUnzstd(rawBuf)).toString("utf8") : rawBuf.toString("utf8");
    } catch {
      return;
    }
    fc.size = st.size;
    fc.days = /* @__PURE__ */ new Map();
    fc.msgs = /* @__PURE__ */ new Map();
    fc.titles = /* @__PURE__ */ new Map();
    fc.cwd = "";
    this.live.delete(fc.sid);
    const lines = splitLines(text);
    for (let i = 0; i < lines.length; i++) {
      this.ingestDsh(lines[i], fc, touched);
      if (i % 2e3 === 1999) await new Promise((r) => setTimeout(r, 0));
    }
  }
  ingestDsh(line, fc, touched) {
    if (!line) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    const typ = d.type, data = d.data || {}, ms = +d.time || 0;
    if (typ === "session") {
      fc.sid = fc.id = d.id || fc.sid;
      fc.cwd = d.cwd || fc.cwd;
      fc.app = "dsh";
      fc.createdAt = d.createdAt || fc.createdAt;
      return;
    }
    if (!ms) return;
    if (typ === "session/title") {
      const title = data.title;
      if (title) fc.titles.set(fc.sid, String(title));
      return;
    }
    if (!DSH_TOUCH.has(typ) || this.stale("dsh", ms)) return;
    const { key, day, s } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd, "dsh");
    const v = this.liveOf(fc.sid, "dsh", ms);
    if (typ === "user/message") {
      const content = data.message ? data.message.content : data.content;
      const text = (Array.isArray(content) ? content : []).filter((b) => b && b.type === "text").map((b) => b.text || "").join("").trim();
      if (text && data.source && data.source.kind === "user") {
        this.addPrompt(day, s, text);
        if (v) {
          v.state = "run";
          this.bumpTurn(v);
        }
      }
      return;
    }
    if (typ === "turn/start" || typ === "step/start") {
      if (v) {
        v.state = "run";
        v.err = "";
      }
      return;
    }
    if (typ === "tool/call") {
      if (!v) return;
      v.state = "run";
      this.endTurn(v);
      let a = {};
      try {
        a = typeof data.arguments === "string" ? JSON.parse(data.arguments) : data.arguments || {};
      } catch {
      }
      v.step = aiStep(data.name, a);
      return;
    }
    if (typ === "assistant/message") {
      const msg = data.message || {};
      if (v) {
        v.state = "run";
        this.endTurn(v);
        for (const b of Array.isArray(msg.content) ? msg.content : []) if (b.type === "tool-call" || b.type === "tool_use") v.step = aiStep(b.name, b.arguments || b.input);
      }
      const model = msg.source && msg.source.model || fc.model;
      if (model) fc.model = model;
      const u = data.usage;
      if (!u || !(u.outputTokens || u.inputTokens || u.cacheReadTokens || u.cacheWriteTokens)) return;
      const id = msg.id || `dsh:${fc.sid}:${d.seq ?? fc.msgs.size}`;
      fc.msgs.set("dsh:" + id, {
        key,
        sid: fc.sid,
        proj: s.proj,
        model,
        out: u.outputTokens || 0,
        fresh: (u.inputTokens || 0) + (u.cacheWriteTokens || 0),
        cached: u.cacheReadTokens || 0
      });
      return;
    }
    if (typ === "turn/end") {
      if (!v) return;
      this.endTurn(v);
      const reason = data.reason || {};
      v.state = reason.kind === "error" ? "error" : "wait";
      v.err = reason.kind === "error" ? String(reason.error && reason.error.message || "").slice(0, 120) : "";
      v.todo = null;
    }
  }
  ingestAntigravity(line, fc, touched) {
    if (!line) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    const ms = Date.parse(d.created_at || d.timestamp || "") || 0;
    if (!ms || d.type !== "USER_INPUT" && d.type !== "PLANNER_RESPONSE" && d.type !== "TOOL_RESPONSE" || this.stale("antigravity", ms)) return;
    if (d.type === "PLANNER_RESPONSE" && !fc.cwd && Array.isArray(d.tool_calls)) {
      for (const tc of d.tool_calls) {
        const a = tc.args || tc.arguments || {};
        const fp = a.Path || a.TargetFile || a.DirectoryPath || "";
        if (typeof fp === "string" && isAbsPath(fp)) {
          const clean = normPath(fp).replace(/\/+$/, "");
          fc.cwd = clean.includes("/") ? clean.slice(0, clean.lastIndexOf("/")) : clean;
          break;
        }
      }
    }
    const { key, day, s } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd || "Antigravity", "antigravity");
    const v = this.liveOf(fc.sid, "antigravity", ms);
    if (d.type === "USER_INPUT") {
      const raw = String(d.content || "");
      const ur = /<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i.exec(raw);
      const text = (ur ? ur[1] : raw.replace(/<CONTEXT_SUMMARY>[\s\S]*?<\/CONTEXT_SUMMARY>/gi, "").replace(/<system-reminder[\s\S]*?<\/system-reminder>/gi, "")).trim();
      if (text) {
        if (!fc.titles.has(fc.sid)) fc.titles.set(fc.sid, text.split(/\r?\n/).find((l) => l.trim())?.trim().slice(0, 60) || text.slice(0, 60));
        this.addPrompt(day, s, text);
        fc._inChars = (fc._inChars || 0) + text.length;
        if (v) {
          v.state = "run";
          v.step = t("ai.thinking");
          this.bumpTurn(v);
        }
      }
      return;
    }
    if (d.type === "PLANNER_RESPONSE") {
      const calls = Array.isArray(d.tool_calls) ? d.tool_calls : [];
      if (v) {
        this.endTurn(v);
        if (calls.length) {
          const ask = calls.find((c) => /ask_question|notify_user/i.test(c.name || ""));
          if (ask) {
            v.state = "wait";
            v.step = t("ai.waiting_for_your_answer");
          } else {
            v.state = "run";
            const last = calls[calls.length - 1], n = String(last.name || "").replace(/^default_api:/, ""), a = last.args || last.arguments || {};
            if (n === "run_command") v.step = aiStep("Bash", { description: a.toolSummary || a.CommandLine });
            else if (n === "edit_file" || n === "replace_file_content" || n === "multi_replace_file_content") v.step = aiStep("Edit", { path: a.Path || a.TargetFile });
            else if (n === "write_file" || n === " write_to_file") v.step = aiStep("Write", { path: a.Path || a.TargetFile });
            else if (n === "read_file" || n === "view_file") v.step = aiStep("Read", { path: a.Path || a.AbsolutePath });
            else v.step = aiStep(n, a);
          }
        } else {
          v.state = "wait";
          v.step = "";
        }
      }
      const outChars = String(d.content || "").length + String(d.thinking || "").length + calls.reduce((n, tc) => n + JSON.stringify(tc.args || tc.arguments || {}).length, 0);
      const inChars = fc._inChars || 0;
      fc._inChars = 0;
      const outTok = Math.ceil(outChars / 3.5), inTok = Math.ceil(inChars / 3.5);
      if (outTok || inTok) {
        fc.msgs.set(`ag:${fc.sid}:${d.step_index ?? fc.msgs.size}`, { key, sid: fc.sid, proj: s.proj, model: "antigravity", out: outTok, fresh: inTok, cached: 0 });
      }
    }
  }
  ingestCodex(line, fc, touched) {
    if (!line) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    const p = d.payload || {};
    if (d.type === "session_meta") {
      fc.cwd = p.cwd || "";
      fc.app = p.originator || "codex";
      if (p.thread_source === "subagent" && p.parent_thread_id) fc.sid = String(p.parent_thread_id);
      return;
    }
    if (d.type === "turn_context") {
      if (p.model) fc.model = p.model;
      return;
    }
    const ms = Date.parse(d.timestamp);
    if (!ms || d.type !== "event_msg" && d.type !== "response_item") return;
    if (this.stale("codex", ms)) {
      const tk2 = d.type === "event_msg" && p.type === "token_count" && p.info && p.info.total_token_usage;
      if (tk2) fc.tot = { out: tk2.output_tokens || 0, fresh: Math.max(0, (tk2.input_tokens || 0) - (tk2.cached_input_tokens || 0)), cached: tk2.cached_input_tokens || 0 };
      return;
    }
    const { key, day, s } = this.touchSess(fc, touched, ms, fc.sid, fc.cwd, fc.app);
    this.liveCodex(d, p, fc.sid, ms);
    if (d.type === "response_item" && p.type === "message" && p.role === "user") {
      const text = (Array.isArray(p.content) ? p.content : []).filter((b) => b && b.type === "input_text").map((b) => b.text || "").join("").trim();
      if (text && !text.startsWith("<")) {
        this.addPrompt(day, s, text);
        this.bumpTurn(this.live.get(fc.sid));
      }
    }
    const tk = d.type === "event_msg" && p.type === "token_count" && p.info && p.info.total_token_usage;
    if (tk) {
      const prev = fc.tot || { out: 0, fresh: 0, cached: 0 };
      const cur = { out: tk.output_tokens || 0, fresh: Math.max(0, (tk.input_tokens || 0) - (tk.cached_input_tokens || 0)), cached: tk.cached_input_tokens || 0 };
      const m = { key, sid: fc.sid, proj: s.proj, model: fc.model, out: Math.max(0, cur.out - prev.out), fresh: Math.max(0, cur.fresh - prev.fresh), cached: Math.max(0, cur.cached - prev.cached) };
      if (m.out || m.fresh || m.cached) fc.msgs.set(`codex:${fc.id || fc.sid}:${fc.msgs.size}`, m);
      fc.tot = cur;
    }
  }
  ingest(line, fc, touched) {
    if (fc.agent === "workbuddy") return this.ingestWorkbuddy(line, fc, touched);
    if (fc.agent === "codex") return this.ingestCodex(line, fc, touched);
    if (fc.agent === "dsh") return this.ingestDsh(line, fc, touched);
    if (fc.agent === "antigravity") return this.ingestAntigravity(line, fc, touched);
    if (!line || line.indexOf('"type":"assistant"') < 0 && line.indexOf('"type":"user"') < 0 && line.indexOf('"type":"custom-title"') < 0) return;
    let d;
    try {
      d = JSON.parse(line);
    } catch {
      return;
    }
    if (d.type === "custom-title") {
      if (d.customTitle) fc.titles.set(d.sessionId, d.customTitle);
      return;
    }
    if (d.type !== "assistant" && d.type !== "user") return;
    const ms = Date.parse(d.timestamp);
    if (!ms || this.stale("claude", ms)) return;
    const { key, t: tMin } = aiDay(ms, this.cfg);
    touched.add(key);
    let day = fc.days.get(key);
    if (!day) fc.days.set(key, day = { sess: /* @__PURE__ */ new Map(), prompts: 0 });
    const proj = aiProject(d.cwd, this.host.homedir());
    const sid = d.sessionId || "?";
    let s = day.sess.get(sid);
    if (!s) day.sess.set(sid, s = { proj, cwd: d.cwd || "", app: d.entrypoint || "", agent: "claude", ts: [], text: "" });
    s.ts.push(tMin);
    if (!d.isSidechain && !d.isMeta) this.liveClaude(d, sid, ms);
    if (d.type === "user") {
      const text = aiIsPrompt(d);
      if (text) {
        day.prompts++;
        if (s.text.length < 300) s.text += (s.text ? " / " : "") + text.replace(/\s+/g, " ").slice(0, 300 - s.text.length);
      }
      return;
    }
    const u = d.message && d.message.usage;
    if (!u || !d.message.id) return;
    fc.msgs.set(d.message.id + ":" + (d.requestId || ""), {
      key,
      sid,
      proj: s.proj,
      model: d.message.model,
      out: u.output_tokens || 0,
      fresh: (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0),
      cached: u.cache_read_input_tokens || 0
    });
  }
  summary(key) {
    var _a, _b, _c, _d;
    const sess = /* @__PURE__ */ new Map(), titles = new Map(this.titles), asked = {};
    let prompts = 0;
    for (const fc of this.files.values()) {
      for (const [sid, title] of fc.titles) titles.set(sid, title);
      const day = fc.days.get(key);
      if (!day) continue;
      prompts += day.prompts;
      asked[fc.agent || "claude"] = (asked[fc.agent || "claude"] || 0) + day.prompts;
      for (const [sid, s] of day.sess) {
        const cur = sess.get(sid);
        if (cur) {
          cur.ts.push(...s.ts);
          if (cur.text.length < 300 && s.text) cur.text += " / " + s.text;
        } else sess.set(sid, { proj: s.proj, cwd: s.cwd, app: s.app, agent: aiAgent(s), ts: [...s.ts], text: s.text, segs: [], min: 0, out: 0, fresh: 0, cached: 0 });
      }
    }
    if (!sess.size) return this.dshApi.get(key) || null;
    const res = { wall: 0, agent: 0, sessions: sess.size, prompts, calls: 0, out: 0, fresh: 0, cached: 0, segs: [], proj: {}, models: {}, list: [], by: {} };
    const spans = [];
    for (const s of sess.values()) {
      s.ts.sort((a2, b2) => a2 - b2);
      let a = s.ts[0], b = a + 1;
      const g = (_a = res.by)[_b = s.agent] || (_a[_b] = { wall: 0, agent: 0, out: 0, segs: [], calls: 0, fresh: 0, cached: 0, prompts: asked[s.agent] || 0, models: {} });
      const push = () => {
        var _a2, _b2;
        spans.push([a, b]);
        s.segs.push([a, b]);
        s.min += b - a;
        res.agent += b - a;
        g.agent += b - a;
        g.segs.push([a, b]);
        const pj = (_a2 = res.proj)[_b2 = s.proj] || (_a2[_b2] = { min: 0, out: 0 });
        pj.min += b - a;
        (pj.agents || (pj.agents = {}))[s.agent] = (pj.agents[s.agent] || 0) + b - a;
      };
      for (const tMin of s.ts.slice(1)) {
        if (tMin - b <= AI_IDLE) b = Math.max(b, tMin);
        else {
          push();
          a = tMin;
          b = tMin + 1;
        }
      }
      push();
    }
    spans.sort((x, y) => x[0] - y[0]);
    for (const [a, b] of spans) {
      const last = res.segs[res.segs.length - 1];
      if (last && a <= last[1]) last[1] = Math.max(last[1], b);
      else res.segs.push([a, b]);
    }
    res.wall = res.segs.reduce((s, [a, b]) => s + b - a, 0);
    const seen = /* @__PURE__ */ new Set();
    for (const fc of this.files.values()) for (const [id, m] of fc.msgs) {
      if (m.key !== key || seen.has(id)) continue;
      seen.add(id);
      res.calls++;
      res.out += m.out;
      res.fresh += m.fresh;
      res.cached += m.cached;
      ((_c = res.proj)[_d = m.proj] || (_c[_d] = { min: 0, out: 0 })).out += m.out;
      const live = m.model && m.model !== "<synthetic>";
      if (sess.has(m.sid)) {
        const g = res.by[sess.get(m.sid).agent];
        const ss = sess.get(m.sid);
        ss.out += m.out;
        ss.fresh += m.fresh;
        ss.cached += m.cached;
        g.out += m.out;
        g.calls++;
        g.fresh += m.fresh;
        g.cached += m.cached;
        if (live) g.models[m.model] = (g.models[m.model] || 0) + m.out;
      }
      if (live) res.models[m.model] = (res.models[m.model] || 0) + m.out;
    }
    res.wall = Math.round(res.wall);
    res.agent = Math.round(res.agent);
    res.segs = res.segs.map(([a, b]) => [Math.round(a), Math.round(b)]);
    for (const p of Object.values(res.proj)) {
      p.min = Math.round(p.min);
      for (const k in p.agents || {}) p.agents[k] = Math.round(p.agents[k]);
    }
    for (const g of Object.values(res.by)) {
      g.segs = unionSegs(g.segs).map(([a, b]) => [Math.round(a), Math.round(b)]);
      g.wall = g.segs.reduce((k, [a, b]) => k + b - a, 0);
      g.agent = Math.round(g.agent);
    }
    for (const [sid, s] of sess) {
      res.list.push({
        sid,
        agent: s.agent,
        dir: s.proj,
        cwd: s.cwd || "",
        app: s.app || "",
        title: titles.get(sid) || "",
        text: s.text.slice(0, 300),
        min: Math.round(s.min),
        out: s.out,
        fresh: s.fresh,
        cached: s.cached,
        segs: s.segs.map(([a, b]) => [Math.round(a), Math.round(b)])
      });
    }
    const dsh = !(res.by && res.by.dsh) ? this.dshApi.get(key) : null;
    return dsh ? aiJoin(res, dsh) : res;
  }
  merge(store, touched, force = false) {
    const t0 = /* @__PURE__ */ new Date();
    t0.setDate(t0.getDate() - AI_FRESH_DAYS);
    const frozen = fmtDate(t0, this.cfg.format);
    let changed = false;
    for (const key of touched) {
      if (store.days[key] && key < frozen && !force) continue;
      let s = this.summary(key);
      const old = store.days[key];
      if (old && key < aiDay(Date.now(), this.cfg).key) {
        const keep = Object.keys(AI_AGENTS).filter((k) => k !== aiPrimary(this.cfg) && !(s && s.by && s.by[k]));
        const part = keep.length ? aiPick(old, { aiAgents: Object.fromEntries(Object.keys(AI_AGENTS).map((k) => [k, keep.includes(k)])), aiPrimary: keep[0] }) : null;
        if (part && part.by && keep.some((k) => part.by[k])) s = aiJoin(s, part);
      }
      if (s && JSON.stringify(s) !== JSON.stringify(store.days[key])) {
        store.days[key] = s;
        changed = true;
      }
    }
    return changed;
  }
};

// src/host/game-tracker.js
function candidateSteamRoots(host, customSteamDir = "") {
  const roots = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (p) => {
    const val = String(p || "").trim();
    if (!val || seen.has(val)) return;
    seen.add(val);
    roots.push(val);
  };
  const custom = String(customSteamDir || "").trim();
  if (custom) push(host.expandHome(custom));
  const plat = host.platform();
  const home = host.homedir();
  if (plat === "darwin") {
    if (home) push(host.pathJoin(home, "Library", "Application Support", "Steam"));
  } else if (plat === "win32") {
    const pf86 = host.env("ProgramFiles(x86)");
    const pf = host.env("ProgramFiles");
    if (pf86) push(host.pathJoin(pf86, "Steam"));
    if (pf) push(host.pathJoin(pf, "Steam"));
    push("C:\\Program Files (x86)\\Steam");
    push("C:\\Program Files\\Steam");
    push("D:\\Steam");
    push("E:\\Steam");
    push("D:\\Program Files (x86)\\Steam");
    push("E:\\Program Files (x86)\\Steam");
  } else {
    if (home) {
      push(host.pathJoin(home, ".local", "share", "Steam"));
      push(host.pathJoin(home, ".steam", "steam"));
      push(host.pathJoin(home, ".var", "app", "com.valvesoftware.Steam", ".local", "share", "Steam"));
    }
  }
  return roots;
}
function discoverSteamRoot(host, customSteamDir = "") {
  if (!host?.capabilities?.hasFs) return "";
  for (const root of candidateSteamRoots(host, customSteamDir)) {
    const logFile = host.pathJoin(root, "logs", "gameprocess_log.txt");
    const vdfFile = host.pathJoin(root, "steamapps", "libraryfolders.vdf");
    if (host.pathExists(logFile) || host.pathExists(vdfFile)) return root;
  }
  return "";
}
async function readSteamAppNames(host, steamRoot) {
  const names = {};
  if (!host?.capabilities?.hasFs || !steamRoot) return names;
  const libs = [steamRoot];
  const seenLibs = /* @__PURE__ */ new Set([steamRoot]);
  const vdfPath = host.pathJoin(steamRoot, "steamapps", "libraryfolders.vdf");
  try {
    const vdfText = await host.readTextFile(vdfPath);
    for (const p of parseSteamVdfLibraryPaths(vdfText)) {
      if (!seenLibs.has(p)) {
        seenLibs.add(p);
        libs.push(p);
      }
    }
  } catch {
  }
  for (const lib of libs) {
    const appsDir = host.pathJoin(lib, "steamapps");
    let entries = [];
    try {
      entries = await host.readdir(appsDir);
    } catch {
      continue;
    }
    for (const ent of entries) {
      const fname = typeof ent === "string" ? ent : ent?.name;
      if (!fname || !/^appmanifest_\d+\.acf$/i.test(fname)) continue;
      try {
        const acfText = await host.readTextFile(host.pathJoin(appsDir, fname));
        const parsed = parseSteamAppManifest(acfText);
        if (parsed && parsed.appId && parsed.name) {
          names[parsed.appId] = parsed.name;
        }
      } catch {
      }
    }
  }
  return names;
}
async function safeFileSig(host, filePath) {
  try {
    const st = await host.stat(filePath);
    if (!st) return null;
    return [Math.round(st.mtimeMs || 0), Number(st.size || 0)];
  } catch {
    return null;
  }
}
async function safeReadOptionalText(host, filePath, existed = false) {
  try {
    return { text: await host.readTextFile(filePath), failed: false };
  } catch (e) {
    if (!existed || e?.code === "ENOENT") return { text: "", failed: false };
    return { text: "", failed: true };
  }
}
async function readSteamGameLog(host, { steamDir = "", prevCache = null, nowMs = Date.now() } = {}) {
  const steamRoot = discoverSteamRoot(host, steamDir);
  if (!steamRoot) {
    return {
      found: false,
      changed: false,
      steamRoot: "",
      logPath: "",
      sessions: [],
      appNames: {},
      hasActive: false,
      cache: null
    };
  }
  const prevLogPath = host.pathJoin(steamRoot, "logs", "gameprocess_log.previous.txt");
  const curLogPath = host.pathJoin(steamRoot, "logs", "gameprocess_log.txt");
  const vdfPath = host.pathJoin(steamRoot, "steamapps", "libraryfolders.vdf");
  const fileSig = {
    prev: await safeFileSig(host, prevLogPath),
    cur: await safeFileSig(host, curLogPath),
    vdf: await safeFileSig(host, vdfPath)
  };
  if (prevCache && prevCache.root === steamRoot && !prevCache.hasActive && JSON.stringify(prevCache.fileSig) === JSON.stringify(fileSig)) {
    return {
      found: true,
      changed: false,
      steamRoot,
      logPath: curLogPath,
      sessions: null,
      appNames: prevCache.appNames || {},
      hasActive: false,
      cache: prevCache
    };
  }
  const needNames = !prevCache?.appNames || prevCache.root !== steamRoot || JSON.stringify(prevCache.fileSig?.vdf) !== JSON.stringify(fileSig.vdf);
  const appNames = needNames ? await readSteamAppNames(host, steamRoot) : prevCache.appNames;
  const [prevRead, curRead] = await Promise.all([
    safeReadOptionalText(host, prevLogPath, Boolean(fileSig.prev)),
    safeReadOptionalText(host, curLogPath, Boolean(fileSig.cur))
  ]);
  if (prevRead.failed || curRead.failed) {
    return {
      found: true,
      changed: false,
      readError: true,
      steamRoot,
      logPath: curLogPath,
      sessions: null,
      appNames,
      hasActive: Boolean(prevCache?.hasActive),
      cache: prevCache
    };
  }
  const combined = prevRead.text && curRead.text ? `${prevRead.text}
${curRead.text}` : prevRead.text || curRead.text;
  const bootMs = typeof host.systemBootTimeMs === "function" ? host.systemBootTimeMs(nowMs) : null;
  const sessions = parseSteamGameProcessLog(combined, {
    appNames,
    nowMs,
    bootMs,
    isPidAlive: typeof host.isPidAlive === "function" ? (pid) => host.isPidAlive(pid) : null
  });
  const hasActive = sessions.some((s) => s.active);
  const cache = {
    root: steamRoot,
    fileSig,
    appNames,
    hasActive
  };
  return {
    found: true,
    changed: true,
    steamRoot,
    logPath: curLogPath,
    sessions,
    appNames,
    hasActive,
    cache
  };
}

// src/ui/settings/activity-section.js
function renderActivitySettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
  const desktop = host.isDesktop();
  const macOS = host.capabilities.platform === "darwin";
  containerEl.createEl("h3", { text: t("modals.agent_sessions") });
  tab.toggleSetting(containerEl, t("settings.show_agent_collaboration"), t("settings.draws_active_agent_segments_on"), "showAi", { defaultOn: true, redraw: true });
  if (s.showAi !== false) {
    const deckStore = tab.plugin.deckAiStore();
    let targetEl = containerEl;
    if (deckStore) {
      const count = Array.isArray(deckStore.enabledAgents) ? deckStore.enabledAgents.length : 0;
      const deckRow = new OB14.Setting(containerEl).setName(t("settings.active_data_source_agent_deck")).setDesc(t("settings.automatically_reusing_agent_deck_s_tpl", { v0: count }));
      if (typeof tab.app?.setting?.openTabById === "function") {
        deckRow.addButton((b) => b.setButtonText(t("settings.open_agent_deck_settings")).onClick(() => tab.app.setting.openTabById("agent-deck")));
      }
      targetEl = tab.advancedSettings(containerEl, t("settings.standalone_fallback_used_only_when"));
    } else {
      containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.the_primary_agent_is_tracked") });
    }
    const reset = () => {
      tab.plugin._ai = null;
      tab.plugin._aiAt = 0;
      tab.plugin.refresh();
    };
    new OB14.Setting(targetEl).setName(t("settings.primary_agent")).setDesc(t("settings.the_one_you_mainly_work")).addDropdown((d) => {
      for (const [k, n] of Object.entries(AI_AGENTS)) d.addOption(k, n);
      d.setValue(aiPrimary(s)).onChange(async (v) => {
        s.aiPrimary = v;
        await tab.plugin.saveData(s);
        reset();
        tab.display();
      });
    });
    const home = host.homedir();
    const where = {
      claude: [".claude/projects", t("settings.claude_code_and_code_sessions")],
      codex: [".codex/sessions", t("settings.codex_desktop_and_the_codex")],
      workbuddy: [".workbuddy/projects", t("settings.workbuddy_desktop")],
      dsh: [".dsh/sessions", t("settings.deepseek_harness_session_logs_dsh")],
      antigravity: [".gemini/antigravity/brain", t("settings.google_antigravity_session_logs")]
    };
    if (!desktop) {
      targetEl.createEl("p", { cls: "setting-item-description", text: t("settings.local_agent_session_log_scanning") });
    }
    for (const k of Object.keys(AI_AGENTS)) {
      const [dir, what] = where[k];
      const found = desktop && host.capabilities.localAiScan && home ? host.pathExists(host.pathJoin(k === "codex" ? codexHome(host) : home, k === "codex" ? "sessions" : dir)) : null;
      const main = k === aiPrimary(s);
      const missingNote = found === false ? t("settings.this_folder_doesn_t_exist") : "";
      const desc = k === "dsh" ? t("settings.port_found_automatically_the_plugin_tpl", { v0: what }) : t("settings.logs_in_tpl", { v0: what, v1: dir, v2: missingNote });
      new OB14.Setting(targetEl).setName(`${AI_AGENTS[k]}${main ? t("settings.primary_tracked_in_full") : t("settings.today_only")}`).setDesc(desc).addToggle((tgl) => tgl.setValue(aiOn(s).includes(k)).setDisabled(main).onChange(async (v) => {
        s.aiAgents = { ...Object.fromEntries(Object.keys(AI_AGENTS).map((a) => [a, aiOn(s).includes(a)])), [k]: v };
        await tab.plugin.saveData(s);
        reset();
        if (k === "dsh") tab.display();
      }));
    }
    if (aiOn(s).includes("dsh")) {
      const options = tab.advancedSettings(targetEl, t("settings.deepseek_harness_connection"));
      new OB14.Setting(options).setName(t("settings.deepseek_harness_api_port")).setDesc(t("settings.0_find_the_port_dsh")).addText((inp) => inp.setValue(String(s.dshApiPort || 0)).onChange(async (v) => {
        s.dshApiPort = Math.max(0, parseInt(v, 10) || 0);
        await tab.plugin.saveData(s);
        reset();
      }));
    }
  }
  if (host.capabilities.gameTracking) {
    containerEl.createEl("h3", { text: t("config.gaming") });
    tab.toggleSetting(containerEl, t("settings.track_gaming_time"), t("settings.optional_macos_only_checks_running"), "trackGames", {
      redraw: true,
      after: async (v) => {
        if (v) await tab.plugin.pollGames?.({ force: true });
        else tab.plugin.stopGameWatcher?.();
      }
    });
    if (s.trackGames) {
      const steamStatusEl = containerEl.createDiv({ cls: "setting-item-description" });
      const updateSteamStatus = () => {
        const foundRoot = discoverSteamRoot(host, s.steamDir || "");
        steamStatusEl.setText(foundRoot ? t("settings.steam_status_found_tpl", { v0: foundRoot }) : t("settings.steam_status_not_found"));
      };
      updateSteamStatus();
      tab.toggleSetting(containerEl, t("settings.game_auto_log"), t("settings.game_auto_log_desc"), "gameAutoLog", {
        defaultOn: true,
        redraw: true,
        after: async (v) => {
          if (v) await tab.plugin.pollGames?.({ force: true });
        }
      });
      if (s.gameAutoLog !== false) {
        tab.numberSetting(containerEl, t("settings.game_auto_log_min"), t("settings.game_auto_log_min_desc"), "gameAutoLogMinMinutes", 1, 240);
      }
      tab.toggleSetting(containerEl, t("settings.track_non_steam_games"), t("settings.track_non_steam_games_desc"), "trackNonSteamGames", {
        redraw: true,
        after: async (v) => {
          if (v) await tab.plugin.pollGames?.({ force: true });
        }
      });
      if (s.trackNonSteamGames) {
        tab.chipListSetting(containerEl, t("settings.game_process_keywords"), t("settings.playing_counts_when_a_process"), "gameProcs", {
          defaultValue: DEFAULTS.gameProcs,
          placeholder: "Minecraft, Genshin"
        });
        if (macOS) {
          tab.chipListSetting(containerEl, t("settings.apps_that_count_only_in"), t("settings.these_apps_stay_running_in"), "gameFrontApps", {
            placeholder: "Steam"
          });
        }
      }
      const options = tab.advancedSettings(containerEl, t("settings.customize_game_detection"));
      new OB14.Setting(options).setName(t("settings.steam_dir")).setDesc(t("settings.steam_dir_desc")).addText((inp) => {
        inp.setPlaceholder("~/Library/Application Support/Steam").setValue(s.steamDir || "").onChange(async (v) => {
          s.steamDir = String(v || "").trim();
          await tab.plugin.saveData(s);
          updateSteamStatus();
        });
        inp.inputEl.addEventListener("blur", async () => {
          await tab.plugin.pollGames?.({ force: true });
          updateSteamStatus();
        });
      });
    }
  }
}

// src/ui/settings/calendars-section.js
var OB15 = __toESM(require("obsidian"), 1);
function renderCalendarsSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const host = tab.plugin.host || defaultHost;
  const macOS = host.isMacDesktop();
  if (macOS) {
    containerEl.createEl("h3", { text: t("settings.macos_calendar") });
    new OB15.Setting(containerEl).setName(t("settings.read_macos_calendar")).setDesc(t("settings.place_events_from_the_calendar")).addToggle((tgl) => tgl.setValue(!!s.calendar).onChange(async (v) => {
      s.calendar = v;
      tab.plugin.cal.cache.clear();
      await tab.plugin.saveData(s);
      tab.plugin.refresh();
      tab.display();
    }));
    if (s.calendar) {
      const names = new OB15.Setting(containerEl).setName(t("settings.calendars_on_this_mac")).setDesc(t("settings.click_list_to_see_which"));
      names.addButton((b) => b.setButtonText(t("settings.list")).onClick(async () => {
        try {
          const cals = await tab.plugin.cal.call(["--calendars"]);
          names.setDesc(
            cals.map((c) => t("settings.msg_tpl", { v0: c.title, v1: c.source })).join(t("spiral.msg_1")) || t("settings.no_calendars_at_all")
          );
        } catch (e) {
          names.setDesc(String(e.message || e));
        }
      }));
    }
  }
  containerEl.createEl("h3", { text: t("settings.google_calendar") });
  containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.place_events_from_google_calendar") });
  new OB15.Setting(containerEl).setName(t("settings.read_google_calendar")).setDesc(t("settings.reads_the_calendars_checked_in")).addToggle((tgl) => tgl.setValue(!!s.googleCal).onChange(async (v) => {
    s.googleCal = v;
    tab.plugin.cal.cache.clear();
    await tab.plugin.saveData(s);
    tab.plugin.refresh();
    tab.display();
  }));
  if (s.googleCal) {
    const g = tab.plugin.gcal;
    new OB15.Setting(containerEl).setName(t("settings.client_id")).setDesc(t("settings.looks_like_1234567890_xxxx_apps")).addText((inp) => inp.setValue(s.googleClientId || "").onChange(async (v) => {
      s.googleClientId = v.trim();
      await tab.plugin.saveData(s);
    }));
    new OB15.Setting(containerEl).setName(t("settings.client_secret")).setDesc(tab.plugin.secret("google-secret") ? t("settings.already_saved_enter_it_again") : t("settings.once_entered_it_is_stored")).addText((inp) => {
      inp.inputEl.type = "password";
      inp.setPlaceholder(tab.plugin.secret("google-secret") ? "••••••••" : "GOCSPX-…").onChange((v) => {
        if (v.trim()) tab.plugin.secret("google-secret", v.trim());
      });
    });
    const conn = new OB15.Setting(containerEl).setName(g.connected() ? t("settings.connected") : t("settings.not_connected")).setDesc(g.connected() ? t("settings.the_authorization_is_kept_in") : t("settings.click_connect_to_open_the"));
    if (g.connected()) {
      conn.addButton((b) => b.setButtonText(t("settings.list_calendars")).onClick(async () => {
        try {
          conn.setDesc(
            (await g.calendars()).map((c) => `${c.title}${c.shown ? "" : t("settings.not_checked_in_google_calendar")}`).join(t("spiral.msg_1")) || t("settings.no_calendars_at_all")
          );
        } catch (e) {
          conn.setDesc(String(e.message || e));
        }
      }));
      conn.addButton((b) => b.setButtonText(t("settings.disconnect")).onClick(() => {
        g.disconnect();
        tab.plugin.cal.cache.clear();
        tab.plugin.refresh();
        tab.display();
      }));
    } else {
      conn.addButton((b) => b.setCta().setButtonText(t("settings.connect")).onClick(async () => {
        b.setDisabled(true).setButtonText(t("settings.waiting_for_authorization_in_the"));
        try {
          await g.connect();
          new OB15.Notice(t("settings.google_calendar_connected"));
          tab.plugin.cal.cache.clear();
          tab.plugin.refresh();
        } catch (e) {
          new OB15.Notice(t("settings.not_connected_1") + String(e.message || e), 8e3);
        }
        tab.display();
      }));
    }
  }
  if (macOS && s.calendar || s.googleCal) {
    containerEl.createEl("h3", { text: t("settings.calendar_filters") });
    tab.chipListSetting(containerEl, t("settings.skip_these_calendars"), t("settings.calendar_names_comma_separated_e"), "calendarSkip", {
      placeholder: t("settings.add_item_placeholder")
    });
  }
  containerEl.createEl("h3", { text: t("settings.reminders_notifications") });
  if (host.capabilities.localAudioFile) {
    if (macOS) {
      tab.textSetting(containerEl, t("settings.reminder_sound_on_this_mac"), t("settings.a_system_sound_name_pop"), "notifySound");
    } else {
      tab.textSetting(containerEl, t("settings.reminder_sound_windows"), t("settings.reminder_sound_windows_desc"), "notifySound");
    }
  }
  const options = tab.advancedSettings(containerEl, t("settings.advanced_reminder_options"));
  getHooks().renderLocalReminderOptions?.(options, tab);
  const hasKeychain = typeof tab.app?.secretStorage?.getSecret === "function";
  const savedWebhook = hasKeychain ? String(tab.plugin.secret("discord-webhook") || "").trim() : "";
  const webhookDesc = (saved) => !hasKeychain ? t("settings.requires_obsidian_1_11_4") : saved ? t("settings.saved_in_system_keychain_not") : t("settings.optional_paste_a_discord_channel");
  let webhookText = null, clearBtn = null;
  const webhookSetting = new OB15.Setting(options).setName(t("settings.discord_webhook_reminders")).setDesc(webhookDesc(Boolean(savedWebhook)));
  const syncWebhookUi = (saved) => {
    webhookSetting.setDesc(webhookDesc(saved));
    webhookText?.setPlaceholder(saved ? "••••••••" : "https://discord.com/api/webhooks/…");
    if (clearBtn?.buttonEl) clearBtn.buttonEl.style.display = hasKeychain && saved ? "" : "none";
  };
  webhookSetting.addText((inp) => {
    webhookText = inp;
    inp.inputEl.type = "password";
    inp.setPlaceholder(savedWebhook ? "••••••••" : "https://discord.com/api/webhooks/…");
    inp.setDisabled(!hasKeychain);
    inp.onChange((v) => {
      if (!hasKeychain) return;
      const next = v.trim();
      if (!next) {
        inp.inputEl.removeClass("naut-bad-input");
        tab.plugin.secret("discord-webhook", "");
        syncWebhookUi(false);
        return;
      }
      const ok = isValidDiscordWebhook(next);
      inp.inputEl.toggleClass("naut-bad-input", !ok);
      if (ok) {
        tab.plugin.secret("discord-webhook", next);
        syncWebhookUi(true);
      }
    });
  }).addButton((b) => {
    b.setButtonText(t("settings.test")).setDisabled(!hasKeychain).onClick(async () => {
      if (!hasKeychain || !isValidDiscordWebhook(tab.plugin.secret("discord-webhook"))) {
        new OB15.Notice(t("settings.enter_a_valid_discord_webhook"));
        return;
      }
      const ok = await tab.plugin.toDiscord(t("settings.nautilus_spiral_test_reminder_discord"));
      new OB15.Notice(ok ? t("settings.sent_test_message_to_discord") : t("settings.send_failed_check_your_webhook"));
    });
  }).addButton((b) => {
    clearBtn = b;
    b.setButtonText(t("settings.clear")).onClick(() => {
      tab.plugin.secret("discord-webhook", "");
      if (webhookText) {
        webhookText.setValue("");
        webhookText.inputEl.removeClass("naut-bad-input");
      }
      syncWebhookUi(false);
    });
  });
  syncWebhookUi(Boolean(savedWebhook));
  getHooks().renderLocalDiscordOption?.(options, tab);
}

// src/ui/settings/controls.js
var OB16 = __toESM(require("obsidian"), 1);
function renderSettingsToc(containerEl, toc, header, headings, scrollTop) {
  if (!headings.length) {
    toc.style.display = "none";
    containerEl.scrollTop = scrollTop;
    return null;
  }
  toc.style.display = "";
  let active = -1;
  let lastJumpTop = null;
  const setActive = (index) => {
    if (index === active) return;
    buttons[active]?.removeAttribute("aria-current");
    buttons[index]?.setAttribute("aria-current", "location");
    active = index;
  };
  const buttons = headings.map((heading, index) => {
    const button = toc.createEl("button", { text: heading.textContent, attr: { type: "button" } });
    button.onclick = () => {
      const offset = containerEl.getBoundingClientRect().top + containerEl.clientTop + header.offsetHeight + 10;
      containerEl.scrollTop = index === 0 ? 0 : containerEl.scrollTop + heading.getBoundingClientRect().top - offset;
      lastJumpTop = containerEl.scrollTop;
      setActive(index);
    };
    return button;
  });
  const onScroll = () => {
    const top = containerEl.scrollTop;
    if (lastJumpTop !== null && Math.abs(top - lastJumpTop) < 1) return;
    lastJumpTop = null;
    if (top > 1 && top + containerEl.clientHeight >= containerEl.scrollHeight - 1) {
      setActive(headings.length - 1);
      return;
    }
    const threshold = header.getBoundingClientRect().bottom + 16;
    let index = 0;
    while (index + 1 < headings.length && headings[index + 1].getBoundingClientRect().top <= threshold) index++;
    setActive(index);
  };
  containerEl.scrollTop = scrollTop;
  onScroll();
  containerEl.addEventListener("scroll", onScroll, { passive: true });
  return () => containerEl.removeEventListener("scroll", onScroll);
}
function createAdvancedSection(containerEl, label) {
  const details = containerEl.createEl("details", { cls: "naut-settings-advanced" });
  details.createEl("summary", { text: label });
  return details;
}
function addTextSetting(plugin, containerEl, name, desc, key) {
  const s = plugin.settings;
  return new OB16.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => inp.setValue(s[key]).onChange(async (v) => {
    s[key] = v.trim();
    await plugin.saveData(s);
    plugin.refresh();
  }));
}
function addValidatedTextSetting(containerEl, { name, desc, placeholder = "", format, parse, onValid }) {
  return new OB16.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => {
    if (placeholder) inp.setPlaceholder(placeholder);
    inp.setValue(format()).onChange(async (v) => {
      const parsed = parse(v);
      const ok = parsed != null;
      inp.inputEl.toggleClass("naut-bad-input", !ok);
      if (!ok) return;
      await onValid(parsed);
    });
    inp.inputEl.addEventListener("blur", () => {
      inp.inputEl.removeClass("naut-bad-input");
      inp.setValue(format());
    });
  });
}
function addNumberSetting(plugin, containerEl, name, desc, key, min, max, { after = null } = {}) {
  const s = plugin.settings;
  return addValidatedTextSetting(containerEl, {
    name,
    desc,
    format: () => String(s[key]),
    parse: (v) => {
      const n = Number(v);
      return Number.isFinite(n) && n >= min && n <= max ? n : null;
    },
    onValid: async (n) => {
      s[key] = n;
      await plugin.saveData(s);
      if (after) await after(n);
      plugin.refresh();
    }
  });
}
function addToggleSetting(tab, containerEl, name, desc, key, { defaultOn = false, redraw = false, after } = {}) {
  const s = tab.plugin.settings;
  return new OB16.Setting(containerEl).setName(name).setDesc(desc).addToggle((tgl) => tgl.setValue(defaultOn ? s[key] !== false : !!s[key]).onChange(async (v) => {
    s[key] = v;
    await tab.plugin.saveData(s);
    if (after) await after(v);
    tab.plugin.refresh();
    if (redraw) tab.display();
  }));
}
function addChipListSetting(plugin, containerEl, name, desc, key, {
  tone = "",
  placeholder = "",
  defaultValue,
  validate = null,
  normalize: normalize2 = null,
  after = null
} = {}) {
  const s = plugin.settings;
  const setting = new OB16.Setting(containerEl).setName(name).setDesc(desc);
  const settingEl = setting.settingEl || setting.el;
  const controlEl = setting.controlEl || settingEl;
  settingEl.addClass?.("naut-setting-chips");
  const box = controlEl.createDiv({ cls: "naut-chips-box" });
  const listEl = box.createSpan({ cls: "naut-chips-list" });
  const inputEl = box.createEl("input", {
    cls: "naut-chips-input",
    attr: { type: "text", placeholder: placeholder || t("settings.add_item_placeholder") }
  });
  const hasDefault = defaultValue !== void 0;
  const defaultNorm = hasDefault ? formatChipList(splitList(defaultValue)) : "";
  let resetBtn = null;
  if (hasDefault) {
    resetBtn = controlEl.createEl("button", {
      cls: "naut-chips-reset clickable-icon",
      attr: { type: "button", "aria-label": t("settings.restore_default"), title: t("settings.restore_default") }
    });
    if (typeof OB16.setIcon === "function") OB16.setIcon(resetBtn, "rotate-ccw");
    else resetBtn.textContent = "↺";
  }
  let items = splitList(s[key]);
  let composing = false;
  const setBad = (bad) => {
    if (typeof box.toggleClass === "function") box.toggleClass("naut-bad-input", bad);
    else box.classList?.toggle?.("naut-bad-input", bad);
  };
  const syncResetBtn = () => {
    if (!resetBtn) return;
    resetBtn.style.display = formatChipList(items) === defaultNorm ? "none" : "";
  };
  const persist = async (nextItems) => {
    items = nextItems;
    s[key] = formatChipList(items);
    renderChips();
    await plugin.saveData(s);
    if (after) await after(s[key]);
    plugin.refresh();
  };
  const renderChips = () => {
    listEl.empty();
    items.forEach((token, idx) => {
      const chip = listEl.createSpan({ cls: `naut-chip${tone ? ` is-${tone}` : ""}` });
      if (tone === "prio") chip.createSpan({ cls: "naut-chip-dot", attr: { "aria-hidden": "true" } });
      chip.createSpan({ cls: "naut-chip-text", text: token });
      const rm = chip.createEl("button", {
        cls: "naut-chip-x",
        text: "×",
        attr: { type: "button", "aria-label": t("settings.remove_item_tpl", { v0: token }) }
      });
      rm.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        persist(items.filter((_, j) => j !== idx));
      };
    });
    syncResetBtn();
  };
  const commitTokens = (raw) => {
    const tokens = parseChipTokens(raw);
    if (!tokens.length) {
      setBad(false);
      return true;
    }
    if (validate && tokens.some((tok) => !validate(tok))) {
      setBad(true);
      return false;
    }
    const normalized = normalize2 ? tokens.map((tok) => normalize2(tok)) : tokens;
    setBad(false);
    const merged = mergeChipValues(items, normalized);
    inputEl.value = "";
    if (merged.changed) persist(merged.items);
    return true;
  };
  inputEl.addEventListener("compositionstart", () => {
    composing = true;
  });
  inputEl.addEventListener("compositionend", () => {
    composing = false;
  });
  inputEl.addEventListener("keydown", (e) => {
    if (composing) return;
    if (e.key === "Enter") {
      e.preventDefault();
      commitTokens(inputEl.value);
    } else if (e.key === "Backspace" && !inputEl.value && items.length) {
      e.preventDefault();
      persist(items.slice(0, -1));
    }
  });
  inputEl.addEventListener("input", () => {
    if (composing) return;
    const val = inputEl.value;
    setBad(false);
    const sepMatch = /^(.*)([,，\r\n])([^,，\r\n]*)$/.exec(val);
    if (!sepMatch) return;
    const head = sepMatch[1];
    const tail = sepMatch[3];
    const tokens = parseChipTokens(head);
    if (validate && tokens.some((tok) => !validate(tok))) {
      setBad(true);
      return;
    }
    const normalized = normalize2 ? tokens.map((tok) => normalize2(tok)) : tokens;
    const merged = mergeChipValues(items, normalized);
    inputEl.value = tail;
    if (merged.changed) persist(merged.items);
  });
  inputEl.addEventListener("blur", () => {
    if (!inputEl.value.trim()) {
      inputEl.value = "";
      setBad(false);
      return;
    }
    if (!commitTokens(inputEl.value)) {
      inputEl.value = "";
      setBad(false);
    }
  });
  box.addEventListener?.("click", (e) => {
    if (e.target?.tagName !== "BUTTON") inputEl.focus?.();
  });
  if (resetBtn) {
    resetBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      inputEl.value = "";
      setBad(false);
      persist(splitList(defaultValue));
    };
  }
  renderChips();
  return setting;
}

// src/ui/settings/review-section.js
var OB17 = __toESM(require("obsidian"), 1);
function renderReviewSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  const refreshReview = () => {
    tab.plugin._review = null;
    tab.plugin.refreshReviewViews?.();
  };
  containerEl.createEl("h3", { text: t("settings.review_sidebar_timing") });
  new OB17.Setting(containerEl).setName(t("settings.review_open_full")).setDesc(t("settings.review_open_full_desc")).addButton((b) => b.setButtonText(t("settings.review_open_full_btn")).setCta().onClick(() => {
    tab.app?.setting?.close?.();
    tab.plugin.openReviewView?.({ offset: 0 });
  }));
  tab.toggleSetting(containerEl, t("settings.estimate_vs_actual"), t("settings.at_the_bottom_of_the"), "showReview", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.day_review"), t("settings.today_s_review_in_the"), "showDayReview", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.write_actual_time_into_the"), t("settings.when_a_task_you_did"), "clockToNote", { defaultOn: true });
  {
    const options = tab.advancedSettings(containerEl, t("settings.estimate_calibration_range"));
    tab.numberSetting(options, t("settings.review_the_last_n_days"), t("settings.the_plugin_keeps_its_own"), "reviewDays", 7, 365, { after: refreshReview });
  }
  containerEl.createEl("h3", { text: t("settings.review_full_view") });
  new OB17.Setting(containerEl).setName(t("settings.review_default_mode")).setDesc(t("settings.review_default_mode_desc")).addDropdown((d) => d.addOption("day", t("settings.review_mode_day")).addOption("week", t("settings.review_mode_week")).addOption("month", t("settings.review_mode_month")).setValue(["day", "week", "month"].includes(s.reviewDefaultMode) ? s.reviewDefaultMode : "week").onChange(async (v) => {
    s.reviewDefaultMode = v;
    await tab.plugin.saveData(s);
    tab.plugin.refresh();
  }));
  tab.toggleSetting(containerEl, t("settings.review_show_trend"), t("settings.review_show_trend_desc"), "reviewShowTrend", { defaultOn: true, after: refreshReview });
  tab.toggleSetting(containerEl, t("settings.review_show_rhythm"), t("settings.review_show_rhythm_desc"), "reviewShowRhythm", { defaultOn: true, after: refreshReview });
  tab.toggleSetting(containerEl, t("settings.review_show_ai_synergy"), t("settings.review_show_ai_synergy_desc"), "reviewShowAiSynergy", { defaultOn: true, after: refreshReview });
  containerEl.createEl("h3", { text: t("settings.review_reasons_ai") });
  const builtInReasons = getReviewReasons().map((r) => r.label).join(t("settings.list_sep"));
  tab.chipListSetting(
    containerEl,
    t("settings.review_custom_reasons"),
    t("settings.review_custom_reasons_desc_tpl", { v0: builtInReasons }),
    "reviewCustomReasons",
    {
      defaultValue: "",
      placeholder: t("settings.review_custom_reasons_placeholder"),
      after: refreshReview
    }
  );
  let promptTa = null;
  const promptSetting = new OB17.Setting(containerEl).setName(t("settings.review_ai_prompt")).setDesc(t("settings.review_ai_prompt_desc"));
  promptSetting.addTextArea((ta) => {
    promptTa = ta;
    ta.setPlaceholder(defaultReviewAiPrompt());
    ta.setValue(s.reviewAiPrompt || "");
    ta.inputEl.rows = 5;
    ta.inputEl.addClass("naut-jpolicy-ta");
    ta.onChange(async (v) => {
      s.reviewAiPrompt = v;
      await tab.plugin.saveData(s);
    });
  });
  promptSetting.addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip(t("settings.restore_default")).onClick(async () => {
    s.reviewAiPrompt = "";
    promptTa?.setValue("");
    await tab.plugin.saveData(s);
  }));
}

// src/ui/settings/schedule-section.js
var OB19 = __toESM(require("obsidian"), 1);

// src/ui/modals/schedule-preset-modal.js
var OB18 = __toESM(require("obsidian"), 1);
var SchedulePresetModal = class extends OB18.Modal {
  constructor(app, plugin, onDone = null) {
    super(app);
    this.plugin = plugin;
    this.onDone = onDone;
    this.changed = false;
  }
  onOpen() {
    this.render();
  }
  render() {
    const { contentEl } = this;
    contentEl.empty();
    const cfg = this.plugin.settings;
    contentEl.addClass("naut-bounds-modal");
    contentEl.addClass("naut-preset-modal");
    contentEl.createEl("h3", { text: t("modals.custom_schedule_presets") });
    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.a_schedule_sets_defaults_and") });
    const makeRow = (label, val, placeholder, cls = "") => {
      const r = contentEl.createDiv({ cls: "naut-bounds-row" });
      r.createSpan({ cls: "naut-bounds-name", text: label });
      const inp = r.createEl("input", { type: "text", cls, attr: { placeholder } });
      inp.value = val;
      return inp;
    };
    const matched = matchSchedulePreset(cfg);
    const nameInp = makeRow(t("modals.name"), matched?.custom ? matched.name : "", t("modals.required_when_saving_e_g"), "naut-preset-name-inp");
    const startInp = makeRow(t("modals.start_1"), fmtScheduleHour(cfg.dayStart), "07:00 / 7.5");
    const endInp = makeRow(t("modals.end_1"), fmtScheduleHour(cfg.dayEnd), t("modals.24_00_1_04_00"));
    const cutInp = makeRow(t("modals.cutoff"), fmtHourClock(cfg.dayCutoff ?? 4), "00:00 / 04:00");
    const hint = contentEl.createDiv({ cls: "naut-bounds-err" });
    const parseFields = () => {
      const ds = parseScheduleHour(startInp.value, { min: 0, max: 23.99 });
      if (ds == null) return { err: t("modals.start_must_be_between_00") };
      const de = parseScheduleHour(endInp.value, { min: 1, max: 36 });
      if (de == null || de <= ds) return { err: t("modals.end_must_be_after_start") };
      const cut = parseHourClock(cutInp.value);
      if (cut == null) return { err: t("modals.day_cutoff_must_be_00") };
      return { dayStart: ds, dayEnd: de, dayCutoff: cut };
    };
    const updateHint = () => {
      const p = parseFields();
      if (p.err) {
        hint.removeClass("is-warn");
        hint.setText(p.err);
        return;
      }
      const warn = scheduleConflictHint(p);
      hint.toggleClass("is-warn", !!warn);
      hint.setText(warn);
    };
    for (const inp of [startInp, endInp, cutInp]) inp.addEventListener("input", updateHint);
    updateHint();
    const applyOnly = async () => {
      const p = parseFields();
      if (p.err) {
        hint.removeClass("is-warn");
        hint.setText(p.err);
        return;
      }
      this.changed = true;
      await this.plugin.applySchedule(p, t("modals.applied_tpl", { v0: formatScheduleDesc(p) }));
      this.close();
    };
    const savePresetAndApply = async () => {
      const p = parseFields();
      if (p.err) {
        hint.removeClass("is-warn");
        hint.setText(p.err);
        return;
      }
      const name = nameInp.value.trim();
      if (!name) {
        hint.removeClass("is-warn");
        hint.setText(t("modals.enter_a_preset_name_to"));
        nameInp.focus();
        return;
      }
      const list = sanitizeCustomPresets(cfg.customSchedulePresets).map(({ id, name: n, dayStart, dayEnd, dayCutoff }) => ({ id, name: n, dayStart, dayEnd, dayCutoff }));
      const idx = list.findIndex((x) => x.name === name);
      if (idx >= 0) list[idx] = { ...list[idx], ...p };
      else list.push({ id: `custom-${Date.now().toString(36)}`, name, ...p });
      cfg.customSchedulePresets = list;
      this.changed = true;
      await this.plugin.applySchedule(p, t("modals.saved_applied_tpl", { v0: name }));
      this.close();
    };
    for (const inp of [nameInp, startInp, endInp, cutInp]) {
      inp.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" && !ev.isComposing) {
          ev.preventDefault();
          applyOnly();
        }
      });
    }
    const bar = contentEl.createDiv({ cls: "naut-ai-sess-btns" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.apply_now") }).onclick = applyOnly;
    bar.createEl("button", { text: t("modals.save_as_preset_apply") }).onclick = savePresetAndApply;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    const customs = sanitizeCustomPresets(cfg.customSchedulePresets);
    if (customs.length) {
      contentEl.createDiv({ cls: "naut-sec", text: t("modals.saved_custom_presets") });
      const listEl = contentEl.createDiv({ cls: "naut-preset-list" });
      for (const p of customs) {
        const row = listEl.createDiv({ cls: "naut-preset-item" });
        const info = row.createDiv({ cls: "naut-preset-info" });
        info.createSpan({ cls: "naut-preset-title", text: p.name });
        info.createSpan({ cls: "naut-preset-meta", text: p.desc });
        const acts = row.createDiv({ cls: "naut-preset-actions" });
        acts.createEl("button", { text: t("modals.use") }).onclick = async () => {
          this.changed = true;
          await this.plugin.applySchedule(p, p.name);
          this.close();
        };
        acts.createEl("button", { text: t("modals.delete") }).onclick = async () => {
          cfg.customSchedulePresets = sanitizeCustomPresets(cfg.customSchedulePresets).filter((x) => x.id !== p.id).map(({ id, name, dayStart, dayEnd, dayCutoff }) => ({ id, name, dayStart, dayEnd, dayCutoff }));
          this.changed = true;
          await this.plugin.saveData(cfg);
          this.plugin.refresh();
          this.render();
        };
      }
    }
    setTimeout(() => startInp.focus(), 0);
  }
  onClose() {
    this.contentEl.empty();
    if (this.changed && this.onDone) this.onDone();
  }
};

// src/ui/settings/schedule-section.js
function renderScheduleSettings(tab, containerEl) {
  const s = tab.plugin.settings;
  containerEl.createEl("h3", { text: t("settings.schedule") });
  let warnEl = null;
  const updateWarn = () => {
    if (!warnEl) return;
    const msg = scheduleConflictHint(s);
    warnEl.setText(msg);
    warnEl.style.display = msg ? "" : "none";
  };
  const presetRow = new OB19.Setting(containerEl).setName(t("settings.schedule_preset")).setDesc(t("settings.presets_only_set_your_default"));
  const presetBtns = [];
  const syncPresetBtns = () => {
    const cur = matchSchedulePreset(s);
    for (const { p, btn } of presetBtns) {
      if (cur?.id === p.id) btn.setCta();
      else btn.removeCta();
    }
  };
  for (const p of allSchedulePresets(s)) {
    presetRow.addButton((b) => {
      b.setButtonText(p.name).setTooltip(p.desc || formatScheduleDesc(p));
      presetBtns.push({ p, btn: b });
      b.onClick(async () => {
        await tab.plugin.applySchedule(p);
        tab.display();
      });
    });
  }
  presetRow.addButton((b) => {
    b.setButtonText(t("settings.custom")).setTooltip(t("settings.custom_schedule_manage_presets")).onClick(() => new SchedulePresetModal(tab.app, tab.plugin, () => tab.display()).open());
  });
  syncPresetBtns();
  const fmtBoundHour = (h) => Math.abs(h - Math.round(h)) < 1e-6 ? String(Math.round(h)) : fmtScheduleHour(h);
  const schedHour = (name, desc, key, min, max, check) => addValidatedTextSetting(containerEl, {
    name,
    desc,
    format: () => fmtBoundHour(s[key]),
    parse: (v) => {
      const n = parseScheduleHour(v, { min, max });
      return n != null && (!check || check(n)) ? n : null;
    },
    onValid: async (n) => {
      s[key] = n;
      tab.plugin.pastDayCache?.clear();
      await tab.plugin.saveData(s);
      syncPresetBtns();
      updateWarn();
      tab.plugin.refresh();
    }
  });
  schedHour(t("settings.day_starts_at"), t("settings.default_spiral_start_0_23"), "dayStart", 0, 23.99, (n) => n < (Number(s.dayEnd) || 24));
  schedHour(t("settings.day_ends_at"), t("settings.default_spiral_end_supports_24"), "dayEnd", 1, 36, (n) => n > (Number(s.dayStart) || 0));
  addValidatedTextSetting(containerEl, {
    name: t("settings.daily_note_cutoff"),
    desc: t("settings.before_this_time_it_still"),
    placeholder: "00:00",
    format: () => fmtHourClock(s.dayCutoff ?? 0),
    parse: (v) => parseHourClock(v),
    onValid: async (h) => {
      if (s.dayCutoff === h) return;
      s.dayCutoff = h;
      tab.plugin.pastDayCache?.clear();
      await tab.plugin.saveData(s);
      syncPresetBtns();
      updateWarn();
      tab.plugin.app.workspace.trigger("nautilus-spiral:day-cutoff-changed");
      tab.plugin.refresh();
    }
  });
  warnEl = containerEl.createDiv({ cls: "naut-proj-note naut-setting-warn" });
  updateWarn();
  containerEl.createEl("h3", { text: t("settings.daily_notes") });
  const det = tab.plugin.journalDetect();
  const auto = s.journalAuto !== false;
  new OB19.Setting(containerEl).setName(t("settings.find_today_s_daily_note")).setDesc(t("settings.follows_obsidian_s_daily_notes_tpl", {
    v0: det.folder ? det.folder + "/" : t("settings.vault_root"),
    v1: det.format,
    v2: det.from
  })).addToggle((tgl) => tgl.setValue(auto).onChange(async (v) => {
    s.journalAuto = v;
    if (v) {
      const d2 = tab.plugin.journalDetect();
      s.folder = d2.folder;
      s.format = d2.format;
    }
    await tab.plugin.saveData(s);
    tab.plugin.refresh();
    tab.display();
  }));
  const jt = (name, desc, key) => new OB19.Setting(containerEl).setName(name).setDesc(desc).addText((inp) => inp.setValue(s[key]).onChange(async (v) => {
    s[key] = v.trim();
    s.journalAuto = false;
    await tab.plugin.saveData(s);
    tab.plugin.refresh();
    tab.display();
  }));
  jt(t("settings.daily_note_folder"), t("settings.filled_in_stop_auto_detecting"), "folder");
  jt(t("settings.daily_note_file_name_format"), t("settings.moment_js_format_e_g"), "format");
  const jp = tab.plugin.getJournalPolicy();
  const hasDeck = !!tab.plugin.agentDeck?.();
  const obsTpl = detectObsidianDailyTemplatePath(tab.app);
  new OB19.Setting(containerEl).setName(t("settings.daily_note_creation")).setDesc(hasDeck ? t("settings.shared_with_agent_deck_manual") : t("settings.what_to_do_when_today")).addDropdown((d) => d.addOption("auto", t("settings.auto_create")).addOption("manual", t("settings.create_manually")).setValue(jp.mode === "manual" ? "manual" : "auto").onChange(async (v) => {
    await tab.plugin.updateJournalPolicy({ mode: v, configured: true });
    tab.display();
  })).addButton((b) => b.setButtonText(t("settings.open_setup_wizard")).onClick(async () => {
    const res = await tab.plugin.promptJournalPolicyIfNeeded({ manualTrigger: true });
    if (res?.saved && res?.policy?.mode === "auto") {
      const d = tab.plugin.today();
      const path = tab.plugin.journalPath(d);
      if (!tab.app.vault.getAbstractFileByPath(path)) {
        await tab.plugin.openToday(true);
      }
    }
    tab.display();
  }));
  if (jp.mode !== "manual") {
    new OB19.Setting(containerEl).setName(t("settings.daily_note_template")).setDesc(t("settings.template_used_when_auto_creating")).addDropdown((d) => d.addOption("obsidian", obsTpl ? t("settings.follow_obsidian_template_tpl", { v0: obsTpl }) : t("settings.follow_obsidian_template_none")).addOption("file", t("settings.vault_template_file")).addOption("custom", t("settings.custom_template_text")).addOption("none", t("settings.blank_default_frontmatter")).setValue(jp.templateSource || "obsidian").onChange(async (v) => {
      await tab.plugin.updateJournalPolicy({ templateSource: v, configured: true });
      tab.display();
    }));
    if (jp.templateSource === "file") {
      new OB19.Setting(containerEl).setName(t("settings.template_file_path")).setDesc(t("settings.choose_a_markdown_file_in")).addText((inp) => inp.setPlaceholder("Templates/Daily.md").setValue(jp.templatePath || "").onChange(async (v) => {
        await tab.plugin.updateJournalPolicy({ templatePath: v.trim(), configured: true });
      })).addButton((b) => b.setButtonText(t("modals.choose_file")).onClick(() => new VaultTemplatePickerModal(tab.app, async (f) => {
        await tab.plugin.updateJournalPolicy({ templatePath: f.path, configured: true });
        tab.display();
      }).open()));
    } else if (jp.templateSource === "custom") {
      const taSetting = new OB19.Setting(containerEl).setName(t("settings.template_content")).setDesc(t("settings.enter_template_body_supports_title"));
      taSetting.addTextArea((ta) => {
        ta.setPlaceholder(t("settings.date_date_yyyy_mm_dd"));
        ta.setValue(jp.templateText || "");
        ta.inputEl.rows = 4;
        ta.inputEl.addClass("naut-jpolicy-ta");
        ta.onChange(async (v) => {
          await tab.plugin.updateJournalPolicy({ templateText: v, configured: true });
        });
      });
    }
  }
  if (hasDeck) {
    new OB19.Setting(containerEl).setName(t("settings.ai_auto_log_placement")).setDesc(t("settings.where_agent_deck_inserts_its")).addDropdown((d) => d.addOption("bottom", t("settings.bottom_of_note_default")).addOption("top", t("settings.top_of_note_below_frontmatter")).addOption("after-heading", t("settings.under_a_heading")).addOption("placeholder", t("settings.at_template_ai_placeholder")).setValue(jp.aiPlacement || "bottom").onChange(async (v) => {
      await tab.plugin.updateJournalPolicy({ aiPlacement: v, configured: true });
      tab.display();
    }));
    if (jp.aiPlacement === "after-heading") {
      new OB19.Setting(containerEl).setName(t("settings.target_heading")).setDesc(t("settings.heading_from_your_template_e")).addText((inp) => inp.setPlaceholder(t("settings.ai_log")).setValue(jp.aiAnchorHeading || "").onChange(async (v) => {
        await tab.plugin.updateJournalPolicy({ aiAnchorHeading: v.trim(), configured: true });
      }));
    }
  }
  containerEl.createEl("h3", { text: t("settings.task_scheduling") });
  tab.numberSetting(containerEl, t("settings.default_task_length_minutes"), t("settings.used_for_tasks_without_a"), "defaultDur", 1, 240);
  tab.toggleSetting(containerEl, t("settings.run_doing_tasks_in_parallel"), t("settings.several_doing_tasks_all_start"), "parallelDoing", { defaultOn: true });
  tab.toggleSetting(containerEl, t("settings.split_tasks_across_events"), t("settings.split_tasks_across_events_desc"), "splitTasks", {
    defaultOn: true,
    redraw: true,
    after: () => {
      tab.plugin.pastDayCache?.clear();
      tab.plugin.refreshCapacity();
    }
  });
  if (s.splitTasks !== false) {
    tab.numberSetting(containerEl, t("settings.shortest_chunk_minutes"), t("settings.when_events_split_a_task"), "minChunk", 0, 240);
  }
  tab.toggleSetting(containerEl, t("settings.top_level_budget_only"), t("settings.top_level_budget_only_desc"), "topLevelBudgetOnly", {
    after: () => {
      tab.plugin.pastDayCache?.clear();
      tab.plugin.spiralJournalCache?.clear?.();
      tab.plugin.refreshCapacity();
    }
  });
  tab.toggleSetting(containerEl, t("settings.respect_journal_event_order"), t("settings.when_on_open_to_dos"), "respectEventOrder", {
    after: () => tab.plugin.pastDayCache?.clear()
  });
  containerEl.createEl("h3", { text: t("settings.hard_rules_today_s_note") });
  tab.numberSetting(containerEl, t("settings.max_doing_at_once"), t("settings.when_one_more_starts_the"), "doingLimit", 0, 20);
  tab.numberSetting(containerEl, t("settings.pause_doing_after_idle_hours"), t("settings.if_neither_the_line_nor"), "staleHours", 0, 48);
}

// src/ui/settings/settings-tab.js
var SpiralSettings = class extends OB20.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    this.page = 0;
  }
  hide() {
    this.removeTocScroll?.();
    this.removeTocScroll = null;
    if (this.skipWas !== void 0 && this.skipWas !== this.plugin.settings.calendarSkip) {
      this.plugin.cal.cache.clear();
      this.plugin.refresh();
    }
    this.skipWas = void 0;
  }
  display() {
    const { containerEl } = this;
    this.removeTocScroll?.();
    if (this.skipWas === void 0) this.skipWas = this.plugin.settings.calendarSkip;
    const scrollTop = containerEl.scrollTop;
    containerEl.empty();
    containerEl.addClass("naut-settings");
    if (containerEl.ownerDocument && containerEl.ownerDocument !== document) {
      this.plugin.applyColors?.(containerEl.ownerDocument);
    }
    const pages = [
      [t("settings.schedule_daily_notes"), this.renderSchedule],
      [t("settings.calendars_reminders"), this.renderCalendars],
      [t("settings.display_appearance"), this.renderDisplay],
      [t("settings.review_timing"), this.renderReview],
      [t("settings.agents_activity"), this.renderActivity],
      [t("settings.about"), this.renderAbout]
    ];
    const header = containerEl.createDiv({ cls: "naut-settings-header" });
    const tabs = header.createEl("nav", { cls: "naut-settings-tabs", attr: { "aria-label": t("settings.settings_pages") } });
    pages.forEach(([label2], index) => {
      const button = tabs.createEl("button", { text: label2, attr: { type: "button" } });
      if (index === this.page) button.setAttribute("aria-current", "page");
      button.onclick = () => {
        if (this.page === index) return;
        this.page = index;
        containerEl.scrollTop = 0;
        this.display();
        containerEl.querySelector('.naut-settings-tabs [aria-current="page"]')?.focus({ preventScroll: true });
      };
    });
    const label = t("settings.on_this_page");
    const toc = header.createEl("nav", { cls: "naut-settings-toc", attr: { "aria-label": label } });
    toc.createSpan({ text: label });
    const body = containerEl.createDiv({ cls: "naut-settings-body" });
    pages[this.page][1].call(this, body);
    this.renderToc(toc, header, [...body.querySelectorAll(":scope > h3")], scrollTop);
  }
  renderToc(toc, header, headings, scrollTop) {
    this.removeTocScroll = renderSettingsToc(this.containerEl, toc, header, headings, scrollTop);
  }
  advancedSettings(containerEl, label) {
    return createAdvancedSection(containerEl, label);
  }
  textSetting(containerEl, name, desc, key) {
    return addTextSetting(this.plugin, containerEl, name, desc, key);
  }
  chipListSetting(containerEl, name, desc, key, opts = {}) {
    return addChipListSetting(this.plugin, containerEl, name, desc, key, opts);
  }
  numberSetting(containerEl, name, desc, key, min, max, opts = {}) {
    return addNumberSetting(this.plugin, containerEl, name, desc, key, min, max, opts);
  }
  toggleSetting(containerEl, name, desc, key, opts = {}) {
    return addToggleSetting(this, containerEl, name, desc, key, opts);
  }
  renderSchedule(containerEl) {
    renderScheduleSettings(this, containerEl);
  }
  renderCalendars(containerEl) {
    renderCalendarsSettings(this, containerEl);
  }
  renderReview(containerEl) {
    renderReviewSettings(this, containerEl);
  }
  renderActivity(containerEl) {
    renderActivitySettings(this, containerEl);
  }
  renderDisplay(containerEl) {
    const s = this.plugin.settings;
    const host = this.plugin.host || defaultHost;
    const desktop = host.isDesktop();
    const macOS = host.capabilities.platform === "darwin";
    containerEl.createEl("h3", { text: t("settings.spiral_display") });
    const expBtns = [];
    const syncExpBtns = () => {
      const cur = matchExperiencePreset(s);
      for (const { p, btn } of expBtns) cur?.id === p.id ? btn.setCta() : btn.removeCta();
    };
    {
      const expRow = new OB20.Setting(containerEl).setName(t("settings.experience_preset")).setDesc(t("settings.experience_preset_desc"));
      for (const preset of EXPERIENCE_PRESETS) {
        expRow.addButton((b) => {
          b.setButtonText(preset.name).setTooltip(preset.desc);
          expBtns.push({ p: preset, btn: b });
          b.onClick(async () => {
            Object.assign(s, preset.values);
            this.plugin.pastDayCache?.clear();
            await this.plugin.saveData(s);
            this.plugin.refresh();
            this.plugin.refreshCapacity();
            this.display();
          });
        });
      }
      syncExpBtns();
    }
    this.toggleSetting(containerEl, t("settings.show_pomodoro_bar"), t("settings.show_pomodoro_bar_desc"), "showPomodoro", { defaultOn: true, after: syncExpBtns });
    this.toggleSetting(containerEl, t("settings.show_unrecorded_time"), t("settings.past_time_with_no_event"), "showUnrecorded", { defaultOn: true, after: syncExpBtns });
    {
      const options = this.advancedSettings(containerEl, t("settings.progress_shortcuts"));
      new OB20.Setting(options).setName(t("settings.progress_quick_step")).setDesc(t("settings.percentage_step_for_shift_click")).addDropdown((d) => d.addOption("25", t("settings.25_4_steps")).addOption("10", t("settings.10_10_steps")).setValue(String(s.progressStep || 25)).onChange(async (v) => {
        s.progressStep = Number(v) || 25;
        await this.plugin.saveData(s);
        this.plugin.refresh();
      }));
    }
    containerEl.createEl("h3", { text: t("settings.colors") });
    containerEl.createEl("p", { cls: "setting-item-description", text: t("settings.colors_of_each_kind_of") });
    const colorDesc = {
      main: t("settings.tasks_whose_block_carries_a"),
      event: t("settings.events_with_a_time_written"),
      task: t("settings.all_other_to_dos"),
      prio: t("settings.tasks_with_an_important_marker"),
      ...getHooks().extraColorDescriptions || {},
      game: t("settings.gaming_time_on_the_innermost")
    };
    for (const [k, [name, d]] of Object.entries(COLORS)) {
      if (k === "game" && !(host.capabilities.gameTracking && s.trackGames)) continue;
      const set = async (v) => {
        s.colors = Object.assign({}, s.colors);
        if (v && v.toLowerCase() !== d) s.colors[k] = v;
        else delete s.colors[k];
        await this.plugin.saveData(s);
        this.plugin.applyColors();
        if (containerEl.ownerDocument && containerEl.ownerDocument !== document) {
          this.plugin.applyColors(containerEl.ownerDocument);
        }
      };
      new OB20.Setting(containerEl).setName(name).setDesc(colorDesc[k]).addColorPicker((c) => c.setValue((s.colors || {})[k] || d).onChange(set)).addExtraButton((b) => b.setIcon("rotate-ccw").setTooltip(t("settings.restore_default")).onClick(async () => {
        await set("");
        this.display();
      }));
      if (k === "prio") {
        this.chipListSetting(
          containerEl,
          t("settings.important_markers"),
          t("settings.tasks_containing_any_of_these"),
          "priorityMarkers",
          {
            tone: "prio",
            defaultValue: DEFAULTS.priorityMarkers,
            placeholder: t("settings.add_marker_placeholder")
          }
        );
      }
    }
    containerEl.createEl("h3", { text: t("settings.mainline") });
    this.toggleSetting(containerEl, t("config.mainline"), t("settings.tasks_whose_block_carries_a_1"), "showMain", {
      defaultOn: true,
      redraw: true,
      after: () => this.plugin.refreshCapacity()
    });
    if (s.showMain !== false) {
      this.toggleSetting(containerEl, t("settings.require_main_goal"), t("settings.require_main_goal_desc"), "requireMainGoal", { defaultOn: true, after: syncExpBtns });
      this.chipListSetting(containerEl, t("settings.mainline_reminder_times"), t("settings.at_these_times_if_the"), "mainNudge", {
        defaultValue: DEFAULTS.mainNudge,
        placeholder: t("settings.add_time_placeholder"),
        validate: (v) => parseHourClock(v) != null,
        normalize: (v) => fmtHourClock(parseHourClock(v))
      });
    }
    containerEl.createEl("h3", { text: t("settings.status_sound_startup") });
    this.toggleSetting(containerEl, t("settings.status_bar"), t("settings.a_permanent_item_at_the"), "statusBar", {
      defaultOn: true,
      redraw: true,
      after: () => this.plugin.refreshCapacity()
    });
    if (s.statusBar !== false) {
      const options = this.advancedSettings(containerEl, t("settings.status_bar_timer_alerts"));
      this.numberSetting(options, t("settings.highlight_continuous_work_after_minutes"), t("settings.after_working_on_one_thing"), "pomoMinutes", 0, 600);
      this.numberSetting(options, t("settings.forgotten_timer_reminder_minutes"), t("settings.after_a_timer_has_run"), "forgottenMinutes", 0, 1440);
    }
    this.toggleSetting(containerEl, t("settings.ui_sounds"), t("settings.a_very_soft_synthesized_sound"), "uiSound", {
      defaultOn: true,
      after: (v) => {
        if (v) this.plugin.sound("done");
      }
    });
    this.toggleSetting(containerEl, t("settings.open_today_s_note_on"), t("settings.today_follows_the_daily_note"), "openTodayOnStartup", { defaultOn: true });
    this.toggleSetting(containerEl, t("settings.show_nautilus_spiral_in_the"), t("settings.expands_the_left_sidebar_and"), "revealOnStartup", { defaultOn: true });
    if (desktop) {
      containerEl.createEl("h3", { text: macOS ? t("settings.macos_widgets_client_bridge") : t("settings.external_client_data_bridge") });
      new OB20.Setting(containerEl).setName(t("settings.export_data_for_widgets_external")).setDesc(macOS ? t("settings.exports_widgets_json_and_watches") : t("settings.exports_widgets_json_and_watches_1")).addToggle((tgl) => tgl.setValue(!!s.widgets).onChange(async (v) => {
        s.widgets = v;
        this.plugin._widgetText = "";
        this.plugin._widgetUsageCache = null;
        await this.plugin.saveData(s);
        if (v) {
          this.plugin.ensureWidgetInbox?.();
          this.plugin.widgetTick();
        } else this.plugin.stopWidgetInbox?.();
        this.display();
      }));
      if (s.widgets) {
        new OB20.Setting(containerEl).setName(t("settings.plan_note")).setDesc(t("settings.which_note_the_gantt_chart")).addText((inp) => inp.setPlaceholder(t("config.plan_md")).setValue(s.widgetPlan).onChange(async (v) => {
          s.widgetPlan = v.trim();
          await this.plugin.saveData(s);
          this.plugin.refresh();
        })).addButton((b) => b.setButtonText(t("modals.choose_file")).onClick(() => new VaultTemplatePickerModal(this.app, async (f) => {
          s.widgetPlan = f.path;
          await this.plugin.saveData(s);
          this.plugin.refresh();
          this.display();
        }).open()));
      }
    }
  }
  renderAbout(containerEl) {
    const s = this.plugin.settings;
    const host = this.plugin.host || defaultHost;
    const version = this.plugin.manifest?.version || "0.0.0";
    const stack = containerEl.createDiv({ cls: "naut-about-stack" });
    const support = stack.createDiv({ cls: "naut-about-card" });
    const supportHead = support.createDiv({ cls: "naut-about-card-head" });
    supportHead.createDiv({ cls: "naut-about-card-title", text: t("settings.version_and_support") });
    supportHead.createSpan({ cls: "naut-about-version-pill", text: `v${version}` });
    const meta = support.createDiv({ cls: "naut-about-meta" });
    meta.createDiv({ text: t("settings.version_license_tpl", { v0: version }) });
    meta.createDiv({ text: t("settings.about_support_desc") });
    const standaloneUpdates = !hostManagesPluginUpdates(this.app);
    const latestInfo = standaloneUpdates ? this.plugin._latestReleaseInfo : null;
    if (latestInfo && isNewerVersion(latestInfo.latestVersion, version)) {
      const banner = support.createDiv({ cls: "naut-about-update-banner" });
      banner.createSpan({ text: t("settings.update_available_banner_tpl", { v0: latestInfo.latestVersion }) });
      const updBtn = banner.createEl("button", { cls: "mod-cta", text: t("plugin.go_update"), attr: { type: "button" } });
      updBtn.onclick = () => host.openExternalUrl(latestInfo.url);
    }
    if (standaloneUpdates) {
      new OB20.Setting(support).setName(t("settings.auto_check_updates")).setDesc(t("settings.auto_check_updates_desc")).addToggle((tgl) => tgl.setValue(s.updateCheck !== false).onChange(async (v) => {
        s.updateCheck = v;
        await this.plugin.saveData(s);
      }));
    }
    support.createDiv({ cls: "naut-about-divider" });
    const btns = support.createDiv({ cls: "naut-about-actions" });
    if (standaloneUpdates) {
      const checkBtn = btns.createEl("button", { text: t("settings.check_for_updates"), attr: { type: "button" } });
      checkBtn.onclick = async () => {
        if (checkBtn.disabled) return;
        checkBtn.disabled = true;
        try {
          const res = await this.plugin.checkForUpdates?.({ manual: true });
          if (res && isNewerVersion(res.latestVersion, version)) this.display();
        } finally {
          checkBtn.disabled = false;
        }
      };
    }
    const wikiBtn = btns.createEl("button", { cls: "mod-cta", text: t("settings.open_wiki"), attr: { type: "button" } });
    wikiBtn.onclick = () => host.openExternalUrl(GITHUB_WIKI_URL);
    const repoBtn = btns.createEl("button", { text: t("settings.open_github_repo"), attr: { type: "button" } });
    repoBtn.onclick = () => host.openExternalUrl(GITHUB_REPO_URL);
    const issueBtn = btns.createEl("button", { text: t("settings.report_issue"), attr: { type: "button" } });
    issueBtn.onclick = () => host.openExternalUrl(GITHUB_ISSUES_URL);
    const roadmapBtn = btns.createEl("button", { text: t("settings.view_roadmap"), attr: { type: "button" } });
    roadmapBtn.onclick = () => host.openExternalUrl(ROADMAP_URL);
    const copyBtn = btns.createEl("button", { text: t("settings.copy_debug_info"), attr: { type: "button" } });
    copyBtn.onclick = () => this.plugin.copyDebugInfo?.();
    const intro = stack.createDiv({ cls: "naut-about-card naut-about-intro" });
    intro.createDiv({ cls: "naut-about-card-title", text: "Nautilus Spiral" });
    intro.createDiv({ cls: "naut-about-sub", text: t("settings.about_tagline") });
    const introBtns = intro.createDiv({ cls: "naut-about-actions" });
    const guideBtn = introBtns.createEl("button", { text: t("settings.open_guide_example"), attr: { type: "button" } });
    guideBtn.onclick = () => this.plugin.openWelcomeGuide?.();
  }
};

// src/ui/spiral/view.js
var OB27 = __toESM(require("obsidian"), 1);

// src/core/pinned-tasks.js
function taskPinKey(item) {
  return item && item.kind === "task" ? workKey(item.label) : "";
}
function resolvePinKey(itemOrKey) {
  if (typeof itemOrKey === "string") return workKey(itemOrKey);
  return taskPinKey(itemOrKey);
}
function getPinnedTaskKeys(pinnedTasks, dayKey) {
  if (!pinnedTasks || typeof pinnedTasks !== "object" || !dayKey) return [];
  const raw = pinnedTasks[dayKey];
  if (!Array.isArray(raw) || !raw.length) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const key = workKey(entry);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}
function isTaskPinned(pinnedTasks, dayKey, itemOrKey) {
  const key = resolvePinKey(itemOrKey);
  if (!dayKey || !key) return false;
  return getPinnedTaskKeys(pinnedTasks, dayKey).includes(key);
}
function togglePinnedTask(pinnedTasks, dayKey, itemOrKey) {
  const map = pinnedTasks && typeof pinnedTasks === "object" ? pinnedTasks : {};
  const key = resolvePinKey(itemOrKey);
  if (!dayKey || !key) return { pinnedTasks: map, key: "", pinned: false, changed: false };
  const cur = getPinnedTaskKeys(map, dayKey);
  if (cur.includes(key)) {
    const next = cur.filter((k) => k !== key);
    if (next.length) map[dayKey] = next;
    else delete map[dayKey];
    return { pinnedTasks: map, key, pinned: false, changed: true };
  }
  map[dayKey] = [...cur, key];
  return { pinnedTasks: map, key, pinned: true, changed: true };
}
function clearPinnedTasks(pinnedTasks, dayKey) {
  const map = pinnedTasks && typeof pinnedTasks === "object" ? pinnedTasks : {};
  if (!dayKey || !(dayKey in map)) return { pinnedTasks: map, changed: false };
  const hadItems = Array.isArray(map[dayKey]) && map[dayKey].length > 0;
  delete map[dayKey];
  return { pinnedTasks: map, changed: hadItems };
}
function partitionPinnedRows({
  pinnedKeys = [],
  upNextRows = [],
  overRows = [],
  parkedRows = [],
  doneRows = []
} = {}) {
  if (!Array.isArray(pinnedKeys) || !pinnedKeys.length) {
    return { pinnedRows: [], upNextRows, overRows, parkedRows, movedFromOver: false };
  }
  const keys = [];
  const seenKeys = /* @__PURE__ */ new Set();
  for (const raw of pinnedKeys) {
    if (typeof raw !== "string") continue;
    const k = workKey(raw);
    if (!k || seenKeys.has(k)) continue;
    seenKeys.add(k);
    keys.push(k);
  }
  if (!keys.length) {
    return { pinnedRows: [], upNextRows, overRows, parkedRows, movedFromOver: false };
  }
  const pinnedRows = [];
  const removedUpNext = /* @__PURE__ */ new Set();
  const removedOver = /* @__PURE__ */ new Set();
  const removedParked = /* @__PURE__ */ new Set();
  let movedFromOver = false;
  for (const key of keys) {
    let matchedForKey = false;
    for (const r of upNextRows) {
      if (removedUpNext.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true });
      removedUpNext.add(r);
      matchedForKey = true;
      for (const r2 of overRows) {
        if (removedOver.has(r2)) continue;
        if (r2.item === r.item || r.item?.line != null && r2.item?.line === r.item.line && taskPinKey(r2.item) === key) {
          removedOver.add(r2);
          movedFromOver = true;
        }
      }
    }
    for (const r of overRows) {
      if (removedOver.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true, canMenu: r.canMenu || Boolean(r.canPinMenu) });
      removedOver.add(r);
      movedFromOver = true;
      matchedForKey = true;
    }
    for (const r of parkedRows) {
      if (removedParked.has(r) || taskPinKey(r.item) !== key) continue;
      pinnedRows.push({ ...r, isPinned: true });
      removedParked.add(r);
      matchedForKey = true;
    }
    if (!matchedForKey) {
      for (const r of doneRows) {
        if (taskPinKey(r.item) !== key) continue;
        pinnedRows.push({ ...r, isPinned: true });
      }
    }
  }
  return {
    pinnedRows,
    upNextRows: upNextRows.filter((r) => !removedUpNext.has(r)),
    overRows: overRows.filter((r) => !removedOver.has(r)),
    parkedRows: parkedRows.filter((r) => !removedParked.has(r)),
    movedFromOver
  };
}

// src/ui/spiral/capacity-bar.js
function renderCapacitySection({
  root,
  plugin,
  file,
  date,
  cfg,
  cap: C,
  rawGaps,
  items,
  orphans,
  plan,
  effContent,
  M,
  cal,
  games,
  bounds,
  now,
  dayRel,
  rv
}) {
  const S0 = cfg.dayStart * 60, E0 = cfg.dayEnd * 60;
  const S1 = bounds.start ?? S0, E1 = bounds.end ?? E0;
  const cap = root.createDiv({ cls: "naut-cap" });
  const bar = cap.createDiv({ cls: "naut-bar" });
  const barTask = bar.createDiv({ cls: "naut-bar-task", attr: { style: `width:${C.taskPct}%` } });
  const barFree = bar.createDiv({ cls: "naut-bar-free", attr: { style: `width:${C.freePct}%` } });
  const barOver = bar.createDiv({ cls: "naut-bar-over", attr: { style: `width:${C.overPct}%` } });
  const row = (cls, icon, title, iconCls = "") => {
    const r = cap.createDiv({ cls: "naut-cap-row" + (cls ? " " + cls : ""), attr: title ? { title } : {} });
    r.createSpan({ cls: "naut-cap-ico" + (iconCls ? " " + iconCls : ""), text: icon });
    return r.createSpan({ cls: "naut-cap-val" });
  };
  const upto = dayRel === 0 ? Math.min(Math.max(now, S1), E1) : dayRel < 0 ? E1 : S1;
  const mine = [
    ...items.filter((i) => i.kind === "event").map((e) => [e.start, e.end]),
    ...items.filter((i) => isCountedDoneTask(i)).flatMap((tk) => tk.segments || []),
    ...plan.queue.flatMap((tk) => tk.segments.slice(0, tk.workedN)),
    ...plan.suspended.flatMap((tk) => tk.worked || []),
    ...orphans.flatMap((o) => o.segs || [])
  ];
  const notes = [
    t("spiral.schedulable_time_you_can_still_tpl", { v0: dur(C.available), v1: dur(C.totalAvailable) }),
    t("spiral.events_event_time_not_yet_tpl", { v0: dur(C.fixed), v1: dur(C.totalFixed) }),
    C.status.key === "overload" ? t("spiral.overload_how_far_planned_work") : C.status.key === "fragmented" ? t("spiral.no_gap_fits_enough_time") : t("spiral.spare_time_still_free_after"),
    t("spiral.free_spare_schedulable_time_for")
  ];
  if (C.burning) {
    notes.push(C.burning === "available" ? t("spiral.schedulable_time_is_slipping_away") : t("spiral.event_time_is_slipping_away"));
  }
  if (rv && plan.demand >= 15) {
    let calHit = 0, calDemand = 0;
    if (rv.catMap) {
      const jLines = splitLines(effContent);
      for (const tk of plan.queue || []) {
        const rem = Math.max(0, tk.remaining ?? tk.dur ?? 0);
        const calEst = calibratedEstimate(jLines[tk.line] || "", rem, rv.catMap);
        if (calEst) {
          calHit++;
          calDemand += calEst.calibratedMin;
        } else calDemand += rem;
      }
    }
    if (calHit > 0 && Math.abs(calDemand - plan.demand) >= 5) {
      notes.push(t("spiral.about_by_tag_link_history_tpl", { v0: dur(calDemand), v1: calHit }));
    } else if (rv.n >= 10 && Math.abs(rv.ratio - 1) >= 0.15) {
      notes.push(t("spiral.about_going_by_your_history_tpl", {
        v0: dur(plan.demand * rv.ratio),
        v1: rv.days,
        v2: rv.n,
        v3: rv.ratio.toFixed(2)
      }));
    }
  }
  const revNote = getHooks().buildDayReviewNote?.({ items });
  if (revNote) notes.push(revNote);
  if (games.length) {
    const by = {};
    for (const [a, b, n] of games) by[n] = (by[n] || 0) + b - a;
    const detail = Object.keys(by).length > 1 || !by.Steam ? t("spiral.msg") + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, m]) => `${n} ${dur(m)}`).join(" · ") : "";
    notes.push(t("spiral.gaming_tpl", { v0: dur(unionMin(games)) }) + detail + t("spiral.thin_lines_on_the_inner"));
  }
  if (cfg.showUnrecorded !== false && upto - S1 >= 10) {
    const past = upto - S1;
    const len = (segs) => segs.reduce((k, [a, b]) => k + b - a, 0);
    const none = len(rawGaps);
    const byMe = past - len(pastGaps(S1, E1, upto, mine));
    notes.push(t("spiral.gone_recorded_unrecorded_by_you_tpl", {
      v0: dur(past),
      v1: dur(past - none),
      v2: Math.round((past - none) / past * 100),
      v3: dur(none),
      v4: dur(byMe),
      v5: dur(past - none - byMe)
    }));
  }
  const plan1 = row("naut-cap-plan", "📋", notes.join("\n"));
  const planDemandEl = plan1.createSpan({ text: t("spiral.planned_tpl", { v0: dur(C.demand) }) });
  const planStatusEl = plan1.createSpan({
    cls: C.status.key === "remaining" ? "naut-cap-ok" : "naut-over-text",
    text: `${C.status.label} ${dur(C.status.value)}`
  });
  const planLeftEl = plan1.createSpan({
    cls: `naut-left is-${C.tone}`,
    text: t("spiral.free_tpl", { v0: C.left })
  });
  let updateBudget = null;
  if (dayRel >= 0 || C.totalFixed > 0) {
    const budgetRow = row("naut-cap-budget", "", notes.join("\n"));
    const budgetAvailEl = budgetRow.createSpan({ cls: "naut-cap-budget-part" });
    const budgetAvailFire = budgetRow.createSpan({ cls: "naut-burn", text: "🔥" });
    const budgetEventsWrap = C.totalFixed > 0 ? budgetRow.createSpan({ cls: "naut-cap-budget-events" }) : null;
    const budgetEventsEl = budgetEventsWrap ? budgetEventsWrap.createSpan({ cls: "naut-cap-budget-part" }) : null;
    const budgetEventsFire = budgetEventsWrap ? budgetEventsWrap.createSpan({ cls: "naut-burn", text: "🔥" }) : null;
    updateBudget = (curC) => {
      budgetAvailEl.setText(t("spiral.budget_avail_tpl", { v0: dur(curC.available), v1: dur(curC.totalAvailable) }));
      budgetAvailFire.style.display = curC.burning === "available" ? "" : "none";
      if (budgetEventsEl && budgetEventsFire) {
        budgetEventsEl.setText(` · ${t("spiral.budget_events_tpl", { v0: dur(curC.fixed), v1: dur(curC.totalFixed) })}`);
        budgetEventsFire.style.display = curC.burning === "events" ? "" : "none";
      }
    };
    updateBudget(C);
  }
  if (cfg.showMain !== false && (M.blocks.length || dayRel >= 0)) {
    const nx = mainNext(M);
    const hist = plugin.mainHistory(date);
    const tip = [
      t("spiral.mainline_tasks_whose_block_carries_tpl"),
      ...M.blocks.map((b) => `${b.done === b.total ? "●" : b.tasks.some((tk) => tk.state === "doing") ? "◐" : "○"} ${b.label}${b.total > 1 ? t("spiral.msg_tpl", { v0: b.done, v1: b.total }) : ""}`),
      hist.length ? t("spiral.last_7_days") + hist.map((h) => `${h.d.format("dd")} ${h.done}/${h.total}`).join(" · ") : "",
      nx ? t("spiral.click_to_jump_to_the") : ""
    ].filter(Boolean).join("\n");
    const v = row("naut-cap-main", "🎯", tip);
    if (!M.blocks.length) {
      v.createSpan({ cls: "naut-muted", text: t("spiral.no_mainline_yet_mark_the") });
    } else {
      v.createSpan({ cls: "naut-main-pips", text: mainPips(M) });
      v.createSpan({ text: t("spiral.mainline_tpl", { v0: M.done, v1: M.total }) });
      if (!nx) v.createSpan({ cls: "naut-cap-ok", text: t("spiral.all_done") });
      else if (dayRel >= 0) v.createSpan({ text: ` · ${nx.state === "doing" ? t("modals.doing") : t("spiral.next")} ${nx.label}` });
      else v.createSpan({ cls: "naut-over-text", text: t("spiral.to_go_tpl", { v0: M.total - M.done }) });
      v.parentElement.addClass("mod-clickable");
      v.parentElement.onclick = () => plugin.openLine(file, nx ? nx.line : M.blocks[0].line);
    }
  }
  if (cal && cal.error) row("is-error", "📅", cal.error).setText(splitLines(cal.error)[0]);
  return { barTask, barFree, barOver, planDemandEl, planStatusEl, planLeftEl, updateBudget };
}

// src/ui/spiral/header.js
var OB21 = __toESM(require("obsidian"), 1);
function renderSpiralHeader({ root, view, plugin, file, date, dayKey, cfg, labelPolicy, playing }) {
  const head = root.createDiv({ cls: "naut-head" });
  const prev = head.createEl("button", { text: "‹" });
  head.createSpan({ cls: "naut-date", text: date.format(t("spiral.ddd_mmm_d")) });
  const next = head.createEl("button", { text: "›" });
  const todayBtn = head.createEl("button", { text: t("modals.today") });
  prev.onclick = () => view.go(view.offset - 1);
  next.onclick = () => view.go(view.offset + 1);
  todayBtn.onclick = () => view.go(0);
  todayBtn.disabled = view.offset === 0;
  {
    const b = resolveDayBounds(cfg, date.format(cfg.format)).bounds;
    const set = b.start != null || b.end != null;
    const curPreset = matchSchedulePreset(cfg);
    const schedPrefix = `${curPreset ? curPreset.name : t("spiral.custom_schedule")}（${formatScheduleDesc(cfg)}）`;
    const schedSuffix = set ? t("spiral.today_tpl", {
      v0: b.start != null ? clockDay(b.start) : "--:--",
      v1: b.end != null ? clockDay(b.end) : "--:--"
    }) : t("spiral.click_to_switch_preset_or");
    const schedBtn = head.createEl("button", {
      cls: "naut-playback naut-head-btn naut-schedule-btn" + (set ? " is-on" : ""),
      attr: { "aria-label": schedPrefix + schedSuffix }
    });
    if (OB21.setIcon) {
      OB21.setIcon(schedBtn, "sun-moon");
      if (!schedBtn.querySelector("svg")) OB21.setIcon(schedBtn, "clock");
    } else {
      schedBtn.setText("☀");
    }
    schedBtn.onclick = (e) => view.openScheduleMenu(e, date, dayKey, schedBtn);
  }
  if (!isVaultFile(file)) {
    root.createDiv({ cls: "naut-empty", text: t("spiral.doesn_t_exist_yet_tpl", { v0: view.path() }) });
    return { missingFile: true };
  }
  const showLabelsNow = !playing && labelPolicy.show;
  const hideDoneBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (cfg.hideDoneOnSpiral ? " is-on" : ""),
    attr: {
      "aria-label": cfg.hideDoneOnSpiral ? t("spiral.show_completed_segments_on_spiral") : t("spiral.hide_completed_segments_on_spiral")
    }
  });
  if (OB21.setIcon) OB21.setIcon(hideDoneBtn, cfg.hideDoneOnSpiral ? "eye-off" : "eye");
  else hideDoneBtn.setText(cfg.hideDoneOnSpiral ? "🙈" : "👁");
  hideDoneBtn.onclick = () => {
    cfg.hideDoneOnSpiral = !cfg.hideDoneOnSpiral;
    plugin.saveSoon();
    view.render({ force: true });
  };
  const modeNext = { auto: "active", active: "on", on: "off", off: "auto" };
  const modeTip = {
    auto: t("spiral.outer_labels_auto_all_on"),
    active: t("spiral.outer_labels_active_events_only"),
    on: t("spiral.outer_labels_all_including_done"),
    off: t("spiral.outer_labels_off_click_to")
  };
  const curMode = ["auto", "active", "on", "off"].includes(cfg.showSpiralLabels) ? cfg.showSpiralLabels : "auto";
  const labelBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (showLabelsNow ? " is-on" : ""),
    attr: { "aria-label": modeTip[curMode] || modeTip.auto, "data-mode": curMode }
  });
  const shortNotice = {
    auto: t("spiral.outer_labels_auto"),
    active: t("spiral.outer_labels_active_events_only_1"),
    on: t("spiral.outer_labels_all_including_done_1"),
    off: t("spiral.outer_labels_off")
  };
  if (OB21.setIcon) OB21.setIcon(labelBtn, "tag");
  else labelBtn.setText("🏷");
  labelBtn.onclick = () => {
    const nextMode = modeNext[curMode] || "auto";
    cfg.showSpiralLabels = nextMode;
    plugin.saveSoon();
    new OB21.Notice(shortNotice[nextMode] || shortNotice.auto, 1600);
    view.render({ force: true });
  };
  labelBtn.oncontextmenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const menu = new OB21.Menu();
    for (const [id, title] of [
      ["auto", t("spiral.auto_all_on_wide_active")],
      ["active", t("spiral.active_events_only_hide_done")],
      ["on", t("spiral.all_labels_including_done")],
      ["off", t("spiral.hide_outer_labels")]
    ]) {
      menu.addItem((mi) => {
        mi.setTitle(title);
        if (curMode === id && typeof mi.setChecked === "function") mi.setChecked(true);
        mi.onClick(() => {
          cfg.showSpiralLabels = id;
          plugin.saveSoon();
          view.render({ force: true });
        });
      });
    }
    menu.showAtMouseEvent(e);
  };
  const collapseBtn = head.createEl("button", {
    cls: "naut-playback naut-head-btn" + (cfg.spiralCollapsed ? " is-on" : ""),
    attr: {
      "aria-label": cfg.spiralCollapsed ? t("spiral.expand_spiral_chart") : t("spiral.collapse_spiral_chart_keeps_capacity")
    }
  });
  if (OB21.setIcon) OB21.setIcon(collapseBtn, cfg.spiralCollapsed ? "chevron-right" : "chevron-down");
  else collapseBtn.setText(cfg.spiralCollapsed ? "▸" : "▾");
  collapseBtn.onclick = () => {
    cfg.spiralCollapsed = !cfg.spiralCollapsed;
    plugin.saveSoon();
    view.render({ force: true });
  };
  const rvBtn = head.createEl("button", {
    cls: "naut-playback",
    attr: { "aria-label": t("spiral.open_full_review_day_week") }
  });
  if (OB21.setIcon) OB21.setIcon(rvBtn, "bar-chart-2");
  else rvBtn.setText("📊");
  rvBtn.onclick = () => plugin.openReviewView(view.offset ? { mode: "day", offset: view.offset } : { offset: 0 });
  const pb = head.createEl("button", {
    cls: "naut-playback" + (playing ? " is-playing" : ""),
    attr: {
      "aria-label": playing ? t("spiral.stop_playback") : t("spiral.play_back_the_whole_day")
    }
  });
  if (OB21.setIcon) OB21.setIcon(pb, "play");
  else pb.setText("⏵");
  pb.onclick = () => view.play();
  return { missingFile: false };
}

// src/ui/spiral/menus.js
var OB25 = __toESM(require("obsidian"), 1);

// src/ui/modals/actual-time-modal.js
var OB22 = __toESM(require("obsidian"), 1);
var ActualTimeModal = class extends OB22.Modal {
  constructor(app, plugin, { item, onSaved }) {
    super(app);
    this.plugin = plugin;
    this.item = item;
    this.onSaved = onSaved;
  }
  _initialValue() {
    const it = this.item;
    if (!it) return "";
    if (it.clock && !it.clock.isAgent) {
      if (it.clock.segs?.length === 1) {
        return `${clock(it.clock.segs[0][0])}-${clock(it.clock.segs[0][1])}`;
      }
      if (it.clock.total > 0) return durTag(it.clock.total);
    }
    if (Array.isArray(it.actual) && it.actual.length === 2) {
      return `${clock(it.actual[0])}-${clock(it.actual[1])}`;
    }
    return "";
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("naut-bounds-modal", "naut-actual-modal");
    contentEl.createEl("h3", { text: t("modals.record_actual_time") });
    if (this.item?.label) {
      contentEl.createDiv({ cls: "naut-proj-note", text: this.item.label });
    }
    const row = contentEl.createDiv({ cls: "naut-bounds-row" });
    row.createSpan({ cls: "naut-bounds-name", text: t("modals.actual_time_label") });
    const inp = row.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp",
      attr: { placeholder: t("modals.actual_time_placeholder") }
    });
    inp.value = this._initialValue();
    const presets = contentEl.createDiv({ cls: "naut-actual-presets" });
    for (const label of ["15m", "30m", "45m", "1h"]) {
      const btn = presets.createEl("button", { type: "button", text: label });
      btn.onclick = () => {
        inp.value = label;
        err.setText("");
        inp.focus();
      };
    }
    contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.actual_time_hint") });
    const err = contentEl.createDiv({ cls: "naut-bounds-err" });
    let saving = false;
    const save = async () => {
      if (saving) return;
      const parsed = parseActualTimeInput(inp.value, this.plugin?.settings || {});
      if (parsed.empty) {
        err.setText(t("modals.actual_time_required"));
        inp.focus();
        return;
      }
      if (parsed.bad) {
        err.setText(parsed.bad);
        inp.focus();
        return;
      }
      saving = true;
      try {
        await this.onSaved?.(parsed);
        const msg = parsed.kind === "range" ? `⏱ ${clockRange(parsed.start, parsed.end)} · ${dur(parsed.minutes)}` : `⏱ ${dur(parsed.minutes)}`;
        new OB22.Notice(msg);
        this.close();
      } finally {
        saving = false;
      }
    };
    inp.addEventListener("input", () => err.setText(""));
    inp.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && !ev.isComposing) {
        ev.preventDefault();
        save();
      }
    });
    const bar = contentEl.createDiv({ cls: "naut-ai-sess-btns" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    setTimeout(() => {
      inp.focus();
      inp.select();
    }, 0);
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/ai-sessions-modal.js
var OB23 = __toESM(require("obsidian"), 1);
var AiSessionsModal = class extends OB23.Modal {
  constructor(plugin, title, groups) {
    super(plugin.app);
    this.plugin = plugin;
    this.title = title;
    this.groups = groups;
  }
  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("naut-ai-modal");
    contentEl.createEl("h3", { text: this.title });
    if (typeof this.plugin.agentDeck()?.openSessionBySid !== "function") {
      contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.client_terminal_and_copy_options") });
    }
    for (const g of this.groups) {
      if (g.name) {
        const h = contentEl.createDiv({ cls: "naut-ai-group" });
        h.createSpan({ text: g.name });
        if (g.sub) h.createSpan({ cls: "naut-muted", text: ` · ${g.sub}` });
      }
      const rel = g.list.filter((x) => x.related), weak = g.list.filter((x) => !x.related);
      if (!rel.length) {
        contentEl.createDiv({
          cls: "naut-proj-note",
          text: weak.length ? t("modals.no_session_looks_related_no") : t("modals.no_agent_sessions_in_this")
        });
      }
      for (const x of rel) this.session(contentEl, x);
      if (weak.length) {
        const more = contentEl.createEl("details", { cls: "naut-ai-more" });
        more.createEl("summary", { text: t("modals.other_sessions_in_the_same_tpl", { v0: weak.length }) });
        for (const x of weak) this.session(more, x);
      }
    }
  }
  session(parent, x) {
    const agent = aiAgent(x);
    const catalog = this.plugin?._deckAgentCatalog || null;
    const box = parent.createDiv({ cls: `naut-ai-sess ${AI_AGENTS[agent] ? `naut-by-${agent}` : ""}` + (x.related ? "" : " is-weak") });
    if (!AI_AGENTS[agent]) box.style.setProperty("--naut-ai", aiAgentColor(agent, catalog));
    const first = (x.text || "").split(" / ")[0];
    box.createDiv({ cls: "naut-ai-sess-title", text: x.title || first.slice(0, 120) || t("modals.untitled") });
    if (x.title && first) box.createDiv({ cls: "naut-ai-sess-text", text: first.slice(0, 200) });
    const viaDeck = typeof this.plugin.agentDeck()?.openSessionBySid === "function";
    const cli = agent === "codex" || x.app === "cli";
    const when = x.overlap != null ? t("modals.overlaps_this_task_by_tpl", { v0: dur(x.overlap) }) : x.stopped ? t("modals.last_active_tpl", { v0: clock(x.lastAt) }) : t("modals.still_active_at_tpl", { v0: clock(x.lastAt) });
    const freshSub = x.fresh != null ? t("modals.fresh_input_sub", { v0: fmtTok(x.fresh) }) : "";
    box.createDiv({
      cls: "naut-ai-sess-meta",
      text: t("modals.in_this_session_that_day_tpl", {
        v0: aiWhere(x, catalog),
        v1: x.cwd || x.dir,
        v2: when,
        v3: dur(x.min),
        v4: fmtTok(tokUsed(x)),
        v5: fmtTok(x.out),
        v6: freshSub
      })
    });
    const bar = box.createDiv({ cls: "naut-ai-sess-btns" });
    const canConv = typeof this.plugin.agentDeck()?.openConversation === "function";
    if (canConv) {
      bar.createEl("button", { cls: "mod-cta", text: t("spiral.view_original_conversation") }).onclick = () => {
        this.plugin.openAgentConversation({ ...x, sid: x.sid, agent }, agent);
        this.close();
      };
    }
    if (viaDeck) {
      bar.createEl("button", {
        cls: canConv ? "" : "mod-cta",
        text: canConv ? t("spiral.open_in_agent_client") : t("modals.open_session")
      }).onclick = () => {
        this.plugin.openAgentSession(x.sid, agent, x);
        this.close();
      };
    }
    const copyText = async (text) => {
      try {
        if (!await this.plugin.host.writeClipboard(text)) throw new Error("clipboard unavailable");
        new OB23.Notice(t("modals.copied") + text);
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
    };
    if (agent === "dsh") {
      if (!viaDeck) bar.createEl("button", { cls: "mod-cta", text: t("modals.open_deepseek_harness") }).onclick = () => {
        this.plugin.host.openExternalUrl("dsh://open");
        this.close();
      };
      bar.createEl("button", { text: t("modals.copy_session_id") }).onclick = () => copyText(x.sid);
      return;
    }
    if (agent !== "claude" && agent !== "codex") {
      bar.createEl("button", { text: t("modals.copy_session_id") }).onclick = () => copyText(x.sid);
      return;
    }
    const cmd = buildTerminalResumeCommand(agent, x.sid, x.cwd, this.plugin.host.platform());
    if (agent === "claude") {
      const desk = bar.createEl("button", { cls: cli || viaDeck ? "" : "mod-cta", text: t("modals.open_in_claude") });
      desk.onclick = () => {
        this.plugin.host.openExternalUrl(`claude://resume?session=${x.sid}`);
        this.close();
      };
    }
    const canLaunchTerminal = this.plugin.host.capabilities.terminalLaunch;
    if (canLaunchTerminal) {
      const term = bar.createEl("button", { cls: cli && !viaDeck ? "mod-cta" : "", text: t("modals.continue_in_terminal") });
      term.onclick = () => {
        this.plugin.host.openInTerminal(cmd, x.cwd);
        this.close();
      };
    }
    bar.createEl("button", { cls: !canLaunchTerminal && cli && !viaDeck ? "mod-cta" : "", text: t("modals.copy_command") }).onclick = () => copyText(cmd);
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/modals/slot-entry-modal.js
var OB24 = __toESM(require("obsidian"), 1);
var RANGE_PRESETS = [
  ["15m", 15],
  ["30m", 30],
  ["1h", 60]
];
var TODO_PRESETS = ["15m", "30m", "45m", "1h"];
var PRIO_OPTIONS = [
  ["", "modals.entry_priority_none"],
  ["A", "[#A]"],
  ["B", "[#B]"],
  ["C", "[#C]"]
];
function formatRangeInput(start, end) {
  const s = Math.round(start);
  const e = Math.round(end);
  return `${clock(s)}-${s < 1440 && e === 1440 ? "24:00" : clock(e)}`;
}
var SpiralSlotEntryModal = class extends OB24.Modal {
  constructor(app, plugin, { block, initialMode = "scheduled", onSaved }) {
    super(app);
    this.plugin = plugin;
    this.block = block;
    this.initialMode = initialMode;
    this.onSaved = onSaved;
  }
  onOpen() {
    const { contentEl } = this;
    const cfg = this.plugin?.settings || {};
    const b = this.block || { kind: "slot", start: 540, end: 570 };
    const isGap = b.kind === "gap";
    const modes = isGap ? ["done", "event"] : ["scheduled", "event", "todo"];
    let mode = modes.includes(this.initialMode) ? this.initialMode : modes[0];
    let priority = "";
    const sug = suggestSlotRange(b.start, b.end, b.clickedMin, {
      defaultDur: Math.max(30, Number(cfg.defaultDur) || 30),
      preferFullMax: isGap ? 120 : 60
    });
    const defTodoDur = durTag(Math.min(Math.max(5, b.end - b.start), Number(cfg.defaultDur) || 30));
    let savedRangeText = formatRangeInput(sug.start, sug.end);
    let savedTodoText = defTodoDur;
    contentEl.addClass("naut-bounds-modal", "naut-slot-entry-modal");
    contentEl.createEl("h3", {
      text: isGap ? t("modals.backfill_gap_entry_title") : t("modals.new_slot_entry_title")
    });
    contentEl.createDiv({
      cls: "naut-proj-note",
      text: `${clockRange(b.start, b.end)} · ${dur(b.end - b.start)}`
    });
    const modeBar = contentEl.createDiv({ cls: "naut-slot-pills" });
    const modeBtns = /* @__PURE__ */ new Map();
    const modeLabelKey = {
      scheduled: "modals.entry_mode_scheduled",
      event: "modals.entry_mode_event",
      todo: "modals.entry_mode_todo",
      done: "modals.entry_mode_done"
    };
    const titleRow = contentEl.createDiv({ cls: "naut-bounds-row" });
    titleRow.createSpan({ cls: "naut-bounds-name", text: t("modals.entry_content_label") });
    const titleInp = titleRow.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp",
      attr: { placeholder: t("modals.entry_content_placeholder") }
    });
    const timeRow = contentEl.createDiv({ cls: "naut-bounds-row" });
    const timeLabel = timeRow.createSpan({ cls: "naut-bounds-name" });
    const timeInp = timeRow.createEl("input", {
      type: "text",
      cls: "naut-preset-name-inp"
    });
    const presetsEl = contentEl.createDiv({ cls: "naut-actual-presets" });
    const prioRow = contentEl.createDiv({ cls: "naut-bounds-row" });
    prioRow.createSpan({ cls: "naut-bounds-name", text: t("modals.entry_priority_label") });
    const prioBar = prioRow.createDiv({ cls: "naut-slot-pills naut-slot-prio" });
    const prioBtns = /* @__PURE__ */ new Map();
    const previewEl = contentEl.createDiv({ cls: "naut-proj-note naut-slot-preview" });
    const err = contentEl.createDiv({ cls: "naut-bounds-err" });
    const resolveRangeFromInput = () => {
      const parsed = parseActualTimeInput(timeInp.value, cfg);
      if (parsed.empty || parsed.bad) return parsed;
      if (parsed.kind === "range") return parsed;
      return { kind: "range", start: sug.start, end: sug.start + parsed.minutes, minutes: parsed.minutes };
    };
    const buildCandidateLine = (rawTitle) => {
      if (mode === "todo") {
        const rawDur = timeInp.value.trim();
        let duration = null;
        if (rawDur) {
          const parsed2 = parseActualTimeInput(rawDur, cfg);
          if (parsed2.kind !== "duration") return { bad: parsed2.bad || t("modals.actual_time_invalid_tpl", { v0: rawDur }) };
          duration = parsed2.minutes;
        }
        return { line: formatSpiralEntryLine({ mode, title: rawTitle, duration, priority }) };
      }
      const parsed = resolveRangeFromInput();
      if (parsed.empty) return { bad: t("modals.entry_range_required") };
      if (parsed.bad) return { bad: parsed.bad };
      return { line: formatSpiralEntryLine({ mode, title: rawTitle, start: parsed.start, end: parsed.end, priority }) };
    };
    const updatePreview = () => {
      const cleanTitle = titleInp.value.trim();
      if (!cleanTitle) {
        previewEl.setText("");
        return;
      }
      const res = buildCandidateLine(cleanTitle);
      previewEl.setText(res.line ? `→ ${res.line}` : "");
    };
    const renderPresets = () => {
      presetsEl.empty();
      if (mode === "todo") {
        for (const label of TODO_PRESETS) {
          const btn = presetsEl.createEl("button", { type: "button", text: label });
          btn.onclick = () => {
            timeInp.value = label;
            savedTodoText = label;
            err.setText("");
            updatePreview();
            titleInp.focus();
          };
        }
        return;
      }
      for (const [label, mins] of RANGE_PRESETS) {
        const btn = presetsEl.createEl("button", { type: "button", text: label });
        btn.onclick = () => {
          const cur = resolveRangeFromInput();
          let start = cur.kind === "range" ? cur.start : sug.start;
          if (start + mins > b.end && b.end - b.start >= mins) start = b.end - mins;
          timeInp.value = formatRangeInput(start, start + mins);
          savedRangeText = timeInp.value;
          err.setText("");
          updatePreview();
          titleInp.focus();
        };
      }
      const fullBtn = presetsEl.createEl("button", {
        type: "button",
        text: t("modals.entry_whole_slot_tpl", { v0: dur(b.end - b.start) })
      });
      fullBtn.onclick = () => {
        timeInp.value = formatRangeInput(b.start, b.end);
        savedRangeText = timeInp.value;
        err.setText("");
        updatePreview();
        titleInp.focus();
      };
    };
    const syncModeUi = () => {
      for (const [m, btn] of modeBtns) btn.toggleClass("is-active", m === mode);
      const isTodo = mode === "todo";
      timeLabel.setText(isTodo ? t("modals.entry_duration_label") : t("modals.entry_range_label"));
      timeInp.setAttribute("placeholder", isTodo ? t("modals.entry_duration_placeholder") : t("modals.entry_range_placeholder"));
      timeInp.value = isTodo ? savedTodoText : savedRangeText;
      prioRow.toggleClass("is-hidden", mode === "event");
      renderPresets();
      err.setText("");
      updatePreview();
    };
    for (const m of modes) {
      const btn = modeBar.createEl("button", { type: "button", text: t(modeLabelKey[m]) });
      btn.onclick = () => {
        if (m === mode) return;
        if (mode === "todo") savedTodoText = timeInp.value;
        else savedRangeText = timeInp.value;
        mode = m;
        syncModeUi();
        titleInp.focus();
      };
      modeBtns.set(m, btn);
    }
    for (const [val, lbl] of PRIO_OPTIONS) {
      const btn = prioBar.createEl("button", {
        type: "button",
        text: val ? lbl : t(lbl)
      });
      btn.toggleClass("is-active", priority === val);
      btn.onclick = () => {
        priority = val;
        for (const [k, bEl] of prioBtns) bEl.toggleClass("is-active", k === priority);
        updatePreview();
        titleInp.focus();
      };
      prioBtns.set(val, btn);
    }
    let saving = false;
    const save = async () => {
      if (saving) return;
      const cleanTitle = titleInp.value.trim();
      if (!cleanTitle) {
        err.setText(t("modals.entry_content_required"));
        titleInp.focus();
        return;
      }
      const res = buildCandidateLine(cleanTitle);
      if (res.bad || !res.line) {
        err.setText(res.bad || t("modals.entry_range_required"));
        timeInp.focus();
        return;
      }
      saving = true;
      try {
        await this.onSaved?.(res.line);
        new OB24.Notice(res.line);
        this.close();
      } finally {
        saving = false;
      }
    };
    titleInp.addEventListener("input", () => {
      err.setText("");
      updatePreview();
    });
    timeInp.addEventListener("input", () => {
      if (mode === "todo") savedTodoText = timeInp.value;
      else savedRangeText = timeInp.value;
      err.setText("");
      updatePreview();
    });
    const onEnter = (ev) => {
      if (ev.key === "Enter" && !ev.isComposing) {
        ev.preventDefault();
        save();
      }
    };
    titleInp.addEventListener("keydown", onEnter);
    timeInp.addEventListener("keydown", onEnter);
    const bar = contentEl.createDiv({ cls: "naut-ai-sess-btns" });
    bar.createEl("button", { cls: "mod-cta", text: t("modals.save") }).onclick = save;
    bar.createEl("button", { text: t("modals.cancel") }).onclick = () => this.close();
    syncModeUi();
    setHostTimeout(() => titleInp.focus(), 0);
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/spiral/submenu-aim.js
var MOUSE_LOCS_TRACKED = 3;
var HOVER_EVENT_TYPES = [
  "mouseenter",
  "mouseover",
  "mousemove",
  "pointerenter",
  "pointerover",
  "pointermove"
];
function isValidPoint(p) {
  return Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);
}
function isValidRect(r) {
  return Boolean(r) && Number.isFinite(r.left) && Number.isFinite(r.right) && Number.isFinite(r.top) && Number.isFinite(r.bottom) && Number.isFinite(r.width) && Number.isFinite(r.height) && r.width > 0 && r.height > 0;
}
function pointInRect(p, r) {
  return p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
}
function pointInTriangle(p, a, b, c) {
  if (!isValidPoint(p) || !isValidPoint(a) || !isValidPoint(b) || !isValidPoint(c)) return false;
  const area2 = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (!Number.isFinite(area2) || Math.abs(area2) < 1e-6) return false;
  const eps = 1e-6;
  const s1 = (p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x);
  const s2 = (p.x - b.x) * (c.y - b.y) - (p.y - b.y) * (c.x - b.x);
  const s3 = (p.x - c.x) * (a.y - c.y) - (p.y - c.y) * (a.x - c.x);
  const hasNeg = s1 < -eps || s2 < -eps || s3 < -eps;
  const hasPos = s1 > eps || s2 > eps || s3 > eps;
  return !(hasNeg && hasPos);
}
function computeSafeTriangle(anchor, subRect, parentRect, { padY = 8 } = {}) {
  const parentCenterX = parentRect.left + parentRect.width / 2;
  const subCenterX = subRect.left + subRect.width / 2;
  const side = subCenterX >= parentCenterX ? "right" : "left";
  const edgeX = side === "right" ? subRect.left : subRect.right;
  return {
    side,
    edgeX,
    a: { x: anchor.x, y: anchor.y },
    b: { x: edgeX, y: subRect.top - padY },
    c: { x: edgeX, y: subRect.bottom + padY }
  };
}
function isPointerMovingTowardSubmenu({
  point,
  prevPoint,
  anchor,
  subRect,
  parentRect,
  padY = 8,
  reverseTolerance = 3
} = {}) {
  if (!isValidPoint(point) || !isValidPoint(anchor) || !isValidRect(subRect) || !isValidRect(parentRect)) {
    return false;
  }
  if (pointInRect(point, subRect)) return false;
  const tri = computeSafeTriangle(anchor, subRect, parentRect, { padY });
  if (isValidPoint(prevPoint)) {
    const reversed = tri.side === "right" ? point.x < prevPoint.x - reverseTolerance : point.x > prevPoint.x + reverseTolerance;
    if (reversed) return false;
  }
  const madeProgress = tri.side === "right" ? point.x > anchor.x : point.x < anchor.x;
  if (!madeProgress) return false;
  return pointInTriangle(point, tri.a, tri.b, tri.c);
}
function attachSubmenuSafeTriangle(menu, entries, { idleMs = 260, padY = 8 } = {}) {
  const menuDom = menu?.dom;
  if (!menu || menu.isNative === true || !menuDom || !menuDom.isConnected || typeof menuDom.addEventListener !== "function" || !Array.isArray(entries) || !entries.length) {
    return () => {
    };
  }
  const doc = menuDom.ownerDocument;
  const win = doc?.defaultView;
  const ac = new AbortController();
  let locHistory = [];
  let lastPt = null;
  let activeEntry = null;
  let suppressedTarget = null;
  let suppressedPt = null;
  let idleTimer = null;
  let bypass = false;
  const pushLoc = (pt) => {
    locHistory.push(pt);
    if (locHistory.length > MOUSE_LOCS_TRACKED) locHistory.shift();
    lastPt = pt;
  };
  const clearIdle = () => {
    if (idleTimer != null) {
      clearHostTimeout(idleTimer);
      idleTimer = null;
    }
  };
  const getVisibleRect = (el) => {
    if (!el || !el.isConnected || typeof el.getBoundingClientRect !== "function") return null;
    if (typeof win?.getComputedStyle === "function") {
      const st = win.getComputedStyle(el);
      if (st && (st.display === "none" || st.visibility === "hidden")) return null;
    }
    const rect = el.getBoundingClientRect();
    return isValidRect(rect) ? rect : null;
  };
  const findOpenEntry = () => {
    for (const entry of entries) {
      const subDom = entry?.subMenu?.dom;
      const parentDom = entry?.parentItem?.dom;
      const subRect = getVisibleRect(subDom);
      if (!subRect) continue;
      const parentRect = getVisibleRect(parentDom);
      if (!parentRect) continue;
      return { entry, parentDom, subDom, parentRect, subRect };
    }
    return null;
  };
  const makeHoverEvent = (type, bubbles, pt) => {
    const coords = { bubbles, cancelable: true, clientX: pt?.x ?? 0, clientY: pt?.y ?? 0 };
    if (type.startsWith("pointer") && typeof win?.PointerEvent === "function") {
      return new win.PointerEvent(type, { ...coords, pointerType: "mouse" });
    }
    const MouseEvt = win?.MouseEvent || (typeof MouseEvent === "function" ? MouseEvent : null);
    if (MouseEvt) {
      return new MouseEvt(type, coords);
    }
    if (typeof Event === "function") {
      const ev = new Event(type, { bubbles, cancelable: true });
      ev.clientX = pt?.x ?? 0;
      ev.clientY = pt?.y ?? 0;
      return ev;
    }
    return { type, ...coords };
  };
  const replayHover = (target, pt, includeMove = false) => {
    if (!target || !target.isConnected || typeof target.dispatchEvent !== "function") return;
    bypass = true;
    try {
      target.dispatchEvent(makeHoverEvent("pointerover", true, pt));
      target.dispatchEvent(makeHoverEvent("pointerenter", false, pt));
      target.dispatchEvent(makeHoverEvent("mouseover", true, pt));
      target.dispatchEvent(makeHoverEvent("mouseenter", false, pt));
      if (includeMove) {
        target.dispatchEvent(makeHoverEvent("pointermove", true, pt));
        target.dispatchEvent(makeHoverEvent("mousemove", true, pt));
      }
    } finally {
      bypass = false;
    }
  };
  const cleanup = () => {
    clearIdle();
    suppressedTarget = null;
    suppressedPt = null;
    activeEntry = null;
    ac.abort();
  };
  const onMenuHover = (e) => {
    if (bypass) return;
    const curPt = { x: e.clientX, y: e.clientY };
    if (!isValidPoint(curPt)) return;
    const open = findOpenEntry();
    if (!open) {
      activeEntry = null;
      suppressedTarget = null;
      suppressedPt = null;
      clearIdle();
      pushLoc(curPt);
      return;
    }
    if (activeEntry !== open.entry) {
      activeEntry = open.entry;
      locHistory = [curPt];
      lastPt = curPt;
      suppressedTarget = null;
      suppressedPt = null;
      clearIdle();
      return;
    }
    const tgt = e.target;
    if (open.parentDom === tgt || open.parentDom.contains?.(tgt) || open.subDom === tgt || open.subDom.contains?.(tgt)) {
      suppressedTarget = null;
      suppressedPt = null;
      clearIdle();
      pushLoc(curPt);
      return;
    }
    const anchor = locHistory[0] || lastPt;
    const inCorridor = isPointerMovingTowardSubmenu({
      point: curPt,
      prevPoint: lastPt,
      anchor,
      subRect: open.subRect,
      parentRect: open.parentRect,
      padY
    });
    if (inCorridor) {
      e.stopPropagation?.();
      suppressedTarget = tgt?.closest?.(".menu-item") || tgt;
      suppressedPt = curPt;
      pushLoc(curPt);
      clearIdle();
      idleTimer = setHostTimeout(() => {
        idleTimer = null;
        if (!menuDom.isConnected) {
          cleanup();
          return;
        }
        const tEl = suppressedTarget;
        const pt = suppressedPt;
        suppressedTarget = null;
        suppressedPt = null;
        if (tEl && tEl !== open.parentDom) replayHover(tEl, pt, true);
      }, idleMs);
      return;
    }
    clearIdle();
    const prevSuppressed = suppressedTarget;
    suppressedTarget = null;
    suppressedPt = null;
    pushLoc(curPt);
    if (prevSuppressed && (prevSuppressed === tgt || prevSuppressed.contains?.(tgt))) {
      replayHover(prevSuppressed, curPt, false);
    }
  };
  for (const type of HOVER_EVENT_TYPES) {
    menuDom.addEventListener(type, onMenuHover, { capture: true, signal: ac.signal });
  }
  if (typeof doc?.addEventListener === "function") {
    doc.addEventListener("mousemove", (e) => {
      const pt = { x: e.clientX, y: e.clientY };
      if (!isValidPoint(pt)) return;
      const open = findOpenEntry();
      if (open && pointInRect(pt, open.subRect)) {
        clearIdle();
        suppressedTarget = null;
        suppressedPt = null;
        lastPt = pt;
      }
    }, { passive: true, signal: ac.signal });
  }
  if (typeof menu.onHide === "function") {
    menu.onHide(cleanup);
  }
  return cleanup;
}

// src/ui/spiral/menus.js
function handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep, playing = false }) {
  if (!playing && e.shiftKey && item.kind === "task" && item.state === "open" && !item.container && !isAutoTask(item, autoKeys) && item.line != null) {
    e.preventDefault();
    e.stopPropagation();
    view.advanceUpNextProgress(file, dayKey, item, e.altKey ? -pStep : pStep);
    return;
  }
  plugin.openItem(file, item);
}
function bindInteractiveItemEvents({ target, item, header, view, plugin, file, dayKey, autoKeys, pStep, journalLines }) {
  target.addEventListener("click", (e) => {
    handleItemActivateClick(e, { item, view, plugin, file, dayKey, autoKeys, pStep });
  });
  if (item.kind === "task" && item.state === "open" && !item.container && item.line != null) {
    const prioLine = resolveTaskOwner(item).line;
    const curPrio = item.inheritedFrom != null ? taskPriority(journalLines[prioLine]) : item.priority || taskPriority(journalLines[prioLine]);
    target.addEventListener("contextmenu", (e) => view.openUpNextMenu(e, file, dayKey, item, curPrio, { header }));
  } else if (item.kind === "event") {
    target.addEventListener("contextmenu", (e) => view.openEventMenu(e, file, dayKey, item, { header }));
  } else if (item.kind === "task" && item.state === "done" && item.line != null) {
    target.addEventListener("contextmenu", (e) => view.openDoneMenu(e, file, item, { header, dayKey, autoKeys }));
  }
}
async function mutateUpNextLine(view, file, dayKey, item, mutate) {
  const plugin = view.plugin;
  const owner = resolveTaskOwner(item);
  let targetLine = owner.line;
  const mirror = item?.mirror?.path && item?.mirror?.blockId && item?.inheritedFrom == null ? item.mirror : null;
  if (!file && !mirror || targetLine == null || view._upNextBusy) return;
  view._upNextBusy = true;
  try {
    const targetKey = owner.key;
    let beforeRaw = null, out = null;
    let soundPath = file?.path || mirror?.path;
    let changed = false;
    if (mirror) {
      const srcFile = view.app.vault.getAbstractFileByPath(mirror.path);
      if (!isVaultFile(srcFile)) return;
      soundPath = srcFile.path;
      const applyMirrorLinesMut = (lines) => {
        const srcIdx = findBlockIdLine(lines, mirror.blockId);
        if (srcIdx < 0) return 0;
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        const hit = curItems.find((tk) => tk.line === srcIdx) || null;
        const cur = lines[srcIdx];
        out = mutate(cur, srcIdx, hit);
        if (!out || out.nextRaw === cur) return 0;
        beforeRaw = cur;
        lines[srcIdx] = out.nextRaw;
        targetLine = srcIdx;
        return 1;
      };
      const deck = plugin.agentDeck();
      if (deck && typeof deck.updateMirrorBlock === "function" && !plugin.journalView(srcFile)) {
        const res = await deck.updateMirrorBlock(mirror, (cur, srcIdx, srcLines) => {
          const curItems = parseJournal(srcLines.join("\n"), plugin.settings);
          const hit = curItems.find((tk) => tk.line === srcIdx) || null;
          out = mutate(cur, srcIdx, hit);
          if (!out || out.nextRaw === cur) return cur;
          beforeRaw = cur;
          targetLine = srcIdx;
          return out.nextRaw;
        });
        changed = Boolean(res?.changed);
      } else {
        changed = await plugin.editFile(srcFile, applyMirrorLinesMut);
      }
    } else {
      changed = await plugin.editFile(file, (lines) => {
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        let hit = null;
        if (targetKey) {
          const hits = curItems.filter((tk) => tk.kind === "task" && resolveTaskOwner(tk).key === targetKey);
          if (hits.length) {
            hit = hits.find((tk) => resolveTaskOwner(tk).line === targetLine) || hits.find((tk) => tk.state === "open") || hits[0];
            targetLine = resolveTaskOwner(hit).line;
          }
        }
        if (targetLine < 0 || targetLine >= lines.length) return 0;
        const cur = lines[targetLine];
        out = mutate(cur, targetLine, hit);
        if (!out || out.nextRaw === cur) return 0;
        beforeRaw = cur;
        lines[targetLine] = out.nextRaw;
        return 1;
      });
    }
    if (!changed || !out) return;
    out.after?.(targetLine);
    if (out.soundKw && canonKw(out.soundKw) !== "DOING") {
      const active = plugin.settings.pomodoro?.active;
      if (active && active.dayKey === dayKey && active.task?.key === targetKey) {
        plugin._pomoModalTask = { dayKey: active.dayKey, key: targetKey };
        try {
          await plugin.stopPomodoro(false, { ask: false, silent: true });
        } finally {
          if (plugin._pomoModalTask?.key === targetKey) plugin._pomoModalTask = null;
        }
      }
    }
    const ch = beforeRaw != null ? kwLineChange(beforeRaw, out.nextRaw) : null;
    const shouldSound = ch ? plugin.kwFresh(soundPath, [ch]).length > 0 : true;
    if (shouldSound && out.soundKw) plugin.kwSound(KW_SOUND[out.soundKw] || "TODO");
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    await view.render({ force: true });
  } finally {
    view._upNextBusy = false;
  }
}
function singleOpenSinceOf(plugin, dayKey, targetKey) {
  if (!targetKey || typeof plugin?.today !== "function") return "";
  if (dayKey !== plugin.today().format(plugin.settings.format)) return "";
  const segs = (plugin.settings?.workLog?.[dayKey] || {})[targetKey];
  if (!Array.isArray(segs) || segs.length !== 1) return "";
  const [start, end] = segs[0] || [];
  return end == null && Number.isFinite(start) ? clock(start) : "";
}
function advanceUpNextProgress(view, file, dayKey, item, delta = 25) {
  const targetKey = resolveTaskOwner(item).key;
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => {
    const res = stepProgressLine(cur, delta, OB25.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, targetKey)
    });
    if (!res.changed) return { nextRaw: cur, soundKw: null };
    return {
      nextRaw: res.nextRaw,
      soundKw: res.done ? "DONE" : null,
      after: () => {
        view._upNextHold?.get(dayKey)?.delete(targetLine);
        if (!res.done) view.plugin.sound("tick");
      }
    };
  });
}
function createContextMenu(view, e, headerText = "") {
  e?.preventDefault?.();
  e?.stopPropagation?.();
  view._hideDotTip?.();
  const menu = new OB25.Menu();
  if (headerText) {
    menu.addItem((mi) => {
      mi.setTitle(headerText);
      if (typeof mi.setDisabled === "function") mi.setDisabled(true);
    });
    menu.addSeparator();
  }
  return menu;
}
function cycleUpNext(view, file, dayKey, item, rowIdx = 0) {
  if (!view._upNextHold) view._upNextHold = /* @__PURE__ */ new Map();
  let hold = view._upNextHold.get(dayKey);
  if (!hold) {
    hold = /* @__PURE__ */ new Map();
    view._upNextHold.set(dayKey, hold);
  }
  const key = resolveTaskOwner(item).key;
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => {
    const rawPrev = hold.get(targetLine);
    const prev = rawPrev && (!rawPrev.lastRaw || rawPrev.lastRaw === cur) ? rawPrev : null;
    const res = cycleUpNextStatus(cur, prev?.origRaw ?? null, OB25.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, key)
    });
    return {
      nextRaw: res.nextRaw,
      soundKw: res.nextKw,
      after: () => {
        if (res.origRaw != null) hold.set(targetLine, { origRaw: res.origRaw, lastRaw: res.nextRaw, key, idx: rawPrev?.idx ?? rowIdx });
        else hold.delete(targetLine);
      }
    };
  });
}
function setUpNextKeyword(view, file, dayKey, item, kw) {
  const target = String(kw || "TODO").toUpperCase();
  const targetKey = resolveTaskOwner(item).key;
  const isToday = !dayKey || typeof view.plugin?.today !== "function" || dayKey === view.plugin.today().format(view.plugin.settings.format);
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine, hit) => ({
    nextRaw: toKeyword(cur, target, OB25.moment().format("HH:mm"), {
      hasClock: !!hit?.clock,
      since: singleOpenSinceOf(view.plugin, dayKey, targetKey),
      isToday
    }),
    soundKw: target,
    after: () => view._upNextHold?.get(dayKey)?.delete(targetLine)
  }));
}
function setUpNextPriority(view, file, dayKey, item, prio) {
  return mutateUpNextLine(view, file, dayKey, item, (cur, targetLine) => ({
    nextRaw: toPriority(cur, prio, true),
    soundKw: null,
    after: () => {
      view._upNextHold?.get(dayKey)?.delete(targetLine);
      view.plugin.sound("tick");
    }
  }));
}
async function toggleTaskPin(view, dayKey, item) {
  var _a;
  const plugin = view?.plugin;
  if (!plugin?.settings) return { pinnedTasks: {}, key: "", pinned: false, changed: false };
  const store = (_a = plugin.settings).pinnedTasks || (_a.pinnedTasks = {});
  const res = togglePinnedTask(store, dayKey, item);
  if (res.changed) {
    plugin.saveSoon?.();
    plugin.sound?.("tick");
    await view.render?.({ force: true });
  }
  return res;
}
async function clearPinnedTasksForDay(view, dayKey) {
  const plugin = view?.plugin;
  if (!plugin?.settings) return { pinnedTasks: {}, changed: false };
  const res = clearPinnedTasks(plugin.settings.pinnedTasks, dayKey);
  if (res.changed) {
    plugin.saveSoon?.();
    plugin.sound?.("tick");
    await view.render?.({ force: true });
  }
  return res;
}
function appendAgentSessionMenuItems(menu, view, item, { file, dayKey } = {}) {
  const sessions = view?.resolveTaskSessions?.(item, { file, dayKey }) || [];
  if (!sessions.length) return false;
  const plugin = view.plugin;
  const deck = plugin?.agentDeck?.();
  const canConv = typeof deck?.openConversation === "function";
  const canOpenClient = typeof deck?.openSessionBySid === "function" || typeof deck?.openSession === "function" || sessions.some((s) => s.agent === "claude" || s.agent === "codex" || s.agent === "dsh");
  const openListModal = () => new AiSessionsModal(
    plugin,
    item?.label || t("modals.agent_sessions"),
    [{ list: sessions.map((s) => ({ ...s, related: true })) }]
  ).open();
  if (canConv) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.view_original_conversation"));
      mi.onClick(() => {
        if (sessions.length === 1) plugin.openAgentConversation(sessions[0]);
        else openListModal();
      });
    });
  }
  if (canOpenClient || !canConv) {
    menu.addItem((mi) => {
      mi.setTitle(canConv ? t("spiral.open_in_agent_client") : t("spiral.open_original_dialog"));
      mi.onClick(() => {
        if (sessions.length === 1 && canOpenClient) {
          plugin.openAgentSession(sessions[0].sid, sessions[0].agent, sessions[0]);
        } else {
          openListModal();
        }
      });
    });
  }
  return true;
}
function addSubmenuSection(menu, title, populate, submenuEntries) {
  let usedSubmenu = false;
  menu.addItem((mi) => {
    mi.setTitle(title);
    if (typeof mi.setSubmenu === "function") {
      const subMenu = mi.setSubmenu();
      populate(subMenu);
      submenuEntries.push({ parentItem: mi, subMenu });
      usedSubmenu = true;
    } else if (typeof mi.setDisabled === "function") {
      mi.setDisabled(true);
    }
  });
  if (!usedSubmenu) populate(menu);
}
function appendStatusSubmenu(menu, view, file, dayKey, item, curKw, submenuEntries) {
  const title = curKw ? t("spiral.task_status_tpl", { v0: curKw }) : t("spiral.task_status");
  addSubmenuSection(menu, title, (targetMenu) => {
    UP_NEXT_MENU_GROUPS.forEach((group, gi) => {
      if (gi > 0) targetMenu.addSeparator();
      for (const [kw, label] of group) {
        targetMenu.addItem((mi) => {
          mi.setTitle(label);
          if (curKw === kw && typeof mi.setChecked === "function") mi.setChecked(true);
          mi.onClick(() => view.setUpNextKeyword(file, dayKey, item, kw));
        });
      }
    });
  }, submenuEntries);
}
function appendPrioritySubmenu(menu, view, file, dayKey, item, curPrio, submenuEntries) {
  const title = curPrio ? t("spiral.task_priority_tpl", { v0: curPrio }) : t("spiral.task_priority");
  addSubmenuSection(menu, title, (targetMenu) => {
    for (const [prio, label] of UP_NEXT_PRIORITY_ITEMS) {
      targetMenu.addItem((mi) => {
        mi.setTitle(label);
        if (prio && curPrio === prio && typeof mi.setChecked === "function") mi.setChecked(true);
        mi.onClick(() => view.setUpNextPriority(file, dayKey, item, prio));
      });
    }
  }, submenuEntries);
}
function showContextMenu(menu, e, submenuEntries = []) {
  menu.showAtMouseEvent(e);
  if (submenuEntries.length > 0) attachSubmenuSafeTriangle(menu, submenuEntries);
}
function openUpNextMenu(view, e, file, dayKey, item, curPrio = "", opts = {}) {
  const plugin = view.plugin;
  const headerText = opts?.header || (item.inheritedFrom != null && item.inheritedLabel ? t("spiral.controlled_by_tpl", { v0: truncText(item.inheritedLabel, 20) }) : "");
  const menu = createContextMenu(view, e, headerText);
  const submenuEntries = [];
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const isAuto = isAutoTask(item, plugin.autoKeys(dayKey));
  if (isToday && item.state !== "done") {
    const targetKey = resolveTaskOwner(item).key;
    const active = plugin.settings.pomodoro?.active;
    const isCurrentPomo = Boolean(active && active.dayKey === dayKey && active.task?.key && active.task.key === targetKey);
    if (isCurrentPomo) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.stop_current_pomodoro"));
        mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
      });
    } else {
      const pomoM = pomoMinutes(plugin.ensurePomodoro());
      const shownDurs = /* @__PURE__ */ new Set([pomoM]);
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.start_pomodoro_tpl", { v0: dur(pomoM) }));
        mi.onClick(() => plugin.startPomodoro(pomoM, { file, dayKey, item }));
      });
      if (!isAuto && item.explicitDur) {
        const estM = Math.min(240, Math.max(1, Math.round(item.remaining != null && item.remaining > 0 ? item.remaining : item.dur)));
        if (estM !== pomoM) {
          shownDurs.add(estM);
          menu.addItem((mi) => {
            mi.setTitle(t("spiral.start_with_estimate_tpl", { v0: dur(estM) }));
            mi.onClick(() => plugin.startPomodoro(estM, { file, dayKey, item }));
          });
        }
      }
      for (const qm of [25, 15]) {
        if (shownDurs.has(qm)) continue;
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.quick_tpl", { v0: dur(qm) }));
          mi.onClick(() => plugin.startPomodoro(qm, { file, dayKey, item }));
        });
      }
    }
    menu.addSeparator();
  }
  const curKw = canonKw(item.kw);
  if (item.state !== "done" && !isAuto) {
    const pStep = Number(plugin.settings.progressStep) || 25;
    const curPct = item.progress != null ? Math.round(item.progress * 100) : 0;
    const nextPct = Math.min(100, (Math.floor(curPct / pStep) + 1) * pStep);
    menu.addItem((mi) => {
      mi.setTitle(nextPct >= 100 ? t("spiral.advance_progress_done") : t("spiral.advance_progress_tpl", { v0: curPct, v1: nextPct }));
      mi.onClick(() => view.advanceUpNextProgress(file, dayKey, item, pStep));
    });
    if (curPct > 0) {
      const prevPct = Math.max(0, (Math.ceil(curPct / pStep) - 1) * pStep);
      menu.addItem((mi) => {
        mi.setTitle(prevPct <= 0 ? t("spiral.clear_progress_marker") : t("spiral.step_back_progress_tpl", { v0: curPct, v1: prevPct }));
        mi.onClick(() => view.advanceUpNextProgress(file, dayKey, item, -pStep));
      });
    }
    menu.addSeparator();
  }
  appendStatusSubmenu(menu, view, file, dayKey, item, curKw, submenuEntries);
  appendPrioritySubmenu(menu, view, file, dayKey, item, curPrio, submenuEntries);
  menu.addSeparator();
  if (appendAgentSessionMenuItems(menu, view, item, { file, dayKey })) {
    menu.addSeparator();
  }
  if (dayKey && item?.kind === "task") {
    const pinned = isTaskPinned(plugin.settings?.pinnedTasks, dayKey, item);
    menu.addItem((mi) => {
      mi.setTitle(pinned ? t("spiral.unpin_task") : t("spiral.pin_task"));
      mi.onClick(() => view.toggleTaskPin(dayKey, item));
    });
  }
  menu.addItem((mi) => {
    mi.setTitle(item.mirror?.path ? t("spiral.show_in_source_note") : t("spiral.show_in_journal_1"));
    mi.onClick(() => plugin.openItem(file, item));
  });
  showContextMenu(menu, e, submenuEntries);
}
function openEventMenu(view, e, file, dayKey, item, opts = {}) {
  const plugin = view.plugin;
  const menu = createContextMenu(view, e, opts?.header || "");
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const evLabel = workKey(item.label);
  const active = plugin.settings.pomodoro?.active;
  const isCurrentEvPomo = Boolean(active && active.dayKey === dayKey && !active.task && active.label && active.label === evLabel);
  if (isToday && item.state !== "done") {
    if (isCurrentEvPomo) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.stop_current_pomodoro"));
        mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
      });
    } else {
      const pomoM = pomoMinutes(plugin.ensurePomodoro());
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.standalone_pomodoro_won_t_edit_tpl", { v0: dur(pomoM) }));
        mi.onClick(() => plugin.startPomodoro(pomoM, { independent: true, label: evLabel }));
      });
      for (const qm of [25, 15]) {
        if (qm === pomoM) continue;
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.standalone_won_t_edit_note_tpl", { v0: dur(qm) }));
          mi.onClick(() => plugin.startPomodoro(qm, { independent: true, label: evLabel }));
        });
      }
    }
    menu.addSeparator();
  }
  menu.addItem((mi) => {
    mi.setTitle(item.cal ? t("spiral.open_in_calendar") : t("spiral.show_in_journal_1"));
    mi.onClick(() => plugin.openItem(file, item));
  });
  menu.showAtMouseEvent(e);
}
async function recordDoneActualTime(view, file, dayKey, item, parsed) {
  const plugin = view.plugin;
  const mirror = item?.mirror?.path && item?.mirror?.blockId && item?.inheritedFrom == null ? item.mirror : null;
  const targetLine = item?.line;
  if (!file && !mirror || targetLine == null || !parsed || view._upNextBusy) return false;
  view._upNextBusy = true;
  try {
    let targetFile = file;
    if (mirror) {
      const srcFile = view.app.vault.getAbstractFileByPath(mirror.path);
      if (!isVaultFile(srcFile)) return false;
      targetFile = srcFile;
    }
    if (!isVaultFile(targetFile)) return false;
    const targetKey = workKey(item?.label);
    const changed = await plugin.editFile(targetFile, (lines) => {
      let at = targetLine;
      if (mirror) {
        at = findBlockIdLine(lines, mirror.blockId);
      } else if (targetKey) {
        const curItems = parseJournal(lines.join("\n"), plugin.settings);
        const hits = curItems.filter((tk) => tk.kind === "task" && tk.state === "done" && workKey(tk.label) === targetKey);
        if (hits.length) {
          const hit = hits.find((tk) => tk.line === at) || hits[0];
          at = hit.line;
        }
      }
      if (at < 0 || at >= lines.length) return 0;
      return upsertManualActualTimeLines(lines, at, parsed, plugin.settings);
    });
    if (!changed) return false;
    plugin._review = null;
    plugin._revFileCache?.delete(targetFile.path);
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    plugin.sound("tick");
    await view.render({ force: true });
    return true;
  } finally {
    view._upNextBusy = false;
  }
}
function openDoneMenu(view, e, file, item, opts = {}) {
  const menu = createContextMenu(view, e, opts?.header || "");
  const submenuEntries = [];
  if (item?.kind === "task" && item.state === "done" && item.line != null && !isReviewItem(item) && !item.game) {
    const autoKeys = opts?.autoKeys || (opts?.dayKey ? view.plugin.autoKeys?.(opts.dayKey) : null);
    const untimed = isUntimedDoneTask(item, autoKeys);
    menu.addItem((mi) => {
      mi.setTitle(untimed ? t("spiral.record_actual_time") : t("spiral.edit_actual_time"));
      mi.onClick(() => {
        new ActualTimeModal(view.app, view.plugin, {
          item,
          onSaved: (parsed) => recordDoneActualTime(view, file, opts?.dayKey, item, parsed)
        }).open();
      });
    });
    if (file) {
      const curKw = canonKw(item.kw || "DONE");
      menu.addSeparator();
      appendStatusSubmenu(menu, view, file, opts?.dayKey || "", item, curKw, submenuEntries);
    }
    menu.addSeparator();
  }
  if (appendAgentSessionMenuItems(menu, view, item, { file, dayKey: opts?.dayKey })) {
    menu.addSeparator();
  }
  if (opts?.dayKey && item?.kind === "task" && isTaskPinned(view.plugin?.settings?.pinnedTasks, opts.dayKey, item)) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.unpin_task"));
      mi.onClick(() => view.toggleTaskPin(opts.dayKey, item));
    });
  }
  menu.addItem((mi) => {
    mi.setTitle(item.mirror?.path ? t("spiral.show_in_source_note") : t("spiral.show_in_journal_1"));
    mi.onClick(() => view.plugin.openItem(file, item));
  });
  showContextMenu(menu, e, submenuEntries);
}
function openActivePomoMenu(view, e, activePomo = view.plugin?.settings?.pomodoro?.active) {
  if (!activePomo) {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    view._hideDotTip?.();
    return;
  }
  const plugin = view.plugin;
  const baseTitle = activePomo.task?.label || activePomo.label || t("spiral.pomodoro_reservation_1");
  const shortTitle = baseTitle.length > 24 ? baseTitle.slice(0, 23) + "…" : baseTitle;
  const leftMin = Math.max(0, Math.ceil((activePomo.end - Date.now()) / 6e4));
  const menu = createContextMenu(view, e, `🍅 ${shortTitle} · ${t("spiral.left_tpl", { v0: dur(leftMin) })}`);
  menu.addItem((mi) => {
    mi.setTitle(t("spiral.stop_current_pomodoro"));
    mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
  });
  if (activePomo.task) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.show_in_journal_1"));
      mi.onClick(() => plugin.openPomodoroTask(activePomo.task));
    });
  }
  menu.showAtMouseEvent(e);
}
function openScheduleMenu(view, e, date, dayKey, anchorEl = null) {
  const menu = createContextMenu(view, e);
  const plugin = view.plugin;
  const cfg = plugin.settings;
  const b = resolveDayBounds(cfg, dayKey).bounds;
  const set = b.start != null || b.end != null;
  const todayText = set ? t("spiral.actual_edit_tpl", {
    v0: b.start != null ? clockDay(b.start) : "--:--",
    v1: b.end != null ? clockDay(b.end) : "--:--"
  }) : t("spiral.set_this_day_s_start");
  menu.addItem((mi) => {
    mi.setTitle(todayText);
    mi.onClick(() => new BoundsModal(view.app, plugin, date).open());
  });
  if (set) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.reset_this_day_to_schedule"));
      mi.onClick(async () => {
        if (cfg.dayBounds) delete cfg.dayBounds[dayKey];
        await plugin.saveData(cfg);
        plugin.refresh();
      });
    });
  }
  menu.addSeparator();
  const cur = matchSchedulePreset(cfg);
  for (const p of allSchedulePresets(cfg)) {
    menu.addItem((mi) => {
      mi.setTitle(`${p.name}（${p.desc || formatScheduleDesc(p)}）`);
      if (cur?.id === p.id && typeof mi.setChecked === "function") mi.setChecked(true);
      mi.onClick(() => plugin.applySchedule(p, p.name));
    });
  }
  menu.addItem((mi) => {
    mi.setTitle(cur ? t("spiral.custom_schedule_presets") : t("spiral.custom_tpl", { v0: formatScheduleDesc(cfg) }));
    if (!cur && typeof mi.setChecked === "function") mi.setChecked(true);
    mi.onClick(() => new SchedulePresetModal(view.app, plugin).open());
  });
  if (anchorEl && typeof menu.showAtPosition === "function") {
    const r = anchorEl.getBoundingClientRect();
    menu.showAtPosition({ x: r.left, y: r.bottom + 4 });
  } else {
    menu.showAtMouseEvent(e);
  }
}
async function appendSpiralSlotEntry(view, file, dayKey, line) {
  const plugin = view?.plugin;
  const cleanLine = String(line || "").trim();
  if (!isVaultFile(file) || !cleanLine || view?._upNextBusy) return false;
  view._upNextBusy = true;
  try {
    const changed = await plugin.editFile(file, (lines) => appendJournalEntryLine(lines, cleanLine));
    if (!changed) return false;
    plugin._review = null;
    plugin._revFileCache?.delete(file.path);
    if (dayKey) plugin.pastDayCache?.delete(dayKey);
    plugin.sound?.("tick");
    await view.render?.({ force: true });
    return true;
  } finally {
    view._upNextBusy = false;
  }
}
function openEmptyBlockMenu(view, e, file, dayKey, block) {
  if (!block || !(block.end > block.start)) return;
  const plugin = view.plugin;
  const headerLabel = block.kind === "gap" ? t("spiral.not_recorded") : block.isNow ? t("spiral.free_now") : t("spiral.free_slot");
  const headerText = t("spiral.empty_block_header_tpl", {
    v0: headerLabel,
    v1: clockRange(block.start, block.end),
    v2: dur(block.end - block.start)
  });
  const menu = createContextMenu(view, e, headerText);
  const openModal = (initialMode) => {
    new SpiralSlotEntryModal(view.app, plugin, {
      block,
      initialMode,
      onSaved: (line) => view.appendSpiralSlotEntry(file, dayKey, line)
    }).open();
  };
  const snapMin = Number.isFinite(block.clickedMin) ? Math.round(block.clickedMin / 5) * 5 : null;
  const dayRel = block.dayRel ?? (dayKey === plugin.today?.().format(plugin.settings.format) ? 0 : 1);
  const hasFile = isVaultFile(file);
  let hasTop = false;
  if (block.kind === "slot") {
    if (hasFile) {
      hasTop = true;
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_scheduled_task"));
        mi.onClick(() => openModal("scheduled"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_fixed_event"));
        mi.onClick(() => openModal("event"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.new_flexible_todo"));
        mi.onClick(() => openModal("todo"));
      });
    }
    if (dayRel === 0 && block.isNow) {
      if (hasTop) menu.addSeparator();
      hasTop = true;
      if (plugin.settings.pomodoro?.active) {
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.stop_current_pomodoro"));
          mi.onClick(() => plugin.stopPomodoro(false, { ask: true }));
        });
      } else {
        const pomoM = pomoMinutes(plugin.ensurePomodoro());
        menu.addItem((mi) => {
          mi.setTitle(t("spiral.standalone_pomodoro_won_t_edit_tpl", { v0: dur(pomoM) }));
          mi.onClick(() => plugin.startPomodoro(pomoM, { independent: true }));
        });
        const remMin = Math.floor(block.end - (block.now ?? block.start));
        if (remMin >= 5 && remMin < pomoM) {
          menu.addItem((mi) => {
            mi.setTitle(t("spiral.fill_current_slot_pomo_tpl", { v0: dur(remMin) }));
            mi.onClick(() => plugin.startPomodoro(remMin, { independent: true }));
          });
        }
      }
    }
    const S1 = block.bounds?.S1;
    const canSetEnd = snapMin != null && S1 != null && snapMin >= S1 + 30 && (dayRel > 0 || block.now != null && snapMin > block.now);
    if (hasTop && (canSetEnd || hasFile)) menu.addSeparator();
    if (canSetEnd) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.set_day_end_at_tpl", { v0: clockDay(snapMin) }));
        mi.onClick(() => plugin.setBounds(dayKey, "end", snapMin));
      });
    }
  } else {
    if (hasFile) {
      hasTop = true;
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.backfill_done_task"));
        mi.onClick(() => openModal("done"));
      });
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.backfill_fixed_event"));
        mi.onClick(() => openModal("event"));
      });
    }
    const E1 = block.bounds?.E1;
    const canSetStart = snapMin != null && E1 != null && snapMin <= E1 - 30;
    if (hasTop && (canSetStart || hasFile)) menu.addSeparator();
    if (canSetStart) {
      menu.addItem((mi) => {
        mi.setTitle(t("spiral.set_day_start_at_tpl", { v0: clockDay(snapMin) }));
        mi.onClick(() => plugin.setBounds(dayKey, "start", snapMin));
      });
    }
  }
  if (hasFile) {
    menu.addItem((mi) => {
      mi.setTitle(t("spiral.show_in_journal_1"));
      mi.onClick(() => plugin.openItem(file, { line: 0 }));
    });
  }
  menu.showAtMouseEvent(e);
}

// src/ui/spiral/pomo-bar.js
var OB26 = __toESM(require("obsidian"), 1);
function renderPomodoroBar({ root, view, plugin, dayKey, cfg }) {
  const pomo = plugin.ensurePomodoro();
  const hist = cfg.pomodoroHistory && cfg.pomodoroHistory[dayKey] || [];
  const barEl = root.createDiv({ cls: "naut-pomo" + (pomo.active ? " is-active" : "") });
  if (pomo.active) {
    const a = pomo.active;
    const range = pomoTimeRange(a, cfg);
    const top2 = barEl.createDiv({ cls: "naut-pomo-row" });
    top2.createSpan({ cls: "naut-pomo-ico", text: "🍅" });
    const cd = top2.createSpan({ cls: "naut-pomo-cd", text: pomoFormatLeft(a.end - Date.now()) });
    if (range) top2.createSpan({ cls: "naut-pomo-end", text: `→ ${clock(range[1])}` });
    const pomoLabel = a.task?.label || a.label || "";
    if (pomoLabel) {
      const lbl = top2.createSpan({ cls: "naut-pomo-task" + (a.task ? "" : " is-static"), text: pomoLabel, attr: { title: pomoLabel } });
      if (a.task) lbl.onclick = () => plugin.openPomodoroTask(a.task);
    }
    const stopBtn = top2.createEl("button", {
      cls: "naut-pomo-btn",
      text: t("spiral.stop"),
      attr: {
        title: a.task ? t("spiral.stop_pomodoro_logs_actual_time") : t("spiral.cancel_this_reservation_won_t")
      }
    });
    stopBtn.onclick = () => plugin.stopPomodoro(false, { ask: true });
    const prog = barEl.createDiv({ cls: "naut-pomo-prog" });
    const fillEl = prog.createDiv({ cls: "naut-pomo-fill" });
    const paint = () => {
      const left = a.end - Date.now();
      cd.setText(pomoFormatLeft(left));
      const pct = Math.min(100, Math.max(0, (Date.now() - a.start) / Math.max(1, a.end - a.start) * 100));
      fillEl.style.width = `${pct.toFixed(1)}%`;
      if (left <= 0) plugin.tickPomodoro();
    };
    paint();
    view._pomoTimer = window.setInterval(paint, 1e3);
    return;
  }
  const top = barEl.createDiv({ cls: "naut-pomo-row" });
  top.createSpan({ cls: "naut-pomo-ico", text: "🍅" });
  const segs = top.createDiv({ cls: "naut-pomo-presets" });
  for (const [id, label] of [["15", "15m"], ["25", "25m"], ["custom", t("spiral.custom")]]) {
    const b = segs.createEl("button", { cls: "naut-pomo-pill" + (pomo.preset === id ? " is-on" : ""), text: label });
    b.onclick = () => plugin.setPomodoroPreset(id);
  }
  if (pomo.preset === "custom") {
    const inp = top.createEl("input", {
      cls: "naut-pomo-custom",
      attr: {
        type: "number",
        min: "1",
        max: "240",
        value: String(pomo.customMinutes || 45),
        "aria-label": t("spiral.custom_minutes")
      }
    });
    const commit = () => plugin.setPomodoroCustom(inp.value);
    inp.onchange = commit;
    inp.onkeydown = (e) => {
      if (e.key === "Enter") {
        commit();
        plugin.startPomodoro();
      }
    };
  }
  const go = top.createEl("button", {
    cls: "naut-pomo-btn is-start",
    attr: {
      title: t("spiral.start_pomodoro_reserve_the_next_tpl", { v0: dur(pomoMinutes(pomo)) }),
      "aria-label": t("spiral.start_pomodoro")
    }
  });
  if (OB26.setIcon) OB26.setIcon(go, "play");
  else go.setText("▶");
  go.onclick = () => plugin.startPomodoro();
  if (hist.length) {
    const sum = hist.reduce((k, x) => k + (x.minutes || 0), 0);
    top.createSpan({
      cls: "naut-pomo-count",
      text: `×${hist.length}`,
      attr: { title: t("spiral.completed_today_total_tpl", { v0: hist.length, v1: dur(sum) }) }
    });
  }
}

// src/ui/spiral/agent-hover-card.js
var cleanCardTitle = (v) => String(v || "").replace(/\s*\^[a-z0-9-]+\s*$/i, "").replace(/^🤖\s*/, "").trim();
function renderHoverSessionBox({
  card,
  x,
  agentKey,
  agentName,
  fallbackEnd = 0,
  current,
  viaDeck,
  deck,
  plugin,
  file,
  items = [],
  journalLines = [],
  deckBindings = null,
  matchedItem = null,
  clearHover
}) {
  const sessAgent = x.agent || agentKey || "claude";
  const meta = deck?.usage?.meta?.get(x.sid) || plugin._ai?.live?.get(x.sid) || {};
  const info = aiHoverSession(x, meta, current);
  let item = matchedItem;
  if (!item && Array.isArray(items) && items.length) {
    const rec = deckBindings?.get(x.sid);
    item = rec?.blockId && (!rec.path || rec.path === file?.path) ? items.find((it) => journalLines[it.line]?.trimEnd().endsWith(`^${rec.blockId}`)) : null;
    if (!item) {
      const at = journalLines.findIndex((line) => parseLink(line)?.sid === x.sid);
      if (at >= 0) item = items.find((it) => it.line === markOwner(journalLines, at));
    }
    if (!item && rec?.key) {
      const rk = workKey(cleanLabel(rec.key).replace(/^🤖\s*/, ""));
      if (rk) item = items.find((it) => workKey(cleanLabel(it.label).replace(/^🤖\s*/, "")) === rk);
    }
  }
  const box = card.createDiv({ cls: "naut-ai-hover-session" });
  box.createDiv({ cls: "naut-ai-hover-title", text: cleanCardTitle(item?.label || info.title) || t("spiral.untitled_session") });
  if (viaDeck) {
    const segText = [
      x.overlap > 0 ? t("spiral.in_this_segment_tpl", { v0: dur(x.overlap) }) : "",
      x.min && x.min > (x.overlap || 0) ? t("spiral.today_1_tpl", { v0: dur(x.min) }) : ""
    ].filter(Boolean).join(" · ");
    if (segText) box.createDiv({ cls: "naut-ai-hover-stats", text: segText });
  } else {
    const stateMap = {
      run: t("spiral.running"),
      wait: t("spiral.waiting_for_reply"),
      quiet: t("spiral.quiet"),
      "needs-approval": t("spiral.needs_approval"),
      error: t("spiral.error"),
      limit: t("spiral.limit_reached"),
      queued: t("spiral.queued")
    };
    const state = stateMap[info.state];
    const progress = [state, info.progress, info.step].filter(Boolean).join(" · ");
    if (progress) box.createDiv({ cls: "naut-ai-hover-progress", text: progress });
    const used = tokUsed(x);
    const statsText = [
      x.overlap > 0 ? t("spiral.in_this_segment_tpl", { v0: dur(x.overlap) }) : "",
      t("spiral.today_1_tpl", { v0: dur(x.min || 0) }),
      used ? t("spiral.tokens_today_tpl", { v0: fmtTok(used) }) : t("spiral.token_usage_unavailable")
    ].filter(Boolean).join(" · ");
    box.createDiv({
      cls: "naut-ai-hover-stats",
      text: statsText,
      attr: {
        title: t("spiral.daily_session_output_fresh_input_tpl", {
          v0: fmtTok(x.out || 0),
          v1: fmtTok(x.fresh || 0),
          v2: fmtTok(x.cached || 0)
        })
      }
    });
    const project = info.cwd ? pathBase(info.cwd) : x.dir;
    const context = [info.model, project].filter(Boolean).join(" · ");
    if (context) box.createDiv({ cls: "naut-ai-hover-context", text: context, attr: { title: info.cwd } });
    if (info.reply) box.createDiv({ cls: "naut-ai-hover-reply", text: t("spiral.latest_reply_tpl", { v0: info.reply }) });
  }
  const actions = box.createDiv({ cls: "naut-ai-hover-actions" });
  if (item) {
    actions.createEl("button", { text: t("spiral.show_in_journal") }).onclick = () => {
      clearHover(true);
      plugin.openItem(file, item);
    };
  }
  const sessObj = { ...meta, ...x, sid: x.sid, agent: sessAgent };
  const hasConv = typeof deck?.openConversation === "function";
  const hasDeckClient = typeof deck?.openSessionBySid === "function" || typeof deck?.openSession === "function";
  if (hasConv) {
    actions.createEl("button", {
      cls: "mod-cta",
      text: t("spiral.view_original_conversation")
    }).onclick = () => {
      clearHover(true);
      if (typeof plugin.openAgentConversation === "function") plugin.openAgentConversation(sessObj, sessAgent);
      else deck.openConversation(sessObj);
    };
    if (hasDeckClient) {
      actions.createEl("button", {
        text: t("spiral.open_in_agent_client")
      }).onclick = () => {
        clearHover(true);
        plugin.openAgentSession(x.sid, sessAgent, sessObj);
      };
    }
  } else if (hasDeckClient) {
    actions.createEl("button", {
      text: t("spiral.open_original_dialog")
    }).onclick = () => {
      clearHover(true);
      plugin.openAgentSession(x.sid, sessAgent, sessObj);
    };
  } else {
    if (sessAgent === "claude" || sessAgent === "codex" || sessAgent === "dsh") {
      actions.createEl("button", {
        text: t("spiral.open_original_dialog")
      }).onclick = () => {
        clearHover(true);
        plugin.openAgentSession(x.sid, sessAgent, sessObj);
      };
    }
    if (sessAgent !== "claude") {
      actions.createEl("button", {
        text: t("spiral.session_actions")
      }).onclick = () => {
        clearHover(true);
        const lastAt = x.segs?.length ? x.segs[x.segs.length - 1][1] : fallbackEnd;
        new AiSessionsModal(plugin, cleanCardTitle(item?.label || info.title) || agentName, [{
          list: [{ ...sessObj, related: true, stopped: !current, lastAt }]
        }]).open();
      };
    }
  }
}
function createHoverController({ root, hover, getSvg, view }) {
  let lastStatusKey = "";
  const clearHover = (force = false) => {
    if (!force && (hover.hasClass("is-expanded") || hover.hasClass("is-pinned"))) return;
    clearTimeout(view._hoverClose);
    lastStatusKey = "";
    hover.empty();
    hover.removeClass("is-agent", "is-expanded", "is-pinned");
    const svg = getSvg();
    if (svg) svg.querySelectorAll(".naut-ai.is-pinned").forEach((el) => el.classList.remove("is-pinned"));
    if (force) {
      view._agentHoverExpanded = null;
      view._agentHoverPinned = null;
    }
  };
  const leaveHover = () => {
    if (hover.hasClass("is-expanded") || hover.hasClass("is-pinned")) return;
    clearTimeout(view._hoverClose);
    view._hoverClose = setTimeout(clearHover, 180);
  };
  hover.addEventListener("mouseenter", () => clearTimeout(view._hoverClose));
  hover.addEventListener("mouseleave", leaveHover);
  hover.addEventListener("focusin", () => clearTimeout(view._hoverClose));
  hover.addEventListener("focusout", (e) => {
    if (!hover.contains(e.relatedTarget)) leaveHover();
  });
  const hoverListeners = view._hoverListeners = new AbortController();
  const doc = root.ownerDocument || document;
  doc.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && (hover.hasClass("is-pinned") || hover.hasClass("is-expanded"))) clearHover(true);
  }, { signal: hoverListeners.signal });
  root.addEventListener("click", (e) => {
    if ((hover.hasClass("is-pinned") || hover.hasClass("is-expanded")) && !hover.contains(e.target) && !e.target.closest?.(".naut-hit")) {
      clearHover(true);
    }
  }, { signal: hoverListeners.signal });
  const hov = (el, time, text, sub) => {
    el.addEventListener("mouseenter", () => {
      if (hover.hasClass("is-expanded") || hover.hasClass("is-pinned")) return;
      clearHover();
      hover.createSpan({ cls: "naut-hover-time", text: time });
      hover.createSpan({ cls: "naut-hover-text", text });
      if (sub) hover.createSpan({ cls: "naut-hover-sub", text: sub });
    });
    el.addEventListener("mouseleave", () => clearHover());
    return el;
  };
  const setStatus = (time, text, sub = "") => {
    if (hover.hasClass("is-expanded") || hover.hasClass("is-pinned")) return;
    const key = `${time || ""}\0${text || ""}\0${sub || ""}`;
    if (key === lastStatusKey) return;
    clearHover();
    lastStatusKey = key;
    if (!time && !text) return;
    if (time) hover.createSpan({ cls: "naut-hover-time", text: time });
    if (text) hover.createSpan({ cls: "naut-hover-text", text });
    if (sub) hover.createSpan({ cls: "naut-hover-sub", text: sub });
  };
  return { clearHover, leaveHover, hov, setStatus };
}
function bindAgentArcHover({
  hit,
  vis,
  arcData,
  view,
  plugin,
  hover,
  hoverController,
  file,
  items,
  journalLines,
  dayKey,
  dayRel,
  playing,
  agentDeck,
  deckBindings,
  aiName
}) {
  const { clearHover, leaveHover } = hoverController;
  const { agentKey: k, agentName: aName, agentColor: aColor, start: a, rawEnd: b, sessions } = arcData;
  hit.dataset.agent = k;
  hit.setAttribute("tabindex", "0");
  hit.setAttribute("role", "button");
  hit.setAttribute("aria-label", `${aName} ${clock(a)}–${clock(b)} · ${sessions.length} ${t("spiral.sessions_view_details")}`);
  const show = (expanded = false, explicit = false) => {
    if ((hover.hasClass("is-expanded") || hover.hasClass("is-pinned")) && !explicit) return;
    const samePinned = view._agentHoverPinned?.agent === k && view._agentHoverPinned?.start === a && view._agentHoverPinned?.day === dayKey;
    const wasExpanded = hover.hasClass("is-expanded");
    if (explicit && !expanded && samePinned && !wasExpanded && hover.hasClass("is-pinned")) {
      clearHover(true);
      return;
    }
    clearHover(true);
    hover.addClass("is-agent");
    hover.style.setProperty("--naut-hover-agent", AI_AGENTS[k] ? `var(--naut-ai-${k})` : aColor);
    if (explicit) {
      hover.addClass("is-pinned");
      vis.classList.add("is-pinned");
      view._agentHoverPinned = { agent: k, start: a, day: dayKey };
    }
    hover.createSpan({ cls: "naut-hover-time", text: `${clock(a)}–${clock(b)} · ${dur(b - a)}` });
    hover.createSpan({ cls: "naut-hover-text", text: aName });
    hover.createSpan({
      cls: "naut-hover-sub",
      text: sessions[0]?.title || t("spiral.sessions_tpl", { v0: sessions.length }),
      attr: { title: sessions.map(aiName).join("\n") }
    });
    const toggle = hover.createEl("button", {
      cls: "naut-ai-hover-toggle",
      text: expanded ? t("spiral.hide_details") : t("spiral.details"),
      attr: { "aria-expanded": String(expanded) }
    });
    toggle.onclick = (e) => {
      e.stopPropagation();
      show(!expanded, true);
    };
    if (explicit) {
      const unpin = hover.createEl("button", {
        cls: "naut-ai-hover-toggle",
        text: "×",
        attr: { title: t("spiral.unpin"), "aria-label": t("spiral.unpin") }
      });
      unpin.onclick = (e) => {
        e.stopPropagation();
        clearHover(true);
      };
    }
    if (!expanded) return;
    hover.addClass("is-expanded");
    view._agentHoverExpanded = { agent: k, start: a, day: dayKey };
    const card = hover.createDiv({ cls: "naut-ai-hover-card" });
    const current = dayRel === 0 && !playing;
    const deck = agentDeck;
    const viaDeck = Boolean(deck);
    if (!viaDeck) {
      card.createDiv({
        cls: "naut-ai-hover-caption",
        text: current ? t("spiral.live_session_state_tokens_are") : t("spiral.historical_period_current_live_state")
      });
    }
    const lines = journalLines;
    for (const x of sessions.slice(0, 3)) {
      renderHoverSessionBox({
        card,
        x,
        agentKey: k,
        agentName: aName,
        fallbackEnd: b,
        current,
        viaDeck,
        deck,
        plugin,
        file,
        items,
        journalLines: lines,
        deckBindings,
        clearHover
      });
    }
    if (!sessions.length) card.createDiv({ cls: "naut-muted", text: t("spiral.no_session_details_were_recorded") });
    if (sessions.length > 3) {
      if (viaDeck && typeof deck.activateView === "function") {
        card.createEl("button", {
          cls: "naut-ai-hover-more",
          text: t("spiral.view_all_sessions_in_agent_tpl", { v0: sessions.length })
        }).onclick = () => {
          clearHover(true);
          deck.activateView();
        };
      } else {
        card.createEl("button", {
          cls: "naut-ai-hover-more",
          text: t("spiral.view_all_sessions_tpl", { v0: sessions.length })
        }).onclick = () => new AiSessionsModal(plugin, `${aName} ${clock(a)}–${clock(b)}`, [{ list: sessions.map((x) => ({ ...x, related: true })) }]).open();
      }
    }
  };
  hit.addEventListener("mouseenter", () => show());
  hit.addEventListener("focus", () => show());
  hit.addEventListener("mouseleave", leaveHover);
  hit.addEventListener("blur", leaveHover);
  hit.addEventListener("click", () => show(false, true));
  hit.addEventListener("dblclick", (e) => {
    e.preventDefault();
    e.stopPropagation();
    show(true, true);
  });
  hit.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      show(true, true);
    }
  });
  if (view._agentHoverExpanded?.agent === k && view._agentHoverExpanded.start === a && view._agentHoverExpanded.day === dayKey) show(true, true);
  else if (view._agentHoverPinned?.agent === k && view._agentHoverPinned.start === a && view._agentHoverPinned.day === dayKey) show(false, true);
}
function showTaskSessionsHoverCard({
  hover,
  hoverController,
  view,
  plugin,
  file,
  item,
  sessions = [],
  dayRel = 0,
  playing = false,
  agentDeck = null
}) {
  if (!hover || !hoverController || !sessions.length) return;
  const { clearHover } = hoverController;
  clearHover(true);
  const k = sessions[0]?.agent || "claude";
  const catalog = plugin?._deckAgentCatalog || agentDeck?.catalog || null;
  const aName = aiAgentName(k, catalog);
  const aColor = aiAgentColor(k, catalog);
  hover.addClass("is-agent", "is-pinned", "is-expanded");
  hover.style.setProperty("--naut-hover-agent", AI_AGENTS[k] ? `var(--naut-ai-${k})` : aColor);
  view._agentHoverExpanded = null;
  view._agentHoverPinned = null;
  hover.createSpan({ cls: "naut-hover-time", text: aName });
  hover.createSpan({ cls: "naut-hover-text", text: cleanCardTitle(item?.label) || t("spiral.untitled_session") });
  const unpin = hover.createEl("button", {
    cls: "naut-ai-hover-toggle",
    text: "×",
    attr: { title: t("spiral.unpin"), "aria-label": t("spiral.unpin") }
  });
  unpin.onclick = (e) => {
    e.stopPropagation();
    clearHover(true);
  };
  const card = hover.createDiv({ cls: "naut-ai-hover-card" });
  const current = dayRel === 0 && !playing;
  const deck = agentDeck;
  const viaDeck = Boolean(deck);
  for (const x of sessions.slice(0, 3)) {
    renderHoverSessionBox({
      card,
      x,
      agentKey: x.agent || k,
      agentName: aiAgentName(x.agent || k, catalog),
      current,
      viaDeck,
      deck,
      plugin,
      file,
      matchedItem: item,
      clearHover
    });
  }
  if (sessions.length > 3) {
    card.createEl("button", {
      cls: "naut-ai-hover-more",
      text: t("spiral.view_all_sessions_tpl", { v0: sessions.length })
    }).onclick = () => {
      clearHover(true);
      new AiSessionsModal(plugin, cleanCardTitle(item?.label) || aName, [{ list: sessions.map((x) => ({ ...x, related: true })) }]).open();
    };
  }
}

// src/ui/spiral/labels-renderer.js
function measureSpiralLabels(labelsG, fontScale = 1) {
  const fs = Math.max(1, Number(fontScale) || 1);
  const probes = svgEl("g", { visibility: "hidden", "aria-hidden": "true" }, labelsG);
  const nodes = {
    title: svgEl("text", { class: "naut-label-text" }, probes),
    meta: svgEl("text", { class: "naut-label-meta" }, probes),
    duration: svgEl("text", { class: "naut-label-dur" }, probes)
  };
  if (fs !== 1) {
    nodes.title.style.fontSize = `${(10.5 * fs).toFixed(2)}px`;
    nodes.meta.style.fontSize = `${(8.6 * fs).toFixed(2)}px`;
    nodes.duration.style.fontSize = `${(9.2 * fs).toFixed(2)}px`;
  }
  const widths = /* @__PURE__ */ new Map();
  nodes.title.style.fontWeight = "600";
  return (text, kind) => {
    if (!text) return 0;
    const key = kind + "\0" + text;
    if (widths.has(key)) return widths.get(key);
    const node = nodes[kind];
    node.textContent = text;
    const width = node.getComputedTextLength?.() || fallbackSpiralMeasure(text, kind) * fs;
    widths.set(key, width);
    return width;
  };
}
function renderSpiralLabels({
  svg,
  labelsG,
  labelsLayout,
  labelCandidates,
  debugSpiralLabels = false,
  view,
  plugin,
  file,
  dayKey,
  autoKeys,
  pStep,
  journalLines,
  link,
  hov
}) {
  if (!labelsG || !labelsLayout) return;
  labelsG.replaceChildren();
  const { fontScale, placed, viewBox } = labelsLayout;
  svg.setAttribute("viewBox", viewBox.viewBox);
  svg.style.maxWidth = `${viewBox.maxWidth}px`;
  labelsG.style.setProperty("--naut-lbl-fs", `${(10.5 * fontScale).toFixed(2)}px`);
  labelsG.style.setProperty("--naut-lbl-dur-fs", `${(9.2 * fontScale).toFixed(2)}px`);
  labelsG.style.setProperty("--naut-lbl-meta-fs", `${(8.8 * fontScale).toFixed(2)}px`);
  const candByItem = /* @__PURE__ */ new Map();
  for (const cand of labelCandidates || []) candByItem.set(cand.item, cand);
  for (const lb of placed) {
    if (debugSpiralLabels) {
      svgEl("rect", { x: lb.x, y: lb.y, width: lb.w, height: lb.h, class: "naut-label-box" }, labelsG);
    }
    const dirCls = lb.atVertex ? "is-vertex" : lb.onLeft ? "is-left" : "is-right";
    const g = svgEl("g", {
      class: `naut-label-group ${lb.toneCls}${lb.done ? " is-done" : ""}${lb.compact ? " is-compact" : ""} ${dirCls}`
    }, labelsG);
    if (lb.color) g.style.setProperty("--naut-lbl-c", lb.color);
    svgEl("path", { d: lb.pathD, class: "naut-link-line" }, g);
    svgEl("circle", { cx: lb.anchorX.toFixed(1), cy: lb.anchorY.toFixed(1), r: 2, class: "naut-link-dot" }, g);
    const body = svgEl("g", { class: "naut-label-body" }, g);
    if (lb.atVertex) {
      svgEl("rect", {
        x: (lb.x + lb.w / 2 - 8).toFixed(1),
        y: (lb.sinA < 0 ? lb.y + lb.h - 2 : lb.y).toFixed(1),
        width: "16",
        height: "2",
        rx: "1",
        class: "naut-label-bar"
      }, body);
    } else {
      svgEl("rect", {
        x: (lb.onLeft ? lb.x + lb.w - 2.2 : lb.x).toFixed(1),
        y: (lb.y + Math.round((lb.compact ? 2.5 : 3) * fontScale)).toFixed(1),
        width: "2.2",
        height: String(Math.round((lb.compact ? 11 : 21) * fontScale)),
        rx: "1.1",
        class: "naut-label-bar"
      }, body);
    }
    const tx = lb.atVertex ? lb.x + lb.w / 2 : lb.onLeft ? lb.x + lb.w - 6 : lb.x + 6;
    const ta = lb.atVertex ? "middle" : lb.onLeft ? "end" : "start";
    const titleY = lb.atVertex ? lb.compact ? lb.y + lb.h / 2 : lb.sinA < 0 ? lb.y + 6.5 * fontScale : lb.y + 9.5 * fontScale : lb.compact ? lb.y + lb.h / 2 : lb.y + 7.5 * fontScale;
    const txt = svgEl("text", {
      x: tx.toFixed(1),
      y: titleY.toFixed(1),
      "text-anchor": ta,
      "dominant-baseline": "central",
      class: "naut-label-text"
    }, body);
    txt.textContent = lb.text;
    if (lb.compact && lb.durText) {
      svgEl("tspan", { class: "naut-label-dur" }, txt).textContent = `  ${lb.durText}`;
    }
    if (!lb.compact && lb.meta) {
      const metaEl = svgEl("text", {
        x: tx.toFixed(1),
        y: (titleY + 12.5 * fontScale).toFixed(1),
        "text-anchor": ta,
        "dominant-baseline": "central",
        class: "naut-label-meta"
      }, body);
      metaEl.textContent = lb.meta;
    }
    link(lb.item, g);
    const itemSpan = candByItem.get(lb.item);
    const spanTip = clockRange(
      lb.item.start ?? itemSpan?.start ?? 0,
      lb.item.end ?? itemSpan?.end ?? 0
    );
    hov(
      g,
      itemSpan ? `${clockRange(itemSpan.start, itemSpan.end)} · ${dur(itemSpan.totalDur)}` : spanTip,
      itemSpan?.hoverText || lb.text,
      itemSpan?.hoverSub || ""
    );
    const lblHeader = `${truncText(itemSpan?.hoverText || lb.text, 24)}${itemSpan ? ` · ${clockRange(itemSpan.start, itemSpan.end)}` : ""}${itemSpan?.parentHint || ""}`;
    bindInteractiveItemEvents({
      target: g,
      item: lb.item,
      header: lblHeader,
      view,
      plugin,
      file,
      dayKey,
      autoKeys,
      pStep,
      journalLines
    });
  }
}

// src/ui/spiral/svg-renderer.js
var hatchSeq = 0;
function prepareSvgHost({ root, showLabels }) {
  const hover = root.createDiv({ cls: "naut-hover" });
  const svg = svgEl("svg", {
    viewBox: showLabels ? "-135 -40 590 400" : "0 0 320 320",
    class: "naut-svg" + (showLabels ? " has-labels" : "")
  }, root);
  const labelsG = showLabels ? svgEl("g", { class: "naut-labels-g" }, svg) : null;
  return {
    hover,
    svg,
    labelsG,
    measureLabels: labelsG ? (fontScale) => measureSpiralLabels(labelsG, fontScale) : null
  };
}
function renderSpiralSvg({
  root,
  hover,
  svg,
  labelsG,
  scene,
  view,
  plugin,
  file,
  date,
  dayKey,
  cfg,
  bounds,
  items,
  autoKeys,
  pStep,
  journalLines,
  playing,
  enter,
  now,
  dayRel,
  link,
  agentDeck,
  deckBindings,
  aiName
}) {
  const { S, E, S1, E1 } = scene.bounds;
  const { pt } = scene.geometry;
  svg.setAttribute("viewBox", scene.labelsLayout?.viewBox?.viewBox || scene.defaultViewBox);
  svg.className.baseVal = "naut-svg" + (scene.showLabels ? " has-labels" : "");
  const hoverController = createHoverController({ root, hover, getSvg: () => svg, view });
  const { hov } = hoverController;
  const pointerMinute = (ev, min = S, max = E, fallback = min) => {
    if (typeof svg.getScreenCTM !== "function" || typeof DOMPoint !== "function") return fallback;
    const ctm = svg.getScreenCTM();
    if (!ctm) return fallback;
    const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(ctm.inverse());
    return nearestSpiralMinute(p.x, p.y, { pt, min, max, step: 5, fallback });
  };
  const late = (el, at) => {
    if (enter && el) el.style.setProperty("--naut-d", `${scene.delayMs(at)}ms`);
    return el;
  };
  const fat = (d, vis) => {
    const hit = svgEl("path", { d, class: "naut-hit" }, svg);
    hit.addEventListener("mouseenter", () => vis.classList.add("is-hot"));
    hit.addEventListener("mouseleave", () => vis.classList.remove("is-hot"));
    return hit;
  };
  const mainTrackEl = scene.tracks.mainPath ? svgEl("path", { d: scene.tracks.mainPath, class: "naut-track", pathLength: 1 }, svg) : null;
  if (scene.tracks.offBeforePath) svgEl("path", { d: scene.tracks.offBeforePath, class: "naut-off" }, svg);
  if (scene.tracks.offAfterPath) svgEl("path", { d: scene.tracks.offAfterPath, class: "naut-off" }, svg);
  for (const tk of scene.ticks) {
    if (!tk.notch) continue;
    late(svgEl("line", {
      x1: tk.notch.x1,
      y1: tk.notch.y1,
      x2: tk.notch.x2,
      y2: tk.notch.y2,
      class: "naut-hour-tick"
    }, svg), tk.minute);
  }
  let defsEl = null;
  const ensureDefs = () => defsEl || (defsEl = svgEl("defs", {}, svg));
  let hatchId = null;
  if (cfg.showUnrecorded !== false) {
    hatchId = `naut-hatch-${++hatchSeq}`;
    const pat = svgEl("pattern", { id: hatchId, width: 7, height: 7, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, ensureDefs());
    svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 7, class: "naut-hatch-stripe" }, pat);
  }
  const dotPatId = `naut-dot-${++hatchSeq}`;
  {
    const dotPat = svgEl("pattern", { id: dotPatId, width: 6, height: 6, patternUnits: "userSpaceOnUse" }, ensureDefs());
    svgEl("circle", { cx: 3, cy: 3, r: 1.35, class: "naut-prog-dot" }, dotPat);
  }
  let latestSlots = scene.slots;
  const gapsG = svgEl("g", { class: "naut-gaps-g" }, svg);
  const paintGapsAndSlots = (curPlan, simNow, precomputed = null) => {
    gapsG.replaceChildren();
    const { gaps, slots } = precomputed || scene.computeGapsAndSlots(curPlan, simNow);
    latestSlots = slots;
    if (hatchId) {
      for (const g of gaps) {
        const el = svgEl("path", { d: g.d, class: "naut-gap", stroke: `url(#${hatchId})` }, gapsG);
        if (!playing) {
          hov(el, g.hoverTime, g.hoverText);
          el.addEventListener("contextmenu", (e) => {
            view.openEmptyBlockMenu(e, file, dayKey, {
              kind: "gap",
              start: g.start,
              end: g.end,
              isNow: false,
              clickedMin: pointerMinute(e, g.start, g.end, g.start),
              date,
              dayRel,
              bounds: scene.bounds,
              now
            });
          });
        }
      }
    }
    for (const sl of slots) {
      const el = svgEl("path", { d: sl.d, class: "naut-slot" + (sl.isNow ? " is-now" : "") }, gapsG);
      if (!playing) {
        hov(el, sl.hoverTime, sl.hoverText);
        el.addEventListener("contextmenu", (e) => {
          view.openEmptyBlockMenu(e, file, dayKey, {
            kind: "slot",
            start: sl.start,
            end: sl.end,
            isNow: sl.isNow,
            clickedMin: pointerMinute(e, sl.start, sl.end, sl.start),
            date,
            dayRel,
            bounds: scene.bounds,
            now
          });
        });
      }
    }
  };
  paintGapsAndSlots(null, null, { gaps: scene.gaps, slots: scene.slots });
  if (mainTrackEl && !playing) {
    mainTrackEl.addEventListener("contextmenu", (e) => {
      const fallback = dayRel === 0 ? Math.max(S1, Math.min(E1, Math.round(now / 5) * 5)) : S1;
      const clickedMin = pointerMinute(e, S1, E1, fallback);
      const hitSlot = (latestSlots || []).find((sl) => sl.start <= clickedMin && clickedMin <= sl.end);
      if (hitSlot) {
        view.openEmptyBlockMenu(e, file, dayKey, {
          kind: "slot",
          start: hitSlot.start,
          end: hitSlot.end,
          isNow: hitSlot.isNow,
          clickedMin,
          date,
          dayRel,
          bounds: scene.bounds,
          now
        });
        return;
      }
      const isPast = dayRel < 0 || dayRel === 0 && clickedMin < now;
      const start = clickedMin >= E1 - 5 ? Math.max(S1, E1 - 30) : clickedMin;
      const end = clickedMin >= E1 - 5 ? E1 : Math.min(E1, Math.max(start + 30, start + 5));
      view.openEmptyBlockMenu(e, file, dayKey, {
        kind: isPast ? "gap" : "slot",
        start,
        end,
        isNow: false,
        clickedMin,
        date,
        dayRel,
        bounds: scene.bounds,
        now
      });
    });
  }
  for (const tk of scene.ticks) {
    const tx = late(svgEl("text", { x: tk.x, y: tk.y, class: "naut-hour" }, svg), tk.minute);
    tx.textContent = String(tk.displayHour);
  }
  let agGradId = null;
  if (scene.agentTrack.hasAntigravity) {
    agGradId = `naut-ag-${++hatchSeq}`;
    const g = svgEl("linearGradient", { id: agGradId, gradientUnits: "userSpaceOnUse", x1: 55, y1: 255, x2: 265, y2: 65 }, ensureDefs());
    for (const [offset, color] of [["0%", "#558ce6"], ["54%", "#4bb5a2"], ["76%", "#6cc48c"], ["100%", "#e3ba64"]]) {
      svgEl("stop", { offset, "stop-color": color }, g);
    }
  }
  const timedPaths = [];
  const timedDots = [];
  for (const arcData of scene.agentTrack.arcs) {
    const vis = late(svgEl("path", {
      d: arcData.d,
      class: `naut-ai ${arcData.knownAgent ? `naut-by-${arcData.agentKey}` : ""}`,
      pathLength: 1
    }, svg), arcData.start);
    if (arcData.useAntigravityGradient && agGradId) vis.style.stroke = `url(#${agGradId})`;
    else if (!arcData.knownAgent) vis.style.stroke = arcData.agentColor;
    timedPaths.push([vis, arcData.start, arcData.end]);
    const hit = fat(arcData.d, vis);
    hit.classList.add("is-clickable");
    bindAgentArcHover({
      hit,
      vis,
      arcData,
      view,
      plugin,
      hover,
      hoverController,
      file,
      items,
      journalLines,
      dayKey,
      dayRel,
      playing,
      agentDeck,
      deckBindings,
      aiName
    });
  }
  for (const gm of scene.gameTrack) {
    const vis = late(svgEl("path", { d: gm.d, class: "naut-game", pathLength: 1 }, svg), gm.start);
    timedPaths.push([vis, gm.start, gm.end]);
    hov(fat(gm.d, vis), gm.hoverTime, gm.hoverText);
  }
  for (const rv of scene.reviewTrack.arcs || []) {
    const vis = late(svgEl("path", { d: rv.d, class: "naut-rev", pathLength: 1 }, svg), rv.start);
    timedPaths.push([vis, rv.start, rv.end]);
    hov(fat(rv.d, vis), rv.hoverTime, rv.hoverText);
  }
  const segsG = svgEl("g", { class: "naut-segs-g" }, svg);
  if (labelsG) svg.appendChild(labelsG);
  const renderSegmentsFromResult = ({ segments, labelCandidates, labelsLayout }) => {
    segsG.replaceChildren();
    for (const seg of segments) {
      const p = late(svgEl("path", { d: seg.d, class: seg.fullClass, pathLength: 1 }, segsG), seg.start);
      if (seg.calColor) p.style.stroke = seg.calColor;
      if (seg.hasProgressDots) svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, segsG);
      if (playing) continue;
      link(seg.item, p);
      hov(p, seg.hoverTime, seg.hoverText, seg.hoverSub);
      bindInteractiveItemEvents({
        target: p,
        item: seg.item,
        header: seg.menuHeader,
        view,
        plugin,
        file,
        dayKey,
        autoKeys,
        pStep,
        journalLines
      });
      const segSessions = view.resolveTaskSessions?.(seg.item) || [];
      if (segSessions.length) {
        p.addEventListener("dblclick", (e) => {
          e.preventDefault();
          e.stopPropagation();
          showTaskSessionsHoverCard({
            hover,
            hoverController,
            view,
            plugin,
            file,
            item: seg.item,
            sessions: segSessions,
            dayRel,
            playing,
            agentDeck
          });
        });
      }
    }
    if (labelsG) {
      renderSpiralLabels({
        svg,
        labelsG,
        labelsLayout,
        labelCandidates,
        debugSpiralLabels: plugin.debugSpiralLabels,
        view,
        plugin,
        file,
        dayKey,
        autoKeys,
        pStep,
        journalLines,
        link,
        hov
      });
    }
  };
  renderSegmentsFromResult({
    segments: scene.segments,
    labelCandidates: scene.labelCandidates,
    labelsLayout: scene.labelsLayout
  });
  const paintSegs = (curPlan, simNow) => {
    renderSegmentsFromResult(scene.computeSegments(curPlan, simNow));
  };
  for (const l of scene.logs) {
    const cir = late(svgEl("circle", { cx: l.x, cy: l.y, r: 2.6, class: "naut-log" }, svg), l.start);
    timedDots.push([cir, l.start]);
    hov(cir, l.hoverTime, l.hoverText);
  }
  for (const ph of scene.pomodoro.history) {
    const vis = late(svgEl("path", { d: ph.d, class: "naut-pomo-hist", pathLength: 1 }, svg), ph.start);
    timedPaths.push([vis, ph.start, ph.end]);
    hov(fat(ph.d, vis), ph.hoverTime, ph.hoverText);
  }
  const pa = scene.pomodoro.active;
  if (pa) {
    const bindActivePomo = (el, clickableHit = false) => {
      if (clickableHit) el.classList.add("is-clickable");
      el.addEventListener("contextmenu", (e) => view.openActivePomoMenu(e));
      el.addEventListener("click", (e) => {
        const cur = plugin.settings.pomodoro?.active;
        if (!cur) return;
        if (cur.task) plugin.openPomodoroTask(cur.task);
        else view.openActivePomoMenu(e);
      });
    };
    if (pa.elapsedD) {
      const vis = svgEl("path", { d: pa.elapsedD, class: "naut-pomo-elapsed" }, svg);
      bindActivePomo(hov(fat(pa.elapsedD, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.reservedD) {
      const vis = svgEl("path", { d: pa.reservedD, class: "naut-pomo-plan" }, svg);
      bindActivePomo(hov(fat(pa.reservedD, vis), pa.hoverTime, pa.title, pa.sub), true);
    }
    if (pa.endDot) {
      const dot = svgEl("circle", { cx: pa.endDot.cx, cy: pa.endDot.cy, r: 2.8, class: "naut-pomo-end-dot" }, svg);
      hov(dot, pa.hoverTime, pa.title, pa.sub);
      bindActivePomo(dot, false);
    }
  }
  let nowG = null, trailPath = null, nowLine = null, nowHalo = null, nowDot = null;
  const paintNow = (simNow) => {
    const hand = scene.computeNowHand(simNow);
    if (!hand) return;
    if (!nowG) {
      nowG = svgEl("g", { class: "naut-now-g" }, svg);
      if (playing) trailPath = svgEl("path", { d: "", class: "naut-play-trail" }, nowG);
      nowLine = svgEl("line", { class: "naut-now" }, nowG);
      nowHalo = svgEl("circle", { r: 3.5, class: "naut-now-halo" }, nowG);
      nowDot = svgEl("circle", { r: 3.5, class: "naut-now-dot" }, nowG);
    }
    nowLine.setAttribute("x1", hand.x1);
    nowLine.setAttribute("y1", hand.y1);
    nowLine.setAttribute("x2", hand.x2);
    nowLine.setAttribute("y2", hand.y2);
    nowHalo.setAttribute("cx", hand.px);
    nowHalo.setAttribute("cy", hand.py);
    nowDot.setAttribute("cx", hand.px);
    nowDot.setAttribute("cy", hand.py);
    if (trailPath) trailPath.setAttribute("d", hand.trailD || "");
  };
  const paintTimed = (simNow) => {
    if (!playing) return;
    for (const [el, a, b] of timedPaths) {
      const prog = simNow <= a ? 0 : simNow >= b ? 1 : (simNow - a) / Math.max(0.5, b - a);
      el.style.opacity = prog <= 0 ? "0" : "";
      el.style.strokeDasharray = prog < 1 ? "1" : "";
      el.style.strokeDashoffset = prog < 1 ? (1 - prog).toFixed(4) : "";
    }
    for (const [el, at] of timedDots) el.style.opacity = simNow < at ? "0" : "";
  };
  for (const hd of scene.handles) {
    const h = svgEl("circle", { cx: hd.x, cy: hd.y, r: 4.5, class: `naut-handle naut-handle-${hd.kind}` }, svg);
    svgEl("title", {}, h).textContent = hd.title;
    const label = svgEl("text", { x: hd.x, y: hd.y, class: "naut-handle-label" }, svg);
    let cur = hd.t0;
    h.addEventListener("pointerdown", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      plugin.dragging = true;
      h.setPointerCapture(ev.pointerId);
    });
    h.addEventListener("pointermove", (ev) => {
      if (!plugin.dragging || !h.hasPointerCapture(ev.pointerId)) return;
      const picked = pointerMinute(ev, S, E, hd.t0);
      cur = hd.kind === "start" ? Math.min(picked, E1 - 30) : Math.max(picked, S1 + 30);
      const [nx, ny] = pt(cur);
      h.setAttribute("cx", nx);
      h.setAttribute("cy", ny);
      label.setAttribute("x", nx);
      label.setAttribute("y", ny - 11);
      label.textContent = clockDay(cur);
    });
    const endDrag = () => {
      if (!plugin.dragging) return;
      plugin.dragging = false;
      if (cur !== hd.t0) plugin.setBounds(dayKey, hd.kind, cur);
    };
    h.addEventListener("pointerup", endDrag);
    h.addEventListener("pointercancel", endDrag);
    h.addEventListener("lostpointercapture", endDrag);
    h.addEventListener("dblclick", () => plugin.setBounds(dayKey, hd.kind, null));
  }
  const ct = scene.center;
  const centerEl = svgEl("text", { x: ct.x, y: ct.y, class: "naut-center" }, svg);
  centerEl.textContent = ct.text;
  let centerSubEl = null;
  if (ct.isReview) {
    centerSubEl = hov(
      svgEl("text", { x: ct.x, y: ct.subY, class: "naut-center-rev" }, svg),
      ct.reviewHoverTime,
      ct.reviewHoverText
    );
    centerSubEl.textContent = ct.subText;
  } else if (ct.subText) {
    centerSubEl = svgEl("text", {
      x: ct.x,
      y: ct.subY,
      class: "naut-center-sub" + (ct.subOver ? " is-over" : "")
    }, svg);
    centerSubEl.textContent = ct.subText;
  }
  return { paintGapsAndSlots, paintSegs, paintTimed, paintNow, setHoverStatus: hoverController.setStatus, centerEl, centerSubEl, bounds };
}

// src/ui/spiral/task-list.js
function renderTaskSectionsInto({
  list,
  insertBeforeNode = null,
  view,
  plugin,
  file,
  dayKey,
  items,
  orphans,
  plan: curPlan,
  M,
  autoKeys,
  journalLines,
  playing,
  dayRel,
  agentDeck,
  aiOf,
  aiName,
  deckStateOf,
  link,
  rv,
  statusCls: statusCls2
}) {
  const placeInList = (el) => {
    if (insertBeforeNode) list.insertBefore(el, insertBeforeNode);
    return el;
  };
  const renderRow = (parent, r, placeFn = null) => {
    const kwCls = statusCls2(r.item, "is-kw-", deckStateOf(r.item));
    const el = parent.createDiv({
      cls: `naut-row ${r.cls}${kwCls}${r.upNext ? " is-upnext" : ""}${r.isPinned ? " is-pinned" : ""}`
    });
    const row = placeFn ? placeFn(el) : el;
    if (!playing) link(r.item, row);
    if (r.item.cal && r.item.cal.color) row.style.borderLeftColor = r.item.cal.color;
    if (r.upNext) {
      const curKw = canonKw(r.item.kw);
      const parentPrefix = r.item.inheritedFrom != null ? t("spiral.controlled_by_parent_tpl", { v0: r.item.inheritedLabel }) : "";
      const dotTip = parentPrefix + (curKw === "DONE" ? t("spiral.click_suspended_click_again_to") : curKw === "SUSPENDED" ? t("spiral.click_restore_original_state_right") : t("spiral.click_done_suspended_original_right"));
      const dot = row.createSpan({
        cls: "naut-st-dot",
        text: curKw === "DONE" ? "✓" : curKw === "SUSPENDED" ? "⏸" : "●"
      });
      dot.addEventListener("mouseenter", () => view._showDotTip(dot, dotTip));
      dot.addEventListener("mouseleave", () => view._hideDotTip());
      dot.onclick = (e) => {
        e.stopPropagation();
        view._hideDotTip();
        view.cycleUpNext(file, dayKey, r.item, r.upNextIdx);
      };
    }
    row.createSpan({ cls: "naut-time", text: r.time });
    const labelEl = row.createSpan({
      cls: "naut-label",
      attr: r.item.cal ? {
        title: t("spiral.calendar_tpl", {
          v0: r.item.cal.calendar,
          v1: r.item.cal.location ? " · " + r.item.cal.location : ""
        })
      } : {}
    });
    if (r.item.paused) labelEl.appendText("⏸ ");
    if (r.item.priority) appendPriorityBadge(labelEl, r.item.priority);
    else if (r.item.mainA && !r.inMain) labelEl.appendText("🎯 ");
    if (r.item.cal) labelEl.appendText("📅 ");
    labelEl.appendText(r.item.label);
    if (r.item.mirror?.path) {
      labelEl.createSpan({
        cls: "naut-mirror-tag",
        text: "↗",
        attr: { title: t("spiral.mirrored_from_click_to_open_tpl", { v0: r.item.mirror.path }) }
      });
    }
    const sess = !agentDeck ? aiOf(r.item) : [];
    if (sess.length) {
      const rel = sess.filter((x) => x.related).length;
      const badge = row.createSpan({
        cls: "naut-ai-badge" + (rel ? "" : " is-weak"),
        text: `🤖${rel || sess.length}`,
        attr: {
          title: t("spiral.agents_during_this_task_click_tpl", {
            v0: sess.map((x) => x.related ? `· ${aiName(x)}（${dur(x.overlap)}）` : isZh() ? `  （同时段）${aiName(x)}（${dur(x.overlap)}）` : `  (same time) ${aiName(x)} (${dur(x.overlap)})`).join("\n")
          })
        }
      });
      badge.onclick = (e) => {
        e.stopPropagation();
        new AiSessionsModal(plugin, t("spiral.agent_sessions_during_tpl", { v0: r.item.label }), [{ list: sess }]).open();
      };
    }
    row.createSpan({ cls: "naut-dur", text: r.dur, attr: r.tip ? { title: r.tip } : {} });
    const pStep = Number(plugin.settings.progressStep) || 25;
    row.onclick = (e) => handleItemActivateClick(e, { item: r.item, view, plugin, file, dayKey, autoKeys, pStep, playing });
    if (!playing && r.item?.kind === "task") {
      const taskSessions = view.resolveTaskSessions?.(r.item, { file, dayKey }) || [];
      if (taskSessions.length) {
        row.ondblclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (taskSessions.length === 1 && plugin.canOpenAgentConversation?.()) {
            plugin.openAgentConversation(taskSessions[0]);
          } else {
            new AiSessionsModal(plugin, r.item.label, [{ list: taskSessions.map((s) => ({ ...s, related: true })) }]).open();
          }
        };
      }
    }
    if (r.upNext || r.canMenu) {
      const prioLine = resolveTaskOwner(r.item).line;
      const curPrio = r.item.inheritedFrom != null ? r.taskPriority(journalLines[prioLine]) : r.item.priority || r.taskPriority(journalLines[prioLine]);
      row.oncontextmenu = (e) => view.openUpNextMenu(e, file, dayKey, r.item, curPrio);
    } else if (r.canEventMenu) {
      row.oncontextmenu = (e) => view.openEventMenu(e, file, dayKey, r.item);
    } else if (r.canDoneMenu) {
      row.oncontextmenu = (e) => view.openDoneMenu(e, file, r.item, { dayKey, autoKeys });
    }
  };
  const section = (title, rows) => {
    if (!rows.length) return;
    placeInList(list.createDiv({ cls: "naut-sec", text: title }));
    for (const r of rows) renderRow(list, r, placeInList);
  };
  const durText = (tk) => formatTaskDur(tk, autoKeys);
  const rvCatMap = rv?.catMap || null;
  const tipOf = (tk) => {
    const base = formatTaskTip(tk, autoKeys);
    if (!rvCatMap || !tk || tk.state === "done" || tk.kind !== "task" || isAutoTask(tk, autoKeys)) return base;
    const calEst = calibratedEstimate(journalLines[tk.line] || "", tk.dur, rvCatMap);
    if (!calEst) return base;
    const note = t("spiral.history_for_tpl", { v0: calEst.cat, v1: dur(calEst.calibratedMin), v2: calEst.ratio.toFixed(1) });
    return base ? `${base}
${note}` : note;
  };
  let mainRows = [];
  if (M.blocks.length) {
    mainRows = [];
    for (const tk of M.tasks) {
      const it = items.find((i) => i.line === tk.line);
      if (!it) {
        mainRows.push({
          item: { line: tk.line, label: tk.label, kind: "task", state: tk.state, priority: "A", segs: [] },
          inMain: true,
          cls: "is-main" + (tk.state === "failed" ? " is-over" : tk.state === "done" ? " is-done" : ""),
          time: tk.state === "failed" ? t("spiral.failed") : tk.state === "done" ? "✓" : tk.state === "doing" ? t("spiral.doing") : t("spiral.handed_to_ai"),
          dur: "",
          taskPriority: view._taskPriority
        });
        continue;
      }
      const q = it.kind === "task" && it.state === "open" ? it : null;
      const live = q && it.doing && dayRel === 0;
      const time = tk.state === "done" ? "✓" + (it.doneAt != null ? " " + clockDay(it.doneAt) : "") : it.kind === "event" ? clockDay(it.start) : live ? t("spiral.doing") : q && q.suspended ? "💤" : q && q.container ? t("spiral.in_steps") : q && q.segments && q.segments.length > q.workedN ? clockDay(q.segments[q.workedN][0]) : dayRel < 0 ? t("spiral.unfinished") : t("spiral.won_t_fit");
      const isDoneTask = tk.state === "done" && it.kind === "task";
      const untimedDone = isDoneTask && isUntimedDoneTask(it, autoKeys);
      const doneActual = isDoneTask ? resolveDoneTaskActualMinutes(it, autoKeys, { includeBefore: true, floor: false }) : 0;
      mainRows.push({
        item: it,
        inMain: true,
        canMenu: !playing && it.kind === "task" && it.state === "open" && !it.container && it.line != null,
        canDoneMenu: !playing && isDoneTask && it.line != null,
        cls: "is-main" + (tk.state === "done" ? " is-done" : "") + (untimedDone ? " is-untimed" : "") + (live ? " is-doing" : "") + (time === t("spiral.won_t_fit") || time === t("spiral.unfinished") ? " is-over" : ""),
        time,
        dur: isDoneTask ? untimedDone ? t("spiral.not_timed") : doneActual > 0 ? dur(doneActual) : dur(it.dur) : tk.state === "done" ? dur(it.dur) : q ? durText(q) : dur(it.end - it.start),
        tip: isDoneTask && untimedDone ? t("spiral.right_click_to_record_actual") : q ? tipOf(q) : "",
        taskPriority: view._taskPriority
      });
    }
  }
  const events = items.filter((i) => i.kind === "event").sort((a, b) => a.start - b.start);
  const eventRows = events.map((e) => ({
    item: e,
    canEventMenu: !playing,
    cls: e.state === "done" ? "is-done" : "is-event",
    time: clockRange(e.start, e.end),
    dur: dur(e.end - e.start)
  }));
  const placed = curPlan.queue.filter((tk) => tk.segments.length > tk.workedN).sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]);
  const upNextRows = placed.map((tk) => ({
    item: tk,
    cls: (tk.mainA ? "is-main" : tk.prio ? "is-prio" : "is-task") + (tk.doing && dayRel === 0 ? " is-doing" : ""),
    time: tk.doing && dayRel === 0 ? t("spiral.doing") : clockDay(tk.segments[tk.workedN][0]) + (tk.overflow ? t("spiral.on") : ""),
    dur: durText(tk),
    tip: tipOf(tk),
    upNext: !playing,
    taskPriority: view._taskPriority
  }));
  const hold = view._upNextHold?.get(dayKey);
  if (hold && hold.size && !playing) {
    const seen = /* @__PURE__ */ new Set();
    for (const tk of placed) {
      seen.add(tk.line);
      if (tk.inheritedFrom != null) seen.add(tk.inheritedFrom);
    }
    const extras = [];
    for (const [ln, rec] of [...hold.entries()]) {
      if (seen.has(ln)) {
        hold.delete(ln);
        continue;
      }
      const it = items.find((i) => i.line === ln && i.kind === "task");
      const curKw = canonKw(it?.kw);
      if (!it || rec.key && workKey(it.label) !== rec.key || curKw !== "DONE" && curKw !== "SUSPENDED") {
        hold.delete(ln);
        continue;
      }
      extras.push({
        idx: rec.idx ?? upNextRows.length,
        row: {
          item: it,
          cls: curKw === "DONE" ? "is-done" : "is-susp",
          time: curKw === "DONE" ? it.doneAt != null ? `✓ ${clockDay(it.doneAt)}` : "✓" : "💤",
          dur: dur(it.dur),
          upNext: true,
          taskPriority: view._taskPriority
        }
      });
    }
    extras.sort((a, b) => a.idx - b.idx);
    for (const ex of extras) upNextRows.splice(Math.min(ex.idx, upNextRows.length), 0, ex.row);
  }
  upNextRows.forEach((r, idx) => {
    r.upNextIdx = idx;
  });
  const over = curPlan.queue.filter((tk) => tk.overflow);
  const overRows = over.map((tk) => ({
    item: tk,
    canMenu: !playing && tk.line != null,
    cls: "is-over",
    time: "—",
    dur: !isAutoTask(tk, autoKeys) && tk.segments.length > tk.workedN ? t("spiral.short_tpl", { v0: dur(tk.overflow) }) : durText(tk),
    tip: tipOf(tk),
    taskPriority: view._taskPriority
  }));
  const parkedRows = curPlan.suspended.map((tk) => ({
    item: tk,
    canMenu: !playing,
    cls: "is-susp",
    time: "💤",
    dur: durText(tk),
    tip: tipOf(tk),
    taskPriority: view._taskPriority
  }));
  const orphanRows = orphans.filter((o) => o.segs.length).map((o) => ({
    item: o,
    cls: "is-done",
    time: clockRange(o.segs[0][0], o.segs.at(-1)[1]),
    dur: dur(o.segs.reduce((n, [a, b]) => n + b - a, 0))
  }));
  const doneTasks = items.filter((i) => isCountedDoneTask(i)).sort((a, b) => (a.doneAt ?? 1e9) - (b.doneAt ?? 1e9));
  const doneRows = doneTasks.map((tk) => {
    const rev = isReviewItem(tk);
    const untimed = isUntimedDoneTask(tk, autoKeys);
    const actualMin = resolveDoneTaskActualMinutes(tk, autoKeys, { includeBefore: true, floor: false });
    return {
      item: tk,
      canDoneMenu: !playing && tk.line != null,
      cls: (rev ? "is-done is-review" : "is-done") + (untimed ? " is-untimed" : ""),
      time: formatDoneTaskTime(tk),
      dur: untimed ? t("spiral.not_timed") : !rev && actualMin > 0 ? dur(actualMin) : dur(tk.dur),
      tip: untimed ? t("spiral.right_click_to_record_actual") : ""
    };
  });
  const pinnedKeys = getPinnedTaskKeys(plugin.settings?.pinnedTasks, dayKey);
  const {
    pinnedRows,
    upNextRows: unpinnedUpNextRows,
    overRows: unpinnedOverRows,
    parkedRows: unpinnedParkedRows,
    movedFromOver
  } = partitionPinnedRows({ pinnedKeys, upNextRows, overRows, parkedRows, doneRows });
  if (pinnedRows.length) {
    const head = placeInList(list.createDiv({ cls: "naut-sec naut-sec-pinned" }));
    head.createSpan({ text: t("spiral.pinned_tpl", { v0: pinnedRows.length }) });
    if (!playing) {
      const clearBtn = head.createEl("button", {
        cls: "naut-pin-clear",
        text: t("spiral.unpin_all"),
        attr: { type: "button", title: t("spiral.unpin_all_tip") }
      });
      clearBtn.onclick = (e) => {
        e.stopPropagation();
        return view.clearPinnedTasks(dayKey);
      };
    }
    const group = placeInList(list.createDiv({ cls: "naut-pin-group" }));
    for (const r of pinnedRows) renderRow(group, r);
  }
  if (M.blocks.length) {
    section(t("spiral.mainline_1_tpl", { v0: M.done, v1: M.total, v2: Math.round(M.done / M.total * 100) }), mainRows);
  }
  section(t("config.fixed_events"), eventRows);
  section(t("modals.up_next"), unpinnedUpNextRows);
  const overSummaryDur = movedFromOver ? unpinnedOverRows.reduce((n, r) => n + (r.item.overflow || 0), 0) : curPlan.unplaced || 0;
  section(
    dayRel < 0 ? t("spiral.unfinished_summary_tpl", { v0: unpinnedOverRows.length }) : t("spiral.won_t_fit_summary_tpl", { v0: dur(overSummaryDur), v1: unpinnedOverRows.length }),
    unpinnedOverRows
  );
  section(t("spiral.parked"), unpinnedParkedRows);
  section(t("spiral.worked_on_moved_away"), orphanRows);
  section(t("spiral.done_tpl", { v0: doneTasks.length }), doneRows);
}
function renderAiSummary({ list, plugin, store, date, ai }) {
  const cfg = plugin.settings;
  const catalog = store?.agents || plugin._deckAgentCatalog || null;
  list.createDiv({ cls: "naut-sec naut-sec-ai", text: t("spiral.agents") });
  if (ai) {
    const rows = Object.entries(ai.proj || {}).filter(([, p]) => p.out >= 1e3 || p.min >= 2).sort((a, b) => b[1].out - a[1].out).slice(0, 5);
    for (const [name, p] of rows) {
      const main = Object.entries(p.agents || {}).sort((a, b) => b[1] - a[1])[0];
      const mainId = main ? main[0] : "claude";
      const row = list.createDiv({
        cls: `naut-row naut-ai-row ${AI_AGENTS[mainId] ? `naut-by-${mainId}` : ""}`,
        attr: main && Object.keys(p.agents).length > 1 ? { title: Object.entries(p.agents).map(([k, m]) => `${aiAgentName(k, catalog)} ${dur(m)}`).join(" · ") } : {}
      });
      if (!AI_AGENTS[mainId]) row.style.setProperty("--naut-ai", aiAgentColor(mainId, catalog));
      row.createSpan({ cls: "naut-time", text: dur(p.min) });
      row.createSpan({ cls: "naut-label", text: name });
      row.createSpan({ cls: "naut-dur", text: fmtTok(p.out) });
      row.onclick = () => {
        const sess = (ai.list || []).filter((x) => x.dir === name && x.segs && x.segs.length).sort((x, y) => y.min - x.min).map((x) => ({ ...x, related: true, stopped: true, lastAt: x.segs[x.segs.length - 1][1] }));
        if (sess.length) {
          new AiSessionsModal(plugin, t("spiral.agent_sessions_for_this_day_tpl", { v0: name }), [{ list: sess }]).open();
        }
      };
    }
  }
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = date.clone().subtract(i, "days");
    days.push({ d, s: aiPick(store?.days?.[d.format(cfg.format)], cfg) });
  }
  const max = Math.max(60, ...days.map((x) => x.s ? x.s.wall : 0));
  const had = days.filter((x) => x.s);
  const week = list.createDiv({ cls: "naut-ai-week" });
  for (const { d, s } of days) {
    const dateLbl = d.format(t("spiral.m_d_ddd"));
    const title = s ? t("spiral.agents_hours_output_prompts_tpl", {
      v0: dateLbl,
      v1: dur(s.wall),
      v2: dur(s.agent),
      v3: fmtTok(s.out),
      v4: s.prompts
    }) : t("spiral.no_agents_tpl", { v0: dateLbl });
    const col = week.createDiv({ cls: "naut-ai-col" + (d.isSame(date, "day") ? " is-cur" : ""), attr: { title } });
    const bar = col.createDiv({ cls: "naut-ai-bar", attr: { style: `height:${s ? Math.max(2, s.wall / max * 100) : 0}%` } });
    const parts = !s ? [] : s.by ? dayAgentKeys(s).filter((k) => s.by[k] && s.by[k].wall).map((k) => [k, s.by[k].wall]) : [["claude", 1]];
    for (const [k, w] of parts) {
      const part = bar.createDiv({ cls: `naut-ai-part ${AI_AGENTS[k] ? `naut-bg-${k}` : ""}`, attr: { style: `flex-grow:${w}` } });
      if (!AI_AGENTS[k]) part.style.background = aiAgentColor(k, catalog);
    }
    col.createDiv({ cls: "naut-ai-day", text: d.format("dd") });
  }
  const sum = (k) => had.reduce((n, x) => n + x.s[k], 0);
  list.createDiv({
    cls: "naut-proj-note",
    text: had.length ? t("spiral.last_7_days_used_on_tpl", { v0: had.length, v1: dur(sum("wall")), v2: fmtTok(sum("out")), v3: dur(sum("wall") / 7) }) : t("spiral.no_agent_sessions_in_the")
  });
}
function renderDayReviewSection({ list, view, plugin, items, file, dayKey, live, journalLines = [] }) {
  const cfg = plugin.settings;
  const autoKeys = plugin.autoKeys(dayKey);
  const r = dayReview(items, cfg, { live, auto: autoKeys });
  if (!r.rows.length) return;
  const s = r.summary;
  const open = cfg.dayReviewFolded === false;
  const head = list.createDiv({
    cls: "naut-sec naut-proj-head naut-dayrev-head",
    text: t("spiral.review_done_tpl", {
      v0: open ? "▾" : "▸",
      v1: live ? t("spiral.review_scope_live") : t("spiral.review_scope_day"),
      v2: s.completedCount,
      v3: s.totalCount,
      v4: s.comparedCount ? t("spiral.off_by_prefix_tpl", { v0: signed(s.varianceMinutes) }) : ""
    })
  });
  head.onclick = () => {
    cfg.dayReviewFolded = open;
    plugin.saveSoon();
    view.render();
  };
  if (!open) return;
  list.createDiv({
    cls: "naut-proj-note",
    text: s.comparedCount ? t("spiral.compared_estimated_actual_off_by_tpl", {
      v0: s.comparedCount,
      v1: dur(s.plannedMinutes),
      v2: dur(s.actualMinutes),
      v3: signed(s.varianceMinutes)
    }) : t("spiral.nothing_to_compare_yet_only"),
    attr: { title: t("spiral.off_by_actual_estimate_counting") }
  });
  const NAME = {
    compared: t("spiral.compared"),
    live: t("spiral.doing"),
    paused: t("spiral.paused"),
    "not-tracked": t("spiral.not_timed"),
    "not-started": t("spiral.not_started"),
    "no-estimate": t("spiral.no_estimate")
  };
  for (const x of r.rows) {
    const row = list.createDiv({ cls: `naut-row naut-dayrev is-${x.state}` + (x.varianceMinutes > 0 ? " is-over-est" : "") });
    row.createSpan({ cls: "naut-time", text: x.state === "compared" ? signed(x.varianceMinutes) : NAME[x.state] });
    row.createSpan({ cls: "naut-label", text: x.label });
    row.createSpan({
      cls: "naut-dur",
      text: [
        x.plannedMinutes != null ? t("spiral.est_tpl", { v0: dur(x.plannedMinutes) }) : "",
        x.actualMinutes > 0 ? t("spiral.actual_tpl", { v0: dur(x.actualMinutes) }) : x.state === "not-tracked" ? t("spiral.not_timed") : ""
      ].filter(Boolean).join(" · "),
      attr: x.state === "not-tracked" ? { title: t("spiral.right_click_to_record_actual") } : {}
    });
    row.onclick = () => plugin.openItem(file, x.item);
    if (x.item?.kind === "task" && x.item.line != null) {
      if (x.done) {
        row.oncontextmenu = (e) => view.openDoneMenu(e, file, x.item, { dayKey, autoKeys });
      } else if (!x.item.container) {
        const prioLine = resolveTaskOwner(x.item).line;
        const curPrio = x.item.priority || view._taskPriority?.(journalLines[prioLine]) || "";
        row.oncontextmenu = (e) => view.openUpNextMenu(e, file, dayKey, x.item, curPrio);
      }
    }
  }
}
function renderReviewSection({ list, view, plugin }) {
  const r = plugin.reviewData();
  if (!r || !r.n) return;
  const cfg = plugin.settings;
  const open = !cfg.reviewFolded;
  const head = list.createDiv({
    cls: "naut-sec naut-proj-head naut-review-head",
    text: t("spiral.estimate_vs_actual_last_days_tpl", { v0: open ? "▾" : "▸", v1: r.days })
  });
  head.onclick = () => {
    cfg.reviewFolded = open;
    plugin.saveSoon();
    view.render();
  };
  if (!open) return;
  const how = (x) => Math.abs(x - 1) < 0.05 ? t("spiral.about_right") : `${x > 1 ? t("spiral.over_1") : t("spiral.under")} ${Math.round(Math.abs(x - 1) * 100)}%`;
  list.createDiv({
    cls: "naut-proj-note",
    text: t("spiral.tasks_estimated_actual_overall_tpl", { v0: r.n, v1: dur(r.sumE), v2: dur(r.sumA), v3: how(r.ratio) })
  });
  list.createDiv({
    cls: "naut-proj-note",
    text: t("spiral.underestimated_overestimated_close_within_20_tpl", {
      v0: r.over,
      v1: r.under,
      v2: r.n - r.over - r.under,
      v3: r.median.toFixed(1)
    }),
    attr: { title: t("spiral.only_tasks_that_are_done") }
  });
  const row = (time, label, durText, tip, onclick) => {
    const el = list.createDiv({ cls: "naut-row naut-review-row" });
    el.createSpan({ cls: "naut-time", text: time });
    el.createSpan({ cls: "naut-label", text: label });
    el.createSpan({ cls: "naut-dur", text: durText, attr: tip ? { title: tip } : {} });
    if (onclick) el.onclick = onclick;
  };
  if (r.cats.length) list.createDiv({ cls: "naut-proj-note", text: t("spiral.by_tag_link") });
  for (const c of r.cats) {
    row(
      `×${c.ratio.toFixed(1)}`,
      c.cat,
      t("spiral.tasks_tpl", { v0: c.n }),
      t("spiral.est_actual_tpl", { v0: dur(c.e), v1: dur(c.a), v2: how(c.ratio) })
    );
  }
  const openReviewTarget = (w) => () => {
    const f = view.app.vault.getAbstractFileByPath(w.path);
    if (isVaultFile(f)) plugin.openLine(f, w.line);
  };
  if (r.worst.length) list.createDiv({ cls: "naut-proj-note", text: t("spiral.most_underestimated") });
  for (const w of r.worst) {
    row(
      `×${(w.actual / w.est).toFixed(1)}`,
      w.label,
      `${dur(w.est)}→${dur(w.actual)}`,
      t("spiral.estimated_actual_tpl", { v0: w.day, v1: dur(w.est), v2: dur(w.actual) }),
      openReviewTarget(w)
    );
  }
  if (r.worstUnder?.length) {
    list.createDiv({ cls: "naut-proj-note", text: t("spiral.most_overestimated") });
    for (const w of r.worstUnder) {
      row(
        `×${(w.actual / w.est).toFixed(1)}`,
        w.label,
        `${dur(w.est)}→${dur(w.actual)}`,
        t("spiral.estimated_actual_tpl", { v0: w.day, v1: dur(w.est), v2: dur(w.actual) }),
        openReviewTarget(w)
      );
    }
  }
  const openFull = list.createEl("button", { cls: "naut-rev-linkbtn", text: t("spiral.open_full_day_week_month") });
  openFull.onclick = () => plugin.openReviewView({ offset: 0 });
}

// src/ui/spiral/view.js
var SpiralView = class extends OB27.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.offset = 0;
    this._taskPriority = taskPriority;
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return t("ai.nautilus_spiral");
  }
  getIcon() {
    return "orbit";
  }
  async onOpen() {
    this.containerEl.children[1].addClass("naut-root");
    this._enter = true;
    const initW = this.containerEl.children[1].clientWidth || this.containerEl.clientWidth || 0;
    this._lastWide = initW >= 540;
    this._lastWidthBucket = Math.round(initW / 24);
    if (typeof ResizeObserver === "function") {
      this._ro = new ResizeObserver((entries) => {
        if (this.plugin.settings.showSpiralLabels === "off") return;
        const w = entries?.[0]?.contentRect?.width ?? this.containerEl.children[1]?.clientWidth ?? 0;
        if (w <= 0) return;
        const bucket = Math.round(w / 24);
        const wide = w >= 540;
        if (bucket !== this._lastWidthBucket || wide !== this._lastWide) {
          this._lastWidthBucket = bucket;
          this._lastWide = wide;
          clearTimeout(this._roTimer);
          this._roTimer = setTimeout(() => this.render(), 120);
        }
      });
      this._ro.observe(this.containerEl.children[1] || this.containerEl);
    }
    await this.render();
  }
  go(n) {
    this.stopPlay();
    this._agentHoverExpanded = null;
    this.offset = n;
    this._enter = true;
    return this.render();
  }
  async play() {
    if (this._play != null) {
      this.stopPlay();
      this.plugin.sound("stop");
      this.render();
      return;
    }
    const cfg = this.plugin.settings;
    const { start: S, end: E } = resolveDayBounds(cfg, this.date().format(cfg.format));
    const ease = (p) => 0.35 * p + 0.65 * (0.5 - 0.5 * Math.cos(Math.PI * p));
    this._play = S;
    this.plugin.sound("play");
    await this.render();
    if (this._play == null) return;
    const t0 = performance.now(), durMs = 2800;
    const tick = (ts) => {
      if (this._play == null) return;
      const p = Math.min(1, (ts - t0) / durMs);
      if (p >= 1) {
        this.stopPlay();
        this.plugin.sound("stop");
        this.render();
        return;
      }
      const now = S + ease(p) * (E - S);
      this._play = now;
      if (this._playStep) this._playStep(now);
      this._playRaf = window.requestAnimationFrame(tick);
    };
    this._playRaf = window.requestAnimationFrame(tick);
  }
  stopPlay() {
    if (this._playRaf) window.cancelAnimationFrame(this._playRaf);
    this._playRaf = 0;
    this._play = null;
    this._playStep = null;
  }
  _hideDotTip() {
    this._dotTipAc?.abort();
    this._dotTipAc = null;
    this._dotTip?.remove();
    this._dotTip = null;
  }
  _showDotTip(el, text) {
    this._hideDotTip();
    const doc = el?.ownerDocument || this.containerEl?.ownerDocument || document;
    const win = doc.defaultView || window;
    const tip = doc.body.createDiv({ cls: "naut-dot-tip", text });
    this._dotTip = tip;
    const r = el.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const left = Math.min(Math.max(8, r.left), Math.max(8, win.innerWidth - tw - 8));
    const top = r.bottom + 6 + th <= win.innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - th - 6);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
    const ac = this._dotTipAc = new AbortController();
    const hide = () => this._hideDotTip();
    win.addEventListener("scroll", hide, { capture: true, once: true, signal: ac.signal });
    win.addEventListener("blur", hide, { once: true, signal: ac.signal });
    win.addEventListener("pointerdown", hide, { capture: true, once: true, signal: ac.signal });
  }
  _clearPomoTimer() {
    if (this._pomoTimer) {
      window.clearInterval(this._pomoTimer);
      this._pomoTimer = null;
    }
  }
  async onClose() {
    this._renderSeq = (this._renderSeq || 0) + 1;
    this._ro?.disconnect();
    this._ro = null;
    clearTimeout(this._roTimer);
    clearTimeout(this._hoverClose);
    this._hoverListeners?.abort();
    this._hoverListeners = null;
    this._clearPomoTimer();
    this._hideDotTip();
    this.stopPlay();
    this._lastPastRenderKey = null;
  }
  date() {
    return this.plugin.today().add(this.offset, "days");
  }
  path() {
    return this.plugin.journalPath(this.date());
  }
  async render({ force = false } = {}) {
    const seq = this._renderSeq = (this._renderSeq || 0) + 1;
    const root = this.containerEl.children[1];
    const cfg = this.plugin.settings;
    const date = this.date();
    const dayKey = date.format(cfg.format);
    const file = this.app.vault.getAbstractFileByPath(this.path());
    const playing = this._play != null;
    const realRel = this.offset === 0 ? 0 : this.offset < 0 ? -1 : 1;
    const isPastStatic = realRel < 0 && !playing;
    const aiStore = cfg.showAi !== false ? await this.plugin.aiUsage({ skipScan: isPastStatic || playing }) : null;
    if (seq !== this._renderSeq) return;
    const gameLog = cfg.trackGames ? await this.plugin.gameLog() : null;
    if (seq !== this._renderSeq) return;
    let mirrored = null;
    if (isVaultFile(file)) {
      if (typeof this.plugin.readEffectiveJournal === "function") {
        mirrored = await this.plugin.readEffectiveJournal(file, { live: true });
      } else {
        const raw = await this.plugin.readLiveContent(file);
        if (seq !== this._renderSeq) return;
        mirrored = raw != null ? await this.plugin.resolveJournalMirrors(raw, file.path) : null;
      }
      if (seq !== this._renderSeq) return;
    }
    const effContent = mirrored ? mirrored.content : null;
    const mirrorMap = mirrored ? mirrored.mirrorMap : /* @__PURE__ */ new Map();
    const calSnap = isVaultFile(file) ? this.plugin.calendarFor(date) : null;
    const aiDayRaw = aiStore?.days?.[dayKey] || null;
    const gameDayRaw = gameLog && gameLog.days[dayKey] || null;
    const deckBindings = isVaultFile(file) ? this.plugin.deckJournalBindings(dayKey, file.path) : null;
    const containerW = root.clientWidth || this.containerEl?.clientWidth || 0;
    const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, { dayRel: realRel, debug: this.plugin.debugSpiralLabels });
    const wideLabels = labelPolicy.show;
    const computeSig = isPastStatic && effContent != null ? pastDayComputeSig({ dayKey, content: effContent, cfg, cal: calSnap, mirrorSig: mirrored?.sig || "" }) : null;
    const pastRenderKey = isPastStatic && computeSig != null ? pastDayRenderSig({
      computeSig,
      cfg,
      aiDay: aiDayRaw,
      gameDay: gameDayRaw,
      deckCount: deckBindings ? deckBindings.size : 0,
      wideLabels,
      labelWidthBucket: wideLabels ? Math.round(containerW / 24) : 0,
      pinnedKeys: getPinnedTaskKeys(cfg.pinnedTasks, dayKey)
    }) : null;
    if (pastRenderKey && !force && !this._enter && this._lastPastRenderKey === pastRenderKey && root.childElementCount > 0) return;
    this._lastPastRenderKey = pastRenderKey;
    clearTimeout(this._hoverClose);
    this._hoverListeners?.abort();
    this._hoverListeners = null;
    this._clearPomoTimer();
    this._hideDotTip();
    root.empty();
    const enter = !!this._enter;
    this._enter = false;
    root.toggleClass("naut-enter", enter);
    root.toggleClass("naut-playing", playing);
    root.onclick = (e) => {
      if (e.target?.closest?.(".naut-seg, .naut-hit, .naut-gap, .naut-slot, .naut-log, .naut-row, .naut-ai-col, .naut-proj-head")) {
        this.plugin.sound("tick");
      }
    };
    root.removeClass("naut-has-hot");
    const hdr = renderSpiralHeader({ root, view: this, plugin: this.plugin, file, date, dayKey, cfg, labelPolicy, playing });
    if (hdr.missingFile) return;
    const nowM = OB27.moment();
    const realNow = normalize(nowM.hours() * 60 + nowM.minutes(), cfg);
    const now = playing ? this._play : realNow;
    const dayRel = playing ? 0 : realRel;
    const bounds = resolveDayBounds(cfg, dayKey).bounds;
    let items, M, cal, orphans, plan;
    const cachedDay = isPastStatic && !force && computeSig != null ? this.plugin.pastDayCache?.get(dayKey) : null;
    if (cachedDay && cachedDay.sig === computeSig) {
      ({ items, M, cal, orphans, plan } = cachedDay);
    } else {
      ({ items, M, cal, orphans, plan } = this.plugin.prepareSpiralDay(file, date, {
        content: effContent,
        mirrorMap,
        dayKey,
        realNow,
        realRel,
        now,
        dayRel,
        bounds,
        playing
      }));
      if (isPastStatic && computeSig != null && this.plugin.pastDayCache) {
        this.plugin.pastDayCache.delete(dayKey);
        this.plugin.pastDayCache.set(dayKey, { sig: computeSig, items, M, cal, orphans, plan });
        if (this.plugin.pastDayCache.size > 60) {
          const oldest = this.plugin.pastDayCache.keys().next().value;
          if (oldest !== void 0) this.plugin.pastDayCache.delete(oldest);
        }
      }
    }
    const ai = projectAiDay(aiDayRaw, cfg);
    const catalog = aiStore?.agents || this.plugin._deckAgentCatalog || null;
    const agentDeck = this.plugin.agentDeck();
    const journalLines = splitLines(effContent);
    const games = gameDayRaw || [];
    const rv = cfg.showReview !== false && dayRel >= 0 ? this.plugin.reviewData() : null;
    const linked = /* @__PURE__ */ new Map();
    const link = (item, el) => {
      const all = linked.get(item) || linked.set(item, []).get(item);
      all.push(el);
      el.addEventListener("mouseenter", () => {
        for (const x of all) x.classList.add("is-hot");
      });
      el.addEventListener("mouseleave", () => {
        for (const x of all) x.classList.remove("is-hot");
      });
    };
    const aiName = (x) => x.title || (x.text || "").split(" / ")[0].slice(0, 40) || x.dir;
    const aiMemo = /* @__PURE__ */ new Map();
    const aiOf = (item) => {
      if (!ai || !ai.list || item.kind === "event" || item.cal) return [];
      if (!aiMemo.has(item)) {
        const segs = item.segs || (item.state === "done" ? item.segments : item.workedN != null ? item.segments.slice(0, item.workedN) : item.worked);
        aiMemo.set(item, aiFor(segs, ai.list, item.label));
      }
      return aiMemo.get(item);
    };
    const deck = dayRel === 0 && !playing ? agentDeck : null;
    const deckByBlock = /* @__PURE__ */ new Map(), deckByKey = /* @__PURE__ */ new Map();
    const stateOf = (sid) => {
      const meta = sid && deck?.usage?.meta?.get(sid);
      if (!meta) return null;
      return (deck.applyExternalState?.(meta) || meta).state || null;
    };
    if (deck) {
      for (const [sid, rec] of deckBindings) {
        const st = stateOf(sid);
        if (!st) continue;
        if (rec.blockId && !deckByBlock.has(rec.blockId)) deckByBlock.set(rec.blockId, st);
        if (rec.key) deckByKey.set(rec.key, st);
      }
    }
    const deckStateOf = (item) => {
      if (!deck || !item || item.line == null) return null;
      const raw = journalLines[item.line] || "";
      const bm = /\^([a-z0-9-]+)\s*$/i.exec(raw.trimEnd());
      if (bm && deckByBlock.has(bm[1])) return deckByBlock.get(bm[1]);
      const lnk = linkUnder(journalLines, item.line);
      if (lnk?.sid) {
        const st = stateOf(lnk.sid);
        if (st) return st;
      }
      return item.label ? deckByKey.get(workKey(item.label)) || null : null;
    };
    const autoKeys = this.plugin.autoKeys(dayKey);
    this._sessionCtx = { file, dayKey, journalLines, deckBindings, aiDay: ai, aiOf, autoKeys, agentDeck };
    const capSlot = root.createDiv();
    const pomoSlot = dayRel === 0 && (cfg.showPomodoro !== false || Boolean(cfg.pomodoro?.active)) ? root.createDiv() : null;
    const svgHost = cfg.spiralCollapsed ? null : prepareSvgHost({ root, showLabels: !playing && wideLabels });
    if (cfg.spiralCollapsed) {
      const cBar = root.createDiv({ cls: "naut-collapsed-bar", text: t("spiral.spiral_collapsed_click_to_expand") });
      cBar.onclick = () => {
        cfg.spiralCollapsed = false;
        this.plugin.saveSoon();
        this.render({ force: true });
      };
    }
    const scene = buildSpiralScene({
      dayKey,
      dateShortLabel: date.format("M/D"),
      weekdayLabel: date.format("ddd"),
      items,
      orphans,
      plan,
      cfg,
      bounds,
      now,
      dayRel,
      playing,
      aiDay: ai,
      agentCatalog: catalog,
      gameDay: games,
      deckStateOf,
      aiOf,
      containerW,
      debugSpiralLabels: this.plugin.debugSpiralLabels,
      measureLabels: svgHost?.measureLabels || null
    });
    const capRefs = renderCapacitySection({
      root: capSlot,
      plugin: this.plugin,
      file,
      date,
      cfg,
      cap: scene.capacity,
      rawGaps: scene.rawGaps,
      items,
      orphans,
      plan,
      effContent,
      M,
      cal,
      games,
      bounds,
      now,
      dayRel,
      rv
    });
    if (pomoSlot) renderPomodoroBar({ root: pomoSlot, view: this, plugin: this.plugin, dayKey, cfg });
    const pStep = Number(cfg.progressStep) || 25;
    let svgCtl = null;
    if (svgHost) {
      svgCtl = renderSpiralSvg({
        root,
        hover: svgHost.hover,
        svg: svgHost.svg,
        labelsG: svgHost.labelsG,
        scene,
        view: this,
        plugin: this.plugin,
        file,
        date,
        dayKey,
        cfg,
        bounds,
        items,
        autoKeys,
        pStep,
        journalLines,
        playing,
        enter,
        now,
        dayRel,
        link,
        agentDeck,
        deckBindings,
        aiName
      });
      svgCtl.paintTimed(now);
      svgCtl.paintNow(now);
      if (playing && svgCtl.setHoverStatus) {
        const moment17 = scene.describeMoment(now, plan);
        svgCtl.setHoverStatus(moment17?.time || "", moment17?.text || "", moment17?.sub || "");
      }
    }
    const list = root.createDiv({ cls: "naut-list" });
    const listArgs = {
      list,
      view: this,
      plugin: this.plugin,
      file,
      dayKey,
      items,
      orphans,
      plan,
      M,
      autoKeys,
      journalLines,
      playing,
      dayRel,
      agentDeck,
      aiOf,
      aiName,
      deckStateOf,
      link,
      rv,
      statusCls
    };
    renderTaskSectionsInto(listArgs);
    const tailAnchor = document.createComment("naut-tail");
    list.appendChild(tailAnchor);
    if (!agentDeck && (ai || aiStore && realRel === 0)) this.renderAi(list, aiStore, date, ai);
    if (cfg.showDayReview !== false && realRel <= 0 && !playing) this.renderDayReview(list, items, file, dayKey, realRel === 0, journalLines);
    if (cfg.showReview !== false && realRel === 0) this.renderReview(list);
    if (playing) {
      let lastMin = Math.floor(now), lastListBucket = Math.floor(now / 10);
      this._playStep = (simNow) => {
        clipWorkedToMinute(items, orphans, simNow);
        const curPlan = schedule(items, cfg, simNow, dayRel, bounds);
        const tot = Math.max(curPlan.available, curPlan.demand) || 1;
        const f = Math.min(curPlan.demand, curPlan.available);
        capRefs.barTask.style.width = `${f / tot * 100}%`;
        capRefs.barFree.style.width = `${(curPlan.available - f) / tot * 100}%`;
        capRefs.barOver.style.width = curPlan.overflow ? `${curPlan.overflow / tot * 100}%` : "0%";
        const curMin = Math.floor(simNow);
        if (curMin !== lastMin) {
          lastMin = curMin;
          const curC = capacity(items, curPlan, cfg, simNow, dayRel, bounds);
          capRefs.planDemandEl.textContent = t("spiral.planned_tpl", { v0: dur(curC.demand) });
          capRefs.planStatusEl.className = curC.status.key === "remaining" ? "naut-cap-ok" : "naut-over-text";
          capRefs.planStatusEl.textContent = `${curC.status.label} ${dur(curC.status.value)}`;
          capRefs.planLeftEl.className = `naut-left is-${curC.tone}`;
          capRefs.planLeftEl.textContent = t("spiral.free_tpl", { v0: curC.left });
          capRefs.updateBudget?.(curC);
          if (svgCtl?.centerEl) svgCtl.centerEl.textContent = clock(curMin);
          if (svgCtl?.centerSubEl && dayRel === 0 && !scene.reviewTrack.items?.length) {
            const k = curC.status.key;
            const over = k === "overload" || k === "fragmented";
            svgCtl.centerSubEl.setAttribute("class", "naut-center-sub" + (over ? " is-over" : ""));
            svgCtl.centerSubEl.textContent = scene.fmtCenterCap(curC);
          }
          if (svgCtl?.setHoverStatus) {
            const moment17 = scene.describeMoment(curMin, curPlan);
            svgCtl.setHoverStatus(moment17?.time || "", moment17?.text || "", moment17?.sub || "");
          }
        }
        if (svgCtl) {
          svgCtl.paintGapsAndSlots(curPlan, simNow);
          svgCtl.paintSegs(curPlan, simNow);
          svgCtl.paintTimed(simNow);
          svgCtl.paintNow(simNow);
        }
        const bucket = Math.floor(simNow / 10);
        if (bucket !== lastListBucket) {
          lastListBucket = bucket;
          while (list.firstChild && list.firstChild !== tailAnchor) list.firstChild.remove();
          renderTaskSectionsInto({ ...listArgs, insertBeforeNode: tailAnchor, plan: curPlan });
        }
      };
    } else {
      this._playStep = null;
    }
    if (enter) {
      Array.from(list.children).forEach((el, i) => {
        if (!el.style.getPropertyValue("--naut-i")) el.style.setProperty("--naut-i", String(Math.min(i, 18)));
      });
    }
  }
  _mutateUpNext(file, dayKey, item, mutate) {
    return mutateUpNextLine(this, file, dayKey, item, mutate);
  }
  advanceUpNextProgress(file, dayKey, item, delta = 25) {
    return advanceUpNextProgress(this, file, dayKey, item, delta);
  }
  cycleUpNext(file, dayKey, item, rowIdx = 0) {
    return cycleUpNext(this, file, dayKey, item, rowIdx);
  }
  setUpNextKeyword(file, dayKey, item, kw) {
    return setUpNextKeyword(this, file, dayKey, item, kw);
  }
  setUpNextPriority(file, dayKey, item, prio) {
    return setUpNextPriority(this, file, dayKey, item, prio);
  }
  toggleTaskPin(dayKey, item) {
    return toggleTaskPin(this, dayKey, item);
  }
  clearPinnedTasks(dayKey) {
    return clearPinnedTasksForDay(this, dayKey);
  }
  openUpNextMenu(e, file, dayKey, item, curPrio = "", opts = {}) {
    return openUpNextMenu(this, e, file, dayKey, item, curPrio, opts);
  }
  openEventMenu(e, file, dayKey, item, opts = {}) {
    return openEventMenu(this, e, file, dayKey, item, opts);
  }
  openDoneMenu(e, file, item, opts = {}) {
    return openDoneMenu(this, e, file, item, opts);
  }
  openEmptyBlockMenu(e, file, dayKey, block) {
    return openEmptyBlockMenu(this, e, file, dayKey, block);
  }
  appendSpiralSlotEntry(file, dayKey, line) {
    return appendSpiralSlotEntry(this, file, dayKey, line);
  }
  recordDoneActualTime(file, dayKey, item, parsed) {
    return recordDoneActualTime(this, file, dayKey, item, parsed);
  }
  openActivePomoMenu(e, activePomo = this.plugin?.settings?.pomodoro?.active) {
    return openActivePomoMenu(this, e, activePomo);
  }
  openScheduleMenu(e, date, dayKey, anchorEl = null) {
    return openScheduleMenu(this, e, date, dayKey, anchorEl);
  }
  renderAi(list, store, date, ai) {
    return renderAiSummary({ list, plugin: this.plugin, store, date, ai });
  }
  renderDayReview(list, items, file, dayKey, live, journalLines = []) {
    return renderDayReviewSection({ list, view: this, plugin: this.plugin, items, file, dayKey, live, journalLines });
  }
  renderReview(list) {
    return renderReviewSection({ list, view: this, plugin: this.plugin });
  }
  resolveTaskSessions(item, override = {}) {
    if (!item || item.kind !== "task") return [];
    const ctx = { ...this._sessionCtx || {}, ...override };
    const lines = ctx.journalLines || null;
    const linkInfo = lines && item.line != null ? linkUnder(lines, item.line) : null;
    const deckSessions = ctx.file?.path && item.line != null && lines ? this.plugin?.agentDeckBridge?.sessionsAtTask?.(ctx.file.path, item.line, lines) || [] : [];
    const sessionMeta = (sid) => ctx.agentDeck?.usage?.meta?.get(sid) || this.plugin?._ai?.live?.get(sid) || null;
    const fallbackSessions = typeof ctx.aiOf === "function" ? ctx.aiOf(item) : [];
    const isAuto = Boolean(item.auto || isAutoTask(item, ctx.autoKeys));
    return resolveTaskAgentSessions({
      item,
      journalLines: lines,
      linkInfo,
      deckSessions,
      deckBindings: ctx.deckBindings,
      aiList: ctx.aiDay?.list || null,
      sessionMeta,
      fallbackSessions,
      isAuto
    });
  }
};

// src/plugin/journal-service.js
var OB28 = __toESM(require("obsidian"), 1);
function getParsedSpiralJournal(plugin, path, content, cfg = plugin.settings) {
  const cache = plugin.spiralJournalCache || (plugin.spiralJournalCache = /* @__PURE__ */ new Map());
  const sig = JSON.stringify([cfg.dayStart, cfg.dayEnd, cfg.dayCutoff, cfg.defaultDur, cfg.priorityMarkers, cfg.showMain !== false, !!cfg.topLevelBudgetOnly]);
  const entry = cache.get(path);
  if (entry?.content === content && entry.sig === sig) return entry;
  const items = parseJournal(content, cfg);
  const M = mainOf(cfg.showMain !== false ? content : "");
  markMain(items, M);
  const parsed = { content, sig, items, M };
  cache.delete(path);
  cache.set(path, parsed);
  if (cache.size > 8) cache.delete(cache.keys().next().value);
  return parsed;
}
function prepareSpiralDayData(plugin, file, date, { content, mirrorMap, dayKey, realNow, realRel, now, dayRel, bounds, playing = false }) {
  const cfg = plugin.settings;
  const parsed = getParsedSpiralJournal(plugin, file.path, content, cfg);
  const items = parsed.items.map((item) => {
    const mirror = mirrorMap.get(item.line);
    return mirror ? { ...item, mirror } : { ...item };
  });
  const cal = plugin.withCalendar(items, date);
  const done = cfg.doneTimes[dayKey] || {};
  const orphans = applyWork(items, cfg, dayKey, realNow, realRel, bounds);
  settleDoneTasks(items, done, { playing });
  if (playing) {
    for (const o of orphans) o._fullSegs = o.segs.map(([a, b]) => [a, b]);
    clipWorkedToMinute(items, orphans, now);
  }
  const plan = schedule(items, cfg, now, dayRel, bounds);
  return { items, M: parsed.M, cal, orphans, plan };
}
function resolveJournalDayKey(plugin, file) {
  if (!file) return "";
  return (typeof plugin?.journalKey === "function" ? plugin.journalKey(file) : "") || file.basename || "";
}
async function evaluateJournalDay(plugin, {
  file = void 0,
  date = null,
  live = true,
  includeMirrors = true,
  includeCapacity = true,
  now = null,
  dayRel = 0
} = {}) {
  const cfg = plugin.settings;
  const targetDate = date || plugin.today();
  const targetFile = file !== void 0 ? file : typeof plugin.todayFile === "function" ? plugin.todayFile() : plugin.app?.vault?.getAbstractFileByPath?.(plugin.journalPath(targetDate));
  const dayKey = isVaultFile(targetFile) ? resolveJournalDayKey(plugin, targetFile) : targetDate.format(cfg.format);
  const nowMin = now != null ? now : (() => {
    const m = OB28.moment();
    return normalize(m.hours() * 60 + m.minutes(), cfg);
  })();
  const { bounds, start: S, end: E } = resolveDayBounds(cfg, dayKey);
  if (!isVaultFile(targetFile)) {
    return {
      file: null,
      date: targetDate,
      dayKey,
      now: nowMin,
      bounds,
      S,
      E,
      raw: "",
      content: "",
      mirrorMap: /* @__PURE__ */ new Map(),
      items: [],
      M: null,
      cal: null,
      orphans: [],
      plan: null,
      C: null
    };
  }
  let raw = "", content = "", mirrorMap = /* @__PURE__ */ new Map();
  if (includeMirrors) {
    const eff = typeof plugin.readEffectiveJournal === "function" ? await plugin.readEffectiveJournal(targetFile, { live }) : await readEffectiveJournalContent(plugin, targetFile, { live });
    raw = eff.raw;
    content = eff.content;
    mirrorMap = eff.mirrorMap;
  } else {
    raw = live ? typeof plugin.readLiveContent === "function" ? await plugin.readLiveContent(targetFile) : await readLiveJournalContent(plugin, targetFile) : await plugin.app.vault.read(targetFile);
    content = raw;
  }
  const dayOpts = { content, mirrorMap, dayKey, realNow: nowMin, realRel: dayRel, now: nowMin, dayRel, bounds, playing: false };
  const prep = typeof plugin.prepareSpiralDay === "function" ? plugin.prepareSpiralDay(targetFile, targetDate, dayOpts) : prepareSpiralDayData(plugin, targetFile, targetDate, dayOpts);
  const C = includeCapacity ? capacity(prep.items, prep.plan, cfg, nowMin, dayRel, bounds) : null;
  return { file: targetFile, date: targetDate, dayKey, now: nowMin, bounds, S, E, raw, content, mirrorMap, ...prep, C };
}
async function resolveJournalMirrorLines(plugin, content, sourcePath = "") {
  const lines = splitLines(content);
  const resolvedByLine = /* @__PURE__ */ new Map();
  let inCode = false;
  const embeds = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    const m = parseMirrorEmbed(lines[i]);
    if (m) embeds.push([i, lines[i], m]);
  }
  if (!embeds.length) return { content: String(content || ""), mirrorMap: /* @__PURE__ */ new Map(), sig: "" };
  const deck = plugin.agentDeck();
  const textCache = /* @__PURE__ */ new Map();
  for (const [idx, raw, m] of embeds) {
    let rec = null;
    if (deck && typeof deck.resolveMirrorLine === "function") {
      try {
        rec = await deck.resolveMirrorLine(raw, sourcePath);
      } catch {
        rec = null;
      }
    }
    if (!rec) {
      const dest = plugin.app?.metadataCache?.getFirstLinkpathDest?.(m.target, sourcePath || "");
      if (isVaultFile(dest) || dest?.path) {
        try {
          let txt = textCache.get(dest.path);
          if (txt === void 0) {
            txt = typeof plugin.readLiveContent === "function" ? await plugin.readLiveContent(dest) : await plugin.app.vault.cachedRead(dest);
            textCache.set(dest.path, txt);
          }
          const srcLines = splitLines(txt);
          const found = findBlockIdLine(srcLines, m.blockId);
          if (found >= 0) rec = { path: dest.path, line: found, blockId: m.blockId, rawLine: srcLines[found] };
        } catch {
        }
      }
    }
    if (rec) resolvedByLine.set(idx, rec);
  }
  if (!resolvedByLine.size) return { content: String(content || ""), mirrorMap: /* @__PURE__ */ new Map(), sig: "" };
  const applied = applyMirrorLines(content, resolvedByLine);
  if (!plugin._mirrorSources) plugin._mirrorSources = /* @__PURE__ */ new Set();
  for (const mr of applied.mirrorMap.values()) {
    if (mr?.path) plugin._mirrorSources.add(mr.path);
  }
  const sig = [...applied.mirrorMap.entries()].sort((a, b) => a[0] - b[0]).map(([ln, mr]) => `${ln}:${mr.path}:${mr.line}:${fastHash(mr.rawLine || "")}`).join("|");
  return { content: applied.content, mirrorMap: applied.mirrorMap, sig };
}
function openSpiralItem(plugin, file, item, leaf) {
  if (item.cal && item.cal.url) plugin.host.openExternalUrl(item.cal.url);
  else if (item.cal && plugin.host.isMacDesktop()) plugin.host.openAppleCalendarApp();
  else if (item?.mirror?.path) {
    const mf = plugin.app.vault.getAbstractFileByPath(item.mirror.path);
    if (isVaultFile(mf)) return plugin.openLine(mf, item.mirror.line, leaf);
    return plugin.openLine(file, item.line, leaf);
  } else return plugin.openLine(file, item.line, leaf);
}
async function readLiveJournalContent(plugin, file) {
  const view = findJournalSourceView(plugin, file);
  if (view) return view.editor.getValue();
  return typeof plugin.app.vault.cachedRead === "function" ? plugin.app.vault.cachedRead(file) : plugin.app.vault.read(file);
}
async function readEffectiveJournalContent(plugin, file, { live = true } = {}) {
  const raw = live ? await readLiveJournalContent(plugin, file) : await plugin.app.vault.read(file);
  const resolved = await resolveJournalMirrorLines(plugin, raw, file.path);
  return { raw, ...resolved };
}
async function editJournalFile(plugin, file, fn) {
  return plugin.journalQueue.enqueue(file, async () => {
    const view = findJournalSourceView(plugin, file);
    if (view) {
      const ed = view.editor;
      const beforeText = ed.getValue();
      const before = splitLines(beforeText);
      const lines = [...before];
      const n2 = fn(lines);
      if (!n2) return 0;
      if (lines.length === before.length) {
        const changes = [];
        lines.forEach((l, i) => {
          if (l !== before[i]) changes.push({ from: { line: i, ch: 0 }, to: { line: i, ch: before[i].length }, text: l });
        });
        if (changes.length) ed.transaction({ changes });
      } else {
        const ch = diffLines(beforeText, lines.join("\n"));
        if (ch) ed.transaction({ changes: [ch] });
      }
      return n2;
    }
    let n = 0;
    await plugin.app.vault.process(file, (text) => {
      const eol = text.includes("\r\n") ? "\r\n" : "\n";
      const lines = splitLines(text);
      n = fn(lines);
      return n ? lines.join(eol) : text;
    });
    return n;
  }, { tag: "edit-file" });
}
async function editJournalTasks(plugin, path, keys, fn, hintOrOpts = null) {
  const file = plugin.app.vault.getAbstractFileByPath(path);
  if (!isVaultFile(file)) return 0;
  const opts = typeof hintOrOpts === "number" ? { hint: hintOrOpts } : hintOrOpts || {};
  const { hint = null, lineByKey = null, filter = null } = opts;
  return editJournalFile(plugin, file, (lines) => {
    const open = parseJournal(lines.join("\n"), plugin.settings).filter((i) => i.kind === "task" && i.state === "open" && (!filter || filter(i)));
    const used = /* @__PURE__ */ new Set();
    let n = 0;
    for (const k of keys) {
      const hits = open.filter((i) => workKey(i.label) === k).map((i) => i.line);
      const pref = lineByKey?.get?.(k) ?? hint;
      const at = pref != null && hits.includes(pref) && !used.has(pref) ? pref : hits.find((ln) => !used.has(ln));
      if (at == null) continue;
      used.add(at);
      const next = fn(lines[at]);
      if (next !== lines[at]) {
        lines[at] = next;
        n++;
      }
    }
    return n;
  });
}
async function setDayBounds(plugin, dayKey, kind, tm) {
  var _a;
  const all = (_a = plugin.settings).dayBounds || (_a.dayBounds = {});
  const b = all[dayKey] || (all[dayKey] = {});
  if (tm == null) delete b[kind];
  else b[kind] = tm;
  if (!Object.keys(b).length) delete all[dayKey];
  await plugin.saveData(plugin.settings);
  plugin.refresh();
}
async function applyDaySchedule(plugin, next, label = "") {
  const s = plugin.settings;
  const cutoffChanged = Number(s.dayCutoff ?? 4) !== Number(next.dayCutoff ?? 4);
  s.dayStart = next.dayStart;
  s.dayEnd = next.dayEnd;
  s.dayCutoff = next.dayCutoff;
  plugin.pastDayCache?.clear();
  await plugin.saveData(s);
  if (cutoffChanged) plugin.app.workspace.trigger("nautilus-spiral:day-cutoff-changed");
  plugin.refresh();
  plugin.refreshCapacity();
  if (label) new OB28.Notice(t("plugin.schedule_switched_tpl", { v0: label }));
}
function findJournalSourceView(plugin, file) {
  if (!plugin.app?.workspace?.iterateAllLeaves) return null;
  let view = null;
  plugin.app.workspace.iterateAllLeaves((l) => {
    if (!view && isMarkdownView(l.view) && l.view.file?.path === file.path && l.view.getMode() === "source") view = l.view;
  });
  return view;
}
async function readJournalContent(plugin, file) {
  const v = findJournalSourceView(plugin, file);
  return v ? v.editor.getValue() : plugin.app.vault.read(file);
}
async function writeJournalUnlocked(plugin, file, base, next) {
  if (base === next) return true;
  const v = findJournalSourceView(plugin, file);
  if (v) {
    if (v.editor.getValue() !== base) return false;
    const ch = diffLines(base, next);
    if (ch) v.editor.transaction({ changes: [ch] });
    return true;
  }
  let ok = false;
  await plugin.app.vault.process(file, (cur) => {
    ok = cur === base;
    return ok ? next : cur;
  });
  return ok;
}
async function writeJournalContent(plugin, file, base, next) {
  if (base === next) return true;
  return plugin.journalQueue.enqueue(file, () => writeJournalUnlocked(plugin, file, base, next), { tag: "write-journal" });
}
function getTodayMoment(plugin) {
  const m = OB28.moment();
  const cutoff = journalDayCutoff(plugin.settings);
  if (m.hours() * 60 + m.minutes() < cutoff * 60) m.subtract(1, "day");
  return m.startOf("day");
}
function getJournalPath(plugin, m) {
  return joinFolder(plugin.settings.folder, `${m.format(plugin.settings.format)}.md`);
}
function getJournalKey(plugin, file) {
  const prefix = plugin.settings.folder ? plugin.settings.folder + "/" : "";
  return file.path?.startsWith(prefix) ? file.path.slice(prefix.length, -3) : "";
}
function detectAndSyncJournalConfig(plugin) {
  const cfg = plugin.settings;
  if (cfg.journalAuto === false) return { folder: cfg.folder, format: cfg.format, from: t("journal.set_manually") };
  const det = detectJournal(plugin.app, cfg);
  if (det.folder !== cfg.folder || det.format !== cfg.format) {
    cfg.folder = det.folder;
    cfg.format = det.format;
    plugin.saveSoon();
  }
  return det;
}
function getJournalSeed(plugin, d) {
  return getHooks().journalSeedProvider?.(d) ?? `---
date: ${d.format("YYYY-MM-DD")}
---
`;
}
function getOwnSpiralJournalPolicy(plugin) {
  return normalizeSpiralJournalPolicy(plugin.settings.journalPolicy, {
    legacyAutoCreate: plugin.settings.autoCreateJournal !== false
  });
}
function getEffectiveJournalPolicy(plugin) {
  const own = getOwnSpiralJournalPolicy(plugin);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  const peerRaw = typeof deck?.getOwnJournalPolicy === "function" ? deck.getOwnJournalPolicy() : null;
  if (!peerRaw) return own;
  const peer = normalizeSpiralJournalPolicy(peerRaw);
  const peerWins = peer.configured && !own.configured || peer.updatedAt > own.updatedAt && (peer.configured || !own.configured);
  if (peerWins && !isSameJournalPolicy(own, peer)) {
    plugin.settings.journalPolicy = { ...peer };
    delete plugin.settings.autoCreateJournal;
    if (plugin.saveSoon) plugin.saveSoon();
    else plugin.saveData?.(plugin.settings)?.catch?.(() => {
    });
    return peer;
  }
  return peerWins ? peer : own;
}
async function applySharedSpiralJournalPolicy(plugin, policy, { from = "" } = {}) {
  if (from === "nautilus-spiral" || !policy) return;
  const incoming = normalizeSpiralJournalPolicy(policy);
  const own = getOwnSpiralJournalPolicy(plugin);
  if (own.configured && incoming.updatedAt > 0 && own.updatedAt > incoming.updatedAt) return;
  if (isSameJournalPolicy(own, incoming)) return;
  plugin.settings.journalPolicy = { ...incoming };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  if (plugin.app.setting?.activeTab === plugin.settingTab && plugin.settingTab?.containerEl?.isConnected) {
    plugin.settingTab.display();
  }
}
async function updateSpiralJournalPolicy(plugin, patch = {}) {
  const cur = getEffectiveJournalPolicy(plugin);
  const next = normalizeSpiralJournalPolicy({
    ...SPIRAL_DEFAULT_JOURNAL_POLICY,
    ...cur,
    ...patch,
    configured: patch.configured ?? true,
    updatedAt: Number(patch.updatedAt) || Date.now()
  });
  plugin.settings.journalPolicy = { ...next };
  delete plugin.settings.autoCreateJournal;
  await plugin.saveData?.(plugin.settings);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  try {
    await deck?.applySharedJournalPolicy?.(next, { from: "nautilus-spiral" });
  } catch {
  }
  try {
    plugin.app?.workspace?.trigger?.("shared:journal-policy-changed", { from: "nautilus-spiral", policy: next });
  } catch {
  }
  return next;
}
async function promptSpiralJournalPolicyIfNeeded(plugin, { day = "", targetPath = "", manualTrigger = false } = {}) {
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.configured && !manualTrigger) return { saved: true, policy };
  const todayM = plugin.today();
  const dayStr = day || fmtDate(todayM, "YYYY-MM-DD");
  const pathStr = targetPath || plugin.journalPath(todayM);
  const deck = typeof plugin.agentDeck === "function" ? plugin.agentDeck() : null;
  if (typeof deck?.promptJournalPolicyIfNeeded === "function") {
    return deck.promptJournalPolicyIfNeeded({
      day: dayStr,
      targetPath: pathStr,
      caller: "nautilus-spiral",
      manualTrigger
    });
  }
  return openStandaloneJournalSetupModal(plugin, {
    day: dayStr,
    targetPath: pathStr,
    manualTrigger
  });
}
async function buildJournalInitialContent(plugin, d, path = "") {
  const app = plugin.app;
  const policy = getEffectiveJournalPolicy(plugin);
  if (policy.templateSource === "none") return getJournalSeed(plugin, d);
  const cleanPath = String(path || plugin.journalPath(d) || "");
  const keepAiAnchor = !!(typeof plugin.agentDeck === "function" && plugin.agentDeck());
  if (policy.templateSource === "custom") {
    return expandSpiralTemplateVars(policy.templateText || "", app, d, cleanPath, keepAiAnchor);
  }
  const tplPath = policy.templateSource === "file" ? policy.templatePath : detectObsidianDailyTemplatePath(app);
  if (tplPath) {
    const tplFile = resolveSpiralTemplateFile(app, tplPath);
    if (tplFile) {
      try {
        const raw = await app.vault.read(tplFile);
        return expandSpiralTemplateVars(raw, app, d, cleanPath, keepAiAnchor);
      } catch {
      }
    }
  }
  return getJournalSeed(plugin, d);
}
async function ensureOrCreateTodayJournal(plugin, {
  manualTrigger = false,
  missingNoticeKey = "",
  requireView = false,
  guardReentry = false
} = {}) {
  if (requireView && !plugin.views().length) return null;
  if (guardReentry && plugin._ensuringToday) return null;
  const d = plugin.today();
  const path = plugin.journalPath(d);
  let file = plugin.app.vault.getAbstractFileByPath(path);
  if (isVaultFile(file)) return file;
  if (guardReentry) plugin._ensuringToday = true;
  try {
    let policy = getEffectiveJournalPolicy(plugin);
    if (!policy.configured) {
      const res = await promptSpiralJournalPolicyIfNeeded(plugin, {
        day: fmtDate(d, "YYYY-MM-DD"),
        targetPath: path,
        manualTrigger
      });
      file = plugin.app.vault.getAbstractFileByPath(path);
      policy = res?.policy || getEffectiveJournalPolicy(plugin);
    }
    if (!isVaultFile(file)) {
      if (!policy.configured || policy.mode !== "auto") {
        if (missingNoticeKey) new OB28.Notice(t(missingNoticeKey));
        return null;
      }
      const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
      if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) await plugin.app.vault.createFolder(dir);
      file = plugin.app.vault.getAbstractFileByPath(path);
      if (!isVaultFile(file)) file = await plugin.app.vault.create(path, await buildJournalInitialContent(plugin, d, path));
    }
    return isVaultFile(file) ? file : null;
  } finally {
    if (guardReentry) plugin._ensuringToday = false;
  }
}
async function ensureTodayJournal(plugin) {
  try {
    await ensureOrCreateTodayJournal(plugin, {
      manualTrigger: false,
      requireView: true,
      guardReentry: true
    });
  } catch (e) {
    console.error("[螺旋日程] 新建今天的日记失败", e);
  }
}
async function openTodayJournal(plugin, reuse = false) {
  const file = await ensureOrCreateTodayJournal(plugin, {
    manualTrigger: !reuse,
    missingNoticeKey: reuse ? "" : "plugin.today_s_daily_note_does"
  });
  if (!isVaultFile(file)) return;
  const path = file.path;
  let open = null;
  if (reuse) plugin.app.workspace.iterateRootLeaves((l) => {
    if (!open && l.view?.file?.path === path) open = l;
  });
  const cur = plugin.app.workspace.getMostRecentLeaf(plugin.app.workspace.rootSplit);
  const target = open || (cur && !cur.getViewState().pinned ? cur : plugin.app.workspace.getLeaf("tab"));
  if (target.view?.file?.path !== path) await target.openFile(file);
  plugin.app.workspace.setActiveLeaf(target, { focus: true });
}

// src/plugin/calendar-service.js
function useMacCalendar(plugin) {
  return Boolean(plugin.settings.calendar) && plugin.host.isMacDesktop();
}
function useGoogleCalendar(plugin) {
  return Boolean(plugin.settings.googleCal) && Boolean(plugin.gcal?.connected?.());
}
function getCalendarForDate(plugin, date) {
  const mac = typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin);
  const gcal = typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin);
  if (!mac && !gcal) return null;
  const key = date.format("YYYY-MM-DD");
  const c = plugin.cal.cache.get(key);
  const past = isPastDate(date, plugin.today());
  const stale = !c || !past && Date.now() - c.at > 12e4 || past && Boolean(c.error) && Date.now() - c.at > 12e4;
  if (stale) {
    if (typeof plugin.loadCalendar === "function") plugin.loadCalendar(date.clone(), key);
    else loadCalendarForDate(plugin, date.clone(), key);
  }
  return c || null;
}
async function loadCalendarForDate(plugin, date, key) {
  if (plugin.cal.busy.has(key)) return;
  plugin.cal.busy.add(key);
  const prev = plugin.cal.cache.get(key);
  let next;
  try {
    const cfg = plugin.settings;
    const mid = date.clone().startOf("day").valueOf();
    const skip = new Set(splitList(cfg.calendarSkip));
    const items = [], allDay = [], seen = /* @__PURE__ */ new Set();
    const from = mid + cfg.dayStart * 6e4 * 60;
    const to = mid + cfg.dayEnd * 6e4 * 60;
    const raw = [], errors = [];
    const mac = typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin);
    const gcal = typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin);
    if (mac) {
      try {
        raw.push(...await plugin.cal.call([from, to]));
      } catch (e) {
        errors.push(String(e.message || e));
      }
    }
    if (gcal) {
      try {
        raw.push(...await plugin.gcal.events(from, to, skip));
      } catch (e) {
        errors.push(String(e.message || e));
      }
    }
    for (const e of raw) {
      if (skip.has(e.calendar)) continue;
      const sig2 = `${e.title}|${e.allDay ? "" : e.start + "-" + e.end}`;
      if (seen.has(sig2)) continue;
      seen.add(sig2);
      if (e.allDay) {
        if (e.start < mid + 864e5 && e.end > mid) allDay.push(e);
        continue;
      }
      const start = Math.round((e.start - mid) / 6e4);
      const end = Math.round((e.end - mid) / 6e4);
      if (end <= start) continue;
      items.push({ kind: "event", state: "none", label: e.title || t("plugin.untitled"), start, end, line: -1, indent: 0, prio: false, cal: e });
    }
    next = { at: Date.now(), items, allDay, ...errors.length ? { error: errors.join(t("plugin.msg")) } : {} };
  } catch (e) {
    console.error("[螺旋日程] 读取日历失败", e);
    next = { at: Date.now(), items: [], allDay: [], error: String(e.message || e) };
  } finally {
    plugin.cal.busy.delete(key);
  }
  plugin.cal.cache.set(key, next);
  const sig = (c) => c && JSON.stringify([c.items.map((i) => [i.label, i.start, i.end, i.cal?.color]), c.allDay.map((e) => e.title), c.error]);
  if (sig(prev) !== sig(next)) plugin.refresh?.();
}
function mergeCalendarItems(plugin, items, date) {
  const c = typeof plugin.calendarFor === "function" ? plugin.calendarFor(date) : getCalendarForDate(plugin, date);
  if (!c) return null;
  for (const e of c.items) {
    const dup = items.some((i) => i.kind === "event" && Math.abs(i.start - e.start) <= 5 && (i.label.includes(e.label) || e.label.includes(i.label)));
    if (!dup) items.push({ ...e });
  }
  return c;
}

// src/plugin/doing-controller.js
var OB29 = __toESM(require("obsidian"), 1);
function touchDoingKey(plugin, key) {
  var _a;
  const all = (_a = plugin.settings).doingTouch || (_a.doingTouch = {});
  all[key] = { sig: all[key]?.sig ?? null, at: Date.now() };
}
async function pauseTasks(plugin, file, tasks) {
  const keys = tasks.map((tk) => workKey(tk.label));
  const lineByKey = /* @__PURE__ */ new Map();
  for (const tk of tasks) {
    const k = workKey(tk.label);
    if (k && tk.line != null && !lineByKey.has(k)) lineByKey.set(k, tk.line);
  }
  return plugin.editTasks(file.path, keys, toPaused, { filter: (i) => i.doing, lineByKey });
}
async function enforceDoingLimit(plugin, file, content, prev) {
  const cfg = plugin.settings;
  if (!prev || file.path !== plugin.todayFile()?.path) return;
  const lines = splitLines(content);
  const dayKey = resolveJournalDayKey(plugin, file);
  const auto = plugin.autoKeys(dayKey);
  const items = parseJournal(content, cfg);
  const work = (cfg.workLog || {})[dayKey] || {};
  const activePomoKey = cfg.pomodoro?.active?.task?.key || "";
  const { born, victims } = selectDoingOverflowVictims({ items, lines, prev, work, cfg, auto, activePomoKey });
  if (!born.length) return;
  for (const tk of born) plugin.touch(workKey(tk.label));
  if (!victims.length) {
    plugin.goalCheck(file, content);
    return;
  }
  const paused = await plugin.pause(file, victims);
  const { content: postContent } = await plugin.readEffectiveJournal(file, { live: true });
  plugin.goalCheck(file, postContent);
  if (!paused) return;
  const pauseHook = getHooks().autoPauseInterceptor;
  if (pauseHook) {
    const vl = victims.map((tk) => `「${tk.label}」`).join("");
    const handled = await pauseHook(
      plugin,
      `同时在做超过 ${cfg.doingLimit} 件，自动暂停了${vl}：换成暂停别的，还是就这样`,
      `⏸ 同时在做超过 ${cfg.doingLimit} 件`,
      `已暂停最早开始的：${vl}`,
      file,
      victims[0].line
    );
    if (handled) return;
  }
  plugin.notify(
    t("plugin.more_than_tasks_in_progress_tpl", { v0: cfg.doingLimit }),
    t("plugin.paused_the_earliest_started_tpl", { v0: victims.map((tk) => tk.label).join(t("modals.list_sep")) }),
    file,
    victims[0].line,
    victims.length === 1 ? { [t("plugin.pause_a_different_one")]: () => plugin.openLine(file, victims[0].line) } : {}
  );
}
async function checkStaleDoing(plugin) {
  const cfg = plugin.settings;
  const file = plugin.todayFile();
  if (!file) return;
  const text = await plugin.readLiveContent(file);
  const lines = splitLines(text);
  const touch = cfg.doingTouch || (cfg.doingTouch = {});
  const auto = plugin.autoKeys(resolveJournalDayKey(plugin, file));
  const items = parseJournal(text, cfg);
  const activePomoKey = cfg.pomodoro?.active?.task?.key || "";
  const { stale, changed } = reconcileStaleDoingTasks({ items, lines, touch, cfg, auto, activePomoKey });
  if (changed) plugin.saveSoon();
  if (!stale.length) return;
  const paused = await plugin.pause(file, stale);
  if (!paused) return;
  const keys = stale.map((tk) => workKey(tk.label));
  const pauseHook = getHooks().autoPauseInterceptor;
  if (pauseHook) {
    const sl = stale.map((tk) => `「${tk.label}」`).join("");
    const handled = await pauseHook(
      plugin,
      `${sl}超过 ${cfg.staleHours} 小时没动，自动暂停了：接着做还是搁置`,
      `⏸ 超过 ${cfg.staleHours} 小时没动`,
      `已暂停：${sl}`,
      file,
      stale[0].line
    );
    if (handled) return;
  }
  plugin.notify(
    t("plugin.untouched_for_over_hours_tpl", { v0: cfg.staleHours }),
    t("plugin.paused_tpl", { v0: stale.map((tk) => tk.label).join(t("modals.list_sep")) }),
    file,
    stale[0].line,
    {
      [t("plugin.still_working_back_to_doing")]: async () => {
        for (const k of keys) plugin.touch(k);
        const nowStr = OB29.moment().format("HH:mm");
        await plugin.editTasks(file.path, keys, (line) => toDoing(line, nowStr));
      }
    }
  );
}
function queueClockWriteback(plugin, file, keys, hints = null) {
  plugin._clockKeys = /* @__PURE__ */ new Set([...plugin._clockKeys || [], ...keys]);
  if (hints && typeof hints === "object") {
    plugin._clockHints = { ...plugin._clockHints || {}, ...hints };
  }
  clearHostTimeout(plugin._clockTimer);
  plugin._clockTimer = setHostTimeout(() => plugin.flushClock(file).catch((e) => console.error("[螺旋日程] 写回实际时段失败", e)), 1500);
}
async function flushClockWriteback(plugin, file, tries = 0) {
  const keys = [...plugin._clockKeys || []];
  const hints = plugin._clockHints || {};
  if (!keys.length) return;
  plugin._clockKeys = /* @__PURE__ */ new Set();
  plugin._clockHints = {};
  const wrote = await plugin.journalQueue.enqueue(file, async () => {
    const dayKey = resolveJournalDayKey(plugin, file);
    const work = (plugin.settings.workLog || {})[dayKey] || {};
    const auto = plugin.autoKeys(dayKey);
    const base = await plugin.readJournal(file);
    let text = base;
    for (const k of keys) {
      const segs = isAutoKey(k, auto) ? [] : (work[k] || []).filter((s) => s[1] != null);
      if (segs.length) text = plugin.autoClock(text, k, segs, hints[k] || {});
    }
    return plugin._writeJournalUnlocked(file, base, text);
  }, { tag: "flush-clock" });
  if (!wrote) {
    const pendingKeys = plugin._clockKeys || (plugin._clockKeys = /* @__PURE__ */ new Set());
    for (const k of keys) pendingKeys.add(k);
    const pendingHints = plugin._clockHints || (plugin._clockHints = {});
    for (const [k, v] of Object.entries(hints)) {
      if (!(k in pendingHints)) pendingHints[k] = v;
    }
    if (tries < 3) plugin._clockTimer = setHostTimeout(() => plugin.flushClock(file, tries + 1).catch(() => {
    }), 2e3);
  }
}
async function handleJournalFileChange(plugin, f) {
  if (!isVaultFile(f)) return;
  if (!inJournalDir(f.path, plugin.settings.folder, plugin.settings.format)) {
    if (plugin._mirrorSources?.has(f.path)) {
      plugin.pastDayCache?.clear?.();
      const tf = plugin.todayFile();
      if (tf) {
        const { content: content2 } = await plugin.readEffectiveJournal(tf, { live: true });
        const prev2 = plugin.states.get(tf.path);
        plugin.observe(tf, content2, true);
        plugin.enforce(tf, content2, prev2).catch((e) => console.error("[螺旋日程] 规则执行失败", e));
      }
      if (plugin.statusEl) plugin.refreshCapacity();
      plugin.refresh();
    }
    return;
  }
  const { content } = await plugin.readEffectiveJournal(f, { live: false });
  const prev = plugin.states.get(f.path);
  plugin.observe(f, content, true);
  plugin.enforce(f, content, prev).catch((e) => console.error("[螺旋日程] 规则执行失败", e));
  if (plugin.statusEl && f.path === plugin.journalPath(plugin.today())) plugin.refreshCapacity();
  if (plugin.views().some((v) => v.path() === f.path) || [...plugin.spiralEmbeds || []].some((embed) => embed.sourcePath === f.path)) {
    plugin.refresh();
  }
}
function observeJournalTiming(plugin, file, content, record) {
  var _a, _b;
  const prev = plugin.states.get(file.path);
  const nowM = OB29.moment();
  const now = normalize(nowM.hours() * 60 + nowM.minutes(), plugin.settings);
  const dayKey = resolveJournalDayKey(plugin, file);
  const isToday = dayKey === plugin.today().format(plugin.settings.format);
  const activePomo = plugin.settings.pomodoro?.active;
  const liveView = isToday && activePomo && activePomo.dayKey === dayKey && activePomo.task?.key && typeof plugin.journalView === "function" ? plugin.journalView(file) : null;
  const liveItems = liveView?.editor ? parseJournal(liveView.editor.getValue(), plugin.settings) : null;
  const res = reconcileObservedTiming({
    content,
    cfg: plugin.settings,
    prev,
    workLog: (_a = plugin.settings).workLog || (_a.workLog = {}),
    doneTimes: (_b = plugin.settings).doneTimes || (_b.doneTimes = {}),
    dayKey,
    isToday,
    record,
    now,
    nowMs: Date.now(),
    auto: isToday ? plugin.autoKeys(dayKey) : /* @__PURE__ */ new Set(),
    activePomo,
    liveItems,
    pomoModalTask: plugin._pomoModalTask
  });
  plugin.states.set(file.path, res.cur);
  if (res.renamedPomo && plugin.settings.pomodoro?.active?.task) {
    plugin.settings.pomodoro.active.task.key = res.renamedPomo[1];
    plugin.settings.pomodoro.active.task.label = res.renamedPomo[1];
  }
  if (res.clearActivePomo && plugin.settings.pomodoro) {
    plugin.settings.pomodoro.active = null;
  }
  if (res.clockKeys.length) plugin.queueClock(file, res.clockKeys, res.clockHints);
  if (res.changed) plugin.saveSoon();
}

// src/plugin/status-main-controller.js
var OB31 = __toESM(require("obsidian"), 1);

// src/ui/modals/goal-modal.js
var OB30 = __toESM(require("obsidian"), 1);
var GoalModal = class extends OB30.Modal {
  constructor(app, label, done) {
    super(app);
    this.label = label;
    this.done = done;
    this.text = "";
  }
  onOpen() {
    const { contentEl } = this;
    this.modalEl.addClass("naut-goal-modal");
    contentEl.createDiv({ cls: "naut-fm-title", text: t("modals.set_a_goal_first") });
    contentEl.createDiv({ cls: "naut-fm-sub", text: t("modals.when_is_the_mainline_task_tpl", { v0: this.label }) });
    const input = contentEl.createEl("textarea", { cls: "naut-goal-input", attr: { rows: "3", placeholder: t("modals.e_g_finish_the_first") } });
    const bar = contentEl.createDiv({ cls: "naut-goal-btns" });
    const later = bar.createEl("button", { text: t("modals.not_yet") });
    const ok = bar.createEl("button", { cls: "mod-cta", text: t("modals.set_it_and_start") });
    const go = () => {
      const goalText = input.value.replace(/\s+/g, " ").trim();
      if (!goalText) {
        input.addClass("naut-bad-input");
        input.focus();
        return;
      }
      this.text = goalText;
      this.close();
    };
    ok.onclick = go;
    later.onclick = () => this.close();
    input.addEventListener("input", () => input.removeClass("naut-bad-input"));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        go();
      }
    });
    window.setTimeout(() => input.focus(), 30);
  }
  onClose() {
    this.contentEl.empty();
    this.done(this.text);
  }
};

// src/plugin/status-main-controller.js
function setupStatusBarItem(plugin) {
  if (typeof plugin.addStatusBarItem !== "function") return;
  const el = plugin.statusEl = plugin.addStatusBarItem();
  el.addClass("naut-status", "mod-clickable");
  el.setAttr("aria-label", t("plugin.click_open_nautilus_spiral_click"));
  el.setAttr("data-tooltip-position", "top");
  el.addEventListener("click", (ev) => plugin.statusClick(ev).catch((e) => console.error("[螺旋日程] 状态栏", e)));
  plugin.registerInterval(window.setInterval(() => plugin.tickStatus(), 1e3));
  plugin.registerInterval(window.setInterval(() => plugin.refreshCapacity(), 60 * 1e3));
  plugin.app.workspace.onLayoutReady(() => {
    plugin.refreshCapacity({ deferWidget: true });
    plugin._widgetBootT = setHostTimeout(() => {
      plugin._widgetBootT = null;
      plugin.widgetTick().catch((e) => console.error("[螺旋日程] 小组件", e));
    }, 1500);
  });
}
function tickStatusBar(plugin) {
  const el = plugin.statusEl, cfg = plugin.settings;
  if (!el) return;
  el.toggle(cfg.statusBar !== false);
  if (cfg.statusBar === false) return;
  const dayKey = plugin.today().format(cfg.format);
  const base = OB31.moment(dayKey, cfg.format).valueOf();
  const over = (ms, min) => min > 0 && ms >= min * 6e4;
  const open = Object.entries((cfg.workLog || {})[dayKey] || {}).map(([k, segs]) => [k, (segs.find((s) => s[1] == null) || [])[0]]).filter(([, a]) => a != null).sort((x, y) => y[1] - x[1]);
  let text, overdue = false, forgotten = false, warning = false;
  plugin._statusKey = open.length ? open[0][0] : null;
  if (open.length) {
    const ms = Date.now() - (base + open[0][1] * 6e4);
    overdue = over(ms, cfg.pomoMinutes ?? 45);
    forgotten = over(ms, cfg.forgottenMinutes ?? 120);
    const name = open[0][0].replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1");
    text = `${forgotten ? t("plugin.check_the_timer") : "▶ "}${elapsedText(ms)} · ${truncText(name, 17)}${open.length > 1 ? t("plugin.tasks_tpl", { v0: open.length }) : ""}`;
  } else {
    text = plugin._capText ? `🌀 ${plugin._capText}` : "🌀";
    warning = Boolean(plugin._capWarn);
  }
  const M = cfg.showMain !== false ? plugin._main : null;
  if (M && M.total) {
    const nx = mainNext(M);
    if (!open.length && nx) {
      text = `🎯 ${M.done}/${M.total} · ${nx.state === "doing" ? t("modals.doing") : t("spiral.next")} ${truncText(nx.label, 17)}`;
      warning = false;
    } else {
      text += ` · 🎯${M.done}/${M.total}`;
    }
  }
  if (plugin._statusText !== text) {
    plugin._statusText = text;
    el.setText(text);
  }
  el.toggleClass("is-overdue", overdue);
  el.toggleClass("is-forgotten", forgotten);
  el.toggleClass("is-warning", warning);
}
async function refreshStatusCapacity(plugin, opts = {}) {
  try {
    plugin.journalDetect();
    await plugin.ensureToday();
  } catch (e) {
    console.error("[螺旋日程] 日记位置", e);
  }
  try {
    await plugin.mainTick();
  } catch (e) {
    console.error("[螺旋日程] 主线", e);
  }
  if (!opts.deferWidget) {
    try {
      await plugin.widgetTick();
    } catch (e) {
      console.error("[螺旋日程] 小组件", e);
    }
  }
  try {
    const cfg = plugin.settings;
    if (cfg.statusBar === false) {
      plugin._capText = "";
      plugin._capWarn = false;
      return;
    }
    const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: true });
    if (!day.file || !day.C) {
      plugin._capText = "";
      plugin._capWarn = false;
      return;
    }
    plugin._capText = capSummary(day.C);
    plugin._capWarn = day.C.tone === "warning";
  } catch (e) {
    console.error("[螺旋日程] 状态栏容量", e);
  }
}
async function handleStatusBarClick(plugin, ev) {
  if (!ev.altKey && !ev.shiftKey) return plugin.activate();
  const file = plugin.todayFile();
  if (!file) {
    new OB31.Notice(t("plugin.no_daily_note_for_today"));
    return;
  }
  let line = 0;
  if (plugin._statusKey) {
    const it = parseJournal(await plugin.app.vault.cachedRead(file), plugin.settings).find((i) => i.kind === "task" && i.state === "open" && workKey(i.label) === plugin._statusKey);
    if (it) line = it.line;
  } else {
    const nx = plugin._main && mainNext(plugin._main);
    if (nx) line = nx.line;
  }
  if (ev.shiftKey) await plugin.app.workspace.getLeaf("split").openFile(file, { eState: { line } });
  else await plugin.openLine(file, line);
}
async function tickMainline(plugin) {
  const cfg = plugin.settings;
  if (cfg.showMain === false) {
    plugin._main = null;
    return;
  }
  const key = plugin.today().format(cfg.format);
  const log = cfg.mainLog || (cfg.mainLog = {});
  if (cfg.mainClosed !== key) {
    cfg.mainClosed = key;
    try {
      await plugin.mainRecord(plugin.today().subtract(1, "day"));
    } catch (e) {
      console.error("[螺旋日程] 主线结算", e);
    }
    plugin.pruneLogs();
    plugin.saveSoon();
  }
  const file = plugin.todayFile();
  const content = file ? await plugin.readLiveContent(file) : "";
  const M = plugin._main = file ? mainOf(content) : null;
  if (!M) return;
  plugin.goalCheck(file, content, M);
  const was = log[key];
  if (M.total && (!was || was.done !== M.done || was.total !== M.total)) {
    log[key] = { done: M.done, total: M.total };
    plugin.saveSoon();
  } else if (!M.total && was) {
    delete log[key];
    plugin.saveSoon();
  }
  plugin.mainNudge(file, M, key);
}
async function recordMainlineForDay(plugin, day) {
  var _a;
  const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(day));
  if (!isVaultFile(f)) return;
  const dayKey = day.format(plugin.settings.format);
  const M = mainOf(await plugin.app.vault.read(f));
  const log = (_a = plugin.settings).mainLog || (_a.mainLog = {});
  if (!M.total) {
    delete log[dayKey];
    return;
  }
  log[dayKey] = { done: M.done, total: M.total };
  await plugin.app.fileManager.processFrontMatter(f, (fm) => {
    fm.mainline = `${M.done}/${M.total}`;
    fm["mainline-rate"] = Math.round(M.done / M.total * 100);
  });
}
function nudgeMainline(plugin, file, M, key) {
  const cfg = plugin.settings;
  const times = String(cfg.mainNudge || "").split(/[,，、\s]+/).map((x) => parseHourClock(x)).filter((h) => h != null).map((h) => normalize(Math.round(h * 60), cfg));
  if (!times.length) return;
  const m = OB31.moment(), now = normalize(m.hours() * 60 + m.minutes(), cfg);
  const nudged = cfg.mainNudged || (cfg.mainNudged = {});
  for (const k of Object.keys(nudged)) if (k !== key) delete nudged[k];
  const sent = nudged[key] || (nudged[key] = []);
  for (const tm of times) {
    if (sent.includes(tm) || now < tm) continue;
    sent.push(tm);
    plugin.saveSoon();
    if (now - tm > 30) continue;
    const nx = mainNext(M);
    if (!M.blocks.length) plugin.say(t("plugin.no_mainline_today_yet"), t("plugin.mark_the_one_to_three"), file, 0);
    else if (nx && nx.state !== "doing") {
      plugin.say(
        t("plugin.mainline_to_go_tpl", { v0: M.total - M.done }),
        t("plugin.next_tpl", { v0: mainPips(M), v1: nx.label }),
        file,
        nx.line
      );
    }
  }
}
function checkMainlineGoals(plugin, file, content, M = mainOf(content)) {
  if (plugin.settings.showMain === false || plugin.settings.requireMainGoal === false || !M.tasks.length) return;
  const lines = splitLines(content), items = parseJournal(content, plugin.settings), A = new Set(M.tasks.map((x) => x.line));
  const ai = plugin.aiWork(lines, items, plugin.autoKeys(resolveJournalDayKey(plugin, file)));
  const activePomoKey = plugin.settings.pomodoro?.active?.task?.key || "";
  for (const tk of items) {
    if (isOwnDoingTask(tk) && A.has(tk.line) && !ai(tk) && !(activePomoKey && workKey(tk.label) === activePomoKey) && !goalUnder(lines, tk.line)) {
      plugin.askGoal(file, tk.label, tk.line);
    }
  }
}
function promptMainlineGoal(plugin, file, label, line = null) {
  const asking = plugin._goalAsking || (plugin._goalAsking = /* @__PURE__ */ new Set()), key = workKey(label);
  if (asking.has(key)) return;
  asking.add(key);
  new GoalModal(plugin.app, label, async (goal) => {
    try {
      if (!goal) {
        await plugin.editTasks(file.path, [key], toTodo, { filter: (i) => i.doing && i.inheritedFrom == null, hint: line });
        new OB31.Notice(t("plugin.mainline_task_has_no_goal_tpl", { v0: label.slice(0, 24) }));
        return;
      }
      await plugin.journalQueue.enqueue(file, async () => {
        for (let tries = 0; tries < 3; tries++) {
          const base = await plugin.readJournal(file), lines = splitLines(base), eol = base.includes("\r\n") ? "\r\n" : "\n";
          const matches = parseJournal(base, plugin.settings).filter((i) => i.kind === "task" && workKey(i.label) === key);
          const tk = (line != null ? matches.find((i) => i.line === line && i.state === "open") : null) || matches.find((i) => i.state === "open" && i.doing && !goalUnder(lines, i.line)) || matches.find((i) => i.state === "open" && !goalUnder(lines, i.line)) || matches[0];
          if (!tk || !insertGoalLine(lines, tk.line, goal)) return;
          if (await plugin._writeJournalUnlocked(file, base, lines.join(eol))) {
            plugin.sound("tick");
            return;
          }
        }
      }, { tag: "ask-goal" });
    } finally {
      asking.delete(key);
    }
  }).open();
}
function getMainlineHistory(plugin, date) {
  const cfg = plugin.settings, log = cfg.mainLog || {}, out = [];
  for (let i = 6; i >= 0; i--) {
    const d = date.clone().subtract(i, "days"), x = log[d.format(cfg.format)];
    if (x) out.push({ d, ...x });
  }
  return out;
}

// src/plugin/lifecycle-tools.js
var OB32 = __toESM(require("obsidian"), 1);
function accessPluginSecret(plugin, id, value) {
  var _a;
  const key = `nautilus-spiral-${id}`;
  const store = plugin.app?.secretStorage;
  if (store && typeof store.getSecret === "function") {
    if (value === void 0) return store.getSecret(key) || "";
    if (value) store.setSecret(key, value);
    else if (typeof store.deleteSecret === "function") store.deleteSecret(key);
    else store.setSecret(key, "");
    return value;
  }
  if (id === "discord-webhook") return "";
  const bag = (_a = plugin.settings).secrets || (_a.secrets = {});
  if (value === void 0) return bag[key] || "";
  if (value) bag[key] = value;
  else delete bag[key];
  plugin.saveSoon();
  return value;
}
function shouldAutoOpenGuide(plugin) {
  if (plugin.app?.isDesktopHost) return false;
  return shouldAutoOpenWelcomeGuide(plugin.manifest?.version || WELCOME_GUIDE_FLOOR, plugin.settings?.welcomeGuideVersion);
}
async function openWelcomeGuideNote(plugin, { refresh = false } = {}) {
  if (plugin._unloaded || !plugin.app?.vault?.getAbstractFileByPath) return null;
  if (plugin._openingGuide) return plugin._openingGuide;
  plugin._openingGuide = (async () => {
    const targetPath = WELCOME_GUIDE_PATH;
    const dir = targetPath.includes("/") ? targetPath.slice(0, targetPath.lastIndexOf("/")) : "";
    if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) {
      try {
        await plugin.app.vault.createFolder(dir);
      } catch {
      }
    }
    const currentVersion = plugin.manifest?.version || WELCOME_GUIDE_FLOOR;
    const prevVersion = plugin.settings?.welcomeGuideVersion || "";
    const content = buildWelcomeGuideMarkdown({ zh: isZh(), version: currentVersion });
    let file = plugin.app.vault.getAbstractFileByPath(targetPath);
    if (!isVaultFile(file)) {
      file = await plugin.app.vault.create(targetPath, content);
    } else if ((refresh || prevVersion !== currentVersion) && typeof plugin.app.vault.read === "function" && typeof plugin.app.vault.modify === "function") {
      const existing = await plugin.app.vault.read(file).catch(() => "");
      const fm = /^\s*---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(existing);
      if (fm && /^nautilus-spiral-guide\s*:/m.test(fm[1])) {
        await plugin.app.vault.modify(file, content);
      }
    }
    if (plugin.settings && plugin.settings.welcomeGuideVersion !== currentVersion) {
      plugin.settings.welcomeGuideVersion = currentVersion;
      if (typeof plugin.saveData === "function") await plugin.saveData(plugin.settings);
    }
    let opened = null;
    plugin.app.workspace?.iterateAllLeaves?.((leaf) => {
      if (!opened && leaf?.view?.file?.path === targetPath) opened = leaf;
    });
    if (opened) {
      if (typeof opened.getViewState === "function" && typeof opened.setViewState === "function") {
        const vs = opened.getViewState();
        await opened.setViewState({ ...vs, state: { ...vs?.state || {}, mode: "source", source: false } });
      }
      plugin.app.workspace?.revealLeaf?.(opened);
      plugin.app.workspace?.setActiveLeaf?.(opened, { focus: true });
    } else {
      const leaf = plugin.app.workspace?.getLeaf?.("tab") || plugin.app.workspace?.getLeaf?.(false);
      if (leaf?.openFile) {
        await leaf.openFile(file, { active: true, state: { mode: "source", source: false } });
      }
      if (leaf) plugin.app.workspace?.setActiveLeaf?.(leaf, { focus: true });
    }
    return targetPath;
  })();
  try {
    return await plugin._openingGuide;
  } finally {
    plugin._openingGuide = null;
  }
}
async function checkPluginUpdates(plugin, { manual = false } = {}) {
  if (plugin._unloaded || hostManagesPluginUpdates(plugin.app)) return null;
  if (!manual && !shouldAutoCheckUpdate(plugin.settings)) return null;
  if (plugin._updateCheckPromise) return plugin._updateCheckPromise;
  const run2 = (async () => {
    const fetchJson = async (url) => {
      if (typeof OB32.requestUrl === "function") {
        const res2 = await OB32.requestUrl({
          url,
          headers: { Accept: "application/vnd.github+json", "User-Agent": "nautilus-spiral" }
        });
        return res2.json ?? JSON.parse(res2.text || "{}");
      }
      const res = await fetch(url, { headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    };
    try {
      const info = await checkLatestRelease({
        currentVersion: plugin.manifest?.version || "0.0.0",
        fetchJson
      });
      if (plugin._unloaded) return null;
      plugin._latestReleaseInfo = info;
      plugin.settings.updateCheckLastAt = Date.now();
      plugin.saveData(plugin.settings).catch(() => {
      });
      if (shouldPromptUpdate(info.latestVersion, info.currentVersion, plugin.settings, { manual })) {
        plugin.promptUpdate(info);
      } else if (manual) {
        new OB32.Notice(t("plugin.already_latest_version_tpl", { v0: info.currentVersion || plugin.manifest?.version || "" }), 4e3);
      }
      return info;
    } catch (e) {
      if (manual && !plugin._unloaded) {
        new OB32.Notice(t("plugin.update_check_failed_tpl", { v0: String(e?.message || e) }), 6e3);
      }
      return null;
    }
  })();
  plugin._updateCheckPromise = run2;
  try {
    return await run2;
  } finally {
    if (plugin._updateCheckPromise === run2) plugin._updateCheckPromise = null;
  }
}
function showUpdatePrompt(plugin, info) {
  if (typeof document === "undefined") return;
  const frag = document.createDocumentFragment();
  const wrap = document.createElement("div");
  wrap.className = "naut-update-notice";
  const msg = document.createElement("div");
  msg.textContent = t("plugin.new_version_available_tpl", {
    v0: info.latestVersion,
    v1: info.currentVersion
  });
  wrap.appendChild(msg);
  const bar = document.createElement("div");
  bar.className = "naut-update-notice-actions";
  let noticeEl = null;
  const mkBtn = (label, primary, onClick) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = label;
    if (primary) btn.className = "mod-cta";
    btn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
      noticeEl?.hide?.();
    };
    bar.appendChild(btn);
  };
  mkBtn(t("plugin.go_update"), true, () => plugin.host.openExternalUrl(info.url));
  if (!plugin.app?.isDesktopHost && typeof plugin.app?.setting?.open === "function" && typeof plugin.app?.setting?.openTabById === "function") {
    mkBtn(t("plugin.community_plugins"), false, () => {
      plugin.app.setting.open();
      plugin.app.setting.openTabById("community-plugins");
    });
  }
  mkBtn(t("plugin.skip_this_version"), false, () => {
    plugin.settings.updateSkippedVersion = info.latestVersion;
    plugin.saveData(plugin.settings).catch(() => {
    });
  });
  wrap.appendChild(bar);
  frag.appendChild(wrap);
  noticeEl = new OB32.Notice(frag, 2e4);
}
function buildPluginDebugInfo(plugin) {
  return buildSanitizedDebugInfo({
    version: plugin.manifest?.version || "",
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    platform: plugin.host.platform(),
    locale: getLocale(),
    obsidianVersion: OB32.apiVersion || "",
    hasAgentDeck: Boolean(plugin.agentDeck?.()),
    capabilities: plugin.host.capabilities,
    config: plugin.store.config,
    stats: {
      pastDayCacheSize: plugin.pastDayCache?.size || 0,
      openViews: plugin.views?.().length || 0,
      hasActivePomodoro: Boolean(plugin.settings?.pomodoro?.active)
    }
  });
}
async function copyPluginDebugInfo(plugin) {
  const info = typeof plugin.getDebugInfo === "function" ? plugin.getDebugInfo() : buildPluginDebugInfo(plugin);
  const text = JSON.stringify(info, null, 2);
  const ok = await plugin.host.writeClipboard(text);
  new OB32.Notice(t(ok ? "settings.debug_info_copied" : "settings.debug_info_copy_failed"));
  return ok;
}
function pruneStoredLogs(plugin) {
  const cfg = plugin.settings;
  for (const [store, days] of [
    [cfg.doneTimes, 45],
    [cfg.workLog || (cfg.workLog = {}), 45],
    [cfg.pomodoroHistory || (cfg.pomodoroHistory = {}), 45],
    [cfg.pomodoroInterrupted || (cfg.pomodoroInterrupted = {}), 45],
    [cfg.pinnedTasks || (cfg.pinnedTasks = {}), 45],
    [cfg.mainLog || (cfg.mainLog = {}), 90]
  ]) {
    const cutoff = OB32.moment().subtract(days, "days");
    for (const k of Object.keys(store)) {
      const d = OB32.moment(k, cfg.format, true);
      if (!d.isValid() || d.isBefore(cutoff) || !store[k] || !Object.keys(store[k]).length) delete store[k];
    }
  }
  const reasonCutoff = OB32.moment().subtract(180, "days");
  for (const rk of Object.keys(cfg.reviewReasons || (cfg.reviewReasons = {}))) {
    const dayPart = rk.split("|")[0] || "";
    const d = OB32.moment(dayPart, [cfg.format, "YYYY-MM-DD", "YYYY_MM_DD"], true);
    if (d.isValid() && d.isBefore(reasonCutoff, "day")) delete cfg.reviewReasons[rk];
  }
}

// src/plugin/notifier.js
var OB33 = __toESM(require("obsidian"), 1);
async function buildCapacityText(plugin) {
  const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: true });
  if (!day.file || !day.C) return t("modals.no_daily_note_for_today_tpl", { v0: day.dayKey });
  const { dayKey, items, plan, C, M } = day;
  const lines = [
    `${C.tone === "warning" ? "⚠️ " : ""}${capSummary(C)}`,
    t("plugin.schedulable_events_tpl", {
      v0: dur(C.available),
      v1: dur(C.totalAvailable),
      v2: dur(C.fixed),
      v3: dur(C.totalFixed)
    })
  ];
  const next = plan.queue.filter((tk) => tk.segments.length > tk.workedN).sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]).slice(0, 5);
  if (next.length) {
    lines.push(
      "",
      t("plugin.up_next"),
      ...next.map((tk) => t("plugin.msg_tpl", {
        v0: tk.doing ? t("spiral.doing") : clock(tk.segments[tk.workedN][0]),
        v1: tk.label,
        v2: tk.remaining < tk.dur - 1 ? t("spiral.left_tpl", { v0: dur(tk.remaining) }) : dur(tk.dur)
      }))
    );
  }
  const over = plan.queue.filter((tk) => tk.overflow);
  if (over.length) lines.push("", t("plugin.won_t_fit"), ...over.map((tk) => `· ${tk.label}`));
  if (plan.suspended.length) lines.push("", t("plugin.on_hold") + plan.suspended.map((tk) => tk.label).join(t("modals.list_sep")));
  const tail = await buildDayTail(plugin, dayKey, items, M);
  if (tail.length) lines.push("", ...tail);
  return lines.join("\n");
}
async function buildTelegramReport(plugin, title = t("ai.nautilus_spiral")) {
  const date = plugin.today();
  const H = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const nowM = OB33.moment();
  const weekdayNames = "日一二三四五六";
  const head = t("plugin.b_b_tpl", {
    v0: H(title),
    v1: date.format(t("plugin.tg_date_fmt")),
    v2: weekdayNames[date.day()],
    v3: nowM.format("HH:mm")
  });
  const day = await evaluateJournalDay(plugin, { date, live: true, includeMirrors: true, includeCapacity: true });
  if (!day.file || !day.C) return t("plugin.no_daily_note_for_today_tpl", { v0: head });
  const { dayKey, now, S, E, items, plan, C, M } = day;
  const bar = (p, n = 10) => {
    const k = Math.round(Math.max(0, Math.min(1, p)) * n);
    return "▓".repeat(k) + "░".repeat(n - k);
  };
  const pct = (p) => `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`;
  const clockIcon = (tm) => {
    const norm = (tm % 1440 + 1440) % 1440;
    const h = Math.floor(norm / 60) % 12 || 12;
    return String.fromCodePoint((norm % 60 >= 30 ? 128348 : 128336) + h - 1);
  };
  const L = (tk, n = 36) => {
    let s = tk.label.replace(/\s*←\s*\[*(\d{4})_(\d{2})_(\d{2})\]*/, " ↩ $2-$3").replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
    if ([...s].length > n) s = [...s].slice(0, n).join("") + "…";
    return (tk.prio ? "‼️ " : "") + H(s);
  };
  const spent = resolveTaskSpentMinutes;
  const lines = [head, "━━━━━━━━━━━━━━━"];
  const goneFrac = (now - S) / (E - S);
  lines.push(t("plugin.of_today_gone_tpl", {
    v0: clock(S),
    v1: E >= 1440 ? t("modals.next_day_space") : "",
    v2: clock(E),
    v3: bar(goneFrac),
    v4: pct(goneFrac)
  }));
  lines.push(
    t("plugin.schedulable_b_b_planned_b_tpl", { v0: dur(C.available), v1: dur(C.demand) }) + t("plugin.b_b_free_tpl", {
      v0: C.status.key === "overload" ? "🔴" : C.status.key === "fragmented" ? "🟠" : "🟢",
      v1: C.status.label,
      v2: dur(C.status.value),
      v3: C.left
    })
  );
  const done = items.filter(isCountedDoneTask);
  const openTasksList = items.filter((i) => isScheduledTask(i) && i.state === "open");
  const openN = openTasksList.length;
  const doneFrac = done.length / (done.length + openN || 1);
  lines.push(t("plugin.done_b_b_open_b_tpl", {
    v0: done.length,
    v1: openN,
    v2: bar(doneFrac),
    v3: pct(doneFrac)
  }));
  const doing = plan.queue.filter((tk) => tk.doing);
  if (doing.length) {
    lines.push("", t("plugin.b_doing_b"));
    for (const tk of doing) {
      const p = tk.progress != null ? tk.progress : spent(tk) / (spent(tk) + tk.remaining || 1);
      lines.push(
        `⭐ <b>${L(tk)}</b>`,
        t("plugin.left_tpl", {
          v0: bar(p, 8),
          v1: spent(tk) >= 1 ? t("plugin.tg_done_part_tpl", { v0: dur(spent(tk)) }) : "",
          v2: dur(tk.remaining)
        })
      );
    }
  }
  const paused = openTasksList.filter((tk) => tk.paused);
  if (paused.length) {
    lines.push(t("plugin.paused_tpl", { v0: paused.map((tk) => L(tk, 16)).join(t("modals.list_sep")) }));
  }
  const next = plan.queue.filter((tk) => !tk.doing && tk.segments.length > tk.workedN).sort((a, c) => a.segments[a.workedN][0] - c.segments[c.workedN][0]).slice(0, 5);
  if (next.length) {
    lines.push("", t("plugin.b_up_next_b"));
    for (const tk of next) {
      const at = tk.segments[tk.workedN][0];
      const rightDur = tk.remaining < tk.dur - 1 ? t("spiral.left_tpl", { v0: dur(tk.remaining) }) : dur(tk.dur);
      lines.push(`${clockIcon(at)} <code>${clock(at)}</code> ${L(tk)} · ${rightDur}`);
    }
  }
  const events = items.filter((i) => i.kind === "event" && i.state !== "done" && !i.pinned && i.end > now).sort((a, c) => a.start - c.start).slice(0, 4);
  if (events.length) {
    lines.push("", t("plugin.b_fixed_events_b"));
    for (const ev of events) lines.push(`${ev.start <= now ? "🔴" : "🔔"} <code>${clockRange(ev.start, ev.end)}</code> ${L(ev)}`);
  }
  const over = plan.queue.filter((tk) => tk.overflow);
  if (over.length) {
    lines.push("", t("plugin.b_won_t_fit_b_tpl", { v0: over.length }));
    lines.push(...over.slice(0, 5).map((tk) => `▫️ ${L(tk)}`));
    if (over.length > 5) lines.push(t("plugin.and_more_tpl", { v0: over.length - 5 }));
  }
  if (plan.suspended.length) {
    lines.push("", t("plugin.parked_tpl", {
      v0: plan.suspended.length,
      v1: plan.suspended.slice(0, 4).map((tk) => L(tk, 14)).join(t("modals.list_sep")),
      v2: plan.suspended.length > 4 ? "…" : ""
    }));
  }
  const recent = done.filter((tk) => tk.stamp != null).sort((a, c) => c.stamp - a.stamp).slice(0, 3);
  if (recent.length) {
    lines.push("", t("plugin.just_finished_tpl", { v0: recent.map((tk) => L(tk, 16)).join(t("modals.list_sep")) }));
  }
  const tail = (await buildDayTail(plugin, dayKey, items, M)).slice(1);
  if (tail.length) lines.push("", ...tail.map(H));
  lines.push("", t("plugin.i_send_now_anytime_to"));
  return lines.join("\n");
}
async function renderSpiralPng(plugin, offset = 0, px = 1080) {
  if (typeof document === "undefined" || !document.body) return null;
  const hostEl = document.body.createDiv({ cls: "naut-snap" });
  hostEl.setAttr("style", "position:fixed;left:-10000px;top:0;width:420px;pointer-events:none;");
  hostEl.createDiv();
  hostEl.createDiv({ cls: "naut-root" });
  try {
    const v = Object.create(SpiralView.prototype);
    Object.assign(v, { app: plugin.app, plugin, offset, containerEl: hostEl });
    await v.render();
    const svg = hostEl.querySelector("svg.naut-svg");
    if (!svg) return null;
    const props = ["fill", "stroke", "stroke-width", "stroke-opacity", "stroke-linecap", "stroke-dasharray", "opacity", "font-size", "font-weight", "font-family", "text-anchor", "dominant-baseline"];
    for (const el of [svg, ...svg.querySelectorAll("*")]) {
      if (el.tagName === "title") continue;
      const cs = getComputedStyle(el);
      el.setAttribute("style", props.map((k) => `${k}:${cs.getPropertyValue(k)}`).join(";"));
    }
    svg.querySelectorAll("title").forEach((el) => el.remove());
    const bg = getComputedStyle(hostEl.children[1]).getPropertyValue("--background-primary").trim() || "#fff";
    svg.setAttribute("width", px);
    svg.setAttribute("height", px);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const img = new Image();
    await new Promise((ok, bad) => {
      img.onload = ok;
      img.onerror = () => bad(new Error(t("plugin.could_not_draw_the_spiral")));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    });
    const pad2 = Math.round(px * 0.04);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = px + pad2 * 2;
    const g = canvas.getContext("2d");
    g.fillStyle = bg;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(img, pad2, pad2, px, px);
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    hostEl.remove();
  }
}
async function sendTelegramWithSpiral(plugin, token, chatId, text, { html = true } = {}) {
  const api = (m) => `https://api.telegram.org/bot${token}/${m}`;
  const plain = html ? text.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : text;
  const fits = [...plain].length <= 1e3;
  let sentPhoto = false;
  try {
    const png = await plugin.spiralPng(0);
    if (png) {
      const boundary = "----naut" + Date.now().toString(16);
      const enc = new TextEncoder();
      const field = (k, v) => enc.encode(`--${boundary}\r
Content-Disposition: form-data; name="${k}"\r
\r
${v}\r
`);
      const parts = [field("chat_id", chatId)];
      if (fits && text) {
        parts.push(field("caption", text));
        if (html) parts.push(field("parse_mode", "HTML"));
      }
      parts.push(
        enc.encode(`--${boundary}\r
Content-Disposition: form-data; name="photo"; filename="spiral.png"\r
Content-Type: image/png\r
\r
`),
        png,
        enc.encode(`\r
--${boundary}--\r
`)
      );
      const body = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let o = 0;
      for (const p of parts) {
        body.set(p, o);
        o += p.length;
      }
      await OB33.requestUrl({
        url: api("sendPhoto"),
        method: "POST",
        contentType: `multipart/form-data; boundary=${boundary}`,
        body: body.buffer
      });
      sentPhoto = true;
      if (fits) return true;
    }
  } catch (e) {
    console.error("[nautilus-spiral] 螺旋图发不出去，只发文字", e);
  }
  if (!text) return sentPhoto;
  await OB33.requestUrl({
    url: api("sendMessage"),
    method: "POST",
    contentType: "application/json",
    body: JSON.stringify({ chat_id: chatId, text, ...html ? { parse_mode: "HTML" } : {} })
  });
  return true;
}
async function buildDayTail(plugin, dayKey, items, precomputedMain = null) {
  const out = [];
  const done = items.filter(isCountedDoneTask).length;
  const open = items.filter((i) => isScheduledTask(i) && i.state === "open").length;
  out.push(t("plugin.done_unfinished_tpl", { v0: done, v1: open }));
  let M = precomputedMain;
  if (!M && plugin.settings.showMain !== false) {
    const mf = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(OB33.moment(dayKey, plugin.settings.format)));
    if (isVaultFile(mf)) M = mainOf(await plugin.app.vault.cachedRead(mf));
  }
  if (M && M.total) {
    const left = M.tasks.filter((tk) => tk.state !== "done");
    const suffix = left.length ? t("plugin.tg_unfinished_part_tpl", { v0: left.map((tk) => tk.label).join(t("modals.list_sep")) }) : t("plugin.tg_all_done_part");
    out.push(t("plugin.mainline_tpl", {
      v0: M.done,
      v1: M.total,
      v2: Math.round(M.done / M.total * 100),
      v3: suffix
    }));
  }
  if (plugin.settings.showDayReview !== false) {
    const isToday = dayKey === plugin.today().format(plugin.settings.format);
    if (items.some((i) => i.kind === "task" && i.worked === void 0)) {
      const m = OB33.moment();
      applyWork(items, plugin.settings, dayKey, normalize(m.hours() * 60 + m.minutes(), plugin.settings), isToday ? 0 : -1, resolveDayBounds(plugin.settings, dayKey).bounds);
    }
    const s = dayReview(items, plugin.settings, { live: isToday, auto: plugin.autoKeys(dayKey) }).summary;
    if (s.comparedCount) {
      out.push(t("plugin.compared_estimated_actual_off_by_tpl", {
        v0: s.comparedCount,
        v1: dur(s.plannedMinutes),
        v2: dur(s.actualMinutes),
        v3: signed(s.varianceMinutes)
      }));
    }
  }
  const ai = plugin.settings.showAi !== false && aiPick((await plugin.aiUsage()).days[dayKey], plugin.settings);
  if (ai) {
    out.push(t("plugin.agents_agent_hours_output_tok_tpl", {
      v0: dur(ai.wall),
      v1: dur(ai.agent),
      v2: fmtTok(ai.out)
    }));
  }
  const games = Boolean(plugin.settings.trackGames) && (await plugin.gameLog()).days[dayKey];
  if (games && games.length) out.push(t("plugin.game_tpl", { v0: dur(unionMin(games)) }));
  return out;
}
async function markDayBoundary(plugin, kind, ms = Date.now()) {
  const cfg = plugin.settings;
  const d = new Date(ms);
  if (kind === "wake") {
    const dayKey2 = fmtDate(d, cfg.format);
    const wakeMin = Math.max(0, Math.round((d.getHours() * 60 + d.getMinutes()) / 5) * 5);
    await plugin.setBounds(dayKey2, "start", wakeMin);
    const pe = resolveDayBounds(cfg, fmtDate(new Date(ms - 864e5), cfg.format)).bounds.end;
    const slept = pe != null ? d.getHours() * 60 + d.getMinutes() + 1440 - pe : null;
    const sleepLine = slept != null && slept >= 60 && slept <= 20 * 60 ? t("plugin.slept_up_of_sleep_tpl", {
      v0: clock(pe),
      v1: clock(d.getHours() * 60 + d.getMinutes()),
      v2: dur(slept),
      v3: slept < 6 * 60 ? t("plugin.sleep_short") : slept >= 8 * 60 ? t("plugin.sleep_good") : ""
    }) : "";
    return t("plugin.started_at_tpl", { v0: clock(wakeMin), v1: sleepLine }) + await buildCapacityText(plugin);
  }
  const { key: dayKey, t: raw } = aiDay(ms, cfg);
  const work = (cfg.workLog || {})[dayKey] || {};
  for (const segs of Object.values(work)) for (const seg of segs) if (seg[1] == null) seg[1] = Math.max(seg[0], Math.round(raw));
  const startBound = resolveDayBounds(cfg, dayKey).start;
  const endMin = Math.min(36 * 60, Math.max(startBound + 30, Math.round(raw / 5) * 5));
  await plugin.setBounds(dayKey, "end", endMin);
  const file = plugin.app.vault.getAbstractFileByPath(joinFolder(cfg.folder, `${dayKey}.md`));
  const items = isVaultFile(file) ? parseJournal(await plugin.app.vault.read(file), cfg) : [];
  const { start: resolvedStart } = resolveDayBounds(cfg, dayKey);
  return [
    t("plugin.done_for_the_day_at_tpl", { v0: clockDay(endMin), v1: clockDay(resolvedStart), v2: clockDay(endMin) }),
    ...await buildDayTail(plugin, dayKey, items)
  ].join("\n");
}
async function sendDiscordNotification(plugin, text) {
  const webhook = String(plugin.secret("discord-webhook") || "").trim();
  if (isValidDiscordWebhook(webhook)) {
    try {
      const r = await OB33.requestUrl({
        url: webhook,
        method: "POST",
        contentType: "application/json",
        body: JSON.stringify({ username: t("ai.nautilus_spiral"), content: String(text || "").slice(0, 1950) }),
        throw: false
      });
      if (r.status >= 200 && r.status < 300) return true;
      console.error("[螺旋日程] Discord Webhook 发送失败", r.status);
      return false;
    } catch (e) {
      console.error("[螺旋日程] Discord Webhook 发送失败", e);
      return false;
    }
  }
  const localFallback = getHooks().discordFallbackSender;
  if (localFallback) return localFallback(plugin, text);
  return false;
}
function queueNotification(plugin, title, body, file, line, actions = {}) {
  (plugin._nq || (plugin._nq = [])).push({ title, body, file, line, actions });
  clearHostTimeout(plugin._nqTimer);
  plugin._nqTimer = setHostTimeout(() => plugin.flushNotify(), 4e3);
}
function flushNotifications(plugin) {
  const q = plugin._nq || [];
  plugin._nq = [];
  const groups = /* @__PURE__ */ new Map();
  for (const x of q) (groups.get(x.title) || groups.set(x.title, []).get(x.title)).push(x);
  for (const [title, list] of groups) {
    const body = [...new Set(list.map((x) => x.body))].join("\n");
    const actions = Object.assign({}, ...list.map((x) => x.actions));
    const keys = Object.keys(actions);
    const { file, line } = list[0];
    const sendPromise = keys.length ? Promise.resolve(false) : sendDiscordNotification(plugin, `**${title}**
${body}`);
    sendPromise.then(async (sent) => {
      if (sent && !keys.length) return;
      const askHook = getHooks().interactiveNotifyPrompter;
      if (keys.length && askHook) {
        const r = await askHook(plugin, title, body, keys, 600);
        if (r && actions[r]) return actions[r]();
        if (r === "__click__" && file) {
          if (plugin.app?.isDesktopHost) window?.focus?.();
          else plugin.host.activateObsidianApp();
          plugin.openLine(file, line ?? 0);
          return;
        }
        if (r != null) return;
      }
      showLocalNotification(plugin, title, body, file, line, actions);
    });
  }
}
function playNotificationSound(plugin) {
  return Boolean(plugin.host.playSystemSound(plugin.settings.notifySound ?? "Pop"));
}
function showLocalNotification(plugin, title, body, file, line, actions = {}) {
  const playedSound = playNotificationSound(plugin);
  const wantSilent = playedSound || !String(plugin.settings.notifySound ?? "Pop").trim();
  let notified = false;
  try {
    const n = new Notification(title, { body: body.replace(/\*\*/g, ""), silent: wantSilent });
    if (file) n.onclick = () => {
      window.focus();
      plugin.openLine(file, line ?? 0);
    };
    notified = true;
  } catch {
  }
  const actionKeys = Object.keys(actions || {});
  if (actionKeys.length && typeof document !== "undefined" && typeof document.createDocumentFragment === "function") {
    const frag = document.createDocumentFragment();
    const wrap = frag.appendChild(document.createElement("div"));
    wrap.className = "naut-notice-actions";
    const head = wrap.appendChild(document.createElement("div"));
    head.style.fontWeight = "600";
    head.textContent = title;
    if (body) {
      const desc = wrap.appendChild(document.createElement("div"));
      desc.textContent = body.replace(/\*\*/g, "");
    }
    const row = wrap.appendChild(document.createElement("div"));
    row.style.marginTop = "6px";
    row.style.display = "flex";
    row.style.gap = "6px";
    const notice = new OB33.Notice(frag, 15e3);
    for (const k of actionKeys) {
      const btn = row.appendChild(document.createElement("button"));
      btn.textContent = k;
      btn.onclick = async () => {
        try {
          await actions[k]();
        } finally {
          notice.hide?.();
        }
      };
    }
    return;
  }
  if (!notified) new OB33.Notice(`${title}
${body}`, 8e3);
}
function sayNotification(plugin, title, body, file, line) {
  sendDiscordNotification(plugin, `**${title}**
${body}`).then((sent) => {
    if (!sent) showLocalNotification(plugin, title, body, file, line);
  });
}

// src/plugin/ai-cache.js
var OB34 = __toESM(require("obsidian"), 1);
function aiCalendarSig(cfg) {
  return `${journalDayCutoff(cfg)}|${cfg.format}`;
}
function aiBytesSignature(ai) {
  let n = ai.files.size;
  for (const fc of ai.files.values()) n += fc.offset || fc.size || 0;
  return n;
}
function copyAiCacheFields(src, dst) {
  for (const k of ["sub", "cwd", "app", "model", "createdAt", "tot", "cur", "_inChars"]) {
    if (src[k]) dst[k] = src[k];
  }
  return dst;
}
async function loadAiFileCache(plugin, ai) {
  if (ai._cacheLoaded) return false;
  ai._cacheLoaded = true;
  try {
    const file = plugin.aiCachePath();
    if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return false;
    const data = await plugin.host.readGzipJson(file);
    if (!data || data.v !== 1 || data.calendar !== aiCalendarSig(ai.cfg) || !Array.isArray(data.files)) return false;
    ai._lastScan = Number(data.lastScan) || 0;
    for (const f of data.files) {
      if (!f || !f.path) continue;
      ai.files.set(f.path, copyAiCacheFields(f, {
        size: f.size || 0,
        offset: f.offset || 0,
        agent: f.agent,
        sid: f.sid,
        id: f.id,
        days: new Map((f.days || []).map(([k, d]) => [k, { prompts: d.prompts || 0, sess: new Map(d.sess || []) }])),
        msgs: new Map(f.msgs || []),
        titles: new Map(f.titles || [])
      }));
    }
    for (const [sid, v] of data.live || []) if (v) ai.live.set(sid, v);
    for (const [sid, entries] of data.subs || []) {
      ai.subs.set(sid, new Map((entries || []).map(([id, r]) => [id, { ...r, tok: new Map(r.tok || []) }])));
    }
    return true;
  } catch {
    return false;
  }
}
function buildAiCachePayload(ai) {
  const cut = OB34.moment().subtract(AI_FRESH_DAYS + 7, "days").format("YYYY_MM_DD");
  const files = [];
  for (const [p, fc] of ai.files) {
    const days = [...fc.days].filter(([k]) => k >= cut).map(([k, d]) => [k, { prompts: d.prompts || 0, sess: [...d.sess] }]);
    const msgs = [...fc.msgs].filter(([, m]) => !m || !m.key || m.key >= cut);
    if (!days.length && !msgs.length && !fc.titles.size && !fc.offset && !fc.size) continue;
    files.push(copyAiCacheFields(fc, {
      path: p,
      size: fc.size || 0,
      offset: fc.offset || 0,
      agent: fc.agent,
      sid: fc.sid,
      id: fc.id,
      days,
      msgs,
      titles: [...fc.titles]
    }));
  }
  const liveCutoff = Date.now() - 2 * 864e5;
  const live = [...ai.live].filter(([, v]) => v && (v.at || 0) >= liveCutoff);
  const subs = [...ai.subs].map(([sid, m]) => [sid, [...m].map(([id, r]) => [id, { ...r, tok: [...r.tok || []] }])]);
  return JSON.stringify({ v: 1, calendar: aiCalendarSig(ai.cfg), lastScan: ai._lastScan || 0, files, live, subs });
}
function prepAiCacheSavePayload(ai) {
  const payload = buildAiCachePayload(ai);
  ai._cacheDirty = false;
  ai._cacheSavedAt = Date.now();
  return payload;
}
function saveAiFileCacheSync(plugin, ai) {
  if (!ai || !ai._cacheDirty) return;
  const file = plugin.aiCachePath();
  if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return;
  try {
    const payload = prepAiCacheSavePayload(ai);
    if (!plugin.host.writeGzipJsonAtomicSync(file, payload)) ai._cacheDirty = true;
  } catch {
    ai._cacheDirty = true;
  }
}
async function saveAiFileCache(plugin, ai) {
  if (!ai || !ai._cacheDirty || plugin._aiCacheSaving) return;
  const file = plugin.aiCachePath();
  if (!file || !plugin.host.capabilities.hasFs || !plugin.host.capabilities.hasZlib) return;
  plugin._aiCacheSaving = true;
  try {
    const payload = prepAiCacheSavePayload(ai);
    if (!await plugin.host.writeGzipJsonAtomic(file, payload)) ai._cacheDirty = true;
  } catch {
    ai._cacheDirty = true;
  } finally {
    plugin._aiCacheSaving = false;
  }
}
async function getOrScanAiUsage(plugin, { skipScan = false } = {}) {
  const deckStore = plugin.deckAiStore();
  if (deckStore) return deckStore;
  if (!plugin.aiStore) {
    plugin.aiStore = await plugin.host.readVaultJson(plugin.app?.vault?.adapter, plugin.aiStorePath, { days: {} });
    plugin._aiStoreVer = (plugin._aiStoreVer || 0) + 1;
  }
  if (skipScan) return plugin.aiStore;
  const reindex = plugin._ai && aiCalendarSig(plugin._ai.cfg) !== aiCalendarSig(plugin.settings);
  if (plugin.host.capabilities.localAiScan && !plugin._aiBusy && (reindex || Date.now() - (plugin._aiAt || 0) > 55e3)) {
    plugin.scanAi();
  }
  return plugin.aiStore;
}
async function runAiUsageScan(plugin) {
  if (plugin.deckAiStore() || !plugin.host.capabilities.localAiScan) return;
  plugin._aiBusy = true;
  try {
    if (!plugin._ai || aiCalendarSig(plugin._ai.cfg) !== aiCalendarSig(plugin.settings)) {
      plugin._ai = new AiUsage({ ...plugin.settings }, plugin.host);
    }
    const ai = plugin._ai;
    Object.assign(ai.cfg, plugin.settings);
    await loadAiFileCache(plugin, ai);
    if (!ai.dshApi.size) {
      for (const [k, v] of Object.entries(plugin.aiStore.days || {})) {
        if (!v || !v.by || !v.by.dsh) continue;
        const d = aiPick(v, { aiAgents: { dsh: true }, aiPrimary: "dsh" });
        if (d) {
          ai.dshApi.set(k, d);
          ai._dshApiKeys.add(k);
        }
      }
    }
    const upgrade = plugin.aiStore.v !== AI_STORE_V;
    const since = plugin.aiStore.backfilled && !upgrade ? Date.now() - (AI_FRESH_DAYS + 2) * 864e5 : 0;
    const scanSince = ai.files.size && plugin.aiStore.backfilled && !upgrade ? ai._lastScan ? Math.max(since, ai._lastScan - 12e4) : Date.now() - 2 * 864e5 : since;
    const scanStarted = Date.now(), prevSig = aiBytesSignature(ai);
    const touched = await ai.scan(scanSince);
    if (aiCalendarSig(ai.cfg) !== aiCalendarSig(plugin.settings)) return;
    ai._lastScan = scanStarted;
    if (touched.size || aiBytesSignature(ai) !== prevSig) ai._cacheDirty = true;
    if (aiOn(plugin.settings).includes("dsh")) {
      for (const k of await ai.fetchDshApi(ai.dshDays(AI_FRESH_DAYS))) touched.add(k);
    }
    const changed = ai.merge(plugin.aiStore, touched, upgrade) || !plugin.aiStore.backfilled || upgrade || plugin._aiDirty;
    plugin._aiDirty = false;
    plugin.aiStore.backfilled = true;
    plugin.aiStore.v = AI_STORE_V;
    if (changed) {
      plugin._aiStoreVer = (plugin._aiStoreVer || 0) + 1;
      await plugin.host.writeVaultJson(plugin.app?.vault?.adapter, plugin.aiStorePath, plugin.aiStore);
      plugin.refresh();
    }
    if (ai._cacheDirty && (!ai._cacheSavedAt || Date.now() - ai._cacheSavedAt > 3e4)) {
      saveAiFileCache(plugin, ai);
    }
  } catch (e) {
    console.error("[螺旋日程] 人机协作统计失败", e);
  } finally {
    plugin._aiBusy = false;
    const reindex = plugin._ai && aiCalendarSig(plugin._ai.cfg) !== aiCalendarSig(plugin.settings);
    plugin._aiAt = reindex ? 0 : Date.now();
    if (reindex) plugin.refresh();
  }
}

// src/plugin/game-cache.js
var AUTO_LOG_SETTLE_MS = 120 * 1e3;
var RETENTION_DAYS = 90;
var STEAM_IDLE_FALLBACK_MS = 5 * 60 * 1e3;
var NON_STEAM_IDLE_MS = 3 * 60 * 1e3;
var NON_STEAM_ACTIVE_MS = 60 * 1e3;
var STEAM_WATCH_DEBOUNCE_MS = 2e3;
function gameCalendarSig(cfg) {
  return `${journalDayCutoff(cfg)}|${cfg.format || "YYYY-MM-DD"}`;
}
function recentDayKeySet(cfg, nowMs) {
  const cutoff = journalDayCutoff(cfg);
  const keys = /* @__PURE__ */ new Set();
  const fmt = cfg.format || "YYYY-MM-DD";
  for (let i = -1; i <= RETENTION_DAYS + 2; i++) {
    const dt = new Date(nowMs - cutoff * 36e5 - i * 864e5);
    keys.add(fmtDate(dt, fmt));
  }
  return keys;
}
function normalizeStore(raw) {
  const store = raw && typeof raw === "object" ? raw : {};
  if (store.v !== GAME_LOG_V) {
    if (!store.procDays && store.days && typeof store.days === "object") {
      store.procDays = JSON.parse(JSON.stringify(store.days));
    }
    store.v = GAME_LOG_V;
  }
  if (!store.days || typeof store.days !== "object") store.days = {};
  if (!store.steamDays || typeof store.steamDays !== "object") store.steamDays = {};
  if (!store.procDays || typeof store.procDays !== "object") store.procDays = {};
  if (!store.daySessions || typeof store.daySessions !== "object") store.daySessions = {};
  if (!Array.isArray(store.sessions)) store.sessions = [];
  if (!store.logged || typeof store.logged !== "object") store.logged = {};
  if (store.steamCache === void 0) store.steamCache = null;
  if (typeof store.calendar !== "string") store.calendar = "";
  return store;
}
function stopSteamLogWatcher(plugin) {
  if (!plugin) return;
  if (plugin._steamWatchTimer) {
    clearTimeout(plugin._steamWatchTimer);
    plugin._steamWatchTimer = null;
  }
  if (typeof plugin._steamWatcher === "function") {
    try {
      plugin._steamWatcher();
    } catch {
    }
  }
  plugin._steamWatcher = null;
  plugin._steamWatchDir = "";
}
function ensureSteamLogWatcher(plugin) {
  const cfg = plugin?.settings;
  if (!cfg?.trackGames || !plugin?.host?.capabilities?.gameTracking || typeof plugin.host.watchDirectory !== "function") {
    stopSteamLogWatcher(plugin);
    return false;
  }
  const steamRoot = discoverSteamRoot(plugin.host, cfg.steamDir || "");
  if (!steamRoot) {
    stopSteamLogWatcher(plugin);
    return false;
  }
  const logsDir = plugin.host.pathJoin(steamRoot, "logs");
  if (plugin._steamWatcher && plugin._steamWatchDir === logsDir) return true;
  stopSteamLogWatcher(plugin);
  const close = plugin.host.watchDirectory(logsDir, (_ev, fname) => {
    if (fname && !/gameprocess_log/i.test(fname)) return;
    if (plugin._steamWatchTimer) clearTimeout(plugin._steamWatchTimer);
    plugin._steamWatchTimer = setTimeout(() => {
      plugin._steamWatchTimer = null;
      if (plugin._unloaded || !plugin.settings?.trackGames) return;
      plugin.pollGames?.({ fromWatch: true }).catch?.(() => {
      });
    }, STEAM_WATCH_DEBOUNCE_MS);
    if (typeof plugin._steamWatchTimer?.unref === "function") plugin._steamWatchTimer.unref();
  });
  plugin._steamWatcher = close;
  plugin._steamWatchDir = close ? logsDir : "";
  return Boolean(close);
}
async function readGameLogStore(plugin) {
  if (!plugin._games) {
    const raw = await plugin.host.readVaultJson(
      plugin.app?.vault?.adapter,
      plugin.gameLogPath,
      { v: GAME_LOG_V, days: {} }
    );
    plugin._games = normalizeStore(raw);
  }
  return plugin._games;
}
async function pollActiveGames(plugin, { force = false, fromWatch = false, nowMs = Date.now() } = {}) {
  var _a;
  const cfg = plugin?.settings;
  if (!cfg?.trackGames || !plugin?.host?.capabilities?.gameTracking) {
    stopSteamLogWatcher(plugin);
    return null;
  }
  if (!plugin.app?.vault?.adapter || !plugin.gameLogPath || plugin._gameBusy) return null;
  plugin._gameBusy = true;
  try {
    const store = await readGameLogStore(plugin);
    const calSig = gameCalendarSig(cfg);
    const hasMalformedSteamKeys = Object.keys(store.steamDays || {}).some((k) => /[\s:]/.test(k));
    const calChanged = store.calendar !== calSig || hasMalformedSteamKeys;
    const watching = ensureSteamLogWatcher(plugin);
    let dirty = false;
    let daysChanged = false;
    const shouldCheckSteam = force || fromWatch || calChanged || !plugin._steamPollAt || Boolean(store.steamCache?.hasActive) || !watching || nowMs - plugin._steamPollAt >= STEAM_IDLE_FALLBACK_MS - 5e3;
    if (shouldCheckSteam) {
      plugin._steamPollAt = nowMs;
      const steamRes = await readSteamGameLog(plugin.host, {
        steamDir: cfg.steamDir || "",
        prevCache: force || calChanged ? null : store.steamCache,
        nowMs
      });
      plugin._steamStatus = {
        found: Boolean(steamRes.found),
        root: steamRes.steamRoot || "",
        logPath: steamRes.logPath || "",
        watching,
        checkedAt: nowMs
      };
      if (steamRes.found && (steamRes.changed || force || calChanged)) {
        const keepSinceMs = nowMs - RETENTION_DAYS * 864e5;
        const keepKeys = recentDayKeySet(cfg, nowMs);
        const byId = /* @__PURE__ */ new Map();
        for (const old of store.sessions || []) {
          if (old && !old.active && old.id && Number(old.endMs) >= keepSinceMs) {
            byId.set(old.id, old);
          }
        }
        for (const cur of steamRes.sessions || []) {
          if (cur?.id) byId.set(cur.id, cur);
        }
        const mergedSessions = [...byId.values()].filter((s) => s.active || s.endMs >= keepSinceMs);
        const split = splitGameSessionsByDay(mergedSessions, cfg);
        store.steamDays = split.days;
        store.daySessions = Object.fromEntries(
          Object.entries(split.daySessions).filter(([dk, list]) => keepKeys.has(dk) || list.some((s) => s.endMs >= keepSinceMs))
        );
        store.sessions = mergedSessions.map(({ id, appId, name, source, startMs, endMs, active, abnormal }) => ({
          id,
          appId,
          name,
          source,
          startMs,
          endMs,
          active,
          abnormal
        }));
        for (const [id, dk] of Object.entries(store.logged)) {
          if (!keepKeys.has(dk)) delete store.logged[id];
        }
        store.steamCache = steamRes.cache;
        store.calendar = calSig;
        dirty = true;
      } else if (!steamRes.found && store.steamCache) {
        store.steamCache = null;
        dirty = true;
      }
    }
    const nonSteamEnabled = Boolean(cfg.trackNonSteamGames) && hasNonSteamPollingConfig(cfg.gameProcs, cfg.gameFrontApps);
    if (!nonSteamEnabled) {
      plugin._nonSteamActive = false;
    } else {
      const intervalMs = plugin._nonSteamActive ? NON_STEAM_ACTIVE_MS - 5e3 : NON_STEAM_IDLE_MS - 5e3;
      if (force || !plugin._nonSteamPollAt || nowMs - plugin._nonSteamPollAt >= intervalMs) {
        plugin._nonSteamPollAt = nowMs;
        const nonSteamKw = extractNonSteamKeywords(cfg.gameProcs).join(", ");
        const names = await plugin.host.pollGames(nonSteamKw, cfg.gameFrontApps || "");
        plugin._nonSteamActive = Boolean(names && names.size > 0);
        if (names && names.size) {
          const { key, t: tMin } = aiDay(nowMs, cfg);
          const day = (_a = store.procDays)[key] || (_a[key] = []);
          const now = Math.round(tMin);
          for (const n of names) {
            const last = day.filter((s) => s[2] === n).at(-1);
            if (last && now - last[1] <= 3) last[1] = Math.max(last[1], now + 1);
            else day.push([now, now + 1, n]);
          }
          dirty = true;
        }
      }
    }
    const nextDays = mergeGameDays(store.steamDays, store.procDays);
    if (JSON.stringify(nextDays) !== JSON.stringify(store.days)) {
      store.days = nextDays;
      dirty = true;
      daysChanged = true;
    }
    if (cfg.gameAutoLog !== false && typeof plugin.editFile === "function") {
      const todayM = typeof plugin.today === "function" ? plugin.today() : null;
      const targetKeys = todayM ? [todayM.clone().subtract(1, "day").format(cfg.format), todayM.format(cfg.format)] : [aiDay(nowMs - 864e5, cfg).key, aiDay(nowMs, cfg).key];
      const uniqueTargetKeys = [...new Set(targetKeys.filter(Boolean))];
      const minMin = Math.max(1, Number(cfg.gameAutoLogMinMinutes ?? 5) || 5);
      const folder = typeof plugin.journalDetect === "function" ? plugin.journalDetect()?.folder ?? cfg.folder ?? "" : cfg.folder ?? "";
      for (const dk of uniqueTargetKeys) {
        const list = (store.daySessions[dk] || []).filter(
          (s) => s && !s.active && !store.logged[s.id] && s.endMin - s.startMin >= minMin && nowMs - s.endMs >= AUTO_LOG_SETTLE_MS
        );
        if (!list.length) continue;
        const notePath = joinFolder(folder, `${dk}.md`);
        const file = plugin.app?.vault?.getAbstractFileByPath?.(notePath);
        if (!isVaultFile(file)) continue;
        let res = { added: 0, addedIds: [], skippedIds: [] };
        await plugin.editFile(file, (lines) => {
          res = upsertGameJournalLines(lines, list, cfg);
          return res.added;
        });
        for (const id of [...res.addedIds, ...res.skippedIds]) {
          store.logged[id] = dk;
          dirty = true;
        }
      }
    }
    if (dirty) {
      await plugin.host.writeVaultJson(plugin.app.vault.adapter, plugin.gameLogPath, store);
    }
    if (daysChanged) {
      plugin.pastDayCache?.clear();
      plugin.refresh?.();
    }
    return store;
  } catch (e) {
    console.error("[螺旋日程] 游戏时间记录失败", e);
    return null;
  } finally {
    plugin._gameBusy = false;
  }
}

// src/plugin/pomodoro-controller.js
var OB36 = __toESM(require("obsidian"), 1);

// src/ui/modals/pomodoro-done-modal.js
var OB35 = __toESM(require("obsidian"), 1);
var PomodoroDoneModal = class extends OB35.Modal {
  constructor(app, plugin, rec, opts = {}) {
    super(app);
    this.plugin = plugin;
    this.rec = rec;
    this.opts = opts || {};
  }
  onOpen() {
    const { contentEl } = this;
    const rec = this.rec;
    const early = !!this.opts.early;
    const elapsedMin = Math.max(0, Math.floor(Number(this.opts.elapsedMin) || 0));
    const logged = early ? this.opts.logged !== false && elapsedMin >= 1 : this.opts.logged !== false;
    this.modalEl.addClass("naut-pomo-modal");
    const title = early ? elapsedMin >= 1 ? t("modals.pomodoro_stopped_tpl", { v0: dur(elapsedMin) }) : t("modals.pomodoro_stopped") : t("modals.pomodoro_done_tpl", { v0: dur(rec.minutes) });
    contentEl.createDiv({ cls: "naut-fm-title", text: title });
    const sub = early && rec.task ? logged ? t("modals.logged_for_to_the_note_tpl", { v0: rec.task.label, v1: dur(elapsedMin) }) : elapsedMin >= 1 ? t("modals.worked_on_tracked_via_session_tpl", { v0: rec.task.label, v1: dur(elapsedMin) }) : t("modals.under_1_minute_for_not_tpl", { v0: rec.task.label }) : rec.task ? logged ? t("modals.your_block_for_is_complete_tpl", { v0: rec.task.label, v1: dur(rec.minutes) }) : t("modals.your_block_for_is_complete_1_tpl", { v0: rec.task.label, v1: dur(rec.minutes) }) : rec.label ? t("modals.your_block_for_is_complete_2_tpl", { v0: rec.label, v1: dur(rec.minutes) }) : t("modals.your_block_is_complete_and_tpl", { v0: dur(rec.minutes) });
    contentEl.createDiv({ cls: "naut-fm-sub", text: sub });
    const bar = contentEl.createDiv({ cls: "naut-goal-btns" });
    if (rec.task) {
      bar.createEl("button", { text: t("modals.pause") }).onclick = async () => {
        this.close();
        await this.plugin.pausePomodoroTask(rec.task);
      };
    } else {
      bar.createEl("button", { text: t("modals.close") }).onclick = () => this.close();
    }
    if (early) {
      bar.createEl("button", { text: t("modals.keep_doing") }).onclick = async () => {
        this.close();
        if (rec.task) await this.plugin.resumePomodoroDoing(rec.task, rec.dayKey);
      };
    } else {
      bar.createEl("button", { text: t("modals.another_round") }).onclick = async () => {
        this.close();
        await this.plugin.startPomodoro(rec.minutes, rec.task ? { ref: rec.task } : rec.label ? { independent: true, label: rec.label } : null);
      };
    }
    if (rec.task) {
      bar.createEl("button", { cls: "mod-cta", text: t("modals.mark_done") }).onclick = async () => {
        this.close();
        await this.plugin.completePomodoroTask(rec.task);
      };
    }
  }
  onClose() {
    if (this.plugin?._pomoModalTask?.key === this.rec?.task?.key) this.plugin._pomoModalTask = null;
    this.contentEl.empty();
  }
};

// src/plugin/pomodoro-controller.js
function ensurePomodoroState(plugin) {
  const cfg = plugin.settings;
  if (!cfg.pomodoro || typeof cfg.pomodoro !== "object") cfg.pomodoro = { preset: "25", customMinutes: 45, active: null };
  if (!["15", "25", "custom"].includes(cfg.pomodoro.preset)) cfg.pomodoro.preset = "25";
  const cm = Number(cfg.pomodoro.customMinutes);
  cfg.pomodoro.customMinutes = Number.isFinite(cm) ? Math.min(240, Math.max(1, Math.round(cm))) : 45;
  if (!cfg.pomodoroHistory || typeof cfg.pomodoroHistory !== "object") cfg.pomodoroHistory = {};
  return cfg.pomodoro;
}
async function setPomodoroPresetState(plugin, preset) {
  const p = ensurePomodoroState(plugin);
  p.preset = ["15", "25", "custom"].includes(preset) ? preset : "25";
  await plugin.saveData(plugin.settings);
  plugin.refresh();
}
async function setPomodoroCustomMinutes(plugin, val) {
  const p = ensurePomodoroState(plugin);
  p.customMinutes = Math.min(240, Math.max(1, Math.round(Number(val) || p.customMinutes || 45)));
  await plugin.saveData(plugin.settings);
}
async function findActiveDoingTaskRef(plugin, dayKey) {
  if (!plugin.app?.vault || typeof plugin.journalPath !== "function") return null;
  const file = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(plugin.today()));
  if (!isVaultFile(file)) return null;
  const content = await plugin.readLiveContent(file);
  const auto = plugin.autoKeys(dayKey);
  const work = (plugin.settings.workLog || {})[dayKey] || {};
  const seen = /* @__PURE__ */ new Set(), candidates = [];
  for (const item of parseJournal(content, plugin.settings)) {
    if (item.kind !== "task" || item.state !== "open" || !item.doing || item.substep || isAutoTask(item, auto)) continue;
    const { label: label2, key: key2 } = resolveTaskOwner(item);
    if (!key2 || seen.has(key2) || isAutoKey(key2, auto)) continue;
    seen.add(key2);
    const openStart = ((work[key2] || []).find((s) => s[1] == null) || [])[0];
    candidates.push({ path: file.path, key: key2, label: label2, openStart: openStart ?? -1 });
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.openStart - a.openStart);
  const { path, key, label } = candidates[0];
  return { path, key, label };
}
async function recordPomodoroWorkSpan(plugin, active, endMs) {
  var _a, _b, _c;
  if (!active?.task?.key || !Number.isFinite(active.start) || !Number.isFinite(endMs)) return false;
  if (endMs - active.start < 6e4) return false;
  if (isAutoKey(active.task.key, plugin.autoKeys(active.dayKey))) return false;
  const r = pomoTimeRange({ start: active.start, end: endMs }, plugin.settings);
  if (!r) return false;
  const segStart = Math.round(r[0]);
  const segEnd = Math.max(segStart + 1, Math.round(r[1]));
  const log = (_a = plugin.settings).workLog || (_a.workLog = {});
  const work = log[_b = active.dayKey] || (log[_b] = {});
  const segs = work[_c = active.task.key] || (work[_c] = []);
  const open = segs.find((s) => s[1] == null);
  if (open) open[1] = Math.max(open[0] + 1, segEnd);
  else segs.push([segStart, segEnd]);
  const closed = unionSegs(segs.filter((s) => s[1] != null));
  work[active.task.key] = closed;
  if (closed.length && active.task.path && plugin.app?.vault) {
    const file = plugin.app.vault.getAbstractFileByPath(active.task.path);
    if (isVaultFile(file)) {
      await plugin.editFile(file, (lines) => {
        const base = lines.join("\n");
        const next = plugin.autoClock(base, active.task.key, closed, { force: true });
        if (next === base) return 0;
        lines.splice(0, lines.length, ...splitLines(next));
        return 1;
      });
    }
  }
  return true;
}
async function startPomodoroSession(plugin, minutes = null, taskSpec = null) {
  const p = ensurePomodoroState(plugin);
  const mins = minutes != null ? Math.min(240, Math.max(1, Math.round(Number(minutes) || 25))) : pomoMinutes(p);
  const dayKey = plugin.today().format(plugin.settings.format);
  let nextKey = null;
  if (taskSpec?.ref) nextKey = taskSpec.ref.key;
  else if (taskSpec?.file && taskSpec?.item) nextKey = resolveTaskOwner(taskSpec.item).key;
  if (p.active) {
    const prevActive = p.active;
    await stopPomodoroSession(plugin, false, { ask: false, silent: true });
    if (prevActive.task?.key && prevActive.task.key !== nextKey) {
      const paused = await plugin.pausePomodoroTask(prevActive.task);
      if (!paused) plugin.refresh();
    }
  }
  let taskRef = null;
  let switchedDoing = false;
  if (taskSpec?.ref) {
    taskRef = { ...taskSpec.ref };
  } else if (taskSpec?.file && taskSpec?.item) {
    const { file, item } = taskSpec;
    const owner = resolveTaskOwner(item);
    const targetLine = owner.line;
    taskRef = { path: file.path, key: owner.key, label: owner.label };
    if (targetLine != null && canonKw(item.kw) !== "DOING") {
      let nextRaw = null;
      const n = await plugin.editFile(file, (lines) => {
        let ln = targetLine;
        const parsed = parseJournal(lines.join("\n"), plugin.settings).filter((tk) => tk.kind === "task" && tk.state !== "done" && resolveTaskOwner(tk).key === taskRef.key);
        if (parsed.length) {
          const exact = parsed.find((tk) => resolveTaskOwner(tk).line === ln);
          const pick = exact || parsed[0];
          ln = resolveTaskOwner(pick).line;
        }
        const cur = lines[ln];
        if (cur == null) return 0;
        const next = toKeyword(cur, "DOING", OB36.moment().format("HH:mm"));
        if (next === cur) return 0;
        lines[ln] = next;
        nextRaw = next;
        return 1;
      });
      if (n && nextRaw != null) {
        switchedDoing = true;
        const hit = kwLine(nextRaw);
        if (hit && plugin.kwFresh(file.path, [hit]).length) plugin.kwSound("DOING");
      }
    }
  } else if (taskSpec == null) {
    taskRef = await findActiveDoingTaskRef(plugin, dayKey);
  }
  const standaloneLabel = taskSpec?.independent ? String(taskSpec.label || "").trim() : "";
  const nowMs = Date.now();
  p.active = {
    id: nowMs,
    dayKey,
    start: nowMs,
    end: nowMs + mins * 6e4,
    minutes: mins,
    task: taskRef,
    ...standaloneLabel ? { label: standaloneLabel } : {}
  };
  await plugin.saveData(plugin.settings);
  if (!switchedDoing) plugin.sound("play");
  plugin.refresh();
  return p.active;
}
async function startPomodoroSessionAtCursor(plugin, editor, view) {
  const file = view?.file;
  const todayPath = plugin.journalPath(plugin.today());
  if (!isVaultFile(file) || file.path !== todayPath) {
    new OB36.Notice(t("plugin.use_this_on_a_task"));
    return null;
  }
  const line = editor.getCursor().line;
  const dayKey = plugin.today().format(plugin.settings.format);
  const item = parseJournal(editor.getValue(), plugin.settings).find((i) => i.kind === "task" && i.line === line);
  if (!item || item.state === "done" || isAutoTask(item, plugin.autoKeys(dayKey))) {
    new OB36.Notice(t("plugin.current_line_is_not_an"));
    return null;
  }
  return startPomodoroSession(plugin, null, { file, dayKey, item });
}
async function resumePomodoroDoingState(plugin, taskRef, dayKey = plugin.today().format(plugin.settings.format)) {
  var _a, _b, _c;
  if (!taskRef?.key || isAutoKey(taskRef.key, plugin.autoKeys(dayKey))) return false;
  const work = (_b = (_a = plugin.settings).workLog || (_a.workLog = {}))[dayKey] || (_b[dayKey] = {});
  const segs = work[_c = taskRef.key] || (work[_c] = []);
  if (segs.some((s) => s[1] == null)) return false;
  const d = /* @__PURE__ */ new Date();
  const nowMin = normalize(d.getHours() * 60 + d.getMinutes(), plugin.settings);
  segs.push([nowMin, null]);
  await plugin.saveData(plugin.settings);
  plugin.refresh();
  return true;
}
async function stopPomodoroSession(plugin, completed = false, { ask = false, silent = false } = {}) {
  var _a, _b, _c, _d, _e;
  const p = ensurePomodoroState(plugin);
  const a = p.active;
  if (!a) return null;
  p.active = null;
  const endMs = completed ? a.end : Math.min(Date.now(), a.end);
  const elapsedMin = Math.max(0, Math.floor((endMs - a.start) / 6e4));
  if (completed) {
    const list = (_a = plugin.settings.pomodoroHistory)[_b = a.dayKey] || (_a[_b] = []);
    list.push({ start: a.start, end: a.end, minutes: a.minutes, label: a.task?.label || a.label || "" });
  } else if (elapsedMin >= 1) {
    const ilist = (_d = (_c = plugin.settings).pomodoroInterrupted || (_c.pomodoroInterrupted = {}))[_e = a.dayKey] || (_d[_e] = []);
    ilist.push({ start: a.start, end: endMs, planned: a.minutes, elapsed: elapsedMin, label: a.task?.label || a.label || "" });
  }
  const willAsk = (completed || ask) && Boolean(a.task) && Boolean(plugin.app);
  if (willAsk) plugin._pomoModalTask = { dayKey: a.dayKey, key: a.task.key };
  const logged = a.task ? await recordPomodoroWorkSpan(plugin, a, endMs) : false;
  a._logged = logged;
  await plugin.saveData(plugin.settings);
  if (!silent) plugin.sound(completed ? "DONE" : "stop");
  if (!silent) plugin.refresh();
  if (!completed && ask && a.task && plugin.app) {
    new PomodoroDoneModal(plugin.app, plugin, a, { early: true, elapsedMin, logged }).open();
  }
  return a;
}
function tickPomodoroTimer(plugin) {
  const p = ensurePomodoroState(plugin);
  const a = p.active;
  if (!a || plugin._pomoCompleting === a.id) return;
  if (Date.now() >= a.end) {
    plugin._pomoCompleting = a.id;
    completePomodoroSession(plugin, a).finally(() => {
      if (plugin._pomoCompleting === a.id) plugin._pomoCompleting = null;
    });
  }
}
async function completePomodoroSession(plugin) {
  const done = await stopPomodoroSession(plugin, true);
  if (!done) return;
  if (!done.task) plugin._pomoModalTask = null;
  const doneLabel = done.task?.label || done.label || "";
  new OB36.Notice(
    t("plugin.pomodoro_done_tpl", {
      v0: dur(done.minutes),
      v1: doneLabel ? ` · ${doneLabel}` : ""
    }),
    8e3
  );
  new PomodoroDoneModal(plugin.app, plugin, done, { logged: done._logged }).open();
}
async function setPomodoroTaskKeywordState(plugin, taskRef, kw) {
  if (!taskRef?.path || !taskRef?.key) return false;
  const file = plugin.app?.vault?.getAbstractFileByPath(taskRef.path);
  if (!isVaultFile(file)) return false;
  const content = await plugin.readLiveContent(file);
  const hit = parseJournal(content, plugin.settings).find((tk) => tk.kind === "task" && tk.state !== "done" && resolveTaskOwner(tk).key === taskRef.key);
  if (!hit || hit.line == null) return false;
  const targetLine = resolveTaskOwner(hit).line;
  const hasClock = !!hit.clock;
  let nextRaw = null;
  const n = await plugin.editFile(file, (lines) => {
    const cur = lines[targetLine];
    if (cur == null) return 0;
    const next = toKeyword(cur, kw, OB36.moment().format("HH:mm"), { hasClock });
    if (next === cur) return 0;
    lines[targetLine] = next;
    nextRaw = next;
    return 1;
  });
  if (n && nextRaw != null) {
    const parsed = kwLine(nextRaw);
    if (parsed && plugin.kwFresh(file.path, [parsed]).length) plugin.kwSound(kw);
    plugin.refresh();
    return true;
  }
  return false;
}
async function openPomodoroTaskLine(plugin, taskRef) {
  if (!taskRef?.path) return;
  const file = plugin.app.vault.getAbstractFileByPath(taskRef.path);
  if (!isVaultFile(file)) return;
  const content = await plugin.readLiveContent(file);
  const tasks = parseJournal(content, plugin.settings).filter((tk) => tk.kind === "task");
  const hit = tasks.find((tk) => resolveTaskOwner(tk).key === taskRef.key) || tasks.find((tk) => workKey(tk.label) === taskRef.key);
  await plugin.openLine(file, hit ? resolveTaskOwner(hit).line : 0);
}

// src/plugin/review-runner.js
var OB37 = __toESM(require("obsidian"), 1);
async function buildDayReviewStatusData(plugin) {
  const cfg = plugin.settings;
  const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: true });
  const { date, dayKey, now, S, E, file, items, plan, C } = day;
  const d = {
    date,
    dayKey,
    now,
    S,
    E,
    file,
    doing: [],
    suspended: [],
    next: [],
    over: [],
    events: [],
    C,
    done: 0,
    open: 0,
    review: null,
    ai: null,
    gaps: null
  };
  if (!d.file) return d;
  const auto = plugin.autoKeys(dayKey);
  const base = OB37.moment(dayKey, cfg.format).valueOf();
  const work = (cfg.workLog || {})[dayKey] || {};
  const open = items.filter((tk) => isScheduledTask(tk) && tk.state === "open");
  d.doing = open.filter((tk) => tk.doing).map((tk) => {
    const seg = (work[workKey(tk.label)] || []).find((s) => s[1] == null);
    return { item: tk, auto: isAutoTask(tk, auto), since: seg ? base + seg[0] * 6e4 : null, spent: tk.spentToday };
  });
  d.suspended = plan.suspended;
  d.next = plan.queue.filter((tk) => !tk.doing && tk.segments.length > tk.workedN).sort((a, b) => a.segments[a.workedN][0] - b.segments[b.workedN][0]).slice(0, 5);
  d.over = plan.queue.filter((tk) => tk.overflow);
  d.events = items.filter((i) => i.kind === "event" && i.end > now).sort((a, b) => a.start - b.start).slice(0, 3);
  d.done = items.filter(isCountedDoneTask).length;
  d.open = open.length;
  d.review = cfg.showDayReview !== false ? dayReview(items, cfg, { live: true, auto }).summary : null;
  d.ai = cfg.showAi !== false ? aiPick((await plugin.aiUsage()).days[dayKey], cfg) : null;
  const games = cfg.trackGames ? (await plugin.gameLog()).days[dayKey] || [] : [];
  d.games = games.length ? unionMin(games) : 0;
  return d;
}
async function showDoingAiModal(plugin) {
  const cfg = plugin.settings;
  const day = await evaluateJournalDay(plugin, { live: true, includeMirrors: true, includeCapacity: false });
  if (!day.file) {
    new OB37.Notice(t("plugin.no_daily_note_for_today"));
    return;
  }
  if (plugin.host?.capabilities?.desktop && !plugin._aiBusy) await plugin.scanAi();
  const { dayKey: key, now, items } = day;
  const ai = projectAiDay((await plugin.aiUsage()).days[key], cfg);
  const doing = items.filter(isActiveDoingTask);
  const groups = [], matched = /* @__PURE__ */ new Set();
  for (const tk of doing) {
    const list = aiFor(tk.worked, ai?.list, tk.label);
    for (const x of list) if (x.related) matched.add(x.sid);
    groups.push({ name: `▶ ${tk.label}`, sub: tk.spentToday >= 1 ? t("plugin.today_tpl", { v0: dur(tk.spentToday) }) : "", list });
  }
  const live = (ai?.list || []).filter((x) => !matched.has(x.sid) && (x.segs || []).some(([, b]) => b >= now - 15)).map((x) => ({ ...x, related: true, lastAt: Math.max(...x.segs.map(([, b]) => b)) }));
  if (live.length) {
    const ids = new Set(live.map((x) => x.sid));
    for (const g of groups) g.list = g.list.filter((x) => x.related || !ids.has(x.sid));
    groups.push({ name: t("plugin.sessions_running_now_that_match"), list: live });
  }
  if (!doing.length && !live.length) {
    new OB37.Notice(t("plugin.nothing_in_progress_and_no"));
    return;
  }
  new AiSessionsModal(plugin, t("plugin.what_you_re_doing_agent"), groups).open();
}
function getReviewFileCache(plugin) {
  const cfg = plugin.settings;
  const maxCache = plugin._revFileCache || (plugin._revFileCache = /* @__PURE__ */ new Map());
  const cacheSig = `${cfg.format}|${cfg.dayStart}|${cfg.dayEnd}|${cfg.defaultDur}`;
  if (plugin._revFileSig !== cacheSig) {
    maxCache.clear();
    plugin._revFileSig = cacheSig;
  }
  return maxCache;
}
async function loadCachedDayEstimateRows(plugin, file, dayKey, auto) {
  const cfg = plugin.settings;
  const maxCache = getReviewFileCache(plugin);
  const workSnap = JSON.stringify((cfg.workLog || {})[dayKey] || null);
  const prev = maxCache.get(file.path);
  if (prev && prev.mtime === file.stat.mtime && prev.workSnap === workSnap) {
    return prev.rows;
  }
  const text = await plugin.app.vault.cachedRead(file);
  const lines = splitLines(text);
  const items = parseJournal(text, cfg);
  applyWork(items, cfg, dayKey, 0, -1, {});
  const fileRows = extractEstimateRows(items, lines, { dayKey, path: file.path, auto });
  maxCache.set(file.path, { mtime: file.stat.mtime, workSnap, rows: fileRows });
  return fileRows;
}
async function computeEstimatedVsActualReview(plugin, days) {
  const cfg = plugin.settings;
  const rows = [];
  getReviewFileCache(plugin);
  for (let i = 0; i < days; i++) {
    const d = plugin.today().subtract(i, "days");
    const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(d));
    if (!isVaultFile(f)) continue;
    const key = d.format(cfg.format);
    const auto = typeof plugin.autoKeys === "function" ? plugin.autoKeys(key) : /* @__PURE__ */ new Set();
    rows.push(...await loadCachedDayEstimateRows(plugin, f, key, auto));
    if (i % 5 === 4) await new Promise((r) => setTimeout(r, 0));
  }
  return summarizeEstimateRows(rows, days);
}
async function computePeriodReviewDashboard(plugin, mode = "week", offset = 0) {
  const cfg = plugin.settings;
  const today = plugin.today();
  let start, end, label;
  if (mode === "day") {
    start = today.clone().add(offset, "days").startOf("day");
    end = start.clone();
    label = start.format(t("plugin.ddd_mmm_d_yyyy"));
  } else if (mode === "month") {
    const m = today.clone().add(offset, "months");
    start = m.clone().startOf("month");
    end = m.clone().endOf("month");
    label = m.format(t("plugin.mmmm_yyyy"));
  } else {
    const w = today.clone().add(offset, "weeks");
    start = w.clone().startOf("isoWeek");
    end = w.clone().endOf("isoWeek");
    label = `${start.format("M/D")}–${end.format("M/D")} (${w.isoWeekYear()}-W${pad(w.isoWeek())})`;
  }
  if (end.isAfter(today, "day")) end = today.clone();
  const aiStore = cfg.showAi !== false ? await plugin.aiUsage({ skipScan: true }) : null;
  const gLog = cfg.trackGames ? await plugin.gameLog() : null;
  const nowM = OB37.moment();
  const realNow = normalize(nowM.hours() * 60 + nowM.minutes(), cfg);
  const snapshots = [];
  const autoKeysByDay = {};
  for (let d = start.clone(); !d.isAfter(end, "day"); d.add(1, "days")) {
    const dayKey = d.format(cfg.format);
    const path = plugin.journalPath(d);
    const f = plugin.app.vault.getAbstractFileByPath(path);
    const isToday = d.isSame(today, "day");
    let content = "";
    if (isVaultFile(f)) {
      if (isToday) {
        content = typeof plugin.readEffectiveJournal === "function" ? (await plugin.readEffectiveJournal(f, { live: true })).content : await plugin.readLiveContent(f);
      } else {
        content = await plugin.app.vault.cachedRead(f);
      }
    }
    const calSnap = isVaultFile(f) ? plugin.cal?.cache?.get?.(d.format("YYYY-MM-DD")) || null : null;
    autoKeysByDay[dayKey] = plugin.autoKeys(dayKey);
    snapshots.push({
      dayKey,
      dateStr: d.format("YYYY-MM-DD"),
      path: isVaultFile(f) ? f.path : path,
      content,
      isToday,
      now: isToday ? realNow : null,
      bounds: resolveDayBounds(cfg, dayKey).bounds,
      workLog: (cfg.workLog || {})[dayKey] || {},
      mainLog: (cfg.mainLog || {})[dayKey] || null,
      aiDay: aiPick(aiStore?.days?.[dayKey], cfg),
      deckBindings: plugin.deckJournalBindings(dayKey, isVaultFile(f) ? f.path : path),
      gameSegs: gLog?.days?.[dayKey] || [],
      pomoDone: (cfg.pomodoroHistory || {})[dayKey] || [],
      pomoInterrupted: (cfg.pomodoroInterrupted || {})[dayKey] || [],
      calItems: calSnap?.items || []
    });
  }
  const weeklyRows = [];
  for (let i = 0; i < 56; i++) {
    const d = today.clone().subtract(i, "days");
    const f = plugin.app.vault.getAbstractFileByPath(plugin.journalPath(d));
    if (!isVaultFile(f)) continue;
    const key = d.format(cfg.format);
    const wkLabel = `${d.isoWeekYear()}-W${pad(d.isoWeek())}`;
    const auto = autoKeysByDay[key] || (typeof plugin.autoKeys === "function" ? plugin.autoKeys(key) : /* @__PURE__ */ new Set());
    for (const r of await loadCachedDayEstimateRows(plugin, f, key, auto)) {
      weeklyRows.push({ ...r, weekLabel: wkLabel });
    }
  }
  return buildPeriodReview(snapshots, cfg, {
    mode,
    label,
    reasons: cfg.reviewReasons || {},
    autoKeysByDay,
    fullWorkLog: cfg.workLog || {},
    weeklyRows,
    hasDeck: Boolean(plugin.agentDeck())
  });
}

// src/plugin/widget-bridge.js
var OB38 = __toESM(require("obsidian"), 1);
async function buildWidgetClientSnapshot(plugin, { writeIds = false, includeLive = false } = {}) {
  const cfg = plugin.settings;
  const vaultName = plugin.app.vault?.getName?.() || "";
  const vault = encodeURIComponent(vaultName);
  const today = plugin.today();
  const dayKey = today.format(cfg.format);
  const enc = (x) => encodeURIComponent(String(x).toWellFormed());
  const scheme = plugin.host?.openUrlScheme?.() || WIDGETS_JSON_SCHEMA.urlScheme;
  const link = (path, kind, text, id, line) => `${scheme}?vault=${vault}&note=${enc(path)}` + (text ? `&kind=${kind}&text=${enc(text)}` : "") + (id ? `&id=${id}` : "") + (line != null ? `&line=${line}` : "");
  const day = plugin.journalPath(today);
  const jf = plugin.todayFile();
  let plan = plugin.app.vault.getAbstractFileByPath(cfg.widgetPlan);
  if (writeIds && !plan && /\.md$/.test(cfg.widgetPlan) && plugin._planTried !== cfg.widgetPlan) {
    plan = await plugin.createPlan(cfg.widgetPlan);
  }
  const content = jf ? await plugin.readLiveContent(jf) : "";
  const lines = splitLines(content);
  const M = cfg.showMain === false ? null : jf ? mainOf(content) : plugin._main || null;
  const items = jf ? parseJournal(content, cfg) : [];
  const doingItems = items.filter(isOwnDoingTask);
  const ids = jf && writeIds ? await assignWidgetIds(plugin, jf, content, [...M ? M.tasks : [], ...doingItems], items, dayKey) : /* @__PURE__ */ new Map();
  const task = (tk) => tk && {
    label: tk.label,
    state: tk.state,
    goal: (goalUnder(lines, tk.line) || {}).text || "",
    link: link(day, "main", tk.label, ids.get(tk.line))
  };
  const base = OB38.moment(dayKey, cfg.format).valueOf();
  const work = (cfg.workLog || {})[dayKey] || {};
  const A = new Set(M ? M.tasks.map((tk) => tk.line) : []);
  const doing = !jf ? null : doingItems.map((i) => {
    const seg = (work[workKey(i.label)] || []).find((x) => x[1] == null);
    const m = seg ? seg[0] : i.startedAt;
    return { label: i.label, main: A.has(i.line), start: m != null ? base + m * 6e4 : null, link: link(day, "doing", i.label, ids.get(i.line)) };
  });
  const todos = (await (plugin.todoScan ? plugin.todoScan() : scanVaultTodos(plugin))).flatMap(([path, v]) => v.tasks.map((tk) => ({ path, ...tk })));
  const todo = {
    total: todos.length,
    rows: todos.slice(0, 30).map((tk) => ({
      label: tk.label,
      note: tk.path.replace(/^.*\//, "").replace(/\.md$/, ""),
      ref: `${tk.line}:${tk.path}`,
      link: link(tk.path, "todo", tk.label, null, tk.line)
    }))
  };
  const { start, end } = resolveDayBounds(cfg, dayKey);
  const bounds = { start, end };
  let liveCap = null;
  if (includeLive && jf) {
    const evalDay = await evaluateJournalDay(plugin, { file: jf, date: today, live: true, includeMirrors: true, includeCapacity: true });
    liveCap = evalDay.C;
  }
  return {
    schemaVersion: 1,
    vault: vaultName,
    today: today.format("YYYY-MM-DD"),
    dayCutoff: plugin.journalDayCutoff(),
    bounds,
    journal: jf ? link(day) : null,
    main: M && {
      done: M.done,
      total: M.total,
      link: link(day),
      tasks: M.tasks.map(task),
      next: task(mainNext(M)),
      history: plugin.mainHistory(today.clone().subtract(1, "day")).map((x) => ({ date: x.d.format("YYYY-MM-DD"), done: x.done, total: x.total }))
    },
    doing,
    todo,
    planPath: cfg.widgetPlan,
    plan: isVaultFile(plan) ? {
      title: plan.basename,
      link: link(plan.path),
      rows: ganttOf(await plugin.readLiveContent(plan)).map(({ line: _line, ...r }) => ({ ...r, link: link(plan.path, "plan", r.label) }))
    } : null,
    ...includeLive ? { generatedAt: Date.now(), capacity: liveCap } : {}
  };
}
var WIDGET_STATE_FILE = "widget-state.json";
var WIDGET_ACTIVE_FRESH_MS = 14 * 864e5;
var WIDGET_PROBE_CACHE_MS = 6e4;
function markWidgetUsed(plugin, { kinds = null } = {}) {
  if (!plugin) return;
  plugin._widgetLastUsedAt = Date.now();
  if (Array.isArray(kinds)) plugin._widgetLastUsedKinds = kinds;
  plugin._widgetUsageCache = null;
}
async function detectActiveWidgetUsage(plugin, { force = false } = {}) {
  const cfg = plugin?.settings;
  const host = plugin?.host;
  if (!cfg?.widgets || !host?.capabilities?.widgets) {
    return { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "disabled" };
  }
  if (!force && plugin._widgetUsageCache && Date.now() - plugin._widgetUsageCache.at < WIDGET_PROBE_CACHE_MS) {
    return plugin._widgetUsageCache.value;
  }
  const macOS = Boolean(host.isMacDesktop?.());
  const appInstalled = macOS ? Boolean(
    host.pathExists?.(host.expandHome?.("~/Applications/NautilusWidgets.app")) || host.pathExists?.("/Applications/NautilusWidgets.app")
  ) : false;
  const dir = plugin.widgetDir?.();
  const statePath = dir ? host.pathJoin?.(dir, WIDGET_STATE_FILE) : "";
  const state = statePath && typeof host.readJsonFile === "function" ? await host.readJsonFile(statePath, null).catch(() => null) : null;
  let value;
  if (state && typeof state === "object" && typeof state.active === "boolean") {
    const installed = macOS ? appInstalled : state.installed !== false;
    const kinds = Array.isArray(state.kinds) ? state.kinds.filter((k) => typeof k === "string" && k) : [];
    const updatedAt = Number(state.updatedAt) || 0;
    const fresh = !updatedAt || Date.now() - updatedAt <= WIDGET_ACTIVE_FRESH_MS;
    const active = Boolean(installed && state.active && fresh && (!Array.isArray(state.kinds) || kinds.length > 0));
    const needsBlockIds = active && (!Array.isArray(state.kinds) || kinds.some((k) => k === "main" || k === "doing"));
    value = { installed, active, needsBlockIds, kinds, source: "state" };
  } else if (macOS && !appInstalled) {
    value = { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "not-installed" };
  } else if (plugin._widgetLastUsedAt && Date.now() - plugin._widgetLastUsedAt <= WIDGET_ACTIVE_FRESH_MS) {
    const kinds = Array.isArray(plugin._widgetLastUsedKinds) ? plugin._widgetLastUsedKinds : [];
    const needsBlockIds = !kinds.length || kinds.some((k) => k === "main" || k === "doing");
    value = { installed: macOS ? appInstalled : true, active: true, needsBlockIds, kinds, source: "activity" };
  } else if (macOS && appInstalled) {
    let running = false;
    try {
      const res = await host.run?.("/usr/bin/pgrep", ["-x", "NautilusWidgetsExtension"], 2e3);
      running = res?.code === 0;
    } catch {
      running = false;
    }
    value = { installed: true, active: running, needsBlockIds: running, kinds: [], source: running ? "process" : "idle" };
  } else {
    value = { installed: false, active: false, needsBlockIds: false, kinds: [], reason: "no-client" };
  }
  plugin._widgetUsageCache = { at: Date.now(), value };
  return value;
}
async function tickWidgetExport(plugin) {
  const cfg = plugin.settings;
  if (!cfg.widgets || !plugin.host.capabilities.widgets) return;
  const usage = await detectActiveWidgetUsage(plugin);
  if (!usage.active) {
    if (!usage.installed) {
      if (typeof plugin.stopWidgetInbox === "function") plugin.stopWidgetInbox();
      else stopWidgetInboxWatcher(plugin);
    } else {
      plugin.ensureWidgetInbox?.();
    }
    return;
  }
  plugin.ensureWidgetInbox?.();
  if (plugin.inboxSoon) plugin.inboxSoon();
  const dir = plugin.widgetDir();
  if (!dir) return;
  const data = await buildWidgetClientSnapshot(plugin, { writeIds: usage.needsBlockIds, includeLive: false });
  const text = JSON.stringify(data, (k, v) => typeof v === "string" ? v.toWellFormed() : v);
  const file = plugin.host.pathJoin(dir, "widgets.json");
  if (plugin._widgetText === void 0) {
    plugin._widgetText = await plugin.host.readTextFile(file).catch(() => "");
  }
  if (text === plugin._widgetText) return;
  plugin._widgetText = text;
  await plugin.host.writeTextFile(file, text);
  plugin.widgetReload();
}
function triggerWidgetReload(plugin) {
  if (!plugin.host.isMacDesktop() || plugin._reloadT) return;
  const go = () => {
    plugin._reloadT = null;
    plugin._reloadAt = Date.now();
    plugin.host.triggerWidgetReload();
  };
  const wait = (plugin._reloadAt || 0) + 3e3 - Date.now();
  if (wait <= 0) go();
  else plugin._reloadT = setHostTimeout(go, wait);
}
async function createPlanNote(plugin, path) {
  plugin._planTried = path;
  try {
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    if (dir && !plugin.app.vault.getAbstractFileByPath(dir)) await plugin.app.vault.createFolder(dir);
    return await plugin.app.vault.create(path, planTemplate(plugin.today()));
  } catch (e) {
    console.error("[螺旋日程] 新建计划笔记失败", e);
    return null;
  }
}
async function assignWidgetIds(plugin, file, content, rows, items, dayKey) {
  const eol = String(content || "").includes("\r\n") ? "\r\n" : "\n";
  const all = splitLines(content), ids = /* @__PURE__ */ new Map();
  const v = plugin.journalView(file), cur = v ? v.editor.getCursor().line : -1;
  const auto = plugin.autoKeys(dayKey);
  const agent = new Set(items.filter((i) => isAutoTask(i, auto)).map((i) => i.line));
  let add = false;
  for (const { line } of rows) {
    const raw = all[line], m = raw != null && /\s\^([A-Za-z0-9-]+)\s*$/.exec(raw);
    if (m) {
      ids.set(line, m[1]);
      continue;
    }
    if (raw == null || line === cur || agent.has(line) || raw.includes("🤖")) continue;
    const id = "nw-" + Math.random().toString(36).slice(2, 8);
    all[line] = `${raw.replace(/\s+$/, "")} ^${id}`;
    ids.set(line, id);
    add = true;
  }
  if (add && !await plugin.writeJournal(file, content, all.join(eol))) return /* @__PURE__ */ new Map();
  return ids;
}
async function scanVaultTodos(plugin) {
  const cacheDir = plugin.localCacheDir();
  const cacheFile = plugin.host.capabilities.hasFs && cacheDir ? plugin.host.pathJoin(cacheDir, "todo-idx-v1.json") : "";
  if (!plugin._todoIdx) {
    plugin._todoIdx = /* @__PURE__ */ new Map();
    if (cacheFile) {
      const raw = await plugin.host.readJsonFile(cacheFile);
      if (raw && raw.v === 1 && Array.isArray(raw.entries)) {
        for (const [p, mtime, tasks] of raw.entries) plugin._todoIdx.set(p, { mtime, tasks: tasks || [] });
      }
    }
  }
  const idx = plugin._todoIdx, seen = /* @__PURE__ */ new Set();
  let dirty = false;
  for (const f of plugin.app.vault.getMarkdownFiles()) {
    seen.add(f.path);
    const c = idx.get(f.path);
    if (c && c.mtime === f.stat.mtime) continue;
    const meta = plugin.app.metadataCache?.getFileCache?.(f);
    if (!meta) continue;
    idx.set(f.path, { mtime: f.stat.mtime, tasks: meta.listItems ? openTasks(await plugin.app.vault.cachedRead(f)) : [] });
    dirty = true;
  }
  for (const k of [...idx.keys()]) if (!seen.has(k)) {
    idx.delete(k);
    dirty = true;
  }
  if (dirty && cacheFile && !plugin._todoSaving) {
    plugin._todoSaving = true;
    const payload = JSON.stringify({ v: 1, entries: [...idx].map(([p, v]) => [p, v.mtime, v.tasks]) });
    plugin.host.writeJsonFileAtomic(cacheFile, payload).catch(() => {
    }).finally(() => {
      plugin._todoSaving = false;
    });
  }
  return [...idx].filter(([, v]) => v.tasks.length).sort((a, b) => b[1].mtime - a[1].mtime);
}
function ensureWidgetInboxWatcher(plugin) {
  if (!plugin.host.capabilities.widgets || !plugin.settings?.widgets || plugin._stopInboxWatch) return;
  const root = plugin.widgetDir();
  if (!root) return;
  const dir = plugin.host.pathJoin(root, "inbox");
  plugin.host.mkdirp(dir).then(() => {
    if (!plugin.settings?.widgets || plugin._unloaded || plugin._stopInboxWatch) return;
    plugin._stopInboxWatch = plugin.host.watchDirectory(dir, () => plugin.inboxSoon?.());
  }).catch((e) => console.error("[螺旋日程] 看不了小组件的收件箱", e));
}
function stopWidgetInboxWatcher(plugin) {
  if (!plugin._stopInboxWatch) return;
  try {
    plugin._stopInboxWatch();
  } catch {
  }
  plugin._stopInboxWatch = null;
}
async function processWidgetInbox(plugin) {
  if (!plugin.settings.widgets || !plugin.host.capabilities.widgets || plugin._inboxBusy) return;
  const root = plugin.widgetDir();
  if (!root) return;
  const dir = plugin.host.pathJoin(root, "inbox");
  let names = [];
  try {
    names = (await plugin.host.readdir(dir)).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return;
  }
  if (!names.length) return;
  plugin._inboxBusy = true;
  const curVault = plugin.app.vault?.getName?.() || "";
  let handled = false;
  let refreshRequested = false;
  try {
    for (const n of names) {
      const p = plugin.host.pathJoin(dir, n);
      const cmd = await plugin.host.readJsonFile(p, null);
      if (!cmd) continue;
      if (cmd?.vault && curVault && cmd.vault !== curVault) continue;
      await plugin.host.unlink(p);
      handled = true;
      if (cmd?.kind === "refresh") refreshRequested = true;
      try {
        await plugin.widgetApply(cmd);
      } catch (e) {
        console.error("[螺旋日程] 小组件上点的没改成", cmd, e);
      }
    }
  } finally {
    plugin._inboxBusy = false;
    if (plugin._inboxAgain) {
      plugin._inboxAgain = false;
      plugin.inboxSoon?.();
    }
  }
  if (!handled) return;
  markWidgetUsed(plugin);
  plugin._widgetText = "";
  if (refreshRequested) await plugin.widgetTick?.();
  plugin.refreshCapacity();
  clearHostTimeout(plugin._inboxRefreshT);
  plugin._inboxRefreshT = setHostTimeout(() => {
    plugin._inboxRefreshT = null;
    if (!plugin._unloaded) plugin.refreshCapacity();
  }, 2500);
}
async function applyWidgetCommand(plugin, rawCmd) {
  if (!rawCmd || typeof rawCmd !== "object") return false;
  const curVault = plugin.app.vault?.getName?.() || "";
  if (rawCmd.vault && curVault && rawCmd.vault !== curVault) return false;
  if (rawCmd.kind === "refresh") return true;
  const cmd = normalizeWidgetInboxCommand(rawCmd);
  if (!cmd) return false;
  const cfg = plugin.settings, now = plugin.today().format("YYYY-MM-DD");
  if (cmd.kind === "todo") {
    const i = cmd.ref.indexOf(":");
    const f = plugin.app.vault.getAbstractFileByPath(cmd.ref.slice(i + 1));
    if (i < 0 || !isVaultFile(f) || !cmd.done) return false;
    await plugin.editFile(f, (lines) => {
      const base = lines.join("\n"), list = openTasks(base);
      const same = (tk) => tk.label.toWellFormed() === cmd.text;
      const hit = list.find((tk) => tk.line === +cmd.ref.slice(0, i) && same(tk)) || list.find(same);
      if (!hit) return 0;
      lines[hit.line] = todoDone(lines[hit.line]);
      return 1;
    });
    return true;
  }
  if (cmd.kind === "plan") {
    const f = plugin.app.vault.getAbstractFileByPath(cfg.widgetPlan);
    if (!isVaultFile(f)) return false;
    await plugin.editFile(f, (lines) => {
      const r = ganttOf(lines.join("\n")).find((x) => x.label === cmd.text);
      if (!r) return 0;
      lines[r.line] = planDone(lines[r.line], !!cmd.done, now);
      return 1;
    });
    return true;
  }
  const file = plugin.todayFile();
  if (!file || cmd.day !== now) return false;
  await plugin.editFile(file, (lines) => {
    const base = lines.join("\n");
    const parsed = parseJournal(base, cfg);
    let hit = null;
    if (cmd.kind === "main") {
      const mHit = mainOf(base).tasks.find((tk) => tk.label === cmd.text);
      if (mHit) hit = parsed.find((i) => i.line === mHit.line) || mHit;
    } else {
      const targetKey = workKey(cmd.text);
      hit = parsed.find((i) => isOwnDoingTask(i) && workKey(i.label) === targetKey) || parsed.find((i) => i.kind === "task" && i.state === "open" && workKey(i.label) === targetKey);
    }
    if (!hit) return 0;
    const nowStr = OB38.moment().format("HH:mm");
    const next = cmd.done ? hit.clock ? toKeyword(lines[hit.line], "DONE", nowStr, { hasClock: true }) : markDone(lines[hit.line], nowStr) : markUndone(lines[hit.line]);
    if (next === lines[hit.line]) return 0;
    lines[hit.line] = next;
    return 1;
  });
  return true;
}

// src/plugin/nautilus-spiral.js
var NautilusSpiral = class extends OB39.Plugin {
  get host() {
    if (!this._host) this._host = defaultHost;
    return this._host;
  }
  setHost(host) {
    this._host = host || defaultHost;
    return this._host;
  }
  get store() {
    if (!this._store) this._store = new SettingsStore(DEFAULTS);
    return this._store;
  }
  get journalQueue() {
    if (!this._journalQueue) this._journalQueue = new JournalWriteQueue();
    return this._journalQueue;
  }
  get agentDeckBridge() {
    if (!this._agentDeckBridge) {
      this._agentDeckBridge = new ObsidianAgentDeckBridge(
        () => this.agentDeck(),
        (dayKey, format) => {
          const d = OB39.moment(dayKey, format || this.settings?.format, true);
          return d.isValid() ? d.format("YYYY_MM_DD") : "";
        }
      );
    }
    return this._agentDeckBridge;
  }
  async saveData(data) {
    const payload = serializeSettingsPayload(data ?? this.settings, DEFAULTS);
    return super.saveData(payload);
  }
  async onload() {
    const loaded = await this.loadData();
    const mig = this.store.load(loaded, DEFAULTS);
    this.settings = this.store.settings;
    if (mig.meta.clearedLegacyWebhook && mig.meta.legacyWebhook) {
      const legacyWebhook = mig.meta.legacyWebhook;
      const hasKeychain = typeof this.app?.secretStorage?.getSecret === "function";
      if (hasKeychain && isValidDiscordWebhook(legacyWebhook) && !this.secret("discord-webhook")) {
        this.secret("discord-webhook", legacyWebhook);
      } else if (!hasKeychain && isValidDiscordWebhook(legacyWebhook)) {
        try {
          new OB39.Notice(t("plugin.legacy_discord_webhook_in_data"), 1e4);
        } catch {
        }
      }
    }
    if (mig.meta.needsSave) await this.saveData(this.settings);
    this.ensurePomodoro();
    this.applyColors();
    lucideWatch(this, window);
    this.registerEvent(this.app.workspace.on("window-open", (w) => {
      lucideWatch(this, w.win);
      this.applyColors(w.doc);
    }));
    getHooks().soundSamplesLoader?.(this.app);
    this.states = /* @__PURE__ */ new Map();
    this.pastDayCache = /* @__PURE__ */ new Map();
    this.cal = new MacCalendar(this.host);
    this.gcal = new GoogleCalendar({
      get: (id) => this.secret(`google-${id}`),
      set: (id, value) => this.secret(`google-${id}`, value),
      clientId: () => String(this.settings.googleClientId || "").trim(),
      http: async (req) => {
        const r = await OB39.requestUrl({ ...req, throw: false });
        let json = null;
        try {
          json = r.json;
        } catch {
        }
        return { status: r.status, json: json || {} };
      },
      open: (url) => this.host.openExternalUrl(url)
    }, this.host);
    this.core = {
      parseJournal,
      parseDuration,
      parseProgress,
      stripProgress,
      stripDuration,
      applyWork,
      workKey,
      schedule,
      fill,
      normalize
    };
    this.clientBridge = {
      schemaVersion: CLIENT_BRIDGE_SCHEMA_VERSION,
      dataDir: () => this.widgetDir(),
      cacheDir: () => this.localCacheDir(),
      snapshot: (opts = {}) => this.buildClientSnapshot({ writeIds: false, includeLive: true, ...opts }),
      applyCommand: (cmd) => this.widgetApply(cmd)
    };
    this.api = createNautilusSpiralApi(this, { schemaVersion: SETTINGS_SCHEMA_VERSION });
    this.saveSoon = OB39.debounce(() => this.saveData(this.settings), 1e3, true);
    this.journalDetect();
    this.refresh = OB39.debounce(() => {
      if (this.dragging || this._unloaded) return;
      this.views().forEach((v) => v.render());
      for (const embed of this.spiralEmbeds || []) embed.render();
    }, 300, true);
    this.pruneLogs();
    this.aiStorePath = `${this.manifest.dir}/ai-usage.json`;
    this.gameLogPath = `${this.manifest.dir}/game-log.json`;
    this.registerInterval(window.setInterval(() => this.pollGames(), 60 * 1e3));
    this.registerView(VIEW_TYPE, (leaf) => new SpiralView(leaf, this));
    this.registerView(REVIEW_VIEW_TYPE, (leaf) => new SpiralReviewView(leaf, this));
    this.registerSpiralEmbeds();
    this.addRibbonIcon("orbit", t("ai.nautilus_spiral"), () => this.activate());
    const formatCmdName = getHooks().commandNameFormatter || ((s) => s);
    for (const a of this.actions()) {
      const cmd = { id: a.id, name: formatCmdName(a.name) };
      if (a.editor) cmd.editorCallback = (editor, view) => a.run(editor, view);
      else if (a.when) cmd.checkCallback = (check) => {
        if (!a.when()) return false;
        if (!check) a.run();
        return true;
      };
      else cmd.callback = () => a.run();
      this.addCommand(cmd);
    }
    this.registerInterval(window.setInterval(
      () => this.checkStale().catch((e) => console.error("[螺旋日程] 检查 DOING 失败", e)),
      60 * 1e3
    ));
    this.registerObsidianProtocolHandler("nautilus-open", async (p) => {
      const f = this.app.vault.getAbstractFileByPath(p.note || "");
      if (!isVaultFile(f)) return;
      markWidgetUsed(this);
      const text = p.text ? await this.app.vault.cachedRead(f) : "";
      const W = (x) => String(x).toWellFormed();
      const same = (x) => p.kind === "doing" ? workKey(W(x.label)) === workKey(p.text) : W(x.label) === p.text;
      const cleanId = p.id ? String(p.id).replace(/[^\w-]/g, "") : "";
      const byId = cleanId && text ? findBlockIdLine(splitLines(text), cleanId) : -1;
      if (byId >= 0) return this.openLine(f, byId);
      const list = !text ? [] : p.kind === "plan" ? ganttOf(text) : p.kind === "todo" ? openTasks(text) : p.kind === "doing" ? parseJournal(text, this.settings).filter((i) => i.kind === "task") : mainOf(text).tasks;
      const hit = list.find((x) => same(x) && (p.line == null || x.line === +p.line)) || list.find(same);
      this.openLine(f, hit ? hit.line : 0);
    });
    this.setupWidgetInbox();
    this.settingTab = new SpiralSettings(this.app, this);
    this.addSettingTab(this.settingTab);
    this.setupStatusBar();
    this.registerEvent(this.app.workspace.on("shared:journal-policy-changed", (payload) => {
      if (payload && payload.from !== "nautilus-spiral" && payload.policy) {
        this.applySharedJournalPolicy(payload.policy, { from: payload.from });
      }
    }));
    this.registerEvent(this.app.workspace.on("file-open", (f) => {
      if (!isVaultFile(f) || !inJournalDir(f.path, this.settings.folder, this.settings.format)) return;
      const d = OB39.moment(this.journalKey(f), this.settings.format, true);
      if (!d.isValid()) return;
      const offset = d.startOf("day").diff(this.today(), "days");
      for (const v of this.views()) if (v.offset !== offset) v.go(offset);
    }));
    this._unloaded = false;
    this.registerEvent(this.app.vault.on("modify", (f) => this.onFileChange(f)));
    this.kw = /* @__PURE__ */ new Map();
    this.registerEvent(this.app.vault.on("modify", (f) => this.onAnyModify(f)));
    this.registerEditorExtension(this.kwLiveExtension());
    this.registerEditorExtension(this.priorityAutoExtension());
    this.registerEditorExtension(this.priorityBadgeExtension());
    this.registerEditorExtension(this.mainSliderExtension());
    this.registerEditorExtension(createWidgetIdHideExtension(this));
    this.registerPriorityPostProcessor();
    registerWidgetIdMarkdownPostProcessor(this);
    this.registerEvent(this.app.workspace.on("file-open", (f) => this.kwBaseline(f)));
    this.app.workspace.onLayoutReady(() => {
      this.app.workspace.iterateAllLeaves((l) => {
        if (l.view?.file) this.kwBaseline(l.view.file);
      });
    });
    this.registerEvent(this.app.vault.on("create", (f) => this.onFileChange(f)));
    this.registerEvent(this.app.workspace.on("agent-deck:sessions-changed", () => this.refresh()));
    const scheduleMinuteRefresh = () => {
      if (this._unloaded) return;
      this._minuteTimer = setHostTimeout(() => {
        if (this._unloaded) return;
        this.refresh();
        scheduleMinuteRefresh();
      }, msToNextMinute());
    };
    scheduleMinuteRefresh();
    this.registerInterval(window.setInterval(() => this.tickPomodoro(), 5 * 1e3));
    this.app.workspace.onLayoutReady(async () => {
      this.journalDetect();
      this.getJournalPolicy();
      this.tickPomodoro();
      const f = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
      if (isVaultFile(f)) {
        const { content } = await this.readEffectiveJournal(f, { live: false });
        this.observe(f, content, false);
      }
      const firstOpen = !this.settings.autoOpened;
      if (firstOpen) {
        this.settings.autoOpened = true;
        this.saveSoon();
        await this.activate(true, true);
      }
      this._startupTimer = setHostTimeout(async () => {
        this._startupTimer = null;
        if (this._unloaded) return;
        try {
          const needGuide = this.shouldAutoOpenWelcomeGuide();
          const todayFile = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
          const canOpenTodaySilently = isVaultFile(todayFile) || this.getJournalPolicy().configured;
          if (this.settings.openTodayOnStartup && (!needGuide || canOpenTodaySilently)) {
            await this.openToday(true);
          }
          if (needGuide) await this.maybeOpenWelcomeGuide();
          if (firstOpen || this.settings.revealOnStartup) await this.activate(false, true);
        } catch (e) {
          console.error("[螺旋日程] 启动页失败", e);
        }
      }, 600);
      if (this.settings.trackGames) {
        this._gameBootTimer = setHostTimeout(() => {
          this._gameBootTimer = null;
          if (!this._unloaded) this.pollGames().catch((e) => console.error("[螺旋日程] 游戏追踪", e));
        }, 2500);
      }
      if (!hostManagesPluginUpdates(this.app)) {
        this._updateCheckTimer = setHostTimeout(() => {
          this._updateCheckTimer = null;
          if (!this._unloaded) this.checkForUpdates({ manual: false }).catch(() => {
          });
        }, 12e3);
      }
    });
  }
  // ---- Companion Client Summaries ----
  async capacityText() {
    return buildCapacityText(this);
  }
  async telegramReport(title = t("ai.nautilus_spiral")) {
    return buildTelegramReport(this, title);
  }
  async spiralPng(offset = 0, px = 1080) {
    return renderSpiralPng(this, offset, px);
  }
  async tgSendWithSpiral(token, chatId, text, opts = { html: true }) {
    return sendTelegramWithSpiral(this, token, chatId, text, opts);
  }
  async dayTail(dayKey, items) {
    return buildDayTail(this, dayKey, items);
  }
  async markDay(kind, ms = Date.now()) {
    return markDayBoundary(this, kind, ms);
  }
  // ---- Actions & Quick Panel ----
  actions() {
    const list = [
      { id: "quick-panel", name: t("plugin.quick_panel_every_nautilus_spiral"), run: () => new QuickPanel(this.app, this).open(), hidden: true },
      { id: "status", name: t("plugin.status_now_doing_capacity_up"), run: () => this.showStatus() },
      { id: "doing-ai", name: t("plugin.agent_sessions_for_what_you"), run: () => this.showDoingAi() },
      ...getHooks().getExtraActions?.(this) || [],
      { id: "review", name: t("plugin.estimate_vs_actual_review"), run: () => this.showReview() },
      { id: "open", name: t("plugin.open_nautilus_spiral"), run: () => this.activate() },
      { id: "open-guide", name: t("plugin.open_nautilus_spiral_guide_example"), run: () => this.openWelcomeGuide() },
      ...!hostManagesPluginUpdates(this.app) ? [
        { id: "check-update", name: t("plugin.check_for_updates"), run: () => this.checkForUpdates({ manual: true }) }
      ] : [],
      {
        id: "insert-spiral-embed",
        name: t("plugin.insert_spiral_chart_into_daily"),
        editor: true,
        run: (editor, view) => {
          if (!this.spiralEmbedDate(view?.file)) {
            new OB39.Notice(t("plugin.open_a_daily_note_first"));
            return;
          }
          const line = editor.getCursor().line;
          editor.replaceRange("\n\n```nautilus-spiral\n```\n", { line, ch: editor.getLine(line).length });
        }
      },
      {
        id: "debug-spiral-labels",
        name: t("plugin.toggle_spiral_label_bounds"),
        hidden: true,
        run: () => {
          this.debugSpiralLabels = !this.debugSpiralLabels;
          this.views().forEach((v) => v.render({ force: true }));
        }
      },
      { id: "day-bounds", name: t("plugin.set_today_s_start_end"), run: () => new BoundsModal(this.app, this, this.today()).open() },
      { id: "open-today", name: t("plugin.open_today_s_daily_note"), run: () => this.openToday() },
      { id: "pomodoro-start", name: t("plugin.start_pomodoro_reserve_an_upcoming"), when: () => !this.settings.pomodoro?.active, run: () => this.startPomodoro() },
      { id: "pomodoro-stop", name: t("plugin.stop_current_pomodoro"), when: () => !!this.settings.pomodoro?.active, run: () => this.stopPomodoro(false, { ask: true }) },
      { id: "pomodoro-cursor", name: t("plugin.start_pomodoro_on_task_at"), editor: true, run: (editor, view) => this.startPomodoroAtCursor(editor, view) },
      {
        id: "calendar-refresh",
        name: t("plugin.reload_calendars_macos_calendar_google"),
        run: () => {
          this.cal?.cache?.clear?.();
          this.pastDayCache?.clear();
          if (this.gcal) this.gcal.cals = null;
          this.views().forEach((v) => v.render({ force: true }));
          for (const embed of this.spiralEmbeds || []) embed.render();
        }
      }
    ];
    return list;
  }
  hotkeyText(id) {
    const hm = this.app?.hotkeyManager;
    const full = `${this.manifest.id}:${id}`;
    const k = (hm?.customKeys?.[full] || hm?.getDefaultHotkeys?.(full) || [])[0];
    if (!k) return "";
    const mod = { Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Mod: "⌘", Meta: "⌘" };
    const order = ["Ctrl", "Alt", "Shift", "Mod", "Meta"];
    return [...k.modifiers].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((m) => mod[m] || m).join("") + ({ Enter: "↵", " ": "Space" }[k.key] || k.key.toUpperCase());
  }
  async showStatus() {
    new StatusModal(this.app, this, await this.statusData()).open();
  }
  async statusData() {
    return buildDayReviewStatusData(this);
  }
  async showDoingAi() {
    return showDoingAiModal(this);
  }
  async openReviewView({ mode, offset = 0 } = {}) {
    if (!this.app?.workspace) return null;
    const leaves = this.app.workspace.getLeavesOfType(REVIEW_VIEW_TYPE);
    const leaf = leaves[0] || this.app.workspace.getLeaf("tab");
    if (!leaf) return null;
    await leaf.setViewState({ type: REVIEW_VIEW_TYPE, active: true });
    const valid = (m) => m === "day" || m === "week" || m === "month";
    const resolvedMode = valid(mode) ? mode : valid(this.settings?.reviewDefaultMode) ? this.settings.reviewDefaultMode : "week";
    if (leaf.view instanceof SpiralReviewView) {
      leaf.view.mode = resolvedMode;
      leaf.view.offset = offset;
      await leaf.view.render();
    }
    this.app.workspace.revealLeaf(leaf);
    return leaf;
  }
  async showReview(mode, offset = 0) {
    return this.openReviewView({ mode, offset });
  }
  refreshReviewViews() {
    for (const leaf of this.app?.workspace?.getLeavesOfType?.(REVIEW_VIEW_TYPE) || []) {
      if (leaf.view instanceof SpiralReviewView) leaf.view.render({ keepScroll: true });
    }
  }
  reviewData() {
    if (!this._review || Date.now() - this._review.at > 6e5) {
      if (!this._reviewBusy) {
        this._reviewBusy = true;
        this.computeReview(this.settings.reviewDays || 30).then((data) => {
          const changed = JSON.stringify(data) !== JSON.stringify(this._review?.data);
          this._review = { at: Date.now(), data };
          if (changed) this.refresh();
        }).catch((e) => console.error("[螺旋日程] 预估复盘失败", e)).finally(() => {
          this._reviewBusy = false;
        });
      }
    }
    return this._review?.data || null;
  }
  async computeReview(days) {
    return computeEstimatedVsActualReview(this, days);
  }
  async computePeriodReview(mode = "week", offset = 0) {
    return computePeriodReviewDashboard(this, mode, offset);
  }
  // ---- Secrets & Keychain ----
  secret(id, value) {
    return accessPluginSecret(this, id, value);
  }
  // ---- Calendars & Journal Pipeline ----
  useMacCal() {
    return useMacCalendar(this);
  }
  useGoogleCal() {
    return useGoogleCalendar(this);
  }
  calendarFor(date) {
    return getCalendarForDate(this, date);
  }
  async loadCalendar(date, key) {
    return loadCalendarForDate(this, date, key);
  }
  withCalendar(items, date) {
    return mergeCalendarItems(this, items, date);
  }
  parsedSpiralJournal(path, content, cfg = this.settings) {
    return getParsedSpiralJournal(this, path, content, cfg);
  }
  prepareSpiralDay(file, date, opts) {
    return prepareSpiralDayData(this, file, date, opts);
  }
  async evaluateDay(opts) {
    return evaluateJournalDay(this, opts);
  }
  async resolveJournalMirrors(content, sourcePath = "") {
    return resolveJournalMirrorLines(this, content, sourcePath);
  }
  openItem(file, item, leaf) {
    return openSpiralItem(this, file, item, leaf);
  }
  // ---- DOING Limits & Notifications ----
  touch(key) {
    return touchDoingKey(this, key);
  }
  todayFile() {
    const f = this.app.vault.getAbstractFileByPath(this.journalPath(this.today()));
    return isVaultFile(f) ? f : null;
  }
  async enforce(file, content, prev) {
    return enforceDoingLimit(this, file, content, prev);
  }
  aiWork(lines, items, auto) {
    return isAiSubtreeTask(lines, items, auto);
  }
  async pause(file, tasks) {
    return pauseTasks(this, file, tasks);
  }
  async checkStale() {
    return checkStaleDoing(this);
  }
  async toDiscord(text) {
    return sendDiscordNotification(this, text);
  }
  notify(title, body, file, line, actions = {}) {
    return queueNotification(this, title, body, file, line, actions);
  }
  flushNotify() {
    return flushNotifications(this);
  }
  ding() {
    return playNotificationSound(this);
  }
  local(title, body, file, line, actions = {}) {
    return showLocalNotification(this, title, body, file, line, actions);
  }
  say(title, body, file, line) {
    return sayNotification(this, title, body, file, line);
  }
  // ---- Serialized Journal Read/Write ----
  async readLiveContent(file) {
    return readLiveJournalContent(this, file);
  }
  async readEffectiveJournal(file, opts) {
    return readEffectiveJournalContent(this, file, opts);
  }
  async editFile(file, fn) {
    return editJournalFile(this, file, fn);
  }
  async editTasks(path, keys, fn, hint) {
    return editJournalTasks(this, path, keys, fn, hint);
  }
  async setBounds(dayKey, kind, tm) {
    return setDayBounds(this, dayKey, kind, tm);
  }
  async applySchedule(next, label = "") {
    return applyDaySchedule(this, next, label);
  }
  // ---- AI Cache & Game Log ----
  async gameLog() {
    return readGameLogStore(this);
  }
  async pollGames(opts) {
    return pollActiveGames(this, opts);
  }
  stopGameWatcher() {
    stopSteamLogWatcher(this);
  }
  localCacheDir() {
    return this.host.appCacheDir();
  }
  aiCachePath() {
    const d = this.localCacheDir();
    return d ? this.host.pathJoin(d, "ai-files-v1.json.gz") : "";
  }
  aiCalendar(cfg = this.settings) {
    return aiCalendarSig(cfg);
  }
  aiBytesSig(ai) {
    return aiBytesSignature(ai);
  }
  aiCacheFields(src, dst) {
    return copyAiCacheFields(src, dst);
  }
  async loadAiCache(ai) {
    return loadAiFileCache(this, ai);
  }
  aiCachePayload(ai) {
    return buildAiCachePayload(ai);
  }
  prepAiCacheSave(ai) {
    return prepAiCacheSavePayload(ai);
  }
  saveAiCacheSync(ai) {
    return saveAiFileCacheSync(this, ai);
  }
  async saveAiCache(ai) {
    return saveAiFileCache(this, ai);
  }
  deckAiStore() {
    const snap = this.agentDeckBridge.getAiUsageSnapshot(this.settings.format);
    if (!snap) return null;
    this._deckAgentCatalog = snap.agents || {};
    return snap;
  }
  async aiUsage(opts = {}) {
    return getOrScanAiUsage(this, opts);
  }
  async scanAi() {
    return runAiUsageScan(this);
  }
  // ---- Status Bar & Mainline ----
  setupStatusBar() {
    return setupStatusBarItem(this);
  }
  tickStatus() {
    return tickStatusBar(this);
  }
  async refreshCapacity(opts = {}) {
    return refreshStatusCapacity(this, opts);
  }
  async mainTick() {
    return tickMainline(this);
  }
  async mainRecord(day) {
    return recordMainlineForDay(this, day);
  }
  mainNudge(file, M, key) {
    return nudgeMainline(this, file, M, key);
  }
  goalCheck(file, content, M = mainOf(content)) {
    return checkMainlineGoals(this, file, content, M);
  }
  askGoal(file, label, line = null) {
    return promptMainlineGoal(this, file, label, line);
  }
  mainHistory(date) {
    return getMainlineHistory(this, date);
  }
  // ---- Widget / Client Bridge ----
  widgetDir() {
    return this.host.appDataDir();
  }
  async buildClientSnapshot(opts = {}) {
    return buildWidgetClientSnapshot(this, opts);
  }
  async widgetTick() {
    return tickWidgetExport(this);
  }
  widgetReload() {
    return triggerWidgetReload(this);
  }
  async createPlan(path) {
    return createPlanNote(this, path);
  }
  async widgetIds(file, content, rows, items, dayKey) {
    return assignWidgetIds(this, file, content, rows, items, dayKey);
  }
  async widgetActiveUsage(opts = {}) {
    return detectActiveWidgetUsage(this, opts);
  }
  async todoScan() {
    return scanVaultTodos(this);
  }
  ensureWidgetInbox() {
    return ensureWidgetInboxWatcher(this);
  }
  stopWidgetInbox() {
    return stopWidgetInboxWatcher(this);
  }
  setupWidgetInbox() {
    if (!this.host.capabilities.widgets) return;
    this.inboxSoon = OB39.debounce(() => this.widgetInbox(), 250, true);
    this.ensureWidgetInbox();
    if (!this.settings.widgets) return;
    this.widgetInbox();
    this.registerInterval(window.setInterval(() => {
      if (this.settings.widgets) this.widgetInbox();
    }, 3e4));
  }
  async widgetInbox() {
    return processWidgetInbox(this);
  }
  async widgetApply(cmd) {
    return applyWidgetCommand(this, cmd);
  }
  async statusClick(ev) {
    return handleStatusBarClick(this, ev);
  }
  // ---- Clock Write-back ----
  queueClock(file, keys, hints = null) {
    return queueClockWriteback(this, file, keys, hints);
  }
  async flushClock(file, tries = 0) {
    return flushClockWriteback(this, file, tries);
  }
  // ---- Agent Deck Integration ----
  autoKeys(dayKey) {
    return extractAutoKeysFromState(this.deckState(dayKey));
  }
  agentDeck() {
    return this.app?.plugins?.plugins?.["agent-deck"] || null;
  }
  deckState(dayKey) {
    return this.agentDeckBridge?.getDayState(dayKey, this.settings.format) || {};
  }
  deckJournalBindings(dayKey, filePath) {
    return this.agentDeckBridge.getJournalBindings(dayKey, filePath, this.settings.format);
  }
  journalView(file) {
    return findJournalSourceView(this, file);
  }
  async readJournal(file) {
    return readJournalContent(this, file);
  }
  async _writeJournalUnlocked(file, base, next) {
    return writeJournalUnlocked(this, file, base, next);
  }
  async writeJournal(file, base, next) {
    return writeJournalContent(this, file, base, next);
  }
  autoClock(text, key, segs, opts = {}) {
    return upsertAutoClockLine(text, key, segs, this.settings, opts);
  }
  // ---- Views, Embeds, Journal Policy & Startup ----
  views() {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE).map((l) => l.view).filter((v) => v instanceof SpiralView);
  }
  spiralEmbedDate(file) {
    if (!isVaultFile(file) || file.extension !== "md" || !inJournalDir(file.path, this.settings.folder, this.settings.format)) return null;
    const date = OB39.moment(this.journalKey(file), this.settings.format, true);
    return date.isValid() ? date.startOf("day") : null;
  }
  registerSpiralEmbeds() {
    registerSpiralEmbedsPlugin(this);
  }
  journalDayCutoff() {
    return journalDayCutoff(this.settings);
  }
  today() {
    return getTodayMoment(this);
  }
  journalPath(m) {
    return getJournalPath(this, m);
  }
  journalKey(file) {
    return getJournalKey(this, file);
  }
  journalDetect() {
    return detectAndSyncJournalConfig(this);
  }
  journalSeed(d) {
    return getJournalSeed(this, d);
  }
  getOwnJournalPolicy() {
    return getOwnSpiralJournalPolicy(this);
  }
  getJournalPolicy() {
    return getEffectiveJournalPolicy(this);
  }
  async applySharedJournalPolicy(policy, opts = {}) {
    return applySharedSpiralJournalPolicy(this, policy, opts);
  }
  async updateJournalPolicy(patch = {}) {
    return updateSpiralJournalPolicy(this, patch);
  }
  async promptJournalPolicyIfNeeded(opts = {}) {
    return promptSpiralJournalPolicyIfNeeded(this, opts);
  }
  async journalInitialContent(d, path = "") {
    return buildJournalInitialContent(this, d, path);
  }
  async ensureTodayFile(opts = {}) {
    return ensureOrCreateTodayJournal(this, opts);
  }
  async ensureToday() {
    return ensureTodayJournal(this);
  }
  async activate(focus = true, forceLeft = false) {
    const leftSplit = this.app.workspace.leftSplit;
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    let leaf = leaves.find((l) => !leftSplit || l.getRoot?.() === leftSplit) || leaves[0];
    if (forceLeft && leaf && leftSplit && leaf.getRoot?.() !== leftSplit) {
      leaf.detach();
      leaf = null;
    }
    if (!leaf) {
      leaf = this.app.workspace.getLeftLeaf(false) || this.app.workspace.getLeftLeaf(true);
      if (!leaf) return null;
      await leaf.setViewState({ type: VIEW_TYPE, active: focus });
    }
    if (leftSplit?.collapsed) leftSplit.expand();
    if (focus) {
      this.app.workspace.revealLeaf(leaf);
    } else {
      const group = leaf.parent;
      if (group && typeof group.selectTab === "function") group.selectTab(leaf);
      else this.app.workspace.revealLeaf(leaf);
    }
    return leaf;
  }
  async openToday(reuse = false) {
    return openTodayJournal(this, reuse);
  }
  shouldAutoOpenWelcomeGuide() {
    return shouldAutoOpenGuide(this);
  }
  async maybeOpenWelcomeGuide() {
    if (this._unloaded || !this.shouldAutoOpenWelcomeGuide()) return false;
    return Boolean(await this.openWelcomeGuide({ refresh: true }));
  }
  async openWelcomeGuide(opts = {}) {
    return openWelcomeGuideNote(this, opts);
  }
  async checkForUpdates(opts = {}) {
    return checkPluginUpdates(this, opts);
  }
  promptUpdate(info) {
    return showUpdatePrompt(this, info);
  }
  getDebugInfo() {
    return buildPluginDebugInfo(this);
  }
  async copyDebugInfo() {
    return copyPluginDebugInfo(this);
  }
  // ---- File Observation & Editor Extensions ----
  async onFileChange(f) {
    return handleJournalFileChange(this, f);
  }
  observe(file, content, record) {
    return observeJournalTiming(this, file, content, record);
  }
  watchKeywords(file, content) {
    const cur = kwSnapshot(content), prev = this.kw.get(file.path);
    this.kw.delete(file.path);
    this.kw.set(file.path, cur);
    if (this.kw.size > 80) this.kw.delete(this.kw.keys().next().value);
    if (!prev) return;
    const changes = this.kwFresh(file.path, kwChanges(prev, cur));
    if (changes.length && changes.length <= 3) this.kwSound(kwCue(changes));
  }
  kwLiveExtension() {
    return createKwLiveExtension(this);
  }
  kwFresh(path, changes) {
    const now = Date.now(), heard = this.kwHeard || (this.kwHeard = /* @__PURE__ */ new Map());
    for (const [k, v] of heard) if (now - v.at > 6e4) heard.delete(k);
    return changes.filter((c) => {
      const k = path + "\n" + c.body, was = heard.get(k);
      heard.set(k, { to: c.to, at: now });
      return !(was && was.to === c.to);
    });
  }
  async onAnyModify(f) {
    if (!isVaultFile(f) || f.extension !== "md" || this.settings.uiSound === false) return;
    try {
      this.watchKeywords(f, await this.app.vault.cachedRead(f));
    } catch {
    }
  }
  async kwBaseline(f) {
    if (!isVaultFile(f) || f.extension !== "md" || this.kw.has(f.path) || this.settings.uiSound === false) return;
    try {
      this.kw.set(f.path, kwSnapshot(await this.app.vault.cachedRead(f)));
    } catch {
    }
  }
  mainSliderExtension() {
    return createMainSliderExtension(this);
  }
  hasExternalPriorityRender() {
    const plugins = this.app?.plugins;
    if (!plugins?.enabledPlugins?.has("logseq-style-tasks")) return false;
    return plugins.plugins?.["logseq-style-tasks"]?.settings?.formatTaskKeywords === true;
  }
  priorityAutoExtension() {
    return createPriorityAutoExtension(this);
  }
  priorityBadgeExtension() {
    return createPriorityBadgeExtension(this);
  }
  registerPriorityPostProcessor() {
    return registerPriorityMarkdownPostProcessor(this);
  }
  // ---- Sessions & Audio ----
  canOpenAgentConversation() {
    return Boolean(this.agentDeckBridge?.canOpenConversation?.());
  }
  openAgentConversation(sessionOrSid, agent = "claude") {
    const sess = typeof sessionOrSid === "string" ? { sid: sessionOrSid, agent } : { ...sessionOrSid || {}, sid: sessionOrSid?.sid || sessionOrSid?.sessionId, agent: sessionOrSid?.agent || agent };
    if (this.agentDeckBridge?.openConversation?.(sess)) return true;
    this.openAgentSession(sess.sid, sess.agent, sess);
    return false;
  }
  openAgentSession(sid, agent = "claude", session = null) {
    const deck = this.agentDeck();
    if (deck && typeof deck.openSessionBySid === "function") return deck.openSessionBySid(sid, agent);
    if (deck && typeof deck.openSession === "function") return deck.openSession(agent, sid, session?.app || "", session || void 0);
    if (agent === "claude") return this.openSession(sid);
    if (agent === "dsh") {
      return this.host.openExternalUrl(
        "dsh://open",
        (e) => new OB39.Notice(t("plugin.can_t_open_the_claude") + (e?.message || e))
      );
    }
    if (agent === "codex" && sid) {
      const cmd = buildTerminalResumeCommand("codex", sid, session?.cwd, this.host.platform());
      if (this.host.capabilities?.terminalLaunch) return this.host.openInTerminal(cmd, session?.cwd);
      Promise.resolve(this.host.writeClipboard(cmd)).then((ok) => {
        if (ok) new OB39.Notice(t("modals.copied") + cmd);
      }).catch(() => {
      });
      return true;
    }
    if (sid) {
      Promise.resolve(this.host.writeClipboard(sid)).then((ok) => {
        if (ok) new OB39.Notice(t("modals.copied") + sid);
      }).catch(() => {
      });
      return true;
    }
    return false;
  }
  openSession(sid) {
    if (!sid || !/^[0-9a-f-]{36}$/i.test(sid)) return;
    this.host.openExternalUrl(
      `claude://resume?session=${sid}`,
      (e) => new OB39.Notice(t("plugin.can_t_open_the_claude") + (e?.message || e))
    );
  }
  sound(name) {
    if (this.settings.uiSound !== false && document.hasFocus()) blip(name);
  }
  kwSound(name) {
    if (this.app.plugins?.enabledPlugins?.has("logseq-style-tasks")) return;
    this.sound(name);
  }
  // ---- Pomodoro ----
  ensurePomodoro() {
    return ensurePomodoroState(this);
  }
  async setPomodoroPreset(preset) {
    return setPomodoroPresetState(this, preset);
  }
  async setPomodoroCustom(val) {
    return setPomodoroCustomMinutes(this, val);
  }
  async activeDoingTaskRef(dayKey) {
    return findActiveDoingTaskRef(this, dayKey);
  }
  async recordPomodoroWork(active, endMs) {
    return recordPomodoroWorkSpan(this, active, endMs);
  }
  async startPomodoro(minutes = null, taskSpec = null) {
    return startPomodoroSession(this, minutes, taskSpec);
  }
  async startPomodoroAtCursor(editor, view) {
    return startPomodoroSessionAtCursor(this, editor, view);
  }
  async resumePomodoroDoing(taskRef, dayKey = this.today().format(this.settings.format)) {
    return resumePomodoroDoingState(this, taskRef, dayKey);
  }
  async stopPomodoro(completed = false, opts = {}) {
    return stopPomodoroSession(this, completed, opts);
  }
  tickPomodoro() {
    return tickPomodoroTimer(this);
  }
  async completePomodoro(active) {
    return completePomodoroSession(this, active);
  }
  async setPomodoroTaskKeyword(taskRef, kw) {
    return setPomodoroTaskKeywordState(this, taskRef, kw);
  }
  async completePomodoroTask(taskRef) {
    return this.setPomodoroTaskKeyword(taskRef, "DONE");
  }
  async pausePomodoroTask(taskRef) {
    return this.setPomodoroTaskKeyword(taskRef, "PAUSED");
  }
  async openPomodoroTask(taskRef) {
    return openPomodoroTaskLine(this, taskRef);
  }
  // ---- Housekeeping & Lifecycle ----
  pruneLogs() {
    return pruneStoredLogs(this);
  }
  async openLine(file, line, leaf) {
    const view = leaf?.view;
    if (view?.file === file && view?.getMode?.() === "source" && view.editor) {
      const pos = { line, ch: 0 };
      view.editor.setCursor(pos);
      view.editor.scrollIntoView({ from: pos, to: pos }, true);
      view.editor.focus();
      return;
    }
    await (leaf || this.app.workspace.getLeaf(false)).openFile(file, { eState: { line } });
  }
  applyColors(doc = document) {
    for (const k in COLORS) {
      const v = (this.settings.colors || {})[k];
      if (v) doc.body.style.setProperty(`--naut-c-${k}`, v);
      else doc.body.style.removeProperty(`--naut-c-${k}`);
    }
  }
  onunload() {
    this._unloaded = true;
    stopSteamLogWatcher(this);
    this.refresh?.cancel?.();
    this.stopWidgetInbox?.();
    for (const embed of this.spiralEmbeds || []) embed.unload();
    clearHostTimeout(this._reloadT);
    clearHostTimeout(this._widgetBootT);
    clearHostTimeout(this._startupTimer);
    clearHostTimeout(this._gameBootTimer);
    clearHostTimeout(this._updateCheckTimer);
    clearHostTimeout(this._inboxRefreshT);
    clearHostTimeout(this._nqTimer);
    clearHostTimeout(this._clockTimer);
    clearHostTimeout(this._minuteTimer);
    if (typeof document !== "undefined") {
      document.querySelectorAll(".naut-dot-tip").forEach((el) => el.remove());
      if (document.body) {
        for (const k in COLORS) document.body.style.removeProperty(`--naut-c-${k}`);
      }
    }
    if (this._ai) this.saveAiCacheSync(this._ai);
  }
};

// src/entry-public.js
var core = {
  detectJournal,
  formatRegex,
  openTasks,
  todoDone,
  mainOf,
  mainTask,
  markMain,
  mainNext,
  mainPips,
  MAIN_MAX,
  GAME_MARK,
  GAME_LOG_V,
  extractNonSteamKeywords,
  extractSteamFolderName,
  findExistingGameLine,
  formatGameJournalLine,
  hasNonSteamPollingConfig,
  mergeGameDays,
  parseSteamAppManifest,
  parseSteamGameProcessLog,
  parseSteamTimestamp,
  parseSteamVdfLibraryPaths,
  splitGameSessionsByDay,
  upsertGameJournalLines,
  CLOCK_WRITE_STATUSES,
  TERMINAL_DROP_KW_RE,
  findDroppedTerminalTasks,
  isAiSubtreeTask,
  isAutoKey,
  isStaleStartStamp,
  reconcileObservedTiming,
  reconcileStaleDoingTasks,
  resolveStopMinute,
  resolveTaskActualMinutes,
  resolveTaskWorkSegments,
  selectDoingOverflowVictims,
  settleDoneTasks,
  shouldWriteClockOnKeyword,
  upsertAutoClockLine,
  upsertManualActualTimeLine,
  upsertManualActualTimeLines,
  ganttOf,
  goalUnder,
  insertGoalLine,
  findDirectChildIndent,
  checkboxToKw,
  classifyTaskKw,
  shouldInheritAncestorState,
  isCarriedOverLabel,
  resolveEffectiveClock,
  resolveTaskSpentMinutes,
  hasRecordedTaskWork,
  WIDGET_BLOCK_ID_RE,
  findBlockIdLine,
  isWidgetBlockId,
  isActiveDoingTask,
  isOwnDoingTask,
  resolveTaskOwner,
  formatDoneTaskTime,
  clipWorkedToMinute,
  widgetBlockIdRanges,
  redirectHiddenWidgetIdTransaction,
  withProgress,
  stripProgress,
  stripDuration,
  stripProgressClean,
  stepProgressLine,
  advanceProgressLine,
  stripLinkUrls,
  ENG_RANGE_RE,
  parseEnglishRange,
  parseEnglishSingle,
  MIRROR_EMBED_RE,
  parseMirrorEmbed,
  applyMirrorLines,
  markDone,
  markUndone,
  planDone,
  parseHourClock,
  fmtHourClock,
  parseScheduleHour,
  fmtScheduleHour,
  formatScheduleDesc,
  sanitizeCustomPresets,
  allSchedulePresets,
  matchSchedulePreset,
  computeSpiralBounds,
  resolveDayBounds,
  parseActualTimeInput,
  parseClockInput,
  resolveBoundInput,
  clock,
  clockDay,
  clockRange,
  dur,
  SCHEDULE_PRESETS,
  EXPERIENCE_PRESETS,
  matchExperiencePreset,
  scheduleConflictHint,
  isScheduledTask,
  isCountedDoneTask,
  markOwner,
  parseJournal,
  parseDuration,
  parseProgress,
  applyWork,
  workKey,
  schedule,
  fill,
  fillAfter,
  normalize,
  toDoing,
  toDone,
  toTodo,
  toPaused,
  toKeyword,
  taskPriority,
  toPriority,
  compilePriorityMarkers,
  hasPriorityMarker,
  stripPriorityMarkers,
  prioShort,
  expandPriorityLine,
  findPriorityTokens,
  cycleUpNextStatus,
  UP_NEXT_MENU_GROUPS,
  UP_NEXT_PRIORITY_ITEMS,
  subtree,
  DEFAULTS,
  REMOVED_SETTINGS,
  AiUsage,
  aiOn,
  aiPick,
  aiProject,
  aiAgentName,
  aiAgentColor,
  dayAgentKeys,
  fmtTok,
  projectAiDay,
  unionMin,
  capacity,
  capSummary,
  pastGaps,
  isAutoTask,
  isUntimedDoneTask,
  resolveDoneTaskActualMinutes,
  formatTaskDur,
  formatTaskTip,
  dayReview,
  extractEstimateRows,
  parseClock,
  GoogleCalendar,
  kwSnapshot,
  kwChanges,
  kwCue,
  kwLine,
  kwLineChange,
  aiStep,
  todoOf,
  tokUsed,
  linkLine,
  parseLink,
  linkUnder,
  SOUNDS,
  aiSegmentSessions,
  aiHoverSession,
  resolveTaskAgentSessions,
  KW_STATUS,
  DECK_STATE_STATUS,
  taskStatus,
  statusCls,
  pomoMinutes,
  pomoTimeRange,
  pomoSplit,
  pomoFormatLeft,
  displayWidth,
  truncDisplay,
  msToNextMinute,
  formatSpiralLabel,
  layoutSpiralLabels,
  computeSpiralViewBox,
  resolveSpiralLabelPolicy,
  computeSpiralLabelScale,
  nearestSpiralMinute,
  suggestSlotRange,
  formatSpiralEntryLine,
  appendJournalEntryLine,
  pastDayComputeSig,
  pastDayRenderSig,
  isPastDate,
  taskPinKey,
  getPinnedTaskKeys,
  isTaskPinned,
  togglePinnedTask,
  clearPinnedTasks,
  partitionPinnedRows,
  SpiralView,
  SpiralReviewView,
  SpiralSettings,
  bindAgentArcHover,
  createHoverController,
  REVIEW_REASONS,
  resolveReviewReasons,
  resolveReviewReasonLabel,
  defaultReviewAiPrompt,
  extractCats,
  calibratedEstimate,
  correlateDayAgentSessions,
  computeHourlyConcurrency,
  buildPeriodReview,
  formatReviewMarkdown,
  formatReviewAiPrompt,
  summarizeEstimateRows,
  SPIRAL_DEFAULT_JOURNAL_POLICY,
  normalizeSpiralJournalPolicy,
  spiralExtractHeadings,
  expandSpiralTemplateVars,
  detectObsidianDailyTemplatePath,
  WELCOME_GUIDE_FLOOR,
  WELCOME_GUIDE_PATH,
  parseVersionTuple,
  compareVersionTuple,
  shouldAutoOpenWelcomeGuide,
  buildWelcomeGuideMarkdown,
  isValidDiscordWebhook,
  GITHUB_REPO_URL,
  GITHUB_WIKI_URL,
  GITHUB_ISSUES_URL,
  ROADMAP_URL,
  RELEASES_API_URL,
  RELEASES_PAGE_URL,
  UPDATE_CHECK_INTERVAL_MS,
  normalizeVersion,
  compareVersions,
  isNewerVersion,
  shouldAutoCheckUpdate,
  shouldPromptUpdate,
  checkLatestRelease,
  buildSanitizedDebugInfo,
  isDesktop,
  isMacDesktop,
  normPath,
  pathBase,
  isAbsPath,
  quoteShellPath,
  writeClipboard,
  splitLines,
  stripCr,
  parseChipTokens,
  mergeChipValues,
  formatChipList,
  appCacheDir,
  appDataDir,
  openExternalUrl,
  openInTerminal,
  resolvePlatformName,
  buildTerminalResumeCommand,
  buildWindowsTerminalArgs,
  matchGameProcesses,
  needsWindowsFullProcessPaths,
  parseDshPortLines,
  parseWindowsTasklistCsv,
  dshApiPorts,
  buildSpiralScene,
  describePlaybackMoment,
  JournalWriteQueue,
  SettingsStore,
  SETTINGS_SCHEMA_VERSION,
  STATE_KEYS,
  migrateSettingsPayload,
  serializeSettingsPayload,
  HostAdapter,
  defaultHost,
  createHostCapabilities,
  discoverSteamRoot,
  readSteamAppNames,
  readSteamGameLog,
  readGameLogStore,
  pollActiveGames,
  ensureSteamLogWatcher,
  stopSteamLogWatcher,
  AgentDeckAdapter,
  ObsidianAgentDeckBridge,
  ReadOnlySnapshotAgentDeckAdapter,
  buildAgentDeckReadOnlySnapshot,
  extractAutoKeysFromState,
  TODAY_API_CONTRACT,
  WIDGETS_JSON_SCHEMA,
  JOURNAL_MARKERS,
  CLIENT_BRIDGE_SCHEMA_VERSION,
  WIDGETS_SCHEMA_VERSION,
  validateWidgetSnapshot,
  normalizeWidgetInboxCommand,
  computeLogicalTodayDate,
  formatLogicalToday,
  extractAdClockIds,
  extractBlockId,
  PLUGIN_API_VERSION,
  PLUGIN_API_METHODS,
  buildPomodoroSummary,
  createNautilusSpiralApi,
  isVaultFile,
  isMarkdownView,
  T,
  t,
  isZh,
  getLocale,
  setLocale,
  normalizeLocale,
  getMessages,
  registerMessages,
  getHooks,
  createDefaults,
  getSchedulePresets,
  getExperiencePresets,
  getColors,
  getReviewReasons,
  StatusModal,
  ActualTimeModal,
  AiSessionsModal,
  BoundsModal,
  SchedulePresetModal,
  GoalModal,
  PomodoroDoneModal,
  QuickPanel,
  SpiralJournalSetupModal,
  VaultTemplatePickerModal
};
NautilusSpiral.core = core;
var entry_public_default = NautilusSpiral;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  core
});

if (module.exports && module.exports.default) { const __core = module.exports.core || module.exports.default.core; module.exports = module.exports.default; if (__core) module.exports.core = __core; }
