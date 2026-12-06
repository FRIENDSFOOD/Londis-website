import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, ExternalLink, Loader2, MessageCircle, Printer, Star } from "lucide-react";
import { call, fmtDate } from "./api";
import { LONDIS, type GoogleProfile } from "./profile";

/** Admin: Google rating, replying to reviews, and tools to ask customers for reviews (no filtering, no rewards). */

type Review = {
  name: string;
  author: string;
  stars: number;
  comment: string;
  date: string;
  reply: { comment: string; date: string } | null;
};
type Data = { rating: number | null; count: number; linkClicks: number; reviews: Review[] };

const ENABLE_URL = "https://console.cloud.google.com/apis/library/mybusiness.googleapis.com?project=848693618234";

const starter = (r: Review, p: GoogleProfile) => {
  const first = r.author.split(" ")[0];
  const hi = first && first !== "Google" ? `Hi ${first}, ` : "Hi, ";
  if (r.stars >= 4)
    return `${hi}thank you so much for your kind review! We're glad you enjoyed shopping with us and look forward to seeing you again soon. – ${p.team}`;
  if (r.stars === 3)
    return `${hi}thank you for your feedback. We're always trying to improve, so if there's anything we could do better, please let us know in store or at ${p.contact}. – ${p.team}`;
  return `${hi}we're sorry to hear about your experience, and thank you for telling us. We'd like to put this right — please contact us at ${p.contact} so we can look into it. – ${p.team}`;
};

function Stars({ n }: { n: number }) {
  return (
    <span className="flex text-[#F39200]" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className="h-4 w-4" fill={i <= n ? "currentColor" : "none"} strokeWidth={1.5} />
      ))}
    </span>
  );
}

