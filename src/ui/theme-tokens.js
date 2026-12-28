import { COLORS } from "../core/constants.js";
import { clamp, mixCssColors } from "../core/projection-25d.js";
import { normalizeVisualTheme, resolveVisualThemeMaterial } from "../core/visual-themes.js";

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

const TONE_BASE_ORDER = ["game", "review", "main", "prio", "task", "event"];

/**
 * Convert a single semantic tone class (e.g. `"is-kw-doing"`, `"naut-game-seg"`) into its `[data-naut-tone]` key.
 * @param {string | null | undefined} toneCls
 * @returns {string}
 */
export function toneAttrFromClass(toneCls) {
  return resolveToneAttr(toneCls, { allowDoneTone: true });
}

/**
 * Resolve the canonical `[data-naut-tone]` key from a DOM/SVG class list while matching historical precedence.
 * @param {string | null | undefined} clsStr
 * @param {{ allowDoneTone?: boolean }} [opts]
 * @returns {string}
 */
export function resolveToneAttr(clsStr, { allowDoneTone = false } = {}) {
  const tokens = new Set(String(clsStr || "").trim().split(/\s+/).filter(Boolean));
  if (!tokens.size) return "";
  if (tokens.has("is-main-done") || tokens.has("naut-main-done") || (tokens.has("is-main") && tokens.has("is-done"))) {
    return "main-done";
  }
  for (const tok of tokens) {
    const kwMatch = /^(?:is|naut)-kw-([a-z0-9-]+)$/.exec(tok);
    if (kwMatch) return `kw-${kwMatch[1]}`;
  }
  if (allowDoneTone && (tokens.has("is-done") || tokens.has("naut-done"))) return "done";
  for (const base of TONE_BASE_ORDER) {
    if (tokens.has(`is-${base}`) || tokens.has(`naut-${base}`) || (base === "game" && tokens.has("naut-game-seg"))) {
      return base;
    }
  }
  return "";
}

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
  const themeId = normalizeVisualTheme(doc?.body?.dataset?.nautTheme);
  const matBase = resolveVisualThemeMaterial(themeId, isDark);
  const useDarkFallback = matBase.isDarkSurface;
  const pctTok = (name, fb) => {
    const raw = tok(name, "");
    if (!raw) return fb;
    const num = Number.parseFloat(raw);
    if (!Number.isFinite(num)) return fb;
    return raw.includes("%") ? clamp(num / 100, 0, 1) : clamp(num, 0, 1);
  };
  const numTok = (name, fb) => {
    const raw = tok(name, "");
    if (!raw) return fb;
    const num = Number.parseFloat(raw);
    return Number.isFinite(num) ? num : fb;
  };
  const baseBg = themeId === "ink-dark"
    ? "#12161f"
    : (themeId === "parchment" ? (isDark ? "#1b1713" : "#f7f3ea") : (isDark ? "#12161f" : "#ffffff"));
  const border = hostTok("--naut-border", "--background-modifier-border", themeId === "ink-dark" || isDark ? "#273044" : "#e0e2e6");
  const track = tok("--naut-track", useDarkFallback ? "#1e2636" : mixCssColors(border, baseBg, 0.58));
  const text = hostTok("--naut-text", "--text-normal", useDarkFallback ? "#e6ecf5" : "#222222");
  const muted = hostTok("--naut-text-muted", "--text-muted", useDarkFallback ? "#9aa7bd" : "#5c6370");
  const faint = hostTok("--naut-text-faint", "--text-faint", useDarkFallback ? "#67758f" : "#8b919d");
  const bg = hostTok("--naut-bg", "--background-primary", baseBg);
  const bg2 = hostTok("--naut-bg-2", "--background-secondary", themeId === "ink-dark" || isDark ? "#191f2c" : "#f5f6f8");
  const accent = hostTok("--naut-task", "--interactive-accent", themeId === "ink-dark" || isDark ? "#6ca0d4" : "#5c86b4");
  const material = {
    planMix: pctTok("--naut-seg-plan-mix", matBase.planMix),
    workedMix: pctTok("--naut-3d-worked-mix", matBase.workedMix),
    doneMix: pctTok("--naut-3d-done-mix", matBase.doneMix),
    wallOut: pctTok("--naut-3d-wall-out", matBase.wallOut),
    wallIn: pctTok("--naut-3d-wall-in", matBase.wallIn),
    wallCap: pctTok("--naut-3d-wall-cap", matBase.wallCap),
    dimWallOut: matBase.dimWallOut,
    dimWallIn: matBase.dimWallIn,
    dimWallCap: matBase.dimWallCap,
    ridgeMix: pctTok("--naut-3d-ridge-mix", matBase.ridgeMix),
    ridgeAlpha: numTok("--naut-3d-ridge-op", matBase.ridgeAlpha),
    ridgeBackAlpha: numTok("--naut-3d-ridge-back-op", matBase.ridgeBackAlpha),
    lightStrength: pctTok("--naut-3d-sun-k", matBase.lightStrength),
    overviewMix: matBase.overviewMix,
    overviewSatBoost: matBase.overviewSatBoost,
    overviewLightBoost: matBase.overviewLightBoost,
    overviewWallOut: matBase.overviewWallOut,
    overviewWallIn: matBase.overviewWallIn,
    overviewWallCap: matBase.overviewWallCap,
  };

  const toneColors = {};
  for (const [cls, [cssVar, fb]] of Object.entries(NAUT_TONE_TOKENS)) {
    toneColors[cls] = tok(cssVar, fb);
  }
  toneColors["is-main-done"] = mixCssColors(toneColors["is-main"], toneColors["is-kw-done"], 0.45);

  return {
    cs,
    isDark,
    themeId,
    isDarkSurface: matBase.isDarkSurface,
    baseBg,
    bg,
    bg2,
    border,
    track,
    text,
    muted,
    faint,
    accent,
    light: tok("--naut-3d-light", matBase.lightHex),
    shade: tok("--naut-3d-shade", matBase.shadeHex),
    contactShadow: tok("--naut-25d-contact", matBase.isDarkSurface ? "rgba(0, 0, 0, .38)" : "rgba(28, 33, 43, .14)"),
    material,
    proSage: tok("--naut-pro-sage", isDark ? "#8da598" : "#60786c"),
    now: tok("--naut-now", "#5c6370"),
    pomo: tok("--naut-pomo", "#d45d4a"),
    purple: tok("--naut-purple", "#8f7fb6"),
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

/**
 * Apply the persisted visual theme preset (`data-naut-theme`) and custom `--naut-c-*` overrides onto `doc.body`.
 * @param {Document | null | undefined} doc
 * @param {Record<string, any> | null | undefined} settings
 */
export function applyVisualTheme(doc, settings) {
  const body = doc?.body;
  if (!body) return;
  if (body.dataset) body.dataset.nautTheme = normalizeVisualTheme(settings?.visualTheme);
  const colors = settings?.colors || {};
  for (const k in COLORS) {
    const v = colors[k];
    if (v) body.style?.setProperty?.(`--naut-c-${k}`, v);
    else body.style?.removeProperty?.(`--naut-c-${k}`);
  }
}

/**
 * Remove Nautilus visual theme attributes and custom `--naut-c-*` overrides from `doc.body`.
 * @param {Document | null | undefined} doc
 */
export function clearVisualTheme(doc) {
  const body = doc?.body;
  if (!body) return;
  if (body.dataset) delete body.dataset.nautTheme;
  for (const k in COLORS) body.style?.removeProperty?.(`--naut-c-${k}`);
}

/**
 * Switch the active visual theme preset, persist settings, apply tokens, and refresh open views.
 */
export function setVisualTheme(plugin, themeId, doc = null) {
  if (!plugin?.settings) return;
  const next = normalizeVisualTheme(themeId);
  plugin.settings.visualTheme = next;
  plugin.applyColors?.();
  if (doc && typeof document !== "undefined" && doc !== document) {
    plugin.applyColors?.(doc);
  }
  plugin.saveSoon?.();
  plugin.refreshReviewViews?.({ themeOnly: true });
}
