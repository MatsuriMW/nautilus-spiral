import { splitList } from "./path-utils.js";

const COMPOUND_SURNAMES = [
  "欧阳", "司马", "上官", "诸葛", "夏侯", "东方", "皇甫", "尉迟",
  "公孙", "慕容", "长孙", "宇文", "司徒", "司空", "端木",
];

// Common Chinese family names used for context-cued full names, nicknames, and Surname+Title.
const SINGLE_SURNAMES = new Set([
  "赵", "钱", "孙", "李", "周", "吴", "郑", "王", "冯", "陈", "褚", "卫", "蒋", "沈", "韩", "杨",
  "朱", "秦", "尤", "许", "何", "吕", "施", "张", "孔", "曹", "严", "华", "金", "魏", "陶", "姜",
  "戚", "谢", "邹", "喻", "柏", "水", "窦", "章", "云", "苏", "潘", "葛", "奚", "范", "彭", "郎",
  "鲁", "韦", "昌", "马", "苗", "凤", "花", "方", "俞", "任", "袁", "柳", "酆", "鲍", "史", "唐",
  "费", "廉", "岑", "薛", "雷", "贺", "倪", "汤", "滕", "殷", "罗", "毕", "郝", "邬", "安", "常",
  "乐", "于", "时", "傅", "皮", "卞", "齐", "康", "伍", "余", "元", "卜", "顾", "孟", "平", "黄",
  "和", "穆", "萧", "尹", "姚", "邵", "湛", "汪", "祁", "毛", "禹", "狄", "米", "贝", "明", "臧",
  "计", "伏", "成", "戴", "谈", "宋", "茅", "庞", "熊", "纪", "舒", "屈", "项", "祝", "董", "梁",
  "杜", "阮", "蓝", "闵", "席", "季", "麻", "强", "贾", "路", "娄", "江", "童", "颜", "郭", "梅",
  "盛", "林", "刁", "钟", "徐", "邱", "骆", "高", "夏", "蔡", "田", "樊", "胡", "凌", "霍", "虞",
  "万", "支", "柯", "管", "卢", "莫", "房", "裘", "缪", "干", "解", "应", "宗", "丁", "宣", "邓",
  "郁", "单", "杭", "洪", "包", "诸", "左", "石", "崔", "吉", "龚", "程", "嵇", "邢", "陆", "荣",
  "翁", "荀", "羊", "惠", "甄", "曲", "家", "封", "芮", "储", "靳", "汲", "邴", "糜", "松", "井",
  "段", "富", "巫", "乌", "焦", "巴", "弓", "牧", "隗", "山", "谷", "车", "侯", "宓", "蓬", "全",
  "郗", "班", "仰", "秋", "仲", "伊", "宫", "宁", "仇", "栾", "暴", "甘", "厉", "戎", "祖", "武",
  "符", "刘", "景", "詹", "束", "龙", "叶", "幸", "司", "韶", "郜", "黎", "蓟", "薄", "印", "宿",
  "白", "怀", "蒲", "邰", "从", "鄂", "索", "咸", "籍", "赖", "卓", "蔺", "屠", "蒙", "池", "乔",
  "阴", "胥", "能", "苍", "双", "闻", "莘", "党", "翟", "谭", "贡", "劳", "逄", "姬", "申", "扶",
  "堵", "冉", "宰", "郦", "雍", "桑", "桂", "濮", "牛", "寿", "通", "边", "扈", "燕", "冀", "浦",
  "尚", "农", "温", "别", "庄", "晏", "柴", "瞿", "阎", "充", "慕", "连", "茹", "习", "宦", "艾",
  "鱼", "容", "向", "古", "易", "慎", "戈", "廖", "庾", "终", "暨", "居", "衡", "步", "都", "耿",
  "满", "弘", "匡", "国", "文", "寇", "广", "禄", "阙", "东", "欧", "利", "师", "巩", "聂", "晁",
  "勾", "敖", "融", "冷", "訾", "辛", "阚", "那", "简", "饶", "空", "曾", "毋", "沙", "养", "鞠",
  "须", "丰", "巢", "关", "蒯", "相", "查", "后", "荆", "红", "游", "竺", "权", "逯", "盖", "益",
  "桓", "公", "魏", "楚", "肖", "涂", "樊",
]);

const SINGLE_SURNAME_ALT = [...SINGLE_SURNAMES].join("");
const COMPOUND_SURNAME_ALT = COMPOUND_SURNAMES.join("|");

