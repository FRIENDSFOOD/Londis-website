/**
 * Deals & promotions: shared by the admin editor, the Worker (validation) and the websites.
 * Each business (Londis, Western Local, NRP) keeps its own list.
 */

export type DealBiz = "londis" | "western" | "nrp";
export const DEAL_BIZ: DealBiz[] = ["londis", "western", "nrp"];
export const isDealBiz = (v: unknown): v is DealBiz => typeof v === "string" && (DEAL_BIZ as string[]).includes(v);

export type Template = "burst" | "split" | "banner" | "tag";
export type Decoration = "none" | "lights" | "snow" | "stars" | "confetti" | "rays";
export type BadgeShape = "diamond" | "circle" | "burst" | "tag";

export type Deal = {
  id: string;
  active: boolean;
  /** Headline banner, e.g. "MEGA DEAL" or "Merry Christmas" */
  title: string;
  productName: string;
  /** Pack size / detail, e.g. "4x568ml" */
  size: string;
  /** Big price text, e.g. "£6.80" or "2 for £2" */
  price: string;
  /** Under the price, e.g. "Each" */
  priceNote: string;
  /** Optional strike-through, e.g. "£8.50" */
  wasPrice: string;
  description: string;
  /** Small round sticker, e.g. "NEW" */
  sticker: string;
  /** YYYY-MM-DD; empty = from now */
  validFrom: string;
  /** YYYY-MM-DD; empty = until removed */
  validTo: string;
  terms: string;
  /** Alcohol / energy drinks etc.: adds the 18+ line */
  ageRestricted: boolean;
  template: Template;
  decoration: Decoration;
  badgeShape: BadgeShape;
  bg: string;
  bg2: string;
  accent: string;
  accentText: string;
  /** Product image version (stored separately); empty = none */
  image: string;
  /** Show the product on a white panel */
  whitePanel: boolean;
  updatedAt: string;
};

export const TITLE_PRESETS = [
  "MEGA DEAL",
  "SPECIAL DEAL",
  "ONE DAY DEAL",
  "WEEKEND DEAL",
  "PRICE DROP",
  "HOT DEAL",
  "BUNDLE DEAL",
  "MEAL DEAL",
  "NEW IN",
  "CLEARANCE",
  "Merry Christmas",
  "Happy New Year",
  "Black Friday",
  "Summer Deal",
  "Easter Offer",
  "Eid Mubarak",
  "Happy Diwali",
  "Thai Pongal Offer",
];

export const TEMPLATES: { id: Template; name: string; hint: string }[] = [
  { id: "burst", name: "Big price", hint: "Colour poster, price badge in the corner" },
  { id: "split", name: "Two columns", hint: "Product left on white, details right" },
  { id: "banner", name: "Banner", hint: "Title band on top, price bar below" },
  { id: "tag", name: "Shelf tag", hint: "Clean white card with a price tag" },
];

export const DECORATIONS: { id: Decoration; name: string }[] = [
  { id: "none", name: "None" },
  { id: "lights", name: "Fairy lights" },
  { id: "snow", name: "Snow" },
  { id: "stars", name: "Stars" },
  { id: "confetti", name: "Confetti" },
  { id: "rays", name: "Sun rays" },
];

export const BADGES: { id: BadgeShape; name: string }[] = [
  { id: "diamond", name: "Diamond" },
  { id: "circle", name: "Circle" },
  { id: "burst", name: "Star burst" },
  { id: "tag", name: "Price tag" },
];

/** Ready-made colour themes (background, background 2, badge, badge text). */
export const THEMES: { name: string; bg: string; bg2: string; accent: string; accentText: string }[] = [
  { name: "Festive red", bg: "#C8102E", bg2: "#7A0019", accent: "#FFE14D", accentText: "#111111" },
  { name: "Londis orange", bg: "#F29100", bg2: "#B35900", accent: "#FFFFFF", accentText: "#0B3D24" },
  { name: "Western red", bg: "#D7262B", bg2: "#2B2B2B", accent: "#FFD400", accentText: "#111111" },
  { name: "Farm green", bg: "#1F6B3A", bg2: "#0B3D24", accent: "#F5C542", accentText: "#0B3D24" },
  { name: "Royal blue", bg: "#1450A3", bg2: "#0A2A5E", accent: "#FFE14D", accentText: "#111111" },
  { name: "Black Friday", bg: "#111111", bg2: "#2A2A2A", accent: "#FFD400", accentText: "#111111" },
  { name: "Purple", bg: "#6B2FB3", bg2: "#2E1159", accent: "#FFE14D", accentText: "#111111" },
  { name: "Pink", bg: "#E4387A", bg2: "#8E1446", accent: "#FFFFFF", accentText: "#8E1446" },
  { name: "Teal", bg: "#0E8C86", bg2: "#06413F", accent: "#FFE14D", accentText: "#111111" },
];

export const BIZ_DEAL_NAME: Record<DealBiz, string> = {
  londis: "Londis Bath Lane",
  western: "Western Local",
  nrp: "NRP Agro Chemicals",
};

