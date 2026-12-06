import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CalendarDays, ExternalLink, ImagePlus, Loader2, Megaphone, Tag, Trash2, X } from "lucide-react";
import { call, fmtDate } from "./api";

/** Admin: write, publish and delete posts on the shop's Google Business Profile. */

type Kind = "STANDARD" | "OFFER" | "EVENT";
type Post = {
  name: string;
  kind: Kind;
  summary: string;
  state: string;
  created: string;
  link: string;
  button: string;
  title: string;
  start: string;
  end: string;
  coupon: string;
  image: string;
};

const KINDS: { key: Kind; label: string; icon: typeof Megaphone; hint: string }[] = [
  { key: "STANDARD", label: "Update", icon: Megaphone, hint: "News, new stock, opening times" },
  { key: "OFFER", label: "Offer", icon: Tag, hint: "A deal with start and end dates" },
  { key: "EVENT", label: "Event", icon: CalendarDays, hint: "Something happening on set dates" },
];

const BUTTONS: { key: string; label: string; needsUrl: boolean }[] = [
  { key: "NONE", label: "No button", needsUrl: false },
  { key: "CALL", label: "Call now", needsUrl: false },
  { key: "LEARN_MORE", label: "Learn more", needsUrl: true },
  { key: "ORDER", label: "Order online", needsUrl: true },
  { key: "SHOP", label: "Shop", needsUrl: true },
];

const TEMPLATES: { label: string; kind: Kind; summary: string; title?: string }[] = [
  {
    label: "Weekly deals",
    kind: "OFFER",
    title: "This week's deals",
    summary:
      "Great deals in store this week at Londis Bath Lane! Pop in for [deal 1], [deal 2] and [deal 3]. While stocks last. 105 Bath Lane, Leicester LE3 5AU.",
  },
  {
    label: "New in store",
    kind: "STANDARD",
    summary:
      "New in at Londis Bath Lane: [product]. Come and try it — we're open 7 days, early till late. 105 Bath Lane, Leicester LE3 5AU.",
  },
  {
    label: "Drinks for the weekend",
    kind: "STANDARD",
    summary:
      "Weekend sorted 🍻 Cold beers, wines, spirits and soft drinks, plus snacks and party essentials at Londis Bath Lane. Open till 11pm. Challenge 25 applies.",
  },
  {
    label: "Services",
    kind: "STANDARD",
    summary:
      "Did you know? At Londis Bath Lane you can pay bills with PayPoint and Payzone, play the National Lottery, send and collect parcels and get cashback — all under one roof.",
  },
];

const STATE: Record<string, { label: string; cls: string }> = {
  LIVE: { label: "Live", cls: "bg-brand-light text-brand-dark" },
  PROCESSING: { label: "Checking", cls: "bg-[#F39200]/15 text-[#9a5c00]" },
  REJECTED: { label: "Rejected by Google", cls: "bg-red-100 text-red-800" },
};

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Shrinks big phone photos (max 1600px, JPEG) so they upload quickly and stay under Google's limits. */
async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  if (bmp.width < 250 || bmp.height < 250) throw new Error("Photo is too small — use one at least 250 × 250 pixels.");
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Could not read that photo."))), "image/jpeg", 0.85),
  );
}

