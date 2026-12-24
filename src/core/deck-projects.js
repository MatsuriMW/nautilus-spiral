/**
 * Pure domain model & resolver for Agent Deck Project Management linkage.
 * Consumes read-only snapshot/settings metadata (`projectFolders`, `sidebarProjects`)
 * without mutating Agent Deck state or importing host/DOM modules.
 */

const normSemver = (raw) => String(raw || "").trim().replace(/^v/i, "").split(/[-+]/)[0] || "";
const cmpSemver = (a, b) => {
  const pa = normSemver(a).split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = normSemver(b).split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0) ? 1 : -1;
  }
  return 0;
};

const PRIO_MAP = { A: "A", P0: "A", B: "B", P1: "B", C: "C", P2: "C" };
const PRIO_RANK = { A: 3, B: 2, C: 1 };
const TEMP_BASENAME_RE = /^(?:ad-.*-verify-|tmp-|temp-)/i;

export const AGENT_DECK_PLUGIN_ID = "agent-deck";
export const AGENT_DECK_MIN_REVIEW_VERSION = "1.26.2";
export const AGENT_DECK_COMMUNITY_URL = "https://obsidian.md/plugins?id=agent-deck";
export const AGENT_DECK_OBSIDIAN_URI = "obsidian://show-plugin?id=agent-deck";
export const AGENT_DECK_RELEASES_URL = "https://github.com/MatsuriMW/obsidian-agent-deck/releases/latest";

function safePercentDecode(text) {
  return String(text || "").replace(/(?:%[0-9a-fA-F]{2})+/g, (m) => {
    try { return decodeURIComponent(m); } catch { return m; }
  });
}

export function normProjPath(raw = "") {
  let s = String(raw || "").trim();
  if (!s) return "";
  if (/^file:\/\//i.test(s)) {
    const rest = s.slice(7);
    if (rest.startsWith("/")) {
      s = safePercentDecode(rest);
    } else {
      const slashIdx = rest.indexOf("/");
      const host = (slashIdx >= 0 ? rest.slice(0, slashIdx) : rest).toLowerCase();
      const pathPart = slashIdx >= 0 ? safePercentDecode(rest.slice(slashIdx)) : "";
      s = host && host !== "localhost" ? `//${host}${pathPart}` : pathPart;
    }
  }
  if (/^\/[A-Za-z]:(?:[\\/]|$)/.test(s)) s = s.slice(1);
  if (/^\\\\\?\\UNC\\/i.test(s) || /^\/\/\?\/UNC\//i.test(s)) s = `//${s.slice(8)}`;
  else s = s.replace(/^(?:\\\\\?\\|\/\/\?\/)/, "");
  s = s.replace(/\\/g, "/");
  s = s.startsWith("//")
    ? `//${s.slice(2).replace(/\/+/g, "/")}`
    : s.replace(/\/+/g, "/");
  if (!s) return "";
  if (s === "/" || /^[A-Za-z]:\/$/.test(s)) return s;
  return s.replace(/\/+$/, "");
}

export function pathCmpKey(raw = "") {
  let p = normProjPath(raw).toLowerCase();
  if (p.startsWith("/private/var/")) p = p.slice("/private".length);
  else if (p.startsWith("/private/tmp/")) p = p.slice("/private".length);
  else if (p === "/private/tmp" || p === "/private/var") p = p.slice("/private".length);
  return p;
}

/** True when a path or verification directory name points to an OS temp workspace. */
export function isTempProjectPath(raw = "") {
  const p = pathCmpKey(raw);
  if (!p) return false;
  if (/^\/(?:tmp|var\/folders|var\/tmp)(?:\/|$)/.test(p)) return true;
  if (/(?:\/appdata\/local\/temp|^[a-z]:\/windows\/temp)(?:\/|$)/i.test(p)) return true;
  const base = p.includes("/") ? p.split("/").filter(Boolean).pop() || "" : p;
  return TEMP_BASENAME_RE.test(base);
}

export function isPathInside(child = "", parent = "") {
  const ck = pathCmpKey(child);
  const pk = pathCmpKey(parent);
  if (!ck || !pk) return false;
  if (ck === pk) return true;
  return ck.startsWith(pk.endsWith("/") ? pk : `${pk}/`);
}

export function looseProjKey(raw = "") {
  return String(raw || "").trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/gu, "");
}

export function normalizeDeckPriority(raw = "") {
  const k = String(raw || "").trim().toUpperCase();
  return PRIO_MAP[k] || "";
}

