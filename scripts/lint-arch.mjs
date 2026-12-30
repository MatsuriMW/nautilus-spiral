import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as espree from "espree";
import { runDesignLint } from "./lint-design.mjs";

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const LAYER_ALLOW = {
  core: new Set(["core", "i18n", "protocol"]),
  i18n: new Set(["i18n"]),
  protocol: new Set(["core", "protocol"]),
  storage: new Set(["core", "storage", "protocol", "host"]),
  host: new Set(["core", "host", "i18n", "protocol"]),
  editor: new Set(["core", "editor", "host", "i18n", "ui", "protocol"]),
  ui: new Set(["core", "editor", "host", "i18n", "ui", "protocol"]),
  plugin: new Set(["core", "editor", "host", "i18n", "plugin", "protocol", "storage", "ui"]),
  local: new Set(["core", "host", "i18n", "local", "protocol", "storage"]),
};

export const UI_SUBLAYER_ALLOW = {
  "ui-shared": new Set(["ui-shared", "modals"]),
  modals: new Set(["modals", "ui-shared"]),
  export: new Set(["export", "ui-shared"]),
  focus: new Set(["focus", "ui-shared"]),
  overview: new Set(["overview", "ui-shared", "export"]),
  review: new Set(["review", "ui-shared", "export", "modals", "overview"]),
  settings: new Set(["settings", "ui-shared", "modals"]),
  spiral: new Set(["spiral", "ui-shared", "export", "focus", "modals"]),
};

export const CSS_SHARED_BASE_FILES = new Set([
  "base/primitives.css",
  "base/pro.css",
  "base/task-rows.css",
  "base/stage-timeline.css",
]);

export const PRIMITIVES_VIEW_PRIVATE_RE = /^naut-(?:ov|focus|st|jsetup|about|ms|pomo|cap|chips|bounds|jpolicy)-|^naut-rev-(?!root$)|^naut-(?:status-modal|25d-help-pop)$/;

export const CSS_VIEW_OWNERS = {
  "views/spiral.css": ["ui/spiral/"],
  "views/focus.css": ["ui/focus/"],
  "views/overview-shell.css": ["ui/overview/"],
  "views/overview-dial.css": ["ui/overview/"],
  "views/overview-stream.css": ["ui/overview/"],
  "views/overview-inspector.css": ["ui/overview/"],
  "views/review.css": ["ui/review/"],
  "views/editor.css": ["editor/"],
  "views/settings.css": ["ui/settings/"],
  "views/settings-about.css": ["ui/settings/about-section.js"],
  "views/settings-pro.css": ["ui/settings/pro-section.js"],
  "views/modals.css": ["ui/modals/"],
  "views/status-modal.css": ["ui/modals/status-modal.js"],
  "views/journal-setup-modal.css": ["ui/modals/journal-setup-modal.js"],
};

// Keep tight monolith breakers on primary orchestrators; generous limits elsewhere so normal growth isn't harassed.
export const FILE_SIZE_CAPS = {
  defaults: {
    plugin: 650,
    core: 1100,
    ui: 800,
    host: 900,
    editor: 450,
    protocol: 400,
    storage: 400,
    i18n: 1600,
    local: 350,
  },
  overrides: {
    "plugin/nautilus-spiral.js": 1100,
  },
};

export const LEGACY_COMPAT_CONFIG_EXCEPTIONS = new Set(["agentStatus"]);

export const SEMANTIC_DIR_HINTS = Object.freeze([
  "src/core/",
  "src/i18n/",
  "src/protocol/",
  "src/host/",
  "src/editor/",
  "src/plugin/",
  "src/storage/",
  "src/ui/",
]);

export const LEGACY_GENERIC_FILES = new Set();

export const LEGACY_HIGH_EXPORT_FILES = new Set([
  "core/ai-core.js",
  "core/game-core.js",
  "core/journal-edits.js",
  "core/journal.js",
  "core/overview.js",
  "core/spiral-math.js",
  "core/task-semantics.js",
  "core/time.js",
  "plugin/journal-service.js",
]);

const GENERIC_DUMP_BASENAME_RE = /^(?:utils?|helpers?|common|shared|misc|temp|tmp|tools?|lib|base)\.(?:[cm]?js|tsx?)$/i;
const GENERIC_ROLE_BASENAME_RE = /^(?:service|manager|controller|handler)\.(?:[cm]?js|tsx?)$/i;
const EXPORT_CAP_SKIP_BASENAME_RE = /^(?:index|i18n|constants|types)\.(?:[cm]?js|tsx?)$|-contract\.(?:[cm]?js|tsx?)$/i;

