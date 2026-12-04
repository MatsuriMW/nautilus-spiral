import { t } from "../i18n/index.js";
import { defaultHost } from "./desktop-adapter.js";

export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.readonly";

export class GoogleCalendar {
  constructor(host, runtimeHost = defaultHost) {
    this.host = host;
    this.runtimeHost = runtimeHost;
    this.access = null;
    this.cals = null;
  }

  connected() { return !!this.host.get("refresh"); }

  _refreshKey(crypto) {
    const os = this.runtimeHost.safeNode("os");
    const seed = (os?.hostname?.() || "") + (os?.homedir?.() || "") + (this.host.clientId() || "");
    return crypto.createHash("sha256").update(seed).digest();
  }

  _encryptRefresh(token) {
    const crypto = this.runtimeHost.safeNode("crypto");
    if (!crypto || !token) return token || "";
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this._refreshKey(crypto), iv);
    const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
    return "enc:" + Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
  }

  _decryptRefresh(stored) {
    if (!stored) return "";
    if (!stored.startsWith("enc:")) return stored;
    const crypto = this.runtimeHost.safeNode("crypto");
    if (!crypto) return "";
    try {
      const buf = Buffer.from(stored.slice(4), "base64");
      const iv = buf.subarray(0, 12), tag = buf.subarray(12, 28), data = buf.subarray(28);
      const decipher = crypto.createDecipheriv("aes-256-gcm", this._refreshKey(crypto), iv);
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    } catch { return ""; }
  }

  authUrl(redirect, challenge, state) {
    const q = new URLSearchParams({
      client_id: this.host.clientId(),
      redirect_uri: redirect,
      response_type: "code",
      scope: GOOGLE_SCOPE,
      code_challenge: challenge,
      code_challenge_method: "S256",
      access_type: "offline",
      prompt: "consent",
      state,
    });
    return "https://accounts.google.com/o/oauth2/v2/auth?" + q.toString();
  }

  async connect(timeout = 300) {
    if (!this.host.clientId() || !this.host.get("secret")) throw new Error(t("ai.fill_in_the_client_id"));
    const crypto = this.runtimeHost.safeNode("crypto"), http = this.runtimeHost.safeNode("http");
    if (!crypto || !http) throw new Error("Desktop OAuth requires Node crypto and http");
    const b64 = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const verifier = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(16));
    const challenge = b64(crypto.createHash("sha256").update(verifier).digest());
    const server = http.createServer();
    await new Promise((ok, bad) => { server.once("error", bad); server.listen(0, "127.0.0.1", ok); });
    const redirect = `http://127.0.0.1:${server.address().port}`;
    try {
      const code = await new Promise((ok, bad) => {
        const timer = setTimeout(() => bad(new Error(t("ai.waited_too_long_without_receiving"))), timeout * 1000);
        server.on("request", (req, res) => {
          const u = new URL(req.url, redirect);
          if (!u.searchParams.has("code") && !u.searchParams.has("error")) { res.writeHead(404); res.end(); return; }
          const good = u.searchParams.get("state") === state && u.searchParams.has("code");
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          res.end(`<!doctype html><meta charset="utf-8"><title>${t("ai.nautilus_spiral")}</title><body style="font:16px/1.6 -apple-system,sans-serif;text-align:center;padding-top:18vh">${good ? t("ai.connected_you_can_close_this") : t("ai.not_connected") + (u.searchParams.get("error") || t("ai.authorization_does_not_match")) + t("ai.go_back_to_obsidian_and")}</body>`);
          clearTimeout(timer);
          if (good) ok(u.searchParams.get("code"));
          else bad(new Error(u.searchParams.get("error") === "access_denied" ? t("ai.you_declined_authorization_in_the") : t("ai.authorization_does_not_match_1") + (u.searchParams.get("error") || t("ai.state_mismatch"))));
        });
        this.host.open(this.authUrl(redirect, challenge, state));
      });
      const r = await this.host.http({
        url: "https://oauth2.googleapis.com/token",
        method: "POST",
        contentType: "application/x-www-form-urlencoded",
        body: new URLSearchParams({
          client_id: this.host.clientId(),
          client_secret: this.host.get("secret"),
          code,
          code_verifier: verifier,
          grant_type: "authorization_code",
          redirect_uri: redirect,
        }).toString(),
      });
      if (r.status !== 200 || !r.json.refresh_token) throw new Error(t("ai.could_not_exchange_the_token") + ((r.json && (r.json.error_description || r.json.error)) || r.status));
      this.host.set("refresh", this._encryptRefresh(r.json.refresh_token));
      this.access = { token: r.json.access_token, until: Date.now() + (r.json.expires_in - 60) * 1000 };
      this.cals = null;
    } finally { server.close(); }
  }

  disconnect() { this.host.set("refresh", ""); this.access = null; this.cals = null; }

  async token() {
    if (this.access && Date.now() < this.access.until) return this.access.token;
    const refresh = this._decryptRefresh(this.host.get("refresh"));
    if (!refresh) throw new Error(t("ai.no_google_account_connected_yet"));
    const r = await this.host.http({
      url: "https://oauth2.googleapis.com/token",
      method: "POST",
      contentType: "application/x-www-form-urlencoded",
      body: new URLSearchParams({
        client_id: this.host.clientId(),
        client_secret: this.host.get("secret"),
        refresh_token: refresh,
        grant_type: "refresh_token",
      }).toString(),
    });
    if (r.status !== 200 || !r.json.access_token) {
      if (r.json && r.json.error === "invalid_grant") { this.host.set("refresh", ""); throw new Error(t("ai.google_authorization_has_expired_reconnect")); }
      throw new Error(t("ai.could_not_refresh_the_google") + ((r.json && (r.json.error_description || r.json.error)) || r.status));
    }
    this.access = { token: r.json.access_token, until: Date.now() + (r.json.expires_in - 60) * 1000 };
    return this.access.token;
  }

  async api(apiPath, params = {}) {
    const r = await this.host.http({
      url: `https://www.googleapis.com/calendar/v3${apiPath}?${new URLSearchParams(params).toString()}`,
      method: "GET",
      headers: { Authorization: "Bearer " + await this.token() },
    });
    if (r.status === 401) { this.access = null; throw new Error(t("ai.google_says_the_token_is")); }
    if (r.status !== 200) throw new Error(t("ai.google_calendar") + ((r.json && r.json.error && r.json.error.message) || r.status));
    return r.json;
  }

  async calendars() {
    if (this.cals && Date.now() - this.cals.at < 600e3) return this.cals.list;
    const list = [];
    let pageToken = "";
    do {
      const d = await this.api("/users/me/calendarList", { maxResults: "250", ...(pageToken ? { pageToken } : {}) });
      for (const c of d.items || []) list.push({ id: c.id, title: c.summaryOverride || c.summary || c.id, color: c.backgroundColor || "", primary: !!c.primary, shown: c.selected !== false && !c.hidden });
      pageToken = d.nextPageToken || "";
    } while (pageToken);
    this.cals = { at: Date.now(), list };
    return list;
  }

  async events(from, to, skip = new Set()) {
    const out = [];
    for (const cal of await this.calendars()) {
      if (!cal.shown || skip.has(cal.title)) continue;
      let pageToken = "";
      do {
        const d = await this.api(`/calendars/${encodeURIComponent(cal.id)}/events`, {
          timeMin: new Date(from).toISOString(),
          timeMax: new Date(to).toISOString(),
          singleEvents: "true",
          orderBy: "startTime",
          maxResults: "250",
          ...(pageToken ? { pageToken } : {}),
        });
        for (const e of d.items || []) { const x = GoogleCalendar.event(e, cal); if (x) out.push(x); }
        pageToken = d.nextPageToken || "";
      } while (pageToken);
    }
    return out;
  }

  static event(e, cal) {
    if (!e || e.status === "cancelled" || !e.start || !e.end) return null;
    if ((e.attendees || []).some((a) => a.self && a.responseStatus === "declined")) return null;
    const allDay = !!e.start.date;
    const at = (x) => (x.date ? new Date(x.date + "T00:00:00").getTime() : Date.parse(x.dateTime));
    const start = at(e.start), end = at(e.end);
    if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
    return {
      id: e.id || "",
      title: e.summary || "",
      start,
      end,
      allDay,
      calendar: cal.title,
      color: cal.color,
      location: e.location || "",
      url: e.htmlLink || "",
      source: "google",
    };
  }
}
