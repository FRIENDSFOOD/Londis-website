import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ImagePlus, Loader2, Plus, Save, Trash2, Undo2 } from "lucide-react";
import {
  BUSINESSES,
  FEATURE_ICONS,
  SOCIAL_LABELS,
  defaultContent,
  validateBizSettings,
  type BizContent,
  type BizId,
  type BizSettings,
  type L,
  type Lang,
} from "@/config/businesses";
import { ADMIN_API, call, confirmDelete, fmtDate, withBiz } from "./api";

type Sync = { ok: boolean; at: string; error?: string } | null;

/** Admin → Website content: every piece of text, the hero photo, address, social links and the Google description. */

const LANG_LABEL: Record<Lang, string> = { en: "English", ta: "தமிழ் (Tamil)", si: "සිංහල (Sinhala)" };

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-6 md:p-8">
      <h2 className="text-xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink/70">{hint}</p>}
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  );
}

/** One piece of text in each of the site's languages. English is required; others fall back to English. */
function LText({
  label,
  value,
  langs,
  onChange,
  long,
  max,
}: {
  label: string;
  value: L;
  langs: Lang[];
  onChange: (v: L) => void;
  long?: boolean;
  max: number;
}) {
  const order: Lang[] = ["en", ...langs.filter((l) => l !== "en")];
  return (
    <fieldset className="space-y-2">
      <legend className="label">{label}</legend>
      {order.map((l) => {
        const props = {
          className: "input",
          lang: l,
          maxLength: max,
          value: value[l] ?? "",
          placeholder: l === "en" ? "" : "Optional — English is shown if empty",
          onChange: (e: { target: { value: string } }) => onChange({ ...value, [l]: e.target.value }),
        };
        return (
          <label key={l} className="block">
            {order.length > 1 && <span className="mb-1 block text-xs font-semibold text-ink/60">{LANG_LABEL[l]}</span>}
            {long ? <textarea rows={4} {...props} /> : <input {...props} />}
          </label>
        );
      })}
    </fieldset>
  );
}

function Mover({ i, n, move, remove }: { i: number; n: number; move: (d: -1 | 1) => void; remove: () => void }) {
  return (
    <div className="flex gap-1">
      <button type="button" className="btn-ghost px-2 py-1.5" disabled={i === 0} onClick={() => move(-1)} aria-label="Move up">
        <ArrowUp className="h-4 w-4" />
      </button>
      <button type="button" className="btn-ghost px-2 py-1.5" disabled={i === n - 1} onClick={() => move(1)} aria-label="Move down">
        <ArrowDown className="h-4 w-4" />
      </button>
      <button type="button" className="btn-ghost px-2 py-1.5 text-red-700" onClick={remove} aria-label="Remove">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

const swap = <T,>(a: T[], i: number, d: -1 | 1) => {
  const j = i + d;
  if (j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
};

/** Resize in the browser to 1920px wide WebP (falls back to JPEG on browsers without WebP encoding). */
async function toHeroBlob(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1920 / bmp.width);
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  for (const [type, q] of [
    ["image/webp", 0.78],
    ["image/webp", 0.6],
    ["image/jpeg", 0.75],
  ] as const) {
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, type, q));
    if (blob && blob.type === type && blob.size <= 1_400_000) return blob;
  }
  throw new Error("Couldn't make that photo small enough — try a smaller one");
}

