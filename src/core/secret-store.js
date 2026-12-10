import { compareVersions } from "./update-check.js";

/**
 * Obsidian exposes `app.secretStorage` from 1.11.4 but only encrypts it on disk from 1.11.5,
 * so the API being present does not by itself make a stored secret safe at rest.
 */
export const MIN_ENCRYPTED_SECRET_API = "1.11.5";

/** Whether the host exposes a usable SecretStorage implementation. */
export function hasSecretStorage(secretStorage) {
  return Boolean(secretStorage)
    && typeof secretStorage.getSecret === "function"
    && typeof secretStorage.setSecret === "function";
}

/** Whether secrets written to this host's SecretStorage are encrypted at rest. */
export function supportsEncryptedSecretStore(secretStorage, apiVersion) {
  if (!hasSecretStorage(secretStorage)) return false;
  return compareVersions(String(apiVersion || ""), MIN_ENCRYPTED_SECRET_API) >= 0;
}
