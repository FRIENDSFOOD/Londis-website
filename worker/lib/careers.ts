import {
  BRANCHES,
  CV_MAX_MB,
  DAYS,
  EMPLOYMENT,
  RIGHT_TO_WORK,
  ROLE_STATUSES,
  STATUSES,
  type CandidateStatus,
  type RoleStatus,
} from "../../src/lib/careersOptions";
/**
 * Careers: validation, references and email wording.
 * Pure functions (no Cloudflare APIs) so they can be unit-tested.
 */

export {
  ANY_POSITION,
  BRANCHES,
  DAYS,
  EMPLOYMENT,
  RETENTION_DAYS,
  RIGHT_TO_WORK,
  ROLE_STATUSES,
  STATUSES,
} from "../../src/lib/careersOptions";
export type { CandidateStatus } from "../../src/lib/careersOptions";
export type Kind = "application" | "interest";

export const CV_MAX_BYTES = CV_MAX_MB * 1024 * 1024;
const CV_TYPES: Record<string, { mime: string; magic: number[] }> = {
  pdf: { mime: "application/pdf", magic: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  docx: {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    magic: [0x50, 0x4b, 0x03, 0x04], // zip
  },
  doc: { mime: "application/msword", magic: [0xd0, 0xcf, 0x11, 0xe0] }, // OLE
};

export type CandidateInput = {
  kind: Kind;
  vacancyId: number | null;
  position: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  employment: string;
  days: string;
  times: string;
  experience: string;
  rightToWork: string;
  additional: string;
};

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
const PHONE_RE = /^\+?[\d\s()-]{9,20}$/;

// eslint-disable-next-line no-control-regex
const oneLine = (v: string) =>
  v
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
// eslint-disable-next-line no-control-regex
const multiLine = (v: string) => v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim();

type Result<T> = { ok: true; value: T } | { ok: false; error: string; spam?: boolean };

/** Validates a careers form (fields as strings, e.g. from FormData). */
export function validateCandidate(f: Record<string, string | undefined>): Result<CandidateInput> {
  const get = (k: string) => (typeof f[k] === "string" ? (f[k] as string) : "");
  if (get("website").trim()) return { ok: false, error: "Rejected", spam: true };

  const kind = get("kind");
  if (kind !== "application" && kind !== "interest") return { ok: false, error: "Unknown form" };

  const v: CandidateInput = {
    kind,
    vacancyId: null,
    position: oneLine(get("position")),
    name: oneLine(get("name")),
    email: oneLine(get("email")).toLowerCase(),
    phone: oneLine(get("phone")),
    location: oneLine(get("location")),
    employment: oneLine(get("employment")),
    days: get("days")
      .split(",")
      .map((d) => d.trim())
      .filter((d) => (DAYS as readonly string[]).includes(d))
      .filter((d, i, a) => a.indexOf(d) === i)
      .join(", "),
    times: oneLine(get("times")),
    experience: multiLine(get("experience")),
    rightToWork: oneLine(get("rightToWork")),
    additional: multiLine(get("additional")),
  };

  const max: [keyof CandidateInput, number, string][] = [
    ["name", 100, "Name"],
    ["email", 200, "Email"],
    ["phone", 20, "Mobile number"],
    ["position", 200, "Position"],
    ["times", 200, "Available times"],
    ["experience", 2000, "Previous experience"],
    ["additional", 2000, "Additional information"],
  ];
  for (const [k, n, label] of max) if (String(v[k]).length > n) return { ok: false, error: `${label} is too long` };

  if (v.name.length < 2) return { ok: false, error: "Please enter your full name" };
  if (!EMAIL_RE.test(v.email)) return { ok: false, error: "Please enter a valid email address" };
  if (!PHONE_RE.test(v.phone)) return { ok: false, error: "Please enter a valid mobile number" };
  if (!(BRANCHES as readonly string[]).includes(v.location)) return { ok: false, error: "Please choose a location" };
  if (!(EMPLOYMENT as readonly string[]).includes(v.employment))
    return { ok: false, error: "Please choose an employment type" };
  if (!v.days) return { ok: false, error: "Please choose the days you are available" };
  if (get("consent") !== "yes") return { ok: false, error: "Please agree to the privacy notice" };

  if (kind === "application") {
    const id = Number(get("vacancyId"));
    if (!Number.isInteger(id) || id <= 0) return { ok: false, error: "Please choose a position" };
    v.vacancyId = id;
    if (!(RIGHT_TO_WORK as readonly string[]).includes(v.rightToWork))
      return { ok: false, error: "Please answer the right to work question" };
  } else {
    v.rightToWork = "";
    if (!v.position) return { ok: false, error: "Please choose the kind of role you are interested in" };
  }
  return { ok: true, value: v };
}

/** Checks a CV upload by size, extension and file signature. Returns the stored content type. */
export function checkCv(name: string, size: number, head: Uint8Array): Result<{ ext: string; mime: string }> {
  const ext = (name.split(".").pop() || "").toLowerCase();
  const t = CV_TYPES[ext];
  if (!t) return { ok: false, error: "CV must be a PDF or Word document" };
  if (size <= 0) return { ok: false, error: "The CV file is empty" };
  if (size > CV_MAX_BYTES) return { ok: false, error: "CV must be 5 MB or smaller" };
  if (!t.magic.every((b, i) => head[i] === b)) return { ok: false, error: "That file doesn't look like a valid CV" };
  return { ok: true, value: { ext, mime: t.mime } };
}

/** A safe file name for downloads. */
export const safeFileName = (name: string) =>
  name
    .replace(/[^\w.\- ]+/g, "_")
    .replace(/\s+/g, " ")
    .slice(-100)
    .trim() || "cv";

export const makeRef = (kind: Kind, id: number) =>
  `${kind === "application" ? "APP" : "INT"}-${String(id).padStart(6, "0")}`;

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const table = (rows: [string, string][]) =>
  `<table cellpadding="6" style="border-collapse:collapse">${rows
    .map(
      ([l, v]) =>
        `<tr><td style="vertical-align:top;font-weight:bold;white-space:nowrap">${escapeHtml(l)}</td><td style="white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
    )
    .join("")}</table>`;

const wrap = (body: string) =>
  `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#1F2328;line-height:1.5">${body}</body></html>`;

