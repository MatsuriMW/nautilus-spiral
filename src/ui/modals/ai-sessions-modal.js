import * as OB from "obsidian";
import { t } from "../../i18n/index.js";
import { AI_AGENTS } from "../../core/constants.js";
import { aiAgent, aiAgentColor, aiWhere, fmtTok, tokUsed } from "../../core/ai-core.js";
import { clock, dur } from "../../core/time.js";
import { buildTerminalResumeCommand } from "../../host/capabilities.js";

export class AiSessionsModal extends OB.Modal {
  constructor(plugin, title, groups) {
    super(plugin.app);
    this.plugin = plugin;
    this.title = title;
    this.groups = groups;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.addClass("naut-ai-modal");
    contentEl.createEl("h3", { text: this.title });
    if (typeof this.plugin.agentDeck()?.openSessionBySid !== "function") {
      contentEl.createDiv({ cls: "naut-proj-note", text: t("modals.client_terminal_and_copy_options") });
    }
    for (const g of this.groups) {
      if (g.name) {
        const h = contentEl.createDiv({ cls: "naut-ai-group" });
        h.createSpan({ text: g.name });
        if (g.sub) h.createSpan({ cls: "naut-muted", text: ` · ${g.sub}` });
      }
      const rel = g.list.filter((x) => x.related), weak = g.list.filter((x) => !x.related);
      if (!rel.length) {
        contentEl.createDiv({
          cls: "naut-proj-note",
          text: weak.length ? t("modals.no_session_looks_related_no") : t("modals.no_agent_sessions_in_this"),
        });
      }
      for (const x of rel) this.session(contentEl, x);
      if (weak.length) {
        const more = contentEl.createEl("details", { cls: "naut-ai-more" });
        more.createEl("summary", { text: t("modals.other_sessions_in_the_same_tpl", { v0: weak.length }) });
        for (const x of weak) this.session(more, x);
      }
    }
  }

  session(parent, x) {
    const agent = aiAgent(x);
    const catalog = this.plugin?._deckAgentCatalog || null;
    const box = parent.createDiv({ cls: `naut-ai-sess ${AI_AGENTS[agent] ? `naut-by-${agent}` : ""}` + (x.related ? "" : " is-weak") });
    if (!AI_AGENTS[agent]) box.style.setProperty("--naut-ai", aiAgentColor(agent, catalog));
    const first = (x.text || "").split(" / ")[0];
    box.createDiv({ cls: "naut-ai-sess-title", text: x.title || first.slice(0, 120) || t("modals.untitled") });
    if (x.title && first) box.createDiv({ cls: "naut-ai-sess-text", text: first.slice(0, 200) });
    const viaDeck = typeof this.plugin.agentDeck()?.openSessionBySid === "function";
    const cli = agent === "codex" || x.app === "cli";
    const when = x.overlap != null
      ? t("modals.overlaps_this_task_by_tpl", { v0: dur(x.overlap) })
      : x.stopped
        ? t("modals.last_active_tpl", { v0: clock(x.lastAt) })
        : t("modals.still_active_at_tpl", { v0: clock(x.lastAt) });
    const freshSub = x.fresh != null ? t("modals.fresh_input_sub", { v0: fmtTok(x.fresh) }) : "";
    box.createDiv({
      cls: "naut-ai-sess-meta",
      text: t("modals.in_this_session_that_day_tpl", {
        v0: aiWhere(x, catalog),
        v1: x.cwd || x.dir,
        v2: when,
        v3: dur(x.min),
        v4: fmtTok(tokUsed(x)),
        v5: fmtTok(x.out),
        v6: freshSub,
      }),
    });
    const bar = box.createDiv({ cls: "naut-modal-actions" });
    const canConv = typeof this.plugin.agentDeck()?.openConversation === "function";
    if (canConv) {
      bar.createEl("button", { cls: "mod-cta", text: t("spiral.view_original_conversation") }).onclick = () => {
        this.plugin.openAgentConversation({ ...x, sid: x.sid, agent }, agent);
        this.close();
      };
    }
    if (viaDeck) {
      bar.createEl("button", {
        cls: canConv ? "" : "mod-cta",
        text: canConv ? t("spiral.open_in_agent_client") : t("modals.open_session"),
      }).onclick = () => {
        this.plugin.openAgentSession(x.sid, agent, x);
        this.close();
      };
    }
    const copyText = async (text) => {
      try {
        if (!(await this.plugin.host.writeClipboard(text))) throw new Error("clipboard unavailable");
        new OB.Notice(t("modals.copied") + text);
      } catch (e) {
        console.error("[nautilus-spiral] clipboard copy failed", e);
      }
    };
    if (agent === "dsh") {
      if (!viaDeck) bar.createEl("button", { cls: "mod-cta", text: t("modals.open_deepseek_harness") }).onclick = () => { this.plugin.host.openExternalUrl("dsh://open"); this.close(); };
      bar.createEl("button", { text: t("modals.copy_session_id") }).onclick = () => copyText(x.sid);
      return;
    }
    if (agent !== "claude" && agent !== "codex") {
      bar.createEl("button", { text: t("modals.copy_session_id") }).onclick = () => copyText(x.sid);
      return;
    }
    const cmd = buildTerminalResumeCommand(agent, x.sid, x.cwd, this.plugin.host.platform());
    if (agent === "claude") {
      const desk = bar.createEl("button", { cls: cli || viaDeck ? "" : "mod-cta", text: t("modals.open_in_claude") });
      desk.onclick = () => { this.plugin.host.openExternalUrl(`claude://resume?session=${x.sid}`); this.close(); };
    }
    const canLaunchTerminal = this.plugin.host.capabilities.terminalLaunch;
    if (canLaunchTerminal) {
      const term = bar.createEl("button", { cls: cli && !viaDeck ? "mod-cta" : "", text: t("modals.continue_in_terminal") });
      term.onclick = () => { this.plugin.host.openInTerminal(cmd, x.cwd); this.close(); };
    }
    bar.createEl("button", { cls: !canLaunchTerminal && cli && !viaDeck ? "mod-cta" : "", text: t("modals.copy_command") }).onclick = () => copyText(cmd);
  }

  onClose() { this.contentEl.empty(); }
}
