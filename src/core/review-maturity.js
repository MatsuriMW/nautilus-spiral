import { t } from "../i18n/index.js";
import { fmtTok } from "./ai-core.js";
import { AI_PROJ_OTHER_KEY } from "./overview.js";
import { findPriorityInvestmentMismatch, looseProjKey } from "./deck-projects.js";
import { cleanLabel, dur } from "./time.js";

function deriveHistoryStats(periodReview, historyStats) {
  if (historyStats && Number.isFinite(Number(historyStats.activeDays))) {
    const activeDays = Math.max(0, Number(historyStats.activeDays) || 0);
    const aiActiveDays = Math.max(0, Number(historyStats.aiActiveDays) || 0);
    const humanActiveDays = Math.max(0, Number(historyStats.humanActiveDays) || 0);
    const spanDays = Math.max(activeDays, Number(historyStats.spanDays) || 0);
    return { activeDays, aiActiveDays, humanActiveDays, spanDays };
  }
  const daily = periodReview?.timeBudget?.daily || [];
  let activeDays = 0;
  let aiActiveDays = 0;
  let humanActiveDays = 0;
  for (const d of daily) {
    const h = (d.mainline || 0) + (d.tasks || 0) + (d.events || 0) + (d.reviewCards || 0) + (d.games || 0);
    const a = d.aiWall || 0;
    if (h > 0) humanActiveDays++;
    if (a > 0) aiActiveDays++;
    if (h > 0 || a > 0) activeDays++;
  }
  if (!activeDays && (periodReview?.activeDays || 0) > 0) {
    activeDays = periodReview.activeDays;
  }
  return { activeDays, aiActiveDays, humanActiveDays, spanDays: daily.length || periodReview?.daysCount || 0 };
}

function buildGates(review, hist, opts) {
  const e = review?.estimate || {};
  const tb = review?.timeBudget || {};
  const ha = review?.humanAi || {};
  const fr = review?.rhythm?.fragmentation || {};
  const ai = review?.agentInsights || {};
  const al = ai.alignment || {};
  const hourly = review?.rhythm?.hourly || [];
  const weeklyTrend = review?.weeklyTrend || [];

  const totalSessions = Number(al.totalSessions) || 0;
  const aiWall = Number(tb.aiWall) || 0;
  const estN = Number(e.n) || 0;
  const trendN = weeklyTrend.length;
  const maxCatN = (e.byCat || []).reduce((mx, c) => Math.max(mx, Number(c.n) || 0), 0);
  const focusEvents = Math.max(Number(fr.totalSegs) || 0, (Number(fr.pomoDoneCount) || 0) + (Number(fr.pomoInterruptedCount) || 0));
  const periodActiveDays = Math.max(0, Number(review?.activeDays) || 0);
  const recordedTotal = Number(tb.recordedTotal) || 0;
  const recordedPerDay = periodActiveDays > 0 ? recordedTotal / periodActiveDays : 0;
  const humanMin = Number(ha.humanMin) || 0;
  const aiWallTotal = Number(ha.aiWallTotal) || 0;
  const activeHours = hourly.filter((h) => (h.workMin || 0) > 0 || (h.aiMin || 0) > 0).length;
  const streamAllowed = opts.streamAllowed !== false;
  const streamReady = streamAllowed && hist.activeDays >= 7 && (hist.aiActiveDays >= 3 || hist.humanActiveDays >= 7);

  return {
    ai: {
      ready: totalSessions >= 2 || aiWall >= 15,
      reason: totalSessions >= 2 || aiWall >= 15 ? "ok" : "low_ai",
      current: Math.max(totalSessions, aiWall >= 15 ? 2 : 0),
      target: 2,
    },
    estimate: {
      ready: estN >= 3,
      partial: estN >= 1 && estN <= 2,
      reason: estN >= 3 ? "ok" : estN > 0 ? "partial" : "none",
      current: estN,
      target: 3,
    },
    estimateTrend: {
      ready: trendN >= 2,
      reason: trendN >= 2 ? "ok" : "few_weeks",
      current: trendN,
      target: 2,
    },
    categoryCal: {
      ready: maxCatN >= 2,
      reason: maxCatN >= 2 ? "ok" : "few_cat_samples",
      current: maxCatN,
      target: 2,
    },
    focus: {
      ready: focusEvents >= 2,
      reason: focusEvents >= 2 ? "ok" : "few_focus_segs",
      current: focusEvents,
      target: 2,
    },
    unrecordedGap: {
      ready: periodActiveDays > 0 && recordedPerDay >= 120,
      reason: periodActiveDays > 0 && recordedPerDay >= 120 ? "ok" : "sparse_daily",
      current: Math.round(recordedPerDay),
      target: 120,
    },
    leverage: {
      ready: humanMin >= 30 && aiWallTotal >= 15,
      reason: humanMin >= 30 && aiWallTotal >= 15 ? "ok" : "single_track",
      current: Math.min(humanMin, aiWallTotal * 2),
      target: 30,
    },
    rhythm24h: {
      ready: activeHours >= 3 && recordedTotal >= 30,
      reason: activeHours >= 3 && recordedTotal >= 30 ? "ok" : "few_hours",
      current: activeHours,
      target: 3,
    },
    streamHero: {
      ready: streamReady,
      reason: !streamAllowed ? "locked" : streamReady ? "ok" : "few_days",
      current: hist.activeDays,
      target: 7,
    },
  };
}

