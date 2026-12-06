import { BUSINESSES, type BizId, type BizSettings, applyContent } from "../../src/config/businesses";
import { loadBiz } from "../api/biz";
import type { Env } from "./env";
import { londonDay } from "./visits";

/** Serves the Western Local / NRP Agro websites on their own web addresses. */

const HEADERS: Record<string, string> = {
  "content-security-policy":
    "default-src 'self'; script-src 'self' https://static.cloudflareinsights.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://ratings.food.gov.uk; font-src 'self'; connect-src 'self' https://cloudflareinsights.com; frame-src https://www.google.com https://maps.google.com https://challenges.cloudflare.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'; upgrade-insecure-requests",
  "strict-transport-security": "max-age=31536000; includeSubDomains",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
};

const DAY_URL = (d: string) => `https://schema.org/${d}`;

/** Structured data so Google shows the right name, address, phone and opening hours. */
export function bizJsonLd(id: BizId, s: BizSettings, origin: string) {
  const b = applyContent(id, s.content);
  const tel = s.phone.startsWith("+") ? s.phone : `${b.address.countryCode === "GB" ? "+44" : "+94"} ${s.phone.replace(/^0/, "")}`;
  return {
    "@context": "https://schema.org",
    "@type": b.schemaType,
    name: b.name,
    ...(b.legalName ? { legalName: b.legalName } : {}),
    description: b.about.en,
    ...(b.slogan?.en ? { slogan: b.slogan.en } : {}),
    url: `${origin}/`,
    telephone: tel,
    ...(s.email ? { email: s.email } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: b.address.lines[0],
      addressLocality: b.address.lines.slice(1).join(", "),
      postalCode: b.address.postcode,
      addressCountry: b.address.countryCode,
    },
    hasMap: b.mapsUrl,
    ...(s.content?.heroImage ? { image: `${origin}/api/biz-media?b=${id}&v=${s.content.heroImage}` } : {}),
    ...(b.socials.length ? { sameAs: b.socials.map((x) => x.url) } : {}),
    openingHoursSpecification: s.hours.flatMap((d) =>
      d.closed
        ? []
        : d.periods.map((p) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: DAY_URL(d.day),
            opens: p.open,
            closes: p.close === "00:00" ? "23:59" : p.close,
          })),
    ),
  };
}

export async function serveBizSite(request: Request, env: Env, id: BizId): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const b = BUSINESSES[id];

  if (path === "/robots.txt")
    return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${url.origin}/sitemap.xml\n`, {
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
    });
  if (path === "/sitemap.xml")
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${url.origin}/</loc><changefreq>weekly</changefreq></url>\n</urlset>\n`,
      { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } },
    );
  // One admin for every business
  if (path === "/admin" || path.startsWith("/admin/"))
    return Response.redirect(`https://friendsfood.co.uk/admin?b=${id}`, 302);
  // Short link for review cards / QR codes → the business on Google Maps
  if (path === "/review") {
    if (env.DB)
      await env.DB.prepare(
        `INSERT INTO visit_pages (day, path, views) VALUES (?, ?, 1)
         ON CONFLICT(day, path) DO UPDATE SET views = views + 1`,
      )
        .bind(londonDay(), `review-link-${id}`)
        .run()
        .catch(() => undefined);
    return new Response(null, { status: 302, headers: { location: b.mapsUrl, "cache-control": "no-store" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });

  // Every other page address shows the one-page site.
  const page = await env.ASSETS.fetch(new Request(new URL(`/sites/${id}/`, url), { headers: request.headers }));
  if (!page.ok || !(page.headers.get("content-type") || "").includes("text/html")) return page;

  let out: Response = page;
  try {
    const { data } = await loadBiz(env, id);
    const ld = JSON.stringify(bizJsonLd(id, data, url.origin)).replace(/</g, "\\u003c");
    out = new HTMLRewriter()
      .on('script[type="application/ld+json"]', { element: (el) => void el.setInnerContent(ld, { html: true }) })
      .on('link[rel="canonical"]', { element: (el) => void el.setAttribute("href", `${url.origin}/`) })
      .on('meta[property="og:url"]', { element: (el) => void el.setAttribute("content", `${url.origin}/`) })
      .transform(page);
  } catch {
    // keep the page without live hours
  }
  const res = new Response(out.body, { status: path === "/" ? 200 : 404, headers: out.headers });
  for (const [k, v] of Object.entries(HEADERS)) res.headers.set(k, v);
  res.headers.set("cache-control", "public, max-age=0, must-revalidate");
  if (path !== "/") res.headers.set("x-robots-tag", "noindex");
  return res;
}
