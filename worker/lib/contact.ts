/**
 * Validation and formatting for website form submissions (contact + careers).
 * Pure functions, so they can be unit-tested without Cloudflare.
 */

export const FORM_TYPES = ["Website enquiry", "Job application"] as const;
export type FormType = (typeof FORM_TYPES)[number];

/** Allowed fields and their maximum lengths. Anything else is ignored. */
const FIELDS: Record<string, number> = {
  name: 100,
  email: 200,
  phone: 30,
  role: 100,
  availability: 300,
  message: 3000,
};

const LABELS: Record<string, string> = {
  name: "Name",
  email: "Email",
  phone: "Phone",
  role: "Role",
  availability: "Availability",
  message: "Message",
};

export type ContactSubmission = { type: FormType; fields: Record<string, string> };

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

/** Removes control characters (incl. CR/LF where a single line is expected). */
const clean = (v: string, multiline: boolean) =>
  // eslint-disable-next-line no-control-regex
  v.replace(multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, " ").trim();

export function validateContact(
  body: unknown,
): { ok: true; value: ContactSubmission } | { ok: false; error: string; spam?: boolean } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Invalid form" };
  const b = body as Record<string, unknown>;

  // Honeypot: real visitors never see or fill this field.
  if (typeof b.website === "string" && b.website.trim() !== "") return { ok: false, error: "Rejected", spam: true };

  if (!FORM_TYPES.includes(b.formType as FormType)) return { ok: false, error: "Unknown form" };

  const fields: Record<string, string> = {};
  for (const [key, max] of Object.entries(FIELDS)) {
    const v = b[key];
    if (v === undefined || v === null || v === "") continue;
    if (typeof v !== "string") return { ok: false, error: `Invalid ${key}` };
    const c = clean(v, key === "message" || key === "availability");
    if (c.length > max) return { ok: false, error: `${LABELS[key]} is too long` };
    if (c) fields[key] = c;
  }

  if (!fields.name) return { ok: false, error: "Name is required" };
  if (!fields.email || !EMAIL_RE.test(fields.email)) return { ok: false, error: "A valid email is required" };
  if (b.formType === "Website enquiry" && !fields.message) return { ok: false, error: "Message is required" };

  return { ok: true, value: { type: b.formType as FormType, fields } };
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Builds the email the shop receives. */
export function formatContactEmail(sub: ContactSubmission, storeName: string) {
  const rows = Object.entries(sub.fields).map(([k, v]) => [LABELS[k], v] as const);
  const subject = `${sub.type} from ${sub.fields.name} – ${storeName}`;
  const text = [
    `${sub.type} (from ${storeName} website)`,
    "",
    ...rows.map(([l, v]) => `${l}: ${v}`),
    "",
    "Reply to this email to answer the customer directly.",
  ].join("\n");
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#1F2328">
<h2 style="color:#1E7B34;margin:0 0 4px">${escapeHtml(sub.type)}</h2>
<p style="margin:0 0 16px;color:#555">From the ${escapeHtml(storeName)} website</p>
<table cellpadding="6" style="border-collapse:collapse">${rows
    .map(
      ([l, v]) =>
        `<tr><td style="vertical-align:top;font-weight:bold;white-space:nowrap">${escapeHtml(l)}</td><td style="white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
    )
    .join("")}</table>
<p style="margin-top:16px;color:#555;font-size:13px">Reply to this email to answer the customer directly.</p>
</body></html>`;
  return { subject, text, html };
}
