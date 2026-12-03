import { useEffect, useState } from "react";

type Data = { show: boolean; rating?: string | null; date?: string; url?: string; badge?: string | null };

let cache: Promise<Data | null> | null = null;
const load = () =>
  (cache ??= fetch(`${import.meta.env.BASE_URL}api/hygiene-rating`)
    .then((r) => (r.ok && (r.headers.get("content-type") || "").includes("json") ? r.json() : null))
    .catch(() => null));

/** Official FSA food hygiene rating badge, linked to our FSA page (switch in admin). */
export default function HygieneRating({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  const [d, setD] = useState<Data | null>(null);
  useEffect(() => {
    load().then(setD);
  }, []);
  if (!d?.show || !d.url || !d.rating) return null;

  const when = d.date
    ? new Date(d.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : "";
  return (
    <a
      href={d.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-block ${className}`}
      title={`Food hygiene rating ${d.rating}${when ? `, inspected ${when}` : ""} — view on the Food Standards Agency website`}
    >
      {d.badge ? (
        <img
          className="block h-auto"
          src={d.badge}
          alt={`Food hygiene rating: ${d.rating}${d.rating === "5" ? " (Very good)" : ""}`}
          width={compact ? 150 : 240}
          height={compact ? 84 : 134}
          loading="lazy"
        />
      ) : (
        <span className="text-sm font-semibold underline">Food hygiene rating: {d.rating}</span>
      )}
    </a>
  );
}
