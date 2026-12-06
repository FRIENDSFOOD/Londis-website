/** Cookieless visitor counting: helpers kept pure for tests. */

export const PAGES = ["/", "/careers", "/contact", "/privacy"] as const;

export const pageOf = (p: unknown) => {
  const path = typeof p === "string" ? p.split(/[?#]/)[0].replace(/\/+$/, "") || "/" : "";
  return (PAGES as readonly string[]).includes(path.toLowerCase()) ? path.toLowerCase() : "other";
};

const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|pingdom|uptime|curl|wget|python|monitor/i;
export const isBot = (ua: string) => !ua || BOT.test(ua);
export const isMobile = (ua: string) => /mobile|iphone|android|ipad/i.test(ua);

/** Where a visitor came from, by the referring site's name. */
export function sourceOf(ref: unknown, ownHost: string) {
  if (typeof ref !== "string" || !ref) return "Direct";
  let host = "";
  try {
    host = new URL(ref).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "Direct";
  }
  if (!host || host === ownHost.replace(/^www\./, "")) return "Direct";
  const known: [RegExp, string][] = [
    [/(^|\.)google\./, "Google"],
    [/(^|\.)bing\.com$/, "Bing"],
    [/(^|\.)(facebook\.com|fb\.com|m\.facebook\.com)$/, "Facebook"],
    [/(^|\.)instagram\.com$/, "Instagram"],
    [/(^|\.)tiktok\.com$/, "TikTok"],
    [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
    [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "X / Twitter"],
    [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
    [/(^|\.)yahoo\./, "Yahoo"],
  ];
  for (const [re, name] of known) if (re.test(host)) return name;
  return host.slice(0, 60);
}

/** Today's date in London as YYYY-MM-DD. */
export const londonDay = (d = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export async function sha256(s: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