function buildHeadlineMetrics(review, hist, gates) {
  const e = review?.estimate || {};
  const tb = review?.timeBudget || {};
  const f = review?.fulfillment || {};
  const ha = review?.humanAi || {};
  const fr = review?.rhythm?.fragmentation || {};
  const ai = review?.agentInsights || {};
  const al = ai.alignment || {};
  const totalDone = (f.plannedDone || 0) + (f.unplannedDone || 0);
  const metrics = [];

  if (gates.ai.ready) {
    const namedProjs = (ai.projects || []).filter((p) => p.key !== AI_PROJ_OTHER_KEY);
    const projCount = namedProjs.length || (ai.projects || []).length;
    if (projCount > 0) {
      metrics.push({
        id: "ai_projects",
        kind: "ai",
        labelKey: "reviewView.kpi_ai_projects",
        valueText: String(projCount),
        subText: namedProjs[0]?.name || t("reviewView.kpi_sessions_tpl", { v0: al.totalSessions || 0 }),
        source: "ai",
      });
    }
    const aiOutMin = (ha.aiAgentTotal || 0) > 0 ? ha.aiAgentTotal : (ha.aiWallTotal || 0);
    if (aiOutMin > 0) {
      metrics.push({
        id: "ai_output",
        kind: "ai",
        labelKey: "reviewView.kpi_ai_output",
        valueText: dur(aiOutMin),
        subText: t("reviewView.kpi_ai_output_sub_tpl", {
          v0: dur(ha.aiWallTotal || 0),
          v1: fmtTok(ha.aiTokensTotal || 0),
        }),
        source: "ai",
      });
    }
    if ((al.totalAgentMin || 0) > 0) {
      const alignedMin = (al.mainline?.agentMin || 0) + (al.planned?.agentMin || 0);
      const hasManualPlan = alignedMin > 0 || (al.alignedMin || 0) > 0;
      const journaledPct = Math.round((al.journaledRate ?? al.alignedRate ?? 0) * 100);
      const unlinkedPct = Math.max(0, 100 - journaledPct);
      const alignedPct = Math.round((al.alignedRate || 0) * 100);
      const shownPct = hasManualPlan ? alignedPct : journaledPct;
      metrics.push({
        id: "ai_alignment",
        kind: "alignment",
        labelKey: hasManualPlan ? "reviewView.kpi_plan_alignment" : "reviewView.kpi_journal_coverage",
        valueText: `${shownPct}%`,
        subText: hasManualPlan
          ? t("reviewView.kpi_alignment_sub_tpl", { v0: Math.round((al.mainlineRate || 0) * 100), v1: unlinkedPct })
          : t("reviewView.kpi_journal_cov_sub_tpl", { v0: journaledPct, v1: unlinkedPct }),
        tone: shownPct < 45 ? "is-warn" : shownPct >= 75 ? "is-ok" : "",
        source: "hybrid",
      });
    }
    if (gates.leverage.ready) {
      const ratioStr = (ha.leverageRatio || 0).toFixed(1);
      const agentStr = dur(ha.aiAgentTotal || 0);
      const wallStr = dur(ha.aiWallTotal || 0);
      metrics.push({
        id: "leverage",
        kind: "leverage",
        labelKey: "reviewView.kpi_human_ai_leverage",
        valueText: `×${ratioStr}`,
        subText: t("reviewView.kpi_leverage_sub_tpl", { v0: dur(ha.humanMin || 0), v1: wallStr }),
        help: {
          btnTitle: t("reviewView.kpi_leverage_help_btn"),
          title: t("reviewView.kpi_leverage_help_title"),
          rows: [
            [t("reviewView.kpi_leverage_help_k_formula"), t("reviewView.kpi_leverage_help_v_formula_tpl", { v0: agentStr, v1: wallStr, v2: ratioStr })],
            [t("reviewView.kpi_leverage_help_k_agent"), t("reviewView.kpi_leverage_help_v_agent")],
            [t("reviewView.kpi_leverage_help_k_wall"), t("reviewView.kpi_leverage_help_v_wall")],
            [t("reviewView.kpi_leverage_help_k_read"), t("reviewView.kpi_leverage_help_v_read_tpl", { v0: ratioStr })],
          ],
          foot: t("reviewView.kpi_leverage_help_foot"),
        },
        source: "hybrid",
      });
    } else if ((ai.concurrency?.maxConcurrent || 0) >= 2) {
      metrics.push({
        id: "peak_concurrency",
        kind: "concurrency",
        labelKey: "reviewView.kpi_peak_concurrency",
        valueText: t("reviewView.kpi_peak_val_tpl", { v0: ai.concurrency.maxConcurrent }),
        subText: t("reviewView.kpi_concurrent_sub_tpl", { v0: dur(ai.concurrency.concurrentMin || 0) }),
        source: "ai",
      });
    } else if ((f.mainTotal || 0) > 0 || (f.plannedTotal || 0) > 0) {
      const rate = f.mainTotal ? f.mainRate : f.plannedRate;
      metrics.push({
        id: "fulfillment",
        kind: "fulfillment",
        labelKey: "reviewView.mainline_fulfillment",
        valueText: `${Math.round((rate || 0) * 100)}%`,
        subText: t("reviewView.kpi_fulfillment_sub_tpl", { v0: f.mainDone || 0, v1: f.mainTotal || 0, v2: f.plannedDone || 0, v3: f.plannedTotal || 0 }),
        tone: (f.stalledCount || 0) > 0 ? "is-warn" : "",
        source: "human",
      });
    }
  } else {
    if ((f.mainTotal || 0) > 0 || (f.plannedTotal || 0) > 0) {
      const rate = f.mainTotal ? f.mainRate : f.plannedRate;
      metrics.push({
        id: "fulfillment",
        kind: "fulfillment",
        labelKey: "reviewView.mainline_fulfillment",
        valueText: `${Math.round((rate || 0) * 100)}%`,
        subText: t("reviewView.kpi_fulfillment_sub_tpl", { v0: f.mainDone || 0, v1: f.mainTotal || 0, v2: f.plannedDone || 0, v3: f.plannedTotal || 0 }),
        tone: (f.stalledCount || 0) > 0 ? "is-warn" : "",
        source: "human",
      });
    } else if (totalDone > 0) {
      metrics.push({
        id: "done_count",
        kind: "fulfillment",
        labelKey: "reviewView.kpi_done_tasks",
        valueText: t("reviewView.kpi_done_val_tpl", { v0: totalDone }),
        subText: t("reviewView.kpi_active_days_sub_tpl", { v0: Math.max(1, review?.activeDays || hist.activeDays) }),
        source: "human",
      });
    }
    const investedMin = (ha.humanMin || 0) > 0 ? ha.humanMin : (tb.recordedTotal || 0);
    if (investedMin > 0) {
      metrics.push({
        id: "human_invested",
        kind: "focus",
        labelKey: "reviewView.kpi_recorded_focus",
        valueText: dur(investedMin),
        subText: t("reviewView.kpi_recorded_sub_tpl", { v0: dur(tb.mainline || 0), v1: dur(tb.events || 0) }),
        source: "human",
      });
    }
    if (gates.focus.ready && (fr.avgSegMin || 0) > 0) {
      metrics.push({
        id: "focus_block",
        kind: "focus",
        labelKey: "reviewView.kpi_avg_focus_block",
        valueText: dur(fr.avgSegMin),
        subText: t("reviewView.avg_block_pomo_events_d_tpl", {
          v0: fr.pomoDoneCount || 0,
          v1: fr.pomoInterruptedCount || 0,
          v2: (fr.avgEventsPerDay || 0).toFixed(1),
        }),
        tone: (fr.pomoInterruptRate || 0) > 0.35 ? "is-warn" : "",
        source: "human",
      });
    }
    if (gates.estimate.ready) {
      metrics.push({
        id: "estimate_ratio",
        kind: "estimate",
        labelKey: "review.estimate_accuracy",
        valueText: `×${(e.ratio || 1).toFixed(2)}`,
        subText: t("reviewView.tasks_close_med_tpl", { v0: e.n || 0, v1: e.close || 0, v2: (e.median || 1).toFixed(1) }),
        tone: e.ratio > 1.2 ? "is-warn" : e.ratio <= 1.1 ? "is-ok" : "",
        source: "human",
      });
    }
  }

  if (metrics.length < 2) {
    if (!metrics.some((m) => m.id === "done_count") && totalDone > 0) {
      metrics.push({
        id: "done_count",
        kind: "fulfillment",
        labelKey: "reviewView.kpi_done_tasks",
        valueText: t("reviewView.kpi_done_val_tpl", { v0: totalDone }),
        subText: t("reviewView.kpi_active_days_sub_tpl", { v0: Math.max(1, review?.activeDays || hist.activeDays) }),
        source: "human",
      });
    }
  }
  if (metrics.length < 2) {
    metrics.push({
      id: "active_days",
      kind: "activity",
      labelKey: "reviewView.kpi_active_days",
      valueText: t("reviewView.d_tpl", { v0: Math.max(hist.activeDays, review?.activeDays || 0) }),
      subText: t("reviewView.kpi_period_days_sub_tpl", { v0: review?.daysCount || 1 }),
      source: gates.ai.ready ? "hybrid" : "human",
    });
  }
  return metrics.slice(0, 4);
}

