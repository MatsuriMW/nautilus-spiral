const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");
const DAY = 864e5;

function feed(name, events) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", `X-WR-CALNAME:${name}`, ...events, "END:VCALENDAR"].join("\r\n");
}

function event(uid, summary, startIso, endIso, extra = []) {
  const stamp = (iso) => iso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return ["BEGIN:VEVENT", `UID:${uid}`, `SUMMARY:${summary}`, `DTSTART:${stamp(startIso)}`, `DTEND:${stamp(endIso)}`, ...extra, "END:VEVENT"];
}

(async () => {
  const { IcalCalendar, normalizeFeedUrl, feedLinesFromSecret } =
    await import(pathToFileURL(path.join(ROOT_DIR, "src/host/calendar-ical.js")).href);

  // 1. URL normalization: https kept, webcal upgraded, everything else rejected
  assert.equal(normalizeFeedUrl("https://calendar.google.com/calendar/ical/a/private-b/basic.ics"),
    "https://calendar.google.com/calendar/ical/a/private-b/basic.ics");
  assert.equal(normalizeFeedUrl("webcal://example.com/cal.ics"), "https://example.com/cal.ics");
  assert.equal(normalizeFeedUrl("http://example.com/cal.ics"), "", "plain http is rejected");
  assert.equal(normalizeFeedUrl("file:///etc/passwd"), "", "local files are rejected");
  assert.equal(normalizeFeedUrl("javascript:alert(1)"), "");
  assert.equal(normalizeFeedUrl("   "), "");
  assert.deepEqual(feedLinesFromSecret(" a \r\n\r\n b \n"), ["a", "b"]);

  // 2. Feeds: de-duplicated, capped at 10
  const many = Array.from({ length: 14 }, (_v, i) => `https://example.com/f${i}.ics`);
  const capReader = new IcalCalendar({ urls: () => [...many, many[0], "http://bad"], http: async () => ({ status: 200, text: feed("x", []) }) });
  assert.equal(capReader.feeds().length, 10, "caps at 10 feeds");
  assert.equal(capReader.feeds()[0], "https://example.com/f0.ics");

  // 3. Events are tagged with the feed name and honour the shared skip filter
  const calls = [];
  const store = {
    "https://example.com/work.ics": feed("工作", event("w1", "评审", "2026-12-10T01:00:00Z", "2026-12-10T02:00:00Z")),
    "https://example.com/home.ics": feed("家庭", event("h1", "买菜", "2026-12-10T03:00:00Z", "2026-12-10T04:00:00Z")),
  };
  const reader = new IcalCalendar({
    urls: () => Object.keys(store),
    http: async ({ url }) => { calls.push(url); return { status: 200, text: store[url] }; },
  });
  const from = Date.UTC(2026, 11, 10), to = Date.UTC(2026, 11, 11);
  const all = await reader.events(from, to);
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((e) => e.calendar).sort(), ["家庭", "工作"]);
  assert.ok(all.every((e) => e.source === "ical"));

  const skipped = await reader.events(from, to, new Set(["工作"]));
  assert.equal(skipped.length, 1);
  assert.equal(skipped[0].calendar, "家庭");

  // 4. Feed text is cached between reads (one fetch per feed per TTL)
  const before = calls.length;
  await reader.events(from, to);
  assert.equal(calls.length, before, "second read reuses the cached feed text");

  // 5. One broken feed does not drop the others
  const flaky = new IcalCalendar({
    urls: () => ["https://example.com/broken.ics", "https://example.com/ok.ics"],
    http: async ({ url }) => (url.includes("broken")
      ? { status: 500, text: "" }
      : { status: 200, text: feed("可用", event("ok", "站会", "2026-12-10T05:00:00Z", "2026-12-10T05:30:00Z")) }),
  });
  const mixed = await flaky.events(from, to);
  assert.equal(mixed.length, 1, "healthy feed still returns events");
  assert.equal(flaky.errors.length, 1);
  assert.ok(!flaky.errors[0].includes("private-"), "error text must not leak the secret URL path");

  // 6. Non-calendar bodies are treated as errors
  const html = new IcalCalendar({ urls: () => ["https://example.com/x.ics"], http: async () => ({ status: 200, text: "<html>login</html>" }) });
  await assert.rejects(() => html.events(from, to), /iCal/);

  // 7. Unsupported recurrences are aggregated and surfaced, supported ones still render
  const mixedRules = new IcalCalendar({
    urls: () => ["https://example.com/r.ics"],
    http: async () => ({
      status: 200,
      text: feed("规则", [
        ...event("r1", "周会", "2026-12-07T01:00:00Z", "2026-12-07T02:00:00Z", ["RRULE:FREQ=WEEKLY;BYDAY=MO"]),
        ...event("r2", "怪规则", "2026-12-07T03:00:00Z", "2026-12-07T04:00:00Z", ["RRULE:FREQ=MONTHLY;BYDAY=MO,TU;BYSETPOS=2"]),
      ]),
    }),
  });
  const rules = await mixedRules.events(Date.UTC(2026, 11, 7), Date.UTC(2026, 11, 8));
  assert.equal(rules.length, 1, "supported weekly instance still returned");
  assert.equal(mixedRules.unsupported, 1, "unsupported rule counted for the settings hint");

  // 8. reset() clears the cache so edited addresses refetch immediately
  const resetReader = new IcalCalendar({
    urls: () => ["https://example.com/z.ics"],
    http: async () => ({ status: 200, text: feed("z", []) }),
  });
  await resetReader.events(from, to);
  resetReader.reset();
  assert.equal(resetReader.cache.size, 0);

  console.log("PASS iCal feed fetch, URL policy, cache, skip filter, error isolation and unsupported aggregation verified");
})();
