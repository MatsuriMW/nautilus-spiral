const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");

function makeStore({ getSecret = true, setSecret = true } = {}) {
  return {
    ...(getSecret ? { getSecret: () => "" } : {}),
    ...(setSecret ? { setSecret: () => {} } : {}),
    deleteSecret: () => {},
  };
}

(async () => {
  const { MIN_ENCRYPTED_SECRET_API, hasSecretStorage, supportsEncryptedSecretStore } =
    await import(pathToFileURL(path.join(ROOT_DIR, "src/core/secret-store.js")).href);

  assert.equal(MIN_ENCRYPTED_SECRET_API, "1.11.5", "the encrypted SecretStorage floor is 1.11.5");

  // 1. API presence: both getters and setters are required
  assert.equal(hasSecretStorage(undefined), false, "missing SecretStorage is unusable");
  assert.equal(hasSecretStorage(null), false, "null SecretStorage is unusable");
  assert.equal(hasSecretStorage(makeStore()), true, "complete SecretStorage is usable");
  assert.equal(hasSecretStorage(makeStore({ getSecret: false })), false, "read-only SecretStorage is unusable");
  assert.equal(hasSecretStorage(makeStore({ setSecret: false })), false, "write-only SecretStorage is unusable");

  // 2. Version floor: 1.11.4 exposes the API while storing secrets unencrypted
  const store = makeStore();
  for (const version of ["1.11.3", "1.11.4", "", undefined, null]) {
    assert.equal(
      supportsEncryptedSecretStore(store, version),
      false,
      `apiVersion ${JSON.stringify(version)} must not count as encrypted storage`,
    );
  }
  for (const version of ["1.11.5", "1.11.10", "1.12.2", "2.0.0", "v1.11.5"]) {
    assert.equal(
      supportsEncryptedSecretStore(store, version),
      true,
      `apiVersion ${JSON.stringify(version)} must count as encrypted storage`,
    );
  }

  // 3. Version alone is never enough without the API
  assert.equal(supportsEncryptedSecretStore(undefined, "1.12.2"), false, "version without SecretStorage is unusable");
  assert.equal(supportsEncryptedSecretStore(makeStore({ setSecret: false }), "1.12.2"), false, "version with a partial API is unusable");

  console.log("PASS SecretStorage availability + encrypted-storage version floor verified");
})();