function buildActionSignals(review, gates) {
  const f = review?.fulfillment || {};
  const ai = review?.agentInsights || {};
  const al = ai.alignment || {};
  const e = review?.estimate || {};
  const signals = [];

  const mainRoll = (f.rollovers || []).find((r) => !r.done && r.isMain)
    || (f.rollovers || []).find((r) => !r.done && r.daysSeen >= 3);
  if (mainRoll) {
    signals.push({
      id: `rollover:${mainRoll.key}`,
      kind: "rollover",
      severity: mainRoll.isMain ? "warn" : "info",
      title: mainRoll.label,
      meta: t("reviewView.sig_rollover_tpl", { v0: mainRoll.daysSeen, v1: mainRoll.latestDay || "" }),
      jump: mainRoll.path ? { type: "file", path: mainRoll.path, line: mainRoll.line ?? 0 } : null,
    });
  }

  if (gates.ai.ready) {
    const mismatch = findPriorityInvestmentMismatch(ai.projects || [], ai.deckProjects || []);
    if (mismatch) {
      const ng = mismatch.neglected;
      signals.push({
        id: `priority_gap:${ng.name}`,
        kind: "priority_gap",
        severity: "warn",
        title: t("reviewView.sig_priority_gap_title_tpl", { v0: ng.name }),
        meta: t("reviewView.sig_priority_gap_meta_tpl", {
          v0: ng.priority || t("reviewView.pinned_lbl"),
          v1: dur(ng.agentMin),
          v2: Math.round(mismatch.unprioritizedShare * 100),
          v3: dur(mismatch.unprioritizedMin),
        }),
        jump: {
          type: "project_board",
          project: ng.name,
          cwd: ng.cwd || "",
          notePath: ng.notePath || "",
          viewMode: ng.hasLiveBlocker ? "decision" : "board",
        },
      });
    } else if (review?.mode !== "day" && ai.cooledProjects?.length) {
      const cp = ai.cooledProjects[0];
      signals.push({
        id: `cooled:${cp.name}`,
        kind: "cooled_project",
        severity: "info",
        title: t("reviewView.sig_cooled_title_tpl", { v0: cp.name }),
        meta: t("reviewView.sig_cooled_meta_tpl", { v0: dur(cp.prevMin), v1: dur(cp.agentMin || 0) }),
        jump: {
          type: "overview_stream",
          project: cp.name,
          cwd: cp.cwd || "",
          notePath: cp.notePath || "",
          viewMode: cp.hasLiveBlocker ? "decision" : "board",
        },
      });
    }
    const crossTh = (ai.crossDayThreads || []).find((th) => th && (th.daysCount >= 2 || (th.totalTurns >= 20 && th.totalMin >= 45)));
    if (crossTh) {
      signals.push({
        id: `crossday:${crossTh.sid}`,
        kind: "cross_day_thread",
        severity: crossTh.err || crossTh.limit ? "warn" : "info",
        title: crossTh.title || crossTh.project,
        meta: t("reviewView.sig_crossday_meta_tpl", {
          v0: crossTh.daysCount,
          v1: crossTh.totalTurns,
          v2: dur(crossTh.totalMin),
          v3: crossTh.project || "—",
        }),
        jump: crossTh.sid ? { type: "session", sid: crossTh.sid, agent: crossTh.agent } : null,
      });
    }
    const drift = (al.topDriftDirs || []).find((d) => d.dir && d.dir !== "?" && d.dir !== "~" && (d.agentMin || 0) >= 15);
    if (drift) {
      const dProj = (ai.deckProjects || []).find((p) => looseProjKey(p.name) === looseProjKey(drift.dir));
      signals.push({
        id: `drift:${drift.dir}`,
        kind: "drift",
        severity: "warn",
        title: drift.dir,
        meta: t("reviewView.sig_drift_tpl", { v0: dur(drift.agentMin), v1: drift.sessions || 1 }),
        jump: {
          type: "overview_stream",
          project: drift.dir,
          cwd: dProj?.cwd || "",
          notePath: dProj?.notePath || "",
          viewMode: dProj?.hasLiveBlocker ? "decision" : "board",
        },
      });
    }
    const fTask = ai.friction?.tasks?.[0];
    const fSess = (ai.friction?.highTurnUnlinked || []).find((s) => s && s.sid !== crossTh?.sid) || null;
    if (fTask) {
      signals.push({
        id: `friction:${fTask.day}:${fTask.label}`,
        kind: "friction",
        severity: "warn",
        title: cleanLabel(fTask.label).replace(/^🤖\s*/, "") || fTask.label,
        meta: t("reviewView.sig_friction_task_tpl", {
          v0: fTask.aiTurns || 0,
          v1: fTask.aiSessions || 1,
          v2: dur(fTask.actual || 0),
        }),
        jump: fTask.path ? { type: "file", path: fTask.path, line: fTask.line ?? 0 } : null,
      });
    } else if (fSess) {
      signals.push({
        id: `friction_sess:${fSess.sid}`,
        kind: "friction",
        severity: "info",
        title: fSess.title || fSess.dir,
        meta: t("reviewView.t_tpl", { v0: fSess.turns || 0, v1: dur(fSess.agentMin || 0) }),
        jump: fSess.sid ? { type: "session", sid: fSess.sid, agent: fSess.agent } : null,
      });
    }
    if (signals.length < 3 && (ai.switching?.maxProjectsDay?.count || 0) >= 4 && (ai.switching?.avgProjectsPerDay || 0) >= 3) {
      signals.push({
        id: "switching",
        kind: "project_switching",
        severity: "info",
        title: t("reviewView.sig_switching_title"),
        meta: t("reviewView.sig_switching_meta_tpl", {
          v0: ai.switching.avgProjectsPerDay,
          v1: ai.switching.maxProjectsDay.count,
          v2: String(ai.switching.maxProjectsDay.dateStr || "").slice(5),
        }),
        jump: { type: "overview_stream" },
      });
    }
  }

  if (signals.length < 2 && gates.estimate.ready && e.worstOver?.length) {
    const topOver = e.worstOver[0];
    signals.push({
      id: `over:${topOver.reasonKey || topOver.label}`,
      kind: "estimate",
      severity: "info",
      title: topOver.label,
      meta: t("reviewView.sig_overrun_tpl", { v0: dur(topOver.est), v1: dur(topOver.actual) }),
      jump: topOver.path ? { type: "file", path: topOver.path, line: topOver.line ?? 0 } : null,
    });
  }

  return signals.slice(0, 3);
}

