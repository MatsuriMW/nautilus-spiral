import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync, webcrypto } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRO_ACTIVATION_URL,
  PRO_BUILD_DATE,
  PRO_KEY_PREFIX,
  PRO_PRODUCT_ID,
  PRO_PUBLIC_KEY_JWK,
  base64UrlEncode,
  verifyLicenseKey,
} from "../src/core/license.js";

const KEYCHAIN_SERVICE = "nautilus-spiral-license-ed25519";
const KEYCHAIN_ONLINE_ADMIN_SERVICE = "nautilus-spiral-online-admin";
const KEYCHAIN_ACCOUNT = "MatsuriMW";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readOnlineAdminToken() {
  if (process.env.NAUTILUS_LICENSE_ADMIN_TOKEN) {
    return process.env.NAUTILUS_LICENSE_ADMIN_TOKEN;
  }
  if (process.platform !== "darwin") return "";
  try {
    return execFileSync(
      "security",
      ["find-generic-password", "-s", KEYCHAIN_ONLINE_ADMIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true },
    ).trim();
  } catch {
    return "";
  }
}

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) flags[k] = true;
      else { flags[k] = next; i++; }
    } else {
      positional.push(a);
    }
  }
  return { cmd: positional[0] || "help", arg1: positional[1] || "", flags };
}

function addDaysUtcYmd(days) {
  const dt = new Date(Date.now() + Number(days) * 86400000);
  return dt.toISOString().slice(0, 10);
}

function readPrivateJwk(keyFile) {
  if (keyFile) {
    return JSON.parse(fs.readFileSync(keyFile, "utf8"));
  }
  try {
    const raw = execFileSync(
      "security",
      ["find-generic-password", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true },
    ).trim();
    return JSON.parse(raw);
  } catch (e) {
    throw new Error(
      `Could not read Ed25519 private key from macOS Keychain (${KEYCHAIN_SERVICE}/${KEYCHAIN_ACCOUNT}). Run "node scripts/issue-license.mjs init" first or pass --key-file. (${e.message})`,
    );
  }
}

function resolveLedgerPath(flags) {
  const raw = typeof flags.ledger === "string" ? flags.ledger : (process.env.NAUTILUS_LICENSE_LEDGER || "");
  if (!raw) return "";
  return path.isAbsolute(raw) ? raw : path.resolve(ROOT, raw);
}

function appendLedgerRecords(ledgerPath, entries) {
  if (!ledgerPath || !entries.length) return;
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
  const lines = entries.map((e) => JSON.stringify(e)).join("\n") + "\n";
  fs.appendFileSync(ledgerPath, lines, { encoding: "utf8", mode: 0o600 });
  try { fs.chmodSync(ledgerPath, 0o600); } catch { /* Windows no-op */ }
}

function searchLedgerRecords(ledgerPath, query) {
  if (!fs.existsSync(ledgerPath)) return [];
  const q = String(query || "").trim().toLowerCase();
  const raw = fs.readFileSync(ledgerPath, "utf8");
  const matches = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let rec;
    try { rec = JSON.parse(trimmed); } catch { continue; }
    if (!q) { matches.push(rec); continue; }
    const hay = [rec.id, rec.order, rec.buyer, rec.channel, rec.tier, rec.status, rec.revokeReason, rec.note, rec.key, rec.issued, rec.updatesUntil]
      .filter(Boolean)
      .join("\n")
      .toLowerCase();
    if (hay.includes(q)) matches.push(rec);
  }
  return matches;
}

