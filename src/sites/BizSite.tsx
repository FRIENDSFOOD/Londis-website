import DealsSection from "../components/deals/DealsSection";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  Apple,
  Bug,
  Clock,
  CupSoda,
  Heart,
  ShieldCheck,
  Tag,
  TriangleAlert,
  ExternalLink,
  FlaskConical,
  Flower2,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  PenLine,
  Phone,
  Pill,
  ShoppingBasket,
  SprayCan,
  Sprout,
  Star,
  Wheat,
  Wine,
  Wrench,
} from "lucide-react";
import {
  BUSINESSES,
  applyContent,
  bizOpenStatus,
  telHref,
  tr,
  waHref,
  type BizId,
  type BizProduct,
  type BizSettings,
  type Lang,
} from "@/config/businesses";
import { fmtTime, WORDS } from "./i18n";
import { ShopArt } from "./HeroArt";
import { NrpShopArt, ProductArt, StepArt, hasProductArt } from "./NrpArt";

const ICONS: Record<string, typeof Star> = {
  basket: ShoppingBasket,
  apple: Apple,
  cup: CupSoda,
  wine: Wine,
  spray: SprayCan,
  pen: PenLine,
  pill: Pill,
  package: Package,
  sprout: Sprout,
  sack: Wheat,
  flask: FlaskConical,
  bug: Bug,
  tools: Wrench,
  flower: Flower2,
  star: Star,
  clock: Clock,
  heart: Heart,
  shield: ShieldCheck,
  tag: Tag,
  chat: MessageCircle,
};

function startLang(langs: Lang[]): Lang {
  if (langs.length < 2) return "en";
  const q = new URLSearchParams(location.search).get("lang");
  if (q && (langs as string[]).includes(q)) return q as Lang;
  try {
    const saved = localStorage.getItem("lang");
    if (saved && (langs as string[]).includes(saved)) return saved as Lang;
  } catch {
    // ignore
  }
  // English by default; visitors switch to Tamil or Sinhala with the language buttons.
  return langs.includes("en") ? "en" : langs[0];
}

const productName = (p: BizProduct, lang: Lang) => (lang === "ta" && p.nameTa) || (lang === "si" && p.nameSi) || p.name;

