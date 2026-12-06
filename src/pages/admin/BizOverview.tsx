import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Clock,
  ExternalLink,
  Eye,
  Inbox,
  Megaphone,
  MessageSquareReply,
  Star,
  UserPlus,
} from "lucide-react";
import type { Counts } from "./api";
import { BUSINESSES, bizOpenStatus, type BizId, type BizSettings } from "@/config/businesses";
import { call } from "./api";
import { useVisitStats } from "./Visitors";
import type { Section } from "./Overview";

/** Admin home for Western Local / NRP Agro — same layout as the Londis overview. */
export default function BizOverview({ biz, email, go }: { biz: BizId; email: string; go: (s: Section) => void }) {
  const b = BUSINESSES[biz];
  const [s, setS] = useState<BizSettings | null>(null);
  const [reviews, setReviews] = useState<{ rating: number | null; count: number; open: number } | null>(null);
  const { data: visits } = useVisitStats(30, `?b=${biz}`);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [hiring, setHiring] = useState<string[] | null>(null);

  useEffect(() => {
    setS(null);
    setReviews(null);
    call<{ data: BizSettings }>(`/biz?b=${biz}`)
      .then((r) => setS(r.data))
      .catch(() => setS(b.defaults));
    call<{ rating: number | null; count: number; reviews: { reply: unknown }[] }>(`/google/reviews?b=${biz}`)
      .then((r) => setReviews({ rating: r.rating, count: r.count, open: r.reviews.filter((x) => !x.reply).length }))
      .catch(() => undefined);
    setCounts(null);
    setHiring(null);
    if (b.careers) {
      call<{ counts: Counts }>(`/candidates?b=${biz}`)
        .then((r) => setCounts(r.counts))
        .catch(() => undefined);
      call<{ vacancies: { title: string; status: string }[] }>(`/vacancies?b=${biz}`)
        .then((r) => setHiring(r.vacancies.filter((v) => v.status === "hiring").map((v) => v.title)))
        .catch(() => setHiring([]));
    }
  }, [biz, b.defaults, b.careers]);

  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: b.timeZone }).format(new Date()),
  );
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const st = s ? bizOpenStatus(s.hours, b.timeZone, new Date(), s.seasonalHours) : null;
  const statusText = !st
    ? "…"
    : st.open
      ? `Open until ${st.until}`
      : st.next
        ? `Closed · opens ${st.next.day} at ${st.next.time}`
        : "Closed";
  const local = new Intl.DateTimeFormat("en-GB", { timeZone: b.timeZone, hour: "2-digit", minute: "2-digit" }).format(
    new Date(),
  );

  const tile = (label: string, value: number | string | undefined, icon: ReactNode, onClick: () => void) => (
    <button
      type="button"
      onClick={onClick}
      className="card flex items-center gap-4 p-5 text-left transition hover:shadow-lg"
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-light text-brand">{icon}</span>
      <span>
        <span className="block text-3xl font-bold leading-none">{value ?? "–"}</span>
        <span className="mt-1 block text-sm text-ink/70">{label}</span>
      </span>
    </button>
  );

  return (
    <div className="space-y-8 pb-16">
      <div>
        <h1 className="text-3xl">{hello}</h1>
        <p className="mt-1 text-sm text-ink/70">
          {b.name} · signed in as {email}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card overflow-hidden">
          <div className={`px-6 py-5 text-white ${st?.open ? "bg-brand" : "bg-forest"}`}>
            <p className="text-xs font-semibold uppercase tracking-widest opacity-80">
              Shop right now{b.timeZone !== "Europe/London" && ` · ${local} local time`}
            </p>
            <p className="mt-1 flex items-center gap-2 text-2xl font-bold">
              <span className={`h-3 w-3 rounded-full ${st?.open ? "bg-brand-bright" : "bg-sun"}`} />
              {statusText}
            </p>
          </div>
          <div className="space-y-2 px-6 py-4 text-sm">
            <p className="flex items-start gap-2 text-ink/75">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              {s?.notice ? (
                <span>Notice on the website: “{s.notice}”</span>
              ) : (
                <span>No notice banner on the website.</span>
              )}
            </p>
            <button
              type="button"
              onClick={() => go("hours")}
              className="inline-flex items-center gap-1 font-semibold text-brand"
            >
              Edit hours, notice & products <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="card p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-ink/60">On Google</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-bold">
            <Star className="h-6 w-6 fill-[#F5B301] text-[#F5B301]" />
            {reviews ? `${reviews.rating?.toFixed(1) ?? "–"} from ${reviews.count} reviews` : "…"}
          </p>
          <p className="mt-2 text-sm text-ink/70">
            {reviews
              ? reviews.open
                ? `${reviews.open} of the latest reviews still need a reply.`
                : "All recent reviews have a reply."
              : "Loading reviews…"}
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-brand">
            <button type="button" onClick={() => go("reviews")} className="inline-flex items-center gap-1">
              <MessageSquareReply className="h-4 w-4" /> Reply to reviews
            </button>
            <button type="button" onClick={() => go("reviews")} className="inline-flex items-center gap-1">
              <Megaphone className="h-4 w-4" /> Write a Google post
            </button>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tile("Website visitors today", visits?.today.visitors, <Eye className="h-5 w-5" />, () => go("visitors"))}
        {tile("Visitors, last 7 days", visits?.week.visitors, <BarChart3 className="h-5 w-5" />, () => go("visitors"))}
        {tile("Visitors, last 30 days", visits?.period.visitors, <BarChart3 className="h-5 w-5" />, () =>
          go("visitors"),
        )}
        {tile("Page views, last 30 days", visits?.period.views, <Eye className="h-5 w-5" />, () => go("visitors"))}
      </div>

      {b.careers && (
        <>
          <section className="card p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-ink/60">Careers</p>
            <p className="mt-1 text-2xl font-bold">
              {hiring === null
                ? "…"
                : hiring.length
                  ? `${hiring.length} role${hiring.length > 1 ? "s" : ""} now hiring`
                  : "No current vacancies"}
            </p>
            <p className="mt-2 text-sm text-ink/70">
              {hiring?.length ? hiring.join(", ") : "Visitors can still register their interest on the website."}
            </p>
            <button
              type="button"
              onClick={() => go("roles")}
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"
            >
              Manage job roles <ArrowRight className="h-4 w-4" />
            </button>
          </section>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {tile("New to review", counts?.new, <Inbox className="h-5 w-5" />, () => go("candidates"))}
            {tile("Applications", counts?.applications, <Briefcase className="h-5 w-5" />, () => go("candidates"))}
            {tile("Registered interest", counts?.interest, <UserPlus className="h-5 w-5" />, () => go("candidates"))}
            {tile(
              "Shortlisted / interviews",
              counts ? `${counts.shortlisted} / ${counts.interviews}` : undefined,
              <Star className="h-5 w-5" />,
              () => go("candidates"),
            )}
          </div>
        </>
      )}

      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-xl">Your website</h2>
          <p className="mt-1 text-sm text-ink/70">{b.publicUrl.replace("https://", "")}</p>
        </div>
        <a href={b.publicUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost px-5 py-2.5">
          <ExternalLink className="h-4 w-4" /> Open website
        </a>
      </section>
    </div>
  );
}
