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
  const stored: Stored = { data: result.value, updatedAt: new Date().toISOString(), updatedBy: auth.email };
  await env.SETTINGS.put(kvBiz(id), JSON.stringify(stored));
  await env.SETTINGS.delete(`fsa:rating:${id}`);
  // Also update the business's Google profile hours (never blocks the save)
  const google = await syncBizHoursToGoogle(env, id, result.value, auth.email).catch(() => null);
  return json({ ...stored, google });
};

/** Admin: who is signed in and which businesses they manage. */
export const me: Handler = async ({ request, env }) => {
  const id = await identify(request, env);
  if (!id.ok) return json({ error: id.error }, id.status);
  return json({ email: id.email, all: id.all, businesses: id.all ? ["londis", "western", "nrp"] : id.businesses });
};
