import esbuild from "esbuild";
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";

const args = process.argv.slice(2);
const targetArg = args.find((a) => a.startsWith("--target="))?.split("=")[1] || "public";
if (!["public", "local", "core"].includes(targetArg)) {
  console.error(`Unknown --target=${targetArg}. Expected "public", "local", or "core".`);
  process.exit(1);
}

const watch = args.includes("--watch");
const syncVault = args.includes("--sync-vault");
const reloadVault = args.includes("--reload");
const outDirArg = args.find((a) => a.startsWith("--outdir="))?.split("=")[1];

function loadLocalSyncConfig() {
  try {
    if (!fs.existsSync(".local-sync.json")) return {};
    return JSON.parse(fs.readFileSync(".local-sync.json", "utf8")) || {};
  } catch {
    return {};
  }
}

const localSync = loadLocalSyncConfig();
const VAULT_PLUGIN_DIR = String(process.env.NAUTILUS_VAULT_PLUGIN_DIR || localSync.vaultPluginDir || "").trim();
const VAULT_NAME = String(process.env.NAUTILUS_VAULT_NAME || localSync.vaultName || "").trim();

const manifest = JSON.parse(fs.readFileSync("manifest.json", "utf8"));
const isCoreTarget = targetArg === "core";
const outDir = outDirArg || (isCoreTarget ? path.join(".build", "core") : (targetArg === "local" ? path.join(".build", "local") : "."));
fs.mkdirSync(outDir, { recursive: true });

const outfile = path.join(outDir, isCoreTarget ? "nautilus-core.js" : "main.js");
const outCss = path.join(outDir, "styles.css");
const entryPoint = isCoreTarget ? "src/entry-core.js" : (targetArg === "local" ? "src/entry-local.js" : "src/entry-public.js");
const cssEntry = fs.existsSync("src/styles/index.css") ? "src/styles/index.css" : (fs.existsSync("src/styles.css") ? "src/styles.css" : "styles.css");

if (targetArg === "local" && !fs.existsSync(entryPoint)) {
  console.error("src/entry-local.js not found (local-only extensions are excluded from public repo)");
  process.exit(1);
}

const banner = `/* Nautilus Spiral ${manifest.version} (${targetArg}) — built from src/ by \`npm run build\` */`;
const cssBanner = `/* Nautilus Spiral ${manifest.version} — built from src/styles/ by \`npm run build\` — do not edit styles.css directly. */`;

async function buildCssBundle() {
  if (path.resolve(cssEntry) === path.resolve(outCss)) {
    return { cssText: fs.readFileSync(cssEntry, "utf8"), watchFiles: [path.resolve(cssEntry)] };
  }
  const built = await esbuild.build({
    entryPoints: [cssEntry],
    bundle: true,
    write: false,
    metafile: true,
    charset: "utf8",
    minify: false,
    legalComments: "inline",
    banner: { css: cssBanner },
    logLevel: "info",
  });
  const cssText = built.outputFiles[0].text;
  const watchFiles = Object.keys(built.metafile?.inputs || {}).map((p) => path.resolve(p));
  fs.writeFileSync(outCss, cssText, "utf8");
  return { cssText, watchFiles };
}

function bundlePluginStyles(build) {
  build.onResolve({ filter: /^nautilus-styles\.css$/ }, () => ({
    path: "nautilus-styles.css",
    namespace: "naut-css",
  }));
  build.onLoad({ filter: /.*/, namespace: "naut-css" }, async () => {
    const { cssText, watchFiles } = await buildCssBundle();
    return {
      contents: `export default ${JSON.stringify(cssText)};`,
      loader: "js",
      watchFiles,
    };
  });
}

const jsOptions = isCoreTarget
  ? {
      entryPoints: [entryPoint],
      bundle: true,
      outfile,
      format: "iife",
      globalName: "NautilusCore",
      platform: "neutral",
      target: "es2020",
      charset: "utf8",
      minify: true,
      legalComments: "none",
      sourcemap: false,
      external: [],
      banner: { js: banner },
      define: {
        __NAUTILUS_BUILD_TARGET__: JSON.stringify("core"),
        __NAUTILUS_VERSION__: JSON.stringify(manifest.version),
      },
      logLevel: "info",
    }
  : {
      entryPoints: [entryPoint],
      bundle: true,
      outfile,
      format: "cjs",
      platform: "node",
      target: "es2020",
      charset: "utf8",
      minifyWhitespace: true,
      minifySyntax: true,
      minifyIdentifiers: false,
      legalComments: "none",
      sourcemap: false,
      plugins: [{ name: "bundle-plugin-styles", setup: bundlePluginStyles }],
      loader: { ".png": "dataurl" },
      external: [
        "obsidian",
        "electron",
        "@codemirror/view",
        "@codemirror/state",
        "@codemirror/language",
        "@lezer/common",
        "fs",
        "path",
        "os",
        "child_process",
        "crypto",
        "http",
        "https",
        "zlib",
        "node:*",
      ],
      banner: { js: banner },
      footer: {
        js: "\nif (module.exports && module.exports.default) { const __core = module.exports.core || module.exports.default.core; module.exports = module.exports.default; if (__core) module.exports.core = __core; }",
      },
      define: {
        __NAUTILUS_BUILD_TARGET__: JSON.stringify(targetArg),
        __NAUTILUS_VERSION__: JSON.stringify(manifest.version),
      },
      logLevel: "info",
    };

function copyArtifacts() {
  if (isCoreTarget) return;
  if (syncVault) {
    if (!VAULT_PLUGIN_DIR) {
      console.error("Vault sync target not configured. Set NAUTILUS_VAULT_PLUGIN_DIR or create .local-sync.json.");
      process.exit(1);
    }
    fs.mkdirSync(VAULT_PLUGIN_DIR, { recursive: true });
    fs.copyFileSync(outfile, path.join(VAULT_PLUGIN_DIR, "main.js"));
    fs.copyFileSync(outCss, path.join(VAULT_PLUGIN_DIR, "styles.css"));
    fs.copyFileSync("manifest.json", path.join(VAULT_PLUGIN_DIR, "manifest.json"));
    console.log(`synced (${targetArg}) -> ${VAULT_PLUGIN_DIR}`);
  }
  if (reloadVault) {
    if (!VAULT_NAME) {
      console.warn("Skipped Obsidian reload: set NAUTILUS_VAULT_NAME or .local-sync.json vaultName.");
    } else {
      try {
        const out = execFileSync("obsidian", [`vault=${VAULT_NAME}`, "plugin:reload", "id=nautilus-spiral"], {
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        });
        if (out.trim()) console.log(out.trim());
        console.log(`reloaded nautilus-spiral in vault ${VAULT_NAME}`);
      } catch (e) {
        console.warn(`obsidian reload failed: ${e.message}`);
      }
    }
  }
}

if (watch) {
  const ctx = await esbuild.context(jsOptions);
  await ctx.watch();
  copyArtifacts();
  console.log(`watching (${targetArg}) -> ${outfile}`);
} else {
  await esbuild.build(jsOptions);
  copyArtifacts();
  console.log(`built ${manifest.name} v${manifest.version} (${targetArg}) -> ${outfile}`);
}