export function newDeal(biz: DealBiz): Deal {
  const t = biz === "nrp" ? THEMES[3] : biz === "western" ? THEMES[2] : THEMES[0];
  return {
    id: crypto.randomUUID().replace(/-/g, "").slice(0, 12),
    active: true,
    title: "MEGA DEAL",
    productName: "",
    size: "",
    price: "",
    priceNote: "Each",
    wasPrice: "",
    description: "",
    sticker: "",
    validFrom: "",
    validTo: "",
    terms: "Subject to availability. While stocks last.",
    ageRestricted: false,
    template: "burst",
    decoration: "none",
    badgeShape: "diamond",
    bg: t.bg,
    bg2: t.bg2,
    accent: t.accent,
    accentText: t.accentText,
    image: "",
    whitePanel: true,
    updatedAt: "",
  };
}

/** "2026-12-24" → "24/12/2026" */
export const ukDate = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

export function validityLine(d: Pick<Deal, "validFrom" | "validTo">, today: string): string {
  if (d.validFrom && d.validTo && d.validFrom > today) return `Offer valid ${ukDate(d.validFrom)} to ${ukDate(d.validTo)}`;
  if (d.validTo) return d.validFrom === d.validTo ? `One day only: ${ukDate(d.validTo)}` : `Offer valid until ${ukDate(d.validTo)}`;
  if (d.validFrom && d.validFrom > today) return `Offer starts ${ukDate(d.validFrom)}`;
  return "";
}

/** Today's date in the UK, as YYYY-MM-DD. */
export const ukToday = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const isLive = (d: Deal, today: string) =>
  d.active && (!d.validFrom || d.validFrom <= today) && (!d.validTo || d.validTo >= today);

/* ---------- validation (the Worker runs this on every save) ---------- */

/** Tobacco and vape products can't be advertised online in the UK. */
const BANNED = /\b(cigar\w*|cigarette\w*|tobacco|vape\w*|vaping|e-?cig\w*|e-?liquid\w*|nicotine|rolling papers?|shisha|snus|baccy|ciggies?|elf ?bar|lost ?mary|iqos|heets)\b/i;
export const bannedWord = (s: string) => s.match(BANNED)?.[0] ?? null;

const HEX = /^#[0-9a-fA-F]{6}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const ID = /^[a-z0-9]{6,32}$/;

const LIMITS: Record<string, number> = {
  title: 40,
  productName: 80,
  size: 40,
  price: 24,
  priceNote: 30,
  wasPrice: 20,
  description: 300,
  sticker: 12,
  terms: 200,
};

export const MAX_DEALS = 60;

export function validateDeals(input: unknown): { ok: true; value: Deal[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "Expected a list of deals" };
  if (input.length > MAX_DEALS) return { ok: false, error: `Up to ${MAX_DEALS} deals per business` };
  const out: Deal[] = [];
  const ids = new Set<string>();
  for (const [i, raw] of input.entries()) {
    const n = `Deal ${i + 1}`;
    if (!raw || typeof raw !== "object") return { ok: false, error: `${n}: invalid` };
    const r = raw as Record<string, unknown>;
    const str = (k: string) => (typeof r[k] === "string" ? (r[k] as string).trim() : "");
    const d = { ...newDeal("londis") } as Deal & Record<string, unknown>;
    if (typeof r.id !== "string" || !ID.test(r.id) || ids.has(r.id)) return { ok: false, error: `${n}: bad id` };
    ids.add(r.id);
    d.id = r.id;
    for (const [k, max] of Object.entries(LIMITS)) {
      const v = str(k);
      if (v.length > max) return { ok: false, error: `${n}: "${k}" is too long (max ${max} characters)` };
      if (/[<>]/.test(v)) return { ok: false, error: `${n}: please don't use < or > in "${k}"` };
      d[k] = v;
    }
    if (!d.title) return { ok: false, error: `${n}: add a title` };
    if (!d.productName && !d.image) return { ok: false, error: `${n}: add a product name or photo` };
    for (const k of Object.keys(LIMITS)) {
      const w = bannedWord(d[k] as string);
      if (w) return { ok: false, error: `${n}: tobacco and vape products can't be advertised online ("${w}")` };
    }
    for (const k of ["validFrom", "validTo"] as const) {
      const v = str(k);
      if (v && !DATE.test(v)) return { ok: false, error: `${n}: bad date` };
      d[k] = v;
    }
    if (d.validFrom && d.validTo && d.validTo < d.validFrom) return { ok: false, error: `${n}: the end date is before the start date` };
    for (const k of ["bg", "bg2", "accent", "accentText"] as const) {
      const v = str(k);
      if (!HEX.test(v)) return { ok: false, error: `${n}: bad colour` };
      d[k] = v.toUpperCase();
    }
    if (!TEMPLATES.some((t) => t.id === r.template)) return { ok: false, error: `${n}: unknown template` };
    if (!DECORATIONS.some((t) => t.id === r.decoration)) return { ok: false, error: `${n}: unknown decoration` };
    if (!BADGES.some((t) => t.id === r.badgeShape)) return { ok: false, error: `${n}: unknown badge` };
    d.template = r.template as Template;
    d.decoration = r.decoration as Decoration;
    d.badgeShape = r.badgeShape as BadgeShape;
    const img = str("image");
    if (img && !/^[a-z0-9]{8,32}$/.test(img)) return { ok: false, error: `${n}: bad image` };
    d.image = img;
    d.active = r.active === true;
    d.ageRestricted = r.ageRestricted === true;
    d.whitePanel = r.whitePanel !== false;
    d.updatedAt = typeof r.updatedAt === "string" && r.updatedAt.length < 40 ? r.updatedAt : "";
    out.push(d);
  }
  return { ok: true, value: out };
}
