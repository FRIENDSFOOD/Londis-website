import DealsSection from "../components/deals/DealsSection";
import { useEffect, useState, type ReactNode, useMemo } from "react";
import {
  Apple,
  Clock,
  CupSoda,
  Heart,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Package,
  PenLine,
  Phone,
  Pill,
  ShieldCheck,
  ShoppingBasket,
  SprayCan,
  Star,
  Wine,
  X,
} from "lucide-react";
import {
  BUSINESSES,
  applyContent,
  bizOpenStatus,
  telHref,
  upcomingHolidays,
  waHref,
  type BizDay,
  type BizSettings,
} from "@/config/businesses";
import { SERVICE_ICONS } from "@/components/ServiceLogo";
import { fmtTime } from "./i18n";
import { ShopArt } from "./HeroArt";
import WesternCareers from "./WesternCareers";
import { RETENTION_DAYS } from "@/lib/careersOptions";

/** Western Local website — red / yellow / charcoal design. */

const RED = "#C10230";
const YELLOW = "#FFC72C";
const DARK = "#111418";

const ICONS: Record<string, typeof Star> = {
  basket: ShoppingBasket,
  apple: Apple,
  cup: CupSoda,
  wine: Wine,
  spray: SprayCan,
  pen: PenLine,
  pill: Pill,
  package: Package,
  clock: Clock,
  heart: Heart,
  star: Star,
};

const NAV = [
  ["Home", "#top"],
  ["About Us", "#about"],
  ["What We Sell", "#products"],
  ["Services", "#services"],
  ["Location", "#location"],
  ["Careers", "#careers"],
  ["Contact Us", "#contact"],
] as const;

const SHORT: Record<string, string> = {
  Monday: "Mon",
  Tuesday: "Tue",
  Wednesday: "Wed",
  Thursday: "Thu",
  Friday: "Fri",
  Saturday: "Sat",
  Sunday: "Sun",
};

/** "Mon–Sat 7am – 11pm · Sun 8am – 11pm" */
export function summariseHours(hours: BizDay[]) {
  const label = (d: BizDay) =>
    d.closed || !d.periods.length
      ? "Closed"
      : d.periods.map((p) => `${fmtTime(p.open, "en")} – ${fmtTime(p.close, "en")}`).join(", ");
  const groups: { from: string; to: string; text: string }[] = [];
  for (const d of hours) {
    const t = label(d);
    const last = groups.at(-1);
    if (last && last.text === t) last.to = d.day;
    else groups.push({ from: d.day, to: d.day, text: t });
  }
  return groups.map((g) => `${SHORT[g.from]}${g.from !== g.to ? `–${SHORT[g.to]}` : ""} ${g.text}`);
}

function SectionTitle({ eyebrow, title, light = false }: { eyebrow: string; title: string; light?: boolean }) {
  return (
    <div>
      <p className="text-xs font-extrabold uppercase tracking-[0.2em]" style={{ color: light ? YELLOW : RED }}>
        {eyebrow}
      </p>
      <h2
        className={`mt-2 text-3xl font-extrabold tracking-tight md:text-[2.6rem] md:leading-tight ${light ? "text-white" : ""}`}
      >
        {title}
      </h2>
      <span className="mt-4 block h-1.5 w-16 rounded-full" style={{ background: YELLOW }} />
    </div>
  );
}

