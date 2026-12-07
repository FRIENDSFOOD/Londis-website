import { site, type DayHours, type SeasonalHours } from "../../../src/config/site";
import { requireAdmin, requireBizAdmin } from "../../lib/access";
import { BUSINESSES, isBizId, type BizId } from "../../../src/config/businesses";
import { json, sameOrigin, SETTINGS_KEY, type Env, type Handler, type StoredSettings } from "../../lib/env";
import {
  INSIGHT_METRICS,
  toInsightDays,
  type InsightDay,
  KV_GOOGLE_REVIEWS,
  decryptToken,
  encryptToken,
  GOOGLE_SCOPE,
  KV_GOOGLE,
  KV_GOOGLE_SYNC,
  kvState,
  londonToday,
  toRegularHours,
  toSpecialHours,
  buildLocalPost,
  toAdminPosts,
  sniffImage,
  kvPostImage,
  type PostInput,
  type RawLocalPost,
} from "../../lib/google";

/** Admin: connect the shop's Google Business Profile and push opening hours to it. */

export type Location = { name: string; title: string; address?: string; account?: string };
export type Connection = {
  token: string; // encrypted refresh token
  connectedBy: string;
  connectedAt: string;
  location?: Location;
  choices?: Location[];
  lookupError?: string; // why no Business Profile was found (shown in the admin)
};
export type SyncResult = { ok: boolean; at: string; error?: string; by?: string };

export const ACCOUNTS = "https://mybusinessaccountmanagement.googleapis.com/v1/accounts";
const INFO = "https://mybusinessbusinessinformation.googleapis.com/v1";

const configured = (env: Env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const redirectUri = (request: Request) => `${new URL(request.url).origin}/api/admin/google/callback`;
const backToAdmin = (request: Request, result: string) =>
  Response.redirect(`${new URL(request.url).origin}/admin?tab=hours&google=${encodeURIComponent(result)}`, 302);

async function googleError(res: Response) {
  try {
    const body = (await res.json()) as { error?: { message?: string } | string; error_description?: string };
    const e = typeof body.error === "string" ? body.error_description || body.error : body.error?.message;
    return `${res.status}: ${e || res.statusText}`;
  } catch {
    return `${res.status}: ${res.statusText}`;
  }
}

export async function accessToken(env: Env, conn: Connection) {
  const refresh = await decryptToken(conn.token, env.GOOGLE_CLIENT_SECRET!);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      refresh_token: refresh,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Google sign-in expired — please reconnect (${await googleError(res)})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function listLocations(token: string): Promise<Location[]> {
  const h = { authorization: `Bearer ${token}` };
  const acc = await fetch(ACCOUNTS, { headers: h });
  if (!acc.ok) throw new Error(`Couldn't read Google accounts (${await googleError(acc)})`);
  const { accounts = [] } = (await acc.json()) as { accounts?: { name: string }[] };
  if (!accounts.length)
    throw new Error(
      "This Google account doesn't manage any Business Profile. Sign in with the account that owns or manages the shop on Google.",
    );
  const out: Location[] = [];
  const errors: string[] = [];
  for (const a of accounts.slice(0, 20)) {
    const r = await fetch(`${INFO}/${a.name}/locations?readMask=name,title,storefrontAddress&pageSize=100`, {
      headers: h,
    });
    if (!r.ok) {
      errors.push(`Couldn't read locations (${await googleError(r)})`);
      continue;
    }
    const { locations = [] } = (await r.json()) as {
      locations?: {
        name: string;
        title: string;
        storefrontAddress?: { addressLines?: string[]; postalCode?: string };
      }[];
    };
    for (const l of locations)
      out.push({
        account: a.name,
        name: l.name,
        title: l.title,
        address: [...(l.storefrontAddress?.addressLines ?? []), l.storefrontAddress?.postalCode]
          .filter(Boolean)
          .join(", "),
      });
  }
  if (!out.length && errors.length) throw new Error(errors[0]);
  return out;
}

/** Looks up the Business Profiles again and saves the result (+ first sync when there's exactly one). */
async function findLocations(env: Env, conn: Connection, accessTok: string, by: string) {
  let locations: Location[] = [];
  let lookupError: string | undefined;
  try {
    locations = await listLocations(accessTok);
    if (!locations.length) lookupError = "No Business Profile found for this Google account.";
  } catch (e) {
    lookupError = (e as Error).message;
  }
  const next: Connection = {
    token: conn.token,
    connectedBy: conn.connectedBy,
    connectedAt: conn.connectedAt,
    ...(locations.length === 1 ? { location: locations[0] } : { choices: locations }),
    ...(lookupError ? { lookupError } : {}),
  };
  await env.SETTINGS.put(KV_GOOGLE, JSON.stringify(next));
  await env.SETTINGS.delete(KV_GOOGLE_REVIEWS);
  const sync = next.location ? await syncHoursToGoogle(env, by) : null;
  return { conn: next, sync };
}

/** Sends the saved weekly + special hours to Google. Records the result for the admin page. */
export async function syncHoursToGoogle(env: Env, by: string): Promise<SyncResult | null> {
  if (!configured(env)) return null;
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!conn?.location) return null;
  const stored = await env.SETTINGS.get<StoredSettings>(SETTINGS_KEY, "json");
  const data = (stored?.data ?? {}) as { hours?: DayHours[]; seasonalHours?: SeasonalHours[] };
  const hours = data.hours ?? (site.hours as DayHours[]);
  const seasonal = stored?.data ? (data.seasonalHours ?? []) : []; // never push the built-in examples
  let result: SyncResult;
  try {
    const token = await accessToken(env, conn);
    const res = await fetch(`${INFO}/${conn.location.name}?updateMask=regularHours,specialHours`, {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        regularHours: toRegularHours(hours),
        specialHours: toSpecialHours(seasonal, londonToday()),
      }),
    });
    result = res.ok
      ? { ok: true, at: new Date().toISOString(), by }
      : { ok: false, at: new Date().toISOString(), by, error: await googleError(res) };
  } catch (e) {
    result = { ok: false, at: new Date().toISOString(), by, error: (e as Error).message };
  }
  await env.SETTINGS.put(KV_GOOGLE_SYNC, JSON.stringify(result));
  return result;
}

