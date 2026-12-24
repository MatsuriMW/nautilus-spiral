import js from "@eslint/js";

const CORE_RESTRICTED_GLOBALS = [
  { name: "window", message: "src/core must remain host-agnostic (no browser DOM globals)." },
  { name: "document", message: "src/core must remain host-agnostic (no browser DOM globals)." },
  { name: "navigator", message: "src/core must remain host-agnostic." },
  { name: "localStorage", message: "src/core must remain host-agnostic." },
  { name: "sessionStorage", message: "src/core must remain host-agnostic." },
  { name: "require", message: "src/core must have zero CommonJS/Node imports." },
  { name: "process", message: "src/core must have zero Node globals." },
  { name: "Buffer", message: "src/core must have zero Node globals." },
  { name: "global", message: "src/core must have zero Node globals." },
  { name: "globalThis", message: "Avoid host ambient state inside src/core." },
  { name: "HTMLElement", message: "src/core must not depend on DOM classes." },
  { name: "SVGElement", message: "src/core must not depend on DOM classes." },
  { name: "Audio", message: "Audio playback belongs in host/UI layers, not src/core." },
  { name: "AudioContext", message: "Audio synthesis belongs in host/UI layers, not src/core." },
  { name: "fetch", message: "Network calls belong in host layers, not src/core." },
  { name: "Notice", message: "Obsidian Notice belongs in host/UI layers, not src/core." },
];

const LOCAL_IMPORT_PATTERN = {
  group: ["**/local/**", "**/local"],
  message: "Public modules cannot import src/local/. Register hooks from src/entry-local.js instead.",
};

const CORE_RESTRICTED_IMPORTS = {
  paths: [
    { name: "obsidian", message: "src/core cannot import obsidian." },
    { name: "electron", message: "src/core cannot import electron." },
    { name: "fs", message: "src/core cannot import Node built-ins." },
    { name: "fs/promises", message: "src/core cannot import Node built-ins." },
    { name: "path", message: "src/core cannot import Node built-ins." },
    { name: "os", message: "src/core cannot import Node built-ins." },
    { name: "child_process", message: "src/core cannot import Node built-ins." },
    { name: "crypto", message: "src/core cannot import Node built-ins." },
    { name: "http", message: "src/core cannot import Node built-ins." },
    { name: "https", message: "src/core cannot import Node built-ins." },
    { name: "zlib", message: "src/core cannot import Node built-ins." },
  ],
  patterns: [
    { group: ["node:*"], message: "src/core cannot import Node built-ins." },
    { group: ["@codemirror/*"], message: "src/core cannot import CodeMirror." },
    { group: ["**/host/**", "**/ui/**", "**/editor/**", "**/plugin/**", "**/local/**", "**/storage/**"], message: "src/core can only depend on src/core, src/protocol, and src/i18n." },
    LOCAL_IMPORT_PATTERN,
  ],
};

const NON_HOST_NODE_RESTRICTIONS = [
  "fs",
  "fs/promises",
  "path",
  "os",
  "child_process",
  "crypto",
  "http",
  "https",
  "zlib",
  "electron",
];

const NON_HOST_NODE_PATHS = NON_HOST_NODE_RESTRICTIONS.map((name) => ({
  name,
  message: "Use src/host HostAdapter instead of importing Node/Electron modules outside src/host.",
}));

const FORMAT_SYNTAX_RULE = {
  selector: "UnaryExpression[operator='typeof'] MemberExpression[property.name='format']",
  message: "Never probe .format via typeof (Date.prototype.format may be polluted); route through fmtDate() in src/core/time.js.",
};

const AUTO_HAS_SYNTAX_RULE = {
  selector: "CallExpression[callee.object.name='auto'][callee.property.name='has']",
  message: "Use isAutoKey(k, auto) or isAutoTask(tk, auto) instead of bare auto.has(...).",
};

const INSTANCEOF_OB_SYNTAX_RULE = {
  selector: "BinaryExpression[operator='instanceof'][right.object.name='OB']",
  message: "Use isVaultFile()/isMarkdownView() in src/host/obsidian-guards.js instead of instanceof OB.*.",
};

const SPLIT_LINES_SYNTAX_RULE = {
  selector: "CallExpression[callee.property.name='split'][arguments.0.type='Literal'][arguments.0.value='\\n']",
  message: "Use splitLines() from src/core/tokens.js for Windows CRLF safety instead of bare .split('\\n').",
};

const OBSIDIAN_PATH_SYNTAX_RULE = {
  selector: "Literal[value=/(^|[\\\\/])\\.obsidian([\\\\/]|$)/]",
  message: "Never hardcode '.obsidian' paths (breaks Outline Journal); use this.manifest.dir or app.vault.configDir.",
};

