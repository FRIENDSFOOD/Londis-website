import {
  captionFor,
  CHANNELS,
  newPost,
  SRC_NAME,
  srcToChannel,
  trackedLink,
  validatePost,
  type Channel,
  type ChannelResult,
  type ChannelStats,
  type MktPost,
} from "../../src/config/marketing";
import { isDealBiz, type DealBiz } from "../../src/config/deals";
import { requireAdmin, requireDealsAdmin } from "../lib/access";
import { json, sameOrigin, type Env, type Handler } from "../lib/env";
import { decryptToken, encryptToken } from "../lib/google";
import { googleReady, publishGooglePost } from "./admin/google";

/** Marketing: one post → Google, Facebook, Instagram, TikTok (+ WhatsApp by hand), with results. */

const GRAPH = "https://graph.facebook.com/v25.0";
const TT = "https://open.tiktokapis.com/v2";
const now = () => new Date().toISOString();
const gbiz = (b: DealBiz) => (b === "londis" ? null : b);

const bizParam = (request: Request) => {
  const b = new URL(request.url).searchParams.get("b");
  return isDealBiz(b) ? b : null;
};

/* ---------- storage ---------- */

async function getPost(env: Env, id: string): Promise<MktPost | null> {
  const row = await env.DB!.prepare("SELECT data FROM mkt_posts WHERE id = ?").bind(id).first<{ data: string }>();
  return row ? (JSON.parse(row.data) as MktPost) : null;
}
async function putPost(env: Env, p: MktPost) {
  p.updatedAt = now();
  await env
    .DB!.prepare(
      `INSERT INTO mkt_posts (id, biz, status, scheduled_at, created_at, updated_at, data) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET status = excluded.status, scheduled_at = excluded.scheduled_at, updated_at = excluded.updated_at, data = excluded.data`,
    )
    .bind(p.id, p.biz, p.status, p.scheduledAt || null, p.createdAt, p.updatedAt, JSON.stringify(p))
    .run();
}

const imgKey = (id: string) => `mkt:img:${id}`;
const imgUrl = (id: string) => `https://friendsfood.co.uk/api/mkt-image?id=${id}`;

/* ---------- social connections ---------- */

type MetaPage = { id: string; name: string; token: string; ig?: { id: string; username: string } | null };
type MetaConn = { pages: MetaPage[]; by: string; at: string };
type BizMap = { facebook?: string; instagram?: string };
type TikTokConn = {
  openId: string;
  name: string;
  access: string;
  refresh: string;
  expiresAt: number;
  refreshExpiresAt: number;
  by: string;
  at: string;
};

const metaReady = (env: Env) => !!(env.META_APP_ID && env.META_APP_SECRET);
const ttReady = (env: Env) => !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET);
const getMeta = (env: Env) => env.SETTINGS.get<MetaConn>("social:meta", "json");
const getMap = async (env: Env, b: DealBiz) => (await env.SETTINGS.get<BizMap>(`social:map:${b}`, "json")) ?? {};
const getTT = (env: Env, b: DealBiz) => env.SETTINGS.get<TikTokConn>(`social:tiktok:${b}`, "json");

async function pageFor(env: Env, b: DealBiz, kind: "facebook" | "instagram") {
  const [meta, map] = await Promise.all([getMeta(env), getMap(env, b)]);
  if (!meta || !metaReady(env)) return null;
  const page = meta.pages.find((p) => (kind === "facebook" ? p.id === map.facebook : p.ig?.id === map.instagram));
  if (!page) return null;
  return { ...page, token: await decryptToken(page.token, env.META_APP_SECRET!) };
}

