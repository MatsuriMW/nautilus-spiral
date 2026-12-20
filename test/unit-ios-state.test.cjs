const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.resolve(__dirname, "..");

async function main() {
  const ios = await import(pathToFileURL(path.join(ROOT, "src/core/ios-state.js")).href);

  // 1. LWW conflict resolution (ts larger wins, tie-break by deviceId lexicographically)
  assert.deepEqual(ios.mergeLwwEntry({ v: 1, ts: 100, by: "dev_a" }, { v: 2, ts: 200, by: "dev_a" }).v, 2);
  assert.deepEqual(ios.mergeLwwEntry({ v: 1, ts: 200, by: "dev_a" }, { v: 2, ts: 200, by: "dev_b" }).v, 2);
  assert.deepEqual(ios.mergeLwwEntry({ v: 1, ts: 200, by: "dev_z" }, { v: 2, ts: 200, by: "dev_b" }).v, 1);

  // 2. Multi-device merge with tombstones & settled Pomodoro dedupe
  const merged = ios.mergeIosDeviceStates([
    {
      updatedAtMs: 100,
      dayBounds: { "2026-12-15": { v: { start: 540, end: 1380 }, ts: 100, by: "dev_a" } },
      pinnedTasks: { "2026-12-15": { v: ["Alpha"], ts: 100, by: "dev_a" } },
      overviewMeta: {
        ratings: { "2026-12-15": { v: 4, ts: 100, by: "dev_a" } },
        notes: { "2026-12-14": { v: "old", ts: 100, by: "dev_a" } },
      },
      pomodoro: { v: { sessionId: "p1", targetEndAtMs: 9999999999999 }, ts: 100, by: "dev_a" },
      settledSessionIds: ["p0"],
    },
    {
      updatedAtMs: 250,
      dayBounds: { "2026-12-15": { v: null, ts: 200, by: "dev_b", del: true } },
      pinnedTasks: { "2026-12-15": { v: ["Beta", "Alpha"], ts: 200, by: "dev_b" } },
      overviewMeta: {
        ratings: { "2026-12-15": { v: 5, ts: 250, by: "dev_b" } },
        notes: { "2026-12-14": { v: null, ts: 200, by: "dev_b", del: true } },
      },
      settledSessionIds: ["p0", "p1"],
    },
  ]);

  const meta = ios.applyIosSidecarToOverviewMeta(
    { ratings: { "2026-12-14": 3 }, notes: { "2026-12-14": "desktop" } },
    merged,
  );
  assert.equal(meta.ratings["2026-12-14"], 3);
  assert.equal(meta.ratings["2026-12-15"], 5);
  assert.equal(meta.notes["2026-12-14"], undefined);

  const bounds = ios.applyIosSidecarToDayBounds({ "2026-12-15": { start: 480, end: 1440 } }, merged);
  assert.equal(bounds["2026-12-15"], undefined);

  const pinned = ios.applyIosSidecarToPinnedTasks({ "2026-12-15": ["Old"] }, merged);
  assert.deepEqual(pinned["2026-12-15"], ["Beta", "Alpha"]);

  // p1 is in settledSessionIds so must NOT report active
  assert.equal(ios.resolveIosPeerPomodoro(merged, 1000), null);

  // Active unsettled lease resolves cleanly
  const activeMerged = ios.mergeIosDeviceStates([
    { pomodoro: { v: { sessionId: "p2", targetEndAtMs: 5000 }, ts: 300, by: "dev_c" } },
  ]);
  assert.equal(ios.resolveIosPeerPomodoro(activeMerged, 1000)?.sessionId, "p2");
  assert.equal(ios.resolveIosPeerPomodoro(activeMerged, 6000), null);

  console.log("unit-ios-state: ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
