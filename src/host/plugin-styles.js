import pluginStyles from "nautilus-styles.css";

const FALLBACK_STYLE_ID = "nautilus-spiral-fallback-styles";
const normCss = (s) => String(s || "").replace(/\r\n?/g, "\n");

/** Keep the build's stylesheet available in each Obsidian window. */
export function registerPluginStyles(plugin, mainDocument = globalThis.document) {
  if (!mainDocument?.head) return;
  const { workspace } = plugin.app;
  const documents = new Map();
  const normPluginStyles = normCss(pluginStyles);

  const syncStyles = (doc) => {
    const fallback = doc.getElementById(FALLBACK_STYLE_ID);
    const nativeStyles = Array.from(doc.styleSheets).some((sheet) => (
      sheet.ownerNode !== fallback && !sheet.disabled && normCss(sheet.ownerNode?.textContent) === normPluginStyles
    ));
    if (nativeStyles) {
      fallback?.remove();
      return;
    }
    if (fallback) return;

    const style = doc.createElement("style");
    style.id = FALLBACK_STYLE_ID;
    style.textContent = pluginStyles;
    doc.head.appendChild(style);
  };

  const watchStyles = (doc) => {
    if (!doc?.head || documents.has(doc)) return;
    const MO = doc.defaultView?.MutationObserver;
    if (!MO) return;
    // Obsidian can append its stylesheet after the plugin's onload completes.
    const observer = new MO(() => syncStyles(doc));
    observer.observe(doc.head, { childList: true, subtree: true, characterData: true });
    documents.set(doc, observer);
    syncStyles(doc);
  };

  const unwatchStyles = (doc) => {
    documents.get(doc)?.disconnect();
    documents.delete(doc);
    doc.getElementById(FALLBACK_STYLE_ID)?.remove();
  };

  watchStyles(mainDocument);
  workspace.onLayoutReady(() => {
    if (!documents.has(mainDocument)) return;
    workspace.iterateAllLeaves((leaf) => watchStyles(leaf.view?.containerEl?.ownerDocument));
  });
  plugin.registerEvent(workspace.on("window-open", (win) => watchStyles(win.doc)));
  plugin.registerEvent(workspace.on("window-close", (win) => unwatchStyles(win.doc)));
  plugin.registerEvent(workspace.on("css-change", () => {
    for (const doc of documents.keys()) syncStyles(doc);
  }));
  plugin.register(() => {
    for (const doc of documents.keys()) unwatchStyles(doc);
  });
}