function buildUnlockHints(gates, stage, hist, opts) {
  const hints = [];
  if (!gates.streamHero.ready && opts.streamAllowed !== false) {
    const remDays = Math.max(0, 7 - hist.activeDays);
    const remTrack = hist.activeDays >= 7
      ? Math.max(1, Math.min(Math.max(0, 3 - hist.aiActiveDays), Math.max(0, 7 - hist.humanActiveDays)))
      : remDays;
    const rem = Math.max(1, remTrack);
    hints.push({
      id: "streamHero",
      textKey: "reviewView.unlock_stream_tpl",
      params: { v0: rem },
      remaining: rem,
      target: 7,
    });
  }
  if (!gates.estimate.ready) {
    const rem = Math.max(1, 3 - gates.estimate.current);
    hints.push({
      id: "estimate",
      textKey: "reviewView.unlock_estimate_tpl",
      params: { v0: rem },
      remaining: rem,
      target: 3,
    });
  } else if (!gates.estimateTrend.ready) {
    const rem = Math.max(1, 2 - gates.estimateTrend.current);
    hints.push({
      id: "estimateTrend",
      textKey: "reviewView.unlock_trend_tpl",
      params: { v0: rem },
      remaining: rem,
      target: 2,
    });
  }
  if (!gates.rhythm24h.ready && stage === "seed") {
    const rem = Math.max(1, 3 - gates.rhythm24h.current);
    hints.push({
      id: "rhythm24h",
      textKey: "reviewView.unlock_rhythm_tpl",
      params: { v0: rem },
      remaining: rem,
      target: 3,
    });
  }
  hints.sort((a, b) => (a.remaining / a.target) - (b.remaining / b.target));
  return hints.slice(0, 3);
}