export default function BizSite({ id }: { id: BizId }) {
  const [s, setS] = useState<BizSettings>(BUSINESSES[id].defaults);
  const b = useMemo(() => applyContent(id, s.content), [id, s.content]);
  const [lang, setLang] = useState<Lang>(() => startLang(BUSINESSES[id].languages));
  const [showMap, setShowMap] = useState(false);
  const [, tick] = useState(0);
  const w = WORDS[lang];

  useEffect(() => {
    fetch(`/api/biz-settings?b=${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { data?: BizSettings } | null) => r?.data && setS(r.data))
      .catch(() => undefined);
    // Cookieless visit count (same method as the Londis site); skipped if the browser asks not to be tracked
    const nav = navigator as Navigator & { doNotTrack?: string; globalPrivacyControl?: boolean };
    if (nav.doNotTrack !== "1" && !nav.globalPrivacyControl) {
      const body = JSON.stringify({ path: "/", ref: document.referrer, q: location.search.slice(0, 300) });
      if (!nav.sendBeacon?.("/api/hit", new Blob([body], { type: "application/json" })))
        fetch("/api/hit", {
          method: "POST",
          body,
          headers: { "content-type": "application/json" },
          keepalive: true,
        }).catch(() => undefined);
    }
    const t = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(t);
  }, [id]);

  useEffect(() => {
    document.documentElement.lang = lang === "en" ? (b.address.countryCode === "GB" ? "en-GB" : "en") : lang;
    try {
      localStorage.setItem("lang", lang);
    } catch {
      // ignore
    }
  }, [lang, b.address.countryCode]);

  const status = bizOpenStatus(s.hours, b.timeZone);
  const statusText = status.open
    ? w.openUntil(fmtTime(status.until!, lang))
    : status.next
      ? `${w.closedNow} · ${w.opens(
          status.next.day === "today" ? w.today : status.next.day === "tomorrow" ? w.tomorrow : w.days[status.next.day],
          fmtTime(status.next.time, lang),
        )}`
      : w.closedNow;
  const hero = s.content?.heroImage ? `/api/biz-media?b=${id}&v=${s.content.heroImage}` : "";
  const notice = (lang === "ta" && s.noticeTa) || (lang === "si" && s.noticeSi) || s.notice;
  const about = b.about[lang] || b.about.en;
  const tagline = b.tagline[lang] || b.tagline.en;
  const slogan = b.slogan ? tr(b.slogan, lang) : "";
  const todayName = useMemo(
    () => new Intl.DateTimeFormat("en-GB", { timeZone: b.timeZone, weekday: "long" }).format(new Date()),
    [b.timeZone],
  );
  const wa = `${waHref(s.whatsapp || s.phone, b.address.countryCode)}?text=${encodeURIComponent(tr(b.waText, lang))}`;
  const fields = b.heroArt === "fields";
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.mapQuery)}`;
  const theme = {
    "--p": b.theme.primary,
    "--d": b.theme.dark,
    "--l": b.theme.light,
    "--a": b.theme.accent,
  } as CSSProperties;
  const btn =
    "inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[var(--a)]/50";

  return (
    <div style={theme} className="min-h-screen bg-white font-sans text-[#1F2328] antialiased">
      {notice && (
        <div className="bg-[var(--a)] px-4 py-2 text-center text-sm font-semibold text-[#1F2328]" role="status">
          {notice}
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <a href="#top" className="flex min-w-0 items-center gap-2.5">
            <img src={`/sites/${id}/icon.svg`} alt="" className="h-10 w-10 shrink-0 rounded-xl" />
            <span className={`min-w-0 leading-tight ${b.languages.length > 1 ? "sr-only sm:not-sr-only" : ""}`}>
              <span className="block truncate font-display text-lg font-extrabold">{b.name}</span>
              {b.subName && (
                <span lang="en" className="block truncate text-[10px] font-medium uppercase tracking-[0.22em] text-black/55">
                  {b.subName}
                </span>
              )}
            </span>
          </a>
          <div className="flex items-center gap-2">
            {b.languages.length > 1 && (
              <div
                className="flex rounded-full bg-gray-100 p-1 text-xs font-semibold"
                role="group"
                aria-label="Language"
              >
                {b.languages.map((l) => (
                  <button
                    key={l}
                    type="button"
                    lang={l}
                    onClick={() => setLang(l)}
                    aria-pressed={lang === l}
                    className={`rounded-full px-2.5 py-1.5 transition ${lang === l ? "bg-[var(--p)] text-white" : "text-black/60 hover:text-black"}`}
                  >
                    {l === "en" ? "EN" : WORDS[l].langName}
                  </button>
                ))}
              </div>
            )}
            <a
              href={telHref(s.phone, b.address.countryCode)}
              aria-label={`${w.call} ${s.phone}`}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--p)] px-3 py-2 text-xs font-semibold text-white transition hover:brightness-110 sm:px-4 sm:text-sm"
            >
              <Phone className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> <span dir="ltr">{s.phone}</span>
            </a>
          </div>
        </div>
      </header>

      <main id="top">
        {/* Hero */}
        {fields ? (
          <section className="relative isolate overflow-hidden bg-[var(--d)] text-white" aria-label={b.name}>
            <picture>
              {!hero && <source media="(max-width: 767px)" srcSet="/sites/nrp/hero/paddy-768.webp" type="image/webp" />}
              {!hero && (
                <source
                  media="(min-width: 768px)"
                  srcSet="/sites/nrp/hero/paddy-1280.webp 1280w, /sites/nrp/hero/paddy-1920.webp 1920w"
                  sizes="100vw"
                  type="image/webp"
                />
              )}
              <img
                key={hero || "default"}
                src={hero || "/sites/nrp/hero/paddy-1920.webp"}
                alt=""
                aria-hidden="true"
                width={1920}
                height={992}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 -z-20 h-full w-full object-cover object-[60%_center] md:object-center"
              />
            </picture>
            {/* forest-green overlay: darkest on the left, lighter to the right */}
            <div
              aria-hidden
              className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(9,30,17,0.78)_0%,rgba(9,30,17,0.66)_55%,rgba(9,30,17,0.86)_100%)] md:bg-[linear-gradient(90deg,rgba(8,27,15,0.9)_0%,rgba(10,34,19,0.76)_36%,rgba(14,42,25,0.42)_66%,rgba(14,42,25,0.14)_100%)]"
            />
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-gradient-to-t from-[rgba(8,27,15,0.55)] to-transparent"
            />
            <div className="mx-auto flex min-h-[480px] max-w-6xl items-center px-4 py-12 md:min-h-[520px] md:py-16 lg:min-h-[540px]">
              <div className="max-w-2xl [&>h1]:[text-shadow:0_2px_24px_rgba(0,0,0,0.35)] [&>p]:[text-shadow:0_1px_12px_rgba(0,0,0,0.4)]">
                <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium">
                  <span className={`h-2.5 w-2.5 rounded-full ${status.open ? "bg-emerald-400" : "bg-red-400"}`} />
                  {statusText}
                </p>
                <h1 className="mt-5 max-w-3xl font-display text-4xl font-extrabold leading-tight md:text-6xl">
                  {b.name}
                  {b.subName && (
                    <span
                      lang="en"
                      className="mt-2 block font-sans text-sm font-medium uppercase tracking-[0.28em] text-white/75 md:text-base"
                    >
                      {b.subName}
                    </span>
                  )}
                </h1>
                {slogan && (
                  <p className="slogan mt-4 max-w-2xl text-[var(--a)]">
                    {slogan}
                  </p>
                )}
                <p className="mt-3 max-w-2xl text-lg text-white/80 md:text-xl">{tagline}</p>
                <p className="mt-2 flex items-center gap-2 text-white/70">
                  <MapPin className="h-4 w-4 shrink-0" /> {[...b.address.lines, b.address.postcode].join(", ")}
                </p>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href={telHref(s.phone, b.address.countryCode)}
                    className={`${btn} bg-white text-[var(--d)] hover:bg-white/90`}
                  >
                    <Phone className="h-4 w-4" /> {w.call} {s.phone}
                  </a>
                  {s.whatsapp && (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${btn} bg-[#25D366] text-[#0B2E1A] hover:brightness-95`}
                    >
                      <MessageCircle className="h-4 w-4" /> WhatsApp
                    </a>
                  )}
                  <a
                    href={dirUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btn} border-2 border-white/70 text-white hover:bg-white hover:text-[var(--d)]`}
                  >
                    <Navigation className="h-4 w-4" /> {w.directions}
                  </a>
                </div>
              </div>
            </div>
          </section>
        ) : (
          <section className="relative overflow-hidden bg-[var(--d)] text-white">
            <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm font-medium">
                <span className={`h-2.5 w-2.5 rounded-full ${status.open ? "bg-emerald-400" : "bg-red-400"}`} />
                {statusText}
              </p>
              <h1 className="mt-5 max-w-3xl font-display text-4xl font-extrabold leading-tight md:text-6xl">
                {b.name}
                {b.subName && (
                  <span
                    lang="en"
                    className="mt-2 block font-sans text-sm font-medium uppercase tracking-[0.28em] text-white/75 md:text-base"
                  >
                    {b.subName}
                  </span>
                )}
              </h1>
              <p className="mt-3 max-w-2xl text-lg text-white/80 md:text-xl">{tagline}</p>
              <p className="mt-2 flex items-center gap-2 text-white/70">
                <MapPin className="h-4 w-4 shrink-0" /> {[...b.address.lines, b.address.postcode].join(", ")}
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={telHref(s.phone, b.address.countryCode)}
                  className={`${btn} bg-white text-[var(--d)] hover:bg-white/90`}
                >
                  <Phone className="h-4 w-4" /> {w.call} {s.phone}
                </a>
                {s.whatsapp && (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${btn} bg-[#25D366] text-[#0B2E1A] hover:brightness-95`}
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                )}
                <a
                  href={dirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} border-2 border-white/70 text-white hover:bg-white hover:text-[var(--d)]`}
                >
                  <Navigation className="h-4 w-4" /> {w.directions}
                </a>
              </div>
            </div>
              <ShopArt className="w-full max-w-md justify-self-center drop-shadow-2xl md:max-w-none" />
          </div>
          </section>
        )}


        {/* Why choose us */}
        <section className="border-b border-black/5 bg-[var(--l)]" aria-labelledby="why">
          <div className="mx-auto max-w-6xl px-4 py-12 md:py-14">
            <h2 id="why" className="font-display text-2xl font-bold md:text-3xl">
              {tr(b.featuresTitle, lang)}
            </h2>
            <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {b.features.map((f) => {
                const Icon = ICONS[f.icon] ?? Star;
                return (
                  <li key={f.title.en} className="flex gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--a)] text-[var(--d)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span>
                      <span className="block font-display font-bold">{tr(f.title, lang)}</span>
                      <span className="mt-0.5 block text-sm text-black/65">{tr(f.text, lang)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <DealsSection
          biz={id}
          heading={{ en: "Special offers", ta: "சிறப்புச் சலுகைகள்", si: "විශේෂ දීමනා" }[lang] ?? "Special offers"}
          sub={{ en: "In the shop now, while stocks last.", ta: "கடையில் இப்போது, இருப்பு உள்ளவரை மட்டும்.", si: "දැන් සාප්පුවේ, තොග ඇති තෙක් පමණි." }[lang] ?? ""}
          headingClass="font-display text-3xl font-bold"
        />

        {/* Products */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:py-20" aria-labelledby="products">
          <h2 id="products" className="font-display text-3xl font-bold">
            {w.products}
          </h2>
          <p className="mt-2 text-black/60">{w.productsIntro}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {s.products.map((p, i) => {
              const Icon = ICONS[p.icon ?? "star"] ?? Star;
              const local = productName(p, lang);
              return (
                <li
                  key={i}
                  className="group rounded-2xl border border-black/5 bg-[var(--l)] p-5 transition hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-16px_rgba(14,42,25,0.35)]"
                >
                  {hasProductArt(p.icon) ? (
                    <span className="grid h-32 place-items-center rounded-xl bg-white">
                      <ProductArt icon={p.icon!} className="h-28 w-32 transition group-hover:scale-105" />
                    </span>
                  ) : (
                    <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--p)] text-white">
                      <Icon className="h-5 w-5" />
                    </span>
                  )}
                  <h3 className="mt-4 font-display text-lg font-bold">{local}</h3>
                  {local !== p.name && <p className="text-sm text-black/50">{p.name}</p>}
                  {p.note && <p className="mt-1.5 text-sm text-black/70">{p.note}</p>}
                </li>
              );
            })}
          </ul>
        </section>

        {b.steps && (
          <section className="bg-[var(--d)] text-white" aria-labelledby="how">
            <div className="mx-auto max-w-6xl px-4 py-14 md:py-16">
              <h2 id="how" className="font-display text-3xl font-bold">
                {w.howTo}
                {w.howToGloss && (
                  <span lang="en" className="mt-1 block font-sans text-lg font-medium text-white/65 sm:ml-2 sm:mt-0 sm:inline-block sm:align-middle md:text-xl">
                    ({w.howToGloss})
                  </span>
                )}
              </h2>
              <ol className="mt-8 grid gap-5 md:grid-cols-3">
                {b.steps.map((st, i) => (
                  <li key={i} className="relative overflow-hidden rounded-2xl bg-white/[0.07] p-6 ring-1 ring-white/10">
                    {fields && <StepArt index={i} className="absolute right-4 top-4 h-16 w-20" />}
                    <span className="relative grid h-10 w-10 place-items-center rounded-full bg-[var(--a)] font-display text-lg font-extrabold text-[var(--d)]">
                      {i + 1}
                    </span>
                    <h3 className="mt-4 font-display text-lg font-bold">{tr(st.title, lang)}</h3>
                    <p className="mt-1 text-sm text-white/75">{tr(st.text, lang)}</p>
                  </li>
                ))}
              </ol>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={wa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} bg-[#25D366] text-[#0B2E1A] hover:brightness-95`}
                >
                  <MessageCircle className="h-4 w-4" /> WhatsApp
                </a>
                <a
                  href={telHref(s.phone, b.address.countryCode)}
                  className={`${btn} bg-white text-[var(--d)] hover:bg-white/90`}
                >
                  <Phone className="h-4 w-4" /> {w.call}
                </a>
              </div>
            </div>
          </section>
        )}

        {b.safety && (
          <section className="mx-auto max-w-6xl px-4 pt-12" aria-labelledby="safety">
            <div className="flex gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5">
              <TriangleAlert className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
              <div>
                <h2 id="safety" className="font-display text-lg font-bold">
                  {w.safety}
                </h2>
                <p className="mt-1 text-sm text-black/75">{tr(b.safety, lang)}</p>
              </div>
            </div>
          </section>
        )}

        {/* About + hours */}
        <section>
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
            <div>
              <h2 className="font-display text-3xl font-bold">{w.about}</h2>
              <p className="mt-4 text-lg leading-relaxed text-black/75">{about}</p>
              {fields && <NrpShopArt className="mt-6 w-full rounded-[28px] shadow-[0_10px_30px_-16px_rgba(14,42,25,0.4)]" />}
              {b.extras && (
                <ul className="mt-6 flex flex-wrap gap-3">
                  {b.extras.map((x) => (
                    <li key={x.url}>
                      <a
                        href={x.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--p)] underline-offset-4 hover:underline"
                      >
                        {x.label} <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-2xl bg-white p-6 shadow-[0_8px_30px_-12px_rgba(31,35,40,0.18)]">
              <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
                <Clock className="h-5 w-5 text-[var(--p)]" /> {w.hours}
              </h2>
              <table className="mt-4 w-full text-[15px]">
                <tbody>
                  {s.hours.map((d) => (
                    <tr
                      key={d.day}
                      className={`border-b border-black/5 last:border-0 ${d.day === todayName ? "font-bold text-[var(--p)]" : ""}`}
                    >
                      <th scope="row" className="py-2.5 pr-4 text-left font-medium">
                        {w.days[d.day]}
                      </th>
                      <td className="py-2.5 text-right">
                        {d.closed || !d.periods.length
                          ? w.closed
                          : d.periods.map((p) => `${fmtTime(p.open, lang)}–${fmtTime(p.close, lang)}`).join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Find us */}
        <section className="mx-auto max-w-6xl px-4 py-14 md:py-20" aria-labelledby="find">
          <h2 id="find" className="font-display text-3xl font-bold">
            {w.findUs}
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-[1fr_1.4fr]">
            <ul className="space-y-4 text-[15px]">
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[var(--p)]" />
                <span>
                  {b.address.lines.map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                  <span className="block">
                    {b.address.postcode}, {b.address.country}
                  </span>
                </span>
              </li>
              <li className="flex gap-3">
                <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[var(--p)]" />
                <a href={telHref(s.phone, b.address.countryCode)} className="font-semibold hover:underline">
                  {s.phone}
                </a>
              </li>
              {s.whatsapp && (
                <li className="flex gap-3">
                  <MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--p)]" />
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="font-semibold hover:underline">
                    WhatsApp {s.whatsapp}
                  </a>
                </li>
              )}
              {s.email && (
                <li className="flex gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[var(--p)]" />
                  <a href={`mailto:${s.email}`} className="break-all font-semibold hover:underline">
                    {s.email}
                  </a>
                </li>
              )}
              <li>
                <a
                  href={dirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} bg-[var(--p)] text-white hover:brightness-110`}
                >
                  <Navigation className="h-4 w-4" /> {w.directions}
                </a>
              </li>
            </ul>
            <div className="overflow-hidden rounded-2xl bg-gray-100">
              {showMap ? (
                <iframe
                  title={`Map – ${b.name}`}
                  src={`https://www.google.com/maps?q=${encodeURIComponent(b.mapQuery)}&output=embed`}
                  className="h-full min-h-[340px] w-full border-0"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center gap-4 p-6 text-center [background-image:radial-gradient(circle_at_1px_1px,rgba(31,35,40,0.12)_1px,transparent_0)] [background-size:18px_18px]">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--p)] text-white shadow-lg">
                    <MapPin className="h-7 w-7" />
                  </span>
                  <button type="button" onClick={() => setShowMap(true)} className={`${btn} bg-[var(--p)] text-white`}>
                    {w.showMap}
                  </button>
                  <p className="max-w-xs text-xs text-black/60">{w.mapNote}</p>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[var(--d)] pb-24 text-white/80 sm:pb-0">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
          <div>
            <p className="font-display text-xl font-extrabold text-white">{b.name}</p>
            {b.legalName && <p className="mt-1 text-sm">{b.legalName}</p>}
            <p className="mt-3 text-sm">{[...b.address.lines, b.address.postcode].join(", ")}</p>
          </div>
          <div>
            <p className="font-semibold text-white">{w.contact}</p>
            <ul className="mt-3 space-y-1.5 text-sm">
              <li>
                <a className="hover:text-white" href={telHref(s.phone, b.address.countryCode)}>
                  {s.phone}
                </a>
              </li>
              {s.email && (
                <li>
                  <a className="break-all hover:text-white" href={`mailto:${s.email}`}>
                    {s.email}
                  </a>
                </li>
              )}
              {b.socials.map((x) => (
                <li key={x.url}>
                  <a className="hover:text-white" href={x.url} target="_blank" rel="noopener noreferrer">
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div id="privacy">
            <p className="font-semibold text-white">{w.privacy}</p>
            <p className="mt-3 text-sm">{w.privacyText}</p>
          </div>
        </div>
        <p className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/50">
          © {new Date().getFullYear()} {b.legalName ?? b.name}
          {b.poweredBy && (
            <span lang="en" className="mt-1.5 block text-[11px] tracking-wide text-white/35">
              {b.poweredBy}
            </span>
          )}
        </p>
      </footer>

      {/* Mobile call bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        <a
          href={telHref(s.phone, b.address.countryCode)}
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-[var(--p)]"
        >
          <Phone className="h-5 w-5" /> {w.call}
        </a>
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-[#128C4A]"
        >
          <MessageCircle className="h-5 w-5" /> WhatsApp
        </a>
        <a
          href={dirUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-[var(--p)]"
        >
          <Navigation className="h-5 w-5" /> {w.directions}
        </a>
      </div>
    </div>
  );
}
