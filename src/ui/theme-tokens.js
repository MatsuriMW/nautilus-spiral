import { mixCssColors } from "../core/projection-25d.js";

/** Canonical semantic tone class -> `[cssVar, defaultHex]` table mirroring `src/styles/base/tokens.css`. */
export const NAUT_TONE_TOKENS = Object.freeze({
  "is-event": ["--naut-event", "#d9a441"],
  "is-task": ["--naut-task", "#5c86b4"],
  "is-prio": ["--naut-prio", "#c8635f"],
  "is-main": ["--naut-main", "#cf4d4a"],
  "is-review": ["--naut-review", "#4ca3b3"],
  "is-game": ["--naut-game", "#9c6496"],
  "is-kw-todo": ["--naut-kw-todo", "#5c86b4"],
  "is-kw-doing": ["--naut-kw-doing", "#c8635f"],
  "is-kw-done": ["--naut-kw-done", "#629c7f"],
  "is-kw-paused": ["--naut-kw-paused", "#b39a3e"],
  "is-kw-waiting": ["--naut-kw-waiting", "#8f7fb6"],
  "is-kw-suspended": ["--naut-kw-suspended", "#a17f66"],
  "is-kw-toreview": ["--naut-kw-toreview", "#6fa9b8"],
  "is-kw-needok": ["--naut-kw-needok", "#bf7a45"],
  "is-kw-errored": ["--naut-kw-errored", "#93606b"],
  "is-kw-hitlimit": ["--naut-kw-hitlimit", "#8a5a8c"],
  "is-kw-queued": ["--naut-kw-queued", "#6f86a8"],
  "is-kw-delegated": ["--naut-kw-delegated", "#5b9690"],
});

/**
 * Resolve paper/ink CSS theme tokens (`--naut-*` + Obsidian fallbacks) once from an element,
 * returning structured colors, tone map, and font metadata for Canvas renderers and exports.
 * @param {Element | null | undefined} el
 * @param {Window | null} [win]
 */
export function readNautTheme(el, win = null) {
  const doc = el?.ownerDocument || (typeof document !== "undefined" ? document : null);
  const viewWin = win || doc?.defaultView || (typeof window !== "undefined" ? window : null);
  const getCS = viewWin?.getComputedStyle || (typeof getComputedStyle === "function" ? getComputedStyle : null);
  const cs = el && typeof getCS === "function" ? getCS(el) : null;
  const tok = (name, fb = "") => cs?.getPropertyValue?.(name)?.trim() || fb;
  const hostTok = (nautVar, obVar, fb) => tok(nautVar, "") || tok(obVar, fb);
  const isDark = Boolean(doc?.body?.classList?.contains?.("theme-dark"));
  const baseBg = isDark ? "#1e1e1e" : "#ffffff";
  const border = hostTok("--naut-border", "--background-modifier-border", isDark ? "#363636" : "#e0e2e6");
  const text = hostTok("--naut-text", "--text-normal", isDark ? "#dadada" : "#222222");
  const muted = hostTok("--naut-text-muted", "--text-muted", isDark ? "#a0a6b0" : "#5c6370");
  const faint = hostTok("--naut-text-faint", "--text-faint", isDark ? "#757b86" : "#8b919d");
  const bg = hostTok("--naut-bg", "--background-primary", baseBg);
  const bg2 = hostTok("--naut-bg-2", "--background-secondary", isDark ? "#262626" : "#f5f6f8");
  const accent = hostTok("--naut-task", "--interactive-accent", "#5c86b4");

  const toneColors = {};
  for (const [cls, [cssVar, fb]] of Object.entries(NAUT_TONE_TOKENS)) {
    toneColors[cls] = tok(cssVar, fb);
  }
  toneColors["is-main-done"] = mixCssColors(toneColors["is-main"], toneColors["is-kw-done"], 0.45);

  return {
    cs,
    isDark,
    baseBg,
    bg,
    bg2,
    border,
    text,
    muted,
    faint,
    accent,
    shade: tok("--naut-3d-shade", isDark ? "#07090d" : "#1c212b"),
    proSage: tok("--naut-pro-sage", isDark ? "#8da598" : "#60786c"),
    now: tok("--naut-now", "#5c6370"),
    pomo: tok("--naut-pomo", "#d45d4a"),
    orange: tok("--naut-orange", "#bf7a45"),
    streamSpace: tok("--naut-stream-space", "#050608"),
    event: toneColors["is-event"],
    task: toneColors["is-task"],
    prio: toneColors["is-prio"],
    main: toneColors["is-main"],
    review: toneColors["is-review"],
    game: toneColors["is-game"],
    done: tok("--naut-done", "#9ed6b4"),
    kwDone: toneColors["is-kw-done"],
    ai: tok("--naut-ai", "#d97757"),
    agents: {
      claude: tok("--naut-ai-claude", "#d97757"),
      codex: tok("--naut-ai-codex", "#525663"),
      workbuddy: tok("--naut-ai-workbuddy", "#17a57f"),
      dsh: tok("--naut-ai-dsh", "#4d6bfe"),
      antigravity: tok("--naut-ai-antigravity", "#558ce6"),
    },
    proj: [
      tok("--naut-proj-0", "#c76f52"),
      tok("--naut-proj-1", "#4f8a8b"),
      tok("--naut-proj-2", "#7b6ea8"),
      tok("--naut-proj-3", "#b88a44"),
      tok("--naut-proj-4", "#567ea8"),
      tok("--naut-proj-5", "#a8647c"),
    ],
    projOther: tok("--naut-proj-other", faint),
    toneColors,
    computedFont: cs?.fontFamily || "",
    mono: tok("--naut-font-mono", "ui-monospace, SFMono-Regular, Menlo, monospace"),
  };
}
