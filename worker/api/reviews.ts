import { json, SETTINGS_KEY, type Handler, type StoredSettings } from "../lib/env";
import { KV_GOOGLE, KV_GOOGLE_REVIEWS, toPublicReviews } from "../lib/google";
import { accessToken, ACCOUNTS, type Connection } from "./admin/google";

/** Public: Google rating + latest reviews for the home page, when the owner has switched it on. Cached 6 h. */
export const onRequestGet: Handler = async ({ env }) => {
  const hidden = json({ show: false }, 200, { "cache-control": "public, max-age=300" });
  const stored = await env.SETTINGS.get<StoredSettings>(SETTINGS_KEY, "json");
  if ((stored?.data as { showGoogleReviews?: boolean } | null)?.showGoogleReviews !== true) return hidden;

  const cached = await env.SETTINGS.get(KV_GOOGLE_REVIEWS);
  if (cached)
    return new Response(cached, {
      headers: { "content-type": "application/json", "cache-control": "public, max-age=600" },
    });

  let payload: Record<string, unknown> = { show: true, rating: null, count: 0, reviews: [] };
  let ttl = 600; // retry failures after 10 minutes
  try {
    const conn = await env.SETTINGS.get<Connection>(KV_GOOGLE, "json");
    if (conn?.location && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET) {
      const token = await accessToken(env, conn);
      const h = { authorization: `Bearer ${token}` };
      let account = conn.location.account;
      if (!account) {
        const acc = await fetch(ACCOUNTS, { headers: h });
        account = ((await acc.json()) as { accounts?: { name: string }[] }).accounts?.[0]?.name;
      }
      if (account) {
        const res = await fetch(
          `https://mybusiness.googleapis.com/v4/${account}/${conn.location.name}/reviews?pageSize=20`,
          {
            headers: h,
          },
        );
        if (res.ok) {
          payload = { show: true, ...toPublicReviews(await res.json()) };
          ttl = 6 * 3600;
        } else console.warn("google reviews", res.status, await res.text());
      }
    }
  } catch (e) {
    console.warn("google reviews failed", e);
  }
  const body = JSON.stringify(payload);
  await env.SETTINGS.put(KV_GOOGLE_REVIEWS, body, { expirationTtl: ttl });
  return new Response(body, {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=600" },
  });
};
