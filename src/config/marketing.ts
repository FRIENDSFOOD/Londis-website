/**
 * Marketing posts: written once, published to Google, Facebook, Instagram and TikTok (and shared by hand
 * to WhatsApp). Shared by the admin and the Worker.
 */
import { bannedWord, isDealBiz, type DealBiz } from "./deals";

export type Channel = "google" | "facebook" | "instagram" | "tiktok" | "whatsapp";
export const CHANNELS: Channel[] = ["google", "facebook", "instagram", "tiktok", "whatsapp"];
export const CHANNEL_NAME: Record<Channel, string> = {
  google: "Google",
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
};
/** Short code used in tracked website links (?src=…) */
export const SRC: Record<Channel, string> = { google: "g", facebook: "fb", instagram: "ig", tiktok: "tt", whatsapp: "wa" };
export const SRC_NAME: Record<string, string> = {
  g: "Google post",
  fb: "Facebook",
  ig: "Instagram",
  tt: "TikTok",
  wa: "WhatsApp",
};
export const srcToChannel = (s: string): Channel | null =>
  (Object.entries(SRC).find(([, v]) => v === s)?.[0] as Channel) ?? null;

export type PostStatus = "draft" | "scheduled" | "publishing" | "done" | "partial" | "failed";

export type ChannelResult = {
  state: "ok" | "error" | "manual" | "inbox";
  id?: string;
  url?: string;
  error?: string;
  at: string;
};
export type ChannelStats = {
  reach?: number;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  at: string;
  note?: string;
};

export type MktPost = {
  id: string;
  biz: DealBiz;
  status: PostStatus;
  /** ISO time; empty = publish when approved */
  scheduledAt: string;
  text: string;
  hashtags: string;
  /** Optional shorter text for Google (no hashtags, no phone numbers) */
  googleText: string;
  /** Add a tracked link to the website */
  withLink: boolean;
  googleKind: "STANDARD" | "OFFER";
  offerTitle: string;
  offerStart: string;
  offerEnd: string;
  dealId: string;
  /** Uploaded JPEG id (/api/mkt-image?id=…) */
  image: string;
  channels: Channel[];
  results: Partial<Record<Channel, ChannelResult>>;
  stats: Partial<Record<Channel, ChannelStats>>;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  approvedBy: string;
};

export const newPost = (biz: DealBiz): MktPost => ({
  id: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
  biz,
  status: "draft",
  scheduledAt: "",
  text: "",
  hashtags: "",
  googleText: "",
  withLink: true,
  googleKind: "STANDARD",
  offerTitle: "",
  offerStart: "",
  offerEnd: "",
  dealId: "",
  image: "",
  channels: ["google", "facebook", "instagram"],
  results: {},
  stats: {},
  createdAt: "",
  createdBy: "",
  updatedAt: "",
  approvedBy: "",
});

export const SITE_URL: Record<DealBiz, string> = {
  londis: "https://friendsfood.co.uk",
  western: "https://western.friendsfood.co.uk",
  nrp: "https://nrp.friendsfood.co.uk",
};

/** Website link that tells us which post and platform a visitor came from. */
export const trackedLink = (p: Pick<MktPost, "biz" | "id" | "dealId">, c: Channel) =>
  `${SITE_URL[p.biz]}/?p=${p.id}&src=${SRC[c]}${p.dealId ? "#offers" : ""}`;

const tags = (h: string) =>
  h
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith("#") ? t : `#${t}`))
    .slice(0, 30)
    .join(" ");

/** The caption each platform gets. */
export function captionFor(p: MktPost, c: Channel): string {
  const t = p.text.trim();
  const h = tags(p.hashtags);
  const link = p.withLink ? trackedLink(p, c) : "";
  switch (c) {
    case "google":
      return (p.googleText.trim() || t).replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "").trim();
    case "facebook":
      return [t, link, h].filter(Boolean).join("\n\n");
    case "instagram":
      return [t, p.withLink ? "Link in our bio." : "", h].filter(Boolean).join("\n\n");
    case "tiktok":
      return [t, h].filter(Boolean).join("\n\n");
    case "whatsapp":
      return [t, link].filter(Boolean).join("\n\n");
  }
}