async function ttToken(env: Env, b: DealBiz): Promise<{ token: string; conn: TikTokConn } | null> {
  const conn = await getTT(env, b);
  if (!conn || !ttReady(env)) return null;
  if (Date.now() < conn.expiresAt - 120_000) return { token: await decryptToken(conn.access, env.TIKTOK_CLIENT_SECRET!), conn };
  const res = await fetch(`${TT}/oauth/token/`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: env.TIKTOK_CLIENT_KEY!,
      client_secret: env.TIKTOK_CLIENT_SECRET!,
      grant_type: "refresh_token",
      refresh_token: await decryptToken(conn.refresh, env.TIKTOK_CLIENT_SECRET!),
    }),
  });
  const t = (await res.json().catch(() => ({}))) as { access_token?: string; refresh_token?: string; expires_in?: number; refresh_expires_in?: number };
  if (!t.access_token) return null;
  const next: TikTokConn = {
    ...conn,
    access: await encryptToken(t.access_token, env.TIKTOK_CLIENT_SECRET!),
    refresh: t.refresh_token ? await encryptToken(t.refresh_token, env.TIKTOK_CLIENT_SECRET!) : conn.refresh,
    expiresAt: Date.now() + (t.expires_in ?? 86400) * 1000,
    refreshExpiresAt: t.refresh_expires_in ? Date.now() + t.refresh_expires_in * 1000 : conn.refreshExpiresAt,
  };
  await env.SETTINGS.put(`social:tiktok:${b}`, JSON.stringify(next));
  return { token: t.access_token, conn: next };
}

async function graphError(res: Response) {
  const b = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return b.error?.message || `${res.status} ${res.statusText}`;
}

/* ---------- publishing ---------- */

async function publishTo(env: Env, p: MktPost, c: Channel): Promise<ChannelResult> {
  const at = now();
  const fail = (error: string): ChannelResult => ({ state: "error", error, at });
  try {
    if (c === "whatsapp") return { state: "manual", at };

    if (c === "google") {
      const r = await publishGooglePost(env, gbiz(p.biz), {
        kind: p.googleKind,
        summary: captionFor(p, "google"),
        button: p.withLink ? "LEARN_MORE" : "NONE",
        url: p.withLink ? trackedLink(p, "google") : "",
        title: p.offerTitle,
        start: p.offerStart,
        end: p.offerEnd,
        imageUrl: p.image ? imgUrl(p.image) : "",
      } as never);
      return r.ok ? { state: "ok", id: r.name, url: r.url, at } : fail(r.error);
    }

    if (c === "facebook") {
      const page = await pageFor(env, p.biz, "facebook");
      if (!page) return fail("Facebook isn't connected for this business.");
      const res = p.image
        ? await fetch(`${GRAPH}/${page.id}/photos`, {
            method: "POST",
            body: new URLSearchParams({ url: imgUrl(p.image), caption: captionFor(p, "facebook"), access_token: page.token }),
          })
        : await fetch(`${GRAPH}/${page.id}/feed`, {
            method: "POST",
            body: new URLSearchParams({ message: captionFor(p, "facebook"), access_token: page.token }),
          });
      if (!res.ok) return fail(await graphError(res));
      const b = (await res.json()) as { id: string; post_id?: string };
      const id = b.post_id ?? b.id;
      return { state: "ok", id, url: `https://www.facebook.com/${id}`, at };
    }

    if (c === "instagram") {
      const page = await pageFor(env, p.biz, "instagram");
      if (!page?.ig) return fail("Instagram isn't connected for this business.");
      const create = await fetch(`${GRAPH}/${page.ig.id}/media`, {
        method: "POST",
        body: new URLSearchParams({ image_url: imgUrl(p.image), caption: captionFor(p, "instagram"), access_token: page.token }),
      });
      if (!create.ok) return fail(await graphError(create));
      const { id: container } = (await create.json()) as { id: string };
      for (let i = 0; i < 6; i++) {
        const s = (await (await fetch(`${GRAPH}/${container}?fields=status_code&access_token=${page.token}`)).json().catch(() => ({}))) as {
          status_code?: string;
        };
        if (s.status_code === "FINISHED") break;
        if (s.status_code === "ERROR") return fail("Instagram couldn't process the picture (use a JPEG, 4:5 to 1.91:1).");
        await new Promise((r) => setTimeout(r, 1500));
      }
      const pub = await fetch(`${GRAPH}/${page.ig.id}/media_publish`, {
        method: "POST",
        body: new URLSearchParams({ creation_id: container, access_token: page.token }),
      });
      if (!pub.ok) return fail(await graphError(pub));
      const { id } = (await pub.json()) as { id: string };
      const link = (await (await fetch(`${GRAPH}/${id}?fields=permalink&access_token=${page.token}`)).json().catch(() => ({}))) as {
        permalink?: string;
      };
      return { state: "ok", id, url: link.permalink ?? "", at };
    }

    if (c === "tiktok") {
      const t = await ttToken(env, p.biz);
      if (!t) return fail("TikTok isn't connected for this business.");
      const caption = captionFor(p, "tiktok");
      const res = await fetch(`${TT}/post/publish/content/init/`, {
        method: "POST",
        headers: { authorization: `Bearer ${t.token}`, "content-type": "application/json; charset=UTF-8" },
        body: JSON.stringify({
          post_info: { title: p.text.slice(0, 85), description: caption.slice(0, 3900) },
          source_info: { source: "PULL_FROM_URL", photo_cover_index: 0, photo_images: [imgUrl(p.image)] },
          post_mode: "MEDIA_UPLOAD",
          media_type: "PHOTO",
        }),
      });
      const b = (await res.json().catch(() => ({}))) as { data?: { publish_id?: string }; error?: { code?: string; message?: string } };
      if (!res.ok || !b.data?.publish_id || (b.error?.code && b.error.code !== "ok"))
        return fail(b.error?.message || b.error?.code || `TikTok error ${res.status}`);
      return { state: "inbox", id: b.data.publish_id, at };
    }
  } catch (e) {
    return fail((e as Error).message);
  }
  return fail("Unknown channel");
}