function normalizeRelPosix(rel) {
  return path.posix.normalize(String(rel || "").replace(/\\/g, "/")).replace(/^\.\//, "");
}

function isFunctionLikeNode(node) {
  return Boolean(
    node
    && (
      node.type === "FunctionDeclaration"
      || node.type === "FunctionExpression"
      || node.type === "ArrowFunctionExpression"
    ),
  );
}

function countTopLevelExportedFunctions(code) {
  let ast;
  try {
    ast = parseModuleAst(code);
  } catch {
    return 0;
  }
  const topFns = new Set();
  for (const stmt of ast.body || []) {
    if (stmt.type === "FunctionDeclaration" && stmt.id?.name) {
      topFns.add(stmt.id.name);
    } else if (stmt.type === "VariableDeclaration") {
      for (const decl of stmt.declarations || []) {
        if (decl.id?.type === "Identifier" && isFunctionLikeNode(decl.init)) {
          topFns.add(decl.id.name);
        }
      }
    }
  }
  const exported = new Set();
  for (const stmt of ast.body || []) {
    if (stmt.type === "ExportNamedDeclaration" && !stmt.source) {
      if (stmt.declaration?.type === "FunctionDeclaration" && stmt.declaration.id?.name) {
        exported.add(stmt.declaration.id.name);
      } else if (stmt.declaration?.type === "VariableDeclaration") {
        for (const decl of stmt.declaration.declarations || []) {
          if (decl.id?.type === "Identifier" && isFunctionLikeNode(decl.init)) {
            exported.add(decl.id.name);
          }
        }
      }
      for (const spec of stmt.specifiers || []) {
        const local = spec.local?.name;
        const exp = spec.exported?.name || spec.exported?.value;
        if (local && topFns.has(local)) exported.add(String(exp || local));
      }
    }
  }
  return exported.size;
}

export function checkGenericFilenameRatchet(
  filesByRel,
  legacySet = LEGACY_GENERIC_FILES,
  hints = SEMANTIC_DIR_HINTS,
  { checkStale = true } = {},
) {
  const errors = [];
  const hintText = hints.join(", ");
  const normalizedFiles = new Set();
  for (const rawRel of Object.keys(filesByRel || {})) {
    const rel = normalizeRelPosix(rawRel);
    if (rel && rel !== ".") normalizedFiles.add(rel);
  }
  const normalizedLegacy = new Set();
  for (const rawLegacy of legacySet || []) {
    const rel = normalizeRelPosix(rawLegacy);
    if (rel && rel !== ".") normalizedLegacy.add(rel);
  }

  for (const rel of [...normalizedFiles].sort()) {
    const base = path.posix.basename(rel);
    const depth = rel.split("/").length - 1;
    const isTier1 = GENERIC_DUMP_BASENAME_RE.test(base);
    const isTier2 = !isTier1 && depth <= 1 && GENERIC_ROLE_BASENAME_RE.test(base);
    if (!isTier1 && !isTier2) continue;
    if (normalizedLegacy.has(rel)) continue;
    if (isTier1) {
      errors.push(`Generic filename ratchet violation: src/${rel} uses a catch-all generic basename; give it a domain-prefixed name under a semantic directory (${hintText}).`);
    } else {
      errors.push(`Generic filename ratchet violation: src/${rel} uses a bare role name at depth ${depth} (<= 1); move it under a domain subdir (depth >= 2) or add a domain prefix (${hintText}).`);
    }
  }

  if (checkStale) {
    for (const rel of [...normalizedLegacy].sort()) {
      if (!normalizedFiles.has(rel)) {
        errors.push(`Stale LEGACY_GENERIC_FILES entry: src/${rel} no longer exists; remove it to tighten the ratchet.`);
        continue;
      }
      const base = path.posix.basename(rel);
      const depth = rel.split("/").length - 1;
      const stillFlagged = GENERIC_DUMP_BASENAME_RE.test(base)
        || (depth <= 1 && GENERIC_ROLE_BASENAME_RE.test(base));
      if (!stillFlagged) {
        errors.push(`Stale LEGACY_GENERIC_FILES entry: src/${rel} no longer violates the generic filename ratchet; remove it to tighten the ratchet.`);
      }
    }
  }
  return errors;
}

export function checkExportedFunctionCap(
  filesByRel,
  { maxExports = 20, legacySet = LEGACY_HIGH_EXPORT_FILES, hints = SEMANTIC_DIR_HINTS, checkStale = true } = {},
) {
  const errors = [];
  const hintText = hints.join(", ");
  const normalizedFiles = new Map();
  for (const [rawRel, code] of Object.entries(filesByRel || {})) {
    const rel = normalizeRelPosix(rawRel);
    if (rel && rel !== ".") normalizedFiles.set(rel, code);
  }
  const normalizedLegacy = new Set();
  for (const rawLegacy of legacySet || []) {
    const rel = normalizeRelPosix(rawLegacy);
    if (rel && rel !== ".") normalizedLegacy.add(rel);
  }

  for (const rel of [...normalizedFiles.keys()].sort()) {
    const base = path.posix.basename(rel);
    if (EXPORT_CAP_SKIP_BASENAME_RE.test(base) || /(?:^|\/)i18n\//.test(rel)) continue;
    const count = countTopLevelExportedFunctions(normalizedFiles.get(rel));
    if (count > maxExports && !normalizedLegacy.has(rel)) {
      errors.push(`Exported function cap violation: src/${rel} exports ${count} top-level functions (limit ${maxExports}); split cohesive modules under (${hintText}).`);
    }
  }

  if (checkStale) {
    for (const rel of [...normalizedLegacy].sort()) {
      if (!normalizedFiles.has(rel)) {
        errors.push(`Stale LEGACY_HIGH_EXPORT_FILES entry: src/${rel} no longer exists; remove it to tighten the ratchet.`);
        continue;
      }
      const base = path.posix.basename(rel);
      if (EXPORT_CAP_SKIP_BASENAME_RE.test(base) || /(?:^|\/)i18n\//.test(rel)) {
        errors.push(`Stale LEGACY_HIGH_EXPORT_FILES entry: src/${rel} is exempt from the exported-function cap; remove it to tighten the ratchet.`);
        continue;
      }
      const count = countTopLevelExportedFunctions(normalizedFiles.get(rel));
      if (count <= maxExports) {
        errors.push(`Stale LEGACY_HIGH_EXPORT_FILES entry: src/${rel} now exports ${count} <= ${maxExports} functions; remove it to tighten the ratchet.`);
      }
    }
  }
  return errors;
}

export const ASSET_MAX_BYTES = 1024 * 1024;
export const LEGACY_ASSET_SIZE_CAPS = {
  "demo.gif": 3.5 * 1024 * 1024,
};
export const IGNORED_ASSET_RE = /^(?:\.DS_Store|CleanShot.*|Screen Shot.*|Screenshot.*|截屏.*|.*\.(?:mp4|mov|webm))$/i;

export function checkAssetsHygiene(assetSizesByName, docTexts) {
  const errors = [];
  const referenced = new Set();
  const re = /assets\/([A-Za-z0-9._-]+)/g;
  for (const doc of docTexts || []) {
    const s = String(doc || "");
    for (const m of s.matchAll(re)) {
      const before = s.slice(Math.max(0, m.index - 32), m.index);
      if (/user-attachments\/$/i.test(before) || /https?:\/\/\S*$/i.test(before)) continue;
      referenced.add(m[1]);
    }
  }
  const assets = assetSizesByName || {};
  for (const name of Object.keys(assets).sort()) {
    if (IGNORED_ASSET_RE.test(name)) continue;
    if (!referenced.has(name)) {
      errors.push(`Unused asset: assets/${name} is not referenced in README*.md or docs/*.md (remove or move to GitHub user-attachments)`);
    }
    const size = Number(assets[name]) || 0;
    const cap = LEGACY_ASSET_SIZE_CAPS[name] ?? ASSET_MAX_BYTES;
    if (size > cap) {
      errors.push(`Asset bloat guard: assets/${name} is ${(size / 1024).toFixed(0)} KB (limit ${(cap / 1024).toFixed(0)} KB). Host large GIFs/videos via GitHub user-attachments CDN instead of committing to git.`);
    }
  }
  for (const name of [...referenced].sort()) {
    if (!(name in assets)) {
      errors.push(`Broken asset link: docs reference assets/${name} which does not exist`);
    }
  }
  return errors;
}

function walkFilesByExt(dir, ext = ".js", out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFilesByExt(abs, ext, out);
    else if (ent.name.endsWith(ext)) out.push(abs);
  }
  return out.sort();
}

function walkJsFiles(dir, out = []) {
  return walkFilesByExt(dir, ".js", out);
}

function walkAst(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visit);
    return;
  }
  if (typeof node.type === "string") visit(node);
  for (const [key, val] of Object.entries(node)) {
    if (key === "type" || key === "start" || key === "end" || key === "loc" || key === "range") continue;
    if (val && typeof val === "object") walkAst(val, visit);
  }
}

function parseModuleAst(source) {
  return espree.parse(String(source || ""), {
    ecmaVersion: "latest",
    sourceType: "module",
  });
}

/**
 * Extract relative module specifiers from static `import` / `export ... from`
 * and dynamic `import("./...")` expressions via full `espree` JS AST parsing.
 */
export function parseStaticImports(source) {
  const ast = parseModuleAst(source);
  const specs = new Set();
  walkAst(ast, (node) => {
    if (
      (node.type === "ImportDeclaration" || node.type === "ExportNamedDeclaration" || node.type === "ExportAllDeclaration")
      && node.source?.type === "Literal"
      && typeof node.source.value === "string"
      && node.source.value.startsWith(".")
    ) {
      specs.add(node.source.value);
    } else if (
      node.type === "ImportExpression"
      && node.source?.type === "Literal"
      && typeof node.source.value === "string"
      && node.source.value.startsWith(".")
    ) {
      specs.add(node.source.value);
    }
  });
  return [...specs];
}

export function resolveRelImport(fromRel, spec, existingSet) {
  const baseDir = path.posix.dirname(fromRel);
  const raw = path.posix.normalize(path.posix.join(baseDir, spec));
  const candidates = [raw, `${raw}.js`, path.posix.join(raw, "index.js")];
  for (const c of candidates) {
    if (!existingSet || existingSet.has(c)) return c;
  }
  return raw.endsWith(".js") ? raw : `${raw}.js`;
}

export function buildImportGraph(filesByRel) {
  const relSet = new Set(Object.keys(filesByRel));
  const graph = new Map();
  for (const [rel, code] of Object.entries(filesByRel)) {
    const deps = [];
    const seen = new Set();
    for (const spec of parseStaticImports(code)) {
      const target = resolveRelImport(rel, spec, relSet);
      if (!seen.has(target)) {
        seen.add(target);
        deps.push(target);
      }
    }
    graph.set(rel, deps);
  }
  return graph;
}

export function findImportCycles(graph) {
  const state = new Map();
  const cycles = [];
  const seenKey = new Set();

  function dfs(node, stack) {
    state.set(node, 1);
    for (const dep of graph.get(node) || []) {
      const s = state.get(dep) || 0;
      if (s === 1) {
        const start = stack.indexOf(dep);
        const cyc = [...stack.slice(start), dep];
        const minNode = cyc.slice(0, -1).reduce((a, b) => (a < b ? a : b));
        const rotIdx = cyc.indexOf(minNode);
        const norm = [...cyc.slice(rotIdx, -1), ...cyc.slice(0, rotIdx), minNode].join(" -> ");
        if (!seenKey.has(norm)) {
          seenKey.add(norm);
          cycles.push(cyc);
        }
      } else if (s === 0 && graph.has(dep)) {
        dfs(dep, [...stack, dep]);
      }
    }
    state.set(node, 2);
  }

  for (const node of [...graph.keys()].sort()) {
    if (!state.get(node)) dfs(node, [node]);
  }
  return cycles;
}

export function layerOfRel(rel) {
  const norm = rel.replace(/\\/g, "/");
  if (!norm.includes("/")) return norm;
  return norm.split("/")[0];
}

