/**
 * Google Business Profile sync: turns our opening hours into Google's format,
 * and encrypts the stored Google refresh token. Pure helpers (unit-tested).
 */
import type { DayHours, SeasonalHours } from "../../src/config/site";

export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/business.manage";
export const KV_GOOGLE = "google:connection";
export const KV_GOOGLE_SYNC = "google:lastSync";
export const KV_GOOGLE_REVIEWS = "google:reviews";
export const kvState = (s: string) => `google:state:${s}`;

const DAY_ENUM: Record<string, string> = {
  monday: "MONDAY",
  tuesday: "TUESDAY",
  wednesday: "WEDNESDAY",
  thursday: "THURSDAY",
  friday: "FRIDAY",
  saturday: "SATURDAY",
  sunday: "SUNDAY",
};
const ORDER = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

type TimeOfDay = { hours: number; minutes: number };
type GDate = { year: number; month: number; day: number };

const time = (hhmm: string): TimeOfDay => {
  const [h, m] = hhmm.split(":").map(Number);
  return { hours: h, minutes: m };
};
const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const gdate = (iso: string): GDate => {
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: m, day: d };
};
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Weekly hours → Google regularHours. Closed days are left out; past-midnight closes roll to the next day. */
export function toRegularHours(hours: DayHours[]) {
  const periods = [];
  for (const h of hours) {
    const openDay = DAY_ENUM[h.day.toLowerCase()];
    if (!openDay || h.closed) continue;
    const overnight = mins(h.close) <= mins(h.open);
    const closeDay = overnight ? ORDER[(ORDER.indexOf(openDay) + 1) % 7] : openDay;
    periods.push({ openDay, openTime: time(h.open), closeDay, closeTime: time(h.close) });
  }
  return { periods };
}

/** Seasonal/holiday hours (today onwards, max 120 days ahead) → Google specialHours. */
export function toSpecialHours(list: SeasonalHours[], todayIso: string) {
  const days: { date: string; s: SeasonalHours }[] = [];
  const last = addDays(todayIso, 120);
  for (const s of list) {
    const from = s.date ?? s.from;
    const to = s.date ?? s.to ?? s.from;
    if (!from || !to) continue;
    for (let d = from, i = 0; d <= to && i < 60; d = addDays(d, 1), i++) {
      if (d >= todayIso && d <= last) days.push({ date: d, s });
    }
  }
  const specialHourPeriods = days.map(({ date, s }) => {
    if (s.closed || !s.open || !s.close) return { startDate: gdate(date), closed: true };
    const overnight = mins(s.close) <= mins(s.open);
    return {
      startDate: gdate(date),
      openTime: time(s.open),
      endDate: gdate(overnight ? addDays(date, 1) : date),
      closeTime: time(s.close),
      closed: false,
    };
  });
  return { specialHourPeriods };
}

/** Today's date in the shop's time zone. */
export const londonToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(now);