function markLedgerRevoked(ledgerPath, { order = "", code = "", reason = "refund", revokedAt = new Date().toISOString() } = {}) {
  if (!ledgerPath) return { updated: 0, alreadyRevoked: 0, appended: false };
  const existingLines = fs.existsSync(ledgerPath)
    ? fs.readFileSync(ledgerPath, "utf8").split(/\r?\n/).filter((l) => l.trim().length > 0)
    : [];
  let updated = 0;
  let alreadyRevoked = 0;
  const outLines = [];
  for (const line of existingLines) {
    const trimmed = line.trim();
    let rec;
    try {
      rec = JSON.parse(trimmed);
    } catch {
      outLines.push(trimmed);
      continue;
    }
    const matched = Boolean(
      (order && (rec.order === order || rec.id === order)) ||
      (code && rec.key === code),
    );
    if (matched) {
      if (rec.status === "revoked") {
        alreadyRevoked++;
      } else {
        rec.status = "revoked";
        rec.revokedAt = rec.revokedAt || revokedAt;
        if (reason && !rec.revokeReason) rec.revokeReason = reason;
        updated++;
      }
    }
    outLines.push(JSON.stringify(rec));
  }
  let appended = false;
  if (updated === 0 && alreadyRevoked === 0) {
    outLines.push(JSON.stringify({
      type: "revocation",
      status: "revoked",
      revokedAt,
      ...(order ? { id: order, order } : {}),
      ...(code ? { key: code } : {}),
      ...(reason ? { revokeReason: reason } : {}),
    }));
    appended = true;
  }
  fs.mkdirSync(path.dirname(ledgerPath), { recursive: true });
  const tmpPath = `${ledgerPath}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
  try {
    fs.writeFileSync(tmpPath, outLines.join("\n") + "\n", { encoding: "utf8", mode: 0o600 });
    try { fs.chmodSync(tmpPath, 0o600); } catch { /* Windows no-op */ }
    fs.renameSync(tmpPath, ledgerPath);
    try { fs.chmodSync(ledgerPath, 0o600); } catch { /* Windows no-op */ }
  } catch (err) {
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch { /* Best-effort cleanup */ }
    throw err;
  }
  return { updated, alreadyRevoked, appended };
}

function formatDeliveryReply(lang, { key, updatesUntil }) {
  if (lang === "en") {
    return [
      "Thank you for supporting Nautilus Spiral Pro!",
      "",
      "Your License Key:",
      key,
      "",
      "How to activate (100% offline):",
      "1. Open Obsidian -> Settings -> Nautilus Spiral -> About -> License Key / Pro (or click the top-right Pro pill inside Spiral Review).",
      "2. Paste your License Key above and click Activate License Key.",
      "",
      "What's included:",
      `- Perpetual access to builds released on or before ${updatesUntil} (6 months of free version updates; owned versions stay usable forever with no subscription).`,
      "- Reusable across all of your personal devices and Obsidian vaults.",
      "- Unlocks the upcoming standalone iOS edition when released (keep this key safe).",
      "- 7-day unconditional refund: reply to klauschen2799@gmail.com if it isn't a fit.",
    ].join("\n");
  }
  return [
    "感谢支持 Nautilus Spiral Pro！",
    "",
    "你的专属激活码（License Key）：",
    key,
    "",
    "激活方式（纯本地离线验证，不上传任何日记数据）：",
    "1. 在 Obsidian 中打开「设置 → Nautilus Spiral → 关于 → License Key / Pro」（或在螺旋复盘面板右上角点击灰色 Pro 胶囊）。",
    "2. 粘贴上面的激活码并点击「激活 License Key」即可生效。",
    "",
    "权益说明：",
    `- 含至 ${updatesUntil} 的全部版本免费更新（半年更新期内版本均可升级；到期后已获取版本永久可用，无任何订阅续费）。`,
    "- 同一份激活码本人多台设备、多个库通用，请妥善保存（换机重装直接重新粘贴即可）。",
    "- 后续独立 iOS 版上线后凭同一购买信息 / 激活码直接解锁。",
    "- 支持 7 天内不满意无条件全额退款（随时邮件联系 klauschen2799@gmail.com）。",
  ].join("\n");
}

function encryptPrivateKeyEnvelope(privJwk, passphrase) {
  if (!passphrase || String(passphrase).length < 8) {
    throw new Error("Passphrase required (--passphrase or NAUTILUS_KEY_PASSPHRASE, min 8 characters).");
  }
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const derived = scryptSync(String(passphrase), salt, 32, { N: 16384, r: 8, p: 1 });
  const cipher = createCipheriv("aes-256-gcm", derived, iv);
  const plaintext = Buffer.from(JSON.stringify(privJwk), "utf8");
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    alg: "scrypt-aes-256-gcm",
    pubX: privJwk.x || PRO_PUBLIC_KEY_JWK.x,
    salt: salt.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

function decryptPrivateKeyEnvelope(envelope, passphrase) {
  if (!passphrase) {
    throw new Error("Passphrase required (--passphrase or NAUTILUS_KEY_PASSPHRASE).");
  }
  if (!envelope || envelope.v !== 1 || envelope.alg !== "scrypt-aes-256-gcm") {
    throw new Error("Unsupported encrypted key envelope format.");
  }
  const salt = Buffer.from(envelope.salt, "base64");
  const iv = Buffer.from(envelope.iv, "base64");
  const tag = Buffer.from(envelope.tag, "base64");
  const ciphertext = Buffer.from(envelope.ciphertext, "base64");
  const derived = scryptSync(String(passphrase), salt, 32, { N: 16384, r: 8, p: 1 });
  const decipher = createDecipheriv("aes-256-gcm", derived, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const jwk = JSON.parse(plain);
  if (!jwk || jwk.crv !== "Ed25519" || !jwk.d || jwk.x !== PRO_PUBLIC_KEY_JWK.x) {
    throw new Error("Decrypted JWK does not match embedded PRO_PUBLIC_KEY_JWK.");
  }
  return jwk;
}

async function signLicense({ privJwk, tier = "early", days = 183, until = "", note = "" }) {
  const issued = new Date().toISOString().slice(0, 10);
  const updatesUntil = until || addDaysUtcYmd(days);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updatesUntil)) {
    throw new Error(`Invalid --until date "${updatesUntil}" (expected YYYY-MM-DD)`);
  }
  const payload = {
    p: PRO_PRODUCT_ID,
    v: 1,
    tier,
    issued,
    updatesUntil,
    id: randomBytes(4).toString("hex"),
    ...(note ? { note } : {}),
  };
  const payloadB64 = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const signingInput = `${PRO_KEY_PREFIX}${payloadB64}`;
  const privKey = await webcrypto.subtle.importKey("jwk", privJwk, { name: "Ed25519" }, false, ["sign"]);
  const sig = new Uint8Array(await webcrypto.subtle.sign("Ed25519", privKey, new TextEncoder().encode(signingInput)));
  const key = `${signingInput}.${base64UrlEncode(sig)}`;

  const check = await verifyLicenseKey(key, { subtle: webcrypto.subtle, buildDate: issued });
  if (!check.valid) {
    throw new Error(`Self-verification failed (${check.reason}); check PRO_PUBLIC_KEY_JWK matches Keychain key!`);
  }
  return { key, payload };
}

async function main() {
  const { cmd, arg1, flags } = parseArgs(process.argv.slice(2));
  if (cmd === "issue-online") {
    const token = readOnlineAdminToken();
    if (!token || typeof flags.order !== "string" || typeof flags.buyer !== "string") {
      throw new Error("Usage: with NAUTILUS_LICENSE_ADMIN_TOKEN set (or stored in macOS Keychain), run issue-online --order <payment-id> --buyer <purchase-email> [--until YYYY-MM-DD]");
    }
    const response = await fetch(PRO_ACTIVATION_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "issue",
        order: flags.order,
        email: flags.buyer,
        updatesUntil: typeof flags.until === "string" ? flags.until : undefined,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("Online allocation failed (HTTP " + response.status + ")");
    const { code, updatesUntil } = await response.json();
    if (!/^NSR-[A-Za-z0-9_-]{43}$/.test(code)) throw new Error("Online activation service returned an invalid code");
    console.log(code);
    console.error("Updates through " + updatesUntil);
    return;
  }
  if (cmd === "revoke-online") {
    const token = readOnlineAdminToken();
    const order = typeof flags.order === "string" ? flags.order.trim() : "";
    const code = typeof flags.code === "string" ? flags.code.trim() : "";
    const reason = typeof flags.reason === "string" ? flags.reason.trim() : "";
    if (!token || (!order && !code)) {
      throw new Error("Usage: with NAUTILUS_LICENSE_ADMIN_TOKEN set (or stored in macOS Keychain), run revoke-online (--order <payment-id> | --code <NSR-...>) [--reason <text>] [--ledger <f.jsonl>]");
    }
    const response = await fetch(PRO_ACTIVATION_URL, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "revoke",
        ...(order ? { order } : {}),
        ...(code ? { code } : {}),
        ...(reason ? { reason } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      let errCode = "";
      try { errCode = String((await response.json())?.error || ""); } catch { /* Non-JSON error */ }
      throw new Error(`Online revocation failed (HTTP ${response.status}${errCode ? ": " + errCode : ""})`);
    }
    const result = await response.json();
    const ledgerPath = resolveLedgerPath(flags);
    let ledgerSummary = "";
    if (ledgerPath) {
      const ledgerRes = markLedgerRevoked(ledgerPath, {
        order,
        code,
        reason: reason || "refund",
        revokedAt: result.revokedAt || new Date().toISOString(),
      });
      ledgerSummary = ` -> ${ledgerPath} (updated=${ledgerRes.updated}, alreadyRevoked=${ledgerRes.alreadyRevoked}, appended=${ledgerRes.appended})`;
    }
    console.log(JSON.stringify(result));
    console.error(`Revoked (${result.alreadyRevoked ? "already revoked" : `clearedDevices=${result.clearedDevices ?? 0}`}, revokedAt=${result.revokedAt || "-"})${ledgerSummary}`);
    return;
  }
  if (cmd === "init") {
    let exists = false;
    try {
      readPrivateJwk(flags["key-file"]);
      exists = true;
    } catch {
      exists = false;
    }
    if (exists && !flags.force) {
      throw new Error(`Keychain entry "${KEYCHAIN_SERVICE}" already exists. Pass --force to overwrite (breaks previously issued keys).`);
    }
    const kp = await webcrypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
    const priv = await webcrypto.subtle.exportKey("jwk", kp.privateKey);
    execFileSync(
      "security",
      ["add-generic-password", "-U", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w", JSON.stringify(priv)],
      { stdio: "ignore", windowsHide: true },
    );
    console.log("Stored Ed25519 private key in macOS Keychain:", KEYCHAIN_SERVICE);
    console.log("Public key x (put into src/core/license.js PRO_PUBLIC_KEY_JWK.x):", priv.x);
    return;
  }

  if (cmd === "issue") {
    const privJwk = readPrivateJwk(flags["key-file"]);
    const buyer = typeof flags.buyer === "string" ? flags.buyer.trim() : "";
    const channel = typeof flags.channel === "string" ? flags.channel.trim() : "";
    const note = typeof flags.note === "string" ? flags.note : "";
    const { key, payload } = await signLicense({
      privJwk,
      tier: String(flags.tier || "early"),
      days: Number(flags.days || 183),
      until: typeof flags.until === "string" ? flags.until : "",
      note,
    });
    const ledgerPath = resolveLedgerPath(flags);
    if (ledgerPath) {
      appendLedgerRecords(ledgerPath, [{
        issued: payload.issued,
        id: payload.id,
        tier: payload.tier,
        updatesUntil: payload.updatesUntil,
        buyer,
        channel,
        note,
        key,
      }]);
    }
    console.log(key);
    console.error(`Issued ${payload.id} (${payload.tier}, updatesUntil=${payload.updatesUntil})${ledgerPath ? ` -> ${ledgerPath}` : ""}`);
    const replyLang = typeof flags.reply === "string" ? flags.reply.trim().toLowerCase() : "";
    if (replyLang === "zh" || replyLang === "en") {
      console.error("\n--- DELIVERY MESSAGE ---\n" + formatDeliveryReply(replyLang, { key, updatesUntil: payload.updatesUntil }) + "\n--- END ---");
    }
    return;
  }

  if (cmd === "batch") {
    const count = Math.max(1, Math.min(5000, Number(flags.count || 0)));
    if (!Number.isFinite(count) || !flags.count) {
      throw new Error("Usage: node scripts/issue-license.mjs batch --count <N> [--days 210] [--until YYYY-MM-DD] [--tier early] [--out file.txt] [--ledger ledger.jsonl]");
    }
    const privJwk = readPrivateJwk(flags["key-file"]);
    const keys = [];
    const records = [];
    const channel = typeof flags.channel === "string" ? flags.channel.trim() : "batch";
    const note = typeof flags.note === "string" ? flags.note : "";
    for (let i = 0; i < count; i++) {
      const { key, payload } = await signLicense({
        privJwk,
        tier: String(flags.tier || "early"),
        days: Number(flags.days || 210),
        until: typeof flags.until === "string" ? flags.until : "",
        note,
      });
      keys.push(key);
      records.push({
        issued: payload.issued,
        id: payload.id,
        tier: payload.tier,
        updatesUntil: payload.updatesUntil,
        buyer: "",
        channel,
        note,
        key,
      });
    }
    const ledgerPath = resolveLedgerPath(flags);
    if (ledgerPath) appendLedgerRecords(ledgerPath, records);
    const text = keys.join("\n") + "\n";
    if (typeof flags.out === "string" && flags.out) {
      const outPath = path.isAbsolute(flags.out) ? flags.out : path.resolve(ROOT, flags.out);
      fs.writeFileSync(outPath, text, { encoding: "utf8", mode: 0o600 });
      try { fs.chmodSync(outPath, 0o600); } catch { /* Windows no-op */ }
      console.error(`Wrote ${keys.length} license keys to ${outPath}`);
    } else {
      process.stdout.write(text);
    }
    return;
  }

  if (cmd === "lookup") {
    const ledgerPath = resolveLedgerPath(flags);
    if (!ledgerPath) {
      throw new Error("Usage: node scripts/issue-license.mjs lookup <query> --ledger <ledger.jsonl>");
    }
    const matches = searchLedgerRecords(ledgerPath, arg1);
    console.log(JSON.stringify(matches, null, 2));
    return;
  }

  if (cmd === "export-key-encrypted") {
    const outArg = typeof flags.out === "string" ? flags.out : arg1;
    if (!outArg) {
      throw new Error("Usage: node scripts/issue-license.mjs export-key-encrypted --out <backup.enc.json> [--passphrase <secret>]");
    }
    const passphrase = typeof flags.passphrase === "string" ? flags.passphrase : (process.env.NAUTILUS_KEY_PASSPHRASE || "");
    const privJwk = readPrivateJwk(flags["key-file"]);
    const envObj = encryptPrivateKeyEnvelope(privJwk, passphrase);
    const roundTrip = decryptPrivateKeyEnvelope(envObj, passphrase);
    if (roundTrip.x !== privJwk.x) throw new Error("Encrypted backup self-check failed.");
    const outPath = path.isAbsolute(outArg) ? outArg : path.resolve(ROOT, outArg);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, JSON.stringify(envObj, null, 2) + "\n", { encoding: "utf8", mode: 0o600 });
    try { fs.chmodSync(outPath, 0o600); } catch { /* Windows no-op */ }
    console.log(`Encrypted private key backup written to ${outPath} (mode 0600, pubX=${envObj.pubX})`);
    return;
  }

  if (cmd === "import-key-encrypted") {
    const inArg = typeof flags.in === "string" ? flags.in : arg1;
    if (!inArg) {
      throw new Error("Usage: node scripts/issue-license.mjs import-key-encrypted --in <backup.enc.json> [--passphrase <secret>]");
    }
    const passphrase = typeof flags.passphrase === "string" ? flags.passphrase : (process.env.NAUTILUS_KEY_PASSPHRASE || "");
    const inPath = path.isAbsolute(inArg) ? inArg : path.resolve(ROOT, inArg);
    const envObj = JSON.parse(fs.readFileSync(inPath, "utf8"));
    const privJwk = decryptPrivateKeyEnvelope(envObj, passphrase);
    execFileSync(
      "security",
      ["add-generic-password", "-U", "-s", KEYCHAIN_SERVICE, "-a", KEYCHAIN_ACCOUNT, "-w", JSON.stringify(privJwk)],
      { stdio: "ignore", windowsHide: true },
    );
    console.log(`Restored Ed25519 private key to macOS Keychain (${KEYCHAIN_SERVICE}/${KEYCHAIN_ACCOUNT}, pubX=${privJwk.x})`);
    return;
  }

  if (cmd === "verify") {
    if (!arg1) throw new Error("Usage: node scripts/issue-license.mjs verify <NSPRO-...> [--build-date YYYY-MM-DD]");
    const res = await verifyLicenseKey(arg1, {
      subtle: webcrypto.subtle,
      buildDate: typeof flags["build-date"] === "string" ? flags["build-date"] : PRO_BUILD_DATE,
      pubKeyJwk: PRO_PUBLIC_KEY_JWK,
    });
    console.log(JSON.stringify(res, null, 2));
    if (!res.valid && res.status !== "update_expired") process.exit(1);
    return;
  }

  console.log([
    "Nautilus Spiral Pro License CLI (Ed25519 offline keys)",
    "",
    "Commands:",
    "  init [--force]                                    Generate Ed25519 keypair into macOS Keychain",
    "  issue [--days 183] [--until YYYY-MM-DD] [--tier early] [--buyer x] [--channel wechat] [--note txt] [--ledger f.jsonl] [--reply zh|en]",
    "  issue-online --order <payment-id> --buyer <purchase-email> [--until YYYY-MM-DD]",
    "                                                    Issue, self-verify, optionally log & print reply",
    "  revoke-online (--order <payment-id> | --code <NSR-...>) [--reason <text>] [--ledger f.jsonl]",
    "                                                    Revoke an online NSR- key and optionally mark ledger",
    "  batch --count <N> [--days 210] [--out keys.txt] [--ledger f.jsonl]",
    "                                                    Generate N unique keys for card-code delivery",
    "  lookup [query] --ledger <f.jsonl>                 Search issued key ledger by id/buyer/channel",
    "  verify <NSPRO-...> [--build-date YYYY-MM-DD]      Verify a key offline with the repo public key",
    "  export-key-encrypted --out <backup.enc.json> [--passphrase <secret>]",
    "                                                    Save scrypt+AES-256-GCM encrypted key backup",
    "  import-key-encrypted --in <backup.enc.json> [--passphrase <secret>]",
    "                                                    Restore encrypted key backup to macOS Keychain",
  ].join("\n"));
}

export {
  appendLedgerRecords,
  decryptPrivateKeyEnvelope,
  encryptPrivateKeyEnvelope,
  formatDeliveryReply,
  markLedgerRevoked,
  searchLedgerRecords,
};

const isCliEntry = process.argv[1] && (
  process.platform === "win32"
    ? path.resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()
    : path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
);
if (isCliEntry) {
  main().catch((err) => {
    console.error(err?.message || err);
    process.exit(1);
  });
}
