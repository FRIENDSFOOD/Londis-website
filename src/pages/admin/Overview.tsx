import { useEffect, useState } from "react";
import { ArrowRight, BarChart3, Eye, Briefcase, CalendarClock, Clock, Inbox, Star, UserPlus } from "lucide-react";
import { useSettings } from "@/lib/settings";
import { openStatus, upcomingSeasonal } from "@/lib/hours";
import type { Vacancy } from "@/lib/careersOptions";
import { call, fmtDate, type Counts } from "./api";
import type { ListItem } from "./Candidates";
import { useVisitStats } from "./Visitors";

export type Section =
  | "overview"
  | "google"
  | "visitors"
  | "reviews"
  | "hours"
  | "content"
  | "deals"
  | "marketing"
  | "users"
  | "candidates"
  | "roles"
  | "security";

/** Admin home: store status, recruitment at a glance and shortcuts. */
export default function Overview({ email, go }: { email: string; go: (s: Section, id?: number) => void }) {
  const { settings } = useSettings();
  const status = openStatus(settings.hours, settings.seasonalHours);
  const nextSpecial = upcomingSeasonal(settings.seasonalHours)[0];
  const [counts, setCounts] = useState<Counts | null>(null);
  const [recent, setRecent] = useState<ListItem[]>([]);
  const [roles, setRoles] = useState<Vacancy[] | null>(null);
  const visits = useVisitStats(30).data;

  useEffect(() => {
    call<{ items: ListItem[]; counts: Counts }>("/candidates")
      .then((d) => {
        setCounts(d.counts);
        setRecent(d.items.slice(0, 5));
      })
      .catch(() => setCounts(null));
    call<{ vacancies: Vacancy[] }>("/vacancies")
      .then((d) => setRoles(d.vacancies))
      .catch(() => setRoles([]));
  }, []);

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const hiring = roles?.filter((r) => r.status === "hiring") ?? [];

  const tile = (label: string, value: number | string | undefined, icon: React.ReactNode, onClick: () => void) => (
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
        <p className="mt-1 text-sm text-ink/70">Signed in as {email}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card overflow-hidden">
          <div className={`px-6 py-5 ${status.open ? "bg-brand text-white" : "bg-forest text-white"}`}>
            <p className="text-xs font-semibold uppercase tracking-widest opacity-80">Store right now</p>
            <p className="mt-1 flex items-center gap-2 text-2xl font-bold">
              <span className={`h-3 w-3 rounded-full ${status.open ? "bg-brand-bright" : "bg-sun"}`} />
              {status.text}
            </p>
          </div>
          <div className="space-y-2 px-6 py-4 text-sm">
            <p className="flex items-start gap-2 text-ink/75">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <span>
                {nextSpecial ? (
                  <>
                    Next special hours: <strong>{nextSpecial.name}</strong> ({nextSpecial.label})
                  </>
                ) : (
                  "No special hours coming up."
                )}
              </span>
            </p>
            <button
              type="button"
              onClick={() => go("hours")}
              className="inline-flex items-center gap-1 font-semibold text-brand"
            >
              Edit opening hours & services <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        <section className="card p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-ink/60">Careers page</p>
          <p className="mt-1 text-2xl font-bold">
            {roles === null
              ? "…"
              : hiring.length
                ? `${hiring.length} role${hiring.length > 1 ? "s" : ""} now hiring`
                : "No current vacancies"}
          </p>
          <p className="mt-2 text-sm text-ink/70">
            {hiring.length ? hiring.map((r) => r.title).join(", ") : "Visitors can still register their interest."}
          </p>
          <button
            type="button"
            onClick={() => go("roles")}
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand"
          >
            Manage job roles <ArrowRight className="h-4 w-4" />
          </button>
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

      <section className="card p-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-xl">Latest candidates</h2>
          <button type="button" onClick={() => go("candidates")} className="text-sm font-semibold text-brand">
            View all
          </button>
        </div>
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink/60">No applications yet.</p>
        ) : (
          <ul className="divide-y">
            {recent.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => go("candidates", c.id)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-gray-50"
                >
                  <span>
                    <span className="block font-semibold">{c.name}</span>
                    <span className="text-xs text-ink/60">
                      {c.kind === "interest" ? "Register interest · " : ""}
                      {c.position} · {fmtDate(c.created_at)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2 text-xs capitalize text-ink/60">
                    {c.interview_at && <CalendarClock className="h-4 w-4 text-brand" />}
                    {c.status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