function baseNameFromPath(p = "") {
  const norm = normProjPath(p);
  if (!norm || norm === "/") return "";
  const idx = norm.lastIndexOf("/");
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function parseDetailKey(key = "") {
  const k = String(key || "").trim();
  if (!k) return { cwd: "", name: "" };
  if (k.startsWith("path:")) return { cwd: normProjPath(k.slice(5)), name: "" };
  if (k.startsWith("project:")) return { cwd: "", name: k.slice(8).trim() };
  if (k.startsWith("[")) {
    try {
      const parsed = JSON.parse(k);
      if (Array.isArray(parsed) && parsed.length >= 2) {
        return { cwd: normProjPath(parsed[1]), name: "" };
      }
    } catch { /* ignore malformed key */ }
  }
  return { cwd: "", name: "" };
}

function pathsOverlap(a, b) {
  return isPathInside(a, b) || isPathInside(b, a);
}

function journalLinksSig(links) {
  if (!Array.isArray(links) || !links.length) return "";
  return `jl:${links.map((l) => `${pathCmpKey(l.source)}=>${l.name}|${pathCmpKey(l.path)}`).sort().join(",")}`;
}

function extractValidatedJournalLinks(settings) {
  const sidebar = settings?.ui?.sidebarProjects && typeof settings.ui.sidebarProjects === "object"
    ? settings.ui.sidebarProjects
    : {};
  const rawLinks = Array.isArray(sidebar.journalLinks) ? sidebar.journalLinks : [];
  if (!rawLinks.length) return [];

  const folderMap = settings?.projectFolders && typeof settings.projectFolders === "object" ? settings.projectFolders : {};
  const folderEntries = [];
  for (const [rawName, rawDir] of Object.entries(folderMap)) {
    const name = String(rawName || "").trim();
    const cwd = normProjPath(rawDir);
    const cwdKey = pathCmpKey(cwd);
    if (name && cwd && cwdKey) folderEntries.push({ name, cwd, cwdKey });
  }

  const details = sidebar.details && typeof sidebar.details === "object" ? sidebar.details : {};
  const hiddenTargetKeys = new Set();
  const reserved = [
    ...folderEntries.map((e) => e.cwd),
    ...(Array.isArray(sidebar.folders) ? sidebar.folders.map(normProjPath).filter(Boolean) : []),
  ];
  for (const [dKey, detail] of Object.entries(details)) {
    if (!detail || typeof detail !== "object") continue;
    if (detail.hidden) {
      const hCwd = normProjPath(detail.folder?.cwd || parseDetailKey(dKey).cwd);
      const hKey = pathCmpKey(hCwd);
      if (hKey) hiddenTargetKeys.add(hKey);
    }
    if (dKey.startsWith("path:") && (detail.hidden || detail.notePath || detail.pinned)) {
      const rCwd = normProjPath(detail.folder?.cwd || dKey.slice(5));
      if (rCwd) reserved.push(rCwd);
    }
  }

  const candidates = rawLinks.map((l) => ({
    source: normProjPath(l?.source),
    path: normProjPath(l?.path),
    name: String(l?.name || "").trim(),
  }));

  const seen = new Set();
  const valid = [];
  for (const item of candidates) {
    if (!item.source || !item.path || !item.name) continue;
    const tKey = pathCmpKey(item.path);
    const sKey = pathCmpKey(item.source);
    if (!tKey || !sKey || seen.has(sKey)) continue;
    const entry = folderEntries.find((e) => e.name === item.name && e.cwdKey === tKey);
    if (!entry || hiddenTargetKeys.has(tKey)) continue;
    if (reserved.some((r) => r && pathsOverlap(item.source, r))) continue;
    if (candidates.some((other) => other !== item && other.source && pathsOverlap(item.source, other.source))) continue;
    seen.add(sKey);
    valid.push({ source: item.source, name: entry.name, path: entry.cwd });
  }
  return valid.sort((a, b) => b.source.length - a.source.length || pathCmpKey(a.source).localeCompare(pathCmpKey(b.source)));
}

/**
 * Extract a normalized read-only project registry from Agent Deck `settings`.
 * Returns `null` when no `projectFolders` or `sidebarProjects` entries exist.
 */
export function extractDeckProjectRegistry(settings) {
  if (!settings || typeof settings !== "object") return null;
  const folderMap = settings.projectFolders && typeof settings.projectFolders === "object" ? settings.projectFolders : {};
  const sidebar = settings.ui?.sidebarProjects && typeof settings.ui.sidebarProjects === "object" ? settings.ui.sidebarProjects : {};
  const manualFolders = Array.isArray(sidebar.folders) ? sidebar.folders : [];
  const details = sidebar.details && typeof sidebar.details === "object" ? sidebar.details : {};

  if (!Object.keys(folderMap).length && !manualFolders.length && !Object.keys(details).length) {
    return null;
  }

  const byId = new Map();
  const byPath = new Map();
  const byName = new Map();

  const ensureEntry = ({ name = "", cwd = "", key = "", canonicalName = false } = {}) => {
    const cleanCwd = normProjPath(cwd);
    const pKey = pathCmpKey(cleanCwd);
    const inferredName = String(name || "").trim() || baseNameFromPath(cleanCwd);
    const nKey = looseProjKey(inferredName);

    let entry = (pKey && byPath.get(pKey)) || (nKey && byName.get(nKey)) || null;
    if (!entry) {
      const id = key || (pKey ? `path:${pKey}` : `project:${inferredName}`);
      entry = {
        id,
        key: key || id,
        name: inferredName,
        cwd: cleanCwd,
        priority: "",
        pinned: false,
        hidden: false,
        goals: "",
        nonGoals: "",
        remark: "",
        notePath: "",
      };
      byId.set(entry.id, entry);
    } else {
      if (canonicalName && inferredName) entry.name = inferredName;
      else if (!entry.name && inferredName) entry.name = inferredName;
      if (cleanCwd && !entry.cwd) entry.cwd = cleanCwd;
      if (key && !entry.key) entry.key = key;
    }
    if (pKey) byPath.set(pKey, entry);
    if (entry.name) {
      const ek = looseProjKey(entry.name);
      if (ek) byName.set(ek, entry);
    }
    return entry;
  };

  for (const [rawName, rawDir] of Object.entries(folderMap)) {
    const name = String(rawName || "").trim();
    const cwd = normProjPath(rawDir);
    if (!name || !cwd) continue;
    ensureEntry({ name, cwd, canonicalName: true });
  }

  for (const rawDir of manualFolders) {
    const cwd = normProjPath(rawDir);
    if (!cwd) continue;
    ensureEntry({ cwd });
  }

  const hiddenPaths = new Set();
  const rawHiddenKeys = new Set();
  const addHiddenCandidate = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return;
    const k1 = looseProjKey(s);
    if (k1) rawHiddenKeys.add(k1);
    const stripped = s.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const k2 = looseProjKey(stripped);
    if (k2) rawHiddenKeys.add(k2);
  };

  for (const [dKey, detail] of Object.entries(details)) {
    if (!detail || typeof detail !== "object") continue;
    const keyMeta = parseDetailKey(dKey);
    const cwd = normProjPath(detail.folder?.cwd || keyMeta.cwd);
    const name = String(detail.folder?.name || keyMeta.name || (typeof detail.hidden === "string" ? detail.hidden : "")).trim();
    const isHidden = Boolean(detail.hidden);

    if (isHidden) {
      if (cwd) hiddenPaths.add(cwd);
      addHiddenCandidate(name);
      addHiddenCandidate(baseNameFromPath(cwd));
      if (typeof detail.hidden === "string") addHiddenCandidate(detail.hidden);
    }

    const entry = ensureEntry({ name, cwd, key: dKey });
    entry.key = dKey;
    const prio = normalizeDeckPriority(detail.priority);
    if (prio) entry.priority = prio;
    if (detail.pinned) entry.pinned = true;
    if (isHidden) entry.hidden = true;
    if (typeof detail.goals === "string" && detail.goals.trim()) entry.goals = detail.goals.trim();
    if (typeof detail.nonGoals === "string" && detail.nonGoals.trim()) entry.nonGoals = detail.nonGoals.trim();
    if (typeof detail.remark === "string" && detail.remark.trim()) entry.remark = detail.remark.trim();
    if (typeof detail.notePath === "string" && detail.notePath.trim()) entry.notePath = detail.notePath.trim();
  }

  const projects = [...byId.values()].filter((p) => p.name);
  const visibleNameKeys = new Set();
  for (const p of projects) {
    if (p.hidden) continue;
    const nk = looseProjKey(p.name);
    if (nk) visibleNameKeys.add(nk);
    const bk = looseProjKey(baseNameFromPath(p.cwd));
    if (bk) visibleNameKeys.add(bk);
  }
  const hiddenNames = [...rawHiddenKeys].filter((hk) => !visibleNameKeys.has(hk));

  const journalLinks = extractValidatedJournalLinks(settings);
  const sigParts = projects
    .map((p) => `${p.name}|${pathCmpKey(p.cwd)}|${p.priority}|${p.pinned ? 1 : 0}|${p.hidden ? 1 : 0}`)
    .sort();
  const jlSig = journalLinksSig(journalLinks);
  if (jlSig) sigParts.push(jlSig);
  return {
    projects,
    hiddenPaths: [...hiddenPaths],
    hiddenNames,
    journalLinks,
    sig: sigParts.join(";"),
  };
}