export const LIMITS = { text: 2000, hashtags: 600, googleText: 1500, offerTitle: 58 };

/** Hashtag ideas per business. */
export const HASHTAGS: Record<DealBiz, string[]> = {
  londis: ["Londis", "LondisBathLane", "Leicester", "LeicesterCity", "ShopLocal", "ConvenienceStore", "OffLicence", "Deals", "LeicesterDeals"],
  western: ["WesternLocal", "Leicester", "WesternRoad", "ShopLocal", "ConvenienceStore", "LeicesterStudents", "Deals", "OffLicence"],
  nrp: ["NRPAgro", "Paranthan", "Kilinochchi", "SriLankaFarming", "PaddyFarming", "Fertilizer", "Agriculture", "FarmSupplies", "விவசாயம்"],
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Checks a post from the admin. Results/stats/status are never taken from the browser. */
export function validatePost(
  input: unknown,
): { ok: true; value: Pick<MktPost, "id" | "biz" | "scheduledAt" | "text" | "hashtags" | "googleText" | "withLink" | "googleKind" | "offerTitle" | "offerStart" | "offerEnd" | "dealId" | "image" | "channels"> } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Invalid post" };
  const r = input as Record<string, unknown>;
  const s = (k: string) => (typeof r[k] === "string" ? (r[k] as string).trim() : "");
  const id = s("id");
  if (!/^[a-z0-9]{8,32}$/.test(id)) return { ok: false, error: "Bad id" };
  if (!isDealBiz(r.biz)) return { ok: false, error: "Unknown business" };
  const text = s("text");
  const hashtags = s("hashtags");
  const googleText = s("googleText");
  if (!text) return { ok: false, error: "Write the post text." };
  if (text.length > LIMITS.text) return { ok: false, error: `Text is too long (max ${LIMITS.text}).` };
  if (hashtags.length > LIMITS.hashtags) return { ok: false, error: "Too many hashtags." };
  if (googleText.length > LIMITS.googleText) return { ok: false, error: `Google text is too long (max ${LIMITS.googleText}).` };
  for (const v of [text, hashtags, googleText]) {
    const w = bannedWord(v);
    if (w) return { ok: false, error: `Tobacco and vape products can't be advertised online ("${w}").` };
  }
  const channels = Array.isArray(r.channels) ? [...new Set(r.channels.filter((c): c is Channel => CHANNELS.includes(c as Channel)))] : [];
  if (!channels.length) return { ok: false, error: "Choose at least one place to post." };
  const image = s("image");
  if (image && !/^[a-z0-9]{8,32}$/.test(image)) return { ok: false, error: "Bad image" };
  if (!image && channels.some((c) => c === "instagram" || c === "tiktok"))
    return { ok: false, error: "Instagram and TikTok need a picture — add a poster or photo." };
  const googleKind = r.googleKind === "OFFER" ? "OFFER" : "STANDARD";
  const offerTitle = s("offerTitle").slice(0, LIMITS.offerTitle);
  const offerStart = s("offerStart");
  const offerEnd = s("offerEnd");
  if (googleKind === "OFFER" && channels.includes("google")) {
    if (!offerTitle) return { ok: false, error: "Give the Google offer a title." };
    if (!DATE.test(offerStart) || !DATE.test(offerEnd)) return { ok: false, error: "Google offers need a start and end date." };
    if (offerEnd < offerStart) return { ok: false, error: "The offer ends before it starts." };
  }
  const scheduledAt = s("scheduledAt");
  if (scheduledAt && Number.isNaN(Date.parse(scheduledAt))) return { ok: false, error: "Bad schedule time" };
  const dealId = s("dealId");
  if (dealId && !/^[a-z0-9]{6,32}$/.test(dealId)) return { ok: false, error: "Bad deal" };
  return {
    ok: true,
    value: {
      id,
      biz: r.biz,
      scheduledAt,
      text,
      hashtags,
      googleText,
      withLink: r.withLink !== false,
      googleKind,
      offerTitle,
      offerStart,
      offerEnd,
      dealId,
      image,
      channels,
    },
  };
}
