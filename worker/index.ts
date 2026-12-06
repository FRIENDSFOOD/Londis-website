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
import { RETENTION_DAYS } from "./lib/careers";
import { json, type Env, type Handler } from "./lib/env";

type Method = "GET" | "PUT" | "POST" | "PATCH" | "DELETE";
type Route = Partial<Record<Method, Handler>>;

/** Exact paths, plus patterns with ":id" for single records. */
const routes: [string, Route][] = [
  ["/api/settings", { GET: publicSettings.onRequestGet }],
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
  ["/api/admin/google/disconnect", { POST: google.disconnect }],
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
    const { pathname } = new URL(request.url);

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

    return env.ASSETS.fetch(request);
  },

  /** Daily clean-up of old candidate records (see RETENTION_DAYS). */
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      adminCareers.purgeOldCandidates(env, RETENTION_DAYS).then((n) => console.log(`careers purge: ${n} removed`)),
    );
    ctx.waitUntil(visits.purgeVisits(env));
  },
} satisfies ExportedHandler<Env>;