async function publish(env: Env, p: MktPost) {
  p.status = "publishing";
  await putPost(env, p);
  for (const c of p.channels) {
    if (p.results[c] && p.results[c]!.state !== "error") continue; // already sent: never post twice
    p.results[c] = await publishTo(env, p, c);
  }
  const states = p.channels.map((c) => p.results[c]?.state);
  const good = states.filter((s) => s && s !== "error").length;
  p.status = good === states.length ? "done" : good ? "partial" : "failed";
  p.scheduledAt = "";
  await putPost(env, p);
  return p;
}

/* ---------- results ---------- */

const num = (v: unknown) => (typeof v === "number" ? v : undefined);

async function statsFor(env: Env, p: MktPost, c: Channel): Promise<ChannelStats | null> {
  const r = p.results[c];
  if (!r?.id) return null;
  const at = now();
  try {
    if (c === "facebook") {
      const page = await pageFor(env, p.biz, "facebook");
      if (!page) return null;
      const out: ChannelStats = { at };
      for (const [metric, key] of [
        ["post_total_media_view_unique", "reach"],
        ["post_media_view", "views"],
      ] as const) {
        const res = await fetch(`${GRAPH}/${r.id}/insights?metric=${metric}&access_token=${page.token}`);
        if (res.ok) {
          const b = (await res.json()) as { data?: { values?: { value?: number }[] }[] };
          out[key] = num(b.data?.[0]?.values?.[0]?.value);
        }
      }
      const e = (await (
        await fetch(`${GRAPH}/${r.id}?fields=reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares&access_token=${page.token}`)
      ).json().catch(() => ({}))) as {
        reactions?: { summary?: { total_count?: number } };
        comments?: { summary?: { total_count?: number } };
        shares?: { count?: number };
      };
      out.likes = num(e.reactions?.summary?.total_count);
      out.comments = num(e.comments?.summary?.total_count);
      out.shares = num(e.shares?.count) ?? 0;
      return out;
    }
    if (c === "instagram") {
      const page = await pageFor(env, p.biz, "instagram");
      if (!page) return null;
      const res = await fetch(`${GRAPH}/${r.id}/insights?metric=reach,views,likes,comments,shares,saved&access_token=${page.token}`);
      if (!res.ok) return { at, note: await graphError(res) };
      const b = (await res.json()) as { data?: { name: string; values?: { value?: number }[]; total_value?: { value?: number } }[] };
      const v = (n: string) => {
        const m = b.data?.find((x) => x.name === n);
        return num(m?.values?.[0]?.value ?? m?.total_value?.value);
      };
      return { at, reach: v("reach"), views: v("views"), likes: v("likes"), comments: v("comments"), shares: v("shares"), saves: v("saved") };
    }
    if (c === "tiktok") {
      const t = await ttToken(env, p.biz);
      if (!t) return null;
      const st = (await (
        await fetch(`${TT}/post/publish/status/fetch/`, {
          method: "POST",
          headers: { authorization: `Bearer ${t.token}`, "content-type": "application/json; charset=UTF-8" },
          body: JSON.stringify({ publish_id: r.id }),
        })
      ).json().catch(() => ({}))) as { data?: { status?: string; publicaly_available_post_id?: (string | number)[] } };
      const ids = (st.data?.publicaly_available_post_id ?? []).map(String);
      if (!ids.length) return { at, note: st.data?.status === "SEND_TO_USER_INBOX" ? "Waiting for you to finish it in the TikTok app" : "Not public yet" };
      const q = (await (
        await fetch(`${TT}/video/query/?fields=id,view_count,like_count,comment_count,share_count,share_url`, {
          method: "POST",
          headers: { authorization: `Bearer ${t.token}`, "content-type": "application/json; charset=UTF-8" },
          body: JSON.stringify({ filters: { video_ids: ids.slice(0, 20) } }),
        })
      ).json().catch(() => ({}))) as {
        data?: { videos?: { view_count?: number; like_count?: number; comment_count?: number; share_count?: number; share_url?: string }[] };
      };
      const vids = q.data?.videos ?? [];
      if (vids[0]?.share_url && !r.url) r.url = vids[0].share_url;
      const sum = (k: "view_count" | "like_count" | "comment_count" | "share_count") => vids.reduce((a, x) => a + (x[k] ?? 0), 0);
      return { at, views: sum("view_count"), likes: sum("like_count"), comments: sum("comment_count"), shares: sum("share_count") };
    }
    if (c === "google") return { at, note: "Google doesn't share views per post. See website visitors from this post, and Visitors → Google." };
  } catch (e) {
    return { at, note: (e as Error).message };
  }
  return null;
}