function Composer({ onPosted }: { onPosted: () => void }) {
  const [kind, setKind] = useState<Kind>("STANDARD");
  const [summary, setSummary] = useState("");
  const [title, setTitle] = useState("");
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(addDays(today(), 7));
  const [coupon, setCoupon] = useState("");
  const [terms, setTerms] = useState("");
  const [button, setButton] = useState("NONE");
  const [url, setUrl] = useState("https://friendsfood.co.uk/");
  const [image, setImage] = useState<{ url: string; preview: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const btn = BUTTONS.find((b) => b.key === button)!;
  const dated = kind !== "STANDARD";
  const hasBrackets = /\[[^\]]+\]/.test(summary);

  const pick = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const blob = await shrink(file);
      const res = await call<{ url: string }>("/google/post-image", {
        method: "POST",
        body: blob,
        headers: { "Content-Type": "image/jpeg" },
      });
      setImage({ url: res.url, preview: URL.createObjectURL(blob) });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const reset = () => {
    setSummary("");
    setTitle("");
    setCoupon("");
    setTerms("");
    setButton("NONE");
    setImage(null);
  };

  const publish = async () => {
    if (hasBrackets) return toast.error("Replace the [square bracket] parts with your own words first.");
    if (!window.confirm("Publish this post on your Google profile? Customers will see it on Search and Maps.")) return;
    setBusy(true);
    try {
      await call("/google/posts", {
        method: "POST",
        body: JSON.stringify({
          kind,
          summary,
          button,
          url: btn.needsUrl ? url : undefined,
          ...(dated && { title, start, end }),
          ...(kind === "OFFER" && { coupon, terms }),
          imageUrl: image?.url,
        }),
      });
      toast.success("Posted on Google. It can take a few minutes to appear.");
      reset();
      onPosted();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5 md:p-6">
      <h2 className="font-display text-xl font-bold">New Google post</h2>
      <p className="mt-1 text-sm text-ink/60">
        Shows on your profile in Google Search and Maps. Posting every week or two keeps the profile active.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Post type">
        {KINDS.map(({ key, label, icon: Icon, hint }) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={kind === key}
            onClick={() => setKind(key)}
            className={`rounded-xl border p-3 text-left transition ${
              kind === key ? "border-brand bg-brand-light/60" : "border-ink/10 hover:border-ink/25"
            }`}
          >
            <Icon className="h-4 w-4 text-brand" />
            <span className="mt-1 block text-sm font-semibold">{label}</span>
            <span className="hidden text-xs text-ink/55 sm:block">{hint}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="self-center text-xs font-semibold text-ink/60">Start from:</span>
        {TEMPLATES.map((t) => (
          <button
            key={t.label}
            type="button"
            className="rounded-full border border-ink/15 px-3 py-1 text-xs font-semibold hover:border-brand hover:text-brand"
            onClick={() => {
              setKind(t.kind);
              setSummary(t.summary);
              if (t.title) setTitle(t.title);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {dated && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="sm:col-span-3">
            <span className="text-xs font-semibold text-ink/70">{kind === "OFFER" ? "Offer title" : "Event title"}</span>
            <input className="input mt-1" value={title} maxLength={58} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label>
            <span className="text-xs font-semibold text-ink/70">Starts</span>
            <input type="date" className="input mt-1" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            <span className="text-xs font-semibold text-ink/70">Ends</span>
            <input type="date" className="input mt-1" value={end} min={start} onChange={(e) => setEnd(e.target.value)} />
          </label>
        </div>
      )}

      <label className="mt-4 block">
        <span className="text-xs font-semibold text-ink/70">Post text</span>
        <textarea
          className="input mt-1 min-h-[120px]"
          value={summary}
          maxLength={1500}
          onChange={(e) => setSummary(e.target.value)}
          placeholder="What do you want customers to know?"
        />
        <span className="mt-1 flex justify-between text-xs text-ink/50">
          <span>Don't put phone numbers in the text — Google rejects them. Use the “Call now” button.</span>
          <span>{summary.length}/1500</span>
        </span>
      </label>
      {hasBrackets && (
        <p className="mt-1 text-xs font-semibold text-[#9a5c00]">Replace the [square bracket] parts before posting.</p>
      )}

      {kind === "OFFER" && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label>
            <span className="text-xs font-semibold text-ink/70">Voucher code (optional)</span>
            <input className="input mt-1" value={coupon} maxLength={58} onChange={(e) => setCoupon(e.target.value)} />
          </label>
          <label>
            <span className="text-xs font-semibold text-ink/70">Terms (optional)</span>
            <input
              className="input mt-1"
              value={terms}
              placeholder="While stocks last. Challenge 25."
              onChange={(e) => setTerms(e.target.value)}
            />
          </label>
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label>
          <span className="text-xs font-semibold text-ink/70">Button</span>
          <select className="input mt-1" value={button} onChange={(e) => setButton(e.target.value)}>
            {BUTTONS.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
        {btn.needsUrl && (
          <label>
            <span className="text-xs font-semibold text-ink/70">Button link</span>
            <input className="input mt-1" type="url" value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
        )}
      </div>

      <div className="mt-4">
        <span className="text-xs font-semibold text-ink/70">Photo (recommended)</span>
        {image ? (
          <div className="relative mt-1 w-40">
            <img src={image.preview} alt="Post photo" className="aspect-[4/3] w-40 rounded-xl object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              className="absolute right-1 top-1 rounded-full bg-white/90 p-1 shadow"
              onClick={() => setImage(null)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn-ghost mt-1 px-4 py-2 text-sm"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Add a photo
          </button>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/heic,image/webp"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          className="btn-primary px-5 py-2.5"
          disabled={busy || uploading || !summary.trim() || (dated && !title.trim())}
          onClick={publish}
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Publish on Google
        </button>
        {(summary || image) && (
          <button type="button" className="btn-ghost px-4 py-2.5" onClick={reset}>
            Clear
          </button>
        )}
      </div>
    </section>
  );
}

function PostCard({ p, onDeleted }: { p: Post; onDeleted: () => void }) {
  const [busy, setBusy] = useState(false);
  const st = STATE[p.state] ?? { label: p.state || "—", cls: "bg-ink/5 text-ink/60" };
  const kindLabel = KINDS.find((k) => k.key === p.kind)?.label ?? "Update";

  const remove = async () => {
    if (!window.confirm("Delete this post from Google? This can't be undone.")) return;
    setBusy(true);
    try {
      await call("/google/posts/delete", { method: "POST", body: JSON.stringify({ name: p.name }) });
      toast.success("Post deleted from Google.");
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <li className="card flex gap-4 p-4">
      {p.image && (
        <img src={p.image} alt="" className="hidden h-24 w-32 shrink-0 rounded-xl object-cover sm:block" loading="lazy" />
      )}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${st.cls}`}>{st.label}</span>
          <span className="font-semibold text-ink/60">{kindLabel}</span>
          {p.created && <span className="text-ink/50">{fmtDate(p.created)}</span>}
          {p.end && (
            <span className="text-ink/50">
              {fmtDate(p.start)} – {fmtDate(p.end)}
            </span>
          )}
        </div>
        {p.title && <p className="mt-1 font-semibold">{p.title}</p>}
        <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-ink/80">{p.summary}</p>
        <div className="mt-2 flex flex-wrap gap-4 text-xs font-semibold">
          {p.link && (
            <a href={p.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand underline">
              View on Google <ExternalLink className="h-3 w-3" />
            </a>
          )}
          <button
            type="button"
            className="inline-flex items-center gap-1 text-red-700 underline"
            disabled={busy}
            onClick={remove}
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />} Delete
          </button>
        </div>
      </div>
    </li>
  );
}

export default function GooglePosts() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState("");

  const load = () =>
    call<{ posts: Post[] }>("/google/posts")
      .then((r) => {
        setPosts(r.posts);
        setError("");
      })
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <Composer onPosted={load} />
      <section>
        <h2 className="font-display text-xl font-bold">Your Google posts</h2>
        {error ? (
          <p className="mt-3 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>
        ) : !posts ? (
          <div className="grid place-items-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : posts.length === 0 ? (
          <p className="mt-3 text-sm text-ink/60">No posts yet.</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {posts.map((p) => (
              <PostCard key={p.name} p={p} onDeleted={() => setPosts((all) => all?.filter((x) => x.name !== p.name) ?? null)} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