const OB_PLATFORM_SYNTAX_RULE = {
  selector: "MemberExpression[object.name='OB'][property.name='Platform']",
  message: "Use plugin.host.capabilities instead of bare OB.Platform outside src/host/.",
};

const RESIZE_OBSERVER_SYNTAX_RULE = {
  selector: "NewExpression[callee.name='ResizeObserver'], NewExpression[callee.property.name='ResizeObserver']",
  message: "Use observeStableWidth() from src/ui/dom-helpers.js instead of bare new ResizeObserver(...) to prevent scrollbar jitter loops.",
};

const HOST_DOM_SYNTAX_RULES = [
  {
    selector: "MemberExpression[object.name='navigator'][property.name='clipboard']",
    message: "Use plugin.host.writeClipboard() instead of bare navigator.clipboard outside src/host/.",
  },
  {
    selector: "CallExpression[callee.object.name='window'][callee.property.name='open']",
    message: "Use plugin.host.openExternalUrl() instead of bare window.open() outside src/host/.",
  },
  {
    selector: "AssignmentExpression[left.type='MemberExpression'][left.property.name=/^(innerHTML|outerHTML)$/]",
    message: "Avoid raw innerHTML/outerHTML assignment; use Obsidian DOM helpers (createEl/createDiv/setText).",
  },
  {
    selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
    message: "Avoid raw insertAdjacentHTML(); use Obsidian DOM helpers instead.",
  },
];

function reviewSyntaxRules({ allowFormat = false, allowAutoHas = false, allowInstanceofOb = false, allowHostDom = false, allowSplitLines = false, allowResizeObserver = false, requirePluginRegisterInterval = false } = {}) {
  const rules = [OBSIDIAN_PATH_SYNTAX_RULE];
  if (!allowFormat) rules.push(FORMAT_SYNTAX_RULE);
  if (!allowAutoHas) rules.push(AUTO_HAS_SYNTAX_RULE);
  if (!allowInstanceofOb) rules.push(INSTANCEOF_OB_SYNTAX_RULE);
  if (!allowSplitLines) rules.push(SPLIT_LINES_SYNTAX_RULE);
  if (!allowResizeObserver) rules.push(RESIZE_OBSERVER_SYNTAX_RULE);
  if (!allowHostDom) {
    rules.push(OB_PLATFORM_SYNTAX_RULE, ...HOST_DOM_SYNTAX_RULES);
  }
  if (requirePluginRegisterInterval) {
    rules.push(
      {
        selector: ":not(CallExpression[callee.property.name='registerInterval']) > CallExpression[callee.property.name='setInterval']",
        message: "Wrap plugin setInterval() inside this.registerInterval(...) so unload cleans up timers.",
      },
      {
        selector: ":not(CallExpression[callee.property.name='registerInterval']) > CallExpression[callee.name='setInterval']",
        message: "Wrap plugin setInterval() inside this.registerInterval(...) so unload cleans up timers.",
      },
    );
  }
  return rules;
}

const BROWSER_UI_GLOBALS = {
  window: "readonly",
  document: "readonly",
  navigator: "readonly",
  localStorage: "readonly",
  HTMLElement: "readonly",
  SVGElement: "readonly",
  Element: "readonly",
  Node: "readonly",
  NodeFilter: "readonly",
  DOMPoint: "readonly",
  Notification: "readonly",
  performance: "readonly",
  MouseEvent: "readonly",
  KeyboardEvent: "readonly",
  Event: "readonly",
  CustomEvent: "readonly",
  ResizeObserver: "readonly",
  MutationObserver: "readonly",
  AbortController: "readonly",
  requestAnimationFrame: "readonly",
  cancelAnimationFrame: "readonly",
  getComputedStyle: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  setInterval: "readonly",
  clearInterval: "readonly",
  Audio: "readonly",
  AudioContext: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  Blob: "readonly",
  Image: "readonly",
  XMLSerializer: "readonly",
  DOMParser: "readonly",
  console: "readonly",
  fetch: "readonly",
  Intl: "readonly",
  crypto: "readonly",
  TextEncoder: "readonly",
  TextDecoder: "readonly",
  createEl: "readonly",
  createDiv: "readonly",
  createSpan: "readonly",
  activeDocument: "readonly",
  activeWindow: "readonly",
};

const NODE_GLOBALS = {
  require: "readonly",
  process: "readonly",
  Buffer: "readonly",
  console: "readonly",
  setTimeout: "readonly",
  clearTimeout: "readonly",
  setInterval: "readonly",
  clearInterval: "readonly",
  URL: "readonly",
  fetch: "readonly",
  AbortSignal: "readonly",
  TextEncoder: "readonly",
  TextDecoder: "readonly",
};

