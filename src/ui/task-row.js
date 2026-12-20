import { taskStatus } from "../core/task-semantics.js";
import { appendPriorityBadge } from "../editor/priority-dom.js";
import { resolveToneAttr } from "./theme-tokens.js";

const ROW_STATUS_GLYPHS = {
  paused: { glyph: "⏸", kind: "paused", quiet: false },
  toreview: { glyph: "◎", kind: "toreview", quiet: false },
  needok: { glyph: "?", kind: "needok", quiet: false },
  errored: { glyph: "!", kind: "errored", quiet: false },
  hitlimit: { glyph: "⊘", kind: "hitlimit", quiet: false },
  queued: { glyph: "◷", kind: "queued", quiet: false },
  suspended: { glyph: "💤", kind: "suspended", quiet: false },
  waiting: { glyph: "💤", kind: "waiting", quiet: false },
  doing: { glyph: "●", kind: "doing", quiet: false },
  done: { glyph: "✓", kind: "done", quiet: false },
  delegated: { glyph: "↗", kind: "delegated", quiet: false },
  todo: { glyph: "·", kind: "todo", quiet: true },
};

/**
 * Resolve structured status glyph metadata for a task row from its canonical status + live Agent Deck state.
 * @param {any} item
 * @param {string | null} [deckState]
 * @returns {{ glyph: string, kind: string, quiet: boolean }}
 */
export function resolveRowStatusGlyph(item, deckState = null) {
  const st = taskStatus(item, deckState);
  return ROW_STATUS_GLYPHS[st] || ROW_STATUS_GLYPHS.todo;
}

/**
 * Resolve an automatic row status glyph (explicit glyph or paused non-UpNext open task).
 * @param {Record<string, any> | null | undefined} rowSpec
 * @param {string | null} [deckState]
 * @returns {{ glyph: string, kind: string, quiet: boolean } | null}
 */
export function resolveRowAutoGlyph(rowSpec, deckState = null) {
  if (!rowSpec) return null;
  if (rowSpec.glyph) return rowSpec.glyph;
  return !rowSpec.upNext && rowSpec.item?.paused && rowSpec.item?.state !== "done"
    ? resolveRowStatusGlyph(rowSpec.item, deckState)
    : null;
}

/**
 * Determine whether any row in a section carries an auto/explicit status glyph requiring slot reservation.
 * @param {Array<Record<string, any>>} [rows]
 * @returns {boolean}
 */
export function sectionNeedsGlyphSlot(rows = []) {
  return Array.isArray(rows)
    && rows.some((r) => Boolean(r?.glyph || (!r?.upNext && r?.item?.paused && r?.item?.state !== "done")));
}

/**
 * Classify a section's shared `.naut-time` column layout class (`is-timeless`, `is-time-nextday`, `is-time-range`, or `""`)
 * so every row inside a section shares identical horizontal alignment rails.
 * @param {Array<{ time?: string, timeless?: boolean }>} rows
 * @returns {string}
 */
export function classifySectionTimeLayout(rows = []) {
  if (!Array.isArray(rows) || !rows.length) return "";
  let anyTimed = false;
  let hasRange = false;
  let hasNextDayRange = false;
  for (const r of rows) {
    if (!r || r.timeless) continue;
    const tStr = String(r.time ?? "").trim();
    if (!tStr || tStr === "—") continue;
    anyTimed = true;
    const hasDash = /[–-]/.test(tStr);
    const hasNext = /(?:次日|\+1)/.test(tStr);
    if (hasDash && hasNext) hasNextDayRange = true;
    else if (hasDash || hasNext) hasRange = true;
  }
  if (!anyTimed) return "is-timeless";
  if (hasNextDayRange) return "is-time-nextday";
  if (hasRange) return "is-time-range";
  return "";
}

/**
 * Render a unified `.naut-row` DOM element with aligned time, status glyph, label, badge, and duration slots.
 * @param {HTMLElement | any} parent
 * @param {Record<string, any>} [spec]
 */