// --- token encryption (AES-GCM, key derived from the client secret) ---
const keyFor = async (secret: string) =>
  crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${secret}:londis-google-token-v1`)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encryptToken(token: string, secret: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFor(secret), new TextEncoder().encode(token)),
  );
  return `${b64(iv)}.${b64(ct)}`;
}

export async function decryptToken(blob: string, secret: string) {
  const [iv, ct] = blob.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await keyFor(secret), unb64(ct));
  return new TextDecoder().decode(pt);
}

const STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

export type PublicReview = { author: string; stars: number; text: string; date: string };

/** "Jane Smith" → "Jane S." (keeps reviewers' surnames off our site). */
export const shortName = (n: string) => {
  const parts = n.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Google user";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

/** Google v4 reviews response → what the website shows (latest reviews with text, any rating). */
export function toPublicReviews(
  body: {
    averageRating?: number;
    totalReviewCount?: number;
    reviews?: {
      reviewer?: { displayName?: string; isAnonymous?: boolean };
      starRating?: string;
      comment?: string;
      createTime?: string;
    }[];
  },
  max = 3,
) {
  const reviews: PublicReview[] = [];
  for (const r of body.reviews ?? []) {
    const text = (r.comment ?? "").split("(Translated by Google)")[0].trim();
    if (!text || !r.starRating || !STARS[r.starRating]) continue;
    reviews.push({
      author: r.reviewer?.isAnonymous ? "Google user" : shortName(r.reviewer?.displayName ?? ""),
      stars: STARS[r.starRating],
      text: text.length > 400 ? `${text.slice(0, 397)}…` : text,
      date: (r.createTime ?? "").slice(0, 10),
    });
    if (reviews.length >= max) break;
  }
  return {
    rating: typeof body.averageRating === "number" ? Math.round(body.averageRating * 10) / 10 : null,
    count: body.totalReviewCount ?? 0,
    reviews,
  };
}

/* ---------- Business Profile Performance (views, calls, directions) ---------- */

export const INSIGHT_METRICS = [
  "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
  "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
  "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
  "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
  "CALL_CLICKS",
  "BUSINESS_DIRECTION_REQUESTS",
  "WEBSITE_CLICKS",
] as const;

type DatedValue = { date?: { year: number; month: number; day: number }; value?: string };
type PerfResponse = {
  multiDailyMetricTimeSeries?: {
    dailyMetricTimeSeries?: { dailyMetric?: string; timeSeries?: { datedValues?: DatedValue[] } }[];
  }[];
};

export type InsightDay = {
  day: string;
  search: number;
  maps: number;
  calls: number;
  directions: number;
  website: number;
};

/** Google's per-metric daily series → one row per day with the numbers the admin shows. */
export function toInsightDays(body: PerfResponse): InsightDay[] {
  const days = new Map<string, InsightDay>();
  for (const group of body.multiDailyMetricTimeSeries ?? [])
    for (const s of group.dailyMetricTimeSeries ?? [])
      for (const v of s.timeSeries?.datedValues ?? []) {
        if (!v.date) continue;
        const day = `${v.date.year}-${String(v.date.month).padStart(2, "0")}-${String(v.date.day).padStart(2, "0")}`;
        const row = days.get(day) ?? { day, search: 0, maps: 0, calls: 0, directions: 0, website: 0 };
        const n = Number(v.value ?? 0) || 0;
        const m = s.dailyMetric ?? "";
        if (m.includes("_SEARCH")) row.search += n;
        else if (m.includes("_MAPS")) row.maps += n;
        else if (m === "CALL_CLICKS") row.calls += n;
        else if (m === "BUSINESS_DIRECTION_REQUESTS") row.directions += n;
        else if (m === "WEBSITE_CLICKS") row.website += n;
        days.set(day, row);
      }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/* ---------- Google posts (Business Profile "updates") ---------- */

export const POST_BUTTONS = ["NONE", "CALL", "LEARN_MORE", "ORDER", "SHOP", "BOOK", "SIGN_UP"] as const;
export type PostButton = (typeof POST_BUTTONS)[number];
export type PostKind = "STANDARD" | "OFFER" | "EVENT";

export type PostInput = {
  kind?: string;
  summary?: string;
  button?: string;
  url?: string;
  title?: string; // offer / event title
  start?: string; // YYYY-MM-DD (offer / event)
  end?: string;
  coupon?: string;
  terms?: string;
  imageUrl?: string;
};

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const toGDate = (d: string) => {
  const m = ISO_DAY.exec(d)!;
  return { year: +m[1], month: +m[2], day: +m[3] };
};
const httpsUrl = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" ? x.toString() : null;
  } catch {
    return null;
  }
};

/** Validates an admin form and builds the Google v4 LocalPost body. Throws a friendly message on bad input. */
export function buildLocalPost(input: PostInput, todayIso: string) {
  const kind = (["STANDARD", "OFFER", "EVENT"].includes(String(input.kind)) ? input.kind : "STANDARD") as PostKind;
  const summary = String(input.summary ?? "").trim();
  if (!summary) throw new Error("Write some text for the post.");
  if (summary.length > 1500) throw new Error("Post text is too long (max 1,500 characters).");
  if (/(\+44|\b0)\s?\d{3,4}\s?\d{3}\s?\d{3,4}\b/.test(summary))
    throw new Error("Google rejects posts with phone numbers in the text — use the “Call now” button instead.");

  const post: Record<string, unknown> = { languageCode: "en-GB", summary, topicType: kind };

  const button = (POST_BUTTONS as readonly string[]).includes(String(input.button)) ? (input.button as PostButton) : "NONE";
  if (button === "CALL") post.callToAction = { actionType: "CALL" };
  else if (button !== "NONE") {
    const url = httpsUrl(String(input.url ?? "").trim());
    if (!url) throw new Error("The button needs a web link starting with https://");
    post.callToAction = { actionType: button, url };
  }

  if (kind !== "STANDARD") {
    const title = String(input.title ?? "").trim();
    if (!title) throw new Error(kind === "OFFER" ? "Give the offer a title." : "Give the event a title.");
    if (title.length > 58) throw new Error("Title is too long (max 58 characters).");
    const start = String(input.start ?? "");
    const end = String(input.end ?? "");
    if (!ISO_DAY.test(start) || !ISO_DAY.test(end)) throw new Error("Choose a start and end date.");
    if (end < start) throw new Error("The end date is before the start date.");
    if (end < todayIso) throw new Error("The end date has already passed.");
    post.event = { title, schedule: { startDate: toGDate(start), endDate: toGDate(end) } };
    if (kind === "OFFER") {
      const coupon = String(input.coupon ?? "").trim().slice(0, 58);
      const terms = String(input.terms ?? "").trim().slice(0, 5000);
      if (coupon || terms) post.offer = { ...(coupon && { couponCode: coupon }), ...(terms && { termsConditions: terms }) };
    }
  }

  if (input.imageUrl) {
    const img = httpsUrl(String(input.imageUrl));
    if (!img) throw new Error("Bad image link.");
    post.media = [{ mediaFormat: "PHOTO", sourceUrl: img }];
  }
  return post;
}

type GDateOpt = { year?: number; month?: number; day?: number };
export type RawLocalPost = {
  name: string;
  summary?: string;
  topicType?: string;
  state?: string;
  createTime?: string;
  searchUrl?: string;
  callToAction?: { actionType?: string; url?: string };
  event?: { title?: string; schedule?: { startDate?: GDateOpt; endDate?: GDateOpt } };
  offer?: { couponCode?: string };
  media?: { googleUrl?: string; sourceUrl?: string }[];
};
const fromGDate = (d?: GDateOpt) =>
  d?.year ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}` : "";

export function toAdminPosts(posts: RawLocalPost[] = []) {
  return posts.map((p) => ({
    name: p.name,
    kind: p.topicType ?? "STANDARD",
    summary: p.summary ?? "",
    state: p.state ?? "",
    created: p.createTime ?? "",
    link: p.searchUrl ?? "",
    button: p.callToAction?.actionType ?? "",
    title: p.event?.title ?? "",
    start: fromGDate(p.event?.schedule?.startDate),
    end: fromGDate(p.event?.schedule?.endDate),
    coupon: p.offer?.couponCode ?? "",
    image: p.media?.[0]?.googleUrl ?? "",
  }));
}

/** Only real JPEG / PNG files are accepted for post photos. */
export function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  return null;
}
export const kvPostImage = (id: string) => `google:postimg:${id}`;
