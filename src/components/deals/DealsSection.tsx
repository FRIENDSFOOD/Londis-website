import { useEffect, useState } from "react";
import DealPoster from "./DealPoster";
import { BIZ_DEAL_NAME, type Deal, type DealBiz } from "../../config/deals";

/** Website: the business's live deals. Shows nothing when there are none. */
export default function DealsSection({
  biz,
  heading = "Special offers",
  sub = "Grab them while they last. In store now.",
  className = "",
  headingClass = "font-display text-3xl font-bold md:text-4xl",
}: {
  biz: DealBiz;
  heading?: string;
  sub?: string;
  className?: string;
  headingClass?: string;
}) {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [today, setToday] = useState("");
  const [open, setOpen] = useState<Deal | null>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/deals?b=${biz}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { deals: Deal[]; today: string } | null) => {
        if (live && r) {
          setDeals(r.deals);
          setToday(r.today);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [biz]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  if (!deals.length) return null;
  const img = (d: Deal) => (d.image ? `/api/deal-image?b=${biz}&v=${d.image}` : "");
  const name = BIZ_DEAL_NAME[biz];

  return (
    <section id="offers" className={`scroll-mt-24 ${className}`} aria-labelledby="offers-h">
      <div className="mx-auto max-w-7xl px-5 py-14 md:px-8 md:py-20">
        <h2 id="offers-h" className={headingClass}>
          {heading}
        </h2>
        {sub && <p className="mt-2 text-black/65">{sub}</p>}
        <ul
          className={`mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 sm:grid sm:overflow-visible sm:pb-0 ${
            deals.length === 1 ? "sm:max-w-md" : deals.length === 2 ? "sm:grid-cols-2 lg:max-w-4xl" : "sm:grid-cols-2 lg:grid-cols-3"
          }`}
        >
          {deals.map((d) => (
            <li key={d.id} className="w-[82%] shrink-0 snap-center sm:w-auto">
              <button
                type="button"
                onClick={() => setOpen(d)}
                className="block w-full overflow-hidden rounded-2xl shadow-[0_18px_40px_-18px_rgba(0,0,0,0.45)] transition hover:-translate-y-1 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2"
                aria-label={`${d.title}: ${[d.productName, d.price].filter(Boolean).join(", ")}. Tap to enlarge`}
              >
                <DealPoster deal={d} bizName={name} imgUrl={img(d)} today={today} />
              </button>
            </li>
          ))}
        </ul>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={open.title}
          onClick={() => setOpen(null)}
        >
          <div className="w-full max-w-[min(92vw,80vh)] overflow-hidden rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <DealPoster deal={open} bizName={name} imgUrl={img(open)} today={today} />
          </div>
          <button
            type="button"
            className="absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-white text-2xl font-bold text-black"
            onClick={() => setOpen(null)}
            aria-label="Close"
          >
            ×
          </button>
        </div>
      )}
    </section>
  );
}
