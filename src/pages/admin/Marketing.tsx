import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { toJpeg } from "html-to-image";
import {
  BarChart3,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Link2,
  Loader2,
  Megaphone,
  Pencil,
  Plug,
  RefreshCw,
  Send,
  Share2,
  Trash2,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import DealPoster from "../../components/deals/DealPoster";
import { BIZ_DEAL_NAME, ukToday, validityLine, type Deal, type DealBiz } from "../../config/deals";
import {
  captionFor,
  CHANNEL_NAME,
  CHANNELS,
  HASHTAGS,
  LIMITS,
  newPost,
  type Channel,
  type ChannelStats,
  type MktPost,
} from "../../config/marketing";
import { ADMIN_API, call, fmtDate } from "./api";

/** Admin: write a post once → Google, Facebook, Instagram, TikTok (+ WhatsApp by hand), then see how it did. */

type Post = MktPost & { clicks?: Partial<Record<Channel, number>> };
type Channels = {
  google: { connected: boolean };
  facebook: { configured: boolean; connected: boolean; name: string; pages: { id: string; name: string; ig: { id: string; username: string } | null }[]; by: string };
  instagram: { configured: boolean; connected: boolean; name: string };
  tiktok: { configured: boolean; connected: boolean; name: string };
  whatsapp: { connected: boolean; manual: true };
};
type View = "create" | "posts" | "results" | "channels";

const COLORS: Record<Channel, string> = {
  google: "#1a73e8",
  facebook: "#1877F2",
  instagram: "#C13584",
  tiktok: "#111111",
  whatsapp: "#25D366",
};

function ChannelIcon({ c, size = 16 }: { c: Channel; size?: number }) {
  const label = { google: "G", facebook: "f", instagram: "IG", tiktok: "TT", whatsapp: "WA" }[c];
  return (
    <span
      className="inline-grid shrink-0 place-items-center rounded-md font-black text-white"
      style={{ width: size + 8, height: size + 8, fontSize: size * 0.62, background: COLORS[c] }}
      aria-hidden
    >
      {label}
    </span>
  );
}

const imgSrc = (id: string) => `/api/mkt-image?id=${id}`;
const isOn = (ch: Channels | null, c: Channel) => !!ch && (c === "whatsapp" || ch[c].connected);

function emojiFor(title: string, biz: DealBiz) {
  const t = title.toLowerCase();
  if (t.includes("christmas")) return "🎄";
  if (t.includes("new year")) return "🎉";
  if (t.includes("black friday")) return "🖤";
  if (t.includes("one day")) return "⏰";
  if (t.includes("weekend")) return "🛒";
  if (t.includes("new")) return "✨";
  if (t.includes("pongal") || t.includes("diwali") || t.includes("eid")) return "🪔";
  return biz === "nrp" ? "🌾" : "🔥";
}

/** A ready caption from a deal (the person edits it before posting). */
function captionFromDeal(d: Deal, biz: DealBiz, today: string) {
  const name = [d.productName, d.size && `(${d.size})`].filter(Boolean).join(" ");
  const price = [d.price, d.priceNote && d.priceNote.toLowerCase()].filter(Boolean).join(" ");
  const lines = [
    `${emojiFor(d.title, biz)} ${d.title}${name ? `: ${name}` : ""}${price ? ` for ${price}` : ""}${d.wasPrice ? ` (was ${d.wasPrice})` : ""}.`,
    d.description,
    [validityLine(d, today) && `${validityLine(d, today)}.`, d.terms].filter(Boolean).join(" "),
    `📍 ${BIZ_DEAL_NAME[biz]}.`,
    d.ageRestricted ? "18+ only. Challenge 25. Please drink responsibly." : "",
  ];
  return lines.filter(Boolean).join("\n");
}

async function shrinkToJpeg(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  if (bmp.width < 400 || bmp.height < 400) throw new Error("Use a picture at least 400 × 400 pixels.");
  const ratio = bmp.width / bmp.height;
  if (ratio < 0.8 || ratio > 1.91) toast.message("Tip: Instagram accepts pictures from 4:5 (tall) to 1.91:1 (wide).");
  const scale = Math.min(1, 1440 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error("Couldn't read that picture"))), "image/jpeg", 0.9));
}

async function uploadJpeg(biz: DealBiz, blob: Blob) {
  const res = await fetch(`${ADMIN_API}/mkt-image?b=${biz}`, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "image/jpeg" },
    body: blob,
  });
  const b = (await res.json().catch(() => null)) as { image?: string; error?: string } | null;
  if (!res.ok || !b?.image) throw new Error(b?.error || `Upload failed (${res.status})`);
  return b.image;
}

