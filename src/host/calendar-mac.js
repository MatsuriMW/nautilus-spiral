import { t } from "../i18n/index.js";
import { defaultHost } from "./desktop-adapter.js";

export const CAL_SWIFT = String.raw`import EventKit
import Foundation

func out(_ obj: Any) {
  let data = (try? JSONSerialization.data(withJSONObject: obj, options: [])) ?? Data("[]".utf8)
  FileHandle.standardOutput.write(data)
}
func hex(_ c: CGColor?) -> String {
  guard let c = c, let space = CGColorSpace(name: CGColorSpace.sRGB),
        let rgb = c.converted(to: space, intent: .defaultIntent, options: nil),
        let p = rgb.components, p.count >= 3 else { return "" }
  return String(format: "#%02x%02x%02x", Int(p[0] * 255), Int(p[1] * 255), Int(p[2] * 255))
}

var status = EKEventStore.authorizationStatus(for: .event)
if status == .notDetermined {
  let sem = DispatchSemaphore(value: 0)
  EKEventStore().requestFullAccessToEvents { _, _ in sem.signal() }
  sem.wait()
  status = EKEventStore.authorizationStatus(for: .event)
}
if status != .fullAccess {
  out(["error": "denied", "status": status.rawValue])
  exit(2)
}
let store = EKEventStore()
let args = CommandLine.arguments
if args.count > 1 && args[1] == "--calendars" {
  out(store.calendars(for: .event).map { ["title": $0.title, "source": $0.source.title, "color": hex($0.cgColor)] })
  exit(0)
}
guard args.count >= 3, let a = Double(args[1]), let b = Double(args[2]) else {
  out(["error": "usage"])
  exit(1)
}
let pred = store.predicateForEvents(withStart: Date(timeIntervalSince1970: a / 1000), end: Date(timeIntervalSince1970: b / 1000), calendars: nil)
var list: [[String: Any]] = []
for e in store.events(matching: pred) {
  if e.status == .canceled { continue }
  if let me = e.attendees?.first(where: { $0.isCurrentUser }), me.participantStatus == .declined { continue }
  list.append([
    "id": e.eventIdentifier ?? "",
    "title": e.title ?? "",
    "start": e.startDate.timeIntervalSince1970 * 1000,
    "end": e.endDate.timeIntervalSince1970 * 1000,
    "allDay": e.isAllDay,
    "calendar": e.calendar.title,
    "color": hex(e.calendar.cgColor),
    "location": e.location ?? "",
  ])
}
out(list)
`;

export function swiftTool(name, src, host = defaultHost) {
  return host.compileSwiftBinary(name, src, t("ai.could_not_compile_the_helper"));
}

export class MacCalendar {
  constructor(host = defaultHost) {
    this.host = host;
    this.cache = new Map();
    this.busy = new Set();
  }

  /** Drop cached days and disown any requests started with the old calendar settings. */
  resetCache() {
    this.cache.clear();
    this.busy = new Set();
  }

  async call(args) {
    if (!this.host.capabilities.macCalendar) throw new Error(t("ai.the_calendar_helper_returned_nothing"));
    const bin = await swiftTool("calendar", CAL_SWIFT, this.host);
    const r = await this.host.run(bin, args.map(String));
    let data;
    try { data = JSON.parse(r.stdout); } catch { throw new Error(r.stderr || t("ai.the_calendar_helper_returned_nothing")); }
    if (data && data.error === "denied") throw new Error(t("ai.no_calendar_access_in_system"));
    if (data && data.error) throw new Error(data.error);
    return data;
  }
}
