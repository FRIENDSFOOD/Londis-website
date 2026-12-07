import { beforeAll, describe, expect, it } from "vitest";
import { exportJWK, generateKeyPair, SignJWT, type KeyLike } from "jose";
import { identify, requireAdmin, requireBizAdmin, useLocalKeysForTesting } from "./access";
import { onRequestPut } from "../api/admin/settings";
import { site } from "../../src/config/site";

const TEAM = "londis-test.cloudflareaccess.com";
const AUD = "test-aud-123";
const ADMIN = "owner@example.com";
let priv: KeyLike;
let jwks: unknown;
let otherPriv: KeyLike;

beforeAll(async () => {
  const kp = await generateKeyPair("RS256");
  priv = kp.privateKey;
  const pub = await exportJWK(kp.publicKey);
  jwks = { keys: [{ ...pub, kid: "k1", alg: "RS256", use: "sig" }] };
  otherPriv = (await generateKeyPair("RS256")).privateKey;
  // Stand in for Cloudflare's public signing keys
  useLocalKeysForTesting(TEAM, jwks as never);
});

const token = (opts: { email?: string; aud?: string; key?: KeyLike; iss?: string } = {}) =>
  new SignJWT({ email: opts.email ?? ADMIN })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(opts.iss ?? `https://${TEAM}`)
    .setAudience(opts.aud ?? AUD)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(opts.key ?? priv);

const env = (over: Record<string, unknown> = {}) => {
  const store = new Map<string, string>();
  return {
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    ADMIN_EMAILS: `${ADMIN}, manager@example.com`,
    SETTINGS: {
      get: async (k: string, t?: string) =>
        store.has(k) ? (t === "json" ? JSON.parse(store.get(k)!) : store.get(k)) : null,
      put: async (k: string, v: string) => void store.set(k, v),
      delete: async (k: string) => void store.delete(k),
    },
    _store: store,
    ...over,
  } as never;
};
const req = (jwt?: string, init: RequestInit = {}) =>
  new Request("https://friendsfood.co.uk/api/admin/settings", {
    ...init,
    headers: { ...(jwt ? { "cf-access-jwt-assertion": jwt } : {}), ...(init.headers as Record<string, string>) },
  });

describe("Cloudflare Access check (requireAdmin)", () => {
  it("lets the admin in", async () => {
    expect(await requireAdmin(req(await token()), env())).toEqual({ ok: true, email: ADMIN });
  });
  it("is case-insensitive on email", async () => {
    expect((await requireAdmin(req(await token({ email: "Owner@Example.com" })), env())).ok).toBe(true);
  });
  it("blocks a signed-in user who is not on the list", async () => {
    expect(await requireAdmin(req(await token({ email: "stranger@example.com" })), env())).toMatchObject({
      ok: false,
      status: 403,
    });
  });
  it("blocks requests with no login token", async () => {
    expect(await requireAdmin(req(), env())).toMatchObject({ ok: false, status: 401 });
  });
  it("blocks forged tokens (wrong key, wrong audience, wrong issuer)", async () => {
    for (const t of [
      await token({ key: otherPriv }),
      await token({ aud: "other-app" }),
      await token({ iss: "https://evil.cloudflareaccess.com" }),
    ])
      expect(await requireAdmin(req(t), env())).toMatchObject({ ok: false, status: 401 });
  });
  it("fails closed when not configured", async () => {
    expect(await requireAdmin(req(await token()), env({ ADMIN_EMAILS: "" }))).toMatchObject({ ok: false, status: 500 });
  });
});

describe("Saving settings (PUT /api/admin/settings)", () => {
  const body = () => JSON.stringify({ hours: site.hours, seasonalHours: [], services: site.services });
  const put = async (jwt: string | undefined, b: string, e = env(), headers: Record<string, string> = {}) =>
    onRequestPut({
      request: req(jwt, { method: "PUT", body: b, headers: { "content-type": "application/json", ...headers } }),
      env: e,
    } as never);

  it("saves valid settings for the admin and records who saved", async () => {
    const e = env();
    const res = await put(await token(), body(), e);
    expect(res.status).toBe(200);
    const saved = JSON.parse((e as { _store: Map<string, string> })._store.get("settings")!);
    expect(saved.updatedBy).toBe(ADMIN);
    expect(saved.data.hours[0]).toEqual({ day: "Monday", open: "07:00", close: "23:00" });
  });
  it("refuses saves without login", async () => {
    expect((await put(undefined, body())).status).toBe(401);
  });
  it("refuses saves from another website (origin check)", async () => {
    expect((await put(await token(), body(), env(), { origin: "https://evil.example" })).status).toBe(403);
  });
  it("refuses invalid data", async () => {
    expect((await put(await token(), JSON.stringify({ hours: [] }))).status).toBe(422);
    expect((await put(await token(), "{not json")).status).toBe(400);
  });
  it("refuses oversized requests", async () => {
    expect((await put(await token(), "x".repeat(70_000))).status).toBe(413);
  });
});

describe("Connect Google button (GET /api/admin/google/connect)", () => {
  it("redirects to Google through the router instead of a server error", async () => {
    const worker = (await import("../index")).default as { fetch: (r: Request, e: unknown) => Promise<Response> };
    const e = env({
      GOOGLE_CLIENT_ID: "cid",
      GOOGLE_CLIENT_SECRET: "sec",
      ASSETS: { fetch: async () => new Response("") },
    });
    const r = new Request("https://friendsfood.co.uk/api/admin/google/connect", {
      headers: { "cf-access-jwt-assertion": await token() },
    });
    const res = await worker.fetch(r, e);
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("accounts.google.com");
  });
});

