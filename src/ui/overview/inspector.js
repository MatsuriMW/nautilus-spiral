import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import {
  OVERVIEW_KIND_MAP,
  computeWindowStats,
  dayAiProjectList,
  dayVisibleAiTasks,
  f1,
  typicalDayOf,
  winLen,
} from "../../core/overview.js";
import { getDaySearchMatch } from "../../core/overview-search-distribution.js";
import { spiralGeometry } from "../../core/spiral-math.js";
import { clock, dur } from "../../core/time.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { svgEl } from "../dom-helpers.js";

const openNoteLine = (plugin, path, line = 0) => {
  const fl = plugin?.app?.vault?.getAbstractFileByPath?.(path);
  if (isVaultFile(fl)) plugin.openLine(fl, line);
};

function fmtDayTitle(d) {
  const wdNames = t("overview.weekdays_short").split("|");
  return `${d.date.replace(/-/g, " · ")}  ${wdNames[d.wd] || ""}`.trim();
}

/**
 * Render the "Selected Day" inspector card on the right column.
 */
export function renderFocusedDay(cardEl, state, plugin, callbacks) {
  cardEl.empty();
  const days = state.model?.days || [];
  const d = days[state.focus];
  if (!d) return;

  const head = cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h" });
  head.createSpan({ text: t("overview.selected_day") });
  const headActions = head.createDiv({ cls: "naut-ov-card-actions" });
  if (d.has) {
    const openNoteBtn = headActions.createEl("button", {
      cls: "naut-mini-btn",
      text: t("overview.open_journal"),
      attr: { type: "button" },
    });
    openNoteBtn.onclick = () => openNoteLine(plugin, d.path, 0);
  }
  const openSpiralBtn = headActions.createEl("button", {
    cls: "naut-mini-btn",
    text: t("overview.open_in_spiral"),
    attr: { type: "button" },
  });
  openSpiralBtn.onclick = () => plugin.openDayInSpiral?.(d.date);

  const toggleBtn = headActions.createEl("button", {
    cls: "naut-mini-btn naut-ov-collapse-btn",
    text: state.dayCollapsed ? t("overview.expand") : t("overview.collapse"),
    attr: { type: "button" },
  });
  toggleBtn.onclick = () => callbacks.onToggleDayCollapse?.();

  // Prev / Day info / Next bar
  const navRow = cardEl.createDiv({ cls: "naut-ov-daynav" });
  const prevBtn = navRow.createEl("button", {
    cls: "naut-ov-navbtn",
    text: "‹",
    attr: { type: "button", title: t("overview.prev_day") },
  });
  prevBtn.disabled = state.focus <= 0;
  prevBtn.onclick = () => callbacks.onStepDay?.(-1);

  const infoBox = navRow.createDiv({ cls: "naut-ov-dayinfo" });
  const phase = (state.phases || []).find((p) => d.i >= p.a && d.i <= p.b);
  infoBox.createDiv({
    cls: "naut-ov-dayhead",
    text: fmtDayTitle(d) + (phase ? `  · ${phase.name}` : ""),
  });
  infoBox.createDiv({
    cls: "naut-ov-daymeta",
    text: d.has
      ? t("overview.day_meta_tpl", {
          v0: dur(d.humanMin),
          v1: d.doneN,
          v2: dur(d.aiMin),
          v3: d.aiSessions,
        }) + (d.mainTotal ? ` · ${t("overview.day_main_tpl", { v0: d.mainDone, v1: d.mainTotal })}` : "")
      : t("overview.no_journal_this_day"),
  });

  const T = typicalDayOf(days, d.i);
  const cmpParts = [];
  if (T.n >= 5) {
    if (d.first != null && T.first != null && Math.abs(d.first - T.first) >= 60) {
      cmpParts.push(t(d.first > T.first ? "overview.cmp_start_later_tpl" : "overview.cmp_start_earlier_tpl", {
        v0: dur(Math.abs(d.first - T.first)),
      }));
    }
    if (d.last != null && T.last != null && Math.abs(d.last - T.last) >= 60) {
      cmpParts.push(t(d.last > T.last ? "overview.cmp_end_later_tpl" : "overview.cmp_end_earlier_tpl", {
        v0: dur(Math.abs(d.last - T.last)),
      }));
    }
    if (T.vol >= 30) {
      const ratio = d.vol / T.vol;
      if (ratio < 0.7 || ratio > 1.4) {
        cmpParts.push(t("overview.cmp_vol_pct_tpl", { v0: Math.round(ratio * 100) }));
      }
    }
  }
  infoBox.createDiv({
    cls: "naut-ov-daymeta",
    text: T.n >= 5
      ? t("overview.vs_typical_tpl", {
          v0: T.n,
          v1: cmpParts.length ? cmpParts.join(t("overview.comma_sep")) : t("overview.cmp_about_same"),
        })
      : t("overview.too_few_prior_days"),
  });
  const anomWhy = state.anomalies?.get?.(d.i);
  if (anomWhy?.length) {
    infoBox.createDiv({ cls: "naut-ov-daymeta is-warn", text: `⚑ ${anomWhy.join("；")}` });
  }
  const dayCtxs = (state.meta?.ctx || []).filter((c) => d.date >= c.from && d.date <= c.to).map((c) => c.label);
  if (dayCtxs.length) {
    infoBox.createDiv({ cls: "naut-ov-daymeta is-warn", text: t("overview.day_ctx_tpl", { v0: dayCtxs.join("、") }) });
  }

  const nextBtn = navRow.createEl("button", {
    cls: "naut-ov-navbtn",
    text: "›",
    attr: { type: "button", title: t("overview.next_day") },
  });
  nextBtn.disabled = state.focus >= days.length - 1;
  nextBtn.onclick = () => callbacks.onStepDay?.(1);

  if (state.dayCollapsed) return;

  // Mini 12h 2-turn spiral
  const showAi = state.aiLine || state.filter === "ai";
  const ds = state.model?.dayStartMin ?? 420;
  const starts = [];
  const ends = [];
  if (d.first != null) starts.push(d.first);
  if (d.last != null) ends.push(d.last);
  if (showAi) {
    for (const [a, b] of d.ai || []) { starts.push(a); ends.push(b); }
    for (const sg of d.aiTasks || []) { starts.push(sg.a); ends.push(sg.b); }
  }
  const minT = starts.length ? Math.min(...starts) : ds;
  const maxT = ends.length ? Math.max(...ends) : ds + 1440;
  const S = Math.min(ds, Math.floor(minT / 60) * 60);
  const E = Math.max(S + 1440, Math.ceil(maxT / 60) * 60);
  const geom = spiralGeometry(S, E);
  const doc = cardEl.ownerDocument;
  const svg = svgEl("svg", { viewBox: "-8 -8 336 336", class: "naut-ov-dayspiral" }, cardEl, doc);

  const trackD = geom.arc(S, E, 0);
  if (trackD) svgEl("path", { d: trackD, class: "naut-ov-dsp-track" }, svg, doc);

  if (T.n >= 5) {
    T.share.forEach((v, b) => {
      if (v < 0.08) return;
      const m0 = b * 30 < S ? b * 30 + 1440 : b * 30;
      const laneD = geom.arc(m0, m0 + 30, 12.5);
      if (laneD) {
        svgEl("path", {
          d: laneD,
          class: "naut-ov-dsp-typical",
          opacity: (v * 0.85).toFixed(2),
        }, svg, doc);
      }
    });
  }

  for (let m = Math.ceil(S / 60) * 60; m <= E; m += 60) {
    const [x1, y1] = geom.pt(m, -8.5);
    const [x2, y2] = geom.pt(m, 8.5);
    svgEl("line", {
      x1: f1(x1),
      y1: f1(y1),
      x2: f1(x2),
      y2: f1(y2),
      class: "naut-ov-dsp-tick",
    }, svg, doc);
  }

  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * 2 * Math.PI - Math.PI / 2;
    const lbl = svgEl("text", {
      x: f1(geom.c + 158 * Math.cos(a)),
      y: f1(geom.c + 158 * Math.sin(a) + 3),
      class: "naut-ov-dsp-hour",
    }, svg, doc);
    lbl.textContent = String(h === 0 ? 12 : h);
  }

  const sr = state.searchResult;
  const srActive = Boolean(sr?.active);
  const dm = srActive ? getDaySearchMatch(sr, d.i) : null;

  if (showAi) {
    dayAiProjectList(d).forEach((sg, idx) => {
      const ad = geom.arc(sg.a, sg.b, -11.5);
      if (ad) {
        const hit = !srActive || Boolean(dm?.aiProjMask?.[idx]);
        svgEl("path", { d: ad, class: "naut-ov-dsp-ai", ...(hit ? {} : { opacity: "0.14" }) }, svg, doc);
      }
    });
    dayVisibleAiTasks(d).forEach((sg, idx) => {
      const ad = geom.arc(sg.a, Math.max(sg.b, sg.a + 3), 0);
      if (ad) {
        const hit = !srActive || Boolean(dm?.aiTaskMask?.[idx]);
        svgEl("path", {
          d: ad,
          stroke: "var(--naut-ai)",
          "stroke-width": "5",
          fill: "none",
          opacity: hit ? "1" : "0.14",
        }, svg, doc);
      }
    });
  }

  d.segs.forEach((sg, idx) => {
    const K = OVERVIEW_KIND_MAP[sg.k] || OVERVIEW_KIND_MAP.plan;
    const sd = geom.arc(sg.a, Math.max(sg.b, sg.a + 3), 0);
    if (!sd) return;
    const hit = !srActive || Boolean(dm?.segMask?.[idx]);
    const pathEl = svgEl("path", {
      d: sd,
      stroke: K.color,
      "stroke-width": "17",
      fill: "none",
      opacity: hit ? "1" : "0.14",
      class: sg.line != null && d.has ? "hit" : "",
    }, svg, doc);
    svgEl("title", {}, pathEl, doc).textContent = `${clock(sg.a)}–${clock(sg.b)} ${sg.l}`;
    if (sg.line != null && d.has) {
      pathEl.onclick = () => openNoteLine(plugin, d.path, sg.line);
    }
  });

  d.pts.forEach((p, idx) => {
    if (p.t < S || p.t > E) return;
    const [x, y] = geom.pt(p.t, 0);
    const isMain = p.k === "mainDone";
    const hit = !srActive || Boolean(dm?.ptMask?.[idx]);
    const ptEl = svgEl("circle", {
      cx: f1(x),
      cy: f1(y),
      r: isMain ? "4.6" : "2.5",
      fill: isMain ? OVERVIEW_KIND_MAP.main.color : "var(--naut-kw-done)",
      opacity: hit ? "1" : "0.14",
      class: "naut-ov-pt" + (p.line != null && d.has ? " hit" : ""),
    }, svg, doc);
    svgEl("title", {}, ptEl, doc).textContent = `${clock(p.t)} ${p.l}`;
    if (p.line != null && d.has) {
      ptEl.onclick = () => openNoteLine(plugin, d.path, p.line);
    }
  });

  const centerDate = svgEl("text", { x: geom.c, y: geom.c + 4, class: "naut-ov-dsp-center" }, svg, doc);
  centerDate.textContent = d.date.slice(5);

  // Item list
  const segLabels = new Set(d.segs.map((x) => x.l));
  const visAiTasks = dayVisibleAiTasks(d);
  const rows = [
    ...d.segs.map((x, idx) => ({ t: x.a, txt: `${clock(x.a)}–${clock(x.b)}`, k: x.k, l: x.l, line: x.line, hit: !srActive || Boolean(dm?.segMask?.[idx]) })),
    ...d.pts.map((p, idx) => ({ p, idx })).filter(({ p }) => !segLabels.has(p.l)).map(({ p, idx }) => ({
      t: p.t,
      txt: `${clock(p.t)} ✓`,
      k: p.k === "mainDone" ? "main" : "done",
      l: p.l,
      line: p.line,
      hit: !srActive || Boolean(dm?.ptMask?.[idx]),
    })),
    ...(showAi ? visAiTasks.map((x, idx) => ({ t: x.a, txt: `${clock(x.a)}–${clock(x.b)}`, k: "ai", l: x.l, line: x.line, hit: !srActive || Boolean(dm?.aiTaskMask?.[idx]) })) : []),
  ].sort((x, y) => x.t - y.t);

  const itemsWrap = cardEl.createDiv({ cls: "naut-ov-items" });
  if (!rows.length) {
    const emptyRow = itemsWrap.createDiv({ cls: "naut-ov-item-row" });
    emptyRow.createSpan({ cls: "naut-ov-item-t", text: "—" });
    emptyRow.createSpan();
    emptyRow.createSpan({ cls: "naut-ov-item-lbl is-muted", text: t("overview.no_timed_records") });
  } else {
    for (const r of rows) {
      const canOpen = r.line != null && d.has;
      const searchCls = srActive ? (r.hit ? " is-search-hit" : " is-search-dim") : "";
      const row = itemsWrap.createDiv({
        cls: "naut-ov-item-row" + (r.k === "ai" ? " is-ai" : "") + (canOpen ? " is-link" : "") + searchCls,
      });
      row.createSpan({ cls: "naut-ov-item-t", text: r.txt });
      const sym = r.k === "main" || r.k === "done" ? "●" : r.k === "ai" ? "▸" : "━";
      row.createSpan({ cls: `naut-ov-sym is-${r.k}`, text: sym });
      row.createSpan({ cls: "naut-ov-item-lbl", text: r.l, attr: { title: r.l } });
      if (canOpen) {
        row.onclick = () => openNoteLine(plugin, d.path, r.line);
      }
    }
  }
  if (!showAi && d.aiTasks.length) {
    const hintRow = itemsWrap.createDiv({ cls: "naut-ov-item-row is-ai" });
    hintRow.createSpan({ cls: "naut-ov-item-t" });
    hintRow.createSpan({ cls: "naut-ov-sym is-ai", text: "▸" });
    hintRow.createSpan({
      cls: "naut-ov-item-lbl",
      text: t("overview.hidden_ai_tasks_tpl", { v0: d.aiTasks.length }),
    });
  }

  // Plan vs Actual + rollover
  if (d.has) {
    cardEl.createDiv({ cls: "naut-ov-sub-h", text: t("overview.plan_vs_actual") });
    const rateTxt = d.listed ? t("overview.fulfill_pct_tpl", { v0: Math.round((d.doneN / d.listed) * 100) }) : "";
    const pipsTxt = d.mainList.length
      ? ` · ${t("overview.main_pips_tpl", {
          v0: d.mainList.map((m) => (m.s === "done" ? "●" : m.s === "doing" ? "◐" : "○")).join(""),
        })}`
      : "";
    cardEl.createDiv({
      cls: "naut-ov-daymeta",
      text: t("overview.plan_summary_tpl", { v0: d.listed, v1: d.doneN, v2: d.open.length }) + rateTxt + pipsTxt,
    });

    if (d.rolled.length) {
      const rolled = [...d.rolled].sort((a, b) => b.age - a.age);
      const listEl = cardEl.createDiv({ cls: "naut-ov-plan-list" });
      for (const o of rolled.slice(0, 6)) {
        const lineEl = listEl.createDiv({ cls: "naut-ov-plan-row" + (o.line != null ? " is-link" : "") });
        lineEl.createSpan({
          cls: "naut-ov-age" + (o.age >= 3 ? " is-old" : ""),
          text: o.age ? t("overview.rollover_days_tpl", { v0: o.age + 1 }) : t("overview.added_today"),
        });
        lineEl.createSpan({ cls: "naut-ov-item-lbl", text: o.l, attr: { title: o.l } });
        if (o.line != null) lineEl.onclick = () => openNoteLine(plugin, d.path, o.line);
      }
      if (rolled.length > 6) {
        listEl.createDiv({ cls: "naut-ov-daymeta", text: t("overview.more_items_tpl", { v0: rolled.length - 6 }) });
      }
    }

    cardEl.createDiv({
      cls: "naut-ov-daymeta" + (d.est.length ? "" : " is-faint"),
      text: d.est.length
        ? t("overview.est_compare_tpl", {
            v0: d.est.map((e) => `${e.l.slice(0, 12)} ${dur(e.est)}→${dur(e.act)}`).join("；"),
          })
        : t("overview.no_estimates_this_day"),
    });
  }

  const rt = state.meta?.ratings?.[d.date] || 0;
  const savedNote = String(state.meta?.notes?.[d.date] || "");
  const extraDet = cardEl.createEl("details", { cls: "naut-disclosure naut-ov-day-extra" });
  if (state.dayExtraOpen) {
    extraDet.open = true;
    extraDet.setAttribute?.("open", "");
  }
  extraDet.ontoggle = () => callbacks.onToggleDayExtra?.(extraDet.open);
  const extraSum = extraDet.createEl("summary", { cls: "naut-disclosure-sum naut-ov-day-extra-sum" });
  extraSum.createSpan({ text: t("overview.day_extra_toggle") });
  if (rt > 0 || savedNote) {
    const metaTag = [rt > 0 ? `★${rt}/5` : "", savedNote ? "✎" : ""].filter(Boolean).join(" · ");
    extraSum.createSpan({ cls: "naut-ov-day-extra-tag", text: metaTag });
  }
  const extraBody = extraDet.createDiv({ cls: "naut-ov-day-extra-body" });

  // Focus quality
  if (d.segN > 0) {
    extraBody.createDiv({ cls: "naut-ov-sub-h", text: t("overview.focus_quality") });
    extraBody.createDiv({
      cls: "naut-ov-daymeta",
      text: t("overview.focus_summary_tpl", {
        v0: d.segN,
        v1: dur(d.avgLen),
        v2: Math.round((d.shortN / d.segN) * 100),
      }) + (d.fragmented ? t("overview.fragmented_suffix") : ""),
    });
  } else if (d.cover === "pt") {
    extraBody.createDiv({ cls: "naut-ov-sub-h", text: t("overview.focus_quality") });
    extraBody.createDiv({ cls: "naut-ov-daymeta is-faint", text: t("overview.point_only_no_focus") });
  }

  // Self-rating + one-line review note
  extraBody.createDiv({ cls: "naut-ov-sub-h", text: t("overview.rate_title") });
  const rateRow = extraBody.createDiv({ cls: "naut-ov-rate" });
  const rateTitles = t("overview.rate_titles").split("|");
  for (let n = 1; n <= 5; n++) {
    const rb = rateRow.createEl("button", {
      cls: n <= rt ? "is-on" : "",
      text: String(n),
      attr: { type: "button", title: rateTitles[n - 1] || String(n) },
    });
    rb.onclick = () => callbacks.onSetRating?.(d.date, n);
  }
  if (rt) {
    const clearBtn = rateRow.createEl("button", {
      cls: "clear",
      text: t("overview.rate_clear"),
      attr: { type: "button" },
    });
    clearBtn.onclick = () => callbacks.onSetRating?.(d.date, 0);
  }

  extraBody.createDiv({ cls: "naut-ov-sub-h", text: t("overview.note_title") });
  const ta = extraBody.createEl("textarea", {
    cls: "naut-ov-note-ta",
    attr: { rows: "2", placeholder: t("overview.note_ph") },
  });
  ta.value = savedNote;
  const noteAct = extraBody.createDiv({ cls: "naut-ov-note-act" });
  const saveNoteBtn = noteAct.createEl("button", {
    cls: "naut-mini-btn",
    text: t("overview.save"),
    attr: { type: "button" },
  });
  saveNoteBtn.onclick = () => {
    const val = ta.value.trim();
    callbacks.onSetNote?.(d.date, val);
    new OB.Notice(val ? t("overview.note_saved") : t("overview.note_deleted"));
  };
  const writeNoteBtn = noteAct.createEl("button", {
    cls: "naut-mini-btn",
    text: d.has ? t("overview.note_write_journal") : t("overview.note_copy_journal"),
    attr: { type: "button" },
  });
  writeNoteBtn.onclick = () => {
    const val = ta.value.trim();
    if (!val) return;
    if (val !== (state.meta?.notes?.[d.date] || "")) callbacks.onSetNote?.(d.date, val);
    plugin.appendOverviewDayNote?.(d.date, d.path, val);
  };
}

