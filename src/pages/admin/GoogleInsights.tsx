import { useEffect, useState } from "react";
import { MapPin, Navigation, Phone, Search, MousePointerClick } from "lucide-react";
import { call, fmtDate } from "./api";

/** Admin: how many people saw and used the shop on Google Search & Maps. */

type Day = { day: string; search: number; maps: number; calls: number; directions: number; website: number };
type Insights = {
  days: number;
  from: string;
  to: string;
  totals: { views: number; search: number; maps: number; calls: number; directions: number; website: number };
  series: Day[];
  keywords: { term: string; count: string }[];
};

const ENABLE_URL =
  "https://console.cloud.google.com/apis/library/businessprofileperformance.googleapis.com?project=848693618234";

export default function GoogleInsights({ days, q = "" }: { days: number; q?: string }) {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setError("");
    call<Insights>(`/google/insights?days=${days}${q.replace("?", "&")}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [days, q]);

  const tile = (label: string, value: number, icon: React.ReactNode) => (
    <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-4">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white text-[#1a73e8] shadow-sm">
        {icon}
      </span>
      <span>
        <span className="block text-2xl font-bold leading-none">{value}</span>
        <span className="mt-1 block text-xs text-ink/70">{label}</span>
      </span>
    </div>
  );

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg">On Google Search &amp; Maps</h2>
        {data && (
          <span className="text-xs text-ink/50">
            {fmtDate(data.from)} – {fmtDate(data.to)} · Google's figures arrive a few days late
          </span>
        )}
      </div>

      {error ? (
        <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900 [overflow-wrap:anywhere]">
          <p className="font-semibold">Google numbers aren't available yet.</p>
          <p className="mt-1">{error}</p>
          {/has not been used|disabled|PERMISSION_DENIED|403/i.test(error) && (
            <p className="mt-2">
              Turn on the <strong>Business Profile Performance API</strong>:{" "}
              <a href={ENABLE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                open Google Cloud and press Enable
              </a>
              , wait 5 minutes, then come back.
            </p>
          )}
        </div>
      ) : !data ? (
        <p className="mt-4 text-sm text-ink/60">Loading Google numbers…</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-ink/70">
            Your shop was shown to people <strong>{data.totals.views}</strong> times on Google in the last {data.days}{" "}
            days.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {tile("Seen on Google Search", data.totals.search, <Search className="h-5 w-5" />)}
            {tile("Seen on Google Maps", data.totals.maps, <MapPin className="h-5 w-5" />)}
            {tile("Directions asked", data.totals.directions, <Navigation className="h-5 w-5" />)}
            {tile("Calls from Google", data.totals.calls, <Phone className="h-5 w-5" />)}
            {tile("Website clicks", data.totals.website, <MousePointerClick className="h-5 w-5" />)}
          </div>

          {data.keywords.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold">What people searched to find you (last month)</h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {data.keywords.map((k) => (
                  <li key={k.term} className="rounded-full bg-gray-100 px-3 py-1 text-sm">
                    {k.term} <span className="text-ink/50">· {k.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="mt-4 text-xs text-ink/50">
            "Seen" counts each time a person was shown your shop's profile, once per person per day.
          </p>
        </>
      )}
    </section>
  );
}
