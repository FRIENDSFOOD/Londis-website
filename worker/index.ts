/**
 * Cloudflare Worker for the Londis Bath Lane website.
 * - /api/* routes are handled here (public settings, protected admin).
 * - Everything else is the built website in dist/, served by Cloudflare's static assets
 *   (single-page-app fallback and the headers in public/_headers are applied by Cloudflare).
 */
import * as publicSettings from "./api/settings";
import * as adminMe from "./api/admin/me";
import * as adminSettings from "./api/admin/settings";
import * as contact from "./api/contact";
import * as reviews from "./api/reviews";
import * as hygiene from "./api/hygiene";
import * as visits from "./api/visits";
import * as adminVisits from "./api/admin/visits";
import * as careers from "./api/careers";
import * as adminCareers from "./api/admin/careers";
import * as google from "./api/admin/google";
import * as biz from "./api/biz";
import * as deals from "./api/deals";
import * as mkt from "./api/marketing";
import { serveBizSite } from "./lib/bizSite";
import { bizForHost } from "../src/config/businesses";
import { RETENTION_DAYS } from "./lib/careers";
import { json, SETTINGS_KEY, type Env, type Handler, type StoredSettings } from "./lib/env";
import { shopJsonLd } from "./lib/seo";
import { kvPostImage } from "./lib/google";
import { londonDay } from "./lib/visits";
import { site, type DayHours, type SeasonalHours } from "../src/config/site";

type Method = "GET" | "PUT" | "POST" | "PATCH" | "DELETE";
type Route = Partial<Record<Method, Handler>>;

