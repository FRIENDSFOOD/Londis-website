import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Globe,
  ImagePlus,
  Loader2,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  Star,
  Tag,
  Trash2,
} from "lucide-react";
import { call, fmtDate } from "./api";
import type { GoogleProfile } from "./profile";

/** Admin: the business's live Google profile — main details, description and photos, edited straight on Google. */

type Profile = {
  title: string;
  phone: string;
  website: string;
  description: string;
  primaryCategory: string;
  additionalCategories: string[];
  address: string;
  mapsUri: string;
  reviewUri: string;
  pendingEdits: boolean;
  status: string;
};
type Photo = { name: string; url: string; thumb: string; category: string; createdAt: string };
type Data = { profile: Profile; photos: Photo[]; mediaError: string | null };

const CATS: Record<string, string> = {
  COVER: "Cover photo",
  PROFILE: "Profile (logo)",
  EXTERIOR: "Outside",
  INTERIOR: "Inside",
  PRODUCT: "Products",
  AT_WORK: "At work",
  TEAMS: "Team",
  ADDITIONAL: "Other",
};
const STATUS: Record<string, string> = {
  OPEN: "Open",
  CLOSED_TEMPORARILY: "Temporarily closed",
  CLOSED_PERMANENTLY: "Permanently closed",
};

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  if (bmp.width < 250 || bmp.height < 250) throw new Error("Photo is too small — use one at least 250 × 250 pixels.");
  const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((ok, fail) =>
    c.toBlob((b) => (b ? ok(b) : fail(new Error("Could not read that photo."))), "image/jpeg", 0.88),
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 border-b border-black/5 py-3 last:border-0">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e8f0fe] text-[#1a73e8]">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink/55">{label}</p>
        <div className="mt-0.5 [overflow-wrap:anywhere]">{children}</div>
      </div>
    </div>
  );
}

