import * as OB from "obsidian";
import { clearHostTimeout, setHostTimeout } from "../host/capabilities.js";

export const svgEl = (tag, attrs, parent, doc) => {
  const targetDoc = doc || parent?.ownerDocument || document;
  const el = targetDoc.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
};

export const LUCIDE = {
  "🔗": "link", "⏱": "timer", "🤖": "bot", "💬": "message-square", "🎯": "target", "⏸": "pause",
  "📋": "clipboard-list", "🧭": "compass", "✅": "circle-check", "📅": "calendar", "🔥": "flame", "⭐": "star",
  "💤": "moon-star", "🎮": "gamepad-2", "📏": "ruler", "☀": "sun", "🌙": "moon", "✓": "check", "⚠": "triangle-alert",
  "🌀": "shell", "🧩": "puzzle", "⏳": "hourglass", "🍚": "utensils", "😴": "bed", "📝": "notebook-pen", "👍": "thumbs-up",
  "🔁": "repeat", "🌊": "waves", "📈": "trending-up", "⚡": "zap",
  "🔴": "circle", "🟢": "circle", "🟠": "circle", "🎬": "clapperboard", "💼": "briefcase", "🛫": "send", "🏃": "footprints",
  "☕": "coffee", "⏵": "play", "📭": "inbox", "🕐": "clock", "🕛": "clock", "🕜": "clock", "🕧": "clock", "🕰": "clock",
  "🔔": "bell", "🚫": "ban", "🎉": "party-popper", "➕": "plus", "✋": "hand", "📦": "package", "📌": "pin", "💡": "lightbulb", "🗄": "database", "➡": "arrow-right",
};

const LUCIDE_TONE = { "🔴": "red", "🟢": "green", "🟠": "orange" };
const LUCIDE_RE = new RegExp(`(${Object.keys(LUCIDE).sort((a, b) => b.length - a.length).join("|")})\\uFE0F?`, "gu");
const LUCIDE_ANY = new RegExp(LUCIDE_RE.source, "u");
const LUCIDE_SCOPE = '[class*="naut-"]';

const lucideIcon = (doc, emoji) => {
  const span = doc.createElement("span");
  span.className = "naut-ico";
  span.dataset.emoji = emoji;
  if (LUCIDE_TONE[emoji]) span.dataset.tone = LUCIDE_TONE[emoji];
  OB.setIcon(span, LUCIDE[emoji]);
  return span;
};

const lucidifyText = (node) => {
  const s = node.nodeValue;
  if (!s || !LUCIDE_ANY.test(s)) return;
  const p = node.parentElement;
  if (!p || p.namespaceURI !== "http://www.w3.org/1999/xhtml" || p.closest("textarea, input, [contenteditable='true'], svg, .naut-ico")) return;
  if (p.closest(".cm-content") && !p.closest("[contenteditable='false']")) return;
  const doc = node.ownerDocument, frag = doc.createDocumentFragment();
  let last = 0;
  for (const m of s.matchAll(LUCIDE_RE)) {
    if (m.index > last) frag.appendChild(doc.createTextNode(s.slice(last, m.index)));
    frag.appendChild(lucideIcon(doc, m[1]));
    last = m.index + m[0].length;
  }
  if (last < s.length) frag.appendChild(doc.createTextNode(s.slice(last)));
  node.replaceWith(frag);
};

const lucidify = (root) => {
  if (!root) return;
  if (root.nodeType === 3) return lucidifyText(root);
  if (root.nodeType !== 1) return;
  const walk = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT), hits = [];
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (LUCIDE_ANY.test(n.nodeValue)) hits.push(n);
  hits.forEach(lucidifyText);
};

export function lucideWatch(plugin, win) {
  if (!OB.setIcon || !win || win.__nautLucide) return;
  const obs = new win.MutationObserver((recs) => {
    const added = new Set(), scope = new Map();
    const inScope = (el) => {
      if (!el) return false;
      let v = scope.get(el);
      if (v === undefined) scope.set(el, v = !!el.closest(LUCIDE_SCOPE));
      return v;
    };
    for (const r of recs) {
      if (r.type === "characterData") {
        if (!r.target.nodeValue || !LUCIDE_ANY.test(r.target.nodeValue)) continue;
        if (inScope(r.target.parentElement)) lucidifyText(r.target);
        continue;
      }
      if (!r.addedNodes.length) continue;
      const trg = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      if (inScope(trg)) r.addedNodes.forEach((n) => added.add(n));
      else {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1 && ((typeof n.className === "string" && n.className.includes("naut-")) || n.querySelector?.(LUCIDE_SCOPE))) added.add(n);
        }
      }
    }
    for (const n of added) {
      let p = n.parentNode;
      while (p && !added.has(p)) p = p.parentNode;
      if (!p && n.isConnected) lucidify(n);
    }
  });
  obs.observe(win.document.body, { childList: true, subtree: true, characterData: true });
  win.__nautLucide = obs;
  win.document.body.querySelectorAll(LUCIDE_SCOPE).forEach(lucidify);
  plugin.register(() => { obs.disconnect(); delete win.__nautLucide; });
}