async function refreshStats(env: Env, p: MktPost) {
  for (const c of p.channels) {
    const s = await statsFor(env, p, c);
    if (s) p.stats[c] = s;
  }
  await putPost(env, p);
  return p;
}

async function clicksFor(env: Env, biz: DealBiz, sinceDay: string) {
  const rows = await env
    .DB!.prepare("SELECT post_id, source, SUM(visitors) AS v FROM mkt_clicks WHERE biz = ? AND day >= ? GROUP BY post_id, source")
    .bind(biz, sinceDay)
    .all<{ post_id: string; source: string; v: number }>();
  const out: Record<string, Partial<Record<Channel, number>>> = {};
  for (const r of rows.results ?? []) {
    const c = srcToChannel(r.source);
    if (!c) continue;
    (out[r.post_id] ??= {})[c] = r.v;
  }
  return out;
}

/* ---------- admin API ---------- */

const NO_DB = () => json({ error: "Database not available" }, 500);

async function guard(request: Request, env: Env) {
  const biz = bizParam(request);
  if (!biz) return { error: json({ error: "Unknown business" }, 404) };
  const auth = await requireDealsAdmin(request, env, biz);
  if (!auth.ok) return { error: json({ error: auth.error }, auth.status) };
  if (!env.DB) return { error: NO_DB() };
  if (request.method !== "GET" && !sameOrigin(request)) return { error: json({ error: "Forbidden" }, 403) };
  return { biz, email: auth.email };
}

export const list: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const rows = await env
    .DB!.prepare("SELECT data FROM mkt_posts WHERE biz = ? ORDER BY created_at DESC LIMIT 150")
    .bind(g.biz)
    .all<{ data: string }>();
  const clicks = await clicksFor(env, g.biz, "2000-01-01");
  const posts = (rows.results ?? []).map((r) => {
    const p = JSON.parse(r.data) as MktPost;
    return { ...p, clicks: clicks[p.id] ?? {} };
  });
  return json({ posts });
};

