import { createLocalJWKSet, createRemoteJWKSet, jwtVerify, type JSONWebKeySet } from "jose";
import type { Env } from "./env";

/**
 * Verifies the Cloudflare Access login token on admin requests.
 * Cloudflare Access sits in front of /admin and /api/admin and adds a signed token;
 * we check that signature here too (defence in depth) and that the email is on the allow-list.
 * Fails closed: if anything is missing or misconfigured, access is denied.
 */
type KeySource = ReturnType<typeof createRemoteJWKSet> | ReturnType<typeof createLocalJWKSet>;
const jwksCache = new Map<string, KeySource>();

/** Tests only: supply Cloudflare's public keys directly instead of downloading them. */
export function useLocalKeysForTesting(teamDomain: string, keys: JSONWebKeySet) {
  jwksCache.set(`https://${teamDomain}`, createLocalJWKSet(keys));
}

export type AccessResult = { ok: true; email: string } | { ok: false; status: 401 | 403 | 500; error: string };
export type Role = "owner" | "manager" | "promotions";
export type Identity =
  | { ok: true; email: string; all: boolean; businesses: string[]; role: Role }
  | { ok: false; status: 401 | 403 | 500; error: string };

const list = (v: string | undefined) =>
  (v || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

/**
 * Business-only admins, e.g. SCOPED_ADMINS = "nrp:person@example.com, western:other@example.com".
 * They can only see and change their own business; everything else needs a full admin (ADMIN_EMAILS).
 */
export function scopedAdmins(env: Env): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const entry of list(env.SCOPED_ADMINS)) {
    const [biz, email] = entry.split(":").map((x) => x.trim());
    if (!biz || !email) continue;
    out.set(email, [...(out.get(email) ?? []), biz]);
  }
  return out;
}

/** Sub-accounts the owner adds in the admin (store managers etc.). */
export type SubAccount = { email: string; name: string; role: "manager" | "promotions"; businesses: string[]; addedBy: string; addedAt: string };
export const USERS_KEY = "admin:users";
export async function subAccounts(env: Env): Promise<SubAccount[]> {
  return ((await env.SETTINGS.get<SubAccount[]>(USERS_KEY, "json").catch(() => null)) ?? []).filter((u) => u && u.email);
}

/** Who is signed in, and what they may manage. Fails closed. */
export async function identify(request: Request, env: Env): Promise<Identity> {
  const team = (env.ACCESS_TEAM_DOMAIN || "").trim();
  const aud = (env.ACCESS_AUD || "").trim();
  const full = list(env.ADMIN_EMAILS);
  const scoped = scopedAdmins(env);
  if (!team || !aud || !full.length) return { ok: false, status: 500, error: "Admin login is not configured yet" };

  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return { ok: false, status: 401, error: "Please sign in" };

  const issuer = `https://${team}`;
  let jwks = jwksCache.get(issuer);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    jwksCache.set(issuer, jwks);
  }
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: aud });
    const email = typeof payload.email === "string" ? payload.email.toLowerCase() : "";
    if (email && full.includes(email)) return { ok: true, email, all: true, businesses: [], role: "owner" };
    if (email && scoped.has(email)) return { ok: true, email, all: false, businesses: scoped.get(email)!, role: "manager" };
    const sub = email ? (await subAccounts(env)).find((u) => u.email === email) : undefined;
    if (sub && sub.businesses.length) return { ok: true, email, all: false, businesses: sub.businesses, role: sub.role };
    return { ok: false, status: 403, error: "This account is not an admin" };
  } catch {
    return { ok: false, status: 401, error: "Your sign-in has expired — please sign in again" };
  }
}

/** Full admins only (everything Londis, plus all businesses). */
export async function requireAdmin(request: Request, env: Env): Promise<AccessResult> {
  const id = await identify(request, env);
  if (!id.ok) return id;
  if (!id.all) return { ok: false, status: 403, error: "This account can only manage its own business" };
  return { ok: true, email: id.email };
}

/** Full admins, or a manager of this one business. */
export async function requireBizAdmin(request: Request, env: Env, biz: string): Promise<AccessResult> {
  const id = await identify(request, env);
  if (!id.ok) return id;
  if (!id.all && !id.businesses.includes(biz)) return { ok: false, status: 403, error: "Not allowed for this business" };
  if (id.role === "promotions") return { ok: false, status: 403, error: "This account can only manage deals" };
  return { ok: true, email: id.email };
}

/** Deals: full admins, managers, and promotions-only accounts of this business. */
export async function requireDealsAdmin(request: Request, env: Env, biz: string): Promise<AccessResult> {
  const id = await identify(request, env);
  if (!id.ok) return id;
  if (!id.all && !id.businesses.includes(biz)) return { ok: false, status: 403, error: "Not allowed for this business" };
  return { ok: true, email: id.email };
}
