/** Small fetch helper for the admin API (same-origin, Cloudflare Access cookie). */
export const ADMIN_API = `${import.meta.env.BASE_URL}api/admin`;

/** The business open in the admin ("" = Londis). Added to every admin request as ?b=… */
let BIZ = "";
export const setAdminBiz = (b: string) => void (BIZ = b);
export const adminBiz = () => BIZ;
export const withBiz = (path: string) =>
  BIZ && !/[?&]b=/.test(path) ? `${path}${path.includes("?") ? "&" : "?"}b=${BIZ}` : path;

export async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${ADMIN_API}${withBiz(path)}`, {
    credentials: "same-origin",
    ...init,
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  const body = isJson ? await res.json() : null;
  if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`);
  return body as T;
}

export type Counts = { applications: number; interest: number; shortlisted: number; interviews: number; new: number };

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Ask before removing something. Returns true if the person confirmed. */
export const confirmDelete = (what: string) =>
  window.confirm(`Delete ${what}?\n\nIt's removed when you press Save. You can leave the page without saving to undo it.`);