const TITLES_ALT = [
  "工程师", "老师", "经理", "主任", "院长", "教授", "博士", "医生", "大夫", "律师",
  "总监", "主管", "厂长", "局长", "科长", "校长", "会长", "部长", "组长", "队长",
  "班长", "同学", "先生", "女士", "小姐", "师傅", "学长", "学姐", "学弟", "学妹",
  "师兄", "师姐", "大佬", "太太", "总", "哥", "姐", "叔", "姨", "伯", "嫂",
].join("|");

const KINSHIP_TITLES = new Set(["哥", "姐", "叔", "姨", "伯", "嫂"]);
const SURNAME_TITLE_RE = new RegExp(`(${COMPOUND_SURNAME_ALT}|[${SINGLE_SURNAME_ALT}])(${TITLES_ALT})`, "g");

const NICK_BLACKLIST = new Set([
  "小红书", "小程序", "小组件", "小老板", "小问题", "小故事", "小时", "小说", "小学", "小节",
  "小组", "小结", "小计", "小心", "小钱", "小金", "小车", "小马", "小牛", "小羊", "小狗", "小猫",
  "小白", "小黑", "小黄", "小青", "小蓝", "小紫", "小绿", "小方", "小周", "小段", "小唐",
  "老问题", "老版本", "老朋友", "老同学", "老同事", "老家", "老公", "老婆", "老妈", "老爸",
  "老师", "老板", "老旧", "老早", "老实", "老是", "老人", "老化", "老友", "老套", "老黄",
  "老白", "老钱", "阿弥", "阿姨", "阿公", "阿婆", "阿妈", "阿爸",
]);

const CN_STOPWORDS = new Set([
  "大家", "团队", "客户", "朋友", "家人", "同事", "同学", "老师", "老板", "领导", "产品", "设计",
  "开发", "前端", "后端", "测试", "运营", "甲方", "乙方", "对方", "自己", "别人", "他人", "官方",
  "客服", "物业", "医生", "律师", "买家", "卖家", "用户", "全员", "众人", "群友", "网友", "读者",
  "粉丝", "方案", "方法", "方向", "方式", "方便", "方面", "文章", "文档", "文案", "文本", "文件",
  "文字", "文化", "文明", "周报", "周末", "周期", "周会", "周一", "周二", "周三", "周四", "周五",
  "周六", "周日", "高效", "高频", "高级", "高光", "高亮", "高清", "高考", "高度", "高速", "高手",
  "高原", "程序", "程度", "流程", "项目", "事项", "选项", "历史", "史料", "时间", "时代", "时刻",
  "时尚", "范围", "规范", "示范", "管理", "管道", "支持", "支付", "分支", "解决", "解析", "理解",
  "检查", "排查", "查询", "安排", "安装", "安全", "安静", "对齐", "健康", "容易", "交易", "实施",
  "应该", "应用", "响应", "宣传", "单独", "单元", "清单", "账单", "包含", "包装", "打包", "左侧",
  "左右", "颜色", "危险", "路径", "路线", "强调", "增强", "加强", "关于", "对于", "基于", "处于",
  "属于", "由于", "等于", "允许", "或许", "曾经", "余额", "余量", "其余", "回顾", "照顾", "严格",
  "严重", "房间", "房子", "经验", "经常", "已经", "干扰", "干活", "任务", "任何", "任意", "常规",
  "常见", "日常", "万一", "段落", "阶段", "雷区", "白天", "白屏", "空白", "金融", "金句", "金额",
  "陆续", "登录", "逻辑", "如何", "森林", "马上", "毛病", "钱包", "黄色", "去黄", "叶片", "时钟",
  "番茄钟", "分钟", "蓝图", "蓝牙", "蓝色", "家庭", "家长", "伙伴", "古德哈特", "古德",
  "总结", "总计", "总体", "总共", "总量", "总额", "代码", "接口", "需求", "季度", "每日", "每周",
  "版本", "技术", "市场", "销售", "财务", "法务", "人事", "行政", "本周", "今日", "昨天", "明天",
  "上午", "下午", "晚上", "周总结", "陈总共", "全部", "完整", "完善", "核对", "改写", "掌握",
  "评估", "生成", "审查", "定稿", "规划", "汇报", "复盘", "评审", "讨论", "沟通", "对接", "同步",
  "进度", "结果", "情况", "状态", "安排", "计划", "细节", "内容",
]);

const STRUCTURAL_GIVEN_CHARS = new Set([..."的了着过在是有不没很太最更也都就还再又被把让往从到为因所但而且或并及这那哪什怎谁"]);

