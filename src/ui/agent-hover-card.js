import { t } from "../i18n/index.js";
import { AI_AGENTS } from "../core/constants.js";
import { aiAgentColor, aiAgentName, aiHoverSession, fmtTok, tokUsed } from "../core/ai-core.js";
import { parseLink, markOwner } from "../core/journal.js";
import { pathBase } from "../core/path-utils.js";
import { clock, cleanLabel, dur, workKey } from "../core/time.js";
import { AiSessionsModal } from "./modals/ai-sessions-modal.js";

const cleanCardTitle = (v) => String(v || "").replace(/\s*\^[a-z0-9-]+\s*$/i, "").replace(/^🤖\s*/, "").trim();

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
  clearHover,
}) {
  const sessAgent = x.agent || agentKey || "claude";
  const meta = plugin?.agentDeckBridge?.getSessionMeta?.(x.sid) || deck?.usage?.meta?.get(x.sid) || deck?._rescanMeta?.get(x.sid) || plugin._ai?.live?.get(x.sid) || {};
  const info = aiHoverSession(x, meta, current);
  let item = matchedItem;
  if (!item && Array.isArray(items) && items.length) {
    const rec = deckBindings?.get(x.sid);
    item = rec?.blockId && (!rec.path || rec.path === file?.path)
      ? items.find((it) => journalLines[it.line]?.trimEnd().endsWith(`^${rec.blockId}`))
      : null;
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
      x.min && x.min > (x.overlap || 0) ? t("spiral.today_1_tpl", { v0: dur(x.min) }) : "",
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
      queued: t("spiral.queued"),
    };
    const state = stateMap[info.state];
    const progress = [state, info.progress, info.step].filter(Boolean).join(" · ");
    if (progress) box.createDiv({ cls: "naut-ai-hover-progress", text: progress });
    const used = tokUsed(x);
    const statsText = [
      x.overlap > 0 ? t("spiral.in_this_segment_tpl", { v0: dur(x.overlap) }) : "",
      t("spiral.today_1_tpl", { v0: dur(x.min || 0) }),
      used ? t("spiral.tokens_today_tpl", { v0: fmtTok(used) }) : t("spiral.token_usage_unavailable"),
    ].filter(Boolean).join(" · ");
    box.createDiv({
      cls: "naut-ai-hover-stats",
      text: statsText,
      attr: {
        title: t("spiral.daily_session_output_fresh_input_tpl", {
          v0: fmtTok(x.out || 0),
          v1: fmtTok(x.fresh || 0),
          v2: fmtTok(x.cached || 0),
        }),
      },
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
      text: t("spiral.view_original_conversation"),
    }).onclick = () => {
      clearHover(true);
      if (typeof plugin.openAgentConversation === "function") plugin.openAgentConversation(sessObj, sessAgent);
      else deck.openConversation(sessObj);
    };
    if (hasDeckClient) {
      actions.createEl("button", {
        text: t("spiral.open_in_agent_client"),
      }).onclick = () => {
        clearHover(true);
        plugin.openAgentSession(x.sid, sessAgent, sessObj);
      };
    }
  } else if (hasDeckClient) {
    actions.createEl("button", {
      text: t("spiral.open_original_dialog"),
    }).onclick = () => {
      clearHover(true);
      plugin.openAgentSession(x.sid, sessAgent, sessObj);
    };
  } else {
    if (sessAgent === "claude" || sessAgent === "codex" || sessAgent === "dsh") {
      actions.createEl("button", {
        text: t("spiral.open_original_dialog"),
      }).onclick = () => {
        clearHover(true);
        plugin.openAgentSession(x.sid, sessAgent, sessObj);
      };
    }
    if (sessAgent !== "claude") {
      actions.createEl("button", {
        text: t("spiral.session_actions"),
      }).onclick = () => {
        clearHover(true);
        const lastAt = x.segs?.length ? x.segs[x.segs.length - 1][1] : fallbackEnd;
        new AiSessionsModal(plugin, cleanCardTitle(item?.label || info.title) || agentName, [{
          list: [{ ...sessObj, related: true, stopped: !current, lastAt }],
        }]).open();
      };
    }
  }
}

/**
 * Create the top hover bar controller managing temporary tooltips and pinned/expanded Agent cards.
 */