function ReviewCard({ r, onSaved, profile }: { r: Review; onSaved: () => void; profile: GoogleProfile }) {
  const [text, setText] = useState(r.reply?.comment ?? "");
  const [editing, setEditing] = useState(!r.reply);
  const [busy, setBusy] = useState(false);

  const save = async (comment: string) => {
    setBusy(true);
    try {
      await call(`/google/reply${profile.q}`, { method: "POST", body: JSON.stringify({ name: r.name, comment }) });
      toast.success(comment ? "Reply posted on Google." : "Reply removed.");
      onSaved();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`card p-5 ${r.reply ? "" : "ring-2 ring-[#F39200]/40"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-semibold">{r.author}</span>
          <Stars n={r.stars} />
        </div>
        <span className="text-xs text-ink/50">
          {r.date && fmtDate(r.date)}
          {!r.reply && (
            <span className="ml-2 rounded-full bg-[#F39200]/15 px-2 py-0.5 font-semibold text-[#9a5c00]">
              Needs reply
            </span>
          )}
        </span>
      </div>
      {r.comment ? (
        <p className="mt-2 whitespace-pre-line text-sm text-ink/80">{r.comment}</p>
      ) : (
        <p className="mt-2 text-sm italic text-ink/50">Rating only, no comment.</p>
      )}

      {editing ? (
        <div className="mt-4 space-y-2">
          <label className="block text-xs font-semibold text-ink/70" htmlFor={`reply-${r.name}`}>
            Your public reply (shown on Google as "Response from the owner")
          </label>
          <textarea
            id={`reply-${r.name}`}
            className="input min-h-[96px]"
            value={text}
            maxLength={4000}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a reply…"
          />
          <div className="flex flex-wrap gap-2">
            {!text && (
              <button
                type="button"
                className="btn-ghost px-4 py-2 text-sm"
                onClick={() => setText(starter(r, profile))}
              >
                Suggest a reply
              </button>
            )}
            <button
              type="button"
              className="btn-primary px-4 py-2 text-sm"
              disabled={busy || !text.trim()}
              onClick={() => save(text)}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Post reply
            </button>
            {r.reply && (
              <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-brand-light/60 p-4 text-sm">
          <p className="text-xs font-semibold text-brand-dark">
            Your reply{r.reply?.date && ` · ${fmtDate(r.reply.date)}`}
          </p>
          <p className="mt-1 whitespace-pre-line">{r.reply?.comment}</p>
          <div className="mt-2 flex gap-3 text-xs font-semibold">
            <button type="button" className="text-brand underline" onClick={() => setEditing(true)}>
              Edit
            </button>
            <button
              type="button"
              className="text-red-700 underline"
              disabled={busy}
              onClick={() => window.confirm("Remove your reply from Google?") && save("")}
            >
              Remove
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default function Reviews({ profile = LONDIS }: { profile?: GoogleProfile }) {
  const LINK = profile.reviewLink;
  const SHORT = profile.reviewShort;
  const ASK = profile.ask;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [qr, setQr] = useState("");

  const load = () => {
    setError("");
    call<Data>(`/google/reviews${profile.q}`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [profile.q]);
  useEffect(() => {
    QRCode.toString(LINK, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#1F3A27", light: "#FFFFFF" },
    })
      .then(setQr)
      .catch(() => setQr(""));
  }, [LINK]);

  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      toast.success("Copied.");
    } catch {
      toast.error("Couldn't copy — press and hold to copy instead.");
    }
  };

  const printCard = () => {
    const w = window.open("", "_blank", "width=600,height=800");
    if (!w) return toast.error("Allow pop-ups to print the card.");
    w.document.write(`<!doctype html><html><head><title>Review card – ${profile.card.big}</title>
<style>@page{size:A5;margin:0}body{margin:0;font-family:Poppins,Inter,Arial,sans-serif}
.c{width:148mm;height:210mm;box-sizing:border-box;padding:14mm;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center;border-top:10mm solid ${profile.card.color}}
h1{font-size:30pt;margin:6mm 0 2mm;color:#1F3A27}p{font-size:14pt;margin:0;color:#333}.q{width:95mm;height:95mm}.q svg{width:100%;height:100%}
.u{font-size:15pt;font-weight:700;color:#1F3A27}.b{font-size:22pt;font-weight:800;color:${profile.card.color}}.s{font-size:11pt;letter-spacing:4pt;color:#555}</style></head>
<body><div class="c"><div><h1>How did we do?</h1><p>Scan to leave us a Google review</p></div>
<div class="q">${qr}</div><div><p class="u">${SHORT}</p><p style="margin-top:8mm" class="b">${profile.card.big}</p><p class="s">${profile.card.small}</p></div></div>
</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  };

  return (
    <div className="space-y-6 pb-16">
      <div>
        <h1 className="text-3xl">Google reviews</h1>
        <p className="mt-1 text-sm text-ink/70">Reply to reviews and invite every customer to leave one.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-[1fr_1.4fr]">
        <section className="card flex flex-col justify-center p-6">
          {data ? (
            <>
              <div className="flex items-end gap-3">
                <span className="font-display text-5xl font-extrabold leading-none">
                  {data.rating?.toFixed(1) ?? "–"}
                </span>
                <Stars n={Math.round(data.rating ?? 0)} />
              </div>
              <p className="mt-2 text-sm text-ink/70">
                {data.count} Google reviews · review link opened {data.linkClicks} times in the last 30 days
              </p>
              <p className="mt-1 text-sm text-ink/70">
                {data.reviews.filter((r) => !r.reply).length} of the latest {data.reviews.length} still need a reply
              </p>
            </>
          ) : (
            <p className="text-sm text-ink/60">{error ? "Rating unavailable" : "Loading…"}</p>
          )}
        </section>

        <section className="card p-6">
          <h2 className="text-lg">Ask customers for a review</h2>
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
            {qr && (
              <div
                className="h-32 w-32 shrink-0 rounded-lg border border-gray-200 p-1"
                dangerouslySetInnerHTML={{ __html: qr }}
              />
            )}
            <div className="min-w-0 space-y-2">
              <p className="text-sm">
                Your review link: <strong>{SHORT}</strong>
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary px-4 py-2 text-sm" onClick={printCard} disabled={!qr}>
                  <Printer className="h-4 w-4" /> Print counter card
                </button>
                <a
                  className="btn-ghost px-4 py-2 text-sm"
                  href={`https://wa.me/?text=${encodeURIComponent(ASK)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle className="h-4 w-4" /> Send on WhatsApp
                </a>
                <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => copy(LINK)}>
                  <Copy className="h-4 w-4" /> Copy link
                </button>
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-ink/55">
            Ask every customer, not only happy ones, and never offer discounts or gifts for reviews: Google and UK
            consumer law don't allow it, and reviews can be removed.
          </p>
        </section>
      </div>

      {error ? (
        <div className="card p-5 text-sm text-amber-900 [overflow-wrap:anywhere]">
          <p className="font-semibold">Reviews couldn't be loaded.</p>
          <p className="mt-1">{error}</p>
          {/has not been used|disabled|403/i.test(error) && (
            <p className="mt-2">
              Turn on the <strong>Google My Business API</strong>:{" "}
              <a href={ENABLE_URL} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                open Google Cloud and press Enable <ExternalLink className="inline h-3 w-3" />
              </a>
              , wait 5 minutes, then come back.
            </p>
          )}
        </div>
      ) : data ? (
        <section>
          <h2 className="mb-3 text-lg">Latest reviews</h2>
          {data.reviews.length ? (
            <ul className="space-y-4">
              {[...data.reviews]
                .sort((a, b) => Number(!!a.reply) - Number(!!b.reply))
                .map((r) => (
                  <ReviewCard key={r.name} r={r} onSaved={load} profile={profile} />
                ))}
            </ul>
          ) : (
            <p className="text-sm text-ink/60">No reviews yet.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