function Facebook({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.3-1.5 1.6-1.5h1.6V3.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.4H7.6V13h2.7v8h3.2z" />
    </svg>
  );
}
function Instagram({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export default function WesternSite() {
  const [s, setS] = useState<BizSettings>(BUSINESSES.western.defaults);
  const b = useMemo(() => applyContent("western", s.content), [s.content]);
  const [menu, setMenu] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [, tick] = useState(0);
  const [fsa, setFsa] = useState<{
    show: boolean;
    rating?: string | null;
    url?: string;
    badge?: string | null;
    date?: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/biz-settings?b=western")
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { data?: BizSettings } | null) => r?.data && setS(r.data))
      .catch(() => undefined);
    fetch("/api/hygiene-rating")
      .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
      .then(setFsa)
      .catch(() => undefined);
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
  }, []);

  useEffect(() => {
    document.body.style.overflow = menu ? "hidden" : "";
  }, [menu]);

  const st = bizOpenStatus(s.hours, b.timeZone, new Date(), s.seasonalHours);
  const holidays = upcomingHolidays(s.seasonalHours, b.timeZone);
  const services = s.services.filter((x) => x.enabled);
  const rating = fsa?.show && fsa.rating ? fsa : null;
  const statusText = st.open
    ? `Open now · until ${fmtTime(st.until!, "en")}`
    : st.next
      ? `Closed · opens ${st.next.day} at ${fmtTime(st.next.time, "en")}`
      : "Closed now";
  const tel = telHref(s.phone, "GB");
  const wa = `${waHref(s.whatsapp || s.phone, "GB")}?text=${encodeURIComponent("Hi Western Local, ")}`;
  const dirUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.mapQuery)}`;
  const address = [...b.address.lines, b.address.postcode].filter(Boolean).join(", ");
  const hoursLines = summariseHours(s.hours);
  const todayName = new Intl.DateTimeFormat("en-GB", { timeZone: b.timeZone, weekday: "long" }).format(new Date());
  const allDays = s.hours.every((d) => !d.closed);
  const opens = s.hours.flatMap((d) => (d.closed ? [] : d.periods.map((p) => p.open))).sort();
  const closes = s.hours.flatMap((d) => (d.closed ? [] : d.periods.map((p) => p.close))).sort();
  const openDays = s.hours.filter((d) => !d.closed && d.periods.length).length;
  const btn =
    "inline-flex items-center justify-center gap-2.5 rounded-xl px-7 py-4 text-[17px] font-bold transition focus:outline-none focus-visible:ring-4 focus-visible:ring-[#FFC72C]/60";
  const fb = b.socials.find((x) => x.label === "Facebook")?.url;
  const ig = b.socials.find((x) => x.label === "Instagram")?.url;

  const card = (icon: ReactNode, title: string, text: ReactNode) => (
    <div className="rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_10px_30px_-18px_rgba(17,20,24,0.35)] transition hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-20px_rgba(17,20,24,0.45)]">
      <span className="grid h-12 w-12 place-items-center rounded-xl text-white" style={{ background: RED }}>
        {icon}
      </span>
      <h3 className="mt-4 text-lg font-extrabold tracking-tight">{title}</h3>
      <div className="mt-1.5 text-[15px] leading-relaxed text-black/65">{text}</div>
    </div>
  );

  return (
    <div
      className="min-h-screen bg-white text-[#16181D] antialiased"
      style={{ fontFamily: '"Plus Jakarta Sans", system-ui, sans-serif' }}
    >
      {/* Top bar */}
      <div style={{ background: RED }} className="text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-2.5 text-sm md:px-8">
          <div className="flex min-w-0 items-center gap-6">
            <a
              href={dirUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-2 hover:underline md:flex"
            >
              <MapPin className="h-4 w-4" style={{ color: YELLOW }} /> {address}
            </a>
            <a href={tel} className="flex items-center gap-2 font-medium hover:underline">
              <Phone className="h-4 w-4" style={{ color: YELLOW }} /> Phone: {s.phone}
            </a>
          </div>
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold text-[#16181D]"
            style={{ background: YELLOW }}
          >
            <Clock className="h-3.5 w-3.5" /> {allDays ? "Open 7 Days" : st.open ? "Open now" : "See hours"}
          </span>
        </div>
      </div>

      {holidays[0] && (
        <div className="px-4 py-2 text-center text-sm font-semibold text-white" style={{ background: DARK }}>
          {holidays[0].name}:{" "}
          {holidays[0].closed
            ? "closed"
            : `open ${fmtTime(holidays[0].open!, "en")} – ${fmtTime(holidays[0].close!, "en")}`}
          {" · "}
          <a href="#hours" className="underline" style={{ color: YELLOW }}>
            See holiday hours
          </a>
        </div>
      )}
      {s.notice && (
        <div
          className="px-4 py-2.5 text-center text-sm font-bold text-[#16181D]"
          style={{ background: YELLOW }}
          role="status"
        >
          {s.notice}
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-black/[0.06] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-6 px-5 md:px-8">
          <a href="#top" className="flex items-center gap-4">
            <span className="relative pb-2">
              <span
                className="text-[26px] font-extrabold leading-none tracking-tight md:text-[30px]"
                style={{ color: RED }}
              >
                Western Local
              </span>
              <span className="absolute inset-x-0 bottom-0 h-1 rounded-full" style={{ background: YELLOW }} />
            </span>
            <span className="hidden border-l border-black/15 pl-4 text-sm text-black/55 sm:block">
              Western Road, Leicester
            </span>
          </a>
          <nav className="hidden items-center gap-7 xl:flex" aria-label="Main">
            {NAV.map(([label, href]) => (
              <a
                key={href}
                href={href}
                className="text-[15px] font-semibold text-[#16181D]/85 transition hover:text-[#C10230]"
              >
                {label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setMenu(true)}
            className="grid h-11 w-11 place-items-center rounded-xl border border-black/10 xl:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
      </header>

      {menu && (
        <div className="fixed inset-0 z-50 xl:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Close menu"
            onClick={() => setMenu(false)}
          />
          <div className="absolute inset-y-0 right-0 flex w-[82%] max-w-sm flex-col bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xl font-extrabold" style={{ color: RED }}>
                Western Local
              </span>
              <button
                type="button"
                onClick={() => setMenu(false)}
                className="grid h-10 w-10 place-items-center rounded-full bg-gray-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-6 flex flex-col" aria-label="Main">
              {NAV.map(([label, href]) => (
                <a
                  key={href}
                  href={href}
                  onClick={() => setMenu(false)}
                  className="border-b border-black/5 py-3.5 text-lg font-bold"
                >
                  {label}
                </a>
              ))}
            </nav>
            <a href={tel} className={`${btn} mt-auto text-white`} style={{ background: RED }}>
              <Phone className="h-5 w-5" /> Call {s.phone}
            </a>
          </div>
        </div>
      )}

      <main id="top">
        {/* Hero */}
        <section className="relative isolate overflow-hidden text-white" style={{ background: DARK }}>
          {s.content?.heroImage && (
            <>
              <img
                src={`/api/biz-media?b=western&v=${s.content.heroImage}`}
                alt=""
                aria-hidden="true"
                fetchPriority="high"
                className="absolute inset-0 -z-10 h-full w-full object-cover"
              />
              <div
                aria-hidden
                className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(22,24,29,0.92)_0%,rgba(22,24,29,0.75)_45%,rgba(22,24,29,0.35)_100%)]"
              />
            </>
          )}
          <div
            aria-hidden
            className="absolute inset-0"
            style={{
              background: `radial-gradient(60% 80% at 85% 30%, ${RED}55 0%, transparent 60%), radial-gradient(40% 60% at 10% 100%, ${YELLOW}22 0%, transparent 70%)`,
            }}
          />
          <div
            aria-hidden
            className="absolute inset-0 opacity-[0.06] [background-image:radial-gradient(circle_at_1px_1px,#fff_1px,transparent_0)] [background-size:24px_24px]"
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:px-8 lg:grid-cols-[1.25fr_1fr] lg:py-28">
            <div>
              <span
                className="inline-block rounded-full px-4 py-1.5 text-sm font-extrabold uppercase tracking-wide text-[#16181D]"
                style={{ background: YELLOW }}
              >
                12 Western Road, Leicester
              </span>
              <h1 className="mt-6 text-[2.75rem] font-extrabold leading-[1.02] tracking-[-0.035em] md:text-7xl">
                Your Local Shop
                <br />
                on Western Road
              </h1>
              {b.slogan?.en && (
                <p className="slogan-script mt-6 block text-[1.6rem] md:text-[2rem] lg:whitespace-nowrap" style={{ color: YELLOW }}>
                  {b.slogan.en}
                </p>
              )}
              <p className="mt-4 max-w-xl text-lg leading-relaxed text-white/85 md:text-xl">
                {b.tagline.en}
              </p>
              <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold ring-1 ring-white/15">
                <span className={`h-2.5 w-2.5 rounded-full ${st.open ? "bg-emerald-400" : "bg-red-400"}`} />{" "}
                {statusText}
              </p>
              <div className="mt-8 flex flex-wrap gap-4">
                <a
                  href={dirUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${btn} text-[#16181D] hover:brightness-95`}
                  style={{ background: YELLOW }}
                >
                  <MapPin className="h-5 w-5" /> Visit Our Store
                </a>
                <a href={tel} className={`${btn} bg-white/5 text-white ring-1 ring-white/30 hover:bg-white/10`}>
                  <Phone className="h-5 w-5" /> Call Us
                </a>
              </div>
            </div>
            <ShopArt className="hidden w-full max-w-lg justify-self-end drop-shadow-[0_30px_50px_rgba(0,0,0,0.5)] lg:block" />
          </div>
        </section>

        {/* Highlights strip */}
        <section className="border-b border-black/[0.06] bg-[#FFF8E6]">
          <ul className="mx-auto grid max-w-7xl gap-6 px-5 py-8 sm:grid-cols-2 md:px-8 lg:grid-cols-4">
            {b.features.map((f) => {
              const Icon = ICONS[f.icon] ?? Star;
              return (
                <li key={f.title.en} className="flex gap-3.5">
                  <span
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#16181D]"
                    style={{ background: YELLOW }}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-extrabold">{f.title.en}</span>
                    <span className="block text-sm text-black/65">{f.text.en}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        <DealsSection biz="western" heading="This week's deals" />

        {/* About */}
        <section id="about" className="scroll-mt-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-20 md:px-8 lg:grid-cols-2">
            <div>
              <SectionTitle eyebrow="About us" title="Everything you need, just around the corner" />
              <p className="mt-6 text-lg leading-relaxed text-black/70">{b.about.en}</p>
              <p className="mt-4 text-lg leading-relaxed text-black/70">
                Can't find something? Just ask at the counter — our friendly local team is always happy to help.
              </p>
              {rating?.url && rating.badge && (
                <a
                  href={rating.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-6 inline-block"
                  title="View our food hygiene rating on the Food Standards Agency website"
                >
                  <img
                    src={rating.badge}
                    alt={`Food hygiene rating: ${rating.rating}${rating.rating === "5" ? " (Very good)" : ""}`}
                    width={240}
                    height={134}
                    loading="lazy"
                    className="block h-auto"
                  />
                </a>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                [String(openDays), "days a week"],
                [opens[0] ? fmtTime(opens[0], "en") : "–", "early opening"],
                [closes.at(-1) ? fmtTime(closes.at(-1)!, "en") : "–", "late closing"],
                [rating?.rating ?? String(services.length), rating ? "food hygiene rating" : "in-store services"],
              ].map(([big, small], k) => (
                <div key={small} className="rounded-2xl p-6 text-white" style={{ background: k === 3 ? DARK : RED }}>
                  <span
                    className="block text-4xl font-extrabold tracking-tight"
                    style={{ color: k === 3 ? YELLOW : "#fff" }}
                  >
                    {big}
                  </span>
                  <span className="mt-1 block text-sm font-semibold text-white/80">{small}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Products */}
        <section id="products" className="scroll-mt-24 bg-[#F6F6F4]">
          <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
            <SectionTitle eyebrow="Our products" title="What we sell" />
            <p className="mt-5 max-w-2xl text-lg text-black/65">Call or WhatsApp us to check prices and stock.</p>
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {s.products.map((p, i) => {
                const Icon = ICONS[p.icon ?? "star"] ?? Star;
                return <div key={i}>{card(<Icon className="h-6 w-6" />, p.name, p.note)}</div>;
              })}
            </div>
          </div>
        </section>

        {/* Services */}
        <section id="services" className="scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
            <SectionTitle eyebrow="Services" title="More than just a shop" />
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {services.map((sv) => {
                const Icon = SERVICE_ICONS[sv.icon ?? ""] ?? Package;
                return <div key={sv.id}>{card(<Icon className="h-6 w-6" />, sv.name, sv.description)}</div>;
              })}
            </div>
          </div>
        </section>

        {/* Hours + location */}
        <section id="hours" className="scroll-mt-24 bg-[#F6F6F4]">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-20 md:px-8 lg:grid-cols-2">
            <div>
              <SectionTitle eyebrow="Opening hours" title="Open early till late" />
              <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(17,20,24,0.35)]">
                <div
                  className="flex items-center justify-between px-6 py-4 text-white"
                  style={{ background: st.open ? RED : DARK }}
                >
                  <span className="flex items-center gap-2 font-extrabold">
                    <span className={`h-2.5 w-2.5 rounded-full ${st.open ? "bg-emerald-300" : "bg-red-400"}`} />{" "}
                    {statusText}
                  </span>
                  <Clock className="h-5 w-5" style={{ color: YELLOW }} />
                </div>
                <table className="w-full text-[15px]">
                  <tbody>
                    {s.hours.map((d) => (
                      <tr
                        key={d.day}
                        className="border-b border-black/5 last:border-0"
                        style={d.day === todayName ? { background: "#FFF8E6" } : undefined}
                      >
                        <th scope="row" className="px-6 py-3 text-left font-semibold">
                          {d.day}
                          {d.day === todayName && (
                            <span
                              className="ml-2 rounded-full px-2 py-0.5 text-[11px] font-extrabold"
                              style={{ background: YELLOW }}
                            >
                              Today
                            </span>
                          )}
                        </th>
                        <td className="px-6 py-3 text-right font-medium text-black/75">
                          {d.closed || !d.periods.length
                            ? "Closed"
                            : d.periods.map((p) => `${fmtTime(p.open, "en")} – ${fmtTime(p.close, "en")}`).join(", ")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {holidays.length > 0 && (
                  <div className="border-t-4 px-6 py-4" style={{ borderColor: YELLOW }}>
                    <p className="text-sm font-extrabold uppercase tracking-wider" style={{ color: RED }}>
                      Holiday hours
                    </p>
                    <ul className="mt-2 space-y-1.5 text-[15px]">
                      {holidays.map((h) => (
                        <li key={h.name + (h.date ?? h.from)} className="flex justify-between gap-4">
                          <span className="font-semibold">
                            {h.name}{" "}
                            <span className="font-normal text-black/55">
                              ·{" "}
                              {[h.date ?? h.from, h.date ? null : h.to]
                                .filter(Boolean)
                                .map((d) =>
                                  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", {
                                    weekday: "short",
                                    day: "numeric",
                                    month: "short",
                                  }),
                                )
                                .join(" – ")}
                            </span>
                          </span>
                          <span className="shrink-0 font-medium text-black/75">
                            {h.closed ? "Closed" : `${fmtTime(h.open!, "en")} – ${fmtTime(h.close!, "en")}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
            <div id="location" className="scroll-mt-24">
              <SectionTitle eyebrow="Location" title="Find us on Western Road" />
              <div className="mt-8 overflow-hidden rounded-2xl bg-white shadow-[0_10px_30px_-18px_rgba(17,20,24,0.35)]">
                {showMap ? (
                  <iframe
                    title="Map – Western Local, 12 Western Road, Leicester"
                    src={`https://www.google.com/maps?q=${encodeURIComponent(b.mapQuery)}&output=embed`}
                    className="h-[340px] w-full border-0"
                    referrerPolicy="no-referrer-when-downgrade"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex h-[340px] flex-col items-center justify-center gap-4 p-6 text-center [background-image:radial-gradient(circle_at_1px_1px,rgba(17,20,24,0.12)_1px,transparent_0)] [background-size:18px_18px]">
                    <span
                      className="grid h-14 w-14 place-items-center rounded-full text-white shadow-lg"
                      style={{ background: RED }}
                    >
                      <MapPin className="h-7 w-7" />
                    </span>
                    <p className="text-lg font-extrabold">{address}</p>
                    <div className="flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowMap(true)}
                        className={`${btn} px-5 py-3 text-[15px] text-white`}
                        style={{ background: RED }}
                      >
                        Show map
                      </button>
                      <a
                        href={dirUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${btn} px-5 py-3 text-[15px] ring-2 ring-[#C10230]`}
                        style={{ color: RED }}
                      >
                        <Navigation className="h-4 w-4" /> Directions
                      </a>
                    </div>
                    <p className="max-w-xs text-xs text-black/55">
                      The map is provided by Google, which may set cookies when it loads.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Careers */}
        <section id="careers" className="scroll-mt-24 bg-[#F6F6F4]">
          <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
            <SectionTitle eyebrow="Careers" title="Join our friendly team" />
            <p className="mt-5 max-w-2xl text-lg text-black/65">
              We're a local shop and we like to hire local people. Flexible full-time and part-time hours.
            </p>
            <WesternCareers email={s.email || "rdstore.western@gmail.com"} />
          </div>
        </section>

        {/* Contact */}
        <section id="contact" className="scroll-mt-24">
          <div className="mx-auto max-w-7xl px-5 py-20 md:px-8">
            <SectionTitle eyebrow="Contact us" title="Questions? Get in touch" />
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              <a href={tel} className="block">
                {card(
                  <Phone className="h-6 w-6" />,
                  "Call us",
                  <span className="font-bold text-[#16181D]">{s.phone}</span>,
                )}
              </a>
              {s.whatsapp && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="block">
                  {card(
                    <MessageCircle className="h-6 w-6" />,
                    "WhatsApp",
                    <span className="font-bold text-[#16181D]">{s.whatsapp}</span>,
                  )}
                </a>
              )}
              {s.email && (
                <a href={`mailto:${s.email}`} className="block">
                  {card(
                    <Mail className="h-6 w-6" />,
                    "Email",
                    <span className="break-all font-bold text-[#16181D]">{s.email}</span>,
                  )}
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Tagline band */}
        <section style={{ background: RED }} className="text-white">
          <div className="mx-auto max-w-7xl px-5 py-16 text-center md:px-8 md:py-20">
            <p className="text-3xl font-extrabold tracking-[-0.03em] md:text-5xl">
              Fresh Food. Friendly Service. Always Local.
            </p>
            <span className="mx-auto mt-6 block h-1.5 w-24 rounded-full" style={{ background: YELLOW }} />
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer style={{ background: DARK }} className="pb-24 text-white/75 sm:pb-0">
        <div className="mx-auto max-w-7xl px-5 pt-14 md:px-8">
          <div
            className="flex items-center gap-5 rounded-2xl border p-5 md:p-6"
            style={{ borderColor: `${YELLOW}55`, background: "#1A1E24" }}
          >
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-[#16181D]"
              style={{ background: YELLOW }}
            >
              <ShieldCheck className="h-7 w-7" />
            </span>
            <div>
              <p className="text-sm font-extrabold uppercase tracking-wider" style={{ color: YELLOW }}>
                Responsible retailing
              </p>
              <p className="mt-0.5 text-lg text-white">
                We operate Challenge 25. No alcohol or tobacco sales to under 18s.
              </p>
            </div>
          </div>

          <div className="grid gap-12 py-14 md:grid-cols-3">
            <div>
              <p className="relative inline-block pb-2 text-3xl font-extrabold tracking-tight text-white">
                Western Local
                <span className="absolute bottom-0 left-0 h-1.5 w-16 rounded-full" style={{ background: YELLOW }} />
              </p>
              <p className="mt-5 leading-relaxed">
                Western Local (RD Store) on Western Road — groceries, drinks and everyday essentials for our Leicester
                neighbourhood.
              </p>
              <div className="mt-6 flex gap-3">
                {fb && (
                  <a
                    href={fb}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Facebook"
                    className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-white transition hover:border-[#FFC72C] hover:text-[#FFC72C]"
                  >
                    <Facebook className="h-5 w-5" />
                  </a>
                )}
                {ig && (
                  <a
                    href={ig}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Instagram"
                    className="grid h-12 w-12 place-items-center rounded-full border border-white/20 text-white transition hover:border-[#FFC72C] hover:text-[#FFC72C]"
                  >
                    <Instagram className="h-5 w-5" />
                  </a>
                )}
              </div>
            </div>
            <div>
              <p className="text-xl font-extrabold text-white">Quick Links</p>
              <ul className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3">
                {NAV.map(([label, href]) => (
                  <li key={href}>
                    <a href={href} className="transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
                <li>
                  <a href="#privacy" className="transition hover:text-white">
                    Privacy
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xl font-extrabold text-white">Visit &amp; Contact</p>
              <ul className="mt-5 space-y-4">
                <li className="flex gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0" style={{ color: YELLOW }} />
                  <a href={dirUrl} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                    Western Local, {address}
                  </a>
                </li>
                <li className="flex gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0" style={{ color: YELLOW }} />
                  <a href={tel} className="hover:text-white">
                    Phone: {s.phone}
                  </a>
                </li>
                <li className="flex gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0" style={{ color: YELLOW }} />
                  <span>
                    {hoursLines.map((l) => (
                      <span key={l} className="block">
                        {l}
                      </span>
                    ))}
                  </span>
                </li>
                {rating?.url && (
                  <li>
                    <a
                      href={rating.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block rounded-[8px] bg-white p-[2px]"
                      title={`Food hygiene rating ${rating.rating} — view on the Food Standards Agency website`}
                    >
                      {rating.badge ? (
                        <img
                          src={rating.badge}
                          alt={`Food hygiene rating: ${rating.rating}${rating.rating === "5" ? " (Very good)" : ""}`}
                          width={150}
                          height={84}
                          loading="lazy"
                          className="block h-auto"
                        />
                      ) : (
                        <span className="block px-3 py-2 text-sm font-bold text-[#16181D]">
                          Food hygiene rating: {rating.rating}
                        </span>
                      )}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div id="privacy" className="scroll-mt-24 space-y-2 border-t border-white/10 py-6 text-sm text-white/55">
            <p>
              <strong className="text-white/80">Privacy.</strong> This website doesn't use cookies and only counts
              visits without identifying anyone. If you contact us by phone, WhatsApp or email, we only use your details
              to reply to you.
            </p>
            <p>
              <strong className="text-white/80">Job applicants.</strong> If you apply or register your interest, Western
              Local (RD Store) uses your details and any CV only to consider you for work with us. They are stored
              securely and only our managers can see them. Registered interest is deleted after about{" "}
              {Math.round(RETENTION_DAYS / 30)} months, and applications about {Math.round(RETENTION_DAYS / 30)} months
              after a decision. To see, correct or delete your details, email{" "}
              <a className="underline" href={`mailto:${s.email || "rdstore.western@gmail.com"}`}>
                {s.email || "rdstore.western@gmail.com"}
              </a>
              . The form is protected by Cloudflare Turnstile to stop spam.
            </p>
          </div>
          <div className="flex flex-col justify-between gap-2 border-t border-white/10 py-6 text-sm text-white/55 sm:flex-row">
            <span>© {new Date().getFullYear()} Western Local (RD Store)</span>
            <a href="#privacy" className="hover:text-white">
              Privacy &amp; Cookies
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile call bar */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t border-white/10 pb-[env(safe-area-inset-bottom)] sm:hidden"
        style={{ background: DARK }}
      >
        <a href={tel} className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold text-white">
          <Phone className="h-5 w-5" style={{ color: YELLOW }} /> Call
        </a>
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold text-white"
        >
          <MessageCircle className="h-5 w-5" style={{ color: YELLOW }} /> WhatsApp
        </a>
        <a
          href={dirUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-bold text-white"
        >
          <Navigation className="h-5 w-5" style={{ color: YELLOW }} /> Directions
        </a>
      </div>
    </div>
  );
}