export function checkLayerBoundaries(graph) {
  const errors = [];
  for (const [fromRel, deps] of graph.entries()) {
    const fromLayer = layerOfRel(fromRel);
    for (const toRel of deps) {
      const toLayer = layerOfRel(toRel);
      if (fromRel === "entry-public.js") {
        if (toLayer === "local" || toRel === "entry-local.js") {
          errors.push(`Layer violation: ${fromRel} cannot import ${toRel}`);
        }
        continue;
      }
      if (fromRel === "entry-core.js") {
        const forbiddenCore = new Set(["core/license.js", "core/update-check.js", "core/welcome-guide.js"]);
        if (!["core", "i18n", "protocol"].includes(toLayer) || forbiddenCore.has(toRel)) {
          errors.push(`Layer violation: ${fromRel} cannot import ${toRel}`);
        }
        continue;
      }
      if (fromRel === "entry-local.js") {
        if (toRel !== "entry-public.js" && toRel !== "host/init-obsidian-locale.js" && toLayer !== "local" && toLayer !== "core" && toLayer !== "i18n") {
          errors.push(`Layer violation: ${fromRel} should only bootstrap entry-public.js, local/*, and init-obsidian-locale (found ${toRel})`);
        }
        continue;
      }
      const allowed = LAYER_ALLOW[fromLayer];
      if (allowed && !allowed.has(toLayer)) {
        errors.push(`Layer violation: ${fromRel} (${fromLayer}) -> ${toRel} (${toLayer}) is forbidden by architecture rules`);
      }
    }
  }
  return errors;
}

export function uiSublayerOfRel(rel) {
  const norm = rel.replace(/\\/g, "/");
  if (!norm.startsWith("ui/")) return null;
  const parts = norm.split("/");
  return parts.length === 2 ? "ui-shared" : parts[1];
}

export function checkUiSublayerBoundaries(graph) {
  const errors = [];
  for (const [fromRel, deps] of graph.entries()) {
    const fromBucket = uiSublayerOfRel(fromRel);
    if (!fromBucket) continue;
    if (!(fromBucket in UI_SUBLAYER_ALLOW)) {
      errors.push(`UI sub-layer error: src/${fromRel} belongs to unregistered sub-layer "${fromBucket}"`);
      continue;
    }
    const allowed = UI_SUBLAYER_ALLOW[fromBucket];
    for (const toRel of deps) {
      const toBucket = uiSublayerOfRel(toRel);
      if (!toBucket) continue;
      if (!(toBucket in UI_SUBLAYER_ALLOW) || !allowed.has(toBucket)) {
        errors.push(`UI sub-layer violation: src/${fromRel} (${fromBucket}) must not import src/${toRel} (${toBucket})`);
      }
    }
  }
  return errors;
}