/** Email to the shop about a new submission. No CV attached: it opens through the admin login. */
export function businessEmail(c: CandidateInput, ref: string, adminUrl: string, hasCv: boolean, store: string) {
  const isApp = c.kind === "application";
  const subject = isApp
    ? `New Career Application - ${c.position} (${ref})`
    : `New Registered Interest - ${c.name} (${ref})`;
  const rows: [string, string][] = [
    ["Reference", ref],
    ["Name", c.name],
    ["Email", c.email],
    ["Mobile", c.phone],
    [isApp ? "Position" : "Interested in", c.position],
    ["Location", c.location],
    ["Employment", c.employment],
    ["Available days", c.days],
    ...(c.times ? ([["Available times", c.times]] as [string, string][]) : []),
    ["Experience", c.experience || "—"],
    ...(isApp ? ([["Right to work in the UK", c.rightToWork]] as [string, string][]) : []),
    ...(c.additional ? ([["Additional information", c.additional]] as [string, string][]) : []),
    ["CV", hasCv ? "Uploaded – open securely in admin (sign-in required)" : "Not provided"],
  ];
  const text = [
    `${isApp ? "New career application" : "New registered interest"} – ${store}`,
    "",
    ...rows.map(([l, v]) => `${l}: ${v}`),
    "",
    `Open in admin: ${adminUrl}`,
    "Reply to this email to contact the candidate.",
  ].join("\n");
  const html = wrap(
    `<h2 style="color:#1E7B34;margin:0 0 4px">${isApp ? "New career application" : "New registered interest"}</h2>
<p style="margin:0 0 16px;color:#555">${escapeHtml(store)} website</p>${table(rows)}
<p style="margin:20px 0"><a href="${escapeHtml(adminUrl)}" style="background:#1E7B34;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Open in admin</a></p>
<p style="color:#555;font-size:13px">Reply to this email to contact the candidate. The CV is only available after signing in.</p>`,
  );
  return { subject, text, html };
}

