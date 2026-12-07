import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { toPng } from "html-to-image";
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Palette,
  Pencil,
  Plus,
  Save,
  Share2,
  Sparkles,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import DealPoster, { type PosterFormat } from "../../components/deals/DealPoster";
import {
  BADGES,
  BIZ_DEAL_NAME,
  DECORATIONS,
  isLive,
  newDeal,
  TEMPLATES,
  THEMES,
  TITLE_PRESETS,
  ukDate,
  ukToday,
  bannedWord,
  type Deal,
  type DealBiz,
} from "../../config/deals";
import { ADMIN_API, call } from "./api";

/** Admin: deals & promotions, with ready-made poster templates and downloads. */

type Loaded = { deals: Deal[]; updatedAt: string; updatedBy: string; today: string };

const imgUrl = (biz: DealBiz, d: Deal) => (d.image ? `/api/deal-image?b=${biz}&v=${d.image}` : "");

/** One-tap starting points. */
const STARTERS: { name: string; set: Partial<Deal> }[] = [
  { name: "Mega deal", set: { title: "MEGA DEAL", template: "burst", decoration: "rays", badgeShape: "burst", ...THEMES[0] } },
  { name: "2 for £2", set: { title: "SPECIAL DEAL", price: "2 for £2", priceNote: "Mix & match", template: "split", decoration: "none", ...THEMES[4] } },
  { name: "One day only", set: { title: "ONE DAY DEAL", template: "banner", decoration: "none", badgeShape: "burst", ...THEMES[5] } },
  { name: "Christmas", set: { title: "Merry Christmas", template: "burst", decoration: "lights", badgeShape: "diamond", ...THEMES[0] } },
  { name: "Meal deal", set: { title: "MEAL DEAL", template: "split", decoration: "none", priceNote: "Main + snack + drink", ...THEMES[1] } },
  { name: "Price drop", set: { title: "PRICE DROP", template: "tag", decoration: "none", ...THEMES[3] } },
  { name: "Black Friday", set: { title: "Black Friday", template: "burst", decoration: "stars", badgeShape: "circle", ...THEMES[5] } },
  { name: "New in", set: { title: "NEW IN", sticker: "NEW", template: "burst", decoration: "confetti", badgeShape: "circle", ...THEMES[6] } },
];

const SIZES: Record<PosterFormat, { w: number; h: number; label: string; hint: string }> = {
  square: { w: 1080, h: 1080, label: "Square", hint: "Facebook, Instagram, WhatsApp" },
  portrait: { w: 1080, h: 1350, label: "Portrait", hint: "Instagram feed, shop window (A4)" },
  story: { w: 1080, h: 1920, label: "Story", hint: "WhatsApp status, Instagram story" },
};

function status(d: Deal, today: string) {
  if (!d.active) return { label: "Hidden", cls: "bg-gray-100 text-gray-700" };
  if (d.validTo && d.validTo < today) return { label: "Ended", cls: "bg-red-50 text-red-800" };
  if (d.validFrom && d.validFrom > today) return { label: `Starts ${ukDate(d.validFrom)}`, cls: "bg-amber-50 text-amber-800" };
  return { label: "Live now", cls: "bg-emerald-50 text-emerald-800" };
}

async function toUploadBlob(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const webp = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/webp", 0.9));
  if (webp && webp.type === "image/webp") return webp;
  const png = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png"));
  if (!png) throw new Error("Could not read that photo");
  return png;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink/55">{hint}</span>}
    </label>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-5">
      <h3 className="flex items-center gap-2 text-base font-bold">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand/10 text-brand">{icon}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${on ? "bg-brand text-white" : "bg-gray-100 text-ink/80 hover:bg-gray-200"}`}
  >
    {children}
  </button>
);

