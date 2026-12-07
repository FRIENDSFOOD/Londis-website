import { isBizId, mergeBiz, validateBizSettings, type BizId, type BizSettings } from "../../src/config/businesses";
import { identify, requireBizAdmin } from "../lib/access";
import { json, sameOrigin, type Env, type Handler } from "../lib/env";
import { syncBizHoursToGoogle } from "./admin/google";

/** Western Local / NRP Agro: their editable website details (hours, phones, notice, products). */

export const kvBiz = (id: BizId) => `biz:${id}:settings`;
type Stored = { data: BizSettings; updatedAt: string; updatedBy: string };

const bizParam = (request: Request) => {
  const b = new URL(request.url).searchParams.get("b");
  return isBizId(b) ? b : null;
};

export async function loadBiz(env: Env, id: BizId) {
  const stored = await env.SETTINGS.get<Stored>(kvBiz(id), "json");
  return { data: mergeBiz(id, stored?.data), updatedAt: stored?.updatedAt ?? null, updatedBy: stored?.updatedBy ?? null };
}

/** Public: what the business's website shows. */
export const publicGet: Handler = async ({ request, env }) => {
  const id = bizParam(request);
  if (!id) return json({ error: "Unknown business" }, 404);
  const { data } = await loadBiz(env, id);
  return json({ data }, 200, { "cache-control": "public, max-age=60" });
};

/** Admin: read with who last changed it. */
export const adminGet: Handler = async ({ request, env }) => {
  const id = bizParam(request);
  if (!id) return json({ error: "Unknown business" }, 404);
  const auth = await requireBizAdmin(request, env, id);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const google = await env.SETTINGS.get(`google:sync:${id}`, "json");
  return json({ ...(await loadBiz(env, id)), google });
};

/** Admin: save (checked strictly here, whatever the page sends). */
export const adminPut: Handler = async ({ request, env }) => {
  const id = bizParam(request);
  if (!id) return json({ error: "Unknown business" }, 404);
  const auth = await requireBizAdmin(request, env, id);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const raw = await request.text();
  if (raw.length > 64 * 1024) return json({ error: "Too large" }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  const result = validateBizSettings(body);
  if (!result.ok) return json({ error: result.error }, 422);
  const before = (await env.SETTINGS.get<Stored>(kvBiz(id), "json"))?.data.content?.googleDescription ?? "";
  const stored: Stored = { data: result.value, updatedAt: new Date().toISOString(), updatedBy: auth.email };
  await env.SETTINGS.put(kvBiz(id), JSON.stringify(stored));
  await env.SETTINGS.delete(`fsa:rating:${id}`);
  // Also update the business's Google profile hours (never blocks the save)
  const desc = result.value.content?.googleDescription ?? "";
  const google = await syncBizHoursToGoogle(env, id, result.value, auth.email, desc && desc !== before ? desc : undefined).catch(
    () => null,
  );
  return json({ ...stored, google });
};

/** Admin: who is signed in and which businesses they manage. */
export const me: Handler = async ({ request, env }) => {
  const id = await identify(request, env);
  if (!id.ok) return json({ error: id.error }, id.status);
  return json({ email: id.email, all: id.all, role: id.role, businesses: id.all ? ["londis", "western", "nrp"] : id.businesses });
};

/* ---------- hero photo (stored in KV; the admin resizes it to WebP first) ---------- */

const kvHero = (id: BizId) => `biz:${id}:hero`;
const MAX_IMG = 1_500_000;

/** Public: the business's uploaded hero photo. Cached for a year; a new upload gets a new ?v=. */
export const mediaGet: Handler = async ({ request, env }) => {
  const id = bizParam(request);
  if (!id) return json({ error: "Unknown business" }, 404);
  const { value, metadata } = await env.SETTINGS.getWithMetadata<{ type: string; v: string }>(kvHero(id), "arrayBuffer");
  if (!value || !metadata) return json({ error: "No photo" }, 404);
  return new Response(value, {
    headers: {
      "content-type": metadata.type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
    },
  });
};

/** Admin: upload a new hero photo (WebP or JPEG, max 1.5 MB). Returns its version id to save in the content. */
export const mediaPut: Handler = async ({ request, env }) => {
  const id = bizParam(request);
  if (!id) return json({ error: "Unknown business" }, 404);
  const auth = await requireBizAdmin(request, env, id);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  const type = (request.headers.get("content-type") || "").split(";")[0].trim();
  if (type !== "image/webp" && type !== "image/jpeg") return json({ error: "Upload a WebP or JPEG photo" }, 415);
  const buf = await request.arrayBuffer();
  if (buf.byteLength < 1000) return json({ error: "That photo is empty" }, 400);
  if (buf.byteLength > MAX_IMG) return json({ error: "Photo too large (max 1.5 MB after resizing)" }, 413);
  const head = new Uint8Array(buf.slice(0, 12));
  const isWebp = head[0] === 0x52 && head[1] === 0x49 && head[8] === 0x57 && head[9] === 0x45;
  const isJpeg = head[0] === 0xff && head[1] === 0xd8;
  if (!(type === "image/webp" ? isWebp : isJpeg)) return json({ error: "That file isn't a real photo" }, 400);
  const v = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  await env.SETTINGS.put(kvHero(id), buf, { metadata: { type, v } });
  return json({ version: v, url: `/api/biz-media?b=${id}&v=${v}` });
};