/**
 * Assess longitudinal maturity stage, 9 objective evidence gates, adaptive KPIs,
 * prioritized action signals, and module visibility for Review & Overview views.
 */
export function assessReviewMaturity(periodReview, historyStats = null, opts = {}) {
  const hist = deriveHistoryStats(periodReview, historyStats);
  const isFullOverride = opts.displayMode === "full";
  const stage = hist.activeDays <= 3 ? "seed" : hist.activeDays <= 13 ? "sprout" : "mature";
  const gates = buildGates(periodReview, hist, opts);

  const f = periodReview?.fulfillment || {};
  const ha = periodReview?.humanAi || {};
  const tb = periodReview?.timeBudget || {};
  const ai = periodReview?.agentInsights || {};
  const e = periodReview?.estimate || {};

  let profile = "minimal";
  if (stage === "seed") {
    if (gates.ai.ready && gates.leverage.ready) profile = "hybrid";
    else if (gates.ai.ready) profile = "ai";
    else if (gates.estimate.ready) profile = "human";
  } else if (gates.ai.ready && (gates.leverage.ready || gates.estimate.ready || (ha.humanMin || 0) >= 30)) {
    profile = "hybrid";
  } else if (gates.ai.ready) {
    profile = "ai";
  } else if (
    gates.estimate.ready || gates.focus.ready || (ha.humanMin || 0) >= 30
    || (tb.recordedTotal || 0) > 0 || (f.plannedDone || 0) > 0 || (f.unplannedDone || 0) > 0
  ) {
    profile = "human";
  }

  const allowTrend = opts.showTrend !== false;
  const allowRhythm = opts.showRhythm !== false;
  const allowAiSynergy = opts.showAiSynergy !== false;

  const hasAiHeroData = (ai.projects || []).length > 0 || (ai.alignment?.totalAgentMin || 0) > 0;
  const hasHumanHeroData = (tb.recordedTotal || 0) > 0 || (isFullOverride && (tb.spanTotal || 0) > 0);
  const projectAlignment = (gates.ai.ready && hasAiHeroData) || (!gates.ai.ready && hasHumanHeroData)
    ? "hero"
    : (isFullOverride && ai.hasData ? "hero" : "hidden");

  const hasEstData = (e.n || 0) > 0 || (e.worstOver || []).length > 0 || (e.worstUnder || []).length > 0
    || (allowTrend && (periodReview?.weeklyTrend || []).length >= 2) || (e.byCat || []).length > 0;
  const manualEstimate = (gates.estimate.ready || gates.estimate.partial || (isFullOverride && hasEstData))
    ? "drawer"
    : "hidden";

  const unlockHints = buildUnlockHints(gates, stage, hist, opts);
  const defaultOverviewView = gates.streamHero.ready && (stage === "mature" || hist.aiActiveDays >= 3)
    ? "stream"
    : "dial";

  return {
    stage,
    profile,
    isFullOverride,
    gates,
    modules: {
      headline: "hero",
      projectAlignment,
      actionSignals: "primary",
      aiSynergy: allowAiSynergy && (gates.ai.ready || (isFullOverride && Boolean(ai.hasData))) ? "drawer" : "hidden",
      rhythm24h: allowRhythm && (gates.rhythm24h.ready || gates.focus.ready || (isFullOverride && ((tb.recordedTotal || 0) > 0 || (tb.unrecorded || 0) > 0)))
        ? "drawer"
        : "hidden",
      manualEstimate,
      rollovers: (f.rollovers || []).length > 0 ? "drawer" : "hidden",
      unlockStrip: !isFullOverride && unlockHints.length > 0 ? "visible" : "hidden",
    },
    headlineMetrics: buildHeadlineMetrics(periodReview, hist, gates),
    actionSignals: buildActionSignals(periodReview, gates),
    unlockHints,
    defaultOverviewView,
  };
}

