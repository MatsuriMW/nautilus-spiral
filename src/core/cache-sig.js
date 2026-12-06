export function fastHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

export function isPastDate(date, today) {
  if (!date || !today) return false;
  return date.format("YYYY-MM-DD") < today.format("YYYY-MM-DD");
}

export function calendarSig(cal) {
  if (!cal) return "";
  return JSON.stringify([
    (cal.items || []).map((i) => [i.label, i.start, i.end, i.cal?.color || ""]),
    (cal.allDay || []).map((e) => e.title),
    cal.error || "",
  ]);
}

export function pastDayComputeSig({ dayKey, content, cfg, cal, mirrorSig = "" }) {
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
    calendarSig(cal),
  ]);
}

export function pastDayRenderSig({ computeSig, cfg, aiDay, gameDay, deckCount, wideLabels = false, labelWidthBucket = 0, pinnedKeys = null }) {
  return JSON.stringify([
    computeSig,
    cfg.showAi !== false,
    Boolean(cfg.trackGames),
    cfg.showUnrecorded !== false,
    !!cfg.dayReviewFolded,
    !!cfg.reviewFolded,
    !!cfg.hideDoneOnSpiral,
    !!cfg.spiralCollapsed,
    !!cfg.spiralDepth25d,
    cfg.spiral25dAngle || "iso",
    cfg.showSpiralLabels || "auto",
    cfg.progressStep || 25,
    !!wideLabels,
    cfg.customSchedulePresets || null,
    cfg.aiPrimary || "",
    cfg.aiAgents || null,
    aiDay ? [aiDay.wall, aiDay.out, aiDay.fresh, aiDay.cached, aiDay.calls, aiDay.sessions] : null,
    gameDay ? gameDay.map((g) => `${g[0]}-${g[1]}:${g[2] || ""}`) : null,
    deckCount || 0,
    ...(labelWidthBucket ? [labelWidthBucket] : []),
    ...(pinnedKeys && pinnedKeys.length ? [pinnedKeys] : []),
  ]);
}