/**
 * Observe stable horizontal width changes on an element, ignoring height-only shifts
 * and sub-threshold jitter (e.g. scrollbar toggles) while debouncing layout rerenders.
 */
export function observeStableWidth(el, onWidthChange, {
  win = el?.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : null),
  signal = null,
  debounceMs = 60,
  threshold = 2,
  isActive = null,
  shouldFire = null,
} = {}) {
  const RO = win?.ResizeObserver || (typeof ResizeObserver === "function" ? ResizeObserver : null);
  if (!el || !RO || typeof onWidthChange !== "function" || signal?.aborted) return () => {};

  let committedW = Math.round(el.clientWidth || 0);
  let timer = null;
  let disposed = false;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    ro.disconnect();
    if (timer) {
      clearHostTimeout(timer);
      timer = null;
    }
  };

  const ro = new RO((entries) => {
    if (disposed || signal?.aborted || (isActive && !isActive())) return;
    const raw = entries?.[0]?.contentRect?.width ?? el.clientWidth ?? 0;
    const w = Math.round(raw);
    if (!(w > 0)) return;
    const fire = typeof shouldFire === "function" ? shouldFire(w, committedW) : Math.abs(w - committedW) >= threshold;
    if (!fire) {
      if (timer) {
        clearHostTimeout(timer);
        timer = null;
      }
      return;
    }
    if (debounceMs > 0) {
      if (timer) clearHostTimeout(timer);
      timer = setHostTimeout(() => {
        timer = null;
        if (disposed || signal?.aborted || (isActive && !isActive())) return;
        const prevW = committedW;
        committedW = w;
        onWidthChange(w, prevW);
      }, debounceMs);
    } else {
      const prevW = committedW;
      committedW = w;
      onWidthChange(w, prevW);
    }
  });

  ro.observe(el);
  signal?.addEventListener?.("abort", cleanup, { once: true });
  return cleanup;
}

const ANTIGRAVITY_GRADIENT_STOPS = [
  ["0%", "#558ce6"],
  ["54%", "#4bb5a2"],
  ["76%", "#6cc48c"],
  ["100%", "#e3ba64"],
];
let svgDefsSeq = 0;

/**
 * Lazily attach shared `<defs>` (diagonal hatch, dot pattern, Antigravity gradient) to an SVG root.
 */
export function ensureSpiralDefs(svg, { prefix = "naut", hatch = false, dots = false, antigravity = null, doc = null } = {}) {
  const targetDoc = doc || svg?.ownerDocument;
  let defsEl = null;
  const ensureDefs = () => defsEl || (defsEl = svgEl("defs", {}, svg, targetDoc));
  let hatchId = null;
  if (hatch) {
    const size = typeof hatch === "object" && Number.isFinite(hatch.size) ? hatch.size : 7;
    const cls = typeof hatch === "object" && hatch.cls ? hatch.cls : "naut-hatch-stripe";
    hatchId = `${prefix}-hatch-${++svgDefsSeq}`;
    const pat = svgEl("pattern", {
      id: hatchId,
      width: size,
      height: size,
      patternUnits: "userSpaceOnUse",
      patternTransform: "rotate(45)",
    }, ensureDefs(), targetDoc);
    svgEl("line", { x1: 0, y1: 0, x2: 0, y2: size, class: cls }, pat, targetDoc);
  }
  let dotPatId = null;
  if (dots) {
    dotPatId = `${prefix}-dot-${++svgDefsSeq}`;
    const dotPat = svgEl("pattern", { id: dotPatId, width: 6, height: 6, patternUnits: "userSpaceOnUse" }, ensureDefs(), targetDoc);
    svgEl("circle", { cx: 3, cy: 3, r: 1.35, class: "naut-prog-dot" }, dotPat, targetDoc);
  }
  let agGradId = null;
  if (antigravity) {
    agGradId = `${prefix}-ag-${++svgDefsSeq}`;
    const g = svgEl("linearGradient", {
      id: agGradId,
      gradientUnits: "userSpaceOnUse",
      x1: antigravity.x1,
      y1: antigravity.y1,
      x2: antigravity.x2,
      y2: antigravity.y2,
    }, ensureDefs(), targetDoc);
    for (const [offset, color] of ANTIGRAVITY_GRADIENT_STOPS) {
      svgEl("stop", { offset, "stop-color": color }, g, targetDoc);
    }
  }
  return { defsEl, hatchId, dotPatId, agGradId };
}

/**
 * Mount a viewport-clamped floating tooltip on `doc.body` with `show`, `hide`, and `destroy` controls.
 */
export function createFloatingTip(doc, cls = "naut-ov-tip") {
  const el = doc.createElement("div");
  el.className = cls;
  el.style.display = "none";
  doc.body?.appendChild?.(el);
  const show = (ev, text) => {
    if (!text) return;
    el.textContent = text;
    el.style.display = "block";
    const winW = doc.defaultView?.innerWidth || 1000;
    const x = Math.min((ev?.clientX || 0) + 14, Math.max(8, winW - 330));
    el.style.left = `${x}px`;
    el.style.top = `${(ev?.clientY || 0) + 12}px`;
  };
  const hide = () => { el.style.display = "none"; };
  const destroy = () => { el.remove?.(); };
  return { el, show, hide, destroy };
}