const CN_CUES = [
  "发消息给", "打电话给", "回消息给", "回微信给", "介绍给", "推荐给", "同步给",
  "发给", "转给", "交给", "还给", "借给", "约见", "联系", "对接", "沟通", "回复",
  "汇报", "拜访", "致电", "私信", "通知", "提醒", "感谢", "采访", "面试", "辅导",
  "咨询", "委托", "问问", "找找",
  "和", "跟", "与", "同", "找", "约", "给", "向", "帮", "替", "陪", "带", "接",
  "送", "见", "请", "问", "催", "等",
];

const STRONG_TRUNC_CUES = new Set(["见", "找", "约", "给", "陪", "联系", "对接", "致电", "私信", "发给", "转给", "跟", "和"]);

// Prevent 1-char cues from splitting common compound words (e.g. "同步" -> cue "同" + "步...")
const CUE_SKIP_NEXT = {
  同: new Set([..."步时样意感行伴胞"]),
  问: new Set([..."题答号诊"]),
  等: new Set([..."待于候级号"]),
  约: new Set([..."定束谈"]),
  接: new Set([..."受收口近入"]),
  请: new Set([..."求假示"]),
  带: new Set([..."来领动宽"]),
  见: new Set([..."面解识效"]),
  催: new Set([..."促化眠"]),
  帮: new Set([..."助忙手"]),
  替: new Set([..."代换补"]),
  给: new Set([..."予力"]),
};

const CN_BOUNDARY_WORDS = [
  "1:1", "1on1", "1-on-1",
  "开会", "吃饭", "午饭", "晚饭", "早饭", "聚餐", "喝茶", "咖啡", "沟通", "对接",
  "同步", "确认", "汇报", "讨论", "通话", "电话", "视频", "语音", "见面", "约会",
  "复盘", "评审", "联调", "对焦", "面试", "辅导", "答疑", "交接", "协作", "合作",
  "协商", "商量", "商议", "请教", "咨询", "拜访", "看病", "复诊", "散步", "逛街",
  "运动", "打球", "跑步", "健身", "游玩", "旅行", "出差", "签字", "审批", "报销",
  "请假", "反馈", "建议", "需求", "方案", "消息", "微信", "邮件", "问题", "进度",
  "文档", "资料", "合同", "报价", "账单", "照片", "礼物", "快递", "录音", "采访",
  "访谈", "一起", "一块",
  "的", "了", "在", "去", "来", "说", "聊", "谈", "讲", "问", "回", "复", "看",
  "吃", "喝", "玩", "买", "做", "写", "改", "发", "转", "交", "签", "过", "碰",
  "对", "开", "参", "同", "并", "及", "和", "跟", "与", "要",
];

const CN_LEADING_SUFFIXES = [
  "1:1", "1on1", "1-on-1", "同步", "开会", "会议", "沟通", "对接", "讨论", "复盘",
  "评审", "访谈", "采访", "面试", "通话", "电话", "汇报", "反馈", "约饭", "聚餐",
  "吃饭", "喝咖啡", "联调", "对焦", "辅导", "答疑", "交接", "签字", "聊",
];

const CN_BOUNDARY_RE = new RegExp(
  `^(?:$|\\s|[、，,;；:：/·|()（）[\\]【】""''!?！？—-]|…|\\.\\.\\.|${CN_BOUNDARY_WORDS.join("|")})`,
  "i",
);

const CN_CHAR_RE = /^[\u4e00-\u9fff]$/;

const EN_STOPWORDS = new Set([
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "mon", "tue", "wed", "thu", "fri", "sat", "sun",
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december",
  "jan", "feb", "mar", "apr", "jun", "jul", "aug", "sep", "sept", "oct", "nov", "dec",
  "claude", "codex", "antigravity", "deepseek", "workbuddy", "obsidian", "nautilus",
  "spiral", "agent", "deck", "card", "walk", "team", "product", "design", "review",
  "api", "pr", "ui", "ux", "qa", "pm", "hr", "it", "ai", "ok", "bug", "fix",
  "plan", "task", "todo", "doing", "done", "note", "notes", "doc", "docs",
  "draft", "spec", "test", "tests", "release", "build", "sync", "meeting", "call",
  "client", "customer", "user", "users", "project", "feature", "update", "report",
  "morning", "afternoon", "evening", "today", "tomorrow", "yesterday", "week", "month",
  "google", "apple", "mac", "macos", "windows", "linux", "github", "linear", "slack",
  "discord", "telegram", "wechat", "zoom", "figma", "notion", "chrome",
]);

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isCnChar(ch) {
  return Boolean(ch) && CN_CHAR_RE.test(ch);
}