/** Save a draft (new or edited). Published posts can't be edited. */
export const save: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const v = validatePost(await request.json().catch(() => null));
  if (!v.ok) return json({ error: v.error }, 422);
  if (v.value.biz !== g.biz) return json({ error: "Wrong business" }, 422);
  const before = await getPost(env, v.value.id);
  if (before && before.biz !== g.biz) return json({ error: "Not found" }, 404);
  if (before && !["draft", "scheduled", "failed"].includes(before.status))
    return json({ error: "This post has already gone out — make a copy to change it." }, 409);
  const p: MktPost = {
    ...(before ?? { ...newPost(g.biz), createdAt: now(), createdBy: g.email }),
    ...v.value,
    status: "draft",
    scheduledAt: "",
    approvedBy: "",
  };
  if (before?.status === "failed") p.results = {};
  await putPost(env, p);
  return json({ post: p });
};

/** Approve: publish now, or at the scheduled time. */
export const approve: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const { id, at } = (await request.json().catch(() => ({}))) as { id?: string; at?: string };
  const p = id ? await getPost(env, id) : null;
  if (!p || p.biz !== g.biz) return json({ error: "Not found" }, 404);
  if (!["draft", "failed", "partial", "scheduled"].includes(p.status)) return json({ error: "Already published" }, 409);
  p.approvedBy = g.email;
  if (at) {
    const t = Date.parse(at);
    if (Number.isNaN(t) || t < Date.now() - 60_000) return json({ error: "Choose a time in the future." }, 422);
    if (t > Date.now() + 120 * 86400_000) return json({ error: "Schedule within the next 4 months." }, 422);
    p.status = "scheduled";
    p.scheduledAt = new Date(t).toISOString();
    await putPost(env, p);
    return json({ post: p });
  }
  return json({ post: await publish(env, p) });
};

export const cancel: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const { id } = (await request.json().catch(() => ({}))) as { id?: string };
  const p = id ? await getPost(env, id) : null;
  if (!p || p.biz !== g.biz) return json({ error: "Not found" }, 404);
  if (p.status !== "scheduled") return json({ error: "Not scheduled" }, 409);
  p.status = "draft";
  p.scheduledAt = "";
  await putPost(env, p);
  return json({ post: p });
};

/** Removes the post from this list (posts already on Facebook/Google etc. stay there). */
export const remove: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const { id } = (await request.json().catch(() => ({}))) as { id?: string };
  const p = id ? await getPost(env, id) : null;
  if (!p || p.biz !== g.biz) return json({ error: "Not found" }, 404);
  await env.DB!.prepare("DELETE FROM mkt_posts WHERE id = ?").bind(p.id).run();
  if (p.image) await env.SETTINGS.delete(imgKey(p.image));
  return json({ ok: true });
};

export const refresh: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const { id } = (await request.json().catch(() => ({}))) as { id?: string };
  const p = id ? await getPost(env, id) : null;
  if (!p || p.biz !== g.biz) return json({ error: "Not found" }, 404);
  return json({ post: await refreshStats(env, p) });
};

/** Totals per platform for the Results page. */
export const results: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const days = Math.min(365, Math.max(7, Number(new URL(request.url).searchParams.get("days")) || 30));
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const rows = await env
    .DB!.prepare("SELECT data FROM mkt_posts WHERE biz = ? AND created_at >= ? AND status IN ('done','partial')")
    .bind(g.biz, since)
    .all<{ data: string }>();
  const clicks = await clicksFor(env, g.biz, since.slice(0, 10));
  const totals: Record<string, { posts: number; reach: number; views: number; likes: number; comments: number; shares: number; visitors: number }> = {};
  const posts = (rows.results ?? []).map((r) => JSON.parse(r.data) as MktPost);
  for (const c of CHANNELS) totals[c] = { posts: 0, reach: 0, views: 0, likes: 0, comments: 0, shares: 0, visitors: 0 };
  for (const p of posts)
    for (const c of p.channels) {
      const t = totals[c];
      if (p.results[c]?.state === "error") continue;
      t.posts++;
      const s = p.stats[c];
      t.reach += s?.reach ?? 0;
      t.views += s?.views ?? 0;
      t.likes += s?.likes ?? 0;
      t.comments += s?.comments ?? 0;
      t.shares += s?.shares ?? 0;
      t.visitors += clicks[p.id]?.[c] ?? 0;
    }
  return json({
    days,
    totals,
    posts: posts.map((p) => ({ id: p.id, text: p.text.slice(0, 120), image: p.image, createdAt: p.createdAt, channels: p.channels, stats: p.stats, results: p.results, clicks: clicks[p.id] ?? {} })),
  });
};

