/**
 * Google Business Profile sync: turns our opening hours into Google's format,
 * and encrypts the stored Google refresh token. Pure helpers (unit-tested).
 */
import type { DayHours, SeasonalHours } from "../../src/config/site";

export const GOOGLE_SCOPE = "https://www.googleapis.com/auth/business.manage";
export const KV_GOOGLE = "google:connection";
export const KV_GOOGLE_SYNC = "google:lastSync";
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