/**
 * Normalize either `deck.spiralProjectSnapshot()` or an existing `extractDeckProjectRegistry()` object
 * into a unified pure-data registry (retaining disk rules, assignedBySid, sessionHighlights, and journalLinks).
 */
export function normalizeProjectSnapshot(snap, fallbackSettings = null) {
  if (!snap || typeof snap !== "object") return null;
  const rawProjects = Array.isArray(snap.projects) ? snap.projects : [];
  const projects = rawProjects
    .filter((p) => p && !p.hidden && (p.name || p.cwd))
    .map((p) => {
      const cwd = normProjPath(p.cwd || "");
      const name = String(p.name || "").trim() || baseNameFromPath(cwd);
      const prio = normalizeDeckPriority(p.priority);
      return {
        id: String(p.id || (cwd ? `path:${pathCmpKey(cwd)}` : `project:${name}`)),
        key: String(p.key || p.id || ""),
        name,
        cwd,
        priority: prio,
        pinned: Boolean(p.pinned),
        hidden: false,
        goals: String(p.goals || "").trim(),
        nonGoals: String(p.nonGoals || "").trim(),
        ruleSummary: String(p.ruleSummary || "").trim(),
        ruleFile: String(p.ruleFile || "").trim(),
        remark: String(p.remark || "").trim(),
        notePath: String(p.notePath || "").trim(),
        hasLiveBlocker: Boolean(p.hasLiveBlocker),
      };
    })
    .filter((p) => p.name);
  const hiddenPaths = Array.isArray(snap.hiddenPaths) ? snap.hiddenPaths.map(normProjPath).filter(Boolean) : [];
  const hiddenNames = Array.isArray(snap.hiddenNames) ? snap.hiddenNames.map((n) => looseProjKey(n)).filter(Boolean) : [];
  const assignedBySid = snap.assignedBySid && typeof snap.assignedBySid === "object" ? snap.assignedBySid : {};
  const sessionHighlights = snap.sessionHighlights && typeof snap.sessionHighlights === "object" ? snap.sessionHighlights : {};
  const journalLinks = Array.isArray(snap.journalLinks)
    ? snap.journalLinks
      .map((l) => ({
        source: normProjPath(l?.source),
        name: String(l?.name || "").trim(),
        path: normProjPath(l?.path),
      }))
      .filter((l) => l.source && l.name && l.path)
      .sort((a, b) => b.source.length - a.source.length || pathCmpKey(a.source).localeCompare(pathCmpKey(b.source)))
    : (fallbackSettings ? extractValidatedJournalLinks(fallbackSettings) : []);
  const jlSig = journalLinksSig(journalLinks);
  const baseSig = typeof snap.sig === "string" && snap.sig
    ? snap.sig
    : [
      ...projects.map((p) => `${p.name}|${pathCmpKey(p.cwd)}|${p.priority}|${p.pinned ? 1 : 0}|0`).sort(),
      `hp:${hiddenPaths.map(pathCmpKey).sort().join(",")}`,
      `hn:${[...hiddenNames].sort().join(",")}`,
    ].join(";");
  const sig = jlSig && !baseSig.includes(jlSig) ? `${baseSig ? `${baseSig};` : ""}${jlSig}` : baseSig;
  return { projects, hiddenPaths, hiddenNames, assignedBySid, sessionHighlights, journalLinks, sig };
}