export default function DealsEditor({ biz }: { biz: DealBiz }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [format, setFormat] = useState<PosterFormat>("square");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState<{ deal: Deal; format: PosterFormat } | null>(null);
  const bizName = BIZ_DEAL_NAME[biz];
  const today = data?.today ?? ukToday();

  useEffect(() => {
    setData(null);
    setEditing(null);
    call<Loaded>(`/deals?b=${biz}`)
      .then((r) => {
        setData(r);
        setDeals(r.deals);
        setDirty(false);
      })
      .catch((e) => setError((e as Error).message));
  }, [biz]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const deal = deals.find((d) => d.id === editing) ?? null;
  const set = (patch: Partial<Deal>) => {
    setDeals((all) => all.map((d) => (d.id === editing ? { ...d, ...patch } : d)));
    setDirty(true);
  };
  const warning = useMemo(() => {
    if (!deal) return null;
    for (const k of ["title", "productName", "size", "price", "priceNote", "description", "terms", "sticker"] as const) {
      const w = bannedWord(deal[k]);
      if (w) return `Tobacco and vape products can't be advertised online in the UK ("${w}"). This deal can't be saved.`;
    }
    return null;
  }, [deal]);

  const save = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const r = await call<Loaded>(`/deals?b=${biz}`, {
        method: "PUT",
        body: JSON.stringify({ deals: deals.map((d) => ({ ...d, updatedAt: d.updatedAt || now })) }),
      });
      setData(r);
      setDeals(r.deals);
      setDirty(false);
      toast.success("Saved — live deals show on the website within a minute.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const add = (preset?: Partial<Deal>) => {
    const d = { ...newDeal(biz), ...preset };
    setDeals((all) => [d, ...all]);
    setEditing(d.id);
    setDirty(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const duplicate = (d: Deal) => {
    const copy = { ...d, id: newDeal(biz).id, active: false, updatedAt: "" };
    setDeals((all) => {
      const i = all.findIndex((x) => x.id === d.id);
      return [...all.slice(0, i + 1), copy, ...all.slice(i + 1)];
    });
    setEditing(copy.id);
    setDirty(true);
    toast.message("Copy made (hidden until you switch it on).");
  };
  const remove = (d: Deal) => {
    if (!window.confirm(`Delete "${d.title}${d.productName ? ` – ${d.productName}` : ""}"?\n\nIt's removed when you press Save.`)) return;
    setDeals((all) => all.filter((x) => x.id !== d.id));
    if (editing === d.id) setEditing(null);
    setDirty(true);
  };
  const move = (i: number, by: number) => {
    setDeals((all) => {
      const j = i + by;
      if (j < 0 || j >= all.length) return all;
      const next = [...all];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDirty(true);
  };

  const upload = async (file: File | undefined) => {
    if (!file || !deal) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose a photo");
    setBusy("upload");
    try {
      const blob = await toUploadBlob(file);
      const res = await fetch(`${ADMIN_API}/deal-image?b=${biz}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": blob.type },
        body: blob,
      });
      const body = (await res.json().catch(() => null)) as { image?: string; error?: string } | null;
      if (!res.ok || !body?.image) throw new Error(body?.error || `Upload failed (${res.status})`);
      set({ image: body.image });
      toast.success("Photo added — press Save to keep it.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy("");
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  /** Draws the poster at full size off-screen and turns it into a PNG. */
  const render = async (d: Deal, f: PosterFormat) => {
    setExporting({ deal: d, format: f });
    await new Promise((r) => setTimeout(r, 350));
    const node = exportRef.current?.firstElementChild as HTMLElement | null;
    if (!node) throw new Error("Couldn't draw the poster");
    const { w, h } = SIZES[f];
    await document.fonts.ready;
    const url = await toPng(node, { width: w, height: h, pixelRatio: 1, cacheBust: false, backgroundColor: "#ffffff" });
    setExporting(null);
    return url;
  };
  const fileName = (d: Deal, f: PosterFormat) =>
    `${biz}-${(d.title + " " + d.productName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50)}-${f}.png`;

  const download = async (d: Deal, f: PosterFormat) => {
    setBusy(`dl-${f}`);
    try {
      const url = await render(d, f);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName(d, f);
      a.click();
    } catch (e) {
      setExporting(null);
      toast.error((e as Error).message || "Couldn't make the poster");
    } finally {
      setBusy("");
    }
  };
  const share = async (d: Deal, f: PosterFormat) => {
    setBusy(`share`);
    try {
      const url = await render(d, f);
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], fileName(d, f), { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: d.title });
      else toast.message("Sharing isn't available on this device — use Download instead.");
    } catch (e) {
      setExporting(null);
      if ((e as Error).name !== "AbortError") toast.error((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  if (error) return <div className="card p-6 text-red-800">{error}</div>;
  if (!data)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );

  const liveCount = deals.filter((d) => isLive(d, today)).length;

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Deals & posters</h1>
          <p className="mt-1 text-sm text-ink/70">
            {liveCount} live on the {bizName} website · {deals.length} in total. Deals show from their start date and disappear
            after their end date.
          </p>
        </div>
        <button type="button" className="btn-primary px-5 py-2.5" onClick={() => add()}>
          <Plus className="h-4 w-4" /> New deal
        </button>
      </div>

      {!deal && (
        <section className="card p-5">
          <h2 className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-[#F29100]" /> Start from a ready-made design
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {STARTERS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => add(s.set)}
                className="rounded-xl border-2 px-3.5 py-2 text-sm font-bold text-white shadow-sm transition hover:-translate-y-0.5"
                style={{ background: s.set.bg, borderColor: s.set.accent }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {deal && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl">Edit deal</h2>
              <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => setEditing(null)}>
                <X className="h-4 w-4" /> Close editor
              </button>
            </div>
            {warning && <p className="rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-800">{warning}</p>}

            <Section icon={<Tag className="h-4 w-4" />} title="Title">
              <div className="flex flex-wrap gap-1.5">
                {TITLE_PRESETS.map((t) => (
                  <Chip key={t} on={deal.title === t} onClick={() => set({ title: t })}>
                    {t}
                  </Chip>
                ))}
              </div>
              <Field label="Or type your own title" hint="Up to 40 characters">
                <input className="input" maxLength={40} value={deal.title} onChange={(e) => set({ title: e.target.value })} />
              </Field>
            </Section>

            <Section icon={<ImagePlus className="h-4 w-4" />} title="Product">
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border bg-white">
                  {deal.image ? (
                    <img src={imgUrl(biz, deal)} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <ImagePlus className="h-8 w-8 text-ink/30" />
                  )}
                </div>
                <div className="space-y-2">
                  <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-primary px-4 py-2 text-sm" disabled={busy === "upload"} onClick={() => fileRef.current?.click()}>
                      {busy === "upload" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                      {deal.image ? "Change photo" : "Add product photo"}
                    </button>
                    {deal.image && (
                      <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => set({ image: "" })}>
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-ink/55">Best: a packshot on a white or see-through (PNG) background.</p>
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input type="checkbox" checked={deal.whitePanel} onChange={(e) => set({ whitePanel: e.target.checked })} />
                    Put the product on a white card
                  </label>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Product name">
                  <input className="input" maxLength={80} value={deal.productName} onChange={(e) => set({ productName: e.target.value })} />
                </Field>
                <Field label="Size / pack" hint="e.g. 4x568ml, 250ml, 1kg">
                  <input className="input" maxLength={40} value={deal.size} onChange={(e) => set({ size: e.target.value })} />
                </Field>
              </div>
              <Field label="Description (optional)">
                <textarea className="input" rows={2} maxLength={300} value={deal.description} onChange={(e) => set({ description: e.target.value })} />
              </Field>
            </Section>

            <Section icon={<span className="text-sm font-black">£</span>} title="Price">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Price / offer" hint="e.g. £6.80 or 2 for £2">
                  <input className="input text-lg font-bold" maxLength={24} value={deal.price} onChange={(e) => set({ price: e.target.value })} />
                </Field>
                <Field label="Under the price" hint="e.g. Each, Mix & match">
                  <input className="input" maxLength={30} value={deal.priceNote} onChange={(e) => set({ priceNote: e.target.value })} />
                </Field>
                <Field label="Was (optional)" hint="Shown crossed out">
                  <input className="input" maxLength={20} value={deal.wasPrice} onChange={(e) => set({ wasPrice: e.target.value })} />
                </Field>
              </div>
              <Field label="Sticker (optional)" hint="Round badge, e.g. NEW, HALF PRICE, -30%">
                <input className="input" maxLength={12} value={deal.sticker} onChange={(e) => set({ sticker: e.target.value })} />
              </Field>
            </Section>

            <Section icon={<CalendarDays className="h-4 w-4" />} title="When">
              <div className="flex flex-wrap gap-2">
                <Chip on={false} onClick={() => set({ validFrom: today, validTo: today })}>
                  Today only
                </Chip>
                <Chip on={false} onClick={() => set({ validFrom: today, validTo: addDays(today, 6) })}>
                  This week
                </Chip>
                <Chip on={false} onClick={() => set({ validFrom: weekendStart(today), validTo: addDays(weekendStart(today), 2) })}>
                  This weekend
                </Chip>
                <Chip on={false} onClick={() => set({ validFrom: today, validTo: addDays(today, 29) })}>
                  30 days
                </Chip>
                <Chip on={false} onClick={() => set({ validFrom: "", validTo: "" })}>
                  No end date
                </Chip>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Starts" hint="Empty = straight away">
                  <input type="date" className="input" value={deal.validFrom} onChange={(e) => set({ validFrom: e.target.value })} />
                </Field>
                <Field label="Ends (last day)" hint="Shown as “Offer valid until …”">
                  <input type="date" className="input" value={deal.validTo} onChange={(e) => set({ validTo: e.target.value })} />
                </Field>
              </div>
              <Field label="Small print">
                <input className="input" maxLength={200} value={deal.terms} onChange={(e) => set({ terms: e.target.value })} />
              </Field>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={deal.ageRestricted} onChange={(e) => set({ ageRestricted: e.target.checked })} />
                Alcohol or age-restricted (adds “18+ only. Challenge 25.”)
              </label>
            </Section>

            <Section icon={<Palette className="h-4 w-4" />} title="Design">
              <div>
                <span className="label">Template</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => set({ template: t.id })}
                      className={`overflow-hidden rounded-xl border-2 text-left transition ${deal.template === t.id ? "border-brand ring-2 ring-brand/30" : "border-transparent hover:border-gray-300"}`}
                    >
                      <DealPoster deal={{ ...deal, template: t.id }} bizName={bizName} imgUrl={imgUrl(biz, deal)} today={today} />
                      <span className="block px-2 pb-2 pt-1.5 text-sm font-bold">{t.name}</span>
                      <span className="block px-2 pb-2 text-xs text-ink/60">{t.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label">Colours</span>
                <div className="flex flex-wrap gap-2">
                  {THEMES.map((t) => (
                    <button
                      key={t.name}
                      type="button"
                      title={t.name}
                      aria-label={t.name}
                      onClick={() => set({ bg: t.bg, bg2: t.bg2, accent: t.accent, accentText: t.accentText })}
                      className={`h-10 w-10 rounded-full border-4 shadow ${deal.bg === t.bg && deal.accent === t.accent ? "ring-2 ring-brand ring-offset-2" : ""}`}
                      style={{ background: `linear-gradient(135deg, ${t.bg} 55%, ${t.bg2})`, borderColor: t.accent }}
                    />
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ["bg", "Background"],
                      ["bg2", "Background 2"],
                      ["accent", "Price badge"],
                      ["accentText", "Price text"],
                    ] as const
                  ).map(([k, l]) => (
                    <label key={k} className="flex items-center gap-2 rounded-xl bg-gray-50 p-2 text-sm font-semibold">
                      <input type="color" value={deal[k].toLowerCase()} onChange={(e) => set({ [k]: e.target.value.toUpperCase() })} className="h-8 w-10 shrink-0 cursor-pointer rounded border-0 bg-transparent" />
                      {l}
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <span className="label">Price badge</span>
                  <div className="flex flex-wrap gap-1.5">
                    {BADGES.map((b) => (
                      <Chip key={b.id} on={deal.badgeShape === b.id} onClick={() => set({ badgeShape: b.id })}>
                        {b.name}
                      </Chip>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="label">Decoration</span>
                  <div className="flex flex-wrap gap-1.5">
                    {DECORATIONS.map((b) => (
                      <Chip key={b.id} on={deal.decoration === b.id} onClick={() => set({ decoration: b.id })}>
                        {b.name}
                      </Chip>
                    ))}
                  </div>
                </div>
              </div>
            </Section>
          </div>

          <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
            <div className="card space-y-4 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${status(deal, today).cls}`}>{status(deal, today).label}</span>
                <label className="flex items-center gap-2 text-sm font-semibold">
                  <input type="checkbox" checked={deal.active} onChange={(e) => set({ active: e.target.checked })} />
                  Show on website
                </label>
              </div>
              <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
                {(Object.keys(SIZES) as PosterFormat[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormat(f)}
                    className={`flex-1 rounded-lg py-1.5 text-sm font-semibold ${format === f ? "bg-white shadow" : "text-ink/60"}`}
                  >
                    {SIZES[f].label}
                  </button>
                ))}
              </div>
              <div className={`mx-auto overflow-hidden rounded-xl shadow-lg ${format === "story" ? "max-w-[260px]" : format === "portrait" ? "max-w-[340px]" : ""}`}>
                <DealPoster deal={deal} bizName={bizName} imgUrl={imgUrl(biz, deal)} format={format} today={today} />
              </div>
              <p className="text-center text-xs text-ink/55">
                {SIZES[format].w} × {SIZES[format].h} px · {SIZES[format].hint}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn-primary flex-1 px-4 py-2.5 text-sm" disabled={!!busy} onClick={() => download(deal, format)}>
                  {busy.startsWith("dl") ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Download poster
                </button>
                <button type="button" className="btn-ghost px-4 py-2.5 text-sm" disabled={!!busy} onClick={() => share(deal, format)}>
                  <Share2 className="h-4 w-4" /> Share
                </button>
              </div>
              {dirty && <p className="text-center text-xs font-semibold text-amber-700">Press Save to put changes on the website.</p>}
            </div>
          </aside>
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg">All deals</h2>
        {deals.length === 0 ? (
          <div className="card p-8 text-center text-ink/60">No deals yet. Press “New deal” or pick a ready-made design above.</div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {deals.map((d, i) => {
              const st = status(d, today);
              return (
                <li key={d.id} className={`card overflow-hidden p-0 ${editing === d.id ? "ring-2 ring-brand" : ""}`}>
                  <button type="button" className="block w-full" onClick={() => setEditing(d.id)} aria-label={`Edit ${d.title}`}>
                    <DealPoster deal={d} bizName={bizName} imgUrl={imgUrl(biz, d)} today={today} />
                  </button>
                  <div className="space-y-2 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-bold">{d.title}</p>
                        <p className="truncate text-sm text-ink/65">
                          {[d.productName, d.price].filter(Boolean).join(" · ") || "—"}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.cls}`}>{st.label}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <IconBtn label="Edit" onClick={() => setEditing(d.id)}>
                        <Pencil className="h-4 w-4" />
                      </IconBtn>
                      <IconBtn
                        label={d.active ? "Hide from website" : "Show on website"}
                        onClick={() => {
                          setDeals((all) => all.map((x) => (x.id === d.id ? { ...x, active: !x.active } : x)));
                          setDirty(true);
                        }}
                      >
                        {d.active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </IconBtn>
                      <IconBtn label="Duplicate" onClick={() => duplicate(d)}>
                        <Copy className="h-4 w-4" />
                      </IconBtn>
                      <IconBtn label="Download square poster" onClick={() => download(d, "square")}>
                        <Download className="h-4 w-4" />
                      </IconBtn>
                      <IconBtn label="Move earlier" onClick={() => move(i, -1)} disabled={i === 0}>
                        <ArrowUp className="h-4 w-4" />
                      </IconBtn>
                      <IconBtn label="Move later" onClick={() => move(i, 1)} disabled={i === deals.length - 1}>
                        <ArrowDown className="h-4 w-4" />
                      </IconBtn>
                      <IconBtn label="Delete" danger onClick={() => remove(d)}>
                        <Trash2 className="h-4 w-4" />
                      </IconBtn>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {dirty && (
        <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-auto lg:right-8">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-[#0B0D0C] px-4 py-3 text-white shadow-2xl">
            <span className="text-sm font-semibold">Unsaved changes</span>
            <button type="button" className="btn-primary px-5 py-2" disabled={saving || !!warning} onClick={save}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
            </button>
          </div>
        </div>
      )}

      {/* Off-screen full-size poster used for downloads */}
      <div aria-hidden style={{ position: "fixed", left: -12000, top: 0, pointerEvents: "none" }}>
        <div ref={exportRef} style={{ width: 1080 }}>
          {exporting && (
            <DealPoster deal={exporting.deal} bizName={bizName} imgUrl={imgUrl(biz, exporting.deal)} format={exporting.format} today={today} />
          )}
        </div>
      </div>
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  children,
  danger,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-lg transition disabled:opacity-30 ${danger ? "text-red-700 hover:bg-red-50" : "text-ink/70 hover:bg-gray-100"}`}
    >
      {children}
    </button>
  );
}

function addDays(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** The coming Friday (or today if it's Fri–Sun). */
function weekendStart(iso: string) {
  const day = new Date(`${iso}T12:00:00Z`).getUTCDay();
  if (day === 5 || day === 6 || day === 0) return day === 5 ? iso : addDays(iso, day === 6 ? -1 : -2);
  return addDays(iso, 5 - day);
}
