import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { AI_AGENTS } from "../../core/constants.js";
import { aiAgentColor, dayAgentKeys, fmtTok } from "../../core/ai-core.js";
import { resolveToneClass } from "../../core/spiral-scene.js";
import { clock, clockDay, clockRange, dur, elapsedText, signed } from "../../core/time.js";
import { classifySectionTimeLayout, createTaskRow, resolveRowAutoGlyph, sectionNeedsGlyphSlot } from "../task-row.js";

export class StatusModal extends OB.Modal {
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
    const rise = (el) => { el.style.setProperty("--naut-i", String(i++)); return el; };
    const go = (item) => { plugin.sound("tick"); this.close(); if (d.file) plugin.openItem(d.file, item); };
    const short = (label) => label.replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1").replace(/\s*←\s*\S+\s*$/, "");

    const head = rise(contentEl.createDiv({ cls: "naut-st-head" }));
    this.clockEl = head.createDiv({ cls: "naut-st-clock", text: OB.moment().format("HH:mm") });
    const hr = head.createDiv({ cls: "naut-st-headright" });
    hr.createDiv({ cls: "naut-st-date", text: d.date.format(t("modals.dddd_mmm_d")) });
    const frac = Math.max(0, Math.min(1, (d.now - d.S) / (d.E - d.S)));
    hr.createDiv({
      cls: "naut-st-sub",
      text: t("modals.gone_tpl", {
        v0: clock(d.S),
        v1: d.E >= 1440 ? t("modals.next_day_space") : "",
        v2: clock(d.E),
        v3: Math.round(frac * 100),
      }),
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
        C.status.key === "remaining" ? (C.free > 0 ? "positive" : "neutral") : "warning",
        C.status.key === "overload"
          ? t("modals.how_far_planned_work_exceeds")
          : C.status.key === "fragmented"
            ? t("modals.enough_time_in_total_but")
            : t("modals.time_still_free_after_everything"),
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
          v5: dur(C.totalFixed),
        }),
      }));

      const sec = (title, n) => rise(contentEl.createDiv({ cls: "naut-st-sec" })).createSpan({ text: n != null ? `${title} ${n}` : title });
      const row = ({ cls, left, label, right, item, prio = null, glyph = null, timeless = false, timeLayoutCls = "", reserveGlyphSlot = false }) => {
        const { durEl } = createTaskRow(contentEl, {
          cls: `naut-st-row ${cls}`,
          timeLayoutCls,
          timeless,
          time: left,
          timeCls: "naut-st-left",
          glyph,
          reserveGlyphSlot,
          label,
          labelCls: "naut-st-label",
          priority: prio,
          dur: right,
          durCls: "naut-st-right",
          placeFn: rise,
          onclick: item ? () => go(item) : null,
        });
        return durEl;
      };
      this.timers = [];
      if (d.doing.length) sec(t("modals.doing"), d.doing.length);
      for (const x of d.doing) {
        const el = row({
          cls: "is-doing" + (x.auto ? " is-auto" : ""),
          left: "",
          label: short(x.item.label),
          right: "",
          item: x.item,
          prio: x.item.priority,
        });
        if (x.since) this.timers.push(() => el.setText(elapsedText(Date.now() - x.since)));
        else el.setText(x.spent >= 1 ? t("review.done_tpl", { v0: dur(x.spent) }) : t("modals.in_progress"));
      }

      const upcoming = [
        ...d.events.map((e) => ({ at: Math.max(e.start, d.now), kind: "event", item: e, right: clockRange(e.start, e.end) })),
        ...d.next.map((tk) => ({ at: tk.segments[tk.workedN][0], kind: tk.prio ? "prio" : "task", item: tk, right: tk.remaining < tk.dur - 1 ? t("modals.left_tpl", { v0: dur(tk.remaining) }) : dur(tk.dur) })),
      ].sort((a, b) => a.at - b.at).slice(0, 6);
      const upcomingTimes = upcoming.map((u) => ({
        time: u.kind === "event" && u.item.start <= d.now ? t("modals.now") : clockDay(u.kind === "event" ? u.item.start : u.at),
      }));
      const upcomingTimeLayout = classifySectionTimeLayout(upcomingTimes);
      const upcomingHasPaused = sectionNeedsGlyphSlot(upcoming);
      if (upcoming.length) sec(t("modals.up_next"));
      upcoming.forEach((u, idx) => {
        const tone = resolveToneClass(u.item);
        const cls = tone && tone !== `is-${u.kind}` ? `is-${u.kind} ${tone}` : `is-${u.kind}`;
        row({
          cls,
          timeLayoutCls: upcomingTimeLayout,
          left: upcomingTimes[idx].time,
          glyph: resolveRowAutoGlyph(u),
          reserveGlyphSlot: upcomingHasPaused,
          label: short(u.item.label),
          right: u.right,
          item: u.item,
          prio: u.item.priority,
        });
      });
      if (d.over.length) {
        row({
          cls: "is-over",
          timeless: true,
          left: "",
          glyph: { glyph: "—", kind: "over", quiet: false },
          label: t("modals.won_t_fit_tpl", { v0: d.over.length, v1: d.over.slice(0, 3).map((tk) => short(tk.label)).join(t("modals.list_sep")), v2: d.over.length > 3 ? "…" : "" }),
          right: "",
          item: d.over[0],
        });
      }
      if (d.suspended.length) {
        row({
          cls: "is-paused",
          timeless: true,
          left: "",
          glyph: { glyph: "💤", kind: "suspended", quiet: false },
          label: t("modals.parked_tpl", { v0: d.suspended.length, v1: d.suspended.slice(0, 3).map((tk) => short(tk.label)).join(t("modals.list_sep")), v2: d.suspended.length > 3 ? "…" : "" }),
          right: "",
          item: d.suspended[0],
        });
      }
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
      b.onclick = () => { plugin.sound("tick"); this.close(); fn(); };
    };
    btn(t("modals.open_spiral"), plugin.hotkeyText("open"), () => plugin.activate(), true);
    if (!plugin.agentDeck?.()) btn(t("modals.agent_sessions"), plugin.hotkeyText("doing-ai"), () => plugin.showDoingAi());

    const tick = () => { this.clockEl.setText(OB.moment().format("HH:mm")); for (const f of this.timers || []) f(); };
    tick();
    this.timer = window.setInterval(tick, 1000);
  }

  onClose() { window.clearInterval(this.timer); this.contentEl.empty(); }
}
