import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ExternalLink, Loader2, Plus, Save, Trash2 } from "lucide-react";
import { BUSINESSES, PRODUCT_ICONS, validateBizSettings, type BizId, type BizSettings } from "@/config/businesses";
import { call, confirmDelete, fmtDate } from "./api";
import { HygieneEditor, SeasonalEditor, ServicesEditor } from "./BizExtras";

type Sync = { ok: boolean; at: string; error?: string } | null;

/** Admin: Western Local / NRP Agro website details — phones, notice banner, opening hours, products. */

function Card({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-6 md:p-8">
      <h2 className="text-xl">{title}</h2>
      {hint && <p className="mt-1 text-sm text-ink/70">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function BizEditor({ biz }: { biz: BizId }) {
  const b = BUSINESSES[biz];
  const multi = b.languages.length > 1;
  const [s, setS] = useState<BizSettings | null>(null);
  const [last, setLast] = useState<{ at: string | null; by: string | null }>({ at: null, by: null });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [sync, setSync] = useState<Sync>(null);

  useEffect(() => {
    setS(null);
    setDirty(false);
    call<{ data: BizSettings; updatedAt: string | null; updatedBy: string | null; google?: Sync }>(`/biz?b=${biz}`)
      .then((r) => {
        setS(r.data);
        setSync(r.google ?? null);
        setLast({ at: r.updatedAt, by: r.updatedBy });
      })
      .catch((e: Error) => {
        toast.error(e.message);
        setS(structuredClone(b.defaults));
      });
  }, [biz, b.defaults]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!s)
    return (
      <div className="grid place-items-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-brand" />
      </div>
    );

  const update = (fn: (d: BizSettings) => void) => {
    setS((cur) => {
      if (!cur) return cur;
      const next = structuredClone(cur);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  const save = async () => {
    const checked = validateBizSettings(s);
    if (!checked.ok) return toast.error(checked.error);
    setSaving(true);
    try {
      const r = await call<{ updatedAt: string; updatedBy: string; data: BizSettings; google?: Sync }>(
        `/biz?b=${biz}`,
        {
          method: "PUT",
          body: JSON.stringify(checked.value),
        },
      );
      setS(r.data);
      setLast({ at: r.updatedAt, by: r.updatedBy });
      setDirty(false);
      setSync(r.google ?? null);
      if (r.google && !r.google.ok) toast.warning(`Saved on the website, but Google wasn't updated: ${r.google.error}`);
      else
        toast.success(
          r.google?.ok ? "Saved — website and Google updated." : "Saved — the website shows it within a minute.",
        );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const site = b.publicUrl;

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Website</h1>
          <p className="mt-1 text-sm text-ink/70">
            {last.at
              ? `Last saved ${fmtDate(last.at)} by ${last.by}`
              : "Showing the starting details — nothing saved yet."}
          </p>
        </div>
        <a href={site} target="_blank" rel="noopener noreferrer" className="btn-ghost px-4 py-2 text-sm">
          <ExternalLink className="h-4 w-4" /> {b.publicUrl.replace("https://", "")}
        </a>
      </div>

      <Card title="Contact details" hint="Shown on the website's buttons and footer.">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="label">Phone</span>
            <input className="input" value={s.phone} onChange={(e) => update((d) => void (d.phone = e.target.value))} />
          </label>
          <label className="block">
            <span className="label">WhatsApp</span>
            <input
              className="input"
              value={s.whatsapp}
              placeholder="Leave empty to hide"
              onChange={(e) => update((d) => void (d.whatsapp = e.target.value))}
            />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input
              className="input"
              type="email"
              value={s.email}
              placeholder="Leave empty to hide"
              onChange={(e) => update((d) => void (d.email = e.target.value))}
            />
          </label>
        </div>
      </Card>

      <Card
        title="Notice banner"
        hint="A short message across the top of the website — e.g. holiday closing or new stock. Leave empty to hide it."
      >
        <div className="space-y-3">
          <label className="block">
            <span className="label">English</span>
            <input
              className="input"
              maxLength={300}
              value={s.notice}
              onChange={(e) => update((d) => void (d.notice = e.target.value))}
            />
          </label>
          {multi && (
            <>
              <label className="block">
                <span className="label">தமிழ் (Tamil) — optional, English is shown if empty</span>
                <input
                  className="input"
                  lang="ta"
                  maxLength={300}
                  value={s.noticeTa}
                  onChange={(e) => update((d) => void (d.noticeTa = e.target.value))}
                />
              </label>
              <label className="block">
                <span className="label">සිංහල (Sinhala) — optional</span>
                <input
                  className="input"
                  lang="si"
                  maxLength={300}
                  value={s.noticeSi}
                  onChange={(e) => update((d) => void (d.noticeSi = e.target.value))}
                />
              </label>
            </>
          )}
        </div>
      </Card>

      <Card
        title="Opening hours"
        hint={`${b.timeZone === "Asia/Colombo" ? "Sri Lanka" : "UK"} time. Add a second time for a lunch break.`}
      >
        <ul className="divide-y divide-gray-100">
          {s.hours.map((d, i) => (
            <li key={d.day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <span className="w-28 shrink-0 font-semibold">{d.day}</span>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={!!d.closed}
                  onChange={(e) =>
                    update((x) => {
                      x.hours[i].closed = e.target.checked;
                      if (!e.target.checked && !x.hours[i].periods.length)
                        x.hours[i].periods = [{ open: "08:00", close: "18:00" }];
                    })
                  }
                />
                Closed
              </label>
              {!d.closed && (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {d.periods.map((p, k) => (
                    <span key={k} className="flex items-center gap-1.5 rounded-xl bg-gray-50 px-2 py-1">
                      <input
                        type="time"
                        className="input w-[7.5rem] py-1.5"
                        value={p.open}
                        aria-label={`${d.day} opens`}
                        onChange={(e) => update((x) => void (x.hours[i].periods[k].open = e.target.value))}
                      />
                      –
                      <input
                        type="time"
                        className="input w-[7.5rem] py-1.5"
                        value={p.close}
                        aria-label={`${d.day} closes`}
                        onChange={(e) => update((x) => void (x.hours[i].periods[k].close = e.target.value))}
                      />
                      {d.periods.length > 1 && (
                        <button
                          type="button"
                          className="grid h-8 w-8 place-items-center rounded-lg text-ink/50 hover:bg-red-50 hover:text-red-700"
                          aria-label="Remove this time"
                          onClick={() => confirmDelete(`this opening time on ${d.day}`) && update((x) => void x.hours[i].periods.splice(k, 1))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </span>
                  ))}
                  {d.periods.length < 3 && (
                    <button
                      type="button"
                      className="text-sm font-semibold text-brand hover:underline"
                      onClick={() =>
                        update((x) => {
                          const prev = x.hours[i].periods.at(-1);
                          x.hours[i].periods.push({ open: prev?.close ?? "14:00", close: "19:00" });
                        })
                      }
                    >
                      + Add time
                    </button>
                  )}
                  {i > 0 && (
                    <button
                      type="button"
                      className="ml-auto text-xs text-ink/60 hover:text-ink"
                      onClick={() =>
                        update((x) => {
                          x.hours[i] = { ...structuredClone(x.hours[i - 1]), day: x.hours[i].day };
                        })
                      }
                    >
                      Same as {s.hours[i - 1].day}
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-ink/60">
          Saving also updates the opening hours on the Google profile.
          {sync &&
            (sync.ok ? ` Last sent to Google ${fmtDate(sync.at)}.` : ` Last Google update failed: ${sync.error}`)}
        </p>
      </Card>

      <SeasonalEditor list={s.seasonalHours} onChange={(next) => update((d) => void (d.seasonalHours = next))} />

      <Card title="Products" hint="The cards in “What we sell”. Keep names short; the note is optional.">
        <ul className="space-y-3">
          {s.products.map((p, i) => (
            <li key={i} className="rounded-2xl border border-gray-200 p-4">
              <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                <label className="block">
                  <span className="label">Icon</span>
                  <select
                    className="input"
                    value={p.icon ?? "star"}
                    onChange={(e) => update((d) => void (d.products[i].icon = e.target.value))}
                  >
                    {PRODUCT_ICONS.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="label">Name (English)</span>
                  <input
                    className="input"
                    maxLength={60}
                    value={p.name}
                    onChange={(e) => update((d) => void (d.products[i].name = e.target.value))}
                  />
                </label>
              </div>
              {multi && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="label">தமிழ்</span>
                    <input
                      className="input"
                      lang="ta"
                      maxLength={80}
                      value={p.nameTa ?? ""}
                      onChange={(e) => update((d) => void (d.products[i].nameTa = e.target.value))}
                    />
                  </label>
                  <label className="block">
                    <span className="label">සිංහල</span>
                    <input
                      className="input"
                      lang="si"
                      maxLength={80}
                      value={p.nameSi ?? ""}
                      onChange={(e) => update((d) => void (d.products[i].nameSi = e.target.value))}
                    />
                  </label>
                </div>
              )}
              <label className="mt-3 block">
                <span className="label">Note (optional)</span>
                <input
                  className="input"
                  maxLength={200}
                  value={p.note ?? ""}
                  onChange={(e) => update((d) => void (d.products[i].note = e.target.value))}
                />
              </label>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 disabled:opacity-30"
                  aria-label="Move up"
                  disabled={i === 0}
                  onClick={() => update((d) => void d.products.splice(i - 1, 0, d.products.splice(i, 1)[0]))}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 disabled:opacity-30"
                  aria-label="Move down"
                  disabled={i === s.products.length - 1}
                  onClick={() => update((d) => void d.products.splice(i + 1, 0, d.products.splice(i, 1)[0]))}
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-3 text-sm text-red-700 hover:bg-red-50"
                  onClick={() => confirmDelete(`the product "${p.name || "untitled"}"`) && update((d) => void d.products.splice(i, 1))}
                >
                  <Trash2 className="h-4 w-4" /> Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
        {s.products.length < 40 && (
          <button
            type="button"
            className="btn-ghost mt-4 px-4 py-2 text-sm"
            onClick={() => update((d) => void d.products.push({ name: "", note: "", icon: "star" }))}
          >
            <Plus className="h-4 w-4" /> Add product
          </button>
        )}
      </Card>

      <ServicesEditor list={s.services} onChange={(next) => update((d) => void (d.services = next))} />

      {b.fsa && (
        <HygieneEditor
          show={s.showHygieneRating}
          fsaId={s.fsaId}
          onChange={(v) => update((d) => void Object.assign(d, v))}
        />
      )}

      <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+var(--safe-b))] z-30 border-t border-gray-200 bg-white lg:bottom-0 lg:left-64">
        <div className="container flex max-w-4xl items-center justify-between gap-4 py-2.5 lg:py-4">
          <span className="text-sm text-ink/70">{dirty ? "You have unsaved changes" : "All changes saved"}</span>
          <button type="button" className="btn-primary" onClick={save} disabled={saving || !dirty}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
        </div>
      </div>
    </div>
  );
}