/* ---------- images ---------- */

export const imageGet: Handler = async ({ request, env }) => {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!/^[a-z0-9]{8,32}$/.test(id)) return json({ error: "Not found" }, 404);
  const v = await env.SETTINGS.get(imgKey(id), "arrayBuffer");
  if (!v) return json({ error: "Not found" }, 404);
  return new Response(v, {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
};

export const imagePut: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const buf = new Uint8Array(await request.arrayBuffer());
  if (buf.length < 5_000) return json({ error: "Picture is too small." }, 422);
  if (buf.length > 4 * 1024 * 1024) return json({ error: "Picture is too big (max 4 MB)." }, 413);
  if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) return json({ error: "Send a JPEG picture." }, 415);
  const id = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await env.SETTINGS.put(imgKey(id), buf);
  return json({ image: id, url: imgUrl(id) });
};

/* ---------- channels: status, connect, choose page ---------- */

export const channels: Handler = async ({ request, env }) => {
  const g = await guard(request, env);
  if ("error" in g) return g.error!;
  const [meta, map, tt, google] = await Promise.all([getMeta(env), getMap(env, g.biz), getTT(env, g.biz), googleReady(env, gbiz(g.biz))]);
  const fb = meta?.pages.find((p) => p.id === map.facebook);
  const ig = meta?.pages.find((p) => p.ig?.id === map.instagram)?.ig;
  return json({
    google: { connected: google },
    facebook: {
      configured: metaReady(env),
      connected: !!fb,
      name: fb?.name ?? "",
      pages: (meta?.pages ?? []).map((p) => ({ id: p.id, name: p.name, ig: p.ig ?? null })),
      by: meta?.by ?? "",
    },
    instagram: { configured: metaReady(env), connected: !!ig, name: ig ? `@${ig.username}` : "" },
    tiktok: { configured: ttReady(env), connected: !!tt, name: tt?.name ?? "" },
    whatsapp: { connected: true, manual: true },
  });
};

/** Owner: choose which Facebook Page / Instagram account belongs to this business. */
export const choosePage: Handler = async ({ request, env }) => {
  const biz = bizParam(request);
  if (!biz) return json({ error: "Unknown business" }, 404);
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const { pageId } = (await request.json().catch(() => ({}))) as { pageId?: string | null };
  const meta = await getMeta(env);
  if (!pageId) {
    await env.SETTINGS.delete(`social:map:${biz}`);
    return json({ ok: true });
  }
  const page = meta?.pages.find((p) => p.id === pageId);
  if (!page) return json({ error: "Unknown page" }, 422);
  await env.SETTINGS.put(`social:map:${biz}`, JSON.stringify({ facebook: page.id, instagram: page.ig?.id }));
  return json({ ok: true });
};

const back = (request: Request, biz: string, msg: string) =>
  Response.redirect(`${new URL(request.url).origin}/admin?${biz === "londis" ? "" : `b=${biz}&`}tab=marketing&view=channels&m=${encodeURIComponent(msg)}`, 302);

/** Owner: start "Connect Facebook & Instagram". */
export const metaStart: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!metaReady(env)) return json({ error: "The Facebook app isn't set up yet." }, 409);
  const biz = bizParam(request) ?? "londis";
  const state = crypto.randomUUID();
  await env.SETTINGS.put(`social:state:${state}`, JSON.stringify({ biz, by: auth.email, kind: "meta" }), { expirationTtl: 900 });
  const u = new URL("https://www.facebook.com/v25.0/dialog/oauth");
  u.searchParams.set("client_id", env.META_APP_ID!);
  u.searchParams.set("redirect_uri", `${new URL(request.url).origin}/api/admin/social/meta/callback`);
  u.searchParams.set("state", state);
  u.searchParams.set(
    "scope",
    "pages_show_list,pages_read_engagement,pages_manage_posts,read_insights,instagram_basic,instagram_content_publish,instagram_manage_insights,business_management",
  );
  return Response.redirect(u.toString(), 302);
};

