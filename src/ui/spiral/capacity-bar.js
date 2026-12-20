import { t } from "../../i18n/index.js";
import { getHooks } from "../../core/hooks.js";
import { isCountedDoneTask, mainNext, mainPips } from "../../core/journal.js";
import { calibratedEstimate } from "../../core/review.js";
import { pastGaps } from "../../core/schedule.js";
import { dur, unionMin } from "../../core/time.js";
import { splitLines } from "../../core/tokens.js";

/**
 * Render the capacity bar, tooltip ledger notes, mainline summary, and calendar error line.
 * Returns DOM element references used to update text cleanly during day playback.
 */
export function renderCapacitySection({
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
  rv,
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
    ...orphans.filter((o) => !o.continuationSid).flatMap((o) => o.segs || []),
  ];

  const notes = [
    t("spiral.schedulable_time_you_can_still_tpl", { v0: dur(C.available), v1: dur(C.totalAvailable) }),
    t("spiral.events_event_time_not_yet_tpl", { v0: dur(C.fixed), v1: dur(C.totalFixed) }),
    C.status.key === "overload"
      ? t("spiral.overload_how_far_planned_work")
      : C.status.key === "fragmented"
        ? t("spiral.no_gap_fits_enough_time")
        : t("spiral.spare_time_still_free_after"),
    t("spiral.free_spare_schedulable_time_for"),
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
        if (calEst) { calHit++; calDemand += calEst.calibratedMin; }
        else calDemand += rem;
      }
    }
    if (calHit > 0 && Math.abs(calDemand - plan.demand) >= 5) {
      notes.push(t("spiral.about_by_tag_link_history_tpl", { v0: dur(calDemand), v1: calHit }));
    } else if (rv.n >= 10 && Math.abs(rv.ratio - 1) >= 0.15) {
      notes.push(t("spiral.about_going_by_your_history_tpl", {
        v0: dur(plan.demand * rv.ratio),
        v1: rv.days,
        v2: rv.n,
        v3: rv.ratio.toFixed(2),
      }));
    }
  }
  const revNote = getHooks().buildDayReviewNote?.({ items });
  if (revNote) notes.push(revNote);

  if (games.length) {
    const by = {};
    for (const [a, b, n] of games) by[n] = (by[n] || 0) + b - a;
    const detail = (Object.keys(by).length > 1 || !by.Steam)
      ? t("spiral.msg") + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, m]) => `${n} ${dur(m)}`).join(" · ")
      : "";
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
      v2: Math.round(((past - none) / past) * 100),
      v3: dur(none),
      v4: dur(byMe),
      v5: dur(past - none - byMe),
    }));
  }

  const plan1 = row("naut-cap-plan", "📋", notes.join("\n"));
  const planDemandEl = plan1.createSpan({ text: t("spiral.planned_tpl", { v0: dur(C.demand) }) });
  const planStatusEl = plan1.createSpan({
    cls: C.status.key === "remaining" ? "naut-cap-ok" : "naut-over-text",
    text: `${C.status.label} ${dur(C.status.value)}`,
  });
  const mountBurnIcon = (parent) => {
    const el = parent.createSpan({ cls: "naut-burn", attr: { "aria-hidden": "true" } });
    const doc = el?.ownerDocument || (typeof document !== "undefined" ? document : null);
    if (doc && typeof doc.createElementNS === "function" && typeof el.appendChild === "function") {
      const ns = "http://www.w3.org/2000/svg";
      const svg = doc.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.9");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      const p = doc.createElementNS(ns, "path");
      p.setAttribute("d", "M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4");
      svg.appendChild(p);
      el.appendChild(svg);
    }
    return el;
  };

  const planLeftEl = plan1.createSpan({
    cls: C.status.key === "fragmented" ? "naut-left is-neutral" : `naut-left is-${C.tone}`,
    text: t("spiral.free_tpl", { v0: C.left }),
    attr: C.status.key === "fragmented" ? { title: t("spiral.free_fragmented_tip_tpl", { v0: C.left }) } : {},
  });

  let updateBudget = null;
  if (dayRel >= 0 || C.totalFixed > 0) {
    const budgetRow = row("naut-cap-budget", "", notes.join("\n"));
    const budgetAvailEl = budgetRow.createSpan({ cls: "naut-cap-budget-part" });
    const budgetAvailFire = mountBurnIcon(budgetRow);
    const budgetEventsWrap = C.totalFixed > 0 ? budgetRow.createSpan({ cls: "naut-cap-budget-events" }) : null;
    const budgetEventsEl = budgetEventsWrap ? budgetEventsWrap.createSpan({ cls: "naut-cap-budget-part" }) : null;
    const budgetEventsFire = budgetEventsWrap ? mountBurnIcon(budgetEventsWrap) : null;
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
      nx ? t("spiral.click_to_jump_to_the") : "",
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