export default function BizContentEditor({ biz }: { biz: BizId }) {
  const b = BUSINESSES[biz];
  const langs = b.languages;
  const [s, setS] = useState<BizSettings | null>(null);
  const [last, setLast] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setS(null);
    setDirty(false);
    call<{ data: BizSettings; updatedAt: string | null; updatedBy: string | null }>(`/biz?b=${biz}`)
      .then((r) => {
        setS({ ...r.data, content: r.data.content ?? defaultContent(biz) });
        setLast({ at: r.updatedAt, by: r.updatedBy });
      })
      .catch((e: Error) => toast.error(e.message));
  }, [biz]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!s?.content)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );
  const c = s.content;

  const edit = (fn: (d: BizContent) => void) => {
    setS((cur) => {
      if (!cur?.content) return cur;
      const next = structuredClone(cur);
      fn(next.content!);
      return next;
    });
    setDirty(true);
  };

  const save = async () => {
    const checked = validateBizSettings(s);
    if (!checked.ok) return toast.error(checked.error);
    setSaving(true);
    try {
      const r = await call<{ updatedAt: string; updatedBy: string; data: BizSettings; google?: Sync }>(`/biz?b=${biz}`, {
        method: "PUT",
        body: JSON.stringify(checked.value),
      });
      setS({ ...r.data, content: r.data.content ?? defaultContent(biz) });
      setLast({ at: r.updatedAt, by: r.updatedBy });
      setDirty(false);
      if (r.google && !r.google.ok) toast.warning(`Saved on the website, but Google wasn't updated: ${r.google.error}`);
      else toast.success("Saved — the website shows it within a minute.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast.error("Choose a photo");
    setUploading(true);
    try {
      const blob = await toHeroBlob(file);
      const res = await fetch(`${ADMIN_API}${withBiz(`/biz-media?b=${biz}`)}`, {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": blob.type },
        body: blob,
      });
      const body = (await res.json().catch(() => null)) as { version?: string; error?: string } | null;
      if (!res.ok || !body?.version) throw new Error(body?.error || `Upload failed (${res.status})`);
      edit((d) => void (d.heroImage = body.version!));
      toast.success("Photo uploaded — press Save to put it on the website.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const reset = () => {
    if (!confirm("Put all website text back to how it started? (Not saved until you press Save.)")) return;
    setS((cur) => (cur ? { ...cur, content: { ...defaultContent(biz), heroImage: cur.content?.heroImage ?? "" } } : cur));
    setDirty(true);
  };

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Website content</h1>
          <p className="mt-1 text-sm text-ink/70">
            {last.at ? `Last saved ${fmtDate(last.at)} by ${last.by}` : "Showing the starting text — nothing saved yet."}
          </p>
        </div>
        <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={reset}>
          <Undo2 className="h-4 w-4" /> Reset text
        </button>
      </div>

      <Card title="Main photo" hint="The big photo at the top of the website. Landscape photos work best; it's resized automatically.">
        <div className="overflow-hidden rounded-2xl bg-gray-100">
          {c.heroImage ? (
            <img
              src={`/api/biz-media?b=${biz}&v=${c.heroImage}`}
              alt="Current main photo"
              className="aspect-[16/7] w-full object-cover"
            />
          ) : (
            biz === "nrp" ? (
              <img src="/sites/nrp/hero/paddy-1280.webp" alt="Built-in main photo" className="aspect-[16/7] w-full object-cover" />
            ) : (
              <div className="grid aspect-[16/7] place-items-center text-sm text-ink/60">Using the built-in design (no photo)</div>
            )
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => upload(e.target.files?.[0])}
          />
          <button type="button" className="btn-primary px-4 py-2 text-sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Upload new photo
          </button>
          {c.heroImage && (
            <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => window.confirm("Remove your uploaded photo and use the built-in one?") && edit((d) => void (d.heroImage = ""))}>
              Use the built-in photo
            </button>
          )}
        </div>
      </Card>

      <Card title="Top of the page">
        <LText label="Slogan (short, catchy line)" value={c.slogan} langs={langs} max={90} onChange={(v) => edit((d) => void (d.slogan = v))} />
        <LText label="Tagline (under the name)" value={c.tagline} langs={langs} max={120} onChange={(v) => edit((d) => void (d.tagline = v))} />
        <label className="block">
          <span className="label">Small line under the name (e.g. family name)</span>
          <input className="input" maxLength={60} value={c.subName} onChange={(e) => edit((d) => void (d.subName = e.target.value))} />
        </label>
      </Card>

      <Card title="About us">
        <LText label="About text" value={c.about} langs={langs} long max={1200} onChange={(v) => edit((d) => void (d.about = v))} />
      </Card>

      <Card title="Why choose us" hint="Up to 8 short reasons with an icon.">
        <LText
          label="Section heading"
          value={c.featuresTitle}
          langs={langs}
          max={80}
          onChange={(v) => edit((d) => void (d.featuresTitle = v))}
        />
        {c.features.map((f, i) => (
          <div key={i} className="space-y-3 rounded-2xl border border-black/10 p-4">
            <div className="flex items-center justify-between gap-2">
              <select
                className="input w-auto"
                value={f.icon}
                aria-label="Icon"
                onChange={(e) => edit((d) => void (d.features[i].icon = e.target.value))}
              >
                {FEATURE_ICONS.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
              <Mover
                i={i}
                n={c.features.length}
                move={(dir) => edit((d) => swap(d.features, i, dir))}
                remove={() => confirmDelete(`the reason "${f.title.en || "untitled"}"`) && edit((d) => void d.features.splice(i, 1))}
              />
            </div>
            <LText label="Title" value={f.title} langs={langs} max={60} onChange={(v) => edit((d) => void (d.features[i].title = v))} />
            <LText label="Text" value={f.text} langs={langs} max={240} onChange={(v) => edit((d) => void (d.features[i].text = v))} />
          </div>
        ))}
        {c.features.length < 8 && (
          <button
            type="button"
            className="btn-ghost px-4 py-2 text-sm"
            onClick={() => edit((d) => void d.features.push({ icon: "star", title: { en: "" }, text: { en: "" } }))}
          >
            <Plus className="h-4 w-4" /> Add a reason
          </button>
        )}
      </Card>

      {(b.steps || c.steps.length > 0) && (
        <Card title="How to order" hint="Up to 6 steps. Remove them all to hide the section.">
          {c.steps.map((x, i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-black/10 p-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-bold">Step {i + 1}</span>
                <Mover
                  i={i}
                  n={c.steps.length}
                  move={(dir) => edit((d) => swap(d.steps, i, dir))}
                  remove={() => confirmDelete(`step ${i + 1}`) && edit((d) => void d.steps.splice(i, 1))}
                />
              </div>
              <LText label="Title" value={x.title} langs={langs} max={80} onChange={(v) => edit((d) => void (d.steps[i].title = v))} />
              <LText label="Text" value={x.text} langs={langs} max={240} onChange={(v) => edit((d) => void (d.steps[i].text = v))} />
            </div>
          ))}
          {c.steps.length < 6 && (
            <button
              type="button"
              className="btn-ghost px-4 py-2 text-sm"
              onClick={() => edit((d) => void d.steps.push({ title: { en: "" }, text: { en: "" } }))}
            >
              <Plus className="h-4 w-4" /> Add a step
            </button>
          )}
        </Card>
      )}

      {b.safety && (
        <Card title="Safety note">
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={c.showSafety} onChange={(e) => edit((d) => void (d.showSafety = e.target.checked))} />
            Show the safety note on the website
          </label>
          {c.showSafety && (
            <LText label="Safety text" value={c.safety} langs={langs} long max={400} onChange={(v) => edit((d) => void (d.safety = v))} />
          )}
        </Card>
      )}

      <Card title="WhatsApp" hint="The message that's already typed when a customer taps WhatsApp.">
        <LText label="Starting message" value={c.waText} langs={langs} max={160} onChange={(v) => edit((d) => void (d.waText = v))} />
      </Card>

      <Card title="Address" hint="Shown on the website and given to Google. Change the Google Maps pin in your Google profile.">
        {c.address.lines.map((l, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="input"
              maxLength={80}
              value={l}
              aria-label={`Address line ${i + 1}`}
              onChange={(e) => edit((d) => void (d.address.lines[i] = e.target.value))}
            />
            {c.address.lines.length > 1 && (
              <button
                type="button"
                className="btn-ghost px-2 text-red-700"
                aria-label="Remove line"
                onClick={() => confirmDelete("this address line") && edit((d) => void d.address.lines.splice(i, 1))}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {c.address.lines.length < 4 && (
          <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={() => edit((d) => void d.address.lines.push(""))}>
            <Plus className="h-4 w-4" /> Add a line
          </button>
        )}
        <label className="block max-w-xs">
          <span className="label">Postcode</span>
          <input className="input" maxLength={20} value={c.address.postcode} onChange={(e) => edit((d) => void (d.address.postcode = e.target.value))} />
        </label>
      </Card>

      <Card title="Social media" hint="Links shown on the website (and given to Google). Up to 6.">
        {c.socials.map((x, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <select
              className="input w-auto"
              value={x.label}
              aria-label="Network"
              onChange={(e) => edit((d) => void (d.socials[i].label = e.target.value))}
            >
              {SOCIAL_LABELS.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <input
              className="input min-w-0 flex-1"
              placeholder="https://"
              maxLength={300}
              value={x.url}
              onChange={(e) => edit((d) => void (d.socials[i].url = e.target.value))}
            />
            <button
              type="button"
              className="btn-ghost px-2 text-red-700"
              aria-label="Remove link"
              onClick={() => confirmDelete(`the ${x.label} link`) && edit((d) => void d.socials.splice(i, 1))}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {c.socials.length < 6 && (
          <button
            type="button"
            className="btn-ghost px-4 py-2 text-sm"
            onClick={() => edit((d) => void d.socials.push({ label: "Facebook", url: "" }))}
          >
            <Plus className="h-4 w-4" /> Add a link
          </button>
        )}
      </Card>

      <Card
        title="Google profile description"
        hint="The 'From the business' text on Google. Sent to Google when you save (only if it changed). Leave empty to keep Google's current one. Max 750 characters, no links or phone numbers."
      >
        <textarea
          className="input"
          rows={6}
          maxLength={750}
          value={c.googleDescription}
          onChange={(e) => edit((d) => void (d.googleDescription = e.target.value))}
        />
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink/60">
          <span>{c.googleDescription.length} / 750</span>
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-sm"
            onClick={() =>
              edit(
                (d) =>
                  void (d.googleDescription = langs
                    .map((l) => d.about[l])
                    .filter(Boolean)
                    .join("\n\n")
                    .slice(0, 750)),
              )
            }
          >
            Copy from About text
          </button>
        </div>
      </Card>

      <div className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 px-4 lg:bottom-6 lg:left-auto lg:right-8 lg:px-0">
        <button
          type="button"
          onClick={save}
          disabled={!dirty || saving}
          className="btn-primary w-full justify-center px-6 py-3 shadow-lg disabled:opacity-60 lg:w-auto"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {dirty ? "Save changes" : "Saved"}
        </button>
      </div>
    </div>
  );
}