export const metaCallback: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const q = new URL(request.url).searchParams;
  const st = await env.SETTINGS.get<{ biz: string; by: string; kind: string }>(`social:state:${q.get("state")}`, "json");
  if (!st || st.kind !== "meta" || st.by !== auth.email) return json({ error: "This sign-in link expired — try again." }, 400);
  await env.SETTINGS.delete(`social:state:${q.get("state")}`);
  if (!q.get("code")) return back(request, st.biz, "Facebook connection was cancelled.");
  const redirect = `${new URL(request.url).origin}/api/admin/social/meta/callback`;
  const tok = (await (
    await fetch(
      `${GRAPH}/oauth/access_token?${new URLSearchParams({ client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, redirect_uri: redirect, code: q.get("code")! })}`,
    )
  ).json()) as { access_token?: string };
  if (!tok.access_token) return back(request, st.biz, "Facebook didn't give access. Try again.");
  const long = (await (
    await fetch(
      `${GRAPH}/oauth/access_token?${new URLSearchParams({ grant_type: "fb_exchange_token", client_id: env.META_APP_ID!, client_secret: env.META_APP_SECRET!, fb_exchange_token: tok.access_token })}`,
    )
  ).json()) as { access_token?: string };
  const user = long.access_token ?? tok.access_token;
  const pages = (await (
    await fetch(`${GRAPH}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&limit=50&access_token=${user}`)
  ).json()) as { data?: { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username: string } }[] };
  const list: MetaPage[] = [];
  for (const p of pages.data ?? [])
    list.push({
      id: p.id,
      name: p.name,
      token: await encryptToken(p.access_token, env.META_APP_SECRET!),
      ig: p.instagram_business_account ? { id: p.instagram_business_account.id, username: p.instagram_business_account.username } : null,
    });
  if (!list.length) return back(request, st.biz, "No Facebook Pages found on that account.");
  await env.SETTINGS.put("social:meta", JSON.stringify({ pages: list, by: auth.email, at: now() } satisfies MetaConn));
  return back(request, st.biz, `Connected ${list.length} Facebook Page${list.length > 1 ? "s" : ""}. Now choose the page for each business.`);
};

export const metaDisconnect: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  await env.SETTINGS.delete("social:meta");
  for (const b of ["londis", "western", "nrp"]) await env.SETTINGS.delete(`social:map:${b}`);
  return json({ ok: true });
};

export const tiktokStart: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!ttReady(env)) return json({ error: "The TikTok app isn't set up yet." }, 409);
  const biz = bizParam(request) ?? "londis";
  const state = crypto.randomUUID();
  await env.SETTINGS.put(`social:state:${state}`, JSON.stringify({ biz, by: auth.email, kind: "tiktok" }), { expirationTtl: 900 });
  const u = new URL("https://www.tiktok.com/v2/auth/authorize/");
  u.searchParams.set("client_key", env.TIKTOK_CLIENT_KEY!);
  u.searchParams.set("scope", "user.info.basic,video.upload,video.list");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("redirect_uri", `${new URL(request.url).origin}/api/admin/social/tiktok/callback`);
  u.searchParams.set("state", state);
  return Response.redirect(u.toString(), 302);
};

