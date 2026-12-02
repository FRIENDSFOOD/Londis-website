import {
  ANY_POSITION,
  applicantEmail,
  businessEmail,
  checkCv,
  makeRef,
  safeFileName,
  validateCandidate,
} from "../lib/careers";
import { json, sameOrigin, type Handler } from "../lib/env";
import { verifyTurnstile } from "../lib/turnstile";

const STORE = "Londis - Bath Lane";
const MAX_BODY = 6 * 1024 * 1024;

type VacancyRow = {
  id: number;
  title: string;
  employment: string;
  location: string;
  summary: string;
  duties: string;
  status: string;
};

export const toVacancy = (r: VacancyRow) => ({ ...r, duties: JSON.parse(r.duties || "[]") as string[] });

/** Public: open vacancies for the careers page. */
export const listVacancies: Handler = async ({ env }) => {
  if (!env.DB) return json({ vacancies: [] });
  const { results } = await env.DB.prepare(
    "SELECT id,title,employment,location,summary,duties,status FROM vacancies WHERE status IN ('hiring','interest') ORDER BY sort, id",
  ).all<VacancyRow>();
  return json({ vacancies: results.map(toVacancy) }, 200, { "cache-control": "public, max-age=60" });
};

/** Public: a career application or registered interest, with optional CV. */
export const apply: Handler = async ({ request, env }) => {
  if (!env.DB || !env.CVS || !env.EMAIL || !env.CONTACT_TO || !env.CONTACT_FROM)
    return json({ error: "Applications are not set up yet" }, 503);
  if (!sameOrigin(request)) return json({ error: "Forbidden" }, 403);
  if (!(request.headers.get("content-type") || "").includes("multipart/form-data"))
    return json({ error: "Expected a form" }, 415);
  if (Number(request.headers.get("content-length") || 0) > MAX_BODY) return json({ error: "Too large" }, 413);

  const ip = request.headers.get("cf-connecting-ip");
  if (env.CONTACT_LIMIT) {
    const { success } = await env.CONTACT_LIMIT.limit({ key: `careers:${ip || "unknown"}` });
    if (!success) return json({ error: "Too many attempts. Please try again in a minute." }, 429);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Invalid form" }, 400);
  }
  const fields: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;

  const result = validateCandidate(fields);
  if (!result.ok) return result.spam ? json({ ok: true, ref: "" }) : json({ error: result.error }, 422);
  const c = result.value;

  if (!(await verifyTurnstile(env.TURNSTILE_SECRET, fields["cf-turnstile-response"] || "", ip)))
    return json({ error: "Please complete the security check and try again." }, 400);

  // Applications must be for an open vacancy
  if (c.kind === "application") {
    const vac = await env.DB.prepare("SELECT title FROM vacancies WHERE id=? AND status='hiring'")
      .bind(c.vacancyId)
      .first<{ title: string }>();
    if (!vac)
      return json({ error: "Sorry, that vacancy has just closed. Please register your interest instead." }, 409);
    c.position = vac.title;
  } else if (c.position !== ANY_POSITION) {
    const role = await env.DB.prepare("SELECT title FROM vacancies WHERE title=? AND status IN ('hiring','interest')")
      .bind(c.position)
      .first<{ title: string }>();
    if (!role) return json({ error: "Please choose a role from the list" }, 422);
  }

  // Optional CV
  let cvKey: string | null = null;
  let cvName: string | null = null;
  const file = form.get("cv");
  if (file && typeof file !== "string" && file.size > 0) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const chk = checkCv(file.name, buf.byteLength, buf.subarray(0, 8));
    if (!chk.ok) return json({ error: chk.error }, 422);
    cvKey = `cv/${crypto.randomUUID()}.${chk.value.ext}`;
    cvName = safeFileName(file.name);
    await env.CVS.put(cvKey, buf, {
      httpMetadata: { contentType: chk.value.mime },
      customMetadata: { originalName: cvName },
    });
  }

  const now = new Date().toISOString();
  let id: number;
  try {
    const row = await env.DB.prepare(
      `INSERT INTO candidates (kind,vacancy_id,position,name,email,phone,location,employment,days,times,experience,right_to_work,additional,cv_key,cv_name,status,consent_at,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?) RETURNING id`,
    )
      .bind(
        c.kind,
        c.vacancyId,
        c.position,
        c.name,
        c.email,
        c.phone,
        c.location,
        c.employment,
        c.days,
        c.times,
        c.experience,
        c.rightToWork,
        c.additional,
        cvKey,
        cvName,
        now,
        now,
        now,
      )
      .first<{ id: number }>();
    id = row!.id;
  } catch (e) {
    if (cvKey) await env.CVS.delete(cvKey);
    throw e;
  }
  const ref = makeRef(c.kind, id);
  await env.DB.prepare("UPDATE candidates SET ref=? WHERE id=?").bind(ref, id).run();

  const adminUrl = `${new URL(request.url).origin}/admin?tab=recruitment&id=${id}`;
  const biz = businessEmail(c, ref, adminUrl, !!cvKey, STORE);
  try {
    await env.EMAIL.send({
      from: { name: STORE, email: env.CONTACT_FROM },
      to: env.CONTACT_TO,
      replyTo: { name: c.name, email: c.email },
      ...biz,
    });
  } catch (e) {
    // The record is saved, so nothing is lost; it shows in the admin dashboard.
    console.error("careers business email failed", e);
  }

  let confirmationSent = false;
  if (env.APPLICANT_EMAIL) {
    try {
      await env.APPLICANT_EMAIL.send({
        from: { name: `${STORE} Recruitment`, email: env.CONTACT_TO },
        to: c.email,
        replyTo: env.CONTACT_TO,
        ...applicantEmail(c, ref, STORE),
      });
      confirmationSent = true;
    } catch (e) {
      console.warn("applicant confirmation not sent", e);
    }
  }

  return json({ ok: true, ref, confirmationSent });
};