const admin =
  (fn: (ctx: { request: Request; env: Env; email: string }) => Promise<Response>): Handler =>
  async ({ request, env }) => {
    const auth = await requireAdmin(request, env);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    if (request.method !== "GET" && !sameOrigin(request)) return json({ error: "Forbidden" }, 403);
    return fn({ request, env, email: auth.email });
  };

/** Status for the admin card. */
export const status = admin(async ({ env }) => {
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  const last = await env.SETTINGS.get<SyncResult>(KV_GOOGLE_SYNC, "json");
  return json({
    configured: configured(env),
    connected: !!conn,
    connectedBy: conn?.connectedBy ?? null,
    location: conn?.location ?? null,
    choices: conn?.location ? [] : (conn?.choices ?? []),
    lookupError: conn?.location ? null : (conn?.lookupError ?? null),
    lastSync: last,
  });
});

/** Starts Google sign-in (full-page navigation from the admin). */
export const connect = admin(async ({ request, env }) => {
  if (!configured(env)) return backToAdmin(request, "not-configured");
  const state = crypto.randomUUID();
  await env.SETTINGS.put(kvState(state), "1", { expirationTtl: 600 });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri(request),
    response_type: "code",
    scope: GOOGLE_SCOPE,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  }).toString();
  return Response.redirect(url.toString(), 302);
});

