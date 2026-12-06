import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { VIEW_TYPE } from "../../core/constants.js";
import { aiDay as resolveAiDay, aiFor, projectAiDay, resolveTaskAgentSessions } from "../../core/ai-core.js";
import { pastDayComputeSig, pastDayRenderSig } from "../../core/cache-sig.js";
import { linkUnder, statusCls } from "../../core/journal.js";
import { PRO_SCOPES } from "../../core/license.js";
import { getPinnedTaskKeys } from "../../core/pinned-tasks.js";
import { taskPriority } from "../../core/priority.js";
import { capacity, clipWorkedToMinute, isAutoTask, schedule } from "../../core/schedule.js";
import { resolveSpiralLabelPolicy } from "../../core/spiral-math.js";
import { buildSpiralScene } from "../../core/spiral-scene.js";
import { clock, dur, normalize, resolveDayBounds, workKey } from "../../core/time.js";
import { splitLines } from "../../core/tokens.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { renderCapacitySection } from "./capacity-bar.js";
import { renderSpiralHeader } from "./header.js";
import {
  advanceUpNextProgress,
  appendSpiralSlotEntry,
  clearPinnedTasksForDay,
  cycleUpNext,
  mutateUpNextLine,
  openActivePomoMenu,
  openDoneMenu,
  openEmptyBlockMenu,
  openEventMenu,
  openScheduleMenu,
  openUpNextMenu,
  recordDoneActualTime,
  setUpNextKeyword,
  setUpNextPriority,
  toggleTaskPin,
} from "./menus.js";
import { renderPomodoroBar } from "./pomo-bar.js";
import { prepareSvgHost, renderSpiralSvg } from "./svg-renderer.js";
import {
  renderAiSummary,
  renderDayReviewSection,
  renderReviewSection,
  renderTaskSectionsInto,
} from "./task-list.js";

function collectDeckAiPulses(agentDeck, ai, dayKey, cfg) {
  if (Array.isArray(ai?.pulses) && ai.pulses.length) return ai.pulses;
  if (!agentDeck || typeof agentDeck.getSessionMeta !== "function" || !Array.isArray(ai?.list)) return null;
  const buckets = new Map();
  for (const s of ai.list) {
    const meta = s?.sid ? agentDeck.getSessionMeta(s.sid) : null;
    const rounds = Array.isArray(meta?.rounds) ? meta.rounds : [];
    if (!rounds.length) continue;
    const avgTok = Math.round(((s.out || 0) + (s.fresh || 0) * 0.25) / rounds.length);
    for (const r of rounds) {
      const ms = Number(r?.doneAt || r?.startedAt || r?.at || 0);
      if (!(ms > 0)) continue;
      const d = resolveAiDay(ms, cfg);
      if (d.key !== dayKey) continue;
      const bMin = Math.floor(normalize(d.t, cfg) / 5) * 5;
      const row = buckets.get(bMin) || [bMin, 0, 0];
      const roundTok = Number(r?.out || 0) + Number(r?.tok || 0) || avgTok;
      row[1] += roundTok;
      row[2] += 1;
      buckets.set(bMin, row);
    }
  }
  return buckets.size ? [...buckets.values()].sort((a, b) => a[0] - b[0]) : null;
}

function collectDayNotePulses(app, dayKey, cfg) {
  const files = app?.vault?.getMarkdownFiles?.();
  if (!Array.isArray(files) || !files.length) return [];
  const out = [];
  for (const f of files) {
    const ms = Number(f?.stat?.mtime);
    if (!(ms > 0)) continue;
    const d = resolveAiDay(ms, cfg);
    if (d.key !== dayKey) continue;
    out.push(Math.round(normalize(d.t, cfg)));
  }
  return out;
}

/**
 * Interactive Nautilus Spiral sidebar view, composing declarative `buildSpiralScene` state
 * with thin DOM/SVG renderers and interactive task controls.
 */
