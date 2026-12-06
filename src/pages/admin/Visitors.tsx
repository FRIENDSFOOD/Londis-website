import { useEffect, useState } from "react";
import { Eye, Smartphone, Users } from "lucide-react";
import { call, fmtDate } from "./api";
import GoogleInsights from "./GoogleInsights";

/** Admin: how many people visit the website (cookieless daily counts). */

type Day = { day: string; visitors: number; views: number; mobile: number };
export type VisitStats = {
  today: { visitors: number; views: number };
  week: { visitors: number; views: number };
  period: { days: number; visitors: number; views: number; mobile: number };
  series: Day[];
  pages: { path: string; views: number }[];
  sources: { source: string; visitors: number }[];
  countingSince: string | null;
};

const PAGE_NAMES: Record<string, string> = {
  "/": "Home page",
  "/careers": "Careers",
  "/contact": "Contact",
  "/privacy": "Privacy & cookies",
  other: "Other / old links",
  "review-link": "Review link (QR card)",
};

export function useVisitStats(days = 30, q = "") {
  const [data, setData] = useState<VisitStats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    setError("");
    call<VisitStats>(`/visits?days=${days}${q.replace("?", "&")}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [days, q]);
  return { data, error };
}

function Bars({ rows, total, label }: { rows: { name: string; value: number }[]; total: number; label: string }) {
  if (!rows.length) return <p className="text-sm text-ink/60">No visits yet.</p>;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate font-medium">{r.name}</span>
            <span className="shrink-0 text-ink/70">
              {r.value} {label}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-gray-100">
            <div
              className="h-2 rounded-full bg-brand"
              style={{ width: `${total ? Math.max(3, (r.value / total) * 100) : 0}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Visitors({ q = "" }: { q?: string }) {
  const [days, setDays] = useState(30);
  const { data, error } = useVisitStats(days, q);

  if (error) return <p className="card p-6 text-sm text-red-700">Couldn't load visitor numbers: {error}</p>;
  if (!data) return <p className="p-6 text-sm text-ink/60">Loading visitor numbers…</p>;

  const max = Math.max(1, ...data.series.map((d) => d.visitors));
  const mobilePct = data.period.visitors ? Math.round((data.period.mobile / data.period.visitors) * 100) : 0;
  const pageTotal = data.pages.reduce((a, p) => a + p.views, 0);
  const srcTotal = data.sources.reduce((a, s) => a + s.visitors, 0);

  const tile = (label: string, value: number, sub: string, icon: React.ReactNode) => (
    <div className="card flex items-center gap-4 p-5">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-light text-brand">{icon}</span>
      <span>
        <span className="block text-3xl font-bold leading-none">{value}</span>
        <span className="mt-1 block text-sm text-ink/70">{label}</span>
        <span className="block text-xs text-ink/50">{sub}</span>
      </span>
    </div>
  );

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Visitors</h1>
          <p className="mt-1 text-sm text-ink/70">
            Your website and your Google listing. Website visits are counted without cookies.
            {data.countingSince && ` Counting since ${fmtDate(data.countingSince)}.`}
          </p>
        </div>
        <div className="flex rounded-full bg-gray-100 p-1 text-sm" role="group" aria-label="Time period">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              aria-pressed={days === d}
              className={`rounded-full px-4 py-1.5 font-semibold ${days === d ? "bg-white text-brand shadow" : "text-ink/60"}`}
            >
              {d} days
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tile("Visitors today", data.today.visitors, `${data.today.views} page views`, <Users className="h-5 w-5" />)}
        {tile("Last 7 days", data.week.visitors, `${data.week.views} page views`, <Users className="h-5 w-5" />)}
        {tile(
          `Last ${days} days`,
          data.period.visitors,
          `${data.period.views} page views`,
          <Eye className="h-5 w-5" />,
        )}
        {tile("On a phone", mobilePct, `% of visitors, last ${days} days`, <Smartphone className="h-5 w-5" />)}
      </div>

      <section className="card p-6">
        <h2 className="text-lg">Visitors per day</h2>
        <div className="mt-5 flex h-44 items-end gap-[3px]" role="img" aria-label={`Daily visitors, last ${days} days`}>
          {data.series.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 items-end">
              <div
                className="w-full rounded-t bg-brand/80 group-hover:bg-brand"
                style={{ height: `${d.visitors ? Math.max(4, (d.visitors / max) * 100) : 1}%` }}
              />
              <span className="pointer-events-none absolute -top-8 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white group-hover:block">
                {fmtDate(d.day)}: {d.visitors}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-ink/50">
          <span>{fmtDate(data.series[0].day)}</span>
          <span>Today</span>
        </div>
      </section>

      <GoogleInsights days={days} q={q} />

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-lg">Most viewed pages</h2>
          <Bars
            rows={data.pages.map((p) => ({ name: PAGE_NAMES[p.path] ?? p.path, value: p.views }))}
            total={pageTotal}
            label="views"
          />
        </section>
        <section className="card p-6">
          <h2 className="mb-4 text-lg">Where visitors came from</h2>
          <Bars
            rows={data.sources.map((s) => ({
              name: s.source === "Direct" ? "Direct / typed / app" : s.source,
              value: s.visitors,
            }))}
            total={srcTotal}
            label="visitors"
          />
        </section>
      </div>

      <p className="text-xs text-ink/50">
        A visitor is counted once per day. Search engines and bots are left out, and so are people whose browser asks
        not to be tracked, so real numbers may be slightly higher.
      </p>
    </div>
  );
}