/** Google sends the admin back here after sign-in. */
export const callback = admin(async ({ request, env, email }) => {
  const u = new URL(request.url);
  const state = u.searchParams.get("state") || "";
  const code = u.searchParams.get("code");
  if (!state || !(await env.SETTINGS.get(kvState(state)))) return backToAdmin(request, "expired");
  await env.SETTINGS.delete(kvState(state));
  if (!code) return backToAdmin(request, "cancelled");

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID!,
      client_secret: env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri(request),
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) return backToAdmin(request, "error");
  const tok = (await res.json()) as { access_token: string; refresh_token?: string };
  if (!tok.refresh_token) return backToAdmin(request, "no-refresh");

  const base: Connection = {
    token: await encryptToken(tok.refresh_token, env.GOOGLE_CLIENT_SECRET!),
    connectedBy: email,
    connectedAt: new Date().toISOString(),
  };
  const { conn } = await findLocations(env, base, tok.access_token, email);
  return backToAdmin(request, conn.location ? "connected" : conn.choices?.length ? "choose" : "no-locations");
});

/** Picks which Business Profile to update when the Google account has several. */
export const chooseLocation = admin(async ({ request, env, email }) => {
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!conn) return json({ error: "Not connected" }, 409);
  const body = (await request.json().catch(() => ({}))) as { name?: string };
  const pick = conn.choices?.find((c) => c.name === body.name);
  if (!pick) return json({ error: "Unknown location" }, 422);
  await env.SETTINGS.put(
    KV_GOOGLE,
    JSON.stringify({ ...conn, location: pick, choices: undefined, lookupError: undefined }),
  );
  await env.SETTINGS.delete(KV_GOOGLE_REVIEWS);
  const sync = await syncHoursToGoogle(env, email);
  return json({ ok: true, location: pick, sync });
});

/** "Search again": looks up the Business Profile again with the saved Google access. */
export const refreshLocations = admin(async ({ env, email }) => {
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!conn) return json({ error: "Not connected" }, 409);
  let tok: string;
  try {
    tok = await accessToken(env, conn);
  } catch (e) {
    return json({ error: (e as Error).message }, 502);
  }
  const r = await findLocations(env, conn, tok, email);
  return json({
    found: r.conn.location ? 1 : (r.conn.choices?.length ?? 0),
    error: r.conn.lookupError ?? null,
    sync: r.sync,
  });
});

/** Sends the current hours to Google now. */
export const syncNow = admin(async ({ env, email }) => {
  const r = await syncHoursToGoogle(env, email);
  if (!r) return json({ error: "Google Business Profile is not connected" }, 409);
  return json(r, r.ok ? 200 : 502);
});

/** Disconnects and revokes Google access. */
export const disconnect = admin(async ({ env }) => {
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (conn && configured(env)) {
    try {
      const refresh = await decryptToken(conn.token, env.GOOGLE_CLIENT_SECRET!);
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(refresh)}`, { method: "POST" });
    } catch {
      // still remove locally
    }
  }
  await env.SETTINGS.delete(KV_GOOGLE);
  await env.SETTINGS.delete(KV_GOOGLE_SYNC);
  await env.SETTINGS.delete(KV_GOOGLE_REVIEWS);
  return json({ ok: true });
});

const PERF = "https://businessprofileperformance.googleapis.com/v1";

/** Google access for Londis (biz = null) or one of the other businesses on the same Google account. */
const gadmin =
  (fn: (ctx: { request: Request; env: Env; email: string; biz: BizId | null }) => Promise<Response>): Handler =>
  async ({ request, env }) => {
    const b = new URL(request.url).searchParams.get("b");
    const biz = isBizId(b) ? b : null;
    if (b && !biz) return json({ error: "Unknown business" }, 404);
    const auth = biz ? await requireBizAdmin(request, env, biz) : await requireAdmin(request, env);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    if (request.method !== "GET" && !sameOrigin(request)) return json({ error: "Forbidden" }, 403);
    return fn({ request, env, email: auth.email, biz });
  };

export const kvBizLocation = (biz: BizId) => `google:bizloc:${biz}`;

/** Finds a business's profile among the ones the connected Google account manages (remembered once found). */
async function bizLocation(env: Env, token: string, biz: BizId): Promise<Location> {
  const cached = await env.SETTINGS.get<Location>(kvBizLocation(biz), "json");
  if (cached) return cached;
  const want = BUSINESSES[biz].googleTitle.trim().toLowerCase();
  const found = (await listLocations(token)).find((l) => l.title.trim().toLowerCase() === want);
  if (!found)
    throw new Error(
      `Couldn't find the "${BUSINESSES[biz].googleTitle}" profile on the connected Google account. It must be managed by the same Google account as Londis.`,
    );
  await env.SETTINGS.put(kvBizLocation(biz), JSON.stringify(found));
  return found;
}

async function googleBase(env: Env, biz: BizId | null): Promise<{ token: string; base: string } | null> {
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!configured(env) || !conn) return null;
  if (!biz && !conn.location) return null;
  const token = await accessToken(env, conn);
  const loc = biz ? await bizLocation(env, token, biz) : conn.location!;
  let account = loc.account;
  if (!account) {
    const acc = await fetch(ACCOUNTS, { headers: { authorization: `Bearer ${token}` } });
    account = ((await acc.json()) as { accounts?: { name: string }[] }).accounts?.[0]?.name;
  }
  if (!account) throw new Error("No Google Business account found");
  return { token, base: `${account}/${loc.name}` };
}

