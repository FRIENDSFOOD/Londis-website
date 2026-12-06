import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Briefcase, Loader2, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import {
  CAREERS_BIZ,
  EMPLOYMENT,
  ROLE_STATUSES,
  ROLE_STATUS_LABEL,
  type RoleStatus,
  type Vacancy,
} from "@/lib/careersOptions";
import { adminBiz, call } from "./api";

/** Admin: job roles shown on the Careers page (Now hiring / Register interest / Closed). */

const STATUS_STYLE: Record<RoleStatus, string> = {
  hiring: "bg-brand text-white",
  interest: "bg-sun-light text-[#8a5200]",
  closed: "bg-gray-100 text-gray-600",
};

const STATUS_HELP: Record<RoleStatus, string> = {
  hiring: "Shown with “Now hiring” — people can apply.",
  interest: "Shown under future opportunities — people can register interest.",
  closed: "Hidden from the Careers page.",
};

type Draft = {
  id?: number;
  title: string;
  employmentTypes: string[];
  location: string;
  summary: string;
  dutiesText: string;
  status: RoleStatus;
  sort: number;
};

const toDraft = (v: Vacancy): Draft => ({
  id: v.id,
  title: v.title,
  employmentTypes: v.employment.split(",").map((t) => t.trim()),
  location: v.location,
  summary: v.summary,
  dutiesText: v.duties.join("\n"),
  status: v.status,
  sort: v.sort ?? 0,
});

const payload = (d: Draft) => ({
  title: d.title,
  employmentTypes: d.employmentTypes,
  location: d.location,
  summary: d.summary,
  duties: d.dutiesText
    .split("\n")
    .map((x) => x.replace(/^[\s•*-]+/, "").trim())
    .filter(Boolean),
  status: d.status,
  sort: d.sort,
});

