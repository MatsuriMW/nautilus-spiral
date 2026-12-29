import { t } from "../../i18n/index.js";
import { dur } from "../../core/time.js";
import { clearHostTimeout, setHostTimeout } from "../../host/capabilities.js";

/**
 * Format the single-line search distribution readout (`matchedDays · totalMatchedMin · peakWeek`).
 * @param {Record<string, any> | null | undefined} sr
 * @returns {string}
 */
function formatOverviewSearchReadout(sr) {
  if (!sr?.active) return "";
  if (!sr.matchedDays) return t("overview.search_readout_zero");
  const durTxt = dur(sr.totalMatchedMin || 0);
  if (sr.peakWeek?.label) {
    return t("overview.search_readout_peak_tpl", { v0: sr.matchedDays, v1: durTxt, v2: sr.peakWeek.label });
  }
  return t("overview.search_readout_tpl", { v0: sr.matchedDays, v1: durTxt });
}

/**
 * Mount the compact inline live search box + single-line distribution readout in the Overview toolbar.
 * Fast SVG/overlay updates fire synchronously on keystroke; heavier 2.5D mesh rebuilds debounce at `debounceMs` (80ms).
 */
export function mountOverviewSearchToolbar({
  parent,
  state,
  signal,
  onFastUpdate,
  onMeshUpdate,
  debounceMs = 80,
}) {
  const wrap = parent.createDiv({ cls: "naut-ov-search" });
  const field = wrap.createDiv({ cls: "naut-ov-search-field" });
  const input = field.createEl("input", {
    cls: "naut-ov-search-input",
    attr: {
      type: "search",
      placeholder: t("overview.search_placeholder"),
      "aria-label": t("overview.search_placeholder"),
      spellcheck: "false",
    },
  });
  input.value = String(state.searchQuery || "");

  const clearBtn = field.createEl("button", {
    cls: "naut-ov-search-clear is-hidden",
    text: "×",
    attr: {
      type: "button",
      title: t("overview.search_clear"),
      "aria-label": t("overview.search_clear"),
    },
  });
  const readoutEl = wrap.createSpan({ cls: "naut-ov-search-readout is-hidden" });

  let meshTimer = null;

  const cancelTimer = () => {
    if (meshTimer) {
      clearHostTimeout(meshTimer);
      meshTimer = null;
    }
  };

  const triggerUpdates = (immediateMesh = false) => {
    onFastUpdate?.();
    cancelTimer();
    if (immediateMesh || !String(state.searchQuery || "").trim()) {
      onMeshUpdate?.();
      return;
    }
    meshTimer = setHostTimeout(() => {
      meshTimer = null;
      if (!signal?.aborted) onMeshUpdate?.();
    }, debounceMs);
  };

  const clear = () => {
    cancelTimer();
    input.value = "";
    state.searchQuery = "";
    triggerUpdates(true);
  };

  input.addEventListener?.("input", () => {
    state.searchQuery = input.value;
    triggerUpdates(false);
  }, signal ? { signal } : undefined);

  input.addEventListener?.("keydown", (e) => {
    if (e.key === "Escape") {
      e.stopPropagation?.();
      if (input.value) {
        e.preventDefault?.();
        clear();
      } else {
        input.blur?.();
      }
    }
  }, signal ? { signal } : undefined);

  clearBtn.onclick = () => {
    clear();
    input.focus?.();
  };

  signal?.addEventListener?.("abort", cancelTimer, { once: true });

  return {
    el: wrap,
    field,
    input,
    clearBtn,
    readoutEl,
    clear,
    syncReadout(sr) {
      const hasQuery = Boolean(String(state.searchQuery || "").trim());
      clearBtn.classList.toggle("is-hidden", !hasQuery);
      const active = Boolean(sr?.active);
      readoutEl.classList.toggle("is-hidden", !active);
      readoutEl.classList.toggle("is-zero", active && !sr.matchedDays);
      readoutEl.setText(active ? formatOverviewSearchReadout(sr) : "");
    },
    destroy() {
      cancelTimer();
    },
  };
}