function isAsciiWord(s) {
  return /^[A-Za-z0-9_.\s-]+$/.test(s) && /[A-Za-z0-9]/.test(s);
}

function isValidCnName(candidate, surnameLen) {
  if (candidate.includes("某") || CN_STOPWORDS.has(candidate)) return false;
  const given = candidate.slice(surnameLen);
  if (!given) return false;
  for (const ch of given) {
    if (!isCnChar(ch) || STRUCTURAL_GIVEN_CHARS.has(ch)) return false;
  }
  return true;
}

function matchCnFullNameAt(str, idx, { allowTruncated = false } = {}) {
  const rest = str.slice(idx);
  if (!rest) return null;
  let surnameLen = 0;
  for (const cs of COMPOUND_SURNAMES) {
    if (rest.startsWith(cs)) {
      surnameLen = cs.length;
      break;
    }
  }
  if (!surnameLen && SINGLE_SURNAMES.has(rest[0])) {
    surnameLen = 1;
  }
  if (!surnameLen) return null;

  const shortLen = surnameLen + 1;
  if (rest.length >= shortLen && isCnChar(rest[shortLen - 1])) {
    const candShort = rest.slice(0, shortLen);
    if (isValidCnName(candShort, surnameLen) && CN_BOUNDARY_RE.test(rest.slice(shortLen))) {
      return { len: shortLen, text: candShort };
    }
  }

  const longLen = surnameLen + 2;
  if (rest.length >= longLen && isCnChar(rest[shortLen - 1]) && isCnChar(rest[longLen - 1])) {
    const candLong = rest.slice(0, longLen);
    if (isValidCnName(candLong, surnameLen) && CN_BOUNDARY_RE.test(rest.slice(longLen))) {
      return { len: longLen, text: candLong };
    }
  }

  if (allowTruncated && surnameLen === 1) {
    const afterSurname = rest.slice(1);
    if (/^(?:…|\.\.\.)\s*$/.test(afterSurname)) {
      return { len: 1, text: rest[0] };
    }
  }
  return null;
}

const SINGLE_CHAR_CUES = new Set(CN_CUES.filter((c) => c.length === 1));
const TITLE_PREFIX_RE = new RegExp(`^(?:${TITLES_ALT})`);

function isEnStopPhrase(candidate) {
  const words = candidate.trim().split(/\s+/).filter(Boolean);
  return !words.length || words.some((w) => EN_STOPWORDS.has(w.toLowerCase()));
}

function isTitleCaseWords(candidate) {
  const words = candidate.trim().split(/\s+/).filter(Boolean);
  return words.length > 0 && words.every((w) => /^[A-Z][a-z]{1,15}$/.test(w));
}

function collectCustomNameSpans(raw, customNames, addSpan) {
  const list = Array.isArray(customNames) ? customNames : splitList(customNames);
  const unique = [...new Set(list.map((s) => String(s || "").trim()).filter(Boolean))]
    .sort((a, b) => b.length - a.length);
  for (const name of unique) {
    const esc = escapeRegExp(name);
    const isAscii = isAsciiWord(name);
    const re = isAscii
      ? new RegExp(`${esc}(?![A-Za-z0-9_])`, "gi")
      : new RegExp(esc, "g");
    const repl = isAscii ? "***" : "某人";
    let m;
    while ((m = re.exec(raw)) !== null) {
      if (isAscii && m.index > 0 && /[A-Za-z0-9_]/.test(raw[m.index - 1])) {
        re.lastIndex = m.index + 1;
        continue;
      }
      addSpan(m.index, m.index + m[0].length, repl);
    }
  }
}

