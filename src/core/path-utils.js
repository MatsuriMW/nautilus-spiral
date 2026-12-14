export const normPath = (p) => String(p || "").replace(/\\/g, "/");
export const normVaultPath = (p) => String(p || "").trim().replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/+|\/+$/g, "");
export const stripOuterQuotes = (p) => {
  let s = String(p || "").trim();
  while (s.length >= 2 && ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))) {
    s = s.slice(1, -1).trim();
  }
  return s;
};
export const pathBase = (p) => normPath(p).replace(/\/+$/, "").split("/").pop() || "";
export const isAbsPath = (p) => /^(?:\/|[a-zA-Z]:[\\/]|\\\\)/.test(String(p || ""));
export const splitList = (s) => (s || "").split(/[,，]/).map((x) => x.trim()).filter(Boolean);

export const parseChipTokens = (raw) => String(raw || "")
  .split(/[,，\r\n]+/)
  .map((x) => x.trim())
  .filter(Boolean);

export function mergeChipValues(existing, incoming) {
  const next = [];
  const seen = new Set();
  for (const item of existing || []) {
    const t = String(item || "").trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    next.push(t);
  }
  let changed = false;
  for (const item of incoming || []) {
    const t = String(item || "").trim();
    if (!t || seen.has(t)) continue;
    seen.add(t);
    next.push(t);
    changed = true;
  }
  return { items: next, changed };
}

export const formatChipList = (items) => (items || [])
  .map((x) => String(x || "").trim())
  .filter(Boolean)
  .join(", ");
