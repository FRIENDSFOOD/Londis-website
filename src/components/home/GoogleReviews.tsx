import { useEffect, useState } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { site } from "@/config/site";

/** Google rating + latest reviews (shown only when switched on in the admin). Unfiltered: newest first, any rating. */

type Review = { author: string; stars: number; text: string; date: string };
type Data = { show: boolean; rating: number | null; count: number; reviews: Review[] };

function Stars({ value, size = "h-4 w-4" }: { value: number; size?: string }) {
  return (
    <span className="flex" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        return (
          <span key={i} className={`relative ${size}`}>
            <Star className={`absolute inset-0 ${size} text-sun/30`} fill="currentColor" strokeWidth={0} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={`${size} text-sun`} fill="currentColor" strokeWidth={0} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

const ago = (iso: string) => {
  if (!iso) return "";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return "today";
  if (days < 30) return `${days} day${days > 1 ? "s" : ""} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months > 1 ? "s" : ""} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years > 1 ? "s" : ""} ago`;
};

export default function GoogleReviews() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}api/google-reviews`)
      .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data?.show || data.rating === null) return null;

  return (
    <div className="container mt-14">
      <div className="card p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="font-display text-5xl font-extrabold leading-none">{data.rating.toFixed(1)}</span>
            <span>
              <Stars value={data.rating} size="h-5 w-5" />
              <span className="mt-1 block text-sm text-ink/70">
                {data.count} Google review{data.count === 1 ? "" : "s"}
              </span>
            </span>
          </div>
          <a href={site.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost px-5 py-2.5">
            Read all reviews on Google <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>

        {data.reviews.length > 0 && (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {data.reviews.map((r, i) => (
              <figure key={i} className="flex flex-col rounded-xl bg-gray-50 p-5">
                <Stars value={r.stars} />
                <blockquote className="mt-3 line-clamp-5 flex-1 text-sm text-ink/80">“{r.text}”</blockquote>
                <figcaption className="mt-4 text-xs text-ink/60">
                  <strong className="text-ink">{r.author}</strong> · {ago(r.date)}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
        <p className="mt-4 text-xs text-ink/50">Latest reviews from Google, shown as written.</p>
      </div>
    </div>
  );
}
