import { ReactNode, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import {
  Briefcase,
  CalendarClock,
  Download,
  Inbox,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Save,
  Search,
  Star,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { DAYS, STATUSES, type CandidateStatus } from "@/lib/careersOptions";

/** Admin recruitment dashboard: candidates (applications + registered interest) and vacancies. */

import { ADMIN_API as API, adminBiz, call, fmtDate, withBiz, type Counts } from "./api";

type ListItem = {
  id: number;
  kind: "application" | "interest";
  ref: string;
  position: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  employment: string;
  days: string;
  times: string;
  status: CandidateStatus;
  interview_at: string | null;
  has_cv: number;
  created_at: string;
};

type Candidate = ListItem & {
  experience: string;
  right_to_work: string;
  additional: string;
  cv_name: string | null;
  notes: string;
  consent_at: string;
  updated_at: string;
};

const STATUS_STYLE: Record<CandidateStatus, string> = {
  new: "bg-sun-light text-[#8a5200]",
  reviewing: "bg-blue-50 text-blue-800",
  shortlisted: "bg-brand-light text-brand-dark",
  interview: "bg-purple-50 text-purple-800",
  offered: "bg-teal-50 text-teal-800",
  hired: "bg-brand text-white",
  rejected: "bg-gray-100 text-gray-600",
  withdrawn: "bg-gray-100 text-gray-600",
};

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fmtDateTime = (v: string) =>
  new Date(v).toLocaleString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export type { ListItem };
export default function Candidates({ openId }: { openId?: number }) {
  const [items, setItems] = useState<ListItem[] | null>(null);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [day, setDay] = useState("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<number | null>(openId ?? null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (kind) p.set("kind", kind);
    if (status) p.set("status", status);
    if (day) p.set("day", day);
    if (query) p.set("q", query);
    setError("");
    call<{ items: ListItem[]; counts: Counts }>(`/candidates?${p}`)
      .then((d) => {
        setItems(d.items);
        setCounts(d.counts);
      })
      .catch((e: Error) => setError(e.message));
  }, [kind, status, day, query]);

  useEffect(load, [load]);
  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const stat = (title: string, value: number | undefined, icon: ReactNode, onClick: () => void, active: boolean) => (
    <button
      type="button"
      onClick={onClick}
      className={`card flex items-center gap-4 p-5 text-left transition hover:shadow-lg ${active ? "ring-2 ring-brand" : ""}`}
    >
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-light text-brand">{icon}</span>
      <span>
        <span className="block text-3xl font-bold leading-none">{value ?? "–"}</span>
        <span className="mt-1 block text-sm text-ink/70">{title}</span>
      </span>
    </button>
  );

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl">Candidates</h1>
          <p className="mt-1 text-sm text-ink/70">
            Applications and registered interest from the Careers page. New submissions are also emailed to
            info@friendsfood.co.uk.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="btn border border-gray-300 bg-white px-4 py-2 hover:bg-gray-100"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stat(
          "Applications",
          counts?.applications,
          <Briefcase className="h-5 w-5" />,
          () => {
            setKind("application");
            setStatus("");
          },
          kind === "application" && !status,
        )}
        {stat(
          "Registered interest",
          counts?.interest,
          <UserPlus className="h-5 w-5" />,
          () => {
            setKind("interest");
            setStatus("");
          },
          kind === "interest" && !status,
        )}
        {stat(
          "Shortlisted",
          counts?.shortlisted,
          <Star className="h-5 w-5" />,
          () => {
            setKind("");
            setStatus("shortlisted");
          },
          status === "shortlisted",
        )}
        {stat(
          "Interviews",
          counts?.interviews,
          <CalendarClock className="h-5 w-5" />,
          () => {
            setKind("");
            setStatus("interview");
          },
          status === "interview",
        )}
      </div>

      <section className="card p-5 md:p-6">
        <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
          <label className="relative">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
            <input
              className="input pl-10"
              placeholder="Search name, email, phone, reference, experience…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <select className="input md:w-44" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Type">
            <option value="">All types</option>
            <option value="application">Applications</option>
            <option value="interest">Registered interest</option>
          </select>
          <select
            className="input md:w-40"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Status"
          >
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
          <select
            className="input md:w-36"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            aria-label="Available on"
          >
            <option value="">Any day</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>
                Available {d}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-5">
          {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
          {!error && items === null && (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-brand" />
            </div>
          )}
          {items && items.length === 0 && (
            <div className="py-12 text-center text-ink/60">
              <Inbox className="mx-auto h-8 w-8" />
              <p className="mt-2 text-sm">No candidates match these filters yet.</p>
            </div>
          )}
          {items && items.length > 0 && (
            <ul className="divide-y">
              {items.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(c.id)}
                    className="grid w-full gap-1 px-2 py-3.5 text-left transition hover:bg-gray-50 sm:grid-cols-[1.3fr_1.2fr_1fr_auto] sm:items-center sm:gap-4"
                  >
                    <span>
                      <span className="block font-semibold">{c.name}</span>
                      <span className="block text-xs text-ink/60">
                        {c.ref} · {fmtDate(c.created_at)}
                      </span>
                    </span>
                    <span className="text-sm">
                      {c.kind === "interest" ? (
                        <span className="text-ink/70">Register interest · {c.position}</span>
                      ) : (
                        c.position
                      )}
                    </span>
                    <span className="text-xs text-ink/60">
                      {c.employment} · {c.days}
                    </span>
                    <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[c.status]}`}>
                      {label(c.status)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {selected !== null && (
        <Detail
          id={selected}
          onClose={() => setSelected(null)}
          onChanged={load}
          onDeleted={() => {
            setSelected(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function Detail({
  id,
  onClose,
  onChanged,
  onDeleted,
}: {
  id: number;
  onClose: () => void;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const [c, setC] = useState<Candidate | null>(null);
  const [status, setStatus] = useState<CandidateStatus>("new");
  const [notes, setNotes] = useState("");
  const [interview, setInterview] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    call<Candidate>(`/candidates/${id}`)
      .then((d) => {
        setC(d);
        setStatus(d.status);
        setNotes(d.notes || "");
        setInterview(d.interview_at || "");
      })
      .catch((e: Error) => {
        toast.error(e.message);
        onClose();
      });
  }, [id, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async () => {
    setSaving(true);
    try {
      await call(`/candidates/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, notes, interviewAt: interview || null }),
      });
      toast.success("Saved");
      onChanged();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!c) return;
    if (!window.confirm(`Permanently delete ${c.name} (${c.ref}) and their CV? This cannot be undone.`)) return;
    try {
      await call(`/candidates/${id}`, { method: "DELETE" });
      toast.success("Deleted");
      onDeleted();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const row = (k: string, v: ReactNode) =>
    v ? (
      <div className="grid gap-1 border-b py-2.5 text-sm sm:grid-cols-[170px_1fr]">
        <dt className="font-semibold text-ink/70">{k}</dt>
        <dd className="whitespace-pre-wrap break-words">{v}</dd>
      </div>
    ) : null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={onClose} role="presentation">
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Candidate details"
        className="h-full w-full max-w-2xl overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">
              {c ? (c.kind === "application" ? "Career application" : "Registered interest") : "Loading"}
            </p>
            <h2 className="text-xl">{c?.name || "…"}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-gray-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!c ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : (
          <div className="space-y-8 p-6">
            <div className="flex flex-wrap gap-2">
              <a
                href={`mailto:${c.email}?subject=${encodeURIComponent(`Your application ${c.ref} – ${adminBiz() === "western" ? "Western Local" : "Londis Bath Lane"}`)}`}
                className="btn-primary px-4 py-2"
              >
                <Mail className="h-4 w-4" /> Email
              </a>
              <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="btn-ghost px-4 py-2">
                <Phone className="h-4 w-4" /> Call
              </a>
              {!!c.has_cv && (
                <a href={`${API}${withBiz(`/candidates/${c.id}/cv`)}`} className="btn-ghost px-4 py-2">
                  <Download className="h-4 w-4" /> Download CV
                </a>
              )}
            </div>

            <dl>
              {row("Reference", c.ref)}
              {row("Received", fmtDateTime(c.created_at))}
              {row(c.kind === "application" ? "Position" : "Interested in", c.position)}
              {row("Email", c.email)}
              {row("Mobile", c.phone)}
              {row("Branch", c.location)}
              {row("Employment", c.employment)}
              {row("Available days", c.days)}
              {row("Available times", c.times)}
              {row("Experience", c.experience)}
              {row("Right to work (UK)", c.right_to_work)}
              {row("Additional info", c.additional)}
              {row("CV", c.has_cv ? c.cv_name : "Not provided")}
              {row("Privacy consent", fmtDateTime(c.consent_at))}
            </dl>

            <section className="space-y-4 rounded-2xl bg-gray-50 p-5">
              <h3 className="text-lg">Manage</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="d-status">
                    Status
                  </label>
                  <select
                    id="d-status"
                    className="input"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CandidateStatus)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {label(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="d-interview">
                    Interview date & time
                  </label>
                  <input
                    id="d-interview"
                    type="datetime-local"
                    className="input"
                    value={interview}
                    onChange={(e) => setInterview(e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="d-notes">
                  Private notes (only admins see these)
                </label>
                <textarea
                  id="d-notes"
                  rows={5}
                  className="input"
                  value={notes}
                  maxLength={5000}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={save} disabled={saving} className="btn-primary">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
                </button>
                <button
                  type="button"
                  onClick={remove}
                  className="btn border border-red-200 bg-white px-4 py-2 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" /> Delete permanently
                </button>
              </div>
              <p className="text-xs text-ink/60">
                Registered interest is deleted automatically after 6 months; applications 6 months after they are marked
                hired, rejected or withdrawn. Use “Delete permanently” for deletion requests.
              </p>
            </section>
          </div>
        )}
      </aside>
    </div>,
    document.body,
  );
}
