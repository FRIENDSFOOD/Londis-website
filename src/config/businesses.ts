/**
 * ============================================================
 *  OTHER BUSINESSES — Western Local and NRP Agro Chemicals.
 *  Each has its own website (chosen by the web address) and its
 *  own section in the same admin. Fixed details live here; the
 *  hours, phone numbers, notice and product list are edited in
 *  the admin and these values are only the defaults.
 * ============================================================
 */

import type { SeasonalHours, Service } from "./site";
import { validateSettings } from "../lib/validateSettings";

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
  /** Holiday hours (same as Londis): replace the normal hours on those dates */
  seasonalHours: SeasonalHours[];
  /** In-store services (same as Londis) */
  services: Service[];
  /** Food Standards Agency badge (UK only) */
  showHygieneRating: boolean;
  fsaId: string;
  /** Website text, address, social links, hero photo and Google description (all editable in the admin). */
  content?: BizContent;
};

/** Everything on the website that isn't hours/products: edited in Admin → Website content. */
export type BizContent = {
  /** Short brand slogan shown in the hero */
  slogan: L;
  tagline: L;
  about: L;
  subName: string;
  featuresTitle: L;
  features: { icon: string; title: L; text: L }[];
  steps: { title: L; text: L }[];
  safety: L;
  showSafety: boolean;
  waText: L;
  address: { lines: string[]; postcode: string };
  socials: { label: string; url: string }[];
  /** Version id of an uploaded hero photo ("" = the built-in picture) */
  heroImage: string;
  /** Description sent to the Google Business Profile on save ("" = leave Google's as it is) */
  googleDescription: string;
};

/** Text in English plus optional Tamil / Sinhala. */
export type L = { en: string; ta?: string; si?: string };
export const tr = (t: L, lang: Lang) => t[lang] || t.en;

