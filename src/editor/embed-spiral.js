import * as OB from "obsidian";
import { t } from "../i18n/index.js";
import { projectAiDay } from "../core/ai-core.js";
import { VIEW_TYPE } from "../core/constants.js";
import { pastDayComputeSig } from "../core/cache-sig.js";
import { buildSpiralScene } from "../core/spiral-scene.js";
import { normalize, resolveDayBounds } from "../core/time.js";
import { svgEl } from "../ui/dom-helpers.js";

let embedSeq = 0;

function addEmbedIconBtn(parent, icon, fallbackText, label, active, onClick) {
  const btn = parent.createEl("button", {
    cls: "naut-embed-btn" + (active ? " is-on" : ""),
    attr: { type: "button", "aria-label": label, title: label },
  });
  if (OB.setIcon) OB.setIcon(btn, icon);
  else btn.setText(fallbackText);
  btn.onclick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onClick();
  };
  return btn;
}

export function drawEmbeddedSpiral(host, plugin, file, date, data, {
  now,
  dayRel,
  bounds,
  hideDone = plugin.settings.hideDoneOnSpiral,
  onToggleDone = null,
  onOpenSidebar = null,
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
    cfg: { ...cfg, showSpiralLabels: "off", hideDoneOnSpiral: Boolean(hideDone), spiralDepth25d: false },
    bounds,
    now,
    dayRel,
    playing: false,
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
        onToggleDone,
      );
    }
    if (onOpenSidebar) {
      addEmbedIconBtn(
        controls,
        "orbit",
        "🌀",
        t("spiral.open_in_sidebar"),
        false,
        onOpenSidebar,
      );
    }
  }

  const svg = svgEl("svg", {
    class: "naut-svg",
    viewBox: scene.defaultViewBox,
    role: "group",
    "aria-label": t("ai.nautilus_spiral"),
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
        class: "naut-hour-tick",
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
    if (seg.strokeWidth != null) {
      segment.style.setProperty("--naut-seg-w", `${seg.strokeWidth}px`);
      if (seg.hoverStrokeWidth != null) segment.style.setProperty("--naut-seg-hw", `${seg.hoverStrokeWidth}px`);
    }
    if (seg.hasProgressDots && dotPatId) {
      const dots = svgEl("path", { d: seg.d, class: "naut-seg-dots", stroke: `url(#${dotPatId})` }, svg);
      if (seg.dotStrokeWidth != null) dots.style.setProperty("--naut-seg-dw", `${seg.dotStrokeWidth}px`);
    }
    const item = seg.item;
    if (!item?.kind || ((item.line == null || item.line < 0) && !item.cal)) continue;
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
    segment.onkeydown = (e) => { if (e.key === "Enter") open(e); };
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
      class: ct.isReview ? "naut-center-rev" : ("naut-center-sub" + (ct.subOver ? " is-over" : "")),
    }, svg).textContent = ct.subText;
  }
}

export function registerSpiralEmbedsPlugin(plugin) {
  plugin.spiralEmbeds = new Set();
  class SpiralEmbed extends OB.MarkdownRenderChild {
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
        const eff = typeof plugin.readEffectiveJournal === "function"
          ? await plugin.readEffectiveJournal(file, { live: true })
          : await plugin.resolveJournalMirrors(await plugin.readLiveContent(file), file.path);
        const { content, mirrorMap, sig } = eff;
        if (seq !== this.seq || plugin._unloaded) return;
        const today = plugin.today();
        const dayRel = Math.sign(date.diff(today, "days"));
        const clockNow = OB.moment();
        const now = normalize(clockNow.hours() * 60 + clockNow.minutes(), cfg);
        const dayKey = date.format(cfg.format);
        const cal = plugin.calendarFor(date);
        const effectiveHideDone = this.hideDone ?? cfg.hideDoneOnSpiral;
        const pomoSig = dayRel === 0 && cfg.pomodoro?.active?.dayKey === dayKey
          ? [cfg.pomodoro.active.id, cfg.pomodoro.active.start]
          : null;
        const aiDayRaw = cfg.showAi !== false ? plugin.deckAiStore?.()?.days?.[dayKey] || null : null;
        const aiDay = aiDayRaw?._fromDeck ? projectAiDay(aiDayRaw, cfg) : null;
        const deckSig = aiDay?.deckBlockKeys
          ? JSON.stringify([aiDay.deckBlockKeys, (aiDay.list || []).filter((x) => aiDay.deckBlockKeys[x.sid]).map((x) => [x.sid, x.segs])])
          : "";
        const key = JSON.stringify([
          pastDayComputeSig({ dayKey, content, cfg, cal, mirrorSig: sig + deckSig }),
          dayRel, dayRel === 0 ? now : null, cfg.parallelDoing, cfg.splitTasks !== false, cfg.minChunk, !!cfg.topLevelBudgetOnly, effectiveHideDone, cfg.showUnrecorded !== false, pomoSig,
        ]);
        if (key === this.key) return;
        const bounds = resolveDayBounds(cfg, dayKey).bounds;
        const data = plugin.prepareSpiralDay(file, date, { aiDay, content, mirrorMap, dayKey, bounds, now, dayRel, realNow: now, realRel: dayRel });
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
          },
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