const NOT_CONNECTED = (biz: BizId | null) =>
  json(
    {
      error: biz
        ? "Google isn't connected yet. The main admin connects it once on the Londis Hours page — it then works for every business."
        : "Connect Google on the Hours page first.",
    },
    409,
  );

/** How people found and used the shop on Google Search & Maps (cached 6 hours). */
export const insights = gadmin(async ({ request, env, biz }) => {
  const days = Math.min(180, Math.max(7, Number(new URL(request.url).searchParams.get("days")) || 30));
  const cacheKey = biz ? `google:insights:${biz}:${days}` : `google:insights:${days}`;
  const cached = await env.SETTINGS.get(cacheKey);
  if (cached) return new Response(cached, { headers: { "content-type": "application/json" } });

  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!configured(env) || !conn || (!biz && !conn.location)) return NOT_CONNECTED(biz);
  const token = await accessToken(env, conn);
  const h = { authorization: `Bearer ${token}` };
  const location = biz ? await bizLocation(env, token, biz) : conn.location!;

  // Google's numbers arrive a few days late, so the range ends 3 days ago.
  const end = new Date(Date.now() - 3 * 86400000);
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const q = new URLSearchParams();
  for (const m of INSIGHT_METRICS) q.append("dailyMetrics", m);
  const put = (p: string, d: Date) => {
    q.set(`${p}.year`, String(d.getUTCFullYear()));
    q.set(`${p}.month`, String(d.getUTCMonth() + 1));
    q.set(`${p}.day`, String(d.getUTCDate()));
  };
  put("dailyRange.startDate", start);
  put("dailyRange.endDate", end);
  const res = await fetch(`${PERF}/${location.name}:fetchMultiDailyMetricsTimeSeries?${q}`, { headers: h });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  const series = toInsightDays(await res.json());

  // Top search terms people used to find the shop (last full month).
  let keywords: { term: string; count: string }[] = [];
  try {
    const now = new Date();
    const m = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    const kq = new URLSearchParams({
      "monthlyRange.startMonth.year": String(m.getUTCFullYear()),
      "monthlyRange.startMonth.month": String(m.getUTCMonth() + 1),
      "monthlyRange.endMonth.year": String(m.getUTCFullYear()),
      "monthlyRange.endMonth.month": String(m.getUTCMonth() + 1),
      pageSize: "10",
    });
    const kr = await fetch(`${PERF}/${location.name}/searchkeywords/impressions/monthly?${kq}`, { headers: h });
    if (kr.ok) {
      const kb = (await kr.json()) as {
        searchKeywordsCounts?: { searchKeyword: string; insightsValue?: { value?: string; threshold?: string } }[];
      };
      keywords = (kb.searchKeywordsCounts ?? []).map((k) => ({
        term: k.searchKeyword,
        count: k.insightsValue?.value ?? `under ${k.insightsValue?.threshold ?? "15"}`,
      }));
    }
  } catch {
    // keywords are optional
  }

  const total = (k: keyof Omit<InsightDay, "day">) => series.reduce((a, d) => a + d[k], 0);
  const body = JSON.stringify({
    days,
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
    totals: {
      views: total("search") + total("maps"),
      search: total("search"),
      maps: total("maps"),
      calls: total("calls"),
      directions: total("directions"),
      website: total("website"),
    },
    series,
    keywords,
  });
  await env.SETTINGS.put(cacheKey, body, { expirationTtl: 6 * 3600 });
  return new Response(body, { headers: { "content-type": "application/json" } });
});

