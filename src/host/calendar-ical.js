import { parseIcal } from "../core/ical.js";
import { splitLines } from "../core/tokens.js";
import { t } from "../i18n/index.js";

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
    const cache = this.cache;
    const hit = cache.get(url);
    if (hit && Date.now() - hit.at < FEED_TTL_MS) return hit.text;
    const r = await this.host.http({ url, method: "GET" });
    const text = typeof r?.text === "string" ? r.text : "";
    if (r?.status !== 200 || !/BEGIN:VCALENDAR/i.test(text)) throw new Error("Invalid iCal response");
    if (cache === this.cache) cache.set(url, { at: Date.now(), text });
    return text;
  }

  /**
   * Events overlapping `[from, to)`, tagged with `calendar` (feed name) so the shared skip filter applies.
   * Return errors alongside events so a failed feed does not hide healthy ones.
   */
  async events(from, to, skip = new Set()) {
    const cache = this.cache;
    const errors = [];
    let unsupported = 0;
    const events = [];
    for (const [index, url] of this.feeds().entries()) {
      if (cache !== this.cache) break;
      let parsed;
      try {
        parsed = parseIcal(await this.text(url), { from, to });
      } catch {
        // The entire URL is a credential, and the transport error may include it.
        errors.push(t("plugin.ical_feed_failed", { v0: index + 1 }));
        continue;
      }
      unsupported += parsed.unsupported;
      const name = parsed.calendar || "iCal";
      for (const e of parsed.events) {
        if (skip.has(name) || skip.has(e.calendar)) continue;
        events.push({ ...e, calendar: e.calendar || name });
      }
    }
    if (cache === this.cache) this.unsupported = unsupported;
    return { events, errors };
  }

  /** Clear cached feed text (used when the user edits the URL list). */
  reset() {
    this.cache = new Map();
    this.unsupported = 0;
  }
}

/** Split the secret-stored URL blob into raw lines (validation happens in `feeds()`). */
export function feedLinesFromSecret(value) {
  return splitLines(String(value || "")).map((line) => line.trim()).filter(Boolean);
}
