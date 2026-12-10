import { parseIcal } from "../core/ical.js";
import { splitLines } from "../core/tokens.js";

const FEED_TTL_MS = 600e3;
const MAX_FEEDS = 10;

/** Accept only https feeds; Google's iCal links are https, Apple-style ones may say webcal. */
export function normalizeFeedUrl(raw) {
  const s = String(raw || "").trim();
  if (!s) return "";
  const https = /^webcal:\/\//i.test(s) ? s.replace(/^webcal:/i, "https:") : s;
  try {
    const url = new URL(https);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

/**
 * Read subscribed iCal feeds (Google's "secret address in iCal format") as calendar events.
 * The URLs are bearer credentials supplied by the caller; this layer only fetches, parses and caches.
 */
export class IcalCalendar {
  constructor(host) {
    this.host = host;
    this.cache = new Map();
    this.unsupported = 0;
    this.errors = [];
  }

  /** Normalized, de-duplicated, capped feed URLs. */
  feeds() {
    const out = [];
    for (const raw of this.host.urls() || []) {
      const url = normalizeFeedUrl(raw);
      if (url && !out.includes(url)) out.push(url);
      if (out.length >= MAX_FEEDS) break;
    }
    return out;
  }

  /** Raw feed text, cached briefly so one day-window does not refetch every feed. */
  async text(url) {
    const hit = this.cache.get(url);
    if (hit && Date.now() - hit.at < FEED_TTL_MS) return hit.text;
    const r = await this.host.http({ url, method: "GET" });
    const text = typeof r?.text === "string" ? r.text : "";
    if (r?.status !== 200 || !/BEGIN:VCALENDAR/i.test(text)) throw new Error(`iCal ${r?.status || 0} ${url.replace(/\/private-[^/]+/, "/private-***")}`);
    this.cache.set(url, { at: Date.now(), text });
    return text;
  }

  /**
   * Events overlapping `[from, to)`, tagged with `calendar` (feed name) so the shared skip filter applies.
   * A failing feed is reported through `errors` and does not drop the others.
   */
  async events(from, to, skip = new Set()) {
    this.errors = [];
    let unsupported = 0;
    const out = [];
    for (const url of this.feeds()) {
      let parsed;
      try {
        parsed = parseIcal(await this.text(url), { from, to });
      } catch (e) {
        this.errors.push(String(e?.message || e));
        continue;
      }
      unsupported += parsed.unsupported;
      const name = parsed.calendar || "iCal";
      for (const e of parsed.events) {
        if (skip.has(name) || skip.has(e.calendar)) continue;
        out.push({ ...e, calendar: e.calendar || name });
      }
    }
    this.unsupported = unsupported;
    if (this.errors.length && !out.length) throw new Error(this.errors.join("\n"));
    return out;
  }

  /** Clear cached feed text (used when the user edits the URL list). */
  reset() {
    this.cache.clear();
    this.unsupported = 0;
    this.errors = [];
  }
}

/** Split the secret-stored URL blob into raw lines (validation happens in `feeds()`). */
export function feedLinesFromSecret(value) {
  return splitLines(String(value || "")).map((line) => line.trim()).filter(Boolean);
}
