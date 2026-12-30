/**
 * Create a two-column CSS Grid form container shared by compact Obsidian modals.
 */
export function createModalForm(parent, cls = "") {
  return parent.createDiv({ cls: cls ? `naut-modal-form ${cls}` : "naut-modal-form" });
}

/**
 * Append a labeled field row (`display: contents`) into a `createModalForm()` grid.
 */
export function addModalFieldRow(formEl, label, { rowCls = "" } = {}) {
  const row = formEl.createDiv({ cls: rowCls ? `naut-modal-row ${rowCls}` : "naut-modal-row" });
  const labelEl = row.createSpan({ cls: "naut-modal-label", text: label });
  const fieldEl = row.createDiv({ cls: "naut-modal-field" });
  return { row, labelEl, fieldEl };
}
