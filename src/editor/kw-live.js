import * as OB from "obsidian";
import { defaultHost } from "../host/desktop-adapter.js";
import { kwCue, kwLineChange } from "../core/journal.js";

export function createKwLiveExtension(plugin) {
  const cmView = (plugin?.host || defaultHost).safeNode("@codemirror/view");
  if (!cmView?.EditorView) return [];
  const { EditorView } = cmView;
  return EditorView.updateListener.of((u) => {
    if (!u.docChanged || u.view.composing || plugin.settings.uiSound === false) return;
    if (u.transactions.length && u.transactions.every((tr) => tr.isUserEvent("input.naut-priority"))) return;
    const a = u.startState.doc, b = u.state.doc, changes = [];
    let lines = 0;
    u.changes.iterChangedRanges((fa, ta, fb, tb) => {
      if (++lines > 3) return;
      const la = a.lineAt(fa), lb = b.lineAt(fb);
      if (ta > la.to || tb > lb.to) { lines = 99; return; }
      const c = kwLineChange(la.text, lb.text);
      if (c) changes.push(c);
    });
    if (!changes.length || lines > 3) return;
    const info = u.state.field(OB.editorInfoField, false);
    const fresh = plugin.kwFresh(info && info.file ? info.file.path : "", changes);
    if (fresh.length) plugin.kwSound(kwCue(fresh));
  });
}
