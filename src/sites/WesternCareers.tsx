import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Briefcase, CheckCircle2, Clock, Loader2, Upload, UserPlus, X } from "lucide-react";
import Turnstile, { type TurnstileHandle } from "@/components/Turnstile";
import { ANY_POSITION, CAREERS_BIZ, CV_MAX_MB, DAYS, EMPLOYMENT, type Vacancy } from "@/lib/careersOptions";

/** Western Local careers: job roles from the admin, with apply / register-interest form (same backend as Londis). */

const RED = "#C10230";
const YELLOW = "#FFC72C";
type Mode = "application" | "interest";

function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-bold">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm font-semibold text-red-700">{error}</span>}
    </label>
  );
}

const input =
  "w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-[#C10230] focus:ring-4 focus:ring-[#C10230]/15";

export default function WesternCareers({ email }: { email: string }) {
  const [roles, setRoles] = useState<Vacancy[] | null>(null);
  const [open, setOpen] = useState<{ mode: Mode; vacancy?: Vacancy } | null>(null);

  useEffect(() => {
    fetch("/api/careers/vacancies")
      .then((r) => (r.ok ? r.json() : { vacancies: [] }))
      .then((r: { vacancies: Vacancy[] }) => setRoles(r.vacancies))
      .catch(() => setRoles([]));
  }, []);

  const hiring = roles?.filter((r) => r.status === "hiring") ?? [];
  const interest = roles?.filter((r) => r.status === "interest") ?? [];

  return (
    <div>
      {roles === null ? (
        <p className="mt-8 text-black/60">Loading roles…</p>
      ) : (
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {hiring.map((v) => (
            <article
              key={v.id}
              className="flex flex-col rounded-2xl border border-black/[0.06] bg-white p-6 shadow-[0_10px_30px_-18px_rgba(17,20,24,0.35)]"
            >
              <span
                className="w-fit rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white"
                style={{ background: RED }}
              >
                Now hiring
              </span>
              <h3 className="mt-3 text-xl font-extrabold tracking-tight">{v.title}</h3>
              <p className="mt-1 flex items-center gap-1.5 text-sm text-black/60">
                <Clock className="h-4 w-4" /> {v.employment}
              </p>
              {v.summary && <p className="mt-3 text-[15px] text-black/70">{v.summary}</p>}
              {v.duties.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-[15px] text-black/70">
                  {v.duties.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                onClick={() => setOpen({ mode: "application", vacancy: v })}
                className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl px-5 py-3 font-bold text-[#16181D]"
                style={{ background: YELLOW }}
              >
                <Briefcase className="h-4 w-4" /> Apply now
              </button>
            </article>
          ))}
          <article className="flex flex-col rounded-2xl p-6 text-white" style={{ background: "#16181D" }}>
            <UserPlus className="h-8 w-8" style={{ color: YELLOW }} />
            <h3 className="mt-3 text-xl font-extrabold tracking-tight">
              {hiring.length ? "Don't see the right role?" : "No vacancies right now"}
            </h3>
            <p className="mt-2 text-[15px] text-white/75">
              Register your interest and we'll contact you when something comes up
              {interest.length ? ` — for example ${interest.map((r) => r.title).join(", ")}` : ""}.
            </p>
            <button
              type="button"
              onClick={() => setOpen({ mode: "interest" })}
              className="mt-5 inline-flex w-fit items-center gap-2 rounded-xl px-5 py-3 font-bold text-[#16181D]"
              style={{ background: YELLOW }}
            >
              <UserPlus className="h-4 w-4" /> Register interest
            </button>
          </article>
        </div>
      )}

      {open && (
        <ApplyDialog
          mode={open.mode}
          vacancy={open.vacancy}
          roles={roles ?? []}
          email={email}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function ApplyDialog({
  mode,
  vacancy,
  roles,
  email,
  onClose,
}: {
  mode: Mode;
  vacancy?: Vacancy;
  roles: Vacancy[];
  email: string;
  onClose: () => void;
}) {
  const [f, setF] = useState({
    position: vacancy?.title ?? "",
    name: "",
    email: "",
    phone: "",
    employment: "",
    days: [] as string[],
    times: "",
    experience: "",
    rightToWork: "",
    additional: "",
    consent: false,
    website: "",
  });
  const [cv, setCv] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [fail, setFail] = useState("");
  const ts = useRef<TurnstileHandle>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (f.name.trim().length < 2) er.name = "Please enter your full name.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) er.email = "Please enter a valid email address.";
    if (!/^\+?[\d\s()-]{9,20}$/.test(f.phone.trim())) er.phone = "Please enter a valid mobile number.";
    if (mode === "interest" && !f.position) er.position = "Please choose a role.";
    if (!f.employment) er.employment = "Please choose one.";
    if (!f.days.length) er.days = "Please choose at least one day.";
    if (mode === "application" && !f.rightToWork) er.rightToWork = "Please answer this question.";
    if (cv && cv.size > CV_MAX_MB * 1024 * 1024) er.cv = `CV must be under ${CV_MAX_MB} MB.`;
    if (!f.consent) er.consent = "Please agree to continue.";
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setFail("");
    const fd = new FormData();
    fd.append("kind", mode);
    if (vacancy) fd.append("vacancyId", String(vacancy.id));
    fd.append("position", mode === "application" ? (vacancy?.title ?? "") : f.position);
    fd.append("name", f.name);
    fd.append("email", f.email);
    fd.append("phone", f.phone);
    fd.append("location", CAREERS_BIZ.western);
    fd.append("employment", f.employment);
    fd.append("days", f.days.join(","));
    fd.append("times", f.times);
    fd.append("experience", f.experience);
    fd.append("rightToWork", f.rightToWork);
    fd.append("additional", f.additional);
    fd.append("consent", "yes");
    fd.append("website", f.website);
    fd.append("cf-turnstile-response", token);
    if (cv) fd.append("cv", cv);
    try {
      const res = await fetch("/api/careers/apply", { method: "POST", body: fd });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; ref?: string; error?: string };
      if (!res.ok || !body.ok) throw new Error(body.error || "Something went wrong — please try again.");
      setDone(body.ref || "");
    } catch (err) {
      setFail((err as Error).message);
      ts.current?.reset();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={mode === "application" ? "Apply" : "Register interest"}
    >
      <button type="button" aria-label="Close" className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl md:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-gray-100"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        {done !== null ? (
          <div className="py-8 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600" />
            <h3 className="mt-4 text-2xl font-extrabold">Thank you, {f.name.split(" ")[0]}!</h3>
            <p className="mt-2 text-black/70">
              We've received your {mode === "application" ? "application" : "details"}
              {done ? (
                <>
                  {" "}
                  — your reference is <strong>{done}</strong>
                </>
              ) : null}
              . We'll be in touch if there's a suitable role.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl px-6 py-3 font-bold text-white"
              style={{ background: RED }}
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <div className="pr-10">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em]" style={{ color: RED }}>
                {mode === "application" ? "Apply now" : "Register interest"}
              </p>
              <h3 className="mt-1 text-2xl font-extrabold tracking-tight">
                {vacancy?.title ?? "Work at Western Local"}
              </h3>
            </div>
            {mode === "interest" && (
              <Field label="Role you're interested in *" error={errors.position}>
                <select className={input} value={f.position} onChange={set("position")}>
                  <option value="">Choose…</option>
                  {roles.map((r) => (
                    <option key={r.id}>{r.title}</option>
                  ))}
                  <option>{ANY_POSITION}</option>
                </select>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name *" error={errors.name}>
                <input className={input} autoComplete="name" value={f.name} onChange={set("name")} />
              </Field>
              <Field label="Mobile number *" error={errors.phone}>
                <input className={input} type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} />
              </Field>
            </div>
            <Field label="Email *" error={errors.email}>
              <input className={input} type="email" autoComplete="email" value={f.email} onChange={set("email")} />
            </Field>
            <Field label="Work wanted *" error={errors.employment}>
              <select className={input} value={f.employment} onChange={set("employment")}>
                <option value="">Choose…</option>
                {EMPLOYMENT.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </Field>
            <fieldset>
              <legend className="mb-1.5 text-sm font-bold">Days you can work *</legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((d) => {
                  const on = f.days.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setF({ ...f, days: on ? f.days.filter((x) => x !== d) : [...f.days, d] })}
                      className={`rounded-xl px-4 py-2.5 text-sm font-bold ring-1 transition ${on ? "text-white ring-transparent" : "ring-black/15"}`}
                      style={on ? { background: RED } : undefined}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              {errors.days && <span className="mt-1 block text-sm font-semibold text-red-700">{errors.days}</span>}
            </fieldset>
            <Field label="Times you can work">
              <input
                className={input}
                placeholder="e.g. evenings after 5pm, weekends"
                value={f.times}
                onChange={set("times")}
              />
            </Field>
            <Field label="Previous experience">
              <textarea className={input} rows={3} value={f.experience} onChange={set("experience")} />
            </Field>
            {mode === "application" && (
              <Field label="Do you have the right to work in the UK? *" error={errors.rightToWork}>
                <select className={input} value={f.rightToWork} onChange={set("rightToWork")}>
                  <option value="">Choose…</option>
                  <option>Yes</option>
                  <option>No</option>
                </select>
              </Field>
            )}
            <Field label={`CV (optional, PDF or Word, max ${CV_MAX_MB} MB)`} error={errors.cv}>
              <span className="flex items-center gap-3 rounded-xl border border-dashed border-black/20 px-4 py-3">
                <Upload className="h-5 w-5 shrink-0 text-black/50" />
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="w-full text-sm"
                  onChange={(e) => setCv(e.target.files?.[0] ?? null)}
                />
              </span>
            </Field>
            <Field label="Anything else?">
              <textarea className={input} rows={2} value={f.additional} onChange={set("additional")} />
            </Field>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              value={f.website}
              onChange={set("website")}
              aria-hidden="true"
            />
            <label className="flex gap-3 text-sm text-black/75">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-[#C10230]"
                checked={f.consent}
                onChange={(e) => setF({ ...f, consent: e.target.checked })}
              />
              <span>
                I have read the{" "}
                <a href="#privacy" onClick={onClose} className="font-bold underline" style={{ color: RED }}>
                  privacy notice
                </a>{" "}
                and agree to Western Local using my details to consider me for work. *
              </span>
            </label>
            {errors.consent && <span className="block text-sm font-semibold text-red-700">{errors.consent}</span>}
            <Turnstile ref={ts} onToken={setToken} />
            {fail && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{fail}</p>}
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-6 py-4 text-[17px] font-bold text-white disabled:opacity-60"
              style={{ background: RED }}
            >
              {busy && <Loader2 className="h-5 w-5 animate-spin" />}
              {mode === "application" ? "Send application" : "Register my interest"}
            </button>
            <p className="text-center text-xs text-black/50">
              Questions? Email{" "}
              <a className="underline" href={`mailto:${email}`}>
                {email}
              </a>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
