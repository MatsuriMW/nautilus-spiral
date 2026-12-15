function render25dHelpContent(doc, pop, data, { onClose = null } = {}) {
  if (!data) return;
  pop.textContent = "";
  pop.replaceChildren?.();
  const head = doc.createElement("div");
  head.className = "naut-25d-help-title";
  head.textContent = data.title || "";
  if (typeof onClose === "function") {
    const hdr = doc.createElement("div");
    hdr.className = "naut-25d-help-head";
    hdr.appendChild(head);
    const closeBtn = doc.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "naut-25d-help-close";
    closeBtn.textContent = "×";
    closeBtn.setAttribute?.("aria-label", "×");
    closeBtn.onclick = (ev) => {
      ev?.stopPropagation?.();
      onClose();
    };
    hdr.appendChild(closeBtn);
    pop.appendChild(hdr);
  } else {
    pop.appendChild(head);
  }
  for (const [k, v] of data.rows || []) {
    const row = doc.createElement("div");
    row.className = "naut-25d-help-row";
    const kEl = doc.createElement("span");
    kEl.className = "naut-25d-help-k";
    kEl.textContent = k;
    const vEl = doc.createElement("span");
    vEl.className = "naut-25d-help-v";
    vEl.textContent = v;
    row.appendChild(kEl);
    row.appendChild(vEl);
    pop.appendChild(row);
  }
  if (data.foot) {
    const foot = doc.createElement("div");
    foot.className = "naut-25d-help-foot";
    foot.textContent = data.foot;
    pop.appendChild(foot);
  }
}

/**
 * Open a standalone 2.5D reading-guide dialog popover inside `popParent` (used by menu actions).
 */
export function open25dHelpPopover({
  popParent,
  popClass = "",
  getContent,
}) {
  const doc = popParent?.ownerDocument || (typeof document !== "undefined" ? document : null);
  if (!doc || !popParent || typeof doc.createElement !== "function") {
    return { pop: null, close: () => {}, isOpen: () => false };
  }
  const ac = typeof AbortController === "function" ? new AbortController() : null;
  const pop = doc.createElement("div");
  pop.className = popClass ? `naut-popover ${popClass}` : "naut-popover";
  pop.setAttribute?.("role", "dialog");
  let open = true;
  const close = () => {
    if (!open) return;
    open = false;
    ac?.abort?.();
    pop.remove?.();
  };
  render25dHelpContent(doc, pop, getContent?.(), { onClose: close });
  popParent.appendChild(pop);

  const listenOpts = ac ? { signal: ac.signal } : undefined;
  doc.addEventListener?.("pointerdown", (ev) => {
    if (!open) return;
    if (pop.contains?.(ev?.target)) return;
    close();
  }, listenOpts);
  doc.addEventListener?.("keydown", (ev) => {
    if (open && ev?.key === "Escape") close();
  }, listenOpts);

  return { pop, close, isOpen: () => open };
}

/**
 * Mount a clickable `?` reading-guide toggle button and floating popover dialog for 2.5D views.
 */
export function mount25dHelpPopover({
  btnParent,
  popParent,
  btnClass,
  activeClass = "is-active",
  popClass,
  btnTitle,
  getContent,
  signal,
}) {
  const doc = btnParent?.ownerDocument || popParent?.ownerDocument;
  if (!doc || !btnParent || !popParent || typeof doc.createElement !== "function") {
    return { btn: null, pop: null, close: () => {}, refreshIfOpen: () => {}, isOpen: () => false };
  }

  const btn = doc.createElement("button");
  btn.type = "button";
  btn.className = btnClass;
  btn.textContent = "?";
  if (btnTitle) {
    btn.title = btnTitle;
    btn.setAttribute?.("aria-label", btnTitle);
  }
  btn.setAttribute?.("aria-expanded", "false");
  btnParent.appendChild(btn);

  const pop = doc.createElement("div");
  pop.className = popClass ? `naut-popover ${popClass}` : "naut-popover";
  pop.setAttribute?.("role", "dialog");
  pop.style.display = "none";
  popParent.appendChild(pop);

  let open = false;

  const renderContent = () => render25dHelpContent(doc, pop, getContent?.());

  const setOpen = (next) => {
    open = Boolean(next);
    pop.style.display = open ? "block" : "none";
    btn.classList?.toggle?.(activeClass, open);
    btn.setAttribute?.("aria-expanded", open ? "true" : "false");
    if (open) renderContent();
  };

  const listenOpts = signal ? { signal } : undefined;
  if (typeof btn.addEventListener === "function") {
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation?.();
      setOpen(!open);
    }, listenOpts);
  } else {
    btn.onclick = (ev) => {
      ev?.stopPropagation?.();
      setOpen(!open);
    };
  }

  doc.addEventListener?.("pointerdown", (ev) => {
    if (!open) return;
    if (pop.contains?.(ev?.target) || btn.contains?.(ev?.target)) return;
    setOpen(false);
  }, listenOpts);

  doc.addEventListener?.("keydown", (ev) => {
    if (open && ev?.key === "Escape") setOpen(false);
  }, listenOpts);

  return {
    btn,
    pop,
    close: () => { if (open) setOpen(false); },
    refreshIfOpen: () => { if (open) renderContent(); },
    isOpen: () => open,
  };
}