/** Exact paths, plus patterns with ":id" for single records. */
const routes: [string, Route][] = [
  ["/api/settings", { GET: publicSettings.onRequestGet }],
  ["/api/biz-settings", { GET: biz.publicGet }],
  ["/api/admin/biz", { GET: biz.adminGet, PUT: biz.adminPut }],
  ["/api/biz-media", { GET: biz.mediaGet }],
  ["/api/admin/biz-media", { PUT: biz.mediaPut }],
  ["/api/deals", { GET: deals.publicList }],
  ["/api/deal-image", { GET: deals.imageGet }],
  ["/api/admin/deals", { GET: deals.adminList, PUT: deals.adminSave }],
  ["/api/admin/deal-image", { PUT: deals.imagePut }],
  ["/api/admin/users", { GET: deals.usersGet, PUT: deals.usersPut }],
  ["/api/mkt-image", { GET: mkt.imageGet }],
  ["/api/admin/mkt-image", { PUT: mkt.imagePut }],
  ["/api/admin/mkt/posts", { GET: mkt.list, PUT: mkt.save }],
  ["/api/admin/mkt/approve", { POST: mkt.approve }],
  ["/api/admin/mkt/cancel", { POST: mkt.cancel }],
  ["/api/admin/mkt/delete", { POST: mkt.remove }],
  ["/api/admin/mkt/refresh", { POST: mkt.refresh }],
  ["/api/admin/mkt/results", { GET: mkt.results }],
  ["/api/admin/mkt/channels", { GET: mkt.channels, POST: mkt.choosePage }],
  ["/api/admin/social/meta/start", { GET: mkt.metaStart }],
  ["/api/admin/social/meta/callback", { GET: mkt.metaCallback }],
  ["/api/admin/social/meta/disconnect", { POST: mkt.metaDisconnect }],
  ["/api/admin/social/tiktok/start", { GET: mkt.tiktokStart }],
  ["/api/admin/social/tiktok/callback", { GET: mkt.tiktokCallback }],
  ["/api/admin/social/tiktok/disconnect", { POST: mkt.tiktokDisconnect }],
  ["/api/contact", { POST: contact.onRequestPost }],
  ["/api/google-reviews", { GET: reviews.onRequestGet }],
  ["/api/hygiene-rating", { GET: hygiene.onRequestGet }],
  ["/api/hit", { POST: visits.onRequestPost }],
  ["/api/admin/visits", { GET: adminVisits.onRequestGet }],
  [
    "/api/not-found",
    {
      POST: async ({ request }) => {
        const body = (await request.text().catch(() => "")).slice(0, 500);
        console.warn("404 page shown", body);
        return new Response(null, { status: 204 });
      },
    },
  ],
  ["/api/careers/vacancies", { GET: careers.listVacancies }],
  ["/api/careers/apply", { POST: careers.apply }],
  ["/api/admin/me", { GET: adminMe.onRequestGet }],
  ["/api/admin/settings", { GET: adminSettings.onRequestGet, PUT: adminSettings.onRequestPut }],
  ["/api/admin/candidates", { GET: adminCareers.listCandidates }],
  [
    "/api/admin/candidates/:id",
    { GET: adminCareers.getCandidate, PATCH: adminCareers.updateCandidate, DELETE: adminCareers.deleteCandidate },
  ],
  ["/api/admin/candidates/:id/cv", { GET: adminCareers.downloadCv }],
  ["/api/admin/vacancies", { GET: adminCareers.adminVacancies, POST: adminCareers.createVacancy }],
  ["/api/admin/google/status", { GET: google.status }],
  ["/api/admin/google/connect", { GET: google.connect }],
  ["/api/admin/google/callback", { GET: google.callback }],
  ["/api/admin/google/location", { POST: google.chooseLocation }],
  ["/api/admin/google/refresh", { POST: google.refreshLocations }],
  ["/api/admin/google/sync", { POST: google.syncNow }],
  ["/api/admin/google/insights", { GET: google.insights }],
  ["/api/admin/google/reviews", { GET: google.reviewsList }],
  ["/api/admin/google/reply", { POST: google.reviewReply }],
  ["/api/admin/google/disconnect", { POST: google.disconnect }],
  ["/api/admin/google/posts", { GET: google.postsList, POST: google.postCreate }],
  ["/api/admin/google/posts/delete", { POST: google.postDelete }],
  ["/api/admin/google/post-image", { POST: google.postImageUpload }],
  ["/api/admin/google/profile", { GET: google.profileGet, PATCH: google.profileUpdate }],
  ["/api/admin/google/photos", { POST: google.photoAdd }],
  ["/api/admin/google/photos/delete", { POST: google.photoDelete }],
  [
    "/api/post-image",
    {
      // Public on purpose: Google downloads post photos from here. Ids are random UUIDs; files expire after 30 days.
      GET: async ({ request, env }) => {
        const id = new URL(request.url).searchParams.get("id") ?? "";
        if (!/^[0-9a-f-]{36}$/.test(id)) return json({ error: "Not found" }, 404);
        const { value, metadata } = await env.SETTINGS.getWithMetadata<{ type?: string }>(kvPostImage(id), "arrayBuffer");
        if (!value) return json({ error: "Not found" }, 404);
        return new Response(value, {
          headers: {
            "content-type": metadata?.type === "image/png" ? "image/png" : "image/jpeg",
            "cache-control": "public, max-age=86400",
          },
        });
      },
    },
  ],
  ["/api/admin/vacancies/:id", { PUT: adminCareers.updateVacancy, DELETE: adminCareers.deleteVacancy }],
];

function match(pathname: string): { route: Route; params: Record<string, string> } | null {
  const parts = pathname.split("/");
  for (const [pattern, route] of routes) {
    const p = pattern.split("/");
    if (p.length !== parts.length) continue;
    const params: Record<string, string> = {};
    if (
      p.every((seg, i) =>
        seg.startsWith(":") ? /^\d{1,9}$/.test(parts[i]) && (params[seg.slice(1)] = parts[i]) : seg === parts[i],
      )
    )
      return { route, params };
  }
  return null;
}

