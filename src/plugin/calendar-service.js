import { t } from "../i18n/index.js";
import { isPastDate } from "../core/cache-sig.js";
import { splitList } from "../core/path-utils.js";
import { dayCutoffMinutes, journalDayCutoff } from "../core/time.js";

/**
 * Determine whether macOS EventKit calendar integration is enabled and supported on this host.
 */
export function useMacCalendar(plugin) {
  return Boolean(plugin.settings.calendar) && plugin.host.isMacDesktop();
}

/**
 * Determine whether Google Calendar integration is enabled and authenticated.
 */
export function useGoogleCalendar(plugin) {
  return Boolean(plugin.settings.googleCal) && Boolean(plugin.gcal?.connected?.());
}

/**
 * Determine whether subscribed iCal feeds are enabled and configured.
 */
export function useIcalCalendar(plugin) {
  if (!plugin.settings.icalCal) return false;
  return Boolean(plugin.ical?.feeds?.().length);
}

/**
 * Read cached calendar events for `date` and refresh asynchronously when missing or stale.
 */
export function getCalendarForDate(plugin, date) {
  const mac = typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin);
  const gcal = typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin);
  const ical = typeof plugin.useIcalCal === "function" ? plugin.useIcalCal() : useIcalCalendar(plugin);
  if (!mac && !gcal && !ical) return null;
  const key = date.format("YYYY-MM-DD");
  const c = plugin.cal.cache.get(key);
  const past = isPastDate(date, plugin.today());
  const stale = !c || (!past && Date.now() - c.at > 120000) || (past && Boolean(c.error) && Date.now() - c.at > 120000);
  if (stale) {
    if (typeof plugin.loadCalendar === "function") plugin.loadCalendar(date.clone(), key);
    else loadCalendarForDate(plugin, date.clone(), key);
  }
  return c || null;
}

/**
 * Fetch and deduplicate macOS + Google + iCal events for the logical day window of `date`.
 */
export async function loadCalendarForDate(plugin, date, key) {
  const pending = plugin.cal.busy;
  if (pending.has(key)) return;
  pending.add(key);
  const prev = plugin.cal.cache.get(key);
  let next;
  try {
    const cfg = plugin.settings;
    const mid = date.clone().startOf("day").valueOf();
    const nextMid = date.clone().add(1, "day").startOf("day").valueOf();
    const cutoff = journalDayCutoff(cfg);
    const cutoffMin = dayCutoffMinutes(cfg);
    const skip = new Set(splitList(cfg.calendarSkip));
    const items = [], allDay = [], seen = new Set();
    const from = mid + cutoff * 3600e3;
    const to = nextMid + cutoff * 3600e3;
    const raw = [], errors = [];
    const mac = typeof plugin.useMacCal === "function" ? plugin.useMacCal() : useMacCalendar(plugin);
    const gcal = typeof plugin.useGoogleCal === "function" ? plugin.useGoogleCal() : useGoogleCalendar(plugin);
    const ical = typeof plugin.useIcalCal === "function" ? plugin.useIcalCal() : useIcalCalendar(plugin);
    if (mac) {
      try { raw.push(...await plugin.cal.call([from, to])); } catch (e) { errors.push(String(e.message || e)); }
    }
    if (gcal) {
      try { raw.push(...await plugin.gcal.events(from, to, skip)); } catch (e) { errors.push(String(e.message || e)); }
    }
    if (ical) {
      if (pending !== plugin.cal.busy) return;
      const result = await plugin.ical.events(from, to, skip);
      raw.push(...result.events);
      errors.push(...result.errors);
    }
    for (const e of raw) {
      if (skip.has(e.calendar)) continue;
      const sig = `${e.title}|${e.allDay ? "" : e.start + "-" + e.end}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      if (e.allDay) { if (e.start < nextMid && e.end > mid) allDay.push(e); continue; }
      const start = Math.max(cutoffMin, Math.round((e.start - mid) / 60e3));
      const end = Math.min(cutoffMin + 1440, Math.round((e.end - mid) / 60e3));
      if (end <= start) continue;
      items.push({ kind: "event", state: "none", label: e.title || t("plugin.untitled"), start, end, line: -1, indent: 0, prio: false, cal: e });
    }
    next = { at: Date.now(), items, allDay, ...(errors.length ? { error: errors.join(t("plugin.msg")) } : {}) };
  } catch (e) {
    console.error("[螺旋日程] 读取日历失败", e);
    next = { at: Date.now(), items: [], allDay: [], error: String(e.message || e) };
  } finally {
    pending.delete(key);
  }
  if (pending !== plugin.cal.busy) return;
  plugin.cal.cache.set(key, next);
  const sig = (c) => c && JSON.stringify([c.items.map((i) => [i.label, i.start, i.end, i.cal?.color]), c.allDay.map((e) => e.title), c.error]);
  if (sig(prev) !== sig(next)) plugin.refresh?.();
}

/**
 * Merge deduplicated external calendar events into parsed journal items.
 */
export function mergeCalendarItems(plugin, items, date) {
  const c = typeof plugin.calendarFor === "function" ? plugin.calendarFor(date) : getCalendarForDate(plugin, date);
  if (!c) return null;
  for (const e of c.items) {
    const dup = items.some((i) => i.kind === "event" && Math.abs(i.start - e.start) <= 5 && (i.label.includes(e.label) || e.label.includes(i.label)));
    if (!dup) items.push({ ...e });
  }
  return c;
}
