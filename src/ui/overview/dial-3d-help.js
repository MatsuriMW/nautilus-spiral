import { t } from "../../i18n/index.js";
import { mount25dHelpPopover } from "../help-popover-25d.js";

function buildGuideRows(state) {
  if (state.view === "cyc") {
    if (state.cycle === "week") {
      return {
        title: t("overview.help_3d_title_cyc_week"),
        rows: [
          [t("overview.help_3d_k_path"), t("overview.help_3d_cyc_week_path")],
          [t("overview.help_3d_k_height"), t("overview.help_3d_cyc_week_height")],
          [t("overview.help_3d_k_layer"), t("overview.help_3d_layer_desc")],
        ],
      };
    }
    return {
      title: t("overview.help_3d_title_cyc_coarse"),
      rows: [
        [t("overview.help_3d_k_path"), t("overview.help_3d_cyc_coarse_path")],
        [t("overview.help_3d_k_height"), t("overview.help_3d_cyc_coarse_height")],
        [t("overview.help_3d_k_ticks"), t("overview.help_3d_cyc_coarse_ticks")],
        [t("overview.help_3d_k_layer"), t("overview.help_3d_layer_desc")],
      ],
    };
  }
  if (state.unit === "week") {
    return {
      title: t("overview.help_3d_title_dial_week"),
      rows: [
        [t("overview.help_3d_k_circ"), t("overview.help_3d_dial_circ")],
        [t("overview.help_3d_k_rad"), t("overview.help_3d_dial_week_rad")],
        [t("overview.help_3d_k_height"), t("overview.help_3d_dial_week_height")],
        [t("overview.help_3d_k_layer"), t("overview.help_3d_layer_desc")],
      ],
    };
  }
  return {
    title: t("overview.help_3d_title_dial_day"),
    rows: [
      [t("overview.help_3d_k_circ"), t("overview.help_3d_dial_circ")],
      [t("overview.help_3d_k_rad"), t("overview.help_3d_dial_day_rad")],
      [t("overview.help_3d_k_height"), t("overview.help_3d_dial_day_height")],
      [t("overview.help_3d_k_layer"), t("overview.help_3d_layer_desc")],
    ],
  };
}

/**
 * Mount the clickable `?` reading-guide button & popover for Overview 2.5D views.
 */
export function mountOverview25dHelp({ presetsBar, dialWrap, state, signal }) {
  return mount25dHelpPopover({
    btnParent: presetsBar,
    popParent: dialWrap,
    btnClass: "naut-ov-3d-help-btn",
    activeClass: "is-on",
    popClass: "naut-ov-3d-help-pop",
    btnTitle: t("overview.help_3d_btn"),
    getContent: () => ({ ...buildGuideRows(state), foot: t("overview.help_3d_gestures") }),
    signal,
  });
}