export type BizInfo = {
  id: BizId;
  name: string;
  legalName?: string;
  tagline: Record<Lang, string>;
  slogan?: L;
  about: Record<Lang, string>;
  languages: Lang[];
  timeZone: string;
  /** Web addresses that show this website. Add the real domain here once it's connected. */
  hosts: string[];
  /** The address to share and to link to from the admin. */
  publicUrl: string;
  /** Small line under the name in the hero (e.g. the trading family name). */
  subName?: string;
  /** Credit line under the copyright. */
  poweredBy?: string;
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
  /** Has a careers section on the website + Candidates / Job roles in the admin */
  careers: boolean;
  /** UK food hygiene ratings apply */
  fsa: boolean;
  /** Hero illustration */
  heroArt: "fields" | "shop";
  /** Pre-filled WhatsApp message */
  waText: L;
  featuresTitle: L;
  features: { icon: string; title: L; text: L }[];
  steps?: { title: L; text: L }[];
  safety?: L;
  defaults: BizSettings;
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const week = (fn: (day: string) => Period[]): BizDay[] => DAYS.map((day) => ({ day, periods: fn(day) }));

export const BUSINESSES: Record<BizId, BizInfo> = {
  western: {
    id: "western",
    name: "Western Local",
    legalName: "Western Local (RD Store)",
    slogan: { en: "Open early, close late — your local, every day." },
    tagline: {
      en: "Serving neighbours, students and families across the West End with groceries, fresh fruit & veg, cold drinks, household essentials and parcels (Amazon, Royal Mail and Relay) — with friendly service right on your doorstep.",
      ta: "",
      si: "",
    },
    about: {
      en: "Everyday supplies for the West End — from food, drinks, fruit and vegetables to stationery, kitchen and bathroom utensils and cleaning products. Whether you're doing your weekly shop or need something for tonight's dinner, pop in and find what you're looking for.",
      ta: "",
      si: "",
    },
    languages: ["en"],
    timeZone: "Europe/London",
    hosts: ["western.friendsfood.co.uk"],
    publicUrl: "https://western.friendsfood.co.uk",
    address: { lines: ["12 Western Road", "Leicester"], postcode: "LE3 0GA", country: "United Kingdom", countryCode: "GB" },
    mapQuery: "Western Local, 12 Western Road, Leicester LE3 0GA",
    mapsUrl: "https://www.google.com/maps?cid=10659573297289592391",
    googleTitle: "Western Local",
    socials: [
      { label: "Instagram", url: "https://www.instagram.com/western_local_rdstore/" },
      { label: "Facebook", url: "https://www.facebook.com/p/Western-Local-61581785536048/" },
    ],
    schemaType: "ConvenienceStore",
    theme: { primary: "#C8102E", dark: "#5C0A14", light: "#FDF0F1", accent: "#FFC72C" },
    extras: [{ label: "Food hygiene rating", url: "https://ratings.food.gov.uk/business/1708056" }],
    careers: true,
    fsa: true,
    heroArt: "shop",
    waText: { en: "Hi Western Local, " },
    featuresTitle: { en: "Why shop with us" },
    features: [
      { icon: "clock", title: { en: "Open 7 days" }, text: { en: "Early till late — 7am to 11pm, 8am on Sundays." } },
      { icon: "apple", title: { en: "Fresh every week" }, text: { en: "Fruit, veg and essentials for tonight's dinner or the weekly shop." } },
      { icon: "package", title: { en: "Parcels made easy" }, text: { en: "Amazon Counter, Royal Mail / Collect+ and Relay." } },
      { icon: "heart", title: { en: "Friendly local team" }, text: { en: "Can't find something? Just ask at the counter." } },
    ],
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
        { icon: "package", name: "Parcels", note: "Amazon Counter, Royal Mail / Collect+ and Relay — drop-off and collection." },
      ],
      seasonalHours: [],
      services: [
        { id: "amazon", name: "Amazon Counter", description: "Collect your Amazon parcels here — and return them too.", icon: "package", enabled: true },
        { id: "royal-mail", name: "Royal Mail / Collect+", description: "Drop off and collect parcels while you shop.", icon: "package", enabled: true },
        { id: "relay", name: "Relay", description: "Relay parcel drop-off and collection — handy for Vinted and online sellers.", icon: "truck", enabled: true },
        { id: "health", name: "Health essentials", description: "Everyday medicines and medical supplies — please ask at the counter.", icon: "pill", enabled: true },
      ],
      showHygieneRating: true,
      fsaId: "1708056",
    },
  },
  nrp: {
    id: "nrp",
    name: "NRP Agro Chemicals",
    legalName: "NRP Agro Chemicals (Navaratnam & Sons)",
    slogan: {
      en: "From seed to harvest, we're with you.",
      ta: "விதை முதல் அறுவடை வரை உங்களுடன்.",
      si: "බීජයේ සිට අස්වැන්න දක්වා ඔබ සමඟ.",
    },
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
    languages: ["ta", "si", "en"],
    timeZone: "Asia/Colombo",
    hosts: ["nrp.friendsfood.co.uk"],
    // Until NRP's own domain is bought (nrpagro.pages.dev 301-redirects here)
    publicUrl: "https://nrp.friendsfood.co.uk",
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
    theme: { primary: "#15803D", dark: "#0E2A19", light: "#F1F8EC", accent: "#E8B10D" },
    careers: false,
    fsa: false,
    heroArt: "fields",
    subName: "NAVARATNAM & SON’S",
    poweredBy: "Powered by PUVANA TECK & DESIGN",
    waText: {
      en: "Hello NRP Agro Chemicals, I'd like to ask about ",
      ta: "வணக்கம் NRP Agro Chemicals, நான் இது பற்றிக் கேட்க விரும்புகிறேன்: ",
      si: "ආයුබෝවන් NRP Agro Chemicals, මට මේ ගැන විමසීමට අවශ්‍යයි: ",
    },
    featuresTitle: {
      en: "Why farmers choose us",
      ta: "விவசாயிகள் எங்களைத் தேர்ந்தெடுப்பது ஏன்",
      si: "ගොවීන් අපව තෝරා ගන්නේ ඇයි",
    },
    features: [
      {
        icon: "shield",
        title: { en: "Quality products", ta: "தரமான பொருட்கள்", si: "උසස් තත්ත්වයේ භාණ්ඩ" },
        text: {
          en: "Genuine seeds, fertilisers and agro-chemicals from trusted brands.",
          ta: "நம்பகமான நிறுவனங்களின் உண்மையான விதைகள், உரங்கள் மற்றும் விவசாய இரசாயனங்கள்.",
          si: "විශ්වාසදායක සමාගම්වල සැබෑ බීජ, පොහොර සහ කෘෂි රසායන.",
        },
      },
      {
        icon: "tag",
        title: { en: "Fair prices", ta: "நியாயமான விலை", si: "සාධාරණ මිල" },
        text: {
          en: "Honest prices for every farmer, big or small.",
          ta: "சிறிய, பெரிய எல்லா விவசாயிகளுக்கும் நேர்மையான விலை.",
          si: "කුඩා හෝ විශාල සෑම ගොවියෙකුටම සාධාරණ මිල.",
        },
      },
      {
        icon: "chat",
        title: { en: "Friendly advice", ta: "நட்பான ஆலோசனை", si: "මිත්‍රශීලී උපදෙස්" },
        text: {
          en: "Tell us your crop and the problem — we'll help you choose the right product.",
          ta: "உங்கள் பயிர் மற்றும் பிரச்சினையைச் சொல்லுங்கள் — சரியான பொருளைத் தேர்ந்தெடுக்க உதவுவோம்.",
          si: "ඔබේ බෝගය සහ ගැටලුව අපට කියන්න — නිවැරදි භාණ්ඩය තෝරා ගැනීමට අපි උදව් කරමු.",
        },
      },
      {
        icon: "heart",
        title: { en: "Family business", ta: "குடும்ப வணிகம்", si: "පවුලේ ව්‍යාපාරය" },
        text: {
          en: "Navaratnam & Sons — serving local farmers.",
          ta: "நவரத்தினம் & சன்ஸ் — உள்ளூர் விவசாயிகளுக்கான சேவை.",
          si: "නවරත්නම් සහ පුතුන් — ප්‍රදේශයේ ගොවීන්ට සේවය.",
        },
      },
    ],
    steps: [
      {
        title: { en: "Call or WhatsApp", ta: "அழைக்கவும் அல்லது WhatsApp செய்யவும்", si: "අමතන්න හෝ WhatsApp කරන්න" },
        text: {
          en: "Tell us what you need, or send a photo of the crop problem.",
          ta: "உங்களுக்குத் தேவையானதைச் சொல்லுங்கள், அல்லது பயிர்ப் பிரச்சினையின் படத்தை அனுப்புங்கள்.",
          si: "ඔබට අවශ්‍ය දේ කියන්න, නැතහොත් බෝග ගැටලුවේ ඡායාරූපයක් එවන්න.",
        },
      },
      {
        title: { en: "We check stock & price", ta: "இருப்பு மற்றும் விலையை உறுதிப்படுத்துவோம்", si: "තොග සහ මිල තහවුරු කරමු" },
        text: {
          en: "We recommend the right product and amount for your field.",
          ta: "உங்கள் வயலுக்குச் சரியான பொருளையும் அளவையும் பரிந்துரைப்போம்.",
          si: "ඔබේ කෙතට නිවැරදි භාණ්ඩය සහ ප්‍රමාණය නිර්දේශ කරමු.",
        },
      },
      {
        title: { en: "Collect from the shop", ta: "கடையில் பெற்றுக்கொள்ளுங்கள்", si: "සාප්පුවෙන් ලබා ගන්න" },
        text: {
          en: "Nedunkerney Road, Sannasi Paranthan.",
          ta: "நெடுங்கேணி வீதி, சன்னாசிபரந்தன்.",
          si: "නෙඩුන්කේනි පාර, සන්නාසිපරන්තන්.",
        },
      },
    ],
    safety: {
      en: "Use agro-chemicals safely: always read the label, wear gloves and a mask, and keep them away from children, food and water.",
      ta: "விவசாய இரசாயனங்களைப் பாதுகாப்பாகப் பயன்படுத்துங்கள்: எப்போதும் லேபிளைப் படியுங்கள், கையுறையும் முகக்கவசமும் அணியுங்கள், குழந்தைகள், உணவு, நீர் ஆகியவற்றிலிருந்து தொலைவில் வையுங்கள்.",
      si: "කෘෂි රසායන ආරක්ෂිතව භාවිත කරන්න: සැමවිටම ලේබලය කියවන්න, අත්වැසුම් සහ මුඛ ආවරණ පළඳින්න, ළමුන්, ආහාර සහ ජලයෙන් ඈත් කර තබන්න.",
    },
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
      seasonalHours: [],
      services: [],
      showHygieneRating: false,
      fsaId: "",
    },
  },
};

