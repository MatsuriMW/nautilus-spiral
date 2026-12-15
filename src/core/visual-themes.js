export const DEFAULT_VISUAL_THEME = "paper";

export const VISUAL_THEME_IDS = Object.freeze(["paper", "ink-dark", "parchment", "vivid"]);

const INK_DARK_MATERIAL = Object.freeze({
  lightHex: "#e8effc",
  shadeHex: "#05070c",
  planMix: 0.92,
  workedMix: 0.72,
  doneMix: 0.82,
  wallOut: 0.68,
  wallIn: 0.50,
  wallCap: 0.58,
  dimWallOut: 0.84,
  dimWallIn: 0.78,
  dimWallCap: 0.81,
  ridgeMix: 0.70,
  ridgeAlpha: 0.78,
  ridgeBackAlpha: 0.38,
  lightStrength: 0.11,
  overviewMix: 0.90,
  overviewSatBoost: 0.12,
  overviewLightBoost: 0.07,
  overviewWallOut: 0.74,
  overviewWallIn: 0.58,
  overviewWallCap: 0.66,
});

/**
 * Pure declarative visual & 2.5D material/lighting presets shared by CSS tokens, Canvas renderers, and exports.
 * Keeps `src/core/` zero-host/zero-DOM while enabling auto Light/Dark matching and independent stage themes.
 */
export const VISUAL_THEMES = Object.freeze([
  {
    id: "paper",
    nameKey: "theme.paper",
    descKey: "theme.paper_desc",
    surfaceMode: "host",
    light: {
      lightHex: "#ffffff",
      shadeHex: "#1c212b",
      planMix: 0.84,
      workedMix: 0.52,
      doneMix: 0.66,
      wallOut: 0.72,
      wallIn: 0.56,
      wallCap: 0.64,
      dimWallOut: 0.86,
      dimWallIn: 0.80,
      dimWallCap: 0.83,
      ridgeMix: 0.62,
      ridgeAlpha: 0.85,
      ridgeBackAlpha: 0.44,
      lightStrength: 0.09,
      overviewMix: 0.88,
      overviewSatBoost: 0.16,
      overviewLightBoost: 0.11,
      overviewWallOut: 0.84,
      overviewWallIn: 0.72,
      overviewWallCap: 0.78,
    },
    dark: INK_DARK_MATERIAL,
  },
  {
    id: "ink-dark",
    nameKey: "theme.ink_dark",
    descKey: "theme.ink_dark_desc",
    surfaceMode: "dark",
    light: INK_DARK_MATERIAL,
    dark: INK_DARK_MATERIAL,
  },
  {
    id: "parchment",
    nameKey: "theme.parchment",
    descKey: "theme.parchment_desc",
    surfaceMode: "tinted",
    light: {
      lightHex: "#fffdf7",
      shadeHex: "#33291f",
      planMix: 0.86,
      workedMix: 0.54,
      doneMix: 0.68,
      wallOut: 0.74,
      wallIn: 0.58,
      wallCap: 0.66,
      dimWallOut: 0.86,
      dimWallIn: 0.80,
      dimWallCap: 0.83,
      ridgeMix: 0.62,
      ridgeAlpha: 0.85,
      ridgeBackAlpha: 0.44,
      lightStrength: 0.09,
      overviewMix: 0.88,
      overviewSatBoost: 0.12,
      overviewLightBoost: 0.09,
      overviewWallOut: 0.84,
      overviewWallIn: 0.72,
      overviewWallCap: 0.78,
    },
    dark: {
      lightHex: "#f6ecda",
      shadeHex: "#0a0806",
      planMix: 0.90,
      workedMix: 0.66,
      doneMix: 0.76,
      wallOut: 0.70,
      wallIn: 0.54,
      wallCap: 0.62,
      dimWallOut: 0.84,
      dimWallIn: 0.78,
      dimWallCap: 0.81,
      ridgeMix: 0.72,
      ridgeAlpha: 0.74,
      ridgeBackAlpha: 0.36,
      lightStrength: 0.10,
      overviewMix: 0.88,
      overviewSatBoost: 0.10,
      overviewLightBoost: 0.06,
      overviewWallOut: 0.74,
      overviewWallIn: 0.58,
      overviewWallCap: 0.66,
    },
  },
  {
    id: "vivid",
    nameKey: "theme.vivid",
    descKey: "theme.vivid_desc",
    surfaceMode: "host",
    light: {
      lightHex: "#ffffff",
      shadeHex: "#1c212b",
      planMix: 0.94,
      workedMix: 0.76,
      doneMix: 0.88,
      wallOut: 0.74,
      wallIn: 0.58,
      wallCap: 0.66,
      dimWallOut: 0.86,
      dimWallIn: 0.80,
      dimWallCap: 0.83,
      ridgeMix: 0.60,
      ridgeAlpha: 0.90,
      ridgeBackAlpha: 0.44,
      lightStrength: 0.10,
      overviewMix: 0.94,
      overviewSatBoost: 0.20,
      overviewLightBoost: 0.08,
      overviewWallOut: 0.86,
      overviewWallIn: 0.74,
      overviewWallCap: 0.80,
    },
    dark: {
      lightHex: "#eef3ff",
      shadeHex: "#06080d",
      planMix: 0.96,
      workedMix: 0.80,
      doneMix: 0.90,
      wallOut: 0.70,
      wallIn: 0.54,
      wallCap: 0.62,
      dimWallOut: 0.84,
      dimWallIn: 0.78,
      dimWallCap: 0.81,
      ridgeMix: 0.70,
      ridgeAlpha: 0.78,
      ridgeBackAlpha: 0.38,
      lightStrength: 0.10,
      overviewMix: 0.96,
      overviewSatBoost: 0.18,
      overviewLightBoost: 0.08,
      overviewWallOut: 0.76,
      overviewWallIn: 0.60,
      overviewWallCap: 0.68,
    },
  },
]);

const THEME_BY_ID = new Map(VISUAL_THEMES.map((item) => [item.id, item]));

/**
 * Normalize an arbitrary visual theme ID to one of the supported preset IDs (`"paper"` fallback).
 * @param {string | null | undefined} id
 * @returns {"paper" | "ink-dark" | "parchment" | "vivid"}
 */
export function normalizeVisualTheme(id) {
  const key = String(id || "").trim().toLowerCase();
  return THEME_BY_ID.has(key) ? /** @type {any} */ (key) : DEFAULT_VISUAL_THEME;
}

/**
 * Look up the visual theme preset descriptor for `id`.
 * @param {string | null | undefined} id
 */
export function getVisualThemeDef(id) {
  return THEME_BY_ID.get(normalizeVisualTheme(id)) || VISUAL_THEMES[0];
}

/**
 * Resolve 2.5D material/lighting parameters for a theme ID and host dark-mode state.
 * @param {string | null | undefined} id
 * @param {boolean} [isDark=false]
 */
export function resolveVisualThemeMaterial(id, isDark = false) {
  const def = getVisualThemeDef(id);
  const isDarkSurface = def.surfaceMode === "dark" || Boolean(isDark);
  const mat = isDarkSurface ? def.dark : def.light;
  return {
    ...mat,
    themeId: def.id,
    surfaceMode: def.surfaceMode,
    isDarkSurface,
  };
}