export function createTaskRow(parent, spec = {}) {
  const timeLayoutCls = spec.timeLayoutCls || (spec.timeless ? "is-timeless" : "");
  const cls = ["naut-row", spec.cls, timeLayoutCls].filter(Boolean).join(" ").trim();
  const tone = spec.tone || resolveToneAttr(cls, { allowDoneTone: true });
  const el = parent.createDiv({ cls, ...(tone ? { attr: { "data-naut-tone": tone } } : {}) });
  const row = typeof spec.placeFn === "function" ? spec.placeFn(el) : el;
  if (spec.borderLeftColor) row.style.borderLeftColor = spec.borderLeftColor;

  if (spec.checkbox) {
    const cb = row.createEl("input", {
      cls: "naut-sel-cb",
      attr: { type: "checkbox", "aria-label": spec.checkbox.ariaLabel || "" },
    });
    cb.checked = Boolean(spec.checkbox.checked);
    if (spec.checkbox.onclick) cb.onclick = spec.checkbox.onclick;
  }

  if (spec.statusDot) {
    const dot = row.createSpan({ cls: "naut-st-dot", text: spec.statusDot.text });
    if (spec.statusDot.onPointerEnter) dot.addEventListener("pointerenter", spec.statusDot.onPointerEnter);
    if (spec.statusDot.onPointerLeave) dot.addEventListener("pointerleave", spec.statusDot.onPointerLeave);
    if (spec.statusDot.onclick) dot.onclick = spec.statusDot.onclick;
  }

  const timeCls = spec.timeCls ? `naut-time ${spec.timeCls}` : "naut-time";
  const timeEl = timeLayoutCls === "is-timeless"
    ? null
    : row.createSpan({ cls: timeCls, text: spec.time ?? "" });

  let glyphEl = null;
  if (spec.glyph || spec.reserveGlyphSlot) {
    const g = spec.glyph || { glyph: "", kind: "none", quiet: true };
    glyphEl = row.createSpan({
      cls: `naut-row-glyph${g.kind ? ` is-glyph-${g.kind}` : ""}${g.quiet ? " is-glyph-quiet" : ""}`,
      text: g.glyph || "",
      attr: spec.glyphTip ? { title: spec.glyphTip } : {},
    });
  }

  const labelCls = spec.labelCls ? `naut-label ${spec.labelCls}` : "naut-label";
  const labelEl = row.createSpan({ cls: labelCls, attr: spec.labelAttr || {} });
  if (spec.priority) appendPriorityBadge(labelEl, spec.priority);
  else if (spec.showMainIcon) labelEl.appendText("🎯 ");
  if (spec.showCalIcon) labelEl.appendText("📅 ");
  labelEl.appendText(spec.label ?? "");

  if (spec.liveProgress) {
    labelEl.createEl("br");
    labelEl.createSpan({
      cls: "naut-cont-progress",
      text: spec.liveProgress,
      attr: { title: spec.liveProgress },
    });
  }
  if (spec.mirrorPath) {
    labelEl.createSpan({
      cls: "naut-mirror-tag",
      text: "↗",
      attr: spec.mirrorTitle ? { title: spec.mirrorTitle } : {},
    });
  }

  if (spec.aiBadge) {
    const badge = row.createSpan({
      cls: spec.aiBadge.cls,
      text: spec.aiBadge.text,
      attr: spec.aiBadge.title ? { title: spec.aiBadge.title } : {},
    });
    if (spec.aiBadge.onclick) badge.onclick = spec.aiBadge.onclick;
  }

  if (spec.focusBtn) {
    const fBtn = row.createEl("button", {
      cls: `naut-row-focus-btn${spec.focusBtn.active ? " is-active" : ""}`,
      attr: {
        type: "button",
        ...(spec.focusBtn.title ? { title: spec.focusBtn.title, "aria-label": spec.focusBtn.title } : {}),
        ...(spec.focusBtn.active ? { "aria-pressed": "true" } : {}),
      },
    });
    const doc = fBtn?.ownerDocument || (typeof document !== "undefined" ? document : null);
    if (doc && typeof doc.createElementNS === "function" && typeof fBtn.appendChild === "function") {
      const ns = "http://www.w3.org/2000/svg";
      const svg = doc.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("fill", "none");
      svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "2");
      svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round");
      svg.setAttribute("aria-hidden", "true");
      const circle = doc.createElementNS(ns, "circle");
      circle.setAttribute("cx", "12");
      circle.setAttribute("cy", "12");
      circle.setAttribute("r", "7");
      svg.appendChild(circle);
      for (const [x1, y1, x2, y2] of [[12, 2, 12, 6], [12, 18, 12, 22], [2, 12, 6, 12], [18, 12, 22, 12]]) {
        const ln = doc.createElementNS(ns, "line");
        ln.setAttribute("x1", String(x1));
        ln.setAttribute("y1", String(y1));
        ln.setAttribute("x2", String(x2));
        ln.setAttribute("y2", String(y2));
        svg.appendChild(ln);
      }
      fBtn.appendChild(svg);
    } else {
      fBtn.setText?.("◎");
    }
    if (spec.focusBtn.onclick) {
      fBtn.onclick = (e) => {
        e?.stopPropagation?.();
        return spec.focusBtn.onclick(e);
      };
    }
  }

  const durCls = spec.durCls ? `naut-dur ${spec.durCls}` : "naut-dur";
  const durEl = row.createSpan({
    cls: durCls,
    text: spec.dur ?? "",
    attr: spec.durTip ? { title: spec.durTip } : {},
  });

  if (spec.onclick) row.onclick = spec.onclick;
  return { row, timeEl, glyphEl, labelEl, durEl };
}
