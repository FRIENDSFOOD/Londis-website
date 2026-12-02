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
  /** Cloudflare Email Service binding, locked to the shop inbox in wrangler.toml. */
  EMAIL?: SendEmail;
  /** Per-visitor limit for the contact/careers forms. */
  CONTACT_LIMIT?: RateLimit;
  /** Inbox that receives website enquiries, e.g. "info@friendsfood.co.uk". */
  CONTACT_TO?: string;
  /** Sender address on the shop domain, e.g. "website@friendsfood.co.uk". */
  CONTACT_FROM?: string;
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

/** A request handler for one API route. */
export type Handler = (ctx: { request: Request; env: Env }) => Promise<Response>;