/**
 * Determine Overview longitudinal stage & default view (`"stream"` vs `"dial"`)
 * directly from Overview `model.days`, keeping `panel.js` and `insights.js` unified.
 */
export function assessOverviewDefaultView(days = [], { streamAllowed = true } = {}) {
  let activeDays = 0;
  let aiActiveDays = 0;
  let humanActiveDays = 0;
  let hasStreamData = false;
  for (const d of days || []) {
    if (!d) continue;
    const hasHuman = (d.humanMin || 0) > 0 || (d.doneN || 0) > 0 || (d.segs || []).some((s) => s.k !== "ai");
    const hasAi = (d.aiMin || 0) > 0
      || (d.ai || []).length > 0
      || (d.aiProj || []).length > 0
      || Object.values(d.aiModels || {}).some((v) => Number(v) > 0)
      || Object.values(d.aiAgents || {}).some((v) => Number(v) > 0);
    if (hasHuman) humanActiveDays++;
    if (hasAi) aiActiveDays++;
    if (hasHuman || hasAi || d.has) activeDays++;
    if (hasAi || (d.segs || []).some((s) => s.b > s.a)) hasStreamData = true;
  }
  const stage = activeDays <= 3 ? "seed" : activeDays <= 13 ? "sprout" : "mature";
  const streamReady = streamAllowed !== false && activeDays >= 7 && (aiActiveDays >= 3 || humanActiveDays >= 7) && hasStreamData;
  const defaultView = streamReady && (stage === "mature" || aiActiveDays >= 3) ? "stream" : "dial";
  return {
    stage,
    defaultView,
    historyStats: { activeDays, aiActiveDays, humanActiveDays, spanDays: (days || []).length },
  };
}