export default [
  {
    ignores: [
      "node_modules/**",
      ".build/**",
      "main.js",
      "styles.css",
      "widgets/**",
      "assets/**",
      "test/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {},
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", {
        argsIgnorePattern: "^_",
        varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_",
      }],
      "no-var": "error",
      "prefer-const": ["error", { destructuring: "all" }],
      "eqeqeq": ["error", "always", { null: "ignore" }],
      "no-console": ["error", { allow: ["warn", "error", "debug"] }],
      "no-empty": "error",
      "no-irregular-whitespace": "error",
    },
  },
  // 1. Core & i18n & protocol: strict zero-host isolation + local barrier + AST guards
  {
    files: ["src/core/**/*.js", "src/i18n/**/*.js", "src/protocol/**/*.js"],
    ignores: ["src/core/time.js", "src/core/schedule.js", "src/core/tokens.js"],
    languageOptions: {
      globals: {
        Intl: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": ["error", ...CORE_RESTRICTED_GLOBALS],
      "no-restricted-imports": ["error", CORE_RESTRICTED_IMPORTS],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules()],
    },
  },
  {
    files: ["src/core/time.js"],
    languageOptions: {
      globals: {
        Intl: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": ["error", ...CORE_RESTRICTED_GLOBALS],
      "no-restricted-imports": ["error", CORE_RESTRICTED_IMPORTS],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowFormat: true })],
    },
  },
  {
    files: ["src/core/schedule.js"],
    languageOptions: {
      globals: {
        Intl: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": ["error", ...CORE_RESTRICTED_GLOBALS],
      "no-restricted-imports": ["error", CORE_RESTRICTED_IMPORTS],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowAutoHas: true })],
    },
  },
  {
    files: ["src/core/tokens.js"],
    languageOptions: {
      globals: {
        Intl: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": ["error", ...CORE_RESTRICTED_GLOBALS],
      "no-restricted-imports": ["error", CORE_RESTRICTED_IMPORTS],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowSplitLines: true })],
    },
  },
  // 1b. Core standalone entrypoint: strict zero-host + physical exclusion of license/update/welcome/local/host
  {
    files: ["src/entry-core.js"],
    languageOptions: {
      globals: {
        Intl: "readonly",
        TextEncoder: "readonly",
        TextDecoder: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-restricted-globals": ["error", ...CORE_RESTRICTED_GLOBALS],
      "no-restricted-imports": ["error", {
        paths: CORE_RESTRICTED_IMPORTS.paths,
        patterns: [
          ...CORE_RESTRICTED_IMPORTS.patterns,
          { group: ["**/license.js", "**/update-check.js", "**/welcome-guide.js"], message: "src/entry-core.js must physically exclude license.js, update-check.js, and welcome-guide.js." },
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules()],
    },
  },
  // 2a. Non-host non-plugin public modules: NO Node require/imports, NO local/ imports, full review AST guards
  {
    files: [
      "src/ui/**/*.js",
      "src/editor/**/*.js",
      "src/storage/**/*.js",
      "src/entry-public.js",
    ],
    ignores: [
      "src/ui/dom-helpers.js",
      "src/ui/canvas-25d-primitives.js",
      "src/ui/theme-tokens.js",
      "src/ui/export/primitives.js",
      "src/ui/focus/morph-25d.js",
    ],
    languageOptions: {
      globals: BROWSER_UI_GLOBALS,
    },
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "require", message: "Route Node/host capabilities through src/host instead of bare require()." },
        { name: "process", message: "Route OS/process detection through src/host instead of bare process." },
        { name: "Buffer", message: "Route Node binary helpers through src/host instead of bare Buffer." },
      ],
      "no-restricted-imports": ["error", {
        paths: NON_HOST_NODE_PATHS,
        patterns: [
          { group: ["node:*"], message: "Use src/host instead of node:* imports." },
          LOCAL_IMPORT_PATTERN,
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules()],
    },
  },
  // 2a-owner. DOM ResizeObserver shared wrapper (only file allowed to instantiate new ResizeObserver)
  {
    files: ["src/ui/dom-helpers.js"],
    languageOptions: {
      globals: BROWSER_UI_GLOBALS,
    },
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "require", message: "Route Node/host capabilities through src/host instead of bare require()." },
        { name: "process", message: "Route OS/process detection through src/host instead of bare process." },
        { name: "Buffer", message: "Route Node binary helpers through src/host instead of bare Buffer." },
      ],
      "no-restricted-imports": ["error", {
        paths: NON_HOST_NODE_PATHS,
        patterns: [
          { group: ["node:*"], message: "Use src/host instead of node:* imports." },
          LOCAL_IMPORT_PATTERN,
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowResizeObserver: true })],
    },
  },
  // 2a-pure. Zero-Obsidian canvas/export UI primitives (loaded directly by Node ESM tests)
  {
    files: [
      "src/ui/canvas-25d-primitives.js",
      "src/ui/theme-tokens.js",
      "src/ui/export/primitives.js",
      "src/ui/focus/morph-25d.js",
    ],
    languageOptions: {
      globals: BROWSER_UI_GLOBALS,
    },
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "require", message: "Route Node/host capabilities through src/host instead of bare require()." },
        { name: "process", message: "Route OS/process detection through src/host instead of bare process." },
        { name: "Buffer", message: "Route Node binary helpers through src/host instead of bare Buffer." },
      ],
      "no-restricted-imports": ["error", {
        paths: [
          ...NON_HOST_NODE_PATHS,
          { name: "obsidian", message: "Pure canvas/export UI primitives must remain zero-Obsidian so Node ESM tests can load them directly." },
        ],
        patterns: [
          { group: ["node:*"], message: "Use src/host instead of node:* imports." },
          { group: ["**/dom-helpers.js", "**/dom-helpers"], message: "Pure canvas/export UI primitives cannot import dom-helpers.js (pulls in obsidian)." },
          LOCAL_IMPORT_PATTERN,
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules()],
    },
  },
  // 2b. Plugin modules: same restrictions + require this.registerInterval() around setInterval
  {
    files: ["src/plugin/**/*.js"],
    languageOptions: {
      globals: BROWSER_UI_GLOBALS,
    },
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "require", message: "Route Node/host capabilities through src/host instead of bare require()." },
        { name: "process", message: "Route OS/process detection through src/host instead of bare process." },
        { name: "Buffer", message: "Route Node binary helpers through src/host instead of bare Buffer." },
      ],
      "no-restricted-imports": ["error", {
        paths: NON_HOST_NODE_PATHS,
        patterns: [
          { group: ["node:*"], message: "Use src/host instead of node:* imports." },
          LOCAL_IMPORT_PATTERN,
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ requirePluginRegisterInterval: true })],
    },
  },
  // 3. Local extension modules: allowed to import src/local/, still barred from bare Node require & unsafe syntax
  {
    files: [
      "src/local/**/*.js",
      "src/entry-local.js",
    ],
    languageOptions: {
      globals: BROWSER_UI_GLOBALS,
    },
    rules: {
      "no-restricted-globals": [
        "error",
        { name: "require", message: "Route Node/host capabilities through src/host instead of bare require()." },
        { name: "process", message: "Route OS/process detection through src/host instead of bare process." },
        { name: "Buffer", message: "Route Node binary helpers through src/host instead of bare Buffer." },
      ],
      "no-restricted-imports": ["error", {
        paths: NON_HOST_NODE_PATHS,
        patterns: [
          { group: ["node:*"], message: "Use src/host instead of node:* imports." },
        ],
      }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules()],
    },
  },
  // 4. Host layer: allowed Node / Electron / browser bridge access, barred from local/, retains non-host syntax guards
  {
    files: ["src/host/**/*.js"],
    ignores: ["src/host/obsidian-guards.js"],
    languageOptions: {
      globals: {
        ...BROWSER_UI_GLOBALS,
        ...NODE_GLOBALS,
      },
    },
    rules: {
      "no-restricted-imports": ["error", { patterns: [LOCAL_IMPORT_PATTERN] }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowHostDom: true })],
    },
  },
  {
    files: ["src/host/obsidian-guards.js"],
    languageOptions: {
      globals: {
        ...BROWSER_UI_GLOBALS,
        ...NODE_GLOBALS,
      },
    },
    rules: {
      "no-restricted-imports": ["error", { patterns: [LOCAL_IMPORT_PATTERN] }],
      "no-restricted-syntax": ["error", ...reviewSyntaxRules({ allowInstanceofOb: true, allowHostDom: true })],
    },
  },
  // 5. Build and utility scripts
  {
    files: ["esbuild.config.mjs", "eslint.config.mjs", "scripts/**/*.mjs"],
    languageOptions: {
      globals: NODE_GLOBALS,
    },
  },
  // 6. Serverless Pro activation & webhook handlers
  {
    files: ["services/**/*.mjs"],
    languageOptions: {
      globals: {
        ...NODE_GLOBALS,
        Response: "readonly",
      },
    },
  },
];