/** Pure lexical hint for deleted Cursor/Grok Build/Codex worktree paths. */
export function extractWorktreeRepoHint(cwd = "") {
  const p = normProjPath(cwd);
  if (!p) return "";
  const cursorMatch = /\/(?:\.cursor|\.grokbuild|\.grok-build)\/worktrees\/([^/]+)(?:\/|$)/i.exec(p);
  if (cursorMatch?.[1]) return cursorMatch[1];
  const codexMatch = /\/\.codex\/worktrees\/[^/]+\/([^/]+)(?:\/|$)/i.exec(p);
  if (codexMatch?.[1]) return codexMatch[1];
  return "";
}

function matchProjectByNamePool(names, pool) {
  for (const rn of names) {
    const low = rn.toLowerCase();
    const exact = pool.find((p) => p.name.toLowerCase() === low);
    if (exact) return exact;
    const lk = looseProjKey(rn);
    if (lk) {
      const loose = pool.filter((p) => looseProjKey(p.name) === lk);
      if (loose.length === 1) return loose[0];
    }
    const exactBase = pool.filter((p) => p.cwd && baseNameFromPath(p.cwd).toLowerCase() === low);
    if (exactBase.length === 1) return exactBase[0];
    if (lk) {
      const looseBase = pool.filter((p) => p.cwd && looseProjKey(baseNameFromPath(p.cwd)) === lk);
      if (looseBase.length === 1) return looseBase[0];
    }
  }
  return null;
}

/**
 * Resolve an AI session's canonical project identity and hidden state against `registry`.
 */
export function resolveDeckProject(registry, { cwd = "", dir = "", proj = "", project = "", sid = "", assignedProject = null, remoteHost = "" } = {}) {
  const isRemote = Boolean(String(remoteHost || "").trim());
  const assigned = !isRemote
    ? ((assignedProject && (assignedProject.root || assignedProject.name) ? assignedProject : null)
      || (sid && registry?.assignedBySid?.[sid] ? registry.assignedBySid[sid] : null))
    : null;
  const effCwd = normProjPath(assigned?.root || cwd);
  const rawNames = [assigned?.name, proj, project, dir].map((s) => String(s || "").trim()).filter(Boolean);

  if (!registry || typeof registry !== "object") {
    if (!isRemote && effCwd && /\/(?:var\/folders|private\/tmp\/ad-|tmp\/ad-)/i.test(effCwd)) {
      return { hidden: true, name: "", info: null };
    }
    return { hidden: false, name: "", info: null };
  }

  // Remote SSH sessions are excluded from Agent Deck's local visible project list.
  if (isRemote) return { hidden: false, name: "", info: null };

  const hiddenPaths = registry.hiddenPaths || [];
  const hiddenNames = new Set(registry.hiddenNames || []);
  if (effCwd && hiddenPaths.some((hp) => isPathInside(effCwd, hp))) {
    return { hidden: true, name: "", info: null };
  }

  const activeProjects = (registry.projects || []).filter((p) => !p.hidden);
  if (effCwd && Array.isArray(registry.journalLinks) && registry.journalLinks.length) {
    let bestLink = null;
    for (const link of registry.journalLinks) {
      if (link?.source && isPathInside(effCwd, link.source)) {
        if (!bestLink || link.source.length > bestLink.source.length) bestLink = link;
      }
    }
    if (bestLink) {
      const targetKey = pathCmpKey(bestLink.path);
      const targetNameLow = String(bestLink.name || "").toLowerCase();
      const target = activeProjects.find((p) => (targetKey && p.cwd && pathCmpKey(p.cwd) === targetKey)
        || (targetNameLow && p.name.toLowerCase() === targetNameLow));
      if (target) return { hidden: false, name: target.name, info: target };
    }
  }
  if (effCwd) {
    let best = null;
    for (const p of activeProjects) {
      if (p.cwd && isPathInside(effCwd, p.cwd)) {
        if (!best || p.cwd.length > best.cwd.length) best = p;
      }
    }
    if (best) return { hidden: false, name: best.name, info: best };
  }

  // Exclude temp workspaces before worktree/name lookup so temp clones never alias an active project.
  if (isTempProjectPath(effCwd) || (!effCwd && isTempProjectPath(dir))) {
    return { hidden: true, name: "", info: null };
  }

  const wtHint = !assigned?.root && effCwd ? extractWorktreeRepoHint(effCwd) : "";
  if (wtHint) {
    const wtKey = looseProjKey(wtHint);
    if (wtKey) {
      const byRoot = new Map();
      for (const p of activeProjects) {
        const nameHit = looseProjKey(p.name) === wtKey;
        const baseHit = p.cwd && looseProjKey(baseNameFromPath(p.cwd)) === wtKey;
        if (!nameHit && !baseHit) continue;
        const rk = p.cwd ? pathCmpKey(p.cwd) : `id:${p.id || p.name}`;
        if (!byRoot.has(rk)) byRoot.set(rk, p);
      }
      if (byRoot.size === 1) {
        const hit = [...byRoot.values()][0];
        return { hidden: false, name: hit.name, info: hit };
      }
    }
  }

  let nameMatch = null;
  if (!effCwd) {
    nameMatch = matchProjectByNamePool(rawNames, activeProjects);
  } else if (assigned?.name && !assigned?.root) {
    nameMatch = matchProjectByNamePool([assigned.name], activeProjects);
  } else if (!assigned?.root) {
    nameMatch = matchProjectByNamePool(rawNames, activeProjects.filter((p) => !p.cwd));
  }
  if (nameMatch) return { hidden: false, name: nameMatch.name, info: nameMatch };

  const fallbackNames = [
    ...rawNames,
    ...(effCwd ? [baseNameFromPath(effCwd)] : []),
    ...(wtHint ? [wtHint] : []),
  ];
  if (fallbackNames.some((nm) => hiddenNames.has(looseProjKey(nm)))) {
    return { hidden: true, name: "", info: null };
  }
  return { hidden: false, name: "", info: null };
}