/**
 * Render the Time-Window statistics card (with previous-period comparison arrows).
 */
export function renderWindowCard(cardEl, state) {
  cardEl.empty();
  const show = state.view === "dial" && Boolean(state.win);
  cardEl.classList.toggle("is-hidden", !show);
  if (!show) return;

  const days = state.model?.days || [];
  const r0 = Math.max(0, state.end - state.N + 1);
  const curDays = days.slice(r0, state.end + 1);
  const prevDays = days.slice(Math.max(0, r0 - state.N), r0);
  const w = computeWindowStats(state.win, curDays);
  const p = prevDays.length === state.N ? computeWindowStats(state.win, prevDays) : null;

  const head = cardEl.createDiv({ cls: "naut-card-h naut-ov-card-h" });
  head.createSpan({ text: t("overview.time_window") });
  head.createSpan({ cls: "naut-ov-win-tag", text: `${clock(state.win[0])}–${clock(state.win[1])}` });

  const statsGrid = cardEl.createDiv({ cls: "naut-ov-stats" });
  const addMetric = (valText, curVal, prevVal, fmt, labelText, goodUp = true) => {
    const cell = statsGrid.createDiv({ cls: "naut-ov-stat-cell" });
    const top = cell.createDiv({ cls: "naut-ov-stat-top" });
    top.createEl("b", { text: valText });
    if (prevVal != null) {
      const diff = curVal - prevVal;
      if (Math.abs(diff) < 1e-9) {
        top.createEl("i", { cls: "is-flat", text: t("overview.delta_flat") });
      } else {
        const cls = goodUp == null ? "is-flat" : (diff > 0) === goodUp ? "is-up" : "is-down";
        top.createEl("i", { cls, text: `${diff > 0 ? "↑" : "↓"}${fmt(Math.abs(diff))}` });
      }
    }
    cell.createSpan({ text: labelText });
  };

  addMetric(
    `${w.act} / ${w.days}`,
    w.act,
    p?.act,
    (x) => t("overview.days_unit_tpl", { v0: x }),
    t("overview.stat_active_days"),
    true,
  );
  addMetric(
    `${Math.round(w.share * 100)}%`,
    w.share,
    p?.share,
    (x) => t("overview.pts_unit_tpl", { v0: Math.round(x * 100) }),
    t("overview.stat_done_share_tpl", { v0: Math.round(winLen(state.win) / 14.4) }),
    true,
  );
  addMetric(
    dur(w.avg),
    w.avg,
    p?.avg,
    dur,
    t("overview.stat_avg_invest"),
    true,
  );
  addMetric(
    `${w.done} / ${w.main}`,
    w.done,
    p?.done,
    (x) => String(x),
    t("overview.stat_done_main"),
    true,
  );
  addMetric(
    dur(w.aiDay),
    w.aiDay,
    p?.aiDay,
    dur,
    t("overview.stat_ai_daily"),
    null,
  );
  addMetric(
    String(w.frag),
    w.frag,
    p?.frag,
    (x) => String(x),
    t("overview.stat_frag_segs"),
    false,
  );

  cardEl.createDiv({
    cls: "naut-ov-cmpnote",
    text: p
      ? t("overview.cmp_prev_period_tpl", { v0: prevDays[0].date.slice(5), v1: prevDays[prevDays.length - 1].date.slice(5), v2: state.N })
      : t("overview.cmp_prev_insufficient"),
  });
}
