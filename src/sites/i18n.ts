import type { Lang } from "@/config/businesses";

/** Website wording in English, Tamil and Sinhala (NRP shows all three; Western Local English only). */
type Words = {
  langName: string;
  call: string;
  directions: string;
  openUntil: (t: string) => string;
  closedNow: string;
  opens: (when: string, t: string) => string;
  today: string;
  tomorrow: string;
  hours: string;
  products: string;
  productsIntro: string;
  about: string;
  findUs: string;
  showMap: string;
  mapNote: string;
  closed: string;
  contact: string;
  privacy: string;
  privacyText: string;
  howTo: string;
  /** English gloss shown in brackets after the heading (smaller). */
  howToGloss?: string;
  safety: string;
  days: Record<string, string>;
};

const EN_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const days = (names: string[]) => Object.fromEntries(EN_DAYS.map((d, i) => [d, names[i]]));

export const WORDS: Record<Lang, Words> = {
  en: {
    langName: "English",
    call: "Call",
    directions: "Directions",
    openUntil: (t) => `Open now · until ${t}`,
    closedNow: "Closed now",
    opens: (when, t) => `Opens ${when} at ${t}`,
    today: "today",
    tomorrow: "tomorrow",
    hours: "Opening hours",
    products: "What we sell",
    productsIntro: "Call or WhatsApp us to check prices and stock.",
    about: "About us",
    findUs: "Find us",
    showMap: "Show map",
    mapNote: "The map is provided by Google, which may set cookies when it loads.",
    closed: "Closed",
    contact: "Contact",
    privacy: "Privacy",
    privacyText:
      "This website doesn't use cookies or collect personal information. If you contact us by phone, WhatsApp or email, we only use your details to reply to you.",
    howTo: "How to order",
    safety: "Safety first",
    days: days(EN_DAYS),
  },
  ta: {
    langName: "தமிழ்",
    call: "அழைக்க",
    directions: "வழி காட்டல்",
    openUntil: (t) => `இப்போது திறந்துள்ளது · ${t} வரை`,
    closedNow: "இப்போது மூடப்பட்டுள்ளது",
    opens: (when, t) => `${when} ${t} மணிக்கு திறக்கும்`,
    today: "இன்று",
    tomorrow: "நாளை",
    hours: "திறக்கும் நேரம்",
    products: "எங்கள் பொருட்கள்",
    productsIntro: "விலை மற்றும் இருப்பு பற்றி அறிய அழைக்கவும் அல்லது WhatsApp செய்யவும்.",
    about: "எங்களைப் பற்றி",
    findUs: "எங்கள் இருப்பிடம்",
    showMap: "வரைபடத்தைக் காட்டு",
    mapNote: "வரைபடம் Google ஆல் வழங்கப்படுகிறது; அது ஏற்றப்படும்போது குக்கீகளை அமைக்கலாம்.",
    closed: "மூடப்பட்டுள்ளது",
    contact: "தொடர்புக்கு",
    privacy: "தனியுரிமை",
    privacyText:
      "இந்த இணையதளம் குக்கீகளைப் பயன்படுத்துவதில்லை, தனிப்பட்ட தகவல்களையும் சேகரிப்பதில்லை. நீங்கள் எங்களைத் தொடர்பு கொண்டால், உங்களுக்குப் பதிலளிக்க மட்டுமே உங்கள் விவரங்களைப் பயன்படுத்துவோம்.",
    howTo: "எப்படிப் பெற்றுக்கொள்வது?",
    howToGloss: "How to Order",
    safety: "பாதுகாப்பு முதலில்",
    days: days(["திங்கள்", "செவ்வாய்", "புதன்", "வியாழன்", "வெள்ளி", "சனி", "ஞாயிறு"]),
  },
  si: {
    langName: "සිංහල",
    call: "අමතන්න",
    directions: "මඟ පෙන්වීම",
    openUntil: (t) => `දැන් විවෘතයි · ${t} දක්වා`,
    closedNow: "දැන් වසා ඇත",
    opens: (when, t) => `${when} ${t} ට විවෘත වේ`,
    today: "අද",
    tomorrow: "හෙට",
    hours: "විවෘත වේලාවන්",
    products: "අපගේ භාණ්ඩ",
    productsIntro: "මිල සහ තොග ගැන දැන ගැනීමට අමතන්න හෝ WhatsApp කරන්න.",
    about: "අප ගැන",
    findUs: "අපව සොයාගන්න",
    showMap: "සිතියම පෙන්වන්න",
    mapNote: "සිතියම Google මගින් සපයයි; එය පූරණය වන විට කුකී සැකසිය හැක.",
    closed: "වසා ඇත",
    contact: "සම්බන්ධ වන්න",
    privacy: "පෞද්ගලිකත්වය",
    privacyText:
      "මෙම වෙබ් අඩවිය කුකී භාවිත නොකරන අතර පුද්ගලික තොරතුරු එකතු නොකරයි. ඔබ අප අමතන්නේ නම්, ඔබට පිළිතුරු දීමට පමණක් ඔබේ විස්තර භාවිත කරමු.",
    howTo: "ඇණවුම් කරන්නේ කෙසේද",
    safety: "ආරක්ෂාව පළමුව",
    days: days(["සඳුදා", "අඟහරුවාදා", "බදාදා", "බ්‍රහස්පතින්දා", "සිකුරාදා", "සෙනසුරාදා", "ඉරිදා"]),
  },
};

/** "07:00" → "7am" in English, "07:00" otherwise. */
export function fmtTime(t: string, lang: Lang) {
  if (lang !== "en") return t;
  const [h, m] = t.split(":").map(Number);
  if (h === 0 && m === 0) return "midnight";
  const hh = h % 12 || 12;
  return `${hh}${m ? `:${String(m).padStart(2, "0")}` : ""}${h < 12 ? "am" : "pm"}`;
}
