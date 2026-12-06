import { normPath } from "../core/path-utils.js";

/**
 * Serialized per-file transaction queue for journal and source-note write-backs.
 * Prevents lost updates and races across concurrent Pomodoro flushes, Up Next
 * mutations, Agent clock syncs, and widget inbox edits without ad-hoc boolean flags.
 */
export class JournalWriteQueue {
  constructor() {
    this._chains = new Map();
    this._inFlight = new Map();
    this._pending = new Map();
  }

  normalizeKey(fileOrPath) {
    if (!fileOrPath) return "__global__";
    if (typeof fileOrPath === "string") return normPath(fileOrPath);
    return normPath(fileOrPath.path || fileOrPath.name || "__global__");
  }

  /**
   * Queue an async read-modify-write callback sequentially per target file.
   */
  enqueue(fileOrPath, taskFn, { tag = "" } = {}) {
    const key = this.normalizeKey(fileOrPath);
    const prev = this._chains.get(key) || Promise.resolve();
    this._pending.set(key, (this._pending.get(key) || 0) + 1);

    const run = async () => {
      this._inFlight.set(key, tag || "write");
      try {
        return await taskFn();
      } finally {
        this._inFlight.delete(key);
        const rem = (this._pending.get(key) || 1) - 1;
        if (rem <= 0) this._pending.delete(key);
        else this._pending.set(key, rem);
      }
    };

    const next = prev.then(run, run);
    const settledTail = next.catch(() => {});
    this._chains.set(key, settledTail);
    settledTail.then(() => {
      if (this._chains.get(key) === settledTail) this._chains.delete(key);
    });
    return next;
  }

  isLocked(fileOrPath) {
    const key = this.normalizeKey(fileOrPath);
    return (this._pending.get(key) || 0) > 0;
  }

  pendingCount(fileOrPath) {
    if (!fileOrPath) {
      let total = 0;
      for (const n of this._pending.values()) total += n;
      return total;
    }
    return this._pending.get(this.normalizeKey(fileOrPath)) || 0;
  }

  async flush(fileOrPath) {
    const chain = this._chains.get(this.normalizeKey(fileOrPath));
    if (chain) await chain;
  }

  async flushAll() {
    while (this._chains.size > 0) {
      await Promise.all([...this._chains.values()]);
    }
  }
}
