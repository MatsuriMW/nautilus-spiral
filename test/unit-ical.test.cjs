const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT_DIR = path.resolve(__dirname, "..");
const DAY = 864e5;
const local = (y, mo, d, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();
const utc = (y, mo, d, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s);
const iso = (ms) => new Date(ms).toISOString();

/** Read a wall clock in a fixed zone, so assertions never depend on the runner's TZ. */
function inZone(ms, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hour12: false, weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(ms));
  const pick = (type) => parts.find((p) => p.type === type)?.value || "";
  return { y: +pick("year"), mo: +pick("month"), d: +pick("day"), h: (+pick("hour")) % 24, mi: +pick("minute"), wd: pick("weekday") };
}

function ics(...lines) {
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//test//EN", "X-WR-CALNAME:测试日历", ...lines, "END:VCALENDAR"].join("\r\n");
}

function vevent(props) {
  return ["BEGIN:VEVENT", ...props, "END:VEVENT"];
}

(async () => {
  const { parseIcal, unfoldIcs, unescapeIcsText } = await import(pathToFileURL(path.join(ROOT_DIR, "src/core/ical.js")).href);

  // 1. Basic UTC event, window filter, shape
  {
    const text = ics(...vevent(["UID:a1", "SUMMARY:站会", "DTSTART:20261210T010000Z", "DTEND:20261210T013000Z", "LOCATION:线上"]));
    const r = parseIcal(text, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) });
    assert.equal(r.calendar, "测试日历");
    assert.equal(r.unsupported, 0);
    assert.equal(r.events.length, 1);
    const e = r.events[0];
    assert.equal(e.title, "站会");
    assert.equal(e.location, "线上");
    assert.equal(e.source, "ical");
    assert.equal(e.allDay, false);
    assert.equal(iso(e.start), "2026-12-10T01:00:00.000Z");
    assert.equal(iso(e.end), "2026-12-10T01:30:00.000Z");

    const outside = parseIcal(text, { from: utc(2026, 12, 11), to: utc(2026, 12, 12) });
    assert.equal(outside.events.length, 0, "events outside the window are dropped");
  }

  // 2. All-day event: VALUE=DATE start, exclusive end, spans the day window
  {
    const text = ics(...vevent(["UID:ad", "SUMMARY:生日", "DTSTART;VALUE=DATE:20261210", "DTEND;VALUE=DATE:20261211"]));
    const r = parseIcal(text, { from: local(2026, 12, 10), to: local(2026, 12, 11) });
    assert.equal(r.events.length, 1);
    assert.equal(r.events[0].allDay, true);
    assert.equal(r.events[0].start, local(2026, 12, 10));
    assert.equal(r.events[0].end, local(2026, 12, 11));
  }

  // 3. TZID event resolves to the wall clock in that zone (EST = UTC-5 in December)
  {
    const text = ics(...vevent(["UID:tz", "SUMMARY:评审", "DTSTART;TZID=America/New_York:20261210T090000", "DTEND;TZID=America/New_York:20261210T100000"]));
    const r = parseIcal(text, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) });
    assert.equal(r.events.length, 1);
    assert.equal(iso(r.events[0].start), "2026-12-10T14:00:00.000Z", "09:00 EST is 14:00 UTC");
    assert.equal(iso(r.events[0].end), "2026-12-10T15:00:00.000Z");
  }

  // 4. Floating time (no TZID, no Z) is read as local wall clock
  {
    const text = ics(...vevent(["UID:float", "SUMMARY:午饭", "DTSTART:20261210T120000", "DTEND:20261210T130000"]));
    const r = parseIcal(text, { from: local(2026, 12, 10), to: local(2026, 12, 11) });
    assert.equal(r.events.length, 1);
    assert.equal(r.events[0].start, local(2026, 12, 10, 12, 0));
  }

  // 5. DURATION instead of DTEND
  {
    const text = ics(...vevent(["UID:dur", "SUMMARY:专注", "DTSTART:20261210T020000Z", "DURATION:PT1H30M"]));
    const r = parseIcal(text, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) });
    assert.equal(r.events.length, 1);
    assert.equal(r.events[0].end - r.events[0].start, 90 * 60e3);
  }

  // 6. Folded lines and escaped text
  {
    const folded = "BEGIN:VCALENDAR\r\nX-WR-CALNAME:折叠\r\nBEGIN:VEVENT\r\nUID:f1\r\nSUMMARY:团队 \\, 同步\\nQ4 复盘\r\nDESCRIPTION:long\r\n 续行\r\nDTSTART:20261210T030000Z\r\nDTEND:20261210T033000Z\r\nEND:VEVENT\r\nEND:VCALENDAR";
    assert.deepEqual(unfoldIcs(folded).filter((l) => l.startsWith("DESCRIPTION")), ["DESCRIPTION:long续行"]);
    assert.equal(unescapeIcsText("a\\,b\\;c\\nd\\\\e"), "a,b;c\nd\\e");
    const r = parseIcal(folded, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) });
    assert.equal(r.events.length, 1);
    assert.equal(r.events[0].title, "团队 , 同步\nQ4 复盘");
  }

  // 7. CANCELLED masters are skipped
  {
    const text = ics(...vevent(["UID:c", "SUMMARY:取消的", "STATUS:CANCELLED", "DTSTART:20261210T040000Z", "DTEND:20261210T050000Z"]));
    assert.equal(parseIcal(text, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) }).events.length, 0);
  }

  // 8. WEEKLY;INTERVAL=2;BYDAY=MO,WE lands only on those weekdays of every other week
  {
    const text = ics(...vevent([
      "UID:w1", "SUMMARY:双周会",
      "DTSTART;TZID=Asia/Shanghai:20261207T100000",
      "DTEND;TZID=Asia/Shanghai:20261207T110000",
      "RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE",
    ]));
    const r = parseIcal(text, { from: local(2026, 12, 1), to: local(2027, 1, 1) });
    const local8 = r.events.map((e) => inZone(e.start, "Asia/Shanghai"));
    const days = local8.map((w) => w.d).sort((a, b) => a - b);
    assert.deepEqual(days, [7, 9, 21, 23], `expected 12-07,12-09,12-21,12-23, got ${days}`);
    for (const w of local8) {
      assert.ok(w.wd === "Mon" || w.wd === "Wed", "only Monday and Wednesday");
      assert.equal(w.h, 10, "wall clock preserved in the event's own zone");
      assert.equal(w.mi, 0);
    }
  }

  // 9. COUNT caps the recurrence set from DTSTART
  {
    const text = ics(...vevent([
      "UID:w2", "SUMMARY:三次", "DTSTART:20261201T090000Z", "DTEND:20261201T093000Z", "RRULE:FREQ=WEEKLY;COUNT=3",
    ]));
    const r = parseIcal(text, { from: utc(2026, 11, 1), to: utc(2027, 1, 1) });
    assert.equal(r.events.length, 3);
    assert.deepEqual(r.events.map((e) => iso(e.start).slice(0, 10)), ["2026-12-01", "2026-12-08", "2026-12-15"]);
  }

  // 10. UNTIL stops the series (inclusive)
  {
    const text = ics(...vevent([
      "UID:d1", "SUMMARY:每天", "DTSTART:20261201T090000Z", "DTEND:20261201T091000Z", "RRULE:FREQ=DAILY;UNTIL=20261203T090000Z",
    ]));
    const r = parseIcal(text, { from: utc(2026, 11, 1), to: utc(2027, 1, 1) });
    assert.deepEqual(r.events.map((e) => iso(e.start).slice(0, 10)), ["2026-12-01", "2026-12-02", "2026-12-03"]);
  }

  // 11. MONTHLY;BYDAY=1MO (first Monday) and -1FR (last Friday)
  {
    const first = ics(...vevent([
      "UID:m1", "SUMMARY:第一个周一", "DTSTART:20260105T100000Z", "DTEND:20260105T103000Z", "RRULE:FREQ=MONTHLY;BYDAY=1MO",
    ]));
    const r1 = parseIcal(first, { from: utc(2026, 12, 1), to: utc(2027, 1, 1) });
    assert.equal(r1.events.length, 1);
    assert.equal(iso(r1.events[0].start).slice(0, 10), "2026-12-07");

    const last = ics(...vevent([
      "UID:m2", "SUMMARY:最后一个周五", "DTSTART:20260130T100000Z", "DTEND:20260130T103000Z", "RRULE:FREQ=MONTHLY;BYDAY=-1FR",
    ]));
    const r2 = parseIcal(last, { from: utc(2026, 12, 1), to: utc(2027, 1, 1) });
    assert.equal(r2.events.length, 1);
    assert.equal(iso(r2.events[0].start).slice(0, 10), "2026-12-25");
  }

  // 12. MONTHLY;BYMONTHDAY=31 skips short months; BYMONTHDAY=-1 is the last day
  {
    const eom = ics(...vevent([
      "UID:m3", "SUMMARY:月末", "DTSTART:20260131T100000Z", "DTEND:20260131T103000Z", "RRULE:FREQ=MONTHLY;BYMONTHDAY=-1",
    ]));
    const r = parseIcal(eom, { from: utc(2027, 1, 1), to: utc(2027, 4, 1) });
    assert.deepEqual(r.events.map((e) => iso(e.start).slice(0, 10)), ["2027-01-31", "2027-02-28", "2027-03-31"]);
  }

  // 13. YEARLY anniversary
  {
    const text = ics(...vevent(["UID:y1", "SUMMARY:周年", "DTSTART:20200610T100000Z", "DTEND:20200610T110000Z", "RRULE:FREQ=YEARLY"]));
    const r = parseIcal(text, { from: utc(2026, 1, 1), to: utc(2027, 1, 1) });
    assert.equal(r.events.length, 1);
    assert.equal(iso(r.events[0].start).slice(0, 10), "2026-06-10");
  }

  // 14. EXDATE removes one instance
  {
    const text = ics(...vevent([
      "UID:e1", "SUMMARY:周会", "DTSTART:20261201T090000Z", "DTEND:20261201T093000Z", "RRULE:FREQ=WEEKLY;COUNT=3",
      "EXDATE:20261208T090000Z",
    ]));
    const r = parseIcal(text, { from: utc(2026, 11, 1), to: utc(2027, 1, 1) });
    assert.deepEqual(r.events.map((e) => iso(e.start).slice(0, 10)), ["2026-12-01", "2026-12-15"]);
  }

  // 15. RECURRENCE-ID overrides one instance (moved + renamed); a cancelled override drops it
  {
    const text = ics(...[
      ...vevent(["UID:o1", "SUMMARY:周会", "DTSTART:20261201T090000Z", "DTEND:20261201T093000Z", "RRULE:FREQ=WEEKLY;COUNT=3"]),
      ...vevent(["UID:o1", "RECURRENCE-ID:20261208T090000Z", "SUMMARY:周会（改期）", "DTSTART:20261208T140000Z", "DTEND:20261208T150000Z"]),
      ...vevent(["UID:o1", "RECURRENCE-ID:20261215T090000Z", "STATUS:CANCELLED", "DTSTART:20261215T090000Z", "DTEND:20261215T093000Z"]),
    ]);
    const r = parseIcal(text, { from: utc(2026, 11, 1), to: utc(2027, 1, 1) });
    assert.equal(r.events.length, 2);
    assert.equal(iso(r.events[0].start), "2026-12-01T09:00:00.000Z");
    assert.equal(iso(r.events[1].start), "2026-12-08T14:00:00.000Z", "override moves the instance");
    assert.equal(r.events[1].title, "周会（改期）");
  }

  // 16. Unsupported recurrence features are reported, never silently dropped
  {
    const bysetpos = ics(...vevent([
      "UID:u1", "SUMMARY:每月第二个工作日", "DTSTART:20260101T090000Z", "DTEND:20260101T093000Z",
      "RRULE:FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2",
    ]));
    const r1 = parseIcal(bysetpos, { from: utc(2026, 12, 1), to: utc(2027, 1, 1) });
    assert.equal(r1.events.length, 0);
    assert.equal(r1.unsupported, 1, "counted so the UI can warn");

    const hourly = ics(...vevent(["UID:u2", "SUMMARY:每小时", "DTSTART:20261210T090000Z", "DTEND:20261210T091000Z", "RRULE:FREQ=HOURLY"]));
    assert.equal(parseIcal(hourly, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) }).unsupported, 1);

    const rdate = ics(...vevent(["UID:u3", "SUMMARY:额外日期", "DTSTART:20261210T090000Z", "DTEND:20261210T093000Z", "RDATE:20261212T090000Z"]));
    assert.equal(parseIcal(rdate, { from: utc(2026, 12, 10), to: utc(2026, 12, 11) }).unsupported, 1);
  }

  // 17. A long-running series (started 2015, no COUNT) still resolves today's instance quickly
  {
    const text = ics(...vevent([
      "UID:old", "SUMMARY:每日站会", "DTSTART;TZID=Asia/Shanghai:20150105T093000", "DTEND;TZID=Asia/Shanghai:20150105T094500",
      "RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
    ]));
    const begin = Date.now();
    // window pinned to 2026-12-10 in the event's own zone (Asia/Shanghai), independent of the runner TZ
    const r = parseIcal(text, { from: utc(2026, 12, 9, 16), to: utc(2026, 12, 10, 16) });
    assert.ok(Date.now() - begin < 500, "expansion stays fast");
    assert.equal(r.events.length, 1, "Thursday 2026-12-10 is in the window");
    const w17 = inZone(r.events[0].start, "Asia/Shanghai");
    assert.equal(w17.wd, "Thu");
    assert.equal(w17.h, 9);
    assert.equal(w17.mi, 30);
  }

  // 18. Garbage input never throws
  {
    for (const bad of ["", "not a calendar", "BEGIN:VEVENT\r\nEND:VEVENT", "BEGIN:VEVENT\r\nDTSTART:garbage\r\nEND:VEVENT"]) {
      const r = parseIcal(bad, { from: 0, to: DAY * 99999 });
      assert.deepEqual(r.events, []);
    }
  }

  // Select instances by overlap with the requested window, even when they began earlier.
  {
    const text = ics(
      ...vevent(["UID:all-day", "DTSTART;VALUE=DATE:20261210", "DTEND;VALUE=DATE:20261211"]),
      ...vevent(["UID:overnight", "DTSTART:20261209T230000", "DTEND:20261210T080000"]),
      ...vevent(["UID:daily", "DTSTART:20261209T060000", "DTEND:20261209T080000", "RRULE:FREQ=DAILY;COUNT=2"]),
      ...vevent(["UID:ended", "DTSTART:20261209T210000", "DTEND:20261210T070000"]),
    );
    const result = parseIcal(text, { from: local(2026, 12, 10, 7), to: local(2026, 12, 11) });
    assert.deepEqual(result.events.map((e) => e.id.split("@")[0]), ["all-day", "overnight", "daily"]);
  }

  // A rescheduled instance is visible in its destination window and gone from its original window.
  {
    const text = ics(
      ...vevent(["UID:moved", "DTSTART:20261207T100000Z", "DTEND:20261207T110000Z", "RRULE:FREQ=WEEKLY;COUNT=4"]),
      ...vevent(["UID:moved", "RECURRENCE-ID:20261207T100000Z", "DTSTART:20261210T100000Z", "DTEND:20261210T110000Z"]),
    );
    const from = utc(2026, 12, 10);
    assert.deepEqual(parseIcal(text, { from, to: from + DAY }).events.map((e) => e.start), [utc(2026, 12, 10, 10)]);
    assert.equal(parseIcal(text, { from: utc(2026, 12, 7), to: utc(2026, 12, 8) }).events.length, 0);
  }

  // Sunday and Monday are visited in week order, and BYMONTH filters monthly rules.
  {
    const text = ics(
      ...vevent(["UID:weekly", "DTSTART:20261206T100000Z", "DURATION:PT1H", "RRULE:FREQ=WEEKLY;BYDAY=MO,SU"]),
      ...vevent(["UID:monthly", "DTSTART:20261210T100000Z", "DURATION:PT1H", "RRULE:FREQ=MONTHLY;BYMONTH=12"]),
    );
    const monday = utc(2026, 12, 14);
    assert.deepEqual(parseIcal(text, { from: monday, to: monday + DAY }).events.map((e) => e.start), [monday + 36e6]);
    const january = utc(2027, 1, 10);
    assert.deepEqual(parseIcal(text, { from: january, to: january + DAY }).events.map((e) => e.id.split("@")[0]), ["weekly"]);
  }

  // A different week start changes which Sundays belong to alternating weeks.
  {
    const text = ics(...vevent([
      "UID:week-start", "DTSTART:19970805T090000Z", "DURATION:PT1H",
      "RRULE:FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU",
    ]));
    const events = parseIcal(text, { from: utc(1997, 8, 1), to: utc(1997, 9, 1) }).events;
    assert.deepEqual(events.map((e) => new Date(e.start).getUTCDate()), [5, 17, 19, 31]);
  }

  console.log("PASS iCal parsing, time zones, all-day, folding, RRULE expansion, EXDATE/RECURRENCE-ID and unsupported reporting verified");
})();
