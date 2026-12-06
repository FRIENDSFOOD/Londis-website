import { requireAdmin, requireBizAdmin } from "../../lib/access";
import { CAREERS_BIZ, type CareersBiz } from "../../../src/lib/careersOptions";
import { safeFileName, validateCandidateUpdate, validateVacancy } from "../../lib/careers";
import { json, sameOrigin, type Env, type Handler } from "../../lib/env";
import { toVacancy } from "../careers";

const LIST_COLUMNS =
  "id,kind,ref,position,name,email,phone,location,employment,days,times,status,interview_at,cv_key IS NOT NULL AS has_cv,created_at";

/** Runs the admin check (and same-origin check for changes) before a handler. */
const admin =
  (
    fn: (ctx: {
      request: Request;
      env: Env;
      params: Record<string, string>;
      email: string;
      biz: CareersBiz;
    }) => Promise<Response>,
  ): Handler =>
  async ({ request, env, params }) => {
    // ?b=western → Western Local's careers; otherwise Londis (full admins only)
    const b = new URL(request.url).searchParams.get("b");
    if (b && b !== "western") return json({ error: "Unknown business" }, 404);
    const biz: CareersBiz = b === "western" ? "western" : "londis";
    const auth = biz === "londis" ? await requireAdmin(request, env) : await requireBizAdmin(request, env, biz);
    if (!auth.ok) return json({ error: auth.error }, auth.status);
    if (request.method !== "GET" && !sameOrigin(request)) return json({ error: "Forbidden" }, 403);
    if (!env.DB || !env.CVS) return json({ error: "Careers storage is not set up" }, 503);
    return fn({ request, env, params: params || {}, email: auth.email, biz });
  };