const fmtN = (n?: number) => (n === undefined ? "–" : n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString("en-GB"));
const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function Tabs({ view, set }: { view: View; set: (v: View) => void }) {
  const items: [View, string, typeof Send][] = [
    ["create", "Create post", Pencil],
    ["posts", "Posts", Megaphone],
    ["results", "Results", BarChart3],
    ["channels", "Channels", Plug],
  ];
  return (
    <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-sm">
      {items.map(([k, l, I]) => (
        <button
          key={k}
          type="button"
          onClick={() => set(k)}
          className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${view === k ? "bg-brand text-white" : "text-ink/70 hover:bg-gray-100"}`}
        >
          <I className="h-4 w-4" /> {l}
        </button>
      ))}
    </div>
  );
}

export default function Marketing({ biz, owner }: { biz: DealBiz; owner: boolean }) {
  const [view, setView] = useState<View>(() => {
    const v = new URLSearchParams(location.search).get("view");
    return v === "posts" || v === "results" || v === "channels" ? v : "create";
  });
  const [channels, setChannels] = useState<Channels | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [draft, setDraft] = useState<MktPost>(() => newPost(biz));

  const loadChannels = useCallback(() => {
    call<Channels>(`/mkt/channels?b=${biz}`)
      .then(setChannels)
      .catch((e) => toast.error((e as Error).message));
  }, [biz]);
  const loadPosts = useCallback(() => {
    call<{ posts: Post[] }>(`/mkt/posts?b=${biz}`)
      .then((r) => setPosts(r.posts))
      .catch((e) => toast.error((e as Error).message));
  }, [biz]);

  useEffect(() => {
    setDraft(newPost(biz));
    setPosts(null);
    loadChannels();
    loadPosts();
    const m = new URLSearchParams(location.search).get("m");
    if (m) toast.message(m);
  }, [biz, loadChannels, loadPosts]);

  const edit = (p: MktPost) => {
    setDraft({ ...p });
    setView("create");
    window.scrollTo({ top: 0 });
  };
  const copy = (p: MktPost) => {
    setDraft({ ...newPost(biz), ...p, id: newPost(biz).id, status: "draft", results: {}, stats: {}, scheduledAt: "", createdAt: "", approvedBy: "" });
    setView("create");
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-6 pb-28">
      <div>
        <h1 className="text-3xl">Marketing</h1>
        <p className="mt-1 text-sm text-ink/70">
          Write once, check it, then post to Google, Facebook, Instagram and TikTok for {BIZ_DEAL_NAME[biz]}. Nothing goes out until
          you approve it.
        </p>
      </div>
      <Tabs view={view} set={setView} />
      {view === "create" && (
        <Composer
          key={draft.id}
          biz={biz}
          channels={channels}
          initial={draft}
          onDone={() => {
            setDraft(newPost(biz));
            loadPosts();
            setView("posts");
          }}
          onSaved={loadPosts}
        />
      )}
      {view === "posts" && <PostList biz={biz} posts={posts} reload={loadPosts} onEdit={edit} onCopy={copy} />}
      {view === "results" && <Results biz={biz} />}
      {view === "channels" && <ChannelsView biz={biz} channels={channels} owner={owner} reload={loadChannels} />}
    </div>
  );
}

/* ---------------- Create ---------------- */

function Composer({
  biz,
  channels,
  initial,
  onDone,
  onSaved,
}: {
  biz: DealBiz;
  channels: Channels | null;
  initial: MktPost;
  onDone: () => void;
  onSaved: () => void;
}) {
  const [p, setP] = useState<MktPost>(initial);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [today, setToday] = useState(ukToday());
  const [busy, setBusy] = useState("");
  const [when, setWhen] = useState<"now" | "later">(initial.scheduledAt ? "later" : "now");
  const [at, setAt] = useState(() => {
    const d = new Date(Date.now() + 2 * 3600_000);
    d.setMinutes(0, 0, 0);
    return toLocalInput(initial.scheduledAt || d.toISOString());
  });
  const [preview, setPreview] = useState<Channel>("facebook");
  const [confirm, setConfirm] = useState(false);
  const [poster, setPoster] = useState<{ deal: Deal; format: "square" | "portrait" } | null>(null);
  const posterRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<MktPost>) => setP((x) => ({ ...x, ...patch }));

  useEffect(() => {
    call<{ deals: Deal[]; today: string }>(`/deals?b=${biz}`)
      .then((r) => {
        setDeals(r.deals);
        setToday(r.today);
      })
      .catch(() => undefined);
  }, [biz]);

  // Only channels that are connected can be ticked
  useEffect(() => {
    if (!channels) return;
    setP((x) => ({ ...x, channels: x.channels.filter((c) => isOn(channels, c)) }));
  }, [channels]);

  const pickDeal = async (d: Deal, format: "square" | "portrait" = "square") => {
    setBusy("poster");
    try {
      setPoster({ deal: d, format });
      await new Promise((r) => setTimeout(r, 400));
      await document.fonts.ready;
      const node = posterRef.current?.firstElementChild as HTMLElement | null;
      if (!node) throw new Error("Couldn't draw the poster");
      const url = await toJpeg(node, { width: 1080, height: format === "square" ? 1080 : 1350, pixelRatio: 1, quality: 0.92, backgroundColor: "#fff" });
      setPoster(null);
      const image = await uploadJpeg(biz, await (await fetch(url)).blob());
      set({
        image,
        dealId: d.id,
        text: p.text.trim() ? p.text : captionFromDeal(d, biz, today),
        hashtags: p.hashtags || HASHTAGS[biz].slice(0, 5).map((h) => `#${h}`).join(" "),
        googleKind: d.validTo ? "OFFER" : "STANDARD",
        offerTitle: `${d.title}${d.productName ? `: ${d.productName}` : ""}`.slice(0, LIMITS.offerTitle),
        offerStart: d.validFrom || today,
        offerEnd: d.validTo || "",
      });
      toast.success("Poster added.");
    } catch (e) {
      setPoster(null);
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const uploadOwn = async (f?: File) => {
    if (!f) return;
    setBusy("upload");
    try {
      set({ image: await uploadJpeg(biz, await shrinkToJpeg(f)), dealId: "" });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const saveDraft = async (quiet = false) => {
    setBusy("save");
    try {
      const r = await call<{ post: MktPost }>(`/mkt/posts?b=${biz}`, { method: "PUT", body: JSON.stringify(p) });
      setP(r.post);
      onSaved();
      if (!quiet) toast.success("Draft saved.");
      return r.post;
    } catch (e) {
      toast.error((e as Error).message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const approve = async () => {
    const saved = await saveDraft(true);
    if (!saved) return;
    setBusy("publish");
    try {
      const body = when === "later" ? { id: saved.id, at: new Date(at).toISOString() } : { id: saved.id };
      const r = await call<{ post: MktPost }>(`/mkt/approve?b=${biz}`, { method: "POST", body: JSON.stringify(body) });
      setConfirm(false);
      const bad = r.post.channels.filter((c) => r.post.results[c]?.state === "error");
      if (r.post.status === "scheduled") toast.success(`Scheduled for ${fmtWhen(r.post.scheduledAt)}.`);
      else if (bad.length) toast.warning(`Posted, but ${bad.map((c) => CHANNEL_NAME[c]).join(", ")} failed — see Posts.`);
      else toast.success("Posted!");
      onDone();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  const googleLen = captionFor(p, "google").length;
  const needsPic = p.channels.some((c) => c === "instagram" || c === "tiktok");
  const ready = p.text.trim() && p.channels.length && (!needsPic || p.image);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-5">
        {/* Picture */}
        <section className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <ImageIcon className="h-5 w-5 text-brand" /> Picture
          </h2>
          {p.image ? (
            <div className="flex flex-wrap items-start gap-4">
              <img src={imgSrc(p.image)} alt="" className="h-40 w-40 rounded-xl object-cover shadow" />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => set({ image: "", dealId: "" })}>
                  <X className="h-4 w-4" /> Remove
                </button>
              </div>
            </div>
          ) : (
            <>
              {deals.length > 0 && (
                <div>
                  <p className="label">Use one of your deal posters</p>
                  <ul className="flex snap-x gap-3 overflow-x-auto pb-2">
                    {deals.map((d) => (
                      <li key={d.id} className="w-40 shrink-0 snap-start">
                        <button
                          type="button"
                          disabled={!!busy}
                          onClick={() => pickDeal(d)}
                          className="block w-full overflow-hidden rounded-xl border-2 border-transparent shadow hover:border-brand"
                        >
                          <DealPoster deal={d} bizName={BIZ_DEAL_NAME[biz]} imgUrl={d.image ? `/api/deal-image?b=${biz}&v=${d.image}` : ""} today={today} />
                        </button>
                        <p className="mt-1 truncate text-xs font-semibold">{d.title}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => uploadOwn(e.target.files?.[0])} />
                <button type="button" className="btn-primary px-4 py-2 text-sm" disabled={!!busy} onClick={() => fileRef.current?.click()}>
                  {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Upload a photo
                </button>
                {busy === "poster" && (
                  <span className="flex items-center gap-2 text-sm text-ink/60">
                    <Loader2 className="h-4 w-4 animate-spin" /> Making the poster…
                  </span>
                )}
                {!deals.length && <span className="text-sm text-ink/60">Tip: make a poster in Deals & posters, then pick it here.</span>}
              </div>
            </>
          )}
        </section>

        {/* Text */}
        <section className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <Pencil className="h-5 w-5 text-brand" /> Words
          </h2>
          <label className="block">
            <span className="label">Post text</span>
            <textarea className="input" rows={7} maxLength={LIMITS.text} value={p.text} onChange={(e) => set({ text: e.target.value })} />
            <span className="mt-1 block text-right text-xs text-ink/55">
              {p.text.length} / {LIMITS.text}
            </span>
          </label>
          <label className="block">
            <span className="label">Hashtags</span>
            <input className="input" value={p.hashtags} maxLength={LIMITS.hashtags} onChange={(e) => set({ hashtags: e.target.value })} placeholder="#ShopLocal #Leicester" />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {HASHTAGS[biz].map((h) => {
              const on = p.hashtags.toLowerCase().includes(`#${h.toLowerCase()}`);
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() =>
                    set({
                      hashtags: on ? p.hashtags.replace(new RegExp(`#${h}\\b`, "i"), "").replace(/\s+/g, " ").trim() : `${p.hashtags} #${h}`.trim(),
                    })
                  }
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${on ? "bg-brand text-white" : "bg-gray-100 text-ink/70"}`}
                >
                  #{h}
                </button>
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={p.withLink} onChange={(e) => set({ withLink: e.target.checked })} />
            <Link2 className="h-4 w-4" /> Add a link to the website (so you can see how many people it brings)
          </label>
        </section>

        {/* Where */}
        <section className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <Send className="h-5 w-5 text-brand" /> Where to post
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {CHANNELS.map((c) => {
              const ok = isOn(channels, c);
              const on = p.channels.includes(c);
              return (
                <label
                  key={c}
                  className={`flex items-center gap-3 rounded-xl border-2 p-3 ${on ? "border-brand bg-brand/5" : "border-gray-200"} ${ok ? "cursor-pointer" : "opacity-50"}`}
                >
                  <input
                    type="checkbox"
                    disabled={!ok}
                    checked={on}
                    onChange={(e) => set({ channels: e.target.checked ? [...p.channels, c] : p.channels.filter((x) => x !== c) })}
                  />
                  <ChannelIcon c={c} />
                  <span className="min-w-0">
                    <span className="block font-bold">{CHANNEL_NAME[c]}</span>
                    <span className="block truncate text-xs text-ink/60">
                      {!channels
                        ? "…"
                        : c === "whatsapp"
                          ? "You share it from your phone"
                          : c === "tiktok" && ok
                            ? "Goes to your TikTok inbox to finish"
                            : ok
                              ? (channels[c] as { name?: string }).name || "Connected"
                              : "Not connected yet"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {p.channels.includes("google") && (
            <div className="space-y-3 rounded-xl bg-[#e8f0fe]/50 p-4">
              <p className="text-sm font-bold">Google</p>
              <div className="flex flex-wrap gap-2">
                {(["STANDARD", "OFFER"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => set({ googleKind: k })}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${p.googleKind === k ? "bg-[#1a73e8] text-white" : "bg-white"}`}
                  >
                    {k === "STANDARD" ? "Update" : "Offer (with dates)"}
                  </button>
                ))}
              </div>
              {p.googleKind === "OFFER" && (
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block sm:col-span-3">
                    <span className="label">Offer title</span>
                    <input className="input" maxLength={LIMITS.offerTitle} value={p.offerTitle} onChange={(e) => set({ offerTitle: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="label">Starts</span>
                    <input type="date" className="input" value={p.offerStart} onChange={(e) => set({ offerStart: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="label">Ends</span>
                    <input type="date" className="input" value={p.offerEnd} onChange={(e) => set({ offerEnd: e.target.value })} />
                  </label>
                </div>
              )}
              <label className="block">
                <span className="label">Shorter text for Google (optional)</span>
                <textarea className="input" rows={3} maxLength={LIMITS.googleText} value={p.googleText} onChange={(e) => set({ googleText: e.target.value })} placeholder="Leave empty to use the post text without hashtags" />
                <span className="mt-1 block text-xs text-ink/55">{googleLen} / 1,500 · Google rejects phone numbers in the text.</span>
              </label>
            </div>
          )}
        </section>

        {/* When */}
        <section className="card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <CalendarClock className="h-5 w-5 text-brand" /> When
          </h2>
          <div className="flex flex-wrap gap-2">
            {(["now", "later"] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setWhen(w)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${when === w ? "bg-brand text-white" : "bg-gray-100"}`}
              >
                {w === "now" ? "Post now" : "Schedule"}
              </button>
            ))}
          </div>
          {when === "later" && (
            <label className="block max-w-xs">
              <span className="label">Date and time (UK time)</span>
              <input type="datetime-local" className="input" value={at} onChange={(e) => setAt(e.target.value)} />
              <span className="mt-1 block text-xs text-ink/55">Best times: 7–9am, 12–1pm or 6–8pm.</span>
            </label>
          )}
        </section>

        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-ghost px-5 py-2.5" disabled={!!busy || !p.text.trim()} onClick={() => saveDraft()}>
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save draft
          </button>
          <button type="button" className="btn-primary px-6 py-2.5" disabled={!!busy || !ready} onClick={() => setConfirm(true)}>
            <CheckCircle2 className="h-4 w-4" /> {when === "now" ? "Check & post" : "Check & schedule"}
          </button>
          {needsPic && !p.image && <span className="self-center text-sm text-amber-700">Instagram and TikTok need a picture.</span>}
        </div>
      </div>

      {/* Preview */}
      <aside className="space-y-3 xl:sticky xl:top-6 xl:self-start">
        <div className="card p-4">
          <p className="mb-2 text-sm font-bold">Preview</p>
          <div className="mb-3 flex flex-wrap gap-1">
            {CHANNELS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPreview(c)}
                className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold ${preview === c ? "bg-gray-900 text-white" : "bg-gray-100"}`}
              >
                <ChannelIcon c={c} size={10} /> {CHANNEL_NAME[c]}
              </button>
            ))}
          </div>
          <PreviewCard biz={biz} p={p} c={preview} />
        </div>
      </aside>

      {confirm && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Check before posting">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-xl font-bold">{when === "now" ? "Post this now?" : `Schedule for ${fmtWhen(new Date(at).toISOString())}?`}</h3>
            <p className="mt-1 text-sm text-ink/65">It will be public on:</p>
            <ul className="mt-3 space-y-2">
              {p.channels.map((c) => (
                <li key={c} className="flex items-center gap-2 text-sm font-semibold">
                  <ChannelIcon c={c} /> {CHANNEL_NAME[c]}
                  <span className="font-normal text-ink/60">
                    {c === "whatsapp" ? "— you share it from Posts" : c === "tiktok" ? "— sent to your TikTok inbox" : ""}
                  </span>
                </li>
              ))}
            </ul>
            {p.image && <img src={imgSrc(p.image)} alt="" className="mt-4 max-h-56 rounded-xl" />}
            <p className="mt-4 whitespace-pre-wrap rounded-xl bg-gray-50 p-3 text-sm">{captionFor(p, "facebook")}</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" className="btn-ghost px-5 py-2.5" onClick={() => setConfirm(false)}>
                Back
              </button>
              <button type="button" className="btn-primary px-6 py-2.5" disabled={busy === "publish"} onClick={approve}>
                {busy === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Yes, {when === "now" ? "post it" : "schedule it"}
              </button>
            </div>
          </div>
        </div>
      )}

      <div aria-hidden style={{ position: "fixed", left: -12000, top: 0, pointerEvents: "none" }}>
        <div ref={posterRef} style={{ width: 1080 }}>
          {poster && (
            <DealPoster
              deal={poster.deal}
              bizName={BIZ_DEAL_NAME[biz]}
              imgUrl={poster.deal.image ? `/api/deal-image?b=${biz}&v=${poster.deal.image}` : ""}
              format={poster.format}
              today={today}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d);
  const g = (t: string) => parts.find((x) => x.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour") === "24" ? "00" : g("hour")}:${g("minute")}`;
}

function PreviewCard({ biz, p, c }: { biz: DealBiz; p: MktPost; c: Channel }) {
  const text = captionFor(p, c);
  const name = BIZ_DEAL_NAME[biz];
  return (
    <div className="overflow-hidden rounded-xl border bg-white text-[13px]">
      <div className="flex items-center gap-2 p-2.5">
        <ChannelIcon c={c} />
        <div className="leading-tight">
          <p className="font-bold">{name}</p>
          <p className="text-[11px] text-ink/50">{c === "google" ? "Google Search & Maps" : "Just now"}</p>
        </div>
      </div>
      {c !== "instagram" && c !== "tiktok" && <p className="whitespace-pre-wrap px-3 pb-2">{text || "Your text appears here."}</p>}
      {p.image ? (
        <img src={imgSrc(p.image)} alt="" className="w-full" />
      ) : (
        <div className="grid aspect-square place-items-center bg-gray-100 text-ink/40">No picture</div>
      )}
      {(c === "instagram" || c === "tiktok") && (
        <p className="whitespace-pre-wrap p-3">
          <b>{name.toLowerCase().replace(/\s+/g, "")}</b> {text}
        </p>
      )}
      {c === "google" && p.withLink && <p className="p-3 font-semibold text-[#1a73e8]">Learn more</p>}
    </div>
  );
}

/* ---------------- Posts ---------------- */

function PostList({
  biz,
  posts,
  reload,
  onEdit,
  onCopy,
}: {
  biz: DealBiz;
  posts: Post[] | null;
  reload: () => void;
  onEdit: (p: MktPost) => void;
  onCopy: (p: MktPost) => void;
}) {
  const [busy, setBusy] = useState("");
  if (!posts)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  if (!posts.length) return <div className="card p-8 text-center text-ink/60">No posts yet. Make your first one in “Create post”.</div>;

  const act = async (path: string, p: Post, msg: string) => {
    setBusy(p.id + path);
    try {
      await call(`/mkt/${path}?b=${biz}`, { method: "POST", body: JSON.stringify({ id: p.id }) });
      toast.success(msg);
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };
  const shareWa = async (p: Post) => {
    const text = captionFor(p, "whatsapp");
    try {
      if (p.image) {
        const blob = await (await fetch(imgSrc(p.image))).blob();
        const file = new File([blob], "offer.jpg", { type: "image/jpeg" });
        if (navigator.canShare?.({ files: [file] })) return void (await navigator.share({ files: [file], text }));
      }
      await navigator.clipboard.writeText(text);
      toast.message("Text copied. Download the picture and post both on your WhatsApp Channel.");
      if (p.image) window.open(imgSrc(p.image), "_blank", "noopener");
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    }
  };

  return (
    <ul className="space-y-4">
      {posts.map((p) => {
        const label: Record<string, [string, string]> = {
          draft: ["Draft", "bg-gray-100 text-gray-700"],
          scheduled: [`Scheduled ${p.scheduledAt ? fmtWhen(p.scheduledAt) : ""}`, "bg-amber-50 text-amber-800"],
          publishing: ["Posting…", "bg-blue-50 text-blue-800"],
          done: ["Posted", "bg-emerald-50 text-emerald-800"],
          partial: ["Partly posted", "bg-amber-50 text-amber-800"],
          failed: ["Failed", "bg-red-50 text-red-800"],
        };
        const [st, cls] = label[p.status];
        const visitors = Object.values(p.clicks ?? {}).reduce((a, b) => a + (b ?? 0), 0);
        return (
          <li key={p.id} className="card flex flex-col gap-4 p-4 sm:flex-row">
            {p.image ? (
              <img src={imgSrc(p.image)} alt="" className="h-32 w-32 shrink-0 rounded-xl object-cover" />
            ) : (
              <div className="grid h-32 w-32 shrink-0 place-items-center rounded-xl bg-gray-100 text-xs text-ink/40">Text only</div>
            )}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{st}</span>
                <span className="text-xs text-ink/50">
                  {p.createdAt ? fmtDate(p.createdAt) : ""}
                  {p.approvedBy ? ` · approved by ${p.approvedBy}` : ""}
                </span>
              </div>
              <p className="line-clamp-3 whitespace-pre-wrap text-sm">{p.text}</p>
              <div className="flex flex-wrap gap-2">
                {p.channels.map((c) => {
                  const r = p.results[c];
                  const s = p.stats[c];
                  const v = p.clicks?.[c];
                  return (
                    <div key={c} className="flex items-center gap-2 rounded-xl bg-gray-50 px-2.5 py-1.5 text-xs">
                      <ChannelIcon c={c} size={10} />
                      {!r ? (
                        <span className="text-ink/50">Not sent</span>
                      ) : r.state === "error" ? (
                        <span className="flex items-center gap-1 text-red-700" title={r.error}>
                          <XCircle className="h-3.5 w-3.5" /> {r.error?.slice(0, 60)}
                        </span>
                      ) : r.state === "manual" ? (
                        <button type="button" className="font-semibold text-[#128C7E] underline" onClick={() => shareWa(p)}>
                          Share now
                        </button>
                      ) : r.state === "inbox" && !s?.views ? (
                        <span className="text-ink/70">In your TikTok inbox: tap to post</span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <Stats s={s} />
                          {r.url && (
                            <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-brand" aria-label={`Open on ${CHANNEL_NAME[c]}`}>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </span>
                      )}
                      {v ? <span className="rounded bg-brand/10 px-1.5 font-semibold text-brand">{v} to website</span> : null}
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {["draft", "failed"].includes(p.status) && (
                  <SmallBtn onClick={() => onEdit(p)} icon={<Pencil className="h-3.5 w-3.5" />}>
                    Edit
                  </SmallBtn>
                )}
                {p.status === "partial" && (
                  <SmallBtn
                    busy={busy === p.id + "approve"}
                    onClick={() => window.confirm("Try the failed places again?") && act("approve", p, "Tried again.")}
                    icon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Retry failed
                  </SmallBtn>
                )}
                {p.status === "scheduled" && (
                  <SmallBtn busy={busy === p.id + "cancel"} onClick={() => act("cancel", p, "Back to drafts.")} icon={<X className="h-3.5 w-3.5" />}>
                    Cancel schedule
                  </SmallBtn>
                )}
                {["done", "partial"].includes(p.status) && (
                  <SmallBtn busy={busy === p.id + "refresh"} onClick={() => act("refresh", p, "Results updated.")} icon={<RefreshCw className="h-3.5 w-3.5" />}>
                    Update results
                  </SmallBtn>
                )}
                {p.channels.includes("whatsapp") && p.status !== "draft" && (
                  <SmallBtn onClick={() => shareWa(p)} icon={<Share2 className="h-3.5 w-3.5" />}>
                    WhatsApp
                  </SmallBtn>
                )}
                <SmallBtn onClick={() => onCopy(p)} icon={<Copy className="h-3.5 w-3.5" />}>
                  Copy
                </SmallBtn>
                <SmallBtn
                  danger
                  busy={busy === p.id + "delete"}
                  onClick={() =>
                    window.confirm(
                      p.status === "done" || p.status === "partial"
                        ? "Remove this from the list?\n\nIt stays on Facebook, Google etc. — delete it there if you want it gone."
                        : "Delete this post?",
                    ) && act("delete", p, "Removed.")
                  }
                  icon={<Trash2 className="h-3.5 w-3.5" />}
                >
                  Delete
                </SmallBtn>
              </div>
              {visitors > 0 && <p className="text-xs font-semibold text-brand">{visitors} website visitor{visitors > 1 ? "s" : ""} from this post</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function Stats({ s }: { s?: ChannelStats }) {
  if (!s) return <span className="text-emerald-700">Posted</span>;
  if (s.note && s.reach === undefined && s.views === undefined) return <span className="text-ink/60" title={s.note}>Posted</span>;
  const bits = [
    s.reach !== undefined && `${fmtN(s.reach)} reached`,
    s.views !== undefined && `${fmtN(s.views)} views`,
    s.likes !== undefined && `${fmtN(s.likes)} ♥`,
  ].filter(Boolean);
  return <span className="font-semibold">{bits.join(" · ") || "Posted"}</span>;
}

function SmallBtn({
  onClick,
  icon,
  children,
  danger,
  busy,
}: {
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
  danger?: boolean;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${danger ? "text-red-700 hover:bg-red-50" : "text-ink/75 hover:bg-gray-100"}`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon} {children}
    </button>
  );
}

/* ---------------- Results ---------------- */

type Totals = { posts: number; reach: number; views: number; likes: number; comments: number; shares: number; visitors: number };
type ResultsData = {
  days: number;
  totals: Record<Channel, Totals>;
  posts: (Pick<MktPost, "id" | "text" | "image" | "createdAt" | "channels" | "stats" | "results"> & { clicks: Partial<Record<Channel, number>> })[];
};

function Results({ biz }: { biz: DealBiz }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<ResultsData | null>(null);
  useEffect(() => {
    setData(null);
    call<ResultsData>(`/mkt/results?b=${biz}&days=${days}`)
      .then(setData)
      .catch((e) => toast.error((e as Error).message));
  }, [biz, days]);

  const ranked = useMemo(() => {
    if (!data) return [];
    return data.posts
      .map((p) => {
        const people = Object.values(p.stats).reduce((a, s) => a + (s?.reach ?? s?.views ?? 0), 0);
        const visitors = Object.values(p.clicks).reduce((a, v) => a + (v ?? 0), 0);
        const likes = Object.values(p.stats).reduce((a, s) => a + (s?.likes ?? 0) + (s?.comments ?? 0) + (s?.shares ?? 0), 0);
        return { ...p, people, visitors, likes };
      })
      .sort((a, b) => b.people + b.visitors * 20 - (a.people + a.visitors * 20));
  }, [data]);

  if (!data)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  const used = CHANNELS.filter((c) => data.totals[c].posts > 0);
  const maxPeople = Math.max(1, ...used.map((c) => data.totals[c].reach || data.totals[c].views));
  const all = used.reduce(
    (a, c) => ({ posts: a.posts, people: a.people + (data.totals[c].reach || data.totals[c].views), visitors: a.visitors + data.totals[c].visitors, eng: a.eng + data.totals[c].likes + data.totals[c].comments + data.totals[c].shares }),
    { posts: data.posts.length, people: 0, visitors: 0, eng: 0 },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[7, 30, 90, 365].map((d) => (
          <button key={d} type="button" onClick={() => setDays(d)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${days === d ? "bg-brand text-white" : "bg-white shadow-sm"}`}>
            {d === 365 ? "12 months" : `${d} days`}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Posts", all.posts],
          ["People reached", all.people],
          ["Likes, comments & shares", all.eng],
          ["Website visitors from posts", all.visitors],
        ].map(([l, v]) => (
          <div key={l as string} className="card p-5">
            <p className="text-3xl font-extrabold">{fmtN(v as number)}</p>
            <p className="text-sm text-ink/65">{l}</p>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <h2 className="text-lg">By platform</h2>
        {!used.length ? (
          <p className="mt-2 text-sm text-ink/60">No posts in this period yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {used.map((c) => {
              const t = data.totals[c];
              const people = t.reach || t.views;
              return (
                <li key={c}>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="flex items-center gap-2 font-bold">
                      <ChannelIcon c={c} /> {CHANNEL_NAME[c]}
                      <span className="font-normal text-ink/55">
                        {t.posts} post{t.posts > 1 ? "s" : ""}
                      </span>
                    </span>
                    <span className="text-ink/70">
                      {c === "google" || c === "whatsapp" ? "Views not shared by this platform" : `${fmtN(people)} ${t.reach ? "reached" : "views"}`} · {fmtN(t.likes + t.comments + t.shares)} interactions ·{" "}
                      <b className="text-brand">{fmtN(t.visitors)} to website</b>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-gray-100">
                    <div className="h-full rounded-full" style={{ width: `${(people / maxPeople) * 100}%`, background: COLORS[c] }} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-4 text-xs text-ink/55">
          Reach and views come from Facebook, Instagram and TikTok and update every hour. Google and WhatsApp don't share views per post,
          so for those we count the people who opened the website from the post's link. For Google Search & Maps totals, see Visitors.
        </p>
      </section>

      <section className="card p-5">
        <h2 className="text-lg">Best posts</h2>
        {!ranked.length ? (
          <p className="mt-2 text-sm text-ink/60">Nothing posted in this period.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-ink/50">
                  <th className="py-2">Post</th>
                  <th className="py-2">Where</th>
                  <th className="py-2 text-right">Reached</th>
                  <th className="py-2 text-right">Interactions</th>
                  <th className="py-2 text-right">To website</th>
                </tr>
              </thead>
              <tbody>
                {ranked.slice(0, 20).map((p) => (
                  <tr key={p.id} className="border-t">
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-3">
                        {p.image && <img src={imgSrc(p.image)} alt="" className="h-10 w-10 rounded-lg object-cover" />}
                        <span className="line-clamp-2 max-w-xs">{p.text}</span>
                      </div>
                    </td>
                    <td className="py-2">
                      <span className="flex gap-1">
                        {p.channels.map((c) => (
                          <ChannelIcon key={c} c={c} size={9} />
                        ))}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold">{fmtN(p.people)}</td>
                    <td className="py-2 text-right">{fmtN(p.likes)}</td>
                    <td className="py-2 text-right font-semibold text-brand">{fmtN(p.visitors)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------------- Channels ---------------- */

function ChannelsView({ biz, channels, owner, reload }: { biz: DealBiz; channels: Channels | null; owner: boolean; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!channels)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  const choose = async (pageId: string) => {
    setBusy(true);
    try {
      await call(`/mkt/channels?b=${biz}`, { method: "POST", body: JSON.stringify({ pageId: pageId || null }) });
      toast.success("Saved.");
      reload();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const fb = channels.facebook;
  const Row = ({ c, status, children }: { c: Channel; status: React.ReactNode; children?: React.ReactNode }) => (
    <section className="card space-y-3 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-base font-bold">
          <ChannelIcon c={c} size={18} /> {CHANNEL_NAME[c]}
        </h3>
        {status}
      </div>
      {children}
    </section>
  );
  const On = ({ text }: { text: string }) => (
    <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-800">
      <CheckCircle2 className="h-4 w-4" /> {text}
    </span>
  );
  const Off = ({ text = "Not connected" }: { text?: string }) => (
    <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-700">{text}</span>
  );
  const q = biz === "londis" ? "" : `?b=${biz}`;

  return (
    <div className="space-y-4">
      <Row c="google" status={channels.google.connected ? <On text="Connected" /> : <Off />}>
        {!channels.google.connected && <p className="text-sm text-ink/65">Connect Google once on Londis → Hours & services. It then works for every business on the same Google account.</p>}
      </Row>

      <Row c="facebook" status={fb.connected ? <On text={fb.name} /> : <Off text={fb.configured ? "Choose a page" : "Not set up"} />}>
        {!fb.configured ? (
          <SetupNote platform="Facebook & Instagram" />
        ) : (
          <div className="space-y-3">
            {fb.pages.length > 0 && (
              <label className="block max-w-md">
                <span className="label">Facebook Page for {BIZ_DEAL_NAME[biz]}</span>
                <select className="input" disabled={!owner || busy} value={fb.pages.find((x) => x.name === fb.name)?.id ?? ""} onChange={(e) => choose(e.target.value)}>
                  <option value="">— Not this business —</option>
                  {fb.pages.map((pg) => (
                    <option key={pg.id} value={pg.id}>
                      {pg.name}
                      {pg.ig ? ` (+ Instagram @${pg.ig.username})` : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {owner && (
              <div className="flex flex-wrap gap-2">
                <a href={`/api/admin/social/meta/start${q}`} className="btn-primary px-4 py-2 text-sm">
                  <Plug className="h-4 w-4" /> {fb.pages.length ? "Reconnect Facebook" : "Connect Facebook & Instagram"}
                </a>
                {fb.pages.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost px-4 py-2 text-sm"
                    onClick={async () => {
                      if (!window.confirm("Disconnect Facebook and Instagram for all businesses?")) return;
                      await call(`/social/meta/disconnect`, { method: "POST", body: "{}" }).catch((e) => toast.error((e as Error).message));
                      reload();
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Row>

      <Row c="instagram" status={channels.instagram.connected ? <On text={channels.instagram.name} /> : <Off />}>
        {fb.configured && !channels.instagram.connected && (
          <p className="text-sm text-ink/65">
            Instagram comes with the Facebook Page. Switch the Instagram account to a Business or Creator account and link it to the Page
            (Instagram → Settings → Account type and tools), then reconnect Facebook here.
          </p>
        )}
      </Row>

      <Row c="tiktok" status={channels.tiktok.connected ? <On text={channels.tiktok.name} /> : <Off text={channels.tiktok.configured ? "Not connected" : "Not set up"} />}>
        {!channels.tiktok.configured ? (
          <SetupNote platform="TikTok" />
        ) : (
          <>
            <p className="text-sm text-ink/65">Posts go to your TikTok inbox: open TikTok, add music if you like, and tap Post.</p>
            {owner && (
              <div className="flex flex-wrap gap-2">
                <a href={`/api/admin/social/tiktok/start${q}`} className="btn-primary px-4 py-2 text-sm">
                  <Plug className="h-4 w-4" /> {channels.tiktok.connected ? "Reconnect" : "Connect TikTok"}
                </a>
                {channels.tiktok.connected && (
                  <button
                    type="button"
                    className="btn-ghost px-4 py-2 text-sm"
                    onClick={async () => {
                      if (!window.confirm("Disconnect TikTok for this business?")) return;
                      await call(`/social/tiktok/disconnect?b=${biz}`, { method: "POST", body: "{}" }).catch((e) => toast.error((e as Error).message));
                      reload();
                    }}
                  >
                    Disconnect
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </Row>

      <Row c="whatsapp" status={<On text="Share from your phone" />}>
        <p className="text-sm text-ink/65">
          WhatsApp Channels can't be posted to automatically. Tick WhatsApp on a post, then press “Share now” in Posts on your phone: it opens
          WhatsApp with the picture and text ready.
        </p>
      </Row>
      {!owner && <p className="text-sm text-ink/55">Only the owner can connect or change accounts.</p>}
    </div>
  );
}

function SetupNote({ platform }: { platform: string }) {
  return (
    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      {platform} needs a one-time app set-up by the owner (about 15 minutes). Ask Claude to walk you through it, then the Connect
      button appears here.
    </p>
  );
}
