import * as OB from "obsidian";
import { getLocale, t } from "../../i18n/index.js";
import { VIEW_TYPE } from "../../core/constants.js";
import { aiFor, projectAiDay, sliceCalendarDayAi } from "../../core/ai-core.js";
import { pastDayComputeSig, pastDayRenderSig, spiralViewRenderSig } from "../../core/cache-sig.js";
import { deckCrossDaySig } from "../../core/deck-work.js";
import { goalUnder, linkUnder, statusCls } from "../../core/journal.js";
import { PRO_SCOPES } from "../../core/license.js";
import { getPinnedTaskKeys } from "../../core/pinned-tasks.js";
import { taskPriority } from "../../core/priority.js";
import { capacity, clipWorkedToMinute, schedule } from "../../core/schedule.js";
import { buildFocusNowModel, isSameFocusTarget, makeFocusTarget, matchFocusTargetItem } from "../../core/focus-now.js";
import { resolveSpiralLabelPolicy } from "../../core/spiral-math.js";
import { buildSpiralScene } from "../../core/spiral-scene.js";
import { clock, dur, normalize, resolveDayBounds, workKey } from "../../core/time.js";
import { splitLines } from "../../core/tokens.js";
import { isScheduleCheckinVisible } from "../../core/welcome-guide.js";
import { isVaultFile } from "../../host/obsidian-guards.js";
import { observeStableWidth } from "../dom-helpers.js";
import { renderCapacitySection } from "./capacity-bar.js";
import { playFocusMorph25d, queueFocusMorphTransition } from "../focus/morph-25d.js";
import { renderFocusNowSection, renderFocusRestToggle } from "../focus/view.js";
import { renderSpiralHeader } from "./header.js";
import {
  advanceUpNextProgress, clearPinnedTasksForDay, cycleUpNext,
  mutateUpNextLine, openActivePomoMenu, openDoneMenu, openEventMenu,
  openUpNextMenu, recordDoneActualTime, setUpNextKeyword,
  setUpNextPriority, toggleTaskPin,
} from "./menus.js";
import { renderPomodoroBar } from "./pomo-bar.js";
import { bindScheduleCheckinPointer } from "./schedule-checkin.js";
import { buildLiveAiSig, collectDayNotePulses, collectDeckAiPulses, resolveViewTaskSessions } from "./session-context.js";
import { appendSpiralSlotEntry, openEmptyBlockMenu, openScheduleMenu } from "./slot-menus.js";
import { prepareSvgHost, renderSpiralSvg } from "./svg-renderer.js";
import {
  renderAiSummary, renderDayReviewSection, renderReviewSection, renderTaskSectionsInto,
} from "./task-list.js";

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
    this._unbindCheckin = bindScheduleCheckinPointer(this);
    const roTarget = this.containerEl || this.containerEl.children[1];
    this._unobserveWidth = observeStableWidth(roTarget, () => this.render(), {
      win: roTarget?.ownerDocument?.defaultView,
      debounceMs: 120,
      isActive: () => !(this.plugin.settings.showSpiralLabels === "off" && !this.plugin.settings.spiralFocusNow && !this._focusTaskTarget),
      shouldFire: (w, prevW) => Math.round(w / 24) !== Math.round(prevW / 24) || (w >= 540) !== (prevW >= 540),
    });
    if (this.plugin.settings.spiralFocusNow && this._isFocusAllowed()) {
      this.offset = this._calendarTodayOffset();
    }
    await this.render();
  }

  _calendarTodayOffset() {
    const sysToday = OB.moment?.()?.startOf?.("day");
    const logToday = this.plugin?.today?.();
    if (!sysToday || !logToday || typeof sysToday.diff !== "function") return 0;
    const d = Math.round(sysToday.diff(logToday, "days"));
    return Number.isFinite(d) ? d : 0;
  }

  go(n) {
    this.stopPlay();
    this._focusTaskTarget = null; this._multiSelect = null;
    this._pendingFocusMorph = null;
    this._focusMorphCleanup?.();
    this._focusMorphCleanup = null;
    this._agentHoverExpanded = null;
    this._spiral25dCam = null;
    this.offset = n;
    this._enter = true;
    return this.render();
  }

  async play() {
    this._multiSelect = null; this._pendingFocusMorph = null;
    this._focusMorphCleanup?.();
    this._focusMorphCleanup = null;
    if (this._play != null) {
      this.stopPlay();
      this.plugin.sound("stop");
      this.render({ force: true });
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
        this.render({ force: true });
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
    this._lastRenderKey = null;
  }

  _is25dEffective(cfg = this.plugin.settings) { return Boolean(cfg?.spiralDepth25d) && (this.plugin.checkProScope?.(PRO_SCOPES.SPIRAL_25D)?.allowed !== false); }
  _isFocusAllowed() { return this.plugin.checkProScope?.(PRO_SCOPES.FOCUS_VIEW)?.allowed !== false; }
  isItemFocused(item, dayKey = this.date().format(this.plugin.settings.format)) { return this._isFocusAllowed() && isSameFocusTarget(this._focusTaskTarget, item, dayKey); }

  _withProGate(lockKey, scope, onAllowed, opts = {}) {
    if (this[lockKey]) return null;
    this[lockKey] = true;
    return (async () => {
      try {
        const gate = this.plugin.requireProFeature
          ? await this.plugin.requireProFeature(scope, { onChanged: () => this.render({ force: true }), ...opts })
          : { allowed: this.plugin.checkProScope?.(scope)?.allowed !== false };
        return gate.allowed ? await onAllowed() : null;
      } finally { this[lockKey] = false; }
    })();
  }

  _commitFocus({ focusNow, target } = {}) {
    const cfg = this.plugin.settings;
    if (target !== undefined) this._focusTaskTarget = target;
    if (focusNow !== undefined) cfg.spiralFocusNow = focusNow;
    if (target || focusNow) cfg.spiralCollapsed = false;
    this._focusShowRest = false;
    this.plugin.saveSoon();
    return this.render({ force: true });
  }

  exitFocus() {
    queueFocusMorphTransition(this, "exit", this._lastFocusModel);
    return this._commitFocus({ focusNow: false, target: null });
  }

  focusOnItem(item, dayKey = this.date().format(this.plugin.settings.format)) {
    if (this.isItemFocused(item, dayKey)) return this.exitFocus();
    const target = makeFocusTarget(item, dayKey);
    if (!target) return null;
    const cfg = this.plugin.settings;
    const alreadyInFocus = this._isFocusAllowed() && (Boolean(cfg.spiralFocusNow) || Boolean(this._focusTaskTarget));
    return this._withProGate("_togglingFocus", PRO_SCOPES.FOCUS_VIEW, () => {
      if (!alreadyInFocus) queueFocusMorphTransition(this, "enter");
      else this._pendingFocusMorph = null;
      return this._commitFocus({ target });
    }, { touchTrial: !alreadyInFocus });
  }

  toggleFocusNow() {
    if (this._isFocusAllowed() && this._focusTaskTarget) return this.exitFocus();
    const cfg = this.plugin.settings;
    const calOff = this._calendarTodayOffset();
    if (this.offset === calOff && cfg.spiralFocusNow && this._isFocusAllowed()) {
      queueFocusMorphTransition(this, "exit", this._lastFocusModel);
      return this._commitFocus({ focusNow: false });
    }
    return this._withProGate("_togglingFocus", PRO_SCOPES.FOCUS_VIEW, () => {
      if (this.offset !== calOff) { this._pendingFocusMorph = null; this.offset = calOff; }
      else queueFocusMorphTransition(this, "enter", null);
      return this._commitFocus({ focusNow: true, target: null });
    });
  }

  toggleDepth25d() {
    const cfg = this.plugin.settings;
    if (!this._is25dEffective(cfg)) {
      return this._withProGate("_toggling25d", PRO_SCOPES.SPIRAL_25D, () => {
        this._exiting25d = false;
        this._spiral25dCam = null;
        cfg.spiralDepth25d = true;
        this._pending25dEnter = true;
        this.plugin.saveSoon();
        return this.render({ force: true });
      });
    }
    if (this._exiting25d) return;
    const finishExit = () => {
      this._exiting25d = false;
      cfg.spiralDepth25d = false;
      this._spiral25dCam = null;
      this.plugin.saveSoon();
      return this.render({ force: true });
    };
    if (typeof this._exit25dTransition === "function" && !cfg.spiralCollapsed && this._play == null) {
      this._exiting25d = true;
      this._exit25dTransition(() => { finishExit(); });
      return;
    }
    return finishExit();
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
    this._unobserveWidth?.();
    this._unobserveWidth = null;
    this._unbindCheckin?.();
    this._unbindCheckin = null;
    clearTimeout(this._hoverClose);
    this._hoverListeners?.abort();
    this._hoverListeners = null;
    this._spiral25dCleanup?.(); this._focusMorphCleanup?.(); this._headerHelpClose?.();
    this._multiSelect = this._headerHelpClose = this._spiral25dCleanup = this._focusMorphCleanup = this._focusTaskTarget = this._pendingFocusMorph = this._exit25dTransition = this._spiral25dCam = null;
    this._pending25dEnter = this._exiting25d = false;
    this._clearPomoTimer();
    this._hideDotTip();
    this.stopPlay();
    this._lastPastRenderKey = null;
    this._lastRenderKey = null;
  }

  date() { return this.plugin.today().add(this.offset, "days"); }
  path() { return this.plugin.journalPath(this.date()); }

  async render({ force = false } = {}) {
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
    const hasFile = isVaultFile(file);
    let mirrored = null;
    if (hasFile) {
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
    const continuationOrigins = mirrored?.continuationOrigins || new Map();
    const calSnap = hasFile ? this.plugin.calendarFor(date) : null;
    const aiDayRaw = aiStore?.days?.[dayKey] || null;
    const gameDayRaw = (gameLog && gameLog.days[dayKey]) || null;
    const deckBindings = hasFile ? this.plugin.deckJournalBindings(dayKey, file.path) : null;
    const containerW = root.clientWidth || this.containerEl?.clientWidth || 0;
    const labelPolicy = resolveSpiralLabelPolicy(cfg.showSpiralLabels, containerW, { dayRel: realRel, debug: this.plugin.debugSpiralLabels });
    const wideLabels = labelPolicy.show;
    const allow25d = this._is25dEffective(cfg);
    const allowFocus = this._isFocusAllowed();
    const calTodayOff = this._calendarTodayOffset();
    const isCalendarToday = this.offset === calTodayOff;
    const effectiveFocusNow = allowFocus && Boolean(cfg.spiralFocusNow);
    const renderCfg = (allow25d === Boolean(cfg.spiralDepth25d) && effectiveFocusNow === Boolean(cfg.spiralFocusNow))
      ? cfg
      : { ...cfg, spiralDepth25d: allow25d, spiralFocusNow: effectiveFocusNow };
    const hasTaskTarget = Boolean(allowFocus && this._focusTaskTarget && (!this._focusTaskTarget.dayKey || this._focusTaskTarget.dayKey === dayKey) && !playing && !cfg.spiralCollapsed && !this._forceFullSpiral);
    const focusNowCfgActive = effectiveFocusNow && isCalendarToday && !hasTaskTarget && !playing && !cfg.spiralCollapsed && !this._forceFullSpiral;
    const useCalendarFocusClock = Boolean(focusNowCfgActive && calTodayOff !== 0);
    const effectiveRel = useCalendarFocusClock ? 0 : realRel;
    const effDayCfg = useCalendarFocusClock
      ? { ...renderCfg, dayCutoff: 0, dayStart: Math.min(Number(renderCfg.dayStart) || 7, 23), dayEnd: 24 }
      : renderCfg;
    const prevCalKey = useCalendarFocusClock ? date.clone().subtract(1, "days").format(cfg.format) : "";
    const ai = useCalendarFocusClock
      ? sliceCalendarDayAi(aiStore?.days, { calendarDayKey: dayKey, prevDayKey: prevCalKey, cfg })
      : projectAiDay(aiDayRaw, cfg);
    const effectiveAiRaw = useCalendarFocusClock ? ai : aiDayRaw;
    const nowM = OB.moment();
    const realNow = useCalendarFocusClock
      ? (nowM.hours() * 60 + nowM.minutes())
      : normalize(nowM.hours() * 60 + nowM.minutes(), cfg);
    const agentDeck = this.plugin.agentDeck();
    const rv = cfg.showReview !== false && effectiveRel >= 0 && !playing ? this.plugin.reviewData() : null;
    const computeSig = effContent != null
      ? pastDayComputeSig({ dayKey, content: effContent, cfg: effDayCfg, cal: calSnap, mirrorSig: (mirrored?.sig || "") + deckCrossDaySig(ai) })
      : null;
    const pinnedKeys = getPinnedTaskKeys(cfg.pinnedTasks, dayKey);
    const checkinVisible = isScheduleCheckinVisible(cfg);
    const pastRenderKey = isPastStatic && computeSig != null && !hasTaskTarget && !focusNowCfgActive && !checkinVisible
      ? pastDayRenderSig({
        computeSig, cfg: effDayCfg, aiDay: aiDayRaw, gameDay: gameDayRaw,
        deckCount: deckBindings ? deckBindings.size : 0, wideLabels,
        labelWidthBucket: wideLabels ? Math.round(containerW / 24) : 0, pinnedKeys,
      })
      : null;
    const widthBucket = (wideLabels || hasTaskTarget || focusNowCfgActive) ? Math.round(containerW / 24) : 0;
    const pomoDayKey = useCalendarFocusClock ? this.plugin.today().format(cfg.format) : dayKey;
    const pomoSig = effectiveRel === 0 ? [
      cfg.pomodoro?.preset || "", cfg.pomodoro?.customMinutes || 0, (cfg.pomodoroHistory?.[pomoDayKey] || []).length,
      cfg.pomodoro?.active ? [cfg.pomodoro.active.id, cfg.pomodoro.active.start, cfg.pomodoro.active.dur, cfg.pomodoro.active.dayKey, cfg.pomodoro.active.label || "", cfg.pomodoro.active.task?.label || "", cfg.pomodoro.active.task?.blockId || "", cfg.pomodoro.active.task?.line ?? -1] : null,
    ] : null;
    const focusSig = [
      Boolean(this._focusShowRest), Boolean(this._forceFullSpiral), useCalendarFocusClock,
      hasTaskTarget ? [this._focusTaskTarget.key || "", this._focusTaskTarget.line ?? -1, this._focusTaskTarget.label || "", this._focusTaskTarget.dayKey || ""] : null,
    ];
    const rvSig = rv ? [rv.due ?? rv.comparedCount ?? 0, rv.done ?? rv.totalCount ?? 0, rv.total ?? rv.varianceMinutes ?? 0, rv.segs?.length || 0, rv.items?.length || 0] : null;
    const renderKey = !playing ? spiralViewRenderSig({
      dayKey, realRel: effectiveRel, filePath: file?.path || "", hasFile, computeSig, cfg: effDayCfg,
      aiDay: effectiveAiRaw, aiLiveSig: buildLiveAiSig({ realRel: effectiveRel, playing, aiDayRaw: effectiveAiRaw, deckBindings, agentDeck, plugin: this.plugin }),
      gameDay: gameDayRaw, deckCount: deckBindings ? deckBindings.size : 0, hasDeck: Boolean(agentDeck),
      wideLabels, widthBucket, pinnedKeys, nowMin: effectiveRel === 0 ? realNow : null,
      pomoSig, focusSig, rvSig, holdCount: this._upNextHold?.get(dayKey)?.size || 0,
      debugLabels: Boolean(this.plugin.debugSpiralLabels), scheduleCheckinVisible: checkinVisible, locale: getLocale(),
    }) : null;
    if (!allow25d) this._spiral25dCam = null;
    const skipUnchanged = (renderKey && this._lastRenderKey === renderKey) || (pastRenderKey && this._lastPastRenderKey === pastRenderKey);
    if (skipUnchanged && !force && !this._enter && !this._pendingFocusMorph && !this._pending25dEnter && root.childElementCount > 0) return;
    this._lastPastRenderKey = pastRenderKey;
    this._lastRenderKey = renderKey;

    clearTimeout(this._hoverClose);
    this._hoverListeners?.abort();
    this._hoverListeners = null;
    this._spiral25dCleanup?.();
    this._spiral25dCleanup = null;
    this._focusMorphCleanup?.();
    this._focusMorphCleanup = null;
    this._exit25dTransition = null;
    this._exiting25d = false;
    if (cfg.spiralCollapsed || playing) this._pending25dEnter = false;
    this._clearPomoTimer();
    this._hideDotTip();
    const prevScrollTop = !this._enter && root ? root.scrollTop : 0;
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

    const focusNowActive = hasTaskTarget || focusNowCfgActive;
    const hdr = renderSpiralHeader({ root, view: this, plugin: this.plugin, file, date, dayKey, cfg: effDayCfg, labelPolicy, playing, depth25dActive: allow25d, focusNowActive });
    if (hdr.missingFile) return;

    const now = playing ? this._play : realNow;
    const dayRel = playing ? 0 : effectiveRel;
    const bounds = resolveDayBounds(effDayCfg, dayKey).bounds;
    let items, M, cal, orphans, plan;
    const cachedDay = isPastStatic && !force && computeSig != null ? this.plugin.pastDayCache?.get(dayKey) : null;
    if (cachedDay && cachedDay.sig === computeSig) {
      ({ items, M, cal, orphans, plan } = cachedDay);
    } else {
      ({ items, M, cal, orphans, plan } = this.plugin.prepareSpiralDay(file, date, {
        aiDay: ai,
        content: effContent,
        mirrorMap,
        continuationOrigins,
        dayKey,
        realNow,
        realRel: effectiveRel,
        now,
        dayRel,
        bounds,
        playing,
        cfgOverride: useCalendarFocusClock ? effDayCfg : null,
      }));
      if (isPastStatic && !useCalendarFocusClock && computeSig != null && this.plugin.pastDayCache) {
        this.plugin.pastDayCache.delete(dayKey);
        this.plugin.pastDayCache.set(dayKey, { sig: computeSig, items, M, cal, orphans, plan });
        if (this.plugin.pastDayCache.size > 60) {
          const oldest = this.plugin.pastDayCache.keys().next().value;
          if (oldest !== undefined) this.plugin.pastDayCache.delete(oldest);
        }
      }
    }

    const catalog = aiStore?.agents || this.plugin._deckAgentCatalog || null;
    const journalLines = splitLines(effContent);
    const games = gameDayRaw || [];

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
      const meta = sid && (this.plugin?.agentDeckBridge?.getSessionMeta?.(sid) || deck?.usage?.meta?.get(sid) || deck?._rescanMeta?.get(sid));
      if (!meta) return null;
      return (deck?.applyExternalState?.(meta) || meta).state || null;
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
      if (item.continuationSid) return !playing && dayRel === 0 ? stateOf(item.continuationSid) : null;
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

    const focusItem = hasTaskTarget ? matchFocusTargetItem(this._focusTaskTarget, items, orphans) : null;
    if (hasTaskTarget && !focusItem) this._focusTaskTarget = null;
    const effectiveFocusActive = Boolean(focusItem) || focusNowCfgActive;

    const capSlot = effectiveFocusActive ? null : root.createDiv();
    const pomoSlot = effectiveRel === 0 && (cfg.showPomodoro !== false || Boolean(cfg.pomodoro?.active)) ? root.createDiv() : null;
    const svgHost = cfg.spiralCollapsed || effectiveFocusActive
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
      cfg: effDayCfg,
      bounds,
      now,
      dayRel,
      playing,
      aiDay: ai,
      aiPulses: allow25d ? collectDeckAiPulses(agentDeck, ai, dayKey, effDayCfg, this.plugin?.agentDeckBridge) : null,
      notePulses: allow25d ? collectDayNotePulses(this.app, dayKey, effDayCfg) : [],
      cam25d: allow25d ? (this._spiral25dCam || null) : null,
      agentCatalog: catalog,
      gameDay: games,
      deckStateOf,
      sessionStateOf,
      aiOf,
      containerW,
      debugSpiralLabels: this.plugin.debugSpiralLabels,
      focusOnly: effectiveFocusActive,
      measureLabels: svgHost?.measureLabels || null,
      pomoDayKey,
    });
    if (!effectiveFocusActive) this._lastSpiralScene = scene;

    const pStep = Number(cfg.progressStep) || 25;
    const pendingMorph = this._pendingFocusMorph;
    this._pendingFocusMorph = null;

    const capCommon = { plugin: this.plugin, file, date, cfg: effDayCfg, cap: scene.capacity, rawGaps: scene.rawGaps, items, orphans, plan, effContent, M, cal, games, bounds, now, dayRel, rv };
    if (effectiveFocusActive) {
      if (pomoSlot) renderPomodoroBar({ root: pomoSlot, view: this, plugin: this.plugin, dayKey: pomoDayKey, cfg: effDayCfg });
      const aiSessions = focusItem ? this.resolveTaskSessions(focusItem) : [];
      const focusGoal = focusItem && !focusItem.continuationSid && focusItem.line != null ? goalUnder(journalLines, focusItem.line) : "";
      const focusModel = buildFocusNowModel({ scene, items, plan, now, dayRel, depth25d: allow25d, deckStateOf, focusItem, aiSessions, containerW, focusGoal, autoKeys });
      this._lastFocusModel = focusModel;
      const focusRes = renderFocusNowSection({
        root, focusModel, view: this, plugin: this.plugin, file, date, dayKey,
        bounds, items, autoKeys, pStep, journalLines, now, dayRel, agentDeck, deckBindings, aiName, link,
        deferTextMeasure: Boolean(pendingMorph?.direction === "enter" && allow25d),
      });
      if (pendingMorph?.direction === "enter" && allow25d && focusRes?.stage && focusRes?.svg) {
        focusRes.svg.style.opacity = "0";
        this._focusMorphCleanup = playFocusMorph25d({
          stage: focusRes.stage, targetSvg: focusRes.svg, sourceRect: pendingMorph.sourceRect || null,
          spiralScene: pendingMorph.scene, spiralCam: pendingMorph.cam,
          focusModel, palette: pendingMorph.palette, direction: "enter",
          onDone: () => { this._focusMorphCleanup = null; focusRes.refineText?.(); focusRes.svg.style.opacity = ""; },
        });
      } else {
        focusRes?.refineText?.();
      }
      const restOpen = Boolean(this._focusShowRest);
      renderFocusRestToggle({
        root,
        open: restOpen,
        restCount: focusModel.restCount,
        onToggle: () => { this._focusShowRest = !restOpen; this.render({ force: true }); },
      });
      if (!restOpen) {
        if (prevScrollTop > 0 && root) root.scrollTop = prevScrollTop;
        return;
      }
      renderCapacitySection({ root: root.createDiv(), ...capCommon });
    }

    const capRefs = effectiveFocusActive ? null : renderCapacitySection({ root: capSlot, ...capCommon });

    if (pomoSlot && !effectiveFocusActive) renderPomodoroBar({ root: pomoSlot, view: this, plugin: this.plugin, dayKey: pomoDayKey, cfg: effDayCfg });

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
      if (pendingMorph?.direction === "exit" && allow25d && scene.mesh25d) {
        svgHost.svg.style.opacity = "0";
        this._focusMorphCleanup = playFocusMorph25d({
          stage: svgHost.stage,
          targetSvg: svgHost.svg,
          spiralScene: scene,
          spiralCam: pendingMorph.cam,
          focusModel: pendingMorph.focusModel,
          palette: pendingMorph.palette,
          direction: "exit",
          onDone: () => {
            this._focusMorphCleanup = null;
            svgHost.svg.style.opacity = "";
          },
        });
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
          capRefs.planLeftEl.className = curC.status.key === "fragmented" ? "naut-left is-neutral" : `naut-left is-${curC.tone}`;
          capRefs.planLeftEl.textContent = t("spiral.free_tpl", { v0: curC.left });
          if (curC.status.key === "fragmented") capRefs.planLeftEl.setAttribute?.("title", t("spiral.free_fragmented_tip_tpl", { v0: curC.left }));
          else capRefs.planLeftEl.removeAttribute?.("title");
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
    if (prevScrollTop > 0 && root) root.scrollTop = prevScrollTop;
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
    return resolveViewTaskSessions({ plugin: this.plugin, sessionCtx: this._sessionCtx, item, override });
  }
}
