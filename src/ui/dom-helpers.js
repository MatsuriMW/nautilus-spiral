import * as OB from "obsidian";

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
