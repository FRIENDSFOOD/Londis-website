import type { ReactNode } from "react";
import { confirmDelete } from "./api";
import { ArrowDown, ArrowUp, CalendarPlus, Plus, Trash2 } from "lucide-react";
import type { SeasonalHours, Service } from "@/config/site";
import { SERVICE_ICONS } from "@/components/ServiceLogo";

/** Admin editors shared by Western Local / NRP (same options as the Londis hours page). */

const todayISO = () => new Date().toISOString().slice(0, 10);

export function Card({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="card p-6 md:p-8">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl">{title}</h2>
          {hint && <p className="mt-1 text-sm text-ink/70">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-gray-50 px-4 py-3">
      <span>
        <span className="block font-semibold">{label}</span>
        <span className="text-sm text-ink/60">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className="relative h-7 w-12 shrink-0 rounded-full bg-gray-300 transition after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:ring-4 peer-focus-visible:ring-brand/20"
      />
    </label>
  );
}

export function SeasonalEditor({
  list,
  onChange,
}: {
  list: SeasonalHours[];
  onChange: (next: SeasonalHours[]) => void;
}) {
  const set = (i: number, patch: Partial<SeasonalHours>) =>
    onChange(
      list.map((x, k) =>
        k === i
          ? (Object.fromEntries(Object.entries({ ...x, ...patch }).filter(([, v]) => v !== undefined)) as SeasonalHours)
          : x,
      ),
    );
  return (
    <Card
      title="Seasonal & holiday hours"
      hint="Shown on the website 30 days before. They replace the normal hours on the day, are sent to Google, and disappear once the date has passed."
      action={
        <button
          type="button"
          className="btn-primary px-4 py-2"
          onClick={() => onChange([...list, { name: "", date: todayISO(), open: "09:00", close: "21:00" }])}
        >
          <CalendarPlus className="h-4 w-4" /> Add
        </button>
      }
    >
      {list.length === 0 && <p className="text-sm text-ink/70">No seasonal hours yet.</p>}
      <div className="space-y-4">
        {list.map((x, i) => {
          const isRange = x.date === undefined;
          const end = x.date ?? x.to ?? "";
          const past = !!end && end < todayISO();
          return (
            <div
              key={i}
              className={`rounded-xl border p-4 ${past ? "border-gray-200 bg-gray-50 opacity-70" : "border-gray-200"}`}
            >
              <div className="flex flex-wrap items-center gap-3">
                <input
                  className="input min-w-[12rem] flex-1"
                  placeholder="e.g. Christmas Day"
                  value={x.name}
                  onChange={(e) => set(i, { name: e.target.value })}
                  aria-label="Name"
                />
                {past && <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold">Past</span>}
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-red-50 hover:text-red-700"
                  onClick={() => confirmDelete(`the holiday hours for "${x.name || "this date"}"`) && onChange(list.filter((_, k) => k !== i))}
                  aria-label="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <select
                  className="input w-auto"
                  value={isRange ? "range" : "single"}
                  onChange={(e) =>
                    e.target.value === "range"
                      ? set(i, { date: undefined, from: x.date || todayISO(), to: x.date || todayISO() })
                      : set(i, { date: x.from || todayISO(), from: undefined, to: undefined })
                  }
                  aria-label="Single day or date range"
                >
                  <option value="single">Single day</option>
                  <option value="range">Date range</option>
                </select>
                {isRange ? (
                  <>
                    <input
                      type="date"
                      className="input w-auto"
                      value={x.from ?? ""}
                      onChange={(e) => set(i, { from: e.target.value })}
                      aria-label="From"
                    />
                    <span className="text-ink/70">to</span>
                    <input
                      type="date"
                      className="input w-auto"
                      value={x.to ?? ""}
                      onChange={(e) => set(i, { to: e.target.value })}
                      aria-label="To"
                    />
                  </>
                ) : (
                  <input
                    type="date"
                    className="input w-auto"
                    value={x.date}
                    onChange={(e) => set(i, { date: e.target.value })}
                    aria-label="Date"
                  />
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-5 w-5"
                    checked={!!x.closed}
                    onChange={(e) =>
                      set(
                        i,
                        e.target.checked
                          ? { closed: true, open: undefined, close: undefined }
                          : { closed: undefined, open: "09:00", close: "21:00" },
                      )
                    }
                  />
                  Closed all day
                </label>
                {!x.closed && (
                  <>
                    <input
                      type="time"
                      className="input w-auto"
                      value={x.open ?? ""}
                      onChange={(e) => set(i, { open: e.target.value })}
                      aria-label="Opens"
                    />
                    <span className="text-ink/70">to</span>
                    <input
                      type="time"
                      className="input w-auto"
                      value={x.close ?? ""}
                      onChange={(e) => set(i, { close: e.target.value })}
                      aria-label="Closes"
                    />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

export function ServicesEditor({ list, onChange }: { list: Service[]; onChange: (next: Service[]) => void }) {
  const set = (i: number, patch: Partial<Service>) => onChange(list.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, dir: -1 | 1) => {
    const next = [...list];
    const [x] = next.splice(i, 1);
    next.splice(i + dir, 0, x);
    onChange(next);
  };
  return (
    <Card
      title="In-store services"
      hint="Shown in the Services section of the website. Untick 'Show on website' to hide one without deleting it."
      action={
        <button
          type="button"
          className="btn-primary px-4 py-2"
          onClick={() =>
            onChange([...list, { id: `svc-${Date.now()}`, name: "", description: "", enabled: true, icon: "store" }])
          }
        >
          <Plus className="h-4 w-4" /> Add service
        </button>
      }
    >
      {list.length === 0 && <p className="text-sm text-ink/70">No services yet.</p>}
      <div className="space-y-4">
        {list.map((sv, i) => (
          <div key={sv.id} className="rounded-xl border border-gray-200 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <input
                className="input min-w-[12rem] flex-1"
                placeholder="Service name"
                value={sv.name}
                onChange={(e) => set(i, { name: e.target.value })}
                aria-label="Service name"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-5 w-5"
                  checked={sv.enabled}
                  onChange={(e) => set(i, { enabled: e.target.checked })}
                />
                Show on website
              </label>
              <div className="flex">
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-gray-100 disabled:opacity-30"
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  aria-label="Move up"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-gray-100 disabled:opacity-30"
                  disabled={i === list.length - 1}
                  onClick={() => move(i, 1)}
                  aria-label="Move down"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  className="grid h-10 w-10 place-items-center rounded-full text-ink/70 hover:bg-red-50 hover:text-red-700"
                  onClick={() => confirmDelete(`the service "${sv.name || "untitled"}"`) && onChange(list.filter((_, k) => k !== i))}
                  aria-label="Delete service"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <textarea
              className="input mt-3"
              rows={2}
              maxLength={200}
              placeholder="Short description"
              value={sv.description}
              onChange={(e) => set(i, { description: e.target.value })}
              aria-label="Description"
            />
            <label className="mt-3 block max-w-xs">
              <span className="label">Icon</span>
              <select className="input" value={sv.icon ?? "store"} onChange={(e) => set(i, { icon: e.target.value })}>
                {Object.keys(SERVICE_ICONS).map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function HygieneEditor({
  show,
  fsaId,
  onChange,
}: {
  show: boolean;
  fsaId: string;
  onChange: (v: { showHygieneRating?: boolean; fsaId?: string }) => void;
}) {
  return (
    <Card
      title="Food hygiene rating"
      hint="Shows your official Food Standards Agency badge on the website. It updates by itself after each inspection."
    >
      <Switch
        label="Show food hygiene rating"
        hint={show ? "Visible on the website" : "Hidden from the website"}
        checked={show}
        onChange={(v) => onChange({ showHygieneRating: v })}
      />
      <label className="mt-4 block">
        <span className="text-sm font-semibold">FSA business ID</span>
        <input
          className="input mt-1"
          inputMode="numeric"
          value={fsaId}
          onChange={(e) => onChange({ fsaId: e.target.value.replace(/\D/g, "") })}
        />
        <span className="mt-1 block text-xs text-ink/60">
          The number at the end of your page link on ratings.food.gov.uk/business/…
        </span>
      </label>
    </Card>
  );
}