const readJson = async (request: Request): Promise<unknown> => {
  if (!(request.headers.get("content-type") || "").includes("application/json")) return undefined;
  const raw = await request.text();
  if (raw.length > 32 * 1024) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const idParam = (p: Record<string, string>) => {
  const n = Number(p.id);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** Dashboard list with counts and filters (?kind=&status=&q=&day=). */
export const listCandidates = admin(async ({ request, env, biz }) => {
  const u = new URL(request.url);
  const where: string[] = ["biz=?"];
  const args: unknown[] = [biz];
  const kind = u.searchParams.get("kind");
  if (kind === "application" || kind === "interest") where.push("kind=?") && args.push(kind);
  const status = u.searchParams.get("status");
  if (status) where.push("status=?") && args.push(status);
  const day = u.searchParams.get("day");
  if (day && /^[A-Z][a-z]{2}$/.test(day)) where.push("days LIKE ?") && args.push(`%${day}%`);
  const q = (u.searchParams.get("q") || "").trim().slice(0, 100);
  if (q) {
    where.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR position LIKE ? OR ref LIKE ? OR experience LIKE ?)");
    args.push(...Array(6).fill(`%${q}%`));
  }
  const sql = `SELECT ${LIST_COLUMNS} FROM candidates WHERE ${where.join(" AND ")} ORDER BY created_at DESC LIMIT 500`;
  const [list, counts] = await env.DB!.batch([
    env.DB!.prepare(sql).bind(...args),
    env.DB!.prepare(
      `SELECT
        SUM(kind='application' AND status NOT IN ('rejected','withdrawn')) AS applications,
        SUM(kind='interest' AND status NOT IN ('rejected','withdrawn')) AS interest,
        SUM(status='shortlisted') AS shortlisted,
        SUM(status='interview') AS interviews,
        SUM(status='new') AS new
       FROM candidates WHERE biz=?`,
    ).bind(biz),
  ]);
  const c = (counts.results[0] || {}) as Record<string, number | null>;
  return json({
    items: list.results,
    counts: {
      applications: c.applications || 0,
      interest: c.interest || 0,
      shortlisted: c.shortlisted || 0,
      interviews: c.interviews || 0,
      new: c.new || 0,
    },
  });
});

export const getCandidate = admin(async ({ env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  const row = await env
    .DB!.prepare("SELECT *, cv_key IS NOT NULL AS has_cv FROM candidates WHERE id=? AND biz=?")
    .bind(id, biz)
    .first();
  if (!row) return json({ error: "Not found" }, 404);
  delete (row as Record<string, unknown>).cv_key;
  return json(row);
});

export const updateCandidate = admin(async ({ request, env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  const r = validateCandidateUpdate(await readJson(request));
  if (!r.ok) return json({ error: r.error }, 422);
  const sets: string[] = [];
  const args: unknown[] = [];
  if (r.value.status !== undefined) sets.push("status=?") && args.push(r.value.status);
  if (r.value.notes !== undefined) sets.push("notes=?") && args.push(r.value.notes);
  if (r.value.interviewAt !== undefined) sets.push("interview_at=?") && args.push(r.value.interviewAt);
  if (!sets.length) return json({ error: "Nothing to update" }, 422);
  sets.push("updated_at=?");
  args.push(new Date().toISOString());
  const res = await env
    .DB!.prepare(`UPDATE candidates SET ${sets.join(",")} WHERE id=? AND biz=?`)
    .bind(...args, id, biz)
    .run();
  if (!res.meta.changes) return json({ error: "Not found" }, 404);
  return json({ ok: true });
});

/** Permanently deletes a candidate and their CV (e.g. a deletion request). */
export const deleteCandidate = admin(async ({ env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  const row = await env
    .DB!.prepare("SELECT cv_key FROM candidates WHERE id=? AND biz=?")
    .bind(id, biz)
    .first<{ cv_key: string | null }>();
  if (!row) return json({ error: "Not found" }, 404);
  if (row.cv_key) await env.CVS!.delete(row.cv_key);
  await env.DB!.prepare("DELETE FROM candidates WHERE id=? AND biz=?").bind(id, biz).run();
  return json({ ok: true });
});

/** Streams a CV to a signed-in admin. Always downloaded, never displayed inline. */
export const downloadCv = admin(async ({ env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  const row = await env
    .DB!.prepare("SELECT cv_key, cv_name, ref FROM candidates WHERE id=? AND biz=?")
    .bind(id, biz)
    .first<{ cv_key: string | null; cv_name: string | null; ref: string }>();
  if (!row?.cv_key) return json({ error: "No CV" }, 404);
  const obj = await env.CVS!.get(row.cv_key);
  if (!obj) return json({ error: "No CV" }, 404);
  const name = safeFileName(`${row.ref} ${row.cv_name || "cv"}`);
  return new Response(obj.body, {
    headers: {
      "content-type": obj.httpMetadata?.contentType || "application/octet-stream",
      "content-disposition": `attachment; filename="${name.replace(/"/g, "")}"`,
      "cache-control": "no-store",
    },
  });
});

/** All vacancies (open and closed). */
export const adminVacancies = admin(async ({ env, biz }) => {
  const { results } = await env
    .DB!.prepare("SELECT id,title,employment,location,summary,duties,status,sort FROM vacancies WHERE biz=? ORDER BY sort, id")
    .bind(biz)
    .all<{
      id: number;
      title: string;
      employment: string;
      location: string;
      summary: string;
      duties: string;
      status: string;
    }>();
  return json({ vacancies: results.map(toVacancy) });
});

export const createVacancy = admin(async ({ request, env, biz }) => {
  const r = validateVacancy(await readJson(request));
  if (!r.ok) return json({ error: r.error }, 422);
  const v = r.value;
  const now = new Date().toISOString();
  const row = await env
    .DB!.prepare(
      "INSERT INTO vacancies (biz,title,employment,location,summary,duties,status,sort,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?) RETURNING id",
    )
    .bind(biz, v.title, v.employment, CAREERS_BIZ[biz], v.summary, JSON.stringify(v.duties), v.status, v.sort, now, now)
    .first<{ id: number }>();
  return json({ ok: true, id: row!.id });
});

export const updateVacancy = admin(async ({ request, env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  const r = validateVacancy(await readJson(request));
  if (!r.ok) return json({ error: r.error }, 422);
  const v = r.value;
  const res = await env
    .DB!.prepare(
      "UPDATE vacancies SET title=?,employment=?,location=?,summary=?,duties=?,status=?,sort=?,updated_at=? WHERE id=? AND biz=?",
    )
    .bind(
      v.title,
      v.employment,
      CAREERS_BIZ[biz],
      v.summary,
      JSON.stringify(v.duties),
      v.status,
      v.sort,
      new Date().toISOString(),
      id,
      biz,
    )
    .run();
  if (!res.meta.changes) return json({ error: "Not found" }, 404);
  return json({ ok: true });
});

export const deleteVacancy = admin(async ({ env, params, biz }) => {
  const id = idParam(params);
  if (!id) return json({ error: "Not found" }, 404);
  await env.DB!.prepare("DELETE FROM vacancies WHERE id=? AND biz=?").bind(id, biz).run();
  return json({ ok: true });
});

/** Daily clean-up: removes registered interest and closed applications older than the retention period. */
export async function purgeOldCandidates(env: Env, days: number) {
  if (!env.DB || !env.CVS) return 0;
  const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
  const where =
    "(kind='interest' AND created_at < ?1) OR (kind='application' AND status IN ('rejected','withdrawn','hired') AND updated_at < ?1)";
  const { results } = await env.DB.prepare(`SELECT id, cv_key FROM candidates WHERE ${where}`)
    .bind(cutoff)
    .all<{ id: number; cv_key: string | null }>();
  const keys = results.map((r) => r.cv_key).filter((k): k is string => !!k);
  if (keys.length) await env.CVS.delete(keys);
  if (results.length) await env.DB.prepare(`DELETE FROM candidates WHERE ${where}`).bind(cutoff).run();
  return results.length;
}
