/** Bindings and settings available to the Worker (set in wrangler.toml). */
export interface Env {
  /** The built website files (dist/), served by Cloudflare. */
  ASSETS: Fetcher;
  /** KV storage holding the live settings (key: "settings"). */
  SETTINGS: KVNamespace;
  /** Cloudflare Access team domain, e.g. "friendsfood.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN: string;
  /** Cloudflare Access application "Audience (AUD) tag" for the admin app. */
  ACCESS_AUD: string;
  /** Comma-separated list of emails allowed to save changes. */
  ADMIN_EMAILS: string;
  /** Admins limited to one business, e.g. "nrp:person@example.com" (comma-separated). */
  SCOPED_ADMINS?: string;
  /** Cloudflare Email Service binding, locked to the shop inbox in wrangler.toml. */
  EMAIL?: SendEmail;
  /** Per-visitor limit for the contact/careers forms. */
  CONTACT_LIMIT?: RateLimit;
  /** Inbox that receives website enquiries, e.g. "info@friendsfood.co.uk". */
  CONTACT_TO?: string;
  /** Sender address on the shop domain, e.g. "website@friendsfood.co.uk". */
  CONTACT_FROM?: string;
  /** Careers database (vacancies + candidates). */
  DB?: D1Database;
  /** Private bucket holding uploaded CVs. Never public; admins download through the Worker. */
  CVS?: R2Bucket;
  /** Email binding for applicant confirmations (fixed wording; needs Workers Paid to reach any address). */
  APPLICANT_EMAIL?: SendEmail;
  /** Cloudflare Turnstile secret (Worker secret) for spam protection on the careers forms. */
  TURNSTILE_SECRET?: string;
  /** Google OAuth client for Business Profile sync (client id = var, secret = Worker secret). */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  /** Facebook / Instagram app (id = var, secret = Worker secret) for marketing posts. */
  META_APP_ID?: string;
  META_APP_SECRET?: string;
  /** TikTok app (key = var, secret = Worker secret). */
  TIKTOK_CLIENT_KEY?: string;
  TIKTOK_CLIENT_SECRET?: string;
}

export const SETTINGS_KEY = "settings";

export type StoredSettings = {
  data: unknown;
  updatedAt: string;
  updatedBy: string;
};

export const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });

/** A request handler for one API route. `params` holds values captured from the path (e.g. an id). */
export type Handler = (ctx: { request: Request; env: Env; params?: Record<string, string> }) => Promise<Response>;

/** Rejects cross-site requests: only pages on this website may change data. */
export const sameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  return !!origin && origin === new URL(request.url).origin;
};