/* ---------- Reviews: read and reply (Google My Business v4) ---------- */

const V4 = "https://mybusiness.googleapis.com/v4";
const STAR: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

/** Latest reviews with any replies, for the admin. */
export const reviewsList = gadmin(async ({ env, biz }) => {
  const ctx = await googleBase(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const { token, base } = ctx;
  const res = await fetch(`${V4}/${base}/reviews?pageSize=30&orderBy=updateTime%20desc`, {
    headers: { authorization: `Bearer ${token}` },
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  const b = (await res.json()) as {
    averageRating?: number;
    totalReviewCount?: number;
    reviews?: {
      name: string;
      reviewer?: { displayName?: string; isAnonymous?: boolean };
      starRating?: string;
      comment?: string;
      createTime?: string;
      reviewReply?: { comment?: string; updateTime?: string };
    }[];
  };
  let linkClicks = 0;
  if (env.DB) {
    const r = await env.DB.prepare(
      "SELECT COALESCE(SUM(views),0) AS n FROM visit_pages WHERE path=? AND day >= date('now','-30 day')",
    )
      .bind(biz ? `review-link-${biz}` : "review-link")
      .first<{ n: number }>();
    linkClicks = r?.n ?? 0;
  }
  return json({
    rating: b.averageRating ?? null,
    count: b.totalReviewCount ?? 0,
    linkClicks,
    reviews: (b.reviews ?? []).map((r) => ({
      name: r.name,
      author: r.reviewer?.isAnonymous ? "Google user" : (r.reviewer?.displayName ?? "Google user"),
      stars: STAR[r.starRating ?? ""] ?? 0,
      comment: (r.comment ?? "").split("(Translated by Google)")[0].trim(),
      date: r.createTime ?? "",
      reply: r.reviewReply?.comment ? { comment: r.reviewReply.comment, date: r.reviewReply.updateTime ?? "" } : null,
    })),
  });
});

/** Posts, edits (comment) or removes (empty comment) the shop's public reply to one review. */
export const reviewReply = gadmin(async ({ request, env, biz }) => {
  const ctx = await googleBase(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const body = (await request.json().catch(() => ({}))) as { name?: string; comment?: string };
  const { token, base } = ctx;
  const name = String(body.name ?? "");
  if (!name.startsWith(`${base}/reviews/`) || !/^[\w/-]+$/.test(name)) return json({ error: "Unknown review" }, 422);
  const comment = String(body.comment ?? "").trim();
  if (comment.length > 4000) return json({ error: "Reply is too long (max 4,000 characters)" }, 422);
  const res = await fetch(`${V4}/${name}/reply`, {
    method: comment ? "PUT" : "DELETE",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    ...(comment ? { body: JSON.stringify({ comment }) } : {}),
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  await env.SETTINGS.delete(KV_GOOGLE_REVIEWS);
  return json({ ok: true });
});

/* ---------- Google posts ---------- */

/** Latest posts on the shop's Google profile. */
export const postsList = gadmin(async ({ env, biz }) => {
  const ctx = await googleBase(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const res = await fetch(`${V4}/${ctx.base}/localPosts?pageSize=20`, {
    headers: { authorization: `Bearer ${ctx.token}` },
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  const b = (await res.json()) as { localPosts?: RawLocalPost[] };
  return json({ posts: toAdminPosts(b.localPosts) });
});

/** Publishes a new post (update, offer or event) on Google. */
export const postCreate = gadmin(async ({ request, env, biz }) => {
  const ctx = await googleBase(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const input = (await request.json().catch(() => ({}))) as PostInput;
  if (input.imageUrl) {
    // Only photos uploaded through the admin (served from our own domain) can be attached.
    const origin = new URL(request.url).origin;
    if (!String(input.imageUrl).startsWith(`${origin}/api/post-image?id=`)) return json({ error: "Bad image link." }, 422);
  }
  let body;
  try {
    body = buildLocalPost(input, londonToday());
  } catch (e) {
    return json({ error: (e as Error).message }, 422);
  }
  const res = await fetch(`${V4}/${ctx.base}/localPosts`, {
    method: "POST",
    headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  const post = (await res.json()) as RawLocalPost;
  return json({ ok: true, post: toAdminPosts([post])[0] });
});

/** Deletes one post from Google. */
export const postDelete = gadmin(async ({ request, env, biz }) => {
  const ctx = await googleBase(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const { name } = (await request.json().catch(() => ({}))) as { name?: string };
  const n = String(name ?? "");
  if (!n.startsWith(`${ctx.base}/localPosts/`) || !/^[\w/-]+$/.test(n)) return json({ error: "Unknown post" }, 422);
  const res = await fetch(`${V4}/${n}`, { method: "DELETE", headers: { authorization: `Bearer ${ctx.token}` } });
  if (!res.ok && res.status !== 404) return json({ error: await googleError(res) }, 502);
  return json({ ok: true });
});

/** Uploads a photo for a post. Kept 30 days at a public, unguessable link so Google can fetch it. */
export const postImageUpload = gadmin(async ({ request, env }) => {
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length < 10_240) return json({ error: "Photo is too small — use a photo at least 250 × 250 pixels." }, 422);
  if (buf.length > 5 * 1024 * 1024) return json({ error: "Photo is too big (max 5 MB)." }, 422);
  const type = sniffImage(buf);
  if (!type) return json({ error: "Use a JPG or PNG photo." }, 422);
  const id = crypto.randomUUID();
  await env.SETTINGS.put(kvPostImage(id), buf, { expirationTtl: 30 * 86400, metadata: { type } });
  return json({ url: `${new URL(request.url).origin}/api/post-image?id=${id}` });
});

/** Western Local / NRP: send the saved weekly + holiday hours to that business's Google profile. */
export async function syncBizHoursToGoogle(
  env: Env,
  biz: BizId,
  s: { hours: { day: string; closed?: boolean; periods: { open: string; close: string }[] }[]; seasonalHours: SeasonalHours[] },
  by: string,
  /** New Google profile description to send as well (only when it changed) */
  description?: string,
): Promise<SyncResult | null> {
  if (!configured(env)) return null;
  const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
  if (!conn) return null;
  let result: SyncResult;
  try {
    const token = await accessToken(env, conn);
    const loc = await bizLocation(env, token, biz);
    // One entry per opening period (e.g. NRP's lunch break gives two a day)
    const flat: DayHours[] = s.hours.flatMap((d) =>
      d.closed ? [] : d.periods.map((p) => ({ day: d.day, open: p.open, close: p.close })),
    );
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESSES[biz].timeZone }).format(new Date());
    const mask = ["regularHours", "specialHours", ...(description ? ["profile.description"] : [])].join(",");
    const res = await fetch(`${INFO}/${loc.name}?updateMask=${mask}`, {
      method: "PATCH",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        regularHours: toRegularHours(flat),
        specialHours: toSpecialHours(s.seasonalHours, today),
        ...(description ? { profile: { description } } : {}),
      }),
    });
    result = res.ok
      ? { ok: true, at: new Date().toISOString(), by }
      : { ok: false, at: new Date().toISOString(), by, error: await googleError(res) };
  } catch (e) {
    result = { ok: false, at: new Date().toISOString(), by, error: (e as Error).message };
  }
  await env.SETTINGS.put(`google:sync:${biz}`, JSON.stringify(result));
  return result;
}

/* ---------- Google profile: view + edit the main details, and photos ---------- */

async function profileCtx(env: Env, biz: BizId | null) {
  const ctx = await googleBase(env, biz);
  if (!ctx) return null;
  const locName = ctx.base.split("/").slice(2).join("/"); // locations/…
  return { ...ctx, locName };
}

type RawProfile = {
  title?: string;
  phoneNumbers?: { primaryPhone?: string; additionalPhones?: string[] };
  websiteUri?: string;
  profile?: { description?: string };
  categories?: { primaryCategory?: { displayName?: string }; additionalCategories?: { displayName?: string }[] };
  storefrontAddress?: { addressLines?: string[]; locality?: string; postalCode?: string; regionCode?: string };
  metadata?: { mapsUri?: string; newReviewUri?: string; hasPendingEdits?: boolean; hasVoiceOfMerchant?: boolean };
  openInfo?: { status?: string };
};
type RawMedia = {
  name: string;
  googleUrl?: string;
  thumbnailUrl?: string;
  createTime?: string;
  locationAssociation?: { category?: string };
  mediaFormat?: string;
};

export const PHOTO_CATEGORIES = ["COVER", "PROFILE", "EXTERIOR", "INTERIOR", "PRODUCT", "AT_WORK", "TEAMS", "ADDITIONAL"] as const;

/** The business's live Google profile (main details) and its photos. */
export const profileGet = gadmin(async ({ env, biz }) => {
  const ctx = await profileCtx(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const h = { authorization: `Bearer ${ctx.token}` };
  const mask = "title,phoneNumbers,websiteUri,profile,categories,storefrontAddress,metadata,openInfo";
  const [pr, mr] = await Promise.all([
    fetch(`${INFO}/${ctx.locName}?readMask=${mask}`, { headers: h }),
    fetch(`${V4}/${ctx.base}/media?pageSize=60`, { headers: h }),
  ]);
  if (!pr.ok) return json({ error: await googleError(pr) }, 502);
  const p = (await pr.json()) as RawProfile;
  const media = mr.ok ? (((await mr.json()) as { mediaItems?: RawMedia[] }).mediaItems ?? []) : [];
  return json({
    profile: {
      title: p.title ?? "",
      phone: p.phoneNumbers?.primaryPhone ?? "",
      website: p.websiteUri ?? "",
      description: p.profile?.description ?? "",
      primaryCategory: p.categories?.primaryCategory?.displayName ?? "",
      additionalCategories: (p.categories?.additionalCategories ?? []).map((c) => c.displayName ?? "").filter(Boolean),
      address: [...(p.storefrontAddress?.addressLines ?? []), p.storefrontAddress?.locality, p.storefrontAddress?.postalCode]
        .filter(Boolean)
        .join(", "),
      mapsUri: p.metadata?.mapsUri ?? "",
      reviewUri: p.metadata?.newReviewUri ?? "",
      pendingEdits: !!p.metadata?.hasPendingEdits,
      status: p.openInfo?.status ?? "",
    },
    photos: media
      .filter((m) => m.mediaFormat !== "VIDEO")
      .map((m) => ({
        name: m.name,
        url: m.googleUrl ?? "",
        thumb: m.thumbnailUrl ?? m.googleUrl ?? "",
        category: m.locationAssociation?.category ?? "",
        createdAt: m.createTime ?? "",
      })),
    mediaError: mr.ok ? null : await googleError(mr),
  });
});

/** Updates the description, main phone number and/or website on Google. */
export const profileUpdate = gadmin(async ({ request, env, biz }) => {
  const ctx = await profileCtx(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const b = (await request.json().catch(() => ({}))) as { description?: unknown; phone?: unknown; website?: unknown };
  const mask: string[] = [];
  const body: Record<string, unknown> = {};
  if (typeof b.description === "string") {
    const d = b.description.trim();
    if (d.length > 750) return json({ error: "Description is too long (max 750 characters)." }, 422);
    if (/https?:\/\/|www\./i.test(d)) return json({ error: "Google doesn't allow links in the description." }, 422);
    body.profile = { description: d };
    mask.push("profile.description");
  }
  if (typeof b.phone === "string") {
    const ph = b.phone.trim();
    if (!/^\+?[\d\s()-]{6,25}$/.test(ph)) return json({ error: "Phone number doesn't look right." }, 422);
    body.phoneNumbers = { primaryPhone: ph };
    mask.push("phoneNumbers.primaryPhone");
  }
  if (typeof b.website === "string") {
    const w = b.website.trim();
    if (w && !/^https:\/\/[^\s<>"]+$/.test(w)) return json({ error: "Website must start with https://" }, 422);
    body.websiteUri = w;
    mask.push("websiteUri");
  }
  if (!mask.length) return json({ error: "Nothing to update" }, 422);
  const res = await fetch(`${INFO}/${ctx.locName}?updateMask=${mask.join(",")}`, {
    method: "PATCH",
    headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  return json({ ok: true });
});

/** Adds a photo (uploaded through the admin first) to the Google profile. */
export const photoAdd = gadmin(async ({ request, env, biz }) => {
  const ctx = await profileCtx(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const b = (await request.json().catch(() => ({}))) as { url?: string; category?: string };
  const origin = new URL(request.url).origin;
  if (!String(b.url ?? "").startsWith(`${origin}/api/post-image?id=`)) return json({ error: "Bad photo link." }, 422);
  const category = (PHOTO_CATEGORIES as readonly string[]).includes(String(b.category)) ? b.category : "ADDITIONAL";
  const res = await fetch(`${V4}/${ctx.base}/media`, {
    method: "POST",
    headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
    body: JSON.stringify({ mediaFormat: "PHOTO", locationAssociation: { category }, sourceUrl: b.url }),
  });
  if (!res.ok) return json({ error: await googleError(res) }, 502);
  return json({ ok: true });
});

/** Removes one photo from the Google profile. */
export const photoDelete = gadmin(async ({ request, env, biz }) => {
  const ctx = await profileCtx(env, biz);
  if (!ctx) return NOT_CONNECTED(biz);
  const { name } = (await request.json().catch(() => ({}))) as { name?: string };
  const n = String(name ?? "");
  if (!n.startsWith(`${ctx.base}/media/`) || !/^[\w/-]+$/.test(n)) return json({ error: "Unknown photo" }, 422);
  const res = await fetch(`${V4}/${n}`, { method: "DELETE", headers: { authorization: `Bearer ${ctx.token}` } });
  if (!res.ok && res.status !== 404) return json({ error: await googleError(res) }, 502);
  return json({ ok: true });
});

/** Marketing: publish one post to a business's Google profile (Londis = null). */
export async function publishGooglePost(
  env: Env,
  biz: BizId | null,
  input: PostInput,
): Promise<{ ok: true; name: string; url: string } | { ok: false; error: string }> {
  try {
    const ctx = await googleBase(env, biz);
    if (!ctx) return { ok: false, error: "Google isn't connected yet (Londis → Hours & services → Connect Google)." };
    const body = buildLocalPost(input, londonToday());
    const res = await fetch(`${V4}/${ctx.base}/localPosts`, {
      method: "POST",
      headers: { authorization: `Bearer ${ctx.token}`, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) return { ok: false, error: await googleError(res) };
    const post = (await res.json()) as RawLocalPost;
    return { ok: true, name: post.name, url: post.searchUrl ?? "" };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Marketing: is Google connected (and does this business's profile resolve)? */
export async function googleReady(env: Env, biz: BizId | null) {
  try {
    return !!(await googleBase(env, biz));
  } catch {
    return false;
  }
}