export const tiktokCallback: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const q = new URL(request.url).searchParams;
  const st = await env.SETTINGS.get<{ biz: DealBiz; by: string; kind: string }>(`social:state:${q.get("state")}`, "json");
  if (!st || st.kind !== "tiktok" || st.by !== auth.email) return json({ error: "This sign-in link expired — try again." }, 400);
  await env.SETTINGS.delete(`social:state:${q.get("state")}`);
  if (!q.get("code")) return back(request, st.biz, "TikTok connection was cancelled.");
  const res = await fetch(`${TT}/oauth/token/`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: env.TIKTOK_CLIENT_KEY!,
      client_secret: env.TIKTOK_CLIENT_SECRET!,
      code: q.get("code")!,
      grant_type: "authorization_code",
      redirect_uri: `${new URL(request.url).origin}/api/admin/social/tiktok/callback`,
    }),
  });
  const t = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    open_id?: string;
    expires_in?: number;
    refresh_expires_in?: number;
  };
  if (!t.access_token || !t.refresh_token) return back(request, st.biz, "TikTok didn't give access. Try again.");
  const info = (await (
    await fetch(`${TT}/user/info/?fields=display_name`, { headers: { authorization: `Bearer ${t.access_token}` } })
  ).json().catch(() => ({}))) as { data?: { user?: { display_name?: string } } };
  const conn: TikTokConn = {
    openId: t.open_id ?? "",
    name: info.data?.user?.display_name ?? "TikTok account",
    access: await encryptToken(t.access_token, env.TIKTOK_CLIENT_SECRET!),
    refresh: await encryptToken(t.refresh_token, env.TIKTOK_CLIENT_SECRET!),
    expiresAt: Date.now() + (t.expires_in ?? 86400) * 1000,
    refreshExpiresAt: Date.now() + (t.refresh_expires_in ?? 365 * 86400) * 1000,
    by: auth.email,
    at: now(),
  };
  await env.SETTINGS.put(`social:tiktok:${st.biz}`, JSON.stringify(conn));
  return back(request, st.biz, `TikTok connected: ${conn.name}`);
};

export const tiktokDisconnect: Handler = async ({ request, env }) => {
  const biz = bizParam(request);
  if (!biz) return json({ error: "Unknown business" }, 404);
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  await env.SETTINGS.delete(`social:tiktok:${biz}`);
  return json({ ok: true });
};

/* ---------- website visitors from posts ---------- */

/** Called by the visit counters when a page is opened from a tracked post link (?p=…&src=…). */
export async function recordPostVisit(env: Env, biz: DealBiz, q: unknown, hash: string, day: string): Promise<string | null> {
  if (!env.DB || typeof q !== "string" || q.length > 300) return null;
  const sp = new URLSearchParams(q.startsWith("?") ? q.slice(1) : q);
  const src = sp.get("src") ?? "";
  const pid = sp.get("p") ?? "";
  if (!SRC_NAME[src]) return null;
  if (/^[a-z0-9]{8,32}$/.test(pid)) {
    const row = await env.DB.prepare("SELECT biz FROM mkt_posts WHERE id = ?").bind(pid).first<{ biz: string }>().catch(() => null);
    if (row?.biz === biz) {
      const seen = await env.DB.prepare("INSERT OR IGNORE INTO mkt_seen (day, post_id, hash) VALUES (?, ?, ?)").bind(day, pid, hash).run();
      if ((seen.meta?.changes ?? 0) > 0)
        await env.DB.prepare(
          `INSERT INTO mkt_clicks (biz, post_id, source, day, visitors) VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(biz, post_id, source, day) DO UPDATE SET visitors = visitors + 1`,
        )
          .bind(biz, pid, src, day)
          .run();
    }
  }
  return SRC_NAME[src];
}

/* ---------- scheduled work (every 10 minutes) ---------- */

export async function runScheduled(env: Env) {
  if (!env.DB) return;
  const due = await env.DB.prepare("SELECT data FROM mkt_posts WHERE status = 'scheduled' AND scheduled_at <= ? ORDER BY scheduled_at LIMIT 5")
    .bind(now())
    .all<{ data: string }>();
  for (const r of due.results ?? []) await publish(env, JSON.parse(r.data) as MktPost).catch((e) => console.error("mkt publish", e));
  // Once an hour: refresh results for posts from the last 30 days
  if (new Date().getUTCMinutes() < 10) {
    const since = new Date(Date.now() - 30 * 86400_000).toISOString();
    const rows = await env.DB.prepare(
      "SELECT data FROM mkt_posts WHERE status IN ('done','partial') AND created_at >= ? ORDER BY updated_at LIMIT 12",
    )
      .bind(since)
      .all<{ data: string }>();
    for (const r of rows.results ?? []) await refreshStats(env, JSON.parse(r.data) as MktPost).catch(() => undefined);
  }
  await env.DB.prepare("DELETE FROM mkt_seen WHERE day < ?").bind(new Date(Date.now() - 2 * 86400_000).toISOString().slice(0, 10)).run();
}