/**
 * Resolve canonical project name for AI attribution, keeping unmatched entries empty
 * whenever an Agent Deck registry is present (strict visible-project alignment).
 */
export function resolveEffectiveAiProject(registry, query = {}, fallbackName = "") {
  const res = resolveDeckProject(registry, query);
  if (res.hidden || res.name) return res;
  if (registry && typeof registry === "object") return res;
  const clean = String(fallbackName || "").trim().replace(/[\\/]+$/, "");
  if (!clean || clean === "?" || clean === "~") return { hidden: false, name: "", info: null };
  return { hidden: false, name: clean, info: null };
}

/**
 * Select top prioritized/annotated Agent Deck projects for AI prompts & strategic context.
 */
export function selectPriorityDeckProjects(deckProjects = [], periodProjects = [], limit = 5) {
  const spentByKey = new Map();
  for (const pp of periodProjects || []) {
    const lk = looseProjKey(pp?.name || pp?.key);
    if (lk) spentByKey.set(lk, (spentByKey.get(lk) || 0) + (Number(pp.agentMin) || 0));
  }
  const hasExplicitScope = (p) => Number(Boolean(p.pinned || p.priority === "A" || p.priority === "B" || p.goals || p.nonGoals));
  return (deckProjects || [])
    .filter((p) => {
      if (!p || p.hidden) return false;
      if (hasExplicitScope(p)) return true;
      return Boolean(p.ruleSummary && (spentByKey.get(looseProjKey(p.name)) || 0) > 0);
    })
    .sort((a, b) => (Number(b.pinned) - Number(a.pinned))
      || ((PRIO_RANK[b.priority] || 0) - (PRIO_RANK[a.priority] || 0))
      || (hasExplicitScope(b) - hasExplicitScope(a))
      || ((spentByKey.get(looseProjKey(b.name)) || 0) - (spentByKey.get(looseProjKey(a.name)) || 0))
      || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/**
 * Compute period-over-period deltas (`deltaPct`, `isNew`) and identify previously heavy projects that cooled to zero.
 */
export function computeProjectDeltas(currentProjects = [], prevProjectMins = null, deckProjects = [], { suppressCooled = false } = {}) {
  const prevMap = prevProjectMins && typeof prevProjectMins === "object" ? prevProjectMins : null;
  const hasPrevData = Boolean(prevMap && Object.keys(prevMap).length > 0);
  const deckByKey = new Map();
  for (const dp of deckProjects || []) {
    const lk = looseProjKey(dp?.name);
    if (lk && !dp.hidden) deckByKey.set(lk, dp);
  }
  const curMinByKey = new Map();
  const projects = (currentProjects || []).map((p) => {
    const lk = looseProjKey(p?.name || p?.key);
    if (!p || p.key === "__other__" || !lk) return { ...p, prevMin: 0, deltaMin: 0, deltaPct: null, isNew: false };
    curMinByKey.set(lk, (curMinByKey.get(lk) || 0) + (Number(p.agentMin) || 0));
    const prevEntry = prevMap?.[lk];
    const prevMin = Number(typeof prevEntry === "number" ? prevEntry : prevEntry?.agentMin) || 0;
    const curMin = Number(p.agentMin) || 0;
    const deltaMin = curMin - prevMin;
    const deltaPct = prevMin >= 15 ? Math.round((deltaMin / prevMin) * 100) : null;
    const isNew = Boolean(hasPrevData && prevMin === 0 && curMin >= 15);
    return { ...p, prevMin, deltaMin, deltaPct, isNew };
  });

  const cooledProjects = [];
  if (hasPrevData && !suppressCooled) {
    for (const [lk, rawPrev] of Object.entries(prevMap)) {
      if (!lk || lk === "other" || lk === "未归类" || lk === "untagged") continue;
      const prevMin = Number(typeof rawPrev === "number" ? rawPrev : rawPrev?.agentMin) || 0;
      const prevName = String((typeof rawPrev === "object" ? rawPrev?.name : "") || lk);
      if (prevMin < 60 || isTempProjectPath(prevName)) continue;
      const curMin = curMinByKey.get(lk) || 0;
      if (curMin > Math.min(10, Math.round(prevMin * 0.1))) continue;
      const dp = deckByKey.get(lk) || null;
      cooledProjects.push({
        key: dp?.name || prevName,
        name: dp?.name || prevName,
        prevMin,
        agentMin: curMin,
        cwd: dp?.cwd || "",
        notePath: dp?.notePath || "",
        hasLiveBlocker: Boolean(dp?.hasLiveBlocker),
      });
    }
    cooledProjects.sort((a, b) => b.prevMin - a.prevMin || a.name.localeCompare(b.name));
  }
  return { projects, cooledProjects: cooledProjects.slice(0, 3) };
}

/**
 * Compute daily project breadth, Top-2 concentration, intra-day project switches,
 * and focused-day (<=2 projects) vs multi-project-day (>=4 projects) human block lengths.
 */
export function computeProjectSwitchingMetrics(dailyRows = []) {
  let activeDays = 0;
  let projSum = 0;
  let switchCount = 0;
  let maxProjectsDay = null;
  let totalProjMin = 0;
  const periodProjMin = new Map();
  let focusedSegMin = 0, focusedSegs = 0, focusedDays = 0;
  let multiSegMin = 0, multiSegs = 0, multiDays = 0;

  for (const row of dailyRows || []) {
    const projs = Array.isArray(row?.projects) ? row.projects : [];
    const count = projs.length;
    if (count > 0) {
      activeDays += 1;
      projSum += count;
      if (!maxProjectsDay || count > maxProjectsDay.count || (count === maxProjectsDay.count && String(row.dateStr || "") > String(maxProjectsDay.dateStr || ""))) {
        maxProjectsDay = {
          dayKey: row.dayKey || "",
          dateStr: row.dateStr || row.dayKey || "",
          count,
          names: projs.map((p) => p.name).filter(Boolean).slice(0, 5),
        };
      }
      const events = [];
      for (const p of projs) {
        const min = Number(p.min) || 0;
        totalProjMin += min;
        const k = p.key || p.name;
        if (k) periodProjMin.set(k, (periodProjMin.get(k) || 0) + min);
        for (const [a, b] of p.segs || []) {
          if (Number.isFinite(a) && Number.isFinite(b) && b > a) events.push([a, b, k]);
        }
      }
      events.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      let prevKey = "";
      for (const ev of events) {
        if (!ev[2]) continue;
        if (prevKey && ev[2] !== prevKey) switchCount += 1;
        prevKey = ev[2];
      }
    }
    const hSegs = Number(row?.humanSegs) || 0;
    const hMin = Number(row?.humanSegMin) || 0;
    if (count > 0 && count <= 2 && hSegs > 0) {
      focusedDays += 1;
      focusedSegs += hSegs;
      focusedSegMin += hMin;
    } else if (count >= 4 && hSegs > 0) {
      multiDays += 1;
      multiSegs += hSegs;
      multiSegMin += hMin;
    }
  }

  const sortedTotals = [...periodProjMin.values()].sort((a, b) => b - a);
  const top2Min = (sortedTotals[0] || 0) + (sortedTotals[1] || 0);
  return {
    activeDays,
    avgProjectsPerDay: activeDays > 0 ? Math.round((projSum / activeDays) * 10) / 10 : 0,
    maxProjectsDay,
    top2Share: totalProjMin > 0 ? Math.min(1, top2Min / totalProjMin) : 0,
    switchCount,
    focusedDays,
    multiDays,
    focusedAvgSegMin: focusedSegs > 0 ? Math.round(focusedSegMin / focusedSegs) : 0,
    multiAvgSegMin: multiSegs > 0 ? Math.round(multiSegMin / multiSegs) : 0,
  };
}

/**
 * Aggregate cross-day AI threads and per-project turn depth / agent mix / automatic conclusions.
 */
export function buildProjectDeepInsights(sessionRecords = [], projectsMap = new Map()) {
  const bySid = new Map();
  const byProj = new Map();
  let totalErrors = 0;
  let totalLimits = 0;

  for (const r of sessionRecords || []) {
    if (!r || r.hidden) continue;
    const sid = String(r.sid || "");
    const pKey = r.project || "__other__";
    const min = Number(r.agentMin) || 0;
    const turns = Number(r.turns) || 0;
    const tokens = Number(r.tokens) || 0;
    const day = String(r.dayKey || "");
    const agent = String(r.agent || "").trim();
    const model = String(r.model || "").trim();

    if (sid) {
      let th = bySid.get(sid);
      if (!th) {
        th = {
          sid,
          agent: agent || "claude",
          project: r.project || "",
          title: String(r.title || r.dir || sid).trim(),
          days: new Set(),
          totalMin: 0,
          totalTurns: 0,
          totalTokens: 0,
          excerpt: "",
          err: false,
          limit: false,
          isCrossDay: false,
          latestDay: day,
        };
        bySid.set(sid, th);
      }
      if (day) th.days.add(day);
      th.totalMin += min;
      th.totalTurns += turns;
      th.totalTokens += tokens;
      if (r.isCrossDay) th.isCrossDay = true;
      if (r.err) th.err = true;
      if (r.limit) th.limit = true;
      if (r.project && !th.project) th.project = r.project;
      if (r.title && (!th.title || th.title === sid)) th.title = r.title;
      if (r.excerpt && day >= th.latestDay) {
        th.excerpt = r.excerpt;
        th.latestDay = day;
      } else if (r.excerpt && !th.excerpt) {
        th.excerpt = r.excerpt;
      }
      if (day >= th.latestDay) th.latestDay = day;
    }

    let ps = byProj.get(pKey);
    if (!ps) {
      ps = { maxTurns: 0, errSids: new Set(), limitSids: new Set(), hasLiveBlocker: false, agents: new Map(), models: new Map(), conclBySid: new Map() };
      byProj.set(pKey, ps);
    }
    if (turns > ps.maxTurns) ps.maxTurns = turns;
    if (r.err && sid) ps.errSids.add(sid);
    if (r.limit && sid) ps.limitSids.add(sid);
    if (r.liveBlocker) ps.hasLiveBlocker = true;
    if (agent) {
      const am = ps.agents.get(agent) || { id: agent, min: 0, sessions: 0 };
      am.min += min; am.sessions += 1;
      ps.agents.set(agent, am);
    }
    if (model) {
      const mm = ps.models.get(model) || { id: model, min: 0, sessions: 0 };
      mm.min += min; mm.sessions += 1;
      ps.models.set(model, mm);
    }
    if (r.excerpt && sid) {
      ps.conclBySid.set(sid, { sid, day, title: r.title || "", text: r.excerpt, min });
    }
  }

  for (const [pKey, rec] of projectsMap.entries()) {
    const ps = byProj.get(pKey);
    const sessions = Math.max(1, Number(rec.sessions) || 0);
    rec.avgTurns = Math.round(((Number(rec.turns) || 0) / sessions) * 10) / 10;
    rec.maxTurns = ps ? ps.maxTurns : 0;
    rec.errorCount = ps ? ps.errSids.size : 0;
    rec.limitCount = ps ? ps.limitSids.size : 0;
    if (ps?.hasLiveBlocker) rec.hasLiveBlocker = true;
    totalErrors += rec.errorCount;
    totalLimits += rec.limitCount;
    rec.agents = ps ? [...ps.agents.values()].sort((a, b) => b.min - a.min || b.sessions - a.sessions) : [];
    rec.topAgent = rec.agents[0]?.id || "";
    rec.models = ps ? [...ps.models.values()].sort((a, b) => b.min - a.min || b.sessions - a.sessions) : [];
    rec.conclusions = ps
      ? [...ps.conclBySid.values()].sort((a, b) => b.day.localeCompare(a.day) || b.min - a.min).slice(0, 3)
      : [];
  }

  const crossDayThreads = [...bySid.values()]
    .map((th) => ({
      sid: th.sid,
      agent: th.agent,
      project: th.project,
      title: th.title,
      daysCount: Math.max(th.days.size, th.isCrossDay ? 2 : 1),
      days: [...th.days].sort(),
      totalMin: Math.round(th.totalMin),
      totalTurns: th.totalTurns,
      totalTokens: Math.round(th.totalTokens),
      excerpt: th.excerpt,
      err: th.err,
      limit: th.limit,
    }))
    .filter((th) => th.daysCount >= 2 || (th.totalTurns >= 15 && th.totalMin >= 45))
    .sort((a, b) => ((b.daysCount >= 2 ? 1 : 0) - (a.daysCount >= 2 ? 1 : 0))
      || (b.daysCount - a.daysCount)
      || (b.totalTurns - a.totalTurns)
      || (b.totalMin - a.totalMin))
    .slice(0, 6);

  return { crossDayThreads, totalErrors, totalLimits };
}

/**
 * Format automatic project rules (`Goals`/`Non-Goals`/`ruleSummary`), period conclusions,
 * and cross-day deep threads for AI period review prompts.
 */
export function formatProjectReviewPromptLines(review, {
  pinnedLbl = "Pinned",
  goalsHeading = "Active Project Goals",
  outputsHeading = "Project Outputs & Deep Threads",
  crossDayHeading = "Cross-Day & Deep Threads",
  durFn = (m) => `${Math.round(m)}m`,
} = {}) {
  const ai = review?.agentInsights || {};
  const deckProjects = Array.isArray(ai.deckProjects) ? ai.deckProjects : [];
  const periodProjects = Array.isArray(ai.projects) ? ai.projects : [];
  const crossDay = Array.isArray(ai.crossDayThreads) ? ai.crossDayThreads : [];

  const picks = selectPriorityDeckProjects(deckProjects, periodProjects, 5)
    .filter((p) => p.goals || p.nonGoals || p.ruleSummary || p.priority || p.pinned);
  const periodByKey = new Map();
  for (const pp of periodProjects) {
    if (!pp || pp.key === "__other__") continue;
    const lk = looseProjKey(pp.name || pp.key);
    if (lk) periodByKey.set(lk, pp);
  }

  const ordered = [];
  const seenKey = new Set();
  for (const p of picks) {
    const lk = looseProjKey(p.name);
    if (!lk || seenKey.has(lk)) continue;
    seenKey.add(lk);
    ordered.push({ deck: p, period: periodByKey.get(lk) || null });
  }
  for (const pp of periodProjects) {
    if (!pp || pp.key === "__other__") continue;
    const lk = looseProjKey(pp.name || pp.key);
    if (!lk || seenKey.has(lk)) continue;
    if (!(pp.conclusions?.length)) continue;
    seenKey.add(lk);
    ordered.push({ deck: null, period: pp });
  }

  const hasOutputs = ordered.some(({ period }) => Boolean(period?.conclusions?.length));
  if (!ordered.length && !crossDay.length) return [];

  const lines = [`### ${picks.length ? goalsHeading : outputsHeading}`];
  for (const { deck, period } of ordered.slice(0, 6)) {
    const name = deck?.name || period?.name || "";
    const prio = deck?.priority || period?.priority || "";
    const pinned = Boolean(deck?.pinned || period?.pinned);
    const tags = [prio ? `[${prio}]` : "", pinned ? pinnedLbl : ""].filter(Boolean).join(" ");
    const gParts = [];
    if (period?.agentMin > 0) {
      const prevTxt = period.prevMin > 0 ? ` (prev ${durFn(period.prevMin)})` : "";
      const turnsTxt = (period.avgTurns || 0) >= 3 ? `, avg ${period.avgTurns}t` : "";
      gParts.push(`${durFn(period.agentMin)}${prevTxt}${turnsTxt}`);
    }
    const goals = deck?.goals || period?.goals || "";
    const nonGoals = deck?.nonGoals || period?.nonGoals || "";
    const ruleSummary = deck?.ruleSummary || period?.ruleSummary || "";
    if (goals) gParts.push(`Goals: ${goals.slice(0, 120)}`);
    if (nonGoals) gParts.push(`Non-Goals: ${nonGoals.slice(0, 100)}`);
    if (!goals && !nonGoals && ruleSummary) gParts.push(`Scope: ${ruleSummary.slice(0, 120)}`);
    lines.push(`- ${tags ? `${tags} ` : ""}**${name}**${gParts.length ? ` — ${gParts.join(" · ")}` : ""}`);
    for (const c of (period?.conclusions || []).slice(0, 3)) {
      const titleBit = c.title ? `${c.title}: ` : "";
      lines.push(`  - ${titleBit}${c.text}`);
    }
  }
  if (hasOutputs && crossDay.length) {
    lines.push(`- **${crossDayHeading}**：`);
    for (const th of crossDay.slice(0, 3)) {
      const projTxt = th.project ? `[${th.project}] ` : "";
      lines.push(`  - ${projTxt}${th.title}（${th.daysCount}d · ${th.totalTurns}t · ${durFn(th.totalMin)}）`);
    }
  }
  return lines;
}

/**
 * Detect severe mismatch between Agent Deck high-priority/pinned projects and period AI investment.
 */
export function findPriorityInvestmentMismatch(periodProjects = [], deckProjects = []) {
  const list = Array.isArray(periodProjects) ? periodProjects : [];
  const totalMin = list.reduce((n, p) => n + (Number(p?.agentMin) || 0), 0);
  if (totalMin < 45) return null;

  const highPrio = (deckProjects || []).filter((p) => p && !p.hidden && (p.priority === "A" || p.pinned));
  if (!highPrio.length) return null;

  const findPeriodMin = (dp) => {
    const dk = looseProjKey(dp.name);
    const ck = pathCmpKey(dp.cwd);
    const hit = list.find((pp) => (dk && looseProjKey(pp.name) === dk) || (ck && pp.cwd && isPathInside(pp.cwd, dp.cwd)));
    return Number(hit?.agentMin) || 0;
  };

  const neglectedList = highPrio
    .map((dp) => ({ ...dp, agentMin: findPeriodMin(dp) }))
    .filter((dp) => dp.agentMin < 15)
    .sort((a, b) => (Number(b.pinned) - Number(a.pinned))
      || ((PRIO_RANK[b.priority] || 0) - (PRIO_RANK[a.priority] || 0))
      || (a.agentMin - b.agentMin));

  if (!neglectedList.length) return null;

  const unprioritizedMin = list
    .filter((p) => !p?.priority && !p?.pinned)
    .reduce((n, p) => n + (Number(p?.agentMin) || 0), 0);
  const unprioritizedShare = unprioritizedMin / totalMin;
  if (unprioritizedMin < 45 || unprioritizedShare < 0.5) return null;

  return {
    neglected: neglectedList[0],
    unprioritizedMin,
    unprioritizedShare,
    totalMin,
  };
}

/**
 * Assess whether Agent Deck is installed, enabled, and new enough (`>= 1.26.2`) for Review actions.
 * @param {{ rawPlugin?: any, manifest?: any, requiredFeature?: "project_board" | "dashboard" }} [opts]
 * @returns {{
 *   status: "not_installed" | "disabled" | "outdated" | "ready",
 *   ready: boolean,
 *   installed: boolean,
 *   enabled: boolean,
 *   version: string,
 *   minVersion: string,
 *   needsUpdate: boolean,
 *   canFallbackOpen: boolean,
 *   hasBoard: boolean,
 *   hasProjectSnapshot: boolean,
 *   hasDashboard: boolean,
 * }}
 */
export function assessAgentDeckReviewReadiness({ rawPlugin = null, manifest = null, requiredFeature = "project_board" } = {}) {
  const version = normSemver(rawPlugin?.manifest?.version || manifest?.version || "");
  const hasBoard = typeof rawPlugin?.openProjectTaskBoard === "function";
  const hasProjectSnapshot = typeof rawPlugin?.spiralProjectSnapshot === "function";
  const hasDashboard = typeof rawPlugin?.activateDashboard === "function";
  const versionTooOld = Boolean(version && cmpSemver(version, AGENT_DECK_MIN_REVIEW_VERSION) < 0);

  if (!rawPlugin && !manifest) {
    return {
      status: "not_installed",
      ready: false,
      installed: false,
      enabled: false,
      version: "",
      minVersion: AGENT_DECK_MIN_REVIEW_VERSION,
      needsUpdate: false,
      canFallbackOpen: false,
      hasBoard: false,
      hasProjectSnapshot: false,
      hasDashboard: false,
    };
  }
  if (!rawPlugin && manifest) {
    return {
      status: "disabled",
      ready: false,
      installed: true,
      enabled: false,
      version,
      minVersion: AGENT_DECK_MIN_REVIEW_VERSION,
      needsUpdate: versionTooOld,
      canFallbackOpen: false,
      hasBoard: false,
      hasProjectSnapshot: false,
      hasDashboard: false,
    };
  }
  const hasCap = requiredFeature === "dashboard" ? hasDashboard : hasBoard;
  const ready = hasCap && !versionTooOld;
  return {
    status: ready ? "ready" : "outdated",
    ready,
    installed: true,
    enabled: true,
    version,
    minVersion: AGENT_DECK_MIN_REVIEW_VERSION,
    needsUpdate: !ready,
    canFallbackOpen: hasCap,
    hasBoard,
    hasProjectSnapshot,
    hasDashboard,
  };
}
