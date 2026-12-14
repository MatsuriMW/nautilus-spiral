const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { makeMoment } = require("./helpers.cjs");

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
  const { loadCalendarForDate, getCalendarForDate } =
    await import(pathToFileURL(path.join(ROOT_DIR, "src/plugin/calendar-service.js")).href);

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
  const { events: all } = await reader.events(from, to);
  assert.equal(all.length, 2);
  assert.deepEqual(all.map((e) => e.calendar).sort(), ["家庭", "工作"]);
  assert.ok(all.every((e) => e.source === "ical"));

  const { events: skipped } = await reader.events(from, to, new Set(["工作"]));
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
  assert.equal(mixed.events.length, 1, "healthy feed still returns events");
  assert.equal(mixed.errors.length, 1);

  // 6. Non-calendar bodies are treated as errors
  const html = new IcalCalendar({ urls: () => ["https://example.com/x.ics"], http: async () => ({ status: 200, text: "<html>login</html>" }) });
  const invalid = await html.events(from, to);
  assert.deepEqual(invalid.events, []);
  assert.match(invalid.errors[0], /iCal/);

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
  const { events: rules } = await mixedRules.events(Date.UTC(2026, 11, 7), Date.UTC(2026, 11, 8));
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

  // Use the same day-cache entry the spiral renders, including partial errors.
  const date = makeMoment(new Date(2026, 11, 10));
  const key = date.format("YYYY-MM-DD");
  const healthyUrl = "https://example.invalid/healthy.ics";
  const failingUrls = ["https://example.invalid/sample.ics?token=sample", "https://example.invalid/sample/path/event.ics"];
  const dayFeed = feed("订阅日历", [
    "BEGIN:VEVENT", "UID:holiday", "SUMMARY:假日", "DTSTART;VALUE=DATE:20261210", "DTEND;VALUE=DATE:20261211", "END:VEVENT",
    "BEGIN:VEVENT", "UID:overnight", "SUMMARY:跨夜", "DTSTART:20261209T230000", "DTEND:20261210T080000", "END:VEVENT",
  ]);
  function pluginFor(ical) {
    return {
      settings: { dayStart: 7, dayEnd: 24, icalCal: true, calendar: true },
      host: { isMacDesktop: () => true },
      today: () => date,
      cal: { cache: new Map(), busy: new Set(), call: async () => [] },
      ical,
    };
  }
  const plugin = pluginFor(new IcalCalendar({
    urls: () => [...failingUrls, healthyUrl],
    http: async ({ url }) => {
      if (url === failingUrls[0]) return { status: 403, text: "" };
      if (url === failingUrls[1]) throw new Error(`request failed for ${url}`);
      return { status: 200, text: dayFeed };
    },
  }));
  await loadCalendarForDate(plugin, date, key);
  const day = getCalendarForDate(plugin, date);
  assert.ok(day.error, "partial problems reach the spiral");
  assert.match(day.error, /iCal.*1.*iCal.*2/, "both failed feeds are identified by their position");
  for (const url of failingUrls) assert.ok(!day.error.includes(new URL(url).pathname), "error never includes any URL path");
  assert.ok(!day.error.includes("token=sample"));
  assert.deepEqual(day.items.map((e) => e.label), ["跨夜"]);
  assert.deepEqual(day.allDay.map((e) => e.title), ["假日"]);

  // Replacing the subscriptions must refresh even if the old day request has not finished.
  let finishOld;
  const oldResponse = new Promise((resolve) => { finishOld = resolve; });
  let markOldStarted;
  const oldStarted = new Promise((resolve) => { markOldStarted = resolve; });
  const oldUrl = "https://example.invalid/old.ics";
  let urls = [oldUrl];
  const racing = pluginFor(new IcalCalendar({
    urls: () => urls,
    http: async ({ url }) => {
      if (url !== oldUrl) return { status: 200, text: feed("新订阅", []) };
      markOldStarted();
      return oldResponse;
    },
  }));
  const pending = loadCalendarForDate(racing, date, key);
  await oldStarted;
  urls = [healthyUrl];
  racing.ical.reset();
  racing.cal.cache.clear();
  racing.cal.busy = new Set();
  await loadCalendarForDate(racing, date, key);
  const updated = racing.cal.cache.get(key);
  finishOld({ status: 200, text: dayFeed });
  await pending;
  assert.ok(updated, "new request was able to load while the old one was busy");
  assert.equal(updated, racing.cal.cache.get(key), "old response cannot replace the new cache");
  assert.deepEqual([...racing.ical.cache.keys()], [healthyUrl], "results from the old URL are not retained");

  // Logical-day calendar window honors dayCutoff (no tomorrow 00:30 leak on dayCutoff=0, captures early/late per cutoff)
  {
    const winFeed = feed("日界窗口", [
      "BEGIN:VEVENT", "UID:w-early", "SUMMARY:清晨日程", "DTSTART:20261210T073000", "DTEND:20261210T083000", "END:VEVENT",
      "BEGIN:VEVENT", "UID:w-next", "SUMMARY:次日凌晨", "DTSTART:20261211T003000", "DTEND:20261211T013000", "END:VEVENT",
      "BEGIN:VEVENT", "UID:w-today-am", "SUMMARY:当日凌晨", "DTSTART:20261210T010000", "DTEND:20261210T020000", "END:VEVENT",
    ]);
    const pCut0 = pluginFor(new IcalCalendar({ urls: () => [healthyUrl], http: async () => ({ status: 200, text: winFeed }) }));
    pCut0.settings = { dayStart: 9, dayEnd: 26, dayCutoff: 0, icalCal: true, calendar: false };
    pCut0.host = { isMacDesktop: () => false };
    await loadCalendarForDate(pCut0, date, key);
    const items0 = getCalendarForDate(pCut0, date).items;
    assert.deepEqual(
      items0.map((i) => [i.label, i.start, i.end]),
      [["清晨日程", 450, 510], ["当日凌晨", 60, 120]],
      "dayCutoff=0 includes early morning events before dayStart and excludes tomorrow 00:30",
    );

    const pCut4 = pluginFor(new IcalCalendar({ urls: () => [healthyUrl], http: async () => ({ status: 200, text: winFeed }) }));
    pCut4.settings = { dayStart: 8, dayEnd: 24, dayCutoff: 4, icalCal: true, calendar: false };
    pCut4.host = { isMacDesktop: () => false };
    await loadCalendarForDate(pCut4, date, key);
    const items4 = getCalendarForDate(pCut4, date).items;
    assert.deepEqual(
      items4.map((i) => [i.label, i.start, i.end]),
      [["清晨日程", 450, 510], ["次日凌晨", 1470, 1530]],
      "dayCutoff=4 includes +1 00:30-01:30 even when dayEnd=24 and excludes today 01:00-02:00",
    );
  }

  console.log("PASS iCal feed fetch, URL policy, cache, skip filter, error isolation and unsupported aggregation verified");
})();