export function createHoverController({ root, hover, getSvg, view }) {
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
  hover.addEventListener("focusout", (e) => { if (!hover.contains(e.relatedTarget)) leaveHover(); });

  const hoverListeners = (view._hoverListeners = new AbortController());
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

/**
 * Bind hover, pin, click, and double-click expanded detail card interactions onto an inner-ring Agent arc.
 */
export function bindAgentArcHover({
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
  aiName,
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
      attr: { title: sessions.map(aiName).join("\n") },
    });
    const toggle = hover.createEl("button", {
      cls: "naut-ai-hover-toggle",
      text: expanded ? t("spiral.hide_details") : t("spiral.details"),
      attr: { "aria-expanded": String(expanded) },
    });
    toggle.onclick = (e) => { e.stopPropagation(); show(!expanded, true); };
    if (explicit) {
      const unpin = hover.createEl("button", {
        cls: "naut-ai-hover-toggle",
        text: "×",
        attr: { title: t("spiral.unpin"), "aria-label": t("spiral.unpin") },
      });
      unpin.onclick = (e) => { e.stopPropagation(); clearHover(true); };
    }
    if (!expanded) return;

    hover.addClass("is-expanded");
    view._agentHoverExpanded = { agent: k, start: a, day: dayKey };
    const card = hover.createDiv({ cls: "naut-popover naut-ai-hover-card" });
    const current = dayRel === 0 && !playing;
    const deck = agentDeck;
    const viaDeck = Boolean(deck);
    if (!viaDeck) {
      card.createDiv({
        cls: "naut-ai-hover-caption",
        text: current ? t("spiral.live_session_state_tokens_are") : t("spiral.historical_period_current_live_state"),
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
        clearHover,
      });
    }
    if (!sessions.length) card.createDiv({ cls: "naut-muted", text: t("spiral.no_session_details_were_recorded") });
    if (sessions.length > 3) {
      if (viaDeck && typeof deck.activateView === "function") {
        card.createEl("button", {
          cls: "naut-ai-hover-more",
          text: t("spiral.view_all_sessions_in_agent_tpl", { v0: sessions.length }),
        }).onclick = () => {
          clearHover(true);
          deck.activateView();
        };
      } else {
        card.createEl("button", {
          cls: "naut-ai-hover-more",
          text: t("spiral.view_all_sessions_tpl", { v0: sessions.length }),
        }).onclick = () => new AiSessionsModal(plugin, `${aName} ${clock(a)}–${clock(b)}`, [{ list: sessions.map((x) => ({ ...x, related: true })) }]).open();
      }
    }
  };

  hit.addEventListener("mouseenter", () => show());
  hit.addEventListener("focus", () => show());
  hit.addEventListener("mouseleave", leaveHover);
  hit.addEventListener("blur", leaveHover);
  hit.addEventListener("click", () => show(false, true));
  hit.addEventListener("dblclick", (e) => { e.preventDefault(); e.stopPropagation(); show(true, true); });
  hit.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(true, true); } });
  if (view._agentHoverExpanded?.agent === k && view._agentHoverExpanded.start === a && view._agentHoverExpanded.day === dayKey) show(true, true);
  else if (view._agentHoverPinned?.agent === k && view._agentHoverPinned.start === a && view._agentHoverPinned.day === dayKey) show(false, true);
}

/**
 * Pin and expand the shared top Agent detail card for a task's bound/overlapping sessions
 * (used when double-clicking an AI-linked spiral segment).
 */
export function showTaskSessionsHoverCard({
  hover,
  hoverController,
  view,
  plugin,
  file,
  item,
  sessions = [],
  dayRel = 0,
  playing = false,
  agentDeck = null,
}) {
  if (!hover || !hoverController || !sessions.length) return;
  const { clearHover } = hoverController;
  clearHover(true);
  const k = sessions[0]?.agent || "claude";
  const catalog = plugin?._deckAgentCatalog || plugin?.agentDeckBridge?.getCatalog?.() || (typeof agentDeck?.agentCatalog === "function" ? agentDeck.agentCatalog() : agentDeck?.catalog) || null;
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
    attr: { title: t("spiral.unpin"), "aria-label": t("spiral.unpin") },
  });
  unpin.onclick = (e) => { e.stopPropagation(); clearHover(true); };

  const card = hover.createDiv({ cls: "naut-popover naut-ai-hover-card" });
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
      clearHover,
    });
  }
  if (sessions.length > 3) {
    card.createEl("button", {
      cls: "naut-ai-hover-more",
      text: t("spiral.view_all_sessions_tpl", { v0: sessions.length }),
    }).onclick = () => {
      clearHover(true);
      new AiSessionsModal(plugin, cleanCardTitle(item?.label) || aName, [{ list: sessions.map((x) => ({ ...x, related: true })) }]).open();
    };
  }
}