function collectMentionSpans(raw, addSpan) {
  const re = /(^|[\s([（【,，、;；:：])@([A-Za-z0-9_.-]{2,32}|[\u4e00-\u9fff]{1,6})/g;
  for (const m of raw.matchAll(re)) {
    const pfx = m[1];
    const handle = m[2];
    if (/\.(?:com|cn|org|net|io|dev|ai|edu|gov|co)$/i.test(handle)) continue;
    const isCjk = /^[\u4e00-\u9fff]+$/.test(handle);
    if (isCjk ? CN_STOPWORDS.has(handle) : EN_STOPWORDS.has(handle.toLowerCase())) continue;
    const start = m.index + pfx.length + 1;
    addSpan(start, start + handle.length, isCjk ? "某人" : "***");
  }
}

function collectChineseSurnameTitleSpans(raw, addSpan) {
  const re = new RegExp(SURNAME_TITLE_RE.source, "g");
  for (const m of raw.matchAll(re)) {
    const [full, surname, title] = m;
    const offset = m.index;
    const prev = offset > 0 ? raw[offset - 1] : "";
    const next = raw[offset + full.length] || "";
    if (title === "总") {
      if (/[汇加统合老大]/.test(prev)) continue;
      if (/[结共体之是计算部额数管账]/.test(next)) continue;
    }
    if (KINSHIP_TITLES.has(title) && /[表堂大老小亲]/.test(prev)) continue;
    addSpan(offset, offset + surname.length, "某");
  }
}

function collectChineseNicknameSpans(raw, addSpan) {
  const nickRe = new RegExp(`(小|老|阿)([${SINGLE_SURNAME_ALT}])`, "g");
  const cuePrefixRe = new RegExp(`(?:^|^[✓↗]\\s+|(?:${CN_CUES.join("|")})\\s*)$`);
  for (const m of raw.matchAll(nickRe)) {
    const full = m[0];
    const offset = m.index;
    const next = raw[offset + full.length] || "";
    const afterTwo = raw.slice(offset, offset + 3);
    if (NICK_BLACKLIST.has(full) || NICK_BLACKLIST.has(afterTwo)) continue;
    const before = raw.slice(0, offset);
    if (!cuePrefixRe.test(before)) continue;
    const rest = raw.slice(offset + full.length);
    if (!CN_BOUNDARY_RE.test(rest) && !/^[的聊谈看问找叫]/.test(next)) continue;
    addSpan(offset, offset + full.length, "某人");
  }
}

function collectLeadingChineseNameSpans(raw, addSpan) {
  const leadRe = new RegExp(
    `^((?:[✓↗]\\s+)?)([\\u4e00-\\u9fff]{2,4})(\\s*(?:${CN_LEADING_SUFFIXES.join("|")}))`,
  );
  const m = leadRe.exec(raw);
  if (!m) return;
  const [, prefix, cand] = m;
  if (SINGLE_CHAR_CUES.has(cand[0])) return;
  const matched = matchCnFullNameAt(cand, 0, { allowTruncated: false });
  if (!matched || matched.len !== cand.length) return;
  addSpan(prefix.length, prefix.length + cand.length, "某人");
}

function collectCuedChineseNameSpans(raw, addSpan, isCovered) {
  const cueRe = new RegExp(`(${CN_CUES.join("|")})`, "g");
  let pos = 0;
  while (pos < raw.length) {
    cueRe.lastIndex = pos;
    const m = cueRe.exec(raw);
    if (!m) break;
    const cue = m[1];
    const cueEnd = m.index + cue.length;
    if (cue.length === 1 && CUE_SKIP_NEXT[cue]?.has(raw[cueEnd])) {
      pos = cueEnd;
      continue;
    }

    let cursor = cueEnd;
    const ws = /^\s*/.exec(raw.slice(cursor));
    cursor += ws?.[0]?.length || 0;

    let progressed = false;
    if (isCovered(cursor, cursor + 1)) {
      while (cursor < raw.length && isCovered(cursor, cursor + 1)) cursor++;
      const tm = TITLE_PREFIX_RE.exec(raw.slice(cursor));
      if (tm) cursor += tm[0].length;
      progressed = true;
    } else {
      const firstMatch = matchCnFullNameAt(raw, cursor, { allowTruncated: STRONG_TRUNC_CUES.has(cue) });
      if (!firstMatch) {
        pos = cueEnd;
        continue;
      }
      addSpan(cursor, cursor + firstMatch.len, "某人");
      cursor += firstMatch.len;
      progressed = true;
    }

    if (progressed) {
      while (cursor < raw.length) {
        const sepMatch = /^(\s*[、和与&/]\s*)/.exec(raw.slice(cursor));
        if (!sepMatch) break;
        let nextIdx = cursor + sepMatch[1].length;
        if (isCovered(nextIdx, nextIdx + 1)) {
          while (nextIdx < raw.length && isCovered(nextIdx, nextIdx + 1)) nextIdx++;
          const tm = TITLE_PREFIX_RE.exec(raw.slice(nextIdx));
          if (tm) nextIdx += tm[0].length;
          cursor = nextIdx;
          continue;
        }
        const nextName = matchCnFullNameAt(raw, nextIdx, { allowTruncated: false });
        if (!nextName) break;
        addSpan(nextIdx, nextIdx + nextName.len, "某人");
        cursor = nextIdx + nextName.len;
      }
    }

    pos = cursor;
  }
}

function collectEnglishNameSpans(raw, addSpan) {
  const enCueRe = new RegExp(
    `((?:\\b(?:with|to|from|for|call|calling|email|emailed|dm|ping|meet|meeting|sync|chat|lunch|dinner|coffee|1:1|1-on-1|interview)\\s+(?:with\\s+)?|(?:${CN_CUES.join("|")})\\s*))((?:(?:Mr|Ms|Mrs|Dr|Prof)\\.?\\s+)?)([A-Z][a-z]{1,15}(?:\\s+[A-Z][a-z]{1,15})?)`,
    "gi",
  );
  const chainRe = /^(\s*(?:&|and|,|\/)\s*)((?:(?:Mr|Ms|Mrs|Dr|Prof)\.?\s+)?)([A-Z][a-z]{1,15}(?:\s+[A-Z][a-z]{1,15})?)/;
  for (const m of raw.matchAll(enCueRe)) {
    const [, cuePart, honorific, namePart] = m;
    if (!isTitleCaseWords(namePart) || isEnStopPhrase(namePart)) continue;
    const nameStart = m.index + cuePart.length + honorific.length;
    let cursor = nameStart + namePart.length;
    addSpan(nameStart, cursor, "***");
    while (cursor < raw.length) {
      const chM = chainRe.exec(raw.slice(cursor));
      if (!chM || !isTitleCaseWords(chM[3]) || isEnStopPhrase(chM[3])) break;
      const chStart = cursor + chM[1].length + chM[2].length;
      cursor = chStart + chM[3].length;
      addSpan(chStart, cursor, "***");
    }
  }

  const leadEnRe = /^((?:[✓↗]\s+)?)([A-Z][a-z]{1,15}(?:\s+[A-Z][a-z]{1,15})?)(\s+(?:1:1|1-on-1|sync|call|meeting|chat|interview)\b)/i;
  const lm = leadEnRe.exec(raw);
  if (lm && isTitleCaseWords(lm[2]) && !isEnStopPhrase(lm[2])) {
    addSpan(lm[1].length, lm[1].length + lm[2].length, "***");
  }
}

/**
 * Locate non-overlapping character spans `[start, end)` containing person names
 * (Chinese & English, @mentions, Surname+Title, nicknames, and custom terms).
 * @param {string} text
 * @param {{ customNames?: string[] | string }} [opts]
 * @returns {Array<{ start: number, end: number, replacement: string }>}
 */
export function findPersonNameSpans(text, { customNames = [] } = {}) {
  const raw = String(text ?? "");
  if (!raw.trim()) return [];
  const covered = new Uint8Array(raw.length);
  const spans = [];

  const isCovered = (start, end) => {
    for (let i = start; i < end; i++) {
      if (covered[i]) return true;
    }
    return false;
  };
  const addSpan = (start, end, replacement) => {
    if (!(start >= 0 && end > start && end <= raw.length) || isCovered(start, end)) return false;
    for (let i = start; i < end; i++) covered[i] = 1;
    spans.push({ start, end, replacement });
    return true;
  };

  collectCustomNameSpans(raw, customNames, addSpan);
  collectMentionSpans(raw, addSpan);
  collectChineseSurnameTitleSpans(raw, addSpan);
  collectChineseNicknameSpans(raw, addSpan);
  collectLeadingChineseNameSpans(raw, addSpan);
  collectCuedChineseNameSpans(raw, addSpan, isCovered);
  collectEnglishNameSpans(raw, addSpan);

  spans.sort((a, b) => a.start - b.start);
  return spans;
}

/**
 * Redact person names from short task/event labels using fallback text replacements.
 * @param {string} text
 * @param {{ customNames?: string[] | string }} [opts]
 * @returns {string}
 */
export function redactPersonNames(text, { customNames = [] } = {}) {
  const raw = String(text ?? "");
  const spans = findPersonNameSpans(raw, { customNames });
  if (!spans.length) return raw;
  let out = "";
  let pos = 0;
  for (const sp of spans) {
    out += raw.slice(pos, sp.start) + sp.replacement;
    pos = sp.end;
  }
  return out + raw.slice(pos);
}