export default function Roles() {
  const [list, setList] = useState<Vacancy[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    call<{ vacancies: Vacancy[] }>("/vacancies")
      .then((d) => setList(d.vacancies))
      .catch((e: Error) => toast.error(e.message));
  }, []);
  useEffect(load, [load]);

  const save = async (d: Draft, quiet = false) => {
    setBusy(true);
    try {
      await call(d.id ? `/vacancies/${d.id}` : "/vacancies", {
        method: d.id ? "PUT" : "POST",
        body: JSON.stringify(payload(d)),
      });
      if (!quiet) toast.success(d.id ? "Role updated" : "Role added");
      setDraft(null);
      load();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const setStatus = (v: Vacancy, status: RoleStatus) =>
    save({ ...toDraft(v), status }, true).then((ok) => ok && toast.success(`${v.title}: ${ROLE_STATUS_LABEL[status]}`));

  const move = async (index: number, dir: -1 | 1) => {
    if (!list) return;
    const j = index + dir;
    if (j < 0 || j >= list.length) return;
    const reordered = [...list];
    [reordered[index], reordered[j]] = [reordered[j], reordered[index]];
    setList(reordered);
    setBusy(true);
    try {
      // Re-number everything so the order is stable
      await Promise.all(
        reordered.map((v, i) =>
          call(`/vacancies/${v.id}`, { method: "PUT", body: JSON.stringify(payload({ ...toDraft(v), sort: i + 1 })) }),
        ),
      );
      load();
    } catch (e) {
      toast.error((e as Error).message);
      load();
    } finally {
      setBusy(false);
    }
  };

  const remove = async (v: Vacancy) => {
    if (!window.confirm(`Delete the role "${v.title}"? Applications already received are kept.`)) return;
    try {
      await call(`/vacancies/${v.id}`, { method: "DELETE" });
      toast.success("Role deleted");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const counts = {
    hiring: list?.filter((v) => v.status === "hiring").length ?? 0,
    interest: list?.filter((v) => v.status === "interest").length ?? 0,
    closed: list?.filter((v) => v.status === "closed").length ?? 0,
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Job roles</h1>
          <p className="mt-1 text-sm text-ink/70">
            Choose which roles show on the Careers page and whether people can apply now or register interest.
          </p>
        </div>
        {!draft && (
          <button
            type="button"
            onClick={() =>
              setDraft({
                title: "",
                employmentTypes: ["Part-time"],
                location: CAREERS_BIZ[adminBiz() === "western" ? "western" : "londis"],
                summary: "",
                dutiesText: "",
                status: "hiring",
                sort: (list?.length ?? 0) + 1,
              })
            }
            className="btn-primary"
          >
            <Plus className="h-4 w-4" /> Add role
          </button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        {ROLE_STATUSES.map((s) => (
          <div key={s} className="card p-4">
            <span
              className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_STYLE[s]}`}
            >
              {ROLE_STATUS_LABEL[s]}
            </span>
            <p className="mt-2 text-2xl font-bold">{list ? counts[s] : "–"}</p>
          </div>
        ))}
      </div>

      {draft && <Editor draft={draft} setDraft={setDraft} busy={busy} onSave={() => save(draft)} />}

      <section className="card divide-y">
        {list === null && (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        )}
        {list?.length === 0 && (
          <p className="p-8 text-center text-sm text-ink/60">No roles yet. Add your first role.</p>
        )}
        {list?.map((v, i) => (
          <div key={v.id} className="flex flex-wrap items-center gap-4 p-4 md:p-5">
            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={busy || i === 0}
                className="rounded p-1 text-ink/50 hover:bg-gray-100 hover:text-ink disabled:opacity-30"
                aria-label={`Move ${v.title} up`}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={busy || i === list.length - 1}
                className="rounded p-1 text-ink/50 hover:bg-gray-100 hover:text-ink disabled:opacity-30"
                aria-label={`Move ${v.title} down`}
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
            <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-light text-brand sm:grid">
              <Briefcase className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{v.title}</p>
              <p className="text-xs text-ink/60">
                {v.employment} · {v.duties.length} responsibilities
              </p>
            </div>
            <label className="sr-only" htmlFor={`st-${v.id}`}>
              Status for {v.title}
            </label>
            <select
              id={`st-${v.id}`}
              value={v.status}
              disabled={busy}
              onChange={(e) => setStatus(v, e.target.value as RoleStatus)}
              className={`rounded-full border-0 py-1.5 pl-3 pr-8 text-xs font-bold ${STATUS_STYLE[v.status]}`}
            >
              {ROLE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {ROLE_STATUS_LABEL[s]}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setDraft(toDraft(v))}
                className="btn border border-gray-300 bg-white px-3 py-1.5 text-xs hover:bg-gray-100"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                type="button"
                onClick={() => remove(v)}
                className="btn border border-red-200 bg-white px-3 py-1.5 text-xs text-red-700 hover:bg-red-50"
                aria-label={`Delete ${v.title}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </section>

      <ul className="space-y-1 text-xs text-ink/60">
        {ROLE_STATUSES.map((s) => (
          <li key={s}>
            <strong>{ROLE_STATUS_LABEL[s]}:</strong> {STATUS_HELP[s]}
          </li>
        ))}
        <li>
          When no role is “Now hiring”, the Careers page shows “No current vacancies” with the register-interest form.
        </li>
      </ul>
    </div>
  );
}

function Editor({
  draft,
  setDraft,
  busy,
  onSave,
}: {
  draft: Draft;
  setDraft: (d: Draft | null) => void;
  busy: boolean;
  onSave: () => void;
}) {
  const toggleType = (t: string) =>
    setDraft({
      ...draft,
      employmentTypes: draft.employmentTypes.includes(t)
        ? draft.employmentTypes.filter((x) => x !== t)
        : [...draft.employmentTypes, t],
    });

  return (
    <section className="card space-y-5 border-2 border-brand/30 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl">{draft.id ? `Edit ${draft.title || "role"}` : "New role"}</h2>
        <button
          type="button"
          onClick={() => setDraft(null)}
          className="rounded-full p-2 hover:bg-gray-100"
          aria-label="Cancel"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="r-title">
            Job title
          </label>
          <input
            id="r-title"
            className="input"
            value={draft.title}
            maxLength={80}
            placeholder="e.g. Sales Assistant"
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </div>
        <div>
          <label className="label" htmlFor="r-status">
            Status
          </label>
          <select
            id="r-status"
            className="input"
            value={draft.status}
            onChange={(e) => setDraft({ ...draft, status: e.target.value as RoleStatus })}
          >
            {ROLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ROLE_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink/60">{STATUS_HELP[draft.status]}</p>
        </div>
        <fieldset>
          <legend className="label">Employment type</legend>
          <div className="flex flex-wrap gap-2">
            {EMPLOYMENT.map((t) => {
              const on = draft.employmentTypes.includes(t);
              return (
                <label
                  key={t}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm font-medium ${on ? "border-brand bg-brand text-white" : "border-gray-300 bg-white"}`}
                >
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleType(t)} />
                  {t}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="r-loc">
            Branch
          </label>
          <select
            id="r-loc"
            className="input"
            value={draft.location}
            onChange={(e) => setDraft({ ...draft, location: e.target.value })}
          >
            {[CAREERS_BIZ[adminBiz() === "western" ? "western" : "londis"]].map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="r-sum">
          Short summary
        </label>
        <input
          id="r-sum"
          className="input"
          value={draft.summary}
          maxLength={300}
          onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
        />
      </div>
      <div>
        <label className="label" htmlFor="r-duties">
          Responsibilities (one per line, up to 10)
        </label>
        <textarea
          id="r-duties"
          rows={6}
          className="input"
          value={draft.dutiesText}
          onChange={(e) => setDraft({ ...draft, dutiesText: e.target.value })}
        />
      </div>
      <div className="flex gap-3">
        <button type="button" onClick={onSave} disabled={busy} className="btn-primary">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {draft.id ? "Save changes" : "Add role"}
        </button>
        <button
          type="button"
          onClick={() => setDraft(null)}
          className="btn border border-gray-300 bg-white hover:bg-gray-100"
        >
          Cancel
        </button>
      </div>
    </section>
  );
}
