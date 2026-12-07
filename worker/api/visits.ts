import { json, type Env, type Handler } from "../lib/env";
import type { BizId } from "../../src/config/businesses";
import { recordPostVisit } from "./marketing";
import { addDays, isBot, isMobile, londonDay, pageOf, sha256, sourceOf } from "../lib/visits";

/**
 * Public: counts one page view (sent by the website, no cookies).
 * A visitor is recognised for one day only by a one-way hash of IP + browser + a random daily key
 * that is thrown away after two days, so nobody can be identified or tracked across days.
 */
export const onRequestPost: Handler = async ({ request, env }) => {
  const done = new Response(null, { status: 204 });
  if (!env.DB) return done;
  const ua = request.headers.get("user-agent") || "";
  if (isBot(ua)) return done;
  const origin = request.headers.get("origin");
  const host = new URL(request.url).hostname;
  if (origin && new URL(origin).hostname !== host) return done;

  const body = (await request.json().catch(() => ({}))) as { path?: unknown; ref?: unknown; q?: unknown };
  const day = londonDay();
  const path = pageOf(body.path);

  let salt = await env.SETTINGS.get(`visits:salt:${day}`);
  if (!salt) {
    salt = crypto.randomUUID();
    await env.SETTINGS.put(`visits:salt:${day}`, salt, { expirationTtl: 2 * 86400 });
  }
  const ip = request.headers.get("cf-connecting-ip") || "";
  const hash = (await sha256(`${salt}|${ip}|${ua}`)).slice(0, 32);

  const seen = await env.DB.prepare("INSERT OR IGNORE INTO visit_seen (day, hash) VALUES (?, ?)").bind(day, hash).run();
  const isNew = (seen.meta?.changes ?? 0) > 0 ? 1 : 0;
  const mobile = isNew && isMobile(ua) ? 1 : 0;
  const fromPost = await recordPostVisit(env, "londis", body.q, hash, day).catch(() => null);

  const stmts = [
    env.DB.prepare(
      `INSERT INTO visit_days (day, views, visitors, mobile) VALUES (?, 1, ?, ?)
       ON CONFLICT(day) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors, mobile = mobile + excluded.mobile`,
    ).bind(day, isNew, mobile),
    env.DB.prepare(
      `INSERT INTO visit_pages (day, path, views) VALUES (?, ?, 1)
       ON CONFLICT(day, path) DO UPDATE SET views = views + 1`,
    ).bind(day, path),
  ];
  if (isNew)
    stmts.push(
      env.DB.prepare(
        `INSERT INTO visit_sources (day, source, visitors) VALUES (?, ?, 1)
         ON CONFLICT(day, source) DO UPDATE SET visitors = visitors + 1`,
      ).bind(day, fromPost ?? sourceOf(body.ref, host)),
    );
  await env.DB.batch(stmts);
  return done;
};

/** Daily clean-up: forget visitor hashes after 2 days; keep daily totals for about 13 months. */
export async function purgeVisits(env: Env) {
  if (!env.DB) return;
  const today = londonDay();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM visit_seen WHERE day < ?").bind(addDays(today, -1)),
    env.DB.prepare("DELETE FROM visit_pages WHERE day < ?").bind(addDays(today, -400)),
    env.DB.prepare("DELETE FROM visit_sources WHERE day < ?").bind(addDays(today, -400)),
    env.DB.prepare("DELETE FROM visit_days WHERE day < ?").bind(addDays(today, -400)),
    env.DB.prepare("DELETE FROM biz_visit_seen WHERE day < ?").bind(addDays(today, -1)),
    env.DB.prepare("DELETE FROM biz_visit_sources WHERE day < ?").bind(addDays(today, -400)),
    env.DB.prepare("DELETE FROM biz_visit_days WHERE day < ?").bind(addDays(today, -400)),
  ]);
}

/** Public: one page view on the Western Local / NRP website (same cookieless method as above). */
export async function bizHit(request: Request, env: Env, biz: BizId): Promise<Response> {
  const done = new Response(null, { status: 204 });
  if (!env.DB || request.method !== "POST") return done;
  const ua = request.headers.get("user-agent") || "";
  if (isBot(ua)) return done;
  const body = (await request.json().catch(() => ({}))) as { ref?: unknown; q?: unknown };
  const day = londonDay();
  let salt = await env.SETTINGS.get(`visits:salt:${day}`);
  if (!salt) {
    salt = crypto.randomUUID();
    await env.SETTINGS.put(`visits:salt:${day}`, salt, { expirationTtl: 2 * 86400 });
  }
  // The old nrpagro.pages.dev address now 301-redirects; legacy forwarding it passes on the visitor's IP (only trusted from a Cloudflare Worker).
  const ip =
    (request.headers.get("cf-worker") && request.headers.get("x-visitor-ip")) || request.headers.get("cf-connecting-ip") || "";
  const hash = (await sha256(`${salt}|${biz}|${ip}|${ua}`)).slice(0, 32);
  const seen = await env.DB.prepare("INSERT OR IGNORE INTO biz_visit_seen (biz, day, hash) VALUES (?, ?, ?)")
    .bind(biz, day, hash)
    .run();
  const isNew = (seen.meta?.changes ?? 0) > 0 ? 1 : 0;
  const mobile = isNew && isMobile(ua) ? 1 : 0;
  const host = request.headers.get("x-visitor-host") || new URL(request.url).hostname;
  const fromPost = await recordPostVisit(env, biz, body.q, hash, day).catch(() => null);
  const stmts = [
    env.DB.prepare(
      `INSERT INTO biz_visit_days (biz, day, views, visitors, mobile) VALUES (?, ?, 1, ?, ?)
       ON CONFLICT(biz, day) DO UPDATE SET views = views + 1, visitors = visitors + excluded.visitors, mobile = mobile + excluded.mobile`,
    ).bind(biz, day, isNew, mobile),
  ];
  if (isNew)
    stmts.push(
      env.DB.prepare(
        `INSERT INTO biz_visit_sources (biz, day, source, visitors) VALUES (?, ?, ?, 1)
         ON CONFLICT(biz, day, source) DO UPDATE SET visitors = visitors + 1`,
      ).bind(biz, day, fromPost ?? sourceOf(body.ref, host)),
    );
  await env.DB.batch(stmts).catch(() => undefined);
  return done;
}
