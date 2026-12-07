import { isDealBiz, isLive, ukToday, validateDeals, type Deal, type DealBiz } from "../../src/config/deals";
import { requireAdmin, requireDealsAdmin, subAccounts, USERS_KEY, type SubAccount } from "../lib/access";
import { json, sameOrigin, type Env, type Handler } from "../lib/env";

/** Deals & promotions for each business, plus their product photos (all in KV). */

const kvDeals = (b: DealBiz) => `deals:${b}`;
const kvImg = (b: DealBiz, v: string) => `deals:${b}:img:${v}`;
type Stored = { deals: Deal[]; updatedAt: string; updatedBy: string };

const bizParam = (request: Request) => {
  const b = new URL(request.url).searchParams.get("b");
  return isDealBiz(b) ? b : null;
};

async function load(env: Env, b: DealBiz): Promise<Stored> {
  return (await env.SETTINGS.get<Stored>(kvDeals(b), "json")) ?? { deals: [], updatedAt: "", updatedBy: "" };
}

/** Public: deals running today, in the admin's order. */
export const publicList: Handler = async ({ request, env }) => {
  const b = bizParam(request);
  if (!b) return json({ error: "Unknown business" }, 404);
  const today = ukToday();
  const deals = (await load(env, b)).deals.filter((d) => isLive(d, today));
  return json({ deals, today }, 200, { "cache-control": "public, max-age=60" });
};

/** Admin: every deal, including drafts and finished ones. */
export const adminList: Handler = async ({ request, env }) => {
  const b = bizParam(request);
  if (!b) return json({ error: "Unknown business" }, 404);
  const auth = await requireDealsAdmin(request, env, b);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  return json({ ...(await load(env, b)), today: ukToday() });
};

/** Admin: save the whole list. Photos no longer used are deleted. */
export const adminSave: Handler = async ({ request, env }) => {
  const b = bizParam(request);
  if (!b) return json({ error: "Unknown business" }, 404);
  const auth = await requireDealsAdmin(request, env, b);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const raw = await request.text();
  if (raw.length > 256 * 1024) return json({ error: "Too large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const result = validateDeals((body as { deals?: unknown })?.deals);
  if (!result.ok) return json({ error: result.error }, 422);
  const before = await load(env, b);
  const stored: Stored = { deals: result.value, updatedAt: new Date().toISOString(), updatedBy: auth.email };
  await env.SETTINGS.put(kvDeals(b), JSON.stringify(stored));
  const keep = new Set(result.value.map((d) => d.image).filter(Boolean));
  await Promise.all(
    before.deals.filter((d) => d.image && !keep.has(d.image)).map((d) => env.SETTINGS.delete(kvImg(b, d.image))),
  );
  return json({ ...stored, today: ukToday() });
};

const MAX_IMG = 1_500_000;

/** Public: a product photo. Each upload has its own id, so it can be cached for a year. */
export const imageGet: Handler = async ({ request, env }) => {
  const b = bizParam(request);
  const v = new URL(request.url).searchParams.get("v") || "";
  if (!b || !/^[a-z0-9]{8,32}$/.test(v)) return json({ error: "Not found" }, 404);
  const { value, metadata } = await env.SETTINGS.getWithMetadata<{ type: string }>(kvImg(b, v), "arrayBuffer");
  if (!value || !metadata) return json({ error: "Not found" }, 404);
  return new Response(value, {
    headers: {
      "content-type": metadata.type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
};

/** Admin: upload a product photo (WebP, PNG or JPEG; the admin resizes it first). */
export const imagePut: Handler = async ({ request, env }) => {
  const b = bizParam(request);
  if (!b) return json({ error: "Unknown business" }, 404);
  const auth = await requireDealsAdmin(request, env, b);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const type = (request.headers.get("content-type") || "").split(";")[0].trim();
  if (!["image/webp", "image/jpeg", "image/png"].includes(type)) return json({ error: "Upload a WebP, PNG or JPEG photo" }, 415);
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 500) return json({ error: "That photo is empty" }, 400);
  if (buf.byteLength > MAX_IMG) return json({ error: "Photo too large (max 1.5 MB after resizing)" }, 413);
  const h = new Uint8Array(buf.slice(0, 12));
  const real =
    type === "image/webp"
      ? h[0] === 0x52 && h[1] === 0x49 && h[8] === 0x57 && h[9] === 0x45
      : type === "image/png"
        ? h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47
        : h[0] === 0xff && h[1] === 0xd8;
  if (!real) return json({ error: "That file isn't a real photo" }, 400);
  const v = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await env.SETTINGS.put(kvImg(b, v), buf, { metadata: { type } });
  return json({ image: v, url: `/api/deal-image?b=${b}&v=${v}` });
};

/* ---------- sub-accounts (owners only) ---------- */

const EMAIL = /^[^\s@<>]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,}$/;

export const usersGet: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const owners = (env.ADMIN_EMAILS || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return json({ users: await subAccounts(env), owners });
};

export const usersPut: Handler = async ({ request, env }) => {
  const auth = await requireAdmin(request, env);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  let body: { users?: unknown };
  try {
    body = JSON.parse((await request.text()).slice(0, 64 * 1024));
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!Array.isArray(body.users) || body.users.length > 50) return json({ error: "Up to 50 accounts" }, 422);
  const owners = (env.ADMIN_EMAILS || "").toLowerCase();
  const before = new Map((await subAccounts(env)).map((u) => [u.email, u]));
  const seen = new Set<string>();
  const users: SubAccount[] = [];
  for (const raw of body.users as Record<string, unknown>[]) {
    const email = String(raw?.email ?? "").trim().toLowerCase();
    if (!EMAIL.test(email)) return json({ error: `"${email || "(blank)"}" isn't a valid email` }, 422);
    if (seen.has(email)) return json({ error: `${email} is listed twice` }, 422);
    if (owners.split(",").map((e) => e.trim()).includes(email)) return json({ error: `${email} is already an owner` }, 422);
    seen.add(email);
    const role = raw.role === "manager" ? "manager" : "promotions";
    const businesses = Array.isArray(raw.businesses) ? [...new Set(raw.businesses.filter(isDealBiz))] : [];
    if (!businesses.length) return json({ error: `Pick at least one business for ${email}` }, 422);
    if (role === "manager" && businesses.includes("londis"))
      return json({ error: `Londis can only have "Deals only" accounts (${email})` }, 422);
    const name = String(raw.name ?? "").trim().slice(0, 60).replace(/[<>]/g, "");
    const prev = before.get(email);
    users.push({ email, name, role, businesses, addedBy: prev?.addedBy ?? auth.email, addedAt: prev?.addedAt ?? new Date().toISOString() });
  }
  await env.SETTINGS.put(USERS_KEY, JSON.stringify(users));
  return json({ users });
};
