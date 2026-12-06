/**
 * ============================================================
 *  OTHER BUSINESSES — Western Local and NRP Agro Chemicals.
 *  Each has its own website (chosen by the web address) and its
 *  own section in the same admin. Fixed details live here; the
 *  hours, phone numbers, notice and product list are edited in
 *  the admin and these values are only the defaults.
 * ============================================================
 */

export type BizId = "western" | "nrp";
export const BIZ_IDS: BizId[] = ["western", "nrp"];
export const isBizId = (v: unknown): v is BizId => v === "western" || v === "nrp";

export type Lang = "en" | "ta" | "si";
export type Period = { open: string; close: string };
export type BizDay = { day: string; closed?: boolean; periods: Period[] };
export type BizProduct = { name: string; nameTa?: string; nameSi?: string; note?: string; icon?: string };

/** What the admin can change. */
export type BizSettings = {
  phone: string;
  whatsapp: string;
  email: string;
  notice: string;
  noticeTa: string;
  noticeSi: string;
  hours: BizDay[];
  products: BizProduct[];
};

export type BizInfo = {
  id: BizId;
  name: string;
  legalName?: string;
  tagline: Record<Lang, string>;
  about: Record<Lang, string>;
  languages: Lang[];
  timeZone: string;
  /** Web addresses that show this website. Add the real domain here once it's connected. */
  hosts: string[];
  address: { lines: string[]; postcode: string; country: string; countryCode: string };
  mapQuery: string;
  /** Google Maps listing (also where /review on this site goes). */
  mapsUrl: string;
  /** Title of the Google Business Profile, used to find it through the Google connection. */
  googleTitle: string;
  socials: { label: string; url: string }[];
  /** schema.org type for Google */
  schemaType: string;
  theme: { primary: string; dark: string; light: string; accent: string };
  extras?: { label: string; url: string }[];
  defaults: BizSettings;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const week = (fn: (day: string) => Period[]): BizDay[] => DAYS.map((day) => ({ day, periods: fn(day) }));

export const BUSINESSES: Record<BizId, BizInfo> = {
  western: {
    id: "western",
    name: "Western Local",
    legalName: "Western Local (RD Store)",
    tagline: {
      en: "Your neighbourhood one-stop shop",
      ta: "உங்கள் அருகிலுள்ள அனைத்தும் கிடைக்கும் கடை",
      si: "ඔබේ අසල්වැසි සියල්ල ලැබෙන සාප්පුව",
    },
    about: {
      en: "Everyday supplies for the West End — from food, drinks, fruit and vegetables to stationery, kitchen and bathroom utensils and cleaning products. Whether you're doing your weekly shop or need something for tonight's dinner, pop in and find what you're looking for.",
      ta: "",
      si: "",
    },
    languages: ["en"],
    timeZone: "Europe/London",
    hosts: ["western.friendsfood.co.uk"],
    address: { lines: ["12–14 Western Road", "Leicester"], postcode: "LE3 0GA", country: "United Kingdom", countryCode: "GB" },
    mapQuery: "Western Local, 12 Western Road, Leicester LE3 0GA",
    mapsUrl: "https://www.google.com/maps?cid=10659573297289592391",
    googleTitle: "Western Local",
    socials: [
      { label: "Instagram", url: "https://www.instagram.com/western_local_rdstore/" },
      { label: "Facebook", url: "https://www.facebook.com/p/Western-Local-61581785536048/" },
    ],
    schemaType: "ConvenienceStore",
    theme: { primary: "#1D4ED8", dark: "#0B1F4D", light: "#EEF3FF", accent: "#F59E0B" },
    extras: [{ label: "Food hygiene rating", url: "https://ratings.food.gov.uk/business/1708056" }],
    defaults: {
      phone: "0116 226 1273",
      whatsapp: "07399 799977",
      email: "rdstore.western@gmail.com",
      notice: "",
      noticeTa: "",
      noticeSi: "",
      hours: week((d) => [{ open: d === "Sunday" ? "08:00" : "07:00", close: "23:00" }]),
      products: [
        { icon: "basket", name: "Groceries & essentials", note: "Tins, pasta, rice, bread, milk and the everyday basics." },
        { icon: "apple", name: "Fruit & vegetables", note: "Fresh produce for tonight's dinner or the weekly shop." },
        { icon: "cup", name: "Drinks & snacks", note: "Soft drinks, crisps, sweets and chocolate." },
        { icon: "wine", name: "Beer, wine & spirits", note: "Challenge 25 — please bring ID if you look under 25." },
        { icon: "spray", name: "Cleaning & household", note: "Cleaning products, kitchen and bathroom utensils." },
        { icon: "pen", name: "Stationery", note: "Pens, paper, cards and school bits." },
        { icon: "pill", name: "Health & medicines", note: "Everyday medical supplies — please ask at the counter." },
        { icon: "package", name: "Parcels", note: "Amazon Counter and Royal Mail / Collect+ drop-off and collection." },
      ],
    },
  },
  nrp: {
    id: "nrp",
    name: "NRP Agro Chemicals",
    legalName: "NRP Agro Chemicals (Navaratnam & Sons)",
    tagline: {
      en: "Trusted farm supplies in Sannasi Paranthan",
      ta: "சன்னாசிபரந்தனில் நம்பகமான விவசாயப் பொருட்கள்",
      si: "සන්නාසිපරන්තන් හි විශ්වාසදායක කෘෂි භාණ්ඩ",
    },
    about: {
      en: "NRP Agro Chemicals (Navaratnam & Sons) is a trusted agricultural supplies store in Sannasi Paranthan, Vavuniya North. We supply quality seeds, fertilisers, agro-chemicals, pesticides, sprayers, farm tools and garden supplies at fair prices.",
      ta: "NRP Agro Chemicals (Navaratnam & Sons) என்பது வவுனியா வடக்கு, சன்னாசிபரந்தன் பகுதியில் அமைந்த நம்பகமான விவசாயப் பொருட்கள் விற்பனை நிலையமாகும். தரமான விதைகள், உரங்கள், விவசாய இரசாயனங்கள், பூச்சிக்கொல்லிகள், தெளிப்பான்கள், விவசாய கருவிகள் மற்றும் தோட்டப் பொருட்களை நியாயமான விலையில் வழங்குகிறோம்.",
      si: "NRP Agro Chemicals (Navaratnam & Sons) යනු වව්නියාව උතුරේ සන්නාසිපරන්තන් හි පිහිටි විශ්වාසදායක කෘෂි භාණ්ඩ අලෙවිසැලකි. උසස් තත්ත්වයේ බීජ, පොහොර, කෘෂි රසායන, කෘමිනාශක, ඉසින යන්ත්‍ර, ගොවි උපකරණ සහ ගෙවතු භාණ්ඩ සාධාරණ මිලට සපයයි.",
    },
    languages: ["en", "ta", "si"],
    timeZone: "Asia/Colombo",
    hosts: ["nrp.friendsfood.co.uk"],
    address: {
      lines: ["Nedunkerney Road", "Sannasi Paranthan"],
      postcode: "43075",
      country: "Sri Lanka",
      countryCode: "LK",
    },
    mapQuery: "NRP Agro Chemicals, Nedunkerney Road, Sannasi Paranthan, Sri Lanka",
    mapsUrl: "https://www.google.com/maps?cid=17422700720587374143",
    googleTitle: "NRP Agro Chemicals",
    socials: [],
    schemaType: "Store",
    theme: { primary: "#15803D", dark: "#14321F", light: "#EFF8EE", accent: "#CA8A04" },
    defaults: {
      phone: "+94 77 567 0566",
      whatsapp: "+94 77 567 0566",
      email: "",
      notice: "",
      noticeTa: "",
      noticeSi: "",
      hours: week((d) =>
        d === "Sunday"
          ? [{ open: "08:00", close: "11:30" }]
          : [
              { open: "08:00", close: "12:30" },
              { open: "14:30", close: "19:30" },
            ],
      ),
      products: [
        { icon: "sprout", name: "Seeds", nameTa: "விதைகள்", nameSi: "බීජ", note: "Quality seeds for paddy, vegetables and other crops." },
        { icon: "sack", name: "Fertilisers", nameTa: "உரங்கள்", nameSi: "පොහොර", note: "" },
        { icon: "flask", name: "Agro-chemicals", nameTa: "விவசாய இரசாயனங்கள்", nameSi: "කෘෂි රසායන", note: "" },
        { icon: "bug", name: "Pesticides", nameTa: "பூச்சிக்கொல்லிகள்", nameSi: "කෘමිනාශක", note: "" },
        { icon: "spray", name: "Sprayers", nameTa: "தெளிப்பான்கள்", nameSi: "ඉසින යන්ත්‍ර", note: "" },
        { icon: "tools", name: "Farm tools", nameTa: "விவசாய கருவிகள்", nameSi: "ගොවි උපකරණ", note: "" },
        { icon: "flower", name: "Garden supplies", nameTa: "தோட்டப் பொருட்கள்", nameSi: "ගෙවතු භාණ්ඩ", note: "" },
      ],
    },
  },
};

/** Which business a web address belongs to (null = the Londis site). */
export function bizForHost(host: string): BizId | null {
  const h = host.toLowerCase().replace(/^www\./, "");
  for (const id of BIZ_IDS) if (BUSINESSES[id].hosts.includes(h)) return id;
  return null;
}

export const PRODUCT_ICONS = [
  "basket", "apple", "cup", "wine", "spray", "pen", "pill", "package",
  "sprout", "sack", "flask", "bug", "tools", "flower", "star",
] as const;

/* ---------- validation (used by the Worker before saving) ---------- */

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function validateBizSettings(
  input: unknown,
): { ok: true; value: BizSettings } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Nothing to save" };
  const b = input as Record<string, unknown>;
  const phone = str(b.phone, 30);
  const whatsapp = str(b.whatsapp, 30);
  const email = str(b.email, 120);
  if (phone && !/^[+\d][\d\s()-]{5,}$/.test(phone)) return { ok: false, error: "Phone number doesn't look right" };
  if (whatsapp && !/^[+\d][\d\s()-]{5,}$/.test(whatsapp))
    return { ok: false, error: "WhatsApp number doesn't look right" };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Email doesn't look right" };

  if (!Array.isArray(b.hours) || b.hours.length !== 7) return { ok: false, error: "Opening hours are incomplete" };
  const hours: BizDay[] = [];
  for (let i = 0; i < 7; i++) {
    const d = b.hours[i] as Record<string, unknown>;
    const closed = !!d?.closed;
    const raw = Array.isArray(d?.periods) ? (d.periods as Record<string, unknown>[]) : [];
    if (raw.length > 3) return { ok: false, error: `${DAYS[i]}: at most 3 opening times a day` };
    const periods: Period[] = [];
    for (const p of raw) {
      const open = str(p?.open, 5);
      const close = str(p?.close, 5);
      if (!TIME.test(open) || !TIME.test(close)) return { ok: false, error: `${DAYS[i]}: times must be like 08:30` };
      if (close <= open && close !== "00:00")
        return { ok: false, error: `${DAYS[i]}: closing time must be after opening time` };
      periods.push({ open, close });
    }
    periods.sort((a, c) => a.open.localeCompare(c.open));
    for (let k = 1; k < periods.length; k++)
      if (periods[k].open < periods[k - 1].close) return { ok: false, error: `${DAYS[i]}: opening times overlap` };
    if (!closed && !periods.length) return { ok: false, error: `${DAYS[i]}: add opening times or mark it closed` };
    hours.push({ day: DAYS[i], ...(closed ? { closed: true } : {}), periods: closed ? [] : periods });
  }

  if (!Array.isArray(b.products) || b.products.length > 40) return { ok: false, error: "Too many products (max 40)" };
  const products: BizProduct[] = [];
  for (const p of b.products as Record<string, unknown>[]) {
    const name = str(p?.name, 60);
    if (!name) return { ok: false, error: "Every product needs a name" };
    const icon = str(p?.icon, 20);
    products.push({
      name,
      ...(str(p?.nameTa, 80) ? { nameTa: str(p?.nameTa, 80) } : {}),
      ...(str(p?.nameSi, 80) ? { nameSi: str(p?.nameSi, 80) } : {}),
      note: str(p?.note, 200),
      icon: (PRODUCT_ICONS as readonly string[]).includes(icon) ? icon : "star",
    });
  }

  return {
    ok: true,
    value: {
      phone,
      whatsapp,
      email,
      notice: str(b.notice, 300),
      noticeTa: str(b.noticeTa, 300),
      noticeSi: str(b.noticeSi, 300),
      hours,
      products,
    },
  };
}