export default function GoogleProfileEditor({ profile }: { profile: GoogleProfile }) {
  const q = profile.q;
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ description: "", phone: "", website: "" });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [category, setCategory] = useState("ADDITIONAL");
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    setError("");
    call<Data>(`/google/profile${q}`)
      .then((d) => {
        setData(d);
        setForm({ description: d.profile.description, phone: d.profile.phone, website: d.profile.website });
      })
      .catch((e) => setError((e as Error).message));
  }, [q]);
  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  if (error)
    return (
      <div className="card space-y-3 p-6">
        <h1 className="text-3xl">Google profile</h1>
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 [overflow-wrap:anywhere]">{error}</p>
        <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Try again
        </button>
      </div>
    );
  if (!data)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );

  const p = data.profile;
  const changed = {
    ...(form.description.trim() !== p.description ? { description: form.description } : {}),
    ...(form.phone.trim() !== p.phone ? { phone: form.phone } : {}),
    ...(form.website.trim() !== p.website ? { website: form.website } : {}),
  };
  const dirty = Object.keys(changed).length > 0;

  const save = async () => {
    if (!window.confirm("Update these details on Google? Customers will see them on Search and Maps once Google approves.")) return;
    setSaving(true);
    try {
      await call(`/google/profile${q}`, { method: "PATCH", body: JSON.stringify(changed) });
      toast.success("Sent to Google — it usually shows within 10 minutes.");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    try {
      const blob = await shrink(f);
      const { url } = await call<{ url: string }>(`/google/post-image${q}`, {
        method: "POST",
        body: blob,
        headers: { "Content-Type": "image/jpeg" },
      });
      await call(`/google/photos${q}`, { method: "POST", body: JSON.stringify({ url, category }) });
      toast.success("Photo added to Google — it can take a little while to appear.");
      setTimeout(load, 4000);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  const removePhoto = async (ph: Photo) => {
    if (!window.confirm("Delete this photo from your Google profile? This can't be undone.")) return;
    try {
      await call(`/google/photos/delete${q}`, { method: "POST", body: JSON.stringify({ name: ph.name }) });
      toast.success("Photo deleted from Google.");
      setData((d) => (d ? { ...d, photos: d.photos.filter((x) => x.name !== ph.name) } : d));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Google profile</h1>
          <p className="mt-1 text-sm text-ink/70">What customers see on Google Search and Maps — edited directly on Google.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.mapsUri && (
            <a href={p.mapsUri} target="_blank" rel="noopener noreferrer" className="btn-ghost px-4 py-2 text-sm">
              <MapPin className="h-4 w-4" /> View on Maps
            </a>
          )}
          <button type="button" className="btn-ghost px-4 py-2 text-sm" onClick={load}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${p.status === "OPEN" || !p.status ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}
        >
          <CheckCircle2 className="h-4 w-4" /> {STATUS[p.status] ?? "Open"}
        </span>
        {p.pendingEdits && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Some changes are waiting for Google's review
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className="card p-6">
          <h2 className="text-lg">On Google now</h2>
          <div className="mt-3">
            <Row icon={<Star className="h-4 w-4" />} label="Name">
              <p className="font-semibold">{p.title}</p>
            </Row>
            <Row icon={<Tag className="h-4 w-4" />} label="Category">
              <p>{p.primaryCategory || "—"}</p>
              {p.additionalCategories.length > 0 && (
                <p className="text-sm text-ink/60">Also: {p.additionalCategories.join(", ")}</p>
              )}
            </Row>
            <Row icon={<MapPin className="h-4 w-4" />} label="Address">
              <p>{p.address || "—"}</p>
            </Row>
            <Row icon={<Phone className="h-4 w-4" />} label="Phone">
              <p>{p.phone || "—"}</p>
            </Row>
            <Row icon={<Globe className="h-4 w-4" />} label="Website">
              {p.website ? (
                <a href={p.website} target="_blank" rel="noopener noreferrer" className="text-[#1a73e8] underline-offset-2 hover:underline">
                  {p.website.replace("https://", "")}
                </a>
              ) : (
                <p className="text-ink/60">Not added</p>
              )}
            </Row>
          </div>
          <p className="mt-4 text-xs text-ink/55">
            Name, category and address are changed in Google itself (they need Google's checks).{" "}
            {p.mapsUri && (
              <a href="https://business.google.com/locations" target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                Open Google Business Profile <ExternalLink className="inline h-3 w-3" />
              </a>
            )}
          </p>
        </section>

        <section className="card p-6">
          <h2 className="text-lg">Edit on Google</h2>
          <div className="mt-4 space-y-4">
            <label className="block">
              <span className="label">Main phone number</span>
              <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Website</span>
              <input
                className="input"
                placeholder="https://"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </label>
            <label className="block">
              <span className="label">Description ("From the business")</span>
              <textarea
                className="input"
                rows={8}
                maxLength={750}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
              <span className="mt-1 block text-right text-xs text-ink/55">{form.description.length} / 750 · no links or phone numbers</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary px-5 py-2.5" disabled={!dirty || saving} onClick={save}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Update on Google
              </button>
              {dirty && (
                <button
                  type="button"
                  className="btn-ghost px-4 py-2.5 text-sm"
                  onClick={() => setForm({ description: p.description, phone: p.phone, website: p.website })}
                >
                  Undo changes
                </button>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="card p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg">Photos on Google</h2>
            <p className="text-sm text-ink/60">Profiles with recent photos get more calls and directions.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input w-auto py-2" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Photo type">
              {Object.entries(CATS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
            <button type="button" className="btn-primary px-4 py-2 text-sm" disabled={uploading} onClick={() => file.current?.click()}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Add photo
            </button>
          </div>
        </div>
        {data.mediaError ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Couldn't load photos: {data.mediaError}</p>
        ) : data.photos.length === 0 ? (
          <p className="mt-4 text-sm text-ink/60">No photos yet.</p>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {data.photos.map((ph) => (
              <li key={ph.name} className="group relative overflow-hidden rounded-xl bg-gray-100">
                <a href={ph.url} target="_blank" rel="noopener noreferrer">
                  <img src={ph.thumb} alt={CATS[ph.category] ?? "Photo"} loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full object-cover" />
                </a>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-xs text-white">
                  <span>
                    {CATS[ph.category] ?? "Photo"}
                    {ph.createdAt && <span className="block text-white/70">{fmtDate(ph.createdAt)}</span>}
                  </span>
                  <button
                    type="button"
                    onClick={() => removePhoto(ph)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-black/40 hover:bg-red-600"
                    aria-label="Delete photo"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