export function extractCssSelectorClasses(cssText) {
  const noComments = String(cssText || "").replace(/\/\*[\s\S]*?\*\//g, "");
  const classes = new Set();
  const stack = [];
  let buf = "";
  let inStr = null;
  for (let i = 0; i < noComments.length; i += 1) {
    const ch = noComments[i];
    if (inStr) {
      if (ch === "\\" && i + 1 < noComments.length) {
        i += 1;
        continue;
      }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === "{") {
      const trim = buf.trim();
      const inRule = stack.includes("rule");
      if (!inRule && /^@(?:media|supports|layer|container)\b/i.test(trim)) {
        stack.push("at");
      } else if (!inRule && trim.startsWith("@")) {
        stack.push("rule");
      } else {
        if (!inRule) {
          for (const m of trim.matchAll(/\.(naut-[a-z0-9_-]+)/g)) classes.add(m[1]);
        }
        stack.push("rule");
      }
      buf = "";
    } else if (ch === "}") {
      stack.pop();
      buf = "";
    } else if (ch === ";" && !stack.includes("rule")) {
      buf = "";
    } else {
      buf += ch;
    }
  }
  return classes;
}

export function checkCssViewOwnership(cssFilesByRel, jsFilesByRel) {
  const errors = [];
  if (cssFilesByRel?.["base/primitives.css"]) {
    for (const cls of [...extractCssSelectorClasses(cssFilesByRel["base/primitives.css"])].sort()) {
      if (PRIMITIVES_VIEW_PRIVATE_RE.test(cls)) {
        errors.push(`Base primitives purity violation: .${cls} in src/styles/base/primitives.css uses a view-private prefix`);
      }
    }
  }
  const baseClasses = new Set();
  for (const rel of Object.keys(cssFilesByRel || {}).sort()) {
    if (!CSS_SHARED_BASE_FILES.has(rel)) continue;
    for (const cls of extractCssSelectorClasses(cssFilesByRel[rel])) baseClasses.add(cls);
  }
  const viewClassOwners = new Map();
  for (const rel of Object.keys(cssFilesByRel || {}).sort()) {
    if (!rel.startsWith("views/")) continue;
    if (!(rel in CSS_VIEW_OWNERS)) {
      errors.push(`CSS view ownership error: src/styles/${rel} is not registered in CSS_VIEW_OWNERS`);
    }
    for (const cls of extractCssSelectorClasses(cssFilesByRel[rel])) {
      if (baseClasses.has(cls)) continue;
      if (!viewClassOwners.has(cls)) viewClassOwners.set(cls, []);
      viewClassOwners.get(cls).push(rel);
    }
  }
  const ownerSig = (cssRel) => (CSS_VIEW_OWNERS[cssRel] || []).slice().sort().join("|");
  for (const [cls, owners] of [...viewClassOwners.entries()].sort()) {
    if (owners.length > 1) {
      const sigs = new Set(owners.map(ownerSig));
      if (sigs.has("") || sigs.size > 1) {
        errors.push(`Cross-view CSS class ownership conflict: .${cls} is defined in multiple view stylesheets (${owners.join(", ")})`);
      }
    }
  }
  for (const rel of Object.keys(jsFilesByRel || {}).sort()) {
    let ast;
    try {
      ast = parseModuleAst(jsFilesByRel[rel]);
    } catch {
      continue;
    }
    const refs = new Set();
    walkAst(ast, (node) => {
      let text = "";
      if (node.type === "Literal" && typeof node.value === "string") text = node.value;
      else if (node.type === "TemplateElement") text = node.value?.cooked ?? node.value?.raw ?? "";
      if (!text) return;
      for (const m of text.matchAll(/(?<![-A-Za-z0-9_])(naut-[a-z0-9_-]+)/g)) refs.add(m[1]);
    });
    for (const cls of [...refs].sort()) {
      const owners = viewClassOwners.get(cls);
      if (!owners) continue;
      const allowedPrefixes = owners.flatMap((cssRel) => CSS_VIEW_OWNERS[cssRel] || []);
      if (!allowedPrefixes.some((prefix) => rel.startsWith(prefix))) {
        errors.push(`Cross-view CSS leak: src/${rel} references view-private class .${cls} owned by ${owners.join(", ")}`);
      }
    }
  }
  return errors;
}

export function checkPublicLocalIsolation(graph) {
  if (!graph.has("entry-public.js")) return [];
  const visited = new Set();
  const stack = ["entry-public.js"];
  const leaks = [];
  while (stack.length) {
    const cur = stack.pop();
    if (visited.has(cur)) continue;
    visited.add(cur);
    if (cur.startsWith("local/") || cur === "entry-local.js") {
      leaks.push(`Public closure leak: src/entry-public.js transitively reaches src/${cur}`);
      continue;
    }
    for (const dep of graph.get(cur) || []) {
      if (!visited.has(dep)) stack.push(dep);
    }
  }
  return leaks;
}

export function checkCoreEntryIsolation(graph) {
  if (!graph.has("entry-core.js")) return [];
  const visited = new Set();
  const stack = ["entry-core.js"];
  const leaks = [];
  const forbidden = new Set(["core/license.js", "core/update-check.js", "core/welcome-guide.js"]);
  while (stack.length) {
    const cur = stack.pop();
    if (visited.has(cur)) continue;
    visited.add(cur);
    if (cur !== "entry-core.js") {
      const layer = layerOfRel(cur);
      if (!["core", "i18n", "protocol"].includes(layer) || forbidden.has(cur)) {
        leaks.push(`Core entry closure leak: src/entry-core.js transitively reaches src/${cur}`);
        continue;
      }
    }
    for (const dep of graph.get(cur) || []) {
      if (!visited.has(dep)) stack.push(dep);
    }
  }
  return leaks;
}

export function checkFileSizes(filesByRel, caps = FILE_SIZE_CAPS) {
  const errors = [];
  for (const [rel, code] of Object.entries(filesByRel)) {
    const norm = rel.replace(/\\/g, "/");
    const layer = layerOfRel(norm);
    const limit = caps.overrides?.[norm] ?? caps.defaults?.[layer];
    if (!limit) continue;
    const lines = String(code).split("\n").length;
    if (lines > limit) {
      errors.push(`File size guardrail: src/${norm} is ${lines} lines (limit ${limit}). Split cohesive helpers instead of growing monoliths.`);
    }
  }
  return errors;
}

export function checkI18nParity(zhMessages, enMessages) {
  const errors = [];
  const zhKeys = Object.keys(zhMessages || {}).sort();
  const enKeys = Object.keys(enMessages || {}).sort();
  const zhSet = new Set(zhKeys);
  const enSet = new Set(enKeys);
  for (const k of zhKeys) {
    if (!enSet.has(k)) errors.push(`i18n missing EN key: "${k}"`);
  }
  for (const k of enKeys) {
    if (!zhSet.has(k)) errors.push(`i18n missing ZH key: "${k}"`);
  }
  const varsOf = (s) => [...new Set([...String(s).matchAll(/\{([A-Za-z0-9_]+)\}/g)].map((m) => m[1]))].sort();
  const allowedOmit = new Map([["plugin.b_b_tpl", new Set(["v2"])]]);
  for (const k of zhKeys) {
    if (!enSet.has(k)) continue;
    const zv = varsOf(zhMessages[k]);
    const ev = varsOf(enMessages[k]);
    const omit = allowedOmit.get(k);
    const expectedEn = omit ? zv.filter((v) => !omit.has(v)) : zv;
    if (JSON.stringify(expectedEn) !== JSON.stringify(ev)) {
      errors.push(`i18n placeholder mismatch on "${k}": zh=${JSON.stringify(zv)} vs en=${JSON.stringify(ev)}`);
    }
  }
  return errors;
}

function collectStringLiteralsFromExpr(expr, out) {
  if (!expr || typeof expr !== "object") return;
  if (expr.type === "Literal" && typeof expr.value === "string") {
    out.push(expr.value);
  } else if (expr.type === "ConditionalExpression") {
    collectStringLiteralsFromExpr(expr.consequent, out);
    collectStringLiteralsFromExpr(expr.alternate, out);
  } else if (expr.type === "LogicalExpression") {
    collectStringLiteralsFromExpr(expr.left, out);
    collectStringLiteralsFromExpr(expr.right, out);
  }
}

export function checkMissingI18nKeys(filesByRel, zhMessages) {
  const errors = [];
  const zhSet = new Set(Object.keys(zhMessages || {}));
  for (const [rel, code] of Object.entries(filesByRel)) {
    const norm = rel.replace(/\\/g, "/");
    if (norm.startsWith("i18n/")) continue;
    const ast = parseModuleAst(code);
    walkAst(ast, (node) => {
      if (node.type === "CallExpression" && node.callee?.type === "Identifier" && node.callee.name === "t" && node.arguments?.length) {
        const keys = [];
        collectStringLiteralsFromExpr(node.arguments[0], keys);
        for (const k of keys) {
          if (!zhSet.has(k)) {
            errors.push(`Missing i18n key: src/${norm} references t("${k}") which is absent from src/i18n/zh.js`);
          }
        }
      }
    });
  }
  return errors;
}

export function checkHostSubprocessWindowsHide(filesByRel) {
  const errors = [];
  const CP_OBJ_RE = /^(?:cp|child_?process)$/i;
  for (const [rel, code] of Object.entries(filesByRel)) {
    const norm = rel.replace(/\\/g, "/");
    if (!norm.startsWith("host/") || norm === "host/unzstd.js") continue;
    const ast = parseModuleAst(code);
    walkAst(ast, (node) => {
      if (node.type !== "CallExpression") return;
      const callee = node.callee;
      let fnName = "";
      let isSpawn = false;
      if (callee?.type === "Identifier" && /^(?:exec|execSync|execFile|execFileSync|spawn)$/.test(callee.name)) {
        fnName = callee.name;
        isSpawn = callee.name === "spawn";
      } else if (callee?.type === "MemberExpression") {
        const prop = callee.property?.name || "";
        const objName = callee.object?.type === "Identifier" ? callee.object.name : "";
        // Avoid false positives on RegExp.prototype.exec(...) by only matching exec()/spawn() on child_process objects.
        if (/^(?:execFile|execFileSync|execSync)$/.test(prop) || ((prop === "exec" || prop === "spawn") && CP_OBJ_RE.test(objName))) {
          fnName = objName ? `${objName}.${prop}` : prop;
          isSpawn = prop === "spawn";
        }
      }
      if (!fnName) return;
      const optsArg = (node.arguments || []).find((a) => a && a.type === "ObjectExpression");
      const hideProp = optsArg?.properties?.find(
        (p) => p.type === "Property" && p.key?.name === "windowsHide" && p.value?.type === "Literal",
      );
      if (isSpawn) {
        if (!hideProp || typeof hideProp.value.value !== "boolean") {
          errors.push(`Windows subprocess guard: src/${norm} calls ${fnName}() without explicit boolean windowsHide (true or false)`);
        }
      } else if (hideProp?.value?.value !== true) {
        errors.push(`Windows subprocess guard: src/${norm} calls ${fnName}() without explicit { windowsHide: true }`);
      }
    });
  }
  return errors;
}

const BARE_PATH_PROPS = new Set(["join", "resolve", "normalize", "dirname", "basename", "extname", "relative", "isAbsolute", "sep", "delimiter"]);

function hasPlatformParam(params) {
  let found = false;
  const check = (p) => {
    if (!p || found) return;
    if (p.type === "Identifier" && p.name === "platform") found = true;
    else if (p.type === "AssignmentPattern") check(p.left);
    else if (p.type === "ObjectPattern") {
      for (const prop of p.properties || []) {
        if (prop.type === "Property") {
          if (prop.key?.name === "platform" || prop.key?.value === "platform") found = true;
          check(prop.value);
        }
      }
    }
  };
  for (const p of params || []) check(p);
  return found;
}

export function checkPlatformPathPrimitives(filesByRel) {
  const errors = [];
  for (const [rel, code] of Object.entries(filesByRel || {})) {
    if (!code || !code.includes("platform") || !/\bpath(?:\.|\[)/.test(code)) continue;
    const norm = rel.replace(/\\/g, "/");
    const ast = parseModuleAst(code);
    const inspectBody = (fnNode) => {
      let hasExplicit = false;
      const bare = [];
      const walk = (n) => {
        if (!n || typeof n !== "object") return;
        if (
          n !== fnNode
          && (n.type === "FunctionDeclaration" || n.type === "FunctionExpression" || n.type === "ArrowFunctionExpression")
          && hasPlatformParam(n.params)
        ) {
          return;
        }
        if (n.type === "MemberExpression" && n.object?.type === "Identifier" && n.object.name === "path") {
          const prop = !n.computed
            ? n.property?.name
            : (n.property?.type === "Literal" && typeof n.property.value === "string" ? n.property.value : "");
          if (prop === "win32" || prop === "posix") hasExplicit = true;
          else if (BARE_PATH_PROPS.has(prop)) bare.push({ prop, line: n.loc?.start?.line || 0 });
        }
        for (const [k, v] of Object.entries(n)) {
          if (k === "loc" || k === "range" || k === "start" || k === "end") continue;
          if (Array.isArray(v)) {
            for (const item of v) walk(item);
          } else if (v && typeof v === "object" && typeof v.type === "string") {
            walk(v);
          }
        }
      };
      walk(fnNode.body);
      if (hasExplicit && bare.length > 0) {
        const name = fnNode.id?.name || "anonymous";
        const detail = bare.map((b) => `path.${b.prop}@L${b.line}`).join(", ");
        errors.push(`Cross-platform path guard: src/${norm} function ${name}() mixes explicit path.win32/path.posix with bare host ${detail}; use explicit path.win32.* / path.posix.*`);
      }
    };
    walkAst(ast, (node) => {
      if (
        (node.type === "FunctionDeclaration" || node.type === "FunctionExpression" || node.type === "ArrowFunctionExpression")
        && hasPlatformParam(node.params)
      ) {
        inspectBody(node);
      }
    });
  }
  return errors;
}

const TEST_PATH_NORMALIZERS = new Set([
  "normProjPath",
  "pathCmpKey",
  "isTempProjectPath",
  "isPathInside",
  "normalizeProjectFolder",
  "pathKey",
  "sameFolder",
]);

const isPosixAbsLit = (val) => typeof val === "string" && /^\/(?!\/)/.test(val);

export function checkTestHygiene(testFilesByRel) {
  const errors = [];
  for (const [rel, code] of Object.entries(testFilesByRel || {})) {
    if (!code || !/\bpath(?:\.join|\[\s*["']join["']\s*\])\s*\(/.test(code)) continue;
    const norm = rel.replace(/\\/g, "/");
    const ast = parseModuleAst(code);
    const scopes = [new Map()];
    const seenLines = new Set();
    const lookup = (name) => {
      for (let i = scopes.length - 1; i >= 0; i -= 1) {
        if (scopes[i].has(name)) return scopes[i].get(name);
      }
      return null;
    };
    const bind = (name, entry) => {
      if (name) scopes[scopes.length - 1].set(name, entry);
    };
    const bindPattern = (pat, entry = { kind: "other" }) => {
      if (!pat || typeof pat !== "object") return;
      if (pat.type === "Identifier") bind(pat.name, entry);
      else if (pat.type === "AssignmentPattern") bindPattern(pat.left, entry);
      else if (pat.type === "RestElement") bindPattern(pat.argument, entry);
      else if (pat.type === "ArrayPattern") {
        for (const el of pat.elements || []) bindPattern(el, entry);
      } else if (pat.type === "ObjectPattern") {
        for (const prop of pat.properties || []) {
          if (prop.type === "Property") bindPattern(prop.value, entry);
          else if (prop.type === "RestElement") bindPattern(prop.argument, entry);
        }
      }
    };
    const isBadHostJoin = (expr) => {
      if (
        expr?.type !== "CallExpression"
        || expr.callee?.type !== "MemberExpression"
        || expr.callee.object?.type !== "Identifier"
        || expr.callee.object.name !== "path"
      ) {
        return false;
      }
      const propName = !expr.callee.computed
        ? expr.callee.property?.name
        : (expr.callee.property?.type === "Literal" && typeof expr.callee.property.value === "string"
          ? expr.callee.property.value
          : "");
      if (propName !== "join") return false;
      const first = expr.arguments?.[0];
      if (first?.type === "Literal" && isPosixAbsLit(first.value)) return true;
      return first?.type === "Identifier" && lookup(first.name)?.kind === "posix";
    };
    const emit = (line) => {
      if (!seenLines.has(line)) {
        seenLines.add(line);
        errors.push(`Test hygiene violation: test/${norm}:L${line} passes POSIX absolute literal into host path.join() inside a path normalizer; use path.posix.join(), os.tmpdir(), or a win32/posix branch`);
      }
    };
    const checkArgExpr = (expr) => {
      if (!expr || typeof expr !== "object") return;
      if (isBadHostJoin(expr)) {
        emit(expr.loc?.start?.line || 0);
      } else if (expr.type === "Identifier" && lookup(expr.name)?.kind === "badJoin") {
        emit(expr.loc?.start?.line || 0);
      }
      for (const [k, v] of Object.entries(expr)) {
        if (k === "loc" || k === "range" || k === "start" || k === "end") continue;
        if (k === "callee" && expr.type === "CallExpression") continue;
        if (k === "key" && expr.type === "Property" && !expr.computed) continue;
        if (k === "property" && expr.type === "MemberExpression" && !expr.computed) continue;
        if (Array.isArray(v)) {
          for (const item of v) checkArgExpr(item);
        } else if (v && typeof v === "object" && typeof v.type === "string") {
          checkArgExpr(v);
        }
      }
    };
    const walkScoped = (node) => {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        for (const item of node) walkScoped(item);
        return;
      }
      if (typeof node.type !== "string") return;

      if (node.type === "FunctionDeclaration") {
        if (node.id?.type === "Identifier") bind(node.id.name, { kind: "other" });
        scopes.push(new Map());
        for (const p of node.params || []) bindPattern(p);
        walkScoped(node.body);
        scopes.pop();
        return;
      }
      if (node.type === "FunctionExpression" || node.type === "ArrowFunctionExpression") {
        scopes.push(new Map());
        if (node.id?.type === "Identifier") bind(node.id.name, { kind: "other" });
        for (const p of node.params || []) bindPattern(p);
        walkScoped(node.body);
        scopes.pop();
        return;
      }
      if (node.type === "BlockStatement" || node.type === "ForStatement" || node.type === "ForInStatement" || node.type === "ForOfStatement" || node.type === "CatchClause") {
        scopes.push(new Map());
        if (node.type === "CatchClause") bindPattern(node.param);
        for (const [k, v] of Object.entries(node)) {
          if (k === "type" || k === "start" || k === "end" || k === "loc" || k === "range" || k === "param") continue;
          if (v && typeof v === "object") walkScoped(v);
        }
        scopes.pop();
        return;
      }
      if (node.type === "VariableDeclarator") {
        if (node.init) walkScoped(node.init);
        if (node.id?.type === "Identifier") {
          if (node.init?.type === "Literal" && isPosixAbsLit(node.init.value)) {
            bind(node.id.name, { kind: "posix" });
          } else if (isBadHostJoin(node.init)) {
            bind(node.id.name, { kind: "badJoin" });
          } else {
            bind(node.id.name, { kind: "other" });
          }
        } else {
          bindPattern(node.id);
        }
        return;
      }
      if (node.type === "AssignmentExpression" && node.operator === "=" && node.left?.type === "Identifier") {
        if (node.right) walkScoped(node.right);
        const next = node.right?.type === "Literal" && isPosixAbsLit(node.right.value)
          ? { kind: "posix" }
          : (isBadHostJoin(node.right) ? { kind: "badJoin" } : { kind: "other" });
        let targetScope = scopes[scopes.length - 1];
        for (let i = scopes.length - 1; i >= 0; i -= 1) {
          if (scopes[i].has(node.left.name)) {
            targetScope = scopes[i];
            break;
          }
        }
        targetScope.set(node.left.name, next);
        return;
      }
      if (node.type === "CallExpression") {
        const calleeName = node.callee?.type === "Identifier"
          ? node.callee.name
          : (node.callee?.type === "MemberExpression" && !node.callee.computed ? node.callee.property?.name : "");
        if (TEST_PATH_NORMALIZERS.has(calleeName)) {
          for (const arg of node.arguments || []) checkArgExpr(arg);
        }
      }
      for (const [k, v] of Object.entries(node)) {
        if (k === "type" || k === "start" || k === "end" || k === "loc" || k === "range") continue;
        if (v && typeof v === "object") walkScoped(v);
      }
    };
    walkScoped(ast);
  }
  return errors;
}

export function checkTestRegistry(testFiles, runnerSource) {
  const errors = [];
  const ast = parseModuleAst(runnerSource);
  const registered = new Set();
  walkAst(ast, (node) => {
    if (
      node.type === "VariableDeclarator"
      && node.id?.type === "Identifier"
      && (node.id.name === "unitTests" || node.id.name === "bundleSuites")
      && node.init?.type === "ArrayExpression"
    ) {
      for (const el of node.init.elements) {
        if (el?.type === "Literal" && typeof el.value === "string") {
          registered.add(el.value);
        }
      }
    }
  });
  const onDisk = new Set((testFiles || []).filter((f) => f.endsWith(".test.cjs")));
  for (const f of [...onDisk].sort()) {
    if (!registered.has(f)) {
      errors.push(`Unregistered test file: test/${f} is missing from scripts/run-tests.mjs`);
    }
  }
  for (const f of [...registered].sort()) {
    if (!onDisk.has(f)) {
      errors.push(`Missing test file: scripts/run-tests.mjs references test/${f} which does not exist`);
    }
  }
  return errors;
}

export function extractHostAdapterMethods(desktopAdapterSource) {
  const ast = parseModuleAst(desktopAdapterSource);
  const methods = [];
  walkAst(ast, (node) => {
    if (node.type === "ClassDeclaration" && node.id?.name === "HostAdapter") {
      for (const el of node.body?.body || []) {
        if (el.type !== "MethodDefinition" || el.kind !== "method") continue;
        const name = el.key?.type === "Identifier" ? el.key.name : "";
        if (!name || name === "constructor" || name.startsWith("_")) continue;
        methods.push(name);
      }
    }
  });
  return methods;
}

export function checkHostAdapterContract({
  hostAdapterMethods,
  hostCapabilityKeys,
  desktopAdapterSource,
  createHostCapabilities,
}) {
  const errors = [];
  if (typeof desktopAdapterSource === "string" && Array.isArray(hostAdapterMethods)) {
    const actualMethods = new Set(extractHostAdapterMethods(desktopAdapterSource));
    const expectedMethods = new Set(hostAdapterMethods);
    for (const m of [...actualMethods].sort()) {
      if (!expectedMethods.has(m)) {
        errors.push(`HostAdapter contract drift: method "${m}" exists on HostAdapter but is missing from HOST_ADAPTER_METHODS`);
      }
    }
    for (const m of [...expectedMethods].sort()) {
      if (!actualMethods.has(m)) {
        errors.push(`HostAdapter contract drift: HOST_ADAPTER_METHODS("${m}") does not exist on HostAdapter`);
      }
    }
  }
  if (typeof createHostCapabilities === "function" && Array.isArray(hostCapabilityKeys)) {
    const actualCaps = new Set(Object.keys(createHostCapabilities({}) || {}));
    const expectedCaps = new Set(hostCapabilityKeys);
    for (const k of [...actualCaps].sort()) {
      if (!expectedCaps.has(k)) {
        errors.push(`Host capability drift: createHostCapabilities() key "${k}" is missing from HOST_CAPABILITY_KEYS`);
      }
    }
    for (const k of [...expectedCaps].sort()) {
      if (!actualCaps.has(k)) {
        errors.push(`Host capability drift: HOST_CAPABILITY_KEYS("${k}") missing from createHostCapabilities()`);
      }
    }
  }
  return errors;
}

export function checkSettingsContracts({ defaults, removedSettings, stateKeys }) {
  const errors = [];
  const defaultKeys = new Set(Object.keys(defaults || {}));
  for (const k of removedSettings || []) {
    if (defaultKeys.has(k)) errors.push(`Settings collision: REMOVED_SETTINGS key "${k}" still present in DEFAULTS`);
  }
  for (const k of stateKeys || []) {
    if (!defaultKeys.has(k)) errors.push(`Settings schema drift: STATE_KEYS entry "${k}" missing from DEFAULTS`);
  }
  if (defaults?.clockToNote !== true) {
    errors.push(`Safety contract violation: DEFAULTS.clockToNote must be true (found ${String(defaults?.clockToNote)})`);
  }
  if (defaults?.trackNonSteamGames !== false) {
    errors.push(`Safety contract violation: DEFAULTS.trackNonSteamGames must default to false (found ${String(defaults?.trackNonSteamGames)})`);
  }
  return errors;
}

export function checkProtocolContracts({
  pluginApiMethods,
  createNautilusSpiralApi,
  diskCompatConfigKeys,
  diskCompatStateKeys,
  defaults,
  stateKeys,
  removedSettings,
}) {
  const errors = [];
  const defaultKeys = new Set(Object.keys(defaults || {}));
  const stateKeySet = new Set(stateKeys || []);
  const removedSet = new Set(removedSettings || []);

  if (typeof createNautilusSpiralApi === "function" && Array.isArray(pluginApiMethods)) {
    const api = createNautilusSpiralApi({
      today: () => null,
      journalPath: () => "",
      journalDetect: () => ({}),
      journalInitialContent: async () => "",
      getJournalPolicy: () => ({}),
      updateJournalPolicy: async () => ({}),
      ensureToday: async () => null,
      openToday: async () => {},
      settings: {},
      startPomodoro: async () => null,
      stopPomodoro: async () => null,
      _pomoModalTask: null,
      activate: async () => null,
      clientBridge: { snapshot: async () => ({}), applyCommand: async () => false },
      store: { config: {}, state: {} },
      host: { capabilities: {} },
    });
    for (const m of pluginApiMethods) {
      if (typeof api[m] !== "function") {
        errors.push(`Protocol contract drift: PLUGIN_API_METHODS("${m}") missing or non-function on createNautilusSpiralApi()`);
      }
    }
    const allowedMeta = new Set(["version", "pluginId", "schemaVersion"]);
    const expectedSet = new Set(pluginApiMethods);
    for (const k of Object.keys(api)) {
      if (!expectedSet.has(k) && !allowedMeta.has(k)) {
        errors.push(`Protocol contract drift: createNautilusSpiralApi() exposes undocumented property "${k}" not listed in PLUGIN_API_METHODS`);
      }
    }
  }

  for (const k of diskCompatConfigKeys || []) {
    if (removedSet.has(k)) errors.push(`Protocol contract conflict: DISK_COMPAT_CONFIG_KEYS("${k}") is also in REMOVED_SETTINGS`);
    if (!defaultKeys.has(k) && !LEGACY_COMPAT_CONFIG_EXCEPTIONS.has(k)) {
      errors.push(`Protocol contract drift: DISK_COMPAT_CONFIG_KEYS("${k}") missing from DEFAULTS`);
    }
  }
  for (const k of diskCompatStateKeys || []) {
    if (!stateKeySet.has(k)) errors.push(`Protocol contract drift: DISK_COMPAT_STATE_KEYS("${k}") missing from STATE_KEYS`);
    if (!defaultKeys.has(k)) errors.push(`Protocol contract drift: DISK_COMPAT_STATE_KEYS("${k}") missing from DEFAULTS`);
  }

  return errors;
}

export function checkToneParity({ kwStatus, tokensCss, tonesCss, themeTokensSource } = {}) {
  const errors = [];
  const kwKeys = [...new Set(Object.values(kwStatus || {}))].sort();
  const baseAttrTones = ["event", "task", "prio", "main", "review", "game", "done", "main-done"];
  const baseTokenKeys = ["event", "task", "prio", "main", "review", "game", "main-done"];
  const tonesText = String(tonesCss || "");

  for (const cls of [...extractCssSelectorClasses(tonesText)].sort()) {
    errors.push(`Tone decoupling violation: src/styles/base/tones.css must not couple to view class ".${cls}" (use [data-naut-tone])`);
  }

  for (const k of kwKeys) {
    if (!new RegExp(`--naut-kw-${k}\\s*:`).test(String(tokensCss || ""))) {
      errors.push(`Tone parity drift: src/styles/base/tokens.css missing "--naut-kw-${k}" token`);
    }
    const kwRule = new RegExp(`\\[data-naut-tone=["']kw-${k}["']\\]\\s*\\{[^}]*--naut-tone\\s*:\\s*var\\(--naut-kw-${k}\\)`);
    if (!kwRule.test(tonesText)) {
      errors.push(`Tone parity drift: src/styles/base/tones.css missing [data-naut-tone="kw-${k}"] mapping`);
    }
    if (!new RegExp(`["']is-kw-${k}["']`).test(String(themeTokensSource || ""))) {
      errors.push(`Tone parity drift: src/ui/theme-tokens.js missing "is-kw-${k}" token entry`);
    }
  }
  for (const base of baseAttrTones) {
    if (!new RegExp(`\\[data-naut-tone=["']${base}["']\\]\\s*\\{[^}]*--naut-tone\\s*:`).test(tonesText)) {
      errors.push(`Tone parity drift: src/styles/base/tones.css missing [data-naut-tone="${base}"] mapping`);
    }
  }
  for (const base of baseTokenKeys) {
    if (!new RegExp(`["']is-${base}["']`).test(String(themeTokensSource || ""))) {
      errors.push(`Tone parity drift: src/ui/theme-tokens.js missing "is-${base}" entry`);
    }
  }
  return errors;
}

export function extractSpecModuleTreeNames(specText) {
  const m = /### 0\.2[^\n]*\n```text\n([\s\S]*?)\n```(?:\r?\n|$)/m.exec(String(specText || ""));
  if (!m) return null;
  const body = m[1].split("工程脚本与测试树")[0];
  const names = new Set();
  for (const line of body.split(/\r?\n/)) {
    const left = line.split("#")[0];
    for (const hit of left.matchAll(/\b([a-z0-9-]+\.js)\b/g)) names.add(hit[1]);
  }
  return names;
}

export function checkSpecSync(specText, relPaths, versionContracts = {}) {
  const errors = [];
  const docNames = extractSpecModuleTreeNames(specText);
  if (!docNames) {
    errors.push("Spec sync error: could not locate Section 0.2 module tree block in specs/SPEC.md");
    return errors;
  }
  const srcNames = new Set(relPaths.map((rel) => path.posix.basename(rel)));
  for (const name of [...srcNames].sort()) {
    if (!docNames.has(name)) {
      errors.push(`Spec sync drift: src module "${name}" is not indexed in specs/SPEC.md Section 0.2`);
    }
  }
  for (const name of [...docNames].sort()) {
    if (!srcNames.has(name)) {
      errors.push(`Spec ghost entry: specs/SPEC.md Section 0.2 lists "${name}" which no longer exists in src/`);
    }
  }

  const { pluginApiVersion, settingsSchemaVersion, gameLogVersion } = versionContracts;
  if (pluginApiVersion != null && !new RegExp(`PLUGIN_API_VERSION\\(${pluginApiVersion}\\)|plugin\\.api[（(]\`?version:\\s*${pluginApiVersion}`).test(specText)) {
    errors.push(`Spec version drift: PLUGIN_API_VERSION=${pluginApiVersion} is out of sync with specs/SPEC.md`);
  }
  if (settingsSchemaVersion != null && !new RegExp(`SETTINGS_SCHEMA_VERSION\\(${settingsSchemaVersion}\\)|schemaVersion:\\s*${settingsSchemaVersion}`).test(specText)) {
    errors.push(`Spec version drift: SETTINGS_SCHEMA_VERSION=${settingsSchemaVersion} is out of sync with specs/SPEC.md`);
  }
  if (gameLogVersion != null && !new RegExp(`game-log\\.json\\s+v${gameLogVersion}`).test(specText)) {
    errors.push(`Spec version drift: GAME_LOG_V=${gameLogVersion} is out of sync with specs/SPEC.md`);
  }
  return errors;
}

export function checkDirectiveComments(filesByRel) {
  const errors = [];
  for (const [rel, code] of Object.entries(filesByRel)) {
    let comments = [];
    try {
      const ast = espree.parse(String(code || ""), {
        ecmaVersion: "latest",
        sourceType: "module",
        comment: true,
        loc: true,
      });
      comments = ast.comments || [];
    } catch {
      continue;
    }
    for (const c of comments) {
      const startLine = c.loc?.start?.line ?? 1;
      const rawLines = c.type === "Block"
        ? String(c.value || "").split(/\r?\n/)
        : [String(c.value || "")];
      for (let i = 0; i < rawLines.length; i += 1) {
        const text = (c.type === "Block" ? rawLines[i].replace(/^\s*\*+\s*/, "") : rawLines[i]).trim();
        if (!text) continue;
        const line = startLine + i;
        if (/^eslint-disable(?:-next-line|-line)?(?=$|\s)/i.test(text)) {
          if (!/\s--\s+\S/.test(text)) {
            errors.push(`Undescribed eslint directive in src/${rel}:${line}: append " -- <reason>" explaining why the suppression is necessary`);
          }
          continue;
        }
        if (/^@ts-nocheck(?=$|\s|:)/i.test(text)) {
          errors.push(`Forbidden @ts-nocheck in src/${rel}:${line}: fix the types instead of disabling checking for the file`);
          continue;
        }
        if (/^@ts-ignore(?=$|\s|:)/i.test(text)) {
          errors.push(`Forbidden @ts-ignore in src/${rel}:${line}: fix the type or use "@ts-expect-error -- <reason>"`);
          continue;
        }
        if (/^@ts-expect-error(?=$|\s|:)/i.test(text) && !/\s--\s+\S/.test(text)) {
          errors.push(`Undescribed @ts-expect-error in src/${rel}:${line}: append " -- <reason>" explaining why the suppression is necessary`);
        }
      }
    }
  }
  return errors;
}

export const DOC_SIZE_CAPS = Object.freeze({
  "AGENTS.md": 10 * 1024,
  "specs/SPEC.md": 55 * 1024,
});

export const DOC_MAX_PROSE_LINE_CHARS = 700;

export function checkDocBloat(docsByRel, { caps = DOC_SIZE_CAPS, maxLineChars = DOC_MAX_PROSE_LINE_CHARS } = {}) {
  const errors = [];
  for (const [rel, text] of Object.entries(docsByRel)) {
    const maxBytes = caps[rel];
    if (maxBytes && Buffer.byteLength(text, "utf8") > maxBytes) {
      const bytes = Buffer.byteLength(text, "utf8");
      errors.push(`Doc size bloat: ${rel} is ${bytes}B (cap ${maxBytes}B)`);
    }
    let inFence = false;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*```/.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;
      if (line.trim().startsWith("|")) continue;
      if (line.length > maxLineChars) {
        errors.push(`Doc prose line bloat: ${rel}:${i + 1} is ${line.length} chars (cap ${maxLineChars} chars)`);
      }
    }
  }
  return errors;
}

function walkTestScriptFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, ent.name);
    if (ent.isDirectory()) walkTestScriptFiles(abs, out);
    else if (/\.(?:cjs|mjs)$/.test(ent.name)) out.push(abs);
  }
  return out.sort();
}

function getStaticStringValue(node) {
  if (!node) return null;
  if (node.type === "Literal" && typeof node.value === "string") return node.value;
  if (node.type === "TemplateLiteral") {
    let out = "";
    for (let i = 0; i < node.quasis.length; i += 1) {
      out += node.quasis[i].value.cooked ?? node.quasis[i].value.raw;
      if (i < node.expressions.length) {
        const exprVal = getStaticStringValue(node.expressions[i]);
        if (exprVal == null) return null;
        out += exprVal;
      }
    }
    return out;
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    const left = getStaticStringValue(node.left);
    if (left == null) return null;
    const right = getStaticStringValue(node.right);
    if (right == null) return null;
    return left + right;
  }
  return null;
}

export function hasRegexLookbehind(pattern) {
  const s = String(pattern || "");
  let inClass = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (ch === "\\") {
      i += 1;
      continue;
    }
    if (inClass) {
      if (ch === "]") inClass = false;
      continue;
    }
    if (ch === "[") {
      inClass = true;
      continue;
    }
    if (ch === "(" && s[i + 1] === "?" && s[i + 2] === "<" && (s[i + 3] === "=" || s[i + 3] === "!")) {
      return true;
    }
  }
  return false;
}

export function checkNoRegexLookbehind(filesByRel) {
  const errors = [];
  for (const [rel, code] of Object.entries(filesByRel || {})) {
    if (!code || (!code.includes("?<") && !code.includes("RegExp"))) continue;
    const norm = rel.replace(/\\/g, "/");
    let ast;
    try {
      ast = espree.parse(String(code), { ecmaVersion: "latest", sourceType: "module", loc: true });
    } catch {
      continue;
    }
    walkAst(ast, (node) => {
      const line = node.loc?.start?.line || 0;
      if (node.type === "Literal" && node.regex && hasRegexLookbehind(node.regex.pattern)) {
        errors.push(`Regex compatibility violation: src/${norm}:${line} uses lookbehind unsupported on iOS < 16.4`);
        return;
      }
      if (node.type === "NewExpression" || node.type === "CallExpression") {
        const isRegExp = (node.callee?.type === "Identifier" && node.callee.name === "RegExp")
          || (node.callee?.type === "MemberExpression" && !node.callee.computed && node.callee.property?.name === "RegExp");
        if (!isRegExp) return;
        const arg0 = node.arguments?.[0];
        const staticVal = getStaticStringValue(arg0);
        if (staticVal != null) {
          if (hasRegexLookbehind(staticVal)) {
            errors.push(`Regex compatibility violation: src/${norm}:${line} constructs RegExp with lookbehind unsupported on iOS < 16.4`);
          }
          return;
        }
        if (arg0?.type === "TemplateLiteral") {
          for (const q of arg0.quasis || []) {
            const chunk = q.value?.cooked ?? q.value?.raw ?? "";
            if (hasRegexLookbehind(chunk)) {
              errors.push(`Regex compatibility violation: src/${norm}:${line} constructs RegExp template with lookbehind unsupported on iOS < 16.4`);
              break;
            }
          }
        }
      }
    });
  }
  return errors;
}

export async function runArchLint(root = DEFAULT_ROOT) {
  const srcDir = path.join(root, "src");
  const absFiles = walkJsFiles(srcDir);
  const filesByRel = {};
  for (const abs of absFiles) {
    const rel = path.relative(srcDir, abs).replace(/\\/g, "/");
    filesByRel[rel] = fs.readFileSync(abs, "utf8");
  }

  const graph = buildImportGraph(filesByRel);
  const errors = [];

  for (const cyc of findImportCycles(graph)) {
    errors.push(`Circular import detected: ${cyc.map((c) => `src/${c}`).join(" -> ")}`);
  }
  errors.push(...checkLayerBoundaries(graph));
  errors.push(...checkUiSublayerBoundaries(graph));
  errors.push(...checkPublicLocalIsolation(graph));
  errors.push(...checkCoreEntryIsolation(graph));
  errors.push(...checkFileSizes(filesByRel));
  const publicFilesByRel = Object.fromEntries(
    Object.entries(filesByRel).filter(([rel]) => !rel.startsWith("local/") && rel !== "entry-local.js"),
  );
  const isDefaultRoot = path.resolve(root) === path.resolve(DEFAULT_ROOT);
  errors.push(...checkGenericFilenameRatchet(publicFilesByRel, LEGACY_GENERIC_FILES, SEMANTIC_DIR_HINTS, { checkStale: isDefaultRoot }));
  errors.push(...checkExportedFunctionCap(publicFilesByRel, { maxExports: 20, legacySet: LEGACY_HIGH_EXPORT_FILES, hints: SEMANTIC_DIR_HINTS, checkStale: isDefaultRoot }));
  errors.push(...checkHostSubprocessWindowsHide(filesByRel));
  errors.push(...checkPlatformPathPrimitives(filesByRel));
  errors.push(...checkNoRegexLookbehind(filesByRel));
  errors.push(...checkDirectiveComments(filesByRel));
  const stylesDir = path.join(srcDir, "styles");
  if (fs.existsSync(stylesDir)) {
    const cssFilesByRel = {};
    for (const abs of walkFilesByExt(stylesDir, ".css")) {
      const rel = path.relative(stylesDir, abs).replace(/\\/g, "/");
      cssFilesByRel[rel] = fs.readFileSync(abs, "utf8");
    }
    errors.push(...checkCssViewOwnership(cssFilesByRel, filesByRel));
  }
  errors.push(...runDesignLint(root).errors);

  const [zhMod, enMod, constMod, storeMod, apiMod, contractsMod, capsMod] = await Promise.all([
    import(pathToFileURL(path.join(srcDir, "i18n/zh.js")).href),
    import(pathToFileURL(path.join(srcDir, "i18n/en.js")).href),
    import(pathToFileURL(path.join(srcDir, "core/constants.js")).href),
    import(pathToFileURL(path.join(srcDir, "storage/settings-store.js")).href),
    import(pathToFileURL(path.join(srcDir, "protocol/plugin-api.js")).href),
    import(pathToFileURL(path.join(srcDir, "protocol/contracts.js")).href),
    import(pathToFileURL(path.join(srcDir, "host/capabilities.js")).href),
  ]);

  const defaults = constMod.createDefaults();
  errors.push(...checkI18nParity(zhMod.ZH_MESSAGES, enMod.EN_MESSAGES));
  errors.push(...checkMissingI18nKeys(filesByRel, zhMod.ZH_MESSAGES));
  errors.push(...checkSettingsContracts({
    defaults,
    removedSettings: constMod.REMOVED_SETTINGS,
    stateKeys: storeMod.STATE_KEYS,
  }));
  errors.push(...checkProtocolContracts({
    pluginApiMethods: apiMod.PLUGIN_API_METHODS,
    createNautilusSpiralApi: apiMod.createNautilusSpiralApi,
    diskCompatConfigKeys: storeMod.DISK_COMPAT_CONFIG_KEYS,
    diskCompatStateKeys: storeMod.DISK_COMPAT_STATE_KEYS,
    defaults,
    stateKeys: storeMod.STATE_KEYS,
    removedSettings: constMod.REMOVED_SETTINGS,
  }));
  errors.push(...checkHostAdapterContract({
    hostAdapterMethods: contractsMod.HOST_ADAPTER_METHODS,
    hostCapabilityKeys: contractsMod.HOST_CAPABILITY_KEYS,
    desktopAdapterSource: filesByRel["host/desktop-adapter.js"],
    createHostCapabilities: capsMod.createHostCapabilities,
  }));

  const tokensCssPath = path.join(srcDir, "styles/base/tokens.css");
  const tonesCssPath = path.join(srcDir, "styles/base/tones.css");
  if (fs.existsSync(tokensCssPath) && fs.existsSync(tonesCssPath) && filesByRel["ui/theme-tokens.js"]) {
    errors.push(...checkToneParity({
      kwStatus: constMod.KW_STATUS,
      tokensCss: fs.readFileSync(tokensCssPath, "utf8"),
      tonesCss: fs.readFileSync(tonesCssPath, "utf8"),
      themeTokensSource: filesByRel["ui/theme-tokens.js"],
    }));
  }

  const testDir = path.join(root, "test");
  const runnerPath = path.join(root, "scripts/run-tests.mjs");
  if (fs.existsSync(testDir)) {
    const testFilesByRel = {};
    for (const abs of walkTestScriptFiles(testDir)) {
      const rel = path.relative(testDir, abs).replace(/\\/g, "/");
      testFilesByRel[rel] = fs.readFileSync(abs, "utf8");
    }
    errors.push(...checkTestHygiene(testFilesByRel));
    if (fs.existsSync(runnerPath)) {
      const testFiles = fs.readdirSync(testDir).filter((f) => f.endsWith(".test.cjs"));
      errors.push(...checkTestRegistry(testFiles, fs.readFileSync(runnerPath, "utf8")));
    }
  }

  const assetsDir = path.join(root, "assets");
  if (fs.existsSync(assetsDir)) {
    const assetSizes = {};
    for (const ent of fs.readdirSync(assetsDir, { withFileTypes: true })) {
      if (!ent.isFile() || IGNORED_ASSET_RE.test(ent.name)) continue;
      assetSizes[ent.name] = fs.statSync(path.join(assetsDir, ent.name)).size;
    }
    const docTexts = [];
    for (const name of fs.readdirSync(root)) {
      if (/^README.*\.md$/.test(name)) docTexts.push(fs.readFileSync(path.join(root, name), "utf8"));
    }
    const docsDir = path.join(root, "docs");
    if (fs.existsSync(docsDir)) {
      for (const name of fs.readdirSync(docsDir)) {
        if (name.endsWith(".md")) docTexts.push(fs.readFileSync(path.join(docsDir, name), "utf8"));
      }
    }
    errors.push(...checkAssetsHygiene(assetSizes, docTexts));
  }

  const localDocs = {};
  for (const rel of Object.keys(DOC_SIZE_CAPS)) {
    const abs = path.join(root, ...rel.split("/"));
    if (fs.existsSync(abs)) localDocs[rel] = fs.readFileSync(abs, "utf8");
  }
  errors.push(...checkDocBloat(localDocs));

  const specPath = path.join(root, "specs/SPEC.md");
  let specChecked = false;
  if (fs.existsSync(specPath)) {
    specChecked = true;
    const specText = localDocs["specs/SPEC.md"];
    errors.push(...checkSpecSync(specText, Object.keys(filesByRel), {
      pluginApiVersion: apiMod.PLUGIN_API_VERSION,
      settingsSchemaVersion: storeMod.SETTINGS_SCHEMA_VERSION,
      gameLogVersion: constMod.GAME_LOG_V,
    }));
  }

  return {
    ok: errors.length === 0,
    fileCount: absFiles.length,
    specChecked,
    errors,
  };
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  runArchLint()
    .then((res) => {
      if (!res.ok) {
        console.error(`✗ arch lint failed (${res.errors.length} issue(s)):\n- ${res.errors.join("\n- ")}`);
        process.exit(1);
      }
      console.log(`PASS lint-arch: ${res.fileCount} src/ files · 0 cycles · strict layer/Windows/protocol/i18n/design contracts${res.specChecked ? " · specs/SPEC.md bidirectional sync" : ""}`);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