/** Which business a web address belongs to (null = the Londis site). */
export function bizForHost(host: string): BizId | null {
  const h = host.toLowerCase().replace(/^www\./, "");
  for (const id of BIZ_IDS) if (BUSINESSES[id].hosts.includes(h)) return id;
  return null;
}

/** The content a business starts with (from the fixed details above). */
export function defaultContent(id: BizId): BizContent {
  const b = BUSINESSES[id];
  return {
    slogan: b.slogan ? { ...b.slogan } : { en: "" },
    tagline: { ...b.tagline },
    about: { ...b.about },
    subName: b.subName ?? "",
    featuresTitle: { ...b.featuresTitle },
    features: b.features.map((f) => ({ icon: f.icon, title: { ...f.title }, text: { ...f.text } })),
    steps: (b.steps ?? []).map((x) => ({ title: { ...x.title }, text: { ...x.text } })),
    safety: b.safety ? { ...b.safety } : { en: "" },
    showSafety: !!b.safety,
    waText: { ...b.waText },
    address: { lines: [...b.address.lines], postcode: b.address.postcode },
    socials: b.socials.map((x) => ({ ...x })),
    heroImage: "",
    googleDescription: "",
  };
}

/** Business details with the admin's content applied (what the website and Google data use). */
export function applyContent(id: BizId, c: BizContent | undefined): BizInfo {
  const b = BUSINESSES[id];
  if (!c) return b;
  const full = (t: L, d: Record<Lang, string>) => ({ en: t.en || d.en, ta: t.ta || d.ta, si: t.si || d.si });
  return {
    ...b,
    tagline: full(c.tagline, b.tagline),
    slogan: c.slogan?.en ? c.slogan : undefined,
    about: full(c.about, b.about),
    subName: c.subName || undefined,
    featuresTitle: c.featuresTitle,
    features: c.features,
    steps: c.steps.length ? c.steps : undefined,
    safety: c.showSafety && c.safety.en ? c.safety : undefined,
    waText: c.waText.en ? c.waText : b.waText,
    address: { ...b.address, lines: c.address.lines.length ? c.address.lines : b.address.lines, postcode: c.address.postcode },
    socials: c.socials,
  };
}

