/**
 * Pure runtime extension hook registry for isolating optional local-only
 * enhancements from public core & plugin modules without static imports.
 */
export function createHookRegistry() {
  return {
    extraDefaults: {},
    extraColors: {},
    extraColorDescriptions: {},
    journalLineSkip: [],
    shouldSkipKwLine: null,
    soundSamplePlayer: null,
    soundSamplesLoader: null,
    shouldMuteSound: null,
    extraReviewParser: null,
    buildSpiralReviewTrack: null,
    buildDayReviewNote: null,
    extraReviewBudgetRows: null,
    interactiveNotifyPrompter: null,
    discordFallbackSender: null,
    commandNameFormatter: null,
    journalSeedProvider: null,
    renderLocalReminderOptions: null,
    renderLocalDiscordOption: null,
    getExtraActions: null,
  };
}

let activeHooks = createHookRegistry();

export function setHooks(hooks) {
  activeHooks = hooks || createHookRegistry();
  return activeHooks;
}

export function getHooks() {
  return activeHooks;
}

export function resetHooks() {
  activeHooks = createHookRegistry();
  return activeHooks;
}