describe("Business-only admins (SCOPED_ADMINS)", () => {
  const NRP = "nrp.manager@example.com";
  const scoped = () => env({ SCOPED_ADMINS: `nrp:${NRP}` });

  it("lets a business admin into their own business only", async () => {
    const t = await token({ email: NRP });
    expect((await requireBizAdmin(req(t), scoped(), "nrp")).ok).toBe(true);
    expect(await requireBizAdmin(req(t), scoped(), "western")).toMatchObject({ ok: false, status: 403 });
  });

  it("keeps business admins out of everything Londis", async () => {
    const t = await token({ email: NRP });
    expect(await requireAdmin(req(t), scoped())).toMatchObject({ ok: false, status: 403 });
    const res = await onRequestPut({ request: req(t, { method: "PUT", body: "{}" }), env: scoped() });
    expect(res.status).toBe(403);
  });

  it("full admins can manage every business", async () => {
    const t = await token();
    expect((await requireBizAdmin(req(t), scoped(), "nrp")).ok).toBe(true);
    expect((await requireBizAdmin(req(t), scoped(), "western")).ok).toBe(true);
  });

  it("reports who is signed in and what they manage", async () => {
    expect(await identify(req(await token({ email: NRP })), scoped())).toEqual({
      ok: true,
      email: NRP,
      all: false,
      businesses: ["nrp"],
      role: "manager",
    });
  });

  it("only the business's own admin API is reachable for a business admin", async () => {
    const worker = (await import("../index")).default as { fetch: (r: Request, e: unknown) => Promise<Response> };
    const t = await token({ email: NRP });
    const get = (path: string) =>
      worker.fetch(new Request(`https://friendsfood.co.uk${path}`, { headers: { "cf-access-jwt-assertion": t } }), scoped());
    expect((await get("/api/admin/biz?b=nrp")).status).toBe(200);
    expect((await get("/api/admin/biz?b=western")).status).toBe(403);
    expect((await get("/api/admin/candidates")).status).toBe(403);
    expect((await get("/api/admin/settings")).status).toBe(403);
    expect((await get("/api/admin/google/posts")).status).toBe(403);
    expect((await get("/api/admin/visits?b=western")).status).toBe(403);
    expect((await get("/api/admin/visits")).status).toBe(403);
    expect((await get("/api/admin/google/insights?b=western")).status).toBe(403);
    expect((await get("/api/admin/google/reviews?b=western")).status).toBe(403);
    expect((await get("/api/admin/candidates?b=western")).status).toBe(403);
    expect((await get("/api/admin/vacancies?b=western")).status).toBe(403);
    expect((await get("/api/admin/vacancies?b=nrp")).status).toBe(404);
    const me = await (await get("/api/admin/me")).json();
    expect(me).toMatchObject({ email: NRP, all: false, businesses: ["nrp"] });
  });
});

describe("Store manager logins (added in the admin)", () => {
  const SHOP = "shop.manager@example.com";
  const withSub = (role: "promotions" | "manager") => {
    const e = env() as unknown as { _store: Map<string, string> };
    e._store.set("admin:users", JSON.stringify([{ email: SHOP, name: "", role, businesses: ["western"], addedBy: ADMIN, addedAt: "" }]));
    return e as never;
  };
  const call = async (e: never, path: string, init: RequestInit = {}) => {
    const worker = (await import("../index")).default as { fetch: (r: Request, e: unknown) => Promise<Response> };
    const t = await token({ email: SHOP });
    return worker.fetch(
      new Request(`https://friendsfood.co.uk${path}`, { ...init, headers: { "cf-access-jwt-assertion": t, ...(init.headers ?? {}) } }),
      e,
    );
  };

  it("a deals-only login can manage its own deals and nothing else", async () => {
    const e = withSub("promotions");
    expect((await call(e, "/api/admin/deals?b=western")).status).toBe(200);
    expect((await call(e, "/api/admin/deals?b=nrp")).status).toBe(403);
    expect((await call(e, "/api/admin/deals?b=londis")).status).toBe(403);
    expect((await call(e, "/api/admin/biz?b=western")).status).toBe(403);
    expect((await call(e, "/api/admin/users")).status).toBe(403);
    expect((await call(e, "/api/admin/google/profile?b=western")).status).toBe(403);
    expect((await call(e, "/api/admin/mkt/posts?b=nrp")).status).toBe(403);
    expect((await call(e, "/api/admin/mkt/channels?b=western", { method: "POST", body: "{}", headers: { origin: "https://friendsfood.co.uk" } })).status).toBe(403);
    expect((await call(e, "/api/admin/social/meta/start?b=western")).status).toBe(403);
    const me = await (await call(e, "/api/admin/me")).json();
    expect(me).toMatchObject({ email: SHOP, role: "promotions", businesses: ["western"] });
  });

  it("a full manager login also gets that business's settings", async () => {
    const e = withSub("manager");
    expect((await call(e, "/api/admin/biz?b=western")).status).toBe(200);
    expect((await call(e, "/api/admin/biz?b=nrp")).status).toBe(403);
  });

  it("unknown emails are still refused", async () => {
    const e = env();
    expect((await call(e, "/api/admin/deals?b=western")).status).toBe(403);
  });

  it("deals are saved only after checking them", async () => {
    const e = withSub("promotions");
    const put = (deals: unknown[]) =>
      call(e, "/api/admin/deals?b=western", {
        method: "PUT",
        body: JSON.stringify({ deals }),
        headers: { origin: "https://friendsfood.co.uk", "content-type": "application/json" },
      });
    const { newDeal } = await import("../../src/config/deals");
    expect((await put([{ ...newDeal("western"), productName: "Juice" }])).status).toBe(200);
    expect((await put([{ ...newDeal("western"), productName: "Menthol cigarettes" }])).status).toBe(422);
  });
});