export const FEATURE_ICONS = ["shield", "tag", "chat", "heart", "clock", "star", "sprout", "package", "apple", "basket"] as const;
export const SOCIAL_LABELS = ["Facebook", "Instagram", "TikTok", "YouTube", "WhatsApp Channel", "Website"] as const;

function cleanL(v: unknown, max: number): L {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  return {
    en: str(o.en, max),
    ...(str(o.ta, max) ? { ta: str(o.ta, max) } : {}),
    ...(str(o.si, max) ? { si: str(o.si, max) } : {}),
  };
}

function validateContent(v: unknown): { ok: true; value: BizContent } | { ok: false; error: string } {
  const c = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const arr = (x: unknown) => (Array.isArray(x) ? (x as Record<string, unknown>[]) : []);
  const tagline = cleanL(c.tagline, 120);
  if (!tagline.en) return { ok: false, error: "Website content: the tagline needs English text" };
  const about = cleanL(c.about, 1200);
  if (!about.en) return { ok: false, error: "Website content: the About text needs English text" };
  if (arr(c.features).length > 8) return { ok: false, error: "Website content: at most 8 reasons" };
  const features = [];
  for (const f of arr(c.features)) {
    const title = cleanL(f.title, 60);
    if (!title.en) return { ok: false, error: "Website content: every reason needs an English title" };
    const icon = str(f.icon, 20);
    features.push({ icon: (FEATURE_ICONS as readonly string[]).includes(icon) ? icon : "star", title, text: cleanL(f.text, 240) });
  }
  if (arr(c.steps).length > 6) return { ok: false, error: "Website content: at most 6 ordering steps" };
  const steps = [];
  for (const x of arr(c.steps)) {
    const title = cleanL(x.title, 80);
    if (!title.en) return { ok: false, error: "Website content: every ordering step needs an English title" };
    steps.push({ title, text: cleanL(x.text, 240) });
  }
  const addr = (c.address && typeof c.address === "object" ? c.address : {}) as Record<string, unknown>;
  const lines: string[] = [];
  for (const l of Array.isArray(addr.lines) ? (addr.lines as unknown[]) : []) {
    const t = str(l, 80);
    if (t) lines.push(t);
  }
  if (!lines.length || lines.length > 4) return { ok: false, error: "Website content: the address needs 1–4 lines" };
  if (arr(c.socials).length > 6) return { ok: false, error: "Website content: at most 6 social links" };
  const socials = [];
  for (const x of arr(c.socials)) {
    const url = str(x.url, 300);
    if (!url) continue;
    if (!/^https:\/\/[^\s<>"]+$/.test(url)) return { ok: false, error: "Website content: social links must start with https://" };
    const label = str(x.label, 30);
    socials.push({ label: (SOCIAL_LABELS as readonly string[]).includes(label) ? label : "Website", url });
  }
  const hero = str(c.heroImage, 40);
  if (hero && !/^[a-z0-9]{6,40}$/.test(hero)) return { ok: false, error: "Website content: unknown hero photo" };
  return {
    ok: true,
    value: {
      slogan: cleanL(c.slogan, 90),
      tagline,
      about,
      subName: str(c.subName, 60),
      featuresTitle: cleanL(c.featuresTitle, 80),
      features,
      steps,
      safety: cleanL(c.safety, 400),
      showSafety: c.showSafety !== false,
      waText: cleanL(c.waText, 160),
      address: { lines, postcode: str(addr.postcode, 20) },
      socials,
      heroImage: hero,
      googleDescription: str(c.googleDescription, 750),
    },
  };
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

  // Holiday hours, services and the hygiene badge: the same checks as Londis
  const extra = validateSettings({
    hours: DAYS.map((day) => ({ day, closed: true })),
    seasonalHours: Array.isArray(b.seasonalHours) ? b.seasonalHours : [],
    services: Array.isArray(b.services) ? b.services : [],
    showHygieneRating: b.showHygieneRating === undefined ? true : b.showHygieneRating,
    fsaId: b.fsaId ?? "",
  });
  if (!extra.ok) return extra;

  let content: BizContent | undefined;
  if (b.content !== undefined) {
    const c = validateContent(b.content);
    if (!c.ok) return c;
    content = c.value;
  }

  return {
    ok: true,
    value: {
      seasonalHours: extra.value.seasonalHours,
      services: extra.value.services,
      showHygieneRating: extra.value.showHygieneRating,
      fsaId: extra.value.fsaId,
      phone,
      whatsapp,
      email,
      notice: str(b.notice, 300),
      noticeTa: str(b.noticeTa, 300),
      noticeSi: str(b.noticeSi, 300),
      hours,
      products,
      ...(content ? { content } : {}),
    },
  };
}

/** Saved values over the defaults (fills in anything missing). */
export function mergeBiz(id: BizId, saved: Partial<BizSettings> | null | undefined): BizSettings {
  const d = BUSINESSES[id].defaults;
  if (!saved) return { ...d, content: defaultContent(id) };
  return {
    ...d,
    ...saved,
    hours: Array.isArray(saved.hours) && saved.hours.length === 7 ? saved.hours : d.hours,
    products: Array.isArray(saved.products) ? saved.products : d.products,
    seasonalHours: Array.isArray(saved.seasonalHours) ? saved.seasonalHours : d.seasonalHours,
    services: Array.isArray(saved.services) ? saved.services : d.services,
    showHygieneRating: typeof saved.showHygieneRating === "boolean" ? saved.showHygieneRating : d.showHygieneRating,
    fsaId: typeof saved.fsaId === "string" ? saved.fsaId : d.fsaId,
    content: saved.content ? { ...defaultContent(id), ...saved.content } : defaultContent(id),
  };
}

/* ---------- open / closed (in the business's own time zone) ---------- */

function nowIn(timeZone: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

const addDaysIso = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Holiday entry covering this date, if any. */
export function seasonalOn(list: SeasonalHours[], dateIso: string) {
  return list.find((x) => (x.date ? x.date === dateIso : !!x.from && !!x.to && x.from <= dateIso && dateIso <= x.to));
}

/** Opening times on a date: holiday hours win over the normal weekly hours. */
function periodsOn(hours: BizDay[], seasonal: SeasonalHours[], dateIso: string, weekdayIdx: number): Period[] {
  const s = seasonalOn(seasonal, dateIso);
  if (s) return s.closed || !s.open || !s.close ? [] : [{ open: s.open, close: s.close }];
  const d = hours[weekdayIdx];
  return !d || d.closed ? [] : d.periods;
}

export function bizOpenStatus(
  hours: BizDay[],
  timeZone: string,
  now = new Date(),
  seasonal: SeasonalHours[] = [],
): { open: boolean; until?: string; next?: { day: string; time: string }; holiday?: string } {
  const { day, date, time } = nowIn(timeZone, now);
  const idx = DAYS.indexOf(day);
  const holiday = seasonalOn(seasonal, date)?.name;
  for (const p of periodsOn(hours, seasonal, date, idx)) {
    const close = p.close === "00:00" ? "24:00" : p.close;
    if (time >= p.open && time < close) return { open: true, until: p.close, holiday };
    if (time < p.open) return { open: false, next: { day: "today", time: p.open }, holiday };
  }
  for (let k = 1; k <= 7; k++) {
    const ps = periodsOn(hours, seasonal, addDaysIso(date, k), (idx + k) % 7);
    if (ps.length) return { open: false, next: { day: k === 1 ? "tomorrow" : DAYS[(idx + k) % 7], time: ps[0].open }, holiday };
  }
  return { open: false, holiday };
}

/** Holiday hours to show: from 30 days before (or the entry's own notice) until the day has passed. */
export function upcomingHolidays(list: SeasonalHours[], timeZone: string, now = new Date()) {
  const today = nowIn(timeZone, now).date;
  return list
    .filter((x) => {
      const start = x.date ?? x.from;
      const end = x.date ?? x.to ?? x.from;
      if (!start || !end || end < today) return false;
      return addDaysIso(today, x.showFromDaysBefore ?? 30) >= start;
    })
    .sort((a, c) => (a.date ?? a.from ?? "").localeCompare(c.date ?? c.from ?? ""));
}

export const telHref = (n: string, countryCode: string) => {
  const digits = n.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) return `tel:${digits}`;
  return `tel:${countryCode === "GB" ? "+44" : "+94"}${digits.replace(/^0/, "")}`;
};
export const waHref = (n: string, countryCode: string) =>
  `https://wa.me/${telHref(n, countryCode).slice(5).replace("+", "")}`;
