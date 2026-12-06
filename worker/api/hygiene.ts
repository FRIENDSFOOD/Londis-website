import { json, SETTINGS_KEY, type Handler, type StoredSettings } from "../lib/env";
import { BUSINESSES, type BizId } from "../../src/config/businesses";
import { loadBiz } from "./biz";
import { FSA_POSTCODE, KV_HYGIENE, pickShop, toHygiene, type FsaEstablishment } from "../lib/hygiene";

const API = "https://api.ratings.food.gov.uk";
const H = { "x-api-version": "2", accept: "application/json" };

/** Public: the shop's food hygiene rating, when switched on in the admin. Cached for a day. */
export const onRequestGet: Handler = async ({ env }) => {
  const stored = await env.SETTINGS.get<StoredSettings>(SETTINGS_KEY, "json");
  const data = (stored?.data ?? {}) as { showHygieneRating?: boolean; fsaId?: string };
  if (data.showHygieneRating === false) return json({ show: false }, 200, { "cache-control": "public, max-age=300" });

  const cached = await env.SETTINGS.get(KV_HYGIENE);
  if (cached) return reply(cached);

  let payload: Record<string, unknown> = { show: true, rating: null };
  let ttl = 900;
  try {
    let est: FsaEstablishment | null = null;
    if (data.fsaId && /^\d+$/.test(data.fsaId)) {
      const r = await fetch(`${API}/Establishments/${data.fsaId}`, { headers: H });
      if (r.ok) est = (await r.json()) as FsaEstablishment;
    } else {
      const r = await fetch(`${API}/Establishments?address=${encodeURIComponent(FSA_POSTCODE)}&pageSize=50`, {
        headers: H,
      });
      if (r.ok) est = pickShop(((await r.json()) as { establishments?: FsaEstablishment[] }).establishments ?? []);
    }
    if (est?.FHRSID) {
      payload = { show: true, ...toHygiene(est) };
      ttl = 24 * 3600;
    }
  } catch (e) {
    console.warn("fsa rating failed", e);
  }
  const body = JSON.stringify(payload);
  await env.SETTINGS.put(KV_HYGIENE, body, { expirationTtl: ttl });
  return reply(body);
};

const reply = (body: string) =>
  new Response(body, { headers: { "content-type": "application/json", "cache-control": "public, max-age=600" } });

/** Western Local (etc.): the business's own FSA rating, looked up by its FHRS id from the admin. */
export const kvBizHygiene = (biz: string) => `fsa:rating:${biz}`;
export async function bizHygiene(env: Parameters<Handler>[0]["env"], biz: BizId): Promise<Response> {
  const { data } = await loadBiz(env, biz);
  if (!BUSINESSES[biz].fsa || !data.showHygieneRating || !/^\d+$/.test(data.fsaId))
    return json({ show: false }, 200, { "cache-control": "public, max-age=300" });
  const cached = await env.SETTINGS.get(kvBizHygiene(biz));
  if (cached) return reply(cached);
  let payload: Record<string, unknown> = { show: true, rating: null };
  let ttl = 900;
  try {
    const r = await fetch(`${API}/Establishments/${data.fsaId}`, { headers: H });
    if (r.ok) {
      const est = (await r.json()) as FsaEstablishment;
      if (est?.FHRSID) {
        payload = { show: true, ...toHygiene(est) };
        ttl = 24 * 3600;
      }
    }
  } catch (e) {
    console.warn("fsa rating failed", e);
  }
  const body = JSON.stringify(payload);
  await env.SETTINGS.put(kvBizHygiene(biz), body, { expirationTtl: ttl });
  return reply(body);
}