/** Saved values over the defaults (fills in anything missing). */
export function mergeBiz(id: BizId, saved: Partial<BizSettings> | null | undefined): BizSettings {
  const d = BUSINESSES[id].defaults;
  if (!saved) return d;
  return {
    ...d,
    ...saved,
    hours: Array.isArray(saved.hours) && saved.hours.length === 7 ? saved.hours : d.hours,
    products: Array.isArray(saved.products) ? saved.products : d.products,
  };
}

/* ---------- open / closed (in the business's own time zone) ---------- */

function nowIn(timeZone: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: get("weekday"), time: `${get("hour")}:${get("minute")}` };
}

export function bizOpenStatus(
  hours: BizDay[],
  timeZone: string,
  now = new Date(),
): { open: boolean; until?: string; next?: { day: string; time: string } } {
  const { day, time } = nowIn(timeZone, now);
  const idx = DAYS.indexOf(day);
  const today = hours[idx];
  if (today && !today.closed)
    for (const p of today.periods) {
      const close = p.close === "00:00" ? "24:00" : p.close;
      if (time >= p.open && time < close) return { open: true, until: p.close };
      if (time < p.open) return { open: false, next: { day: "today", time: p.open } };
    }
  for (let k = 1; k <= 7; k++) {
    const d = hours[(idx + k) % 7];
    if (d && !d.closed && d.periods.length) return { open: false, next: { day: k === 1 ? "tomorrow" : d.day, time: d.periods[0].open } };
  }
  return { open: false };
}

export const telHref = (n: string, countryCode: string) => {
  const digits = n.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return `tel:${digits}`;
  return `tel:${countryCode === "GB" ? "+44" : "+94"}${digits.replace(/^0/, "")}`;
};
export const waHref = (n: string, countryCode: string) =>
  `https://wa.me/${telHref(n, countryCode).slice(5).replace("+", "")}`;