const apiHeaders = {
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Western Local / NRP Agro websites (chosen by web address). Their admin lives in the main admin.
    const other = bizForHost(url.hostname);
    if (other) {
      if (pathname === "/api/hit") return visits.bizHit(request, env, other);
      if (pathname === "/api/hygiene-rating") return hygiene.bizHygiene(env, other);
      const shared = ["/api/biz-settings", "/api/biz-media", "/api/deals", "/api/deal-image", "/api/careers/vacancies", "/api/careers/apply"];
      if (pathname.startsWith("/api/") && !shared.includes(pathname)) return json({ error: "Not found" }, 404, apiHeaders);
      if (!shared.includes(pathname)) return serveBizSite(request, env, other);
    }

    if (pathname.startsWith("/api/")) {
      const found = match(pathname.replace(/\/+$/, ""));
      if (!found) return json({ error: "Not found" }, 404, apiHeaders);
      const { route, params } = found;
      const handler = route[request.method as Method];
      if (!handler)
        return json({ error: "Method not allowed" }, 405, { ...apiHeaders, allow: Object.keys(route).join(", ") });
      try {
        // Copy so headers are writable (Response.redirect() headers are immutable).
        const raw = await handler({ request, env, params });
        const res = new Response(raw.body, raw);
        for (const [k, v] of Object.entries(apiHeaders)) res.headers.set(k, v);
        return res;
      } catch (e) {
        console.error(e);
        return json({ error: "Server error" }, 500, apiHeaders);
      }
    }

    // Short link for review cards and QR codes: friendsfood.co.uk/review → Google "write a review".
    if (pathname.replace(/\/+$/, "") === "/review") {
      if (env.DB)
        await env.DB.prepare(
          `INSERT INTO visit_pages (day, path, views) VALUES (?, 'review-link', 1)
           ON CONFLICT(day, path) DO UPDATE SET views = views + 1`,
        )
          .bind(londonDay())
          .run()
          .catch(() => undefined);
      return new Response(null, {
        status: 302,
        headers: { location: site.googleReviewUrl, "cache-control": "no-store" },
      });
    }

    // Admin pages: serve them as the "Londis Admin" app, so "Add to Home Screen" installs the admin,
    // not the shop website. (Cloudflare Access has already checked the login before this runs.)
    if ((pathname === "/admin" || pathname.startsWith("/admin/")) && request.method === "GET") {
      const res = await env.ASSETS.fetch(request);
      if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
      const out = new HTMLRewriter()
        .on('link[rel="manifest"]', { element: (e) => void e.setAttribute("href", "/admin-app/manifest.webmanifest") })
        .on('link[rel="apple-touch-icon"]', { element: (e) => void e.setAttribute("href", "/admin-app/apple-touch-icon.png?v=2") })
        .on('meta[name="theme-color"]', { element: (e) => void e.setAttribute("content", "#0B0D0C") })
        .on("title", { element: (e) => void e.setInnerContent("Londis Admin") })
        .on("head", {
          element: (e) =>
            void e.append(
              '<meta name="robots" content="noindex, nofollow">' +
                '<meta name="apple-mobile-web-app-title" content="Londis Admin">' +
                '<meta name="apple-mobile-web-app-capable" content="yes">' +
                '<meta name="mobile-web-app-capable" content="yes">' +
                '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
              { html: true },
            ),
        })
        .transform(res);
      const r = new Response(out.body, out);
      r.headers.set("cache-control", "no-store");
      r.headers.set("x-robots-tag", "noindex, nofollow");
      return r;
    }

    // Home page: give Google the live opening hours (as saved in admin) in the page's structured data.
    if (pathname === "/" && request.method === "GET") {
      const res = await env.ASSETS.fetch(request);
      if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
      try {
        const stored = await env.SETTINGS.get<StoredSettings>(SETTINGS_KEY, "json");
        const data = (stored?.data ?? {}) as { hours?: DayHours[]; seasonalHours?: SeasonalHours[] };
        const ld = JSON.stringify(
          shopJsonLd(data.hours ?? site.hours, stored?.data ? (data.seasonalHours ?? []) : [], londonDay()),
        ).replace(/</g, "\\u003c");
        return new HTMLRewriter()
          .on('script[type="application/ld+json"]', {
            element(el) {
              el.setInnerContent(ld, { html: true });
            },
          })
          .transform(res);
      } catch {
        return res;
      }
    }

    return env.ASSETS.fetch(request);
  },

  /** Daily clean-up of old candidate records (see RETENTION_DAYS). */
  async scheduled(event, env, ctx) {
    if (event.cron === "*/10 * * * *") {
      ctx.waitUntil(mkt.runScheduled(env));
      return;
    }
    ctx.waitUntil(
      adminCareers.purgeOldCandidates(env, RETENTION_DAYS).then((n) => console.log(`careers purge: ${n} removed`)),
    );
    ctx.waitUntil(visits.purgeVisits(env));
  },
} satisfies ExportedHandler<Env>;