export class SpiralView extends OB.ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.offset = 0;
    this._taskPriority = taskPriority;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return t("ai.nautilus_spiral"); }
  getIcon() { return "orbit"; }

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
    this._flat2dYaw = 0;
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

  _is25dEffective(cfg = this.plugin.settings) {
    return Boolean(cfg?.spiralDepth25d) && (this.plugin.checkProScope?.(PRO_SCOPES.SPIRAL_25D)?.allowed !== false);
  }

  toggleDepth25d() {
    const cfg = this.plugin.settings;
    if (!this._is25dEffective(cfg)) {
      if (this._toggling25d) return null;
      this._toggling25d = true;
      return (async () => {
        try {
          const gate = this.plugin.requireProFeature
            ? await this.plugin.requireProFeature(PRO_SCOPES.SPIRAL_25D, {
              onChanged: () => this.render({ force: true }),
            })
            : { allowed: this.plugin.checkProScope?.(PRO_SCOPES.SPIRAL_25D)?.allowed !== false };
          if (!gate.allowed) return null;
          this._exiting25d = false;
          const flatYaw = this._flat2dYaw || 0;
          this._flat2dYaw = 0;
          if (Math.abs(flatYaw) > 1e-4 && !this._spiral25dCam) {
            this._spiral25dCam = { yaw: flatYaw, zoom: 1, panX: 0, panY: 0 };
          }
          cfg.spiralDepth25d = true;
          this._pending25dEnter = true;
          this.plugin.saveSoon();
          return await this.render({ force: true });
        } finally {
          this._toggling25d = false;
        }
      })();
    }
    if (this._exiting25d) return;
    const finishExit = (finalCam) => {
      const rawYaw = Number.isFinite(finalCam?.yaw) ? finalCam.yaw : (this._spiral25dCam?.yaw || 0);
      this._exiting25d = false;
      cfg.spiralDepth25d = false;
      this._spiral25dCam = null;
      this._flat2dYaw = Math.abs(rawYaw) > 1e-4 ? rawYaw : 0;
      this.plugin.saveSoon();
      return this.render({ force: true, keepFlat2dYaw: true });
    };
    if (typeof this._exit25dTransition === "function" && !cfg.spiralCollapsed && this._play == null) {
      this._exiting25d = true;
      this._exit25dTransition((finalCam) => { finishExit(finalCam); });
      return;
    }
    return finishExit(this._spiral25dCam);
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
    const ac = (this._dotTipAc = new AbortController());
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
    this._spiral25dCleanup?.();
    this._spiral25dCleanup = null;
    this._exit25dTransition = null;
    this._pending25dEnter = false;
    this._exiting25d = false;
    this._flat2dYaw = 0;
    this._clearPomoTimer();
    this._hideDotTip();
    this.stopPlay();
    this._lastPastRenderKey = null;
  }

  date() { return this.plugin.today().add(this.offset, "days"); }
  path() { return this.plugin.journalPath(this.date()); }

  async render({ force = false, keepFlat2dYaw = false } = {}) {
    const seq = (this._renderSeq = (this._renderSeq || 0) + 1);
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
    const mirrorMap = mirrored ? mirrored.mirrorMap : new Map();
    const calSnap = isVaultFile(file) ? this.plugin.calendarFor(date) : null;
    const aiDayRaw = aiStore?.days?.[dayKey] || null;
    const gameDayRaw = (gameLog && gameLog.days[dayKey]) || null;
    const deckBindings = isVaultFile(file) ? this.plugin.deckJournalBindings(dayKey, file.path) : null;
    const containerW = root.clientWidth || this.containerEl?.clientWidth || 0;
    const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, { dayRel: realRel, debug: this.plugin.debugSpiralLabels });
    const wideLabels = labelPolicy.show;
    const allow25d = this._is25dEffective(cfg);
    const renderCfg = allow25d === Boolean(cfg.spiralDepth25d) ? cfg : { ...cfg, spiralDepth25d: allow25d };
    const computeSig = isPastStatic && effContent != null
      ? pastDayComputeSig({ dayKey, content: effContent, cfg, cal: calSnap, mirrorSig: mirrored?.sig || "" })
      : null;
    const pastRenderKey = isPastStatic && computeSig != null
      ? pastDayRenderSig({
        computeSig,
        cfg: renderCfg,
        aiDay: aiDayRaw,
        gameDay: gameDayRaw,
        deckCount: deckBindings ? deckBindings.size : 0,
        wideLabels,
        labelWidthBucket: wideLabels ? Math.round(containerW / 24) : 0,
        pinnedKeys: getPinnedTaskKeys(cfg.pinnedTasks, dayKey),
      })
      : null;
    const resetFlat2d = !allow25d && !keepFlat2dYaw && Math.abs(this._flat2dYaw || 0) > 1e-4;
    if (!allow25d && !keepFlat2dYaw) this._flat2dYaw = 0;
    if (pastRenderKey && !force && !this._enter && !resetFlat2d && this._lastPastRenderKey === pastRenderKey && root.childElementCount > 0) return;
    this._lastPastRenderKey = pastRenderKey;

    clearTimeout(this._hoverClose);
    this._hoverListeners?.abort();
    this._hoverListeners = null;
    this._spiral25dCleanup?.();
    this._spiral25dCleanup = null;
    this._exit25dTransition = null;
    this._exiting25d = false;
    if (cfg.spiralCollapsed || playing) this._pending25dEnter = false;
    this._clearPomoTimer();
    this._hideDotTip();
    root.empty();
    const enter = !!this._enter;
    this._enter = false;
    root.toggleClass("naut-enter", enter);
    root.toggleClass("naut-playing", playing);
    root.onclick = (e) => {
      if (e.target?.closest?.(".naut-seg, .naut-seg-3d, .naut-hit, .naut-gap, .naut-slot, .naut-log, .naut-row, .naut-ai-col, .naut-proj-head")) {
        this.plugin.sound("tick");
      }
    };
    root.removeClass("naut-has-hot");

    const hdr = renderSpiralHeader({ root, view: this, plugin: this.plugin, file, date, dayKey, cfg, labelPolicy, playing, depth25dActive: allow25d });
    if (hdr.missingFile) return;

    const nowM = OB.moment();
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
        playing,
      }));
      if (isPastStatic && computeSig != null && this.plugin.pastDayCache) {
        this.plugin.pastDayCache.delete(dayKey);
        this.plugin.pastDayCache.set(dayKey, { sig: computeSig, items, M, cal, orphans, plan });
        if (this.plugin.pastDayCache.size > 60) {
          const oldest = this.plugin.pastDayCache.keys().next().value;
          if (oldest !== undefined) this.plugin.pastDayCache.delete(oldest);
        }
      }
    }

    const ai = projectAiDay(aiDayRaw, cfg);
    const catalog = aiStore?.agents || this.plugin._deckAgentCatalog || null;
    const agentDeck = this.plugin.agentDeck();
    const journalLines = splitLines(effContent);
    const games = gameDayRaw || [];
    const rv = cfg.showReview !== false && dayRel >= 0 ? this.plugin.reviewData() : null;

    const linked = new Map();
    const link = (item, el) => {
      const all = linked.get(item) || linked.set(item, []).get(item);
      all.push(el);
      el.addEventListener("mouseenter", () => { for (const x of all) x.classList.add("is-hot"); });
      el.addEventListener("mouseleave", () => { for (const x of all) x.classList.remove("is-hot"); });
    };
    const aiName = (x) => x.title || (x.text || "").split(" / ")[0].slice(0, 40) || x.dir;
    const aiMemo = new Map();
    const aiOf = (item) => {
      if (!ai || !ai.list || item.kind === "event" || item.cal) return [];
      if (!aiMemo.has(item)) {
        const segs = item.segs || (item.state === "done" ? item.segments : item.workedN != null ? item.segments.slice(0, item.workedN) : item.worked);
        aiMemo.set(item, aiFor(segs, ai.list, item.label));
      }
      return aiMemo.get(item);
    };

    const deck = dayRel === 0 && !playing ? agentDeck : null;
    const deckByBlock = new Map(), deckByKey = new Map();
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
    const sessionStateOf = (sid) => {
      if (!sid || dayRel !== 0 || playing) return null;
      return stateOf(sid) || this.plugin._ai?.live?.get(sid)?.state || null;
    };
    const autoKeys = this.plugin.autoKeys(dayKey);
    this._sessionCtx = { file, dayKey, journalLines, deckBindings, aiDay: ai, aiOf, autoKeys, agentDeck };

    const capSlot = root.createDiv();
    const pomoSlot = dayRel === 0 && (cfg.showPomodoro !== false || Boolean(cfg.pomodoro?.active)) ? root.createDiv() : null;
    const svgHost = cfg.spiralCollapsed
      ? null
      : prepareSvgHost({ root, showLabels: !playing && wideLabels, depth25d: allow25d });

    if (cfg.spiralCollapsed) {
      const cBar = root.createDiv({ cls: "naut-collapsed-bar", text: t("spiral.spiral_collapsed_click_to_expand") });
      cBar.onclick = () => { cfg.spiralCollapsed = false; this.plugin.saveSoon(); this.render({ force: true }); };
    }

    const scene = buildSpiralScene({
      dayKey,
      dateShortLabel: date.format("M/D"),
      weekdayLabel: date.format("ddd"),
      items,
      orphans,
      plan,
      cfg: renderCfg,
      bounds,
      now,
      dayRel,
      playing,
      aiDay: ai,
      aiPulses: allow25d ? collectDeckAiPulses(agentDeck, ai, dayKey, cfg) : null,
      notePulses: allow25d ? collectDayNotePulses(this.app, dayKey, cfg) : [],
      cam25d: allow25d ? (this._spiral25dCam || null) : null,
      yaw2d: !allow25d ? (this._flat2dYaw || 0) : 0,
      agentCatalog: catalog,
      gameDay: games,
      deckStateOf,
      sessionStateOf,
      aiOf,
      containerW,
      debugSpiralLabels: this.plugin.debugSpiralLabels,
      measureLabels: svgHost?.measureLabels || null,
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
      rv,
    });

    if (pomoSlot) renderPomodoroBar({ root: pomoSlot, view: this, plugin: this.plugin, dayKey, cfg });

    const pStep = Number(cfg.progressStep) || 25;
    let svgCtl = null;
    if (svgHost) {
      svgCtl = renderSpiralSvg({
        root,
        hover: svgHost.hover,
        stage: svgHost.stage,
        svg: svgHost.svg,
        labelsG: svgHost.labelsG,
        depth25d: allow25d,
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
        aiName,
      });
      svgCtl.paintTimed(now);
      svgCtl.paintNow(now);
      if (playing && svgCtl.setHoverStatus) {
        const moment = scene.describeMoment(now, plan);
        svgCtl.setHoverStatus(moment?.time || "", moment?.text || "", moment?.sub || "");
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
      statusCls,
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
        capRefs.barTask.style.width = `${(f / tot) * 100}%`;
        capRefs.barFree.style.width = `${((curPlan.available - f) / tot) * 100}%`;
        capRefs.barOver.style.width = curPlan.overflow ? `${(curPlan.overflow / tot) * 100}%` : "0%";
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
          if (svgCtl?.centerSubEl && dayRel === 0 && !(scene.reviewTrack.items?.length)) {
            const k = curC.status.key;
            const over = k === "overload" || k === "fragmented";
            svgCtl.centerSubEl.setAttribute("class", "naut-center-sub" + (over ? " is-over" : ""));
            svgCtl.centerSubEl.textContent = scene.fmtCenterCap(curC);
          }
          if (svgCtl?.setHoverStatus) {
            const moment = scene.describeMoment(curMin, curPlan);
            svgCtl.setHoverStatus(moment?.time || "", moment?.text || "", moment?.sub || "");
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

  _mutateUpNext(file, dayKey, item, mutate) { return mutateUpNextLine(this, file, dayKey, item, mutate); }
  advanceUpNextProgress(file, dayKey, item, delta = 25) { return advanceUpNextProgress(this, file, dayKey, item, delta); }
  cycleUpNext(file, dayKey, item, rowIdx = 0) { return cycleUpNext(this, file, dayKey, item, rowIdx); }
  setUpNextKeyword(file, dayKey, item, kw) { return setUpNextKeyword(this, file, dayKey, item, kw); }
  setUpNextPriority(file, dayKey, item, prio) { return setUpNextPriority(this, file, dayKey, item, prio); }
  toggleTaskPin(dayKey, item) { return toggleTaskPin(this, dayKey, item); }
  clearPinnedTasks(dayKey) { return clearPinnedTasksForDay(this, dayKey); }
  openUpNextMenu(e, file, dayKey, item, curPrio = "", opts = {}) { return openUpNextMenu(this, e, file, dayKey, item, curPrio, opts); }
  openEventMenu(e, file, dayKey, item, opts = {}) { return openEventMenu(this, e, file, dayKey, item, opts); }
  openDoneMenu(e, file, item, opts = {}) { return openDoneMenu(this, e, file, item, opts); }
  openEmptyBlockMenu(e, file, dayKey, block) { return openEmptyBlockMenu(this, e, file, dayKey, block); }
  appendSpiralSlotEntry(file, dayKey, line) { return appendSpiralSlotEntry(this, file, dayKey, line); }
  recordDoneActualTime(file, dayKey, item, parsed) { return recordDoneActualTime(this, file, dayKey, item, parsed); }
  openActivePomoMenu(e, activePomo = this.plugin?.settings?.pomodoro?.active) { return openActivePomoMenu(this, e, activePomo); }
  openScheduleMenu(e, date, dayKey, anchorEl = null) { return openScheduleMenu(this, e, date, dayKey, anchorEl); }

  renderAi(list, store, date, ai) { return renderAiSummary({ list, plugin: this.plugin, store, date, ai }); }
  renderDayReview(list, items, file, dayKey, live, journalLines = []) { return renderDayReviewSection({ list, view: this, plugin: this.plugin, items, file, dayKey, live, journalLines }); }
  renderReview(list) { return renderReviewSection({ list, view: this, plugin: this.plugin }); }

  resolveTaskSessions(item, override = {}) {
    if (!item || item.kind !== "task") return [];
    const ctx = { ...(this._sessionCtx || {}), ...override };
    const lines = ctx.journalLines || null;
    const linkInfo = lines && item.line != null ? linkUnder(lines, item.line) : null;
    const deckSessions = ctx.file?.path && item.line != null && lines
      ? (this.plugin?.agentDeckBridge?.sessionsAtTask?.(ctx.file.path, item.line, lines) || [])
      : [];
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
      isAuto,
    });
  }
}
