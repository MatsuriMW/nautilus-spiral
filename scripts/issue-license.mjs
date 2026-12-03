import { execFileSync } from "node:child_process";
import { randomBytes, webcrypto } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PRO_BUILD_DATE,
  PRO_KEY_PREFIX,
  PRO_PRODUCT_ID,
  PRO_PUBLIC_KEY_JWK,
  base64UrlEncode,
  verifyLicenseKey,
} from "../src/core/license.js";

const KEYCHAIN_SERVICE = "nautilus-spiral-license-ed25519";
const KEYCHAIN_ACCOUNT = "MatsuriMW";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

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
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    ).trim();
    return JSON.parse(raw);
  } catch (e) {
    throw new Error(
      `Could not read Ed25519 private key from macOS Keychain (${KEYCHAIN_SERVICE}/${KEYCHAIN_ACCOUNT}). Run "node scripts/issue-license.mjs init" first or pass --key-file. (${e.message})`,
    );
  }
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
      { stdio: "ignore" },
    );
    console.log("Stored Ed25519 private key in macOS Keychain:", KEYCHAIN_SERVICE);
    console.log("Public key x (put into src/core/license.js PRO_PUBLIC_KEY_JWK.x):", priv.x);
    return;
  }

  if (cmd === "issue") {
    const privJwk = readPrivateJwk(flags["key-file"]);
    const { key, payload } = await signLicense({
      privJwk,
      tier: String(flags.tier || "early"),
      days: Number(flags.days || 183),
      until: typeof flags.until === "string" ? flags.until : "",
      note: typeof flags.note === "string" ? flags.note : "",
    });
    console.log(key);
    console.error(`Issued ${payload.id} (${payload.tier}, updatesUntil=${payload.updatesUntil})`);
    return;
  }

  if (cmd === "batch") {
    const count = Math.max(1, Math.min(5000, Number(flags.count || 0)));
    if (!Number.isFinite(count) || !flags.count) {
      throw new Error("Usage: node scripts/issue-license.mjs batch --count <N> [--days 210] [--until YYYY-MM-DD] [--tier early] [--out file.txt]");
    }
    const privJwk = readPrivateJwk(flags["key-file"]);
    const keys = [];
    for (let i = 0; i < count; i++) {
      const { key } = await signLicense({
        privJwk,
        tier: String(flags.tier || "early"),
        days: Number(flags.days || 210),
        until: typeof flags.until === "string" ? flags.until : "",
      });
      keys.push(key);
    }
    const text = keys.join("\n") + "\n";
    if (typeof flags.out === "string" && flags.out) {
      const outPath = path.isAbsolute(flags.out) ? flags.out : path.resolve(ROOT, flags.out);
      fs.writeFileSync(outPath, text, "utf8");
      console.error(`Wrote ${keys.length} license keys to ${outPath}`);
    } else {
      process.stdout.write(text);
    }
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
    "  issue [--days 183] [--until YYYY-MM-DD] [--tier early] [--note txt]",
    "                                                    Issue and self-verify one NSPRO-... key",
    "  batch --count <N> [--days 210] [--out keys.txt]   Generate N unique keys for card-code delivery",
    "  verify <NSPRO-...> [--build-date YYYY-MM-DD]      Verify a key offline with the repo public key",
  ].join("\n"));
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