/** Confirmation to the candidate. Fixed wording: only their first name and reference are inserted. */
export function applicantEmail(c: CandidateInput, ref: string, store: string) {
  const first = c.name.split(" ")[0];
  const isApp = c.kind === "application";
  const subject = isApp ? "Thank you for your application" : "Thank you for registering your interest";
  const lines = isApp
    ? [
        `Hi ${first},`,
        "",
        `Thank you for your interest in joining our team at ${store}. We have successfully received your application for ${c.position}.`,
        "",
        "If your experience and availability match our requirements, a member of our team will contact you.",
      ]
    : [
        `Hi ${first},`,
        "",
        `Thank you for registering your interest in working at ${store}.`,
        "",
        "We'll keep your details on file for up to 6 months and may contact you if a suitable vacancy, temporary shift or holiday cover becomes available.",
      ];
  const footer = [
    "",
    `Your reference: ${ref}`,
    "",
    "To update or withdraw your details, or ask us to delete them, just reply to this email.",
    "",
    "Kind regards,",
    "Recruitment Team",
    store,
  ];
  const text = [...lines, ...footer].join("\n");
  const html = wrap(
    [...lines, ...footer].map((l) => (l ? `<p style="margin:0">${escapeHtml(l)}</p>` : "<br>")).join(""),
  );
  return { subject, text, html };
}

/** Validates an admin update to a candidate. */
export function validateCandidateUpdate(
  b: unknown,
): Result<{ status?: CandidateStatus; notes?: string; interviewAt?: string | null }> {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, error: "Invalid update" };
  const o = b as Record<string, unknown>;
  const out: { status?: CandidateStatus; notes?: string; interviewAt?: string | null } = {};
  if (o.status !== undefined) {
    if (!(STATUSES as readonly unknown[]).includes(o.status)) return { ok: false, error: "Unknown status" };
    out.status = o.status as CandidateStatus;
  }
  if (o.notes !== undefined) {
    if (typeof o.notes !== "string" || o.notes.length > 5000) return { ok: false, error: "Notes are too long" };
    out.notes = multiLine(o.notes);
  }
  if (o.interviewAt !== undefined) {
    if (o.interviewAt === null || o.interviewAt === "") out.interviewAt = null;
    else if (typeof o.interviewAt === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(o.interviewAt))
      out.interviewAt = o.interviewAt;
    else return { ok: false, error: "Invalid interview date" };
  }
  return { ok: true, value: out };
}

export type VacancyInput = {
  title: string;
  employment: string;
  location: string;
  summary: string;
  duties: string[];
  status: RoleStatus;
  sort: number;
};

/** Validates a role created or edited in admin. `employmentTypes` is a list of EMPLOYMENT values. */
export function validateVacancy(b: unknown): Result<VacancyInput> {
  if (!b || typeof b !== "object" || Array.isArray(b)) return { ok: false, error: "Invalid role" };
  const o = b as Record<string, unknown>;
  const str = (k: string, max: number) => (typeof o[k] === "string" ? oneLine(o[k] as string).slice(0, max + 1) : "");
  const types = Array.isArray(o.employmentTypes)
    ? (EMPLOYMENT as readonly string[]).filter((t) => (o.employmentTypes as unknown[]).includes(t))
    : [];
  const v: VacancyInput = {
    title: str("title", 80),
    employment: types.join(", "),
    location: str("location", 80),
    summary: str("summary", 300),
    duties: Array.isArray(o.duties)
      ? (o.duties as unknown[])
          .filter((d): d is string => typeof d === "string")
          .map(oneLine)
          .filter(Boolean)
      : [],
    status: (ROLE_STATUSES as readonly unknown[]).includes(o.status) ? (o.status as RoleStatus) : "hiring",
    sort: Number.isInteger(o.sort) ? Math.max(0, Math.min(999, o.sort as number)) : 0,
  };
  if (v.title.length < 2 || v.title.length > 80)
    return { ok: false, error: "Job title is required (max 80 characters)" };
  if (!types.length) return { ok: false, error: "Choose at least one employment type" };
  if (!(BRANCHES as readonly string[]).includes(v.location)) return { ok: false, error: "Please choose a branch" };
  if (v.summary.length > 300) return { ok: false, error: "Summary is too long" };
  if (v.duties.length > 10 || v.duties.some((d) => d.length > 120))
    return { ok: false, error: "Up to 10 responsibilities, 120 characters each" };
  return { ok: true, value: v };
}
